// ══════════════════════════════════════════════════════════════════
// 🎁☠ CADOUL OTRĂVIT — pașii serverului (PUR: fără Firebase).
// api/poison.js îi rulează într-o tranzacție Firestore (firebase-admin);
// demo-ul îi rulează pe date simulate. Același cod → aceeași mecanică.
//
// Intrare: { action, body, uid, isAdmin, nowMs, rng, game, data }
//   game = starea secretă curentă (poisonSecret/{gw}) sau null
//   data = ce a citit serverul: { revealed, users, castDoc, matches, matchPoints, drawLog, finalized, prevResults }
// Ieșire: { status, res, game, writes } — writes = ce trebuie salvat (public, vederi, rezultate, jurnal).
// ══════════════════════════════════════════════════════════════════
import {
  PG_ERRORS, applyAttack, applyDeadlines, applyDefense, createGame, duelOf, extendDeadlines, privateView, publicState, scoreAll,
} from "./poisonGiftEngine.js";
import { buildDrawLog } from "./drawEngine.js";

const fail = (status, error, extra = {}) => ({ status, res: { ok: false, error, ...extra } });

function viewsFor(g, uids) {
  const out = {};
  [...new Set(uids)].forEach((u) => { if (u) out[u] = privateView(g, u); });
  return out;
}
const membersOf = (g, uids) => uids.flatMap((u) => { const d = duelOf(g, u); return d ? [d.a, d.b] : [u]; });

export function poisonStep({ action, body = {}, uid, isAdmin, nowMs, rng, game, data = {}, cfg }) {
  const gw = body.gameweekId;
  if (action === "setup") {
    if (!isAdmin) return fail(403, "admin_only");
    if (game) return { status: 200, res: { ok: true, already: true, public: publicState(game) } };
    let log = data.drawLog || null;
    if (!log) {
      const r = buildDrawLog({ gameweekId: gw, slot: "main", mode: body.mode, format: "pairs", cfg, users: data.users, castDoc: data.castDoc, rng, createdBy: uid });
      if (!r.ok) return fail(400, r.error, { unassigned: r.unassigned, counts: r.counts });
      log = { ...r.log, createdAtMs: nowMs };
    } else if (log.mode !== body.mode || log.format !== "pairs") return fail(409, "already_other");
    const matches = (data.matches || []).filter((m) => m.status !== "postponed" && m.status !== "cancelled").map((m) => ({ id: m.id, kickoffMs: m.kickoffMs }));
    if (matches.length < 4) return fail(400, "few_matches");
    const c = createGame({ gameweekId: gw, order: log.order, mode: body.mode, matches, attackMs: Number(body.attackMs), defenseMs: Number(body.defenseMs), nowMs });
    if (!c.ok) return fail(400, c.error);
    const g = c.game;
    return { status: 200, res: { ok: true, public: publicState(g) }, game: g, writes: { drawLog: data.drawLog ? null : log, public: publicState(g), views: viewsFor(g, g.duels.flatMap((d) => [d.a, d.b])) } };
  }

  if (!game) return fail(404, "no_game");
  const g = game;
  // Termenele se aplică ÎNAINTE de orice acțiune (ora serverului) — chiar dacă nimeni n-a deschis aplicația.
  const autoUids = applyDeadlines(g, nowMs, rng);
  const touched = [...autoUids];
  let res = { ok: true };

  if (action === "attack") {
    if (!data.revealed) return fail(409, "not_revealed");
    const r = applyAttack(g, uid, body.gifts, body.locked, nowMs);
    if (!r.ok) res = { ok: false, error: r.error }; else { res = { ok: true, already: !!r.already }; touched.push(uid); }
  } else if (action === "defend") {
    if (!data.revealed) return fail(409, "not_revealed");
    const r = applyDefense(g, uid, body.refused, nowMs);
    if (!r.ok) res = { ok: false, error: r.error }; else { res = { ok: true, already: !!r.already }; touched.push(uid); }
  } else if (action === "extend") {
    if (!isAdmin) return fail(403, "admin_only");
    const r = extendDeadlines(g, Number(body.attackMs), Number(body.defenseMs), nowMs);
    if (!r.ok) res = { ok: false, error: r.error };
  } else if (action === "resolve") {
    if (!isAdmin) return fail(403, "admin_only");
    if (data.finalized) return fail(409, "finalized");
    const matchById = Object.fromEntries((data.matches || []).map((m) => [m.id, m]));
    const mpOf = (u, m) => (data.matchPoints || {})[`${m}_${u}`] || null;
    const all = scoreAll(g, matchById, mpOf);
    if (all.some((d) => d.missing)) return fail(409, "not_revealed_all");
    if (all.some((d) => !d.done)) return fail(409, "not_settled", { pending: all.filter((d) => !d.done).map((d) => d.duel) });
    const results = {};
    all.forEach((d) => {
      results[d.a] = { uid: d.a, mainPoints: d.finalA, mainMatchScore: d.brutA, mainOpponentMatchScore: d.brutB, poison: { duel: d.duel, brut: d.brutA, perf: d.perfA, bonus: d.bonusA, opponent: d.b } };
      results[d.b] = { uid: d.b, mainPoints: d.finalB, mainMatchScore: d.brutB, mainOpponentMatchScore: d.brutA, poison: { duel: d.duel, brut: d.brutB, perf: d.perfB, bonus: d.bonusB, opponent: d.a } };
    });
    // Recalcul = ÎNLOCUIRE (set), niciodată adunare. Semnalăm schimbările de câștigător față de rezolvarea anterioară.
    const prev = data.prevResults || {};
    const winnerChanged = all.filter((d) => {
      const pa = prev[d.a]?.poison?.bonus, pb = prev[d.b]?.poison?.bonus;
      return pa !== undefined && pb !== undefined && (pa !== d.bonusA || pb !== d.bonusB);
    }).map((d) => d.duel);
    g.log.push({ at: nowMs, type: "resolve", changed: winnerChanged.length });
    return { status: 200, res: { ok: true, duels: all, winnerChanged }, game: g, writes: { public: publicState(g), results, resolved: true } };
  } else if (action !== "tick") return fail(400, "action");

  if (!res.ok) {
    // chiar dacă acțiunea e refuzată, alegerile automate ajunse la termen se salvează
    return { status: 400, res: { ...res, message: PG_ERRORS[res.error] }, game: g, writes: autoUids.length ? { public: publicState(g), views: viewsFor(g, membersOf(g, autoUids)) } : null };
  }
  return { status: 200, res: { ...res, auto: autoUids.length }, game: g, writes: { public: publicState(g), views: viewsFor(g, membersOf(g, touched)) } };
}
