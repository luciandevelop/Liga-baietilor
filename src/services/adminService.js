import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  serverTimestamp,
  runTransaction,
  writeBatch,
  onSnapshot,
  Timestamp,
  increment,
} from "firebase/firestore";
import { db } from "../firebase";
import { computeMatchPoints, computeRankingBonuses, computeLoneWolfWinnerUid, LONE_WOLF_BONUS_POINTS, LONE_WOLF_EXCLUDED_GAMEWEEK_IDS } from "./scoringEngine";
import { resolveCompetitionPreset } from "../competitionThemes";
import { getUserPublicProfiles } from "./profilesService";

// Aceeași regulă de lock ca în predictionsService.LOCK_MINUTES_BEFORE_KICKOFF
// (30 min înainte de kickoff) — NU importată de-acolo intenționat, ca să nu
// creăm un import circular (predictionsService.js importă deja listMatches
// din acest fișier). Dacă schimbi pragul de lock, schimbă-l ȘI aici.
const LIVE_PUBLISH_LOCK_MS = 30 * 60 * 1000;
function isLockedForPublish(match) {
  const kickoffMs = match?.kickoffAt?.toMillis ? match.kickoffAt.toMillis() : null;
  if (kickoffMs === null) return false;
  return Date.now() >= kickoffMs - LIVE_PUBLISH_LOCK_MS;
}

// Verifică dacă userul curent e admin, citind admins/{uid} — conform
// regulilor Firestore, doar owner-ul poate citi propriul document din admins/.
export async function checkIsAdmin(uid) {
  try {
    const snap = await getDoc(doc(db, "admins", uid));
    return snap.exists();
  } catch (err) {
    console.error("Verificare admin eșuată:", err);
    return false;
  }
}

export async function createSeason({ name, startDate, endDate }) {
  const ref = await addDoc(collection(db, "seasons"), {
    name,
    startDate: Timestamp.fromDate(new Date(startDate)),
    endDate: Timestamp.fromDate(new Date(endDate)),
    status: "upcoming",
    gameweekCount: 0, // folosit pentru numerotarea atomică a etapelor
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function listSeasons() {
  const snap = await getDocs(query(collection(db, "seasons"), orderBy("createdAt", "desc")));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

// ── Calcul de săptămână, FIXAT pe Europe/Bucharest ─────────────────────
// Nu depinde de fusul orar al dispozitivului (nu folosește Date.getDay()/
// setHours() locale). Citește ora reală din Bucharest via Intl.DateTimeFormat,
// gestionează corect ora de vară/iarnă. Testat concret (nu doar presupus)
// pentru: luni/marți/miercuri, trecere peste Anul Nou, ambele tranziții DST,
// și independență față de fusul dispozitivului — vezi timezone-test.js.
const BUCHAREST_TZ = "Europe/Bucharest";

function getZonedParts(date, timeZone) {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
    fractionalSecondDigits: 3,
  });
  const parts = dtf.formatToParts(date).reduce((acc, p) => {
    if (p.type !== "literal") acc[p.type] = p.value;
    return acc;
  }, {});
  return {
    year: parseInt(parts.year, 10),
    month: parseInt(parts.month, 10),
    day: parseInt(parts.day, 10),
    hour: parseInt(parts.hour, 10),
    minute: parseInt(parts.minute, 10),
    second: parseInt(parts.second, 10),
    ms: parseInt(parts.fractionalSecond, 10),
  };
}

// Offset-ul (ms) al fusului dat față de UTC, LA ACEL INSTANT anume
// (diferă automat vara/iarna — nu e o constantă).
function getTimeZoneOffsetMs(timeZone, date) {
  const p = getZonedParts(date, timeZone);
  const asUTC = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second, p.ms);
  return asUTC - date.getTime();
}

// Convertește o oră "de perete" din Bucharest într-un instant UTC real.
function zonedTimeToUtc(y, m, d, h, mi, s, ms, timeZone) {
  let guess = new Date(Date.UTC(y, m - 1, d, h, mi, s, ms));
  for (let i = 0; i < 2; i++) {
    const offset = getTimeZoneOffsetMs(timeZone, guess);
    guess = new Date(Date.UTC(y, m - 1, d, h, mi, s, ms) - offset);
  }
  return guess;
}

// Zi-a-săptămânii PUR calendaristică (ancorată la amiază UTC — fără nicio
// dependență de oră/fus, deci fără risc de alunecare de dată).
function dowOf(y, m, d) {
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0)).getUTCDay(); // 0=Duminică..6=Sâmbătă
}
function addDaysYMD(y, m, d, days) {
  const t = Date.UTC(y, m - 1, d, 12, 0, 0) + days * 86400000;
  const dt = new Date(t);
  return { year: dt.getUTCFullYear(), month: dt.getUTCMonth() + 1, day: dt.getUTCDate() };
}
function pad(n) { return String(n).padStart(2, "0"); }

// Calculează granițele săptămânii calendaristice CURENTE (Europe/Bucharest):
// luni 00:00:00.000 până duminică 23:59:59.999, indiferent de fusul
// dispozitivului care rulează codul.
// weekOffset = 1 → săptămâna viitoare (pentru pregătirea etapei din timp).
function getCurrentWeekBounds(weekOffset = 0) {
  const now = getZonedParts(new Date(), BUCHAREST_TZ);
  const dow = dowOf(now.year, now.month, now.day);
  const diffToMonday = (dow === 0 ? -6 : 1 - dow) + 7 * weekOffset;
  const monday = addDaysYMD(now.year, now.month, now.day, diffToMonday);
  const sunday = addDaysYMD(monday.year, monday.month, monday.day, 6);

  const weekStart = zonedTimeToUtc(monday.year, monday.month, monday.day, 0, 0, 0, 0, BUCHAREST_TZ);
  const weekEnd = zonedTimeToUtc(sunday.year, sunday.month, sunday.day, 23, 59, 59, 999, BUCHAREST_TZ);
  return { weekStart, weekEnd, mondayYMD: monday };
}

function weekIdFromYMD({ year, month, day }) {
  return `${year}-${pad(month)}-${pad(day)}`;
}

// Creează etapa săptămânii CURENTE pentru sezonul dat, sau — dacă există deja
// o etapă pentru săptămâna asta — o returnează pe aceea, fără să creeze alta.
//
// Duplicarea e prevenită STRUCTURAL, nu doar printr-o verificare anterioară:
// 1) ID-ul documentului e determinist (seasonId + luni-ul săptămânii), deci
//    două apăsări simultane țintesc mereu EXACT același document.
// 2) Totul rulează într-o runTransaction — Firestore serializează automat
//    tranzacțiile concurente pe același document, deci un dublu-click rapid
//    nu poate crea două etape, indiferent de viteza rețelei sau a click-urilor.
// 3) Numărul etapei vine dintr-un contor atomic (seasons/{id}.gameweekCount),
//    incrementat în aceeași tranzacție — nu dintr-un query separat "ultimul+1",
//    care ar avea propriul risc de race condition.
// weekOffset = 1: pregătește din timp etapa săptămânii viitoare (jucătorii o văd abia de luni,
// pentru că etapa curentă se alege după date — vezi resolveCurrentGameweek).
// Pornește / ascunde o etapă pentru jucători (Admin). Ascunsă = jucătorii rămân pe etapa de dinainte.
export async function setGameweekPlayersHidden(gameweekId, hidden) {
  await updateDoc(doc(db, "gameweeks", gameweekId), { playersHidden: !!hidden });
}

export async function createOrGetWeeklyGameweek(seasonId, weekOffset = 0) {
  const { weekStart, weekEnd, mondayYMD } = getCurrentWeekBounds(weekOffset);
  const weekId = weekIdFromYMD(mondayYMD);
  const gameweekId = `${seasonId}_${weekId}`;
  const gwRef = doc(db, "gameweeks", gameweekId);
  const seasonRef = doc(db, "seasons", seasonId);

  try {
    const result = await runTransaction(db, async (tx) => {
      // AMBELE citiri, necondiționat, înaintea oricărei decizii sau scrieri —
      // nu doar "citiri înainte de scrieri pe calea de execuție", ci literal
      // primele două linii ale tranzacției, fără nicio ramificație între ele.
      const seasonSnap = await tx.get(seasonRef);
      const gwSnap = await tx.get(gwRef);

      if (gwSnap.exists()) {
        return { id: gameweekId, number: gwSnap.data().number, existed: true };
      }
      if (!seasonSnap.exists()) {
        throw new Error("Sezonul selectat nu există.");
      }

      const currentCount = seasonSnap.data().gameweekCount || 0;
      const nextNumber = currentCount + 1;

      tx.update(seasonRef, { gameweekCount: nextNumber });
      tx.set(gwRef, {
        seasonId,
        number: nextNumber,
        title: `Etapa ${nextNumber}`,
        status: "draft",
        weekStart: Timestamp.fromDate(weekStart),
        weekEnd: Timestamp.fromDate(weekEnd),
        // pregătită din timp → ascunsă de jucători până o pornește Adminul
        ...(weekOffset > 0 ? { playersHidden: true } : {}),
        createdAt: serverTimestamp(),
      });

      return { id: gameweekId, number: nextNumber, existed: false };
    });

    return result;
  } catch (err) {
    // Nu ascundem eroarea originală — o păstrăm ca sursă, dar aruncăm un
    // mesaj cu context, ca userul să vadă exact ce s-a întâmplat, nu doar
    // un cod generic Firebase.
    console.error("Tranzacție eșuată la createOrGetWeeklyGameweek:", err);
    const detail = err?.message || err?.code || "eroare necunoscută";
    const wrapped = new Error(`Crearea etapei a eșuat în tranzacția Firestore: ${detail}`);
    wrapped.cause = err;
    throw wrapped;
  }
}

export async function listGameweeks(seasonId) {
  // Fără orderBy() în query — where()+orderBy() pe câmpuri diferite ar cere
  // un index compus în Firestore. Sortăm în JS după ce vin datele (liste
  // mici, sub 40 de elemente — zero impact real de performanță).
  const snap = await getDocs(query(collection(db, "gameweeks"), where("seasonId", "==", seasonId)));
  const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  return list.sort((a, b) => Number(a.number) - Number(b.number));
}

const VALID_MATCH_STATUSES = ["scheduled", "live", "paused", "finished", "postponed", "cancelled"];

