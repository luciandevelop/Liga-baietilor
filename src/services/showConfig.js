// ═════════════════════════════════════════════════════════════════
// 📺 RĂZBOIUL SĂRBĂTORILOR — Christmas & New Year Special (Surpriza Mare, Etapa 4, Sezonul 4).
// Fișier PUR (fără Firebase): îl folosesc serverul (api/xmas.js), aplicația și Adminul.
//
// Regulile aprobate de Lu:
//  • 4 ediții; meciurile etapei se împart pe zile (Bucureşti), în 4 grupuri cât mai egale.
//  • Ediția câștigată: 25 / 35 / 35 / 45 PCT pentru fiecare membru; egal: 13 / 18 / 18 / 23.
//  • Trofeul: tabăra cu mai multe puncte din bonusurile edițiilor → +60 pentru fiecare membru;
//    egal → media scorurilor pe meci validat; tot egal → +30 fiecare. Maxim individual 200.
//  • În fiecare ediție, 2 CAPI DE AFIȘ pe tabără (4 în total), aleși prin vot:
//    E1 adversari · E2 adversari (fără capii din E1) · E3 coechipieri · E4 coechipieri (fără capii din E3).
//    Fără autovot. Egalitate sau lipsă de voturi → tragere la sorți pe server, dintre eligibili.
//  • Votul unei ediții se deschide când se închide votul ediției dinainte (E1: când Adminul
//    împarte meciurile) și se închide cu o oră înaintea primului meci al ediției.
//  • Pop-up-ul care blochează pronosticurile pornește cu 48 de ore înaintea primului meci al ediției.
//  • Scorul taberei = (punctele tuturor membrilor + punctele celor 2 capi) / numărul membrilor.
// ═════════════════════════════════════════════════════════════════

export const SHOW_TYPE_ID = "razboiul-sarbatorilor";
export const SHOW_NAME = "Războiul Sărbătorilor";
export const SHOW_SUB = "Christmas & New Year Special";
export const HOST_NAME = "Nan Degru";

export const EDITIONS = [
  { n: 1, name: "MAREA DESCHIDERE", decor: "gala", win: 25, tie: 13, vote: "adversari", exclude: null },
  { n: 2, name: "CRĂCIUN SUB ASEDIU", decor: "asediu", win: 35, tie: 18, vote: "adversari", exclude: 1 },
  { n: 3, name: "REVELION EXPLOZIV", decor: "revelion", win: 35, tie: 18, vote: "coechipieri", exclude: null },
  { n: 4, name: "BĂTĂLIA FINALĂ", decor: "arena", win: 45, tie: 23, vote: "coechipieri", exclude: 3 },
];
export const TROPHY_BONUS = 60;
export const TROPHY_TIE = 30;
export const CAPI_PER_TEAM = 2;
export const VOTE_CLOSE_BEFORE_MS = 60 * 60 * 1000;
export const BLOCK_BEFORE_MS = 48 * 60 * 60 * 1000;
// Jocurile mici: blocarea vine în ultimele 24 de ore ale jocului (decizia lui Lu, 22 dec) — atunci se blochează
// pronosticurile, Clasamentul și Live-ul pentru cine încă n-a jucat.
export const GAME_BLOCK_BEFORE_END_MS = 24 * 60 * 60 * 1000;
export const TEAMS = ["santa", "grinch"];
export const otherTeam = (t) => (t === "santa" ? "grinch" : "santa");
export const edition = (n) => EDITIONS.find((e) => e.n === Number(n)) || null;

// Ziua calendaristică în România (YYYY-MM-DD).
const DAY_FMT = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit" });
export const bucharestDay = (ms) => DAY_FMT.format(new Date(ms));

// Împarte meciurile (id + kickoffMs) în 4 ediții consecutive. Meciurile din aceeași zi rămân
// împreună; grupurile sunt cât mai egale ca număr de meciuri. Dacă sunt mai puțin de 4 zile,
// împarte după oră. Întoarce [[id…], [id…], [id…], [id…]] sau null (prea puține meciuri).
export function splitEditions(matches) {
  const list = (matches || []).filter((m) => m && m.id && Number.isFinite(m.kickoffMs)).sort((a, b) => a.kickoffMs - b.kickoffMs || String(a.id).localeCompare(String(b.id)));
  if (list.length < 4) return null;
  const days = [];
  list.forEach((m) => { const d = bucharestDay(m.kickoffMs); const last = days[days.length - 1]; if (last && last.day === d) last.ids.push(m.id); else days.push({ day: d, ids: [m.id] }); });
  const units = days.length >= 4 ? days.map((d) => d.ids) : list.map((m) => [m.id]);
  const n = units.length, target = list.length / 4;
  const pre = [0]; units.forEach((u) => pre.push(pre[pre.length - 1] + u.length));
  const cost = (i, j) => { const c = pre[j] - pre[i]; return (c - target) ** 2; };
  // dp[k][j] = cel mai mic cost pentru primele j unități în k grupuri
  const INF = 1e18, dp = Array.from({ length: 5 }, () => Array(n + 1).fill(INF)), cut = Array.from({ length: 5 }, () => Array(n + 1).fill(-1));
  dp[0][0] = 0;
  for (let k = 1; k <= 4; k++) for (let j = k; j <= n - (4 - k); j++) for (let i = k - 1; i < j; i++) {
    const v = dp[k - 1][i] + cost(i, j);
    if (v < dp[k][j] - 1e-9) { dp[k][j] = v; cut[k][j] = i; }
  }
  const groups = []; let j = n;
  for (let k = 4; k >= 1; k--) { const i = cut[k][j]; groups.unshift(units.slice(i, j).flat()); j = i; }
  return groups;
}

