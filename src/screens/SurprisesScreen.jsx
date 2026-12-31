import { useEffect, useRef, useState } from "react";
import { getCurrentSeason, getCurrentGameweek } from "../services/predictionsService";
import { getLiveGameweekPoints } from "../services/adminService";
import { getLastKnownMatches } from "../services/matchesStore";
import { getUserPublicProfiles } from "../services/profilesService";
import {
  getWeeklySurprise, getSecretMain, getSecretBonus, getSurpriseResult, getAllSurpriseResults,
  listSeasonSurprises, getSurpriseStatus, MAIN_CATALOG, BONUS_CATALOG, getAllRouletteSpinsStatus,
} from "../services/surprisesService";
import PageHeader from "../components/PageHeader";
import PlayerAvatar from "../components/PlayerAvatar";
import DuelExperience from "../components/DuelExperience";
import DuelMiniCard from "../components/DuelMiniCard";
import TeamDuelExperience from "../components/TeamDuelExperience";
import TeamDuelMiniCard from "../components/TeamDuelMiniCard";
import HalfHalfExperience from "../components/HalfHalfExperience";
import TugOfWarExperience from "../components/TugOfWarExperience";
import TriviaExperience from "../components/TriviaExperience";
import DiceExperience from "../components/DiceExperience";
import BetBuilderScreen from "./BetBuilderScreen";
import HigherLowerScreen from "./HigherLowerScreen";
import BursaScreen from "./BursaScreen";
import { BURSA_TYPE_ID } from "../services/bursaService";
import PusculitaScreen from "./PusculitaScreen";
import RedLightScreen from "./RedLightScreen";
import HideSeekScreen from "./HideSeekScreen";
import { HS_TYPE_ID } from "../services/hideSeekEngine";
import { RED_LIGHT_TYPE_ID } from "../services/redLightEngine";
import { PoisonGiftScreen } from "../components/PoisonGiftScreens";
import { PG_TYPE_ID } from "../services/poisonGiftEngine";
import { PUSCULITA_TYPE_ID } from "../services/pusculitaService";
import SabotajExperience from "../components/SabotajExperience";
import RouletteExperience from "../components/RouletteExperience";
import MysteryBoxExperience from "../components/MysteryBoxExperience";
import PenaltyExperience from "../components/PenaltyExperience";
import SnowballSurprise from "../components/SnowballSurprise";
import { SNOWBALL_TYPE_ID } from "../services/snowballLogic";
import TreasureHuntScreen from "./TreasureHuntScreen";
import SleighRaceScreen from "./SleighRaceScreen";
import { SEASON_THEME } from "../seasonTheme";
import { S5SurpriseCards } from "../components/SeasonS5";
import BridgeScreen from "./BridgeScreen";
import { BRIDGE_TYPE_ID } from "../services/bridgeLogic";
import { XMAS_MICI_TYPE_ID } from "../services/xmasMiciConfig";
import XmasMiciHub from "../components/XmasMiciHub";
import { ARENA_TYPE_ID } from "../services/arenaConfig";
import ArenaSurprise from "../components/ArenaSurprise";
import BattleSurprise from "../components/BattleSurprise";
import { BATTLE_TYPE_ID } from "../services/battleConfig";
import { SHOW_TYPE_ID } from "../services/showConfig";
import RazboiulScreen from "../components/RazboiulScreen";
import { color, font, radius } from "../matchdayTheme";

function catalogLabel(list, id) {
  return list.find((c) => c.id === id)?.label || id;
}

// ── Poartă de afișare pentru orice Surpriză care are nevoie de
// liveScores (Duel 1v1, Duel de Echipe, Half&Half, Sabotaj) — cerut
// explicit: lipsa datelor sau o eroare de citire NU trebuie niciodată
// interpretată ca "0 puncte pentru toată lumea". Randează conținutul
// real DOAR când liveScoresStatus === "ready"; altfel, o stare de
// încărcare sau de eroare clară, fără să atingă deloc componentele de
// Duel sau logica lor de calcul. ──
function LiveScoresGate({ status, children }) {
  if (status === "ready") return children;
  if (status === "error") {
    return <div style={gateStyles.error}>⚠️ Nu am putut încărca scorurile live acum. Reîncearcă în câteva momente (redeschide ecranul).</div>;
  }
  return <div style={gateStyles.loading}>Se încarcă scorurile live…</div>;
}
const gateStyles = {
  loading: { fontSize: 12, color: color.textFaint, fontFamily: font.body, textAlign: "center", padding: "24px 12px" },
  error: { fontSize: 12, color: "#F0555A", fontFamily: font.body, textAlign: "center", padding: "24px 12px", lineHeight: 1.5 },
};

