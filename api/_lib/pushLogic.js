// ══════════════════════════════════════════════════════════════════
// 🔔 Logica PURĂ a mementourilor (fără Firestore, fără rețea) — testabilă.
// Primește ce s-a citit din baza de date și decide CUI și CE se trimite.
//
// Reguli:
//  • un meci se blochează cu 30 de minute înainte de start (ca în aplicație);
//  • „soon”  = mai sunt între 45 și 135 de minute până la blocare;
//  • „last”  = ultima strigare, mai puțin de 45 de minute până la blocare;
//  • primește DOAR cine e jucător activ, are notificările pornite și n-a pus pronostic;
//  • fiecare (jucător, meci, tip) se trimite O SINGURĂ DATĂ (jurnalul `sent`).
// ══════════════════════════════════════════════════════════════════
export const LOCK_MIN = 30;
export const SOON_MAX_MIN = 135;
export const LAST_MAX_MIN = 45;

export function reminderKind(lockAtMs, now) {
  const mins = (lockAtMs - now) / 60000;
  if (mins <= 0) return null;
  if (mins <= LAST_MAX_MIN) return "last";
  if (mins <= SOON_MAX_MIN) return "soon";
  return null;
}

export function fmtTimeRo(ms) {
  return new Intl.DateTimeFormat("ro-RO", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Bucharest" }).format(new Date(ms));
}

// matches:   [{ id, homeTeam, awayTeam, kickoffMs, status }]
// players:   [{ uid, nickname }]  — doar jucători activi CU notificări pornite
// hasPred:   (matchId, uid) => boolean
// sent:      { [matchId]: { soon: {uid:true}, last: {uid:true} } }
// lastAt:    { [uid]: ms } — când a primit ultimul memento (pauză de 60 min între „soon”-uri)
// întoarce   [{ uid, items:[{ matchId, kind }], payload:{ title, body, tag, url } }]
//
// ⚠️ Anti-bombardament: cel mult O SINGURĂ notificare per jucător la fiecare verificare.
// Toate meciurile lui nepuse intră în același mesaj (ex. 4 meciuri la 22:00 = 1 notificare),
// iar ultima strigare le înglobează și pe cele de mai târziu.
export const SOON_COOLDOWN_MIN = 60;
export function planReminders({ matches, players, hasPred, sent, lastAt = {}, now }) {
  const open = matches
    .filter((m) => (m.status || "scheduled") === "scheduled" && Number.isFinite(m.kickoffMs))
    .map((m) => ({ ...m, lockAt: m.kickoffMs - LOCK_MIN * 60000 }))
    .map((m) => ({ ...m, kind: reminderKind(m.lockAt, now) }))
    .filter((m) => m.kind)
    .sort((a, b) => a.lockAt - b.lockAt);
  if (open.length === 0) return [];

  const out = [];
  for (const p of players) {
    const todo = (kind) => open.filter((m) => m.kind === kind && !hasPred(m.id, p.uid) && !sent?.[m.id]?.[kind]?.[p.uid]);
    const last = todo("last");
    const soon = todo("soon");
    if (last.length === 0 && soon.length === 0) continue;
    if (last.length === 0 && now - (lastAt[p.uid] || 0) < SOON_COOLDOWN_MIN * 60000) continue; // a primit unul de curând
    const kind = last.length ? "last" : "soon";
    const items = [...last.map((m) => ({ matchId: m.id, kind: "last" })), ...soon.map((m) => ({ matchId: m.id, kind: "soon" }))];
    out.push({ uid: p.uid, kind, items, payload: buildPayload(kind, last.length ? last : soon, p.nickname, last.length ? soon.length : 0) });
  }
  return out;
}

export function buildPayload(kind, missing, nickname, laterCount = 0) {
  const first = missing[0];
  const game = `${first.homeTeam} – ${first.awayTeam}`;
  const at = fmtTimeRo(first.lockAt);
  const sameTime = missing.every((m) => m.lockAt === first.lockAt);
  const n = missing.length;
  const name = nickname ? `${nickname}, ` : "";
  if (kind === "last") {
    let body;
    if (n === 1) body = `${name}${game} se blochează la ${at} și n-ai pus pronostic.`;
    else if (sameTime) body = `${name}${n} meciuri se blochează la ${at} și n-ai pus pronostic: ${game} și încă ${n - 1}.`;
    else body = `${name}${n} meciuri se blochează curând și n-ai pus pronostic. Primul: ${game}, la ${at}.`;
    if (laterCount > 0) body += ` Mai ai ${laterCount === 1 ? "unul" : laterCount} și pentru mai târziu.`;
    return { title: "🚨 Ultima strigare!", body, tag: "pl-remind", url: "/" };
  }
  let body;
  if (n === 1) body = `${game} se blochează la ${at}. Pune-ți pronosticul cât mai e timp.`;
  else if (sameTime) body = `${n} meciuri se blochează la ${at}: ${game} și încă ${n - 1}.`;
  else body = `${n} meciuri fără pronostic. Primul se blochează la ${at}: ${game}.`;
  return { title: `⏰ ${nickname ? nickname + ", ai" : "Ai"} uitat ceva?`, body, tag: "pl-remind", url: "/" };
}
