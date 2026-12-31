import { Component, useEffect, useState } from "react";
import { getCurrentGameweek, getCurrentSeason } from "../services/predictionsService";
import { getGate } from "../services/showService";
import { getArenaGate } from "../services/arenaService";
import { font } from "../matchdayTheme";

// ══════════════════════════════════════════════════════════════════
// 🔔 POP-UP-URILE OBLIGATORII (Etapa 4, Sezonul 4) și blocarea pronosticurilor.
//   • Surpriza mare: votul capilor de afiș. Pop-up la fiecare intrare cât votul e deschis;
//     cu 48 de ore înaintea ediției, pronosticurile se blochează până votezi.
//   • Surpriza mică: jocul zilei (ex. Porcul Norocos). Pop-up de amintire; în ultimele 24 de ore
//     ale jocului se blochează pronosticurile, Clasamentul și Live-ul până îl joci.
//   • Prioritate: surpriza mare, apoi cea mică. Starea vine de pe server (nu se ocolește cu refresh).
//   • Dacă serverul nu răspunde, NU blochează pe nimeni.
// ══════════════════════════════════════════════════════════════════
const S = { gw: null, data: null, at: 0, loading: null };
const subs = new Set();
const emit = () => subs.forEach((f) => f());

export async function refreshGate(force = false) {
  if (!force && S.loading) return S.loading;
  if (!force && S.data && Date.now() - S.at < 60000) return S.data;
  S.loading = (async () => {
    try {
      if (!S.gw) { const season = await getCurrentSeason(); const gw = season ? await getCurrentGameweek(season.id) : null; S.gw = gw?.id || null; }
      if (!S.gw) { S.data = { obligations: [], blocking: false }; return S.data; }
      // ⚔️ Sezonul 5: și Arena din Meereen (Surpriza Mică) poate avea ceva de ales. Dacă unul dintre servere nu răspunde, contează doar celălalt.
      const [r, a] = await Promise.all([getGate(S.gw).catch(() => null), getArenaGate(S.gw).catch(() => null)]);
      const obligations = [...(r?.ok ? r.obligations || [] : []), ...(a?.ok ? a.obligations || [] : [])];
      S.data = { obligations, blocking: obligations.some((o) => o.blocking), gw: S.gw };
    } catch { S.data = { obligations: [], blocking: false }; }
    S.at = Date.now(); S.loading = null; emit();
    return S.data;
  })();
  return S.loading;
}
// Doar pentru demo-uri (date simulate, fără server).
export function setGateDemo(data) { S.data = data; S.at = Date.now(); emit(); }
export function useGate() {
  const [, setT] = useState(0);
  useEffect(() => { const f = () => setT((x) => x + 1); subs.add(f); return () => subs.delete(f); }, []);
  return S.data;
}

export function goToSurprise(tab) {
  try { sessionStorage.setItem("pl_surprise_tab", tab); } catch { /* fără memorie */ }
  window.dispatchEvent(new CustomEvent("pl:navigate", { detail: { view: "surprises", tab } }));
}

