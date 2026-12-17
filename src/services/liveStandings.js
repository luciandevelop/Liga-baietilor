// ══════════════════════════════════════════════════════════════════
// 📈 CLASAMENTUL ETAPEI „DACĂ SE TERMINĂ ACUM” — pentru ecranul LIVE.
//
// = punctele DEJA VALIDATE în etapă (matchPoints, aceeași sursă ca
//   ecranul Clasament → Etapă)
// + pentru fiecare meci live, cât ar lua fiecare dacă meciul s-ar termina
//   acum: computeMatchPoints (scor + cornerele/cartonașele de acum, ×2 la
//   Joker / Meciul Săptămânii) + Lupul Singuratic — EXACT formulele de la
//   punctaj, nimic nou.
// Bonusul de podium: computeRankingBonuses (aceeași regulă ca la final).
// Doar afișare — nu scrie nimic, nu atinge punctajul real.
//
// Citiri: matchPoints ale etapei, O SINGURĂ DATĂ pe sesiune (cache în
// memorie); se reciteste doar când Adminul validează încă un meci.
// ══════════════════════════════════════════════════════════════════
import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "../firebase";
import { listActiveUserIds } from "./adminService";
import { getUserPublicProfiles } from "./profilesService";
import {
  computeMatchPoints, computeRankingBonuses, computeLoneWolfWinnerUid,
  LONE_WOLF_BONUS_POINTS, LONE_WOLF_EXCLUDED_GAMEWEEK_IDS,
} from "./scoringEngine";

const has = (v) => v !== undefined && v !== null;
// Aceeași regulă ca isMatchFinal din adminService: Final + rezultat complet.
export const isOfficialFinal = (m) => m.status === "finished" && has(m.realScoreA) && has(m.realScoreB) && has(m.realCorners) && has(m.realCards);

const cache = new Map();
export function loadValidatedPoints(gameweekId, finalMatchIds) {
  const ids = [...finalMatchIds].sort();
  const key = `${gameweekId}|${ids.join(",")}`;
  if (!cache.has(key)) {
    const p = (async () => {
      const active = await listActiveUserIds();
      const points = {};
      active.forEach((uid) => { points[uid] = 0; });
      if (ids.length) {
        const idSet = new Set(ids);
        const snap = await getDocs(query(collection(db, "matchPoints"), where("gameweekId", "==", gameweekId)));
        snap.docs.forEach((d) => {
          const mp = d.data();
          if (idSet.has(mp.matchId) && mp.uid in points) points[mp.uid] += mp.points || 0;
        });
      }
      const profiles = await getUserPublicProfiles([...active]);
      return { points, profiles };
    })();
    p.catch(() => cache.delete(key));
    cache.set(key, p);
  }
  return cache.get(key);
}

// liveMatches: [{ match, scoreA, scoreB, stats, isFeatured, reveal }]
// Întoarce rândurile sortate: { uid, nickname, avatarId, base, live, total, rank, prevRank, bonus }.
export function projectStandings(base, liveMatches, gameweekId) {
  if (!base) return null;
  const eligible = new Set(Object.keys(base.points));
  const live = {};
  eligible.forEach((uid) => { live[uid] = 0; });
  for (const lm of liveMatches) {
    const rows = lm.reveal?.rows;
    if (!rows || lm.scoreA == null || lm.scoreB == null) continue;
    const c = lm.stats?.corners;
    const realCorners = c && has(c.home) && has(c.away) ? c.home + c.away : null;
    const realCards = has(lm.stats?.cardsTotal) ? lm.stats.cardsTotal : null;
    const match = { realScoreA: lm.scoreA, realScoreB: lm.scoreB, realCorners, realCards };
    for (const r of rows) {
      if (!eligible.has(r.uid)) continue;
      const isJoker = lm.reveal.jokerUids?.has(r.uid) || lm.reveal.jokerExtraUids?.has(r.uid);
      const res = computeMatchPoints({ prediction: { scoreA: r.scoreA, scoreB: r.scoreB, corners: r.corners, cards: r.cards }, match, isFeatured: lm.isFeatured, isJoker });
      if (res) live[r.uid] += res.total;
    }
    if (!LONE_WOLF_EXCLUDED_GAMEWEEK_IDS.has(gameweekId)) {
      const wolf = computeLoneWolfWinnerUid(lm.scoreA, lm.scoreB, rows.map((r) => ({ userId: r.uid, scoreA: r.scoreA, scoreB: r.scoreB })), eligible);
      if (wolf) live[wolf] += LONE_WOLF_BONUS_POINTS;
    }
  }
  const before = computeRankingBonuses([...eligible].map((uid) => ({ uid, pointsFromMatches: base.points[uid] })));
  const prevRank = Object.fromEntries(before.map((r) => [r.uid, r.rank]));
  const flatBefore = new Set(before.map((r) => r.rank)).size <= 1; // toți la egalitate (ex. început de etapă) → fără săgeți
  const after = computeRankingBonuses([...eligible].map((uid) => ({ uid, pointsFromMatches: base.points[uid] + live[uid] })));
  return after
    .map((r) => ({
      uid: r.uid,
      nickname: base.profiles[r.uid]?.nickname || "?",
      avatarId: base.profiles[r.uid]?.avatarId ?? null,
      base: base.points[r.uid],
      live: live[r.uid],
      total: r.pointsFromMatches,
      rank: r.rank,
      prevRank: flatBefore ? null : prevRank[r.uid],
      bonus: r.rankingBonus,
    }))
    .sort((a, b) => a.rank - b.rank || a.nickname.localeCompare(b.nickname));
}
