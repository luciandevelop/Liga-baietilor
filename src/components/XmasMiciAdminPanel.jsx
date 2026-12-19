import { useMemo, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { auth, db } from "../firebase";
import PorcNorocosGame from "./PorcNorocosGame";
import ColindatoriiGame from "./ColindatoriiGame";
import SampaniaGame from "./SampaniaGame";
import { applyGlass, initialSampanieState, makeSampanieSecret, publicSampanieView } from "../services/sampanieLogic";
import { applyKnock, applyStop, initialColindState, makeColindSecret, publicColindView } from "../services/colindLogic";
import { XmasGameOverlay, XmasGamesStrip, buildGameCast, figureCodeOf } from "./XmasMiciHub";
import { useSeasonCast } from "./SeasonIdentity";
import { applyDecision, applySell, initialPorcState, makePorcSecret, publicPorcView } from "../services/porcNorocosLogic";
import { getXmasResults, porcServerAdapter, resetXmasTest, xmasErrorText } from "../services/xmasMiciService";

// ══════════════════════════════════════════════════════════════════
// 🎄 JOCURILE DE SĂRBĂTORI — Admin.
//   • Demo local: jocul real, cu logica rulată pe telefon. Nimic salvat, nicio înscriere, niciun punct.
//   • Test pe server: același server ca jucătorii, pe o „etapă” de test (test-porc). Fără puncte.
//   • Cine a jucat: punctele fiecăruia + bonusul taberei (citite de pe server).
// ══════════════════════════════════════════════════════════════════
const TEST_GW = "test-porc";

function localPorcAdapter(gameCast, myTeam) {
  const pool = Object.keys(gameCast).filter((id) => gameCast[id].team !== myTeam);
  const secret = makePorcSecret(Math.random, pool.length >= 3 ? pool : Object.keys(gameCast));
  let st = initialPorcState();
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  return {
    async load() { await wait(100); return publicPorcView(st, secret); },
    async sell(pig, step) { await wait(150); st = applySell(st, secret, pig, step); return publicPorcView(st, secret); },
    async decide(choice, step) { await wait(150); st = applyDecision(st, secret, choice, step); return publicPorcView(st, secret); },
  };
}

function localColindAdapter(gameCast, myTeam) {
  const pool = Object.keys(gameCast).filter((id) => gameCast[id].team !== myTeam);
  const secret = makeColindSecret(Math.random, pool.length >= 4 ? pool : Object.keys(gameCast));
  let st = initialColindState();
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  return {
    async load() { await wait(100); return publicColindView(st, secret); },
    async knock(house, step) { await wait(150); st = applyKnock(st, secret, house, step); return publicColindView(st, secret); },
    async stop(step) { await wait(150); st = applyStop(st, secret, step); return publicColindView(st, secret); },
  };
}

function localSampanieAdapter(gameCast, myTeam) {
  const pool = Object.keys(gameCast).filter((id) => gameCast[id].team !== myTeam);
  const secret = makeSampanieSecret(Math.random, pool.length ? pool : Object.keys(gameCast).length ? Object.keys(gameCast) : ["barman"]);
  let st = initialSampanieState();
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  return {
    async load() { await wait(100); return publicSampanieView(st, secret); },
    async glass(glass, step) { await wait(150); st = applyGlass(st, secret, glass, step); return publicSampanieView(st, secret); },
  };
}

function useMe() {
  const { cfg, cast } = useSeasonCast();
  const uid = auth.currentUser?.uid;
  const gameCast = useMemo(() => buildGameCast(cfg, cast), [cfg, cast]);
  const mine = cast?.[uid];
  const me = mine ? { figureCode: figureCodeOf(mine.avatarId), team: mine.team } : { figureCode: null, team: "santa" };
  return { gameCast, me, uid };
}

// Demo local (și pentru secțiunea de Preview din Admin): ecranul cu cele 4 jocuri + Porcul jucabil.
export function XmasMiciDemo() {
  const { gameCast, me, uid } = useMe();
  const [open, setOpen] = useState(false);
  const [game, setGame] = useState(null);
  const [n, setN] = useState(0);
  const [which, setWhich] = useState("porc");
  const start = (id = which) => { const g = id === "colind" || id === "sampanie" ? id : "porc"; setWhich(g); setGame(g === "colind" ? localColindAdapter(gameCast, me.team) : g === "sampanie" ? localSampanieAdapter(gameCast, me.team) : localPorcAdapter(gameCast, me.team)); setN((x) => x + 1); };
  // În demo, Porcul apare deschis indiferent de dată.
  const demoNow = Date.parse("2026-12-22T12:00:00+02:00");
  return (
    <>
      <button type="button" style={s.btn} onClick={() => setOpen(true)}>👁 Demo „Jocurile de sărbători” (local, fără puncte)</button>
      {open && (
        <XmasGameOverlay>
          <div style={s.demoWrap}>
            <div style={s.demoBar}><b>DEMO</b> · așa văd jucătorii surpriza mică (în demo, jocurile gata sunt deschise oricând)<button type="button" style={s.x} onClick={() => setOpen(false)}>✕</button></div>
            <XmasGamesStrip statusOf={() => null} onPlay={(id) => start(id)} now={demoNow} forceOpen />
          </div>
          {game && (
            <div style={{ position: "absolute", inset: 0, zIndex: 2 }}>
              {which === "sampanie" ? <SampaniaGame key={n} adapter={game} me={me} cast={gameCast} onClose={() => setGame(null)} onReplay={() => start("sampanie")} />
                : which === "colind"
                ? <ColindatoriiGame key={n} adapter={game} me={me} cast={gameCast} onClose={() => setGame(null)} onReplay={() => start("colind")} />
                : <PorcNorocosGame key={n} adapter={game} me={me} cast={gameCast} layoutSeed={`demo_${uid}_${n}`} onClose={() => setGame(null)} onReplay={() => start("porc")} />}
            </div>
          )}
        </XmasGameOverlay>
      )}
    </>
  );
}

export default function XmasMiciAdminPanel({ gameweekId }) {
  const { gameCast, me, uid } = useMe();
  const [testOpen, setTestOpen] = useState(0);
  const [msg, setMsg] = useState("");
  const [rows, setRows] = useState(null);
  const [busy, setBusy] = useState(false);
  const testAdapter = useMemo(() => porcServerAdapter(TEST_GW), [testOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  async function loadResults() {
    setBusy(true); setMsg("");
    const [r, us] = await Promise.all([getXmasResults(gameweekId), getDocs(collection(db, "users")).catch(() => null)]);
    setBusy(false);
    if (!r?.ok) { setMsg(xmasErrorText(r?.error)); return; }
    const nick = {}; us?.docs.forEach((d) => { nick[d.id] = d.data().nickname || d.id; });
    setRows({ ...r, rows: r.rows.map((x) => ({ ...x, nickname: nick[x.uid] || x.uid })).sort((a, b) => b.final - a.final) });
  }
  async function resetTest() {
    setBusy(true); const r = await resetXmasTest(TEST_GW); setBusy(false);
    setMsg(r?.ok ? "Testul a fost șters. Poți juca din nou pe server." : xmasErrorText(r?.error));
  }

  return (
    <div style={s.box}>
      <div style={s.title}>🎄 Jocurile de sărbători — Porcul Norocos (21–24 dec)</div>
      <div style={s.hint}>Nu trebuie pornit nimic: după Dezvăluire, fiecare jucător își începe singur jocul (norocul se trage pe server). Colindătorii (25–27 dec) și Șampania (28–31 dec) se deschid singure la data lor; Mahmureala apare „Vine în curând”.</div>
      <div style={s.row}>
        <XmasMiciDemo />
      </div>
      <div style={s.row}>
        <button type="button" style={s.btn} onClick={() => setTestOpen((x) => x + 1)}>🧪 Test pe serverul real (fără puncte)</button>
        <button type="button" style={s.btn} disabled={busy} onClick={resetTest}>↺ Șterge testul meu</button>
      </div>
      <div style={s.row}>
        <button type="button" style={s.btn} disabled={busy} onClick={loadResults}>👥 Cine a jucat și cu cât</button>
      </div>
      {msg && <div style={s.msg}>{msg}</div>}
      {rows && (
        <div style={s.list}>
          <div style={s.sum}>Santa: <b>{rows.totals.santa}</b> · Grinch: <b>{rows.totals.grinch}</b> → bonus Santa +{rows.teamBonus.santa}, Grinch +{rows.teamBonus.grinch}</div>
          {rows.rows.map((r) => (
            <div key={r.uid} style={s.item}>
              <span>{r.nickname}</span>
              <span style={{ color: r.team === "grinch" ? "#86E05F" : "#F0C45A" }}>{r.team || "—"}</span>
              <span>{r.games.porc ? (r.games.porc.done ? `🐷 ${r.games.porc.points}${r.games.porc.auto ? " (auto)" : ""}` : "🐷 în joc") : "🐷 —"}</span>
              <span><b>{r.final}</b></span>
            </div>
          ))}
          <div style={s.hint}>După 24 decembrie, jocurile începute și neterminate se termină automat la prima citire (se acceptă oferta, dacă există). Cine n-a jucat: 0.</div>
        </div>
      )}
      {testOpen > 0 && (
        <XmasGameOverlay>
          <PorcNorocosGame key={testOpen} adapter={testAdapter} me={me} cast={gameCast} layoutSeed={`${TEST_GW}_${uid}`}
            errorText={xmasErrorText} onClose={() => setTestOpen(0)} />
        </XmasGameOverlay>
      )}
    </div>
  );
}

const s = {
  box: { marginTop: 10, padding: 12, borderRadius: 12, background: "rgba(255,255,255,.04)", border: "1px solid rgba(255,255,255,.1)" },
  title: { fontWeight: 800, fontSize: 14, marginBottom: 6 },
  hint: { fontSize: 12, color: "#a9a294", lineHeight: 1.4, margin: "4px 0" },
  row: { display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 },
  btn: { minHeight: 38, padding: "0 12px", borderRadius: 10, border: "1px solid rgba(255,255,255,.2)", background: "rgba(255,255,255,.07)", color: "#eee", fontWeight: 700, fontSize: 13, cursor: "pointer" },
  msg: { fontSize: 13, color: "#FBE3A0", marginTop: 8 },
  list: { marginTop: 8, display: "flex", flexDirection: "column", gap: 4 },
  sum: { fontSize: 13, marginBottom: 4 },
  item: { display: "grid", gridTemplateColumns: "1.4fr .7fr 1fr .5fr", gap: 6, fontSize: 13, padding: "4px 0", borderBottom: "1px solid rgba(255,255,255,.06)" },
  demoWrap: { height: "100%", overflowY: "auto", padding: 14, background: "radial-gradient(ellipse at top, #1a1410, #060606)", color: "#F5F1E6" },
  demoBar: { display: "flex", alignItems: "center", gap: 8, fontSize: 13, marginBottom: 6, color: "#FBE3A0" },
  x: { marginLeft: "auto", width: 36, height: 36, borderRadius: 18, border: "1px solid rgba(255,255,255,.25)", background: "rgba(255,255,255,.08)", color: "#fff", cursor: "pointer" },
};
