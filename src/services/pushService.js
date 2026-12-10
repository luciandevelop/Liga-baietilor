// 🔔 Notificări pe telefon — partea din aplicație.
// Abonarea se salvează prin server (/api/push), nu direct în Firestore.
import { auth } from "../firebase";

const SYNC_KEY = "pl_push_sync_at";

export function isIOS() {
  const ua = navigator.userAgent || "";
  return /iphone|ipad|ipod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}
export function isStandalone() {
  try { return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true; } catch { return false; }
}
function supported() {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

// "on" | "off" | "denied" | "ios-install" (iPhone: întâi pe ecran) | "unsupported"
export async function getPushState() {
  if (!supported()) return isIOS() && !isStandalone() ? "ios-install" : "unsupported";
  if (Notification.permission === "denied") return "denied";
  if (Notification.permission !== "granted") return "off";
  try {
    const reg = await navigator.serviceWorker.getRegistration("/");
    const sub = reg ? await reg.pushManager.getSubscription() : null;
    return sub ? "on" : "off";
  } catch { return "off"; }
}

async function api(action, body) {
  const user = auth.currentUser;
  if (!user) throw new Error("not_logged_in");
  const token = await user.getIdToken();
  const r = await fetch(`/api/push?action=${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body || {}),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok || !data.ok) throw new Error(`${data.error || "http_" + r.status}${data.detail ? " — " + data.detail : ""}`);
  return data;
}

function keyToBytes(base64url) {
  const pad = "=".repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob((base64url + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function registration() {
  const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  await navigator.serviceWorker.ready;
  return reg;
}

// Pornește notificările (trebuie apelată dintr-un tap — cerință iPhone/Android).
export async function enablePush() {
  if (!supported()) throw new Error(isIOS() ? "ios-install" : "unsupported");
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error("denied");
  const reg = await registration();
  const { publicKey } = await fetch("/api/push?action=key").then((r) => r.json());
  if (!publicKey) throw new Error("server");
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(publicKey) });
  await api("subscribe", { subscription: sub.toJSON(), ua: navigator.userAgent.slice(0, 160) });
  try { localStorage.setItem(SYNC_KEY, String(Date.now())); } catch { /* ignorăm */ }
  return true;
}

export async function disablePush() {
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = reg ? await reg.pushManager.getSubscription() : null;
  if (sub) {
    await api("unsubscribe", { endpoint: sub.endpoint }).catch(() => {});
    await sub.unsubscribe().catch(() => {});
  }
}

export async function sendTestPush() {
  const r = await api("test");
  if (!r.devices) throw new Error("no_device");
  if (!r.sent) throw new Error("not_delivered");
  return r;
}

// La deschiderea aplicației: dacă notificările sunt pornite, reconfirmă adresa telefonului
// la server (până reușește prima dată, apoi cel mult o dată pe zi). Întoarce eroarea, dacă e.
export async function syncPushIfOn() {
  try {
    if ((await getPushState()) !== "on") return null;
    const last = Number(localStorage.getItem(SYNC_KEY) || 0);
    if (Date.now() - last < 24 * 3600 * 1000) return null;
    const reg = await registration();
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return null;
    await api("subscribe", { subscription: sub.toJSON(), ua: navigator.userAgent.slice(0, 160) });
    localStorage.setItem(SYNC_KEY, String(Date.now()));
    return null;
  } catch (e) { return e; }
}

export async function getPushAdminStatus() {
  const r = await api("status");
  return { players: r.players || [], lastError: r.lastError || null, clock: r.clock || null, serverNow: r.now || Date.now() };
}
