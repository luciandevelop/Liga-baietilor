import {
  collection, doc, getDoc, getDocs, setDoc, deleteDoc, runTransaction, serverTimestamp,
  query, where, orderBy, limit as fbLimit, documentId,
} from "firebase/firestore";
import { db } from "../firebase";
import { SEASON_THEME } from "../seasonTheme";
import {
  detectRankChangeEvents, aggregateRankStory, buildMatchFinalEvent, buildJokerEvent,
  buildUpcomingMatchEvent, buildLiveMatchEvent, buildExternalLiveEvent, attachBanter, mergeFeedEvents, TYPE,
  buildCityFactEvent, buildClubFactEvent, buildDailyFillerEvent, buildQuoteEvent, buildSurpriseCreatedEvent, buildSurpriseMatchupEvent,
  buildSurpriseProgressEvent, buildSurpriseResultEvent, buildSurpriseRewardEvent, pick,
  buildLineupEvent, buildTeamDuelPulseEvent, IMPORTANCE,
} from "./feedEngine";
import { canRevealPredictions } from "./matchLockRule";
// Logică pură, PARTAJATĂ cu api/football-sync.js (sursă unică de
// adevăr pentru semantica de scor — "deschide/egalează/preia/mărește"
// trebuie să fie IDENTICĂ pe server și pe client, nu recalculată diferit).
import { classifyScoreChange } from "../../api/_lib/footballLogic";
import {
  buildPredictionDistributionFact, buildSurpriseFact, buildTopExactScorerFact, buildStandingsGapFact,
  buildBiggestMoveOfGameweekFact, buildCurrentLeaderFact, buildCurrentBottomFact, buildCurrentPodiumFact,
} from "./feedFactsEngine";
import { teamScore, teamScoreDisplay } from "./scoringEngine";
import { getSecretMain } from "./surprisesService";
import {
  emptyStageMemory, updateStageMemoryWithRanking, updateStageMemoryWithMatchScoring,
  detectLeaderStory, detectPodiumStory, detectBottomStory, detectMomentumAndStreaks, detectRivalry,
  detectConsensusStory, applyEditorialBudget, buildRecap, buildMatchPreviewCard,
} from "./feedStoryEngine";
import { listGeneralLeaderboard, listActiveUserIds } from "./adminService";
import { getAllSurpriseResults } from "./surprisesService";
import { getUserPublicProfiles } from "./profilesService";
import { BURSA_TYPE_ID } from "./bursaService";
import { EDITORIAL_ARTICLES } from "../feedContent/editorialContent";
import { NATION_ARTICLES, NATION_ALIASES } from "../feedContent/nationsContent";
import { ALL_QUOTES } from "../feedContent/quotesContent";
import { CLUB_FACTS } from "../feedContent/clubFactsContent";
import { selectClubFactsForMatch, isClubFactWindowActive, teamSlugFor } from "./clubFactsEngine";
import { FUN_ITEMS } from "../feedContent/funContent";
import { CLUB_ALIASES } from "../assets/clubs/index.js";
import { slugify } from "../utils/slugify";

const RANK_SNAPSHOT_DOC = doc(db, "feedState", "rankSnapshot");
const RECENT_BANTER_DOC = doc(db, "feedState", "recentBanter");
const RECENT_VARIANTS_DOC = doc(db, "feedState", "recentVariants");
const UPCOMING_WINDOW_MS = 7 * 24 * 3600 * 1000;
const MAX_RECENT_BANTER = 12; // cooldown — nu repeta o glumă folosită în ultimele N
const MAX_RECENT_VARIANTS_PER_SUBTYPE = 3; // anti-repetiție — nu repeta ULTIMELE N variante ale aceluiași subtip

// ── STATUS candidat/publicat/ignorat — cerut explicit de Admin, ca
// știrile auto-generate să NU mai fie vizibile automat pentru jucători.
// O SINGURĂ interogare batch (documentId() "in" [...ids]), proporțională
// cu lotul curent (de obicei 1-câteva evenimente, nu 18 useri) — NU o
// citire per eveniment. Dacă un id există deja cu un status setat de
// Admin (publicat SAU ignorat), acel status se PĂSTREAZĂ — generatorul
// nu-l poate reseta la regenerare. Doar id-urile chiar noi primesc
// implicit "candidate". Evenimentele scrise ÎNAINTE de această
// modificare (fără status deloc) rămân "published" la citire — vezi
// filtrul din getHomeFeedTop — nimic din istoricul deja vizibil nu
// dispare retroactiv. ──
export async function saveFeedEvents(events) {
  if (events.length === 0) return;
  const ids = events.map((e) => e.id);
  const existingStatusById = {};
  try {
    for (let i = 0; i < ids.length; i += 30) {
      const chunk = ids.slice(i, i + 30);
      const snap = await getDocs(query(collection(db, "feedEvents"), where(documentId(), "in", chunk)));
      snap.forEach((d) => { existingStatusById[d.id] = d.data().status; });
    }
  } catch (err) {
    console.error("Eroare la verificarea statusului existent al evenimentelor (non-blocant):", err);
  }
  await Promise.all(events.map((e) => {
    const status = existingStatusById[e.id] || "candidate";
    return setDoc(doc(db, "feedEvents", e.id), { ...e, status }, { merge: true });
  }));
}

// ══════════════════════════════════════════════════════════════════
// ȘTIRE MANUALĂ, DIN ADMIN — plasă de siguranță, cerută explicit.
// Scrie în ACEEAȘI colecție (feedEvents), cu ACEEAȘI formă de document
// ca evenimentele automate — Home/Feed nu au nevoie de nicio logică
// nouă ca s-o afișeze, apare exact prin listLiveFeedEvents/
// getHomeFeedTop, deja existente, ordonată normal după ts.
//
// Regulile Firestore NU au fost atinse — folosește exact colecția și
// mecanismul (Admin scrie/șterge, oricine autentificat citește) deja
// dovedit funcțional azi, în producție, pentru evenimentele automate.
// ══════════════════════════════════════════════════════════════════
const MANUAL_NEWS_TYPES = {
  clasament: { category: "clasament", icon: "crown", importance: IMPORTANCE.NEW_LEADER, emoji: "🏆" },
  meci: { category: "meciuri", icon: "whistle", importance: IMPORTANCE.MATCH_FINAL, emoji: "⚽" },
  pronostic: { category: "meciuri", icon: "medal", importance: IMPORTANCE.EXACT_SCORE_RARE, emoji: "🎯" },
  breaking: { category: "clasament", icon: "star", importance: IMPORTANCE.NEW_LEADER + 10, emoji: "🔥" },
  funny: { category: "fun", icon: "fun", importance: IMPORTANCE.FUN, emoji: "😄" },
  general: { category: "meciuri", icon: "info", importance: 50, emoji: "📰" },
};

