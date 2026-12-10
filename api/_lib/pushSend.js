// 🔔 Trimiterea notificărilor — comună pentru api/push.js și api/poll.js.
import { FieldValue } from "firebase-admin/firestore";
import webpush from "web-push";

export const SITE = "https://liga-baietilor.vercel.app";

export async function getVapid(db) {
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

// Pregătește web-push cu cheia serverului (o creează la primul apel).
export async function initPush(db) {
  const vapid = await getVapid(db);
  webpush.setVapidDetails(SITE, vapid.publicKey, vapid.privateKey);
  return vapid;
}

export async function sendToUser(db, uid, subs, payload) {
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

// Jucătorii activi cu notificări pornite: { uid: { subs, nickname, lastRemindAt } }
export async function activeSubscribers(db) {
  const subsSnap = await db.collection("pushSubscriptions").get();
  const out = {};
  subsSnap.docs.forEach((d) => { const subs = d.data().subs || {}; if (Object.keys(subs).length) out[d.id] = { subs, lastRemindAt: d.data().lastRemindAt || 0 }; });
  const uids = Object.keys(out);
  if (!uids.length) return {};
  const users = await db.getAll(...uids.map((u) => db.doc(`users/${u}`)));
  users.forEach((u) => {
    const data = u.exists ? u.data() : null;
    if (!data || (data.status && data.status !== "active")) delete out[u.id];
    else out[u.id].nickname = data.nickname || "";
  });
  return out;
}
