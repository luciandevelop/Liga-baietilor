import { Component, useEffect, useState } from "react";
import { listGeneralLeaderboard } from "../services/adminService";
import PlayerAvatar from "./PlayerAvatar";
import { color, font, radius, shadow } from "../matchdayTheme";

// 🎯 „Ținta ta” (Home): cine e FIX deasupra ta și cât îți lipsește, plus cine îți suflă în ceafă —
// în etapa curentă (live) și în General. Etapa folosește punctele deja încărcate pe Home (zero citiri);
// Generalul citește lista jucătorilor cel mult o dată la 10 minute pe telefon (cache local).

const CACHE_KEY = "pl_target_general_v1";
const TTL_MS = 10 * 60 * 1000;
let memo = null;

async function loadGeneralBase() {
  const now = Date.now();
  if (memo && now - memo.at < TTL_MS) return memo.rows;
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
    if (cached && Array.isArray(cached.rows) && now - cached.at < TTL_MS) { memo = cached; return cached.rows; }
  } catch { /* cache indisponibil — citim din nou */ }
  const all = await listGeneralLeaderboard(); // doar jucătorii activi, seasonPoints = etape + Speciale
  const rows = all.map((r) => ({ uid: r.uid, base: r.seasonPoints || 0, nickname: r.nickname || "Jucător", avatarId: r.avatarId ?? null }));
  memo = { at: now, rows };
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(memo)); } catch { /* ignorăm */ }
  return rows;
}

// rows = [{ uid, pts, nickname, avatarId }] → poziția mea, cel mai apropiat de deasupra și de dedesubt.
export function buildTarget(rows, myUid) {
  const me = rows.find((r) => r.uid === myUid);
  if (!me) return null;
  const others = rows.filter((r) => r.uid !== myUid);
  const rank = 1 + others.filter((r) => r.pts > me.pts).length;
  const tied = others.filter((r) => r.pts === me.pts);
  const aboveList = others.filter((r) => r.pts > me.pts).sort((a, b) => a.pts - b.pts);
  const belowList = others.filter((r) => r.pts < me.pts).sort((a, b) => b.pts - a.pts);
  const above = aboveList[0] ? { ...aboveList[0], gap: aboveList[0].pts - me.pts } : null;
  const below = belowList[0] ? { ...belowList[0], gap: me.pts - belowList[0].pts } : null;
  return { rank, total: rows.length, pts: me.pts, above, below, tied: tied[0] || null };
}

const fmt = (n) => Number(n || 0).toLocaleString("ro-RO");

function passLine(gap, scope) {
  if (gap < 50) return "Un singur rezultat corect și treci peste el.";
  if (gap < 120) return "Un scor exact și ești peste el.";
  if (gap < 240) return "Două scoruri exacte și l-ai prins.";
  return scope === "general" ? "Drum lung — dar fiecare etapă contează." : "Greu, dar etapa nu s-a terminat.";
}
function chaseLine(gap) {
  if (gap < 50) return "Te poate depăși cu un singur rezultat corect.";
  if (gap < 120) return "Un scor exact de-al lui și te prinde.";
  return "Ai o pernă bună — n-o irosi.";
}

function Block({ label, t, scope }) {
  if (!t) return null;
  return (
    <div style={s.block}>
      <div style={s.blockHead}>
        <span style={s.blockLabel}>{label}</span>
        <span style={s.rankPill}>locul {t.rank}<span style={s.rankOf}> din {t.total}</span></span>
      </div>

      {t.rank === 1 && !t.tied ? (
        <div style={s.row}>
          <span style={s.crown}>👑</span>
          <div style={s.rowText}>
            <div style={s.main}>Ești pe primul loc</div>
            {t.below && <div style={s.hint}>Avantaj de {fmt(t.below.gap)} PCT față de {t.below.nickname}.</div>}
          </div>
        </div>
      ) : t.tied && !t.above ? (
        <div style={s.row}>
          <PlayerAvatar avatarId={t.tied.avatarId} nickname={t.tied.nickname} size={30} />
          <div style={s.rowText}>
            <div style={s.main}>La egalitate cu <b style={s.name}>{t.tied.nickname}</b> pe primul loc</div>
            <div style={s.hint}>Primul punct face diferența.</div>
          </div>
        </div>
      ) : t.above ? (
        <div style={s.row}>
          <span style={s.arrowUp}>▲</span>
          <PlayerAvatar avatarId={t.above.avatarId} nickname={t.above.nickname} size={30} />
          <div style={s.rowText}>
            <div style={s.main}>
              Îți lipsesc <b style={s.gold}>{fmt(t.above.gap)} PCT</b> până la <b style={s.name}>{t.above.nickname}</b>
            </div>
            <div style={s.hint}>{passLine(t.above.gap, scope)}</div>
          </div>
        </div>
      ) : null}

      {t.below && !(t.rank === 1 && !t.tied) && (
        <div style={{ ...s.row, marginTop: 8 }}>
          <span style={s.arrowDown}>▼</span>
          <PlayerAvatar avatarId={t.below.avatarId} nickname={t.below.nickname} size={30} />
          <div style={s.rowText}>
            <div style={s.mainMuted}>
              <b style={s.name}>{t.below.nickname}</b> e la <b style={s.red}>{fmt(t.below.gap)} PCT</b> în spatele tău
            </div>
            <div style={s.hint}>{chaseLine(t.below.gap)}</div>
          </div>
        </div>
      )}
    </div>
  );
}