// Ferestrele de vot. editions: [{ n, firstKickoffMs }], configuredAtMs = când s-au împărțit meciurile.
// closeEarly: { n: ms } — Adminul a închis votul mai devreme (atunci se alege capii și se deschide votul următor).
export function voteWindows(editions, configuredAtMs, closeEarly = null) {
  let prevClose = configuredAtMs;
  return EDITIONS.map((e) => {
    const ed = (editions || []).find((x) => x.n === e.n);
    const first = ed?.firstKickoffMs ?? Infinity;
    const opens = e.n === 1 ? configuredAtMs : prevClose;
    const early = Number(closeEarly?.[e.n]);
    const closes = Number.isFinite(early) ? Math.max(opens, Math.min(first - VOTE_CLOSE_BEFORE_MS, early)) : first - VOTE_CLOSE_BEFORE_MS;
    prevClose = closes;
    return { n: e.n, opens, closes, blockFrom: Math.max(opens, first - BLOCK_BEFORE_MS), firstKickoffMs: first };
  });
}
export function votePhase(win, nowMs) {
  if (!win) return "soon";
  if (nowMs < win.opens) return "soon";
  if (nowMs >= win.closes) return "closed";
  return "open";
}

export const teamOf = (cast, uid) => (cast?.[uid]?.team === "santa" || cast?.[uid]?.team === "grinch" ? cast[uid].team : null);
export const membersOf = (cast, team) => Object.keys(cast || {}).filter((u) => cast[u]?.team === team).sort();
const capiSet = (capi) => new Set([...(capi?.santa || []), ...(capi?.grinch || [])]);

// Candidații eligibili dintr-o tabără pentru o ediție (toți membrii, și inactivi, minus capii exclusi).
export function poolFor(n, team, cast, capiByN = {}) {
  const e = edition(n); if (!e) return [];
  const ex = e.exclude ? capiSet(capiByN[e.exclude]) : new Set();
  return membersOf(cast, team).filter((u) => !ex.has(u));
}
// Pe cine poate vota un jucător în ediția n.
export function candidatesFor(n, voterUid, cast, capiByN = {}) {
  const e = edition(n), my = teamOf(cast, voterUid);
  if (!e || !my) return [];
  const target = e.vote === "adversari" ? otherTeam(my) : my;
  return poolFor(n, target, cast, capiByN).filter((u) => u !== voterUid);
}
export function validVote(n, voterUid, picks, cast, capiByN = {}) {
  if (!Array.isArray(picks) || picks.length !== 2 || picks[0] === picks[1]) return false;
  const ok = new Set(candidatesFor(n, voterUid, cast, capiByN));
  return picks.every((p) => ok.has(p));
}

// Selecția capilor la închiderea votului. votes: [{ voter, picks }]. rng: () => [0,1).
export function selectCapi(n, votes, cast, capiByN, rng) {
  const e = edition(n);
  const out = { n, santa: [], grinch: [], tally: {}, draws: [] };
  const shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  TEAMS.forEach((team) => {
    const pool = poolFor(n, team, cast, capiByN);
    const tally = Object.fromEntries(pool.map((u) => [u, 0]));
    (votes || []).forEach((v) => {
      if (!validVote(n, v.voter, v.picks, cast, capiByN)) return;
      v.picks.forEach((p) => { if (p in tally) tally[p] += 1; });
    });
    Object.assign(out.tally, tally);
    const levels = [...new Set(Object.values(tally))].sort((a, b) => b - a);
    const chosen = [];
    for (const lvl of levels) {
      if (chosen.length >= CAPI_PER_TEAM) break;
      const group = pool.filter((u) => tally[u] === lvl);
      const room = CAPI_PER_TEAM - chosen.length;
      if (group.length <= room) chosen.push(...group);
      else {
        const picked = shuffle(group).slice(0, room);
        chosen.push(...picked);
        out.draws.push({ team, among: group, picked, reason: lvl === 0 ? "fara_voturi" : "egalitate", votes: lvl });
      }
    }
    out[team] = chosen;
  });
  out.votes = (votes || []).filter((v) => validVote(n, v.voter, v.picks, cast, capiByN)).map((v) => ({ voter: v.voter, picks: v.picks }));
  out.vote = e?.vote || null;
  return out;
}

// Starea votului pentru afișare (fără server): cine mai are de votat, ferestre.
export function nextOpenEdition(windows, nowMs) {
  return (windows || []).find((w) => votePhase(w, nowMs) === "open") || null;
}