export async function publishManualFeedNews({ title, text, newsType, adminUid }) {
  const cleanTitle = (title || "").trim();
  if (!cleanTitle) throw new Error("Titlul e obligatoriu.");
  const meta = MANUAL_NEWS_TYPES[newsType] || MANUAL_NEWS_TYPES.general;
  const id = `manual_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const event = {
    id, type: TYPE.FACT, subtype: "manual", ts: Date.now(),
    importance: meta.importance, actors: [], version: 2,
    icon: meta.icon, important: meta.importance >= IMPORTANCE.NEW_LEADER,
    title: `${meta.emoji} ${cleanTitle}`, subtitle: (text || "").trim() || null,
    category: meta.category, priority: meta.importance,
    source: "admin", createdBy: adminUid || null, createdAt: serverTimestamp(),
    detail: { manual: true, newsType: newsType || "general" },
  };
  await setDoc(doc(db, "feedEvents", id), event);
  return event;
}

// ── Acțiuni Admin pe candidate — updateDoc țintit, nu rescrie
// documentul întreg. Reutilizează exact colecția/schema existentă. ──
export async function publishFeedEvent(id) {
  await setDoc(doc(db, "feedEvents", id), { status: "published" }, { merge: true });
}
export async function ignoreFeedEvent(id) {
  await setDoc(doc(db, "feedEvents", id), { status: "ignored" }, { merge: true });
}
export async function setFeedEventPriority(id, priority) {
  await setDoc(doc(db, "feedEvents", id), { priority: Number(priority) }, { merge: true });
}

export async function deleteManualFeedNews(id) {
  await deleteDoc(doc(db, "feedEvents", id));
}

export async function listLiveFeedEvents({ max = 150 } = {}) {
  console.log(`[FS-TRACE] feed query START max=${max}`);
  const snap = await getDocs(query(collection(db, "feedEvents"), orderBy("ts", "desc"), fbLimit(max)));
  console.log(`[FS-TRACE] feed query RESULT docs=${snap.docs.length}`);
  return snap.docs.map((d) => d.data());
}

export async function deleteAllLiveMatchEvents() {
  const snap = await getDocs(collection(db, "feedEvents"));
  const staleIds = snap.docs.map((d) => d.id).filter((id) => id.startsWith("liveevent_"));
  await Promise.all(staleIds.map((id) => deleteDoc(doc(db, "feedEvents", id))));
  return staleIds.length;
}

// ── Banter cu cooldown — persistat (nu doar per-sesiune), ca doi useri
// diferiți să nu vadă aceeași glumă repetată des. Ține ultimele N chei
// folosite; verifică ÎNAINTE de a atașa, actualizează DUPĂ. ──
async function getRecentBanterKeys() {
  const snap = await getDoc(RECENT_BANTER_DOC);
  return new Set(snap.exists() ? snap.data().keys || [] : []);
}
async function markBanterUsed(key, recentSet) {
  const next = [key, ...[...recentSet].filter((k) => k !== key)].slice(0, MAX_RECENT_BANTER);
  await setDoc(RECENT_BANTER_DOC, { keys: next, updatedAt: serverTimestamp() });
}

// ── Anti-repetiție DETERMINISTĂ — persistată, per subtip. Întoarce
// { [subtype]: Set<index> } — ultimele MAX_RECENT_VARIANTS_PER_SUBTYPE
// indexuri folosite pentru fiecare subtip frecvent, ca pickAvoiding
// (feedEngine.js) să le evite. ──
async function getRecentVariantsMap() {
  const snap = await getDoc(RECENT_VARIANTS_DOC);
  const raw = snap.exists() ? snap.data().bySubtype || {} : {};
  const out = {};
  Object.entries(raw).forEach(([subtype, arr]) => { out[subtype] = new Set(arr); });
  return out;
}
async function markVariantUsed(subtype, index, currentMap) {
  if (index == null) return currentMap;
  const existing = currentMap[subtype] ? [...currentMap[subtype]] : [];
  const next = [index, ...existing.filter((i) => i !== index)].slice(0, MAX_RECENT_VARIANTS_PER_SUBTYPE);
  const snap = await getDoc(RECENT_VARIANTS_DOC);
  const raw = snap.exists() ? snap.data().bySubtype || {} : {};
  raw[subtype] = next;
  await setDoc(RECENT_VARIANTS_DOC, { bySubtype: raw, updatedAt: serverTimestamp() });
  currentMap[subtype] = new Set(next);
  return currentMap;
}

// ── Schimbări de clasament GENERAL — cu agregare (nu 10 carduri, 1-2
// povești). ──
export async function processRankChanges() {
  const rowsRaw = await listGeneralLeaderboard();
  const rows = rowsRaw.map((r, i) => ({ ...r, rank: i + 1 }));

  const events = await runTransaction(db, async (tx) => {
    const snap = await tx.get(RANK_SNAPSHOT_DOC);
    const prevState = snap.exists() ? snap.data().ranks : null;

    const raw = detectRankChangeEvents(prevState, rows);
    const detected = aggregateRankStory(raw);
    // Statusul existent (citit ÎNAINTE de orice scriere în tranzacție): ce a publicat/ignorat
    // Adminul rămâne așa; tot ce e nou intră ca „candidate” — NU se mai publică automat.
    const existing = await Promise.all(detected.map((e) => tx.get(doc(db, "feedEvents", e.id))));

    const nextState = {};
    rows.forEach((r) => { nextState[r.uid] = { rank: r.rank, points: r.seasonPoints || 0 }; });
    tx.set(RANK_SNAPSHOT_DOC, { ranks: nextState, updatedAt: serverTimestamp() });

    detected.forEach((e, i) => tx.set(doc(db, "feedEvents", e.id), { ...e, status: existing[i].exists() ? (existing[i].data().status || "published") : "candidate" }, { merge: true }));
    return detected;
  });

  return { events };
}

// ── ROOT CAUSE confirmat — funcția era deja corectă dar NU era apelată
// de nicăieri (verificat cu grep pe tot src/, cod mort). Conectată acum
// din WelcomeScreen.jsx, în listener-ul care oricum se declanșează după
// fiecare republicare de gameweekLiveScores. Extinsă aici cu agregare +
// facts + captura snapshot-ului de ÎNCEPUT de etapă (necesar pentru
// "cea mai mare urcare/cădere de la începutul etapei"). ──
export async function processLiveRankChanges(gameweekId) {
  if (!gameweekId) return { events: [], observability: null };
  const snap = await getDocs(query(collection(db, "gameweekLiveScores"), where("gameweekId", "==", gameweekId)));
  if (snap.empty) return { events: [], observability: null };

  const activeUids = await listActiveUserIds();
  const rawRows = snap.docs.map((d) => d.data()).filter((r) => activeUids.has(r.userId));
  if (rawRows.length === 0) return { events: [], observability: null };

  // Punctele REALE de până acum (doar din meciuri), FĂRĂ bonusul de clasament
  // (+300/+150/+100), care se acordă abia la finalizarea etapei. Locurile se
  // recalculează pe aceste puncte (egalitate = același loc), exact ca în Clasamentul LIVE.
  const pts = (r) => (typeof r.pointsFromMatches === "number" ? r.pointsFromMatches : Math.max(0, (r.totalPoints || 0) - (r.rankingBonus || 0)));
  const sorted = [...rawRows].sort((a, b) => pts(b) - pts(a));
  const profiles = await getUserPublicProfiles(sorted.map((r) => r.userId));
  let lastPts = null, lastRank = 0;
  const rows = sorted.map((r, i) => {
    const p = pts(r);
    if (p !== lastPts) { lastRank = i + 1; lastPts = p; }
    return { uid: r.userId, rank: lastRank, nickname: profiles[r.userId]?.nickname || r.userId, seasonPoints: p };
  });

  const snapshotRef = doc(db, "feedState", `rankSnapshotEtapa_${gameweekId}`);
  const gwStartRef = doc(db, "feedState", `gwStartRanks_${gameweekId}`);
  const stageMemRef = doc(db, "feedState", `stageMemory_${gameweekId}`);
  const recentVariants = await getRecentVariantsMap();

  const { events: baseEvents, prevState, gwStartRanks, stageMem, oldMem } = await runTransaction(db, async (tx) => {
    const prevSnap = await tx.get(snapshotRef);
    const prevState = prevSnap.exists() ? prevSnap.data().ranks : null;
    const gwStartSnap = await tx.get(gwStartRef);
    const stageMemSnap = await tx.get(stageMemRef);
    const mem = stageMemSnap.exists() ? stageMemSnap.data() : emptyStageMemory(gameweekId);

    const raw = detectRankChangeEvents(prevState, rows, { idPrefix: `rank_etapa_${gameweekId}`, scopeLabel: " etapei", recentVariants });
    const detected = aggregateRankStory(raw);
    // Citiri ÎNAINTE de orice scriere: statusul existent al fiecărui eveniment (vezi mai jos).
    const existingEv = await Promise.all(detected.map((e) => tx.get(doc(db, "feedEvents", e.id))));

    const nextState = {};
    rows.forEach((r) => { nextState[r.uid] = { rank: r.rank, points: r.seasonPoints || 0 }; });
    tx.set(snapshotRef, { ranks: nextState, gameweekId, updatedAt: serverTimestamp() });
    if (!gwStartSnap.exists()) tx.set(gwStartRef, { ranks: nextState, gameweekId, capturedAt: serverTimestamp() });

    // IDEMPOTENȚĂ — memoria etapei (matchesProcessed, istoricul de
    // lider) se actualizează DOAR dacă s-a schimbat ceva cu adevărat
    // (raw.length>0) sau e prima procesare vreodată. O reprocesare a
    // EXACT aceleiași stări nu trebuie să incrementeze contorul — altfel
    // ID-urile poveștilor bazate pe matchesProcessed (leader_count etc.)
    // s-ar schimba la fiecare reluare, rupând deduplicarea.
    const somethingChanged = raw.length > 0 || !prevState;
    const nextMem = somethingChanged ? updateStageMemoryWithRanking(mem, rows) : mem;
    if (somethingChanged) tx.set(stageMemRef, nextMem, { merge: false });

    // NU se mai publică automat: evenimentele noi intră ca „candidate” în Admin → Feed,
    // iar Adminul alege ce publică. Ce era deja publicat/ignorat își păstrează statusul.
    detected.forEach((e, i) => tx.set(doc(db, "feedEvents", e.id), { ...e, status: existingEv[i].exists() ? (existingEv[i].data().status || "published") : "candidate" }, { merge: true }));
    return { events: detected, prevState, gwStartRanks: gwStartSnap.exists() ? gwStartSnap.data().ranks : nextState, stageMem: nextMem, oldMem: mem };
  });

  // Poveștile din Story Engine — scrise separat (nu au nevoie de
  // aceeași tranzacție, sunt derivate, nu autoritate primară).
  //
  // BUG REPARAT: leader/podium/bottom "tocmai s-a schimbat" TREBUIE
  // comparate cu memoria DINAINTE de actualizare (oldMem) — dacă
  // foloseau memoria deja actualizată (stageMem), liderul curent era
  // deja înregistrat ca ultima intrare din istoric ÎNAINTE de
  // comparație, deci "tocmai a devenit lider" era mereu FALSE. Asta
  // explica de ce leader_return nu se declanșa niciodată. Momentum/
  // streak-urile rămân pe memoria NOUĂ (au nevoie de valorile proaspăt
  // actualizate — bestRank/worstRank/streak curent).
  const storyEvents = [
    ...detectLeaderStory(oldMem, rows, oldMem.lastDetachGapReported || 0),
    ...detectPodiumStory(oldMem, rows),
    ...detectBottomStory(oldMem, rows),
    ...detectMomentumAndStreaks(stageMem, rows),
    ...detectRivalry(stageMem),
  ];

  // Dacă "se desprinde" tocmai s-a spus, ținem minte avansul raportat,
  // ca reprocesările următoare să compare împotriva ACESTEI valori
  // (nu 0) — altfel pragul de creștere semnificativă e mereu îndeplinit
  // și povestea tot se repetă la fiecare meci, exact bug-ul semnalat.
  const detachEvent = storyEvents.find((e) => e.subtype === "leader_detach");
  if (detachEvent) {
    const stageMemRef2 = doc(db, "feedState", `stageMemory_${gameweekId}`);
    await setDoc(stageMemRef2, { lastDetachGapReported: detachEvent.metadata.gap }, { merge: true }).catch(() => {});
  }

  // Când Story Engine produce leader_return PENTRU ACEEAȘI persoană ÎN
  // ACEEAȘI reprocesare, cardul de bază "new_leader" (generic) devine
  // redundant — "revine pe primul loc" spune povestea mai bine.
  // Filtrare LOCALĂ, doar în acest apel (nu prin storyKey global, care
  // ar coliza greșit momente diferite ale ACELUIAȘI utilizator).
  const returningUids = new Set(storyEvents.filter((e) => e.subtype === "leader_return").flatMap((e) => e.actors));
  const baseEventsFiltered = baseEvents.filter((e) => !(e.subtype === "new_leader" && returningUids.has(e.actors[0])));

  // Marchează variantele efectiv folosite (anti-repetiție viitoare).
  for (const e of baseEventsFiltered) {
    if (e.variantIndex != null) await markVariantUsed(e.subtype, e.variantIndex, recentVariants);
  }

  const factEvents = [];
  try {
    const gapFact = buildStandingsGapFact(gameweekId, rows);
    if (gapFact) factEvents.push(gapFact);
    const moveFact = buildBiggestMoveOfGameweekFact(gameweekId, gwStartRanks, rows);
    if (moveFact) factEvents.push(moveFact);
    // ── Situația STATICĂ actuală — strict din rows, fără nicio
    // dependență de leaderHistory/stageMemory. Spre deosebire de
    // leader_established/bottom_established (legate de prima procesare
    // LIVE), acestea se pot genera oricând, inclusiv prin Regenerate pe
    // o etapă deja încheiată. Id stabil per etapă — merge:true la
    // saveFeedEvents, deci rulări repetate actualizează, nu duplică. ──
    const leaderFact = buildCurrentLeaderFact(gameweekId, rows);
    if (leaderFact) factEvents.push(leaderFact);
    const bottomFact = buildCurrentBottomFact(gameweekId, rows);
    if (bottomFact) factEvents.push(bottomFact);
    const podiumFact = buildCurrentPodiumFact(gameweekId, rows);
    if (podiumFact) factEvents.push(podiumFact);
  } catch (err) {
    console.error("Eroare la facts de clasament:", err);
  }

  const { events: budgeted, observability } = applyEditorialBudget([...baseEventsFiltered, ...storyEvents, ...factEvents]);
  const newOnes = budgeted.filter((e) => !baseEvents.some((b) => b.id === e.id)); // baseEvents deja scrise în tranzacție
  if (newOnes.length > 0) await saveFeedEvents(newOnes);

  // rows + prevRanks: folosite de știrea automată de clasament (mai jos), fără citiri în plus.
  return { events: budgeted, observability, rows, prevRanks: prevState };
}

// ══════════════════════════════════════════════════════════════════
// ȘTIREA AUTOMATĂ DE CLASAMENT (cerută de Lu, dec 2026) — publicată
// direct, fără Admin → Feed, dar DOAR după minim 4 meciuri validate în
// etapă (înainte clasamentul e prea volatil). Un singur card PE ZI,
// actualizat pe loc după fiecare validare (id fix pe zi, nu carduri noi):
// compară clasamentul ETAPEI de acum cu cel de la începutul zilei și
// spune cea mai mare urcare, cea mai mare cădere și restul mutărilor de
// minim 3 locuri. Dacă nimeni nu mai are 3+ locuri, cardul zilei dispare.
// Dacă Adminul l-a ignorat în Admin → Feed, rămâne ignorat.
// Restul mecanismului (candidații din Admin → Feed) rămâne neatins.
// ══════════════════════════════════════════════════════════════════
const RANK_NEWS_MIN_VALIDATED = 4;
const RANK_NEWS_MIN_MOVE = 3;
const RANK_NEWS_FRESH_MS = 24 * 3600 * 1000;
const RANK_NEWS_OLD_PRIORITY = 45;

function locuri(n) { return n === 1 ? "un loc" : `${n} locuri`; }
function semn(n) { return n > 0 ? `+${n}` : `−${Math.abs(n)}`; }

export function buildDailyRankNewsEvent(id, baseRanks, rows) {
  if (!baseRanks || !rows || rows.length === 0) return null;
  const moves = rows
    .filter((r) => baseRanks[r.uid])
    .map((r) => ({ uid: r.uid, nickname: r.nickname, from: baseRanks[r.uid].rank, to: r.rank, moved: baseRanks[r.uid].rank - r.rank }))
    .filter((m) => Math.abs(m.moved) >= RANK_NEWS_MIN_MOVE);
  if (moves.length === 0) return null;

  const byClimb = [...moves].filter((m) => m.moved > 0).sort((a, b) => (b.moved - a.moved) || (a.to - b.to));
  const byDrop = [...moves].filter((m) => m.moved < 0).sort((a, b) => (a.moved - b.moved) || (a.to - b.to));
  const climb = byClimb[0] || null;
  const drop = byDrop[0] || null;
  const others = moves.filter((m) => m !== climb && m !== drop).sort((a, b) => b.moved - a.moved);

  // Titlul = mutarea cea mai mare (urcarea câștigă la egalitate sau dacă duce pe locul 1).
  const headlineIsClimb = !!climb && (!drop || climb.to === 1 || climb.moved >= Math.abs(drop.moved));
  let title;
  if (headlineIsClimb) {
    title = climb.to === 1
      ? `🚀 ${climb.nickname} urcă ${locuri(climb.moved)} azi și preia conducerea etapei`
      : `🚀 ${climb.nickname} urcă ${locuri(climb.moved)} azi în clasamentul etapei: de pe ${climb.from} pe ${climb.to}`;
  } else {
    title = `📉 ${drop.nickname} coboară ${locuri(Math.abs(drop.moved))} azi în clasamentul etapei: de pe ${drop.from} pe ${drop.to}`;
  }
  const lines = [];
  if (headlineIsClimb && drop) lines.push(`📉 Cea mai mare cădere: ${drop.nickname}, de pe ${drop.from} pe ${drop.to}`);
  if (!headlineIsClimb && climb) lines.push(`🚀 Cea mai mare urcare: ${climb.nickname}, de pe ${climb.from} pe ${climb.to}`);
  if (others.length > 0) lines.push(`Alte mutări mari: ${others.map((m) => `${m.nickname} ${semn(m.moved)}`).join(", ")}`);

  const biggest = Math.max(...moves.map((m) => Math.abs(m.moved)));
  return {
    id, type: TYPE.RANK, subtype: "daily_rank_news", ts: Date.now(),
    importance: IMPORTANCE.BIG_CLIMB, priority: IMPORTANCE.BIG_CLIMB, category: "clasament",
    actors: moves.map((m) => m.uid), version: 2,
    icon: climb ? "up" : "down", important: biggest >= 5,
    title, subtitle: lines.length > 0 ? lines.join("\n") : null,
    detail: { moves },
  };
}

async function countValidatedMatches(gameweekId) {
  const snap = await getDocs(query(collection(db, "matches"), where("gameweekId", "==", gameweekId)));
  return snap.docs.filter((d) => d.data().status === "finished").length;
}

async function publishDailyRankNews(gameweekId, rows, prevRanks) {
  if (!gameweekId || !prevRanks || !rows || rows.length === 0) return null;
  const validated = await countValidatedMatches(gameweekId);
  if (validated < RANK_NEWS_MIN_VALIDATED) return null;

  const dateKey = new Date().toISOString().slice(0, 10);
  // Clasamentul de la începutul zilei = starea de DINAINTEA primei validări de azi.
  const baseRef = doc(db, "feedState", `rankDayStart_${gameweekId}_${dateKey}`);
  const baseSnap = await getDoc(baseRef);
  let baseRanks = baseSnap.exists() ? baseSnap.data().ranks : null;
  if (!baseRanks) {
    baseRanks = prevRanks;
    await setDoc(baseRef, { ranks: prevRanks, gameweekId, capturedAt: serverTimestamp() });
  }

  const id = `ranknews_${gameweekId}_${dateKey}`;
  const ref = doc(db, "feedEvents", id);
  const existing = await getDoc(ref);
  if (existing.exists() && existing.data().status === "ignored") return null;

  const event = buildDailyRankNewsEvent(id, baseRanks, rows);
  if (!event) {
    if (existing.exists()) await deleteDoc(ref);
    return null;
  }
  await setDoc(ref, { ...event, status: "published" });
  return event;
}

// ── Wrapper peste processLiveRankChanges — NU e un al doilea motor de
// clasament (motorul rămâne exact cel din feedStoryEngine.js, neatins),
// doar o gardă de VIZIBILITATE cerută explicit: dacă într-o zi se
// validează 9 meciuri succesiv, nu vreau 9 carduri de clasament — vreau
// UNUL SINGUR, care reflectă situația ACTUALĂ, înlocuit (nu adăugat) de
// fiecare rulare ulterioară din aceeași zi. Motorul intern
// (detectRankChangeEvents/aggregateRankStory) rămâne liber să combine
// mai multe schimbări simultane într-o poveste — asta se păstrează,
// neatinsă; garda de-aici acționează DOAR între apeluri diferite, nu în
// interiorul unuia singur. ──
export async function processLiveRankChangesCapped(gameweekId) {
  const result = await processLiveRankChanges(gameweekId);
  await publishDailyRankNews(gameweekId, result.rows, result.prevRanks)
    .catch((err) => console.error("Eroare la știrea automată de clasament:", err));
  const clasamentIds = result.events.filter((e) => e.category === "clasament").map((e) => e.id);
  if (clasamentIds.length === 0) return result; // nimic nou azi — cardurile de mai devreme rămân valabile, nu le atingem

  const dateKey = new Date().toISOString().slice(0, 10);
  const trackerRef = doc(db, "feedState", `dailyRankVisible_${gameweekId}_${dateKey}`);
  const trackerSnap = await getDoc(trackerRef).catch(() => null);
  const previousIds = trackerSnap?.exists() ? (trackerSnap.data().ids || []) : [];

  // Tot ce era vizibil azi și NU mai face parte din rezultatul PROASPĂT
  // al acestei rulări e depășit — șters, nu doar ascuns, ca să nu se
  // adune carduri vechi despre tranziții intermediare.
  const toDelete = previousIds.filter((id) => !clasamentIds.includes(id));
  for (const id of toDelete) {
    // Doar candidații nepublicați se curăță; ce a publicat Adminul rămâne în Feed.
    const d = await getDoc(doc(db, "feedEvents", id)).catch(() => null);
    if (d?.exists() && d.data().status === "published") continue;
    await deleteDoc(doc(db, "feedEvents", id)).catch(() => {});
  }
  await setDoc(trackerRef, { ids: clasamentIds, gameweekId, updatedAt: serverTimestamp() });

  return result;
}

// ── Duel de Echipe — "pulsul" editorial cel mai echilibrat/dezechilibrat
// din situația LIVE curentă. NU exista deloc înainte (verificat explicit
// în feedStoryEngine.js/feedFactsEngine.js — nimic). Reutilizează
// `gameweekLiveScores` (deja publicat de recomputeAndPublish, aceeași
// citire ca processLiveRankChanges de mai sus, apelate mereu împreună —
// nicio citire Firestore nouă în plus) — nu mecanismul Duelului în sine
// (config.groups, deja calculat de Admin la deschiderea Surprizei), nu
// scorul (aceeași formulă `teamScore`, mutată acum într-un loc comun cu
// UI-ul de Duel, nu recalculată diferit). O singură știre/zi (ID cu data
// calendaristică — regenerarea în aceeași zi suprascrie idempotent,
// nu duplică; o zi nouă capătă natural un ID nou, deci text proaspăt). ──
export async function processTeamDuelPulse(gameweekId) {
  const secretMain = await getSecretMain(gameweekId);
  if (!secretMain || secretMain.type !== "team-duel-random" || !secretMain.mainRevealed) return { event: null };
  const groups = secretMain.config?.groups || [];
  if (groups.length === 0) return { event: null };

  const snap = await getDocs(query(collection(db, "gameweekLiveScores"), where("gameweekId", "==", gameweekId)));
  if (snap.empty) return { event: null };
  const liveScores = {};
  snap.docs.forEach((d) => { const r = d.data(); liveScores[r.userId] = r.totalPoints || 0; });

  const scored = groups.map((g) => ({
    ...g, scoreA: teamScore(g.teamA, liveScores), scoreB: teamScore(g.teamB, liveScores),
  })).map((g) => ({ ...g, diff: Math.abs(g.scoreA - g.scoreB) }));

  const mostBalanced = [...scored].sort((a, b) => a.diff - b.diff)[0];
  const mostUnbalanced = [...scored].sort((a, b) => b.diff - a.diff)[0];
  // Varietate zilnică, determinist (nu Math.random) — alternează pe
  // baza zilei calendaristice, nu a orei rulării (aceeași zi = aceeași
  // alegere, indiferent de câte ori se reapelează).
  const dateKey = new Date().toISOString().slice(0, 10);
  const pickBalanced = hashSeedLocal(dateKey + gameweekId) % 2 === 0;
  const chosen = pickBalanced ? mostBalanced : mostUnbalanced;
  if (!chosen || chosen.diff === 0) return { event: null }; // egalitate perfectă - nici "echilibrat" nici "dezechilibrat" nu spune nimic nou

  const allUids = [...chosen.teamA, ...chosen.teamB];
  const profiles = await getUserPublicProfiles(allUids);
  const namesA = chosen.teamA.map((uid) => profiles[uid]?.nickname || uid).join(" & ");
  const namesB = chosen.teamB.map((uid) => profiles[uid]?.nickname || uid).join(" & ");

  const event = buildTeamDuelPulseEvent(dateKey, namesA, namesB, teamScoreDisplay(chosen.scoreA), teamScoreDisplay(chosen.scoreB), pickBalanced);
  await saveFeedEvents([event]);
  return { event };
}

async function getExactScorersUidsForMatch(matchId) {
  const snap = await getDocs(query(collection(db, "matchPoints"), where("matchId", "==", matchId)));
  return snap.docs.map((d) => d.data()).filter((p) => p.scorePoints === 120).map((p) => p.uid);
}
async function getExactScorersForMatch(matchId) {
  const exactUids = await getExactScorersUidsForMatch(matchId);
  if (exactUids.length === 0) return [];
  const profiles = await getUserPublicProfiles(exactUids);
  return exactUids.map((uid) => profiles[uid]?.nickname || uid);
}

// ── Meciuri terminate — AGREGAT într-un singur card (meci final + scor
// exact), PLUS facts derivate (distribuția predicțiilor, "nimeni n-a
// nimerit"), PLUS banter atașat dacă subtipul se pretează, cu cooldown
// persistat. ──
// ══════════════════════════════════════════════════════════════════
// FAZA 1 reads — procesarea meciurilor Final rulează DOAR din fluxul
// Admin (după publicarea rezultatului + matchPoints), nu pe fiecare
// telefon la fiecare deschidere de Home. Marker PERSISTENT pe meci
// (feedProcessedSig = scorul procesat) → zero citiri pentru a verifica
// „ce e de procesat" (Adminul are deja lista meciurilor), un singur set
// de scrieri per meci, o singură dată. Corecție de scor ulterioară →
// semnătura diferă → reprocesare legitimă. Eșec → markerul NU se scrie
// → se reia la următoarea validare sau din butonul Admin de reluare.
// Lock în memorie: două apăsări rapide nu rulează în paralel.
// ══════════════════════════════════════════════════════════════════
let pendingFinishedRun = null;
export async function processPendingFinishedMatchesFeed(gwMatches) {
  if (pendingFinishedRun) return pendingFinishedRun;
  pendingFinishedRun = (async () => {
    const sigOf = (m) => `${m.realScoreA}-${m.realScoreB}`;
    const pending = (gwMatches || []).filter((m) =>
      m.status === "finished" && m.realScoreA != null && m.realScoreB != null && m.feedProcessedSig !== sigOf(m));
    if (pending.length === 0) return { processed: 0, events: 0 };
    const events = await processFinishedMatches(pending);
    await Promise.all(pending.map((m) =>
      setDoc(doc(db, "matches", m.id), { feedProcessedSig: sigOf(m) }, { merge: true })));
    return { processed: pending.length, events: events.length };
  })();
  try { return await pendingFinishedRun; } finally { pendingFinishedRun = null; }
}

export async function processFinishedMatches(matches, allGwMatches) {
  const recentBanter = await getRecentBanterKeys();
  const recentVariants = await getRecentVariantsMap();
  const usedThisRun = [];

  const events = [];
  for (const m of matches) {
    const exactScorers = await getExactScorersForMatch(m.id).catch(() => []);
    const built = buildMatchFinalEvent(m, exactScorers, recentVariants);
    if (!built) continue;
    const [finalEv, exactEv] = built; // buildMatchFinalEvent întoarce acum [final, exact?] — carduri separate
    if (exactEv?.exactScoreVariantIndex != null) await markVariantUsed("exact_score_single", exactEv.exactScoreVariantIndex, recentVariants);
    let ev = finalEv;
    if (exactScorers.length >= 4) {
      ev = attachBanter(ev, recentBanter);
      if (ev.banterKey) usedThisRun.push(ev.banterKey);
    }
    events.push(ev);
    if (exactEv) events.push(exactEv);

    try {
      const [predSnap, mpSnap] = await Promise.all([
        getDocs(query(collection(db, "predictions"), where("matchId", "==", m.id))),
        getDocs(query(collection(db, "matchPoints"), where("matchId", "==", m.id))),
      ]);
      const preds = predSnap.docs.map((d) => d.data());
      const mpRows = mpSnap.docs.map((d) => d.data());
      const exactUids = mpRows.filter((p) => p.scorePoints === 120).map((p) => p.uid);
      const zeroUids = mpRows.filter((p) => p.scorePoints === 0).map((p) => p.uid);

      if (preds.length > 0) {
        const uids = preds.map((p) => p.userId);
        const profiles = await getUserPublicProfiles(uids);
        const predsWithNames = preds.map((p) => ({ ...p, nickname: profiles[p.userId]?.nickname || p.userId }));
        const distFact = buildPredictionDistributionFact(m, predsWithNames);
        if (distFact) events.push(distFact);
        const surpriseFact = buildSurpriseFact(m, preds, exactScorers.length);
        if (surpriseFact) events.push(surpriseFact);
        const consensusEvs = detectConsensusStory(m, predsWithNames, recentVariants);
        for (const ce of consensusEvs) { if (ce.variantIndex != null) await markVariantUsed(ce.subtype, ce.variantIndex, recentVariants); }
        events.push(...consensusEvs);
      }

      // Streak-uri de scor exact/zero — actualizare IDEMPOTENTĂ (guard
      // pe matchId, ca reprocesarea aceluiași meci să nu incrementeze
      // streak-ul de două ori).
      if (exactUids.length > 0 || zeroUids.length > 0) {
        const stageMemRef = doc(db, "feedState", `stageMemory_${m.gameweekId}`);
        await runTransaction(db, async (tx) => {
          const snap = await tx.get(stageMemRef);
          const mem = snap.exists() ? snap.data() : emptyStageMemory(m.gameweekId);
          const processedMatchIds = mem.processedMatchIdsForScoring || [];
          if (processedMatchIds.includes(m.id)) return; // deja procesat — no-op
          const nextMem = updateStageMemoryWithMatchScoring(mem, exactUids, zeroUids);
          nextMem.processedMatchIdsForScoring = [...processedMatchIds, m.id];
          tx.set(stageMemRef, nextMem, { merge: false });
        });
      }
    } catch (err) {
      console.error("Eroare la facts/story de predicții pentru meci:", m.id, err);
    }
  }

  if (events.length > 0) {
    await saveFeedEvents(events);
    await Promise.all(matches.map((m) => deleteDoc(doc(db, "feedEvents", `upcoming_${m.id}`)).catch(() => {})));
  }
  if (usedThisRun.length > 0) {
    for (const key of usedThisRun) await markBanterUsed(key, recentBanter);
  }

  // RECAP — o singură dată per etapă, DOAR când toate meciurile etapei
  // sunt Final. Idempotent: verifică flag-ul din memoria etapei într-o
  // tranzacție, înainte de a genera.
  if (allGwMatches && allGwMatches.length > 0) {
    const allFinal = allGwMatches.every((m) => m.status === "finished" || m.status === "cancelled" || m.status === "postponed");
    if (allFinal) {
      const recapEvent = await maybeGenerateRecap(matches[0]?.gameweekId || allGwMatches[0].gameweekId);
      if (recapEvent) events.push(recapEvent);
    }
  }

  return events;
}

async function maybeGenerateRecap(gameweekId) {
  if (!gameweekId) return null;
  const stageMemRef = doc(db, "feedState", `stageMemory_${gameweekId}`);
  const shouldGenerate = await runTransaction(db, async (tx) => {
    const snap = await tx.get(stageMemRef);
    const mem = snap.exists() ? snap.data() : emptyStageMemory(gameweekId);
    if (mem.recapGenerated) return false;
    tx.set(stageMemRef, { ...mem, recapGenerated: true }, { merge: false });
    return true;
  });
  if (!shouldGenerate) return null;

  const memSnap = await getDoc(stageMemRef);
  const mem = memSnap.data();
  const finalRankSnap = await getDoc(doc(db, "feedState", `rankSnapshotEtapa_${gameweekId}`));
  if (!finalRankSnap.exists()) return null;
  const ranks = finalRankSnap.data().ranks;
  const profiles = await getUserPublicProfiles(Object.keys(ranks));
  const finalRows = Object.entries(ranks).map(([uid, r]) => ({ uid, nickname: profiles[uid]?.nickname || uid, seasonPoints: r.points, rank: r.rank })).sort((a, b) => a.rank - b.rank);
  const exactCounts = {};
  Object.entries(mem.byUid || {}).forEach(([uid, s]) => { if (s.exactCountTotal > 0) exactCounts[uid] = s.exactCountTotal; });

  const recap = buildRecap(gameweekId, mem, finalRows, exactCounts);
  await saveFeedEvents([recap]);
  return recap;
}

// ── MATCH PREVIEW — apelabilă separat, DOAR după ce predicțiile devin
// legal vizibile (lock), conform regulilor deja existente ale
// aplicației. Funcția însăși nu decide CÂND — primește predicțiile deja
// filtrate corect de apelant. ──
export async function processMatchPreview(match) {
  const predSnap = await getDocs(query(collection(db, "predictions"), where("matchId", "==", match.id)));
  const preds = predSnap.docs.map((d) => d.data());
  if (preds.length === 0) return null;
  const profiles = await getUserPublicProfiles(preds.map((p) => p.userId));
  const predsWithNames = preds.map((p) => ({ ...p, nickname: profiles[p.userId]?.nickname || p.userId }));
  const preview = buildMatchPreviewCard(match, predsWithNames);
  if (preview) await saveFeedEvents([preview]);
  return preview;
}

// ── HEALTH CHECK — Admin, diagnostic simplu, la cerere (nu polling
// permanent). ──
export async function getFeedHealthCheck() {
  try {
    const [feedSnap, stateSnap] = await Promise.all([
      getDocs(query(collection(db, "feedEvents"), orderBy("ts", "desc"), fbLimit(1))),
      getDoc(RECENT_BANTER_DOC),
    ]);
    const lastEvent = feedSnap.docs[0]?.data();
    return {
      firestoreReachable: true,
      lastEventId: lastEvent?.id || null,
      lastEventTs: lastEvent?.ts || null,
      feedStateReachable: true,
      recentBanterCount: stateSnap.exists() ? (stateSnap.data().keys || []).length : 0,
      lastError: null,
    };
  } catch (err) {
    return { firestoreReachable: false, lastError: err.message || String(err) };
  }
}

export async function processLiveMatchEvent(match, event) {
  const feedEvent = buildLiveMatchEvent(match, event);
  if (feedEvent) await saveFeedEvents([feedEvent]);
  return feedEvent;
}

export async function processJokerActivation(joker, match, nickname, isExtra = false) {
  const event = buildJokerEvent(joker, match, nickname, isExtra);
  if (event) await saveFeedEvents([event]);
  return event;
}

function resolveTeamId(rawName) {
  const slug = slugify(rawName);
  const aliased = CLUB_ALIASES[slug];
  return aliased ? slugify(aliased) : slug;
}
function hashSeedLocal(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h;
}
function pickRotating(arr, count, seed) {
  if (arr.length <= count) return arr;
  const start = seed % arr.length;
  const result = [];
  for (let i = 0; i < count; i++) result.push(arr[(start + i) % arr.length]);
  return result;
}
function getEditorialSnippetsForMatch(match) {
  const homeId = resolveTeamId(match.homeTeam);
  const awayId = resolveTeamId(match.awayTeam);
  const forTeam = (teamId, teamName) => {
    const all = EDITORIAL_ARTICLES.filter((a) => a.teamId === teamId);
    const football = all.filter((a) => a.title !== "Despre oraș");
    const city = all.filter((a) => a.title === "Despre oraș");
    const seed = hashSeedLocal(match.id + teamId);
    // `teamName` atașat AICI, la selecție — echipa reală din meciul curent
    // (home/away), nu doar id-ul intern — folosit mai jos, în
    // clarifySnippetText, ca să dezambiguizeze textul fără presupuneri.
    return [...pickRotating(football, 2, seed), ...pickRotating(city, 2, seed)].map((a) => ({ ...a, teamName }));
  };
  return [...forTeam(homeId, match.homeTeam), ...forTeam(awayId, match.awayTeam)];
}

export async function processUpcomingMatches(matches, featuredMatchIds = [], gameweekId = null) {
  const now = Date.now();
  // ── Fereastră editorială — SEPARATĂ de fereastra tehnică de sync
  // (aceea rămâne 48h/relevance în football-sync.js, pentru cache).
  // Un meci NORMAL (nu Meciul Săptămânii) devine eligibil pentru Feed
  // DOAR în ziua lui, nu "azi+mâine" și nici cu 7 zile înainte — cerut
  // explicit, ca un meci de mâine să nu concureze deloc cu cele de azi.
  // Meciul Săptămânii, ales manual de Admin, păstrează fereastra largă
  // (UPCOMING_WINDOW_MS, 7 zile) — are o funcție editorială specială,
  // anunțată din timp, intenționat. ──
  const startOfToday = new Date(now); startOfToday.setHours(0, 0, 0, 0);
  const startOfTomorrow = new Date(startOfToday); startOfTomorrow.setDate(startOfTomorrow.getDate() + 1);

  const upcoming = matches.filter((m) => {
    if (m.status !== "scheduled") return false;
    const kickoffMs = m.kickoffAt?.toMillis ? m.kickoffAt.toMillis() : null;
    if (!kickoffMs || kickoffMs <= now) return false;
    if (featuredMatchIds.includes(m.id)) return kickoffMs - now < UPCOMING_WINDOW_MS;
    return kickoffMs < startOfTomorrow.getTime(); // strict, în ziua curentă
  });

  const events = upcoming.map((m) => {
    const snippets = getEditorialSnippetsForMatch(m);
    return buildUpcomingMatchEvent(m, snippets, featuredMatchIds.includes(m.id));
  });

  // ── Fapt de oraș — card propriu, DOAR pentru echipe cu fapt de oraș
  // disponibil, DEDUPLICAT pe etapă (dacă "Despre oraș" al lui Real
  // Madrid a apărut deja, nu se repetă chiar dacă Real Madrid mai
  // joacă o dată în aceeași etapă). Fără persistare, dacă gameweekId
  // lipsește (apelant vechi/test) — degradează elegant, nu crapă. ──
  const cityEvents = [];
  if (gameweekId) {
    const usedRef = doc(db, "feedState", `usedCityFacts_${gameweekId}`);
    const usedSnap = await getDoc(usedRef);
    const used = new Set(usedSnap.exists() ? usedSnap.data().ids || [] : []);
    for (const m of upcoming) {
      const homeId = resolveTeamId(m.homeTeam), awayId = resolveTeamId(m.awayTeam);
      const candidates = EDITORIAL_ARTICLES.filter((a) => a.title === "Despre oraș" && (a.teamId === homeId || a.teamId === awayId) && !used.has(a.id));
      if (candidates.length === 0) continue;
      const chosen = candidates[hashSeedLocal(m.id) % candidates.length];
      used.add(chosen.id);
      cityEvents.push(buildCityFactEvent(m, chosen));
    }
    if (cityEvents.length > 0) await setDoc(usedRef, { ids: [...used] });
  }

  const allEvents = [...events, ...cityEvents];
  if (allEvents.length > 0) await saveFeedEvents(allEvents);
  return allEvents;
}

// ══════════════════════════════════════════════════════════════════
// SURPRIZE ÎN FEED — generic, extensibil la orice mod existent/viitor.
// CREATED nu are nevoie de nicio citire nouă (reutilizează exact
// pub/sm/sb deja încărcate pentru teaser-ul din Home). MATCHUP e
// construit DOAR pentru tipurile cu perechi (Duel*) — celelalte moduri
// (individuale: Trivia/Zaruri/Ruletă/Sabotaj) nu au un "matchup" de
// descris, rămân doar cu evenimentul CREATED.
// ══════════════════════════════════════════════════════════════════
export async function processSurpriseCreated(gameweekId, kind, type, label) {
  if (!type) return null;
  const ev = buildSurpriseCreatedEvent(gameweekId, kind, type, label);
  await saveFeedEvents([ev]);
  return ev;
}

const PAIRING_MODES = new Set(["duel-random", "duel-extreme", "duel-rivali", "team-duel-random"]);

export async function processSurpriseMatchup(gameweekId, kind, type, config) {
  if (!PAIRING_MODES.has(type) || !config?.pairings) return null;
  const uidsInvolved = config.pairings.flatMap((p) =>
    p.playerA ? [p.playerA, p.playerB] : (p.teamA || []).concat(p.teamB || [])
  );
  if (uidsInvolved.length === 0) return null;
  const profiles = await getUserPublicProfiles(uidsInvolved);
  const nameOf = (uid) => profiles[uid]?.nickname || uid;

  const descriptions = config.pairings.map((p) => {
    if (p.teamA && p.teamB) {
      return `${p.teamA.map(nameOf).join(" & ")} vs ${p.teamB.map(nameOf).join(" & ")}`;
    }
    return `${nameOf(p.playerA)} vs ${nameOf(p.playerB)}`;
  });
  const main = descriptions[0];
  const extra = descriptions.length > 1 ? ` (+${descriptions.length - 1} ${descriptions.length - 1 === 1 ? "duel" : "dueluri"})` : "";
  const ev = buildSurpriseMatchupEvent(gameweekId, kind, type, `⚔️ Duelul etapei e gata: ${main}${extra}.`);
  await saveFeedEvents([ev]);
  return ev;
}

// ── RESULT — o singură dată per surpriză rezolvată (id stabil pe
// gameweekId+kind, deci idempotent la reapelare/refresh). Citirea
// tuturor rezultatelor e SIGURĂ ca query larg — regula Firestore
// pentru results/{uid} verifică mainResolved/bonusResolved pe
// documentul PĂRINTE (aceeași condiție pentru toate documentele din
// colecție), nu un tipar de id per-document — deci nu are problema de
// "query refuzat" găsită la jokers/specialPicks. ──
// ── Mystery Box — un eveniment per cutie DESCHISĂ (aleasă), niciodată
// pentru cutiile încă nealese. Apelat chiar de clientul care tocmai a
// ales (submitMysteryBoxPick), cu propriul nickname — fiecare user
// publică DOAR propria alegere, nu pe ale altora. ID stabil pe
// gameweekId+boxIndex, deci idempotent la orice reîncercare. ──
// ══════════════════════════════════════════════════════════════════
// EXTERNAL LIVE — citește delta-ul deja calculat SERVER-SIDE (funcția
// Vercel api/football-sync.js scrie în externalFootballCache/{fixtureId}
// exact ce-i NOU la fiecare sincronizare). Clientul NU reface delta
// detection — doar transformă noutățile în povești Feed, refolosind
// EXACT Story Engine-ul existent (niciun motor nou). ID-uri complet
// deterministe (din buildExternalLiveEvent) — de-i citește 1 user sau
// 16, simultan, rezultatul-i identic, fără duplicate.
//
// Corelare cu date proprii (predicții/scoruri exacte) — DOAR dacă
// meciul e deja blocat (dublă verificare: aici ȘI în interiorul
// buildExternalLiveEvent, defense in depth, ca la restul faptelor).
// ══════════════════════════════════════════════════════════════════
// MATCH INTELLIGENCE — citește cache-ul, publică STRICT lineup (H2H/
// formă/predicții API/accidentări au fost eliminate explicit — vezi
// mai jos). buildLineupEvent întoarce null dacă datele nu susțin o
// afirmație clară — aici doar colectăm și publicăm o dată, idempotent
// (ID determinist pe matchId, deci fără duplicate la reprocesare).
// ══════════════════════════════════════════════════════════════════
export async function processMatchIntelligence(match, cacheDoc) {
  if (!cacheDoc) return [];

  // ── H2H/formă/predicții API/accidentări — ELIMINATE explicit, nu mai
  // sunt generate NICIODATĂ ca și carduri de Feed, indiferent ce mai
  // există în cache (date vechi, de dinainte de această schimbare).
  // football-sync.js nu mai populează aceste câmpuri de la zero, dar un
  // meci mai vechi le putea avea deja cache-uite — fără verificarea
  // asta, tot ar fi reapărut ca "nou" (ts proaspăt) la fiecare poll.
  // Cache-ul rămâne neatins (nu ștergem nimic) — doar nu se mai
  // transformă în conținut de Feed. Rămâne DOAR lineup, singura
  // categorie pre-match cerută. ──
  const events = [];
  if (cacheDoc.lineup) {
    const ev = buildLineupEvent(match, cacheDoc.lineup);
    if (ev) events.push(ev);
  }

  if (events.length > 0) await saveFeedEvents(events);
  return events;
}

export async function processExternalMatchDelta(match, cacheDoc) {
  if (!cacheDoc) return [];
  const events = [];
  const snapshot = { fixtureId: cacheDoc.fixtureId, status: cacheDoc.status, minute: cacheDoc.minute, homeScore: cacheDoc.homeScore, awayScore: cacheDoc.awayScore };

  // Corelare internă — doar dacă privacy permite, calculat O SINGURĂ
  // dată aici (nu la fiecare tip de eveniment).
  let internal = null;
  if (canRevealPredictions(match)) {
    try {
      const mpSnap = await getDocs(query(collection(db, "matchPoints"), where("matchId", "==", match.id)));
      const mpRows = mpSnap.docs.map((d) => d.data());
      internal = { exactCount: mpRows.filter((p) => p.scorePoints === 120).length, jokerCount: 0 };
    } catch { internal = null; }
  }

  if (cacheDoc.lastStatusChange?.to === "1H" && cacheDoc.lastStatusChange?.from !== "1H") {
    const ev = buildExternalLiveEvent("MATCH_STARTED", match, snapshot, {}, internal);
    if (ev) events.push(ev);
  }
  if (cacheDoc.lastStatusChange?.to === "HT") {
    const ev = buildExternalLiveEvent("HALFTIME", match, snapshot, {}, internal);
    if (ev) events.push(ev);
  }
  if (cacheDoc.lastStatusChange?.to === "FT") {
    // INFORMATIV — NU acordă puncte, NU înlocuiește Admin Final.
    const ev = buildExternalLiveEvent("FULLTIME", match, snapshot, {}, internal);
    if (ev) events.push(ev);
  }
  for (const rawEvent of cacheDoc.lastDeltaEvents || []) {
    if (rawEvent.type === "GOAL" || rawEvent.type === "OWN_GOAL" || rawEvent.type === "PENALTY_GOAL") {
      const before = cacheDoc.lastScoreChange?.before || { home: 0, away: 0 };
      const after = cacheDoc.lastScoreChange?.after || snapshot;
      const semantic = classifyScoreChange(before, after);
      const ev = buildExternalLiveEvent("GOAL", match, snapshot,
        { eventId: rawEvent.id, before, after, team: rawEvent.team, player: rawEvent.player, minute: rawEvent.minute, semantic }, internal);
      if (ev) events.push(ev);
    } else if (rawEvent.type === "RED_CARD") {
      const ev = buildExternalLiveEvent("RED_CARD", match, snapshot, { eventId: rawEvent.id, team: rawEvent.team, player: rawEvent.player, minute: rawEvent.minute }, internal);
      if (ev) events.push(ev);
    } else if (rawEvent.type === "MISSED_PENALTY") {
      const ev = buildExternalLiveEvent("MISSED_PENALTY", match, snapshot, { eventId: rawEvent.id, team: rawEvent.team, player: rawEvent.player, minute: rawEvent.minute }, internal);
      if (ev) events.push(ev);
    }
  }

  if (events.length > 0) await saveFeedEvents(events);
  return events;
}

// ── Filler zilnic — apelat de client la fiecare deschidere de Home.
// NU publică orbește: verifică întâi dacă a existat activitate REALĂ
// (orice tip de eveniment, nu doar filler-e vechi) în ultimele ~6h —
// prag mai mic decât înainte, ca să încapă 3 sloturi/zi cerute
// explicit, fără să suprapună conținut real (dacă etapa-i vie, orice
// eveniment real din ultimele 6h oprește complet filler-ul).
//
// Mix: ~20% citate (autor NEREPETAT în ultimele MAX_RECENT_AUTHORS),
// ~25% fapte club/oraș (din editorialContent.js, deja existent),
// restul proverbe/glume (funContent.js) — ponderi din cerința explicită,
// nu matematic exacte, doar direcție de diversitate. ──
const RECENT_QUOTE_AUTHORS_DOC = doc(db, "feedState", "recentQuoteAuthors");
const MAX_RECENT_AUTHORS = 8;

async function getRecentQuoteAuthors() {
  const snap = await getDoc(RECENT_QUOTE_AUTHORS_DOC);
  return snap.exists() ? snap.data().authors || [] : [];
}
async function markQuoteAuthorUsed(author, recentList) {
  const next = [author, ...recentList.filter((a) => a !== author)].slice(0, MAX_RECENT_AUTHORS);
  await setDoc(RECENT_QUOTE_AUTHORS_DOC, { authors: next, updatedAt: serverTimestamp() });
}

function pickQuoteAvoidingAuthors(seed, recentAuthors) {
  const recentSet = new Set(recentAuthors);
  const candidates = ALL_QUOTES.filter((q) => !recentSet.has(q.author));
  const pool = candidates.length > 0 ? candidates : ALL_QUOTES; // dacă am epuizat autorii noi, reluăm din tot
  return pool[hashSeedLocal(seed) % pool.length];
}

function pickEditorialFact(seed) {
  const facts = EDITORIAL_ARTICLES.filter((a) => a.title === "Despre echipă" || a.title === "Despre oraș");
  if (facts.length === 0) return null;
  return facts[hashSeedLocal(seed) % facts.length];
}

const MAX_DAILY_SLOTS = 3;
const MIN_GAP_BETWEEN_SLOTS_MS = 4 * 3600 * 1000; // spațiere minimă, ca 3/zi să nu vină îngrămădite

export async function processDailyFillerIfQuiet() {
  const recentSnap = await getDocs(query(collection(db, "feedEvents"), orderBy("ts", "desc"), fbLimit(1)));
  const mostRecent = recentSnap.docs[0]?.data();
  const QUIET_THRESHOLD_MS = 6 * 3600 * 1000;
  if (mostRecent && Date.now() - mostRecent.ts < QUIET_THRESHOLD_MS && mostRecent.category !== "fun") return null;

  const dateKey = new Date().toISOString().slice(0, 10);
  const todaySnap = await getDocs(query(collection(db, "feedEvents"), where("detail.fillerDateKey", "==", dateKey)));
  const slotsUsedToday = todaySnap.size;
  if (slotsUsedToday >= MAX_DAILY_SLOTS) return null;

  const lastFillerTs = todaySnap.docs.reduce((max, d) => Math.max(max, d.data().ts || 0), 0);
  if (lastFillerTs > 0 && Date.now() - lastFillerTs < MIN_GAP_BETWEEN_SLOTS_MS) return null;

  const slotIndex = slotsUsedToday;
  const slotSeed = `${dateKey}_slot${slotIndex}`;
  // Ponderi ~20% citat / ~25% fapt / ~55% glumă-proverb — determinist pe slot, nu Math.random.
  const roll = hashSeedLocal(slotSeed) % 100;

  let ev = null;
  if (roll < 20) {
    const recentAuthors = await getRecentQuoteAuthors();
    const quote = pickQuoteAvoidingAuthors(slotSeed, recentAuthors);
    ev = buildQuoteEvent(dateKey, slotIndex, quote);
    if (ev) { ev.detail.fillerDateKey = dateKey; await markQuoteAuthorUsed(quote.author, recentAuthors); }
  } else if (roll < 45) {
    const fact = pickEditorialFact(slotSeed);
    if (fact) {
      ev = {
        id: `dailyfact_${dateKey}_${slotIndex}`, type: "fact", subtype: "daily_club_fact", ts: Date.now(),
        importance: 42, actors: [], version: 2, icon: "fun", important: false,
        title: fact.subtitle || fact.title, subtitle: fact.body || null,
        category: "fun", priority: 42, detail: { source: "internal", fillerDateKey: dateKey },
      };
    }
  }
  if (!ev) {
    ev = buildDailyFillerEvent(`${dateKey}_${slotIndex}`, FUN_ITEMS);
    if (ev) ev.detail.fillerDateKey = dateKey;
  }

  if (!ev) return null;
  await saveFeedEvents([ev]);
  return ev;
}

// ── CLUB FACTS — istoric PERSISTENT în Firestore (nu doar state
// temporar în browser, cerut explicit — supraviețuiește refresh/
// regenerare/redeschiderea aplicației). Un document per fapt folosit,
// în feedState/clubFactHistory/{factId}. ──
const CLUB_FACT_HISTORY_COLLECTION = "clubFactHistory";
const EXCLUSIVE_GROUP_COOLDOWN_MS = 14 * 24 * 3600 * 1000; // ~2 săptămâni înainte să poată reveni ceva din același grup

// ── FIX READS (audit) — WelcomeScreen se remontează la orice navigare
// Home → alt ecran → Home, iar Club Facts recitea ÎNTREAGA istorie
// (feedState/clubFactHistory/items) pentru fiecare meci eligibil la
// FIECARE remount, chiar dacă meciul respectiv fusese deja complet
// verificat în aceeași sesiune. Gardă MODULE-LEVEL (nu useRef — supra-
// viețuiește exact traseul Home→altceva→Home în cadrul aceleiași
// sesiuni SPA, cerut explicit) — matchId intră în Set STRICT dacă
// fereastra temporală era activă ȘI apelul a reușit fără eroare (dacă
// meciul încă nu era în fereastră, isClubFactWindowActive întorcea deja
// [] instant, fără citire — acel caz NU trebuie garda, ca fereastra să
// poată deveni activă mai târziu). Algoritmul original
// (processClubFactsForMatch) rămâne complet neatins — wrapper STRICT. ──
const clubFactsSessionVerified = new Set();

export async function processClubFactsForMatchGuarded(match, now = Date.now()) {
  if (clubFactsSessionVerified.has(match.id)) return [];
  const kickoffMs = match.kickoffAt?.toMillis ? match.kickoffAt.toMillis() : null;
  const windowActive = kickoffMs ? isClubFactWindowActive(kickoffMs, now) : false;
  const events = await processClubFactsForMatch(match, now);
  if (windowActive) clubFactsSessionVerified.add(match.id);
  return events;
}

export async function processClubFactsForMatch(match, now = Date.now()) {
  const kickoffMs = match.kickoffAt?.toMillis ? match.kickoffAt.toMillis() : null;
  if (!kickoffMs || !isClubFactWindowActive(kickoffMs, now)) return [];

  const historySnap = await getDocs(collection(db, "feedState", "clubFactHistory", "items"));
  const history = {};
  historySnap.docs.forEach((d) => {
    const data = d.data();
    history[d.id] = {
      shownCount: data.shownCount || 0,
      lastShownAt: data.lastShownAt || 0,
      usedInThisWindow: data.lastMatchIdUsedFor === match.id,
      exclusiveGroupRecentlyUsed: false,
    };
  });

  // BUG REAL GĂSIT PRIN TESTARE (regenerare): dacă acest meci ANUME a
  // avut deja o selecție publicată, o a doua rulare alegea fapte
  // DIFERITE (fiindcă doar faptul exact folosit era exclus, nu tot
  // meciul) — două informații diferite despre aceeași echipă pentru
  // ACELAȘI meci, exact interzis explicit. Acum: dacă meciul a fost
  // deja procesat, nu se mai reface selecția — idempotent per meci,
  // nu doar per fapt individual.
  const alreadyProcessedForThisMatch = Object.values(history).some((h) => h.usedInThisWindow);
  if (alreadyProcessedForThisMatch) return [];

  // Marcăm grupurile exclusive folosite recent (cooldown), pe TOATE faptele din acel grup.
  const recentGroups = new Set();
  historySnap.docs.forEach((d) => {
    const data = d.data();
    if (data.exclusiveGroup && now - (data.lastShownAt || 0) < EXCLUSIVE_GROUP_COOLDOWN_MS) recentGroups.add(data.exclusiveGroup);
  });
  CLUB_FACTS.forEach((f) => {
    if (f.exclusiveGroup && recentGroups.has(f.exclusiveGroup)) {
      history[f.id] = { ...(history[f.id] || { shownCount: 0 }), exclusiveGroupRecentlyUsed: true };
    }
  });

  const { matchup, home, away } = selectClubFactsForMatch(CLUB_FACTS, match.homeTeam, match.awayTeam, history);
  const events = [];
  const usedFacts = [];

  if (matchup) {
    const ev = buildClubFactEvent(match, matchup, "matchup");
    if (ev) { events.push(ev); usedFacts.push(matchup); }
  } else {
    if (home) { const ev = buildClubFactEvent(match, home, "team"); if (ev) { events.push(ev); usedFacts.push(home); } }
    if (away) { const ev = buildClubFactEvent(match, away, "team"); if (ev) { events.push(ev); usedFacts.push(away); } }
  }

  if (events.length > 0) await saveFeedEvents(events);
  // Persistăm istoricul — cardId, teamIds, matchupTags, lastShownAt, shownCount, lastMatchIdUsedFor.
  for (const fact of usedFacts) {
    const ref = doc(db, "feedState", "clubFactHistory", "items", fact.id);
    const prevCount = history[fact.id]?.shownCount || 0;
    await setDoc(ref, {
      cardId: fact.id, teamIds: fact.club ? [fact.club] : fact.tags, matchupTags: fact.tags,
      exclusiveGroup: fact.exclusiveGroup, lastShownAt: now, shownCount: prevCount + 1, lastMatchIdUsedFor: match.id,
    }, { merge: true });
  }
  return events;
}

export async function processMysteryBoxOpened(gameweekId, boxIndex, boxValue, nickname, totalBoxes) {
  const id = `surprise_progress_${gameweekId}_bonus_box${boxIndex}`;
  const description = pick([
    `🎁 ${nickname} a deschis cutia #${boxIndex + 1}. 💰 Înăuntru: +${boxValue}p.`,
    `🎁 Cutia #${boxIndex + 1}, deschisă de ${nickname}: +${boxValue}p.`,
  ], id);
  const ev = buildSurpriseProgressEvent(gameweekId, "bonus", "mystery-box", `box${boxIndex}`, description);
  await saveFeedEvents([ev]);
  return ev;
}

