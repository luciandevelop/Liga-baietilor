import { useEffect, useMemo, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../firebase";
import RazboiulScreen from "./RazboiulScreen";
import { XmasGameOverlay } from "./XmasMiciHub";
import { useSeasonCast } from "./SeasonIdentity";
import { EDITIONS, voteWindows, candidatesFor, selectCapi, bucharestDay } from "../services/showConfig";
import { closeShowVoteNow, getShowAdmin, proposeEditions, saveEditions, showErrorText } from "../services/showService";

// ══════════════════════════════════════════════════════════════════
// 📺 RĂZBOIUL SĂRBĂTORILOR — Admin.
//   1) Împarte meciurile etapei în 4 ediții (propunere automată pe zile; poți muta meciuri
//      între edițiile al căror vot nu s-a deschis). Salvarea pornește votul Ediției 1.
//   2) Cine a votat și ce (doar Adminul vede voturile înainte de închidere), dacă voturile rămase
//      mai pot schimba capii, „Închide votul acum” și capii aleși.
//   3) Demo local (date simulate, nimic salvat).
// ══════════════════════════════════════════════════════════════════
const fmt = (ms) => (Number.isFinite(ms) ? new Date(ms).toLocaleString("ro-RO", { timeZone: "Europe/Bucharest", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");

export default function RazboiulAdminPanel({ gameweekId, savedConfig }) {
  const [prop, setProp] = useState(null);       // { matches, groups }
  const [assign, setAssign] = useState({});     // matchId → n
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null);
  const [nick, setNick] = useState({});
  const saved = savedConfig?.editions?.length === 4 ? savedConfig : null;
  const windows = status?.windows || (saved ? voteWindows(saved.editions, saved.configuredAtMs) : null);
  const now = Date.now();
  const lockedN = (n) => !!windows && windows.find((w) => w.n === n).opens <= now;

  async function propose() {
    setBusy(true); setMsg("");
    try {
      const p = await proposeEditions(gameweekId);
      if (!p.groups) { setMsg("Sunt prea puține meciuri în etapă (minimum 4)."); setBusy(false); return; }
      const a = {};
      if (saved) saved.editions.forEach((e) => e.matchIds.forEach((id) => { a[id] = e.n; }));
      p.groups.forEach((g, i) => g.forEach((id) => { if (!a[id] || !lockedN(a[id])) a[id] = saved && a[id] ? a[id] : i + 1; }));
      setProp(p); setAssign(a);
    } catch (e) { setMsg(e.message || "Nu s-au putut citi meciurile."); }
    setBusy(false);
  }
  async function save() {
    if (!prop) return;
    setBusy(true); setMsg("");
    try {
      const groups = EDITIONS.map((e) => prop.matches.filter((m) => assign[m.id] === e.n).map((m) => m.id));
      await saveEditions(gameweekId, groups, prop.matches);
      setMsg("Edițiile au fost salvate. Votul Ediției 1 e deschis (după Dezvăluire).");
    } catch (e) { setMsg(e.message || "Nu s-a putut salva."); }
    setBusy(false);
  }
  async function loadStatus() {
    setBusy(true);
    const [r, us] = await Promise.all([getShowAdmin(gameweekId), getDocs(collection(db, "users")).catch(() => null)]);
    const nk = {}; us?.docs.forEach((d) => { nk[d.id] = d.data().nickname || d.id; }); setNick(nk);
    setBusy(false);
    if (!r?.ok) { setMsg(showErrorText(r?.error)); return; }
    setStatus(r);
  }
  async function closeNow(n) {
    const o = status?.outlook;
    const miss = (o?.missing || []).map((u) => nick[u] || u).join(", ");
    if (!window.confirm(`Închizi ACUM votul Ediției ${n}?${miss ? ` N-au votat: ${miss} — capii lor se aleg din voturile celorlalți.` : ""} Capii se aleg imediat, nu se mai poate schimba, iar votul Ediției ${n + 1 <= 4 ? n + 1 : n} se deschide.`)) return;
    setBusy(true); setMsg("");
    const r = await closeShowVoteNow(gameweekId, n);
    setBusy(false);
    if (!r?.ok) { setMsg(showErrorText(r?.error)); return; }
    setStatus(r); setMsg(`✓ Votul Ediției ${n} e închis. Capii sunt aleși.`);
  }

  return (
    <div style={s.box}>
      <div style={s.title}>📺 Războiul Sărbătorilor</div>
      <div style={s.hint}>Ordinea: 1) pui cele 20 de meciuri în etapă · 2) „Împarte meciurile” → Salvează · 3) Dezvăluie Surpriza Mare. Votul fiecărei ediții se deschide când se închide cel dinainte și se închide cu o oră înaintea primului ei meci. Pop-up-ul care blochează pronosticurile: cu 48 de ore înaintea ediției.</div>

      {windows && (
        <div style={s.list}>
          {windows.map((w) => (
            <div key={w.n} style={s.item}>
              <b>E{w.n} · {EDITIONS[w.n - 1].name}</b>
              <span>{saved.editions[w.n - 1].matchIds.length} meciuri · primul {fmt(w.firstKickoffMs)}</span>
              <span>vot: {fmt(w.opens)} → {fmt(w.closes)} · blocare din {fmt(w.blockFrom)}</span>
            </div>
          ))}
        </div>
      )}

      <div style={s.row}>
        <button type="button" style={s.btn} disabled={busy} onClick={propose}>{saved ? "✏️ Modifică împărțirea" : "🗂️ Împarte meciurile în 4 ediții"}</button>
        <button type="button" style={s.btn} disabled={busy} onClick={loadStatus}>👥 Cine a votat · capii</button>
      </div>

      {prop && (
        <div style={s.list}>
          {EDITIONS.map((e) => (
            <div key={e.n} style={s.edBox}>
              <div style={s.edTitle}>E{e.n} · {e.name} {lockedN(e.n) ? "🔒 (votul a început)" : ""}</div>
              {prop.matches.filter((m) => assign[m.id] === e.n).map((m) => (
                <div key={m.id} style={s.match}>
                  <span>{bucharestDay(m.kickoffMs).slice(5)} · {m.label}</span>
                  <select value={assign[m.id]} disabled={lockedN(e.n)} onChange={(ev) => setAssign((a) => ({ ...a, [m.id]: Number(ev.target.value) }))} style={s.sel}>
                    {EDITIONS.filter((x) => !lockedN(x.n) || x.n === e.n).map((x) => <option key={x.n} value={x.n}>E{x.n}</option>)}
                  </select>
                </div>
              ))}
            </div>
          ))}
          <button type="button" style={{ ...s.btn, background: "linear-gradient(180deg,#FBE3A0,#D7A63C)", color: "#24170a" }} disabled={busy} onClick={save}>💾 Salvează edițiile</button>
        </div>
      )}

      {status && (
        <div style={s.list}>
          {EDITIONS.map((e) => {
            const c = status.capi?.[e.n];
            const o = status.outlook?.n === e.n ? status.outlook : null;
            const vs = (status.votes?.[e.n] || []).slice().sort((a, b) => (nick[a.uid] || a.uid).localeCompare(nick[b.uid] || b.uid, "ro"));
            const nm = (u) => nick[u] || u;
            return (
              <div key={e.n} style={s.item}>
                <b>E{e.n}: au votat {status.voted?.[e.n]?.length || 0}{o ? " · VOT DESCHIS" : ""}</b>
                {vs.map((v) => <span key={v.uid} style={{ fontSize: 12.5 }}>{nm(v.uid)} → {v.picks.map(nm).join(", ")}</span>)}
                {!vs.length && <span style={{ fontSize: 12 }}>—</span>}
                {o && (
                  <>
                    <span style={{ fontSize: 12.5, color: "#ffb4a8" }}>N-au votat: {o.missing.map(nm).join(", ") || "nimeni"}</span>
                    {["santa", "grinch"].map((t) => {
                      const x = o.teams[t];
                      const label = t === "santa" ? "Capii TEAM SANTA" : "Capii TEAM GRINCH";
                      return (
                        <span key={t} style={{ display: "flex", flexDirection: "column", gap: 1, marginTop: 4 }}>
                          <span style={{ fontSize: 12.5, color: x.safe ? "#9be37f" : "#F3D57E" }}>{x.safe ? `✅ ${label}: siguri, voturile rămase nu-i mai schimbă` : x.tieNow && !x.left ? `🎲 ${label}: egalitate, se trage la sorți` : `⚠️ ${label}: mai pot fi schimbați (${x.left} ${x.left === 1 ? "vot rămas" : "voturi rămase"})`}</span>
                          <span style={{ fontSize: 12.5 }}>Clasament: {(x.ranking || []).map((r, i) => `${i < 2 ? "⭐" : ""}${nm(r.uid)} ${r.votes}`).join(" · ")}</span>
                        </span>
                      );
                    })}
                    <button type="button" style={{ ...s.btn, marginTop: 6 }} disabled={busy} onClick={() => closeNow(e.n)}>⏹ Închide ACUM votul Ediției {e.n} (se aleg capii)</button>
                  </>
                )}
                {c && <span>Capi Santa: {c.santa.map(nm).join(", ")} · Grinch: {c.grinch.map(nm).join(", ")}</span>}
              </div>
            );
          })}
        </div>
      )}
      {msg && <div style={s.msg}>{msg}</div>}
    </div>
  );
}

