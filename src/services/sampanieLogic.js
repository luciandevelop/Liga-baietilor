// ═════════════════════════════════════════════════════════════════
// 🍾 ȘAMPANIA (Jocurile de sărbători, 28–31 dec) — LOGICA PURĂ.
// Fără Firebase: o folosesc serverul (api/xmas, aleatoriu criptografic) și demo-ul.
//
// Regulile (aprobate):
//  • 4 runde = 4 momente ale petrecerii (22:00 · 23:00 · 23:59 · 00:00), câte 4 pahare.
//  • Pahare cu șampanie: 3, 2, 2, 1 (din 4). Restul: oțet / pahar spart.
//  • Alegi câte un pahar pe rundă: șampanie +5 PCT, altfel 0. Fără vieți, fără oprire:
//    se joacă toate cele 4 runde. Maxim 20 PCT.
// Probabilități: 0 PCT 4,69% · 5 PCT 25% · 10 PCT 40,63% · 15 PCT 25% · 20 PCT 4,69% — media 10.
// ═════════════════════════════════════════════════════════════════

export const SAMPANIE_ROUNDS = [3, 2, 2, 1];
export const SAMPANIE_GLASSES = 4;
export const SAMPANIE_PTS = 5;
export const SAMPANIE_MOMENTS = ["22:00 · APERITIVUL", "23:00 · PETRECEREA", "23:59 · NUMĂRĂTOAREA", "00:00 · LA MULȚI ANI!"];

class SampanieError extends Error { constructor(code) { super(code); this.code = code; } }
function shuffle(list, rng) { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// hostPool = personajele adverse: câte un „barman” pe rundă.
export function makeSampanieSecret(rng, hostPool) {
  if (!Array.isArray(hostPool) || hostPool.length < 1) throw new SampanieError("hosts");
  const hosts = shuffle(hostPool, rng);
  return {
    rounds: SAMPANIE_ROUNDS.map((good) => shuffle([...Array(good).fill(true), ...Array(SAMPANIE_GLASSES - good).fill(false)], rng)),
    hosts: SAMPANIE_ROUNDS.map((_, i) => hosts[i % hosts.length]),
  };
}
export function initialSampanieState() {
  return { step: 0, phase: "play", round: 0, points: 0, picks: [], reveal: null, auto: false };
}
function finish(st, secret) { return { ...st, phase: "done", reveal: secret.rounds }; }

export function applyGlass(st, secret, glass, step = st.step) {
  if (step !== st.step) throw new SampanieError("stale");
  if (st.phase !== "play") throw new SampanieError("phase");
  const g = Number(glass);
  if (!Number.isInteger(g) || g < 0 || g >= SAMPANIE_GLASSES) throw new SampanieError("glass");
  const good = !!secret.rounds[st.round][g];
  const next = { ...st, step: st.step + 1, picks: [...st.picks, { round: st.round, glass: g, good, host: secret.hosts[st.round] }], points: st.points + (good ? SAMPANIE_PTS : 0), round: st.round + 1 };
  return next.round >= SAMPANIE_ROUNDS.length ? finish(next, secret) : next;
}

// Joc început și neterminat la termen: rundele rămase se aleg la întâmplare.
export function autoFinishSampanie(st, secret, rng) {
  let s = st;
  while (s.phase === "play") s = applyGlass(s, secret, Math.floor(rng() * SAMPANIE_GLASSES));
  return { ...s, auto: true };
}

export function publicSampanieView(st, secret) {
  return { ...st, host: st.phase === "play" ? secret.hosts[st.round] : null, goodLeft: st.phase === "play" ? SAMPANIE_ROUNDS[st.round] : null, roundReveal: st.picks.length ? secret.rounds[st.picks[st.picks.length - 1].round] : null };
}
