// ═════════════════════════════════════════════════════════════════
// 🎤 COLINDĂTORII (Jocurile de sărbători, 25–27 dec) — LOGICA PURĂ.
// Fără Firebase: o folosesc serverul (api/xmas, aleatoriu criptografic) și demo-ul.
//
// Regulile:
//  • Ulița are 5 rânduri a câte 4 case. Pe fiecare rând alegi o casă (o singură dată).
//    Case care te primesc: 3, 3, 2, 2, 1 (din 4) — restul te gonesc.
//  • Te primește: +5 PCT. Te gonește: pierzi o viață. Ai 2 vieți; a doua pierdută = 0 PCT.
//  • Te poți opri oricând după prima casă, cu ce ai strâns. La 20 PCT jocul se termină singur.
//  • După rândul 5 jocul se termină cu punctele strânse.
//  • În spatele ușilor stau personaje din tabăra adversă (4 diferite pe fiecare rând).
// Cu jocul cel mai prudent (te oprești când rămâi cu o viață): 0 PCT 6,2% · 5 PCT 37,5% ·
// 10 PCT 28,1% · 15 PCT 14,1% · 20 PCT 14,1% — media 9,6.
// ═════════════════════════════════════════════════════════════════

export const COLIND_ROWS = [3, 3, 2, 2, 1];
export const COLIND_HOUSES = 4;
export const COLIND_LIVES = 2;
export const COLIND_STEP_PTS = 5;
export const COLIND_MAX = 20;

class ColindError extends Error { constructor(code) { super(code); this.code = code; } }

function shuffle(list, rng) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// Configurația ascunsă (stă DOAR pe server). hostPool = personajele adverse (minim 4).
export function makeColindSecret(rng, hostPool) {
  if (!Array.isArray(hostPool) || hostPool.length < COLIND_HOUSES) throw new ColindError("hosts");
  return {
    rows: COLIND_ROWS.map((good) => shuffle([...Array(good).fill(true), ...Array(COLIND_HOUSES - good).fill(false)], rng)),
    hosts: COLIND_ROWS.map(() => shuffle(hostPool, rng).slice(0, COLIND_HOUSES)),
  };
}

export function initialColindState() {
  return { step: 0, phase: "play", row: 0, lives: COLIND_LIVES, points: 0, picks: [], ended: null, reveal: null, auto: false };
}

function finish(st, secret, ended, points) {
  return { ...st, phase: "done", ended, points, reveal: secret.rows.map((r, i) => ({ good: r, hosts: secret.hosts[i] })) };
}

// Bate la o ușă pe rândul curent. `step` = pasul văzut de client (o cerere retrimisă nu contează de două ori).
export function applyKnock(st, secret, house, step = st.step) {
  if (step !== st.step) throw new ColindError("stale");
  if (st.phase !== "play") throw new ColindError("phase");
  const h = Number(house);
  if (!Number.isInteger(h) || h < 0 || h >= COLIND_HOUSES) throw new ColindError("house");
  const good = !!secret.rows[st.row][h];
  const pick = { row: st.row, house: h, good, host: secret.hosts[st.row][h] };
  let next = { ...st, step: st.step + 1, picks: [...st.picks, pick] };
  if (good) {
    next.points = st.points + COLIND_STEP_PTS;
    if (next.points >= COLIND_MAX) return finish(next, secret, "max", COLIND_MAX);
  } else {
    next.lives = st.lives - 1;
    if (next.lives <= 0) return finish(next, secret, "bust", 0);
  }
  next.row = st.row + 1;
  if (next.row >= COLIND_ROWS.length) return finish(next, secret, "end", next.points);
  return next;
}

// Se oprește cu punctele strânse (doar după prima casă).
export function applyStop(st, secret, step = st.step) {
  if (step !== st.step) throw new ColindError("stale");
  if (st.phase !== "play") throw new ColindError("phase");
  if (!st.picks.length) throw new ColindError("no_pick");
  return finish({ ...st, step: st.step + 1 }, secret, "stop", st.points);
}

// Joc început și neterminat la termen: se oprește cu ce a strâns (varianta prudentă).
export function autoFinishColind(st, secret) {
  if (st.phase === "done") return st;
  return { ...finish({ ...st, step: st.step + 1 }, secret, "auto", st.points), auto: true };
}

// Ce vede telefonul: personajele de pe rândul curent; ușile bune apar doar la final.
export function publicColindView(st, secret) {
  return { ...st, hosts: st.phase === "play" ? secret.hosts[st.row] : null, goodLeft: st.phase === "play" ? COLIND_ROWS[st.row] : null };
}