// ── Demo local (Admin → Preview și demo-ul HTTPS): emisiune simulată, nimic salvat. ──
export function buildDemoShow(cast, startMs) {
  const T = (d, h) => startMs + d * 86400000 + h * 3600000;
  const plan = [[1, 22], [5, 16], [5, 18], [5, 20], [5, 22], [5, 23], [6, 15], [6, 17], [6, 19], [6, 21], [6, 22], [9, 20], [9, 22], [10, 19], [10, 21], [10, 22], [11, 17], [11, 19], [12, 17], [13, 19]];
  const matches = plan.map(([d, h], i) => ({ id: `m${i + 1}`, kickoffMs: T(d, h), homeTeam: ["Inter", "Hull", "Newcastle", "Tottenham", "Benfica", "Aston Villa", "Brighton", "Espanyol", "Rangers", "Chelsea", "Man City", "Everton", "Ipswich", "Coventry", "Palace", "Fulham", "Roma", "Monaco", "Villarreal", "Lens"][i], awayTeam: ["Lazio", "Liverpool", "Man City", "Brighton", "Sporting", "Liverpool", "Man Utd", "Barcelona", "Celtic", "Newcastle", "Tottenham", "Sunderland", "Brentford", "Chelsea", "Arsenal", "Arsenal", "Frosinone", "Nice", "Sevilla", "PSG"][i] }));
  return matches;
}

