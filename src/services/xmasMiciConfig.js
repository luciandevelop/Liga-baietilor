// ═════════════════════════════════════════════════════════════════
// 🎄 JOCURILE DE SĂRBĂTORI — surpriza mică a Etapei 4 (Sezonul 4).
// Patru jocuri scurte, câte unul pe rând, în calendarul aprobat.
// Fișier PUR (fără Firebase): îl folosesc și serverul (api/xmas.js) și aplicația.
//   • fiecare joc: 0–20 PCT, se joacă o singură dată;
//   • tabăra cu mai multe puncte în total: +20 PCT pentru TOȚI membrii ei
//     (și pentru cei care n-au jucat); egalitate: +10 PCT pentru toți.
// ═════════════════════════════════════════════════════════════════

export const XMAS_MICI_TYPE_ID = "sarbatori-mici";
export const XMAS_MICI_NAME = "Jocurile de sărbători";
export const XMAS_GAME_MAX = 20;
export const XMAS_TEAM_BONUS = 20;
export const XMAS_TIE_BONUS = 10;

// Orele sunt ale României (UTC+2). `ready` = jocul e gata în aplicație.
export const XMAS_GAMES = [
  { id: "porc", name: "Porcul Norocos", emoji: "🐷", days: "21–24 decembrie", unlock: "21 decembrie", start: "2026-12-21T00:00:00+02:00", end: "2026-12-24T23:59:59+02:00", ready: true },
  { id: "colind", name: "Colindătorii", emoji: "🎤", days: "25–27 decembrie", unlock: "25 decembrie", start: "2026-12-25T00:00:00+02:00", end: "2026-12-27T23:59:59+02:00", ready: false },
  { id: "sampanie", name: "Șampania", emoji: "🍾", days: "28–31 decembrie", unlock: "28 decembrie", start: "2026-12-28T00:00:00+02:00", end: "2026-12-31T23:59:59+02:00", ready: false },
  { id: "mahmureala", name: "Mahmureala", emoji: "🤢", days: "1–3 ianuarie", unlock: "1 ianuarie", start: "2027-01-01T00:00:00+02:00", end: "2027-01-03T23:59:59+02:00", ready: false },
];

export const xmasGame = (id) => XMAS_GAMES.find((g) => g.id === id) || null;

// "soon" (încă nu a început) · "open" (se joacă) · "over" (s-a încheiat)
export function xmasGamePhase(game, nowMs = Date.now()) {
  if (!game) return "soon";
  if (nowMs < Date.parse(game.start)) return "soon";
  if (nowMs > Date.parse(game.end)) return "over";
  return "open";
}

// Bonusul taberei: totals = { santa: n, grinch: n } → { santa: pct, grinch: pct }
export function xmasTeamBonus(totals) {
  const a = totals.santa || 0, b = totals.grinch || 0;
  if (a === b) return { santa: XMAS_TIE_BONUS, grinch: XMAS_TIE_BONUS };
  return a > b ? { santa: XMAS_TEAM_BONUS, grinch: 0 } : { santa: 0, grinch: XMAS_TEAM_BONUS };
}
