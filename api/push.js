// ══════════════════════════════════════════════════════════════════
// 🔔 NOTIFICĂRI PE TELEFON (Web Push standard — Android + iPhone cu aplicația pe ecran)
//
// Totul trece prin server (Firebase Admin, deja configurat în Vercel), deci:
//  • nu e nevoie de nimic în Firebase Console;
//  • nu se schimbă regulile Firestore: colecțiile de mai jos NU au reguli,
//    deci jucătorii nu le pot citi/scrie direct — doar serverul.
//
//   serverConfig/webPush        cheia VAPID (generată automat la primul apel)
//   pushSubscriptions/{uid}     adresele de notificare ale telefoanelor jucătorului
//   pushLog/{matchId}           cui s-a trimis deja memento pentru meci (fără dubluri)
//
//   GET  /api/push?action=key           → cheia publică (pentru abonare)
//   POST /api/push?action=subscribe     (logat) { subscription }
//   POST /api/push?action=unsubscribe   (logat) { endpoint }
//   POST /api/push?action=test          (logat) → notificare de test pe telefoanele tale
//   POST /api/push?action=status        (Admin) → cine are notificările pornite
//   GET  /api/push?action=remind        → mementourile (pornit automat la ~10 min);
//                                          sigur de apelat oricând: nu trimite nimic de două ori.
// ══════════════════════════════════════════════════════════════════
import { getAuth } from "firebase-admin/auth";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import webpush from "web-push";
import { createHash } from "crypto";
import { getAdminDb } from "./_lib/firebaseAdmin.js";
import { planReminders, LOCK_MIN, SOON_MAX_MIN } from "./_lib/pushLogic.js";

const SITE = "https://liga-baietilor.vercel.app";
const MAX_DEVICES = 5;

function send(res, code, body) { res.status(code).setHeader("Cache-Control", "no-store"); res.json(body); }
const subKey = (endpoint) => createHash("sha256").update(String(endpoint)).digest("hex").slice(0, 24);
const isActive = (u) => !!u && (!u.status || u.status === "active");

async function getVapid(db) {
  const ref = db.doc("serverConfig/webPush");
  const snap = await ref.get();
  if (snap.exists && snap.data().publicKey) return snap.data();
  const fresh = webpush.generateVAPIDKeys();
  return db.runTransaction(async (tx) => {
    const s = await tx.get(ref);
    if (s.exists && s.data().publicKey) return s.data();
    tx.set(ref, { publicKey: fresh.publicKey, privateKey: fresh.privateKey, createdAt: FieldValue.serverTimestamp() });
    return fresh;
  });
}

async function callerUid(req) {
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  return (await getAuth().verifyIdToken(token)).uid;
}

// Trimite la toate telefoanele unui jucător; adresele expirate (404/410) se șterg.
async function sendToUser(db, uid, subs, payload) {
  let ok = 0;
  const dead = [];
  await Promise.all(Object.entries(subs || {}).map(async ([k, s]) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify(payload), { TTL: 3 * 3600, urgency: "high" });
      ok += 1;
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) {
        dead.push(k);
        await db.doc("serverConfig/pushDebug").set({ at: Date.now(), action: "send-expired", uid, detail: `${e.statusCode} ${String(e.body || "").slice(0, 250)}` }).catch(() => {});
      } else {
        console.error("push:", uid, e.statusCode || e.message, e.body || "");
        await db.doc("serverConfig/pushDebug").set({ at: Date.now(), action: "send", uid, detail: `${e.statusCode || ""} ${String(e.body || e.message || "").slice(0, 250)}` }).catch(() => {});
      }
    }
  }));
  if (dead.length) {
    const upd = {};
    dead.forEach((k) => { upd[`subs.${k}`] = FieldValue.delete(); });
    await db.doc(`pushSubscriptions/${uid}`).update(upd).catch(() => {});
  }
  return ok;
}

