// ══════════════════════════════════════════════════════════════════
// ⚽ SINCRONIZARE LIVE ESPN — partea cu rețea + Firestore.
//
// PROBA (etapa 1): scrie DOAR în câmpurile de probă ale meciului:
//   matches/{id}.espn       legătura cu evenimentul ESPN (liga, id, inversat?)
//   matches/{id}.liveProbe  ce a citit ESPN (stare, minut, scor, marcatori…)
// NU atinge status / realScore / liveMinute / matchEvents / liveApi*,
// deci nimic din ce văd jucătorii sau din punctaj nu se schimbă.
//
// Cost Firestore: un tic = O singură interogare pe meciurile care încep /
// se joacă acum. Într-o zi fără meciuri, interogarea e goală = 1 citire.
// ESPN e întrebat doar când există meciuri în fereastră.
// ══════════════════════════════════════════════════════════════════
import { Timestamp } from "firebase-admin/firestore";
import { leagueSlugsFor, findBestEvent, normalizeEvent, espnDateFor, FALLBACK_LEAGUES } from "./espnLive.js";

const BASE = "https://site.api.espn.com/apis/site/v2/sports/soccer";
const BEFORE_MIN = 10;   // începem să urmărim cu 10 min înainte de start
const AFTER_MIN = 200;   // și până la 3h20 după start (prelungiri, penaltiuri)
const CLOSED = ["finished", "postponed", "cancelled"];

// ── ESPN: o zi dintr-o ligă. Rezultat ținut în memorie pe durata unui
// apel (mai multe meciuri din aceeași ligă și zi = o singură cerere). ──
export function makeFetcher(fetchImpl = globalThis.fetch) {
  const cache = new Map();
  return async function scoreboard(league, date) {
    const key = `${league}|${date}`;
    if (!cache.has(key)) {
      cache.set(key, (async () => {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 7000);
        try {
          const r = await fetchImpl(`${BASE}/${league}/scoreboard?dates=${date}`, { signal: ctrl.signal, headers: { accept: "application/json" } });
          if (!r.ok) return [];
          const j = await r.json();
          return Array.isArray(j?.events) ? j.events : [];
        } catch { return []; } finally { clearTimeout(t); }
      })());
    }
    return cache.get(key);
  };
}

// JSON cu cheile sortate — Firestore poate întoarce câmpurile în altă
// ordine, iar comparația „s-a schimbat ceva?” trebuie să nu depindă de asta.
function stable(v) {
  if (Array.isArray(v)) return `[${v.map(stable).join(",")}]`;
  if (v && typeof v === "object") return `{${Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(",")}}`;
  return JSON.stringify(v ?? null);
}

const kickoffMsOf = (m) => (m.kickoffAt?.toMillis ? m.kickoffAt.toMillis() : Number(m.kickoffAtMs) || null);

function brief(ev, league) {
  const comp = ev.competitions?.[0] || {};
  const h = comp.competitors?.find((c) => c.homeAway === "home")?.team?.displayName || "?";
  const a = comp.competitors?.find((c) => c.homeAway === "away")?.team?.displayName || "?";
  return { eventId: String(ev.id), league, home: h, away: a, date: ev.date || comp.date || null };
}

