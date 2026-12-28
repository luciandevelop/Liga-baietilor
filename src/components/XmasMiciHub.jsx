import { useEffect, useMemo, useState } from "react";
import PorcNorocosGame from "./PorcNorocosGame";
import ColindatoriiGame from "./ColindatoriiGame";
import SampaniaGame from "./SampaniaGame";
import MahmurealaGame from "./MahmurealaGame";
import { getAvatarUrl } from "../assets/avatars";
import { useSeasonCast } from "./SeasonIdentity";
import { refreshGate } from "./ShowGate";
import { XMAS_GAMES, XMAS_GAME_MAX, xmasGamePhase } from "../services/xmasMiciConfig";
import { colindServerAdapter, getXmasFinished, getXmasStatus, mahmurealaServerAdapter, porcServerAdapter, sampanieServerAdapter, xmasErrorText } from "../services/xmasMiciService";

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

const THUMB = { porc: ["/s4/porc/porc_interlop.webp", "/s4/porc/porc_lux.webp", "/s4/porc/porc_zburator.webp"], colind: ["/s4/bulgari/casuta.webp"], mahmureala: ["/s4/mahmureala/thumb.webp"] };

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
  const adapter = useMemo(() => (open === "porc" ? porcServerAdapter(gameweekId) : open === "colind" ? colindServerAdapter(gameweekId) : open === "sampanie" ? sampanieServerAdapter(gameweekId) : open === "mahmureala" ? mahmurealaServerAdapter(gameweekId) : null), [open, gameweekId]);
  const total = status ? Object.values(status).reduce((a, g) => a + (g.done ? g.points || 0 : 0), 0) : 0;

  return (
    <div>
      {resolved && myResult?.bonusPoints != null && <div style={st.resolved}>Rezultat final: <b>{myResult.bonusPoints} PCT</b> (jocuri + bonusul taberei)</div>}
      {!resolved && status && <div style={st.total}>Punctele tale la jocurile de sărbători: <b>{total} PCT</b></div>}
      {err && <div style={st.err}>{err}</div>}
      <XmasGamesStrip statusOf={(id) => status?.[id]} onPlay={(id) => setOpen(id)} />
      <XmasFinishedList gameweekId={gameweekId} uid={uid} tick={tick} />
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
      {open === "mahmureala" && adapter && (
        <XmasGameOverlay>
          <MahmurealaGame adapter={adapter} me={me}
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

// 🏁 Cine a terminat fiecare joc și cu câte puncte — doar cei care AU TERMINAT (cei în joc nu apar).
// Se încarcă doar la deschidere (și din nou după ce termini un joc), ca să nu consume citiri degeaba.
const GAME_TITLE = { porc: "🐷 Porcul Norocos", colind: "🎤 Colindătorii", sampanie: "🍾 Șampania", mahmureala: "🤢 Mahmureala" };
function XmasFinishedList({ gameweekId, uid, tick }) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    getXmasFinished(gameweekId).then((r) => { if (!alive) return; if (r?.ok) { setData(r.games); setErr(""); } else setErr(xmasErrorText(r?.error)); });
    return () => { alive = false; };
  }, [open, gameweekId, tick]);
  const games = XMAS_GAMES.filter((g) => data?.[g.id]?.length);
  return (
    <div style={st.fin}>
      <button type="button" style={st.finBtn} onClick={() => setOpen((o) => !o)}>{open ? "▲ Ascunde" : "🏁 Cine a terminat și cu cât"}</button>
      {open && (
        <div style={{ marginTop: 8 }}>
          {err && <div style={st.err}>{err}</div>}
          {!data && !err && <div style={st.note}>Se încarcă…</div>}
          {data && !games.length && <div style={st.note}>Încă n-a terminat nimeni niciun joc.</div>}
          {games.map((g) => (
            <div key={g.id} style={{ marginBottom: 10 }}>
              <div style={st.finTitle}>{GAME_TITLE[g.id] || g.name} · {data[g.id].length} au terminat</div>
              {data[g.id].map((r) => (
                <div key={r.uid} style={{ ...st.finRow, ...(r.uid === uid ? st.finMe : null) }}>
                  <span><span style={{ ...st.dot, background: r.team === "grinch" ? "#5FD15A" : "#E5484D" }} />{r.name}</span>
                  <b>{r.points} PCT</b>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const st = {
  fin: { marginTop: 12, padding: 10, borderRadius: 14, background: "rgba(255,255,255,.04)", border: "1px solid rgba(255,255,255,.1)" },
  finBtn: { width: "100%", minHeight: 42, borderRadius: 10, border: "1px solid rgba(243,213,126,.45)", background: "rgba(243,213,126,.1)", color: "#F3D57E", fontWeight: 800, fontSize: 14, cursor: "pointer" },
  finTitle: { fontSize: 13, fontWeight: 800, color: "#F3D57E", margin: "2px 0 4px" },
  finRow: { display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13.5, color: "#EDE8DA", padding: "5px 6px", borderBottom: "1px solid rgba(255,255,255,.06)" },
  finMe: { background: "rgba(243,213,126,.12)", borderRadius: 8 },
  dot: { display: "inline-block", width: 8, height: 8, borderRadius: 4, marginRight: 8, verticalAlign: "middle" },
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
