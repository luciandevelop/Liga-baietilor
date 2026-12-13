// ══════════════════════════════════════════════════════════════════
// ❄️ BĂTAIA CU BULGĂRI (Sezonul 4) — funcții PURE, fără Firebase.
//
// Regulile aprobate de Lu (10 dec 2026):
//   • 3 runde. În fiecare rundă: te ascunzi de 3 ori și arunci 3 bulgări
//     (aruncarea i a ta lovește dacă ghicești ascunzătoarea i a lui).
//   • Locuri de ascuns: runda 1 = 4, runda 2 = 3, runda 3 = 3.
//   • Valoare: 20 / 30 / 50. Cine nimerește de mai multe ori ia TOATĂ
//     runda; la egalitate (1–1, 0–0 …) runda se împarte 10–10 / 15–15 / 25–25.
//   • Maxim 100; punctele duelului se împart mereu între cei doi.
//   • Cine nu joacă: 0; adversarul lui ia 50 (ca la Penalty).
//
// Stocare: ACELAȘI format ca Penalty (penaltyChoices/{uid}: { shots[5],
// defends[5] }), ca regulile Firestore existente să rămână neatinse:
//   shots[r]   = "a-b-c"  (unde arunci, pe rând, în runda r)
//   defends[r] = "a-b-c"  (unde te ascunzi, pe rând, în runda r)
//   pozițiile 3 și 4 = "-" (nefolosite).
// ══════════════════════════════════════════════════════════════════

export const SNOWBALL_TYPE_ID = "snowball-fight";
export const SNOWBALL_NAME = "Bătaia cu bulgări";

// Ascunzătorile (aceleași în toate rundele; rundele 2–3 folosesc primele 3).
export const SNOW_SPOTS = [
  { id: 0, key: "brad", label: "Brad", emoji: "🎄" },
  { id: 1, key: "om", label: "Om de zăpadă", emoji: "⛄" },
  { id: 2, key: "sanie", label: "Sanie", emoji: "🛷" },
  { id: 3, key: "casuta", label: "Căsuța", emoji: "🏠" },
];

export const SNOW_ROUNDS = [
  { n: 1, name: "Runda 1", spots: 4, value: 20 },
  { n: 2, name: "Runda 2", spots: 3, value: 30 },
  { n: 3, name: "Finala", spots: 3, value: 50 },
];
export const SNOW_THROWS = 3;
export const SNOW_ABSENT_WIN = 50; // adversarul celui care n-a jucat

// { throws: [[..3],[..3],[..3]], hides: [[..3],[..3],[..3]] } → { shots[5], defends[5] }
export function encodeSnowball({ throws, hides }) {
  const pack = (rows) => [...rows.map((r) => r.join("-")), "-", "-"];
  return { shots: pack(throws), defends: pack(hides) };
}

export function decodeSnowball(doc) {
  if (!doc) return null;
  const un = (arr) => SNOW_ROUNDS.map((_, r) => String(arr?.[r] ?? "").split("-").map((x) => Number(x)));
  return { throws: un(doc.shots), hides: un(doc.defends) };
}

export function validateSnowball(choice) {
  if (!choice || !Array.isArray(choice.throws) || !Array.isArray(choice.hides)) return false;
  return SNOW_ROUNDS.every((round, r) => [choice.throws[r], choice.hides[r]].every((row) =>
    Array.isArray(row) && row.length === SNOW_THROWS && row.every((x) => Number.isInteger(x) && x >= 0 && x < round.spots)));
}

// A și B = alegeri decodate. Întoarce detaliul pe runde + punctele fiecăruia.
export function computeSnowballDuel(A, B) {
  let aPoints = 0, bPoints = 0, aHitsTotal = 0, bHitsTotal = 0;
  const rounds = SNOW_ROUNDS.map((round, r) => {
    const throws = [];
    let aHits = 0, bHits = 0;
    for (let t = 0; t < SNOW_THROWS; t++) {
      const aThrow = A.throws[r][t], bHide = B.hides[r][t];
      const bThrow = B.throws[r][t], aHide = A.hides[r][t];
      const aHit = aThrow === bHide, bHit = bThrow === aHide;
      if (aHit) aHits++;
      if (bHit) bHits++;
      throws.push({ aThrow, bHide, aHit, bThrow, aHide, bHit });
    }
    let aGain, bGain, winner;
    if (aHits > bHits) { aGain = round.value; bGain = 0; winner = "A"; }
    else if (bHits > aHits) { aGain = 0; bGain = round.value; winner = "B"; }
    else { aGain = round.value / 2; bGain = round.value / 2; winner = "tie"; }
    aPoints += aGain; bPoints += bGain; aHitsTotal += aHits; bHitsTotal += bHits;
    return { ...round, throws, aHits, bHits, aGain, bGain, winner };
  });
  return { rounds, aPoints, bPoints, aHits: aHitsTotal, bHits: bHitsTotal };
}
