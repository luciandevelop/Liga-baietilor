import { useEffect, useId, useMemo, useRef, useState } from "react";
import ClubLogo from "./ClubLogo";
import { getAvatarUrl } from "../assets/avatars";
import { PG_CAP, PG_NAME, basePoints, isSettled, scoreDuel } from "../services/poisonGiftEngine";
import DuelStage3D, { webglAvailable } from "./DuelWorld3D";

// ══════════════════════════════════════════════════════════════════
// 🎁☠ CADOUL OTRĂVIT — arenă 3D (patinoarul din piață, DuelWorld3D.jsx); rezervă 2D pentru telefoanele fără WebGL.
// Personajele își aruncă cadouri; la meciuri, cadoul cu puncte se deschide frumos,
// cel cu 0 puncte se ÎNNEGREȘTE (otrăvit ☠). Animațiile NU țin mecanica: alegerile
// sunt salvate pe server înainte de orice scenă; SARI PESTE / REPLAY nu schimbă nimic.
// ══════════════════════════════════════════════════════════════════
const INK = "#1b2340";
const TEAM = {
  santa: { label: "TEAM SANTA", c1: "#E5383B", c2: "#FFCF4D", hi: "#ff7478", soft: "#ffd9d4", glow: "255,190,90", magic: ["255,207,77", "255,120,110", "255,255,255"] },
  grinch: { label: "TEAM GRINCH", c1: "#2FA84F", c2: "#A78BFA", hi: "#62e28f", soft: "#d8f5d9", glow: "110,230,140", magic: ["120,240,130", "180,150,255", "255,255,255"] },
};
const teamOf = (cast, uid) => (cast?.[uid]?.team === "grinch" ? "grinch" : cast?.[uid]?.team === "santa" ? "santa" : null);
const fmtLeft = (ms) => {
  if (ms <= 0) return "a expirat";
  const d = Math.floor(ms / 86400e3), h = Math.floor((ms % 86400e3) / 3600e3), m = Math.floor((ms % 3600e3) / 60e3);
  return d > 0 ? `${d} ${d === 1 ? "zi" : "zile"} și ${h} h` : h > 0 ? `${h} h ${m} min` : `${m} min`;
};
const when = (ms) => new Date(ms).toLocaleString("ro-RO", { weekday: "long", hour: "2-digit", minute: "2-digit" });
const matchLabel = (m) => (m ? `${m.homeTeam} – ${m.awayTeam}` : "Meci scos din etapă");
const shortLabel = (m) => (m ? `${m.homeTeam.split(" ")[0]}–${m.awayTeam.split(" ")[0]}` : "—");
const giftState = (x) => (!x.settled ? "idle" : x.points === 0 ? "poison" : x.points >= 70 ? "gold" : "good");

// ── SUNET: efecte sintetizate în browser (originale, fără drepturi de autor). ──
let AC = null;
function ac() { try { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === "suspended") AC.resume(); } catch { AC = null; } return AC; }
function noise(c, dur) { const b = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = c.createBufferSource(); s.buffer = b; return s; }
function tone(c, t0, f, dur, type = "sine", vol = 0.2, f2) { const o = c.createOscillator(); const g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); o.connect(g).connect(c.destination); o.start(t0); o.stop(t0 + dur + 0.05); }
function burst(c, t0, dur, freq, q, vol, type = "bandpass") { const n = noise(c, dur); const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = c.createGain(); g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); n.connect(f).connect(g).connect(c.destination); n.start(t0); }
const SFX = {
  wrap: (c, t) => { burst(c, t, 0.2, 3200, 0.8, 0.22); burst(c, t + 0.1, 0.16, 2400, 0.8, 0.16); },
  unwrap: (c, t) => { burst(c, t, 0.3, 2800, 0.6, 0.3, "highpass"); [880, 1320, 1760].forEach((f, i) => tone(c, t + 0.12 + i * 0.07, f, 0.35, "triangle", 0.07)); },
  chain: (c, t) => { for (let i = 0; i < 5; i++) { burst(c, t + i * 0.07, 0.08, 4200 + i * 300, 12, 0.2); tone(c, t + i * 0.07, 2600 + i * 120, 0.1, "square", 0.02); } },
  magic: (c, t) => { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(c, t + i * 0.06, f, 0.5, "sine", 0.07)); },
  boing: (c, t) => { tone(c, t, 220, 0.18, "triangle", 0.18, 560); tone(c, t + 0.14, 560, 0.22, "triangle", 0.12, 260); },
  whistle: (c, t) => { tone(c, t, 500, 0.7, "sine", 0.07, 1500); },
  pow: (c, t) => { burst(c, t, 0.35, 900, 0.6, 0.7, "lowpass"); tone(c, t, 170, 0.3, "square", 0.1, 60); },
  boom: (c, t) => { burst(c, t, 0.8, 180, 0.5, 0.8, "lowpass"); tone(c, t, 90, 0.7, "sine", 0.45, 35); },
  dark: (c, t) => { tone(c, t, 196, 0.25, "triangle", 0.1); tone(c, t + 0.25, 185, 0.4, "triangle", 0.1); },
  coin: (c, t) => { tone(c, t, 1320, 0.1, "square", 0.05); tone(c, t + 0.08, 1760, 0.2, "square", 0.05); },
  poison: (c, t) => { for (let i = 0; i < 6; i++) tone(c, t + i * 0.08, 160 + Math.random() * 180, 0.12, "sine", 0.12, 80); burst(c, t, 0.5, 500, 0.8, 0.12, "lowpass"); },
  win: (c, t) => { [523, 659, 784, 1046].forEach((f, i) => tone(c, t + i * 0.11, f, 0.8, "triangle", 0.11)); [1046, 1318, 1568].forEach((f) => tone(c, t + 0.5, f, 1.2, "sine", 0.05)); },
  lose: (c, t) => { [392, 370, 349, 262].forEach((f, i) => tone(c, t + i * 0.2, f, 0.45, "triangle", 0.09)); },
  truce: (c, t) => { [523, 784, 1046].forEach((f, i) => tone(c, t + i * 0.18, f, 1.4, "sine", 0.07)); },
};
// Efectele din instrumente reale de orchestră: /s4/audio/pg_<nume>.mp3 (lipsă → sunetele generate de mai sus).
// Volumul fiecăruia e calculat din tăria lui → toate stau sub muzică.
const PG_VOL = { wrap: 0.25, unwrap: 0.25, chain: 0.21, magic: 0.33, boing: 0.18, whistle: 0.3, pow: 0.57, boom: 0.36, dark: 0.22, coin: 0.21, poison: 0.38, win: 0.36, lose: 0.21, truce: 0.23 };
const DUEL_MUSIC_VOL = 0.95;
const pgFiles = {}; let pgLoading = false;
function loadPgFiles() {
  if (pgLoading) return; pgLoading = true;
  Object.keys(PG_VOL).forEach((n) => { try { const a = new Audio(`/s4/audio/pg_${n}.mp3`); a.preload = "auto"; a.addEventListener("canplaythrough", () => { pgFiles[n] = a; }, { once: true }); a.load(); } catch { /* */ } });
}
function useSound() {
  const [on, setOn] = useState(() => { try { return localStorage.getItem("pg_sound") !== "0"; } catch { return true; } });
  const music = useRef(null);
  useEffect(() => { loadPgFiles(); }, []);
  const play = (name) => {
    if (!on) return;
    const f = pgFiles[name];
    if (f) { try { const a = f.cloneNode(); a.volume = PG_VOL[name] ?? 0.3; a.play().catch(() => {}); return; } catch { /* sinteză */ } }
    const c = ac(); if (!c) return; try { SFX[name]?.(c, c.currentTime + 0.01); } catch { /* sunetul nu blochează jocul */ }
  };
  // Muzica duelului: /s4/audio/duel_muzica.mp3 în buclă (punctele de buclă opționale: cursa_loop.json → „duel”).
  // Fără fișier: clopoțeii generați de până acum.
  const startMusic = () => {
    if (!on || music.current) return; const c = ac(); if (!c) return;
    const token = {}; music.current = { token, stop: () => { music.current = null; } };
    const synthLoop = () => {
      const notes = [659, 784, 880, 784, 659, 587, 523, 587]; let i = 0;
      const iv = setInterval(() => { try { const t = c.currentTime; tone(c, t, notes[i % 8], 0.35, "triangle", 0.035); if (i % 2 === 0) tone(c, t, notes[i % 8] / 2, 0.5, "sine", 0.03); i++; } catch { /* */ } }, 300);
      music.current = { stop: () => { clearInterval(iv); music.current = null; } };
    };
    Promise.all([
      fetch("/s4/audio/duel_muzica.mp3").then((r) => { if (!r.ok) throw new Error("lipsă"); return r.arrayBuffer(); }).then((ab) => c.decodeAudioData(ab)),
      fetch("/s4/audio/cursa_loop.json").then((r) => (r.ok ? r.json() : {})).catch(() => ({})),
    ]).then(([buf, li]) => {
      if (music.current?.token !== token) return;
      const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
      const L = li?.duel; if (L && L.end > L.start && L.end <= buf.duration) { src.loopStart = L.start; src.loopEnd = L.end; }
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, c.currentTime); g.gain.exponentialRampToValueAtTime(DUEL_MUSIC_VOL, c.currentTime + 1);
      src.connect(g).connect(c.destination); src.start();
      music.current = { stop: () => { try { g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.6); src.stop(c.currentTime + 0.7); } catch { /* */ } music.current = null; } };
    }).catch(() => { if (music.current?.token === token) synthLoop(); });
  };
  const stopMusic = () => music.current?.stop();
  const toggle = () => { const n = !on; setOn(n); try { localStorage.setItem("pg_sound", n ? "1" : "0"); } catch { /* */ } if (!n) stopMusic(); };
  useEffect(() => () => stopMusic(), []);
  return { on, play, toggle, startMusic, stopMusic };
}

