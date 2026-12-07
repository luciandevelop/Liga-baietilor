import { useEffect, useState } from "react";
import {
  getMysteryBoxBoard, getAllMysteryBoxPicks, submitMysteryBoxPick, JOKER_EXTRA_SENTINEL,
} from "../services/surprisesService";
import { getUserPublicProfiles } from "../services/profilesService";
import { getMysteryBoxMessage } from "../feedContent/mysteryBoxContent";
import PlayerAvatar from "./PlayerAvatar";
import { color, font, radius } from "../matchdayTheme";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";
import { SquidHall, SquidBox, SquidReveal, SquidConfirm, SQUID_KEYFRAMES, squidPrize, useSquidAudio, SQ } from "./MysteryBoxSquid";
import MysteryBoxXmas, { xmasMessage } from "./MysteryBoxXmas";
import { SEASON_THEME } from "../seasonTheme";

// 🎄 Sezonul 4: fără temă aleasă în Admin, Mystery Box apare automat ca „Sacul lui Moș” (3D).
const DEFAULT_THEME = SEASON_THEME === "s4" ? "xmas" : "classic";

const VALUE_COLOR = { 0: "#5B6270", 20: "#8A6A3A", 30: "#8A6A3A", 40: "#8A6A3A", 50: "#3A6E8A", 75: "#6B3A8A", 100: "#D4AF37" };

// Nivele vizuale pe valoare — calculate din valoarea cutiei, nu din
// numărul lor (funcționează identic la 30 sau 40 de cutii, sau orice
// altă distribuție viitoare). 100 = premiu mare, cu glow auriu; 75 =
// puternic, violet; 50 = valoros, albastru; 40/30/20 = neutru progresiv;
// 0 = clar dezamăgitor, estompat. Fără animații noi — doar
// glow/border/background/text, cerut explicit.
const VALUE_TIER = { 100: "jackpot", 75: "high", 50: "good", 40: "mid", 30: "mid", 20: "mid", 0: "sad" };
const TIER_BOX_STYLE = {
  jackpot: {
    border: "1px solid rgba(212,175,55,0.85)",
    background: "linear-gradient(160deg, rgba(212,175,55,0.24), rgba(212,175,55,0.05))",
    boxShadow: "0 0 16px -3px rgba(212,175,55,0.6)",
  },
  high: {
    border: "1px solid rgba(155,92,219,0.65)",
    background: "linear-gradient(160deg, rgba(155,92,219,0.18), rgba(155,92,219,0.04))",
    boxShadow: "0 0 11px -3px rgba(155,92,219,0.4)",
  },
  good: {
    border: "1px solid rgba(58,110,138,0.6)",
    background: "rgba(58,110,138,0.12)",
  },
  mid: {
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(255,255,255,0.03)",
  },
  sad: {
    border: "1px solid rgba(91,98,112,0.22)",
    background: "rgba(255,255,255,0.015)",
  },
};
const TIER_VALUE_STYLE = {
  jackpot: { fontSize: 13, fontWeight: 900, color: "#F0D060", textShadow: "0 0 6px rgba(240,208,96,0.55)" },
  high: { fontSize: 12, fontWeight: 800, color: "#C79EF0" },
  good: { fontSize: 11.5, fontWeight: 800, color: "#7FB8DE" },
  mid: { fontSize: 11, fontWeight: 700, color: "#B8A278" },
  sad: { fontSize: 10.5, fontWeight: 600, color: "#5B6270" },
};
function tierOf(value) { return VALUE_TIER[value] || "mid"; }
function formatBoxValue(value) { return value === JOKER_EXTRA_SENTINEL ? "🃏✨ Joker Extra" : `${value}p`; }

