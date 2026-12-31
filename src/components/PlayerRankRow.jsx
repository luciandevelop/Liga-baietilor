import { color, font, radius } from "../theme";
import PlayerAvatar from "./PlayerAvatar";
import { IdentityLine, TeamBadge, useIdentity } from "./SeasonIdentity";
import { SEASON_THEME } from "../seasonTheme";
import { s5IdentityOfAvatar, S5_RANK } from "./SeasonS5";
import { s5CodeOf } from "../assets/avatars";

const MEDAL = { 1: "🥇", 2: "🥈", 3: "🥉" };

export default function PlayerRankRow({ uid, rank, nickname, avatarId, pointsFromMatches, rankingBonus, totalPoints, surprisePoints, previewBonus, onClick, top3, showBonus = true, throne: throneProp = false }) {
  // Tronul de Fier apare doar când liderul chiar are puncte (la startul sezonului toți au 0).
  const throne = throneProp && (Number(totalPoints) || 0) > 0;
  // Când etapa e activă (showBonus=false), "punctele reale" sunt DOAR cele
  // din meciuri — bonusul de poziție nu există încă vizual, nu doar
  // ascuns ca cifră separată în timp ce totalul îl include pe ascuns.
  const displayTotal = showBonus ? totalPoints : pointsFromMatches;
  // 🎄 Sezonul 4: tabăra + personajul (doar când sezonul e activ; altfel nimic nu se schimbă).
  const s4id = useIdentity(uid);
  // 🐺 Sezonul 5: casa vine din portretul jucătorului; locurile 1–3 = Tronul și cei doi de sub el.
  const S5 = SEASON_THEME === "s5";
  const id = S5 ? s5IdentityOfAvatar(avatarId) || s4id : s4id;
  const r5 = S5 ? (throne ? S5_RANK[rank] : rank <= 3 ? { roman: ["I", "II", "III"][rank - 1] } : null) : null;

  // 👑 Sezonul 5, locul 1: liderul apare chiar pe Tronul de Fier (poza lui pe tron), nu un tron mic lângă avatar.
  const tronCode = S5 && rank === 1 && throne ? s5CodeOf(avatarId) : null;
  if (S5 && rank === 1 && throne) {
    return (
      <button type="button" onClick={onClick} style={{ ...s.row, ...s.throneRow, cursor: onClick ? "pointer" : "default" }}>
        {tronCode && (
          <span style={{ ...s.throneImg, backgroundImage: `url(/s5/tron/${tronCode}.webp)` }}>
            <span style={s.throneFade} />
          </span>
        )}
        <span style={s.throneBody}>
          <span style={s.throneTitle}>👑 Pe Tronul de Fier</span>
          <span style={s.throneName}>{nickname}</span>
          {id && <span style={{ ...s.throneChar, color: id.team.text }}>{id.characterName}</span>}
          <span style={s.throneBottom}>
            {id && <img src={`/s5/mic_${id.teamId}.webp`} alt={id.team.label} title={id.team.label} width={28} height={28} style={{ width: 28, height: 28, objectFit: "contain", flexShrink: 0 }} />}
            {surprisePoints !== undefined && surprisePoints > 0 && <span style={s.surpriseBadge}>🎭 +{surprisePoints}p</span>}
            <span style={s.throneTotal}>{displayTotal}p</span>
          </span>
          {previewBonus != null && previewBonus !== 0 && (
            <span style={{ fontSize: 10.5, fontWeight: 700, color: previewBonus > 0 ? "#8BD957" : "#F0555A" }}>
              {previewBonus > 0 ? "+" : ""}{previewBonus}p dacă etapa s-ar termina acum
            </span>
          )}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        ...s.row,
        ...(top3 ? s.rowTop3 : {}),
        ...(id && !S5 ? {
          borderLeft: `3px solid ${id.team.c1}`, borderColor: top3 ? "rgba(232,199,102,0.35)" : "rgba(255,255,255,0.06)", borderLeftColor: id.team.c1,
          background: `linear-gradient(90deg, ${id.team.c1}33 0%, rgba(18,26,44,0.92) 42%, rgba(13,20,36,0.95) 100%)`,
          boxShadow: `inset 3px 0 12px -6px ${id.team.c1}`,
        } : {}),
        ...(S5 ? {
          borderLeft: `3px solid ${id ? id.team.c2 : "rgba(255,255,255,0.12)"}`,
          borderColor: rank === 1 ? "rgba(224,188,74,0.55)" : top3 ? "rgba(224,188,74,0.30)" : "rgba(255,255,255,0.07)", borderLeftColor: id ? id.team.c2 : "rgba(255,255,255,0.12)",
          background: rank === 1
            ? "linear-gradient(90deg, rgba(224,188,74,0.22) 0%, rgba(20,20,24,0.80) 55%, rgba(14,15,20,0.82) 100%)"
            : `linear-gradient(90deg, ${id ? id.team.c1 : "#20232b"}40 0%, rgba(18,19,24,0.74) 45%, rgba(14,15,20,0.78) 100%)`,
          boxShadow: rank === 1 ? "0 0 22px -6px rgba(224,188,74,0.55)" : "none",
          padding: rank === 1 ? "12px 12px" : undefined,
        } : {}),
        cursor: onClick ? "pointer" : "default",
      }}
    >
      <div style={s.mainLine}>
        {r5 ? (
          r5.icon
            ? <img src={r5.icon} alt="Locul 1" width={34} height={34} style={{ width: 34, height: 34, borderRadius: "50%", flexShrink: 0, boxShadow: "0 0 0 1.5px #E0BC4A, 0 0 14px rgba(224,188,74,0.6)" }} />
            : <span style={{ ...s.rank, width: 30, height: 30, borderRadius: "50%", display: "inline-flex", alignItems: "center", justifyContent: "center", border: "1.5px solid rgba(224,188,74,0.7)", fontFamily: "Cinzel, Georgia, serif", fontSize: r5.roman.length > 2 ? 10.5 : 12.5 }}>{r5.roman}</span>
        ) : <span style={s.rank}>{S5 ? `#${rank ?? "–"}` : MEDAL[rank] || `#${rank ?? "–"}`}</span>}
        <span style={id ? { borderRadius: "50%", boxShadow: `0 0 0 2px ${id.team.text}AA`, display: "inline-flex", flexShrink: 0 } : { display: "inline-flex", flexShrink: 0 }}>
          <PlayerAvatar avatarId={avatarId} nickname={nickname} size={26} />
        </span>
        {S5 && (id || r5) ? (
          <span style={s.nameCol}>
            <span style={{ ...s.name, flex: "none" }}>{nickname}</span>
            <span style={{ fontSize: 9.5, fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {r5?.title && <span style={{ color: "#E0BC4A" }}>{r5.title}</span>}
              {r5?.title && id && <span style={{ color: "#6f7480" }}> · </span>}
              {id && <span style={{ color: id.team.text }}>{id.characterName}</span>}
            </span>
          </span>
        ) : id ? (
          <span style={s.nameCol}>
            <span style={{ ...s.name, flex: "none" }}>{nickname}</span>
            <IdentityLine uid={uid} showTeam={false} style={{ fontSize: 9.5 }} />
          </span>
        ) : (
          <span style={s.name}>{nickname}</span>
        )}
        {S5 ? (id && <img src={`/s5/mic_${id.teamId}.webp`} alt={id.team.label} title={id.team.label} width={26} height={26} style={{ width: 26, height: 26, objectFit: "contain", flexShrink: 0 }} />) : <TeamBadge uid={uid} compact />}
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
  throneRow: {
    flexDirection: "row", gap: 0, padding: 0, position: "relative", overflow: "hidden", minHeight: 138,
    border: "1px solid rgba(224,188,74,0.65)", borderRadius: 16,
    background: "linear-gradient(90deg, #1a150b 0%, #121216 60%, #0e0f14 100%)",
    boxShadow: "0 0 28px -6px rgba(224,188,74,0.6), inset 0 0 0 1px rgba(224,188,74,0.12)",
  },
  throneImg: {
    position: "relative", width: 124, flexShrink: 0, alignSelf: "stretch",
    backgroundSize: "170%", backgroundPosition: "50% 14%", backgroundRepeat: "no-repeat",
  },
  throneFade: { position: "absolute", inset: 0, background: "linear-gradient(90deg, rgba(0,0,0,0) 55%, #15130e 100%)" },
  throneBody: { flex: 1, minWidth: 0, display: "flex", flexDirection: "column", justifyContent: "center", gap: 3, padding: "12px 14px 12px 8px" },
  throneTitle: { fontFamily: "Cinzel, Georgia, serif", fontWeight: 800, fontSize: 10.5, letterSpacing: "0.14em", textTransform: "uppercase", color: "#E0BC4A" },
  throneName: { fontFamily: "Cinzel, Georgia, serif", fontWeight: 900, fontSize: 21, lineHeight: 1.1, color: "#fff", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
  throneChar: { fontSize: 10.5, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
  throneBottom: { display: "flex", alignItems: "center", gap: 8, marginTop: 6 },
  throneTotal: { marginLeft: "auto", fontFamily: font.display, fontWeight: 800, fontSize: 24, color: "#F3D98A", textShadow: "0 0 14px rgba(224,188,74,0.45)" },
  total: {
    fontSize: 14.5, fontWeight: 700, color: color.goldLight, flexShrink: 0, width: 54,
    textAlign: "right", fontFamily: font.display,
  },
};