export async function createMatch({ gameweekId, homeTeam, awayTeam, kickoffAt, competitionId, competitionName, competitionColor }) {
  const ref = await addDoc(collection(db, "matches"), {
    gameweekId,
    homeTeam,
    awayTeam,
    kickoffAt: Timestamp.fromDate(new Date(kickoffAt)),
    realScoreA: null,
    realScoreB: null,
    realCorners: null,
    realCards: null,
    status: "scheduled",
    // Competiția e denormalizată direct pe meci (nu doar un id de căutat
    // în altă parte) — cerut explicit, ca fiecare meci să-și poarte
    // singur identitatea vizuală. NU stocăm un URL de logo aici: fișierele
    // din assets/ primesc alt hash la fiecare build Vite, deci un URL
    // salvat în Firestore ar deveni stale la următorul deploy. Logo-ul se
    // rezolvă mereu live, din competitionId, via CompetitionLogo.
    competitionId: competitionId ?? null,
    competitionName: competitionName ?? null,
    competitionColor: competitionColor ?? null,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

// Schimbă statusul unui meci — ORICE tranziție e permisă, fără validare
// de "flux" (Programat→Live→Final etc nu e impusă). Statusul și scorul
// rămân independente: asta doar scrie câmpul `status`, nu atinge
// realScoreA/B/Corners/Cards (acelea rămân responsabilitatea
// saveMatchResult, apelată separat).
export async function updateMatchStatus(matchId, status) {
  if (!VALID_MATCH_STATUSES.includes(status)) {
    throw new Error(`Status invalid: "${status}". Valorile permise: ${VALID_MATCH_STATUSES.join(", ")}.`);
  }
  await updateDoc(doc(db, "matches", matchId), { status });
  await publishMatchPointsIfFinal(matchId);
  if (status === "finished") {
    const matchSnap = await getDoc(doc(db, "matches", matchId));
    const gwId = matchSnap.exists() ? matchSnap.data().gameweekId : null;
    if (gwId) {
      await updateDoc(doc(db, "gameweeks", gwId), { resultsVersion: increment(1), resultsVersionAt: serverTimestamp() }).catch((err) => {
        console.error("Eroare la incrementarea resultsVersion:", err);
      });
    }
  }
}

// Meci importat înainte să existe tema competiției (competitionId gol): o deducem din
// numele salvat, doar în memorie, la citire — nu scriem nimic în baza de date.
function withCompetitionPreset(m) {
  if (m.competitionId || !m.competitionName) return m;
  const p = resolveCompetitionPreset(m.competitionName);
  return p ? { ...m, competitionId: p.id, competitionColor: m.competitionColor || p.primaryColor } : m;
}

export async function listMatches(gameweekId) {
  // Același motiv — fără orderBy() în query, sortăm în JS după kickoffAt.
  const snap = await getDocs(query(collection(db, "matches"), where("gameweekId", "==", gameweekId)));
  const list = snap.docs.map((d) => withCompetitionPreset({ id: d.id, ...d.data() }));
  return list.sort((a, b) => a.kickoffAt.toMillis() - b.kickoffAt.toMillis());
}

// ── REALTIME — sursă unică pentru Home ȘI Pronosticuri, ca ambele să nu
// mai poată diverge NICIODATĂ pe același meci. BUG P0 REPARAT: listMatches()
// de mai sus era citit O SINGURĂ DATĂ la montarea ecranului (getDocs simplu),
// deci scorul rămânea "înghețat" la momentul deschiderii — de-aici 3 valori
// diferite pentru același meci LIVE, în funcție de CÂND a fost deschis
// fiecare ecran. onSnapshot elimină complet asta.
export function listenMatches(gameweekId, onRows) {
  const q = query(collection(db, "matches"), where("gameweekId", "==", gameweekId));
  return onSnapshot(q, (snap) => {
    const list = snap.docs.map((d) => withCompetitionPreset({ id: d.id, ...d.data() }));
    list.sort((a, b) => a.kickoffAt.toMillis() - b.kickoffAt.toMillis());
    onRows(list);
  });
}

// Toate meciurile din toate etapele — DOAR pentru Health Check (citire
// pură, fără filtru de etapă). Nu e folosită de niciun alt ecran.
export async function listAllMatches() {
  const snap = await getDocs(collection(db, "matches"));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

// Corectează manual un meci deja existent — kickoffAt (text "YYYY-MM-DD
// HH:mm", ora de perete România, parsată cu ACELAȘI parser strict folosit
// la import) și/sau competiția. NU rulează automat, NU șterge/recreează
// nimic — un singur updateDoc, cu exact câmpurile date. Fiecare parametru
// e opțional — trimiți doar ce vrei să corectezi.
export async function updateMatch(matchId, { kickoffAtWallClock, competitionId, competitionName, competitionColor } = {}) {
  const patch = {};
  if (kickoffAtWallClock !== undefined) {
    const utcDate = parseWallClockDateTime(kickoffAtWallClock, "Corecție manuală");
    patch.kickoffAt = Timestamp.fromDate(utcDate);
  }
  if (competitionId !== undefined) patch.competitionId = competitionId || null;
  if (competitionName !== undefined) patch.competitionName = competitionName || null;
  if (competitionColor !== undefined) patch.competitionColor = competitionColor || null;
  if (Object.keys(patch).length === 0) return;
  await updateDoc(doc(db, "matches", matchId), patch);
}

// ── Health Check — DOAR detectare, nu modifică nimic ──
// Verifică o listă de meciuri deja salvate și semnalează probleme
// probabile. Fiecare regulă e euristică și explicată în text — admin
// decide, nimic nu se corectează singur.
const SEASON_YEAR_MIN = 2025;
const SEASON_YEAR_MAX = 2028;

export function runMatchHealthCheck(matches) {
  const now = Date.now();
  const issues = [];
  const dupGroups = new Map();

  matches.forEach((m) => {
    const problems = [];
    const kickoffMs = m.kickoffAt?.toMillis ? m.kickoffAt.toMillis() : null;

    if (kickoffMs === null) {
      problems.push("Nu are deloc o dată/oră de start salvată.");
    } else {
      const kickoffDate = new Date(kickoffMs);

      // dată din trecut + status încă "Programat"
      if (kickoffMs < now && (!m.status || m.status === "scheduled")) {
        problems.push("Data e deja în trecut, dar statusul e tot „Programat” — probabil trebuia actualizat manual sau data e greșită.");
      }

      // dată imposibilă / în afara intervalului rezonabil al sezonului
      const year = kickoffDate.getUTCFullYear();
      if (year < SEASON_YEAR_MIN || year > SEASON_YEAR_MAX) {
        problems.push(`Anul salvat (${year}) e în afara intervalului rezonabil pentru acest sezon (${SEASON_YEAR_MIN}–${SEASON_YEAR_MAX}).`);
      }

      // oră suspect de devreme dimineața, în România — fereastra tipică
      // în care cade o oră de seară interpretată greșit ca UTC (vechiul
      // bug). NU e o certitudine, doar un semnal de verificat manual.
      const bucharestParts = getZonedParts(kickoffDate, BUCHAREST_TZ);
      if (bucharestParts.hour >= 0 && bucharestParts.hour <= 4) {
        const hh = String(bucharestParts.hour).padStart(2, "0");
        const mm = String(bucharestParts.minute).padStart(2, "0");
        problems.push(`Ora afișată (${hh}:${mm}, România) e foarte devreme dimineața — posibil efect al vechiului bug de fus orar. Verifică manual ora reală a meciului.`);
      }

      // grupare pentru detectarea duplicatelor
      const key = `${(m.homeTeam || "").toLowerCase()}|${(m.awayTeam || "").toLowerCase()}|${kickoffMs}`;
      if (!dupGroups.has(key)) dupGroups.set(key, []);
      dupGroups.get(key).push(m);
    }

    // competiție lipsă
    if (!m.competitionId && !m.competitionName) {
      problems.push("Nu are competiție salvată (competitionId/competitionName lipsă).");
    }

    if (problems.length > 0) {
      issues.push({ match: m, problems });
    }
  });

  // meciuri identice — adăugate separat, ca să apară grupul complet
  dupGroups.forEach((group) => {
    if (group.length > 1) {
      group.forEach((m) => {
        issues.push({
          match: m,
          problems: [`Duplicat — există ${group.length} meciuri identice (aceleași echipe, aceeași oră salvată).`],
        });
      });
    }
  });

  return issues;
}

// Parsează strict "YYYY-MM-DD HH:mm" și construiește instantul UTC real
// din ora de perete Bucharest (folosind zonedTimeToUtc, deja testat mai
// sus pentru granițele săptămânii). ACESTA ERA BUG-UL DE DATĂ GREȘITĂ:
// codul vechi făcea `new Date("2026-08-06T21:00")` — un string FĂRĂ fus
// orar explicit — a cărui interpretare depinde de fusul dispozitivului
// care rulează codul, nu e garantat Bucharest. Rezultatul putea aluneca
// pe ziua următoare (sau anterioară) în funcție de fus/oră, exact
// simptomul raportat (meci real pe 6 august, afișat pe 7 august).
// Acum ora de perete introdusă de admin e mereu interpretată explicit ca
// Europe/Bucharest, indiferent de dispozitiv.
function parseWallClockDateTime(str, context) {
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(str);
  if (!m) {
    throw new Error(`${context}: formatul datei/orei trebuie să fie "YYYY-MM-DD HH:mm" (ex: 2026-08-06 21:00), am primit "${str}".`);
  }
  const [, yStr, moStr, dStr, hStr, miStr] = m;
  const y = Number(yStr), mo = Number(moStr), d = Number(dStr), h = Number(hStr), mi = Number(miStr);
  if (mo < 1 || mo > 12) throw new Error(`${context}: lună invalidă ("${moStr}").`);
  const daysInMonth = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  if (d < 1 || d > daysInMonth) throw new Error(`${context}: zi invalidă ("${dStr}") pentru luna ${moStr}.`);
  if (h < 0 || h > 23) throw new Error(`${context}: oră invalidă ("${hStr}").`);
  if (mi < 0 || mi > 59) throw new Error(`${context}: minut invalid ("${miStr}").`);
  return zonedTimeToUtc(y, mo, d, h, mi, 0, 0, BUCHAREST_TZ);
}

// Parsează text lipit, un meci pe linie, format:
// "Echipa Gazdă - Echipa Oaspete | 2026-09-16 21:00"
// Suportă opțional antete de competiție ("# Champions League") — orice
// meci de sub un antet primește competiția aceea, până la următorul antet
// sau până la finalul textului. Fără niciun antet, meciurile rămân fără
// competiție (comportament vechi, neschimbat — retrocompatibil).
//
// Validează la parsare (cerut explicit): dată/oră (aruncă eroare, blochează
// importul — o dată invalidă nu poate fi stocată sensibil), competiție
// necunoscută (avertisment, NU blochează — poate fi o competiție nouă,
// legitimă, doar încă neadăugată în presetări), duplicate evidente ÎN
// ACELAȘI text lipit (aceleași echipe + aceeași oră exactă — avertisment,
// meciul al doilea e sărit, nu creat a doua oară).
//
// Returnează { matches, warnings } — kickoffAt e acum un Date real
// (instant UTC corect), nu un string.
export function parseMatchesText(text) {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  let current = null; // { id, name, color } | null

  const matches = [];
  const warnings = [];
  const seenKeys = new Set();

  lines.forEach((line, i) => {
    if (line.startsWith("#")) {
      const name = line.slice(1).trim();
      if (!name) throw new Error(`Linia ${i + 1}: antet de competiție gol ("#" fără nume).`);
      const preset = resolveCompetitionPreset(name);
      if (preset) {
        current = { id: preset.id, name: preset.name, color: preset.primaryColor };
      } else {
        current = { id: null, name, color: null };
        warnings.push(`Linia ${i + 1}: competiție necunoscută "${name}" — salvată fără culoare/logo presetat.`);
      }
      return;
    }

    const [teamsPart, timePart] = line.split("|").map((p) => p && p.trim());
    if (!teamsPart || !timePart) {
      throw new Error(`Linia ${i + 1}: format greșit, lipsește "|" (echipe | dată oră).`);
    }
    const [homeTeam, awayTeam] = teamsPart.split(" - ").map((p) => p && p.trim());
    if (!homeTeam || !awayTeam) {
      throw new Error(`Linia ${i + 1}: lipsește " - " între echipe.`);
    }
    const kickoffAt = parseWallClockDateTime(timePart, `Linia ${i + 1}`);

    const dupKey = `${homeTeam.toLowerCase()}|${awayTeam.toLowerCase()}|${kickoffAt.getTime()}`;
    if (seenKeys.has(dupKey)) {
      warnings.push(`Linia ${i + 1}: duplicat evident (${homeTeam} - ${awayTeam}, aceeași oră) — nu a fost adăugat a doua oară.`);
      return;
    }
    seenKeys.add(dupKey);

    matches.push({
      homeTeam,
      awayTeam,
      kickoffAt,
      competitionId: current?.id ?? null,
      competitionName: current?.name ?? null,
      competitionColor: current?.color ?? null,
    });
  });
  return { matches, warnings };
}

// Creează toate meciurile dintr-un text lipit, dintr-o dată, pentru o etapă.
// Verifică suplimentar duplicate față de meciurile DEJA existente în etapă
// (nu doar în interiorul textului curent) — aceleași echipe + aceeași oră.
export async function bulkCreateMatches(gameweekId, text) {
  const { matches: parsed, warnings } = parseMatchesText(text);
  const existing = await listMatches(gameweekId);
  const existingKeys = new Set(
    existing.map((m) => `${m.homeTeam.toLowerCase()}|${m.awayTeam.toLowerCase()}|${m.kickoffAt.toMillis()}`)
  );

  let created = 0;
  for (const m of parsed) {
    const key = `${m.homeTeam.toLowerCase()}|${m.awayTeam.toLowerCase()}|${m.kickoffAt.getTime()}`;
    if (existingKeys.has(key)) {
      warnings.push(`${m.homeTeam} - ${m.awayTeam}: există deja în etapă la aceeași oră — nu a fost adăugat din nou.`);
      continue;
    }
    await createMatch({ gameweekId, ...m });
    created++;
  }
  return { created, warnings };
}

// Șterge TOT (sezoane, etape, meciuri) — folosit doar pentru curățarea
// datelor de test înainte de lansarea reală. Ireversibil.
// ══════════════════════════════════════════════════════════════════
// RESET COMPLET DE TEST — verificat exhaustiv (grep pe tot codul) ce
// colecții Firestore scrie efectiv aplicația. Varianta veche ștergea
// DOAR 4 colecții (matches/gameweeks/seasons/gameweekLiveScores) — nu
// atingea NICIODATĂ predicții, jokeri, matchPoints, Feed, Surprize
// (Mystery Box/Duel/Sabotaj/Ruletă/Trivia/Zaruri/Penalty — toate au
// subcolecții proprii sub weeklySurprises/{gw}/, pe care Firestore NU
// le șterge automat odată cu documentul părinte), și — cel mai
// important — NICIODATĂ clasamentul (users.seasonPoints/
// gameweeksPlayed), care se acumulează DIRECT pe contul userului, nu
// într-o colecție separată ștearsă mai sus. O resetare "completă" care
// nu atingea asta ar fi lăsat clasamentul cu punctele din etapele de
// test, la pornirea competiției reale.
//
// NU șterge conturile userilor (nickname/avatar/status rămân) — doar
// scorul lor. NU șterge `admins` sau `feedFunItems` (bibliotecă
// persistentă de glume, nu date de test). NU șterge NICI Specialele
// (specialPhases/specialPicks/specialScores) — cerut explicit, sunt
// configurate manual (opțiuni convenite cu grupul) și costă mult să
// fie refăcute; rămân intacte, redeschise manual din Admin pentru
// sezonul nou, când vine momentul.
// ══════════════════════════════════════════════════════════════════
// ── Migrare, o singură dată, necesară după separarea seasonPoints de
// specialPoints (repararea bug-ului "Reset nu duce la 0 Clasamentul
// General" — puncte din Speciale REZOLVATE ÎNAINTE de acest fix erau
// amestecate în seasonPoints, sursa lor originală, corectă, e
// specialScores, care n-a fost niciodată ștearsă). Recalculează
// specialPoints al fiecărui user STRICT din specialScores existente —
// sigur de rulat oricând, oricâte ori (suprascrie cu suma corectă din
// sursă, nu adaugă), nu inventează puncte, doar mută-le din locul greșit
// în cel corect. NU atinge seasonPoints — acela rămâne treaba Reset-ului
// obișnuit. ──
export async function migrateSpecialPointsFromScores() {
  const scoresSnap = await getDocs(collection(db, "specialScores"));
  const totalsByUid = {};
  scoresSnap.docs.forEach((d) => {
    const { userId, points } = d.data();
    if (!userId) return;
    totalsByUid[userId] = (totalsByUid[userId] || 0) + (points || 0);
  });
  const uids = Object.keys(totalsByUid);
  await Promise.all(uids.map((uid) => updateDoc(doc(db, "users", uid), { specialPoints: totalsByUid[uid] })));
  return { usersUpdated: uids.length, totalsByUid };
}

// ── REPARAT — reordonare + raportare pe secțiuni. Cauza reală a
// bug-ului "Clasamentul General nu se resetează": funcția făcea ZECI de
// ștergeri secvențiale (fiecare document, unul câte unul, fără batch)
// ÎNAINTE de pasul care pune users.seasonPoints/gameweeksPlayed pe 0 —
// acela era ULTIMUL pas. Dacă orice ștergere de pe parcurs eșua (ex. o
// singură operație din subcolecțiile weeklySurprises, care pot avea
// zeci de documente per etapă), funcția arunca eroare ACOLO și ultimul
// pas (cel de care Adminul are nevoie cel mai mult) nu se mai executa
// NICIODATĂ — dovedit direct, live, în Firestore (gameweeksPlayed
// rămăsese 4, nu 0, exact ca seasonPoints).
//
// Acum: pasul critic (clasamentul) rulează PRIMUL, nu ultimul — orice
// eșuează mai departe nu mai poate împiedica resetarea clasamentului.
// În plus, fiecare secțiune are propriul try/catch — o eroare izolată
// (ex. o subcolecție a unei singure etape) nu mai oprește restul
// secțiunilor, și raportul final spune EXACT ce a reușit și ce nu, nu
// doar "Resetat — X documente" indiferent de ce s-a întâmplat de fapt. ──
export async function resetAllTestData() {
  let deleted = 0;
  const sectionErrors = [];

  // ── PASUL 1, CRITIC, PRIMUL — clasamentul general. Indiferent ce
  // eșuează mai departe, ăsta trebuie garantat. ──
  try {
    const usersSnap = await getDocs(collection(db, "users"));
    for (const u of usersSnap.docs) {
      await updateDoc(doc(db, "users", u.id), { seasonPoints: 0, gameweeksPlayed: 0 });
      deleted++;
    }
  } catch (err) {
    console.error("Reset — EȘEC la pasul critic (clasament):", err);
    sectionErrors.push(`Clasament general: ${err.message || err.code}`);
    // Nu continuăm restul dacă exact pasul critic a eșuat — Adminul
    // trebuie să știe imediat, clar, nu ascuns într-un mesaj generic.
    throw new Error(`Resetarea clasamentului general a eșuat: ${err.message || err.code}. Nimic altceva nu a fost șters — reîncearcă.`);
  }

  const simpleCollections = [
    "matches", "gameweeks", "seasons", "gameweekLiveScores", "gameweekScores",
    "predictions", "jokers", "jokerExtra", "matchPoints", "feedEvents", "feedState",
  ];
  for (const name of simpleCollections) {
    try {
      const snap = await getDocs(collection(db, name));
      for (const d of snap.docs) {
        await deleteDoc(doc(db, name, d.id));
        deleted++;
      }
    } catch (err) {
      console.error(`Reset — eroare la colecția "${name}":`, err);
      sectionErrors.push(`${name}: ${err.message || err.code}`);
      // continuăm cu restul colecțiilor — o eroare izolată nu mai
      // blochează tot ce urmează.
    }
  }

  // weeklySurprises — subcolecțiile, per etapă, ÎNAINTE de documentul
  // părinte (altfel rămân orfane, invizibile la o simplă listare a
  // colecției weeklySurprises, dar tot ocupă spațiu/apar la interogări
  // directe pe subcolecție).
  const WS_SUBCOLLECTIONS = [
    "secret", "results", "mysteryBoxPicks", "penaltyChoices", "penaltySubmitted",
    "diceRolls", "diceStops", "sabotajChoices", "sabotajPicked", "sabotajTaken",
    "rouletteSpins", "triviaAnswers", "treasureRuns", "treasureResults", "bursaPicks", "bursaMeta",
  ];
  try {
    const wsSnap = await getDocs(collection(db, "weeklySurprises"));
    for (const gwDoc of wsSnap.docs) {
      for (const sub of WS_SUBCOLLECTIONS) {
        const subSnap = await getDocs(collection(db, "weeklySurprises", gwDoc.id, sub));
        for (const d of subSnap.docs) {
          await deleteDoc(doc(db, "weeklySurprises", gwDoc.id, sub, d.id));
          deleted++;
        }
      }
      await deleteDoc(doc(db, "weeklySurprises", gwDoc.id));
      deleted++;
    }
  } catch (err) {
    console.error("Reset — eroare la weeklySurprises:", err);
    sectionErrors.push(`weeklySurprises: ${err.message || err.code}`);
  }

  // Clasamentul general (users.seasonPoints/gameweeksPlayed) e DEJA
  // resetat, la începutul funcției — nu se mai repetă aici.

  if (sectionErrors.length > 0) {
    // Clasamentul e garantat resetat (altfel am fi aruncat deja mai sus,
    // înainte de orice altceva) — dar restul nu s-a terminat curat.
    // Spunem exact ce a rămas neșters, nu ascundem în spatele unui
    // mesaj generic de succes.
    throw new Error(`Clasamentul general a fost resetat cu succes, dar au apărut erori la: ${sectionErrors.join("; ")}. Poți apăsa din nou Reset — pașii deja terminați se ignoră (idempotent), doar ce a rămas se termină.`);
  }

  return deleted;
}

// Setează cele 3 Meciurile Săptămânii pentru o etapă — un singur câmp
// array pe documentul gameweek, suprascris integral la fiecare salvare
// (nu adăugare incrementală). Validare minimă client-side: exact 3 ID-uri.
export async function setFeaturedMatches(gameweekId, matchIds) {
  if (!Array.isArray(matchIds) || matchIds.length !== 3) {
    throw new Error("Trebuie să alegi exact 3 Meciurile Săptămânii.");
  }
  await updateDoc(doc(db, "gameweeks", gameweekId), { featuredMatchIds: matchIds });
}

// Șterge UN meci, curățând tot ce ar rămâne orfan după el:
// 1) predicțiile userilor pentru acel meci (predictions/{matchId}_{uid});
// 2) Jokerii care indicau exact acel meci (jokers/{gameweekId}_{uid});
// 3) referința la meci din gameweek.featuredMatchIds, dacă era acolo;
// 4) documentul meciului însuși, la final.
// Nu e o tranzacție atomică (interogările nu pot fi combinate sigur cu
// scrieri într-o singură tranzacție Firestore) — pentru date de test,
// riscul unei erori la jumătatea drumului e acceptabil; operația poate
// fi reluată în siguranță (fiecare pas e idempotent).
export async function deleteMatch(matchId, gameweekId) {
  const predSnap = await getDocs(query(collection(db, "predictions"), where("matchId", "==", matchId)));
  for (const d of predSnap.docs) {
    await deleteDoc(doc(db, "predictions", d.id));
  }

  const jokerSnap = await getDocs(query(collection(db, "jokers"), where("matchId", "==", matchId)));
  for (const d of jokerSnap.docs) {
    await deleteDoc(doc(db, "jokers", d.id));
  }

  const gwSnap = await getDoc(doc(db, "gameweeks", gameweekId));
  if (gwSnap.exists()) {
    const featured = gwSnap.data().featuredMatchIds || [];
    if (featured.includes(matchId)) {
      await updateDoc(doc(db, "gameweeks", gameweekId), {
        featuredMatchIds: featured.filter((id) => id !== matchId),
      });
    }
  }

  await deleteDoc(doc(db, "matches", matchId));
}

function isValidNonNegInt(v) {
  return typeof v === "number" && Number.isInteger(v) && v >= 0;
}

// Salvează rezultatul real al unui meci — actualizează documentul
// matches/{matchId} existent, nu creează o colecție separată.
// Validare STRICTĂ: toate cele 4 valori trebuie prezente și întregi >= 0
// (nu se mai acceptă salvare parțială a rezultatului — cornerele/cartona-
// șele fac parte din "rezultatul final", nu sunt opționale ca la predicții).
// Blocată dacă etapa e deja finalizată — verificat aici, în service, NU
// doar prin disabled în UI.
export async function saveMatchResult(matchId, { realScoreA, realScoreB, realCorners, realCards }) {
  if (!isValidNonNegInt(realScoreA) || !isValidNonNegInt(realScoreB)) {
    throw new Error("Scorul real trebuie completat, întreg, pentru ambele echipe.");
  }
  if (!isValidNonNegInt(realCorners) || !isValidNonNegInt(realCards)) {
    throw new Error("Cornerele și cartonașele reale trebuie completate, întregi (≥0), pentru rezultatul final.");
  }

  const matchSnap = await getDoc(doc(db, "matches", matchId));
  if (!matchSnap.exists()) throw new Error("Meciul nu există.");
  const gameweekId = matchSnap.data().gameweekId;

  const gwSnap = await getDoc(doc(db, "gameweeks", gameweekId));
  if (gwSnap.exists() && gwSnap.data().status === "completed") {
    throw new Error("Etapa e deja finalizată — rezultatele nu mai pot fi modificate.");
  }

  await updateDoc(doc(db, "matches", matchId), { realScoreA, realScoreB, realCorners, realCards });
  await publishMatchPointsIfFinal(matchId);
  // ── Marker de versiune, ATOMIC, pe același document deja citit mai
  // sus — NU e scoring, doar un contor care spune "s-a validat ceva
  // nou". Folosit STRICT de client, ca să detecteze cu certitudine
  // dacă snapshot-ul clasamentului e depășit (vezi liveSnapshotStore.js
  // și recomputeAndPublish din AdminScreen) — fără el, un write eșuat
  // al snapshot-ului rămânea nedetectabil pentru useri. ──
  await updateDoc(doc(db, "gameweeks", gameweekId), { resultsVersion: increment(1), resultsVersionAt: serverTimestamp() }).catch((err) => {
    console.error("Eroare la incrementarea resultsVersion:", err);
  });
}

// Un meci are rezultat COMPLET dacă toate cele 4 valori sunt întregi >= 0.
function isMatchResultComplete(m) {
  return (
    isValidNonNegInt(m.realScoreA) &&
    isValidNonNegInt(m.realScoreB) &&
    isValidNonNegInt(m.realCorners) &&
    isValidNonNegInt(m.realCards)
  );
}

// ── REGULĂ UNICĂ, IMPUSĂ EXPLICIT: un meci contribuie puncte STRICT dacă
// status === "finished". Programat/Live/Pauză/Amânat/Anulat = 0p,
// INDIFERENT dacă Admin a introdus deja scor/cornere/cartonașe complete.
// Corectare directă a unei interpretări greșite anterioare (unde
// "date complete" era tratat ca suficient, indiferent de status) —
// exact cauza haosului de punctaje raportat la Dueluri. Folosită PESTE
// TOT unde se decide dacă un meci "contează" pentru scoring — o singură
// sursă, niciodată duplicată. ──
function isMatchFinal(m) {
  return m.status === "finished" && isMatchResultComplete(m);
}

// ══════════════════════════════════════════════════════════════════
// matchPoints — COLECȚIE NOUĂ, publicată STRICT de Admin, imediat ce un
// meci devine cu adevărat Final. Rezolvă definitiv incertitudinea legată
// de citirea predicțiilor brute de către useri obișnuiți: în loc ca
// FIECARE user să interogheze predicțiile TUTUROR (dependent de o regulă
// Firestore complexă, greu de verificat 100% fără emulator), Admin
// (care are oricum acces total) calculează O SINGURĂ DATĂ punctele per
// user per meci și le scrie într-o colecție simplă, deschisă la citire
// pentru orice user autentificat — regulă trivială, fără nicio condiție
// ambiguă, imposibil de interpretat greșit. ──
async function publishMatchPointsIfFinal(matchId) {
  const matchSnap = await getDoc(doc(db, "matches", matchId));
  if (!matchSnap.exists()) return;
  const match = { id: matchId, ...matchSnap.data() };
  if (!isMatchFinal(match)) return;

  const gwSnap = await getDoc(doc(db, "gameweeks", match.gameweekId));
  const featuredMatchIds = gwSnap.exists() ? (gwSnap.data().featuredMatchIds || []) : [];
  const isFeatured = featuredMatchIds.includes(matchId);

  const predSnap = await getDocs(query(collection(db, "predictions"), where("matchId", "==", matchId)));
  const jokerSnap = await getDocs(query(collection(db, "jokers"), where("gameweekId", "==", match.gameweekId)));
  const jokerMatchByUser = {};
  jokerSnap.docs.forEach((d) => {
    const j = d.data();
    jokerMatchByUser[j.userId] = j.matchId;
  });
  // Joker Extra — colecție SEPARATĂ, aditivă (vezi predictionsService).
  // NU mai intră în multiplicatorul din computeMatchPoints (regula de
  // produs: nu trebuie să influențeze pointsFromMatches/Top3) — tratat
  // separat mai jos, ca bonus adițional de Surpriză.
  const jokerExtraSnap = await getDocs(query(collection(db, "jokerExtra"), where("gameweekId", "==", match.gameweekId)));
  const jokerExtraMatchByUser = {};
  jokerExtraSnap.docs.forEach((d) => {
    const j = d.data();
    jokerExtraMatchByUser[j.userId] = j.matchId;
  });

  // 🐺 Lupul Singuratic — determinat O SINGURĂ DATĂ per meci, din
  // predicțiile deja încărcate mai sus (zero citiri noi în afara listei
  // de useri activi, deja cache-uită 2 min în toată aplicația). Exclus
  // strict pentru Etapa 1/Sezon 1 (deja finalizată, înghețată).
  let loneWolfWinnerUid = null;
  if (!LONE_WOLF_EXCLUDED_GAMEWEEK_IDS.has(match.gameweekId)) {
    const eligibleUids = await listActiveUserIds();
    const predictionsForMatch = predSnap.docs.map((d) => d.data());
    loneWolfWinnerUid = computeLoneWolfWinnerUid(match.realScoreA, match.realScoreB, predictionsForMatch, eligibleUids);
  }

  const batch = writeBatch(db);
  predSnap.docs.forEach((d) => {
    const p = d.data();
    // Joker NORMAL — neatins, se comportă exact ca înainte (intră în
    // multiplicatorul din computeMatchPoints, deci în punctajul normal).
    const isJoker = jokerMatchByUser[p.userId] === matchId;
    // Joker EXTRA — separat STRICT de multiplicator și de `points`
    // (figura care alimentează pointsFromMatches/Top3/clasamentul LIVE).
    // NU mai intră în `isJoker`/computeMatchPoints — regula de produs
    // cere explicit ca Joker Extra să NU influențeze Top3, deci nu poate
    // sta ascuns în interiorul scoring-ului normal al meciului.
    const isJokerExtra = jokerExtraMatchByUser[p.userId] === matchId;
    const result = computeMatchPoints({ prediction: p, match, isFeatured, isJoker });
    const loneWolfBonus = p.userId === loneWolfWinnerUid ? LONE_WOLF_BONUS_POINTS : 0;
    // "încă o copie a punctajului normal al acelui meci" — exact
    // definiția cerută: o a doua copie a lui result.total (deja include
    // ×2 Featured dacă e cazul; Joker normal e imposibil pe același meci,
    // blocat explicit în UI/handleSetJokerExtra).
    const jokerExtraBonus = isJokerExtra && result ? result.total : 0;
    // `points` — figura folosită de getLiveGameweekPoints/pointsFromMatches
    // — include Lupul Singuratic (scoring normal de meci), dar NU Joker
    // Extra (bonus de Surpriză, adăugat abia după Top3 — vezi
    // computeGameweekResults/finalizeGameweek).
    const points = (result ? result.total : 0) + loneWolfBonus;
    // Structură COMPLETĂ — nu doar totalul. Player Card afișează
    // predicție vs real + defalcarea pe componente (scor/cornere/
    // cartonașe) pentru fiecare meci — dacă lipsesc aceste câmpuri,
    // randarea încearcă să le acceseze oricum și crapă (regresie reală,
    // găsită și reparată acum). isFeatured/isJoker incluse și ele,
    // pentru eticheta ⭐/🃏 din card.
    batch.set(doc(db, "matchPoints", `${matchId}_${p.userId}`), {
      matchId, gameweekId: match.gameweekId, uid: p.userId, points,
      prediction: { scoreA: p.scoreA, scoreB: p.scoreB },
      real: { scoreA: match.realScoreA, scoreB: match.realScoreB },
      scorePoints: result?.scorePoints ?? 0,
      cornersPoints: result?.cornersPoints ?? 0,
      cardsPoints: result?.cardsPoints ?? 0,
      loneWolfBonus,
      jokerExtraBonus,
      isFeatured, isJoker, isJokerExtra,
      computedAt: serverTimestamp(),
    });
  });
  await batch.commit();
}

// Callable din Admin — republică punctele pentru TOATE meciurile deja
// Final ale unei etape. Necesar o singură dată, ca "backfill", pentru
// meciuri care erau deja Final ÎNAINTE de acest sistem (nu aveau de unde
// să fie publicate automat, mecanismul nu exista încă).
export async function republishAllMatchPointsForGameweek(gameweekId) {
  const matches = await listMatches(gameweekId);
  const finalMatches = matches.filter((m) => isMatchFinal(m));
  await Promise.all(finalMatches.map((m) => publishMatchPointsIfFinal(m.id)));
  return finalMatches.length;
}

// ── "Închis" = nu mai poate produce puncte noi, nu mai blochează
// finalizarea/rezolvarea — fie pentru că S-A jucat (finished), fie
// pentru că NU se va mai juca (cancelled/postponed). NU am găsit nicio
// regulă existentă în proiect pentru cum se tratează meciuri
// anulate/amânate la scoring — interpretare rezonabilă, semnalată
// explicit: un meci anulat/amânat contribuie 0p, dar NU ține etapa
// blocată la infinit. Dacă vrei altă regulă (ex. anulat = etapa
// trebuie reconfigurată manual), spune-mi. ──
function isMatchClosed(m) {
  return m.status === "finished" || m.status === "cancelled" || m.status === "postponed";
}

// Calcul PUR (fără scriere) al rezultatelor unei etape — folosit atât de
// preview, cât și de finalizare (aceeași sursă de adevăr pentru ambele,
// ca preview-ul afișat adminului să fie mereu exact ce se va scrie).
//
// PARTICIPĂ TOȚI userii din users/, nu doar cei cu predicții — un user
// fără niciun pronostic intră cu pointsFromMatches=0 și poate primi
// penalizarea de ultim loc (nu poate "evita" clasamentul nepontând).
async function computeGameweekResults(gameweekId) {
  const gwSnap = await getDoc(doc(db, "gameweeks", gameweekId));
  if (!gwSnap.exists()) throw new Error("Etapa nu există.");
  const gameweek = gwSnap.data();
  const featuredMatchIds = gameweek.featuredMatchIds || [];

  const matches = await listMatches(gameweekId);
  const matchById = {};
  matches.forEach((m) => { matchById[m.id] = m; });

  // Regulă unică: un meci "contează" DOAR dacă status === "finished" —
  // finalizarea rămâne blocată dacă vreun meci are date complete dar e
  // încă marcat Live/Pauză (Admin trebuie să-l treacă explicit la Final).
  // Anulat/Amânat NU blochează — sunt "închise", contribuie 0p.
  const incompleteMatchIds = matches.filter((m) => !isMatchClosed(m)).map((m) => m.id);

  // Toate predicțiile pentru meciurile etapei — un query per meci (fără
  // index compus, doar egalitate pe matchId). Admin are acces deja
  // confirmat prin firestore.rules (isAdmin() pe read la predictions).
  const allPredictions = [];
  for (const matchId of Object.keys(matchById)) {
    const snap = await getDocs(query(collection(db, "predictions"), where("matchId", "==", matchId)));
    snap.docs.forEach((d) => allPredictions.push(d.data()));
  }

  const jokerSnap = await getDocs(query(collection(db, "jokers"), where("gameweekId", "==", gameweekId)));
  const jokerMatchByUser = {};
  jokerSnap.docs.forEach((d) => {
    const j = d.data();
    jokerMatchByUser[j.userId] = j.matchId;
  });
  // Joker Extra — colecție SEPARATĂ, aditivă (vezi predictionsService).
  // NU mai combinat cu Jokerul normal — tratat separat mai jos, ca bonus
  // de Surpriză care NU intră în pointsFromMatches/Top3.
  const jokerExtraSnap = await getDocs(query(collection(db, "jokerExtra"), where("gameweekId", "==", gameweekId)));
  const jokerExtraMatchByUser = {};
  jokerExtraSnap.docs.forEach((d) => {
    const j = d.data();
    jokerExtraMatchByUser[j.userId] = j.matchId;
  });

  const predictionsByUser = {};
  allPredictions.forEach((p) => {
    if (!predictionsByUser[p.userId]) predictionsByUser[p.userId] = [];
    predictionsByUser[p.userId].push(p);
  });

  // TOȚI userii ACTIVI — sursa participanților competiției, nu doar cei
  // cu predicții. HOTFIX PRODUCȚIE — un user cu status !== "active"
  // (deactivateUser, deja semantic "scos din competiție", comentariul
  // original al funcției) NU mai intră aici — deci nici în rank, nici
  // în Top3/bottom2 (computeRankingBonuses rulează mai jos, pe EXACT
  // acest set). Istoricul lui (predictions, gameweekScores anterioare)
  // NU se atinge — doar participarea VIITOARE la ranking. Aceeași
  // regulă (getPlayerStatus === "active") deja folosită de
  // listActiveUserIds() — nu un sistem nou, doar aplicat și aici. ──
  const usersSnap = await getDocs(collection(db, "users"));
  const allUids = usersSnap.docs.filter((d) => getPlayerStatus(d.data()) === "active").map((d) => d.id);

  // 🐺 Lupul Singuratic — determinat O SINGURĂ DATĂ per meci (nu per
  // user × meci), din predicțiile deja aduse mai sus (allPredictions) —
  // zero citiri Firestore suplimentare. Exclus strict pentru Etapa 1/
  // Sezon 1 (deja finalizată, înghețată) — aceeași funcție pură,
  // aceeași excludere, ca în publishMatchPointsIfFinal.
  const eligibleUidSet = new Set(allUids);
  const loneWolfWinnerByMatch = {};
  if (!LONE_WOLF_EXCLUDED_GAMEWEEK_IDS.has(gameweekId)) {
    const predictionsByMatch = {};
    allPredictions.forEach((p) => {
      if (!predictionsByMatch[p.matchId]) predictionsByMatch[p.matchId] = [];
      predictionsByMatch[p.matchId].push(p);
    });
    matches.forEach((match) => {
      if (!isMatchFinal(match)) return;
      loneWolfWinnerByMatch[match.id] = computeLoneWolfWinnerUid(
        match.realScoreA, match.realScoreB, predictionsByMatch[match.id] || [], eligibleUidSet
      );
    });
  }

  // Breakdown COMPLET, per user per meci — nu doar meciurile cu predicție
  // și rezultat (cum era înainte). Fiecare meci al etapei apare mereu în
  // breakdown, cu un `status` explicit:
  //  - "scored"        — predicție validă + rezultat real → punctaj calculat normal
  //  - "pending"        — meciul încă nu are rezultat real introdus
  //  - "no-prediction"  — meciul are rezultat, dar userul nu a pontat deloc
  // Asta permite UI-ului (Admin Preview / Clasament live / Player Detail) să
  // arate exact "meciuri deja punctate" vs. "meciuri în așteptare", fără nicio
  // formulă duplicată — totul vine din computeMatchPoints, aceeași sursă unică.
  const rows = allUids.map((uid) => {
    let pointsFromMatches = 0;
    let jokerExtraBonusTotal = 0;
    const breakdown = {};

    matches.forEach((match) => {
      const p = (predictionsByUser[uid] || []).find((pr) => pr.matchId === match.id) || null;
      const isFeatured = featuredMatchIds.includes(match.id);
      // Joker NORMAL — neatins, intră în multiplicatorul din
      // computeMatchPoints, exact ca înainte.
      const isJoker = jokerMatchByUser[uid] === match.id;
      // Joker EXTRA — separat STRICT, NU intră în multiplicator, NU
      // intră în pointsFromMatches (regula de produs: nu trebuie să
      // influențeze Top3) — tratat ca bonus de Surpriză, adăugat abia
      // la consolidarea finală (finalizeGameweek), exact ca
      // mainSurprisePoints/bonusSurprisePoints.
      const isJokerExtra = jokerExtraMatchByUser[uid] === match.id;
      const hasResult = isMatchFinal(match);

      const matchSnapshot = {
        matchId: match.id,
        homeTeam: match.homeTeam,
        awayTeam: match.awayTeam,
        kickoffAt: match.kickoffAt,
        prediction: p ? { scoreA: p.scoreA, scoreB: p.scoreB, corners: p.corners, cards: p.cards } : null,
        real: hasResult
          ? { scoreA: match.realScoreA, scoreB: match.realScoreB, corners: match.realCorners, cards: match.realCards }
          : null,
        isFeatured,
        isJoker,
        isJokerExtra,
      };

      if (!hasResult) {
        breakdown[match.id] = { ...matchSnapshot, status: "pending" };
        return;
      }
      if (!p) {
        breakdown[match.id] = { ...matchSnapshot, status: "no-prediction" };
        return;
      }

      const result = computeMatchPoints({ prediction: p, match, isFeatured, isJoker });
      if (!result) {
        // predicție incompletă (fără scor) — tratată tot ca "no-prediction"
        // pentru scop de afișare, nu contribuie puncte.
        breakdown[match.id] = { ...matchSnapshot, status: "no-prediction" };
        return;
      }

      const loneWolfBonus = uid === loneWolfWinnerByMatch[match.id] ? LONE_WOLF_BONUS_POINTS : 0;
      // "încă o copie a punctajului normal al acelui meci" — definiția
      // exactă cerută. NU intră în pointsFromMatches.
      const jokerExtraBonus = isJokerExtra ? result.total : 0;
      jokerExtraBonusTotal += jokerExtraBonus;
      pointsFromMatches += result.total + loneWolfBonus;
      // total/finalMatchPoints suprascrise INTENȚIONAT să includă
      // Lupul Singuratic — exact cum mp.points (fluxul live,
      // publishMatchPointsIfFinal) îl include deja. Joker Extra rămâne
      // AFARĂ din această figură (e "Meci: 130", nu "Meci: 260") —
      // afișat separat în breakdown, ca linie proprie.
      const matchTotalWithBonus = result.total + loneWolfBonus;
      breakdown[match.id] = {
        ...matchSnapshot, status: "scored", ...result, loneWolfBonus, jokerExtraBonus,
        total: matchTotalWithBonus, finalMatchPoints: matchTotalWithBonus,
      };
    });

    return { uid, pointsFromMatches, jokerExtraBonusTotal, breakdown };
  });

  const ranked = computeRankingBonuses(rows);
  const withTotals = ranked.map((r) => ({ ...r, totalPoints: r.pointsFromMatches + r.rankingBonus }));
  withTotals.sort((a, b) => a.rank - b.rank);

  return {
    gameweekId,
    rows: withTotals,
    incompleteMatchIds,
    totalMatches: matches.length,
    matches,
    featuredMatchIds,
  };
}

// Preview — DOAR calcul, nicio scriere. Admin vede exact ce s-ar
// întâmpla, INCLUSIV câte meciuri nu au încă rezultat complet.
export async function previewGameweekResults(gameweekId) {
  return computeGameweekResults(gameweekId);
}

// ── Clasament LIVE public, sigur pentru useri normali ──────────────────
//
// computeGameweekResults (mai sus) e ADMIN-ONLY prin natura ei: interoghează
// predictions/jokers ale TUTUROR userilor, fără nicio filtrare de privacy —
// corect pentru Admin Preview (adminul trebuie să vadă tot ca să audit-eze
// matematic), GREȘIT dacă un user normal ar rula aceeași funcție (ar primi
// în browser pronosticul altora înainte de lock).
//
// Soluția: adminul (singurul care oricum rulează computeGameweekResults)
// calculează totul complet, apoi scrie o COPIE SANITIZATĂ, per user, într-o
// colecție publică nouă `gameweekLiveScores/{gameweekId}_{uid}` — citibilă
// de orice user semnat. Sanitizarea se face AICI, înainte de scriere, nu în
// UI: pentru fiecare meci "scored" care încă NU e locked (kickoff - 30min
// nu a trecut încă), câmpul `prediction` e ȘTERS complet din documentul
// public și înlocuit cu `predictionHidden: true` — pronosticul lui X nu
// ajunge NICIODATĂ în clientul lui Y înainte de lock, pentru că nu e scris
// niciodată în documentul pe care Y îl citește. Punctajul (numărul de
// puncte) rămâne vizibil — cerința explicită e să ascundem PRONOSTICUL, nu
// scorul.
function sanitizeBreakdownForPublish(breakdown) {
  const clean = {};
  Object.entries(breakdown).forEach(([matchId, m]) => {
    const locked = isLockedForPublish({ kickoffAt: m.kickoffAt });

    // isJoker e o alegere PERSONALĂ/secretă (spre deosebire de isFeatured,
    // care e o decizie publică a adminului, anunțată tuturor) — nu trebuie
    // să ajungă la ceilalți înainte de lock, indiferent de status. Doar
    // flagul e ascuns; NU atingem multiplier/finalMatchPoints — punctajele
    // rămân afișabile normal (regulă explicită, separată de pronostic).
    const isJokerSafe = locked ? m.isJoker : false;

    if (!m.prediction) {
      clean[matchId] = { ...m, isJoker: isJokerSafe };
      return;
    }
    if (locked) {
      clean[matchId] = m; // după lock, pronosticul + Jokerul sunt publice conform regulii existente
    } else {
      const { prediction, ...rest } = m;
      clean[matchId] = { ...rest, prediction: null, predictionHidden: true, isJoker: isJokerSafe };
    }
  });
  return clean;
}

// Recalculează TOT (aceeași sursă unică, computeGameweekResults) și publică
// o copie sanitizată per user în gameweekLiveScores. De apelat de admin
// după orice schimbare care afectează punctajul: rezultat nou salvat,
// Meciurile Săptămânii schimbate, sau manual din buton. NU scrie nimic în
// gameweekScores (acela rămâne DOAR pentru finalizare) și nu atinge
// seasonPoints/gameweeksPlayed — complet separat de finalizare, sigur de
// rulat oricând, oricât de des.
export async function publishLiveScores(gameweekId) {
  const results = await computeGameweekResults(gameweekId);

  const batch = writeBatch(db);
  results.rows.forEach((r) => {
    const ref = doc(db, "gameweekLiveScores", `${gameweekId}_${r.uid}`);
    batch.set(ref, {
      gameweekId,
      userId: r.uid,
      rank: r.rank,
      pointsFromMatches: r.pointsFromMatches,
      rankingBonus: r.rankingBonus,
      totalPoints: r.totalPoints,
      breakdown: sanitizeBreakdownForPublish(r.breakdown),
      computedAt: serverTimestamp(),
    });
  });
  await batch.commit();

  return { publishedRows: results.rows.length, incompleteMatchIds: results.incompleteMatchIds };
}

// Citire live (real-time) a gameweekLiveScores pentru useri normali —
// NICIODATĂ predictions/jokers direct. onSnapshot, nu polling: userul
// primește update automat de fiecare dată când adminul republică (după un
// rezultat nou salvat), fără request-uri repetate. Întoarce funcția de
// unsubscribe — apelantul TREBUIE să o cheme la unmount.
export function listenLiveGameweekScores(gameweekId, onRows) {
  const q = query(collection(db, "gameweekLiveScores"), where("gameweekId", "==", gameweekId));
  let activeUids = null;
  listActiveUserIds().then((set) => { activeUids = set; });
  return onSnapshot(q, (snap) => {
    let rows = snap.docs.map((d) => d.data());
    // Filtrare activă — dacă lista de uid-uri active nu s-a încărcat încă
    // (prima fracțiune de secundă), afișăm nefiltrat o dată, apoi corect
    // la următorul update (rar, nu merită blocarea primului randare).
    if (activeUids) rows = rows.filter((r) => activeUids.has(r.userId));
    // BUG REPARAT: lipsea complet sortarea aici — Firestore întoarce
    // documentele în ordine arbitrară (nu garantat după rank), deci
    // locul 2 putea apărea înaintea locului 1 doar pentru că документul
    // lui avea un ID "mai mic". Aceeași regulă de sortare ca la
    // listGameweekScores (rank salvat, cu fallback la totalPoints pentru
    // rânduri fără rank încă).
    rows.sort((a, b) => {
      const aHasRank = typeof a.rank === "number";
      const bHasRank = typeof b.rank === "number";
      if (aHasRank && bHasRank) return a.rank - b.rank;
      if (aHasRank) return -1;
      if (bHasRank) return 1;
      return (b.totalPoints || 0) - (a.totalPoints || 0);
    });
    onRows(rows);
  });
}

// Finalizare IDEMPOTENTĂ: dacă etapa e deja "completed", tranzacția
// citește asta ȘI RETURNEAZĂ IMEDIAT, fără nicio scriere — a doua
// apăsare accidentală a butonului nu poate dubla seasonPoints/
// gameweeksPlayed, indiferent de viteza click-urilor (Firestore
// serializează tranzacțiile concurente pe același document gameweek).
// Calculul (computeGameweekResults) rulează ÎN AFARA tranzacției — e
// pur/idempotent prin construcție; doar SCRIEREA finală e tranzacțională,
// cu citirile (gameweek + fiecare user) înaintea oricărei scrieri.
//
// REFUZ OBLIGATORIU dacă există meciuri fără rezultat complet — verificat
// ÎNAINTE de a porni tranzacția, deci în caz de refuz nu se scrie NIMIC
// (gameweek.status rămâne neschimbat, gameweekScores nu se scrie, users
// nu se ating).
export async function finalizeGameweek(gameweekId) {
  const results = await computeGameweekResults(gameweekId);

  if (results.incompleteMatchIds.length > 0) {
    throw new Error(
      `Nu poți finaliza etapa. ${results.incompleteMatchIds.length} meciuri nu au rezultate complete.`
    );
  }

  // GARDĂ — refuz finalizarea dacă există o Surpriză dezvăluită dar
  // NErezolvată încă. Fără asta, Admin ar putea finaliza etapa înainte
  // de a apăsa Resolve pe Duel/Ruletă, iar premiul lor n-ar mai putea
  // intra NICIODATĂ în total (finalizeGameweek rulează o singură dată,
  // consolidarea e definitivă). Nu blochează dacă Surpriza nici măcar
  // nu a fost configurată/dezvăluită pentru etapa asta — doar cazul
  // "dezvăluit, dar uitat nerezolvat".
  const surprisePubSnap = await getDoc(doc(db, "weeklySurprises", gameweekId));
  if (surprisePubSnap.exists()) {
    const sp = surprisePubSnap.data();
    if (sp.mainRevealed && !sp.mainResolved) {
      throw new Error("Nu poți finaliza etapa — Surpriza Principală (MAIN) e dezvăluită, dar nerezolvată încă.");
    }
    if (sp.bonusRevealed && !sp.bonusResolved) {
      throw new Error("Nu poți finaliza etapa — Bonusul Săptămânii e dezvăluit, dar nerezolvat încă.");
    }
  }

  // Surprizele Săptămânii — citite DIRECT (fără import din surprisesService,
  // care oricum importă din acest fișier — ar crea dependință circulară).
  // Rezultatele (mainPoints/bonusPoints) au fost DEJA stabilite la Resolve,
  // dar NU au atins users.seasonPoints atunci — se consolidează STRICT
  // aici, o singură dată, exact regula cerută: "Resolve stabilește
  // premiul, Finalize îl adună definitiv". Dacă nu există deloc Surprize
  // pentru etapa asta (colecție goală), totul rămâne 0 — comportament
  // identic cu înainte.
  const surpriseResultsSnap = await getDocs(collection(db, "weeklySurprises", gameweekId, "results"));
  const surpriseByUid = {};
  surpriseResultsSnap.docs.forEach((d) => { surpriseByUid[d.id] = d.data(); });

  // ── Metadata de TRANSPARENȚĂ — CE joc a fost Surpriza Mare/Mică a
  // etapei (id-ul din MAIN_CATALOG/BONUS_CATALOG), citit din
  // weeklySurprises/{gwId}/secret/{main,bonus}.type — STRICT informativ,
  // pentru istoricul afișat jucătorilor (cardul de transparență).
  // GARDĂ CRITICĂ: absolut orice eșec aici (colecție/document/câmp lipsă,
  // eroare de citire) rezultă în `null`, NICIODATĂ o excepție — nu poate
  // opri finalizarea. Nu se scrie nimic secret/confidențial mai departe,
  // doar id-ul de tip (string), deja public prin cataloagele din cod. ──
  let mainSurpriseType = null;
  let bonusSurpriseType = null;
  try {
    const [mainSecretSnap, bonusSecretSnap] = await Promise.all([
      getDoc(doc(db, "weeklySurprises", gameweekId, "secret", "main")),
      getDoc(doc(db, "weeklySurprises", gameweekId, "secret", "bonus")),
    ]);
    if (mainSecretSnap.exists()) mainSurpriseType = mainSecretSnap.data()?.type || null;
    if (bonusSecretSnap.exists()) bonusSurpriseType = bonusSecretSnap.data()?.type || null;
  } catch (err) {
    console.error("Metadata tip Surpriză indisponibilă (non-blocant, finalizarea continuă):", err);
  }

  const gwRef = doc(db, "gameweeks", gameweekId);

  const outcome = await runTransaction(db, async (tx) => {
    const gwSnap = await tx.get(gwRef);
    if (!gwSnap.exists()) throw new Error("Etapa nu există.");
    if (gwSnap.data().status === "completed") {
      return { alreadyCompleted: true, rows: results.rows };
    }

    const userRefs = results.rows.map((r) => doc(db, "users", r.uid));
    const userSnaps = [];
    for (const ref of userRefs) {
      userSnaps.push(await tx.get(ref));
    }

    results.rows.forEach((r, i) => {
      const mainSurprisePoints = surpriseByUid[r.uid]?.mainPoints || 0;
      const bonusSurprisePoints = surpriseByUid[r.uid]?.bonusPoints || 0;
      const jokerExtraBonus = r.jokerExtraBonusTotal || 0;
      // TOTALUL FINAL, consolidat O SINGURĂ DATĂ: meciuri + bonus poziție
      // (ambele DEJA includ Lupul Singuratic, parte din scoring-ul normal)
      // + Joker Extra (bonus de Mystery Box, adăugat DUPĂ Top3, cerut
      // explicit) + MAIN Surprise + BONUS Surprise.
      const finalTotal = r.pointsFromMatches + r.rankingBonus + jokerExtraBonus + mainSurprisePoints + bonusSurprisePoints;

      const scoreRef = doc(db, "gameweekScores", `${gameweekId}_${r.uid}`);
      tx.set(scoreRef, {
        gameweekId,
        userId: r.uid,
        rank: r.rank,
        pointsFromMatches: r.pointsFromMatches,
        rankingBonus: r.rankingBonus,
        jokerExtraBonus,
        mainSurprisePoints,
        bonusSurprisePoints,
        mainSurpriseType,
        bonusSurpriseType,
        totalPoints: finalTotal,
        breakdown: r.breakdown,
        computedAt: serverTimestamp(),
      });

      if (userSnaps[i].exists()) {
        const prev = userSnaps[i].data();
        tx.update(userRefs[i], {
          seasonPoints: (prev.seasonPoints || 0) + finalTotal,
          gameweeksPlayed: (prev.gameweeksPlayed || 0) + 1,
        });
      }
    });

    tx.update(gwRef, { status: "completed", finalizedAt: serverTimestamp() });
    return { alreadyCompleted: false, rows: results.rows };
  });

  return outcome;
}

// ── Registru public — o SINGURĂ interogare (gameweekScores where
// gameweekId==X), la cerere, când Adminul/userul alege explicit o etapă
// din listă. NU se încarcă automat la orice render, NU face query per
// jucător. Grupează local (client) rezultatele deja aduse. ──
export async function getGameweekRegistry(gameweekId) {
  const scoresSnap = await getDocs(query(collection(db, "gameweekScores"), where("gameweekId", "==", gameweekId)));
  const rows = scoresSnap.docs.map((d) => d.data());
  const uids = rows.map((r) => r.userId);
  const nicknames = await getUserNicknames(uids);
  return rows
    .map((r) => ({ ...r, nickname: nicknames[r.userId] || r.userId }))
    .sort((a, b) => (b.totalPoints || 0) - (a.totalPoints || 0));
}

// Nickname-uri pentru un set de UID-uri — folosit la afișarea preview-ului
// de clasament (admin) și la ecranul de Clasament (user). users/{uid} e
// deja citibil de orice user autentificat.
export async function getUserNicknames(uids) {
  const result = {};
  await Promise.all(
    uids.map(async (uid) => {
      const snap = await getDoc(doc(db, "users", uid));
      result[uid] = snap.exists() ? snap.data().nickname : uid;
    })
  );
  return result;
}

// Clasamentul unei etape — citit din gameweekScores (populat doar după
// finalizare). Sortare pe `rank` salvat (păstrează exact egalitățile
// calculate la finalizare, ex. 1,1,3) — NU recalculăm rangul din
// totalPoints aici, ca să nu riscăm o altă regulă de tie-break din
// greșeală. Fallback defensiv: documente vechi fără `rank` (dinainte de
// acest fix) merg la coadă, sortate după totalPoints între ele.
// includeInactive: DOAR pentru afișarea istoricului (etape încheiate) — jucătorii retrași
// rămân vizibili în etapele în care au jucat. Implicit (surprize, calcule): doar activii, ca înainte.
export async function listGameweekScores(gameweekId, { includeInactive = false } = {}) {
  const [snap, activeUids] = await Promise.all([
    getDocs(query(collection(db, "gameweekScores"), where("gameweekId", "==", gameweekId))),
    listActiveUserIds(),
  ]);
  const rows = snap.docs.map((d) => d.data()).filter((r) => includeInactive || activeUids.has(r.userId));
  rows.sort((a, b) => {
    const aHasRank = typeof a.rank === "number";
    const bHasRank = typeof b.rank === "number";
    if (aHasRank && bHasRank) return a.rank - b.rank;
    if (aHasRank) return -1;
    if (bHasRank) return 1;
    return b.totalPoints - a.totalPoints;
  });
  return rows;
}

// ── 📊 Statistici etape (Admin, istoric) — STRICT READ-ONLY. ──
// Aceeași interogare ca listGameweekScores() de mai sus, dar FĂRĂ
// filtrarea prin listActiveUserIds(): acolo era corect (Clasament
// = doar jucători activi ACUM), dar aici NU e — un jucător dezactivat
// DUPĂ o etapă trecută trebuie să rămână vizibil în statisticile
// etapei respective. Nu modifică listGameweekScores(), doar o
// funcție separată, adițională. Zero writes.
export async function listGameweekScoresForStats(gameweekId) {
  const snap = await getDocs(query(collection(db, "gameweekScores"), where("gameweekId", "==", gameweekId)));
  return snap.docs.map((d) => d.data());
}

// Clasamentul general — direct din users (seasonPoints/gameweeksPlayed),
// deja citibil de orice user autentificat.
export async function listGeneralLeaderboard() {
  const snap = await getDocs(collection(db, "users"));
  const rows = snap.docs
    .map((d) => d.data())
    .filter((r) => getPlayerStatus(r) === "active")
    // Total afișat = puncte de etape (seasonPoints, resetabil curat) +
    // puncte de Speciale (specialPoints, supraviețuiește Reset-ului
    // intenționat) — separate la scriere acum, adunate DOAR aici, la
    // citire, ca userul să vadă totalul combinat fără să știe că sunt
    // 2 surse diferite. "seasonPoints" rămâne numele câmpului citit mai
    // jos, ca să nu rupem restul aplicației (Player Card, header, etc.)
    // — dar valoarea lui e acum explicit suma celor 2 componente.
    .map((r) => ({ ...r, seasonPoints: (r.seasonPoints || 0) + (r.specialPoints || 0) }));
  rows.sort((a, b) => (b.seasonPoints || 0) - (a.seasonPoints || 0));
  return rows;
}

// Toți userii, cu uid — pentru orice picker din Admin unde trebuie ales
// un user (ex: alocarea pachetului de avataruri). Nu se identifică
// niciodată userul după email — doar după uid, citit direct din
// document, niciodată tastat manual.
export async function listAllUsers() {
  const snap = await getDocs(collection(db, "users"));
  const rows = snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
  rows.sort((a, b) => (a.nickname || "").localeCompare(b.nickname || ""));
  return rows;
}

// Ultima etapă FINALIZATĂ a unui sezon — folosită ca fallback de tab-ul
// "Etapă" din Clasament, când nu există nicio etapă a cărei săptămână
// calendaristică conține azi (ex: etapa de test a rămas finalizată, dar
// ziua a trecut). NU schimbă deloc resolveCurrentGameweek() — Home și
// Pronosticuri rămân neschimbate, acolo o etapă expirată chiar trebuie
// să dispară din predicții.
export async function getLastCompletedGameweek(seasonId) {
  const gameweeks = await listGameweeks(seasonId);
  const completed = gameweeks.filter((g) => g.status === "completed");
  if (completed.length === 0) return null;
  return completed.sort((a, b) => Number(b.number) - Number(a.number))[0];
}

// Clasamentul unui SEZON — suma gameweekScores.totalPoints doar pentru
// etapele acelui sezon, per user. Diferit de users/{uid}.seasonPoints
// (care, în ciuda numelui, e totalul din TOATE sezoanele — vezi General).
// Un sezon nou pornește automat de la 0, pentru că pur și simplu nu are
// încă etape de sumat.
// includeInactive: DOAR pentru sezoanele ÎNCHEIATE — cei retrași rămân în clasamentul sezonului lor.
export async function listSeasonLeaderboard(seasonId, { includeInactive = false } = {}) {
  const gameweeks = await listGameweeks(seasonId);
  const completedIds = gameweeks.filter((g) => g.status === "completed").map((g) => g.id);
  if (completedIds.length === 0) return [];

  const activeUids = await listActiveUserIds();
  const scoresByUser = {};
  await Promise.all(
    completedIds.map(async (gwId) => {
      const rows = await listGameweekScores(gwId);
      rows.forEach((r) => {
        if (!includeInactive && !activeUids.has(r.userId)) return; // exclus din clasamentul ACTIV, istoricul rămâne în Firestore
        if (!scoresByUser[r.userId]) scoresByUser[r.userId] = { uid: r.userId, totalPoints: 0 };
        scoresByUser[r.userId].totalPoints += r.totalPoints || 0;
      });
    })
  );

  const rows = Object.values(scoresByUser);
  rows.sort((a, b) => b.totalPoints - a.totalPoints);
  return rows;
}

// Toate statisticile unui jucător pentru cardul FIFA — SINGURA sursă,
// folosită identic indiferent din ce clasament (Etapă/Sezon/General) sau
// din ce ecran (Clasament/Admin) a fost deschis cardul. `etapaGameweekId`
// e etapa deja rezolvată de apelant (curentă sau ultima finalizată) —
// nu se recalculează aici a doua oară, ca să nu existe două definiții
// diferite de "etapa curentă" în aceeași aplicație.
// ══════════════════════════════════════════════════════════════════
// FAZA 3 reads — punctele LIVE ale etapei pentru UN SINGUR jucător.
// Aceeași logică, câmp cu câmp, ca getLiveGameweekPointsDiagnostic, dar
// citind DOAR datele acelui jucător: matchPoints (uid + etapă) și
// pronosticul lui la fiecare meci Final (id exact matchId_uid), în loc
// de matchPoints-urile TUTUROR și pronosticurile TUTUROR la fiecare meci.
// Rezultat identic cu pointsByUid[uid] / breakdownByUid[uid] din calculul
// complet. Orice eroare aruncă → apelantul revine la calculul complet.
// ══════════════════════════════════════════════════════════════════
// FAZA 3 — dacă serverul respinge PERMANENT interogarea per-jucător
// (index lipsă / regulă), nu o mai încercăm în restul sesiunii: fiecare
// card merge direct pe calculul complet, fără o cerere eșuată în plus.
// Erorile temporare (rețea) NU dezactivează nimic.
let perPlayerLiveDisabled = false;
function isPermanentFirestoreError(err) {
  const code = err?.code || "";
  return code === "failed-precondition" || code === "permission-denied" || code === "invalid-argument";
}

async function getLivePlayerEtapaBreakdown(gameweekId, uid, isActive, knownMatches = null) {
  // Calculul complet include DOAR userii activi — un jucător dezactivat
  // nu are puncte LIVE nici acolo.
  if (!isActive) return { points: 0, breakdown: {} };
  const matches = knownMatches || await listMatches(gameweekId);
  const completedMatches = matches.filter((m) => isMatchFinal(m));
  if (completedMatches.length === 0) return { points: 0, breakdown: {} };

  const mpSnap = await getDocs(query(collection(db, "matchPoints"),
    where("gameweekId", "==", gameweekId), where("uid", "==", uid)));
  if (mpSnap.docs.length === 0) return { points: 0, breakdown: {} };

  const finalIds = new Set(completedMatches.map((m) => m.id));
  const neededMatchIds = [...new Set(mpSnap.docs.map((d) => d.data().matchId).filter((id) => finalIds.has(id)))];
  const predByMatch = {};
  await Promise.all(neededMatchIds.map(async (matchId) => {
    const ps = await getDoc(doc(db, "predictions", `${matchId}_${uid}`));
    predByMatch[matchId] = ps.exists() ? ps.data() : null;
  }));

  let points = 0;
  const breakdown = {};
  mpSnap.docs.forEach((d) => {
    const mp = d.data();
    points += mp.points || 0;
    const match = completedMatches.find((m) => m.id === mp.matchId);
    if (match) {
      const rawPrediction = predByMatch[mp.matchId] || null;
      breakdown[mp.matchId] = {
        matchId: mp.matchId, homeTeam: match.homeTeam, awayTeam: match.awayTeam, kickoffAt: match.kickoffAt,
        status: "scored", total: mp.points, finalMatchPoints: mp.points,
        prediction: mp.prediction
          ? { ...mp.prediction, corners: rawPrediction?.corners, cards: rawPrediction?.cards }
          : null,
        real: mp.real
          ? { ...mp.real, corners: match.realCorners, cards: match.realCards }
          : { scoreA: match.realScoreA, scoreB: match.realScoreB, corners: match.realCorners, cards: match.realCards },
        scorePoints: mp.scorePoints ?? 0,
        cornersPoints: mp.cornersPoints ?? 0,
        cardsPoints: mp.cardsPoints ?? 0,
        loneWolfBonus: mp.loneWolfBonus ?? 0,
        jokerExtraBonus: mp.jokerExtraBonus ?? 0,
        isFeatured: mp.isFeatured ?? false,
        isJoker: mp.isJoker ?? false,
        isJokerExtra: mp.isJokerExtra ?? false,
      };
    }
  });
  return { points, breakdown };
}

// ── Etichetele etapelor din ALTE sezoane (număr, titlu, sezon) — pentru
// cardul de jucător. Etapele deja finalizate nu se mai schimbă, deci se
// citesc O SINGURĂ DATĂ pe sesiune (cache), nu la fiecare card deschis.
const cardGwMetaCache = new Map();
function getGameweekMetaCached(gameweekId) {
  if (!cardGwMetaCache.has(gameweekId)) {
    cardGwMetaCache.set(gameweekId, getDoc(doc(db, "gameweeks", gameweekId))
      .then((snap) => {
        if (!snap.exists()) return null;
        const g = snap.data();
        return { number: g.number ?? null, title: g.title || "", seasonId: g.seasonId || null };
      })
      .catch((err) => {
        cardGwMetaCache.delete(gameweekId);
        console.error("Card: eticheta etapei nu a putut fi citită:", err);
        return null;
      }));
  }
  return cardGwMetaCache.get(gameweekId);
}
let cardSeasonsPromise = null;
function getSeasonsCached() {
  if (!cardSeasonsPromise) {
    cardSeasonsPromise = listSeasons().catch((err) => {
      cardSeasonsPromise = null;
      console.error("Card: lista sezoanelor nu a putut fi citită:", err);
      return [];
    });
  }
  return cardSeasonsPromise;
}

export async function getPlayerCardStats(uid, seasonId, etapaGameweekId, knownMatches = null) {
  const [scoresSnap, seasonGameweeks, userSnap] = await Promise.all([
    getDocs(query(collection(db, "gameweekScores"), where("userId", "==", uid))),
    seasonId ? listGameweeks(seasonId) : Promise.resolve([]),
    getDoc(doc(db, "users", uid)),
  ]);

  const allScores = scoresSnap.docs.map((d) => d.data());

  // ── REPARAT: înainte, DOAR etapele sezonului curent aveau număr — cele
  // din sezoanele vechi apăreau „ETAPA ?” și „Etapă anterioară”. Acum
  // fiecare etapă își știe numărul și sezonul. Etapele sezonului curent
  // vin deja din seasonGameweeks (zero citiri în plus); restul, din cache.
  const gwMeta = {};
  seasonGameweeks.forEach((g) => {
    gwMeta[g.id] = { number: g.number ?? null, title: g.title || "", seasonId: g.seasonId || seasonId || null };
  });
  const missingGwIds = [...new Set(allScores.map((sc) => sc.gameweekId))].filter((id) => id && !gwMeta[id]);
  const [cardSeasons, missingMetas] = await Promise.all([
    getSeasonsCached(),
    Promise.all(missingGwIds.map((id) => getGameweekMetaCached(id))),
  ]);
  missingGwIds.forEach((id, i) => { if (missingMetas[i]) gwMeta[id] = missingMetas[i]; });
  const seasonNameById = {};
  const seasonOrderById = {};
  cardSeasons.forEach((sn, i) => { seasonNameById[sn.id] = sn.name || ""; seasonOrderById[sn.id] = i + 1; });
  if (seasonId) seasonOrderById[seasonId] = 0; // sezonul curent mereu primul
  const seasonOrderOf = (sid) => (sid && seasonOrderById[sid] != null ? seasonOrderById[sid] : 999);
  const seasonGwIds = new Set(seasonGameweeks.map((g) => g.id));
  const seasonScores = allScores.filter((s) => seasonGwIds.has(s.gameweekId));
  const seasonPoints = seasonScores.reduce((sum, s) => sum + (s.totalPoints || 0), 0);
  // Total combinat (etape + Speciale) — vezi nota din listGeneralLeaderboard.
  const generalPoints = userSnap.exists() ? ((userSnap.data().seasonPoints || 0) + (userSnap.data().specialPoints || 0)) : 0;

  const etapaScore = etapaGameweekId ? allScores.find((s) => s.gameweekId === etapaGameweekId) : null;

  // Etapa ANTERIOARĂ a aceluiași user, în același sezon — folosită STRICT
  // pentru titlul "Revenire spectaculoasă" (compară userul cu propriul
  // trecut, niciodată cu alți useri). Dacă etapa curentă e prima din
  // sezon (sau nu există sezon), pur și simplu nu există etapă anterioară
  // — titlul respectiv nu se va potrivi, fără nicio eroare.
  const seasonGwsSorted = seasonGameweeks.slice().sort((a, b) => Number(a.number) - Number(b.number));
  const etapaIdx = seasonGwsSorted.findIndex((g) => g.id === etapaGameweekId);
  const previousGw = etapaIdx > 0 ? seasonGwsSorted[etapaIdx - 1] : null;
  const previousScore = previousGw ? allScores.find((s) => s.gameweekId === previousGw.id) : null;

  function matchOutcome(scoreA, scoreB) {
    if (scoreA > scoreB) return "1";
    if (scoreA < scoreB) return "2";
    return "X";
  }
  function isGuessedOutcome(m) {
    if (!m.prediction || !m.real) return false;
    if (m.prediction.scoreA == null || m.prediction.scoreB == null) return false;
    if (m.real.scoreA == null || m.real.scoreB == null) return false;
    return matchOutcome(m.prediction.scoreA, m.prediction.scoreB) === matchOutcome(m.real.scoreA, m.real.scoreB);
  }

  // Istoricul deja PERSISTAT (toate gameweekScores ale userului, orice
  // etapă/sezon finalizat vreodată) — baza statisticilor ALL-TIME. Se
  // combină mai jos, DUPĂ ce etapaMatches e rezolvat, cu progresul LIVE
  // al etapei curente — vezi acolo motivul exact pentru care nu se
  // dublează nimic.
  const allBreakdownEntries = allScores.flatMap((s) => Object.values(s.breakdown || {}));

  // Bonusurile (Duel/Surprize) — STRICT din istoricul persistat, NICIODATĂ
  // anticipate pentru etapa curentă live (se acordă doar la finalizare,
  // pe baza clasamentului final, care nu există încă). Dacă userul are
  // deja bonusuri din etape finalizate anterior, rămân vizibile normal —
  // nu se resetează la 0 doar pentru că o altă etapă e acum în desfășurare.
  const bonusWinsCount = allScores.filter((s) => (s.rankingBonus || 0) > 0).length;

  // ── REPARAT (verificare explicită cerută) — "Puncte speciale" folosea
  // GREȘIT rankingBonus (bonusul de poziție Duel/Surprize) ca sursă,
  // exact aceeași sursă ca "Bonusuri câștigate" — cele două statistici
  // arătau, mascat, ACELAȘI număr sub etichete diferite. Sursa CORECTĂ
  // pentru Specialele ediției (predicții pe termen lung, ex. câștigătoarea
  // Champions League) e users.specialPoints — deja citit mai sus
  // (userSnap), zero citire nouă. Statistică ALL-TIME a ediției, identică
  // indiferent din ce scope (Etapă/Sezon/General) e deschis cardul. ──
  const specialPoints = userSnap.exists() ? (userSnap.data().specialPoints || 0) : 0;

  // Meciurile de arătat sub card — DIN etapa cerută, dacă userul ăsta are
  // ceva acolo. Dacă nu (nu a jucat etapa curentă, sau etapa cerută nu
  // are încă date pentru el), cădem pe ULTIMA lui etapă cu meciuri reale —
  // "eventual se deschid la apăsare, dar tot trebuie să fie", nu un ecran
  // gol. `matchesFallback` spune apelantului dacă s-a întâmplat asta, ca
  // să poată eticheta clar ("Meciuri din Etapa 1" etc.), nu să pară că e
  // etapa curentă.
  //
  // ÎNAINTE de fallback: dacă etapa CERUTĂ încă nu e finalizată (nu există
  // gameweekScores pentru ea încă — normal, se scrie o singură dată la
  // "Finalizează etapa"), încercăm rezultate LIVE, calculate meci-cu-meci
  // din matches deja marcate "Final" de admin — "rezultatele să apară
  // după fiecare meci, nu după ce se termină toată etapa".
  const requestedGw = etapaGameweekId ? seasonGameweeks.find((g) => g.id === etapaGameweekId) : null;
  let matchesSource = etapaScore;
  let matchesFallbackGw = null;
  let liveEtapaPoints = null;

  if (!matchesSource && requestedGw && requestedGw.status !== "completed") {
    // Sursă unică (getLiveGameweekPoints) — NU getLiveMatchResultsForUser
    // (funcție veche, separată, care producea o cifră diferită de
    // Clasament pentru ACELAȘI user — bug real, reparat aici, nu doar
    // în Clasament).
    // FAZA 3 reads — doar datele acestui jucător; la orice eroare
    // (ex. regulă/index), revenire la calculul complet de dinainte.
    let myPoints = 0;
    let myBreakdown = {};
    try {
      if (perPlayerLiveDisabled) throw new Error("per-player dezactivat în această sesiune");
      const isActive = userSnap.exists() ? getPlayerStatus(userSnap.data()) === "active" : false;
      const live = await getLivePlayerEtapaBreakdown(etapaGameweekId, uid, isActive, knownMatches);
      myPoints = live.points;
      myBreakdown = live.breakdown;
    } catch (err) {
      if (isPermanentFirestoreError(err)) perPlayerLiveDisabled = true;
      if (!perPlayerLiveDisabled || isPermanentFirestoreError(err)) console.error("Card: calculul per-jucător a eșuat, revin la calculul complet:", err);
      const { pointsByUid, breakdownByUid } = await getLiveGameweekPoints(etapaGameweekId);
      myPoints = pointsByUid[uid] || 0;
      myBreakdown = breakdownByUid[uid] || {};
    }
    if (Object.keys(myBreakdown).length > 0) {
      matchesSource = { breakdown: myBreakdown };
      liveEtapaPoints = myPoints || 0;
    }
  }

  if (!matchesSource || !Object.keys(matchesSource.breakdown || {}).length) {
    const sorted = allScores
      .filter((sc) => Object.keys(sc.breakdown || {}).length > 0)
      .sort((a, b) => (b.computedAt?.toMillis?.() ?? 0) - (a.computedAt?.toMillis?.() ?? 0));
    if (sorted.length) {
      matchesSource = sorted[0];
      matchesFallbackGw = seasonGameweeks.find((g) => g.id === matchesSource.gameweekId)
        || (gwMeta[matchesSource.gameweekId] ? { id: matchesSource.gameweekId, ...gwMeta[matchesSource.gameweekId] } : null);
    }
  }
  const etapaMatches = matchesSource ? Object.values(matchesSource.breakdown || {}) : [];

  // ── REGULA FINALĂ (clarificată explicit) — statisticile de sub
  // punctaj sunt ALL-TIME ÎNTOTDEAUNA, identice indiferent din ce scope
  // (Etapă/Sezon/General) e deschis cardul. "ALL-TIME" = istoricul deja
  // persistat (allBreakdownEntries) + progresul REAL din etapa curentă,
  // DACĂ e încă live.
  //
  // Fără dublare: adăugăm etapaMatches la istoric DOAR când etapa cerută
  // chiar NU are încă document persistat (`!etapaScore`) ȘI am folosit
  // efectiv calea live (`liveEtapaPoints !== null`, exact aceeași
  // condiție care mai jos determină `etapaPointsIsLive`). Dacă etapa
  // cerută e deja finalizată, `etapaMatches` provine din etapaScore.breakdown
  // — deja inclus o dată în allScores/allBreakdownEntries — a-l adăuga
  // din nou ar dubla. Dacă am căzut pe fallback-ul istoric (altă etapă,
  // deja finalizată), la fel — deja inclus, nu se adaugă din nou.
  const shouldIncludeLiveEtapa = !etapaScore && liveEtapaPoints !== null;
  const combinedBreakdownEntries = shouldIncludeLiveEtapa
    ? allBreakdownEntries.concat(etapaMatches)
    : allBreakdownEntries;
  const scoredEntries = combinedBreakdownEntries.filter((m) => m.status === "scored");
  const exactScores = scoredEntries.filter((m) => m.scorePoints === 120).length;
  const guessedResultsCount = scoredEntries.filter(isGuessedOutcome).length;
  const correctPct = scoredEntries.length
    ? Math.round((scoredEntries.filter((m) => m.scorePoints >= 50).length / scoredEntries.length) * 100)
    : 0;
  const noPointsCount = scoredEntries.filter((m) => m.finalMatchPoints === 0).length;

  // Seria "Icon" e rezervată STRICT locului #1 din General — niciodată
  // din rangul contextual (Etapă/Sezon), ca să nu se schimbe seria unui
  // card doar pentru că a fost deschis din alt clasament. O singură
  // interogare suplimentară, ieftină la scara asta (~11 useri).
  const generalTop = await listGeneralLeaderboard();
  const isTopGeneral = generalTop[0]?.uid === uid;

  // ── TRANSPARENȚĂ PUNCTAJ — istoric complet pe etape, pentru cardul
  // de jucător (secțiunea "📊 PUNCTAJE PE ETAPE"). ZERO citiri noi —
  // reutilizează `allScores` (deja adus mai sus, un singur query) și
  // `seasonGameweeks` (deja adus). Lupul Singuratic separat DOAR pentru
  // afișare (suma componentelor rămâne identică cu totalPoints real —
  // nicio valoare nouă, doar recombinare a ce există deja în breakdown).
  // Ordinea: sezonul curent primul, apoi sezoanele vechi (cel mai nou
  // primul); în fiecare sezon, etapa cea mai nouă prima.
  const etapaHistory = allScores
    .slice()
    .sort((a, b) => {
      const ma = gwMeta[a.gameweekId] || {};
      const mb = gwMeta[b.gameweekId] || {};
      return (seasonOrderOf(ma.seasonId) - seasonOrderOf(mb.seasonId))
        || ((Number(mb.number) || 0) - (Number(ma.number) || 0));
    })
    .map((sc) => {
      const meta = gwMeta[sc.gameweekId] || {};
      const loneWolfBonus = Object.values(sc.breakdown || {}).reduce((sum, m) => sum + (m.loneWolfBonus || 0), 0);
      return {
        gameweekId: sc.gameweekId,
        gwNumber: meta.number ?? null,
        gwTitle: meta.title || "",
        seasonId: meta.seasonId || null,
        seasonName: (meta.seasonId && seasonNameById[meta.seasonId]) || "",
        seasonIsCurrent: !!seasonId && meta.seasonId === seasonId,
        rank: sc.rank ?? null,
        pronosticuriPure: (sc.pointsFromMatches || 0) - loneWolfBonus,
        loneWolfBonus,
        mainSurprisePoints: sc.mainSurprisePoints ?? null,
        mainSurpriseType: sc.mainSurpriseType ?? null,
        bonusSurprisePoints: sc.bonusSurprisePoints ?? null,
        bonusSurpriseType: sc.bonusSurpriseType ?? null,
        jokerExtraBonus: sc.jokerExtraBonus || 0,
        rankingBonus: sc.rankingBonus || 0,
        totalPoints: sc.totalPoints || 0,
        // Meciurile etapei (din documentul gameweekScores DEJA citit mai sus —
        // zero citiri noi): permit cardului să afișeze rezultatele oricărei
        // etape anterioare dintr-un selector, nu doar ale etapei din context.
        matches: Object.values(sc.breakdown || {}),
      };
    });

  // Etapa cerută, dacă e ÎNCĂ în desfășurare (nefinalizată) — afișată
  // separat, sus, cu meciurile deja terminate (sau „niciun meci terminat
  // încă”), ca să nu mai pară că lipsesc datele altei etape.
  const liveEtapa = requestedGw && requestedGw.status !== "completed" && !etapaScore
    ? {
      gameweekId: requestedGw.id,
      gwNumber: requestedGw.number ?? null,
      gwTitle: requestedGw.title || "",
      seasonId: requestedGw.seasonId || seasonId || null,
      seasonName: seasonNameById[requestedGw.seasonId || seasonId] || "",
      seasonIsCurrent: true,
      points: liveEtapaPoints ?? 0,
      // DOAR meciurile acestei etape — niciodată cele din fallback-ul istoric.
      matches: liveEtapaPoints !== null ? etapaMatches : [],
    }
    : null;

  return {
    liveEtapa,
    rank: null, // completat de apelant — poziția AFIȘATĂ pe față, contextuală tabului din care s-a deschis
    isTopGeneral, // determină seria "Icon" — NICIODATĂ contextual
    etapaHistory,
    etapaPoints: etapaScore?.totalPoints ?? liveEtapaPoints,
    etapaPointsIsLive: !etapaScore && liveEtapaPoints !== null,
    // Pentru REZUMAT ETAPĂ (doar la etapă finalizată) — componentele
    // separate ale totalului, ca UI-ul să poată explica de unde vine
    // cifra, nu doar s-o arate. gameweekId — ca PlayerCard să poată cere
    // separat rezultatele Surprizelor (evită import circular cu
    // surprisesService, care oricum importă din adminService).
    etapaGameweekId: etapaGameweekId || null,
    etapaIsCompleted: !!etapaScore,
    etapaMatchPoints: etapaScore?.pointsFromMatches ?? liveEtapaPoints ?? null,
    etapaRankingBonus: etapaScore?.rankingBonus ?? null,
    // Scrise direct în gameweekScores de finalizeGameweek — o singură
    // sursă, niciun fetch separat necesar (evită orice risc de valori
    // diferite între "REZUMAT ETAPĂ" și restul cardului).
    etapaMainSurprisePoints: etapaScore?.mainSurprisePoints ?? null,
    etapaBonusSurprisePoints: etapaScore?.bonusSurprisePoints ?? null,
    etapaJokerExtraBonus: etapaScore?.jokerExtraBonus ?? null,
    // ── TRANSPARENȚĂ — câmpuri noi, adăugate pentru cardul de jucător.
    // etapaLoneWolfBonus: calculat din breakdown-ul deja citit (etapaScore
    // sau, dacă live, myBreakdown) — nu e stocat separat, doar recombinat
    // pentru afișare. etapaMainSurpriseType/etapaBonusSurpriseType: din
    // gameweekScores (scrise de finalizeGameweek de-acum înainte; null
    // pe orice etapă finalizată înainte de această schimbare — UI-ul
    // aplică fallback-ul istoric doar pentru Etapa 1). etapaRank: rangul
    // REAL folosit de computeRankingBonuses, deja persistat. ──
    etapaLoneWolfBonus: Object.values((etapaScore || matchesSource || {}).breakdown || {}).reduce((sum, m) => sum + (m.loneWolfBonus || 0), 0),
    etapaMainSurpriseType: etapaScore?.mainSurpriseType ?? null,
    etapaBonusSurpriseType: etapaScore?.bonusSurpriseType ?? null,
    etapaRank: etapaScore?.rank ?? null,
    previousEtapaPoints: previousScore?.totalPoints ?? null,
    seasonPoints,
    generalPoints,
    exactScores,
    guessedResultsCount,
    correctPct,
    bonusWinsCount,
    noPointsCount,
    specialPoints,
    gameweeksPlayed: allScores.length,
    matchesThisEtapa: etapaMatches.length,
    matches: etapaMatches,
    matchesSourceGameweekId: matchesSource?.gameweekId ?? etapaGameweekId ?? null,
    matchesIsFallback: Boolean(matchesFallbackGw),
    matchesFallbackTitle: matchesFallbackGw?.title ?? gwMeta[matchesSource?.gameweekId]?.title ?? null,
  };
}

// Pronosticurile TUTUROR userilor pentru un meci — funcționează DOAR după
// blocare (regula reală: isAfterLock(matchId), verificată pe server, nu
// pe ceasul telefonului) — înainte de asta, interogarea întoarce eroare
// de permisiuni, exact cum trebuie (nu văd pronosticul nimănui înainte
// de blocare, nici al meu din lista altora). Include un rezumat rapid
// (câți au pus victorie gazdă/egal/oaspete) — calculat pur din scorurile
// deja citite, nimic suplimentar.
export async function getMatchPredictions(matchId) {
  const snap = await getDocs(query(collection(db, "predictions"), where("matchId", "==", matchId)));
  const rows = snap.docs.map((d) => d.data());

  const consensus = { home: 0, draw: 0, away: 0 };
  rows.forEach((r) => {
    if (r.scoreA > r.scoreB) consensus.home++;
    else if (r.scoreA < r.scoreB) consensus.away++;
    else consensus.draw++;
  });

  return { rows, consensus };
}

// Punctajul general al UNUI singur user, citit PROASPĂT din Firestore —
// nu din `profile` (încărcat o singură dată la login și niciodată
// reîmprospătat cât timp userul rămâne conectat). Header-ul din Home
// avea nevoie exact de asta: dacă o etapă se finalizează CÂT userul e
// deja logat, `profile.seasonPoints` rămâne blocat la valoarea veche —
// bug real, nu problemă de cache în telefon, cum părea la prima vedere.
export async function getUserSeasonPoints(uid) {
  const snap = await getDoc(doc(db, "users", uid));
  if (!snap.exists()) return 0;
  const d = snap.data();
  // Total combinat (etape + Speciale) — vezi nota din listGeneralLeaderboard.
  return (d.seasonPoints ?? 0) + (d.specialPoints ?? 0);
}

// Toți jokerii activi într-o etapă — pentru Feed (activitatea tuturor
// jucătorilor, nu doar a userului curent). Interogare simplă, separată
// de cea din finalizeGameweek (aceea calculează scoruri, asta doar
// citește pentru afișare).
export async function listJokersForGameweek(gameweekId) {
  const snap = await getDocs(query(collection(db, "jokers"), where("gameweekId", "==", gameweekId)));
  return snap.docs.map((d) => d.data());
}

// ── Jokerii DOAR pentru UN meci — folosită STRICT de reveal-ul de
// pronosticuri (PredictionsRevealSheet), NICĂIERI altundeva. Motiv:
// regula Firestore pentru citirea unui joker de către alt user
// (non-proprietar) verifică blocarea EXACT pe meciul acelui joker
// (isAfterLock(resource.data.matchId)) — o interogare filtrată pe
// gameweekId (ca listJokersForGameweek de mai sus) nu se potrivește cu
// acel câmp, deci Firestore respinge interogarea întreagă pentru un
// user normal până se blochează TOATE meciurile etapei, nu doar
// acesta. Filtrând direct pe matchId, interogarea se potrivește exact
// cu ce verifică regula — la fel cum funcționează deja predictions.
// NU modifică deloc listJokersForGameweek — aceea rămâne exact cum
// era, folosită doar de calculul de puncte (Admin, cu isAdmin(), nu
// are nevoie de fix). ──
export async function listJokersForMatch(matchId) {
  const snap = await getDocs(query(collection(db, "jokers"), where("matchId", "==", matchId)));
  return snap.docs.map((d) => d.data());
}

export async function listJokerExtraForMatch(matchId) {
  const snap = await getDocs(query(collection(db, "jokerExtra"), where("matchId", "==", matchId)));
  return snap.docs.map((d) => d.data());
}

// ══════════════════════════════════════════════════════════════════
// GESTIUNEA JUCĂTORILOR — tab nou "Jucători" din Admin.
//
// Status posibil pe users/{uid}.status: "pending" | "active" | "disabled".
// LIPSA câmpului (userii creați înainte de acest sistem) = tratat ca
// "active" — grandfathered, nu blocăm retroactiv grupul existent. Doar
// conturile NOI primesc "pending" explicit la creare (authService.js).
// ══════════════════════════════════════════════════════════════════

// Statusul normalizat al unui user — pentru afișare/filtrare uniformă,
// indiferent dacă documentul are sau nu câmpul (userii vechi).
export function getPlayerStatus(userData) {
  if (!userData) return "active";
  return userData.status || "active";
}

// Toți userii, cu statusul normalizat — pentru tab-ul "Jucători".
// Include și emailul din subdocumentul privat (Admin are voie să-l
// citească — regula: isOwner || isAdmin pe users/{uid}/private/profile).
export async function listAllUsersWithStatus() {
  const snap = await getDocs(collection(db, "users"));
  const rows = await Promise.all(snap.docs.map(async (d) => {
    const data = d.data();
    let email = "", createdAt = null, lastLoginAt = null;
    try {
      const privSnap = await getDoc(doc(db, "users", d.id, "private", "profile"));
      if (privSnap.exists()) {
        const p = privSnap.data();
        email = p.email || "";
        createdAt = p.createdAt || null;
        lastLoginAt = p.lastLoginAt || null;
      }
    } catch (err) {
      // Fără acces sau document lipsă — nu blocăm restul listei pentru atât.
    }
    return { uid: d.id, ...data, status: getPlayerStatus(data), email, createdAt, lastLoginAt };
  }));
  rows.sort((a, b) => (a.nickname || "").localeCompare(b.nickname || ""));
  return rows;
}

// Aprobă un cont "pending" -> "active". Doar Admin poate scrie (regula
// users/{uid}: allow update, delete: if isAdmin() — fără restricții de
// câmpuri pentru Admin).
export async function approveUser(uid) {
  await updateDoc(doc(db, "users", uid), { status: "active" });
  activeUserIdsCache = null; // forțează recitirea — un aprobat nou trebuie să apară imediat, nu după până la 2 min
}

// Respinge un cont "pending" -> "disabled". IMPORTANT — asta NU șterge
// contul din Firebase Authentication (clientul nu are și nu trebuie să
// aibă acea capacitate — necesită Admin SDK, adică un backend/Cloud
// Function, inexistent acum în proiect). Userul respins rămâne autentificat
// cu Firebase Auth, dar blocat complet în aplicație (vezi App.jsx —
// ecranul dedicat pentru status "disabled").
export async function rejectUser(uid) {
  await updateDoc(doc(db, "users", uid), { status: "disabled" });
  activeUserIdsCache = null;
}

// Dezactivare — metoda NORMALĂ de scoatere din competiție. Istoricul
// (predicții, scoruri) NU este atins, doar acest câmp.
export async function deactivateUser(uid) {
  await updateDoc(doc(db, "users", uid), { status: "disabled" });
  activeUserIdsCache = null;
}

export async function reactivateUser(uid) {
  await updateDoc(doc(db, "users", uid), { status: "active" });
  activeUserIdsCache = null;
}

// ══════════════════════════════════════════════════════════════════
// EVENIMENTE LIVE (minut, gol, cartonaș roșu) — introduse manual de
// Admin, cât meciul se joacă. Stocate direct pe documentul meciului
// (matchEvents: array) — NU necesită nicio regulă Firestore nouă,
// scrierea e deja acoperită de "matches: allow write: if isAdmin()".
// ══════════════════════════════════════════════════════════════════

export async function setLiveMinute(matchId, minute) {
  await updateDoc(doc(db, "matches", matchId), { liveMinute: minute });
}

export async function addMatchEvent(matchId, { type, team, minute, player }) {
  const matchRef = doc(db, "matches", matchId);
  const snap = await getDoc(matchRef);
  if (!snap.exists()) throw new Error("Meciul nu există.");
  const existing = snap.data().matchEvents || [];
  const event = { id: `${matchId}_${Date.now()}`, type, team, minute, player: player || null, ts: Date.now() };
  await updateDoc(matchRef, { matchEvents: [...existing, event] });
  return event;
}

export async function removeMatchEvent(matchId, eventId) {
  const matchRef = doc(db, "matches", matchId);
  const snap = await getDoc(matchRef);
  if (!snap.exists()) return;
  const existing = snap.data().matchEvents || [];
  await updateDoc(matchRef, { matchEvents: existing.filter((e) => e.id !== eventId) });
}


// ── Filtrare activă pe clasamente — un Set de uid-uri active/grandfathered,
// calculat o singură dată, reutilizat pentru toate cele 4 surse de
// clasament (General, Sezon, Etapă, Live). Userii dezactivați/pending
// dispar din clasamentele ACTIVE, dar rândurile lor istorice (gameweekScores
// deja scrise) NU sunt șterse din Firestore — doar excluse la afișare. ──
// ── Cache scurt — statusul activ/inactiv al userilor se schimbă RAR
// (doar când Adminul aprobă/dezactivează pe cineva), dar funcția asta e
// apelată des (Clasament la fiecare reîmprospătare, Home). TTL scurt
// (2 min) — suficient să taie marea majoritate a recitirilor repetate,
// fără să întârzie vizibil o aprobare nouă de Admin. ──
let activeUserIdsCache = null;
let activeUserIdsCacheAt = 0;
const ACTIVE_UIDS_CACHE_TTL_MS = 2 * 60 * 1000;

export async function listActiveUserIds() {
  const now = Date.now();
  if (activeUserIdsCache && now - activeUserIdsCacheAt < ACTIVE_UIDS_CACHE_TTL_MS) return activeUserIdsCache;
  const snap = await getDocs(collection(db, "users"));
  const active = new Set();
  snap.docs.forEach((d) => { if (getPlayerStatus(d.data()) === "active") active.add(d.id); });
  activeUserIdsCache = active;
  activeUserIdsCacheAt = now;
  return active;
}

// ── Cine NU a pus încă pronostic la un meci — pentru Admin, ca să poată
// avertiza direct jucătorii. Diferență simplă: toți userii activi minus
// cei cu predictions/{matchId}_{uid} deja scris. Nu ține cont de lock —
// arată "lipsă" chiar dacă meciul s-a blocat deja (Admin vede oricum
// tot, nu doar cât mai e timp). ──
export async function getMissingPredictionsForMatch(matchId) {
  const [activeUids, predSnap] = await Promise.all([
    listActiveUserIds(),
    getDocs(query(collection(db, "predictions"), where("matchId", "==", matchId))),
  ]);
  const submittedUids = new Set(predSnap.docs.map((d) => d.data().userId));
  const missingUids = [...activeUids].filter((uid) => !submittedUids.has(uid));
  if (missingUids.length === 0) return [];
  const profiles = await getUserPublicProfiles(missingUids);
  return missingUids
    .map((uid) => ({ uid, nickname: profiles[uid]?.nickname || uid }))
    .sort((a, b) => a.nickname.localeCompare(b.nickname, "ro"));
}

// ══════════════════════════════════════════════════════════════════
// SURSĂ UNICĂ — punctele LIVE ale etapei, STRICT din meciuri, NICIODATĂ
// bonus de poziție, NICIODATĂ Surprize. Înlocuiește DOUĂ funcții separate
// care calculau lucruri diferite pentru "aceeași" cifră:
//   - computeGameweekResults (→ gameweekLiveScores, publicat manual din
//     Admin) — includea DEJA bonusul de poziție, chiar în timpul etapei;
//   - getLiveMatchResultsForUser (→ Player Card) — corect fără bonus, dar
//     număra doar meciuri cu status==="finished" STRICT, ratând meciuri
//     cu scor deja introdus dar încă marcate "Live"/"Pauză".
// Bug real, confirmat: cele două produceau cifre diferite pentru ACELAȘI
// user, în ACELAȘI moment. Acum: O SINGURĂ funcție, un singur criteriu
// de includere (isMatchFinal — status "finished" ȘI scor/cornere/cartonașe
// complete; un meci Live cu date complete NU contribuie, regulă impusă
// explicit — punctele intră STRICT la marcarea "Final"), consumată identic peste tot. Nu scrie nimic în
// Firestore — calculează pe loc, mereu proaspăt, deci nu mai poate exista
// "publish uitat" care să învechească Clasamentul.
// ── Verificare — TOATE meciurile etapei sunt "închise" (finished/
// cancelled/postponed), niciunul încă în desfășurare (scheduled/live/
// paused). Folosită de resolveMain (Surprize) ÎNAINTE de a decide
// WIN/LOSE/DRAW definitiv — un rezultat de Duel stabilit cu meciuri
// încă în joc ar putea deveni greșit pe măsură ce scorurile evoluează.
// Aceeași regulă ca la finalizeGameweek (isMatchClosed), altfel cele
// două ar putea diverge silențios pe exact acest gen de edge case. ──
export async function isGameweekReadyToResolve(gameweekId) {
  const matches = await listMatches(gameweekId);
  return matches.every((m) => isMatchClosed(m));
}

// ── knownMatches (opțional) — dacă apelantul are deja lista de meciuri
// a etapei (ex. din magazinul comun matchesStore, populat de Home/LIVE
// dacă au fost active în sesiune), o poate transmite aici ca să evităm
// o citire nouă, identică, a acelorași documente. Dacă nu e transmis
// (implicit null), comportamentul rămâne EXACT cel de dinainte — citire
// proprie, ca până acum. Aditiv, retro-compatibil 100%, niciun apelant
// existent (Admin etc.) nu trebuie schimbat. ──
export async function getLiveGameweekPoints(gameweekId, knownMatches = null) {
  const { pointsByUid, breakdownByUid } = await getLiveGameweekPointsDiagnostic(gameweekId, knownMatches);
  return { pointsByUid, breakdownByUid };
}

// ── Versiune cu DIAGNOSTIC COMPLET — distinge explicit cele 3 stări
// posibile, cerute exact: (1) chiar nu există meciuri Final încă —
// normal, nu e bug; (2) există meciuri Final dar matchPoints lipsește —
// BUG/NEPUBLICAT, Admin trebuie să apese Republică; (3) query-ul
// Firestore chiar a eșuat — eroare reală, afișată ca atare, NICIODATĂ
// confundată cu "nu există rezultate". Verifică și nepotriviri de
// gameweekId între matches și matchPoints — dacă matchId există în
// matches dar niciun document matchPoints nu are exact acel matchId,
// asta iese explicit în diagnostic, nu doar "0 rezultate". ──
export async function getLiveGameweekPointsDiagnostic(gameweekId, knownMatches = null) {
  const diag = {
    gameweekId, totalMatches: 0, finalMatches: 0, matchPointsFound: 0,
    usersComputed: 0, source: "matchPoints", status: "OK", errorMessage: null,
    state: null, // "no-final-matches" | "final-matches-unpublished" | "error" | "ok"
  };

  const activeUids = await listActiveUserIds();
  const pointsByUid = {};
  const breakdownByUid = {};
  activeUids.forEach((uid) => { pointsByUid[uid] = 0; breakdownByUid[uid] = {}; });

  let matches;
  if (knownMatches) {
    // Reutilizare — exact aceleași date pe care le-ar fi întors
    // listMatches (aceeași colecție, același gameweekId), fără citire nouă.
    matches = knownMatches;
  } else {
    try {
      matches = await listMatches(gameweekId);
    } catch (err) {
      diag.status = "ERROR";
      diag.errorMessage = `listMatches: ${err.message || err}`;
      diag.state = "error";
      return { pointsByUid, breakdownByUid, diagnostic: diag };
    }
  }
  diag.totalMatches = matches.length;

  const completedMatches = matches.filter((m) => isMatchFinal(m));
  diag.finalMatches = completedMatches.length;

  if (completedMatches.length === 0) {
    diag.state = "no-final-matches";
    return { pointsByUid, breakdownByUid, diagnostic: diag };
  }

  let mpSnap;
  try {
    mpSnap = await getDocs(query(collection(db, "matchPoints"), where("gameweekId", "==", gameweekId)));
  } catch (err) {
    diag.status = "ERROR";
    diag.errorMessage = `matchPoints query: ${err.message || err}`;
    diag.state = "error";
    return { pointsByUid, breakdownByUid, diagnostic: diag };
  }
  diag.matchPointsFound = mpSnap.docs.length;

  if (mpSnap.docs.length === 0) {
    diag.state = "final-matches-unpublished";
    return { pointsByUid, breakdownByUid, diagnostic: diag };
  }

  // ── Cornere/cartonașe BRUTE (predicție + real) — matchPoints NU le
  // stochează (doar scoreA/scoreB + punctele deja calculate), deci le
  // completăm aici, din predicții, EXACT ca în computeGameweekResults
  // (aceeași sursă, același pattern — un query per meci Final, nu per
  // meci al etapei). STRICT pentru afișare/transparență în PlayerCard —
  // nu afectează punctele, scoring-ul sau matchPoints în vreun fel.
  // `real.corners/cards` vin gratis, direct din `match` (deja încărcat
  // mai sus), fără citire suplimentară. ──
  const predictionsByMatch = {};
  for (const match of completedMatches) {
    const predSnap = await getDocs(query(collection(db, "predictions"), where("matchId", "==", match.id)));
    predictionsByMatch[match.id] = {};
    predSnap.docs.forEach((d) => { predictionsByMatch[match.id][d.data().userId] = d.data(); });
  }

  // Verificare explicită de nepotrivire — dacă avem documente matchPoints,
  // dar NICIUNUL nu corespunde vreunui meci Final din LISTA curentă de
  // meciuri a acestei etape, e semn de gameweekId nepotrivit undeva.
  const finalMatchIds = new Set(completedMatches.map((m) => m.id));
  let matchedAny = false;

  const usersWithPoints = new Set();
  mpSnap.docs.forEach((d) => {
    const mp = d.data();
    usersWithPoints.add(mp.uid);
    if (finalMatchIds.has(mp.matchId)) matchedAny = true;
    if (!(mp.uid in pointsByUid)) return;
    pointsByUid[mp.uid] += mp.points || 0;
    const match = completedMatches.find((m) => m.id === mp.matchId);
    if (match) {
      const rawPrediction = predictionsByMatch[mp.matchId]?.[mp.uid] || null;
      breakdownByUid[mp.uid][mp.matchId] = {
        matchId: mp.matchId, homeTeam: match.homeTeam, awayTeam: match.awayTeam, kickoffAt: match.kickoffAt,
        status: "scored", total: mp.points, finalMatchPoints: mp.points,
        // Câmpuri complete — publishMatchPointsIfFinal le scrie acum;
        // pentru documente PUBLICATE ÎNAINTE de acest fix (fără ele),
        // fallback-uri sigure (null/0), nu undefined care ar crăpa la
        // randare (regresia găsită și reparată acum, permanent).
        // corners/cards completate din predicția brută (mai sus) și din
        // match — DOAR pentru afișare, nu ating mp.prediction/mp.real.
        prediction: mp.prediction
          ? { ...mp.prediction, corners: rawPrediction?.corners, cards: rawPrediction?.cards }
          : null,
        real: mp.real
          ? { ...mp.real, corners: match.realCorners, cards: match.realCards }
          : { scoreA: match.realScoreA, scoreB: match.realScoreB, corners: match.realCorners, cards: match.realCards },
        scorePoints: mp.scorePoints ?? 0,
        cornersPoints: mp.cornersPoints ?? 0,
        cardsPoints: mp.cardsPoints ?? 0,
        loneWolfBonus: mp.loneWolfBonus ?? 0,
        jokerExtraBonus: mp.jokerExtraBonus ?? 0,
        isFeatured: mp.isFeatured ?? false,
        isJoker: mp.isJoker ?? false,
        isJokerExtra: mp.isJokerExtra ?? false,
      };
    }
  });
  diag.usersComputed = usersWithPoints.size;

  if (!matchedAny) {
    diag.status = "ERROR";
    diag.errorMessage = "matchPoints găsite, dar NICIUNUL nu corespunde unui meci Final din lista curentă — posibilă nepotrivire de gameweekId (documente publicate pentru altă etapă).";
    diag.state = "error";
    return { pointsByUid, breakdownByUid, diagnostic: diag };
  }

  diag.state = "ok";
  return { pointsByUid, breakdownByUid, diagnostic: diag };
}