// Componentă auto-suficientă (ca TriviaExperience/DiceExperience) — nu
// depinde de `profiles` din SurprisesScreen (construit acolo doar pentru
// participanții CUNOSCUȚI dinainte — Duel, Sabotaj etc.). La Mystery Box
// oricine poate alege orice cutie, deci lista de nume necesare nu se
// știe în avans — se ia singură, pe măsură ce apar alegeri noi.
// theme: "squid" = tema Squid Game (doar grafică/sunet). Dacă lipsește, se citește din
// weeklySurprises/{gw}/secret/bonus.bonusTheme (setată de Admin). demoBoard = preview local
// în Admin (fără Firestore): alegerile rămân doar pe ecran.
export default function MysteryBoxExperience({ gameweekId, uid, allBoxesRevealed, resolved, myResult, theme: themeProp, demoBoard, demoSeed }) {
  const [themeLoaded, setThemeLoaded] = useState(null);
  const theme = themeProp || themeLoaded || "classic";
  const isSquid = theme === "squid";
  const isXmas = theme === "xmas";
  const squidAudio = useSquidAudio();
  const [revealIdx, setRevealIdx] = useState(null);
  const [board, setBoard] = useState(null); // array de 30 valori, sau null cât se încarcă
  const [picks, setPicks] = useState([]); // toate alegerile publice
  const [profiles, setProfiles] = useState({});
  const [loading, setLoading] = useState(true);
  const [pendingBox, setPendingBox] = useState(null); // index cutie în curs de confirmare
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [justPickedMessage, setJustPickedMessage] = useState(null); // { value, message } — popup personal

  async function refresh() {
    if (demoBoard) {
      setBoard(demoBoard);
      // demo: alegeri „ale altora” deja făcute, ca să se vadă cum arată jocul în desfășurare
      if (demoSeed) { setPicks((prev) => (prev.length ? prev : demoSeed.picks || [])); setProfiles((prev) => ({ ...(demoSeed.profiles || {}), ...prev })); }
      setLoading(false); return;
    }
    if (!themeProp) getDoc(doc(db, "weeklySurprises", gameweekId, "secret", "bonus")).then((d) => setThemeLoaded(d.exists() && d.data().bonusTheme ? d.data().bonusTheme : DEFAULT_THEME)).catch(() => setThemeLoaded(DEFAULT_THEME));
    const [b, p] = await Promise.all([getMysteryBoxBoard(gameweekId), getAllMysteryBoxPicks(gameweekId)]);
    setBoard(b);
    setPicks(p);
    const uids = [...new Set(p.map((pick) => pick.uid))];
    if (uids.length > 0) {
      const newProfiles = await getUserPublicProfiles(uids);
      setProfiles((prev) => ({ ...prev, ...newProfiles }));
    }
    setLoading(false);
  }

  useEffect(() => { refresh(); }, [gameweekId]);

  if (loading || !board || (!themeProp && !demoBoard && !themeLoaded)) return <div style={s.centerNote}>Se încarcă…</div>;

  const picksByBox = Object.fromEntries(picks.map((p) => [p.boxIndex, p]));
  // Grupate PUBLIC (toate alegerile tuturor, nu doar ale celui care se
  // uită) — necesar ca să se vadă corect pentru TOȚI care cutie a fost
  // rejucată de un jucător, nu doar pentru el însuși. Sursa e tot
  // `picks` (deja public, din Firestore), doar reorganizată per uid.
  const picksByUid = {};
  for (const p of picks) {
    if (!picksByUid[p.uid]) picksByUid[p.uid] = [];
    picksByUid[p.uid].push(p);
  }
  const myPicks = picks.filter((p) => p.uid === uid).sort((a, b) => a.pickNumber - b.pickNumber);
  const myPickCount = myPicks.length;
  const myFinalPick = myPicks[myPicks.length - 1];
  const canPickMore = myPickCount < 2;

  // Distribuția — calculată STRICT din `board` (configurația reală,
  // înghețată per etapă — 30, 40 sau orice alt total viitor) și din
  // `picksByBox` (cutiile deja alese). Niciun număr hardcodat separat —
  // dacă distribuția din MYSTERY_BOX_VALUES se schimbă vreodată, panoul
  // se recalculează singur, corect, fără nicio altă atingere de cod.
  const totalCounts = {};
  const remainingCounts = {};
  board.forEach((v, idx) => {
    totalCounts[v] = (totalCounts[v] || 0) + 1;
    if (!picksByBox[idx]) remainingCounts[v] = (remainingCounts[v] || 0) + 1;
  });
  // Cheile pot fi valori numerice SAU sentinela specială JOKER_EXTRA —
  // NU convertim totul la Number (asta producea NaN pentru cheia
  // "JOKER_EXTRA"). Valorile numerice rămân sortate descrescător ca
  // înainte; sentinela e păstrată ca string, afișată separat mai jos.
  const distributionValues = Object.keys(totalCounts)
    .map((k) => (k === JOKER_EXTRA_SENTINEL ? k : Number(k)))
    .sort((a, b) => {
      if (a === JOKER_EXTRA_SENTINEL) return -1;
      if (b === JOKER_EXTRA_SENTINEL) return 1;
      return b - a;
    });

  async function handleConfirmPick() {
    if (pendingBox === null) return;
    setSubmitting(true);
    setError("");
    try {
      if (demoBoard) {
        setPicks((prev) => [...prev, { boxIndex: pendingBox, uid, pickNumber: prev.filter((x) => x.uid === uid).length + 1 }]);
        setProfiles((prev) => ({ ...prev, [uid]: prev[uid] || { nickname: "Tu" } }));
      } else {
        await submitMysteryBoxPick(gameweekId, uid, pendingBox);
      }
      const value = board[pendingBox];
      if (isSquid || isXmas) setRevealIdx(pendingBox);
      setJustPickedMessage({ value, message: isXmas ? xmasMessage(value, JOKER_EXTRA_SENTINEL) : getMysteryBoxMessage(value) });
      setPendingBox(null);
      if (!demoBoard) await refresh();
    } catch (err) {
      console.error("Eroare la alegerea cutiei:", err);
      setError(err.message || "Eroare — încearcă din nou.");
    } finally {
      setSubmitting(false);
    }
  }

  // ══ 🎄 SACUL LUI MOȘ (Sezonul 4) — aceeași logică, aceleași reguli; lumea 3D de Crăciun ══
  if (isXmas) {
    return (
      <MysteryBoxXmas
        board={board} picks={picks} profiles={profiles} uid={uid} resolved={resolved} allBoxesRevealed={allBoxesRevealed}
        jokerSentinel={JOKER_EXTRA_SENTINEL} formatBoxValue={formatBoxValue}
        distributionValues={distributionValues} totalCounts={totalCounts} remainingCounts={remainingCounts}
        pendingBox={pendingBox} onSelect={(i) => setPendingBox(i)} onCancel={() => setPendingBox(null)}
        onConfirm={handleConfirmPick} submitting={submitting}
        reveal={justPickedMessage && revealIdx !== null ? { idx: revealIdx, value: justPickedMessage.value, message: justPickedMessage.message } : null}
        onRevealClose={() => { setJustPickedMessage(null); setRevealIdx(null); }}
        error={error} myResult={myResult}
      />
    );
  }

  // ══ 🦑 TEMA SQUID GAME — aceeași logică, aceleași reguli; doar altă îmbrăcăminte ══
  if (isSquid) {
    const firstVal = myPickCount === 1 ? board[myPicks[0].boxIndex] : null;
    return (
      <div style={s.wrap}>
        <style>{SQUID_KEYFRAMES}</style>
        <SquidHall soundOn={squidAudio.on} onToggleSound={squidAudio.toggle} />
        <div style={{ ...s.subheader, color: "#cdbfc8" }}>
          {resolved
            ? "Jocul s-a încheiat — toate cutiile au fost deschise."
            : myPickCount === 0
              ? "Alege o cutie neagră. O poți arunca o singură dată (rămâne sigilată pe numele tău), dar a doua e definitivă."
              : myPickCount === 1
                ? `Cutia ${String(myPicks[0].boxIndex + 1).padStart(3, "0")} ți-a adus ${formatBoxValue(firstVal)}. O păstrezi (nu mai apeși nimic) sau o arunci și alegi alta — definitiv.`
                : "Ți-ai folosit ambele alegeri. Gardienii păzesc restul cutiilor."}
        </div>

        <div style={{ ...s.distroPanel, background: "rgba(255,45,122,.05)", border: `1px solid ${SQ.pinkSoft}` }}>
          <div style={{ ...s.distroTitle, color: SQ.pink }}>CE SE AFLĂ ÎN CUTII</div>
          <div style={s.distroGrid}>
            {distributionValues.map((v) => {
              const pz = squidPrize(v, JOKER_EXTRA_SENTINEL);
              return (
                <div key={v} style={{ ...s.distroChip, border: "1px solid rgba(255,255,255,.08)", background: "rgba(0,0,0,.35)" }}>
                  <span style={{ fontSize: 14 }}>{pz.icon === "card" ? "🃏" : pz.icon}</span>
                  <span style={{ ...s.distroValue, color: pz.col, fontSize: 11.5, fontWeight: 800 }}>{formatBoxValue(v)}</span>
                  <span style={s.distroCount}>×{totalCounts[v]} · {remainingCounts[v] || 0} rămase</span>
                </div>
              );
            })}
          </div>
        </div>

        <div style={s.grid}>
          {board.map((value, idx) => {
            const pick = picksByBox[idx];
            const isMine = pick?.uid === uid;
            const isClickable = !resolved && canPickMore && !pick;
            const showValue = !!pick || (allBoxesRevealed && !pick);
            const ownerPicks = pick ? (picksByUid[pick.uid] || []) : [];
            const wasRerolled = !!pick && pick.pickNumber === 1 && ownerPicks.length > 1;
            const isFinalPick = !!pick && pick.pickNumber === 2;
            return (
              <SquidBox key={idx} idx={idx} state={showValue ? "opened" : "closed"} prize={squidPrize(value, JOKER_EXTRA_SENTINEL)}
                label={formatBoxValue(value)} ownerName={pick ? (profiles[pick.uid]?.nickname || "…") : null}
                mine={!!pick && isMine} refused={wasRerolled} finalPick={isFinalPick}
                clickable={isClickable} onClick={() => isClickable && setPendingBox(idx)} />
            );
          })}
        </div>

        {error && <div style={s.errorText}>{error}</div>}

        {resolved && myResult?.bonusPoints != null && (
          <div style={{ ...s.finalResultCard, background: "rgba(255,45,122,.08)", border: `1px solid ${SQ.pinkSoft}` }}>
            <div style={s.finalResultLabel}>REZULTATUL TĂU</div>
            <div style={{ ...s.finalResultValue, color: SQ.gold }}>{myResult.bonusPoints}p</div>
          </div>
        )}

        {pendingBox !== null && (
          <SquidConfirm idx={pendingBox} rerollFrom={myPickCount === 1 ? formatBoxValue(firstVal) : null} submitting={submitting}
            onCancel={() => setPendingBox(null)} onConfirm={handleConfirmPick} />
        )}

        {justPickedMessage && revealIdx !== null && (
          <SquidReveal idx={revealIdx} prize={squidPrize(justPickedMessage.value, JOKER_EXTRA_SENTINEL)} message={justPickedMessage.message}
            big={justPickedMessage.value === JOKER_EXTRA_SENTINEL || justPickedMessage.value >= 75} audio={squidAudio.audio}
            value={typeof justPickedMessage.value === "number" ? justPickedMessage.value : undefined}
            onClose={() => { setJustPickedMessage(null); setRevealIdx(null); }} />
        )}
      </div>
    );
  }

  return (
    <div style={s.wrap}>
      <style>{`
        @keyframes boxPop { 0% { transform: scale(0.85); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
        @keyframes boxWiggle { 0%,100% { transform: rotate(0deg); } 25% { transform: rotate(-4deg); } 75% { transform: rotate(4deg); } }
      `}</style>

      <div style={s.header}>🎁 MYSTERY BOX</div>
      <div style={s.subheader}>
        {resolved
          ? "Etapa s-a încheiat — toate cutiile au fost dezvăluite."
          : myPickCount === 0
            ? "Alege o cutie. O poți schimba o singură dată, dar cutia veche rămâne pe numele tău."
            : myPickCount === 1
              ? `Ai luat ${board[myPicks[0].boxIndex]}p din cutia ${myPicks[0].boxIndex + 1}. Poți încerca din nou (risc — o pierzi definitiv) sau te oprești aici.`
              : "Ai folosit ambele alegeri — aștepți restul grupului."}
      </div>

      {myPickCount === 1 && !resolved && (
        <div style={s.decideBar}>
          <div style={s.decideValue}>
            Ai <b style={{ color: VALUE_COLOR[board[myPicks[0].boxIndex]] || "#fff" }}>{board[myPicks[0].boxIndex]}p</b> — o păstrezi sau riști alta?
          </div>
          <div style={s.decideBtnRow}>
            <span style={s.keepNote}>Pentru păstrat, nu mai apăsa nimic — alege altă cutie doar dacă vrei să riști.</span>
          </div>
        </div>
      )}

      <div style={s.distroPanel}>
        <div style={s.distroTitle}>DISTRIBUȚIA CUTIILOR</div>
        <div style={s.distroGrid}>
          {distributionValues.map((v) => {
            const tier = tierOf(v);
            return (
              <div key={v} style={{ ...s.distroChip, ...TIER_BOX_STYLE[tier] }}>
                <span style={{ ...s.distroValue, ...TIER_VALUE_STYLE[tier] }}>{formatBoxValue(v)}</span>
                <span style={s.distroCount}>×{totalCounts[v]} inițial · {remainingCounts[v] || 0} rămase</span>
              </div>
            );
          })}
        </div>
      </div>

      <div style={s.grid}>
        {board.map((value, idx) => {
          const pick = picksByBox[idx];
          const isMine = pick?.uid === uid;
          const isClickable = !resolved && canPickMore && !pick;
          const showValue = !!pick || (allBoxesRevealed && !pick);
          const tier = tierOf(value);
          // Public, pentru ORICINE se uită — nu doar pentru proprietar:
          // o cutie e "rejucată" dacă e prima alegere a lui `pick.uid`
          // ȘI acel jucător are și o a doua. A doua alegere (pickNumber
          // 2) e mereu cea finală, la fel de vizibil pentru toți.
          const ownerPicks = pick ? (picksByUid[pick.uid] || []) : [];
          const wasRerolled = !!pick && pick.pickNumber === 1 && ownerPicks.length > 1;
          const isFinalPick = !!pick && pick.pickNumber === 2;

          return (
            <button
              key={idx}
              type="button"
              disabled={!isClickable}
              onClick={() => isClickable && setPendingBox(idx)}
              style={{
                ...s.box,
                // Codificarea vizuală pe valoare se aplică ORICÂND cutia
                // e vizibilă — aleasă SAU dezvăluită de Admin la final —
                // exact aceeași, ca să fie clar "ce a rămas pe masă".
                ...(showValue ? TIER_BOX_STYLE[tier] : {}),
                ...(pick && isMine ? s.boxMineRing : {}),
                ...(wasRerolled ? s.boxRefused : {}),
                ...(!isClickable ? { cursor: "default" } : {}),
                ...(isClickable ? { animation: "boxWiggle 2.2s ease-in-out infinite" } : {}),
              }}
            >
              <span style={s.boxNum}>{idx + 1}</span>
              {pick ? (
                <>
                  <PlayerAvatar avatarId={profiles[pick.uid]?.avatarId} nickname={profiles[pick.uid]?.nickname} size={26} />
                  <span style={s.boxName}>{profiles[pick.uid]?.nickname || pick.uid}</span>
                  <span style={{ ...s.boxValue, ...TIER_VALUE_STYLE[tier], ...(wasRerolled ? { color: "#8A6A6A", ...s.boxValueRefused } : {}) }}>{formatBoxValue(value)}</span>
                  {wasRerolled && <span style={s.refusedTag}>rejucată</span>}
                  {isFinalPick && <span style={s.finalTag}>finală</span>}
                </>
              ) : showValue ? (
                <span style={{ ...s.boxValue, ...TIER_VALUE_STYLE[tier], opacity: 0.75 }}>{formatBoxValue(value)}</span>
              ) : (
                <span style={s.boxMystery}>🎁</span>
              )}
            </button>
          );
        })}
      </div>

      {error && <div style={s.errorText}>{error}</div>}

      {resolved && myResult?.bonusPoints != null && (
        <div style={s.finalResultCard}>
          <div style={s.finalResultLabel}>REZULTATUL TĂU</div>
          <div style={{ ...s.finalResultValue, color: VALUE_COLOR[myResult.bonusPoints] || "#fff" }}>{myResult.bonusPoints}p</div>
        </div>
      )}

      {pendingBox !== null && (
        <div style={s.modalOverlay} onClick={() => !submitting && setPendingBox(null)}>
          <div style={s.modalCard} onClick={(e) => e.stopPropagation()}>
            <div style={s.modalIcon}>🎁</div>
            <div style={s.modalText}>
              {myPickCount === 0
                ? `Alegi cutia ${pendingBox + 1}?`
                : `Riști cutia ${pendingBox + 1} — pierzi definitiv cele ${board[myPicks[0].boxIndex]}p pe care le aveai?`}
            </div>
            <div style={s.modalWarn}>Alegerea e definitivă. Nu se poate anula.</div>
            <div style={s.modalBtnRow}>
              <button type="button" style={s.modalCancelBtn} disabled={submitting} onClick={() => setPendingBox(null)}>Anulează</button>
              <button type="button" style={s.modalConfirmBtn} disabled={submitting} onClick={handleConfirmPick}>
                {submitting ? "Se deschide…" : "Deschide cutia"}
              </button>
            </div>
          </div>
        </div>
      )}

      {justPickedMessage && (
        <div style={s.modalOverlay} onClick={() => setJustPickedMessage(null)}>
          <div style={{ ...s.modalCard, animation: "boxPop 350ms ease" }} onClick={(e) => e.stopPropagation()}>
            <div style={s.modalIcon}>🎉</div>
            <div style={{ ...s.finalResultValue, color: VALUE_COLOR[justPickedMessage.value] || "#fff", marginBottom: 10 }}>
              {formatBoxValue(justPickedMessage.value)}
            </div>
            <div style={s.messageText}>{justPickedMessage.message}</div>
            <button type="button" style={s.modalConfirmBtn} onClick={() => setJustPickedMessage(null)}>Am înțeles</button>
          </div>
        </div>
      )}
    </div>
  );
}

