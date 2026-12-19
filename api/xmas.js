// ══════════════════════════════════════════════════════════════════
// 🎄 JOCURILE DE SĂRBĂTORI (surpriza mică, Etapa 4) — SERVERUL DE ÎNCREDERE.
//
// Norocul se decide AICI (aleatoriu criptografic), nu pe telefon. Valorile
// porcilor și ordinea negustorilor stau doar în baza de date a serverului
// (colecția xmasMici nu are nicio regulă de citire pentru aplicație), iar
// telefonul primește doar ce are voie să vadă, după fiecare alegere.
//
//   POST /api/xmas { action:"status",  gameweekId }                     → starea mea la fiecare joc (fără secrete)
//   POST /api/xmas { action:"state",   gameweekId, game:"porc" }        → pornește jocul (o singură dată) și îl arată
//   POST /api/xmas { action:"sell",    gameweekId, game:"porc", pig, step }
//   POST /api/xmas { action:"decide",  gameweekId, game:"porc", choice:{accept:true}|{pig}, step }
//   POST /api/xmas { action:"results", gameweekId }                     → doar Admin: punctele tuturor + bonusul taberei
//   POST /api/xmas { action:"reset",   gameweekId:"test-…" }            → doar Admin, doar jocurile de test
// Autentificare: „Authorization: Bearer <ID token Firebase>”.
//
// Date (doar server):  xmasMici/{gw}/porc/{uid} = { secret, state, team, … }
// Fiecare mutare e într-o tranzacție, cu verificarea pasului („step”): o cerere
// retrimisă sau de pe alt telefon nu poate vinde de două ori.
// ══════════════════════════════════════════════════════════════════
import { randomInt } from "node:crypto";
import { getAuth } from "firebase-admin/auth";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "./_lib/firebaseAdmin.js";
import {
  applyDecision, applySell, autoFinishPorc, initialPorcState, makePorcSecret, publicPorcView,
} from "../src/services/porcNorocosLogic.js";
import { XMAS_MICI_TYPE_ID, XMAS_GAMES, xmasGame, xmasGamePhase, xmasTeamBonus } from "../src/services/xmasMiciConfig.js";
import { SEASON_CASTS } from "../src/services/seasonCast.js";

const rng = () => randomInt(0, 1_000_000) / 1_000_000;
const GW_RE = /^[A-Za-z0-9_-]{1,80}$/;
const S4 = SEASON_CASTS.s4;
const READY = XMAS_GAMES.filter((g) => g.ready).map((g) => g.id);

function send(res, code, body) { res.status(code).setHeader("Cache-Control", "no-store"); res.json(body); }
function safeJson(s) { try { return JSON.parse(s); } catch { return {}; } }
const isTest = (gw) => String(gw).startsWith("test-");