export function makeDemoSource(cast, uid) {
  const start = Date.parse("2026-12-21T00:00:00+02:00");
  const matches = buildDemoShow(cast, start);
  const groups = [["m1", "m2", "m3", "m4", "m5", "m6"], ["m7", "m8", "m9", "m10", "m11"], ["m12", "m13", "m14", "m15", "m16"], ["m17", "m18", "m19", "m20"]];
  const editions = groups.map((ids, i) => ({ n: i + 1, matchIds: ids, firstKickoffMs: Math.min(...ids.map((id) => matches.find((m) => m.id === id).kickoffMs)) }));
  const windows = voteWindows(editions, start);
  const now = Date.parse("2026-12-29T12:00:00+02:00"); // E1 și E2 jucate, votul E3 deschis
  const uids = Object.keys(cast);
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const capi = {};
  [1, 2].forEach((n) => {
    const votes = uids.map((v) => { const c = candidatesFor(n, v, cast, capi); const a = c[Math.floor(rnd() * c.length)]; let b = c[Math.floor(rnd() * c.length)]; if (b === a) b = c.find((x) => x !== a); return { voter: v, picks: [a, b] }; });
    capi[n] = { ...selectCapi(n, votes, cast, capi, rnd), closedAt: windows[n - 1].closes };
  });
  // meciurile E1 și E2 terminate, cu puncte simulate
  const done = new Set([...groups[0], ...groups[1]]);
  const ms = matches.map((m) => (done.has(m.id) ? { ...m, status: "finished", realScoreA: Math.floor(rnd() * 3), realScoreB: Math.floor(rnd() * 3) } : { ...m, status: "scheduled" }));
  const matchPoints = [];
  ms.filter((m) => done.has(m.id)).forEach((m) => uids.forEach((u) => {
    const r = rnd(); const exact = r > 0.9; const pts = exact ? 120 + 15 : r > 0.55 ? 70 : r > 0.3 ? 50 : r > 0.15 ? 20 : 0;
    matchPoints.push({ matchId: m.id, uid: u, points: pts + Math.floor(rnd() * 20), prediction: exact ? { scoreA: m.realScoreA, scoreB: m.realScoreB } : { scoreA: 9, scoreB: 9 }, real: { scoreA: m.realScoreA, scoreB: m.realScoreB } });
  }));
  let myVote = null;
  return {
    now,
    source: {
      async getShow() {
        const open = windows.find((w) => now >= w.opens && now < w.closes);
        return { ok: true, now, editions, windows, myTeam: cast[uid]?.team || "santa", counts: { 1: uids.length, 2: uids.length, 3: myVote ? 6 : 5, 4: 0 },
          open: open ? { n: open.n, myVote, candidates: candidatesFor(open.n, uid, cast, capi) } : null, capi };
      },
      async sendShowVote(gw, n, picks) { await new Promise((r) => setTimeout(r, 200)); myVote = picks; return { ok: true, myVote: picks }; },
      async loadShowData() { return { matchPoints, matches: ms }; },
    },
  };
}

