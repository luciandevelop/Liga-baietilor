import { useEffect, useRef, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";
import { SEASON_CASTS, identityOf } from "../services/seasonCast";
import { SEASON_THEME } from "../seasonTheme";

// ══════════════════════════════════════════════════════════════════
// 🎄 Identitatea de sezon: tabăra + personajul fiecărui jucător.
// Distribuția (seasonNumbers/season4) se citește O SINGURĂ DATĂ per pornire.
// Când tema nu e activă, componentele de aici nu afișează nimic.
// ══════════════════════════════════════════════════════════════════
export const S4CFG = SEASON_CASTS.s4;
// 🐺 În previzualizarea Sezonului 5 se citește distribuția caselor (seasonNumbers/season5), chiar dacă nu e activată.
const CFG = SEASON_THEME === "s5" ? SEASON_CASTS.s5 : S4CFG;
let castCache;          // undefined = necitit · null = lipsă · obiect = documentul
let castPromise = null;
const subs = new Set();
export function loadSeasonCast() {
  if (!castPromise) {
    castPromise = getDoc(doc(db, "seasonNumbers", CFG.docId))
      .then((s) => { castCache = s.exists() ? s.data() : null; })
      .catch(() => { castCache = null; })
      .then(() => { subs.forEach((f) => f()); return castCache; });
  }
  return castPromise;
}
export function useSeasonCast() {
  const [, setT] = useState(0);
  useEffect(() => {
    if (SEASON_THEME !== "s4" && SEASON_THEME !== "s5") return undefined;
    const f = () => setT((x) => x + 1);
    subs.add(f);
    loadSeasonCast();
    return () => subs.delete(f);
  }, []);
  const ok = SEASON_THEME === "s5" ? !!castCache?.cast : SEASON_THEME === "s4" && castCache?.active;
  if (!ok) return { cfg: CFG, cast: null };
  return { cfg: CFG, cast: castCache.cast || {} };
}
export function useIdentity(uid) {
  const { cfg, cast } = useSeasonCast();
  return cast && uid ? identityOf(cfg, cast[uid]) : null;
}

// ── Emblema taberei = mascota din ANTETUL APROBAT (maimuța Santa / maimuța Grinch). ──
export const mascotUrl = (team) => (SEASON_CASTS.s5.teams[team] ? `/s5/mic_${team}.webp` : `/s4/mascota_${team === "santa" ? "santa" : "grinch"}.webp`);
export function TeamIcon({ team, size = 14, ring = true }) {
  const t = CFG.teams[team] || S4CFG.teams[team];
  const house = !!SEASON_CASTS.s5.teams[team];
  return (
    <img src={mascotUrl(team)} alt="" width={size} height={size} style={{
      width: size, height: size, borderRadius: "50%", objectFit: house ? "contain" : "cover", flexShrink: 0, display: "inline-block",
      boxShadow: ring && t && !house ? `0 0 0 1.5px ${t.text}, 0 0 8px ${t.c1}` : "none", background: house ? "transparent" : "#0c1322",
    }} />
  );
}

// Insigna taberei (clasament, liste): mascota taberei; compact = doar mascota.
export function TeamBadge({ uid, compact = false }) {
  const id = useIdentity(uid);
  if (!id) return null;
  const t = id.team;
  if (compact) return <span title={`${t.label}${id.characterName ? ` · ${id.characterName}` : ""}`} style={{ display: "inline-flex", flexShrink: 0 }}><TeamIcon team={id.teamId} size={26} /></span>;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, flexShrink: 0, padding: "2px 8px 2px 2px", borderRadius: 999, background: "rgba(0,0,0,0.35)", border: `1px solid ${t.text}66` }}>
      <TeamIcon team={id.teamId} size={18} ring={false} />
      <span style={{ fontSize: 9, fontWeight: 900, letterSpacing: "0.1em", color: t.text }}>{t.label}</span>
    </span>
  );
}

// „MOȘ CRĂCIUN · TEAM SANTA” — sub porecla jucătorului.
export function IdentityLine({ uid, style, showTeam = true }) {
  const id = useIdentity(uid);
  if (!id) return null;
  return (
    <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.06em", color: id.team.text, textTransform: "uppercase", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", ...style }}>
      {id.characterName || ""}{id.characterName && showTeam ? " · " : ""}{showTeam ? id.team.label : ""}
    </span>
  );
}

