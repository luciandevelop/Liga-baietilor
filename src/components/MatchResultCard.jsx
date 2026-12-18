import { useState } from "react";
import MatchCompactCard from "./MatchCompactCard";
import NumericStepper from "./NumericStepper";
import CompetitionHeaderStrip from "./CompetitionHeaderStrip";
import { MATCH_STATUSES, MATCH_STATUS_LABEL, MATCH_STATUS_TONE, getMatchStatus } from "../utils/matchStatus";
import { getCompetitionTheme } from "../competitionThemes";
import { color, font, radius } from "../theme";

export default function MatchResultCard({ match, onSave, onChangeStatus, disabled }) {
  const [scoreA, setScoreA] = useState(match.realScoreA ?? 0);
  const [scoreB, setScoreB] = useState(match.realScoreB ?? 0);
  const [corners, setCorners] = useState(match.realCorners ?? 8);
  const [cards, setCards] = useState(match.realCards ?? 3);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("idle"); // idle | success | error
  const [error, setError] = useState("");
  const [statusSaving, setStatusSaving] = useState(false);
  const [statusError, setStatusError] = useState("");

  async function handleSave() {
    setSaving(true);
    setStatus("idle");
    setError("");
    try {
      await onSave({
        realScoreA: scoreA === "" ? undefined : Number(scoreA),
        realScoreB: scoreB === "" ? undefined : Number(scoreB),
        realCorners: corners === "" ? undefined : Number(corners),
        realCards: cards === "" ? undefined : Number(cards),
      });
      setStatus("success");
    } catch (err) {
      console.error(err);
      setStatus("error");
      setError(err.message || err.code);
    } finally {
      setSaving(false);
    }
  }

  // Orice tranziție e permisă, fără flux impus — status și scor rămân
  // independente (schimbarea statusului NU atinge realScoreA/B/etc).
  async function handleStatusClick(newStatus) {
    if (newStatus === matchStatus || statusSaving || disabled) return;
    setStatusSaving(true);
    setStatusError("");
    try {
      await onChangeStatus(newStatus);
    } catch (err) {
      console.error(err);
      setStatusError(err.message || err.code);
    } finally {
      setStatusSaving(false);
    }
  }

  const hasResult = match.realScoreA !== null && match.realScoreA !== undefined;
  const matchStatus = getMatchStatus(match);
  // Aceeași identitate ca în Home — o singură sursă (competitionThemes.js).
  const theme = getCompetitionTheme(match.competitionId);

  return (
    <div style={{
      ...s.card,
      border: `1px solid ${theme.borderColor}`,
      background: color.surface,
      boxShadow: `0 0 18px -4px ${theme.glowColor}, 0 14px 26px -14px rgba(0,0,0,0.6)`,
      overflow: "hidden",
    }}>
      <CompetitionHeaderStrip match={match} />
      <div style={{ padding: "14px 12px 14px" }}>
      <MatchCompactCard
        homeTeam={match.homeTeam}
        awayTeam={match.awayTeam}
        right={hasResult ? <span style={s.savedTag}>Salvat</span> : null}
      />

      <div style={s.statusRow}>
        {MATCH_STATUSES.map((st) => {
          const tone = MATCH_STATUS_TONE[st];
          const active = st === matchStatus;
          return (
            <button
              key={st}
              type="button"
              disabled={disabled || statusSaving}
              onClick={() => handleStatusClick(st)}
              style={{
                ...s.statusBtn,
                background: active ? tone.bg : "transparent",
                color: active ? tone.fg : color.textMuted,
                border: `1px solid ${active ? tone.fg : color.border}`,
              }}
            >
              {MATCH_STATUS_LABEL[st]}
            </button>
          );
        })}
      </div>
      {statusError && <div style={s.err}>{statusError}</div>}

      {match.liveApiScoreA != null && match.liveApiScoreB != null && (() => {
        // Cornerele și cartonașele citite automat (ESPN), dacă există.
        // Cartonașe = regula noastră (galben 1, roșu direct 2), calculată la citire.
        const st = match.liveApiStats || {};
        const apiCorners = st.corners && st.corners.home != null && st.corners.away != null ? st.corners.home + st.corners.away : null;
        const apiCards = st.cardsTotal != null ? st.cardsTotal : null;
        // După o salvare, blocul rămâne vizibil DOAR dacă ce a citit ESPN diferă
        // de ce e salvat (ex.: s-a salvat din greșeală 0–0 în timpul meciului).
        const differs = match.realScoreA !== match.liveApiScoreA || match.realScoreB !== match.liveApiScoreB
          || (apiCorners != null && match.realCorners !== apiCorners)
          || (apiCards != null && match.realCards !== apiCards);
        if (hasResult && !differs) return null;
        return (
          <div style={s.apiSuggestBox}>
            <span style={s.apiSuggestText}>
              {hasResult ? "ESPN diferă de ce e salvat: " : "API: "}{match.liveApiScoreA}–{match.liveApiScoreB}
              {apiCorners != null ? ` · 🚩 ${apiCorners}${st.cornersAt != null ? ` (la ${st.cornersAt}')` : ""}` : ""}
              {apiCards != null ? ` · 🟨 ${apiCards}` : ""}
              {match.liveApiStatus ? ` (${match.liveApiStatus})` : ""}
            </span>
            <button
              type="button"
              style={s.apiSuggestBtn}
              disabled={disabled || saving}
              onClick={() => {
                setScoreA(match.liveApiScoreA); setScoreB(match.liveApiScoreB);
                if (apiCorners != null) setCorners(apiCorners);
                if (apiCards != null) setCards(apiCards);
                setStatus("idle"); // butonul revine la „Salvează”, ca să se vadă că mai trebuie salvat
              }}
            >
              {apiCorners != null || apiCards != null ? "Preia tot" : "Preia scorul"}
            </button>
          </div>
        );
      })()}

      <div style={s.inputsBox}>
        <div style={s.scoreRow}>
          <NumericStepper value={scoreA} onChange={(v) => setScoreA(v)} disabled={disabled || saving} />
          <span style={s.dash}>–</span>
          <NumericStepper value={scoreB} onChange={(v) => setScoreB(v)} disabled={disabled || saving} />
        </div>
        <div style={s.smallRow}>
          <NumericStepper label="CORNERE" value={corners} onChange={(v) => setCorners(v)} disabled={disabled || saving} />
          <NumericStepper label="CARTONAȘE" value={cards} onChange={(v) => setCards(v)} disabled={disabled || saving} />
        </div>
        <button type="button" style={s.saveBtn} disabled={disabled || saving} onClick={handleSave}>
          {saving ? "…" : status === "success" ? "✓ Salvat" : "Salvează"}
        </button>
        {status === "error" && <div style={s.err}>{error}</div>}
      </div>
      </div>
    </div>
  );
}

const s = {
  card: {
    background: color.surface, borderRadius: radius.lg, overflow: "hidden",
  },
  savedTag: {
    fontSize: 9.5, fontWeight: 800, color: color.green, background: color.greenBg,
    border: `1px solid ${color.greenBorder}`, borderRadius: 999, padding: "3px 8px", whiteSpace: "nowrap",
  },
  inputsBox: { marginTop: 12, paddingTop: 12, borderTop: `1px solid ${color.borderSubtle}` },
  apiSuggestBox: {
    marginTop: 10, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8,
    background: "rgba(139,217,87,0.08)", border: "1px solid rgba(139,217,87,0.3)", borderRadius: radius.sm, padding: "7px 10px",
  },
  apiSuggestText: { fontSize: 10.5, color: "#8BD957", fontFamily: font.body, fontWeight: 700 },
  apiSuggestBtn: {
    fontSize: 10, fontWeight: 800, color: "#0A0E1A", background: "#8BD957", border: "none",
    borderRadius: 999, padding: "4px 10px", cursor: "pointer", fontFamily: font.body, whiteSpace: "nowrap",
  },
  statusRow: { display: "flex", flexWrap: "wrap", gap: 5, marginTop: 10 },
  statusBtn: {
    fontSize: 9.5, fontWeight: 700, letterSpacing: "0.02em", borderRadius: 999, padding: "4px 9px",
    cursor: "pointer", fontFamily: font.body, whiteSpace: "nowrap",
  },
  scoreRow: { display: "flex", alignItems: "center", justifyContent: "center", gap: 16 },
  dash: { fontSize: 16, color: color.textFaint, fontWeight: 800, fontFamily: font.display },
  smallRow: { display: "flex", justifyContent: "center", gap: 20, marginTop: 14 },
  saveBtn: {
    width: "100%", marginTop: 14, background: color.goldGradient, color: color.goldOn,
    border: "none", borderRadius: radius.sm, padding: "10px 0", fontSize: 12.5, fontWeight: 800, cursor: "pointer", fontFamily: font.body,
  },
  err: { marginTop: 8, fontSize: 11.5, color: color.red, textAlign: "center" },
};
