import { useEffect, useMemo, useRef, useState } from "react";
import { getLiveGameweekPointsDiagnostic, isGameweekReadyToResolve } from "../services/adminService";
import { getUserPublicProfiles } from "../services/profilesService";
import { battleOutcome, BATTLE_PTS } from "../services/battleConfig";
import { SEASON_CASTS } from "../services/seasonCast";

// ══════════════════════════════════════════════════════════════════
// ⚔️ BĂTĂLIA CASELOR — Surpriza Mare (Sezonul 5) în aplicație.
// Cardul arată bătălia ta (casa și perechea ta, live); butonul deschide pe tot ecranul
// pagina bătăliei (harta, grupa, cele 2 dueluri 2v2, totalul caselor), aceeași ca demo-ul din Admin.
// Pagina cere datele prin mesaje; punctele sunt cele din Clasament → Etapă.
// ══════════════════════════════════════════════════════════════════
const T = SEASON_CASTS.s5.teams;

export default function BattleSurprise({ gameweekId, config, uid, liveScores, resolved, myResult }) {
  const [open, setOpen] = useState(false);
  const [names, setNames] = useState({});
  const frameRef = useRef(null);

  const fight = (config?.fights || []).find((f) => f.lIds.includes(uid) || f.rIds.includes(uid)) || null;
  const pair = fight ? fight.pairs.find((p) => p.a.includes(uid) || p.b.includes(uid)) : null;
  const allUids = useMemo(() => (config?.fights || []).flatMap((f) => [...f.lIds, ...f.rIds]), [config]);
  const key = allUids.join(",");

  useEffect(() => {
    if (!key) return;
    getUserPublicProfiles(key.split(",")).then((p) => setNames(Object.fromEntries(Object.entries(p || {}).map(([u, x]) => [u, x?.nickname || "?"])))).catch(() => {});
  }, [key]);

  useEffect(() => {
    if (!open) return undefined;
    const onMsg = async (e) => {
      if (e.origin !== window.location.origin || !frameRef.current || e.source !== frameRef.current.contentWindow) return;
      const m = e.data || {};
      if (m.type === "battle-close") { setOpen(false); return; }
      if (m.type !== "battle-rpc") return;
      let result;
      try {
        const [{ pointsByUid, diagnostic }, ready] = await Promise.all([
          getLiveGameweekPointsDiagnostic(gameweekId),
          isGameweekReadyToResolve(gameweekId).catch(() => false),
        ]);
        const code = config.codes || {};
        const pts = {};
        Object.entries(code).forEach(([u, c]) => { pts[c] = pointsByUid[u] || 0; });
        result = {
          ok: true,
          stage: config.stage,
          me: code[uid] || null,
          fights: config.fights.map((f) => ({ l: f.l, r: f.r, pairs: f.pairs.map((p) => [...p.a, ...p.b].map((u) => code[u] || null)) })),
          pts,
          total: diagnostic?.totalMatches || 0,
          done: diagnostic?.finalMatches || 0,
          final: !!resolved || !!ready,
        };
      } catch {
        result = { ok: false };
      }
      try { e.source.postMessage({ type: "battle-rpc-res", id: m.id, result }, window.location.origin); } catch { /* pagina s-a închis */ }
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [open, gameweekId, uid, config, resolved]);

  const pts = liveScores || {};
  const o = fight ? battleOutcome({ fights: [fight] }, pts) : null;
  const fr = o?.fights[0];
  const nm = (u) => names[u] || "…";
  const side = (h, val, lead, align) => (
    <span style={{ display: "flex", alignItems: "center", gap: 7, flexDirection: align === "l" ? "row" : "row-reverse", minWidth: 0 }}>
      <img src={`/s5/mic_${h}.webp`} alt="" width={30} height={30} style={{ width: 30, height: 30, objectFit: "contain", flexShrink: 0 }} />
      <span style={{ display: "flex", flexDirection: "column", alignItems: align === "l" ? "flex-start" : "flex-end" }}>
        <span style={{ fontFamily: "Cinzel, Georgia, serif", fontWeight: 900, fontSize: 12, color: T[h]?.text }}>{T[h]?.short?.toUpperCase()}</span>
        <span style={{ fontWeight: 900, fontSize: 22, lineHeight: 1.05, color: lead ? "#F3D98A" : "#fff" }}>{val}</span>
      </span>
    </span>
  );
  const myP = pair ? (pair.a.includes(uid) ? { me: pair.a, op: pair.b } : { me: pair.b, op: pair.a }) : null;
  const sumOf = (ids) => ids.reduce((s, u) => s + (pts[u] || 0), 0);

  return (
    <>
      <div style={st.card}>
        <div style={st.kicker}>⚔️ CASELE SE BAT 2 CONTRA 2</div>
        <div style={st.title}>Bătălia caselor</div>
        <div style={st.text}>Perechea cu mai multe puncte în etapă ia {BATTLE_PTS.pair} de fiecare (egal {BATTLE_PTS.pairTie}). Casa cu totalul mai mare al celor 4 ia încă {BATTLE_PTS.house} de fiecare (egal {BATTLE_PTS.houseTie}), 3 puncte în grupă și regiunea.</div>
        {fr && (
          <div style={st.box}>
            <div style={st.boxK}>CASA TA</div>
            <div style={st.row}>
              {side(fr.l, fr.a, fr.w === fr.l, "l")}
              <span style={st.vs}>VS</span>
              {side(fr.r, fr.c, fr.w === fr.r, "r")}
            </div>
          </div>
        )}
        {myP && (
          <div style={st.box}>
            <div style={st.boxK}>PERECHEA TA</div>
            <div style={st.pair}>
              <span style={{ ...st.pn, textAlign: "left" }}>{myP.me.map(nm).join(" + ")}</span>
              <span style={st.ps}>{sumOf(myP.me)} – {sumOf(myP.op)}</span>
              <span style={{ ...st.pn, textAlign: "right" }}>{myP.op.map(nm).join(" + ")}</span>
            </div>
          </div>
        )}
        {resolved && myResult && (
          <div style={st.res}>Punctele tale: <b>{myResult.mainPoints ?? 0}</b>{myResult.battle ? ` (duel ${myResult.battle.duel} + casă ${myResult.battle.house})` : ""}</div>
        )}
        <button type="button" style={st.go} onClick={() => setOpen(true)}>🗺️ VEZI BĂTĂLIA</button>
      </div>
      {open && (
        <div style={st.overlay}>
          <iframe
            ref={frameRef}
            title="Bătălia caselor"
            src={`/s5demo/batalie/index.html?live=1&gw=${encodeURIComponent(gameweekId)}`}
            allow="autoplay"
            style={st.frame}
          />
        </div>
      )}
    </>
  );
}

const st = {
  card: { marginTop: 12, borderRadius: 18, padding: "16px 16px 14px", border: "1px solid rgba(224,188,74,.55)", background: "radial-gradient(ellipse at top, rgba(224,188,74,.2), rgba(14,12,10,.94) 70%)", color: "#F2EAD6" },
  kicker: { fontSize: 11, fontWeight: 800, letterSpacing: ".16em", color: "#E0BC4A" },
  title: { fontFamily: "Cinzel, Georgia, serif", fontWeight: 900, fontSize: 22, margin: "4px 0 6px", color: "#fff" },
  text: { fontSize: 13, lineHeight: 1.45, color: "#E2D9C3" },
  box: { marginTop: 10, padding: "9px 12px 11px", borderRadius: 14, background: "rgba(0,0,0,.3)", border: "1px solid rgba(255,255,255,.07)" },
  boxK: { fontSize: 10.5, fontWeight: 800, letterSpacing: ".16em", color: "#A8AEBD", marginBottom: 6 },
  row: { display: "grid", gridTemplateColumns: "1fr auto 1fr", alignItems: "center", gap: 8 },
  vs: { fontFamily: "Cinzel, Georgia, serif", fontWeight: 900, fontSize: 13, color: "#8D93A3" },
  pair: { display: "grid", gridTemplateColumns: "1fr auto 1fr", alignItems: "center", gap: 8 },
  pn: { fontSize: 12.5, fontWeight: 700, color: "#E2D9C3", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" },
  ps: { fontWeight: 900, fontSize: 18, color: "#F3D98A", whiteSpace: "nowrap" },
  res: { marginTop: 10, fontSize: 14, color: "#F3D98A" },
  go: { marginTop: 12, width: "100%", minHeight: 50, border: 0, borderRadius: 14, fontWeight: 900, fontSize: 16, letterSpacing: ".05em", color: "#1a1305", background: "linear-gradient(180deg,#F3D98A,#C99A2E)", cursor: "pointer" },
  overlay: { position: "fixed", inset: 0, zIndex: 1200, background: "#000" },
  frame: { width: "100%", height: "100%", border: 0, display: "block" },
};
