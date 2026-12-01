// ══════════════════════════════════════════════════════════════════
// 🎲 TRAGEREA LA SORȚI — sistem UNIVERSAL pentru toate surprizele cu dueluri.
// Logică PURĂ (fără Firestore): aceeași funcție rulează pe server
// (api/draw.js, aleatoriu criptografic) și în demo/teste.
//
// Rezultatul e o ORDINE a jucătorilor. Motoarele existente ale jocurilor
// formează deja perechile/echipele din ordine (consecutiv), deci nimic
// din mecanica lor nu se schimbă — doar sursa ordinii:
//   pairs  (1v1):  [A,B, A,B, …]          → perechi (i, i+1)
//   teams  (2v2):  [A,A,B,B, A,A,B,B, …]  → grupe de 4: echipa 1 = primii 2, echipa 2 = ultimii 2
//   halves:        [A…A, B…B]             → prima jumătate vs a doua
// Mod „classic”: amestecare simplă (aceeași regulă de perechi ca până acum).
// Mod „faction”: adversarii din tabere opuse, coechipierii din aceeași tabără.
// Tabere inegale → REFUZ (fără reguli automate de compensare).
// ══════════════════════════════════════════════════════════════════

export const DRAW_MODES = ["classic", "faction"];
export const DRAW_FORMATS = ["pairs", "teams", "halves"];

export function cryptoRandom() {
  const x = new Uint32Array(1);
  globalThis.crypto.getRandomValues(x);
  return x[0] / 4294967296;
}

export function shuffle(list, rng = cryptoRandom) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Împarte participanții pe tabere. teamOf: { uid: "santa" | "grinch" }.
export function splitByTeam(uids, teamOf, teamOrder) {
  const [ta, tb] = teamOrder;
  const A = [], B = [], unassigned = [];
  uids.forEach((u) => { const t = teamOf[u]; if (t === ta) A.push(u); else if (t === tb) B.push(u); else unassigned.push(u); });
  return { A, B, unassigned };
}

// Verifică dacă tragerea pe tabere e posibilă. Nu repară nimic automat.
export function checkFaction(uids, teamOf, teamOrder, format) {
  const { A, B, unassigned } = splitByTeam(uids, teamOf, teamOrder);
  if (unassigned.length) return { ok: false, error: "unassigned", A, B, unassigned };
  if (A.length !== B.length) return { ok: false, error: "unequal", A, B, unassigned };
  if (format === "teams" && A.length % 2 !== 0) return { ok: false, error: "teams_odd", A, B, unassigned };
  if (A.length === 0) return { ok: false, error: "empty", A, B, unassigned };
  return { ok: true, A, B, unassigned };
}

export function drawOrder({ uids, mode, format, teamOf = {}, teamOrder = ["santa", "grinch"], rng = cryptoRandom }) {
  if (!DRAW_MODES.includes(mode)) return { ok: false, error: "mode" };
  if (!DRAW_FORMATS.includes(format)) return { ok: false, error: "format" };
  const list = [...new Set((uids || []).filter((u) => typeof u === "string" && u))].sort();
  if (list.length === 0) return { ok: false, error: "empty" };

  if (mode === "classic") return { ok: true, order: shuffle(list, rng) };

  const chk = checkFaction(list, teamOf, teamOrder, format);
  if (!chk.ok) return chk;
  const A = shuffle(chk.A, rng);
  const B = shuffle(chk.B, rng);
  const order = [];
  if (format === "pairs") A.forEach((u, i) => order.push(u, B[i]));
  else if (format === "teams") for (let i = 0; i < A.length; i += 2) order.push(A[i], A[i + 1], B[i], B[i + 1]);
  else order.push(...A, ...B);
  return { ok: true, order };
}

// Pentru afișare/jurnal — aceeași regulă ca motoarele existente.
export function pairsFromOrder(order) {
  const pairs = []; let bye = null;
  for (let i = 0; i < order.length; i += 2) {
    if (i + 1 < order.length) pairs.push([order[i], order[i + 1]]); else bye = order[i];
  }
  return { pairs, bye };
}
export function teamsFromOrder(order) {
  const groups = [];
  for (let i = 0; i + 3 < order.length; i += 4) groups.push([[order[i], order[i + 1]], [order[i + 2], order[i + 3]]]);
  return { groups, rest: order.slice(groups.length * 4) };
}
export function halvesFromOrder(order) {
  const top = Math.ceil(order.length / 2);
  return { top: order.slice(0, top), bottom: order.slice(top) };
}

// Mesaje pentru Admin / jucători.
export const DRAW_ERRORS = {
  unassigned: "Unii jucători nu au tabără (nu fac parte din distribuția sezonului).",
  unequal: "Taberele nu sunt egale — tragerea Santa vs Grinch nu se poate face. Decizi tu cum procedăm.",
  teams_odd: "La 2v2, fiecare tabără trebuie să aibă număr par de jucători.",
  empty: "Nu există jucători pentru tragere.",
  mode: "Mod de tragere necunoscut.",
  format: "Format de tragere necunoscut.",
};

// Forma salvată în jurnal (Firestore nu acceptă liste în liste).
export function shapeResult(format, order) {
  if (format === "pairs") { const { pairs, bye } = pairsFromOrder(order); return { pairs: pairs.map(([a, b]) => ({ a, b })), bye }; }
  if (format === "teams") { const { groups, rest } = teamsFromOrder(order); return { groups: groups.map(([x, y]) => ({ teamA: x, teamB: y })), rest }; }
  return { halves: halvesFromOrder(order) };
}

// Miezul serverului (folosit identic de api/draw.js și de demo):
// users = [{ uid, nickname, status }], castDoc = seasonNumbers/<sezon> (pentru modul pe tabere).
export function buildDrawLog({ gameweekId, slot, mode, format, cfg, users, castDoc, rng, createdBy }) {
  const nick = {}; const active = [];
  users.forEach((u) => { nick[u.uid] = u.nickname || u.uid; if ((u.status || "active") === "active") active.push(u.uid); });
  const teamOf = {};
  if (mode === "faction") {
    if (!castDoc?.active || !castDoc.cast) return { ok: false, error: "season_inactive" };
    Object.entries(castDoc.cast).forEach(([u, c]) => { teamOf[u] = c.team; });
  }
  const d = drawOrder({ uids: active, mode, format, teamOf, teamOrder: cfg.teamOrder, rng });
  if (!d.ok) {
    return { ok: false, error: d.error, unassigned: (d.unassigned || []).map((u) => nick[u]), counts: d.A ? { [cfg.teams[cfg.teamOrder[0]].short]: d.A.length, [cfg.teams[cfg.teamOrder[1]].short]: d.B.length } : null };
  }
  return {
    ok: true,
    log: {
      gameweekId, slot, mode, format, season: cfg.key,
      participants: [...active].sort().map((u) => ({ uid: u, nickname: nick[u], team: teamOf[u] || null })),
      order: d.order,
      ...shapeResult(format, d.order),
      method: "server-crypto",
      createdBy,
    },
  };
}
