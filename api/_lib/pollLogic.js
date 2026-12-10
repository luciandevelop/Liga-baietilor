// ══════════════════════════════════════════════════════════════════
// 🗳️ Votul etapei — validări, numărare, mementouri. Folosit de api/poll.js și api/push.js.
//   polls/{gameweekId}            votul etapei (creat de Admin prin server)
//   pollVotes/{gameweekId}_{uid}  votul unui jucător — FINAL, nu se mai poate schimba
// ══════════════════════════════════════════════════════════════════
import { activeSubscribers, initPush, sendToUser } from "./pushSend.js";

export const POLL_REMIND_MIN = 135; // memento cu ~2 ore înainte de închidere

const str = (v, max) => String(v ?? "").trim().slice(0, max);

// Validează ce trimite Admin la creare. Întoarce { poll } sau { error }.
export function validateCreate(body, now) {
  const gameweekId = str(body.gameweekId, 120);
  if (!gameweekId) return { error: "gameweek" };
  const closesAt = Number(body.closesAt);
  if (!Number.isFinite(closesAt) || closesAt < now + 10 * 60000 || closesAt > now + 7 * 864e5) return { error: "closesAt" };

  const fc = Array.isArray(body.fill?.candidates) ? body.fill.candidates.slice(0, 40) : [];
  const fill = {
    slots: Math.max(0, Math.min(Number(body.fill?.slots) || 0, fc.length)),
    candidates: fc.map((c, i) => ({
      key: `c${i}`,
      homeTeam: str(c.homeTeam, 60), awayTeam: str(c.awayTeam, 60),
      kickoffMs: Number(c.kickoffMs) || 0, competitionName: str(c.competitionName, 60), line: str(c.line, 160),
    })).filter((c) => c.homeTeam && c.awayTeam && c.kickoffMs && c.line),
  };
  if (fill.candidates.length !== fc.length) return { error: "fill_candidates" };
  if (fill.slots > 0 && fill.slots >= fill.candidates.length) return { error: "fill_slots" };

  const mc = Array.isArray(body.motw?.candidates) ? body.motw.candidates.slice(0, 10) : [];
  const motw = {
    pick: mc.length ? 3 : 0,
    candidates: mc.map((c) => ({ matchId: str(c.matchId, 80), homeTeam: str(c.homeTeam, 60), awayTeam: str(c.awayTeam, 60), kickoffMs: Number(c.kickoffMs) || 0, competitionName: str(c.competitionName, 60) }))
      .filter((c) => c.matchId && c.homeTeam && c.awayTeam),
  };
  if (motw.candidates.length !== mc.length) return { error: "motw_candidates" };
  if (motw.candidates.length && motw.candidates.length <= 3) return { error: "motw_count" };
  if (new Set(motw.candidates.map((c) => c.matchId)).size !== motw.candidates.length) return { error: "motw_dup" };
  if (!fill.slots && !motw.pick) return { error: "empty" };

  return { poll: { gameweekId, title: str(body.title, 60) || "Etapa", closesAt, fill, motw, status: "open", createdAt: now, reminded: {} } };
}

// Validează votul unui jucător față de vot. Întoarce { vote } sau { error }.
export function validateVote(poll, body, now) {
  if (!poll || poll.status !== "open" || now >= poll.closesAt) return { error: "closed" };
  const fillKeys = new Set(poll.fill.candidates.map((c) => c.key));
  const motwIds = new Set(poll.motw.candidates.map((c) => c.matchId));
  const fill = [...new Set((body.fill || []).map(String))];
  const motw = [...new Set((body.motw || []).map(String))];
  if (fill.length !== poll.fill.slots || !fill.every((k) => fillKeys.has(k))) return { error: "fill_count" };
  if (motw.length !== poll.motw.pick || !motw.every((k) => motwIds.has(k))) return { error: "motw_count" };
  return { vote: { fill, motw, at: now } };
}

// Numără voturile: { fill: {key: n}, motw: {matchId: n}, voters: n }
export function countVotes(poll, votes) {
  const fill = Object.fromEntries(poll.fill.candidates.map((c) => [c.key, 0]));
  const motw = Object.fromEntries(poll.motw.candidates.map((c) => [c.matchId, 0]));
  votes.forEach((v) => {
    (v.fill || []).forEach((k) => { if (k in fill) fill[k] += 1; });
    (v.motw || []).forEach((k) => { if (k in motw) motw[k] += 1; });
  });
  return { fill, motw, voters: votes.length };
}

const fmtTime = (ms) => new Intl.DateTimeFormat("ro-RO", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Bucharest" }).format(new Date(ms));
const fmtHours = (ms) => { const h = Math.round(ms / 3600000); return h <= 1 ? "o oră" : `${h} ore`; };

export function openPayload(poll, now) {
  const parts = [];
  if (poll.fill.slots) parts.push(`${poll.fill.slots} meciuri pentru etapă`);
  if (poll.motw.pick) parts.push("cele 3 Meciuri ale Săptămânii");
  return { title: `🗳️ Votează meciurile — ${poll.title}`, body: `Ai ${fmtHours(poll.closesAt - now)} să alegi ${parts.join(" și ")}. Votul se închide la ${fmtTime(poll.closesAt)}.`, tag: "pl-poll", url: "/" };
}
export function remindPayload(poll, nickname) {
  return { title: "🗳️ Încă n-ai votat!", body: `${nickname ? nickname + ", v" : "V"}otul pentru ${poll.title} se închide la ${fmtTime(poll.closesAt)}. Durează un minut.`, tag: "pl-poll", url: "/" };
}

// La ~2 ore înainte de închidere: memento doar pentru cine n-a votat (o singură dată).
export async function runPollReminders(db, now = Date.now()) {
  const snap = await db.collection("polls").where("status", "==", "open").get();
  const due = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
    .filter((p) => p.closesAt > now && p.closesAt - now <= POLL_REMIND_MIN * 60000);
  if (!due.length) return { polls: 0, sent: 0 };
  await initPush(db);
  const subs = await activeSubscribers(db);
  let sent = 0;
  for (const p of due) {
    const uids = Object.keys(subs).filter((u) => !p.reminded?.[u]);
    if (!uids.length) continue;
    const votes = await db.getAll(...uids.map((u) => db.doc(`pollVotes/${p.id}_${u}`)));
    const todo = uids.filter((_, i) => !votes[i].exists);
    for (const u of todo) sent += await sendToUser(db, u, subs[u].subs, { ...remindPayload(p, subs[u].nickname), icon: "/icon-192.png" });
    if (todo.length) await db.doc(`polls/${p.id}`).set({ reminded: Object.fromEntries(todo.map((u) => [u, true])) }, { merge: true });
  }
  return { polls: due.length, sent };
}