export async function processSurpriseResult(gameweekId, kind, type, config, label) {
  const results = await getAllSurpriseResults(gameweekId);
  if (results.length === 0) return null;
  const pointsField = kind === "main" ? "mainPoints" : "bonusPoints";

  let description;
  if (type !== BURSA_TYPE_ID && config?.pairings && config.pairings.length > 0 && config.pairings[0].playerA) {
    // Tip cu perechi individuale (Duel Random/Extreme/Rivali) — găsim
    // perechea câștigătoare (suma cea mai mare).
    const byUid = Object.fromEntries(results.map((r) => [r.uid, r[pointsField] || 0]));
    const pairs = config.pairings.map((p) => ({ a: p.playerA, b: p.playerB, total: (byUid[p.playerA] || 0) + (byUid[p.playerB] || 0) }));
    const winner = pairs.sort((x, y) => y.total - x.total)[0];
    if (!winner) return null;
    const profiles = await getUserPublicProfiles([winner.a, winner.b]);
    const nameOf = (uid) => profiles[uid]?.nickname || uid;
    description = pick([
      `🏆 ${nameOf(winner.a)} & ${nameOf(winner.b)} câștigă ${label} cu ${winner.total}p.`,
      `🏆 Duelul e decis: ${nameOf(winner.a)} & ${nameOf(winner.b)} iau bonusul, cu ${winner.total}p.`,
    ], `surprise_result_${gameweekId}_${kind}`);
  } else if (type === BURSA_TYPE_ID) {
    // Prinț sau Broscoi?: anunț pe jucătorul cu cel mai mare total (nu pe „perechea câștigătoare”).
    const topB = [...results].sort((a, b) => (b[pointsField] || 0) - (a[pointsField] || 0))[0];
    if (!topB || !topB[pointsField]) return null;
    const profilesB = await getUserPublicProfiles([topB.uid]);
    const nameB = profilesB[topB.uid]?.nickname || topB.uid;
    description = pick(SEASON_THEME === "s4" ? [
      `🎁 ${nameB} a primit cele mai multe cadouri de la Moș la ${label}: ${topB[pointsField]}p.`,
      `🎅 ${label}: ${nameB} și-a ales cel mai bine cuminții și obraznicii — ${topB[pointsField]}p.`,
    ] : [
      `👑 ${nameB} e Prințul etapei la ${label}, cu ${topB[pointsField]}p.`,
      `👑 ${label}: ${nameB} și-a ales cel mai bine Prinții și Broscoii — ${topB[pointsField]}p.`,
    ], `surprise_result_${gameweekId}_${kind}`);
  } else if (config?.pairings && config.pairings[0]?.teamA) {
    // Duel de Echipe — perechi de grupuri.
    const byUid = Object.fromEntries(results.map((r) => [r.uid, r[pointsField] || 0]));
    const pairs = config.pairings.map((p) => ({
      teamA: p.teamA, teamB: p.teamB,
      totalA: (p.teamA || []).reduce((s, u) => s + (byUid[u] || 0), 0),
      totalB: (p.teamB || []).reduce((s, u) => s + (byUid[u] || 0), 0),
    }));
    const winner = pairs.sort((x, y) => Math.max(y.totalA, y.totalB) - Math.max(x.totalA, x.totalB))[0];
    if (!winner) return null;
    const winTeam = winner.totalA >= winner.totalB ? winner.teamA : winner.teamB;
    const winScore = Math.max(winner.totalA, winner.totalB);
    const profiles = await getUserPublicProfiles(winTeam);
    const names = winTeam.map((u) => profiles[u]?.nickname || u).join(" & ");
    description = pick([`🏆 ${names} câștigă ${label} cu ${winScore}p și iau bonusul.`], `surprise_result_${gameweekId}_${kind}`);
  } else {
    // Individual (Mystery Box, Ruletă, Trivia, Zaruri, Sabotaj) — cel
    // mai mare premiu individual.
    const top = [...results].sort((a, b) => (b[pointsField] || 0) - (a[pointsField] || 0))[0];
    if (!top || !top[pointsField]) return null;
    const profiles = await getUserPublicProfiles([top.uid]);
    const name = profiles[top.uid]?.nickname || top.uid;
    description = pick([
      `🏁 ${label} s-a încheiat. Cel mai mare premiu: ${name}, cu ${top[pointsField]}p.`,
      `🏁 S-a terminat ${label} — ${name} a avut cel mai mult noroc, +${top[pointsField]}p.`,
    ], `surprise_result_${gameweekId}_${kind}`);
  }

  const ev = buildSurpriseResultEvent(gameweekId, kind, type, description);
  await saveFeedEvents([ev]);
  return ev;
}

