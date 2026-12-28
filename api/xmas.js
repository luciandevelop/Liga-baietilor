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
//   POST /api/xmas { action:"knock",   gameweekId, game:"colind", house, step }  · { action:"stop", game:"colind", step }
//   POST /api/xmas { action:"glass",   gameweekId, game:"sampanie", glass, step }
//   POST /api/xmas { action:"leac",    gameweekId, game:"mahmureala", pos, step }  · { action:"schimb", game:"mahmureala", switched, step }
//   POST /api/xmas { action:"results", gameweekId }                     → doar Admin: punctele tuturor + bonusul taberei
//   POST /api/xmas { action:"reset",   gameweekId:"test-…" }            → doar Admin, doar jocurile de test
//   POST /api/xmas { action:"resetPlayer", gameweekId, game, targetUid } → doar Admin: „încă o șansă" pentru UN jucător la UN joc
//   POST /api/xmas { action:"finished", gameweekId }                    → oricine: cine a TERMINAT fiecare joc și cu câte puncte (fără cei în joc)
//
// 📺 Războiul Sărbătorilor (Surpriza Mare):
//   POST /api/xmas { action:"show",      gameweekId }                   → edițiile, ferestrele de vot, votul meu, capii aleși
//   POST /api/xmas { action:"showVote",  gameweekId, n, picks:[uid,uid] } → votul meu (se poate schimba până la închidere)
//   POST /api/xmas { action:"showAdmin", gameweekId }                   → doar Admin: cine a votat, ce a votat și dacă voturile rămase mai pot schimba capii
//   POST /api/xmas { action:"showCloseNow", gameweekId, n }             → doar Admin: închide ACUM votul ediției deschise (se aleg capii)
//   POST /api/xmas { action:"gate",      gameweekId }                   → ce am de făcut (pop-up + blocarea pronosticurilor)
// Voturile stau doar pe server (xmasShow/{gw}/votes) până la închidere; capii se aleg o singură
// dată, la prima cerere după închidere, cu aleatoriu criptografic (xmasShow/{gw}/capi/{n}).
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
import { applyKnock, applyStop, autoFinishColind, initialColindState, makeColindSecret, publicColindView } from "../src/services/colindLogic.js";
import { applyGlass, autoFinishSampanie, initialSampanieState, makeSampanieSecret, publicSampanieView } from "../src/services/sampanieLogic.js";
import { applyLeac, applySchimb, autoFinishMahmureala, initialMahmurealaState, makeMahmurealaSecret, publicMahmurealaView } from "../src/services/mahmurealaLogic.js";
import { SEASON_CASTS } from "../src/services/seasonCast.js";
import {
  SHOW_TYPE_ID, EDITIONS, GAME_BLOCK_BEFORE_END_MS, candidatesFor, edition as showEdition, poolFor, selectCapi, teamOf, validVote, votePhase, voteWindows,
} from "../src/services/showConfig.js";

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

    // ── Cine a terminat fiecare joc și cu câte puncte. Doar jocurile terminate (cei în joc nu apar),
    //    fără secrete. Se cere doar când jucătorul deschide lista (economie de citiri). ──
    if (action === "finished") {
      const bad = await checkGameweek(); if (bad) return send(res, 200, { ok: false, error: bad });
      const games = {}, uids = new Set();
      for (const gid of READY) {
        const snaps = await db.collection(`xmasMici/${gameweekId}/${gid}`).get();
        games[gid] = snaps.docs.map((d) => ({ uid: d.id, team: d.data().team || null, st: d.data().state || {} }))
          .filter((x) => x.st.phase === "done")
          .map((x) => { uids.add(x.uid); return { uid: x.uid, team: x.team, points: x.st.points || 0, auto: !!x.st.auto }; });
      }
      const names = {};
      if (uids.size) (await db.getAll(...[...uids].map((u) => db.doc(`users/${u}`)))).forEach((d) => { names[d.id] = (d.exists && d.data().nickname) || d.id; });
      Object.values(games).forEach((list) => { list.forEach((r) => { r.name = names[r.uid] || r.uid; }); list.sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, "ro")); });
      return send(res, 200, { ok: true, games });
    }

    // Jocurile mici: aceeași mecanică de server pentru toate (secret + stare + mutări verificate).
    const GAMES = {
      porc: {
        make: (pool) => makePorcSecret(rng, pool), init: initialPorcState, view: publicPorcView, auto: (st, sec) => autoFinishPorc(st, sec, rng),
        moves: {
          sell: (st, sec, b) => applySell(st, sec, String(b.pig || ""), Number(b.step)),
          decide: (st, sec, b) => applyDecision(st, sec, b.choice?.accept ? { accept: true } : { pig: String(b.choice?.pig || "") }, Number(b.step)),
        },
      },
      colind: {
        make: (pool) => makeColindSecret(rng, pool), init: initialColindState, view: publicColindView, auto: (st, sec) => autoFinishColind(st, sec),
        moves: {
          knock: (st, sec, b) => applyKnock(st, sec, Number(b.house), Number(b.step)),
          stop: (st, sec, b) => applyStop(st, sec, Number(b.step)),
        },
      },
    };
    GAMES.sampanie = {
      make: (pool) => makeSampanieSecret(rng, pool), init: initialSampanieState, view: publicSampanieView, auto: (st, sec) => autoFinishSampanie(st, sec, rng),
      moves: { glass: (st, sec, b) => applyGlass(st, sec, Number(b.glass), Number(b.step)) },
    };
    // Mahmureala: gazda e maimuța taberei tale (aleasă pe telefon), deci secretul nu folosește personajele.
    GAMES.mahmureala = {
      make: () => makeMahmurealaSecret(rng), init: initialMahmurealaState, view: publicMahmurealaView, auto: (st, sec) => autoFinishMahmureala(st, sec, rng),
      moves: {
        leac: (st, sec, b) => applyLeac(st, sec, Number(b.pos), Number(b.step), rng),
        schimb: (st, sec, b) => applySchimb(st, sec, b.switched === true, Number(b.step)),
      },
    };
    const MOVES = ["sell", "decide", "knock", "stop", "glass", "leac", "schimb"];
    if (action === "state" || MOVES.includes(action)) {
      const gid = String(body.game || "");
      const G = GAMES[gid];
      if (!G || !READY.includes(gid) || (action !== "state" && !G.moves[action])) return send(res, 400, { ok: false, error: "game" });
      const bad = await checkGameweek(); if (bad) return send(res, 200, { ok: false, error: bad });
      const ref = db.doc(`xmasMici/${gameweekId}/${gid}/${uid}`);
      const win = windowOf(gid);

      if (action === "state") {
        const existing = await ref.get();
        if (existing.exists) { const d = existing.data(); return send(res, 200, { ok: true, view: G.view(d.state, d.secret) }); }
        if (win !== "open") return send(res, 200, { ok: false, error: win === "soon" ? "too_early" : "closed" });
        const user = await db.doc(`users/${uid}`).get();
        if (!user.exists || (user.data().status || "active") !== "active") return send(res, 200, { ok: false, error: "not_player" });
        const cast = await castOf();
        const mine = cast[uid];
        if (!mine?.team) return send(res, 200, { ok: false, error: "no_team" });
        let pool = [...new Set(Object.values(cast).filter((e) => e && e.team && e.team !== mine.team && e.character).map((e) => e.character))];
        if (pool.length < 4) pool = S4.characters.filter((c) => c.team !== mine.team).map((c) => c.id);
        const out = await db.runTransaction(async (tx) => {
          const cur = await tx.get(ref);
          if (cur.exists) return cur.data();                       // jocul NU se regenerează niciodată
          const data = { uid, team: mine.team, secret: G.make(pool), state: G.init(), createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() };
          tx.set(ref, data);
          return data;
        });
        return send(res, 200, { ok: true, view: G.view(out.state, out.secret) });
      }

      const out = await db.runTransaction(async (tx) => {
        const cur = await tx.get(ref);
        if (!cur.exists) return { ok: false, error: "not_started" };
        const d = cur.data();
        if (d.state?.phase === "done") return { ok: false, error: "finished", view: G.view(d.state, d.secret) };
        if (win === "over") return { ok: false, error: "closed", view: G.view(d.state, d.secret) };
        let next;
        try { next = G.moves[action](d.state, d.secret, body); }
        catch (e) { return { ok: false, error: e.code || "move", view: G.view(d.state, d.secret) }; }
        tx.update(ref, { state: next, updatedAt: FieldValue.serverTimestamp(), ...(next.phase === "done" ? { finishedAt: FieldValue.serverTimestamp() } : {}) });
        return { ok: true, view: G.view(next, d.secret) };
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
          if (GAMES[gid] && over && d.state?.phase !== "done") {
            d = await db.runTransaction(async (tx) => {
              const cur = await tx.get(s.ref); const c = cur.data();
              if (c.state?.phase === "done") return c;
              const st = GAMES[gid].auto(c.state, c.secret);
              tx.update(s.ref, { state: st, finishedAt: FieldValue.serverTimestamp(), autoFinished: true });
              return { ...c, state: st };
            });
          }
          const row = per[s.id] || (per[s.id] = { uid: s.id, team: cast[s.id]?.team || null, games: {}, total: 0 });
          const done = d.state?.phase === "done";
          const st = d.state || {};
          const progress = done ? null : gid === "porc" ? `${(st.sold || []).length}/3 vândute` : gid === "colind" ? `rândul ${(st.row || 0) + 1}/5 · ${st.points || 0} PCT · ${st.lives ?? 0} vieți` : `runda ${(st.round || 0) + 1}/${gid === "mahmureala" ? 3 : 4} · ${st.points || 0} PCT`;
          row.games[gid] = { started: true, done, auto: !!st.auto, points: done ? st.points : 0, progress };
          row.total += done ? d.state.points : 0;
        }
      }
      const totals = { santa: 0, grinch: 0 };
      Object.values(per).forEach((r) => { if (r.team === "santa" || r.team === "grinch") totals[r.team] += r.total; });
      const bonus = xmasTeamBonus(totals);
      const rows = Object.values(per).map((r) => ({ ...r, teamBonus: r.team ? bonus[r.team] || 0 : 0, final: r.total + (r.team ? bonus[r.team] || 0 : 0) }));
      return send(res, 200, { ok: true, rows, totals, teamBonus: bonus, games: XMAS_GAMES.map((g) => ({ id: g.id, phase: windowOf(g.id), ready: g.ready })) });
    }

    // ── Admin: „încă o șansă" — șterge jocul unui singur jucător la un singur joc (cu norocul lui tras).
    //    Când îl redeschide, serverul îi trage altul, ca la început. Refuzat după Rezolvă. ──
    if (action === "resetPlayer") {
      if (!(await isAdmin())) return send(res, 403, { ok: false, error: "admin_only" });
      const gid = String(body.game || ""), target = String(body.targetUid || "");
      if (!READY.includes(gid) || !/^[A-Za-z0-9_-]{1,128}$/.test(target)) return send(res, 400, { ok: false, error: "game" });
      const pub = await db.doc(`weeklySurprises/${gameweekId}`).get();
      if (pub.exists && pub.data().bonusResolved) return send(res, 200, { ok: false, error: "resolved" });
      const ref = db.doc(`xmasMici/${gameweekId}/${gid}/${target}`);
      if (!(await ref.get()).exists) return send(res, 200, { ok: false, error: "not_started" });
      await ref.delete();
      return send(res, 200, { ok: true, reset: true, phase: windowOf(gid) });
    }

    // ── Admin: șterge propriul joc de TEST ca să-l poată reîncerca. Jocurile reale nu se pot șterge. ──
    if (action === "reset") {
      if (!(await isAdmin())) return send(res, 403, { ok: false, error: "admin_only" });
      if (!isTest(gameweekId)) return send(res, 400, { ok: false, error: "not_test" });
      await Promise.all(READY.map((gid) => db.doc(`xmasMici/${gameweekId}/${gid}/${uid}`).delete()));
      return send(res, 200, { ok: true, reset: true });
    }

    // ══════════════ 📺 RĂZBOIUL SĂRBĂTORILOR ══════════════
    if (["show", "showVote", "showAdmin", "showCloseNow", "gate"].includes(action)) {
      const now = Date.now();
      const rootRef = db.doc(`xmasShow/${gameweekId}`);
      async function loadShow(root) {
        const [pub, sec] = await Promise.all([db.doc(`weeklySurprises/${gameweekId}`).get(), db.doc(`weeklySurprises/${gameweekId}/secret/main`).get()]);
        if (!sec.exists || sec.data().type !== SHOW_TYPE_ID) return { error: "not_this_show" };
        if (!pub.exists || !pub.data().mainRevealed) return { error: "not_revealed" };
        const cfg = sec.data().config || {};
        if (!Array.isArray(cfg.editions) || cfg.editions.length !== 4 || !Number.isFinite(cfg.configuredAtMs)) return { error: "no_editions" };
        return { editions: cfg.editions, configuredAtMs: cfg.configuredAtMs, windows: voteWindows(cfg.editions, cfg.configuredAtMs, root?.closeEarly) };
      }
      // Închide (o singură dată) voturile edițiilor al căror termen a trecut și alege capii.
      async function ensureClosed(show, cast, root) {
        const capiByN = {};
        for (const w of show.windows) {
          const capiRef = db.doc(`xmasShow/${gameweekId}/capi/${w.n}`);
          if (root?.closed?.[w.n]) { const c = await capiRef.get(); if (c.exists) { capiByN[w.n] = c.data(); continue; } }
          if (now < w.closes) break;
          const vs = await db.collection(`xmasShow/${gameweekId}/votes`).get();
          const votes = vs.docs.map((d) => d.data()).filter((v) => v.n === w.n).map((v) => ({ voter: v.uid, picks: v.picks }));
          const sel = await db.runTransaction(async (tx) => {
            const cur = await tx.get(capiRef);
            if (cur.exists) return cur.data();                      // rezultatul NU se mai schimbă niciodată
            const out = { ...selectCapi(w.n, votes, cast, capiByN, rng), closedAt: now, gameweekId };
            tx.set(capiRef, out);
            tx.set(rootRef, { closed: { [w.n]: true } }, { merge: true });
            return out;
          });
          capiByN[w.n] = sel;
        }
        return capiByN;
      }
      // Votul rămâne SECRET și după închidere (decizia lui Lu, 22 dec): jucătorii văd doar capii, numărul de voturi
      // și tragerile la sorți — NU cine pe cine a votat. Voturile le vede doar Adminul (showAdmin → votes).
      const publicCapi = (c) => c && ({ n: c.n, santa: c.santa, grinch: c.grinch, tally: c.tally, draws: c.draws, vote: c.vote, closedAt: c.closedAt });

      if (action === "gate") {
        const obligations = [];
        const [user, cast] = await Promise.all([db.doc(`users/${uid}`).get(), castOf()]);
        const active = user.exists && (user.data().status || "active") === "active";
        if (!active || !teamOf(cast, uid)) return send(res, 200, { ok: true, obligations, blocking: false });
        const root = (await rootRef.get()).data() || {};
        const show = await loadShow(root);
        if (!show.error) {
          await ensureClosed(show, cast, root);
          const w = show.windows.find((x) => votePhase(x, now) === "open");
          if (w && !root.voted?.[w.n]?.[uid]) obligations.push({ kind: "vote", n: w.n, name: showEdition(w.n).name, closes: w.closes, blockFrom: w.blockFrom, blocking: now >= w.blockFrom });
        }
        const [bpub, bsec] = await Promise.all([db.doc(`weeklySurprises/${gameweekId}`).get(), db.doc(`weeklySurprises/${gameweekId}/secret/bonus`).get()]);
        if (bsec.exists && bsec.data().type === XMAS_MICI_TYPE_ID && bpub.exists && bpub.data().bonusRevealed) {
          for (const g of XMAS_GAMES.filter((x) => x.ready && xmasGamePhase(x, now) === "open")) {
            const snap = await db.doc(`xmasMici/${gameweekId}/${g.id}/${uid}`).get();
            if (snap.exists && snap.data().state?.phase === "done") continue;
            const end = Date.parse(g.end);
            obligations.push({ kind: "game", game: g.id, name: g.name, end, blockFrom: end - GAME_BLOCK_BEFORE_END_MS, blocking: now >= end - GAME_BLOCK_BEFORE_END_MS });
          }
        }
        return send(res, 200, { ok: true, obligations, blocking: obligations.some((o) => o.blocking), now });
      }

      let root = (await rootRef.get()).data() || {};
      let show = await loadShow(root);
      if (show.error) return send(res, 200, { ok: false, error: show.error });
      const cast = await castOf();
      // Admin: închide ACUM votul ediției deschise. De aici, totul merge ca la închiderea normală.
      if (action === "showCloseNow") {
        if (!(await isAdmin())) return send(res, 403, { ok: false, error: "admin_only" });
        const w = show.windows.find((x) => votePhase(x, now) === "open");
        if (!w || w.n !== Number(body.n)) return send(res, 200, { ok: false, error: "vote_closed" });
        await rootRef.set({ closeEarly: { [w.n]: now } }, { merge: true });
        root = { ...root, closeEarly: { ...(root.closeEarly || {}), [w.n]: now } };
        show = { ...show, windows: voteWindows(show.editions, show.configuredAtMs, root.closeEarly) };
      }
      const capiByN = await ensureClosed(show, cast, root);
      const counts = Object.fromEntries(EDITIONS.map((e) => [e.n, Object.keys(root.voted?.[e.n] || {}).length]));
      const open = show.windows.find((x) => votePhase(x, now) === "open") || null;

      if (action === "showVote") {
        const n = Number(body.n);
        const w = show.windows.find((x) => x.n === n);
        if (!w || votePhase(w, now) !== "open") return send(res, 200, { ok: false, error: votePhase(w, now) === "soon" ? "vote_soon" : "vote_closed" });
        const user = await db.doc(`users/${uid}`).get();
        if (!user.exists || (user.data().status || "active") !== "active") return send(res, 200, { ok: false, error: "not_player" });
        if (!teamOf(cast, uid)) return send(res, 200, { ok: false, error: "no_team" });
        const picks = Array.isArray(body.picks) ? body.picks.map(String) : [];
        if (!validVote(n, uid, picks, cast, capiByN)) return send(res, 200, { ok: false, error: "vote_invalid" });
        await db.doc(`xmasShow/${gameweekId}/votes/${n}_${uid}`).set({ uid, n, picks, updatedAt: FieldValue.serverTimestamp() });
        await rootRef.set({ voted: { [n]: { [uid]: true } } }, { merge: true });
        return send(res, 200, { ok: true, myVote: picks, count: Object.keys({ ...(root.voted?.[n] || {}), [uid]: true }).length });
      }

      if (action === "show") {
        let myVote = null;
        if (open) { const v = await db.doc(`xmasShow/${gameweekId}/votes/${open.n}_${uid}`).get(); myVote = v.exists ? v.data().picks : null; }
        return send(res, 200, {
          ok: true, now, editions: show.editions, windows: show.windows, myTeam: teamOf(cast, uid), counts,
          open: open ? { n: open.n, myVote, candidates: candidatesFor(open.n, uid, cast, capiByN) } : null,
          capi: Object.fromEntries(Object.entries(capiByN).map(([n, c]) => [n, publicCapi(c)])),
        });
      }

      if (action === "showAdmin" || action === "showCloseNow") {
        if (!(await isAdmin())) return send(res, 403, { ok: false, error: "admin_only" });
        // Voturile (doar pentru Admin) și, la votul deschis, dacă voturile rămase mai pot schimba capii.
        const vs = await db.collection(`xmasShow/${gameweekId}/votes`).get();
        const votes = {};
        vs.docs.forEach((d) => { const v = d.data(); (votes[v.n] ||= []).push({ uid: v.uid, picks: v.picks || [] }); });
        let outlook = null;
        if (open) {
          const us = await db.collection("users").get();
          const active = new Set(us.docs.filter((d) => (d.data().status || "active") === "active").map((d) => d.id));
          const e = showEdition(open.n), voted = root.voted?.[open.n] || {};
          const missing = Object.keys(cast).filter((u) => active.has(u) && teamOf(cast, u) && !voted[u]);
          const tally = selectCapi(open.n, (votes[open.n] || []).map((v) => ({ voter: v.uid, picks: v.picks })), cast, capiByN, () => 0.5).tally;
          outlook = { n: open.n, missing, teams: {} };
          ["santa", "grinch"].forEach((t) => {
            const pool = poolFor(open.n, t, cast, capiByN);
            const sorted = pool.map((u) => tally[u] || 0).sort((a, b) => b - a);
            const c2 = sorted[1] ?? 0, c3 = sorted[2] ?? 0;
            // cine mai poate vota în tabăra asta: adversarii (Edițiile 1–2) sau coechipierii (3–4)
            const left = missing.filter((u) => (e.vote === "adversari" ? teamOf(cast, u) !== t : teamOf(cast, u) === t)).length;
            const ranking = pool.map((u) => ({ uid: u, votes: tally[u] || 0 })).sort((a, b) => b.votes - a.votes);
            outlook.teams[t] = { left, tieNow: pool.length > 2 && c2 === c3, safe: pool.length <= 2 || c2 - c3 > left, ranking };
          });
        }
        return send(res, 200, {
          ok: true, now, editions: show.editions, windows: show.windows, counts, votes, outlook,
          voted: Object.fromEntries(EDITIONS.map((e) => [e.n, Object.keys(root.voted?.[e.n] || {})])),
          capi: Object.fromEntries(Object.entries(capiByN).map(([n, c]) => [n, publicCapi(c)])),
        });
      }
    }

    return send(res, 400, { ok: false, error: "action" });
  } catch (e) {
    console.error("xmas:", e);
    return send(res, 500, { ok: false, error: "server" });
  }
}
