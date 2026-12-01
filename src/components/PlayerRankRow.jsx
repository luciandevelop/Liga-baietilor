import { color, font, radius } from "../theme";
import PlayerAvatar from "./PlayerAvatar";
import { IdentityLine, TeamBadge, useIdentity } from "./SeasonIdentity";

const MEDAL = { 1: "🥇", 2: "🥈", 3: "🥉" };

export default function PlayerRankRow({ uid, rank, nickname, avatarId, pointsFromMatches, rankingBonus, totalPoints, surprisePoints, previewBonus, onClick, top3, showBonus = true }) {
  // Când etapa e activă (showBonus=false), "punctele reale" sunt DOAR cele
  // din meciuri — bonusul de poziție nu există încă vizual, nu doar
  // ascuns ca cifră separată în timp ce totalul îl include pe ascuns.
  const displayTotal = showBonus ? totalPoints : pointsFromMatches;
  // 🎄 Sezonul 4: tabăra + personajul (doar când sezonul e activ; altfel nimic nu se schimbă).
  const id = useIdentity(uid);

  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        ...s.row,
        ...(top3 ? s.rowTop3 : {}),
        ...(id ? {
          borderLeft: `3px solid ${id.team.c1}`, borderColor: top3 ? "rgba(232,199,102,0.35)" : "rgba(255,255,255,0.06)", borderLeftColor: id.team.c1,
          background: `linear-gradient(90deg, ${id.team.c1}33 0%, rgba(18,26,44,0.92) 42%, rgba(13,20,36,0.95) 100%)`,
          boxShadow: `inset 3px 0 12px -6px ${id.team.c1}`,
        } : {}),
        cursor: onClick ? "pointer" : "default",
      }}
    >
      <div style={s.mainLine}>
        <span style={s.rank}>{MEDAL[rank] || `#${rank ?? "–"}`}</span>
        <span style={id ? { borderRadius: "50%", boxShadow: `0 0 0 2px ${id.team.text}AA`, display: "inline-flex", flexShrink: 0 } : { display: "inline-flex", flexShrink: 0 }}>
          <PlayerAvatar avatarId={avatarId} nickname={nickname} size={26} />
        </span>
        {id ? (
          <span style={s.nameCol}>
            <span style={{ ...s.name, flex: "none" }}>{nickname}</span>
            <IdentityLine uid={uid} showTeam={false} style={{ fontSize: 9.5 }} />
          </span>
        ) : (
          <span style={s.name}>{nickname}</span>
        )}
        <TeamBadge uid={uid} compact />
        {showBonus && pointsFromMatches !== undefined && <span style={s.pts}>{pointsFromMatches}p</span>}
        {showBonus && rankingBonus !== undefined && (
          <span style={{ ...s.bonus, color: rankingBonus >= 0 ? color.green : color.red }}>
            {rankingBonus >= 0 ? "+" : ""}{rankingBonus}p
          </span>
        )}
        {surprisePoints !== undefined && surprisePoints > 0 && (
          <span style={s.surpriseBadge}>🎭 +{surprisePoints}p</span>
        )}
        <span style={s.total}>{displayTotal}p</span>
      </div>

      {/* Preview bonus poziție — pe rând SEPARAT, sub scor, text complet.
          STRICT informativ — NU e adunat în cifra de mai sus, cât timp
          etapa e LIVE. Cerut explicit în acest format, nu badge compact. */}
      {previewBonus != null && previewBonus !== 0 && (
        <div style={{ ...s.previewLine, color: previewBonus > 0 ? "#8BD957" : "#F0555A" }}>
          {previewBonus > 0 ? "+" : ""}{previewBonus}p dacă etapa s-ar termina acum
        </div>
      )}
    </button>
  );
}

const s = {
  row: {
    display: "flex",
    flexDirection: "column",
    gap: 3,
    background: color.surfaceInset,
    border: `1px solid ${color.borderSubtle}`,
    borderRadius: radius.md,
    padding: "10px 12px",
    width: "100%",
    cursor: "pointer",
    textAlign: "left",
    fontFamily: font.body,
  },
  rowTop3: {
    background: "linear-gradient(90deg, rgba(201,162,39,0.10), rgba(201,162,39,0.02))",
    border: "1px solid rgba(201,162,39,0.28)",
  },
  mainLine: { display: "flex", alignItems: "center", gap: 9, width: "100%" },
  rank: { fontSize: 14, fontWeight: 800, color: color.gold, width: 30, flexShrink: 0, fontFamily: font.display },
  name: {
    fontSize: 13.5, fontWeight: 700, color: color.textPrimary, flex: 1, minWidth: 0,
    overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
  },
  nameCol: { display: "flex", flexDirection: "column", flex: 1, minWidth: 0, lineHeight: 1.2 },
  pts: { fontSize: 11.5, color: color.textMuted, flexShrink: 0 },
  bonus: { fontSize: 11.5, fontWeight: 700, flexShrink: 0, width: 44, textAlign: "right" },
  surpriseBadge: {
    fontSize: 10, fontWeight: 800, color: "#D4AF37", flexShrink: 0,
    background: "rgba(212,175,55,0.12)", border: "1px solid rgba(212,175,55,0.35)", borderRadius: 999, padding: "2px 6px",
  },
  previewLine: {
    fontSize: 11, fontWeight: 700, textAlign: "right", width: "100%", paddingRight: 2,
  },
  total: {
    fontSize: 14.5, fontWeight: 700, color: color.goldLight, flexShrink: 0, width: 54,
    textAlign: "right", fontFamily: font.display,
  },
};
