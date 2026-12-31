// ══════════════════════════════════════════════════════════════════
// ⚔️ BĂTĂLIA CASELOR — Surpriza Mare a Sezonului 5 (regulile aprobate, aceleași ca în demo-ul din Admin).
// Casele se bat 2 contra 2: perechea cu mai multe puncte în etapă ia 150 de fiecare (egal 75).
// Casa cu totalul mai mare al celor 4 ia încă 50 de fiecare (egal 25), 3 puncte în grupă și regiunea.
// Fișier comun, fără Firebase: îl folosesc Dezvăluirea/Rezolvarea (Admin) și ecranul jucătorilor.
// ══════════════════════════════════════════════════════════════════
export const BATTLE_TYPE_ID = "batalia-caselor";
export const BATTLE_NAME = "Bătălia caselor";
export const BATTLE_PTS = { pair: 150, pairTie: 75, house: 50, houseTie: 25 };

// Programul grupei (aprobat 28 dec 2026). Etapa 4 = finalele, după clasamentul grupei.
export const BATTLE_MATCHUPS = {
  1: [["stark", "lannister"], ["baratheon", "targaryen"]],
  2: [["stark", "baratheon"], ["lannister", "targaryen"]],
  3: [["stark", "targaryen"], ["lannister", "baratheon"]],
};

// Tragerea oficială din 30 decembrie 2026 (Etapa 1), pe codurile imaginilor: [stânga, stânga, dreapta, dreapta].
const OFFICIAL_DRAW = {
  1: [
    [["utzy", "cristian", "ursuleo", "doctoru"], ["sammy20", "luck87", "pannnnn", "vladinhuu"]],
    [["alex-nicoara", "bogdanb", "adireal", "rzvn"], ["ghioca", "sexu-ciobanu", "vikigbt", "bona"]],
  ],
};

function shuffled(a) {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; }
  return x;
}

// Configurația înghețată la Dezvăluire: casele (uid-uri), perechile și codurile imaginilor.
// cast = seasonNumbers/season5.cast (uid → { team, code, ... }).
export function battleBuildConfig(cast, stage) {
  const matchups = BATTLE_MATCHUPS[stage];
  if (!matchups) throw new Error(`Bătălia caselor: etapa ${stage} nu are program de grupă (finalele se fac separat).`);
  if (!cast || !Object.keys(cast).length) throw new Error("Bătălia caselor: distribuția caselor nu e salvată (Admin → Jucători → Sezonul 5).");
  const codes = {}, byCode = {}, houses = {};
  Object.entries(cast).forEach(([uid, c]) => {
    if (!c?.team) return;
    (houses[c.team] = houses[c.team] || []).push(uid);
    if (c.code) { codes[uid] = c.code; byCode[c.code] = uid; }
  });
  const fights = matchups.map(([l, r], fi) => {
    const lIds = houses[l] || [], rIds = houses[r] || [];
    if (!lIds.length || !rIds.length) throw new Error(`Bătălia caselor: casa ${!lIds.length ? l : r} nu are jucători în distribuție.`);
    let pairs;
    const off = OFFICIAL_DRAW[stage]?.[fi];
    const offUids = off ? off.map((q) => q.map((code) => byCode[code])) : null;
    if (offUids && offUids.every((q) => q.every(Boolean))) {
      pairs = offUids;
    } else {
      // Fără tragere oficială: perechi la întâmplare în fiecare casă (2 + 2).
      const a = shuffled(lIds), b = shuffled(rIds);
      pairs = [[a[0], a[1], b[0], b[1]].filter(Boolean), [a[2], a[3], b[2], b[3]].filter(Boolean)];
    }
    return { l, r, lIds, rIds, pairs: pairs.map((q) => ({ a: q.slice(0, 2), b: q.slice(2) })) };
  });
  return { stage, fights, codes };
}

const sum = (ids, pts) => ids.reduce((s, u) => s + (pts[u] || 0), 0);
// Cine conduce: la număr egal de jucători, totalul; altfel media (ca la Duelul de echipe).
function lead(aIds, bIds, pts) {
  const a = sum(aIds, pts), b = sum(bIds, pts);
  const x = aIds.length === bIds.length ? a : a / (aIds.length || 1);
  const y = aIds.length === bIds.length ? b : b / (bIds.length || 1);
  return { a, b, w: x > y ? "a" : y > x ? "b" : null };
}

// Punctele fiecăruia + rezumatul bătăliilor (pentru grupă și hartă).
export function battleOutcome(config, pts) {
  const byUid = {}, fights = [];
  (config?.fights || []).forEach((f) => {
    const h = lead(f.lIds, f.rIds, pts);
    const houseW = h.w === "a" ? f.l : h.w === "b" ? f.r : null;
    const houseOf = (u) => (f.lIds.includes(u) ? f.l : f.r);
    (f.pairs || []).forEach((p) => {
      const d = lead(p.a, p.b, pts);
      const give = (ids, side, own, opp) => ids.forEach((u) => {
        const duel = d.w === null ? BATTLE_PTS.pairTie : d.w === side ? BATTLE_PTS.pair : 0;
        const house = houseW === null ? BATTLE_PTS.houseTie : houseW === houseOf(u) ? BATTLE_PTS.house : 0;
        byUid[u] = { duel, house, total: duel + house, pairScore: own, oppScore: opp };
      });
      give(p.a, "a", d.a, d.b);
      give(p.b, "b", d.b, d.a);
    });
    fights.push({ l: f.l, r: f.r, a: h.a, c: h.b, w: houseW });
  });
  return { byUid, fights };
}
