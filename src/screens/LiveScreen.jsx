import { useEffect, useRef, useState } from "react";
import { getCurrentSeason, getCurrentGameweek } from "../services/predictionsService";
import { subscribeToGameweekMatches } from "../services/matchesStore";
import { getRevealData } from "../services/revealDataCache";
import { tierFor } from "../utils/liveTiers";
import { getDisplayMatchState } from "../utils/matchStatus";
import { computeMainScore } from "../services/scoringEngine";
import { getSecretMain } from "../services/surprisesService";
import { loadValidatedPoints, projectStandings, isOfficialFinal } from "../services/liveStandings";
import { getCompetitionTheme } from "../competitionThemes";
import { SEASON_THEME, S4_CARD_BG, S4_CARD_BORDER, S5_CARD_BG, S5_CARD_BORDER } from "../seasonTheme";
import { auth } from "../firebase";
import PlayerAvatar from "../components/PlayerAvatar";
import ClubLogo from "../components/ClubLogo";
import PageHeader from "../components/PageHeader";
import useNow from "../hooks/useNow";
import { color, font, radius } from "../matchdayTheme";

// ── Ecranul LIVE — toate meciurile în desfășurare din etapa curentă.
// Pentru fiecare: tabela (scor, minut care curge, marcatori), statisticile
// live (cornere, cartonașe) și jucătorii pe 3 niveluri (exact / în joc / au ieșit), cu
// punctele de scor pe care le-ar lua dacă meciul s-ar termina acum.
//
// NICIO logică nouă de clasificare: `getDisplayMatchState` (oficial vs
// automat) și `tierFor` (aceeași regulă ca „ochiul”). Punctele afișate =
// `computeMainScore` (aceeași formulă ca la punctaj), doar ca previzualizare.
// Citiri Firestore: aceleași ca înainte — listener-ul pe meciuri +
// pronosticurile din cache-ul `getRevealData` (o dată pe sesiune/meci).
export default function LiveScreen({ onBack, onOpenFeaturedMatch, onOpenSurprises }) {
  const now = useNow(30000);
  const [gameweek, setGameweek] = useState(null);
  const [matches, setMatches] = useState([]);
  const [loadingGw, setLoadingGw] = useState(true);
  // matchId -> { rows, jokerUids, jokerExtraUids } | "loading" | "error"
  const [revealByMatch, setRevealByMatch] = useState({});
  // ── Bet Builder / Mai Mare-Mai Mic — CTA condiționat de Surpriza activă (neschimbat). ──
  const [secretMain, setSecretMain] = useState(null);
  const myUid = auth.currentUser?.uid || null;
  // ⚽ Goluri sosite cât stai pe ecran → banner sus, vizibil oriunde ai fi pe pagină.
  const prevScores = useRef(null);
  const [goalQueue, setGoalQueue] = useState([]);
  useEffect(() => {
    const t = Date.now();
    const next = {};
    const found = [];
    for (const m of matches) {
      const d = getDisplayMatchState(m, t);
      next[m.id] = { a: d.scoreA, b: d.scoreB };
      const p = prevScores.current?.[m.id];
      if (!p || p.a == null || p.b == null || d.scoreA == null || d.scoreB == null || d.status !== "live") continue;
      ["home", "away"].forEach((side) => {
        if (side === "home" ? d.scoreA <= p.a : d.scoreB <= p.b) return;
        const g = (d.events || []).filter((e) => isGoal(e) && sideOf(e, m) === side)
          .sort((x, y) => (y.minute ?? 0) - (x.minute ?? 0) || (y.extraMinute ?? 0) - (x.extraMinute ?? 0))[0];
        found.push({ key: `${m.id}-${d.scoreA}-${d.scoreB}-${side}`, matchId: m.id, side, prevA: p.a, prevB: p.b, a: d.scoreA, b: d.scoreB,
          team: side === "home" ? m.homeTeam : m.awayTeam, home: m.homeTeam, away: m.awayTeam,
          player: g ? shortName(g.player) : null, minute: g ? minLabel(g) : null });
      });
    }
    prevScores.current = next;
    if (found.length) setGoalQueue((q) => [...q, ...found]);
  }, [matches]);
  const goToMatch = (id) => {
    const el = document.getElementById(`live-card-${id}`);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  useEffect(() => {
    let unsubMatches = null;
    let cancelled = false;
    (async () => {
      const season = await getCurrentSeason();
      if (!season) { setLoadingGw(false); return; }
      const gw = await getCurrentGameweek(season.id);
      if (cancelled) return;
      setGameweek(gw);
      setLoadingGw(false);
      if (!gw) return;
      unsubMatches = subscribeToGameweekMatches(gw.id, (list) => { if (!cancelled) setMatches(list); });
      getSecretMain(gw.id).then((sm) => { if (!cancelled) setSecretMain(sm); }).catch(() => {});
    })();
    return () => { cancelled = true; if (unsubMatches) unsubMatches(); };
  }, []);

  const sorted = matches.slice().sort((a, b) => (a.kickoffAt?.toMillis?.() || 0) - (b.kickoffAt?.toMillis?.() || 0));
  const liveMatches = sorted.filter((m) => getDisplayMatchState(m, now).status === "live");
  // Terminate după datele automate, dar încă nevalidate de Admin — rămân
  // vizibile aici (jos), ca să se vadă situația finală până la validare.
  const endedMatches = sorted.filter((m) => getDisplayMatchState(m, now).isFinalUnofficial);
  const shown = [...liveMatches, ...endedMatches];
  const featuredIds = gameweek?.featuredMatchIds || [];

  // Predicțiile — DOAR pentru meciurile afișate, DOAR cele nevăzute încă.
  useEffect(() => {
    const toLoad = shown.filter((m) => !revealByMatch[m.id]);
    if (toLoad.length === 0) return;
    setRevealByMatch((prev) => {
      const next = { ...prev };
      toLoad.forEach((m) => { next[m.id] = "loading"; });
      return next;
    });
    toLoad.forEach((m) => {
      getRevealData(m.id)
        .then((data) => setRevealByMatch((prev) => ({ ...prev, [m.id]: data })))
        .catch((err) => {
          console.error("Eroare la încărcarea pronosticurilor pentru LIVE:", err);
          setRevealByMatch((prev) => ({ ...prev, [m.id]: "error" }));
        });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown.map((m) => m.id).join(",")]);

  // ── 📈 Clasamentul etapei „dacă se termină acum” ──
  const finalIdsKey = matches.filter(isOfficialFinal).map((m) => m.id).sort().join(",");
  const [base, setBase] = useState(null);
  const baseLoadedOnce = useRef(false);
  useEffect(() => {
    if (!gameweek?.id || shown.length === 0) return undefined;
    let cancelled = false;
    // după o validare nouă, lăsăm 4 s ca punctele meciului să fie publicate
    const delay = baseLoadedOnce.current ? 4000 : 0;
    const t = setTimeout(() => {
      loadValidatedPoints(gameweek.id, finalIdsKey ? finalIdsKey.split(",") : [])
        .then((b) => { if (!cancelled) { baseLoadedOnce.current = true; setBase(b); } })
        .catch((err) => console.error("Clasament live:", err));
    }, delay);
    return () => { cancelled = true; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameweek?.id, finalIdsKey, shown.length > 0]);
  const standingsWith = (overrides = {}) => projectStandings(base, shown.map((m) => {
    const d = getDisplayMatchState(m, now);
    const rv = revealByMatch[m.id];
    const o = overrides[m.id];
    return {
      match: m, scoreA: o ? o.a : d.scoreA, scoreB: o ? o.b : d.scoreB,
      stats: d.isLiveUnofficial || d.isFinalUnofficial ? m.liveApiStats || null : null,
      isFeatured: featuredIds.includes(m.id), reveal: rv && rv !== "loading" && rv !== "error" ? rv : null,
    };
  }), gameweek?.id);
  const standings = standingsWith();
  const myRow = standings?.find((r) => r.uid === myUid) || null;
  // efectul golului din banner asupra locului tău
  const bannerGoal = goalQueue[0];
  let rankShift = null;
  if (bannerGoal && standings && myRow) {
    const before = standingsWith({ [bannerGoal.matchId]: { a: bannerGoal.prevA, b: bannerGoal.prevB } })?.find((r) => r.uid === myUid);
    if (before && before.rank !== myRow.rank) rankShift = { from: before.rank, to: myRow.rank };
  }

  const renderCard = (m) => {
    const isFeaturedMatch = featuredIds.includes(m.id);
    const showBetBuilderCta = secretMain?.type === "betBuilder" && isFeaturedMatch;
    const showHigherLowerCta = secretMain?.type === "higherLower" && isFeaturedMatch;
    return (
      <LiveMatchCard
        key={m.id}
        match={m}
        now={now}
        myUid={myUid}
        reveal={revealByMatch[m.id]}
        isFeatured={isFeaturedMatch}
        onOpenFeatured={onOpenFeaturedMatch ? () => onOpenFeaturedMatch(m, gameweek?.id) : undefined}
        hasMyBetBuilder={showBetBuilderCta}
        onOpenBetBuilder={showBetBuilderCta && onOpenSurprises ? () => onOpenSurprises() : undefined}
        hasHigherLower={showHigherLowerCta}
        onOpenHigherLower={showHigherLowerCta && onOpenSurprises ? () => onOpenSurprises() : undefined}
      />
    );
  };

  return (
    <div style={s.page}>
      <LiveKeyframes />
      {goalQueue[0] && (
        <GoalBanner
          key={goalQueue[0].key}
          goal={goalQueue[0]}
          reveal={revealByMatch[goalQueue[0].matchId]}
          myUid={myUid}
          rankShift={rankShift}
          onGo={() => { goToMatch(goalQueue[0].matchId); setGoalQueue((q) => q.slice(1)); }}
          onDone={() => setGoalQueue((q) => q.slice(1))}
        />
      )}
      <div style={s.wrap}>
        <PageHeader title="🔴 LIVE" onBack={onBack} />

        {loadingGw && <div style={s.centerNote}>Se încarcă…</div>}

        {!loadingGw && shown.length === 0 && (
          <div style={s.centerNote}>Niciun meci live acum.</div>
        )}

        {!loadingGw && shown.length > 0 && (
          <>
            <MySituation matches={shown} revealByMatch={revealByMatch} myUid={myUid} featuredIds={featuredIds} now={now} myRow={myRow} standings={standings} />
            <PageNote matches={shown} now={now} />
            <div style={s.list}>{liveMatches.map(renderCard)}</div>
            {endedMatches.length > 0 && (
              <>
                <div style={s.sectionLabel}>🏁 TOCMAI S-AU TERMINAT · în așteptarea validării</div>
                <div style={s.list}>{endedMatches.map(renderCard)}</div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════
// Ajutoare pure (fără Firestore)
// ══════════════════════════════════════════════════════════════════

const sideOf = (e, match) => (e.team === "home" || e.team === match.homeTeam ? "home" : "away");
const isGoal = (e) => ["goal", "GOAL", "OWN_GOAL", "PENALTY_GOAL"].includes(e.type);
const isRed = (e) => ["red_card", "RED_CARD"].includes(e.type);
const minLabel = (e) => (e.extraMinute ? `${e.minute}+${e.extraMinute}'` : `${e.minute}'`);
const shortName = (p) => {
  if (!p) return "";
  const parts = String(p).trim().split(/\s+/);
  return parts.length > 1 ? parts.slice(1).join(" ") : parts[0];
};

// Minutul afișat. Datele automate vin la câteva minute; între citiri,
// ceasul curge singur pe telefon (nu trece de 45+ / 90+).
function liveClock(match, display, now) {
  if (display.status === "finished") return { label: "FINAL", phase: "Final · 90 min", progress: 1, cur: null };
  const code = display.isLiveUnofficial ? match.liveApiStatus : null;
  if (code === "HT" || display.status === "paused") return { label: "PAUZĂ", phase: "Pauză", progress: 0.5, cur: 45 };
  let min = display.minute;
  if (min == null) return { label: "LIVE", phase: "În desfășurare", progress: null, cur: null };
  let extra = display.isLiveUnofficial ? match.liveApiExtra || null : null;
  let over = false;
  if (display.isLiveUnofficial && !extra && match.liveApiUpdatedAt && (code === "1H" || code === "2H")) {
    const cap = code === "1H" ? 45 : 90;
    const m = min + Math.max(0, Math.floor((now - match.liveApiUpdatedAt) / 60000));
    if (m > cap) { min = cap; over = true; } else min = m;
  }
  const label = extra ? `${min}+${extra}'` : over ? `${min}+'` : `${min}'`;
  const phase = code === "1H" || (!code && min <= 45) ? "Repriza 1" : "Repriza 2";
  return { label, phase, progress: Math.min(min, 90) / 90, cur: min + (extra || 0) };
}

function agoLabel(ms, now) {
  if (!ms) return null;
  const m = Math.max(0, Math.round((now - ms) / 60000));
  return m < 1 ? "acum" : `acum ${m} min`;
}

// Marcatorii unei echipe, grupați pe jucător: „Muñoz 40', 50'”.
const RECENT_MIN = 10;
const isRecentGoal = (e, cur) => cur != null && isGoal(e) && cur - ((e.minute ?? 0) + (e.extraMinute || 0)) <= RECENT_MIN;
function scorerLines(events, match, side, cur = null) {
  const lines = [];
  const byKey = new Map();
  events
    .filter((e) => (isGoal(e) || isRed(e)) && sideOf(e, match) === side)
    .sort((a, b) => (a.minute ?? 0) - (b.minute ?? 0) || (a.extraMinute ?? 0) - (b.extraMinute ?? 0))
    .forEach((e) => {
      const red = isRed(e);
      const key = `${red ? "r" : "g"}|${e.player || e.id}`;
      const tag = e.type === "PENALTY_GOAL" ? " (pen.)" : e.type === "OWN_GOAL" ? " (autogol)" : "";
      if (!byKey.has(key)) { const l = { red, name: shortName(e.player) || (red ? "Roșu" : "Gol"), mins: [], recent: false }; byKey.set(key, l); lines.push(l); }
      byKey.get(key).mins.push(minLabel(e) + tag);
      if (isRecentGoal(e, cur)) byKey.get(key).recent = true;
    });
  return lines;
}

// Golul tocmai marcat (scorul a crescut de la ultima citire) → banner 6 s.
function useGoalFlash(a, b, events, match) {
  const prev = useRef(null);
  const [flash, setFlash] = useState(null);
  useEffect(() => {
    const p = prev.current;
    prev.current = { a, b };
    if (!p || p.a == null || a == null || b == null) return undefined;
    const side = a > p.a ? "home" : b > p.b ? "away" : null;
    if (!side) { setFlash(null); return undefined; }
    const last = (events || []).filter((e) => isGoal(e) && sideOf(e, match) === side)
      .sort((x, y) => (y.minute ?? 0) - (x.minute ?? 0) || (y.extraMinute ?? 0) - (x.extraMinute ?? 0))[0];
    setFlash({ side, player: last?.player || null, key: `${a}-${b}` });
    const t = setTimeout(() => setFlash(null), 6500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a, b]);
  return flash;
}

function decorateRows(reveal, liveA, liveB, isFeatured, myUid) {
  if (!reveal || reveal === "loading" || reveal === "error") return null;
  return reveal.rows.map((r) => {
    const joker = reveal.jokerUids?.has(r.uid) || reveal.jokerExtraUids?.has(r.uid);
    const mult = isFeatured || joker ? 2 : 1;
    return {
      ...r,
      joker,
      mult,
      me: r.uid === myUid,
      tier: tierFor(r, true, liveA, liveB),
      pts: liveA != null && liveB != null ? computeMainScore(r.scoreA, r.scoreB, liveA, liveB) * mult : null,
      need: Math.max(0, r.scoreA - liveA) + Math.max(0, r.scoreB - liveB),
    };
  });
}

// ══════════════════════════════════════════════════════════════════
// Bannerul „GOOOL!” — sus, peste tot, 7 secunde; apeși → te duce la meci
// ══════════════════════════════════════════════════════════════════
function GoalBanner({ goal, reveal, myUid, rankShift, onGo, onDone }) {
  useEffect(() => {
    const t = setTimeout(onDone, 7000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const mine = reveal && reveal !== "loading" && reveal !== "error" ? reveal.rows.find((r) => r.uid === myUid) : null;
  let effect = null;
  if (mine) {
    const before = tierFor(mine, true, goal.prevA, goal.prevB);
    const after = tierFor(mine, true, goal.a, goal.b);
    if (after === "exact" && before !== "exact") effect = { text: "🎯 Ai intrat pe scor exact!", tone: "good" };
    else if (before === "exact" && after !== "exact") effect = { text: "😬 Ai ieșit de pe scor exact", tone: "bad" };
    else if (before === "alive" && after === "dead") effect = { text: "❌ Ai ieșit din joc la meciul ăsta", tone: "bad" };
  }
  return (
    <div style={s.banner} onClick={onGo}>
      <div style={s.bannerBall}>⚽</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={s.bannerTitle}>GOOOL! {goal.team?.toUpperCase()}</div>
        <div style={s.bannerLine}>
          {goal.home} <b style={{ color: "#fff" }}>{goal.a}–{goal.b}</b> {goal.away}{goal.player ? ` · ${goal.player} ${goal.minute || ""}` : ""}
        </div>
        {effect && <div style={{ ...s.bannerEffect, color: effect.tone === "good" ? color.goldLight : "#F0757A" }}>{effect.text}</div>}
        {rankShift && (
          <div style={{ ...s.bannerEffect, color: rankShift.to < rankShift.from ? color.green : "#F0757A" }}>
            {rankShift.to < rankShift.from ? "📈 Urci" : "📉 Cobori"} pe locul {rankShift.to} în etapă (de pe {rankShift.from})
          </div>
        )}
      </div>
      <div style={s.bannerGo}>VEZI ›</div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════
// „Situația ta” — o bandă sus, pe toate meciurile live
// ══════════════════════════════════════════════════════════════════
function MySituation({ matches, revealByMatch, myUid, featuredIds, now, myRow, standings }) {
  const [open, setOpen] = useState(false);
  if (!myUid) return null;
  let exact = 0, alive = 0, dead = 0, pts = 0, any = false, me = null;
  for (const m of matches) {
    const d = getDisplayMatchState(m, now);
    const rows = decorateRows(revealByMatch[m.id], d.scoreA, d.scoreB, featuredIds.includes(m.id), myUid);
    const mine = rows?.find((r) => r.me);
    if (!mine) continue;
    any = true;
    me = mine;
    if (mine.tier === "exact") exact++; else if (mine.tier === "alive" && d.status === "live") alive++; else dead++;
    pts += mine.pts || 0;
  }
  if (!any && !myRow) return null;
  const shift = myRow && myRow.prevRank != null ? myRow.prevRank - myRow.rank : 0;
  return (
    <div style={s.mineWrap}>
    <div style={{ ...s.mine, cursor: standings ? "pointer" : "default" }} onClick={() => standings && setOpen((o) => !o)}>
      <div style={s.mineAvatar}><PlayerAvatar avatarId={me?.avatarId ?? myRow?.avatarId} nickname={me?.nickname ?? myRow?.nickname} size={34} /></div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={s.mineTitle}>SITUAȚIA TA</div>
        <div style={s.mineCounts}>
          <span style={{ color: color.goldLight }}>🎯 {exact} exact</span>
          <span style={{ color: color.green }}>🟢 {alive} în joc</span>
          <span style={{ color: color.textFaint }}>❌ {dead} ieșit</span>
        </div>
      </div>
      <div style={s.minePts}>
        {myRow ? (
          <>
            <div style={s.mineRankLbl}>LOCUL LIVE</div>
            <div style={s.mineRank}>
              {myRow.rank}
              {shift !== 0 && <span style={{ ...s.mineShift, ...(shift > 0 ? s.upPill : s.downPill) }}>{shift > 0 ? `▲${shift}` : `▼${-shift}`}</span>}
            </div>
            <div style={s.minePtsLbl}>{myRow.total.toLocaleString("ro-RO")} PCT {open ? "▲" : "▼"}</div>
          </>
        ) : (
          <>
            <div style={s.minePtsNum}>+{pts}</div>
            <div style={s.minePtsLbl}>dacă se termină acum</div>
          </>
        )}
      </div>
    </div>
    {open && standings && <LiveStandings rows={standings} myUid={myUid} />}
    </div>
  );
}

// Clasamentul etapei „dacă se termină acum” (deschis din „Situația ta”).
const BONUS_ICON = { 300: "🥇", 150: "🥈", 100: "🥉" };
function LiveStandings({ rows, myUid }) {
  return (
    <div style={s.table}>
      <div style={s.tableTitle}>📈 CLASAMENTUL ETAPEI · DACĂ SE TERMINĂ ACUM</div>
      {rows.map((r) => {
        const shift = r.prevRank != null ? r.prevRank - r.rank : 0;
        return (
          <div key={r.uid} style={{ ...s.tRow, ...(r.uid === myUid ? s.tRowMe : null), ...(r.bonus > 0 ? s.tRowPodium : null) }}>
            <span style={s.tRank}>{r.rank}</span>
            <span style={{ ...s.tShift, ...(shift > 0 ? s.upPill : shift < 0 ? s.downPill : s.samePill) }}>{shift > 0 ? `▲${shift}` : shift < 0 ? `▼${-shift}` : "–"}</span>
            <span style={s.tAv}><PlayerAvatar avatarId={r.avatarId} nickname={r.nickname} size={22} /></span>
            <span style={s.tName}>{r.uid === myUid ? "TU" : r.nickname}</span>
            <span style={{ ...s.tLive, color: r.live > 0 ? color.green : color.textFaint }}>{r.live > 0 ? `+${r.live}` : "0"}</span>
            <span style={s.tTotal}>{r.total.toLocaleString("ro-RO")}</span>
            <span style={{ ...s.tBonus, color: r.bonus > 0 ? color.goldLight : r.bonus < 0 ? "#F0757A" : "transparent" }}>
              {r.bonus > 0 ? `${BONUS_ICON[r.bonus] || ""}+${r.bonus}` : r.bonus < 0 ? `${r.bonus}` : "·"}
            </span>
          </div>
        );
      })}
      <div style={s.tNote}>+ = cât adaugă meciurile live acum (scor, cornere, cartonașe, Lupul) · bonusul de podium se dă doar la final</div>
    </div>
  );
}

// Nota comună (o singură dată pe pagină): sursa și ce înseamnă +PCT.
function PageNote({ matches, now }) {
  const lastAuto = Math.max(0, ...matches.map((m) => (getDisplayMatchState(m, now).isLiveUnofficial || getDisplayMatchState(m, now).isFinalUnofficial ? m.liveApiUpdatedAt || 0 : 0)));
  return (
    <div style={s.pageNote}>
      {lastAuto > 0 && <>⚡ scor actualizat automat {agoLabel(lastAuto, now)} · neoficial până la validare<br /></>}
      +PCT = punctele la scor dacă meciul se termină acum (×2 la Joker și Meciul Săptămânii)
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════
// Cardul unui meci — compact (~350 px), ca să încapă 2 meciuri pe ecran
// ══════════════════════════════════════════════════════════════════
function LiveMatchCard({ match, now, myUid, reveal, isFeatured, onOpenFeatured, hasMyBetBuilder, onOpenBetBuilder, hasHigherLower, onOpenHigherLower }) {
  const display = getDisplayMatchState(match, now);
  const liveA = display.scoreA;
  const liveB = display.scoreB;
  const ended = display.status === "finished";
  const theme = getCompetitionTheme(match.competitionId);
  const clock = liveClock(match, display, now);
  const events = display.events || [];
  const auto = display.isLiveUnofficial || display.isFinalUnofficial;
  const stats = auto ? match.liveApiStats || null : null;
  const flash = useGoalFlash(liveA, liveB, events, match);

  const loading = reveal === "loading" || reveal === undefined;
  const errored = reveal === "error";
  const rows = decorateRows(reveal, liveA, liveB, isFeatured, myUid) || [];
  const exact = rows.filter((r) => r.tier === "exact").sort((a, b) => b.mult - a.mult || a.nickname.localeCompare(b.nickname));
  const alive = rows.filter((r) => r.tier === "alive").sort((a, b) => a.need - b.need || (b.pts ?? 0) - (a.pts ?? 0));
  const dead = rows.filter((r) => r.tier === "dead").sort((a, b) => (b.pts ?? 0) - (a.pts ?? 0) || a.nickname.localeCompare(b.nickname));
  const bg = SEASON_THEME === "s4" ? S4_CARD_BG : SEASON_THEME === "s5" ? S5_CARD_BG : color.surface;
  const border = isFeatured ? "rgba(232,199,102,0.6)" : SEASON_THEME === "s4" ? S4_CARD_BORDER : SEASON_THEME === "s5" ? S5_CARD_BORDER : color.border;
  const recentGoal = !ended && events.some((e) => isRecentGoal(e, clock.cur));

  return (
    <div id={`live-card-${match.id}`} style={{
      ...s.card, background: bg, borderColor: recentGoal ? "rgba(255,214,120,0.75)" : border,
      boxShadow: `0 0 24px -8px ${isFeatured ? "rgba(232,199,102,0.45)" : theme.glowColor}, 0 14px 32px -16px rgba(0,0,0,0.8)`,
      animation: recentGoal ? "plRecentGlow 2.6s ease-in-out infinite" : undefined,
    }}>
      <div style={{ ...s.accent, background: `linear-gradient(90deg, transparent, ${theme.primaryColor}, transparent)` }} />

      {/* ── antet: competiție · ⭐ ×2 · minut ── */}
      <div style={s.cardHead}>
        <span style={{ ...s.compPill, color: theme.badgeTextColor || theme.accentColor, background: theme.badgeBackground, borderColor: theme.borderColor }}>
          <span style={{ ...s.compDot, background: theme.primaryColor }} />
          {match.competitionName || theme.name || "Meci"}
        </span>
        {isFeatured && (
          <span style={{ ...s.featPill, cursor: onOpenFeatured ? "pointer" : "default" }} onClick={onOpenFeatured}>⭐ ×2{onOpenFeatured ? " ›" : ""}</span>
        )}
        <span style={{ flex: 1 }} />
        {recentGoal && <span style={s.newGoalPill}>⚽ GOL NOU</span>}
        {ended ? <span style={s.endPill}>FINAL 90'</span> : <span style={s.livePill}><span style={s.liveDot} />{clock.label}</span>}
      </div>
      {hasMyBetBuilder && (
        <div style={{ ...s.betBuilderStrip, cursor: onOpenBetBuilder ? "pointer" : "default" }} onClick={onOpenBetBuilder}>
          🎟️ BET BUILDER LIVE{onOpenBetBuilder ? " · VEZI BILETUL →" : ""}
        </div>
      )}
      {hasHigherLower && (
        <div style={{ ...s.higherLowerStrip, cursor: onOpenHigherLower ? "pointer" : "default" }} onClick={onOpenHigherLower}>
          📈📉 MAI MARE / MAI MIC · 🔥 2 RUNDE LIVE{onOpenHigherLower ? " · VEZI DUELUL →" : ""}
        </div>
      )}

      {/* ── tabela: echipe + marcatori | scor + statistici ── */}
      <div style={s.board}>
        <TeamColumn name={match.homeTeam} lines={scorerLines(events, match, "home", ended ? null : clock.cur)} glow={theme.glowColor} />
        <div style={s.scoreCol}>
          <div style={s.scoreRow}>
            <span key={`a${liveA}`} style={{ ...s.scoreNum, animation: flash?.side === "home" ? "plScorePop 900ms ease-out" : undefined }}>{liveA ?? "–"}</span>
            <span style={s.scoreSep}>:</span>
            <span key={`b${liveB}`} style={{ ...s.scoreNum, animation: flash?.side === "away" ? "plScorePop 900ms ease-out" : undefined }}>{liveB ?? "–"}</span>
          </div>
          {stats ? <MiniStats stats={stats} /> : <div style={s.phase}>{clock.phase}</div>}
        </div>
        <TeamColumn name={match.awayTeam} lines={scorerLines(events, match, "away", ended ? null : clock.cur)} glow={theme.glowColor} />
        {flash && (
          <div key={flash.key} style={s.goalOverlay}>
            <div style={s.goalWord}>GOOOL!</div>
            <div style={s.goalWho}>{(flash.side === "home" ? match.homeTeam : match.awayTeam)?.toUpperCase()}{flash.player ? ` · ${flash.player}` : ""}</div>
          </div>
        )}
      </div>

      {clock.progress != null && (
        <div style={s.track}>
          <div style={{ ...s.trackFill, width: `${clock.progress * 100}%` }} />
          <div style={s.trackHt} />
          {!ended && <div style={{ ...s.trackHead, left: `calc(${clock.progress * 100}% - 4px)` }} />}
        </div>
      )}
      {stats && rows.length > 0 && <StatHits stats={stats} rows={rows} ended={ended} />}

      {loading && <div style={s.smallNote}>Se încarcă pronosticurile…</div>}
      {errored && <div style={s.smallNote}>Pronosticurile nu sunt încă vizibile.</div>}

      {!loading && !errored && liveA != null && (
        <>
          <TierRow tone="exact" icon="🎯" label="EXACT" rows={exact} empty={ended ? "Nimeni n-a nimerit scorul exact" : "Nimeni pe scor exact acum"} />
          {ended ? (
            <DeadRow label="AU RATAT" rows={[...alive, ...dead].sort((a, b) => (b.pts ?? 0) - (a.pts ?? 0) || a.nickname.localeCompare(b.nickname))} />
          ) : (
            <>
              <TierRow tone="alive" icon="🟢" label="ÎN JOC" rows={alive} empty="Nimeni nu mai e în joc" />
              <DeadRow label="AU IEȘIT" rows={dead} />
            </>
          )}
        </>
      )}
    </div>
  );
}

function TeamColumn({ name, lines, glow }) {
  return (
    <div style={s.teamCol}>
      <div style={{ ...s.logoRing, boxShadow: `0 0 16px -2px ${glow}` }}>
        <ClubLogo teamName={name} size={26} />
      </div>
      <div style={s.teamName}>{name}</div>
      {lines.map((l, i) => (
        <div key={i} style={l.red ? s.lineRed : s.line}>
          {l.red ? "🟥 " : ""}<b style={l.red ? null : l.recent ? s.lineNameNew : s.lineName}>{l.name}</b> {l.mins.join(", ")}
          {l.recent && <span style={s.newTag}>NOU</span>}
        </div>
      ))}
    </div>
  );
}

// Sub scor: cornere · galbene (· roșii, doar dacă există).
function MiniStats({ stats }) {
  const c = stats.corners || {};
  const y = stats.yellow || { home: 0, away: 0 };
  const r = stats.red || { home: 0, away: 0 };
  return (
    <div style={s.miniStats}>
      {c.home != null && <span>🚩 {c.home}–{c.away}</span>}
      <span>🟨 {y.home}–{y.away}</span>
      {(r.home > 0 || r.away > 0) && <span>🟥 {r.home}–{r.away}</span>}
    </div>
  );
}

// O linie: cine nimerește acum exact cornerele / cartonașele.
function StatHits({ stats, rows, ended }) {
  const c = stats.corners || {};
  const y = stats.yellow || { home: 0, away: 0 };
  const r = stats.red || { home: 0, away: 0 };
  const cornersTotal = c.home != null && c.away != null ? c.home + c.away : null;
  const cardsTotal = stats.cardsTotal ?? (y.home + y.away + 2 * (r.home + r.away));
  const who = (field, total) => {
    const list = rows.filter((x) => x[field] != null && x[field] === total);
    return list.length ? `${list.slice(0, 2).map((x) => (x.me ? "TU" : x.nickname)).join(", ")}${list.length > 2 ? ` +${list.length - 2}` : ""}` : "nimeni";
  };
  return (
    <div style={s.hits}>
      🎯 {ended ? "au nimerit" : "acum"}
      {cornersTotal != null && <> · 🚩 {cornersTotal}{stats.cornersAt != null ? ` (la ${stats.cornersAt}')` : ""}: <b style={s.hitNames}>{who("corners", cornersTotal)}</b></>}
      {" "}· 🟨 {cardsTotal}: <b style={s.hitNames}>{who("cards", cardsTotal)}</b>
    </div>
  );
}

// Un nivel = un rând: eticheta cu numărul în stânga, fețele în dreapta.
function TierRow({ tone, icon, label, rows, empty }) {
  const exact = tone === "exact";
  return (
    <div style={{ ...s.tier, ...(exact ? s.tierExact : s.tierAlive) }}>
      <div style={s.tierLabel}>
        <span style={s.tierIcon}>{icon}</span>
        <span style={{ ...s.tierCount, color: exact ? color.goldLight : color.green }}>{rows.length}</span>
        <span style={{ ...s.tierName, color: exact ? color.goldLight : color.green }}>{label}</span>
      </div>
      {rows.length === 0 ? (
        <div style={s.tierEmpty}>{empty}</div>
      ) : (
        <div style={s.chips}>{rows.map((r) => <PlayerChip key={r.uid} row={r} tone={tone} />)}</div>
      )}
    </div>
  );
}

// „Au ieșit” — strâns într-un rând de fețe mici; la apăsare, lista completă.
function DeadRow({ label, rows }) {
  const [open, setOpen] = useState(false);
  if (rows.length === 0) return null;
  return (
    <div style={{ ...s.tier, ...s.tierDead, cursor: "pointer", alignItems: open ? "flex-start" : "center" }} onClick={() => setOpen((o) => !o)}>
      <div style={s.tierLabel}>
        <span style={s.tierIcon}>❌</span>
        <span style={{ ...s.tierCount, color: color.textSecondary }}>{rows.length}</span>
        <span style={{ ...s.tierName, color: color.textFaint }}>{label}</span>
      </div>
      {open ? (
        <div style={s.chips}>{rows.map((r) => <PlayerChip key={r.uid} row={r} tone="dead" />)}</div>
      ) : (
        <div style={s.deadStack}>
          {rows.slice(0, 9).map((r) => (
            <span key={r.uid} style={{ ...s.deadStackAv, ...(r.me ? s.meBorder : null) }}>
              <span style={{ ...s.deadFilter, display: "block" }}><PlayerAvatar avatarId={r.avatarId} nickname={r.nickname} size={20} /></span>
            </span>
          ))}
          {rows.length > 9 && <span style={s.deadMore}>+{rows.length - 9}</span>}
        </div>
      )}
      <span style={s.deadToggle}>{open ? "▲" : "▼"}</span>
    </div>
  );
}

function PlayerChip({ row, tone }) {
  const size = tone === "exact" ? 30 : tone === "alive" ? 26 : 22;
  const dead = tone === "dead";
  return (
    <div style={{ ...s.chip, animation: "plChipIn 320ms ease-out" }}>
      <div style={{ ...s.chipAv, width: size, height: size, ...(tone === "exact" ? s.chipAvExact : null), ...(row.me ? s.chipAvMe : null) }}>
        <div style={dead ? s.deadFilter : undefined}>
          <PlayerAvatar avatarId={row.avatarId} nickname={row.nickname} size={size} />
        </div>
        {row.joker && <span style={s.jokerBadge}>🃏</span>}
      </div>
      <div style={{ ...s.chipName, color: dead ? color.textFaint : color.textPrimary }}>{row.me ? "TU" : row.nickname}</div>
      <div style={s.chipLine}>
        <span style={{ color: tone === "exact" ? color.goldLight : dead ? color.textFaint : color.textSecondary }}>{row.scoreA}-{row.scoreB}</span>
        {row.pts > 0 && <span style={{ ...s.chipPts, color: tone === "exact" ? color.goldLight : color.green }}> +{row.pts}</span>}
      </div>
    </div>
  );
}

function LiveKeyframes() {
  return (
    <style>{`
      @keyframes plChipIn { from { opacity: 0; transform: translateY(5px) scale(0.92); } to { opacity: 1; transform: none; } }
      @keyframes plPulse { 0% { box-shadow: 0 0 0 0 rgba(229,72,77,0.7); } 70% { box-shadow: 0 0 0 7px rgba(229,72,77,0); } 100% { box-shadow: 0 0 0 0 rgba(229,72,77,0); } }
      @keyframes plScorePop { 0% { transform: scale(1); } 25% { transform: scale(1.45); color: #FFE08A; text-shadow: 0 0 24px rgba(255,214,120,0.9); } 100% { transform: scale(1); } }
      @keyframes plGoalIn { 0% { opacity: 0; transform: scale(0.6); } 18% { opacity: 1; transform: scale(1.08); } 30% { transform: scale(1); } 85% { opacity: 1; } 100% { opacity: 0; } }
      @keyframes plRecentGlow { 0%, 100% { box-shadow: 0 0 0 0 rgba(255,214,120,0), 0 0 16px -6px rgba(255,214,120,0.35); } 50% { box-shadow: 0 0 0 1px rgba(255,214,120,0.55), 0 0 30px -4px rgba(255,214,120,0.6); } }
      @keyframes plBannerIn { 0% { opacity: 0; transform: translate(-50%, -120%); } 8% { opacity: 1; transform: translate(-50%, 0); } 92% { opacity: 1; transform: translate(-50%, 0); } 100% { opacity: 0; transform: translate(-50%, -120%); } }
      @keyframes plShimmer { 0% { background-position: -150% 0; } 100% { background-position: 250% 0; } }
    `}</style>
  );
}

const s = {
  page: { minHeight: "100vh", background: color.bgBase },
  wrap: { maxWidth: 480, margin: "0 auto", padding: "0 14px 28px" },
  centerNote: { textAlign: "center", color: color.textFaint, fontSize: 13, padding: "60px 20px", fontFamily: font.body },
  list: { display: "flex", flexDirection: "column", gap: 10, marginTop: 8 },
  pageNote: { marginTop: 8, textAlign: "center", fontSize: 9.5, color: color.textFaint, fontFamily: font.body, lineHeight: 1.5 },
  sectionLabel: { marginTop: 22, color: color.textSecondary, fontSize: 10.5, fontWeight: 800, letterSpacing: "0.08em", fontFamily: font.body, textAlign: "center" },

  // bannerul de gol
  banner: {
    position: "fixed", top: 10, left: "50%", transform: "translateX(-50%)", zIndex: 1000, width: "calc(100% - 20px)", maxWidth: 460,
    display: "flex", alignItems: "center", gap: 10, padding: "9px 12px", borderRadius: 16, cursor: "pointer",
    background: "radial-gradient(80% 140% at 12% 50%, rgba(255,214,120,0.28), transparent 60%), rgba(12,16,28,0.97)",
    border: "1px solid rgba(255,214,120,0.75)", boxShadow: "0 0 30px -6px rgba(255,214,120,0.6), 0 14px 30px -10px rgba(0,0,0,0.8)",
    animation: "plBannerIn 7s ease-out forwards",
  },
  bannerBall: { fontSize: 26, lineHeight: 1, filter: "drop-shadow(0 0 8px rgba(255,214,120,0.7))" },
  bannerTitle: {
    fontFamily: font.display, fontSize: 17, fontWeight: 700, letterSpacing: "0.04em", lineHeight: 1.1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
    background: "linear-gradient(90deg, #FFF6D9, #E8C766, #FFF6D9, #D4AF37)", backgroundSize: "200% 100%",
    WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent", animation: "plShimmer 1.6s linear infinite",
  },
  bannerLine: { marginTop: 2, fontSize: 11, color: color.textSecondary, fontFamily: font.body, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
  bannerEffect: { marginTop: 2, fontSize: 11, fontWeight: 800, fontFamily: font.body },
  bannerGo: { flexShrink: 0, fontSize: 10.5, fontWeight: 900, color: color.goldLight, fontFamily: font.body, letterSpacing: "0.04em" },

  // situația ta + clasament live
  mineWrap: { marginTop: 8 },
  mineRankLbl: { fontSize: 8, fontWeight: 800, letterSpacing: "0.1em", color: color.textFaint, fontFamily: font.body },
  mineRank: { fontFamily: font.display, fontSize: 26, fontWeight: 700, color: color.goldLight, lineHeight: 1, display: "flex", alignItems: "baseline", justifyContent: "flex-end", gap: 4 },
  mineShift: { fontFamily: font.body, fontSize: 10, fontWeight: 900, borderRadius: 6, padding: "1px 4px", lineHeight: "14px", alignSelf: "center" },
  table: {
    marginTop: 6, padding: "8px 8px 6px", borderRadius: radius.md, background: "rgba(8,12,22,0.85)",
    border: "1px solid rgba(232,199,102,0.25)", animation: "plChipIn 260ms ease-out",
  },
  tableTitle: { fontSize: 9, fontWeight: 800, letterSpacing: "0.1em", color: color.goldLight, fontFamily: font.body, textAlign: "center", marginBottom: 6 },
  tRow: {
    display: "grid", gridTemplateColumns: "18px 26px 24px minmax(0,1fr) 44px 50px 52px", alignItems: "center", gap: 4,
    padding: "3px 4px", borderRadius: 8, fontFamily: font.body, fontSize: 11,
  },
  tRowMe: { background: "rgba(255,255,255,0.08)", boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.35)" },
  tRowPodium: { background: "linear-gradient(90deg, rgba(232,199,102,0.12), transparent)" },
  tRank: { fontFamily: font.display, fontWeight: 700, color: color.textPrimary, textAlign: "center" },
  tShift: { fontSize: 9.5, fontWeight: 900, textAlign: "center", borderRadius: 6, padding: "1px 0", lineHeight: "14px" },
  upPill: { color: "#7EE35B", background: "rgba(126,227,91,0.16)", border: "1px solid rgba(126,227,91,0.45)" },
  downPill: { color: "#FF6B70", background: "rgba(255,107,112,0.14)", border: "1px solid rgba(255,107,112,0.45)" },
  samePill: { color: color.textFaint },
  tAv: { lineHeight: 0 },
  tName: { color: color.textPrimary, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
  tLive: { fontSize: 10, fontWeight: 800, textAlign: "right" },
  tTotal: { fontFamily: font.display, fontWeight: 700, color: "#fff", textAlign: "right", fontVariantNumeric: "tabular-nums" },
  tBonus: { fontSize: 9.5, fontWeight: 900, textAlign: "right", whiteSpace: "nowrap" },
  tNote: { marginTop: 5, fontSize: 8.5, color: color.textFaint, fontFamily: font.body, textAlign: "center", lineHeight: 1.4 },

  mine: {
    display: "flex", alignItems: "center", gap: 10, padding: "9px 12px", borderRadius: radius.md,
    background: "linear-gradient(100deg, rgba(232,199,102,0.16), rgba(232,199,102,0.03) 60%)", border: "1px solid rgba(232,199,102,0.35)",
  },
  mineAvatar: { borderRadius: "50%", border: "2px solid #E8C766", lineHeight: 0, flexShrink: 0 },
  mineTitle: { fontSize: 9.5, fontWeight: 800, letterSpacing: "0.12em", color: color.goldLight, fontFamily: font.body },
  mineCounts: { display: "flex", gap: 9, fontSize: 11.5, fontWeight: 700, fontFamily: font.body, marginTop: 2, flexWrap: "wrap" },
  minePts: { textAlign: "right", flexShrink: 0 },
  minePtsNum: { fontFamily: font.display, fontSize: 22, fontWeight: 700, color: color.goldLight, lineHeight: 1 },
  minePtsLbl: { fontSize: 8.5, color: color.textFaint, fontFamily: font.body, marginTop: 2 },

  // card
  card: { position: "relative", overflow: "hidden", borderRadius: 16, border: "1px solid", padding: "9px 10px 8px", scrollMarginTop: 64 },
  accent: { position: "absolute", top: 0, left: 0, right: 0, height: 2, opacity: 0.9 },
  cardHead: { display: "flex", alignItems: "center", gap: 6, marginBottom: 6 },
  compPill: {
    display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 8px", borderRadius: 999, border: "1px solid",
    fontSize: 9, fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase", fontFamily: font.body,
    maxWidth: "52%", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
  },
  compDot: { width: 6, height: 6, borderRadius: "50%", flexShrink: 0 },
  featPill: {
    padding: "3px 8px", borderRadius: 999, border: `1px solid ${color.goldBorder}`, background: "rgba(212,175,55,0.16)",
    color: color.goldLight, fontSize: 9.5, fontWeight: 800, fontFamily: font.body, whiteSpace: "nowrap",
  },
  livePill: {
    display: "inline-flex", alignItems: "center", gap: 6, padding: "2px 9px 2px 7px", borderRadius: 999,
    background: "rgba(229,72,77,0.16)", border: "1px solid rgba(229,72,77,0.5)", color: "#fff",
    fontFamily: font.display, fontSize: 13.5, fontWeight: 700, lineHeight: 1.2,
  },
  liveDot: { width: 7, height: 7, borderRadius: "50%", background: "#E5484D", animation: "plPulse 1.6s infinite" },
  endPill: {
    padding: "2px 9px", borderRadius: 999, background: "rgba(240,147,12,0.14)", border: "1px solid rgba(240,147,12,0.45)",
    color: "#F0A94E", fontFamily: font.display, fontSize: 12.5, fontWeight: 700,
  },
  betBuilderStrip: {
    background: "rgba(194,68,68,0.14)", border: "1px solid #C24444", borderRadius: radius.sm,
    padding: "4px 8px", fontSize: 9.5, fontWeight: 700, color: "#E8837A", textAlign: "center", marginBottom: 6, fontFamily: font.body,
  },
  higherLowerStrip: {
    background: "rgba(139,217,87,0.12)", border: `1px solid ${color.greenBorder}`, borderRadius: radius.sm,
    padding: "4px 8px", fontSize: 9.5, fontWeight: 700, color: color.green, textAlign: "center", marginBottom: 6, fontFamily: font.body,
  },

  // tabela
  board: { position: "relative", display: "grid", gridTemplateColumns: "minmax(0,1fr) auto minmax(0,1fr)", alignItems: "start", gap: 4 },
  teamCol: { display: "flex", flexDirection: "column", alignItems: "center", minWidth: 0, textAlign: "center" },
  logoRing: {
    width: 34, height: 34, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center",
    background: "radial-gradient(circle at 50% 35%, rgba(255,255,255,0.12), rgba(255,255,255,0.02) 70%)", border: "1px solid rgba(255,255,255,0.1)",
  },
  teamName: {
    marginTop: 3, marginBottom: 1, color: color.textPrimary, fontFamily: font.display, fontSize: 11.5, fontWeight: 600,
    textTransform: "uppercase", letterSpacing: "0.02em", lineHeight: 1.15, maxWidth: "100%",
    whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
  },
  line: { fontSize: 9.5, color: color.textSecondary, fontFamily: font.body, lineHeight: 1.3, maxWidth: "100%" },
  lineRed: { fontSize: 9.5, color: "#F0757A", fontFamily: font.body, lineHeight: 1.3, maxWidth: "100%" },
  lineName: { color: color.textPrimary, fontWeight: 600 },
  lineNameNew: { color: "#FFE08A", fontWeight: 700 },
  newTag: {
    display: "inline-block", marginLeft: 4, padding: "0 4px", borderRadius: 4, fontSize: 7.5, fontWeight: 900, letterSpacing: "0.05em",
    color: "#1a1206", background: "linear-gradient(180deg, #FFF6D9, #E8C766)", verticalAlign: 1, lineHeight: "12px",
  },
  newGoalPill: {
    padding: "2px 7px", borderRadius: 999, background: "linear-gradient(180deg, rgba(255,224,138,0.3), rgba(232,199,102,0.14))",
    border: "1px solid rgba(255,214,120,0.7)", color: "#FFE08A", fontSize: 9, fontWeight: 900, fontFamily: font.body, whiteSpace: "nowrap",
  },
  scoreCol: { display: "flex", flexDirection: "column", alignItems: "center", minWidth: 96, paddingTop: 1 },
  scoreRow: { display: "flex", alignItems: "center", gap: 5 },
  scoreNum: {
    display: "inline-block", fontFamily: font.display, fontSize: 36, fontWeight: 700, color: "#fff", lineHeight: 1,
    textShadow: "0 0 16px rgba(232,199,102,0.35)", fontVariantNumeric: "tabular-nums",
  },
  scoreSep: { fontFamily: font.display, fontSize: 24, color: "rgba(255,255,255,0.35)", lineHeight: 1, marginTop: -3 },
  phase: { marginTop: 4, fontSize: 9, fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", color: color.textSecondary, fontFamily: font.body },
  miniStats: { marginTop: 5, display: "flex", gap: 7, fontSize: 10.5, fontWeight: 700, color: color.textSecondary, fontFamily: font.body, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" },
  goalOverlay: {
    position: "absolute", inset: -4, minHeight: 70, borderRadius: 12, display: "flex", flexDirection: "column",
    alignItems: "center", justifyContent: "center", pointerEvents: "none", zIndex: 2,
    background: "radial-gradient(75% 85% at 50% 50%, rgba(255,214,120,0.30), rgba(12,16,28,0) 70%), rgba(12,16,28,0.97)",
    border: "1px solid rgba(255,214,120,0.6)", animation: "plGoalIn 6.4s ease-out forwards",
  },
  goalWord: {
    fontFamily: font.display, fontSize: 34, fontWeight: 700, letterSpacing: "0.06em", lineHeight: 1,
    background: "linear-gradient(90deg, #FFF6D9, #E8C766, #FFF6D9, #D4AF37)", backgroundSize: "200% 100%",
    WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent", animation: "plShimmer 1.6s linear infinite",
    filter: "drop-shadow(0 0 12px rgba(255,214,120,0.6))",
  },
  goalWho: { marginTop: 3, fontSize: 11, fontWeight: 800, color: "#fff", letterSpacing: "0.04em", fontFamily: font.body },

  // bara de timp + cine nimerește cornerele/cartonașele
  track: { position: "relative", height: 3, borderRadius: 3, background: "rgba(255,255,255,0.08)", margin: "7px 2px 0" },
  trackFill: { position: "absolute", left: 0, top: 0, bottom: 0, borderRadius: 3, background: "linear-gradient(90deg, #B3121F, #E5484D 60%, #E8C766)" },
  trackHt: { position: "absolute", left: "50%", top: -2, width: 2, height: 7, background: "rgba(255,255,255,0.35)", borderRadius: 1 },
  trackHead: { position: "absolute", top: -2.5, width: 8, height: 8, borderRadius: "50%", background: "#FFE08A", boxShadow: "0 0 10px 2px rgba(255,214,120,0.8)" },
  hits: { marginTop: 5, fontSize: 9.5, color: color.textFaint, fontFamily: font.body, textAlign: "center", lineHeight: 1.35, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
  hitNames: { color: color.goldLight, fontWeight: 700 },

  // niveluri — câte un rând
  tier: { display: "flex", alignItems: "center", gap: 6, marginTop: 6, borderRadius: 12, padding: "5px 6px" },
  tierExact: {
    background: "linear-gradient(90deg, rgba(232,199,102,0.18), rgba(232,199,102,0.04))", border: "1px solid rgba(232,199,102,0.45)",
    boxShadow: "0 0 18px -8px rgba(232,199,102,0.55), inset 0 1px 0 rgba(255,246,217,0.12)",
  },
  tierAlive: { background: "rgba(139,217,87,0.06)", border: "1px solid rgba(139,217,87,0.22)" },
  tierDead: { background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)" },
  tierLabel: { width: 40, flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "center", lineHeight: 1.05 },
  tierIcon: { fontSize: 11 },
  tierCount: { fontFamily: font.display, fontSize: 17, fontWeight: 700 },
  tierName: { fontSize: 7.5, fontWeight: 800, letterSpacing: "0.06em", fontFamily: font.body, whiteSpace: "nowrap" },
  tierEmpty: { flex: 1, fontSize: 10, color: color.textFaint, fontFamily: font.body },
  chips: { flex: 1, display: "flex", flexWrap: "wrap", gap: "4px 0", minWidth: 0 },
  chip: { width: 49, textAlign: "center", minWidth: 0 },
  chipAv: { position: "relative", margin: "0 auto 2px", borderRadius: "50%", lineHeight: 0 },
  chipAvExact: { boxShadow: "0 0 0 2px #E8C766, 0 0 12px 2px rgba(232,199,102,0.55)" },
  chipAvMe: { boxShadow: "0 0 0 2px #fff, 0 0 10px 2px rgba(255,255,255,0.45)" },
  deadFilter: { filter: "grayscale(0.9) brightness(0.7)", lineHeight: 0 },
  jokerBadge: { position: "absolute", right: -5, bottom: -3, fontSize: 10, lineHeight: 1, filter: "drop-shadow(0 1px 2px rgba(0,0,0,0.8))" },
  chipName: { fontSize: 8.5, fontWeight: 700, fontFamily: font.body, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", padding: "0 1px", lineHeight: 1.2 },
  chipLine: { fontSize: 9, fontWeight: 700, fontFamily: font.display, lineHeight: 1.2, whiteSpace: "nowrap" },
  chipPts: { fontFamily: font.body, fontWeight: 800, fontSize: 8.5 },
  deadStack: { flex: 1, display: "flex", alignItems: "center", minWidth: 0, overflow: "hidden", paddingRight: 6 },
  deadStackAv: { lineHeight: 0, borderRadius: "50%", border: "1.5px solid rgba(10,14,24,0.95)", marginRight: -6 },
  meBorder: { border: "1.5px solid #fff" },
  deadMore: { marginLeft: 10, fontSize: 9.5, color: color.textSecondary, fontFamily: font.body, flexShrink: 0 },
  deadToggle: { fontSize: 9, color: color.textSecondary, flexShrink: 0, padding: "0 4px", alignSelf: "center" },

  smallNote: { textAlign: "center", color: color.textFaint, fontSize: 11, fontFamily: font.body, padding: "8px 0 2px" },
};
