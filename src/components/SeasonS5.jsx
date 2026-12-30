import { useEffect, useRef, useState } from "react";
import { SEASON_THEME, S5_PREVIEW, setS5Preview } from "../seasonTheme";

// ══════════════════════════════════════════════════════════════════
// 🐺 Sezonul 5 — Game of Thrones. DEOCAMDATĂ doar previzualizarea Adminului
// (butonul din Admin pune pl_s5_preview pe telefonul lui; jucătorii nu văd nimic).
// Intro-ul și surprizele sunt paginile din public/s5demo, deschise peste aplicație.
// ══════════════════════════════════════════════════════════════════
const ON = SEASON_THEME === "s5";

// Distribuția aprobată (28–29 dec 2026): porecla → codul imaginilor.
const CAST = {
  luck87: "luck87", utzy: "utzy", cristian: "cristian", sammy20: "sammy20",
  ursuleo: "ursuleo", vladinhuu: "vladinhuu", doctoru: "doctoru", pannnnn: "pannnnn",
  ghioca: "ghioca", bogdanb: "bogdanb", lauren8486: "sexu-ciobanu", robert: "alex-nicoara",
  adireal: "adireal", bona: "bona", vikigbt: "vikigbt", rleonardoo: "rzvn",
};
export const s5CodeFor = (nickname) => CAST[String(nickname || "").toLowerCase().replace(/[^a-z0-9]/g, "")] || null;

const INTRO_SEEN = "pl_s5_intro_seen";
const openFrame = (src) => window.dispatchEvent(new CustomEvent("s5-frame", { detail: src }));
export const introSrc = (nickname) => {
  const c = s5CodeFor(nickname);
  return `/s5demo/ceremonie/index.html?embed=1${c ? `&p=${c}` : ""}`;
};