function TargetCardInner({ myUid, myGeneral, etapaPoints, gwCompleted, profiles, onOpen, reduced }) {
  const [base, setBase] = useState(memo ? memo.rows : null);

  useEffect(() => {
    let alive = true;
    loadGeneralBase().then((rows) => { if (alive) setBase(rows); }).catch((err) => console.error("Ținta ta — clasamentul general:", err));
    return () => { alive = false; };
  }, []);

  if (!base || !base.some((r) => r.uid === myUid)) return null; // doar pentru jucătorii activi

  const live = etapaPoints || {};
  const generalRows = base.map((r) => ({
    uid: r.uid, nickname: r.nickname, avatarId: profiles?.[r.uid]?.avatarId ?? r.avatarId,
    pts: r.uid === myUid ? myGeneral : r.base + (gwCompleted ? 0 : (live[r.uid] || 0)),
  }));
  const etapaRows = base.map((r) => ({
    uid: r.uid, nickname: r.nickname, avatarId: profiles?.[r.uid]?.avatarId ?? r.avatarId, pts: live[r.uid] || 0,
  }));
  const showEtapa = !gwCompleted && etapaRows.some((r) => r.pts > 0);
  const tEtapa = showEtapa ? buildTarget(etapaRows, myUid) : null;
  const tGeneral = buildTarget(generalRows, myUid);
  if (!tEtapa && !tGeneral) return null;

  return (
    <button
      type="button"
      onClick={onOpen}
      onPointerDown={(e) => { if (!reduced) e.currentTarget.style.transform = "scale(0.985)"; }}
      onPointerUp={(e) => { e.currentTarget.style.transform = "scale(1)"; }}
      onPointerLeave={(e) => { e.currentTarget.style.transform = "scale(1)"; }}
      style={s.card}
    >
      <div style={s.head}>
        <span style={s.title}>🎯 ȚINTA TA</span>
        <span style={s.more}>Clasament →</span>
      </div>
      {tEtapa && <Block label="În etapă · live" t={tEtapa} scope="etapa" />}
      {tEtapa && tGeneral && <div style={s.divider} />}
      {tGeneral && <Block label="În general" t={tGeneral} scope="general" />}
    </button>
  );
}

// Plasă de siguranță: orice eroare neprevăzută în card îl ascunde doar pe el, nu cade Home-ul.
class CardGuard extends Component {
  constructor(props) { super(props); this.state = { failed: false }; }
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(err) { console.error("Ținta ta — ascuns după o eroare:", err); }
  render() { return this.state.failed ? null : this.props.children; }
}

export default function TargetCard(props) {
  return <CardGuard><TargetCardInner {...props} /></CardGuard>;
}

const s = {
  card: {
    display: "block", width: "100%", textAlign: "left", background: color.surface,
    border: `1px solid ${color.goldBorder}`, borderRadius: radius.lg, padding: "14px 16px 16px",
    boxShadow: `${shadow.card}, 0 0 28px -14px rgba(212,175,55,0.45)`, cursor: "pointer",
    transition: "transform 90ms cubic-bezier(.4,0,.2,1)", marginBottom: 18, color: color.textPrimary,
  },
  head: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  title: { fontFamily: font.display, fontSize: 13, letterSpacing: "0.16em", fontWeight: 700, color: color.goldLight },
  more: { fontSize: 11, color: color.textSecondary, fontFamily: font.body },
  block: { display: "flex", flexDirection: "column" },
  blockHead: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  blockLabel: { fontSize: 10.5, letterSpacing: "0.14em", textTransform: "uppercase", color: color.textSecondary, fontWeight: 700, fontFamily: font.body },
  rankPill: { fontFamily: font.display, fontSize: 13, color: color.goldHi, background: color.goldBg, border: `1px solid ${color.goldBorder}`, borderRadius: 999, padding: "2px 10px" },
  rankOf: { color: color.textSecondary, fontSize: 11 },
  row: { display: "flex", alignItems: "center", gap: 9 },
  rowText: { flex: 1, minWidth: 0 },
  main: { fontSize: 13.5, lineHeight: 1.35, color: color.textPrimary, fontFamily: font.body },
  mainMuted: { fontSize: 12.5, lineHeight: 1.35, color: "#C9CFDB", fontFamily: font.body },
  name: { fontWeight: 800, color: color.textPrimary },
  gold: { color: color.goldLight, fontWeight: 800, whiteSpace: "nowrap" },
  red: { color: "#FF7A7A", fontWeight: 800, whiteSpace: "nowrap" },
  hint: { fontSize: 11.5, color: color.textSecondary, fontStyle: "italic", marginTop: 2, fontFamily: font.body },
  arrowUp: { color: "#4ADE80", fontSize: 11, width: 12, textAlign: "center" },
  arrowDown: { color: "#FF7A7A", fontSize: 11, width: 12, textAlign: "center" },
  crown: { fontSize: 22, width: 30, textAlign: "center" },
  divider: { height: 1, background: color.border, margin: "12px 0" },
};