async function runReminders(db) {
  const now = Date.now();
  // meciurile care se blochează în următoarele ~2h15 (start = blocare + 30 min)
  const from = Timestamp.fromMillis(now + LOCK_MIN * 60000);
  const to = Timestamp.fromMillis(now + (LOCK_MIN + SOON_MAX_MIN) * 60000);
  const ms = await db.collection("matches").where("kickoffAt", ">", from).where("kickoffAt", "<=", to).get();
  const matches = ms.docs.map((d) => ({ id: d.id, homeTeam: d.data().homeTeam, awayTeam: d.data().awayTeam, status: d.data().status, kickoffMs: d.data().kickoffAt?.toMillis?.() }))
    .filter((m) => (m.status || "scheduled") === "scheduled");
  if (matches.length === 0) return { matches: 0, sent: 0 };

  const subsSnap = await db.collection("pushSubscriptions").get();
  const subsByUid = {};
  subsSnap.docs.forEach((d) => { const subs = d.data().subs || {}; if (Object.keys(subs).length) subsByUid[d.id] = subs; });
  const uids = Object.keys(subsByUid);
  if (uids.length === 0) return { matches: matches.length, sent: 0 };

  const userSnaps = await db.getAll(...uids.map((u) => db.doc(`users/${u}`)));
  const players = userSnaps.filter((s) => s.exists && isActive(s.data())).map((s) => ({ uid: s.id, nickname: s.data().nickname || "" }));
  if (players.length === 0) return { matches: matches.length, sent: 0 };

  const predRefs = [];
  matches.forEach((m) => players.forEach((p) => predRefs.push(db.doc(`predictions/${m.id}_${p.uid}`))));
  const predSnaps = await db.getAll(...predRefs);
  const have = new Set(predSnaps.filter((s) => s.exists).map((s) => s.id));

  const logSnaps = await db.getAll(...matches.map((m) => db.doc(`pushLog/${m.id}`)));
  const sent = {};
  logSnaps.forEach((s) => { if (s.exists) sent[s.id] = s.data(); });

  const lastAt = {};
  subsSnap.docs.forEach((d) => { if (d.data().lastRemindAt) lastAt[d.id] = d.data().lastRemindAt; });
  const plan = planReminders({ matches, players, hasPred: (mid, uid) => have.has(`${mid}_${uid}`), sent, lastAt, now });
  let delivered = 0;
  for (const item of plan) {
    const n = await sendToUser(db, item.uid, subsByUid[item.uid], { ...item.payload, icon: "/icon-192.png" });
    delivered += n;
    // marcăm ca trimis chiar dacă telefonul n-a răspuns — fără bombardat la fiecare 10 minute
    await Promise.all([
      ...item.items.map((it) => db.doc(`pushLog/${it.matchId}`).set({ [it.kind]: { [item.uid]: true } }, { merge: true })),
      db.doc(`pushSubscriptions/${item.uid}`).set({ lastRemindAt: now }, { merge: true }),
    ]);
  }
  return { matches: matches.length, players: players.length, planned: plan.length, sent: delivered };
}

export default async function handler(req, res) {
  let db;
  try { db = getAdminDb(); } catch { return send(res, 500, { ok: false, error: "server_not_configured" }); }
  const action = String(req.query?.action || "");

  try {
    const vapid = await getVapid(db);
    webpush.setVapidDetails(SITE, vapid.publicKey, vapid.privateKey);

    if (action === "key") return send(res, 200, { ok: true, publicKey: vapid.publicKey });
    if (action === "remind") return send(res, 200, { ok: true, ...(await runReminders(db)) });

    if (req.method !== "POST") return send(res, 405, { ok: false, error: "method" });
    let uid;
    try { uid = await callerUid(req); } catch { return send(res, 401, { ok: false, error: "auth" }); }
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const ref = db.doc(`pushSubscriptions/${uid}`);

    if (action === "subscribe") {
      const sub = body.subscription || {};
      const endpoint = String(sub.endpoint || "");
      if (!/^https:\/\//.test(endpoint) || endpoint.length > 1000 || !sub.keys?.p256dh || !sub.keys?.auth) return send(res, 400, { ok: false, error: "subscription" });
      const cur = (await ref.get()).data()?.subs || {};
      const k = subKey(endpoint);
      const entries = Object.entries({ ...cur, [k]: { endpoint, keys: { p256dh: String(sub.keys.p256dh), auth: String(sub.keys.auth) }, ua: String(body.ua || "").slice(0, 160), at: Date.now() } })
        .sort((a, b) => (b[1].at || 0) - (a[1].at || 0)).slice(0, MAX_DEVICES);
      await ref.set({ subs: Object.fromEntries(entries), updatedAt: FieldValue.serverTimestamp() });
      return send(res, 200, { ok: true });
    }
    if (action === "unsubscribe") {
      const k = subKey(body.endpoint || "");
      await ref.set({ subs: { [k]: FieldValue.delete() }, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
      return send(res, 200, { ok: true });
    }
    if (action === "test") {
      const subs = (await ref.get()).data()?.subs || {};
      const n = await sendToUser(db, uid, subs, { title: "✅ Notificările merg!", body: "Îți dăm un semn doar când uiți un pronostic. Atât, promitem.", tag: "pl-test", url: "/", icon: "/icon-192.png" });
      return send(res, 200, { ok: true, sent: n, devices: Object.keys(subs).length });
    }
    if (action === "status") {
      if (!(await db.doc(`admins/${uid}`).get()).exists) return send(res, 403, { ok: false, error: "admin_only" });
      const [subsSnap, usersSnap] = await Promise.all([db.collection("pushSubscriptions").get(), db.collection("users").get()]);
      const devices = {};
      subsSnap.docs.forEach((d) => { devices[d.id] = Object.keys(d.data().subs || {}).length; });
      const players = usersSnap.docs.filter((d) => isActive(d.data())).map((d) => ({ uid: d.id, nickname: d.data().nickname || d.id, devices: devices[d.id] || 0 }))
        .sort((a, b) => (b.devices > 0) - (a.devices > 0) || a.nickname.localeCompare(b.nickname));
      const dbg = (await db.doc("serverConfig/pushDebug").get()).data() || null;
      return send(res, 200, { ok: true, players, lastError: dbg });
    }
    return send(res, 400, { ok: false, error: "action" });
  } catch (e) {
    console.error("push handler:", e);
    const detail = String(e?.message || e).slice(0, 300);
    await db.doc("serverConfig/pushDebug").set({ at: Date.now(), action, detail }).catch(() => {});
    return send(res, 500, { ok: false, error: "server", detail });
  }
}
