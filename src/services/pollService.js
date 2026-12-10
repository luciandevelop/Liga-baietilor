// 🗳️ Votul etapei — partea din aplicație. Totul trece prin server (/api/poll).
import { auth } from "../firebase";

async function call(action, body) {
  const user = auth.currentUser;
  if (!user) throw new Error("not_logged_in");
  const token = await user.getIdToken();
  const r = await fetch(`/api/poll?action=${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body || {}),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok || !data.ok) throw new Error(`${data.error || "http_" + r.status}${data.detail ? " — " + data.detail : ""}`);
  return data;
}

let cache = null; // { at, data } — Home-ul nu reîntreabă serverul la fiecare revenire
export async function getCurrentPoll(force = false) {
  if (!force && cache && Date.now() - cache.at < 60000) return cache.data;
  const data = await call("current");
  cache = { at: Date.now(), data };
  return data;
}
export async function submitVote(gameweekId, fill, motw) {
  const data = await call("vote", { gameweekId, fill, motw });
  cache = null;
  return data;
}

export const adminPoll = (gameweekId) => call("admin", { gameweekId });
export const createPoll = (payload) => call("create", payload).finally(() => { cache = null; });
export const closePoll = (gameweekId) => call("close", { gameweekId }).finally(() => { cache = null; });
export const markPollApplied = (gameweekId) => call("applied", { gameweekId }).finally(() => { cache = null; });
export const deletePoll = (gameweekId) => call("delete", { gameweekId }).finally(() => { cache = null; });

// Ora României, pentru afișare
export function fmtKickoff(ms) {
  return new Intl.DateTimeFormat("ro-RO", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Bucharest" }).format(new Date(ms));
}
export function fmtLeft(ms) {
  if (ms <= 0) return "închis";
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000);
  return h > 0 ? `${h}h ${m}m` : `${m} min`;
}

export const POLL_ERRORS = {
  closed: "Votul s-a închis.",
  already_voted: "Ai votat deja — votul e final.",
  not_player: "Doar jucătorii activi pot vota.",
  fill_count: "Alege exact numărul cerut de meciuri pentru etapă.",
  motw_count: "Alege exact 3 Meciuri ale Săptămânii.",
};