const s = {
  wrap: { position: "relative" },
  centerNote: { textAlign: "center", fontSize: 12, color: color.textFaint, padding: "16px 0", fontFamily: font.body },

  header: { fontSize: 15, fontWeight: 800, color: color.textPrimary, textAlign: "center", fontFamily: font.display, marginBottom: 4 },
  subheader: { fontSize: 11.5, color: color.textSecondary, textAlign: "center", fontFamily: font.body, marginBottom: 12, lineHeight: 1.5 },

  decideBar: {
    background: "rgba(212,175,55,0.08)", border: `1px solid ${color.goldBorder}`, borderRadius: radius.md,
    padding: "10px 12px", marginBottom: 12, textAlign: "center",
  },
  decideValue: { fontSize: 12.5, color: color.textPrimary, fontFamily: font.body, marginBottom: 4 },
  decideBtnRow: {},
  keepNote: { fontSize: 10, color: color.textFaint, fontFamily: font.body },

  // ── Panoul de distribuție — afișat mereu, deasupra grilei. Chip-urile
  // refolosesc exact aceeași codificare de culoare/glow ca și cutiile
  // (TIER_BOX_STYLE/TIER_VALUE_STYLE), ca legătura vizuală să fie clară.
  distroPanel: {
    background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.08)",
    borderRadius: radius.md, padding: "10px 10px 8px", marginBottom: 12,
  },
  distroTitle: {
    fontSize: 9.5, fontWeight: 800, letterSpacing: "0.06em", color: color.textFaint,
    fontFamily: font.body, marginBottom: 8, textAlign: "center",
  },
  distroGrid: { display: "flex", flexWrap: "wrap", gap: 6, justifyContent: "center" },
  distroChip: {
    display: "flex", flexDirection: "column", alignItems: "center", gap: 1,
    borderRadius: radius.sm, padding: "5px 8px", minWidth: 64,
  },
  distroValue: { fontFamily: font.display, lineHeight: 1.1 },
  distroCount: { fontSize: 8, color: color.textFaint, fontFamily: font.body, lineHeight: 1.3 },

  grid: { display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 7 },
  box: {
    position: "relative", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2,
    aspectRatio: "1 / 1", borderRadius: radius.sm, border: "1px solid rgba(212,175,55,0.25)",
    background: "rgba(212,175,55,0.05)", padding: 4, cursor: "pointer", minWidth: 0, overflow: "hidden",
  },
  boxNum: { position: "absolute", top: 2, left: 4, fontSize: 8, color: color.textFaint, fontFamily: font.body },
  boxMystery: { fontSize: 18 },
  // Inel discret (outline, nu background) pentru "cutia mea" — nu mai
  // acoperă culoarea de tier a valorii, doar adaugă un contur verde.
  boxMineRing: { outline: "1.5px solid rgba(139,217,87,0.8)", outlineOffset: "-1.5px" },
  // Cutie rejucată — clar respinsă, ca să nu pară un al doilea premiu
  // valabil: fundal/bordură estompate peste orice altă culoare de bază,
  // și anulează glow-ul de tier (boxShadow: none), indiferent cât de
  // valoroasă era cutia.
  boxRefused: { background: "rgba(255,255,255,0.02)", border: "1px solid rgba(240,85,90,0.25)", boxShadow: "none", opacity: 0.55 },
  boxName: {
    fontSize: 8, fontWeight: 700, color: color.textPrimary, fontFamily: font.body, textAlign: "center",
    overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "100%",
  },
  boxValue: { fontSize: 11, fontWeight: 800, fontFamily: font.display },
  boxValueRefused: { textDecoration: "line-through" },
  refusedTag: { position: "absolute", bottom: 2, fontSize: 6.5, fontWeight: 800, color: "#F0555A", fontFamily: font.body },
  finalTag: { position: "absolute", bottom: 2, fontSize: 6.5, fontWeight: 800, color: "#8BD957", fontFamily: font.body },

  errorText: { fontSize: 11.5, color: "#F0555A", textAlign: "center", marginTop: 10, fontFamily: font.body },

  finalResultCard: {
    marginTop: 14, textAlign: "center", background: "rgba(212,175,55,0.08)", border: `1px solid ${color.goldBorder}`,
    borderRadius: radius.md, padding: "14px 12px",
  },
  finalResultLabel: { fontSize: 10, fontWeight: 800, letterSpacing: "0.06em", color: color.textFaint, marginBottom: 4, fontFamily: font.body },
  finalResultValue: { fontSize: 24, fontWeight: 900, fontFamily: font.display },

  modalOverlay: {
    position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center",
    justifyContent: "center", zIndex: 1000, padding: 20,
  },
  modalCard: {
    width: "100%", maxWidth: 340, background: "linear-gradient(160deg, #241a10, #12161F)", border: `1px solid ${color.goldBorder}`,
    borderRadius: radius.lg, padding: "26px 20px", textAlign: "center", boxShadow: "0 0 40px -6px rgba(212,175,55,0.5)",
  },
  modalIcon: { fontSize: 32, marginBottom: 10 },
  modalText: { fontSize: 14, color: color.textPrimary, fontFamily: font.body, marginBottom: 8 },
  modalWarn: { fontSize: 11, color: "#E08A82", fontFamily: font.body, marginBottom: 18 },
  modalBtnRow: { display: "flex", gap: 10 },
  modalCancelBtn: {
    flex: 1, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.15)", color: color.textSecondary,
    borderRadius: radius.sm, padding: "11px 0", fontSize: 12.5, fontWeight: 700, fontFamily: font.body, cursor: "pointer",
  },
  modalConfirmBtn: {
    flex: 1.4, background: "linear-gradient(180deg, #E8C468, #C89B3C)", border: "none", color: "#1a1400",
    borderRadius: radius.sm, padding: "11px 0", fontSize: 12.5, fontWeight: 800, fontFamily: font.body, cursor: "pointer",
  },
  messageText: { fontSize: 13, color: color.textSecondary, fontFamily: font.body, lineHeight: 1.5, marginBottom: 18 },
};