// ── Fundalul sezonului: harta Westerosului în umbră + jar care urcă încet (în spatele conținutului) ──
export function S5Decor() {
  const ref = useRef(null);
  useEffect(() => {
    if (!ON) return undefined;
    const cv = ref.current; if (!cv) return undefined;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const ctx = cv.getContext("2d"); const dpr = Math.min(2, window.devicePixelRatio || 1);
    let W = 0, H = 0, raf = 0, last = 0;
    const size = () => { W = window.innerWidth; H = window.innerHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    size();
    const mk = (init) => ({ x: Math.random() * W, y: init ? Math.random() * H : H + 10, r: 0.8 + Math.random() * 1.6, v: 9 + Math.random() * 16, a: 0.25 + Math.random() * 0.45, ph: Math.random() * 6.28 });
    const P = Array.from({ length: 18 }, () => mk(true));
    const draw = (t) => {
      const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
      ctx.clearRect(0, 0, W, H);
      for (let i = 0; i < P.length; i++) {
        const e = P[i]; e.y -= e.v * dt; e.ph += dt * 0.8; e.x += Math.sin(e.ph) * 0.25;
        if (e.y < -10) { P[i] = mk(false); continue; }
        const fl = 0.75 + 0.25 * Math.sin(e.ph * 3);
        const g = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, e.r * 4);
        g.addColorStop(0, `rgba(255,190,90,${e.a * fl})`); g.addColorStop(1, "rgba(255,120,40,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(e.x, e.y, e.r * 4, 0, 6.283); ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    };
    const vis = () => { cancelAnimationFrame(raf); if (!document.hidden && !reduce) raf = requestAnimationFrame((t) => { last = t; draw(t); }); };
    if (!reduce) raf = requestAnimationFrame(draw);
    window.addEventListener("resize", size); document.addEventListener("visibilitychange", vis);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", size); document.removeEventListener("visibilitychange", vis); };
  }, []);
  if (!ON) return null;
  return (
    <>
      <div aria-hidden="true" style={{ position: "fixed", inset: 0, zIndex: -1, pointerEvents: "none", overflow: "hidden" }}>
        <div style={{ position: "absolute", inset: 0, background: "url(/s5/harta_bw.webp) center 30% / cover no-repeat", opacity: 0.13 }} />
        <div style={{ position: "absolute", inset: 0, background: "radial-gradient(80% 45% at 50% 0%, rgba(224,188,74,0.14), transparent 70%), linear-gradient(180deg, rgba(10,11,15,0.35) 0%, rgba(10,11,15,0.82) 70%, #0a0b0f 100%)" }} />
      </div>
      <canvas ref={ref} aria-hidden="true" style={{ position: "fixed", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: -1 }} />
    </>
  );
}

// ── Pagină S5 deschisă peste aplicație (intro, surprize). Se închide cu ✕ sau când pagina anunță finalul. ──
// intro-ul: o singură dată pe sesiunea de previzualizare (pus pe ecranul principal, unde știm porecla)
export function S5AutoIntro({ nickname }) {
  useEffect(() => {
    if (!ON || !nickname) return;
    let seen = false; try { seen = sessionStorage.getItem(INTRO_SEEN) === "1"; } catch { /* ignore */ }
    if (seen) return;
    try { sessionStorage.setItem(INTRO_SEEN, "1"); } catch { /* ignore */ }
    openFrame(introSrc(nickname));
  }, [nickname]);
  return null;
}

export function S5FrameHost() {
  const [src, setSrc] = useState(null);
  useEffect(() => {
    if (!ON) return undefined;
    const onOpen = (e) => setSrc(e.detail);
    const onMsg = (e) => { if (e.origin === window.location.origin && e.data?.type === "s5-intro-done") setSrc(null); };
    window.addEventListener("s5-frame", onOpen); window.addEventListener("message", onMsg);
    return () => { window.removeEventListener("s5-frame", onOpen); window.removeEventListener("message", onMsg); };
  }, []);
  if (!ON || !src) return null;
  return (
    <div role="dialog" aria-modal="true" aria-label="Sezonul 5" style={{ position: "fixed", inset: 0, zIndex: 10000, background: "#000" }}>
      <iframe title="Sezonul 5" src={src} allow="autoplay; fullscreen" style={{ border: 0, width: "100%", height: "100%", display: "block" }} />
      <button type="button" onClick={() => setSrc(null)} aria-label="Închide"
        style={{ position: "absolute", top: "calc(env(safe-area-inset-top, 0px) + 8px)", left: 8, width: 40, height: 40, borderRadius: "50%", border: "1px solid rgba(255,255,255,0.25)", background: "rgba(0,0,0,0.55)", color: "#fff", fontSize: 18, fontWeight: 700, cursor: "pointer", zIndex: 1 }}>✕</button>
    </div>
  );
}

// ── Pastila „Previzualizare” (doar la Admin, cât timp e pornită) ──
export function S5PreviewBar() {
  if (!S5_PREVIEW) return null;
  return (
    <div style={{ position: "fixed", left: "50%", transform: "translateX(-50%)", bottom: "calc(env(safe-area-inset-bottom, 0px) + 76px)", zIndex: 9000,
      display: "flex", alignItems: "center", gap: 8, padding: "6px 6px 6px 12px", borderRadius: 999, background: "rgba(12,13,17,0.92)",
      border: "1px solid rgba(224,188,74,0.55)", boxShadow: "0 8px 24px rgba(0,0,0,0.5)", fontSize: 12, fontWeight: 700, color: "#E0BC4A", whiteSpace: "nowrap", fontFamily: "Inter, system-ui, -apple-system, \"Segoe UI\", Arial, sans-serif" }}>
      <span>👁 Previzualizare Sezonul 5 · doar tu</span>
      <button type="button" onClick={() => setS5Preview(false)}
        style={{ minHeight: 32, padding: "0 12px", borderRadius: 999, border: 0, background: "#E0BC4A", color: "#14110a", fontWeight: 800, fontSize: 12, cursor: "pointer" }}>Ieși</button>
    </div>
  );
}

// ── Cardurile Sezonului 5 din „Surprizele Săptămânii” ──
const CARD = { display: "flex", alignItems: "center", gap: 12, width: "100%", textAlign: "left", padding: "12px 14px", marginBottom: 10, borderRadius: 14,
  background: "linear-gradient(135deg, rgba(224,188,74,0.10), rgba(21,23,29,0.95) 60%)", border: "1px solid rgba(224,188,74,0.30)", color: "#F3F1EA", cursor: "pointer", minHeight: 64 };
export function S5SurpriseCards({ nickname }) {
  if (!ON) return null;
  const item = (icon, title, sub, src) => (
    <button type="button" key={src} style={CARD} onClick={() => openFrame(src)}>
      <span style={{ fontSize: 26, lineHeight: 1, flexShrink: 0 }} aria-hidden="true">{icon}</span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontWeight: 800, fontSize: 15 }}>{title}</span>
        <span style={{ display: "block", fontSize: 12.5, color: "#A8AEBD", marginTop: 2 }}>{sub}</span>
      </span>
      <span style={{ color: "#E0BC4A", fontSize: 20 }} aria-hidden="true">›</span>
    </button>
  );
  return (
    <div style={{ margin: "4px 0 18px" }}>
      <div style={{ fontSize: 11, letterSpacing: "0.18em", color: "#E0BC4A", fontWeight: 800, margin: "0 2px 8px" }}>🐺 SEZONUL 5 · ETAPA 1</div>
      {item("⚔️", "Surpriza Mare · Bătălia caselor", "2 contra 2 și 4 contra 4 · grupa și harta Westerosului", "/s5demo/batalie/index.html")}
      <div style={{ fontSize: 11, letterSpacing: "0.12em", color: "#8D93A3", fontWeight: 700, margin: "12px 2px 8px" }}>SURPRIZA MICĂ · ALEGI UNA DINTRE ELE</div>
      {item("🚪", "Hodor, ține ușa!", "Duel 1v1 · alegi noaptea în care fugi", "/s5demo/hodor/index.html")}
      {item("🎭", "Fețele lui Arya", "Duel 1v1 de bluf · fețele de pe zid", "/s5demo/arya/index.html")}
      {item("🕊️", "Șoaptele lui Varys", "Noroc · Varys minte o dată din trei", "/s5demo/varys/index.html")}
      {item("🎬", "Revezi ceremonia caselor", "Intro-ul tău de la lansarea sezonului", introSrc(nickname))}
    </div>
  );
}
