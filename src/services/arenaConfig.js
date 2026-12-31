// ══════════════════════════════════════════════════════════════════
// ⚔️ ARENA DIN MEEREEN — Turneul celor 8 (Surpriza Mică, Sezonul 5, Etapa 1).
// Fișier comun pentru aplicație și pentru server (api/arena.js): fără Firebase, fără ferestre.
//
// Reguli (aprobate de Lu):
//   • până la primul termen: campionul (30 de puncte, definitiv după confirmare) + cele 4 sferturi (5 fiecare);
//   • după sferturi, până la al doilea termen: cele 2 semifinale (10 fiecare);
//   • după semifinale, până la al treilea termen: finala (30). Maximum 100.
//   • Fiecare luptă se decide 50–50, pe server, o singură dată, imediat după termenul rundei ei.
// Termenele: marți, joi și sâmbătă la 19:00 (ora României) din săptămâna etapei
// (gameweeks/{id}.weekStart = luni 00:00). Adminul le poate înlocui în secret/bonus → config.deadlines.
// ══════════════════════════════════════════════════════════════════

export const ARENA_TYPE_ID = "arena-meereen";
export const ARENA_NAME = "Arena din Meereen";

export const ARENA_FIGHTERS = ["caine", "brienne", "oberyn", "vierme", "loras", "rakharo", "wunwun", "arya"];
export const ARENA_FIGHTER_NAMES = {
  caine: "Câinele", brienne: "Brienne din Tarth", oberyn: "Oberyn Martell", vierme: "Viermele Cenușiu",
  loras: "Loras Tyrell", rakharo: "Rakharo", wunwun: "Wun Wun", arya: "Arya Stark",
};
export const ARENA_QF = [["caine", "brienne"], ["oberyn", "vierme"], ["loras", "rakharo"], ["wunwun", "arya"]];
export const ARENA_FIGHTS = {
  q1: { r: 1, pts: 5 }, q2: { r: 1, pts: 5 }, q3: { r: 1, pts: 5 }, q4: { r: 1, pts: 5 },
  s1: { r: 2, pts: 10 }, s2: { r: 2, pts: 10 },
  f: { r: 3, pts: 30 },
};
export const ARENA_ROUND_IDS = { 1: ["q1", "q2", "q3", "q4"], 2: ["s1", "s2"], 3: ["f"] };
export const ARENA_CHAMP_PTS = 30;

const HOUR = 3600 * 1000;
// marți 19:00, joi 19:00, sâmbătă 19:00 — față de luni 00:00
export const ARENA_DEFAULT_OFFSETS_H = [24 + 19, 72 + 19, 120 + 19];

export function arenaDeadlines(weekStartMs, override) {
  if (Array.isArray(override) && override.length === 3 && override.every((x) => Number.isFinite(x)) && override[0] < override[1] && override[1] < override[2]) return override.slice();
  if (!Number.isFinite(weekStartMs)) return null;
  return ARENA_DEFAULT_OFFSETS_H.map((h) => weekStartMs + h * HOUR);
}

// 1 = campion + sferturi deschise · 2 = semifinale deschise · 3 = finala deschisă · 4 = turneu încheiat
export function arenaPhase(now, deadlines) {
  if (now < deadlines[0]) return 1;
  if (now < deadlines[1]) return 2;
  if (now < deadlines[2]) return 3;
  return 4;
}

// Cei doi luptători ai unei lupte (pentru semifinale și finală, după rezultatele rundei de dinainte).
export function arenaPair(fight, res = {}) {
  if (fight[0] === "q") return ARENA_QF[Number(fight[1]) - 1] || [null, null];
  if (fight === "s1") return [res.q1 || null, res.q2 || null];
  if (fight === "s2") return [res.q3 || null, res.q4 || null];
  if (fight === "f") return [res.s1 || null, res.s2 || null];
  return [null, null];
}

// Poate alege jucătorul `fighter` în lupta `fight`, cât timp e deschisă runda `phase`?
export function arenaValidPick(phase, fight, fighter, res = {}) {
  const meta = ARENA_FIGHTS[fight];
  if (!meta || meta.r !== phase) return false;
  const p = arenaPair(fight, res);
  return !!fighter && (p[0] === fighter || p[1] === fighter);
}

// Ce îi mai lipsește jucătorului în runda deschisă (pentru pop-up și blocarea pronosticurilor).
export function arenaMissing(phase, entry = {}, res = {}) {
  if (phase < 1 || phase > 3) return [];
  const out = [];
  if (phase === 1 && !ARENA_FIGHTERS.includes(entry.champ)) out.push("champ");
  ARENA_ROUND_IDS[phase].forEach((id) => { if (!arenaValidPick(phase, id, entry.picks?.[id], res)) out.push(id); });
  return out;
}

// Punctele unui jucător din alegerile lui și rezultatele trase pe server.
export function arenaPoints(entry = {}, res = {}) {
  let total = 0;
  const hits = {};
  Object.keys(ARENA_FIGHTS).forEach((id) => {
    if (!res[id] || !entry.picks?.[id]) return;
    const ok = entry.picks[id] === res[id];
    hits[id] = ok;
    if (ok) total += ARENA_FIGHTS[id].pts;
  });
  let champOk = null;
  if (res.f && entry.champ) { champOk = entry.champ === res.f; if (champOk) total += ARENA_CHAMP_PTS; }
  return { total, hits, champOk };
}
