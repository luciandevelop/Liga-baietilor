// ══════════════════════════════════════════════════════════════════
// 🛟 PLASA DE SIGURANȚĂ A APLICAȚIEI (învelește <App /> în main.jsx)
//
// 1) Dacă o parte a aplicației cade (eroare la afișare), NU mai rămâne
//    ecranul gol/blocat: apare un card cu „Repornește aplicația” și, mic,
//    textul erorii (o poză cu el ajunge ca să găsim cauza).
// 2) După o actualizare urcată pe GitHub, telefoanele care aveau aplicația
//    deschisă cer fișiere care nu mai există → aplicația se reîncarcă
//    SINGURĂ pe versiunea nouă (cel mult o dată la 20 de secunde, fără bucle).
// 3) Când jucătorul revine în aplicație (după ≥ 30 s), verificăm dacă între
//    timp a apărut o versiune nouă: dacă a lipsit ≥ 5 minute se reîncarcă
//    singură; altfel apare sus „Versiune nouă — atinge pentru actualizare”.
// Nu atinge datele, punctele sau regulile. Nu citește nimic din Firebase.
// ══════════════════════════════════════════════════════════════════
import { Component, useEffect, useState } from "react";

const RELOAD_AT = "pl_safety_reload_at";
const AWAY_CHECK_MS = 30 * 1000;
const AWAY_AUTO_MS = 5 * 60 * 1000;
const OPEN_CHECK_MS = 10 * 60 * 1000;

// Erorile „fișier de cod lipsă” (Chrome / Safari / Firefox) — apar după o actualizare.
const isChunkError = (err) => /dynamically imported module|Importing a module script failed|error loading dynamically imported module|ChunkLoadError|Loading chunk \S+ failed/i.test(String(err?.message || err || ""));

// Reîncărcare automată, protejată: cel mult o dată la 20 s → niciodată buclă.
function reloadGuarded() {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_AT) || 0);
    if (Date.now() - last < 20000) return false;
    sessionStorage.setItem(RELOAD_AT, String(Date.now()));
  } catch { /* fără sessionStorage: reîncărcăm o dată */ }
  window.location.reload();
  return true;
}

// Numele fișierului principal al versiunii care rulează acum (ex. /assets/index-AbC123.js).
function currentBuild() {
  const s = document.querySelector('script[type="module"][src*="/assets/index-"]');
  return s ? s.getAttribute("src").replace(/^https?:\/\/[^/]+/, "") : null;
}

const box = { position: "fixed", inset: 0, zIndex: 100000, display: "flex", alignItems: "center", justifyContent: "center", padding: 20, background: "#080B14", fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" };
const card = { width: "100%", maxWidth: 360, borderRadius: 20, padding: "26px 22px", textAlign: "center", color: "#F5F5F0", background: "linear-gradient(160deg, #26101a 0%, #121a2c 55%, #0e1524 100%)", border: "1px solid rgba(232,199,102,0.32)", boxShadow: "0 20px 50px -20px rgba(0,0,0,.8)" };
const btn = { marginTop: 18, width: "100%", padding: "14px 16px", borderRadius: 14, border: "none", fontSize: 16, fontWeight: 800, color: "#1a1206", background: "linear-gradient(180deg, #F7D98A, #E3B04B)", cursor: "pointer" };

function CrashCard({ err }) {
  const chunk = isChunkError(err);
  const detail = String(err?.message || err || "").slice(0, 160);
  return (
    <div style={box} role="alert">
      <div style={card}>
        <div style={{ fontSize: 34, lineHeight: 1 }}>{chunk ? "🔄" : "⚠️"}</div>
        <div style={{ marginTop: 10, fontSize: 19, fontWeight: 900, color: "#F2CB6B" }}>{chunk ? "A apărut o versiune nouă" : "Ceva nu a mers"}</div>
        <div style={{ marginTop: 8, fontSize: 14, lineHeight: 1.45, color: "rgba(245,245,240,.82)" }}>
          {chunk ? "Aplicația se actualizează. Dacă nu pornește singură în câteva secunde, apasă butonul." : "Apasă butonul și aplicația pornește din nou. Ce ai salvat rămâne salvat."}
        </div>
        <button type="button" style={btn} onClick={() => window.location.reload()}>↻ Repornește aplicația</button>
        {!chunk && detail && <div style={{ marginTop: 14, fontSize: 10.5, lineHeight: 1.35, color: "rgba(245,245,240,.42)", wordBreak: "break-word" }}>Detalii pentru Admin: {detail}</div>}
      </div>
    </div>
  );
}

class Boundary extends Component {
  constructor(props) { super(props); this.state = { err: null }; }
  static getDerivedStateFromError(err) { return { err }; }
  componentDidCatch(err) {
    console.error("Aplicația a căzut:", err);
    if (isChunkError(err)) reloadGuarded();
  }
  render() { return this.state.err ? <CrashCard err={this.state.err} /> : this.props.children; }
}

function useNewVersionWatch() {
  const [update, setUpdate] = useState(false);
  useEffect(() => {
    const cur = currentBuild();
    if (!cur) return undefined; // în dezvoltare nu există fișier principal cu hash
    let hiddenAt = document.hidden ? Date.now() : 0;
    let busy = false;
    const check = async (awayMs) => {
      if (busy) return; busy = true;
      try {
        const r = await fetch(`/?v=${Date.now()}`, { cache: "no-store" });
        const m = (await r.text()).match(/\/assets\/index-[A-Za-z0-9_-]+\.js/);
        if (m && m[0] !== cur) { if (awayMs >= AWAY_AUTO_MS) reloadGuarded(); else setUpdate(true); }
      } catch { /* fără rețea: încercăm data viitoare */ } finally { busy = false; }
    };
    const onVis = () => {
      if (document.hidden) { hiddenAt = Date.now(); return; }
      const away = hiddenAt ? Date.now() - hiddenAt : 0; hiddenAt = 0;
      if (away >= AWAY_CHECK_MS) check(away);
    };
    document.addEventListener("visibilitychange", onVis);
    const iv = setInterval(() => { if (!document.hidden) check(0); }, OPEN_CHECK_MS);
    return () => { document.removeEventListener("visibilitychange", onVis); clearInterval(iv); };
  }, []);
  return update;
}

export default function AppSafety({ children }) {
  const update = useNewVersionWatch();
  return (
    <>
      {update && (
        <button type="button" onClick={() => window.location.reload()}
          style={{ position: "fixed", top: "calc(env(safe-area-inset-top, 0px) + 8px)", left: "50%", transform: "translateX(-50%)", zIndex: 99999, maxWidth: "calc(100% - 24px)", padding: "10px 16px", borderRadius: 999, border: "1px solid rgba(232,199,102,0.5)", background: "rgba(14,21,36,.96)", color: "#F2CB6B", fontSize: 13.5, fontWeight: 800, boxShadow: "0 10px 30px -10px rgba(0,0,0,.8)", cursor: "pointer", whiteSpace: "nowrap" }}>
          🔄 Versiune nouă — atinge pentru actualizare
        </button>
      )}
      <Boundary>{children}</Boundary>
    </>
  );
}
