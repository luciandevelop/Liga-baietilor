import { useEffect, useMemo, useRef, useState } from "react";
import { collection, doc, getDoc, getDocs, onSnapshot, query, where } from "firebase/firestore";
import { db } from "../firebase";
import { PoisonGiftAdminPanel, PoisonGiftExperience } from "./PoisonGift";
import {
  listenPoisonPublic, listenPoisonView, loadDuelMatchPoints, pgAttack, pgDefend, pgErrorText, pgExtend, pgResolve, pgSetup, pgTick,
} from "../services/poisonGiftService";
import { SEASON_CASTS, characterById } from "../services/seasonCast";
import { playerCode } from "../services/seasonCastService";

// ══════════════════════════════════════════════════════════════════
// 🎁☠ Cadoul Otrăvit — ecranele conectate la date (jucător + Admin).
// Citiri: starea publică + propria vedere (ascultători), meciurile etapei (ascultător),
// jucătorii + distribuția (o dată), punctele de bază DOAR pentru meciurile păstrate din duelurile dezvăluite.
// Nicio scriere directă: totul trece prin /api/poison.
// ══════════════════════════════════════════════════════════════════
const CFG = SEASON_CASTS.s4;
const withText = (r) => (r?.ok ? r : { ...r, text: pgErrorText(r) });

function usePoisonData(gameweekId, uid) {
  const [pub, setPub] = useState(undefined);
  const [view, setView] = useState(null);
  const [matches, setMatches] = useState([]);
  const [users, setUsers] = useState([]);
  const [castDoc, setCastDoc] = useState(null);
  const [mpMap, setMpMap] = useState({});
  useEffect(() => listenPoisonPublic(gameweekId, setPub), [gameweekId]);
  useEffect(() => (uid ? listenPoisonView(gameweekId, uid, setView) : undefined), [gameweekId, uid]);
  useEffect(() => onSnapshot(query(collection(db, "matches"), where("gameweekId", "==", gameweekId)), (s) => {
    setMatches(s.docs.map((d) => { const x = d.data(); return { id: d.id, ...x, kickoffMs: x.kickoffAt?.toMillis?.() ?? null }; }).sort((a, b) => (a.kickoffMs || 0) - (b.kickoffMs || 0)));
  }, () => {}), [gameweekId]);
  useEffect(() => {
    getDocs(collection(db, "users")).then((s) => setUsers(s.docs.map((d) => ({ uid: d.id, ...d.data() })))).catch(() => {});
    getDoc(doc(db, "seasonNumbers", CFG.docId)).then((s) => setCastDoc(s.exists() ? s.data() : null)).catch(() => {});
  }, []);
  // Punctele se reîncarcă la dezvăluire și după fiecare schimbare de rezultat (cu o mică pauză: validarea scrie întâi meciul, apoi punctele).
  const pairs = useMemo(() => (pub?.duels || []).filter((d) => d.reveal).flatMap((d) => [d.a.uid, d.b.uid].flatMap((u) => d.reveal[u].kept.map((m) => [m, u]))), [pub]);
  const resultsKey = JSON.stringify([pairs, matches.map((m) => [m.id, m.status, m.realScoreA, m.realScoreB, m.realCorners, m.realCards, m.resultsVersion || 0])]);
  useEffect(() => {
    if (!pairs.length) return undefined;
    let live = true;
    const t = setTimeout(() => { loadDuelMatchPoints(pairs).then((m) => { if (live) setMpMap(m); }).catch(() => {}); }, 900);
    return () => { live = false; clearTimeout(t); };
  }, [resultsKey]);
  const cast = castDoc?.active ? castDoc.cast || {} : {};
  const byUid = useMemo(() => Object.fromEntries(users.map((u) => [u.uid, u])), [users]);
  const profiles = useMemo(() => Object.fromEntries(users.map((u) => [u.uid, { nickname: u.nickname, avatarId: u.avatarId, character: characterById(CFG, cast[u.uid]?.character)?.name || null }])), [users, castDoc]);
  const codeOf = (u) => (byUid[u] ? playerCode(byUid[u]) : null);
  return { pub, view, matches, profiles, cast, mpMap, codeOf, seasonActive: !!castDoc?.active };
}

function useNow(nowFn) {
  const [now, setNow] = useState(() => nowFn());
  useEffect(() => { const i = setInterval(() => setNow(nowFn()), 1000); return () => clearInterval(i); }, [nowFn]);
  return now;
}
// Termen trecut + alegeri lipsă → cere serverului să aplice termenele (alegerile automate), max. o dată la 30 s.
// Serverul folosește ORA LUI; pingerul extern face același lucru când nu e nimeni online.
function useAutoTick(gameweekId, pub, now) {
  const last = useRef(0);
  useEffect(() => {
    if (!pub?.pending) return;
    const late = pub.duels.some((d) => (now >= pub.attackMs && (!d.a.attacked || !d.b.attacked)) || (now >= pub.defenseMs && (!d.a.defended || !d.b.defended)));
    if (late && now - last.current > 30000) { last.current = now; pgTick(gameweekId); }
  }, [now, pub, gameweekId]);
}

export function PoisonGiftScreen({ gameweekId, uid, nowFn = Date.now }) {
  const d = usePoisonData(gameweekId, uid);
  const now = useNow(nowFn);
  useAutoTick(gameweekId, d.pub, now);
  if (d.pub === undefined) return <div style={{ padding: 20, textAlign: "center", color: "rgba(255,255,255,.6)" }}>Se încarcă…</div>;
  return (
    <PoisonGiftExperience
      gameweekId={gameweekId} me={uid} pub={d.pub} view={d.view} matches={d.matches} profiles={d.profiles} cast={d.cast} mpMap={d.mpMap} codeOf={d.codeOf} now={now}
      onAttack={async (gifts, locked) => withText(await pgAttack(gameweekId, gifts, locked))}
      onDefend={async (refused) => withText(await pgDefend(gameweekId, refused))}
    />
  );
}

export function PoisonGiftAdmin({ gameweekId, nowFn = Date.now }) {
  const d = usePoisonData(gameweekId, null);
  const now = useNow(nowFn);
  useAutoTick(gameweekId, d.pub, now);
  if (d.pub === undefined) return <div style={{ padding: 12, color: "rgba(255,255,255,.6)" }}>Se încarcă…</div>;
  return (
    <PoisonGiftAdminPanel
      gameweekId={gameweekId} pub={d.pub} matches={d.matches} profiles={d.profiles} cast={d.cast} mpMap={d.mpMap} codeOf={d.codeOf} now={now} seasonActive={d.seasonActive}
      onSetup={async (mode, a, b) => withText(await pgSetup(gameweekId, mode, a, b))}
      onTick={async () => withText(await pgTick(gameweekId))}
      onExtend={async (a, b) => withText(await pgExtend(gameweekId, a, b))}
      onResolve={async () => withText(await pgResolve(gameweekId))}
    />
  );
}