// ── CADOUL (pictogramă rafinată, fără contur gros). Stări: idle · armed · locked · open · good · gold · poison ──
const GIFT_COLORS = {
  santa: { box: ["#d42a37", "#7a0c17"], rib: ["#fff3c8", "#e3b04a", "#8f5f10"] },
  grinch: { box: ["#22a457", "#0a4826"], rib: ["#efe6ff", "#a57cff", "#5537b8"] },
  gold: { box: ["#ffe28f", "#c98a1f"], rib: ["#ffd0d0", "#d8323e", "#7a0c17"] },
  poison: { box: ["#2c3036", "#0d0f12"], rib: ["#c9ffd2", "#3dff7a", "#0f7a33"] },
};
export function Gift({ team = "santa", state = "idle", size = 64, label, onClick, selected, points, style }) {
  const uid = useId().replace(/:/g, "");
  const col = state === "poison" ? GIFT_COLORS.poison : state === "gold" ? GIFT_COLORS.gold : GIFT_COLORS[team] || GIFT_COLORS.santa;
  const open = state === "open" || state === "good" || state === "gold";
  const cls = `pg-gift ${state === "armed" ? "pg-wiggle" : ""} ${state === "poison" ? "pg-poisoned" : ""} ${selected ? "pg-selected" : ""}`;
  const glowCol = state === "poison" ? "61,255,122" : "255,214,120";
  return (
    <button type="button" className={cls} onClick={onClick} disabled={!onClick} style={{ position: "relative", width: size, height: size * 1.1, padding: 0, border: 0, background: "none", cursor: onClick ? "pointer" : "default", ...style }}>
      {(open || state === "poison") && <span aria-hidden="true" className="pg-glow" style={{ position: "absolute", inset: "-28%", borderRadius: "50%", background: `radial-gradient(circle at 50% 42%, rgba(${glowCol},${state === "gold" ? 0.7 : 0.42}) 0%, transparent 62%)` }} />}
      <svg viewBox="0 0 100 110" width={size} height={size * 1.1} style={{ position: "relative", overflow: "visible" }}>
        <defs>
          <linearGradient id={`b${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={col.box[0]} /><stop offset="1" stopColor={col.box[1]} /></linearGradient>
          <linearGradient id={`r${uid}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={col.rib[2]} /><stop offset=".45" stopColor={col.rib[0]} /><stop offset="1" stopColor={col.rib[1]} /></linearGradient>
          <radialGradient id={`g${uid}`} cx=".5" cy=".5" r=".5"><stop offset="0" stopColor={`rgba(${glowCol},.95)`} /><stop offset="1" stopColor={`rgba(${glowCol},0)`} /></radialGradient>
        </defs>
        <ellipse cx="50" cy="104" rx="36" ry="4.5" fill="rgba(0,0,0,.35)" />
        <rect x="16" y="50" width="68" height="52" rx="6" fill={`url(#b${uid})`} stroke="rgba(0,0,0,.35)" strokeWidth="1.2" style={{ transition: "fill .9s ease" }} />
        <path d="M62 51 H78 a5 5 0 0 1 5 5 V96 a5 5 0 0 1 -5 5 H62Z" fill="rgba(0,0,0,.22)" />
        <rect x="44" y="50" width="12" height="52" fill={`url(#r${uid})`} />
        <rect x="21" y="56" width="5" height="30" rx="2.5" fill="#fff" opacity=".16" />
        {open && <ellipse cx="50" cy="50" rx="30" ry="9" fill={`url(#g${uid})`} />}
        {state === "poison" && (
          <g>
            <ellipse cx="50" cy="50" rx="30" ry="8" fill={`url(#g${uid})`} />
            <g className="pg-bubbles">{[[34, 40, 4], [52, 32, 3.2], [66, 42, 4.6], [44, 22, 2.6]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#5dff8c" opacity=".8" style={{ animationDelay: `${i * 0.25}s` }} />)}</g>
            <text x="30" y="88" textAnchor="middle" fontSize="15" fill="#7dff9a">☠</text>
          </g>
        )}
        <g style={{ transform: open ? "translate(-8px,-18px) rotate(-20deg)" : "none", transformOrigin: "16px 44px", transition: "transform .5s cubic-bezier(.2,1.5,.4,1)" }}>
          <rect x="11" y="38" width="78" height="15" rx="5" fill={`url(#b${uid})`} stroke="rgba(0,0,0,.35)" strokeWidth="1.2" />
          <rect x="43" y="38" width="14" height="15" fill={`url(#r${uid})`} />
          <path d="M50 38 C38 18 20 24 31 37 Z M50 38 C62 18 80 24 69 37 Z" fill={`url(#r${uid})`} stroke="rgba(0,0,0,.25)" strokeWidth="1" />
          <circle cx="50" cy="37" r="5.2" fill={col.rib[1]} />
        </g>
        {state === "locked" && (
          <g className="pg-chains">
            {[[4, 58, 96, 94], [4, 94, 96, 58]].map(([x1, y1, x2, y2], i) => <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#3a3f4a" strokeWidth="7" strokeLinecap="round" strokeDasharray="8 4" />)}
            {[[4, 58, 96, 94], [4, 94, 96, 58]].map(([x1, y1, x2, y2], i) => <line key={"i" + i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#d9dee8" strokeWidth="3.4" strokeLinecap="round" strokeDasharray="8 4" />)}
            <g transform="translate(50 76)">
              <path d="M-7 -8 v-5 a7 7 0 0 1 14 0 v5" fill="none" stroke="#d9dee8" strokeWidth="3.4" />
              <rect x="-12" y="-9" width="24" height="19" rx="4" fill="#e3b04a" stroke="rgba(0,0,0,.35)" strokeWidth="1.2" /><circle cy="0" r="2.6" fill="#5a3b06" />
            </g>
          </g>
        )}
      </svg>
      {points !== undefined && (
        <span className="pg-pts" style={{ position: "absolute", left: "50%", top: -4, transform: "translate(-50%,-100%)", whiteSpace: "nowrap", fontSize: Math.max(11, size * 0.22), fontWeight: 900, color: state === "poison" ? "#7dff9a" : "#2a1700", background: state === "poison" ? "#08110b" : "linear-gradient(180deg,#ffe7a3,#e3aa3c)", border: state === "poison" ? "1px solid rgba(125,255,154,.6)" : "1px solid rgba(255,244,214,.9)", borderRadius: 999, padding: "2px 8px", boxShadow: state === "poison" ? "0 0 12px rgba(70,255,120,.45)" : "0 0 12px rgba(255,196,80,.5)" }}>{state === "poison" ? "☠ 0" : `+${points}`}</span>
      )}
      {label && <span style={{ position: "absolute", left: "50%", top: "100%", transform: "translateX(-50%)", marginTop: 3, whiteSpace: "nowrap", fontSize: 10.5, fontWeight: 800, color: "#d7def0", maxWidth: size * 1.7, overflow: "hidden", textOverflow: "ellipsis" }}>{label}</span>}
    </button>
  );
}

// ── BALON DE BENZI DESENATE ──
function Bubble({ text, side = "L" }) {
  if (!text) return null;
  return (
    <div className="pg-bubble" style={{ position: "absolute", bottom: "100%", [side === "L" ? "left" : "right"]: "-6%", marginBottom: 6, zIndex: 3 }}>
      <div style={{ background: "#fff", color: INK, border: `3px solid ${INK}`, borderRadius: 16, padding: "6px 10px", fontSize: 14, fontWeight: 900, lineHeight: 1.2, width: "max-content", maxWidth: 170, boxShadow: "0 4px 0 rgba(27,35,64,.35)" }}>{text}</div>
      <div style={{ position: "absolute", top: "100%", [side === "L" ? "left" : "right"]: 22, width: 0, height: 0, borderLeft: "9px solid transparent", borderRight: "9px solid transparent", borderTop: `12px solid ${INK}` }} />
      <div style={{ position: "absolute", top: "calc(100% - 4px)", [side === "L" ? "left" : "right"]: 25, width: 0, height: 0, borderLeft: "6px solid transparent", borderRight: "6px solid transparent", borderTop: "9px solid #fff" }} />
    </div>
  );
}
// ── „POW!” ──
function Pow({ text = "POW!", style }) {
  return (
    <div className="pg-pow" style={{ position: "absolute", width: 120, height: 100, ...style }}>
      <svg viewBox="0 0 120 100" width="120" height="100"><path d="M60 2 L70 28 L98 10 L88 38 L118 44 L90 58 L108 86 L76 72 L64 98 L54 72 L22 90 L34 60 L2 52 L32 40 L16 12 L46 28Z" fill="#FFE14D" stroke="#E5383B" strokeWidth="5" strokeLinejoin="round" /></svg>
      <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", fontSize: 24, fontWeight: 900, color: "#E5383B", WebkitTextStroke: `1.5px ${INK}`, transform: "rotate(-8deg)" }}>{text}</div>
    </div>
  );
}

// ── PERSONAJUL: imaginea întreagă, „vie” (respiră, aruncă, e lovit, sare de bucurie) ──
function Fighter({ code, avatarId, team, pose = "neutru", flip, act = "idle", say, height = 210 }) {
  const [failed, setFailed] = useState({});
  const ok = code && !failed[pose];
  const t = TEAM[team] || TEAM.santa;
  const cls = act === "throw" ? "pg-act-throw" : act === "wind" ? "pg-act-wind" : act === "hit" ? "pg-act-hit" : act === "hop" ? "pg-act-hop" : act === "sad" ? "pg-act-sad" : "pg-bob";
  return (
    <div style={{ position: "relative", height, display: "flex", alignItems: "flex-end", justifyContent: "center", "--dir": flip ? -1 : 1 }}>
      <Bubble key={say || "-"} text={say} side={flip ? "R" : "L"} />
      <div aria-hidden="true" style={{ position: "absolute", bottom: -4, left: "50%", width: height * 0.55, height: 14, transform: "translateX(-50%)", borderRadius: "50%", background: "rgba(27,35,64,.35)", filter: "blur(2px)" }} />
      <div key={act} className={cls} style={{ transformOrigin: "50% 100%", position: "relative" }}>
        {ok ? (
          <img key={pose} src={`/s4/personaje/${code}_${pose}.webp`} alt="" onError={() => setFailed((f) => ({ ...f, [pose]: true }))} className="pg-pose"
            style={{ height, width: "auto", maxWidth: "none", display: "block", transform: flip ? "scaleX(-1)" : "none", filter: `drop-shadow(0 0 0 ${INK}) drop-shadow(0 4px 10px rgba(0,0,0,.35))` }} />
        ) : (
          <div style={{ width: height * 0.52, height: height * 0.66, borderRadius: 18, overflow: "hidden", border: `4px solid ${INK}`, boxShadow: `0 0 0 4px ${t.c1}`, background: t.soft, marginBottom: 4 }}>
            {getAvatarUrl(avatarId) ? <img src={getAvatarUrl(avatarId)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 18%" }} /> : null}
          </div>
        )}
        {act === "hit" && <div className="pg-stars" aria-hidden="true">💫</div>}
      </div>
    </div>
  );
}

// ── ZĂPADĂ + sclipiri (un singur canvas, oprit când nu se vede) ──
function SnowFX({ mood }) {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current; if (!cv) return undefined;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const ctx = cv.getContext("2d"); const dpr = Math.min(2, window.devicePixelRatio || 1);
    let W = 0, H = 0, raf = 0, last = 0, vis = true;
    const size = () => { const r = cv.getBoundingClientRect(); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    size();
    const flake = (y) => ({ x: Math.random() * W, y: y ?? -6, vx: (Math.random() - 0.5) * 10, vy: 16 + Math.random() * 24, r: 1 + Math.random() * 2.2 });
    const P = Array.from({ length: 46 }, () => flake(Math.random() * H));
    const S = [];
    const io = new IntersectionObserver(([e]) => { vis = e.isIntersecting; }); io.observe(cv);
    const draw = (t) => {
      const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
      if (vis && !document.hidden) {
        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = "#fff";
        P.forEach((p, i) => { p.x += p.vx * dt; p.y += p.vy * dt; if (p.y > H + 6) P[i] = flake(); ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill(); });
        if (mood && mood !== "neutral" && Math.random() < 30 * dt) { const m = (TEAM[mood] || TEAM.santa).magic; S.push({ x: Math.random() * W, y: H * (0.2 + Math.random() * 0.7), c: m[Math.floor(Math.random() * 3)], life: 1.2, r: 2 + Math.random() * 3 }); }
        for (let i = S.length - 1; i >= 0; i--) { const s = S[i]; s.life -= dt; s.y -= 20 * dt; if (s.life <= 0) { S.splice(i, 1); continue; } ctx.globalAlpha = Math.min(1, s.life); ctx.fillStyle = `rgb(${s.c})`; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.283); ctx.fill(); }
        ctx.globalAlpha = 1;
      }
      if (!reduce) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    window.addEventListener("resize", size);
    return () => { cancelAnimationFrame(raf); io.disconnect(); window.removeEventListener("resize", size); };
  }, [mood]);
  return <canvas ref={ref} aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }} />;
}

// ── ARENA 2D (rezervă, fără WebGL): dealuri de zăpadă, castelul lui Moș Crăciun și turnul strâmb al lui Grinch, beculețe ──
const CAMERA = {
  wide: "scale(1) translate(0,0)", arena: "scale(1.06) translate(0,-2%)",
  left: "scale(1.55) translate(18%, -8%)", right: "scale(1.55) translate(-18%, -8%)", center: "scale(1.25) translate(0,-6%)",
};
function Castle({ team, side }) {
  const santa = team !== "grinch";
  const S = { position: "absolute", bottom: "36%", [side === "L" ? "left" : "right"]: "-2%", width: "40%", height: "44%" };
  if (santa) {
    return (
      <svg viewBox="0 0 160 150" preserveAspectRatio="xMidYMax meet" style={S}>
        <defs><pattern id={`cc${side}`} width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="14" height="14" fill="#fff" /><rect width="7" height="14" fill="#E5383B" /></pattern></defs>
        <rect x="38" y="70" width="84" height="80" rx="6" fill="#fff6ec" stroke={INK} strokeWidth="4" />
        <rect x="14" y="52" width="30" height="98" rx="5" fill={`url(#cc${side})`} stroke={INK} strokeWidth="4" />
        <rect x="116" y="40" width="30" height="110" rx="5" fill={`url(#cc${side})`} stroke={INK} strokeWidth="4" />
        <path d="M8 56 L29 18 L50 56Z M110 44 L131 4 L152 44Z" fill="#E5383B" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
        <path d="M8 56 q10 -8 21 0 q11 -8 21 0 M110 44 q10 -8 21 0 q11 -8 21 0" fill="#fff" stroke={INK} strokeWidth="3" />
        <path d="M32 72 L80 30 L128 72Z" fill="#E5383B" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
        <path d="M32 72 q12 -8 24 0 q12 -8 24 0 q12 -8 24 0 q12 -8 24 0" fill="#fff" stroke={INK} strokeWidth="3" />
        <text x="80" y="30" textAnchor="middle" fontSize="18">⭐</text>
        <path d="M66 150 v-26 a14 14 0 0 1 28 0 v26Z" fill="#8a4b2a" stroke={INK} strokeWidth="4" />
        {[[52, 92], [98, 92], [22, 80], [124, 70], [124, 104]].map(([x, y], i) => <circle key={i} cx={x + 4} cy={y + 4} r="6" fill="#FFD35A" stroke={INK} strokeWidth="3" className="pg-win" style={{ animationDelay: `${i * 0.4}s` }} />)}
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 160 150" preserveAspectRatio="xMidYMax meet" style={S}>
      <path d="M40 150 L44 72 L120 68 L124 150Z" fill="#3c8f4a" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <path d="M100 150 L104 40 Q118 34 132 44 L138 150Z" fill="#2FA84F" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <path d="M96 46 Q112 -6 150 20 Q128 22 140 46Z" fill="#8B5CF6" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <circle cx="150" cy="20" r="6" fill="#FFCF4D" stroke={INK} strokeWidth="3" />
      <path d="M14 150 L18 58 Q30 52 44 60 L46 150Z" fill="#2FA84F" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <path d="M10 62 Q22 22 52 30 Q36 40 50 64Z" fill="#8B5CF6" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <path d="M36 74 L82 40 L128 72Z" fill="#6d3fd6" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <path d="M36 74 q11 -7 23 0 q12 -7 23 0 q12 -7 23 0 q12 -7 23 0" fill="#e8f6ff" stroke={INK} strokeWidth="3" />
      <path d="M68 150 v-24 a13 13 0 0 1 26 0 v24Z" fill="#1d3b22" stroke={INK} strokeWidth="4" />
      {[[60, 92], [96, 96], [26, 84], [114, 66], [120, 108]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="6" fill="#B6FF6B" stroke={INK} strokeWidth="3" className="pg-win" style={{ animationDelay: `${i * 0.5}s` }} />)}
    </svg>
  );
}
const BULBS = ["#E5383B", "#FFCF4D", "#2FA84F", "#5ac8ff", "#B79CFF"];
export function Arena({ leftTeam, rightTeam, camera = "arena", mood = "neutral", height = 300, children, fx = true }) {
  const tint = mood === "santa" ? "rgba(255,120,110,.07)" : mood === "grinch" ? "rgba(110,230,140,.08)" : mood === "tie" ? "rgba(255,240,200,.06)" : "transparent";
  return (
    <div style={{ position: "relative", height, overflow: "hidden", borderRadius: 20, background: "#3b55b8", isolation: "isolate", border: `3px solid ${INK}` }}>
      <div className="pg-world" style={{ position: "absolute", inset: 0, transform: CAMERA[camera] || CAMERA.arena, transformOrigin: "50% 62%", transition: "transform 1.3s cubic-bezier(.45,0,.2,1)" }}>
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, #2f3f9e 0%, #4f6fd6 38%, #8fb0f0 70%, #cfe0fb 100%)" }} />
        <div aria-hidden="true" style={{ position: "absolute", right: "14%", top: "8%", width: 46, height: 46, borderRadius: "50%", background: "#fff6d6", boxShadow: "0 0 30px 10px rgba(255,246,214,.45)", border: `3px solid ${INK}` }} />
        <svg viewBox="0 0 400 200" preserveAspectRatio="none" style={{ position: "absolute", left: 0, right: 0, bottom: "28%", width: "100%", height: "50%" }}>
          <path d="M0 200 L0 110 Q50 60 95 100 Q150 20 210 95 Q260 50 300 90 Q350 40 400 100 L400 200Z" fill="#dfeaff" stroke={INK} strokeWidth="3" />
          <path d="M0 200 L0 150 Q70 110 140 140 Q200 100 270 140 Q340 110 400 145 L400 200Z" fill="#f2f7ff" stroke={INK} strokeWidth="3" />
        </svg>
        <svg viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, top: "3%", width: "100%", height: "9%", overflow: "visible" }}>
          <path d="M0 6 Q100 34 200 10 Q300 34 400 6" fill="none" stroke={INK} strokeWidth="2" />
        </svg>
        <div aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, top: "4.5%", display: "flex", justifyContent: "space-around", padding: "0 3%" }}>
          {Array.from({ length: 11 }, (_, i) => <span key={i} className="pg-bulb" style={{ width: 9, height: 13, borderRadius: "50% 50% 50% 50% / 40% 40% 60% 60%", background: BULBS[i % 5], border: `2px solid ${INK}`, marginTop: Math.abs(Math.sin(i * 0.57)) * 12, animationDelay: `${(i % 5) * 0.3}s`, color: BULBS[i % 5] }} />)}
        </div>
        <Castle team={leftTeam} side="L" />
        <Castle team={rightTeam} side="R" />
        <div aria-hidden="true" style={{ position: "absolute", left: "-10%", right: "-10%", bottom: 0, height: "38%", background: "linear-gradient(180deg, #ffffff 0%, #e6efff 60%, #c9d8f2 100%)", borderTop: `3px solid ${INK}`, borderRadius: "50% 50% 0 0 / 22% 22% 0 0" }} />
        {[["6%", leftTeam], ["64%", rightTeam]].map(([l, t], i) => (
          <div key={i} aria-hidden="true" style={{ position: "absolute", left: l, width: "30%", bottom: "8%", height: "9%", borderRadius: "50%", background: (TEAM[t] || TEAM.santa).soft, border: `3px solid ${INK}`, boxShadow: `0 0 0 4px ${(TEAM[t] || TEAM.santa).c1}` }} />
        ))}
        {children}
      </div>
      <div aria-hidden="true" style={{ position: "absolute", inset: 0, background: tint, transition: "background 1s ease", pointerEvents: "none" }} />
      {fx && <SnowFX mood={mood} />}
    </div>
  );
}

// ── TITLUL: „CADOUL” auriu, „OTRĂVIT” verde toxic care strălucește ──
export function PgTitle({ size = 30 }) {
  return (
    <div style={{ textAlign: "center", lineHeight: 0.95, fontWeight: 900, fontSize: size, letterSpacing: "0.03em" }}>
      <div className="pg-t1">CADOUL</div>
      <div className="pg-t2" style={{ fontSize: size * 1.12 }}>OTRĂVIT ☠</div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════
// SCENELE 3D (patinoarul din piață). Aceleași scene ca înainte, aceeași mecanică; doar regia e nouă.
//   Dacă telefonul nu are WebGL, se folosește automat varianta 2D de mai jos.
// ══════════════════════════════════════════════════════════════════
export const figSpec = (p) => ({ figures: p?.code ? { neutru: `/s4/personaje/${p.code}_neutru.webp`, victorie: `/s4/personaje/${p.code}_victorie.webp`, infrangere: `/s4/personaje/${p.code}_infrangere.webp` } : null, portrait: getAvatarUrl(p?.avatarId) || null });
const kindOf = (x) => (!x.settled ? "wait" : x.voided ? "void" : giftState(x));
const labOf = (x, k) => (k === "wait" ? "⏳" : k === "void" ? "anulat" : k === "poison" ? "☠ 0" : `+${x.points}`);
const openSfx = (k) => (k === "poison" ? "poison" : k === "gold" ? "coin" : "unwrap");
// Cadourile din locul de seamă, pentru dueluri „dezvăluite”: stânga = păstrate de A (venite de la B), dreapta = păstrate de B.
function resultGifts(A, B, ctx, final) {
  const gA = ctx.giftsA || [], gB = ctx.giftsB || [];
  const one = (x, i, side, n, team, lockedId) => { const k = kindOf(x); return { id: `${side}:${x.matchId}`, side, slot: i, n, team, locked: x.matchId === lockedId, state: final && k !== "wait" ? k : "wrapped", x, k }; };
  return [...gA.map((x, i) => one(x, i, "L", gA.length, B.team, ctx.lockedA)), ...gB.map((x, i) => one(x, i, "R", gB.length, A.team, ctx.lockedB))];
}
function labelAll(e, list) { list.forEach((g) => e.giftLabel(g.id, g.state === "wrapped" ? (g.k === "wait" ? "⏳" : null) : labOf(g.x, g.k), g.state === "wrapped" ? "wait" : g.k)); }
function endPoses(e, ctx, A, B) {
  const w = ctx.winner; if (!ctx.score?.done || !w) return;
  e.setPose("L", w === "A" ? "victorie" : w === "T" ? "neutru" : "infrangere"); e.setPose("R", w === "B" ? "victorie" : w === "T" ? "neutru" : "infrangere");
  e.act("L", w === "A" || w === "T" ? "hop" : "sad"); e.act("R", w === "B" || w === "T" ? "hop" : "sad");
  if (w !== "T") e.celebrate(w === "A" ? "L" : "R", w === "A" ? A.team : B.team);
}
const finalText = (c, A, B) => (!c.score?.done ? "Scor LIVE — cadourile rămase se deschid după meciuri ⏳" : c.winner === "T" ? "Egalitate! +25 puncte fiecare 🤝" : `${c.winner === "A" ? A.name : B.name} câștigă duelul! +50 bonus 🏆`);
const RULES_TEXT = "Trimiți 4 cadouri, legi 1 cu lanț 🔗, arunci înapoi 1 primit. Cadoul cu puncte e bun 🎁, cel cu 0 e otrăvit ☠";
function plan3D(kind, A, B, ctx) {
  const reset = (e) => { e.setPose("L", "neutru"); e.setPose("R", "neutru"); e.act("L", null); e.act("R", null); e.celebrate(null); e.clearLabels(); e.unfocus(); };
  if (kind === "intro") {
    return {
      setup: (e) => { reset(e); e.setGifts([]); e.setCamera("wide", true); },
      steps: [
        { dur: 2800, cam: "wide", hud: { text: "Noapte în piața satului. Pe patinoar, două tabere pregătesc… cadouri 🎁" }, sfx: "magic" },
        { dur: 2500, cam: "left", hud: { card: "A" }, do: (e) => e.say("L", "Am ceva special pentru tine! 😏"), sfx: "boing" },
        { dur: 2500, cam: "right", hud: { card: "B" }, do: (e) => { e.say("L", null); e.say("R", "Și eu pentru tine… 😈"); }, sfx: "boing" },
        { dur: 2700, cam: "center", hud: { title: true }, do: (e) => e.say("R", null), sfx: "boom" },
        { dur: 3800, cam: "arena", hud: { text: RULES_TEXT } },
      ],
      finish: (e) => { reset(e); e.setCamera("arena"); }, finalHud: { text: RULES_TEXT },
    };
  }
  // În scenele de aruncare, fiecare rămâne pe partea lui din duel (A stânga, B dreapta); „flip” = aruncă cel din dreapta.
  const sL = ctx.flip ? "R" : "L", sR = ctx.flip ? "L" : "R";
  const camOf = (side) => (side === "L" ? "left" : "right"), giftsCam = (side) => (side === "L" ? "giftsL" : "giftsR");
  if (kind === "launch") {
    const list = (ctx.gifts || []).map((m) => ({ id: `${sR}:${m}`, team: A.team, locked: m === ctx.locked }));
    const ids = list.map((g) => g.id);
    const landed = `${B.name} a primit 4 cadouri. Unul e legat cu lanț 🔗`;
    return {
      setup: (e) => { reset(e); e.setGifts([]); e.setCamera(camOf(sL), true); },
      steps: [
        { dur: 1900, cam: camOf(sL), hud: { card: "A" }, do: (e) => { e.act(sL, "wind"); e.say(sL, "Ia de-aici! 😈"); e.spawnAir(list, sL); }, sfx: "magic" },
        { dur: 3300, cam: "arena", hud: { text: "Cadourile zboară… 🎁" }, do: (e) => { e.say(sL, null); e.act(sL, "throw"); e.throwGifts(ids, sR); }, sfx: "whistle" },
        { dur: 2700, cam: "arena", sfx: "whistle" },
        { dur: 3000, cam: giftsCam(sR), hud: { text: landed }, do: (e) => { e.act(sR, "hit"); e.say(sR, "Ce-i asta?! 😳"); }, sfx: "chain" },
      ],
      finish: (e) => { reset(e); e.setGifts(list.map((g, i) => ({ ...g, side: sR, slot: i, n: list.length }))); e.setCamera(giftsCam(sR)); },
      finalHud: { text: landed },
    };
  }
  if (kind === "defense") {
    const ref = ctx.refused || "__refuzat"; const order = [...(ctx.kept || [])]; order.splice(1, 0, ref);
    const list = order.map((m, i) => ({ id: `${sR}:${m}`, team: A.team, locked: m === ctx.lockedKept, side: sR, slot: i, n: order.length }));
    const refId = `${sR}:${ref}`; const after = "Rămân 3 cadouri. Acum hotărăsc meciurile! ⚽";
    return {
      setup: (e) => { reset(e); e.setGifts(list); e.setCamera(giftsCam(sR), true); },
      steps: [
        { dur: 2100, cam: giftsCam(sR), do: (e) => { e.liftGift(refId); e.act(sR, "wind"); e.say(sR, "Pe ăsta nu-l vreau! 🙅"); }, sfx: "dark" },
        { dur: 3500, cam: camOf(sL), do: (e, fx) => { e.say(sR, null); e.act(sR, "throw"); e.throwBack(refId, sL, () => { e.act(sL, "hit"); e.say(sL, "AU! 😵"); fx.sound?.play("boing"); }); }, sfx: "whistle" },
        { dur: 1500, cam: camOf(sL) },
        { dur: 2800, cam: "arena", hud: { text: after }, do: (e) => e.say(sL, null) },
      ],
      finish: (e) => { reset(e); e.setGifts(list.filter((g) => g.id !== refId)); e.setCamera("arena"); },
      finalHud: { text: after },
    };
  }
  // result: cadourile se deschid pe rând, alternativ; primul și ultimul cu suspans mai lung
  const list = resultGifts(A, B, ctx, false);
  const order = []; const L = list.filter((g) => g.side === "L"), R = list.filter((g) => g.side === "R");
  for (let i = 0; i < Math.max(L.length, R.length); i++) { if (L[i]) order.push(L[i]); if (R[i]) order.push(R[i]); }
  const toOpen = order.filter((g) => g.k !== "wait");
  const done = !!ctx.score?.done;
  const steps = [{ dur: 2300, cam: "board", hud: { score: true, text: toOpen.length ? "Momentul adevărului… se deschid cadourile 🎁" : "Meciurile nu s-au jucat încă ⏳" }, do: (e) => list.filter((g) => g.k === "wait").forEach((g) => e.giftLabel(g.id, "⏳", "wait")) }];
  toOpen.forEach((g, k) => {
    const slow = k === 0 || k === toOpen.length - 1;
    steps.push({ dur: slow ? 3100 : 2100, hud: { score: true, text: k === toOpen.length - 1 && toOpen.length > 2 && done ? "Ultimul cadou… 🥁" : null }, sfx: slow ? "dark" : null,
      do: (e, fx) => e.openGift(g.id, g.k, { slow, onPop: () => { e.giftLabel(g.id, labOf(g.x, g.k), `${g.k} pop`); fx.reveal([g.id]); fx.sound?.play(openSfx(g.k)); } }) });
  });
  if (done) {
    steps.push({ dur: 3000, cam: "arena", hud: { score: true, final: true }, do: (e) => { e.unfocus(); endPoses(e, ctx, A, B); e.say("L", sayWin(ctx, A, B, "A")); e.say("R", sayWin(ctx, A, B, "B")); }, sfx: ctx.winner === "T" ? "truce" : ctx.me && ctx.winner !== ctx.me ? "lose" : "win" });
    steps.push({ dur: 3400, cam: "arena", hud: { score: true, final: true, text: finalText(ctx, A, B) }, do: (e) => { e.say("L", sayLose(ctx, A, B, "A")); e.say("R", sayLose(ctx, A, B, "B")); } });
  } else steps.push({ dur: 3200, cam: "arena", hud: { score: true, text: finalText(ctx, A, B) }, do: (e) => e.unfocus() });
  return {
    setup: (e) => { reset(e); e.setGifts(list); e.setCamera("board", true); },
    steps,
    finish: (e, fx) => { reset(e); const fin = resultGifts(A, B, ctx, true); e.setGifts(fin); labelAll(e, fin); fx.reveal(fin.filter((g) => g.k !== "wait").map((g) => g.id)); endPoses(e, ctx, A, B); e.setCamera("arena"); },
    finalHud: { score: true, final: done, text: finalText(ctx, A, B) },
  };
}
function useTween(target, dur = 650) {
  const [v, setV] = useState(target); const from = useRef(target);
  useEffect(() => {
    let raf = 0; const t0 = performance.now(); const a = from.current;
    const f = (t) => { const k = Math.min(1, (t - t0) / dur); const x = Math.round(a + (target - a) * (1 - (1 - k) ** 3)); setV(x); from.current = x; if (k < 1) raf = requestAnimationFrame(f); };
    raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf);
  }, [target]);
  return v;
}
function Score3D({ A, B, ctx, revealed, final }) {
  const s = ctx.score;
  const sum = (arr, side) => Math.min(PG_CAP, (arr || []).reduce((t, x) => t + (revealed.includes(`${side}:${x.matchId}`) ? x.points : 0), 0));
  const pa = s ? (final ? s.finalA : sum(ctx.giftsA, "L")) : 0, pb = s ? (final ? s.finalB : sum(ctx.giftsB, "R")) : 0;
  const fa = useTween(pa), fb = useTween(pb);
  if (!s) return null;
  const total = (ctx.giftsA || []).length + (ctx.giftsB || []).length;
  const side = (who, v, perf, bonus, win, al) => { const t = TEAM[who.team] || TEAM.santa; return (
    <div style={{ flex: 1, minWidth: 0, textAlign: al }}>
      <div style={{ fontSize: 12, fontWeight: 900, color: t.hi, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{win ? "👑 " : ""}{who.name}</div>
      <div style={{ fontSize: 34, fontWeight: 900, color: "#fff", lineHeight: 1, textShadow: `0 0 18px rgba(${t.glow},.55)` }}>{v}</div>
      {final && <div style={{ fontSize: 10, color: "#aab4d0", fontWeight: 700 }}>meciuri {perf} + bonus {bonus}</div>}
    </div>); };
  const wA = final && s.brutA > s.brutB, wB = final && s.brutB > s.brutA;
  return (
    <div className="pg3-glass pg-pop" style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 12px" }}>
      {side(A, fa, s.perfA, s.bonusA, wA, "left")}
      <div style={{ textAlign: "center", flexShrink: 0 }}>
        <div style={{ fontSize: 10.5, fontWeight: 900, letterSpacing: ".12em", color: final ? "#2a1700" : "#fff", background: final ? "linear-gradient(180deg,#ffe7a3,#e3aa3c)" : "rgba(255,255,255,.12)", borderRadius: 8, padding: "3px 8px" }}>{final ? "FINAL" : "LIVE"}</div>
        <div style={{ fontSize: 9.5, color: "#aab4d0", marginTop: 3, fontWeight: 700 }}>{final ? "" : `${revealed.length}/${total} deschise`}</div>
      </div>
      {side(B, fb, s.perfB, s.bonusB, wB, "right")}
    </div>
  );
}
function Plate3D({ who, side }) {
  const t = TEAM[who.team] || TEAM.santa;
  return (
    <div className="pg3-glass pg3-plate" style={{ alignSelf: side === "L" ? "flex-start" : "flex-end", borderLeft: side === "L" ? `3px solid ${t.hi}` : undefined, borderRight: side === "R" ? `3px solid ${t.hi}` : undefined, textAlign: side === "L" ? "left" : "right" }}>
      <div style={{ fontSize: 22, fontWeight: 900, color: "#fff", lineHeight: 1.05 }}>{who.name}</div>
      <div style={{ fontSize: 10.5, fontWeight: 900, letterSpacing: ".12em", color: t.hi, marginTop: 3 }}>{who.character ? `${who.character.toUpperCase()} · ` : ""}{t.label}</div>
    </div>
  );
}
function PgScene3D({ kind, A, B, ctx = {}, sound, onClose, onDone, label, onFail }) {
  const api = useRef(null); const timers = useRef([]);
  const [ready, setReady] = useState(0);
  const [run, setRun] = useState(0);
  const [hud, setHud] = useState({});
  const [revealed, setRevealed] = useState([]);
  const [done, setDone] = useState(false);
  const plan = useMemo(() => plan3D(kind, A, B, ctx), [kind, run, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  const fx = useMemo(() => ({ sound, reveal: (ids) => setRevealed((r) => [...new Set([...r, ...ids])]) }), [sound]);
  const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  useEffect(() => {
    const e = api.current; if (!ready || !e) return undefined;
    clear(); setDone(false); setRevealed([]); setHud({});
    sound?.startMusic();
    plan.setup(e, fx);
    let t = 350;
    plan.steps.forEach((s) => {
      timers.current.push(setTimeout(() => { if (s.cam) e.setCamera(s.cam); setHud(s.hud || {}); s.do?.(e, fx); if (s.sfx) sound?.play(s.sfx); }, t));
      t += s.dur;
    });
    timers.current.push(setTimeout(() => setDone(true), t));
    if (onDone) timers.current.push(setTimeout(onDone, t + 1500)); // montajul general trece singur la duelul următor
    return clear;
  }, [ready, run]); // eslint-disable-line react-hooks/exhaustive-deps
  const skip = () => { const e = api.current; clear(); if (e) plan.finish(e, fx); setHud(plan.finalHud || {}); setDone(true); if (onDone) timers.current.push(setTimeout(onDone, 2600)); };
  const H = Math.max(420, Math.min(680, window.innerHeight - 92));
  const fl = !!ctx.flip;
  return (
    <div role="dialog" aria-label={PG_NAME} style={st.sceneWrap}>
      <div style={{ position: "relative", width: "100%", maxWidth: 480, margin: "0 auto" }}>
        <DuelStage3D leftTeam={(fl ? B : A).team} rightTeam={(fl ? A : B).team} left={figSpec(fl ? B : A)} right={figSpec(fl ? A : B)} camera="wide" height={H} radius={20} apiRef={api} onReady={() => setReady((r) => r + 1)} onFail={onFail}>
          <div style={st.sceneHud3}>
            {label && <div style={st.sceneLabel}>{label}</div>}
            {hud.score && <Score3D A={A} B={B} ctx={ctx} revealed={revealed} final={!!hud.final} />}
            {hud.title && <div className="pg-slam" style={{ marginTop: "16%" }}><PgTitle size={40} /></div>}
            {hud.card === "A" && <Plate3D who={A} side={fl ? "R" : "L"} />}
            {hud.card === "B" && <Plate3D who={B} side={fl ? "L" : "R"} />}
            <div style={{ flex: 1 }} />
            {hud.text && <div key={hud.text} className="pg3-cap">{hud.text}</div>}
          </div>
        </DuelStage3D>
        <div style={st.sceneBtns}>
          {!done && <button type="button" style={st.ghost} onClick={skip}>SARI PESTE ⏭</button>}
          <button type="button" style={st.ghost} onClick={() => setRun((x) => x + 1)}>REPLAY ↺</button>
          <button type="button" style={st.ghost} onClick={sound?.toggle} aria-label="Sunet">{sound?.on ? "🔊" : "🔇"}</button>
          <button type="button" style={st.goldBtn} onClick={() => { clear(); sound?.stopMusic(); onClose?.(); }}>{done ? "Continuă" : "Închide"}</button>
        </div>
      </div>
    </div>
  );
}
export function PgScene(props) {
  const [flat, setFlat] = useState(() => !webglAvailable());
  return flat ? <PgScene2D {...props} /> : <PgScene3D {...props} onFail={() => setFlat(true)} />;
}

// ── SCENELE 2D (rezervă pentru telefoanele fără WebGL) ──
function PgScene2D({ kind, A, B, ctx = {}, sound, onClose, onDone, label }) {
  const [step, setStep] = useState(0);
  const [run, setRun] = useState(0);
  const [skipped, setSkipped] = useState(false);
  const timeline = SCENES[kind] || [];
  useEffect(() => {
    setStep(0); setSkipped(false); let t = 0; const timers = [];
    sound?.startMusic();
    timeline.forEach((s, i) => {
      const start = t; t += s.dur;
      timers.push(setTimeout(() => setStep(i + 1), t));
      const fx = typeof s.sfx === "function" ? s.sfx(ctx) : s.sfx;
      if (fx) timers.push(setTimeout(() => sound?.play(fx), start + (s.sfxAt || 0)));
    });
    if (onDone) timers.push(setTimeout(onDone, t + 1500)); // montajul general trece singur la duelul următor
    return () => timers.forEach(clearTimeout);
  }, [kind, run]);
  const cur = timeline[Math.min(step, timeline.length - 1)] || {};
  const done = step >= timeline.length;
  const winner = ctx.winner; // "A" | "B" | "T"
  const final = !ctx.score || ctx.score.done; // bucuria / supărarea doar la final, nu pe scor live
  const mood = cur.mood === "winner" && final ? (winner === "T" ? "tie" : winner === "A" ? A.team : B.team) : "neutral";
  const poseOf = (side) => (cur.poses === "result" && final ? (winner === side ? "victorie" : winner === "T" ? "neutru" : "infrangere") : "neutru");
  const actOf = (side, v) => (v === "auto" ? (final ? (winner === side || winner === "T" ? "hop" : "sad") : "idle") : v || "idle");
  const sayOf = (side, v) => (typeof v === "function" ? v(ctx, A, B, side) : v);
  const H = Math.min(560, window.innerHeight - 130);
  return (
    <div role="dialog" aria-label={PG_NAME} style={st.sceneWrap}>
      <div style={{ position: "relative", width: "100%", maxWidth: 480, margin: "0 auto" }}>
        <Arena leftTeam={A.team} rightTeam={B.team} camera={cur.cam || "arena"} mood={mood} height={H}>
          <div style={{ position: "absolute", left: "7%", width: "29%", bottom: "12%", opacity: cur.show === false ? 0 : 1, transition: "opacity .8s" }}>
            <Fighter key={`a${run}`} code={A.code} avatarId={A.avatarId} team={A.team} pose={poseOf("A")} act={actOf("A", cur.actA)} say={sayOf("A", cur.sayA)} height={H * 0.36} />
          </div>
          <div style={{ position: "absolute", right: "7%", width: "29%", bottom: "12%", opacity: cur.show === false ? 0 : 1, transition: "opacity .8s" }}>
            <Fighter key={`b${run}`} code={B.code} avatarId={B.avatarId} team={B.team} pose={poseOf("B")} flip act={actOf("B", cur.actB)} say={sayOf("B", cur.sayB)} height={H * 0.36} />
          </div>
          {cur.gifts && <SceneGifts key={`${run}-${cur.gifts}`} kind={cur.gifts} A={A} B={B} ctx={ctx} sound={sound} instant={skipped} />}
          {cur.pow && <Pow key={`p${run}-${step}`} style={cur.pow === "A" ? { left: "24%", bottom: "26%" } : { right: "24%", bottom: "26%" }} />}
        </Arena>
        <div style={st.sceneHud}>
          {label && <div style={st.sceneLabel}>{label}</div>}
          {cur.title && <div className="pg-slam"><PgTitle size={36} /></div>}
          {cur.card === "A" && <NamePlate who={A} side="L" />}
          {cur.card === "B" && <NamePlate who={B} side="R" />}
          {cur.score && <SceneScore key={run} A={A} B={B} ctx={ctx} />}
          <div style={{ flex: 1 }} />
          {cur.text && <div key={`${run}-${step}`} className="pg-caption">{typeof cur.text === "function" ? cur.text(ctx, A, B) : cur.text}</div>}
          {cur.shelf && <GiftShelf key={`s${run}`} A={A} B={B} ctx={ctx} sound={sound} instant={skipped} />}
        </div>
        <div style={st.sceneBtns}>
          {!done && <button type="button" style={st.ghost} onClick={() => { setSkipped(true); setStep(timeline.length); }}>SARI PESTE ⏭</button>}
          <button type="button" style={st.ghost} onClick={() => setRun((x) => x + 1)}>REPLAY ↺</button>
          <button type="button" style={st.ghost} onClick={sound?.toggle}>{sound?.on ? "🔊" : "🔇"}</button>
          <button type="button" style={st.goldBtn} onClick={() => { sound?.stopMusic(); onClose?.(); }}>{done ? "Continuă" : "Închide"}</button>
        </div>
      </div>
    </div>
  );
}
function NamePlate({ who, side }) {
  const t = TEAM[who.team] || TEAM.santa;
  return (
    <div className="pg-plate" style={{ alignSelf: side === "L" ? "flex-start" : "flex-end", background: t.c1, border: `3px solid ${INK}`, boxShadow: `0 5px 0 ${INK}` }}>
      <div style={{ fontSize: 22, fontWeight: 900, color: "#fff", textShadow: `0 2px 0 ${INK}` }}>{who.name}</div>
      <div style={{ fontSize: 11, fontWeight: 900, letterSpacing: ".1em", color: t.c2, textShadow: `0 1px 0 ${INK}` }}>{who.character ? `${who.character.toUpperCase()} · ` : ""}{t.label}</div>
    </div>
  );
}
// Cadourile din scene. Poziții în % din arenă: A (stânga) ≈ 7–36%, B (dreapta) ≈ 64–93%.
const atA = (i) => `${8 + i * 7}%`;
const atB = (i) => `${45 + i * 7.5}%`;
function SceneGifts({ kind, A, B, ctx, sound, instant }) {
  const sent = ctx.gifts || [];
  const kept = ctx.kept || [];
  const pos = (left, bottom, extra = {}) => ({ position: "absolute", left, bottom, ...extra });
  switch (kind) {
    case "charge":
      return sent.map((id, i) => <div key={id} className="pg-charge" style={pos(atA(i), "10%", { animationDelay: `${i * 0.12}s` })}><Gift team={A.team} state={ctx.locked === id ? "locked" : "armed"} size={40} /></div>);
    case "launch":
      return sent.map((id, i) => <div key={id} className="pg-arc" style={{ position: "absolute", "--x0": atA(i), "--x1": atB(i), animationDelay: `${i * 0.18}s` }}><Gift team={A.team} state={ctx.locked === id ? "locked" : "idle"} size={40} /></div>);
    case "landed":
      return sent.map((id, i) => <div key={id} className="pg-land" style={pos(atB(i), "10%", { animationDelay: `${i * 0.1}s` })}><Gift team={A.team} state={ctx.locked === id ? "locked" : "idle"} size={40} /></div>);
    case "pick":
      return (
        <>
          {kept.map((id, i) => <div key={id} style={pos(atB(i), "10%")}><Gift team={A.team} state={ctx.lockedKept === id ? "locked" : "idle"} size={38} /></div>)}
          <div className="pg-lift" style={pos("62%", "42%")}><Gift team={A.team} state="armed" size={48} /></div>
        </>
      );
    case "throw":
      return (
        <>
          {kept.map((id, i) => <div key={id} style={pos(atB(i), "10%")}><Gift team={A.team} state={ctx.lockedKept === id ? "locked" : "idle"} size={38} /></div>)}
          <div className="pg-throwarc" style={{ position: "absolute", "--x0": "62%", "--x1": "14%" }}><Gift team={A.team} state="armed" size={48} /></div>
        </>
      );
    case "kept":
      return kept.map((id, i) => <div key={id} style={pos(atB(i), "10%")}><Gift team={A.team} state={ctx.lockedKept === id ? "locked" : "idle"} size={40} /></div>);
    default:
      return null;
  }
}
// Raftul cu cadourile păstrate: se deschid pe rând — bun 🎁 (+puncte) sau otrăvit ☠ (se înnegrește).
function GiftShelf({ A, B, ctx, sound, instant }) {
  const order = useMemo(() => {
    const a = ctx.giftsA || [], b = ctx.giftsB || [];
    const o = []; for (let i = 0; i < Math.max(a.length, b.length); i++) { if (a[i]) o.push(["A", i]); if (b[i]) o.push(["B", i]); }
    return o;
  }, [ctx.giftsA, ctx.giftsB]);
  const [shown, setShown] = useState(instant ? 99 : 0);
  useEffect(() => { if (instant) setShown(99); }, [instant]);
  useEffect(() => {
    if (instant) return undefined;
    const timers = order.map(([s, i], k) => setTimeout(() => {
      setShown((v) => Math.max(v, k + 1));
      const x = (s === "A" ? ctx.giftsA : ctx.giftsB)[i];
      if (x?.settled) sound?.play(x.points === 0 ? "poison" : x.points >= 70 ? "coin" : "unwrap");
    }, 500 + k * 560));
    return () => timers.forEach(clearTimeout);
  }, []);
  const idx = Object.fromEntries(order.map(([s, i], k) => [`${s}${i}`, k]));
  // cadourile păstrate de A au venit de la B (culoarea lui B) și invers
  const half = (list, side, team) => (
    <div style={{ flex: 1, display: "flex", justifyContent: "space-around", alignItems: "flex-end", paddingTop: 22 }}>
      {(list || []).map((x, i) => { const open = idx[`${side}${i}`] < shown; return <Gift key={x.matchId + i} team={team} state={open ? giftState(x) : "armed"} points={open && x.settled ? x.points : undefined} size={36} />; })}
    </div>
  );
  return (
    <div className="pg-pop" style={{ display: "flex", gap: 6, background: "rgba(255,255,255,.92)", border: `3px solid ${INK}`, borderRadius: 18, padding: "4px 6px 6px", boxShadow: `0 4px 0 ${INK}` }}>
      {half(ctx.giftsA, "A", B.team)}
      <div style={{ width: 2, background: "#c9d2e6", margin: "6px 0" }} />
      {half(ctx.giftsB, "B", A.team)}
    </div>
  );
}
function useCount(target, dur = 1100) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf = 0; const t0 = performance.now();
    const f = (t) => { const k = Math.min(1, (t - t0) / dur); setV(Math.round(target * (1 - (1 - k) ** 3))); if (k < 1) raf = requestAnimationFrame(f); };
    raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf);
  }, [target]);
  return v;
}
// Punctele, pe înțelesul tuturor: „PUNCTE 95” · „din meciuri 95 + bonus 50”
function SceneScore({ A, B, ctx }) {
  const s = ctx.score;
  const fa = useCount(s ? (s.done ? s.finalA : s.perfA) : 0), fb = useCount(s ? (s.done ? s.finalB : s.perfB) : 0);
  if (!s) return null;
  const wA = s.done && s.brutA > s.brutB, wB = s.done && s.brutB > s.brutA;
  const side = (who, brut, perf, fin, bonus, win, al) => {
    const t = TEAM[who.team] || TEAM.santa;
    return (
      <div style={{ textAlign: al, flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13, fontWeight: 900, color: t.c1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{win ? "👑 " : ""}{who.name}</div>
        <div style={{ fontSize: 36, fontWeight: 900, color: INK, lineHeight: 1 }}>{fin}</div>
        <div style={{ fontSize: 10.5, color: "#4a5576", fontWeight: 700 }}>meciuri {perf}{brut > PG_CAP ? " (max)" : ""}{s.done ? ` + bonus ${bonus}` : ""}</div>
      </div>
    );
  };
  return (
    <div className="pg-pop" style={{ display: "flex", alignItems: "center", gap: 8, background: "#fff", border: `3px solid ${INK}`, borderRadius: 18, padding: "8px 12px", boxShadow: `0 5px 0 ${INK}` }}>
      {side(A, s.brutA, s.perfA, fa, s.bonusA, wA, "left")}
      <div style={{ fontSize: 11, fontWeight: 900, color: "#fff", background: s.done ? "#E5383B" : "#2b7bd6", border: `2.5px solid ${INK}`, borderRadius: 10, padding: "3px 7px", flexShrink: 0 }}>{s.done ? "FINAL" : "LIVE"}</div>
      {side(B, s.brutB, s.perfB, fb, s.bonusB, wB, "right")}
    </div>
  );
}
const cheer = (team) => (team === "grinch" ? "Hihihi! Punctele sunt ale mele! 💚" : "Hohoho! Am câștigat! 🎉");
// Vorbesc pe rând: întâi câștigătorul, apoi cel care a pierdut (la egalitate: A propune pace, B acceptă).
const sayWin = (c, A, B, side) => (!c.score?.done ? null : c.winner === "T" ? (side === "A" ? "Facem pace? 🤝" : null) : c.winner === side ? cheer((side === "A" ? A : B).team) : null);
const sayLose = (c, A, B, side) => (!c.score?.done ? null : c.winner === "T" ? (side === "B" ? "Pace! Crăciun fericit! 🎄" : null) : c.winner !== side ? "Pfff… cadouri otrăvite! 😤" : null);
// Regia: cameră + ce fac personajele + ce spun + sunet. Durate în ms.
const SCENES = {
  intro: [
    { dur: 2400, cam: "wide", text: "Sus pe muntele de zăpadă, două tabere pregătesc… cadouri 🎁", sfx: "magic" },
    { dur: 2200, cam: "left", card: "A", sayA: "Am ceva special pentru tine! 😏", sfx: "boing" },
    { dur: 2200, cam: "right", card: "B", sayB: "Și eu pentru tine… 😈", sfx: "boing" },
    { dur: 2600, cam: "center", title: true, sfx: "boom", sfxAt: 150 },
    { dur: 2600, cam: "arena", text: "Trimiți 4 cadouri, legi 1 cu lanț, arunci înapoi 1 primit. Cadoul cu puncte e bun 🎁, cel cu 0 e otrăvit ☠" },
  ],
  launch: [
    { dur: 1400, cam: "left", gifts: "charge", actA: "wind", sayA: "Ia de-aici! 😈", sfx: "magic" },
    { dur: 1900, cam: "arena", gifts: "launch", actA: "throw", sfx: "whistle", text: "Cadourile zboară! 🎁🎁🎁🎁" },
    { dur: 2300, cam: "right", gifts: "landed", actB: "hit", sayB: "Ce-i asta?! 😳", sfx: "chain", sfxAt: 300, text: (c, A, B) => `${B.name} a primit 4 cadouri. Unul e legat cu lanț 🔗` },
  ],
  defense: [
    { dur: 1500, cam: "right", gifts: "pick", actB: "wind", sayB: "Pe ăsta nu-l vreau! 🙅", sfx: "dark" },
    { dur: 1100, cam: "arena", gifts: "throw", actB: "throw", sfx: "whistle" },
    { dur: 1800, cam: "left", gifts: "kept", actA: "hit", sayA: "AU! 😵", pow: "A", sfx: "pow" },
    { dur: 1900, cam: "arena", gifts: "kept", text: "Rămân 3 cadouri. Acum hotărăsc meciurile! ⚽" },
  ],
  result: [
    { dur: 4200, cam: "arena", shelf: true, score: true },
    { dur: 2600, cam: "arena", poses: "result", mood: "winner", shelf: true, score: true, actA: "auto", actB: "auto", sayA: sayWin, sayB: sayWin, sfx: (c) => (!c.score?.done ? null : c.winner === "T" ? "truce" : c.me && c.winner !== c.me ? "lose" : "win") },
    { dur: 3000, cam: "arena", poses: "result", mood: "winner", shelf: true, score: true, actA: "auto", actB: "auto", sayA: sayLose, sayB: sayLose, text: (c, A, B) => (!c.score?.done ? "Scor LIVE — cadourile rămase se deschid după meciuri ⏳" : c.winner === "T" ? "Egalitate! +25 puncte fiecare 🤝" : `${c.winner === "A" ? A.name : B.name} câștigă duelul! +50 bonus 🏆`) },
  ],
};

// ══════════════════════════════════════════════════════════════════
// ARENA DIN PAGINĂ (3D): cadourile stau pe gheață în fața fiecăruia și se deschid pe măsură ce se joacă meciurile.
//   Cadourile deschise de la ultima vizită se deschid ACUM, cu animație, o singură dată pe telefon.
// ══════════════════════════════════════════════════════════════════
const seenKey = (gw, me) => `pg_seen_${gw}_${me}`;
const getSeen = (gw, me) => { try { return new Set(JSON.parse(localStorage.getItem(seenKey(gw, me)) || "[]")); } catch { return new Set(); } };
const addSeen = (gw, me, ids) => { try { const x = getSeen(gw, me); ids.forEach((i) => x.add(i)); localStorage.setItem(seenKey(gw, me), JSON.stringify([...x])); } catch { /* */ } };
function MainStage3D({ A, B, ME, OPP, myDuel, view, score, phase, me, gameweekId, paused, sound, onFail, children }) {
  const api = useRef(null); const [ready, setReady] = useState(0);
  const iAmA = myDuel.a.uid === me;
  const winner = score?.done ? (score.brutA > score.brutB ? "A" : score.brutB > score.brutA ? "B" : "T") : null;
  const gifts = useMemo(() => {
    const mySide = iAmA ? "L" : "R", oppSide = iAmA ? "R" : "L";
    if (phase === "revealed" && score && myDuel.reveal) {
      return resultGifts(A, B, { giftsA: score.A, giftsB: score.B, lockedA: myDuel.reveal[myDuel.b.uid]?.locked, lockedB: myDuel.reveal[myDuel.a.uid]?.locked }, true).map((g) => ({ ...g, final: g.k !== "wait" }));
    }
    const out = [];
    const sent = view?.myAttack;
    if (sent) sent.gifts.forEach((m, i) => out.push({ id: `${oppSide}:${m}`, side: oppSide, slot: i, n: sent.gifts.length, team: ME.team, locked: m === sent.locked, state: "wrapped" }));
    const rec = phase === "defense" ? view?.received : null;
    if (rec) { const kept = rec.gifts.filter((m) => m !== view?.myDefense?.refused); kept.forEach((m, i) => out.push({ id: `${mySide}:${m}`, side: mySide, slot: i, n: kept.length, team: OPP.team, locked: m === rec.locked, state: "wrapped" })); }
    return out;
  }, [phase, score, myDuel, view, iAmA, A, B, ME.team, OPP.team]);
  const key = JSON.stringify(gifts.map((g) => [g.id, g.state, g.side, g.slot, g.n, g.locked, g.team, g.x?.points]));
  useEffect(() => {
    const e = api.current; if (!ready || !e || paused) return undefined;
    const seen = getSeen(gameweekId, me);
    const fresh = gifts.filter((g) => g.final && !seen.has(g.id));
    e.clearLabels();
    e.setGifts(gifts.map((g) => (fresh.includes(g) ? { ...g, state: "wrapped" } : g)));
    labelAll(e, gifts.filter((g) => !fresh.includes(g) && g.x));
    const timers = []; let t = 1100;
    fresh.forEach((g, i) => {
      const slow = i === fresh.length - 1;
      timers.push(setTimeout(() => e.openGift(g.id, g.k, { slow, onPop: () => { e.giftLabel(g.id, labOf(g.x, g.k), `${g.k} pop`); sound?.play(openSfx(g.k)); addSeen(gameweekId, me, [g.id]); } }), t));
      t += slow ? 3000 : 2100;
    });
    if (fresh.length) timers.push(setTimeout(() => e.unfocus(), t + 300));
    if (winner) timers.push(setTimeout(() => endPoses(e, { score, winner }, A, B), fresh.length ? t + 600 : 300));
    return () => timers.forEach(clearTimeout);
  }, [ready, key, paused]); // eslint-disable-line react-hooks/exhaustive-deps
  const poseOf = (side) => (winner ? (winner === side ? "victorie" : winner === "T" ? "neutru" : "infrangere") : "neutru");
  return (
    <DuelStage3D leftTeam={A.team} rightTeam={B.team} left={figSpec(A)} right={figSpec(B)} camera="card" poseL={poseOf("A")} poseR={poseOf("B")} height={300} radius={16} paused={paused} apiRef={api} onReady={() => setReady((r) => r + 1)} onFail={onFail}>
      {children}
    </DuelStage3D>
  );
}
// ── CRONOLOGIA DUELULUI: cele 6 cadouri păstrate, în ordinea meciurilor, cu scorul care se schimbă după fiecare ──
const dayTime = (ms) => (ms ? new Date(ms).toLocaleString("ro-RO", { weekday: "short", hour: "2-digit", minute: "2-digit" }) : "—");
function DuelTimeline({ duel, A, B, score, matchById, now }) {
  const rows = [
    ...score.A.map((x) => ({ x, owner: A, from: B, side: "A", lockedBy: duel.reveal[B.uid]?.locked === x.matchId })),
    ...score.B.map((x) => ({ x, owner: B, from: A, side: "B", lockedBy: duel.reveal[A.uid]?.locked === x.matchId })),
  ].map((r) => ({ ...r, m: matchById[r.x.matchId], ko: matchById[r.x.matchId]?.kickoffMs ?? matchById[r.x.matchId]?.kickoffAt?.toMillis?.() ?? 0 }))
    .sort((a, b) => a.ko - b.ko || (a.side < b.side ? -1 : 1));
  let ra = 0, rb = 0;
  const opened = rows.filter((r) => r.x.settled).length;
  return (
    <div style={st.card}>
      <div style={st.cardH}>{score.done ? "🏁 DUEL TERMINAT" : "⏳ CRONOLOGIA DUELULUI"}</div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, margin: "2px 0 10px" }}>
        <div style={{ flex: 1, height: 6, borderRadius: 99, background: "rgba(255,255,255,.08)", overflow: "hidden" }}><div style={{ width: `${(opened / Math.max(1, rows.length)) * 100}%`, height: "100%", background: "linear-gradient(90deg,#e3aa3c,#ffe7a3)", borderRadius: 99, transition: "width .8s" }} /></div>
        <span style={{ fontSize: 11, fontWeight: 800, color: "#aab4d0", flexShrink: 0 }}>{opened}/{rows.length} deschise</span>
      </div>
      <div style={{ display: "grid", gap: 6 }}>
        {rows.map((r) => {
          const k = kindOf(r.x); const t = TEAM[r.owner.team] || TEAM.santa; const live = !r.x.settled && r.ko && now >= r.ko;
          if (r.x.settled) { if (r.side === "A") ra += r.x.points; else rb += r.x.points; }
          const chip = k === "wait" ? (live ? "⚽ se joacă" : `⏳ ${dayTime(r.ko)}`) : labOf(r.x, k);
          return (
            <div key={r.side + r.x.matchId} style={{ ...st.tlRow, ...(k === "poison" ? st.tlPoison : k === "gold" ? st.tlGold : k === "good" ? st.tlGood : {}) }}>
              <Gift team={r.from.team} state={k === "wait" ? (r.lockedBy ? "locked" : "idle") : k === "void" ? "open" : k} size={34} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 5 }}><ClubLogo teamName={r.m?.homeTeam} size={16} /><span style={st.tlMatch}>{matchLabel(r.m)}</span><ClubLogo teamName={r.m?.awayTeam} size={16} /></div>
                <div style={{ fontSize: 10.5, color: "#aab4d0", marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>pentru <b style={{ color: t.hi }}>{r.owner.name}</b> · de la {r.from.name}{r.lockedBy ? " · 🔗 cu lanț" : ""}</div>
              </div>
              <div style={{ textAlign: "right", flexShrink: 0 }}>
                <div style={{ ...st.tlChip, ...(k === "poison" ? st.tlChipPoison : k === "good" || k === "gold" ? st.tlChipGood : {}) }}>{chip}</div>
                {r.x.settled && <div style={{ fontSize: 10, color: "#aab4d0", marginTop: 3, fontWeight: 800 }}>{Math.min(PG_CAP, ra)} – {Math.min(PG_CAP, rb)}</div>}
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
        {[[A, score.perfA, score.finalA, score.bonusA, score.brutA], [B, score.perfB, score.finalB, score.bonusB, score.brutB]].map(([p, perf, fin, bonus, brut], i) => (
          <div key={p.uid} style={{ flex: 1, minWidth: 0, textAlign: i ? "right" : "left" }}>
            <div style={{ fontSize: 12, fontWeight: 900, color: (TEAM[p.team] || TEAM.santa).hi, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</div>
            <div style={{ fontSize: 26, fontWeight: 900, color: "#fff", lineHeight: 1.1 }}>{score.done ? fin : perf} <span style={{ fontSize: 11, color: "#aab4d0" }}>puncte</span></div>
            <div style={{ fontSize: 10.5, color: "#aab4d0", fontWeight: 700 }}>meciuri {perf}{brut > PG_CAP ? " (max)" : ""}{score.done ? ` + bonus ${bonus}` : ""}</div>
          </div>
        ))}
      </div>
      {score.done && <div style={{ ...st.help, textAlign: "center", fontWeight: 800 }}>{score.brutA === score.brutB ? "Egalitate: +25 bonus fiecare 🤝" : `${score.brutA > score.brutB ? A.name : B.name} câștigă: +50 bonus 🏆`}</div>}
      {!score.done && <div style={st.help}>Cadoul cu puncte e bun 🎁, cel cu 0 puncte e otrăvit ☠. Contează doar punctele de bază (fără ×2, Joker sau Lupul Singuratic).</div>}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════
// ECRANUL JUCĂTORULUI
// ══════════════════════════════════════════════════════════════════
const seenOnce = (key) => { try { if (localStorage.getItem(key) === "1") return true; localStorage.setItem(key, "1"); } catch { /* */ } return false; };
export function PoisonGiftExperience({ gameweekId, me, pub, view, matches = [], profiles = {}, cast = {}, mpMap = {}, codeOf = () => null, onAttack, onDefend, now = Date.now() }) {
  const sound = useSound();
  const [scene, setScene] = useState(null);
  const [picked, setPicked] = useState([]);
  const [locked, setLocked] = useState(null);
  const [opened, setOpened] = useState({});
  const [refuse, setRefuse] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [use3D, setUse3D] = useState(() => webglAvailable());
  const matchById = useMemo(() => Object.fromEntries(matches.map((m) => [m.id, m])), [matches]);
  const pickable = useMemo(() => matches.filter((m) => (pub?.matchIds || []).includes(m.id)), [matches, pub?.matchIds]);
  const myDuel = pub?.duels?.find((d) => d.a.uid === me || d.b.uid === me) || null;
  const iAmA = myDuel?.a.uid === me;
  const oppUid = myDuel ? (iAmA ? myDuel.b.uid : myDuel.a.uid) : null;
  const person = (uid) => ({ uid, name: profiles[uid]?.nickname || uid, avatarId: profiles[uid]?.avatarId, team: teamOf(cast, uid) || (uid === me ? "santa" : "grinch"), code: codeOf(uid), character: profiles[uid]?.character });
  const ME = person(me), OPP = oppUid ? person(oppUid) : null;
  const phase = myDuel?.phase;
  const myStatus = myDuel ? (iAmA ? myDuel.a : myDuel.b) : null;
  const oppStatus = myDuel ? (iAmA ? myDuel.b : myDuel.a) : null;
  const deadline = phase === "attack" ? pub?.attackMs : pub?.defenseMs;
  const mp = (u, m) => mpMap[`${m}_${u}`] || null;

  const score = useMemo(() => {
    if (!myDuel?.reveal) return null;
    return scoreDuel(myDuel.reveal[myDuel.a.uid].kept, myDuel.reveal[myDuel.b.uid].kept, myDuel.a.uid, myDuel.b.uid, matchById, mp);
  }, [myDuel, matchById, mpMap]);

  // Scenele automate se joacă O SINGURĂ DATĂ pe telefon (apoi din butoanele ▶):
  // intrarea în arenă → cadourile primite → aruncarea înapoi → finalul.
  useEffect(() => {
    if (!myDuel || scene) return;
    if (!seenOnce(`pg_intro_${gameweekId}_${me}`)) { setScene({ kind: "intro" }); return; }
    if (view?.received && phase !== "attack" && !seenOnce(`pg_recv_${gameweekId}_${me}`)) {
      setScene({ kind: "launch", L: oppUid, R: me, ctx: { gifts: view.received.gifts, locked: view.received.locked } }); return;
    }
    if (phase === "revealed" && myDuel.reveal && !seenOnce(`pg_rev_${gameweekId}_${me}`)) {
      setScene({ kind: "defense", L: me, R: oppUid, ctx: { kept: myDuel.reveal[oppUid].kept, lockedKept: myDuel.reveal[me].locked, refused: myDuel.reveal[oppUid].refused } }); return;
    }
    if (score?.done && !seenOnce(`pg_res_${gameweekId}_${me}`)) { addSeen(gameweekId, me, [...score.A.map((x) => `L:${x.matchId}`), ...score.B.map((x) => `R:${x.matchId}`)]); setScene({ kind: "result" }); }
  }, [myDuel?.id, phase, !!view?.received, score?.done, scene]);

  const toggle = (id) => { setErr(""); setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= 4 ? p : [...p, id])); if (locked === id) setLocked(null); };
  async function confirmAttack() {
    if (picked.length !== 4 || !locked || busy) return;
    if (!window.confirm("Trimiți cadourile? După confirmare nu se mai pot schimba.")) return;
    setBusy(true); setErr("");
    const r = await onAttack(picked, locked);
    setBusy(false);
    if (!r?.ok) { setErr(r?.text || "Cadourile nu au fost trimise."); return; }
    setScene({ kind: "launch", L: me, R: oppUid, ctx: { gifts: picked, locked } });
  }
  async function confirmDefense() {
    if (!refuse || busy) return;
    if (!window.confirm("Arunci cadoul ăsta înapoi? Nu se mai poate schimba.")) return;
    setBusy(true); setErr("");
    const r = await onDefend(refuse);
    setBusy(false);
    if (!r?.ok) { setErr(r?.text || "Alegerea nu a fost trimisă."); return; }
    const rec = view?.received;
    setScene({ kind: "defense", L: oppUid, R: me, ctx: { kept: rec.gifts.filter((g) => g !== refuse), lockedKept: rec.locked, refused: refuse } });
  }

  const overlay = scene && (() => {
    const d = scene.duel || myDuel;
    const sc = d.reveal ? scoreDuel(d.reveal[d.a.uid].kept, d.reveal[d.b.uid].kept, d.a.uid, d.b.uid, matchById, mp) : null;
    const L = person(scene.L || d.a.uid), R = person(scene.R || d.b.uid);
    const w = sc ? (sc.brutA > sc.brutB ? "A" : sc.brutB > sc.brutA ? "B" : "T") : null;
    const meSide = me === d.a.uid ? "A" : me === d.b.uid ? "B" : null;
    return <PgScene kind={scene.kind} A={L} B={R} sound={sound} label={scene.duel ? "DUEL" : "MAIN EVENT"} ctx={{ ...(scene.ctx || {}), flip: !!scene.L && scene.L === d.b.uid, score: scene.kind === "result" ? sc : null, winner: w, me: meSide, giftsA: sc?.A, giftsB: sc?.B, lockedA: d.reveal?.[d.b.uid]?.locked, lockedB: d.reveal?.[d.a.uid]?.locked }} onClose={() => setScene(null)} />;
  })();

  if (!pub) return <div style={st.empty}>Cadoul Otrăvit se pregătește… 🎁</div>;
  if (!myDuel) {
    return (
      <div style={st.wrap}>
        <style>{CSS}</style>
        <div style={st.card}><PgTitle size={22} /><div style={{ ...st.help, textAlign: "center" }}>{pub.bye === me ? "Etapa asta nu ai adversar." : "Nu ești în duelurile acestei etape."} Poți urmări duelurile celorlalți 👇</div></div>
        <OtherDuels pub={pub} person={person} matchById={matchById} mp={mp} setScene={setScene} />
        {overlay}
      </div>
    );
  }
  const A = person(myDuel.a.uid), B = person(myDuel.b.uid);
  const winner = score ? (score.brutA > score.brutB ? "A" : score.brutB > score.brutA ? "B" : "T") : null;
  const poseOf = (side) => (score?.done ? (winner === side ? "victorie" : winner === "T" ? "neutru" : "infrangere") : "neutru");
  const actOf = (side) => (score?.done ? (winner === side || winner === "T" ? "hop" : "sad") : "idle");
  const status = (s, isMe) => {
    if (phase === "attack") return s.attacked ? `🎁 ${isMe ? "Ai trimis" : "A trimis"} cadourile${s.autoAttack ? " (ales automat 🤖)" : ""}` : `⏳ ${isMe ? "Alege-ți" : "Își alege"} cadourile`;
    if (phase === "defense") return s.defended ? `🙅 ${isMe ? "Ai aruncat" : "A aruncat"} un cadou înapoi${s.autoDefense ? " (automat 🤖)" : ""}` : `⏳ ${isMe ? "Deschide-ți" : "Își deschide"} cadourile`;
    return null;
  };

  return (
    <div style={st.wrap}>
      <style>{CSS}</style>
      {/* MAIN EVENT */}
      <div style={st.main}>
        <div style={st.mainHead}><span style={st.tag}>MAIN EVENT</span><PgTitle size={18} /><button type="button" style={st.iconBtn} onClick={sound.toggle} aria-label="Sunet">{sound.on ? "🔊" : "🔇"}</button></div>
        {use3D ? (
          <MainStage3D A={A} B={B} ME={ME} OPP={OPP} myDuel={myDuel} view={view} score={score} phase={phase} me={me} gameweekId={gameweekId} paused={!!scene} sound={sound} onFail={() => setUse3D(false)}>
            {phase === "revealed" && score && (
              <div style={{ position: "absolute", left: "50%", top: 12, transform: "translateX(-50%)", display: "flex", gap: 6, alignItems: "center", zIndex: 3 }}>
                <span style={st.bigScore}>{score.done ? score.finalA : score.perfA}</span><span style={{ fontWeight: 900, color: "#fff" }}>–</span><span style={st.bigScore}>{score.done ? score.finalB : score.perfB}</span>
              </div>
            )}
          </MainStage3D>
        ) : (
          <Arena leftTeam={A.team} rightTeam={B.team} camera="arena" mood={score?.done ? (winner === "T" ? "tie" : winner === "A" ? A.team : B.team) : "neutral"} height={260}>
            <div style={{ position: "absolute", left: "7%", width: "29%", bottom: "12%" }}><Fighter code={A.code} avatarId={A.avatarId} team={A.team} pose={poseOf("A")} act={actOf("A")} height={150} /></div>
            <div style={{ position: "absolute", right: "7%", width: "29%", bottom: "12%" }}><Fighter code={B.code} avatarId={B.avatarId} team={B.team} pose={poseOf("B")} act={actOf("B")} flip height={150} /></div>
            {phase === "revealed" && score && (
              <div style={{ position: "absolute", left: "50%", top: "14%", transform: "translateX(-50%)", display: "flex", gap: 6, alignItems: "center" }}>
                <span style={st.bigScore}>{score.done ? score.finalA : score.perfA}</span><span style={{ fontWeight: 900, color: "#fff", textShadow: `0 2px 0 ${INK}` }}>–</span><span style={st.bigScore}>{score.done ? score.finalB : score.perfB}</span>
              </div>
            )}
          </Arena>
        )}
        <div style={st.vsRow}>
          <Who p={A} />
          <span style={st.vs}>VS</span>
          <Who p={B} right />
        </div>
        {phase !== "revealed" && (
          <div style={st.statusBox}>
            <div>{status(myStatus, true)}</div>
            <div>{OPP.name}: {status(oppStatus, false)}</div>
            <div style={{ marginTop: 6, fontWeight: 800 }}>⏰ Ai timp până {when(deadline)} <span style={{ opacity: 0.75 }}>(încă {fmtLeft(deadline - now)})</span></div>
            <div style={{ opacity: 0.75, fontSize: 11 }}>Dacă nu alegi la timp, alegerea se face automat, la întâmplare.</div>
          </div>
        )}
        <div style={st.replays}>
          <button type="button" style={st.chipBtn} onClick={() => setScene({ kind: "intro" })}>▶ Intrarea în arenă</button>
          {view?.myAttack && <button type="button" style={st.chipBtn} onClick={() => setScene({ kind: "launch", L: me, R: oppUid, ctx: { gifts: view.myAttack.gifts, locked: view.myAttack.locked } })}>▶ Atacul meu</button>}
          {view?.received && phase !== "attack" && <button type="button" style={st.chipBtn} onClick={() => setScene({ kind: "launch", L: oppUid, R: me, ctx: { gifts: view.received.gifts, locked: view.received.locked } })}>▶ Ce am primit</button>}
          {score && <button type="button" style={st.chipBtn} onClick={() => setScene({ kind: "result" })}>▶ {score.done ? "Finalul" : "Deschide cadourile"}</button>}
        </div>
      </div>

      {/* PASUL 1 — ATACUL */}
      {phase === "attack" && !myStatus.attacked && (
        <div style={st.card}>
          <div style={st.cardH}>🎁 PASUL 1 · TRIMITE CADOURILE</div>
          <div style={st.help}><b>1.</b> Alege <b>4 meciuri</b> pe care i le trimiți lui <b>{OPP?.name}</b>.<br /><b>2.</b> Atinge un cadou ca să-l <b>legi cu lanț 🔗</b> — pe ăla nu-l poate arunca înapoi.</div>
          <div style={st.giftRow}>
            {[0, 1, 2, 3].map((i) => {
              const id = picked[i]; const m = matchById[id];
              return id ? <Gift key={id} team={ME.team} state={locked === id ? "locked" : "idle"} size={64} label={shortLabel(m)} selected={locked === id} onClick={() => { setLocked(id); sound.play(locked === id ? "wrap" : "chain"); }} style={{ animation: "pgPop .5s cubic-bezier(.2,1.6,.4,1)" }} />
                : <div key={i} style={st.slot}>🎁<span style={{ fontSize: 10 }}>{i + 1}</span></div>;
            })}
          </div>
          <div style={st.list}>
            {pickable.map((m) => {
              const on = picked.includes(m.id);
              return (
                <button type="button" key={m.id} onClick={() => { toggle(m.id); sound.play(on ? "unwrap" : "wrap"); }} style={{ ...st.matchRow, ...(on ? st.matchOn : {}) }}>
                  <ClubLogo teamName={m.homeTeam} size={24} /><span style={st.mName}>{matchLabel(m)}</span><ClubLogo teamName={m.awayTeam} size={24} />
                  <span style={st.mMeta}>{new Date(m.kickoffMs ?? m.kickoffAt?.toMillis?.()).toLocaleString("ro-RO", { weekday: "short", hour: "2-digit", minute: "2-digit" })}</span>
                  <span style={{ ...st.check, ...(on ? st.checkOn : {}) }}>{on ? "✓" : ""}</span>
                </button>
              );
            })}
          </div>
          <button type="button" style={{ ...st.goldBtn, width: "100%", opacity: picked.length === 4 && locked && !busy ? 1 : 0.5 }} disabled={picked.length !== 4 || !locked || busy} onClick={confirmAttack}>
            {busy ? "Se trimite…" : picked.length < 4 ? `Mai alege ${4 - picked.length} ${4 - picked.length === 1 ? "meci" : "meciuri"}` : !locked ? "Atinge un cadou ca să-l legi 🔗" : "🎁 TRIMITE CADOURILE!"}
          </button>
          {err && <div style={st.err}>{err}</div>}
        </div>
      )}
      {phase === "attack" && myStatus.attacked && (
        <div style={st.card}>
          <div style={st.cardH}>✅ CADOURI TRIMISE{myStatus.autoAttack ? " (automat 🤖)" : ""}</div>
          {view?.myAttack && <div style={st.giftRow}>{view.myAttack.gifts.map((g) => <Gift key={g} team={ME.team} state={view.myAttack.locked === g ? "locked" : "idle"} size={54} label={shortLabel(matchById[g])} />)}</div>}
          <div style={st.help}>Acum aștepți cadourile lui <b>{OPP?.name}</b>. Ce alege el rămâne secret până trimite. 🤫</div>
        </div>
      )}

      {/* PASUL 2 — ARUNCĂ UNUL ÎNAPOI */}
      {phase === "defense" && !myStatus.defended && view?.received && (
        <div style={st.card}>
          <div style={st.cardH}>🙅 PASUL 2 · ARUNCĂ UNUL ÎNAPOI</div>
          <div style={st.help}>Ai primit 4 cadouri de la <b>{OPP?.name}</b>! Atinge-le ca să le deschizi, apoi alege <b>unul</b> pe care i-l arunci înapoi. Cel cu lanț 🔗 rămâne la tine.</div>
          <div style={st.giftGrid}>
            {view.received.gifts.map((g) => {
              const m = matchById[g]; const isL = view.received.locked === g; const isOpen = opened[g];
              return (
                <div key={g} style={{ ...st.recv, ...(refuse === g ? st.recvRefuse : {}) }}>
                  <Gift team={OPP.team} state={isL ? "locked" : isOpen ? "open" : "armed"} size={60} selected={refuse === g} onClick={() => { if (!isOpen) { setOpened((o) => ({ ...o, [g]: true })); sound.play(isL ? "chain" : "unwrap"); } else if (!isL) { setRefuse(g); sound.play("boing"); } }} />
                  {isOpen ? (
                    <>
                      <div style={{ display: "flex", justifyContent: "center", gap: 6 }}><ClubLogo teamName={m?.homeTeam} size={22} /><ClubLogo teamName={m?.awayTeam} size={22} /></div>
                      <div style={st.recvName}>{matchLabel(m)}</div>
                      <div style={{ fontSize: 11, fontWeight: 900, color: isL ? "#f2cb6b" : refuse === g ? "#ff7478" : "#aab4d0" }}>{isL ? "🔗 rămâne la tine" : refuse === g ? "🙅 îl arunci înapoi" : "atinge ca să-l arunci"}</div>
                    </>
                  ) : <div style={st.recvName}>{isL ? "🔗 legat cu lanț" : "atinge să deschizi"}</div>}
                </div>
              );
            })}
          </div>
          <button type="button" style={{ ...st.goldBtn, width: "100%", opacity: refuse && !busy ? 1 : 0.5 }} disabled={!refuse || busy} onClick={confirmDefense}>{busy ? "Se trimite…" : refuse ? "🙅 ARUNCĂ-L ÎNAPOI!" : "Alege cadoul pe care îl arunci"}</button>
          {err && <div style={st.err}>{err}</div>}
        </div>
      )}
      {phase === "defense" && myStatus.defended && (
        <div style={st.card}><div style={st.cardH}>✅ AI ARUNCAT UN CADOU ÎNAPOI{myStatus.autoDefense ? " (automat 🤖)" : ""}</div><div style={st.help}>Aștepți ca <b>{OPP?.name}</b> să aleagă. Apoi vezi tot ce și-a trimis fiecare! 👀</div></div>
      )}

      {/* CADOURILE DESCHISE */}
      {phase === "revealed" && score && <DuelTimeline duel={myDuel} A={A} B={B} score={score} matchById={matchById} now={now} />}

      <OtherDuels pub={pub} person={person} matchById={matchById} mp={mp} exclude={myDuel.id} setScene={setScene} />
      {overlay}
    </div>
  );
}
function Who({ p, right }) {
  const t = TEAM[p.team] || TEAM.santa;
  return (
    <div style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 7, flexDirection: right ? "row-reverse" : "row", textAlign: right ? "right" : "left" }}>
      <div style={{ width: 40, height: 40, borderRadius: "50%", overflow: "hidden", border: `2px solid ${t.hi}`, boxShadow: `0 0 14px rgba(${t.glow},.45)`, flexShrink: 0, background: "#0b1124" }}>{getAvatarUrl(p.avatarId) && <img src={getAvatarUrl(p.avatarId)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 20%" }} />}</div>
      <div style={{ minWidth: 0 }}><div style={{ fontSize: 14.5, fontWeight: 900, color: "#fff", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</div><div style={{ fontSize: 9.5, fontWeight: 900, letterSpacing: ".12em", color: t.hi }}>{p.character ? `${p.character.toUpperCase()} · ` : ""}{t.label}</div></div>
    </div>
  );
}
function OtherDuels({ pub, person, matchById, mp, exclude, setScene }) {
  const list = pub.duels.filter((d) => d.id !== exclude);
  return (
    <div style={st.card}>
      <div style={st.cardH}>👀 CELELALTE DUELURI</div>
      {list.map((d) => {
        const A = person(d.a.uid), B = person(d.b.uid);
        const sc = d.reveal ? scoreDuel(d.reveal[d.a.uid].kept, d.reveal[d.b.uid].kept, d.a.uid, d.b.uid, matchById, mp) : null;
        const mid = sc ? `${sc.done ? sc.finalA : sc.perfA} – ${sc.done ? sc.finalB : sc.perfB}` : d.phase === "attack" ? "🎁 …" : "🙅 …";
        return (
          <button key={d.id} type="button" style={st.otherRow} disabled={!sc} onClick={() => sc && setScene({ kind: "result", duel: d })}>
            <span style={{ flex: 1, textAlign: "left", fontWeight: 900, color: TEAM[A.team]?.hi, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{A.name}</span>
            <span style={{ ...st.midChip, background: sc?.done ? "#c81d2c" : sc ? "#2b6fd6" : "rgba(255,255,255,.08)", color: "#fff" }}>{mid}</span>
            <span style={{ flex: 1, textAlign: "right", fontWeight: 900, color: TEAM[B.team]?.hi, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{B.name}</span>
            <span style={{ width: 18, textAlign: "right", flexShrink: 0 }}>{sc ? "▶" : ""}</span>
          </button>
        );
      })}
      <div style={{ fontSize: 10.5, color: "#aab4d0", marginTop: 6 }}>Ce și-au trimis se vede după ce amândoi au aruncat un cadou înapoi. Atinge un duel ca să vezi show-ul.</div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════
// PANOUL ADMIN — simplu: cine a făcut ce (fără conținutul alegerilor), termene, butoane.
// ══════════════════════════════════════════════════════════════════
const toLocal = (ms) => { const d = new Date(ms); const p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
const LOG_TEXT = { attack: "a trimis cadourile", defense: "a aruncat un cadou înapoi", extend: "termene schimbate", resolve: "punctele calculate", setup: "joc pornit" };
const PHASE_TEXT = { attack: "🎁 trimit cadourile", defense: "🙅 aruncă înapoi", live: "⚽ se joacă meciurile", done: "🏁 gata" };
export function PoisonGiftAdminPanel({ gameweekId, pub, profiles = {}, cast = {}, matches = [], mpMap = {}, codeOf = () => null, onSetup, onTick, onExtend, onResolve, now = Date.now(), seasonActive = true }) {
  const sound = useSound();
  const [mode, setMode] = useState(seasonActive ? "faction" : "classic");
  const [atk, setAtk] = useState(() => toLocal(Math.ceil((now + 24 * 3600e3) / 3600e3) * 3600e3));
  const [def, setDef] = useState(() => toLocal(Math.ceil((now + 48 * 3600e3) / 3600e3) * 3600e3));
  const [editing, setEditing] = useState(false);
  const [msg, setMsg] = useState("");
  const [scene, setScene] = useState(null);
  const [montage, setMontage] = useState(null);
  const matchById = useMemo(() => Object.fromEntries(matches.map((m) => [m.id, m])), [matches]);
  const mp = (u, m) => mpMap[`${m}_${u}`] || null;
  const person = (uid) => ({ uid, name: profiles[uid]?.nickname || uid, avatarId: profiles[uid]?.avatarId, team: teamOf(cast, uid) || "santa", code: codeOf(uid), character: profiles[uid]?.character });
  const run = async (f) => { setMsg("…"); const r = await f(); setMsg(r?.ok ? `✅ Gata.${r.auto ? ` Alegeri automate: ${r.auto}.` : ""}${r.winnerChanged?.length ? ` Atenție: s-a schimbat câștigătorul în ${r.winnerChanged.length} duel(uri).` : ""}` : `⛔ ${r?.text || r?.error}`); return r; };
  const all = pub?.duels?.map((d) => ({ d, sc: d.reveal ? scoreDuel(d.reveal[d.a.uid].kept, d.reveal[d.b.uid].kept, d.a.uid, d.b.uid, matchById, mp) : null })) || [];
  const waitingAtk = all.flatMap(({ d }) => [d.a, d.b].filter((x) => !x.attacked).map((x) => person(x.uid).name));
  const waitingDef = all.flatMap(({ d }) => (d.phase === "defense" ? [d.a, d.b].filter((x) => !x.defended).map((x) => person(x.uid).name) : []));
  const shows = all.filter((x) => x.sc);
  const sceneFor = (d, sc, extra = {}) => { const w = sc.brutA > sc.brutB ? "A" : sc.brutB > sc.brutA ? "B" : "T"; return <PgScene kind="result" A={person(d.a.uid)} B={person(d.b.uid)} sound={sound} ctx={{ score: sc, winner: w, giftsA: sc.A, giftsB: sc.B, lockedA: d.reveal?.[d.b.uid]?.locked, lockedB: d.reveal?.[d.a.uid]?.locked }} {...extra} />; };
  const did = (x, kind) => {
    const ok = kind === "a" ? x.attacked : x.defended; const auto = kind === "a" ? x.autoAttack : x.autoDefense;
    return <span style={{ ...st.pill, background: ok ? (auto ? "rgba(242,203,107,.18)" : "rgba(98,226,143,.16)") : "rgba(255,116,120,.16)", color: ok ? (auto ? "#f2cb6b" : "#7ff0a6") : "#ff9a9d" }}>{kind === "a" ? "🎁" : "🙅"} {ok ? (auto ? "automat" : "da") : "încă nu"}</span>;
  };
  return (
    <div style={st.wrap}>
      <style>{CSS}</style>
      {!pub ? (
        <div style={st.card}>
          <div style={st.cardH}>🎁 PORNEȘTE CADOUL OTRĂVIT</div>
          <div style={st.help}>1) Alegi tragerea și termenele. 2) Apeși butonul de jos (perechile se trag pe server, cu jurnal). 3) Apeși <b>Dezvăluie</b>, ca de obicei.</div>
          <label style={st.lab}>Perechile<select style={st.inp} value={mode} onChange={(e) => setMode(e.target.value)}><option value="classic">La întâmplare</option><option value="faction" disabled={!seasonActive}>TEAM SANTA vs TEAM GRINCH{seasonActive ? "" : " (sezonul nu e activ)"}</option></select></label>
          <label style={st.lab}>Până când trimit cadourile<input style={st.inp} type="datetime-local" value={atk} onChange={(e) => setAtk(e.target.value)} /></label>
          <label style={st.lab}>Până când aruncă unul înapoi<input style={st.inp} type="datetime-local" value={def} onChange={(e) => setDef(e.target.value)} /></label>
          <button type="button" style={{ ...st.goldBtn, width: "100%" }} onClick={() => run(() => onSetup(mode, new Date(atk).getTime(), new Date(def).getTime()))}>🎁 Trage perechile și pornește</button>
          {msg && <div style={st.help}>{msg}</div>}
        </div>
      ) : (
        <>
          <div style={st.card}>
            <div style={st.cardH}>🎁 CADOUL OTRĂVIT · {pub.mode === "faction" ? "SANTA vs GRINCH" : "LA ÎNTÂMPLARE"}</div>
            <div style={st.help}>🎁 Trimit cadourile până <b>{when(pub.attackMs)}</b> ({fmtLeft(pub.attackMs - now)})<br />🙅 Aruncă înapoi până <b>{when(pub.defenseMs)}</b> ({fmtLeft(pub.defenseMs - now)})</div>
            {waitingAtk.length > 0 && <div style={st.warn}>Încă n-au trimis ({waitingAtk.length}): {waitingAtk.join(", ")}</div>}
            {waitingDef.length > 0 && <div style={st.warn}>Încă n-au aruncat înapoi ({waitingDef.length}): {waitingDef.join(", ")}</div>}
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
              <button type="button" style={st.chipBtn} onClick={() => run(onTick)}>⏰ Verifică termenele acum</button>
              <button type="button" style={st.chipBtn} onClick={() => { setAtk(toLocal(pub.attackMs)); setDef(toLocal(pub.defenseMs)); setEditing((x) => !x); }}>✎ Prelungește</button>
              <button type="button" style={{ ...st.chipBtn, opacity: shows.length ? 1 : 0.45 }} disabled={!shows.length} onClick={() => setMontage(0)}>🎬 Show cu toate duelurile</button>
              <button type="button" style={st.goldSm} onClick={() => { if (window.confirm("Calculez punctele? Un calcul nou ÎNLOCUIEȘTE rezultatul vechi (nu se adună).")) run(onResolve); }}>✅ Calculează punctele</button>
            </div>
            {editing && (
              <div style={{ marginTop: 10 }}>
                <label style={st.lab}>Trimit cadourile până<input style={st.inp} type="datetime-local" value={atk} onChange={(e) => setAtk(e.target.value)} /></label>
                <label style={st.lab}>Aruncă înapoi până<input style={st.inp} type="datetime-local" value={def} onChange={(e) => setDef(e.target.value)} /></label>
                <button type="button" style={st.goldSm} onClick={async () => { const r = await run(() => onExtend(new Date(atk).getTime(), new Date(def).getTime())); if (r?.ok) setEditing(false); }}>Salvează</button>
              </div>
            )}
            {msg && <div style={st.help}>{msg}</div>}
          </div>
          <div style={st.card}>
            <div style={st.cardH}>DUELURILE ({all.length})</div>
            {all.map(({ d, sc }) => {
              const A = person(d.a.uid), B = person(d.b.uid);
              const ph = d.phase === "revealed" ? (sc?.done ? "done" : "live") : d.phase;
              return (
                <div key={d.id} style={st.adminRow}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <b style={{ flex: 1, color: TEAM[A.team].hi, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{A.name}</b>
                    <span style={{ ...st.midChip, background: sc ? (sc.done ? "#c81d2c" : "#2b6fd6") : "rgba(255,255,255,.08)", color: "#fff" }}>{sc ? `${sc.done ? sc.finalA : sc.perfA} – ${sc.done ? sc.finalB : sc.perfB}` : "vs"}</span>
                    <b style={{ flex: 1, textAlign: "right", color: TEAM[B.team].hi, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{B.name}</b>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 4, marginTop: 5 }}>
                    <span style={{ display: "flex", gap: 3 }}>{did(d.a, "a")}{d.phase !== "attack" && did(d.a, "d")}</span>
                    <span style={{ fontSize: 10.5, color: "#aab4d0", fontWeight: 800 }}>{PHASE_TEXT[ph]}{sc && <button type="button" style={st.linkBtn} onClick={() => setScene(d)}> ▶ show</button>}</span>
                    <span style={{ display: "flex", gap: 3 }}>{did(d.b, "a")}{d.phase !== "attack" && did(d.b, "d")}</span>
                  </div>
                </div>
              );
            })}
            <div style={{ fontSize: 10.5, color: "#aab4d0", marginTop: 6 }}>🎁 = a trimis cadourile · 🙅 = a aruncat unul înapoi · „automat” = ales la termen. Ce au ales nu se vede până la final.</div>
          </div>
          <div style={st.card}>
            <div style={st.cardH}>JURNAL</div>
            <div style={st.log}>
              {[...(pub.log || [])].reverse().map((l, i) => (
                <div key={i}>{new Date(l.at).toLocaleString("ro-RO", { weekday: "short", hour: "2-digit", minute: "2-digit" })} · {l.uid ? <b>{person(l.uid).name}</b> : null} {LOG_TEXT[l.type] || l.type}{l.auto ? " (automat)" : ""}</div>
              ))}
            </div>
          </div>
        </>
      )}
      {scene && (() => { const x = all.find((y) => y.d.id === scene.id); return x?.sc ? sceneFor(x.d, x.sc, { label: "DUEL", onClose: () => setScene(null) }) : null; })()}
      {montage !== null && shows[montage] && <div key={montage}>{sceneFor(shows[montage].d, shows[montage].sc, {
        label: `TOATE DUELURILE · ${montage + 1}/${shows.length}`,
        onClose: () => setMontage(null),
        onDone: () => setMontage((m) => (m + 1 < shows.length ? m + 1 : null)),
      })}</div>}
    </div>
  );
}

const CSS = `
.pg-t1{background:linear-gradient(180deg,#fff4cf 0%,#f2cb6b 45%,#b9821f 100%);-webkit-background-clip:text;background-clip:text;color:transparent;letter-spacing:.14em;filter:drop-shadow(0 2px 6px rgba(0,0,0,.55))}
.pg-t2{color:#8dffa9;letter-spacing:.06em;text-shadow:0 0 14px rgba(61,255,122,.75),0 0 34px rgba(61,255,122,.35),0 2px 4px rgba(0,0,0,.6);animation:pgDrip 2.4s ease-in-out infinite}
@keyframes pgDrip{0%,100%{transform:translateY(0)}50%{transform:translateY(2px) scaleY(1.04)}}
@keyframes pgPop{0%{transform:scale(.2) translateY(30px);opacity:0}100%{transform:scale(1) translateY(0);opacity:1}}
.pg-pop{animation:pgPop .5s cubic-bezier(.2,1.6,.4,1) both}
.pg-wiggle svg{animation:pgWiggle 1.4s ease-in-out infinite;transform-origin:50% 90%}
@keyframes pgWiggle{0%,70%,100%{transform:rotate(0)}76%{transform:rotate(-7deg)}84%{transform:rotate(7deg)}92%{transform:rotate(-4deg)}}
.pg-selected svg{filter:drop-shadow(0 0 0 #fff) drop-shadow(0 0 8px #fff)}
.pg-poisoned svg{animation:pgFizz .5s linear 3}
@keyframes pgFizz{0%,100%{transform:translate(0,0)}25%{transform:translate(-1.5px,0)}75%{transform:translate(1.5px,0)}}
.pg-bubbles circle{animation:pgBubble 1.6s ease-in infinite}
@keyframes pgBubble{0%{transform:translateY(8px);opacity:0}30%{opacity:.9}100%{transform:translateY(-26px);opacity:0}}
.pg-confetti{animation:pgConf .7s cubic-bezier(.2,1.4,.4,1) both}
@keyframes pgConf{0%{transform:translateY(20px) scale(.3);opacity:0}100%{transform:none;opacity:1}}
.pg-glow{animation:pgPulse 1.6s ease-in-out infinite}
@keyframes pgPulse{0%,100%{opacity:.6;transform:scale(.94)}50%{opacity:1;transform:scale(1.06)}}
.pg-pts{animation:pgPop .45s cubic-bezier(.2,1.6,.4,1) both}
.pg-chains line{animation:pgChain .6s cubic-bezier(.2,1.4,.4,1) both}
@keyframes pgChain{from{stroke-dashoffset:60;opacity:0}to{stroke-dashoffset:0;opacity:1}}
.pg-bulb{animation:pgBulb 1.5s ease-in-out infinite;box-shadow:0 0 10px currentColor}
@keyframes pgBulb{0%,100%{filter:brightness(1)}50%{filter:brightness(.45)}}
.pg-win{animation:pgWin 2.6s ease-in-out infinite}
@keyframes pgWin{0%,100%{opacity:1}50%{opacity:.55}}
.pg-bob{animation:pgBob 2.2s ease-in-out infinite}
@keyframes pgBob{0%,100%{transform:translateY(0) scaleY(1)}50%{transform:translateY(-3px) scaleY(1.015)}}
.pg-act-wind{animation:pgWind 1.2s ease-in-out both}
@keyframes pgWind{0%{transform:rotate(0)}100%{transform:rotate(calc(var(--dir) * -9deg)) translateX(calc(var(--dir) * -6px))}}
.pg-act-throw{animation:pgThrowAct .6s cubic-bezier(.2,1.5,.4,1) both}
@keyframes pgThrowAct{0%{transform:rotate(calc(var(--dir) * -9deg))}55%{transform:rotate(calc(var(--dir) * 12deg)) translateX(calc(var(--dir) * 10px))}100%{transform:rotate(0)}}
.pg-act-hit{animation:pgHit .9s cubic-bezier(.3,1.6,.5,1) both}
@keyframes pgHit{0%{transform:scale(1,1)}20%{transform:scale(1.18,.78) translateX(calc(var(--dir) * -10px))}45%{transform:scale(.9,1.1)}65%{transform:scale(1.05,.95) rotate(calc(var(--dir) * -4deg))}100%{transform:none}}
.pg-act-hop{animation:pgHop .7s cubic-bezier(.3,1.6,.5,1) infinite}
@keyframes pgHop{0%,100%{transform:translateY(0) scaleY(1)}10%{transform:scaleY(.92)}45%{transform:translateY(-22px) scaleY(1.04)}}
.pg-act-sad{animation:pgSad 1.2s ease-out both}
@keyframes pgSad{to{transform:translateY(4px) scaleY(.96) rotate(calc(var(--dir) * -3deg));filter:saturate(.7)}}
.pg-stars{position:absolute;top:-6%;left:50%;transform:translateX(-50%);font-size:26px;animation:pgStars .8s linear infinite}
@keyframes pgStars{from{transform:translateX(-50%) rotate(0)}to{transform:translateX(-50%) rotate(360deg)}}
.pg-pose{animation:pgPoseIn .35s ease both}
@keyframes pgPoseIn{0%{opacity:0;transform:translateY(6px)}100%{opacity:1}}
.pg-bubble{animation:pgPop .4s cubic-bezier(.2,1.6,.4,1) both;transform-origin:bottom center}
.pg-pow{animation:pgPowA .9s cubic-bezier(.2,1.8,.4,1) both}
@keyframes pgPowA{0%{transform:scale(.1) rotate(-30deg);opacity:0}40%{transform:scale(1.15) rotate(6deg);opacity:1}100%{transform:scale(1) rotate(0)}}
.pg-charge{animation:pgCharge .9s cubic-bezier(.2,1.6,.4,1) both}
@keyframes pgCharge{0%{transform:scale(.2) translateY(24px);opacity:0}100%{transform:none;opacity:1}}
.pg-arc{left:var(--x0);bottom:10%;animation:pgArcX 1.4s cubic-bezier(.5,0,.4,1) both,pgArcY 1.4s linear both,pgSpin 1.4s linear both}
@keyframes pgArcX{from{left:var(--x0)}to{left:var(--x1)}}
@keyframes pgArcY{0%{bottom:10%;animation-timing-function:cubic-bezier(.2,.7,.4,1)}50%{bottom:62%;animation-timing-function:cubic-bezier(.6,0,.8,.3)}88%{bottom:10%}94%{bottom:16%}100%{bottom:10%}}
@keyframes pgSpin{0%{transform:rotate(0)}100%{transform:rotate(360deg)}}
.pg-land{animation:pgLand .6s cubic-bezier(.2,1.8,.4,1) both}
@keyframes pgLand{0%{transform:translateY(-16px) scale(1.15,.85)}100%{transform:none}}
.pg-lift{animation:pgLift 1.2s cubic-bezier(.2,1.4,.4,1) both}
@keyframes pgLift{0%{transform:translateY(40px) scale(.7);opacity:0}100%{transform:none;opacity:1}}
.pg-throwarc{left:var(--x0);bottom:42%;animation:pgArcX 1s cubic-bezier(.5,0,.6,1) both,pgArcY2 1s linear both,pgSpin .45s linear 2}
@keyframes pgArcY2{0%{bottom:42%;animation-timing-function:cubic-bezier(.2,.7,.4,1)}45%{bottom:64%;animation-timing-function:cubic-bezier(.6,0,.8,.3)}90%{opacity:1}100%{bottom:30%;opacity:0}}
.pg-slam{animation:pgSlam .8s cubic-bezier(.2,1.6,.4,1) both;align-self:center}
@keyframes pgSlam{0%{transform:scale(2.4) rotate(-8deg);opacity:0}100%{transform:none;opacity:1}}
.pg-plate{padding:8px 14px;border-radius:14px;animation:pgPop .55s cubic-bezier(.2,1.6,.4,1) both}
.pg-caption{align-self:center;text-align:center;font-weight:900;font-size:13.5px;color:${INK};background:#fff;border:3px solid ${INK};box-shadow:0 4px 0 ${INK};padding:7px 12px;border-radius:14px;animation:pgPop .45s cubic-bezier(.2,1.6,.4,1) both;max-width:94%}
.pg3-glass{background:linear-gradient(180deg,rgba(18,26,54,.82),rgba(8,12,28,.86));border:1px solid rgba(255,255,255,.14);border-radius:16px;box-shadow:0 10px 30px rgba(0,0,0,.45);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);color:#fff}
.pg3-plate{padding:9px 14px;max-width:72%;animation:pg3In .6s cubic-bezier(.2,1.2,.3,1) both}
@keyframes pg3In{0%{transform:translateY(-12px);opacity:0}100%{transform:none;opacity:1}}
.pg3-cap{align-self:center;text-align:center;font-weight:800;font-size:13.5px;line-height:1.4;color:#fff;background:linear-gradient(180deg,rgba(18,26,54,.84),rgba(8,12,28,.9));border:1px solid rgba(242,203,107,.35);box-shadow:0 10px 30px rgba(0,0,0,.5);padding:9px 14px;border-radius:14px;max-width:94%;animation:pg3In .5s cubic-bezier(.2,1.2,.3,1) both;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
@media (prefers-reduced-motion: reduce){.pg-charge,.pg-arc,.pg-land,.pg-lift,.pg-throwarc,.pg-pop,.pg-slam,.pg-wiggle svg,.pg-bob,.pg-act-wind,.pg-act-throw,.pg-act-hit,.pg-act-hop,.pg-act-sad,.pg-t2,.pg-bulb,.pg-pow{animation:none!important}}
`;
const GLASS = "linear-gradient(180deg, rgba(22,31,62,.96) 0%, rgba(11,16,36,.97) 100%)";
const LINE = "1px solid rgba(255,255,255,.10)";
const GOLD = "linear-gradient(180deg,#ffe7a3 0%,#f2cb6b 45%,#d99a2b 100%)";
const st = {
  wrap: { display: "grid", gap: 12, color: "#e8edf9", fontFamily: "inherit" },
  empty: { padding: 20, textAlign: "center", color: "rgba(255,255,255,.7)" },
  main: { borderRadius: 22, padding: 10, background: GLASS, border: "1px solid rgba(242,203,107,.28)", boxShadow: "0 14px 40px rgba(0,0,0,.45), inset 0 1px 0 rgba(255,255,255,.06)" },
  mainHead: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6, marginBottom: 8, padding: "2px 2px 0" },
  tag: { fontSize: 9.5, fontWeight: 900, letterSpacing: ".16em", color: "#f2cb6b", background: "rgba(242,203,107,.10)", border: "1px solid rgba(242,203,107,.45)", padding: "4px 9px", borderRadius: 999 },
  iconBtn: { border: LINE, background: "rgba(255,255,255,.06)", borderRadius: 999, width: 36, height: 32, color: "#fff", fontSize: 15 },
  bigScore: { fontSize: 26, fontWeight: 900, color: "#fff", background: "rgba(8,12,28,.78)", border: "1px solid rgba(255,255,255,.18)", borderRadius: 12, padding: "1px 11px", boxShadow: "0 6px 18px rgba(0,0,0,.45)", backdropFilter: "blur(6px)" },
  vsRow: { display: "flex", alignItems: "center", gap: 8, marginTop: 10, padding: "0 2px" },
  vs: { fontWeight: 900, color: "#2a1700", background: GOLD, borderRadius: 10, padding: "4px 8px", fontSize: 12, letterSpacing: ".06em", flexShrink: 0, boxShadow: "0 0 16px rgba(242,203,107,.35)" },
  statusBox: { marginTop: 10, fontSize: 12.5, lineHeight: 1.6, color: "#dfe6f6", background: "rgba(255,255,255,.04)", border: LINE, borderRadius: 14, padding: "9px 11px" },
  replays: { display: "flex", gap: 6, marginTop: 10, flexWrap: "wrap" },
  card: { borderRadius: 20, padding: 13, background: GLASS, border: LINE, boxShadow: "0 12px 34px rgba(0,0,0,.4), inset 0 1px 0 rgba(255,255,255,.05)" },
  cardH: { fontSize: 11.5, fontWeight: 900, letterSpacing: ".14em", color: "#f2cb6b", marginBottom: 8 },
  help: { fontSize: 12.5, color: "#c3cbe0", lineHeight: 1.6, margin: "6px 0" },
  giftRow: { display: "flex", justifyContent: "space-around", alignItems: "flex-end", minHeight: 100, margin: "12px 0 22px" },
  slot: { width: 56, height: 62, borderRadius: 14, border: "1.5px dashed rgba(255,255,255,.22)", display: "grid", placeItems: "center", color: "rgba(255,255,255,.35)", fontWeight: 900, fontSize: 18, lineHeight: 1 },
  list: { maxHeight: 340, overflowY: "auto", display: "grid", gap: 6, margin: "4px 0 12px", paddingRight: 2 },
  matchRow: { display: "flex", alignItems: "center", gap: 7, padding: "10px 9px", borderRadius: 14, border: LINE, background: "rgba(255,255,255,.04)", color: "#eef2fb", textAlign: "left" },
  matchOn: { background: "rgba(242,203,107,.12)", border: "1px solid rgba(242,203,107,.6)", boxShadow: "0 0 16px rgba(242,203,107,.15)" },
  mName: { flex: 1, minWidth: 0, fontSize: 12.5, fontWeight: 800, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  mMeta: { fontSize: 10, color: "#9aa6c6", flexShrink: 0, fontWeight: 700 },
  check: { width: 24, height: 24, borderRadius: 8, border: "1.5px solid rgba(255,255,255,.25)", display: "grid", placeItems: "center", fontSize: 14, fontWeight: 900, flexShrink: 0, background: "rgba(255,255,255,.04)", color: "#2a1700" },
  checkOn: { background: GOLD, border: "1.5px solid rgba(255,240,200,.9)" },
  goldBtn: { border: "1px solid rgba(255,240,200,.85)", borderRadius: 16, padding: "13px 14px", fontWeight: 900, letterSpacing: ".06em", fontSize: 14, color: "#2a1700", background: GOLD, boxShadow: "0 10px 26px rgba(217,154,43,.35), inset 0 1px 0 rgba(255,255,255,.6)" },
  goldSm: { border: "1px solid rgba(255,240,200,.85)", borderRadius: 12, padding: "8px 11px", fontWeight: 900, fontSize: 12, color: "#2a1700", background: GOLD, boxShadow: "0 6px 16px rgba(217,154,43,.3)" },
  ghost: { border: "1px solid rgba(255,255,255,.22)", background: "rgba(255,255,255,.07)", color: "#fff", borderRadius: 14, padding: "10px 13px", fontWeight: 900, fontSize: 12.5, backdropFilter: "blur(6px)" },
  chipBtn: { border: LINE, background: "rgba(255,255,255,.06)", color: "#e8edf9", borderRadius: 12, padding: "7px 11px", fontWeight: 800, fontSize: 12 },
  linkBtn: { border: 0, background: "none", color: "#7fb2ff", fontWeight: 900, fontSize: 11, padding: 0, marginLeft: 4 },
  err: { marginTop: 8, fontSize: 12.5, color: "#ffb3b5", background: "rgba(200,29,44,.14)", border: "1px solid rgba(255,116,120,.45)", borderRadius: 12, padding: "8px 10px", fontWeight: 700 },
  warn: { fontSize: 12, color: "#f6e2ae", background: "rgba(242,203,107,.10)", border: "1px solid rgba(242,203,107,.35)", borderRadius: 12, padding: "7px 9px", marginTop: 6, fontWeight: 700 },
  giftGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, margin: "10px 0 14px" },
  recv: { display: "flex", flexDirection: "column", alignItems: "center", gap: 5, padding: "14px 6px 10px", borderRadius: 16, background: "rgba(255,255,255,.04)", border: LINE, textAlign: "center" },
  recvRefuse: { background: "rgba(200,29,44,.14)", border: "1px solid rgba(255,116,120,.55)" },
  recvName: { fontSize: 11.5, fontWeight: 900, color: "#eef2fb", lineHeight: 1.25 },
  giftLine: { display: "flex", alignItems: "center", gap: 6, padding: "5px 7px", borderRadius: 12, border: LINE, marginBottom: 6, transition: "background .9s" },
  otherRow: { width: "100%", display: "flex", alignItems: "center", gap: 6, padding: "10px 4px", background: "none", border: 0, borderTop: "1px solid rgba(255,255,255,.07)", color: "#e8edf9", fontSize: 12.5 },
  midChip: { fontSize: 12, fontWeight: 900, borderRadius: 10, border: "1px solid rgba(255,255,255,.16)", padding: "3px 8px", flexShrink: 0, minWidth: 54, textAlign: "center" },
  adminRow: { padding: "10px 2px", borderTop: "1px solid rgba(255,255,255,.07)", fontSize: 12.5 },
  pill: { fontSize: 10.5, fontWeight: 800, border: "1px solid rgba(255,255,255,.14)", borderRadius: 999, padding: "1px 7px", whiteSpace: "nowrap" },
  lab: { display: "grid", gap: 4, fontSize: 12, fontWeight: 800, color: "#dfe6f6", marginBottom: 8 },
  inp: { background: "rgba(255,255,255,.06)", color: "#fff", border: "1px solid rgba(255,255,255,.2)", borderRadius: 10, padding: "8px 8px", fontSize: 13, colorScheme: "dark" },
  log: { maxHeight: 170, overflowY: "auto", display: "grid", gap: 3, fontSize: 11, color: "#c3cbe0" },
  tlRow: { display: "flex", alignItems: "center", gap: 8, padding: "8px 9px", borderRadius: 14, background: "rgba(255,255,255,.035)", border: LINE, transition: "background .8s, border-color .8s" },
  tlGood: { background: "rgba(242,203,107,.08)", border: "1px solid rgba(242,203,107,.35)" },
  tlGold: { background: "rgba(242,203,107,.14)", border: "1px solid rgba(255,226,150,.7)", boxShadow: "0 0 18px rgba(242,203,107,.18)" },
  tlPoison: { background: "rgba(40,255,110,.06)", border: "1px solid rgba(98,255,140,.35)" },
  tlMatch: { fontSize: 12, fontWeight: 800, color: "#eef2fb", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 },
  tlChip: { fontSize: 11, fontWeight: 900, color: "#d4dcf2", background: "rgba(255,255,255,.07)", border: "1px solid rgba(255,255,255,.14)", borderRadius: 999, padding: "3px 8px", whiteSpace: "nowrap" },
  tlChipGood: { color: "#2a1700", background: GOLD, border: "1px solid rgba(255,244,214,.9)" },
  tlChipPoison: { color: "#7dff9a", background: "#08110b", border: "1px solid rgba(125,255,154,.6)" },
  sceneWrap: { position: "fixed", inset: 0, zIndex: 9000, background: "radial-gradient(120% 80% at 50% 30%, rgba(14,22,52,.97), rgba(3,6,16,.985))", display: "flex", alignItems: "center", padding: "max(10px, env(safe-area-inset-top)) 10px max(10px, env(safe-area-inset-bottom))" },
  sceneHud: { position: "absolute", left: 12, right: 12, top: 14, bottom: 72, display: "flex", flexDirection: "column", gap: 8, pointerEvents: "none" },
  sceneHud3: { position: "absolute", left: 10, right: 10, top: 12, bottom: 14, display: "flex", flexDirection: "column", gap: 8, pointerEvents: "none", zIndex: 3 },
  sceneBtns: { display: "flex", gap: 8, justifyContent: "center", marginTop: 12, flexWrap: "wrap" },
  sceneLabel: { alignSelf: "center", fontSize: 9.5, fontWeight: 900, letterSpacing: ".18em", color: "#f2cb6b", background: "rgba(8,12,28,.7)", border: "1px solid rgba(242,203,107,.45)", padding: "4px 11px", borderRadius: 999, backdropFilter: "blur(6px)" },
};
export { basePoints, isSettled };
