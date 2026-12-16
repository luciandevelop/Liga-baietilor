// ⚽ Scoruri live automate (ESPN) — comenzile din Admin. Totul trece prin server (/api/live).
import { auth } from "../firebase";

async function call(action, body) {
  const user = auth.currentUser;
  if (!user) throw new Error("not_logged_in");
  const token = await user.getIdToken();
  const r = await fetch(`/api/live?action=${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body || {}),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok || !data.ok) throw new Error(data.error || `http_${r.status}`);
  return data;
}

export const linkGameweekToEspn = (gameweekId, force = false) => call("link", { gameweekId, force });
export const chooseEspnEvent = (matchId, candidate) =>
  call("choose", { matchId, league: candidate.league, eventId: candidate.eventId, home: candidate.home, away: candidate.away, date: candidate.date });
export const unlinkEspn = (matchId) => call("unlink", { matchId });
export const runEspnTickNow = () => call("tick");
export const getEspnCandidates = (matchId) => call("candidates", { matchId });
