import { useEffect, useRef, useState } from "react";
import { arenaCall } from "../services/arenaService";
import { getUserPublicProfiles } from "../services/profilesService";
import { s5CodeOf } from "../assets/avatars";
import { s5CodeFor } from "./SeasonS5";
import { refreshGate } from "./ShowGate";

// ══════════════════════════════════════════════════════════════════
// ⚔️ ARENA DIN MEEREEN — Surpriza Mică (Sezonul 5) în aplicație.
// Pagina turneului (aceeași ca demo-ul din Admin, cu luptele animate) se deschide pe tot ecranul;
// ea cere datele prin mesaje, iar aici le trimitem la server cu contul jucătorului (/api/arena).
// ══════════════════════════════════════════════════════════════════
export default function ArenaSurprise({ gameweekId, uid, resolved, myResult }) {
  const [open, setOpen] = useState(false);
  const frameRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onMsg = async (e) => {
      if (e.origin !== window.location.origin || !frameRef.current || e.source !== frameRef.current.contentWindow) return;
      const m = e.data || {};
      if (m.type === "arena-close") { setOpen(false); refreshGate(true); return; }
      if (m.type !== "arena-rpc") return;
      let result;
      if (m.action === "state") {
        result = await arenaCall("state", { gameweekId });
        if (result?.ok) {
          // Numele și pozele celor care au ales (doar după termen) + al meu.
          const uids = new Set([uid]);
          Object.values(result.others || {}).forEach((o) => Object.keys(o).forEach((u) => uids.add(u)));
          Object.keys(result.champs || {}).forEach((u) => uids.add(u));
          const profs = await getUserPublicProfiles([...uids]).catch(() => ({}));
          result.profiles = Object.fromEntries([...uids].map((u) => {
            const p = profs[u] || {};
            return [u, { nick: p.nickname || "?", code: s5CodeFor(p.nickname) || s5CodeOf(p.avatarId) || null }];
          }));
          result.meUid = uid;
        }
      } else if (m.action === "pick") {
        result = await arenaCall("pick", { ...(m.payload || {}), gameweekId });
        refreshGate(true);
      } else {
        result = { ok: false, error: "action" };
      }
      try { e.source.postMessage({ type: "arena-rpc-res", id: m.id, result }, window.location.origin); } catch { /* pagina s-a închis */ }
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [open, gameweekId, uid]);

  return (
    <>
      <div style={st.card}>
        <div style={st.kicker}>⚔️ TURNEUL CELOR 8</div>
        <div style={st.title}>Arena din Meereen</div>
        <div style={st.text}>Alege campionul turneului (30 de puncte) și câștigătorul fiecărei lupte: sferturile marți (5), semifinalele joi (10), finala sâmbătă (30). Luptele se decid la noroc, 50–50, și le urmărești când vrei.</div>
        {resolved && myResult && <div style={st.res}>Punctele tale: <b>{myResult.bonusPoints ?? 0}</b> / 100</div>}
        <button type="button" style={st.go} onClick={() => setOpen(true)}>⚔️ INTRĂ ÎN ARENĂ</button>
      </div>
      {open && (
        <div style={st.overlay}>
          <iframe
            ref={frameRef}
            title="Arena din Meereen"
            src={`/s5demo/turnir/index.html?live=1&gw=${encodeURIComponent(gameweekId)}`}
            allow="autoplay"
            style={st.frame}
          />
        </div>
      )}
    </>
  );
}

const st = {
  card: { marginTop: 12, borderRadius: 18, padding: "16px 16px 14px", border: "1px solid rgba(224,188,74,.55)", background: "radial-gradient(ellipse at top, rgba(224,188,74,.22), rgba(16,12,8,.92) 70%)", color: "#F2EAD6" },
  kicker: { fontSize: 11, fontWeight: 800, letterSpacing: ".16em", color: "#E0BC4A" },
  title: { fontFamily: "Cinzel, Georgia, serif", fontWeight: 900, fontSize: 22, margin: "4px 0 6px", color: "#fff" },
  text: { fontSize: 13.5, lineHeight: 1.45, color: "#E2D9C3" },
  res: { marginTop: 10, fontSize: 14, color: "#F3D98A" },
  go: { marginTop: 12, width: "100%", minHeight: 50, border: 0, borderRadius: 14, fontWeight: 900, fontSize: 16, letterSpacing: ".05em", color: "#1a1305", background: "linear-gradient(180deg,#F3D98A,#C99A2E)", cursor: "pointer" },
  overlay: { position: "fixed", inset: 0, zIndex: 1200, background: "#000" },
  frame: { width: "100%", height: "100%", border: 0, display: "block" },
};