// ── Legarea unui meci. Întoarce rezultatul + lista de variante (pentru
// alegerea manuală din Admin, dacă nu e sigur). ──
export async function linkOne(match, scoreboard) {
  const kickoffMs = kickoffMsOf(match);
  if (!kickoffMs) return { status: "no_kickoff", candidates: [] };
  const leagues = leagueSlugsFor(match);
  if (!leagues.length) return { status: "unsupported", candidates: [] };
  const date = espnDateFor(kickoffMs);
  const q = { homeTeam: match.homeTeam, awayTeam: match.awayTeam, kickoffAtMs: kickoffMs };
  const tryLeagues = async (leagues) => {
    const lists = await Promise.all(leagues.map(async (lg) => (await scoreboard(lg, date)).map((ev) => ({ ev, lg }))));
    const all = lists.flat();
    const r = findBestEvent(q, all.map((x) => x.ev));
    const leagueOf = (id) => all.find((x) => String(x.ev.id) === String(id))?.lg;
    return { r, all, leagueOf };
  };
  let { r, all, leagueOf } = await tryLeagues(leagues);
  const primary = all; // variantele din liga meciului — cele mai utile la alegerea manuală
  if (r.status === "unmatched" && leagues !== FALLBACK_LEAGUES) {
    ({ r, all, leagueOf } = await tryLeagues(FALLBACK_LEAGUES));
  }
  // variante pentru alegerea manuală: din liga meciului (dacă are), cele mai apropiate ca oră
  const candidates = (primary.length ? primary : all)
    .map(({ ev, lg }) => ({ ...brief(ev, lg), diffMin: Math.round(Math.abs(Date.parse(ev.date) - kickoffMs) / 60000) }))
    .sort((x, y) => x.diffMin - y.diffMin).slice(0, 25);
  if (r.status !== "matched") return { status: r.status, candidates };
  const lg = leagueOf(r.event.id);
  return {
    status: "matched", candidates,
    link: { league: lg, eventId: String(r.event.id), swapped: !!r.swapped, ...pickNames(r.event, r.swapped), date, by: "auto", at: Date.now() },
  };
}

function pickNames(ev, swapped) {
  const b = brief(ev, "");
  return swapped ? { espnHome: b.away, espnAway: b.home } : { espnHome: b.home, espnAway: b.away };
}

// ── Tic automat (pornit de ceasul de la /api/push?action=remind) ──
export async function runLiveTick(db, { fetchImpl, now = Date.now() } = {}) {
  const from = Timestamp.fromMillis(now - AFTER_MIN * 60000);
  const to = Timestamp.fromMillis(now + BEFORE_MIN * 60000);
  const snap = await db.collection("matches").where("kickoffAt", ">=", from).where("kickoffAt", "<=", to).get();
  if (snap.empty) return { matches: 0 };
  const scoreboard = makeFetcher(fetchImpl);
  let linked = 0, updated = 0, missing = 0;
  for (const d of snap.docs) {
    const m = d.data();
    if (CLOSED.includes(m.status) && m.liveProbe?.state === "post") continue; // gata, validat de Admin
    let link = m.espn?.eventId ? m.espn : null;
    if (!link) {
      if (m.espn?.tried && now - m.espn.tried < 30 * 60000) { missing++; continue; } // nu reîncercăm la fiecare tic
      if (m.espn?.unsupported) { missing++; continue; }
      const r = await linkOne(m, scoreboard);
      if (r.status === "unsupported") { await d.ref.update({ espn: { unsupported: true } }); missing++; continue; }
      if (r.status !== "matched") { await d.ref.update({ espn: { tried: now, lastResult: r.status } }); missing++; continue; }
      link = r.link;
      await d.ref.update({ espn: link });
      linked++;
    }
    const events = await scoreboard(link.league, link.date || espnDateFor(kickoffMsOf(m)));
    const ev = events.find((e) => String(e.id) === String(link.eventId));
    if (!ev) continue;
    const n = normalizeEvent(ev, link.league, link.swapped);
    const probe = { status: n.status, state: n.state, clock: n.clock, minute: n.minute, extraMinute: n.extraMinute,
      scoreA: n.scoreA, scoreB: n.scoreB, events: n.events, corners: n.corners, yellow: n.yellow, red: n.red };
    const prev = m.liveProbe ? stable({ ...m.liveProbe, updatedAt: undefined, firstAt: undefined }) : null;
    if (prev === stable(probe)) continue;
    await d.ref.update({ liveProbe: { ...probe, updatedAt: now, firstAt: m.liveProbe?.firstAt || now } });
    updated++;
  }
  return { matches: snap.size, linked, updated, missing };
}
