import { useEffect, useMemo, useState } from "react";
import PorcNorocosGame from "./PorcNorocosGame";
import ColindatoriiGame from "./ColindatoriiGame";
import SampaniaGame from "./SampaniaGame";
import { getAvatarUrl } from "../assets/avatars";
import { useSeasonCast } from "./SeasonIdentity";
import { refreshGate } from "./ShowGate";
import { XMAS_GAMES, XMAS_GAME_MAX, xmasGamePhase } from "../services/xmasMiciConfig";
import { colindServerAdapter, getXmasStatus, porcServerAdapter, sampanieServerAdapter, xmasErrorText } from "../services/xmasMiciService";

// ══════════════════════════════════════════════════════════════════
// 🎄 JOCURILE DE SĂRBĂTORI — ecranul surprizei mici (Etapa 4).
// Se văd toate cele 4 jocuri: cel care se joacă acum e colorat, celelalte
// sunt alb-negru, cu „Vine în curând” și ziua în care se deblochează.
// ══════════════════════════════════════════════════════════════════

// Codul personajului = numele fișierului avatarului de sezon (/avatars/s4/<cod>.webp).
export function figureCodeOf(avatarId) {
  const url = getAvatarUrl(avatarId) || "";
  const m = /\/avatars\/s4\/([^/?#]+)\.[a-z0-9]+$/i.exec(decodeURIComponent(url));
  return m ? m[1] : null;
}
// Distribuția pentru joc: personaj → { nume, cod imagine, tabără }.
export function buildGameCast(cfg, cast) {
  const out = {};
  cfg.characters.forEach((c) => { out[c.id] = { name: c.name, figureCode: null, team: c.team }; });
  Object.values(cast || {}).forEach((e) => {
    if (e?.character && out[e.character]) out[e.character] = { ...out[e.character], figureCode: figureCodeOf(e.avatarId), team: e.team || out[e.character].team };
  });
  return out;
}

const THUMB = { porc: ["/s4/porc/porc_interlop.webp", "/s4/porc/porc_lux.webp", "/s4/porc/porc_zburator.webp"], colind: ["/s4/bulgari/casuta.webp"] };

export function XmasGameOverlay({ children }) {
  useEffect(() => {
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 3000, background: "#000" }}>
      <div style={{ position: "relative", maxWidth: 480, height: "100%", margin: "0 auto" }}>{children}</div>
    </div>
  );
}

export function XmasGamesStrip({ statusOf, onPlay, now = Date.now(), forceOpen = false }) {
  return (
    <div style={st.grid}>
      {XMAS_GAMES.map((g, i) => {
        const phase = forceOpen && g.ready ? "open" : xmasGamePhase(g, now), s = statusOf(g.id) || {};
        const live = g.ready && phase === "open";
        const color = g.ready; // jocul curent (gata) e colorat; cele care vin sunt alb-negru
        let label, cta = null;
        if (!g.ready || phase === "soon") label = g.ready ? `Se deschide pe ${g.unlock}` : `VINE ÎN CURÂND · se deblochează pe ${g.unlock}`;
        else if (s.done) label = `Ai jucat: +${s.points} PCT`;
        else if (phase === "over") label = s.started ? "Încheiat (se termină automat)" : "Încheiat · 0 PCT";
        else { label = s.started ? "Ai început jocul — continuă de unde ai rămas" : `Se joacă până pe ${g.days.split("–")[1]}`; cta = s.started ? "CONTINUĂ" : "JOACĂ"; }
        if (g.ready && phase !== "soon" && s.done) cta = "VEZI";
        return (
          <div key={g.id} style={{ ...st.card, ...(color ? st.cardOn : st.cardOff), ...(live && !s.done ? st.cardLive : null) }}>
            <div style={st.num}>{i + 1}</div>
            <div style={{ ...st.thumb, filter: color ? "none" : "grayscale(1) brightness(.6)" }}>
              {THUMB[g.id] ? THUMB[g.id].map((p, k, all) => <img key={p} src={p} alt="" style={{ ...st.thumbImg, zIndex: k === 1 ? 2 : 1, height: all.length === 1 || k === 1 ? "100%" : "84%" }} />) : <span style={st.emoji}>{g.emoji}</span>}
            </div>
            <div style={st.body}>
              <div style={st.name}>{g.name}</div>
              <div style={st.days}>{g.days}</div>
              <div style={{ ...st.label, color: color ? (s.done ? "#8BD957" : "#FBE3A0") : "#9a9a9a" }}>{label}</div>
            </div>
            {cta && <button type="button" style={st.btn} onClick={() => onPlay(g.id)}>{cta}</button>}
          </div>
        );
      })}
      <div style={st.note}>Fiecare joc: până la {XMAS_GAME_MAX} PCT, o singură dată. Tabăra cu mai multe puncte în total ia +20 PCT pentru toți membrii (egalitate: +10).</div>
    </div>
  );
}

export default function XmasMiciHub({ gameweekId, uid, resolved, myResult }) {
  const { cfg, cast } = useSeasonCast();
  const [status, setStatus] = useState(null);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    getXmasStatus(gameweekId).then((r) => { if (!alive) return; if (r?.ok) { setStatus(r.games); setErr(""); } else setErr(xmasErrorText(r?.error)); });
    return () => { alive = false; };
  }, [gameweekId, tick]);

  const gameCast = useMemo(() => buildGameCast(cfg, cast), [cfg, cast]);
  const mine = cast?.[uid];
  const me = mine ? { figureCode: figureCodeOf(mine.avatarId), team: mine.team } : null;
  const adapter = useMemo(() => (open === "porc" ? porcServerAdapter(gameweekId) : open === "colind" ? colindServerAdapter(gameweekId) : open === "sampanie" ? sampanieServerAdapter(gameweekId) : null), [open, gameweekId]);
  const total = status ? Object.values(status).reduce((a, g) => a + (g.done ? g.points || 0 : 0), 0) : 0;

  return (
    <div>
      {resolved && myResult?.bonusPoints != null && <div style={st.resolved}>Rezultat final: <b>{myResult.bonusPoints} PCT</b> (jocuri + bonusul taberei)</div>}
      {!resolved && status && <div style={st.total}>Punctele tale la jocurile de sărbători: <b>{total} PCT</b></div>}
      {err && <div style={st.err}>{err}</div>}
      <XmasGamesStrip statusOf={(id) => status?.[id]} onPlay={(id) => setOpen(id)} />
      {open === "colind" && adapter && (
        <XmasGameOverlay>
          <ColindatoriiGame adapter={adapter} me={me} cast={gameCast}
            errorText={xmasErrorText} onClose={() => { setOpen(null); setTick((t) => t + 1); }} onDone={() => { setTick((t) => t + 1); refreshGate(true); }} />
        </XmasGameOverlay>
      )}
      {open === "sampanie" && adapter && (
        <XmasGameOverlay>
          <SampaniaGame adapter={adapter} me={me} cast={gameCast}
            errorText={xmasErrorText} onClose={() => { setOpen(null); setTick((t) => t + 1); }} onDone={() => { setTick((t) => t + 1); refreshGate(true); }} />
        </XmasGameOverlay>
      )}
      {open === "porc" && adapter && (
        <XmasGameOverlay>
          <PorcNorocosGame adapter={adapter} me={me} cast={gameCast} layoutSeed={`${gameweekId}_${uid}`}
            errorText={xmasErrorText} onClose={() => { setOpen(null); setTick((t) => t + 1); }} onDone={() => { setTick((t) => t + 1); refreshGate(true); }} />
        </XmasGameOverlay>
      )}
    </div>
  );
}