export function RazboiulDemo({ castOverride, uidOverride, codeOverride, figureBase, assetRoot = "", inline = false }) {
  const live = useSeasonCast();
  const cast = castOverride || live.cast || {};
  const uid = uidOverride || Object.keys(cast)[0];
  const [open, setOpen] = useState(false);
  const demo = useMemo(() => (Object.keys(cast).length >= 4 ? makeDemoSource(cast, uid) : null), [cast, uid]);
  if (!demo) return <div style={s.hint}>Distribuția sezonului nu e încărcată.</div>;
  if (inline) return <RazboiulScreen gameweekId="demo" uid={uid} source={demo.source} castOverride={cast} nowOverride={demo.now} codeOverride={codeOverride} figureBase={figureBase} assetRoot={assetRoot} />;
  return (
    <>
      <button type="button" style={s.btn} onClick={() => setOpen(true)}>👁 Demo Războiul Sărbătorilor (local, date simulate)</button>
      {open && (
        <XmasGameOverlay>
          <div style={{ height: "100%", overflowY: "auto", padding: 12, background: "#07080c" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8, color: "#FBE3A0", fontSize: 13 }}>
              <span><b>DEMO</b> · ca pe 29 decembrie: E1–E2 jucate, votul E3 deschis</span>
              <button type="button" style={s.x} onClick={() => setOpen(false)}>✕</button>
            </div>
            <RazboiulScreen gameweekId="demo" uid={uid} source={demo.source} castOverride={cast} nowOverride={demo.now} codeOverride={codeOverride} figureBase={figureBase} assetRoot={assetRoot} />
          </div>
        </XmasGameOverlay>
      )}
    </>
  );
}

const s = {
  box: { marginTop: 10, padding: 12, borderRadius: 12, background: "rgba(255,255,255,.04)", border: "1px solid rgba(255,255,255,.1)", color: "#eee" },
  title: { fontWeight: 800, fontSize: 14, marginBottom: 6 },
  hint: { fontSize: 12, color: "#a9a294", lineHeight: 1.4, margin: "4px 0" },
  row: { display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 },
  btn: { minHeight: 38, padding: "0 12px", borderRadius: 10, border: "1px solid rgba(255,255,255,.2)", background: "rgba(255,255,255,.07)", color: "#eee", fontWeight: 700, fontSize: 13, cursor: "pointer" },
  list: { marginTop: 8, display: "flex", flexDirection: "column", gap: 6 },
  item: { display: "flex", flexDirection: "column", gap: 2, fontSize: 12.5, padding: "6px 8px", borderRadius: 8, background: "rgba(255,255,255,.04)" },
  edBox: { padding: 8, borderRadius: 10, background: "rgba(255,255,255,.04)" },
  edTitle: { fontWeight: 800, fontSize: 13, marginBottom: 4 },
  match: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, fontSize: 12.5, padding: "3px 0" },
  sel: { background: "#1a1d26", color: "#eee", border: "1px solid rgba(255,255,255,.2)", borderRadius: 6, padding: "2px 4px" },
  msg: { fontSize: 13, color: "#FBE3A0", marginTop: 8 },
  x: { width: 36, height: 36, borderRadius: 18, border: "1px solid rgba(255,255,255,.25)", background: "rgba(255,255,255,.08)", color: "#fff", cursor: "pointer" },
};
