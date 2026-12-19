// ═════════════════════════════════════════════════════════════════
// 📺 RĂZBOIUL SĂRBĂTORILOR — calculul emisiunii (PUR, fără Firebase).
// Aceleași funcții pentru ecranul jucătorilor, Admin și Rezolvare: o singură sursă de adevăr.
// Intrări: edițiile (meciurile lor), capii aleși pe server, distribuția (tabere), punctele
// publicate pe meci (matchPoints — deja cu Meciul Săptămânii, Joker și Lupul Singuratic) și
// starea meciurilor. Contează DOAR meciurile validate (Final).
// ═════════════════════════════════════════════════════════════════
import { EDITIONS, TEAMS, TROPHY_BONUS, TROPHY_TIE, membersOf, edition as edMeta } from "./showConfig.js";

function seededRank(seed, uid) {
  let h = 2166136261; for (const c of `${seed}_${uid}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
}
const isExact = (mp) => mp?.prediction && mp?.real && mp.prediction.scoreA === mp.real.scoreA && mp.prediction.scoreB === mp.real.scoreB;
// a/b vs c/d fără erori de rotunjire
const cmpFrac = (a, b, c, d) => a * d - c * b;

// Un singur meci: e închis (nu mai produce puncte)? e validat (Final)?
export function matchState(m) {
  const final = m.status === "finished" && m.realScoreA != null && m.realScoreB != null;
  const dead = m.status === "cancelled" || m.status === "postponed";
  return { final, closed: final || dead };
}

export function computeEdition({ ed, capi, cast, matchPoints, matches, seed = "show" }) {
  const meta = edMeta(ed.n);
  const ids = new Set(ed.matchIds || []);
  const ms = (matches || []).filter((m) => ids.has(m.id)).sort((a, b) => (a.kickoffMs || 0) - (b.kickoffMs || 0));
  const finalIds = ms.filter((m) => matchState(m).final).map((m) => m.id);
  const finished = ms.length > 0 && ms.every((m) => matchState(m).closed);
  const fin = new Set(finalIds);
  const pts = {}, exact = {}, perMatch = {};
  Object.keys(cast || {}).forEach((u) => { pts[u] = 0; exact[u] = 0; });
  (matchPoints || []).forEach((mp) => {
    if (!fin.has(mp.matchId) || !(mp.uid in pts)) return;
    pts[mp.uid] += mp.points || 0;
    if (isExact(mp)) exact[mp.uid] += 1;
    (perMatch[mp.matchId] = perMatch[mp.matchId] || []).push(mp);
  });
  const team = {};
  TEAMS.forEach((t) => {
    const members = membersOf(cast, t);
    const sum = members.reduce((a, u) => a + (pts[u] || 0), 0);
    const capiSum = (capi?.[t] || []).reduce((a, u) => a + (pts[u] || 0), 0);
    team[t] = { members: members.length, sum, capiSum, raw: sum + capiSum, score: members.length ? (sum + capiSum) / members.length : 0 };
  });
  const c = cmpFrac(team.santa.raw, Math.max(1, team.santa.members), team.grinch.raw, Math.max(1, team.grinch.members));
  const leader = finalIds.length === 0 ? null : c > 0 ? "santa" : c < 0 ? "grinch" : "tie";
  const winner = !finished ? null : finalIds.length === 0 ? "tie" : leader;
  const bonus = { santa: 0, grinch: 0 };
  if (winner === "tie") { bonus.santa = meta.tie; bonus.grinch = meta.tie; } else if (winner) bonus[winner] = meta.win;
  const capiAll = new Set([...(capi?.santa || []), ...(capi?.grinch || [])]);
  const order = (list, dir = 1) => list.slice().sort((a, b) => (dir * ((pts[b] || 0) - (pts[a] || 0))) || (dir * ((exact[b] || 0) - (exact[a] || 0))) || (seededRank(`${seed}_${ed.n}`, a) - seededRank(`${seed}_${ed.n}`, b)));
  let distinctions = null;
  if (finalIds.length) {
    const everyone = Object.keys(cast || {});
    const capiList = [...capiAll];
    distinctions = {
      omul: order(everyone)[0] || null,
      // adversarii au votat pe cine credeau SLAB → țeapa = capul votat de adversari care a făcut cele mai multe puncte;
      // coechipierii au votat pe cine credeau BUN → țeapa = capul votat de coechipieri care a făcut cele mai puține.
      teapa: capiList.length ? (meta.vote === "adversari" ? order(capiList)[0] : order(capiList, -1)[0]) : null,
      erou: order(everyone.filter((u) => !capiAll.has(u)))[0] || null,
    };
  }
  return { n: ed.n, name: meta.name, matches: ms, matchCount: ms.length, validated: finalIds.length, finished, pts, exact, team, leader, winner, bonus, distinctions, perMatch, finalIds };
}

// Toată emisiunea: edițiile + trofeul + punctele finale pe jucător.
export function computeShow({ editions, capiByN, cast, matchPoints, matches, seed = "show" }) {
  const eds = EDITIONS.map((e) => {
    const ed = (editions || []).find((x) => x.n === e.n) || { n: e.n, matchIds: [] };
    return computeEdition({ ed, capi: capiByN?.[e.n], cast, matchPoints, matches, seed });
  });
  const totals = { santa: 0, grinch: 0 };
  eds.forEach((r) => { totals.santa += r.bonus.santa; totals.grinch += r.bonus.grinch; });
  const allDone = eds.every((r) => r.finished);
  // Cât mai poate lua fiecare din edițiile neterminate (pentru „trofeul e deja decis”).
  const remaining = eds.filter((r) => !r.finished).reduce((a, r) => a + edMeta(r.n).win, 0);
  let trophy = null, trophyBy = null, decidedEarly = false;
  if (totals.santa !== totals.grinch && Math.abs(totals.santa - totals.grinch) > remaining) { trophy = totals.santa > totals.grinch ? "santa" : "grinch"; trophyBy = "bonusuri"; decidedEarly = !allDone; }
  else if (allDone) {
    if (totals.santa !== totals.grinch) { trophy = totals.santa > totals.grinch ? "santa" : "grinch"; trophyBy = "bonusuri"; }
    else {
      const avg = { santa: 0, grinch: 0 };
      eds.filter((r) => r.validated > 0).forEach((r) => { avg.santa += r.team.santa.score / r.validated; avg.grinch += r.team.grinch.score / r.validated; });
      const d = Math.round((avg.santa - avg.grinch) * 1e9);
      trophy = d > 0 ? "santa" : d < 0 ? "grinch" : "tie"; trophyBy = d === 0 ? "egalitate" : "medie";
    }
  }
  const trophyBonus = { santa: 0, grinch: 0 };
  if (trophy === "tie") { trophyBonus.santa = TROPHY_TIE; trophyBonus.grinch = TROPHY_TIE; } else if (trophy) trophyBonus[trophy] = TROPHY_BONUS;
  const points = {};
  Object.keys(cast || {}).forEach((u) => {
    const t = cast[u]?.team; if (t !== "santa" && t !== "grinch") return;
    points[u] = eds.reduce((a, r) => a + r.bonus[t], 0) + trophyBonus[t];
  });
  return { editions: eds, totals, trophy, trophyBy, trophyBonus, decidedEarly, allDone, points };
}

// Momentele emisiunii (REZUMATUL), în ordinea meciurilor validate ale unei ediții.
export function editionMoments({ result, capi, cast, activeUids }) {
  const out = [];
  const capiAll = new Set([...(capi?.santa || []), ...(capi?.grinch || [])]);
  const run = { santa: 0, grinch: 0 }; const members = { santa: membersOf(cast, "santa").length || 1, grinch: membersOf(cast, "grinch").length || 1 };
  let lead = null, maxDeficit = { santa: 0, grinch: 0 };
  const active = activeUids ? new Set(activeUids) : null;
  result.finalIds.forEach((mid) => {
    const list = result.perMatch[mid] || [];
    const exacts = list.filter((mp) => isExact(mp));
    exacts.forEach((mp) => out.push({ type: capiAll.has(mp.uid) ? "exact_cap" : "exact", matchId: mid, uid: mp.uid }));
    const pool = active ? exacts.filter((mp) => active.has(mp.uid)) : exacts;
    if (pool.length === 1) out.push({ type: "lup", matchId: mid, uid: pool[0].uid });
    [...capiAll].forEach((u) => { const mp = list.find((x) => x.uid === u); if (!mp || !mp.points) out.push({ type: "cap_zero", matchId: mid, uid: u }); });
    list.forEach((mp) => { const t = cast?.[mp.uid]?.team; if (t === "santa" || t === "grinch") run[t] += (mp.points || 0) * (capiAll.has(mp.uid) ? 2 : 1); });
    const s = run.santa / members.santa, g = run.grinch / members.grinch;
    const now = s > g ? "santa" : g > s ? "grinch" : "tie";
    ["santa", "grinch"].forEach((t) => { const other = t === "santa" ? g : s, mine = t === "santa" ? s : g; maxDeficit[t] = Math.max(maxDeficit[t], other - mine); });
    if (lead && now !== "tie" && now !== lead && lead !== "tie") {
      out.push({ type: maxDeficit[now] >= 30 ? "revenire" : "lider", matchId: mid, team: now, score: { santa: s, grinch: g } });
    } else if (!lead && now !== "tie") out.push({ type: "lider", matchId: mid, team: now, score: { santa: s, grinch: g }, first: true });
    if (now !== "tie") lead = now;
  });
  if (result.finished) out.push({ type: "final", team: result.winner });
  return out;
}
