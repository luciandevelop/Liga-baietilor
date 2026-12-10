// ══════════════════════════════════════════════════════════════════
// 🗳️ VOTUL ETAPEI — meciurile pentru completarea etapei + cele 3 Meciuri ale Săptămânii.
// Totul trece prin server (fără reguli Firestore noi). Votul unui jucător e FINAL.
//
//   POST /api/poll?action=current   (logat)  votul deschis/recent + votul meu + rezultatele (după ce votezi)
//   POST /api/poll?action=vote      (jucător activ) { gameweekId, fill:[key], motw:[matchId] }
//   POST /api/poll?action=create    (Admin)  creează votul și trimite notificarea
//   POST /api/poll?action=admin     (Admin)  { gameweekId } → vot + rezultate + cine a votat / cine nu
//   POST /api/poll?action=close     (Admin)  { gameweekId } închide votul acum
//   POST /api/poll?action=applied   (Admin)  { gameweekId } marchează rezultatul ca aplicat în etapă
//   POST /api/poll?action=delete    (Admin)  { gameweekId } șterge votul și voturile
// ══════════════════════════════════════════════════════════════════
import { getAuth } from "firebase-admin/auth";
import { getAdminDb } from "./_lib/firebaseAdmin.js";
import { initPush, sendToUser, activeSubscribers } from "./_lib/pushSend.js";
import { validateCreate, validateVote, countVotes, openPayload } from "./_lib/pollLogic.js";

function send(res, code, body) { res.status(code).setHeader("Cache-Control", "no-store"); res.json(body); }
const isActive = (u) => !!u && (!u.status || u.status === "active");

function publicPoll(p, now) {
  const { reminded, ...rest } = p;
  return { ...rest, status: rest.status === "open" && now >= rest.closesAt ? "closed" : rest.status };
}
async function votesFor(db, gameweekId) {
  const snap = await db.collection("pollVotes").where("gameweekId", "==", gameweekId).get();
  return snap.docs.map((d) => d.data());
}

export default async function handler(req, res) {
  let db;
  try { db = getAdminDb(); } catch { return send(res, 500, { ok: false, error: "server_not_configured" }); }
  if (req.method !== "POST") return send(res, 405, { ok: false, error: "method" });
  const action = String(req.query?.action || "");
  let uid;
  try { uid = (await getAuth().verifyIdToken(String(req.headers.authorization || "").replace(/^Bearer\s+/i, ""))).uid; }
  catch { return send(res, 401, { ok: false, error: "auth" }); }
  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
  const now = Date.now();

  try {
    if (action === "current") {
      const snap = await db.collection("polls").where("status", "in", ["open", "closed"]).get();
      const recent = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
        .filter((p) => now < p.closesAt + 36 * 3600000) // rezultatele rămân vizibile ~1,5 zile după închidere
        .sort((a, b) => b.createdAt - a.createdAt)[0];
      if (!recent) return send(res, 200, { ok: true, poll: null });
      const [mine, me] = await Promise.all([db.doc(`pollVotes/${recent.id}_${uid}`).get(), db.doc(`users/${uid}`).get()]);
      const poll = publicPoll(recent, now);
      const out = { ok: true, poll, myVote: mine.exists ? mine.data() : null, canVote: isActive(me.data()) };
      if (mine.exists || poll.status !== "open") out.results = countVotes(recent, await votesFor(db, recent.id));
      return send(res, 200, out);
    }

    if (action === "vote") {
      const me = (await db.doc(`users/${uid}`).get()).data();
      if (!isActive(me)) return send(res, 403, { ok: false, error: "not_player" });
      const gameweekId = String(body.gameweekId || "");
      const pSnap = await db.doc(`polls/${gameweekId}`).get();
      const poll = pSnap.exists ? pSnap.data() : null;
      const v = validateVote(poll, body, now);
      if (v.error) return send(res, 400, { ok: false, error: v.error });
      try {
        await db.doc(`pollVotes/${gameweekId}_${uid}`).create({ ...v.vote, gameweekId, uid, nickname: me.nickname || "" });
      } catch (e) {
        if (e.code === 6 || /already exists/i.test(String(e.message))) return send(res, 409, { ok: false, error: "already_voted" });
        throw e;
      }
      return send(res, 200, { ok: true, myVote: v.vote, results: countVotes(poll, await votesFor(db, gameweekId)) });
    }

    // ── de aici încolo: doar Admin ──
    if (!(await db.doc(`admins/${uid}`).get()).exists) return send(res, 403, { ok: false, error: "admin_only" });
    const gameweekId = String(body.gameweekId || "");
    const ref = db.doc(`polls/${gameweekId}`);

    if (action === "create") {
      const v = validateCreate(body, now);
      if (v.error) return send(res, 400, { ok: false, error: v.error });
      const existing = await db.doc(`polls/${v.poll.gameweekId}`).get();
      if (existing.exists && (await votesFor(db, v.poll.gameweekId)).length) return send(res, 409, { ok: false, error: "has_votes" });
      await db.doc(`polls/${v.poll.gameweekId}`).set(v.poll);
      await initPush(db);
      const subs = await activeSubscribers(db);
      let notified = 0;
      const payload = { ...openPayload(v.poll, now), icon: "/icon-192.png" };
      for (const [u, s] of Object.entries(subs)) notified += await sendToUser(db, u, s.subs, payload);
      return send(res, 200, { ok: true, notified });
    }
    if (action === "admin") {
      const p = await ref.get();
      if (!p.exists) return send(res, 200, { ok: true, poll: null });
      const [votes, usersSnap] = await Promise.all([votesFor(db, gameweekId), db.collection("users").get()]);
      const voted = new Set(votes.map((v) => v.uid));
      const players = usersSnap.docs.filter((d) => isActive(d.data())).map((d) => ({ uid: d.id, nickname: d.data().nickname || d.id }));
      return send(res, 200, {
        ok: true, poll: publicPoll(p.data(), now), results: countVotes(p.data(), votes),
        voted: players.filter((x) => voted.has(x.uid)).map((x) => x.nickname).sort(),
        notVoted: players.filter((x) => !voted.has(x.uid)).map((x) => x.nickname).sort(),
      });
    }
    if (action === "close") { await ref.set({ closesAt: now, status: "closed" }, { merge: true }); return send(res, 200, { ok: true }); }
    if (action === "applied") { await ref.set({ status: "applied", appliedAt: now }, { merge: true }); return send(res, 200, { ok: true }); }
    if (action === "delete") {
      const votes = await db.collection("pollVotes").where("gameweekId", "==", gameweekId).get();
      await Promise.all([...votes.docs.map((d) => d.ref.delete()), ref.delete()]);
      return send(res, 200, { ok: true });
    }
    return send(res, 400, { ok: false, error: "action" });
  } catch (e) {
    console.error("poll:", e);
    return send(res, 500, { ok: false, error: "server", detail: String(e?.message || e).slice(0, 300) });
  }
}