export default async function handler(req, res) {
  let db;
  try { db = getAdminDb(); } catch { return send(res, 500, { ok: false, error: "server_not_configured" }); }
  if (req.method === "GET") return send(res, 200, { ok: true, service: "xmas", firebase: true });
  if (req.method !== "POST") return send(res, 405, { ok: false, error: "method" });

  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  let uid;
  try { uid = (await getAuth().verifyIdToken(token)).uid; } catch { return send(res, 401, { ok: false, error: "auth" }); }

  const body = typeof req.body === "string" ? safeJson(req.body) : (req.body || {});
  const { action, gameweekId } = body;
  if (!GW_RE.test(String(gameweekId || ""))) return send(res, 400, { ok: false, error: "gameweek" });

  const isAdmin = async () => (await db.doc(`admins/${uid}`).get()).exists;
  const castOf = async () => ((await db.doc(`seasonNumbers/${S4.docId}`).get()).data()?.cast) || {};

  // Surpriza mică a etapei trebuie să fie chiar „Jocurile de sărbători” și să fie dezvăluită.
  // Jocurile „test-…” (doar Admin) sar peste verificări: pentru încercări pe serverul real, fără puncte.
  async function checkGameweek() {
    if (isTest(gameweekId)) return (await isAdmin()) ? null : "admin_only";
    const [pub, sec] = await Promise.all([db.doc(`weeklySurprises/${gameweekId}`).get(), db.doc(`weeklySurprises/${gameweekId}/secret/bonus`).get()]);
    if (!sec.exists || sec.data().type !== XMAS_MICI_TYPE_ID) return "not_this_game";
    if (!pub.exists || !pub.data().bonusRevealed) return "not_revealed";
    return null;
  }
  const windowOf = (gameId) => (isTest(gameweekId) ? "open" : xmasGamePhase(xmasGame(gameId)));

  try {
    // ── Starea mea la toate jocurile (pentru ecranul cu cele 4 jocuri) ──
    if (action === "status") {
      const bad = await checkGameweek(); if (bad) return send(res, 200, { ok: false, error: bad });
      const games = {};
      for (const g of XMAS_GAMES) {
        games[g.id] = { phase: windowOf(g.id), ready: g.ready, started: false, done: false, points: null };
        if (!g.ready) continue;
        const snap = await db.doc(`xmasMici/${gameweekId}/${g.id}/${uid}`).get();
        if (snap.exists) { const st = snap.data().state || {}; games[g.id] = { ...games[g.id], started: true, done: st.phase === "done", points: st.phase === "done" ? st.points : null }; }
      }
      return send(res, 200, { ok: true, games, now: Date.now() });
    }

    if (["state", "sell", "decide"].includes(action)) {
      if (body.game !== "porc") return send(res, 400, { ok: false, error: "game" });
      const bad = await checkGameweek(); if (bad) return send(res, 200, { ok: false, error: bad });
      const ref = db.doc(`xmasMici/${gameweekId}/porc/${uid}`);
      const win = windowOf("porc");

      if (action === "state") {
        const existing = await ref.get();
        if (existing.exists) { const d = existing.data(); return send(res, 200, { ok: true, view: publicPorcView(d.state, d.secret) }); }
        if (win !== "open") return send(res, 200, { ok: false, error: win === "soon" ? "too_early" : "closed" });
        const user = await db.doc(`users/${uid}`).get();
        if (!user.exists || (user.data().status || "active") !== "active") return send(res, 200, { ok: false, error: "not_player" });
        const cast = await castOf();
        const mine = cast[uid];
        if (!mine?.team) return send(res, 200, { ok: false, error: "no_team" });
        let pool = [...new Set(Object.values(cast).filter((e) => e && e.team && e.team !== mine.team && e.character).map((e) => e.character))];
        if (pool.length < 3) pool = S4.characters.filter((c) => c.team !== mine.team).map((c) => c.id);
        const out = await db.runTransaction(async (tx) => {
          const cur = await tx.get(ref);
          if (cur.exists) return cur.data();                       // jocul NU se regenerează niciodată
          const data = { uid, team: mine.team, secret: makePorcSecret(rng, pool), state: initialPorcState(), createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() };
          tx.set(ref, data);
          return data;
        });
        return send(res, 200, { ok: true, view: publicPorcView(out.state, out.secret) });
      }

      const out = await db.runTransaction(async (tx) => {
        const cur = await tx.get(ref);
        if (!cur.exists) return { ok: false, error: "not_started" };
        const d = cur.data();
        if (d.state?.phase === "done") return { ok: false, error: "finished", view: publicPorcView(d.state, d.secret) };
        if (win === "over") return { ok: false, error: "closed", view: publicPorcView(d.state, d.secret) };
        let next;
        try {
          next = action === "sell"
            ? applySell(d.state, d.secret, String(body.pig || ""), Number(body.step))
            : applyDecision(d.state, d.secret, body.choice?.accept ? { accept: true } : { pig: String(body.choice?.pig || "") }, Number(body.step));
        } catch (e) {
          return { ok: false, error: e.code || "move", view: publicPorcView(d.state, d.secret) };
        }
        tx.update(ref, { state: next, updatedAt: FieldValue.serverTimestamp(), ...(next.phase === "done" ? { finishedAt: FieldValue.serverTimestamp() } : {}) });
        return { ok: true, view: publicPorcView(next, d.secret) };
      });
      return send(res, 200, out);
    }

    // ── Admin: punctele tuturor. După termen, jocurile începute și neterminate se termină
    //    singure (vânzări la întâmplare; dacă există ofertă, se acceptă) și rămân așa. ──
    if (action === "results") {
      if (!(await isAdmin())) return send(res, 403, { ok: false, error: "admin_only" });
      const cast = await castOf();
      const users = await db.collection("users").get();
      const active = users.docs.filter((u) => (u.data().status || "active") === "active").map((u) => u.id);
      const per = Object.fromEntries(active.map((id) => [id, { uid: id, team: cast[id]?.team || null, games: {}, total: 0 }]));
      for (const gid of READY) {
        const snaps = await db.collection(`xmasMici/${gameweekId}/${gid}`).get();
        const over = windowOf(gid) === "over";
        for (const s of snaps.docs) {
          let d = s.data();
          if (gid === "porc" && over && d.state?.phase !== "done") {
            d = await db.runTransaction(async (tx) => {
              const cur = await tx.get(s.ref); const c = cur.data();
              if (c.state?.phase === "done") return c;
              const st = autoFinishPorc(c.state, c.secret, rng);
              tx.update(s.ref, { state: st, finishedAt: FieldValue.serverTimestamp(), autoFinished: true });
              return { ...c, state: st };
            });
          }
          const row = per[s.id] || (per[s.id] = { uid: s.id, team: cast[s.id]?.team || null, games: {}, total: 0 });
          const done = d.state?.phase === "done";
          row.games[gid] = { started: true, done, auto: !!d.state?.auto, points: done ? d.state.points : 0 };
          row.total += done ? d.state.points : 0;
        }
      }
      const totals = { santa: 0, grinch: 0 };
      Object.values(per).forEach((r) => { if (r.team === "santa" || r.team === "grinch") totals[r.team] += r.total; });
      const bonus = xmasTeamBonus(totals);
      const rows = Object.values(per).map((r) => ({ ...r, teamBonus: r.team ? bonus[r.team] || 0 : 0, final: r.total + (r.team ? bonus[r.team] || 0 : 0) }));
      return send(res, 200, { ok: true, rows, totals, teamBonus: bonus, games: XMAS_GAMES.map((g) => ({ id: g.id, phase: windowOf(g.id), ready: g.ready })) });
    }

    // ── Admin: șterge propriul joc de TEST ca să-l poată reîncerca. Jocurile reale nu se pot șterge. ──
    if (action === "reset") {
      if (!(await isAdmin())) return send(res, 403, { ok: false, error: "admin_only" });
      if (!isTest(gameweekId)) return send(res, 400, { ok: false, error: "not_test" });
      await Promise.all(READY.map((gid) => db.doc(`xmasMici/${gameweekId}/${gid}/${uid}`).delete()));
      return send(res, 200, { ok: true, reset: true });
    }

    return send(res, 400, { ok: false, error: "action" });
  } catch (e) {
    console.error("xmas:", e);
    return send(res, 500, { ok: false, error: "server" });
  }
}
