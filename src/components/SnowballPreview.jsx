import { useMemo, useState } from "react";
import SnowballShow from "./SnowballShow";
import SnowballExperience from "./SnowballExperience";
import { computeSnowballDuel, SNOW_ROUNDS } from "../services/snowballLogic";
import { useXmasSound, unlockAudio } from "./xmasAudio";

// ══════════════════════════════════════════════════════════════════
// ❄️ Preview „Bătaia cu bulgări” — DOAR în Admin, 100% local (zero Firestore).
//   • Dueluri de probă (personajele reale din Sezonul 4) → ▶ vezi bătaia
//   • Alegi → Trimite → „adversarul” trimite și el → vezi bătaia cu alegerile tale
// ══════════════════════════════════════════════════════════════════
const fig = (c) => ({ neutru: `/s4/personaje/${c}_neutru.webp`, victorie: `/s4/personaje/${c}_victorie.webp`, infrangere: `/s4/personaje/${c}_infrangere.webp` });
const P = (code, name, faction) => ({ uid: code, code, name, faction, img: `/avatars/s4/mini/${code}.webp`, figure: fig(code) });
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const randomChoice = (r) => ({ hides: SNOW_ROUNDS.map((R) => [0, 1, 2].map(() => Math.floor(r() * R.spots))), throws: SNOW_ROUNDS.map((R) => [0, 1, 2].map(() => Math.floor(r() * R.spots))) });
function choicesFor(a, b, seed) {
  const r = rng(seed);
  for (let i = 0; i < 60000; i++) { const x = randomChoice(r), y = randomChoice(r); const d = computeSnowballDuel(x, y); if (d.aPoints === a && d.bPoints === b && d.aHits + d.bHits >= 5) return d; }
  return computeSnowballDuel(randomChoice(r), randomChoice(r));
}
const DUELS = [
  { A: P("luck87", "Luck87", "santa"), B: P("alex-nicoara", "Alex Nicoară", "grinch"), score: [70, 30], seed: 11 },
  { A: P("ursuleo", "Ursuleo", "grinch"), B: P("bona", "Bona", "santa"), score: [50, 50], seed: 21 },
  { A: P("vikigbt", "Vikigbt", "grinch"), B: P("ghioca", "Ghioca", "santa"), score: [100, 0], seed: 31 },
  { A: P("rzvn", "Rzvn", "santa"), B: P("cristian", "Cristian", "grinch"), score: [45, 55], seed: 41 },
];

export default function SnowballPreview() {
  const [tab, setTab] = useState("list");
  const { on, toggle } = useXmasSound();
  const duels = useMemo(() => DUELS.map((q) => ({ ...q, d: choicesFor(q.score[0], q.score[1], q.seed) })), []);
  const [open, setOpen] = useState(null);
  const [mine, setMine] = useState(null), [his, setHis] = useState(null);
  return (
    <div style={{ maxWidth: 460, margin: "0 auto" }}>
      <div style={{ display: "flex", gap: 6, marginBottom: 12 }}>
        {[["list", "🎬 Dueluri de probă"], ["pick", "🎯 Alegi și trimiți"]].map(([k, l]) => (
          <button key={k} type="button" onClick={() => setTab(k)} style={{ ...st.tab, ...(tab === k ? st.tabOn : {}) }}>{l}</button>
        ))}
      </div>
      {tab === "list" && duels.map((q, i) => (
        <div key={i} style={st.row}>
          <div style={st.names}><b>{q.A.name}</b><span style={{ color: "#8FA3C8" }}>vs</span><b>{q.B.name}</b><span style={{ color: "#8FA3C8", marginLeft: "auto" }}>{q.score[0]}–{q.score[1]}</span></div>
          <button type="button" style={st.play} onClick={() => { unlockAudio(); setOpen(i); }}>▶ Vezi bătaia</button>
        </div>
      ))}
      {tab === "pick" && (
        <SnowballExperience me={DUELS[0].A} opp={DUELS[0].B} myChoice={mine} oppChoice={his} oppSubmitted={!!his}
          onSubmit={async (draft) => { await new Promise((r) => setTimeout(r, 600)); setMine(draft); setTimeout(() => setHis(randomChoice(rng(Date.now() % 100000))), 2000); }} />
      )}
      {open != null && (
        <SnowballShow A={duels[open].A} B={duels[open].B} duel={duels[open].d} seed={`preview-${open}`} soundOn={on} onToggleSound={(v) => { if (v !== on) toggle(); }} onDone={() => setOpen(null)} />
      )}
    </div>
  );
}

const st = {
  tab: { flex: 1, padding: "10px 6px", borderRadius: 12, border: "1px solid rgba(255,255,255,0.14)", background: "rgba(255,255,255,0.04)", color: "#cfd8ea", fontWeight: 700, fontSize: 12.5 },
  tabOn: { background: "linear-gradient(180deg,#F5D77E,#E8C766)", color: "#2A1C00", border: "none" },
  row: { padding: "10px 10px 12px", marginBottom: 8, borderRadius: 14, background: "rgba(255,255,255,0.045)", border: "1px solid rgba(255,255,255,0.09)" },
  names: { display: "flex", alignItems: "center", gap: 7, fontSize: 13.5, color: "#fff" },
  play: { width: "100%", marginTop: 8, padding: "10px", borderRadius: 12, border: "none", background: "linear-gradient(180deg,#F5D77E,#E8C766)", color: "#2A1C00", fontWeight: 900, fontSize: 14 },
};