// Seria cardului de jucător în Sezonul 4: rama în culorile taberei.
export function seasonCardSeries(id, base) {
  if (!id) return null;
  if (SEASON_CASTS.s5.teams[id.teamId]) {
    const t = id.team;
    return {
      ...base, texture: "metal", primary: t.c2, secondary: t.c1, bg: [t.c1 + "AA", "#15171d", "#0c0d11"], name: t.label,
      icon: <img src={mascotUrl(id.teamId)} alt="" style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }} />,
      motto: t.motto,
    };
  }
  const santa = id.teamId === "santa";
  return {
    ...base,
    texture: "metal",
    primary: santa ? "#C8202F" : "#2E9B4A",
    secondary: santa ? "#F2CB6B" : "#B98AF0",
    bg: santa ? ["#3a0d16", "#1a1422", "#0c111e"] : ["#0e2a1c", "#111a26", "#0b101c"],
    name: id.team.label,
    icon: <img src={mascotUrl(id.teamId)} alt="" style={{ width: "100%", height: "100%", borderRadius: "50%", objectFit: "cover", display: "block" }} />,
    motto: S4CFG.slogan,
  };
}

// ── Atmosfera globală a sezonului (doar cu Sezonul 4 activ). Nimic nu blochează atingerile.
//   • în spate: scena din afișul aprobat, estompată + lumini de Crăciun departe (bokeh) + brazi înzăpeziți jos;
//   • deasupra: ninsoare cu adâncime (fulgi mici departe, câțiva fulgi mari, moi, aproape de cameră).
const BOKEH = [
  [4, 24, 34, "255,196,92"], [96, 30, 30, "74,222,128"], [3, 46, 22, "225,29,52"], [97, 52, 26, "255,196,92"], [5, 68, 18, "255,214,140"],
  [95, 74, 22, "140,255,190"], [2, 86, 26, "255,196,92"], [98, 92, 20, "74,222,128"], [50, 98, 30, "255,214,140"], [30, 97, 18, "225,29,52"],
];
function Pines() {
  // siluete de brazi, cu zăpadă pe crengi — la marginea de jos, foarte discret
  const tree = (x, h, w) => {
    const y = 160 - h; const lv = [0, 0.28, 0.52, 0.74];
    return lv.map((k, i) => {
      const top = y + h * k * 0.82, ww = w * (0.38 + k * 0.62), bot = top + h * 0.34;
      return `<path d="M${x} ${top} L${x + ww / 2} ${bot} L${x - ww / 2} ${bot} Z" fill="url(#pg)"/><path d="M${x} ${top} L${x + ww * 0.22} ${top + h * 0.12} Q${x} ${top + h * 0.09} ${x - ww * 0.22} ${top + h * 0.12} Z" fill="rgba(235,243,255,${0.5 - i * 0.08})"/>`;
    }).join("") + `<rect x="${x - 2}" y="157" width="4" height="4" fill="#0a0f1a"/>`;
  };
  const trees = [[20, 120, 70], [70, 150, 86], [128, 100, 60], [300, 140, 84], [350, 108, 64], [392, 132, 76], [250, 90, 52]].map(([x, h, w]) => tree(x, h, w)).join("");
  return (
    <svg viewBox="0 0 420 160" preserveAspectRatio="xMidYMax slice" style={{ position: "absolute", left: 0, right: 0, bottom: 0, width: "100%", height: "26vh", opacity: 0.62 }}
      dangerouslySetInnerHTML={{ __html: `<defs><linearGradient id="pg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#12203a"/><stop offset="1" stop-color="#070b14"/></linearGradient></defs>${trees}<rect x="0" y="156" width="420" height="4" fill="rgba(225,235,250,0.25)"/>` }} />
  );
}
export function SeasonDecor() {
  const ref = useRef(null);
  useEffect(() => {
    if (SEASON_THEME !== "s4") return undefined;
    const cv = ref.current; if (!cv) return undefined;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const ctx = cv.getContext("2d"); const dpr = Math.min(2, window.devicePixelRatio || 1);
    let W = 0, H = 0, raf = 0, last = 0;
    const size = () => { W = window.innerWidth; H = window.innerHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    size();
    // 3 planuri: departe (mici, lenți), mijloc, aproape (mari, moi, puțini)
    const mk = (z, init) => ({ z, x: Math.random() * W, y: init ? Math.random() * H : -20, r: z === 2 ? 5 + Math.random() * 6 : z === 1 ? 1.6 + Math.random() * 1.2 : 0.7 + Math.random() * 0.8,
      v: z === 2 ? 38 + Math.random() * 20 : z === 1 ? 22 + Math.random() * 12 : 10 + Math.random() * 8, a: z === 2 ? 0.16 + Math.random() * 0.1 : z === 1 ? 0.5 : 0.38, ph: Math.random() * 6.28 });
    // mai puțini și mai fini (dec 2026: zăpada doar în fundal, nu peste conținut)
    const P = [...Array.from({ length: 14 }, () => mk(0, true)), ...Array.from({ length: 8 }, () => mk(1, true)), ...Array.from({ length: 2 }, () => mk(2, true))];
    const draw = (t) => {
      const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
      ctx.clearRect(0, 0, W, H);
      for (let i = 0; i < P.length; i++) {
        const f = P[i]; f.y += f.v * dt; f.ph += dt * (0.6 + f.z * 0.2); f.x += Math.sin(f.ph) * (0.15 + f.z * 0.2);
        if (f.y > H + 20) { P[i] = mk(f.z, false); continue; }
        if (f.z === 2) {
          const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
          g.addColorStop(0, `rgba(255,255,255,${f.a})`); g.addColorStop(1, "rgba(255,255,255,0)");
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill();
        } else { ctx.globalAlpha = f.a; ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1; }
      }
      raf = requestAnimationFrame(draw);
    };
    const vis = () => { cancelAnimationFrame(raf); if (!document.hidden && !reduce) raf = requestAnimationFrame((t) => { last = t; draw(t); }); };
    if (!reduce) raf = requestAnimationFrame(draw);
    window.addEventListener("resize", size); document.addEventListener("visibilitychange", vis);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", size); document.removeEventListener("visibilitychange", vis); };
  }, []);
  if (SEASON_THEME !== "s4") return null;
  return (
    <>
      <style>{`@keyframes plTwinkle { 0%,100% { opacity: .55 } 50% { opacity: 1 } }`}</style>
      <div aria-hidden="true" style={{ position: "fixed", inset: 0, zIndex: -1, pointerEvents: "none", overflow: "hidden" }}>
        <div style={{ position: "absolute", inset: "-4%", background: "url(/s4/fundal.webp) center 20% / cover no-repeat", transform: "scale(1.04)" }} />
        <div style={{ position: "absolute", inset: 0, background:
          "radial-gradient(70% 40% at 0% 0%, rgba(225,29,52,0.22), transparent 70%), radial-gradient(70% 40% at 100% 0%, rgba(74,222,128,0.12), transparent 70%), linear-gradient(180deg, rgba(11,17,32,0.30) 0%, rgba(11,17,32,0.62) 32%, rgba(9,13,24,0.82) 64%, rgba(8,12,22,0.90) 100%)" }} />
        {BOKEH.map(([x, y, r, c], i) => (
          <span key={i} style={{ position: "absolute", left: `${x}%`, top: `${y}%`, width: r, height: r, marginLeft: -r / 2, borderRadius: "50%",
            background: `radial-gradient(circle, rgba(${c},0.55) 0%, rgba(${c},0.18) 45%, transparent 70%)`, filter: "blur(1.5px)",
            animation: `plTwinkle ${4 + (i % 4)}s ease-in-out ${(i % 5) * 0.8}s infinite` }} />
        ))}
        <Pines />
      </div>
      {/* zăpada stă ÎN SPATELE conținutului (peste fundal, sub carduri și texte) */}
      <canvas ref={ref} aria-hidden="true" style={{ position: "fixed", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: -1 }} />
    </>
  );
}