const fmt = (ms) => new Date(ms).toLocaleString("ro-RO", { timeZone: "Europe/Bucharest", weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

const ARENA_TITLE = { 1: "ALEGE CAMPIONUL ȘI SFERTURILE!", 2: "ALEGE CÂȘTIGĂTORII SEMIFINALELOR!", 3: "ALEGE CÂȘTIGĂTORUL FINALEI!" };
function ObligationCard({ o, onGo }) {
  if (o.kind === "arena") {
    return (
      <div style={{ ...st.card, ...st.cardArena }}>
        <div style={st.kicker}>⚔️ ARENA DIN MEEREEN</div>
        <div style={st.title}>{ARENA_TITLE[o.round] || "ALEGE ÎN ARENĂ!"}</div>
        <div style={st.text}>{o.round === 1 ? "Campionul turneului (30 de puncte) și cine câștigă fiecare sfert. " : o.round === 2 ? "Sferturile s-au dat. Acum alege cine trece în finală. " : "A rămas o singură luptă. "}Se închide {fmt(o.closes)}.</div>
        <div style={st.lock}>🔒 Până alegi, nu poți pune pronosticuri.</div>
        <button type="button" style={st.go} onClick={() => onGo("bonus")}>ALEGE ACUM</button>
      </div>
    );
  }
  const big = o.kind === "vote";
  return (
    <div style={{ ...st.card, ...(big ? st.cardBig : st.cardSmall) }}>
      <div style={st.kicker}>{big ? "📺 RĂZBOIUL SĂRBĂTORILOR" : "🎄 JOCURILE DE SĂRBĂTORI"}</div>
      <div style={st.title}>{big ? "NU UITA SĂ ALEGI CAPII DE AFIȘ!" : `${o.name.toUpperCase()} TE AȘTEAPTĂ!`}</div>
      <div style={st.text}>{big ? `Ediția ${o.n} · ${o.name}. Votul se închide ${fmt(o.closes)}.` : `Durează un minut. Se joacă până ${fmt(o.end)}.`}</div>
      {o.blocking
        ? <div style={st.lock}>🔒 Până {big ? "votezi, nu poți pune pronosticuri." : "joci, nu poți pune pronosticuri și nu vezi Clasamentul și Live-ul."}</div>
        : <div style={st.soft}>Din {fmt(o.blockFrom)}, {big ? "pronosticurile se blochează până votezi." : "se blochează pronosticurile, Clasamentul și Live-ul până joci."}</div>}
      <button type="button" style={st.go} onClick={() => onGo(big ? "main" : "bonus")}>{big ? "VOTEAZĂ ACUM" : "JOACĂ ACUM"}</button>
    </div>
  );
}

function ShowGateInner({ enabled }) {
  const data = useGate();
  const [hidden, setHidden] = useState(() => { try { return sessionStorage.getItem("pl_gate_hidden") || ""; } catch { return ""; } });
  useEffect(() => {
    if (!enabled || enabled === "demo") return undefined;
    refreshGate(true);
    const onShow = () => { if (document.visibilityState === "visible") refreshGate(true); };
    document.addEventListener("visibilitychange", onShow);
    const t = setInterval(() => refreshGate(true), 5 * 60 * 1000);
    return () => { document.removeEventListener("visibilitychange", onShow); clearInterval(t); };
  }, [enabled]);
  const list = (data?.obligations || []).slice().sort((a, b) => (a.kind === "vote" ? -1 : 1) - (b.kind === "vote" ? -1 : 1));
  const key = list.map((o) => `${o.kind}${o.n || o.game || o.round}${o.blocking ? "B" : ""}`).join("|");
  if (!enabled || !list.length || hidden === key) return null;
  const hide = () => { setHidden(key); try { sessionStorage.setItem("pl_gate_hidden", key); } catch { /* fără memorie */ } };
  return (
    <div style={st.overlay} role="dialog" aria-modal="true">
      <div style={st.sheet}>
        {list.map((o) => <ObligationCard key={`${o.kind}${o.n || o.game || o.round}`} o={o} onGo={(tab) => { hide(); goToSurprise(tab); }} />)}
        <button type="button" style={st.later} onClick={hide}>Mai târziu</button>
      </div>
    </div>
  );
}

// Ecranul de pronosticuri, cât timp există o obligație care blochează.
// only="game": doar jocurile mici blochează (folosit pentru Clasament și Live; votul blochează doar pronosticurile).
export function PredictionsLock({ children, isAdmin, only = null, title = "Pronosticurile sunt blocate", after = "poți pune pronosticuri" }) {
  const data = useGate();
  const [skip, setSkip] = useState(false);
  useEffect(() => { refreshGate(); }, []);
  const blocking = (data?.obligations || []).filter((o) => o.blocking && (!only || o.kind === only)).sort((a, b) => (a.kind === "vote" ? 0 : 1) - (b.kind === "vote" ? 0 : 1));
  if (!blocking.length || skip) return children;
  return (
    <div style={st.lockScreen}>
      <div style={st.lockIcon}>🔒</div>
      <div style={st.lockTitle}>{title}</div>
      <div style={st.lockText}>Mai ai de făcut {blocking.length === 1 ? "un lucru" : "două lucruri"}, apoi {after}.</div>
      {blocking.map((o) => <ObligationCard key={`${o.kind}${o.n || o.game || o.round}`} o={o} onGo={goToSurprise} />)}
      {isAdmin && <button type="button" style={st.later} onClick={() => setSkip(true)}>Treci peste (Admin)</button>}
    </div>
  );
}

class Guard extends Component {
  constructor(p) { super(p); this.state = { failed: false }; }
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e) { console.error("Pop-up surprize — ascuns după o eroare:", e); }
  render() { return this.state.failed ? null : this.props.children; }
}
export default function ShowGate(props) { return <Guard><ShowGateInner {...props} /></Guard>; }

const st = {
  overlay: { fontFamily: font.body, position: "fixed", inset: 0, zIndex: 990, background: "rgba(3,5,9,0.86)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, overflowY: "auto" },
  sheet: { width: "100%", maxWidth: 440, display: "flex", flexDirection: "column", gap: 12 },
  card: { borderRadius: 20, padding: "16px 16px 14px", border: "1px solid rgba(243,213,126,.5)", boxShadow: "0 16px 40px rgba(0,0,0,.55)", color: "#F5F1E6", fontFamily: "inherit" },
  cardBig: { background: "radial-gradient(ellipse at top, rgba(180,30,40,.55), rgba(18,10,8,.96) 70%)" },
  cardArena: { background: "radial-gradient(ellipse at top, rgba(224,188,74,.38), rgba(16,12,8,.97) 70%)", border: "1px solid rgba(224,188,74,.65)" },
  cardSmall: { background: "radial-gradient(ellipse at top, rgba(40,120,60,.5), rgba(10,14,10,.96) 70%)" },
  kicker: { fontSize: 11.5, fontWeight: 800, letterSpacing: ".14em", color: "#FBE3A0" },
  title: { fontFamily: font.display, fontSize: 23, fontWeight: 900, lineHeight: 1.1, margin: "6px 0 6px", letterSpacing: ".02em" },
  text: { fontSize: 14, lineHeight: 1.4, color: "#E9E2CF" },
  lock: { marginTop: 10, fontSize: 13.5, fontWeight: 800, color: "#FFB4A8", background: "rgba(255,90,90,.12)", border: "1px solid rgba(255,120,120,.4)", borderRadius: 12, padding: "8px 10px" },
  soft: { marginTop: 10, fontSize: 12.5, color: "#bdb6a6" },
  go: { marginTop: 12, width: "100%", minHeight: 50, border: 0, borderRadius: 14, fontWeight: 900, fontSize: 16, letterSpacing: ".05em", color: "#24170a", background: "linear-gradient(180deg,#FBE3A0,#D7A63C)", boxShadow: "0 4px 0 #8c6219", cursor: "pointer" },
  later: { minHeight: 44, border: "1px solid rgba(255,255,255,.2)", borderRadius: 12, background: "rgba(255,255,255,.06)", color: "#ddd", fontWeight: 700, fontSize: 14, cursor: "pointer" },
  lockScreen: { fontFamily: font.body, maxWidth: 480, margin: "0 auto", padding: "40px 16px 120px", display: "flex", flexDirection: "column", gap: 12, color: "#F5F1E6" },
  lockIcon: { fontSize: 44, textAlign: "center" },
  lockTitle: { fontSize: 22, fontWeight: 900, textAlign: "center" },
  lockText: { fontSize: 14, color: "#cfc8b6", textAlign: "center", marginBottom: 4 },
};