export async function listAdminFunItems() {
  const snap = await getDocs(collection(db, "feedFunItems"));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
export async function addFunItem({ label, text }) {
  const id = `custom-${Date.now()}`;
  await setDoc(doc(db, "feedFunItems", id), { label, text, createdAt: serverTimestamp() });
  return id;
}
export async function deleteFunItem(id) {
  await deleteDoc(doc(db, "feedFunItems", id));
}

// ── Fun items admin — se schimbă RAR (adminul adaugă unul din când în
// când), deci nu are rost să-l recitim din Firestore la fiecare
// reîmprospătare de Feed. Cache simplu, în memorie, cu TTL — un singur
// refetch la 10 minute, indiferent de câte ori se cere Feed-ul. ──
let funItemsCache = null;
let funItemsCacheAt = 0;
const FUN_CACHE_TTL_MS = 10 * 60 * 1000;
async function getCachedFunItems() {
  const now = Date.now();
  if (funItemsCache && now - funItemsCacheAt < FUN_CACHE_TTL_MS) return funItemsCache;
  funItemsCache = await listAdminFunItems();
  funItemsCacheAt = now;
  return funItemsCache;
}

// ── Eșantionul zilnic de conținut "relaxat" — DOUĂ pool-uri separate,
// nu unul singur amestecat. Motiv: cu un singur pool mare (citate +
// glume/proverbe împreună), rotația poate exclude ușor citatele într-o
// zi anume, mai ales dacă poolul de glume e mai mare — exact problema
// semnalată ("citatele dispar"). Acum fiecare categorie are un număr
// GARANTAT de sloturi (nu strict fix ca proporție, dar niciodată zero
// cât timp există citate eligibile), rotative determinist pe zi —
// folosit ATÂT de FeedScreen (Vezi tot) CÂT ȘI de getHomeFeedTop
// (Home) — o singură logică, nicio duplicare. ──
const QUOTE_SAMPLE_SIZE = 1; // un singur citat pe zi (cerut de Lu, dec 2026)

// Citate — rotație proprie, fără autor repetat în ACELAȘI eșantion.
// Determinist pe zi (nu Firestore) — cost zero suplimentar, spre
// deosebire de anti-repetiția pe MAI MULTE zile (vezi
// processDailyFillerIfQuiet, rămasă neatinsă, cu propriul ei mecanism
// bazat pe Firestore, pentru cazul de filler pe zile chiar liniștite).
function pickDailyQuotes(daySeed, count) {
  if (!ALL_QUOTES || ALL_QUOTES.length === 0) return [];
  const startIdx = hashSeedLocal(`${daySeed}_quotes`) % ALL_QUOTES.length;
  const picked = [];
  const usedAuthors = new Set();
  for (let i = 0; i < ALL_QUOTES.length && picked.length < count; i++) {
    const q = ALL_QUOTES[(startIdx + i) % ALL_QUOTES.length];
    if (!usedAuthors.has(q.author)) { picked.push(q); usedAuthors.add(q.author); }
  }
  return picked;
}

// ── STRICT cele EXACT 2 citate reale din ALL_QUOTES — cerut explicit.
// Ramura de "alte glume/facts" (FUN_ITEMS + glume adăugate de Admin din
// bancă) a fost eliminată din acest flux — nu mai concurează cu
// conținutul real PLAY LEAGUE pentru sloturile vizibile din Feed.
// listAdminFunItems/FUN_ITEMS rămân neatinse ca date — doar nu mai sunt
// injectate aici. ──
function buildSampledFunEvents() {
  const daySeed = new Date().toISOString().slice(0, 10);
  const quotes = pickDailyQuotes(daySeed, QUOTE_SAMPLE_SIZE);
  return quotes.map((q, i) => buildQuoteEvent(daySeed, i, q)).filter(Boolean);
}

// ── Sursă unică pentru Home ȘI "Vezi tot" — AMBELE folosesc funcția
// asta, cu doar `max` diferit (Home: 8, Vezi tot: ~13) — aceeași
// logică editorială, aceeași ordine, niciodată două Feed-uri diferite.
// Citește un buffer mic de evenimente (implicit 24-39, nu 150) —
// suficient ca algoritmul de merge/prioritate să aleagă corect primele
// `max`, fără să tragă tot istoricul. Fun items din cache (vezi mai
// sus), nu recitite de fiecare dată.
// ── Garantează citate ÎN FEREASTRA VIZIBILĂ — cerut explicit: nu ajunge
// să fie generate (asta se întâmplă deja, în buildSampledFunEvents),
// trebuie să și SUPRAVIEȚUIASCĂ tăierii la `max`. Problema reală: un
// citat are prioritate mică (FUN=15) și niciun boost de dată (nu ține
// de un meci) — într-o zi cu 3 meciuri, fiecare cu propriul fapt de
// oraș + previzualizare, boost-uite la +200, un citat nu are cum să
// urce natural în primele `max` locuri, oricâte s-ar genera. Rezervăm
// deci un număr mic de locuri GARANTATE (nu forțăm poziția 1 — le
// inserăm după primele câteva carduri, ca meciurile zilei să rămână
// vizibil în frunte), scoțând din fereastră doar cele mai slabe carduri
// non-citat, nu cele de sus. ──
function ensureQuotesInWindow(sorted, max, minQuotes = 2) {
  const isQuote = (e) => e.id?.startsWith("quote_");
  const availableQuotes = sorted.filter(isQuote);
  const target = Math.min(minQuotes, availableQuotes.length);
  if (target === 0) return sorted;

  const nonQuotes = sorted.filter((e) => !isQuote(e));
  const chosenQuotes = availableQuotes.slice(0, target);

  // ── Citatele intră STRICT la coada ferestrei vizibile (ultimele
  // `target` poziții din `max`) — cerut explicit, ca informațiile reale
  // PLAY LEAGUE (clasament, meciuri) să rămână mereu înaintea lor, nu
  // amestecate la mijloc. Dacă există suficient conținut real, el umple
  // restul ferestrei neatins; dacă nu, citatele completează, tot la
  // coadă. ──
  const realSlotsBeforeQuotes = Math.max(0, max - target);
  return [
    ...nonQuotes.slice(0, realSlotsBeforeQuotes),
    ...chosenQuotes,
    ...nonQuotes.slice(realSlotsBeforeQuotes),
  ];
}

export async function getHomeFeedTop(matches = [], { max = 8 } = {}) {
  const buffer = Math.max(max * 3, 20);
  // ── ROOT CAUSE găsit în auditul din 12 sept 2026 — bufferul de mai
  // sus e strict "ultimele N evenimente, după ts brut". Boost-ul de
  // importanță (dateRelevanceBoost) se aplică DOAR asupra a ce a fost
  // deja citit — o știre manuală mai veche decât ultimele N
  // evenimente automate (goluri, finaluri) devine structural
  // invizibilă, indiferent de importanța ei. Query separat, mic,
  // STRICT pentru subtype="manual" — fără orderBy pe alt câmp (evită
  // nevoia unui index compus nou), volum natural mic (Admin publică
  // ocazional, nu în flux), sortat client-side, ultimele 5 păstrate.
  // Cost: câteva documente în plus, per mount — nu sute. ──
  const [live, manualRaw] = await Promise.all([
    listLiveFeedEvents({ max: buffer }), listRecentManualNews(),
  ]);
  // ── Filtru "candidate" — cerut explicit: știrile auto-generate NU mai
  // sunt vizibile automat, doar după ce Adminul le publică. Evenimentele
  // scrise ÎNAINTE de acest fix (fără câmp status) rămân vizibile —
  // altfel tot istoricul deja publicat ar dispărea retroactiv. ──
  // Știrea automată de clasament e „știre mare” doar ~24h; după aceea coboară
  // în listă, ca zilele trecute să nu țină locul celor noi pe Home.
  const liveVisible = live.filter((e) => e.status !== "candidate" && e.status !== "ignored")
    .map((e) => (e.subtype === "daily_rank_news" && Date.now() - (e.ts || 0) > RANK_NEWS_FRESH_MS ? { ...e, priority: RANK_NEWS_OLD_PRIORITY } : e));
  const fun = buildSampledFunEvents();
  const matchesById = Object.fromEntries(matches.map((m) => [m.id, m]));
  const merged = mergeFeedEvents(matchesById, liveVisible, fun, manualRaw);
  return { merged: ensureQuotesInWindow(merged, max).slice(0, max) };
}

// ── Plasă de siguranță GARANTATĂ pentru știrea manuală — vezi
// comentariul din getHomeFeedTop. where() simplu, FĂRĂ orderBy pe alt
// câmp, ca să nu ceară un index Firestore nou. ──
export async function listRecentManualNews(keep = 5) {
  console.log("[FS-TRACE] feed manual-news query START");
  const snap = await getDocs(query(collection(db, "feedEvents"), where("subtype", "==", "manual")));
  const all = snap.docs.map((d) => d.data()).sort((a, b) => b.ts - a.ts);
  console.log(`[FS-TRACE] feed manual-news query RESULT docs=${snap.docs.length} kept=${Math.min(keep, all.length)}`);
  return all.slice(0, keep);
}

export async function listRecentEventsForAdmin({ max = 120 } = {}) {
  return listLiveFeedEvents({ max });
}

// ══════════════════════════════════════════════════════════════════
// ADMIN — "Regenerează Feed etapa curentă". DETERMINIST, IDEMPOTENT.
// Reconstruiește DOAR ce se poate ști cu certitudine din starea
// ACTUALĂ: meciuri Final + scor exact + facts. NU inventează istoricul
// de clasament (cine a fost lider ACUM 3 meciuri) — dacă nu există
// snapshot istoric real pentru fiecare pas intermediar, acea parte
// rămâne needeterminată și NU se generează. Documentat clar în
// rezultat, nu ascuns.
// ══════════════════════════════════════════════════════════════════
export async function regenerateCurrentGameweekFeed(gameweekId, allMatchesForGw) {
  const finished = allMatchesForGw.filter((m) => m.status === "finished" && m.realScoreA != null && m.realScoreB != null);
  const matchEvents = await processFinishedMatches(finished, allMatchesForGw);

  // Clasamentul etapei ACUM (starea curentă, nu istoricul pas-cu-pas) —
  // singurul lucru determinabil cu certitudine fără snapshot-uri
  // istorice complete pentru fiecare meci în parte.
  const { events: currentRankEvents } = await processLiveRankChanges(gameweekId).catch(() => ({ events: [] }));

  return {
    reconstructed: { matchFinalEvents: matchEvents.length, currentRankEvents: currentRankEvents.length },
    note: "Istoricul EXACT de clasament (cine era lider după fiecare meci în parte) NU a fost reconstruit — necesită snapshot-uri istorice per-meci pe care nu le avem retroactiv. Doar starea curentă a clasamentului etapei a fost comparată și inserată ca eveniment nou, dacă diferă de ultimul snapshot cunoscut.",
  };
}

// ══════════════════════════════════════════════════════════════════
// 🏙️ CURIOZITĂȚI PE MECIURILE ETAPEI — alese MANUAL de Admin.
// Pentru fiecare meci: tot conținutul existent despre cele două echipe
// („Despre oraș”, profilul echipei din EDITORIAL_ARTICLES și faptele de
// club din CLUB_FACTS, inclusiv cele despre meciul direct). Nimic nu se
// publică singur: Adminul apasă „Publică” pe ce vrea.
// ══════════════════════════════════════════════════════════════════
export function getMatchContentCandidates(matches = []) {
  return matches.map((m) => {
    const items = [];
    const sides = [[m.homeTeam, resolveTeamId(m.homeTeam), teamSlugFor(m.homeTeam)], [m.awayTeam, resolveTeamId(m.awayTeam), teamSlugFor(m.awayTeam)]];
    sides.forEach(([teamName, teamId, slug]) => {
      // Echipe naționale (Liga Națiunilor etc.): curiozitățile despre țară
      const ns = slugify(teamName || "");
      const nationId = NATION_ALIASES[ns] || ns;
      NATION_ARTICLES.filter((a) => a.teamId === nationId).forEach((a) => items.push({
        key: `nat_${a.id}`, kind: a.title === "Despre țară" ? "city" : "team", teamName,
        title: a.title === "Despre țară" ? a.subtitle : `${teamName}: ${a.subtitle}`, text: a.body,
      }));
      EDITORIAL_ARTICLES.filter((a) => teamId && a.teamId === teamId).forEach((a) => items.push({
        key: `ed_${a.id}`, kind: a.title === "Despre oraș" ? "city" : "team", teamName,
        title: a.title === "Despre oraș" ? (a.subtitle || a.title) : `${teamName}: ${a.subtitle || a.title}`,
        text: a.body || "", raw: a,
      }));
      CLUB_FACTS.filter((f) => slug && f.club === slug).forEach((f) => items.push({
        key: `cf_${f.id}`, kind: "fact", teamName, title: `${teamName}: ${f.title}`, text: f.text,
      }));
    });
    const hs = teamSlugFor(m.homeTeam), as = teamSlugFor(m.awayTeam);
    CLUB_FACTS.filter((f) => f.club === null && hs && as && f.tags.includes(hs) && f.tags.includes(as)).forEach((f) => items.push({
      key: `cf_${f.id}`, kind: "matchup", teamName: `${m.homeTeam} – ${m.awayTeam}`, title: f.title, text: f.text,
    }));
    return { match: m, items };
  });
}

const curatedId = (match, item) => `curated_${match.id}_${item.key}`.slice(0, 140);

// Statusul celor deja publicate (o citire pe grupuri de câte 30 de id-uri).
export async function getCuratedStatuses(pairs) {
  const ids = pairs.map(([m, it]) => curatedId(m, it));
  const out = {};
  for (let i = 0; i < ids.length; i += 30) {
    const chunk = ids.slice(i, i + 30);
    const snap = await getDocs(query(collection(db, "feedEvents"), where(documentId(), "in", chunk)));
    snap.forEach((d) => { out[d.id] = d.data().status || "published"; });
  }
  return { statusOf: (m, it) => out[curatedId(m, it)] || null };
}

export async function publishCuratedItem(match, item, adminUid) {
  const id = curatedId(match, item);
  const isCity = item.kind === "city";
  const event = {
    id, type: TYPE.FACT, subtype: isCity ? "city" : "curated", ts: Date.now(),
    importance: isCity ? IMPORTANCE.CITY_FACT : 60, actors: [], version: 2,
    icon: isCity ? "city" : "info", important: false,
    title: `${isCity ? "🏙️" : item.kind === "matchup" ? "⚔️" : "📖"} ${item.title}`,
    subtitle: item.text || null,
    category: isCity ? "city" : "meciuri", priority: isCity ? IMPORTANCE.CITY_FACT : 60,
    metadata: { matchId: match.id, homeTeam: match.homeTeam, awayTeam: match.awayTeam },
    source: "admin", createdBy: adminUid || null, createdAt: serverTimestamp(),
    detail: { matchId: match.id, curated: true, kind: item.kind },
    status: "published",
  };
  await setDoc(doc(db, "feedEvents", id), event, { merge: true });
  return event;
}

export async function unpublishCuratedItem(match, item) {
  await deleteDoc(doc(db, "feedEvents", curatedId(match, item)));
}
