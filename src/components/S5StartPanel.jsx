import { useEffect, useState } from "react";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase";
import {
  listSeasons, listGameweeks, finalizeGameweek, isGameweekReadyToResolve,
  republishAllMatchPointsForGameweek, bulkCreateMatches, setFeaturedMatches,
} from "../services/adminService";
import {
  getWeeklySurprise, getSecretMain, getSecretBonus, configureSurprise,
  revealMain, revealBonus, resolveMain, resolveBonus,
} from "../services/surprisesService";
import { adminPoll, closePoll, markPollApplied } from "../services/pollService";
import { BATTLE_TYPE_ID } from "../services/battleConfig";
import { ARENA_TYPE_ID } from "../services/arenaConfig";

// ══════════════════════════════════════════════════════════════════
// 🚀 PORNEȘTE SEZONUL 5 — un singur buton, în capul Adminului.
// Face pe rând (și sare peste ce e deja făcut, deci se poate apăsa de mai multe ori):
//   1. închide Etapa 4 din Sezonul 4: punctele meciurilor, Surpriza Mare și Mică rezolvate, etapa finalizată;
//   2. aplică votul Etapei 1 (îl închide dacă e încă deschis): meciurile câștigătoare + Meciurile Săptămânii;
//   3. Surprizele Etapei 1: Bătălia caselor (Mare) + Arena din Meereen (Mică), alese și dezvăluite;
//   4. lansează tema Sezonului 5 pentru toți.
// Pașii 2–4 pornesc doar după ce Sezonul 4 e închis.
// ══════════════════════════════════════════════════════════════════
const startOf = (s) => (s?.startDate?.toMillis ? s.startDate.toMillis() : 0);

async function inspect() {
  const seasons = await listSeasons();
  const sorted = [...seasons].sort((a, b) => startOf(b) - startOf(a));
  const s5 = sorted.find((s) => /poate anul/i.test(s.name || "")) || sorted[0] || null;
  const s4 = s5 ? sorted.find((s) => startOf(s) < startOf(s5)) || null : null;
  const g4 = s4 ? (await listGameweeks(s4.id)).slice(-1)[0] || null : null;
  const g5 = s5 ? (await listGameweeks(s5.id)).find((g) => Number(g.number) === 1) || null : null;
  const out = { s4, s5, g4, g5 };
  out.s4Done = g4?.status === "completed";
  out.s4Ready = g4 && !out.s4Done ? await isGameweekReadyToResolve(g4.id).catch(() => false) : false;
  if (g5) {
    const v = await adminPoll(g5.id).catch(() => null);
    out.poll = v?.poll ? v : null;
    out.pub5 = await getWeeklySurprise(g5.id);
    out.main5 = await getSecretMain(g5.id);
    out.bonus5 = await getSecretBonus(g5.id);
  }
  const s5doc = await getDoc(doc(db, "seasonNumbers", "season5")).catch(() => null);
  const d = s5doc?.exists() ? s5doc.data() : {};
  out.castN = d.cast ? Object.keys(d.cast).length : 0;
  out.launched = d.active === true;
  return out;
}

function topBy(cands, counts, idOf, n) {
  return cands.map((c, i) => ({ c, i, v: counts[idOf(c)] || 0 })).sort((a, b) => b.v - a.v || a.i - b.i).slice(0, n).map((x) => x.c);
}

// Panoul are sens doar până la finalul Sezonului 5 (1 februarie 2027); după aceea dispare din Admin.
const S5_END = Date.UTC(2027, 1, 1);

export default function S5StartPanel() {
  if (Date.now() > S5_END) return null;
  return <S5StartInner />;
}

