import { collection, doc, getDoc, getDocs, query, runTransaction, serverTimestamp, where } from "firebase/firestore";
import { db } from "../firebase";
import { xmasCall } from "./xmasMiciService";
import { listActiveUserIds, listMatches } from "./adminService";
import { computeShow } from "./showEngine";
import { SHOW_TYPE_ID, splitEditions } from "./showConfig";

// ══════════════════════════════════════════════════════════════════
// 📺 RĂZBOIUL SĂRBĂTORILOR — legătura aplicației cu serverul și cu datele etapei.
// Voturile și capii trec DOAR prin server (/api/xmas). Punctele pe meci se citesc din
// matchPoints (publice, scrise de Admin la validare) — aceeași sursă ca în Clasament.
// ══════════════════════════════════════════════════════════════════

export const SHOW_ERRORS = {
  not_this_show: "Surpriza mare a etapei nu e Războiul Sărbătorilor.",
  not_revealed: "Emisiunea nu a fost dezvăluită încă.",
  no_editions: "Adminul nu a împărțit încă meciurile pe ediții.",
  vote_soon: "Votul pentru ediția asta nu s-a deschis încă.",
  vote_closed: "Votul s-a închis.",
  vote_invalid: "Alege exact 2 persoane diferite, dintre cele permise.",
  not_player: "Doar jucătorii activi pot vota.",
  no_team: "Nu ai o tabără în sezonul ăsta.",
  admin_only: "Doar Adminul poate face asta.",
  auth: "Sesiunea a expirat. Reîncarcă aplicația.",
  network: "Nu există conexiune. Încearcă din nou.",
  server: "Eroare pe server. Încearcă din nou.",
};
export const showErrorText = (code) => SHOW_ERRORS[code] || "Ceva n-a mers. Încearcă din nou.";

export const getShow = (gameweekId) => xmasCall("show", { gameweekId });
export const sendShowVote = (gameweekId, n, picks) => xmasCall("showVote", { gameweekId, n, picks });
export const getShowAdmin = (gameweekId) => xmasCall("showAdmin", { gameweekId });
// Admin: închide ACUM votul ediției n (deschise); se aleg capii și se deschide votul următor.
export const closeShowVoteNow = (gameweekId, n) => xmasCall("showCloseNow", { gameweekId, n });
export const getGate = (gameweekId) => xmasCall("gate", { gameweekId });

// Punctele publicate pe meci pentru etapă + meciurile (cu ora și starea). Cache scurt (2 min).
const cache = {};
export async function loadShowData(gameweekId, force = false) {
  const c = cache[gameweekId];
  if (!force && c && Date.now() - c.at < 120000) return c.data;
  const [mpSnap, matches] = await Promise.all([
    getDocs(query(collection(db, "matchPoints"), where("gameweekId", "==", gameweekId))),
    listMatches(gameweekId),
  ]);
  const data = {
    matchPoints: mpSnap.docs.map((d) => d.data()),
    matches: matches.map((m) => ({ ...m, kickoffMs: m.kickoffAt?.toMillis ? m.kickoffAt.toMillis() : null })),
  };
  cache[gameweekId] = { at: Date.now(), data };
  return data;
}

// ── Admin: propunerea de împărțire a meciurilor în 4 ediții. ──
export async function proposeEditions(gameweekId) {
  const matches = await listMatches(gameweekId);
  const list = matches.map((m) => ({ id: m.id, kickoffMs: m.kickoffAt?.toMillis ? m.kickoffAt.toMillis() : null, label: `${m.homeTeam} – ${m.awayTeam}` }));
  return { matches: list, groups: splitEditions(list) };
}
// ── Admin: salvează edițiile (în configurația surprizei mari, citită și de server). Ediția 1
//    pornește votul imediat; o ediție al cărei vot s-a deschis nu mai poate fi modificată. ──
export async function saveEditions(gameweekId, groups, matches) {
  const ref = doc(db, "weeklySurprises", gameweekId, "secret", "main");
  const byId = Object.fromEntries(matches.map((m) => [m.id, m]));
  const editions = groups.map((ids, i) => {
    const ks = ids.map((id) => byId[id]?.kickoffMs).filter(Number.isFinite).sort((a, b) => a - b);
    return { n: i + 1, matchIds: ids, firstKickoffMs: ks[0] ?? null, lastKickoffMs: ks[ks.length - 1] ?? null };
  });
  if (editions.some((e) => !e.matchIds.length || !Number.isFinite(e.firstKickoffMs))) throw new Error("Fiecare ediție trebuie să aibă cel puțin un meci.");
  for (let i = 1; i < editions.length; i++) if (editions[i].firstKickoffMs < editions[i - 1].firstKickoffMs) throw new Error("Edițiile trebuie să fie în ordinea meciurilor.");
  await runTransaction(db, async (tx) => {
    const cur = await tx.get(ref);
    if (!cur.exists() || cur.data().type !== SHOW_TYPE_ID) throw new Error("Alege întâi „Războiul Sărbătorilor” ca Surpriză Mare pentru etapa asta.");
    const old = cur.data().config || {};
    const configuredAtMs = Number.isFinite(old.configuredAtMs) ? old.configuredAtMs : Date.now();
    tx.set(ref, { config: { ...old, editions, configuredAtMs, editionsSavedAt: serverTimestamp() } }, { merge: true });
  });
  return editions;
}

// ── Rezolvarea Surprizei Mari: punctele din ediții + trofeu, calculate cu același motor ca în
//    aplicație. Idempotentă: rescrie mainPoints (nu adună). Doar după ce toate edițiile s-au încheiat. ──
export async function resolveShowMain(gameweekId) {
  const sec = await getDoc(doc(db, "weeklySurprises", gameweekId, "secret", "main"));
  const editions = sec.data()?.config?.editions || [];
  const [admin, cast, data, activeUids] = await Promise.all([
    getShowAdmin(gameweekId),
    getDoc(doc(db, "seasonNumbers", "season4")).then((s) => s.data()?.cast || {}),
    loadShowData(gameweekId, true),
    listActiveUserIds(),
  ]);
  if (!admin?.ok) throw new Error(`Războiul Sărbătorilor: ${showErrorText(admin?.error)}`);
  const capiByN = Object.fromEntries(Object.entries(admin.capi || {}).map(([n, c]) => [Number(n), c]));
  const r = computeShow({ editions, capiByN, cast, matchPoints: data.matchPoints, matches: data.matches, seed: gameweekId });
  if (!r.allDone) throw new Error("Războiul Sărbătorilor: mai sunt meciuri neîncheiate în ediții.");
  const publicRef = doc(db, "weeklySurprises", gameweekId);
  await runTransaction(db, async (tx) => {
    const pub = await tx.get(publicRef);
    if (!pub.exists() || !pub.data().mainRevealed) throw new Error("Surpriza Mare nu a fost dezvăluită.");
    if (pub.data().mainResolved) return;
    activeUids.forEach((uid) => {
      const t = cast[uid]?.team;
      const show = { team: t || null, editions: r.editions.map((e) => e.bonus[t] || 0), trophy: t ? r.trophyBonus[t] : 0 };
      tx.set(doc(db, "weeklySurprises", gameweekId, "results", uid), { uid, mainPoints: r.points[uid] || 0, show }, { merge: true });
    });
    tx.set(publicRef, { mainResolved: true }, { merge: true });
  });
  return r;
}
