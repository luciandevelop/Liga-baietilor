import { useEffect, useMemo, useRef, useState } from "react";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase";
import { SEASON_THEME, S5_PREVIEW, setS5Preview } from "../seasonTheme";
import { SEASON_CASTS } from "../services/seasonCast";
import { playerCode } from "../services/seasonCastService";
import { s5CodeOf } from "../assets/avatars";
import { useIdentity, useSeasonCast } from "./SeasonIdentity";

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
    const P = Array.from({ length: 26 }, () => mk(true));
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
      <style>{`@keyframes plS5Breath { from { transform: scale(1.04) } to { transform: scale(1.09) translateY(-1%) } } @media (prefers-reduced-motion: reduce) { [style*="plS5Breath"] { animation: none !important } }`}</style>
      <div aria-hidden="true" style={{ position: "fixed", inset: 0, zIndex: -1, pointerEvents: "none", overflow: "hidden" }}>
        {/* Tronul de Fier gol, în sala întunecată (ca afișul din spatele temei de Crăciun) */}
        <div style={{ position: "absolute", inset: "-4%", background: "url(/s5/fundal.webp) center 18% / cover no-repeat", transform: "scale(1.04)", animation: "plS5Breath 18s ease-in-out infinite alternate" }} />
        <div style={{ position: "absolute", inset: 0, background:
          "radial-gradient(75% 40% at 50% 6%, rgba(255,196,110,0.20), transparent 70%), linear-gradient(180deg, rgba(10,11,15,0.12) 0%, rgba(10,11,15,0.30) 35%, rgba(10,11,15,0.55) 70%, rgba(10,11,15,0.72) 100%)" }} />
        <div style={{ position: "absolute", inset: 0, background: "radial-gradient(120% 80% at 50% 40%, transparent 60%, rgba(0,0,0,0.45) 100%)" }} />
      </div>
      <canvas ref={ref} aria-hidden="true" style={{ position: "fixed", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: -1 }} />
    </>
  );
}

