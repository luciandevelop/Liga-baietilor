import { getTodayContent } from "../feedContent/todayContent";
import { color, font, radius } from "../matchdayTheme";

// ── Cardul „AZI” din Home: Curiozitatea zilei + În această zi.
// Conținut static (feedContent/todayContent.js), ales după data LOCALĂ a
// telefonului — zero citiri Firestore. `now` vine din Home (useNow), deci
// cardul se schimbă singur la miezul nopții, fără reîncărcare. ──
export default function TodayCard({ now }) {
  const { dateLabel, curiosity, onThisDay } = getTodayContent(new Date(now || Date.now()));
  if (!curiosity && !onThisDay) return null;
  return (
    <div style={s.card}>
      <div style={s.head}>
        <span style={s.badge}>AZI</span>
        <span style={s.date}>{dateLabel}</span>
      </div>

      {onThisDay && (
        <div style={s.block}>
          <div style={{ ...s.label, color: color.goldLight }}>
            📅 În această zi <span style={s.year}>· {onThisDay.year}</span>
          </div>
          <div style={s.history}>{onThisDay.text}</div>
        </div>
      )}

      {curiosity && onThisDay && <div style={s.divider} />}

      {curiosity && (
        <div style={s.block}>
          <div style={{ ...s.label, color: "#B98CFF" }}>💡 Curiozitatea zilei</div>
          <div style={s.curiosity}>{curiosity}</div>
        </div>
      )}
    </div>
  );
}

const s = {
  card: {
    background: color.surface, border: `1px solid ${color.border}`, borderRadius: radius.md,
    padding: "12px 13px", marginBottom: 10, display: "flex", flexDirection: "column", gap: 9,
  },
  head: { display: "flex", alignItems: "center", gap: 8 },
  badge: {
    fontFamily: font.display, fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", color: color.goldOn,
    background: color.goldGradient, borderRadius: 6, padding: "2px 7px", lineHeight: 1.3,
  },
  date: { fontSize: 11, fontWeight: 600, color: color.textSecondary, fontFamily: font.body },
  block: { display: "flex", flexDirection: "column", gap: 3 },
  label: { fontSize: 9, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", fontFamily: font.body },
  year: { fontFamily: font.display, fontSize: 11, letterSpacing: "0.02em" },
  curiosity: { fontSize: 12.5, fontWeight: 600, color: color.textPrimary, fontFamily: font.body, lineHeight: 1.4 },
  history: { fontSize: 12, color: "#C9CFDB", fontFamily: font.body, lineHeight: 1.4 },
  divider: { height: 1, background: color.borderSubtle },
};