const st = {
  grid: { display: "flex", flexDirection: "column", gap: 10, marginTop: 8 },
  card: { position: "relative", display: "flex", alignItems: "center", gap: 12, padding: "12px 12px 12px 10px", borderRadius: 16, border: "1px solid rgba(255,255,255,.1)", overflow: "hidden" },
  cardOn: { background: "linear-gradient(135deg, rgba(120,24,24,.55), rgba(30,90,45,.45))", borderColor: "rgba(243,213,126,.45)" },
  cardOff: { background: "rgba(255,255,255,.04)" },
  cardLive: { boxShadow: "0 0 0 2px rgba(243,213,126,.55), 0 8px 24px rgba(227,176,75,.2)" },
  num: { position: "absolute", top: 6, left: 8, fontSize: 11, fontWeight: 800, color: "rgba(255,255,255,.45)" },
  thumb: { flex: "0 0 auto", width: 92, height: 64, display: "flex", alignItems: "flex-end", justifyContent: "center", borderRadius: 12, background: "rgba(0,0,0,.25)" },
  thumbImg: { width: "auto", marginLeft: -14, marginRight: -14, position: "relative", objectFit: "contain" },
  emoji: { fontSize: 36, lineHeight: "64px" },
  body: { flex: 1, minWidth: 0 },
  name: { fontSize: 16, fontWeight: 800, letterSpacing: ".02em", color: "#F5F1E6" },
  days: { fontSize: 12, color: "#bdb6a6", marginTop: 1 },
  label: { fontSize: 12.5, fontWeight: 700, marginTop: 4 },
  btn: { flex: "0 0 auto", minHeight: 44, padding: "0 14px", borderRadius: 12, border: 0, fontWeight: 800, fontSize: 14, letterSpacing: ".04em", color: "#24170a", background: "linear-gradient(180deg,#FBE3A0,#D7A63C)", boxShadow: "0 3px 0 #8c6219", cursor: "pointer" },
  note: { fontSize: 12, color: "#a9a294", lineHeight: 1.4, marginTop: 2 },
  total: { fontSize: 14, color: "#EDE8DA", margin: "4px 0 2px" },
  resolved: { fontSize: 14, color: "#8BD957", margin: "4px 0 2px" },
  err: { fontSize: 13, color: "#FF9A9A", margin: "6px 0" },
};