// ── Pagină S5 deschisă peste aplicație (intro, surprize). Se închide cu ✕ sau când pagina anunță finalul. ──
// intro-ul: o singură dată pe sesiunea de previzualizare (pus pe ecranul principal, unde știm porecla)
// După lansare: ceremonia apare O SINGURĂ DATĂ pe fiecare telefon (localStorage); în previzualizare, o dată pe sesiune.
const INTRO_DONE = "pl_s5_intro_done";
export function S5AutoIntro({ nickname }) {
  useEffect(() => {
    if (!ON || !nickname) return;
    const store = S5_PREVIEW ? sessionStorage : localStorage;
    const key = S5_PREVIEW ? INTRO_SEEN : INTRO_DONE;
    let seen = false; try { seen = store.getItem(key) === "1"; } catch { /* ignore */ }
    if (seen) return;
    try { store.setItem(key, "1"); } catch { /* ignore */ }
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
      <div style={{ fontSize: 11, letterSpacing: "0.18em", color: "#E0BC4A", fontWeight: 800, margin: "0 2px 8px" }}>🐺 SEZONUL 5</div>
      {item("🎬", "Revezi ceremonia caselor", "Intro-ul tău de la lansarea sezonului", introSrc(nickname))}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════
// 🛡️ Admin — CASELE SEZONULUI 5. Distribuția e fixă (aprobată), deci nu se alege nimic:
// fiecare cont activ e găsit după folderul lui de avatare (sau după poreclă) și pus în casa lui.
// „Salvează” scrie seasonNumbers/season5 cu active:false — NU activează sezonul, NU schimbă avatare.
// ══════════════════════════════════════════════════════════════════
export function S5CastPanel({ players = [] }) {
  const cfg = SEASON_CASTS.s5;
  const [saved, setSaved] = useState(undefined);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    getDoc(doc(db, "seasonNumbers", cfg.docId)).then((d) => setSaved(d.exists() ? d.data() : null)).catch((e) => { setSaved(null); setMsg(`Eroare la citire: ${e.code || e.message}`); });
  }, [cfg.docId]);
  const codes = useMemo(() => new Set(cfg.characters.map((c) => c.code)), [cfg]);
  const active = useMemo(() => players.filter((p) => p.status === "active"), [players]);
  const byCode = useMemo(() => {
    const m = {};
    active.forEach((p) => {
      let c = null;
      try { c = playerCode(p); } catch { c = null; }
      if (!codes.has(c)) c = s5CodeFor(p.nickname);
      if (c && codes.has(c) && !m[c]) m[c] = p;
    });
    return m;
  }, [active, codes]);
  const placedUids = new Set(Object.values(byCode).map((p) => p.uid));
  const without = active.filter((p) => !placedUids.has(p.uid));
  const missing = cfg.characters.filter((c) => !byCode[c.code]);
  const save = async () => {
    if (!window.confirm(`Salvezi casele Sezonului 5 (${Object.keys(byCode).length} jucători)?\n\nNu activează sezonul și nu schimbă avatarele. Jucătorii nu văd nimic.`)) return;
    setBusy(true); setMsg("");
    try {
      const cast = {};
      cfg.characters.forEach((c) => { const p = byCode[c.code]; if (p) cast[p.uid] = { team: c.team, character: c.id, code: c.code, avatarId: null }; });
      // Nu atinge „active”: dacă sezonul e deja lansat, rămâne lansat.
      await setDoc(doc(db, "seasonNumbers", cfg.docId), { cast, savedAt: serverTimestamp() }, { merge: true });
      setSaved((v) => ({ ...(v || {}), cast }));
      setMsg("✓ Casele sunt salvate. Le vezi în previzualizare: sigiliul casei lângă nume, în clasament.");
    } catch (e) { setMsg(`Eroare: ${e.code || e.message}`); }
    setBusy(false);
  };
  const savedN = saved?.cast ? Object.keys(saved.cast).length : 0;
  return (
    <div>
      <p style={{ fontSize: 12, color: "#A8AEBD", margin: "0 0 10px", lineHeight: 1.5 }}>
        Distribuția aprobată, găsită automat pe conturi. {saved === undefined ? "Se verifică…" : savedN ? `Salvată: ${savedN} jucători${saved.active ? " · ACTIV" : " · neactivată"}.` : "Încă nesalvată."}
      </p>
      {cfg.teamOrder.map((h) => {
        const t = cfg.teams[h];
        return (
          <div key={h} style={{ marginBottom: 10, padding: 10, borderRadius: 12, border: `1px solid ${t.c2}55`, background: `linear-gradient(135deg, ${t.c1}33, rgba(0,0,0,0.2))` }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 900, fontSize: 12, letterSpacing: "0.08em", color: t.text, marginBottom: 6 }}>
              <img src={`/s5/mic_${h}.webp`} alt="" width={22} height={22} style={{ width: 22, height: 22, objectFit: "contain" }} />{t.label}
            </div>
            {cfg.characters.filter((c) => c.team === h).map((c) => {
              const p = byCode[c.code];
              return (
                <div key={c.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 0" }}>
                  <img src={`/s5demo/aplicatie/img/p/${c.code}.webp`} alt="" width={30} height={40} style={{ width: 30, height: 40, borderRadius: 6, objectFit: "cover", flexShrink: 0 }} />
                  <span style={{ flex: 1, minWidth: 0, fontSize: 13 }}>
                    <b style={{ color: "#fff" }}>{p ? p.nickname : "—"}</b>
                    <span style={{ display: "block", fontSize: 11, color: "#A8AEBD" }}>{c.name}</span>
                  </span>
                  <span style={{ fontSize: 12, fontWeight: 800, color: p ? "#5be08a" : "#ff8a7a" }}>{p ? "✓" : "✗ cont negăsit"}</span>
                </div>
              );
            })}
          </div>
        );
      })}
      {missing.length > 0 && <p style={{ fontSize: 12, color: "#ff8a7a", margin: "4px 0" }}>Negăsiți: {missing.map((c) => c.name).join(", ")} — spune-mi și îi potrivesc eu.</p>}
      {without.length > 0 && <p style={{ fontSize: 12, color: "#E0BC4A", margin: "4px 0" }}>Activi fără casă: {without.map((p) => p.nickname || p.uid).join(", ")}</p>}
      <button type="button" onClick={save} disabled={busy || Object.keys(byCode).length === 0}
        style={{ width: "100%", minHeight: 48, marginTop: 8, borderRadius: 12, border: "1px solid rgba(224,188,74,0.6)", background: "rgba(224,188,74,0.12)", color: "#F3F1EA", fontWeight: 800, fontSize: 14, cursor: "pointer" }}>
        {busy ? "Se salvează…" : savedN ? "💾 Salvează din nou casele" : "💾 Salvează casele (nu activează nimic)"}
      </button>
      {msg && <p style={{ fontSize: 12, color: msg.startsWith("✓") ? "#5be08a" : "#ff8a7a", margin: "8px 0 0" }}>{msg}</p>}
    </div>
  );
}

// ── Identitatea S5 după avatar (casa + personajul), fără să depindă de distribuția salvată ──
const CH_BY_CODE = Object.fromEntries(SEASON_CASTS.s5.characters.map((c) => [c.code, c]));
export function s5IdentityOfAvatar(avatarId) {
  if (!ON) return null;
  const ch = CH_BY_CODE[s5CodeOf(avatarId)];
  if (!ch) return null;
  const team = SEASON_CASTS.s5.teams[ch.team];
  return { team, teamId: ch.team, character: ch, characterName: ch.name };
}
// Locurile 1–3 în Sezonul 5: Tronul și cei doi de sub el (în loc de medalii).
export const S5_RANK = {
  1: { title: "Pe Tronul de Fier", icon: "/s5/rang_tron.webp" },
  2: { title: "Mâna Regelui", roman: "II" },
  3: { title: "Lord Comandant", roman: "III" },
};

// ══════════════════════════════════════════════════════════════════
// 🚀 LANSAREA SEZONULUI 5 — pentru TOȚI jucătorii.
// seasonNumbers/season5.active = true → la următoarea deschidere, fiecare telefon trece pe tema Sezonului 5
// (header, culori, avatarele Game of Thrones, casele) și vede o singură dată ceremonia lui de intrare.
// „Oprește” = active:false → telefoanele revin la tema de dinainte. Nu se șterge nimic.
// ══════════════════════════════════════════════════════════════════
export async function syncSeasonTheme(applyFn) {
  try {
    const [s5, s4] = await Promise.all([getDoc(doc(db, "seasonNumbers", "season5")), getDoc(doc(db, "seasonNumbers", "season4"))]);
    if (s5.exists() && s5.data().active === true) return applyFn("s5", true);
    return applyFn("s4", s4.exists() && s4.data().active === true);
  } catch { return false; }
}

export function S5LaunchPanel() {
  const [d, setD] = useState(undefined);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const load = () => getDoc(doc(db, "seasonNumbers", "season5")).then((x) => setD(x.exists() ? x.data() : null)).catch((e) => { setD(null); setMsg(`Eroare la citire: ${e.code || e.message}`); });
  useEffect(() => { load(); }, []);
  const n = d?.cast ? Object.keys(d.cast).length : 0;
  const active = d?.active === true;
  const set = async (on) => {
    const q = on
      ? `🚀 Lansezi Sezonul 5 pentru TOȚI jucătorii?\n\nLa următoarea deschidere a aplicației, fiecare vede: tema și header-ul Game of Thrones, avatarele noi, casele și, o singură dată, ceremonia lui de intrare.\n\nPunctele și clasamentele nu se schimbă.`
      : "Oprești Sezonul 5? Telefoanele revin la tema de dinainte (nu se șterge nimic).";
    if (!window.confirm(q)) return;
    setBusy(true); setMsg("");
    try {
      await setDoc(doc(db, "seasonNumbers", "season5"), { active: on, [on ? "activatedAt" : "pausedAt"]: serverTimestamp() }, { merge: true });
      await load();
      setMsg(on ? "✓ Sezonul 5 e lansat. Închide aplicația de tot și redeschide-o ca să-l vezi și tu (ca jucător, nu în previzualizare)." : "Sezonul 5 e oprit.");
    } catch (e) { setMsg(`Eroare: ${e.code || e.message}`); }
    setBusy(false);
  };
  return (
    <div style={{ marginTop: 12, padding: 12, borderRadius: 14, border: "1px solid rgba(224,188,74,0.5)", background: "rgba(224,188,74,0.07)" }}>
      <div style={{ fontWeight: 900, fontSize: 14, color: "#F3D98A", marginBottom: 4 }}>🚀 Lansarea Sezonului 5</div>
      <p style={{ fontSize: 12, color: "#C9C2B0", margin: "0 0 10px", lineHeight: 1.5 }}>
        {d === undefined ? "Se verifică…" : active ? "✅ LANSAT — toți jucătorii sunt în Sezonul 5." : n < 16 ? `Salvează întâi casele (mai sus): acum sunt ${n} din 16.` : "Gata de lansare: casele sunt salvate. Jucătorii încă văd Sezonul 4."}
      </p>
      {!active ? (
        <button type="button" disabled={busy || n < 16} onClick={() => set(true)}
          style={{ width: "100%", minHeight: 52, borderRadius: 12, border: 0, cursor: busy || n < 16 ? "default" : "pointer", fontWeight: 900, fontSize: 15, opacity: busy || n < 16 ? 0.5 : 1,
            background: "linear-gradient(180deg, #F3D98A, #C99A2E)", color: "#14110a" }}>
          {busy ? "Se lansează…" : "🚀 Lansează Sezonul 5 pentru toți"}
        </button>
      ) : (
        <button type="button" disabled={busy} onClick={() => set(false)}
          style={{ width: "100%", minHeight: 44, borderRadius: 12, border: "1px solid rgba(255,255,255,0.18)", cursor: "pointer", fontWeight: 700, fontSize: 13.5, background: "rgba(255,255,255,0.06)", color: "#fff" }}>
          ⏸ Oprește Sezonul 5 (doar în caz de urgență)
        </button>
      )}
      {msg && <p style={{ fontSize: 12, color: msg.startsWith("✓") ? "#7fe0a0" : "#ffb4a8", margin: "8px 0 0", lineHeight: 1.45 }}>{msg}</p>}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════
// 🏰 Home — „Casa ta”: casa, personajul și scorul bătăliei caselor din etapa curentă
// (totalul punctelor din etapă ale celor 4 din fiecare casă, live). La apăsare: Surprize.
// Programul aprobat: E1 Stark–Lannister · Baratheon–Targaryen; E2 Stark–Baratheon · Lannister–Targaryen;
// E3 Stark–Targaryen · Lannister–Baratheon; E4 finalele (după grupă).
// ══════════════════════════════════════════════════════════════════
const S5_MATCHUPS = {
  1: [["stark", "lannister"], ["baratheon", "targaryen"]],
  2: [["stark", "baratheon"], ["lannister", "targaryen"]],
  3: [["stark", "targaryen"], ["lannister", "baratheon"]],
};
export function S5HouseCard({ uid, etapaPts = {}, gwNumber, onOpen }) {
  const id = useIdentity(uid);
  const { cfg, cast } = useSeasonCast();
  if (!ON || !id || !cast) return null;
  const n = S5_MATCHUPS[gwNumber] ? gwNumber : (S5_PREVIEW ? 1 : null);
  const pair = n ? S5_MATCHUPS[n].find((m) => m.includes(id.teamId)) : null;
  const mine = id.teamId, foe = pair ? pair.find((h) => h !== mine) : null;
  const sum = (h) => Object.keys(cast).filter((u) => cast[u]?.team === h).reduce((a, u) => a + (etapaPts[u] || 0), 0);
  const a = sum(mine), b = foe ? sum(foe) : 0;
  const T = cfg.teams, t = T[mine], f = foe ? T[foe] : null;
  const lead = a === b ? null : a > b ? mine : foe;
  const side = (h, pts) => (
    <span style={{ display: "flex", alignItems: "center", gap: 7, flexDirection: h === mine ? "row" : "row-reverse", minWidth: 0 }}>
      <img src={`/s5/mic_${h}.webp`} alt="" width={30} height={30} style={{ width: 30, height: 30, objectFit: "contain", flexShrink: 0 }} />
      <span style={{ display: "flex", flexDirection: "column", alignItems: h === mine ? "flex-start" : "flex-end", minWidth: 0 }}>
        <span style={{ fontFamily: "Cinzel, Georgia, serif", fontWeight: 900, fontSize: 12, letterSpacing: ".06em", color: T[h].text, whiteSpace: "nowrap" }}>{T[h].short.toUpperCase()}</span>
        <span style={{ fontWeight: 900, fontSize: 22, lineHeight: 1.05, color: lead === h ? "#F3D98A" : "#fff", textShadow: lead === h ? "0 0 12px rgba(224,188,74,.5)" : "none" }}>{pts}</span>
      </span>
    </span>
  );
  return (
    <button type="button" onClick={onOpen} style={{ display: "block", width: "100%", textAlign: "left", cursor: "pointer", marginBottom: 18, padding: 0, borderRadius: 20, border: `1px solid ${t.c2}66`,
      background: `radial-gradient(120% 90% at 0% 0%, ${t.c1}66, transparent 60%), linear-gradient(180deg, rgba(20,22,28,.94), rgba(12,13,18,.96))`, boxShadow: `0 12px 28px rgba(0,0,0,.5), 0 0 22px -8px ${t.glow}`, color: "#fff", overflow: "hidden" }}>
      <span style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 16px 12px" }}>
        <img src={`/s5/mic_${mine}.webp`} alt="" width={48} height={48} style={{ width: 48, height: 48, objectFit: "contain", flexShrink: 0, filter: `drop-shadow(0 0 10px ${t.glow})` }} />
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontFamily: "Cinzel, Georgia, serif", fontWeight: 900, fontSize: 17, letterSpacing: ".05em", color: t.text }}>{t.label}</span>
          <span style={{ display: "block", fontSize: 12, fontStyle: "italic", color: "#C9C2B0", marginTop: 1 }}>„{t.motto}”</span>
          <span style={{ display: "block", fontSize: 11.5, fontWeight: 700, color: "#A8AEBD", marginTop: 3, letterSpacing: ".04em" }}>TU: {String(id.characterName || "").toUpperCase()}</span>
        </span>
        <span style={{ color: "#E0BC4A", fontSize: 20 }} aria-hidden="true">→</span>
      </span>
      {f && (
        <span style={{ display: "block", padding: "10px 16px 13px", borderTop: "1px solid rgba(255,255,255,.07)", background: "rgba(0,0,0,.22)" }}>
          <span style={{ display: "block", fontSize: 10.5, fontWeight: 800, letterSpacing: ".16em", color: "#E0BC4A", marginBottom: 7 }}>⚔️ BĂTĂLIA CASELOR · ETAPA {n}</span>
          <span style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", alignItems: "center", gap: 8 }}>
            {side(mine, a)}
            <span style={{ fontFamily: "Cinzel, Georgia, serif", fontWeight: 900, fontSize: 13, color: "#8D93A3" }}>VS</span>
            {side(foe, b)}
          </span>
          <span style={{ display: "block", fontSize: 11.5, color: "#A8AEBD", marginTop: 8 }}>
            {lead ? `${T[lead].short} conduce cu ${Math.abs(a - b)} PCT. Casa cu mai multe puncte în etapă cucerește regiunea.` : "Egalitate. Casa cu mai multe puncte în etapă cucerește regiunea."}
          </span>
        </span>
      )}
    </button>
  );
}