function S5StartInner() {
  const [st, setSt] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState([]);
  const load = () => inspect().then(setSt).catch((e) => setErr(e.message || String(e)));
  useEffect(() => { load(); }, []);

  if (err && !st) return <div style={box}><div style={title}>🚀 Pornește Sezonul 5</div><div style={bad}>Nu am putut verifica: {err}</div></div>;
  if (!st) return <div style={box}><div style={title}>🚀 Pornește Sezonul 5</div><div style={muted}>Se verifică…</div></div>;

  const pollDone = !st.poll || st.poll.poll.status === "applied";
  const surDone = !!(st.pub5?.mainRevealed && st.pub5?.bonusRevealed);
  const allDone = st.s4Done && pollDone && surDone && st.launched;
  const rows = [
    ["Închide Etapa 4 din Sezonul 4", st.s4Done ? "ok" : st.s4Ready ? "todo" : "wait",
      st.s4Done ? "finalizată" : st.s4Ready ? "punctele, Surprizele și finalizarea" : !st.g4 ? "nu găsesc etapa" : "mai sunt meciuri nejucate"],
    ["Votul Etapei 1", pollDone ? "ok" : "todo",
      !st.poll ? "fără vot" : pollDone ? "aplicat" : st.poll.poll.status === "open" ? `îl închid și aplic (${st.poll.voted.length} voturi)` : "aplic câștigătorii"],
    ["Surprizele Etapei 1", surDone ? "ok" : st.g5 ? "todo" : "wait",
      surDone ? "dezvăluite" : st.g5 ? "Bătălia caselor + Arena din Meereen" : "nu găsesc Etapa 1"],
    ["Tema Sezonului 5 pentru toți", st.launched ? "ok" : st.castN >= 16 ? "todo" : "wait",
      st.launched ? "lansată" : st.castN >= 16 ? "header, avatare, case, ceremonia" : `casele: ${st.castN}/16`],
  ];
  const canRun = !busy && !allDone && st.g5 && (st.s4Done || st.s4Ready);

  async function run() {
    if (!window.confirm("Pornești Sezonul 5?\n\nÎnchid Etapa 4 din Sezonul 4, aplic votul, dezvălui Bătălia caselor și Arena din Meereen și lansez tema pentru toți.")) return;
    setBusy(true); setLog([]); setErr("");
    const say = (t) => setLog((l) => [...l, t]);
    try {
      const s = await inspect();
      // 1 · Sezonul 4, Etapa 4 (dacă ceva de aici nu merge, spun ce e, dar Sezonul 5 pornește oricum)
      let s4Problem = "";
      if (!s.s4Done) {
        if (!(await isGameweekReadyToResolve(s.g4.id))) throw new Error("Etapa 4 din Sezonul 4 mai are meciuri nejucate. Încearcă după ultimul meci.");
        try {
          say("⏳ Recalculez punctele meciurilor din Etapa 4…");
          await republishAllMatchPointsForGameweek(s.g4.id);
          const p4 = await getWeeklySurprise(s.g4.id);
          if (p4?.mainRevealed && !p4?.mainResolved) { say("⏳ Rezolv Surpriza Mare din Etapa 4…"); await resolveMain(s.g4.id); }
          if (p4?.bonusRevealed && !p4?.bonusResolved) { say("⏳ Rezolv Surpriza Mică din Etapa 4…"); await resolveBonus(s.g4.id); }
          say("⏳ Finalizez Etapa 4…");
          await finalizeGameweek(s.g4.id);
          say("✅ Sezonul 4 e închis.");
        } catch (e) {
          s4Problem = e.message || String(e);
          say("⚠️ Sezonul 4 nu s-a putut închide încă — merg mai departe cu Sezonul 5.");
        }
      }
      const g5 = s.g5.id;
      // 2 · Votul
      const v = await adminPoll(g5).catch(() => null);
      if (v?.poll && v.poll.status !== "applied") {
        if (v.poll.status === "open") { say("⏳ Închid votul…"); await closePoll(g5); }
        const fill = topBy(v.poll.fill.candidates, v.results.fill, (c) => c.key, v.poll.fill.slots);
        const motw = topBy(v.poll.motw.candidates, v.results.motw, (c) => c.matchId, v.poll.motw.pick).map((c) => c.matchId);
        if (fill.length) {
          const groups = {};
          fill.forEach((c) => { (groups[c.competitionName] = groups[c.competitionName] || []).push(c.line); });
          const text = Object.entries(groups).map(([comp, lines]) => (comp ? `# ${comp}\n` : "") + lines.join("\n")).join("\n");
          const r = await bulkCreateMatches(g5, text);
          say(`✅ Meciuri adăugate din vot: ${r?.created ?? fill.length} (${fill.map((c) => `${c.homeTeam} – ${c.awayTeam}`).join(", ")}).`);
        }
        if (motw.length) { await setFeaturedMatches(g5, motw); say("✅ Meciurile Săptămânii sunt setate."); }
        await markPollApplied(g5);
      }
      // 3 · Surprizele
      const pub = await getWeeklySurprise(g5);
      const cfg = {};
      if (!pub?.mainRevealed) cfg.mainType = BATTLE_TYPE_ID;
      if (!pub?.bonusRevealed) cfg.bonusType = ARENA_TYPE_ID;
      if (cfg.mainType || cfg.bonusType) await configureSurprise(g5, cfg);
      if (!pub?.mainRevealed) { say("⏳ Dezvălui Bătălia caselor…"); await revealMain(g5); say("✅ Bătălia caselor e dezvăluită."); }
      if (!pub?.bonusRevealed) { say("⏳ Dezvălui Arena din Meereen…"); await revealBonus(g5); say("✅ Arena din Meereen e dezvăluită."); }
      // 4 · Tema
      if (!s.launched) {
        if (s.castN < 16) throw new Error(`Casele nu sunt salvate (${s.castN}/16): Admin → Jucători → Sezonul 5.`);
        await setDoc(doc(db, "seasonNumbers", "season5"), { active: true, activatedAt: serverTimestamp() }, { merge: true });
        say("✅ Tema Sezonului 5 e lansată pentru toți.");
      }
      say("🎉 Gata! Închide aplicația de tot și deschide-o din nou ca să vezi Sezonul 5.");
      if (s4Problem) setErr(`Sezonul 4: ${s4Problem} Apasă din nou butonul după ce rezolvi asta.`);
    } catch (e) {
      setErr(e.message || String(e));
    }
    setBusy(false);
    load();
  }

  if (allDone && !log.length) return <div style={{ ...box, padding: "10px 14px" }}><div style={{ ...muted, color: "#7fe0a0" }}>✅ Sezonul 5 a pornit: Sezonul 4 închis, votul aplicat, Surprizele dezvăluite, tema lansată.</div></div>;

  return (
    <div style={box}>
      <div style={title}>🚀 Pornește Sezonul 5</div>
      <div style={muted}>Un singur buton. Ce e deja făcut sar peste; îl poți apăsa din nou dacă ceva nu merge.</div>
      <div style={{ marginTop: 10 }}>
        {rows.map(([t, k, d]) => (
          <div key={t} style={row}>
            <span style={{ width: 22 }}>{k === "ok" ? "✅" : k === "todo" ? "⬜" : "⏸"}</span>
            <span style={{ flex: 1 }}><b style={{ color: "#fff" }}>{t}</b><br /><span style={muted}>{d}</span></span>
          </div>
        ))}
      </div>
      {!allDone && (
        <button type="button" disabled={!canRun} onClick={run} style={{ ...btn, opacity: canRun ? 1 : 0.5, cursor: canRun ? "pointer" : "default" }}>
          {busy ? "Se pornește…" : "🚀 PORNEȘTE SEZONUL 5"}
        </button>
      )}
      {!canRun && !busy && !allDone && !st.s4Done && !st.s4Ready && <div style={{ ...muted, marginTop: 8 }}>Butonul se activează după ultimul meci din Etapa 4 a Sezonului 4.</div>}
      {log.map((l, i) => <div key={i} style={{ ...muted, color: "#E2D9C3", marginTop: 6 }}>{l}</div>)}
      {err && <div style={bad}>⚠️ {err}</div>}
    </div>
  );
}

const box = { margin: "0 0 14px", padding: 14, borderRadius: 16, border: "1px solid rgba(224,188,74,0.6)", background: "radial-gradient(ellipse at top, rgba(224,188,74,0.16), rgba(14,12,10,0.9) 75%)" };
const title = { fontWeight: 900, fontSize: 16, color: "#F3D98A", marginBottom: 4 };
const muted = { fontSize: 12.5, color: "#C9C2B0", lineHeight: 1.45 };
const bad = { marginTop: 8, fontSize: 13, color: "#ffb4a8", lineHeight: 1.45 };
const row = { display: "flex", gap: 8, alignItems: "flex-start", padding: "7px 0", borderTop: "1px solid rgba(255,255,255,0.07)", fontSize: 13.5 };
const btn = { marginTop: 12, width: "100%", minHeight: 56, borderRadius: 14, border: 0, fontWeight: 900, fontSize: 17, letterSpacing: ".04em", color: "#14110a", background: "linear-gradient(180deg, #F3D98A, #C99A2E)" };