export default function SurprisesScreen({ user, onBack }) {
  const [loading, setLoading] = useState(true);
  const [season, setSeason] = useState(null);
  const [gameweek, setGameweek] = useState(null);
  const [pub, setPub] = useState(null);
  const [secretMain, setSecretMain] = useState(null);
  const [secretBonus, setSecretBonus] = useState(null);
  const [myResult, setMyResult] = useState(null);
  const [profiles, setProfiles] = useState({});
  const [liveScores, setLiveScores] = useState(null); // null = incă neîncărcat; DIFERIT explicit de {} (gol dar valid)
  const [liveScoresStatus, setLiveScoresStatus] = useState("loading"); // loading | ready | error
  const [history, setHistory] = useState([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const historyReqRef = useRef(0);         // răspuns întârziat după închidere → ignorat
  const historyInflightRef = useRef(null); // { seasonId, promise } — fără cereri duplicate

  function toggleHistory() {
    if (historyOpen) {
      historyReqRef.current++;
      setHistoryOpen(false);
      setHistoryLoading(false);
      return;
    }
    setHistoryOpen(true);
    if (!season) return;
    setHistoryLoading(true);
    setHistory([]);
    const reqId = ++historyReqRef.current;
    let inflight = historyInflightRef.current;
    if (!inflight || inflight.seasonId !== season.id) {
      // Proaspăt la fiecare deschidere (statusurile se schimbă când Adminul rezolvă).
      const promise = listSeasonSurprises(season.id);
      inflight = { seasonId: season.id, promise };
      historyInflightRef.current = inflight;
      promise.finally(() => { if (historyInflightRef.current === inflight) historyInflightRef.current = null; }).catch(() => {});
    }
    inflight.promise
      .then((hist) => { if (reqId === historyReqRef.current) setHistory(hist); })
      .catch((err) => { if (reqId === historyReqRef.current) console.error("Eroare la încărcarea istoricului Surprizelor:", err); })
      .finally(() => { if (reqId === historyReqRef.current) setHistoryLoading(false); });
  }
  const [allResults, setAllResults] = useState(null); // null = nu s-a incarcat / nu-i inca vizibil
  const [spinTick, setSpinTick] = useState(0); // forteaza reimprospatarea listei live de rotiri
  // Surpriza Mare și cea Mică pe pagini separate (tab-uri): se încarcă/rulează DOAR cea deschisă
  // (grafică 3D, sunete, citiri). null = alegere automată după ce e dezvăluit.
  // Pop-up-urile Etapei 4 pot cere direct tabul „main” (votul) sau „bonus” (jocul mic).
  const [tab, setTab] = useState(() => { try { const t = sessionStorage.getItem("pl_surprise_tab"); sessionStorage.removeItem("pl_surprise_tab"); return t === "main" || t === "bonus" ? t : null; } catch { return null; } });
  useEffect(() => {
    const f = (e) => { if (e.detail?.tab === "main" || e.detail?.tab === "bonus") setTab(e.detail.tab); };
    window.addEventListener("pl:navigate", f); return () => window.removeEventListener("pl:navigate", f);
  }, []);

  // Numele + avatarele pentru TOȚI din „Toate rezultatele etapei” — unele surprize
  // nu-i listează pe jucători în config, iar atunci apăreau codurile interne (uid).
  useEffect(() => {
    const missing = [...new Set((allResults || []).map((r) => r.uid))].filter((u) => u && !profiles[u]);
    if (!missing.length) return undefined;
    let gone = false;
    getUserPublicProfiles(missing).then((pr) => { if (!gone) setProfiles((cur) => ({ ...cur, ...pr })); }).catch(() => {});
    return () => { gone = true; };
  }, [allResults]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    (async () => {
      setLoading(true);
      setLiveScoresStatus("loading");
      setLiveScores(null);
      const s = await getCurrentSeason();
      setSeason(s);
      if (!s) { setLoading(false); return; }

      const gw = await getCurrentGameweek(s.id);
      setGameweek(gw);

      if (gw) {
        const [p, res] = await Promise.all([getWeeklySurprise(gw.id), getSurpriseResult(gw.id, user.uid)]);
        setPub(p);
        setMyResult(res);

        const [sm, sb] = await Promise.all([getSecretMain(gw.id), getSecretBonus(gw.id)]);
        setSecretMain(sm);
        setSecretBonus(sb);

        // TOATE profilele implicate — nu doar al meu — ca listele de
        // "alte dueluri"/"alte echipe" să poată afișa nickname/avatar
        // pentru oricine. Acoperă atât Duel (pairings) cât și 2v2 (teams
        // + extraDuel), oricare din ele fiind prezent în config.
        if (sm?.config) {
          const uids = new Set();
          (sm.config.pairings || []).forEach((pr) => { uids.add(pr.playerA); uids.add(pr.playerB); });
          (sm.config.groups || []).forEach((g) => { g.teamA.forEach((u) => uids.add(u)); g.teamB.forEach((u) => uids.add(u)); });
          (sm.config.top || []).forEach((u) => uids.add(u));
          (sm.config.bottom || []).forEach((u) => uids.add(u));
          if (sm.config.byePlayer) uids.add(sm.config.byePlayer);
          (sm.config.order || []).forEach((u) => uids.add(u));
          if (uids.size > 0) getUserPublicProfiles([...uids]).then((pr) => setProfiles((cur) => ({ ...cur, ...pr })));
        }

        // Sursă unică (getLiveGameweekPoints) — BUG CRITIC REPARAT aici:
        // înainte citea gameweekLiveScores (colecție publicată manual,
        // deja contaminată cu bonus de poziție și valori negative de la
        // ultimele locuri) — exact cauza "haosului" de punctaje raportat
        // la Duel (1056p, -100p etc.). Acum: STRICT meciuri FINAL, aceeași
        // cifră ca în Clasament → Etapă, niciodată negativă.
        //
        // BUG P0 REPARAT ACUM (audit performanță): cererea de mai jos nu
        // avea NICIUN .catch() — dacă eșua (eroare tranzitorie Firebase),
        // liveScores rămânea la valoarea inițială pentru totdeauna (până
        // la un refresh), iar UI-ul o interpreta drept "0 puncte pentru
        // toată lumea", nu drept "eroare/încă nu știm". Exact simptomul
        // raportat la Duel de Echipe. Acum: stare explicită de
        // loading/error, separată de valoarea 0 reală — vezi
        // liveScoresStatus, verificat mai jos în randare (gate-ul
        // LiveScoresGate) înainte să ajungă la orice componentă de Duel.
        // FAZA 4 — punctele LIVE (calcul complet: ~18 + 36 × meciuri Final)
        // sunt afișate DOAR de Duel 1v1 / Extrem / Rivali, Duel pe echipe,
        // Half & Half și Sabotaj, și DOAR după dezvăluirea Surprizei
        // Principale (blocurile lor sunt în ramura mainRevealed). Pentru
        // Trivia, Mai Mare/Mai Mic, Zaruri, Bet Builder sau înainte de
        // dezvăluire, calculul era citit și aruncat. Aceeași funcție,
        // aceleași date, rulată doar când chiar se afișează.
        const LIVE_SCORE_TYPES = ["duel-random", "duel-extreme", "duel-rivali", "team-duel-random", "half-random", "half-topbottom", "sabotaj", BATTLE_TYPE_ID];
        if (p?.mainRevealed && LIVE_SCORE_TYPES.includes(sm?.type)) getLiveGameweekPoints(gw.id, getLastKnownMatches(gw.id))
          .then(({ pointsByUid }) => { setLiveScores(pointsByUid); setLiveScoresStatus("ready"); })
          .catch((err) => {
            console.error("Eroare la încărcarea scorurilor live pentru Surprize (gameweekId=" + gw.id + "):", err);
            setLiveScoresStatus("error");
            // liveScores rămâne exact ce era (null la primul eșec, sau
            // ultima valoare bună dacă vreodată se re-declanșează acest
            // efect cu date deja încărcate anterior) — NICIODATĂ suprascris
            // cu 0 sau cu un obiect gol doar pentru că a eșuat cererea.
          });

        // Rezultatele TUTUROR — vizibile abia după primul Resolve (regula
        // Firestore respinge interogarea altfel, nu doar o ascunde în UI).
        if (p?.mainResolved || p?.bonusResolved) {
          getAllSurpriseResults(gw.id).then(setAllResults).catch(() => setAllResults(null));
        }
      }

      // FAZA 4 — istoricul sezonului se încarcă doar la deschiderea secțiunii.
      setLoading(false);
    })();
  }, [user.uid]);

  const status = getSurpriseStatus(pub);
  const myPairing = secretMain?.config?.pairings?.find((p) => p.playerA === user.uid || p.playerB === user.uid);
  const isMyBye = secretMain?.config?.byePlayer === user.uid;
  const myOpponent = myPairing ? (myPairing.playerA === user.uid ? myPairing.playerB : myPairing.playerA) : null;
  const otherPairings = (secretMain?.config?.pairings || []).filter((p) => p.playerA !== user.uid && p.playerB !== user.uid);

  // ── Duel de Echipe — grupuri de mărime variabilă (2, 3 sau 4 pe
  // parte), formate cu regula "mereu partea cea mai mică". Fallback la
  // Duel 1v1/Bye DOAR dacă sunt sub 4 useri activi total (rar). ──
  const myGroupEntry = secretMain?.config?.groups?.find((g) => g.teamA.includes(user.uid) || g.teamB.includes(user.uid));
  const myTeamGroup = myGroupEntry ? (myGroupEntry.teamA.includes(user.uid) ? myGroupEntry.teamA : myGroupEntry.teamB) : null;
  const opponentTeamGroup = myGroupEntry ? (myGroupEntry.teamA.includes(user.uid) ? myGroupEntry.teamB : myGroupEntry.teamA) : null;
  const otherGroups = (secretMain?.config?.groups || []).filter((g) => g !== myGroupEntry);
  const isFallbackToDuel = !!secretMain?.config?.fallbackToDuel;
  const fallbackPairing = secretMain?.config?.pairings?.find((p) => p.playerA === user.uid || p.playerB === user.uid);
  const isFallbackBye = secretMain?.config?.byePlayer === user.uid;
  const fallbackOpponent = fallbackPairing ? (fallbackPairing.playerA === user.uid ? fallbackPairing.playerB : fallbackPairing.playerA) : null;

  const resultsByUid = {};
  (allResults || []).forEach((r) => { resultsByUid[r.uid] = r; });

  const deadlinePassed = gameweek?.status === "completed";

  // Panou de transparență — TOȚI jucătorii implicați, cu Main+Bonus, sortați
  // descrescător. Cerut explicit: "cine și ce a luat, să nu existe îndoieli".
  const allInvolvedUids = new Set([
    ...(secretMain?.config?.pairings || []).flatMap((p) => [p.playerA, p.playerB]),
    ...(secretMain?.config?.groups || []).flatMap((g) => [...g.teamA, ...g.teamB]),
    ...(secretMain?.config?.top || []),
    ...(secretMain?.config?.bottom || []),
    ...(secretMain?.config?.byePlayer ? [secretMain.config.byePlayer] : []),
    ...(secretMain?.config?.order || []),
    ...(allResults || []).map((r) => r.uid),
  ]);
  const resultsTable = [...allInvolvedUids].map((uid) => ({
    uid,
    mainPoints: resultsByUid[uid]?.mainPoints,
    bonusPoints: resultsByUid[uid]?.bonusPoints,
  })).sort((a, b) => ((b.mainPoints || 0) + (b.bonusPoints || 0)) - ((a.mainPoints || 0) + (a.bonusPoints || 0)));

  return (
    <div style={s.page}>
      <div style={s.wrap}>
        <PageHeader title="🎭 Surprizele Săptămânii" onBack={onBack} />
        {SEASON_THEME === "s5" && <S5SurpriseCards nickname={profiles?.[user?.uid]?.nickname || user?.displayName} />}

        {loading && <div style={s.hint}>Se încarcă…</div>}

        {!loading && !gameweek && <div style={s.hint}>Nu există etapă activă acum.</div>}

        {!loading && gameweek && (
          <div style={s.currentSection}>
            <div style={s.currentLabel}>{gameweek.title || `Etapa ${gameweek.number}`}</div>

            {(() => {
              const active = tab || (pub?.mainRevealed || !pub?.bonusRevealed ? "main" : "bonus");
              const Btn = ({ id, label, open }) => (
                <button type="button" onClick={() => setTab(id)}
                  style={{ ...s.tabBtn, ...(active === id ? s.tabBtnOn : {}) }}>
                  <span>{label}</span><span style={s.tabSub}>{open ? (id === "main" ? "max 200p" : "max 100p") : "🔒 secretă"}</span>
                </button>
              );
              return (
                <div style={s.tabBar}>
                  <Btn id="main" label="🏆 Surpriza Mare" open={!!pub?.mainRevealed} />
                  <Btn id="bonus" label="🎁 Surpriza Mică" open={!!pub?.bonusRevealed} />
                </div>
              );
            })()}

            {/* ── MAIN ── */}
            {(tab || (pub?.mainRevealed || !pub?.bonusRevealed ? "main" : "bonus")) === "main" && (
            <div style={s.block}>
              <div style={s.blockHead}>🏆 SURPRIZA PRINCIPALĂ</div>
              {!pub?.mainRevealed ? (
                <div style={s.lockedCard}>🔒 <span>Încă secretă</span></div>
              ) : (
                <>
                  <div style={s.revealedTypeLabel}>{catalogLabel(MAIN_CATALOG, secretMain?.type)}</div>
                  {secretMain?.config?.usedRandomFallback && (
                    <div style={s.fallbackNote}>Fără etapă anterioară finalizată încă — perechile sunt aleatorii de data asta.</div>
                  )}
                  {secretMain?.type === BATTLE_TYPE_ID && (
                    <BattleSurprise gameweekId={gameweek.id} config={secretMain?.config} uid={user.uid}
                      liveScores={liveScores} resolved={!!pub?.mainResolved} myResult={myResult} />
                  )}
                  {(secretMain?.type === "duel-random" || secretMain?.type === "duel-extreme" || secretMain?.type === "duel-rivali") && (
                    <LiveScoresGate status={liveScoresStatus}>
                      <DuelExperience
                        myUid={user.uid}
                        opponentUid={myOpponent}
                        isBye={isMyBye}
                        profiles={profiles}
                        liveScores={liveScores}
                        resolved={!!pub?.mainResolved}
                        myPoints={myResult?.mainPoints}
                        duelTheme={secretMain?.duelTheme || null}
                      />

                      {otherPairings.length > 0 && (
                        <details style={s.otherDuelsSection}>
                          <summary style={s.otherDuelsSummary}>Celelalte dueluri ▾</summary>
                          <div style={{ ...s.otherDuelsList, marginTop: 10 }}>
                            {otherPairings.map((pr) => (
                              <DuelMiniCard
                                key={`${pr.playerA}_${pr.playerB}`}
                                playerA={pr.playerA}
                                playerB={pr.playerB}
                                profiles={profiles}
                                liveScores={liveScores}
                                resolved={!!pub?.mainResolved}
                                results={resultsByUid}
                                duelTheme={secretMain?.duelTheme || null}
                              />
                            ))}
                          </div>
                        </details>
                      )}
                    </LiveScoresGate>
                  )}

                  {secretMain?.type === "team-duel-random" && (
                    <LiveScoresGate status={liveScoresStatus}>
                      <TeamDuelExperience
                        myUid={user.uid}
                        myTeam={myTeamGroup}
                        opponentTeam={opponentTeamGroup}
                        isFallbackDuel={isFallbackToDuel && !isFallbackBye && !!fallbackPairing}
                        fallbackOpponent={fallbackOpponent}
                        isFallbackBye={isFallbackToDuel && isFallbackBye}
                        profiles={profiles}
                        liveScores={liveScores}
                        resolved={!!pub?.mainResolved}
                        myPoints={myResult?.mainPoints}
                        duelTheme={secretMain?.duelTheme || null}
                      />

                      {otherGroups.length > 0 && (
                        <details style={s.otherDuelsSection}>
                          <summary style={s.otherDuelsSummary}>Celelalte echipe ▾</summary>
                          <div style={{ ...s.otherDuelsList, marginTop: 10 }}>
                            {otherGroups.map((g) => (
                              <TeamDuelMiniCard
                                key={`${g.teamA.join("_")}_${g.teamB.join("_")}`}
                                teamA={g.teamA}
                                teamB={g.teamB}
                                profiles={profiles}
                                liveScores={liveScores}
                                resolved={!!pub?.mainResolved}
                                results={resultsByUid}
                                duelTheme={secretMain?.duelTheme || null}
                              />
                            ))}
                          </div>
                        </details>
                      )}
                    </LiveScoresGate>
                  )}

                  {(secretMain?.type === "half-random" || secretMain?.type === "half-topbottom") && (
                    <LiveScoresGate status={liveScoresStatus}>
                      {secretMain?.duelTheme === "tug" ? (
                        // 🪢 Tema Squid Game „Trasul de frânghie” — doar grafică; taberele, formula și punctajul sunt identice.
                        <TugOfWarExperience
                          myUid={user.uid}
                          top={secretMain?.config?.top || []}
                          bottom={secretMain?.config?.bottom || []}
                          isTopVariant={secretMain?.type === "half-topbottom"}
                          profiles={profiles}
                          liveScores={liveScores}
                          resolved={!!pub?.mainResolved}
                          myPoints={myResult?.mainPoints}
                          gameweekId={gameweek.id}
                        />
                      ) : (
                        <HalfHalfExperience
                          myUid={user.uid}
                          top={secretMain?.config?.top || []}
                          bottom={secretMain?.config?.bottom || []}
                          isTopVariant={secretMain?.type === "half-topbottom"}
                          profiles={profiles}
                          liveScores={liveScores}
                          resolved={!!pub?.mainResolved}
                          myPoints={myResult?.mainPoints}
                        />
                      )}
                    </LiveScoresGate>
                  )}

                  {secretMain?.type === "trivia" && (
                    <TriviaExperience
                      gameweekId={gameweek.id}
                      myUid={user.uid}
                      opponentUid={myOpponent}
                      isBye={isMyBye}
                      questions={secretMain?.config?.questions || []}
                      profiles={profiles}
                      resolved={!!pub?.mainResolved}
                      myPoints={myResult?.mainPoints}
                      myMatchScore={myResult?.mainMatchScore}
                      opponentMatchScore={myResult?.mainOpponentMatchScore}
                      deadlinePassed={deadlinePassed}
                      triviaLocked={!!pub?.triviaLocked}
                    />
                  )}

                  {secretMain?.type === "zaruri" && (
                    <DiceExperience
                      gameweekId={gameweek.id}
                      myUid={user.uid}
                      opponentUid={myOpponent}
                      isBye={isMyBye}
                      questions={secretMain?.config?.questions || []}
                      profiles={profiles}
                      resolved={!!pub?.mainResolved}
                      myPoints={myResult?.mainPoints}
                      myMatchScore={myResult?.mainMatchScore}
                      opponentMatchScore={myResult?.mainOpponentMatchScore}
                      deadlinePassed={deadlinePassed}
                    />
                  )}

                  {secretMain?.type === "betBuilder" && (
                    <BetBuilderScreen user={user} gameweekId={gameweek.id} embedded />
                  )}

                  {secretMain?.type === "higherLower" && (
                    <HigherLowerScreen gameweekId={gameweek.id} uid={user.uid} embedded />
                  )}

                  {secretMain?.type === BURSA_TYPE_ID && (
                    <BursaScreen gameweekId={gameweek.id} uid={user.uid} />
                  )}

                  {secretMain?.type === PUSCULITA_TYPE_ID && (
                    <PusculitaScreen gameweekId={gameweek.id} uid={user.uid} />
                  )}

                  {secretMain?.type === RED_LIGHT_TYPE_ID && (
                    <RedLightScreen gameweekId={gameweek.id} uid={user.uid} />
                  )}

                  {secretMain?.type === PG_TYPE_ID && (
                    <PoisonGiftScreen gameweekId={gameweek.id} uid={user.uid} />
                  )}

                  {/* 📺 Războiul Sărbătorilor (Etapa 4) */}
                  {secretMain?.type === SHOW_TYPE_ID && (
                    <RazboiulScreen gameweekId={gameweek.id} uid={user.uid} profiles={profiles} resolved={!!pub?.mainResolved} myResult={myResult} />
                  )}

                  {secretMain?.type === "sabotaj" && (
                    <LiveScoresGate status={liveScoresStatus}>
                      <SabotajExperience
                        gameweekId={gameweek.id}
                        myUid={user.uid}
                        order={secretMain?.config?.order || []}
                        profiles={profiles}
                        liveScores={liveScores}
                        sabotajRevealed={!!pub?.sabotajRevealed}
                        resolved={!!pub?.mainResolved}
                        myResult={myResult}
                      />
                    </LiveScoresGate>
                  )}
                </>
              )}
            </div>
            )}

            {/* ── BONUS ── */}
            {(tab || (pub?.mainRevealed || !pub?.bonusRevealed ? "main" : "bonus")) === "bonus" && (
            <div style={s.block}>
              <div style={s.blockHead}>🎁 BONUSUL SĂPTĂMÂNII</div>
              {!pub?.bonusRevealed ? (
                <div style={s.lockedCard}>🔒 <span>Încă secret</span></div>
              ) : (
                <>
                  <div style={s.revealedTypeLabel}>{catalogLabel(BONUS_CATALOG, secretBonus?.type)}</div>
                  {secretBonus?.type === "roulette" && (
                    <>
                      <RouletteExperience
                        gameweekId={gameweek.id}
                        uid={user.uid}
                        deadlinePassed={deadlinePassed}
                        onResolvedChange={() => {
                          getSurpriseResult(gameweek.id, user.uid).then(setMyResult);
                          setSpinTick((t) => t + 1);
                        }}
                      />
                      <RouletteLiveList gameweekId={gameweek.id} profiles={profiles} myUid={user.uid} refreshKey={spinTick} />
                    </>
                  )}

                  {secretBonus?.type === "mystery-box" && (
                    <MysteryBoxExperience
                      gameweekId={gameweek.id}
                      uid={user.uid}
                      allBoxesRevealed={!!pub?.mysteryBoxAllRevealed}
                      resolved={!!pub?.bonusResolved}
                      myResult={myResult}
                    />
                  )}

                  {secretBonus?.type === "penalty-pvp" && (
                    <PenaltyExperience
                      gameweekId={gameweek.id}
                      uid={user.uid}
                      resolved={!!pub?.bonusResolved}
                      myResult={myResult}
                      results={resultsByUid}
                    />
                  )}

                  {/* ❄️ Bătaia cu bulgări (Sezonul 4) */}
                  {secretBonus?.type === SNOWBALL_TYPE_ID && (
                    <SnowballSurprise gameweekId={gameweek.id} uid={user.uid} resolved={!!pub?.bonusResolved} myResult={myResult} />
                  )}

                  {/* 🎄 Jocurile de sărbători (Etapa 4) */}
                  {secretBonus?.type === XMAS_MICI_TYPE_ID && (
                    <XmasMiciHub gameweekId={gameweek.id} uid={user.uid} resolved={!!pub?.bonusResolved} myResult={myResult} />
                  )}

                  {/* ⚔️ Arena din Meereen (Sezonul 5) */}
                  {secretBonus?.type === ARENA_TYPE_ID && (
                    <ArenaSurprise gameweekId={gameweek.id} uid={user.uid} resolved={!!pub?.bonusResolved} myResult={myResult} />
                  )}

                  {/* 🌉 Podul de Sticlă */}
                  {secretBonus?.type === BRIDGE_TYPE_ID && (
                    <BridgeScreen gameweekId={gameweek.id} uid={user.uid} />
                  )}

                  {/* 🚪 Ascunselea */}
                  {secretBonus?.type === HS_TYPE_ID && (
                    <HideSeekScreen gameweekId={gameweek.id} uid={user.uid} />
                  )}

                  {/* Comoara Blestemată — montat doar când tipul e "treasure-hunt" (încă NU e în BONUS_CATALOG). */}
                  {/* Sezonul 4: aceeași Comoară (aceeași mecanică și aceleași date), îmbrăcată ca „Cursa Săniilor”. */}
                  {secretBonus?.type === "treasure-hunt" && SEASON_THEME === "s4" && (
                    <SleighRaceScreen user={user} gameweekId={gameweek.id} embedded resolved={!!pub?.bonusResolved} myResult={myResult} />
                  )}
                  {secretBonus?.type === "treasure-hunt" && SEASON_THEME !== "s4" && (
                    <TreasureHuntScreen
                      user={user}
                      gameweekId={gameweek.id}
                      embedded
                      resolved={!!pub?.bonusResolved}
                      myResult={myResult}
                    />
                  )}
                </>
              )}
            </div>
            )}

            {/* ── Transparență totală — cine ce a luat, fără îndoieli ── */}
            {(pub?.mainResolved || pub?.bonusResolved) && resultsTable.length > 0 && (
              <div style={s.block}>
                <div style={s.blockHead}>📋 Toate rezultatele etapei</div>
                <div style={s.resultsTable}>
                  {resultsTable.map((r) => {
                    const total = (r.mainPoints || 0) + (r.bonusPoints || 0);
                    return (
                      <div key={r.uid} style={{ ...s.resultRow, ...(r.uid === user.uid ? s.resultRowMe : {}) }}>
                        <PlayerAvatar avatarId={profiles[r.uid]?.avatarId} nickname={profiles[r.uid]?.nickname} size={26} />
                        <span style={s.resultName}>{profiles[r.uid]?.nickname || r.uid}{r.uid === user.uid ? " (tu)" : ""}</span>
                        <span style={s.resultMain}>{r.mainPoints != null ? `🏆 ${r.mainPoints}p` : "—"}</span>
                        <span style={s.resultBonus}>{r.bonusPoints != null ? `🎁 ${r.bonusPoints}p` : "—"}</span>
                        <span style={s.resultTotal}>{total}p</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        <div style={s.historySection}>
          <button type="button" style={s.historyToggle} onClick={toggleHistory}>
            <span style={{ ...s.historyLabel, marginBottom: 0 }}>📚 SEZONUL SURPRIZELOR</span>
            <span style={{ ...s.historyLabel, marginBottom: 0 }}>{historyOpen ? "▲" : "▼"}</span>
          </button>
          {historyOpen && historyLoading && <div style={s.hint}>Se încarcă…</div>}
          {historyOpen && !historyLoading && history.length === 0 && !loading && <div style={s.hint}>Niciun sezon activ.</div>}
          {historyOpen && history.map((h) => (
            <div key={h.gameweek.id} style={s.historyRow}>
              <div style={s.historyTitle}>{h.gameweek.title || `Etapa ${h.gameweek.number}`}</div>
              <div style={s.historyLine}>
                🏆 {h.public?.mainRevealed ? "" : "?"}
                <span style={s.historyStatusTag}>
                  {h.status === "locked" ? "🔒 BLOCATĂ" : h.status === "active" ? "⚡ ACTIVĂ" : "✅ REZOLVATĂ"}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Lista LIVE cu cine a învârtit și ce a păstrat — nu așteaptă Resolve.
// Cerută explicit pentru transparență totală: "să nu existe discuții".
// FĂRĂ polling automat — se încarcă o singură dată la montare, plus
// reîmprospătare PUNCTUALĂ după propria rotire (refreshKey = spinTick,
// incrementat în onResolvedChange, mecanism deja existent, neatins).
// Actualizarea rotirilor ALTOR jucători se vede la următoarea
// montare/redeschidere a ecranului — cerut explicit, nu introducem
// realtime suplimentar doar pentru asta. ──
function RouletteLiveList({ gameweekId, profiles, myUid, refreshKey }) {
  const [rows, setRows] = useState([]);

  useEffect(() => {
    let cancelled = false;
    getAllRouletteSpinsStatus(gameweekId).then((r) => { if (!cancelled) setRows(r); }).catch(() => {});
    return () => { cancelled = true; };
  }, [gameweekId, refreshKey]);

  if (rows.length === 0) return null;

  return (
    <div style={s.rouletteLiveList}>
      <div style={s.rouletteLiveLabel}>Cine a învârtit</div>
      {rows.map((r) => (
        <div key={r.uid} style={{ ...s.rouletteLiveRow, ...(r.uid === myUid ? s.rouletteLiveRowMe : {}) }}>
          <span style={s.rouletteLiveName}>{profiles[r.uid]?.nickname || r.uid}{r.uid === myUid ? " (tu)" : ""}</span>
          {r.status === "not-spun" && <span style={s.rouletteLivePending}>încă n-a învârtit</span>}
          {r.status === "kept-first" && <span style={s.rouletteLiveValue}>{r.value}p</span>}
          {r.status === "final-after-reroll" && <span style={s.rouletteLiveValue}>{r.value}p <span style={s.rouletteLiveTag}>după reroll</span></span>}
        </div>
      ))}
    </div>
  );
}

const s = {
  tabBar: { display: "flex", gap: 8, margin: "4px 0 12px" },
  tabBtn: { flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 2, padding: "10px 6px", borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.12)", background: "rgba(255,255,255,0.03)", color: "#cfd6e4", fontWeight: 800, fontSize: 13.5, cursor: "pointer" },
  tabBtnOn: { border: "1px solid rgba(212,175,55,0.8)", background: "linear-gradient(160deg, rgba(212,175,55,0.22), rgba(212,175,55,0.05))", color: "#fff", boxShadow: "0 0 14px -4px rgba(212,175,55,0.6)" },
  tabSub: { fontSize: 10.5, fontWeight: 700, opacity: 0.7 },
  page: { minHeight: "100vh", background: color.bg, paddingBottom: 96 },
  wrap: { maxWidth: 480, margin: "0 auto", padding: "0 16px 32px" },
  hint: { fontSize: 12.5, color: color.textFaint, fontFamily: font.body, padding: "16px 0", textAlign: "center" },

  currentSection: { marginTop: 8 },
  currentLabel: { fontSize: 11, fontWeight: 800, letterSpacing: "0.05em", color: color.textFaint, fontFamily: font.body, marginBottom: 10, textTransform: "uppercase" },
  block: { marginBottom: 20 },
  blockHead: { fontFamily: font.display, fontSize: 14, fontWeight: 800, color: color.textPrimary, marginBottom: 10 },
  lockedCard: {
    display: "flex", alignItems: "center", gap: 8, justifyContent: "center", padding: "28px 16px",
    background: "rgba(255,255,255,0.03)", border: `1px dashed ${color.border}`, borderRadius: radius.lg,
    color: color.textFaint, fontSize: 13, fontFamily: font.body,
  },
  revealedTypeLabel: { fontSize: 11.5, color: color.goldLight, fontWeight: 700, fontFamily: font.body, marginBottom: 8, textAlign: "center" },
  fallbackNote: { fontSize: 10, color: color.textFaint, fontFamily: font.body, textAlign: "center", marginBottom: 10, fontStyle: "italic" },

  otherDuelsSection: { marginTop: 14 },
  otherDuelsSummary: { cursor: "pointer", listStyle: "none", padding: "12px 14px", borderRadius: 12, border: `1px solid ${color.border}`, background: "rgba(255,255,255,0.03)", fontSize: 12.5, fontWeight: 800, letterSpacing: "0.06em", color: color.textSecondary, textTransform: "uppercase", fontFamily: font.body },
  otherDuelsLabel: { fontSize: 10, fontWeight: 800, letterSpacing: "0.05em", color: color.textFaint, fontFamily: font.body, marginBottom: 8, textTransform: "uppercase" },
  otherDuelsList: { display: "flex", flexDirection: "column", gap: 6 },

  resultsTable: { display: "flex", flexDirection: "column", gap: 6 },
  resultRow: {
    display: "flex", alignItems: "center", gap: 8, padding: "9px 10px",
    background: color.surfaceInset, border: `1px solid ${color.border}`, borderRadius: radius.sm,
  },
  resultRowMe: { border: "1px solid rgba(212,175,55,0.4)", background: "rgba(212,175,55,0.06)" },
  resultName: { flex: 1, fontSize: 11.5, fontWeight: 700, color: color.textPrimary, fontFamily: font.body, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  resultMain: { fontSize: 10.5, color: color.textSecondary, fontFamily: font.body, flexShrink: 0 },
  resultBonus: { fontSize: 10.5, color: color.textSecondary, fontFamily: font.body, flexShrink: 0 },
  resultTotal: { fontSize: 12.5, fontWeight: 800, color: color.goldLight, fontFamily: font.body, flexShrink: 0, minWidth: 40, textAlign: "right" },

  historySection: { marginTop: 26 },
  historyToggle: {
    width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center",
    background: "transparent", border: "none", padding: "0 0 10px", cursor: "pointer",
  },
  historyLabel: { fontSize: 11, fontWeight: 800, letterSpacing: "0.05em", color: color.textFaint, fontFamily: font.body, marginBottom: 10, textTransform: "uppercase" },
  historyRow: {
    background: color.surfaceInset, border: `1px solid ${color.border}`, borderRadius: radius.md,
    padding: "12px 14px", marginBottom: 8,
  },
  historyTitle: { fontSize: 12.5, fontWeight: 700, color: color.textPrimary, fontFamily: font.body, marginBottom: 4 },
  historyLine: { fontSize: 11, color: color.textSecondary, fontFamily: font.body, display: "flex", alignItems: "center", justifyContent: "space-between" },
  historyStatusTag: { fontSize: 10, fontWeight: 700, color: color.textFaint },

  rouletteLiveList: { marginTop: 14, display: "flex", flexDirection: "column", gap: 6 },
  rouletteLiveLabel: { fontSize: 10, fontWeight: 800, letterSpacing: "0.05em", color: color.textFaint, fontFamily: font.body, textTransform: "uppercase", marginBottom: 2 },
  rouletteLiveRow: {
    display: "flex", alignItems: "center", justifyContent: "space-between", padding: "7px 10px",
    background: "rgba(255,255,255,0.03)", border: `1px solid ${color.border}`, borderRadius: radius.sm,
  },
  rouletteLiveRowMe: { border: "1px solid rgba(212,175,55,0.4)", background: "rgba(212,175,55,0.06)" },
  rouletteLiveName: { fontSize: 11.5, fontWeight: 700, color: color.textPrimary, fontFamily: font.body },
  rouletteLivePending: { fontSize: 10.5, color: color.textFaint, fontFamily: font.body, fontStyle: "italic" },
  rouletteLiveValue: { fontSize: 12, fontWeight: 800, color: color.goldLight, fontFamily: font.body },
  rouletteLiveTag: { fontSize: 9, fontWeight: 700, color: color.textFaint, marginLeft: 4 },
};
