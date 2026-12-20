import { useEffect, useRef, useState } from "react";
import { audioCtx, playSnd, unlockAudio } from "./xmasAudio";

// ══════════════════════════════════════════════════════════════════
// 🎬 SCENA NUMERELOR ARTISTICE — motorul de animație (Războiul Sărbătorilor).
// Un număr = ~30 s pe muzica lui. Tot ce e efect se desenează din cod:
// lumini, lasere, fum, flăcări, zăpadă, confetti, artificii, public, luna, sania-siluetă.
// Personajul „dansează": pozele lui se schimbă pe beat (beat detectat din muzică;
// fără muzică, beat simulat). Coregrafia fiecărui personaj e în showChoreo.js.
// ══════════════════════════════════════════════════════════════════
export const NUMBER_DUR = 30;
const TAU = Math.PI * 2;
const STARS = (() => { let z = 7; const r = () => (z = (z * 16807) % 2147483647) / 2147483647; return Array.from({ length: 70 }, () => [r(), r()]); })();
const rnd = (a, b) => a + Math.random() * (b - a);

function blobSprite(color) {
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, color.replace("A", "0.55")); gr.addColorStop(0.45, color.replace("A", "0.22")); gr.addColorStop(1, color.replace("A", "0"));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return c;
}

// ── Sania lui Moș Crăciun, siluetă (până vine poza lui Lu) ──
function drawReindeer(g, x, y, s, ph) {
  g.save(); g.translate(x, y); g.scale(s, s);
  g.beginPath(); g.ellipse(0, 0, 20, 7, -0.12, 0, TAU); g.fill();
  g.beginPath(); g.moveTo(14, -3); g.quadraticCurveTo(22, -12, 25, -17); g.lineTo(29, -15); g.quadraticCurveTo(24, -8, 19, 2); g.fill();
  g.beginPath(); g.ellipse(29, -17, 5.5, 3, -0.3, 0, TAU); g.fill();
  g.lineWidth = 1.6; g.lineCap = "round";
  g.beginPath(); g.moveTo(27, -19); g.lineTo(24, -28); g.moveTo(25.5, -23.5); g.lineTo(21, -25); g.moveTo(24.8, -26); g.lineTo(27, -31);
  g.moveTo(29, -19); g.lineTo(30, -28); g.moveTo(29.6, -24); g.lineTo(33, -26); g.stroke();
  g.lineWidth = 2.6; const a = Math.sin(ph) * 0.5;
  const leg = (lx, ang) => { g.beginPath(); g.moveTo(lx, 3); g.lineTo(lx + Math.cos(ang) * 14, 3 + Math.sin(ang) * 14); g.stroke(); };
  leg(12, 0.35 - a); leg(9, 0.6 - a); leg(-12, 2.6 + a); leg(-15, 2.85 + a);
  g.beginPath(); g.moveTo(-19, -2); g.lineTo(-25, -6); g.stroke();
  g.restore();
}
function drawSleigh(g, x, y, s, ph) {
  g.save(); g.translate(x, y); g.scale(s, s);
  for (let i = 0; i < 4; i++) drawReindeer(g, -70 - i * 46 + (i % 2) * 6, -10 - i * 7 + Math.sin(ph + i) * 2, 0.9, ph + i * 0.9);
  g.lineWidth = 1; g.beginPath(); g.moveTo(-60, -4); g.lineTo(-200, -32); g.stroke();
  g.beginPath(); g.moveTo(-58, 0); g.quadraticCurveTo(-20, 4, 10, 4); g.lineTo(40, 4); g.quadraticCurveTo(52, 2, 50, -10); g.lineTo(46, -10); g.quadraticCurveTo(46, 0, 38, 0); g.lineTo(-52, -2); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(-40, -4); g.lineTo(-48, -22); g.quadraticCurveTo(-50, -30, -42, -28); g.lineTo(-30, -18); g.lineTo(28, -18); g.quadraticCurveTo(44, -40, 40, -18); g.lineTo(38, -4); g.closePath(); g.fill();
  g.beginPath(); g.ellipse(4, -26, 10, 12, 0, 0, TAU); g.fill();
  g.beginPath(); g.arc(4, -42, 6, 0, TAU); g.fill();
  g.beginPath(); g.moveTo(-2, -45); g.quadraticCurveTo(8, -60, 18, -50); g.lineTo(9, -44); g.fill(); g.beginPath(); g.arc(18, -50, 3, 0, TAU); g.fill();
  g.lineWidth = 3; g.beginPath(); g.moveTo(-2, -32); g.lineTo(-18, -38 + Math.sin(ph * 2) * 3); g.stroke();
  g.beginPath(); g.ellipse(26, -26, 12, 10, 0.3, 0, TAU); g.fill();
  g.restore();
}
function drawGift(g, gf) {
  g.save(); g.translate(gf.x, gf.y); g.rotate(gf.r); const w = gf.s, h = gf.s * 0.85;
  const gr = g.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2); gr.addColorStop(0, gf.c[0]); gr.addColorStop(1, gf.c[1]);
  g.fillStyle = gr; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, w * 0.08); g.fill();
  g.fillStyle = "rgba(255,255,255,.25)"; g.fillRect(-w / 2 + 3, -h / 2 + 3, w * 0.35, h * 0.18);
  g.fillStyle = gf.c[2]; g.fillRect(-w * 0.08, -h / 2, w * 0.16, h); g.fillRect(-w / 2, -h * 0.08, w, h * 0.16);
  g.beginPath(); g.ellipse(-w * 0.16, -h / 2 - w * 0.08, w * 0.17, w * 0.1, -0.5, 0, TAU); g.ellipse(w * 0.16, -h / 2 - w * 0.08, w * 0.17, w * 0.1, 0.5, 0, TAU); g.fill();
  g.restore();
}
function drawMic(g, x, y, r, s) {
  g.save(); g.translate(x, y); g.rotate(r); g.scale(s, s);
  const b = g.createLinearGradient(-6, 0, 6, 0); b.addColorStop(0, "#222"); b.addColorStop(0.5, "#666"); b.addColorStop(1, "#111");
  g.fillStyle = b; g.beginPath(); g.moveTo(-6, 0); g.lineTo(6, 0); g.lineTo(4, 46); g.lineTo(-4, 46); g.closePath(); g.fill();
  const h = g.createRadialGradient(-4, -12, 2, 0, -10, 13); h.addColorStop(0, "#eee"); h.addColorStop(1, "#555");
  g.fillStyle = h; g.beginPath(); g.arc(0, -10, 12, 0, TAU); g.fill();
  g.strokeStyle = "rgba(0,0,0,.35)"; g.lineWidth = 0.8; for (let k = -8; k <= 8; k += 4) { g.beginPath(); g.moveTo(k, -21); g.lineTo(k, 1); g.stroke(); g.beginPath(); g.moveTo(-11, -10 + k); g.lineTo(11, -10 + k); g.stroke(); }
  g.restore();
}

// ── Aplauze sintetizate (până vine un sunet de aplauze cu drept de folosire) ──
function synthApplause(vol = 0.5, dur = 3.2) {
  const ctx = audioCtx(); if (!ctx) return;
  const n = ctx.sampleRate * 0.05, buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (n * 0.12));
  const out = ctx.createGain(); out.gain.value = vol; out.connect(ctx.destination);
  const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 1800; bp.Q.value = 0.7; bp.connect(out);
  const t0 = ctx.currentTime;
  for (let k = 0; k < 220; k++) {
    const t = t0 + Math.pow(Math.random(), 0.8) * dur; const s = ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = rnd(0.7, 1.4);
    const g = ctx.createGain(); const env = Math.min(1, (t - t0) / 0.3) * Math.max(0, 1 - (t - t0) / dur); g.gain.value = env * rnd(0.3, 1);
    s.connect(g).connect(bp); s.start(t);
  }
  const nb = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate), nd = nb.getChannelData(0); let last = 0;
  for (let i = 0; i < nd.length; i++) { last = last * 0.97 + (Math.random() * 2 - 1) * 0.03; nd[i] = last * 6; }
  const roar = ctx.createBufferSource(); roar.buffer = nb; const rg = ctx.createGain(); rg.gain.setValueAtTime(0, t0); rg.gain.linearRampToValueAtTime(0.5, t0 + 0.4); rg.gain.linearRampToValueAtTime(0, t0 + dur);
  roar.connect(rg).connect(out); roar.start(t0);
}

// Un singur element audio pentru toate numerele: pornit o dată dintr-o atingere (iPhone),
// apoi refolosit, cu analizorul de beat legat permanent.
let SHOW_AUDIO = null;
function showAudio() {
  if (SHOW_AUDIO) return SHOW_AUDIO;
  const ctx = audioCtx(); const el = new Audio(); el.preload = "auto"; let an = null;
  try { if (ctx) { const src = ctx.createMediaElementSource(el); an = ctx.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = 0.5; const gn = ctx.createGain(); gn.gain.value = 0.7; src.connect(an); an.connect(gn).connect(ctx.destination); } } catch { an = null; }
  SHOW_AUDIO = { el, an, freq: an ? new Uint8Array(an.frequencyBinCount) : null, primed: null };
  return SHOW_AUDIO;
}
// De apelat DIN atingerea care pornește numerele (butonul).
export function primeShowAudio(src) { unlockAudio(); const a = showAudio(); if (src) { a.el.src = src; a.primed = src; } a.el.volume = 1; a.el.play().catch(() => {}); return a; }
export function stopShowAudio() { if (SHOW_AUDIO) try { SHOW_AUDIO.el.pause(); } catch { /* gata */ } }

export default function ShowStage({ choreo, performer, hostName, hostImg, introLine, lines = [], music, soundOn = true, assets = {}, troupe = [], onEnd, onSkip, onClose, counter, autoStart = true }) {
  const rootRef = useRef(null), camRef = useRef(null), backRef = useRef(null), frontRef = useRef(null), figRef = useRef(null), poseRefs = useRef([]);
  const troupeRefs = useRef([]), troupePoseRefs = useRef([]), podiumRef = useRef(null);
  const flashRef = useRef(null), spotRef = useRef(null), beamsRef = useRef(null), screensRef = useRef(null), treeRef = useRef(null), shadowRef = useRef(null);
  const S = useRef(null);
  const [ui, setUi] = useState({ title: true, host: false, bubble: null, big: null, applause: false, tree: false, screens: false, curtain: false, risers: false, no: null, vip: null, rope: null, led: null, marquee: null, pip: null, tally: null, glint: null, target: null, sign: null });
  const [started, setStarted] = useState(autoStart);
  const theme = choreo.theme;
  const poses = performer.poses;

  useEffect(() => {
    if (!started) return undefined;
    const root = rootRef.current, back = backRef.current, front = frontRef.current;
    const bg = back.getContext("2d"), fg = front.getContext("2d");
    let W = 0, H = 0, dpr = Math.min(1.75, window.devicePixelRatio || 1);
    const resize = () => { const r = root.getBoundingClientRect(); W = r.width; H = r.height; [back, front].forEach((c) => { c.width = W * dpr; c.height = H * dpr; }); };
    resize(); const ro = new ResizeObserver(resize); ro.observe(root);
    const smokeSpr = blobSprite(theme.smoke || "rgba(200,205,220,A)");
    let sleighImg = null; if (assets.sleigh) { sleighImg = new Image(); sleighImg.src = assets.sleigh; }
    const propImg = {}; Object.entries(assets.props || {}).forEach(([k, src]) => { const im = new Image(); im.src = src; propImg[k] = im; });
    const world = choreo.world || null;
    const hasSleigh = () => sleighImg && sleighImg.complete && sleighImg.naturalWidth > 0;
    const st = {
      t0: performance.now(), last: performance.now(), ev: [], evI: 0, ended: false,
      bass: 0, avg: 0.2, pulse: 0, beats: 0, lastBeat: 0, synthetic: true, analyser: null, freq: null,
      smoke: { on: false, rate: 0, front: false }, lasers: { on: false, color: theme.laser || "#3BFF6A", n: 7, mode: "fan", y: 0.36 },
      snow: false, stars: false, moon: false, moonA: 0, crowd: { on: true, hands: 0.2 }, aurora: false, beams: false, shake: 0, gifts: false, zoom: 0,
      P: { smoke: [], flame: [], conf: [], snow: [], fw: [], gift: [], dust: [], mic: null, loot: [], spark: [], money: [], notes: [] }, focus: null, mirror: !!choreo.mirror, geo: {}, noteSpec: null, rainUntil: 0,
      sleigh: null, dive: null, comet: null, poseMode: "fixed", pose: 0, lastPose: 0, pop: 0, tilt: 1, flip: 1, enter: null, silhouette: false, figVisible: false,
      flash: 0, spot: 0.0, dark: 0.55,
      place: { b: 0, s: 1, x: 0.5 }, placeT: { b: 0, s: 1, x: 0.5 }, podiumOn: false,
      troupe: { mode: "sync", freeze: 0, pose: 0, last: 0, hop: [], D: troupe.map((d) => ({ x: d.x, b: d.b ?? 0.07, h: d.h ?? 0.32, op: 0, vis: false, from: null, to: { x: d.x, b: d.b ?? 0.07, h: d.h ?? 0.32, op: 0 }, t0: 0, dur: 0, exiting: false, fx: null, pose: 0 })) },
      exit: null, cam: 0, t: 0,
    };
    S.current = st;
    const show = (p) => setUi((u) => ({ ...u, ...p }));
    // ── muzica + analiză beat ──
    let el = null;
    if (music && soundOn) {
      const a = showAudio(); el = a.el;
      if (a.primed !== music) { el.src = music; } else { try { el.currentTime = 0; } catch { /* gata */ } }
      a.primed = null; el.volume = 1; el.play().catch(() => {});
      st.analyser = a.an; st.freq = a.freq;
    }
    const sfx = (n, v = 0.6) => playSnd(n, soundOn, v);
    const setOne = (i, P) => { const d = troupe[i]; const k = P % d.poses.length; (troupePoseRefs.current[i] || []).forEach((im, j) => { if (im) im.style.opacity = j === k ? 1 : 0; }); };
    const setTroupePoses = (fn) => troupe.forEach((d, i) => { if (d.still) return; const k = Math.min(d.poses.length - 1, fn(i, d)); (troupePoseRefs.current[i] || []).forEach((im, j) => { if (im) im.style.opacity = j === k ? 1 : 0; }); });
    // Punct pe scenă (pixeli, înainte de cameră): [x, y] | { fig, fx, fy } | { actor, fx, fy }.
    const ptPx = (spec) => {
      if (Array.isArray(spec)) return { x: spec[0] * W, y: spec[1] * H };
      if (spec.actor) {
        const i = troupe.findIndex((d) => d.id === spec.actor); if (i < 0) return { x: W / 2, y: H / 2 };
        const d = troupe[i], D = st.troupe.D[i], asp = d.aspect ? d.aspect.split("/").map(Number).reduce((a, b) => a / b) : 720 / 1080;
        const bh = D.h * H, bw = bh * asp, fl = D.flip ?? (d.flip ? -1 : 1);
        return { x: D.x * W + (spec.fx - 0.5) * bw * fl, y: H * (1 - D.b) - (1 - spec.fy) * bh };
      }
      const g = st.geo.fig || { tx: 0, ty: 0, sc: 1, rot: 0, flip: 1 }, h0 = H * 0.58, w0 = h0 * 720 / 1080, r = (g.rot * g.flip * Math.PI) / 180;
      const dx0 = (spec.fx - 0.5) * w0, dy0 = -(1 - spec.fy) * h0;
      const dx1 = dx0 * Math.cos(r) - dy0 * Math.sin(r), dy1 = dx0 * Math.sin(r) + dy0 * Math.cos(r);
      return { x: W / 2 + g.tx + dx1 * g.sc * g.flip, y: H * 0.86 + g.ty + dy1 * g.sc };
    };
    const ptOf = (spec) => { const q = ptPx(spec); return [q.x / W, q.y / H]; };
    const LEI = [["#E9C64B", "#8A6A10", "50"], ["#5B8BD1", "#1E3D73", "100"], ["#D98A4E", "#7A4014", "200"], ["#D9607A", "#7A1A2E", "10"]];
    const banknote = (x, y, vx, vy) => { const c = LEI[Math.floor(rnd(0, 4))], k = H / 800; return { x, y, vx, vy, r: rnd(0, TAU), vr: rnd(-0.12, 0.12), ph: rnd(0, TAU), w: 40 * k, h: 19 * k, c }; };
    // ── API pentru coregrafie ──
    const api = {
      W: () => W, H: () => H,
      smoke(on, rate = 1.5, frontToo = false) { st.smoke = { on, rate, front: frontToo }; },
      lasers(on, o = {}) { st.lasers = { ...st.lasers, on, ...o }; },
      snow(on) { st.snow = on; }, stars(on) { st.stars = on; }, moon(on) { st.moon = on; }, beams(on) { st.beams = on; },
      crowd(hands) { st.crowd.hands = hands; }, shake(v) { st.shake = v; }, gifts(on) { st.gifts = on; }, dark(v) { st.dark = v; }, spot(v) { st.spot = v; },
      flash(v = 1) { st.flash = Math.max(st.flash, v); },
      flames(n = 1) { for (let k = 0; k < n; k++) [0.1, 0.9].forEach((fx) => st.P.flame.push({ x: fx, born: performance.now() + k * 180, life: 900 })); sfx("pg_boom", 0.35); },
      confetti(n = 120, cols = theme.confetti) { for (let i = 0; i < n; i++) st.P.conf.push({ x: rnd(0, W), y: rnd(-H * 0.6, -10), vx: rnd(-0.6, 0.6), vy: rnd(1.2, 2.8), r: rnd(0, TAU), vr: rnd(-0.15, 0.15), w: rnd(5, 9), h: rnd(8, 14), c: cols[i % cols.length] }); },
      fireworks(n = 4) { for (let i = 0; i < n; i++) setTimeout(() => { const x = rnd(W * 0.15, W * 0.85), y = rnd(H * 0.08, H * 0.32), hue = rnd(0, 360); for (let k = 0; k < 70; k++) { const a = (k / 70) * TAU, v = rnd(1.4, 3.6); st.P.fw.push({ x, y, px: x, py: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(55, 85), age: 0, hue: hue + rnd(-20, 20) }); } sfx("pg_pow", 0.35); }, i * 420); },
      sleigh(dur = 4.2) { st.sleigh = { t0: performance.now(), dur: dur * 1000 }; sfx("sfx_bells", 0.6); },
      comet(dur = 1.1) { st.comet = { t0: performance.now(), dur: dur * 1000 }; sfx("sfx_whoosh", 0.6); },
      dive(dur = 1.2) { if (hasSleigh()) { st.dive = { t0: performance.now(), dur: dur * 1000 }; sfx("sfx_whoosh", 0.7); } else api.comet(dur); },
      micDrop() { st.P.mic = { x: W * 0.56, y: H * 0.42, vy: 0, r: 0.3, vr: 0.04, s: 1.1 * (H / 800), landed: false }; },
      performer({ enter, exit, silhouette, mode, pose, visible, wx, flip }) {
        if (wx !== undefined) st.wx = wx;
        if (visible !== undefined) st.figVisible = visible;
        if (enter) { st.enter = { type: enter, t0: performance.now() }; st.figVisible = true; st.exit = null; }
        if (exit) { st.exit = { t0: performance.now() }; sfx("sfx_whoosh", 0.6); }
        if (silhouette !== undefined) st.silhouette = silhouette;
        if (mode) st.poseMode = mode;
        if (pose !== undefined) { st.pose = poseIndex(pose); st.pop = 1; }
        if (flip !== undefined) st.flip = flip;
      },
      say(text, who) { show({ bubble: text ? { text, who: who || performer.name, k: Math.random() } : null }); },
      host(on, text) { show({ host: on, bubble: on && text ? { text, who: hostName, k: Math.random(), host: true } : null }); },
      title(on) { show({ title: on }); }, big(text) { show({ big: text ? { text, k: Math.random() } : null }); },
      applause(on, sign = true) { if (sign) show({ applause: on }); if (on && soundOn) synthApplause(0.45); },
      tree(on) { show({ tree: on }); }, screens(on) { show({ screens: on }); }, curtain(on) { show({ curtain: on }); }, risers(on) { show({ risers: on }); },
      place(b = 0, sc = 1, instant = false, x = 0.5) { st.placeT = { b, s: sc, x }; if (instant) st.place = { b, s: sc, x }; },
      // Tăietură de cameră, ca la TV: „mos" = Moșul în prim-plan; „trupa" = el pe podium.
      shot(name) {
        if (name === "trupa") { st.place = { b: 0.22, s: 0.6, x: 0.5 }; st.placeT = { ...st.place }; }
        else { st.place = { b: 0, s: 1, x: 0.5 }; st.placeT = { ...st.place }; }
        st.flash = Math.max(st.flash, 0.3);
      },
      // ── Trupa de dansatori: fiecare are poziție proprie și se mișcă pe scenă ──
      // sel = id, grupă („ren"), listă de id-uri sau „all". o = { x (număr sau listă), b, h, dur, enter, exit, stagger }
      dancer(sel, o = {}) {
        const now = performance.now();
        const ids = troupe.map((d, i) => [d, i]).filter(([d]) => sel === "all" || d.id === sel || d.group === sel || (Array.isArray(sel) && sel.includes(d.id))).map(([, i]) => i);
        ids.forEach((i, k) => {
          const D = st.troupe.D[i], d = troupe[i];
          const pick = (v, cur) => (Array.isArray(v) ? v[k] : v ?? cur);
          const to = { x: pick(o.x, D.to.x ?? d.x), b: pick(o.b, D.to.b), h: pick(o.h, D.to.h), op: o.hide ? 0 : 1 };
          let from = { x: D.x, b: D.b, h: D.h, op: D.op };
          if (o.enter === "slideL") from = { ...to, x: -0.3, op: 1 };
          if (o.enter === "slideR") from = { ...to, x: 1.3, op: 1 };
          if (o.enter === "lift") from = { ...to, b: to.b - 0.45, op: 1 };
          if (o.exit === "lift") { to.b = D.b - 0.45; to.op = 1; }
          if (o.exit === "slideL") to.x = -0.35; if (o.exit === "slideR") to.x = 1.35;
          if (o.enter) D.fx = null;
          if (o.flip !== undefined) D.flip = o.flip; if (o.flipBeat !== undefined) { D.flipBeat = o.flipBeat; if (!o.flipBeat && o.flip === undefined) D.flip = d.flip ? -1 : 1; }
          Object.assign(D, { from, to, t0: now + (o.stagger || 0) * k * 1000, dur: (o.dur ?? 0.9) * 1000, vis: true, exiting: !!(o.exit || o.hide) });
        });
      },
      troupeMode(mode, k = 0) { st.troupe.mode = mode; st.troupe.freeze = k; if (mode === "freeze") setTroupePoses(() => k); },
      podium(on) { st.podiumOn = on; },
      marquee(text) { show({ marquee: text || null }); },
      ding(vol = 0.5) {
        const ctx = audioCtx(); if (!ctx || !soundOn) return; const t0 = ctx.currentTime; const out = ctx.createGain(); out.gain.value = vol; out.connect(ctx.destination);
        [[660, 1, 2.2], [1320, 0.5, 1.4], [1822, 0.35, 1.1], [3564, 0.15, 0.6]].forEach(([f, a, d]) => { const o = ctx.createOscillator(); o.frequency.value = f; const g = ctx.createGain(); g.gain.setValueAtTime(a, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + d); o.connect(g).connect(out); o.start(t0); o.stop(t0 + d); });
      },
      pip(src, label) { show({ pip: src ? { src, label, k: Math.random() } : null }); },
      dance(names) { const d = [].concat(names).map((n) => performer.names.indexOf(n)).filter((i) => i >= 0); if (d.length) danceSet = d; },
      crowdOn(on) { st.crowd.on = on; }, aurora(on) { st.aurora = on; },
      vip(on, deck = 0.3) { show({ vip: on ? { deck } : null }); }, rope(r) { show({ rope: r || null }); }, led(text) { show({ led: text }); },
      // Pune o poză anume unui actor (după nume sau index).
      pose(id, which) { troupe.forEach((d, i) => { if (d.id !== id) return; const k = typeof which === "number" ? which : Math.max(0, (d.names || []).indexOf(which)); st.troupe.D[i].pose = k; (troupePoseRefs.current[i] || []).forEach((im, j) => { if (im) im.style.opacity = j === k ? 1 : 0; }); }); },
      // Reacție de mișcare pentru un actor: shake, wobble, shrink, spin, hop, pop, tiptoe, sink.
      fx(id, type, dur = 1) { troupe.forEach((d, i) => { if (d.id === id) st.troupe.D[i].fx = { type, t0: performance.now(), dur: dur * 1000 }; }); },
      no(x = 0.6, y = 0.42, size = 76) {
        show({ no: { x, y, size, k: Math.random() } }); st.flash = Math.max(st.flash, 0.06);
        if (assets.noSound && soundOn) { try { const a = new Audio(assets.noSound); a.volume = 0.95; a.play().catch(() => {}); } catch { /* fără sunet */ } } else sfx("sfx_stampila_obraznic", 0.8);
      },
      puff(x = 0.5) { for (let k = 0; k < 9; k++) st.P.smoke.push({ x: W * x + rnd(-50, 50), y: H * rnd(0.8, 0.9), vx: rnd(-0.6, 0.6), vy: -rnd(0.3, 0.9), s: rnd(90, 170), vs: rnd(1, 2), a: 0, life: rnd(90, 150), age: 30, front: k % 2 === 0 }); sfx("sfx_whoosh", 0.45); },
      // Obiect șutit: zboară (imagine din assets.props) de la from [x, y] la to [x, y], în fracții de ecran.
      loot(key, from, to, o = {}) { const [ax, ay] = ptOf(from), [bx, by] = ptOf(to); st.P.loot.push({ key, x0: ax, y0: ay, x1: bx, y1: by, t0: performance.now() + (o.delay || 0) * 1000, dur: (o.dur ?? 0.6) * 1000, h: o.h ?? 0.06, arc: o.arc ?? 0.12, spin: o.spin ?? 1, hold: (o.hold ?? 0.3) * 1000 }); },
      // Contorul de pradă: { label, items: [{ src } sau { emoji }], got }.
      tally(t) { show({ tally: t ? { ...t, k: 0 } : null }); },
      tallyGot(n) { setUi((u) => (u.tally ? { ...u, tally: { ...u.tally, got: n, k: Math.random() } } : u)); },
      // Zoom pe un punct din poza personajului (fx, fy = fracții din imaginea 720×1080). focus(null) = revine.
      focus(fx, fy, z = 4, dur = 0.8) { api.cam(fx == null ? null : { fig: 1, fx, fy }, z, dur); },
      // Camera ca la TV: spec = [x, y] (fracții de ecran) | { fig: 1, fx, fy } | { actor: id, fx, fy }. dur 0 = tăietură.
      cam(spec, z = 1.8, dur = 0, cy = 0.45) {
        if (spec == null) { if (st.focus && dur > 0) st.focus.out = performance.now(), st.focus.dur = dur * 1000; else st.focus = null; return; }
        st.focus = { spec, z, cy, t0: performance.now(), dur: Math.max(1, dur * 1000) };
      },
      mirror(on) { st.mirror = on; if (!on) st.flip = 1; },
      // Note muzicale care ies din microfon, pe ritm. spec ca la cam.
      notes(on, spec) { st.noteSpec = on ? spec : null; },
      // Ploaie de bani: n bancnote aruncate din spec, apoi plouă de sus „rain" secunde.
      money(n = 40, spec = [0.5, 0.5], rain = 0) {
        const [fx, fy] = ptOf(spec); const k = H / 800;
        for (let i = 0; i < n; i++) st.P.money.push(banknote(fx * W, fy * H, rnd(-5, 5) * k, rnd(-15, -7) * k));
        st.rainUntil = performance.now() + rain * 1000;
      },
      sign(text, sub) { show({ sign: text ? { text, sub } : null }); },
      pt: (spec) => ptOf(spec),
      glint(x, y, label) { show({ glint: x == null ? null : { x, y, label, k: Math.random() } }); },
      target(t) { show({ target: t || null }); },
      clearFx() { st.P.money.length = 0; st.P.notes.length = 0; st.rainUntil = 0; st.P.conf.length = 0; st.P.fw.length = 0; st.P.spark.length = 0; st.P.dust.length = 0; },
      sfx,
    };
    const poseIndex = (pose) => {
      if (typeof pose === "number") return pose;
      for (const n of [].concat(pose, "victorie", "neutru")) { const i = performer.names.indexOf(n); if (i >= 0) return i; }
      return 0;
    };
    let danceSet = (() => { const d = (choreo.dance || []).map((n) => performer.names.indexOf(n)).filter((i) => i >= 0); return d.length ? d : performer.dance?.length ? performer.dance : poses.map((_, i) => i); })();
    // ── coregrafia ──
    const evs = []; const at = (t, fn) => evs.push([t, fn]);
    choreo.script(at, api, { lines, introLine, hostName, performer, pose: (n) => performer.poses[performer.names.indexOf(n)] });
    st.ev = evs.sort((a, b) => a[0] - b[0]);

    let raf = 0;
    const frame = (now) => {
      const dt = Math.min(50, now - st.last) / 16.67; st.last = now;
      const t = el && !el.paused && el.currentTime > 0 ? el.currentTime : (now - st.t0) / 1000;
      st.t = t;
      if (world) {
        const c = world.camera(t); st.camZ = st.camZ ?? 1; st.camZ += ((c.z ?? 1) - st.camZ) * Math.min(1, 0.06 * dt);
        const sw = W / (H * st.camZ), tgt = Math.max(0, Math.min(world.width - sw, c.x - sw * (world.lead ?? 0.42)));
        st.cam += (tgt - st.cam) * Math.min(1, (c.snap ? 0.3 : 0.075) * dt);
      }
      while (st.evI < st.ev.length && st.ev[st.evI][0] <= t) { try { st.ev[st.evI][1](); } catch { /* continuă */ } st.evI++; }
      if (!st.ended && (t >= (choreo.dur || NUMBER_DUR) || (el && el.ended))) { st.ended = true; if (el) { const fade = setInterval(() => { if (el.volume > 0.08) el.volume -= 0.08; else { el.pause(); clearInterval(fade); } }, 60); } onEnd && onEnd(); }
      // beat
      let e = 0;
      if (st.analyser) { st.analyser.getByteFrequencyData(st.freq); e = (st.freq[1] + st.freq[2] + st.freq[3] + st.freq[4]) / (4 * 255); if (e > 0.05) st.synthetic = false; }
      if (st.synthetic) { const bpm = choreo.bpm || 96, ph = ((now - st.t0) / 60000) * bpm; e = Math.pow(Math.max(0, Math.cos((ph % 1) * TAU)), 6) * 0.9; }
      st.avg = st.avg * 0.96 + e * 0.04; st.bass = st.bass * 0.6 + e * 0.4;
      if (e > Math.max(0.3, st.avg * 1.18) && now - st.lastBeat > 300) { st.lastBeat = now; st.beats++; st.pulse = 1; onBeat(now); }
      st.pulse *= Math.pow(0.86, dt); st.flash *= Math.pow(0.8, dt); st.pop *= Math.pow(0.78, dt);
      drawBack(now, dt); drawFront(now, dt); dom(now);
      raf = requestAnimationFrame(frame);
    };
    const onBeat = (now) => {
      if (st.poseMode === "beat" && st.figVisible && !st.silhouette && now - st.lastPose > (choreo.poseGap || 560) && poses.length > 1) {
        const dance = danceSet;
        let n = dance[Math.floor(Math.random() * dance.length)]; if (n === st.pose && dance.length > 1) n = dance[(dance.indexOf(n) + 1) % dance.length];
        st.pose = n; st.lastPose = now; st.pop = 1; st.tilt = -st.tilt; if (st.mirror) st.flip = Math.random() < 0.5 ? -1 : 1;
      } else if (st.figVisible) { st.pop = Math.max(st.pop, 0.45); }
      if (st.noteSpec && st.figVisible) { const [nx, ny] = ptOf(st.noteSpec); for (let k = 0; k < 2; k++) st.P.notes.push({ x: nx * W + rnd(-8, 8), y: ny * H, vx: rnd(-0.9, 0.9), vy: -rnd(1.1, 2), life: rnd(70, 110), age: 0, g: "♪♫♬"[Math.floor(rnd(0, 3))], s: rnd(20, 32) * (H / 800), ph: rnd(0, TAU) }); }
      const T = st.troupe;
      troupe.forEach((d, i) => { const D = T.D[i]; if (D.flipBeat && D.vis) D.flip = -(D.flip ?? 1); });
      const order = troupe.map((_, i) => i).filter((i) => T.D[i].vis && !troupe[i].still).sort((a, b) => T.D[a].x - T.D[b].x);
      if (T.mode === "waveBack") order.reverse();
      const wave = T.mode === "wave" || T.mode === "waveBack";
      order.forEach((i, k) => { if (wave) setTimeout(() => { T.hop[i] = 1; }, k * 95); else T.hop[i] = 1; });
      if (order.length && T.mode !== "freeze" && now - T.last > (choreo.troupeGap || 430)) {
        T.last = now; T.pose++; const P = T.pose;
        order.filter((i) => !troupe[i].lock).forEach((i, k) => { if (wave) setTimeout(() => setOne(i, P), k * 95); else setOne(i, P); });
      }
      if (choreo.onBeat) choreo.onBeat(api, st.beats);
    };
    const drawBack = (now, dt) => {
      const g = bg; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      if (st.aurora) {
        g.globalCompositeOperation = "lighter";
        [["rgba(80,255,170,", 0.16, 0], ["rgba(120,120,255,", 0.24, 1.7], ["rgba(60,255,120,", 0.3, 3.1]].forEach(([c, yy, ph]) => {
          const gr = g.createLinearGradient(0, H * (yy - 0.12), 0, H * (yy + 0.1)); gr.addColorStop(0, c + "0)"); gr.addColorStop(0.5, c + "0.28)"); gr.addColorStop(1, c + "0)");
          g.fillStyle = gr; g.beginPath(); g.moveTo(0, H * yy);
          for (let x = 0; x <= W; x += 20) g.lineTo(x, H * yy + Math.sin(x / 70 + now / 1400 + ph) * 22 + Math.sin(x / 31 + now / 900) * 8);
          g.lineTo(W, H * (yy + 0.14)); g.lineTo(0, H * (yy + 0.14)); g.closePath(); g.fill();
        });
        g.globalCompositeOperation = "source-over";
      }
      if (st.stars) { for (let i = 0; i < 70; i++) { const x = STARS[i][0] * W, y = STARS[i][1] * H * 0.6, a = 0.35 + 0.65 * Math.abs(Math.sin(now / 700 + i)); g.fillStyle = `rgba(255,250,230,${a})`; g.fillRect(x, y, i % 9 === 0 ? 2.2 : 1.3, i % 9 === 0 ? 2.2 : 1.3); } }
      st.moonA += ((st.moon ? 1 : 0) - st.moonA) * 0.04 * dt;
      if (st.moonA > 0.01 || st.sleigh) {
        g.globalAlpha = st.moonA;
        const mx = W * 0.62, my = H * 0.2, mr = Math.min(W, H) * 0.2;
        const glow = g.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * 2.4); glow.addColorStop(0, "rgba(255,240,200,.35)"); glow.addColorStop(1, "rgba(255,240,200,0)"); g.fillStyle = glow; g.fillRect(0, 0, W, H * 0.6);
        const mg = g.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mx, my, mr); mg.addColorStop(0, "#FFF8E2"); mg.addColorStop(1, "#E9D9A8"); g.fillStyle = mg; g.beginPath(); g.arc(mx, my, mr, 0, TAU); g.fill();
        g.fillStyle = "rgba(170,150,110,.22)"; [[-0.3, -0.1, 0.18], [0.25, 0.2, 0.13], [0.05, -0.4, 0.09], [0.35, -0.25, 0.07], [-0.15, 0.4, 0.11]].forEach(([a, b, r]) => { g.beginPath(); g.arc(mx + a * mr, my + b * mr, r * mr, 0, TAU); g.fill(); });
        g.globalAlpha = 1;
        if (st.sleigh) {
          const p = (now - st.sleigh.t0) / st.sleigh.dur;
          if (p > 1.05) st.sleigh = null; else {
            if (hasSleigh()) {
              const w = W * 0.8, h = w * sleighImg.naturalHeight / sleighImg.naturalWidth;
              const x = W * 1.05 - p * (W * 1.05 + w * 1.05), y = my - h * 0.55 + Math.sin(p * Math.PI) * -mr * 0.35 + Math.sin(now / 260) * 3;
              g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(-0.04 + Math.sin(now / 300) * 0.015); g.drawImage(sleighImg, -w / 2, -h / 2, w, h); g.restore();
              for (let k = 0; k < 3; k++) st.P.dust.push({ x: x + w * rnd(0.62, 0.95), y: y + h * rnd(0.85, 0.98), vx: rnd(0.6, 1.6), vy: rnd(-0.2, 0.6), life: rnd(40, 90), age: 0 });
            } else {
              const x = W * 1.25 - p * W * 1.9, y = my + mr * 0.25 - Math.sin(p * Math.PI) * mr * 0.55, s = mr / 95;
              g.fillStyle = "#08060e"; g.strokeStyle = "#08060e"; drawSleigh(g, x, y, s, now / 70);
              if (Math.random() < 0.9) st.P.dust.push({ x: x + 55 * s, y: y + 4 * s, vx: rnd(0.3, 1), vy: rnd(-0.2, 0.5), life: rnd(40, 80), age: 0 });
            }
          }
        }
      }
      if (st.comet) {
        const p = (now - st.comet.t0) / st.comet.dur;
        if (p > 1) { st.comet = null; } else {
          const x0 = -W * 0.1, y0 = H * 0.22, x1 = W * 0.5, y1 = H * 0.62, x = x0 + (x1 - x0) * p, y = y0 + (y1 - y0) * p * p;
          for (let k = 0; k < 6; k++) st.P.dust.push({ x, y, vx: rnd(-1, 1), vy: rnd(-1, 1), life: rnd(25, 50), age: 0 });
          const cg = g.createRadialGradient(x, y, 0, x, y, 40); cg.addColorStop(0, "rgba(255,250,220,1)"); cg.addColorStop(1, "rgba(255,210,90,0)"); g.fillStyle = cg; g.beginPath(); g.arc(x, y, 40, 0, TAU); g.fill();
        }
      }
      if (st.dive) {
        const p = (now - st.dive.t0) / st.dive.dur;
        if (p > 1) st.dive = null; else {
          const e = p * p, w = W * (0.45 + 1.3 * e), h = w * sleighImg.naturalHeight / sleighImg.naturalWidth;
          const cx = -W * 0.35 + (W * 0.55 + W * 0.35) * (1 - Math.pow(1 - p, 2)), cy = H * 0.14 + (H * 0.6 - H * 0.14) * e;
          g.save(); g.globalAlpha = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1; g.translate(cx, cy); g.rotate(0.28 * (1 - p) + 0.12); g.scale(-1, 1); g.drawImage(sleighImg, -w / 2, -h / 2, w, h); g.restore(); g.globalAlpha = 1;
          for (let k = 0; k < 8; k++) st.P.dust.push({ x: cx - w * rnd(0.1, 0.5), y: cy + h * rnd(0, 0.45), vx: rnd(-2.5, -0.5), vy: rnd(-1.2, 0.2), life: rnd(30, 70), age: 0 });
        }
      }
      g.globalCompositeOperation = "lighter";
      for (let i = st.P.dust.length - 1; i >= 0; i--) { const d = st.P.dust[i]; d.x += d.vx * dt; d.y += d.vy * dt; d.age += dt; if (d.age > d.life) { st.P.dust.splice(i, 1); continue; } const a = 1 - d.age / d.life; g.fillStyle = `rgba(255,${200 + 55 * a | 0},120,${a})`; g.fillRect(d.x, d.y, 2.2, 2.2); }
      if (world) { g.save(); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; world.draw(g, W, H, st.t, st.cam, st.camZ ?? 1, propImg); g.restore(); g.globalCompositeOperation = "lighter"; }
      // lasere (în spatele personajului)
      if (st.lasers.on) {
        const L = st.lasers, n = Math.ceil(L.n / 2), inten = 0.5 + 0.5 * st.pulse;
        [[0.16, 1], [0.84, -1]].forEach(([fx, side], o) => {
          const ox = W * fx, oy = H * 0.1, sweep = Math.sin(now / 900 + o * 1.7) * 0.5;
          for (let k = 0; k < n; k++) {
            const a = Math.PI / 2 + side * 0.25 + (k - (n - 1) / 2) * (L.mode === "fan" ? 0.2 : 0.09) + sweep * (L.mode === "fan" ? 0.9 : 1.8) * side;
            const x2 = ox + Math.cos(a) * H * 1.4, y2 = oy + Math.sin(a) * H * 1.4;
            g.strokeStyle = L.color; g.globalAlpha = 0.14 * inten; g.lineWidth = 8; g.beginPath(); g.moveTo(ox, oy); g.lineTo(x2, y2); g.stroke();
            g.globalAlpha = 0.9 * inten; g.lineWidth = 1.5; g.stroke();
          }
          g.globalAlpha = 1; const lg = g.createRadialGradient(ox, oy, 0, ox, oy, 18); lg.addColorStop(0, "#fff"); lg.addColorStop(0.4, L.color); lg.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = lg; g.beginPath(); g.arc(ox, oy, 18, 0, TAU); g.fill();
        });
      }
      g.globalCompositeOperation = "source-over";
      // fum în spate
      smokeStep(g, dt, false);
    };
    const smokeStep = (g, dt, isFront) => {
      if (st.smoke.on && st.P.smoke.length < 26 + st.smoke.rate * 10 && Math.random() < st.smoke.rate * 0.12 * dt) {
        const left = Math.random() < 0.5; const front = st.smoke.front && Math.random() < 0.4;
        st.P.smoke.push({ x: left ? rnd(-80, W * 0.3) : rnd(W * 0.7, W + 80), y: H * rnd(0.74, 0.95), vx: (left ? 1 : -1) * rnd(0.25, 0.8), vy: -rnd(0.05, 0.3), s: rnd(140, 260), vs: rnd(0.5, 1.1), a: 0, life: rnd(260, 420), age: 0, front });
      }
      for (let i = st.P.smoke.length - 1; i >= 0; i--) {
        const p = st.P.smoke[i]; if (p.front !== isFront) continue;
        p.x += p.vx * dt; p.y += p.vy * dt; p.s += p.vs * dt; p.age += dt; if (p.age > p.life) { st.P.smoke.splice(i, 1); continue; }
        const a = Math.min(1, p.age / 50) * Math.min(1, (p.life - p.age) / 90) * (isFront ? 0.4 : 0.7) * (1.2 - st.dark * 0.6) * (0.85 + st.pulse * 0.3);
        g.globalAlpha = a; g.drawImage(smokeSpr, p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
      }
      g.globalAlpha = 1;
    };
    const drawFront = (now, dt) => {
      const g = fg; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      smokeStep(g, dt, true);
      // flăcări pirotehnice
      g.globalCompositeOperation = "lighter";
      for (let i = st.P.flame.length - 1; i >= 0; i--) {
        const f = st.P.flame[i]; const age = now - f.born; if (age < 0) continue; if (age > f.life + 700) { st.P.flame.splice(i, 1); continue; }
        if (age < f.life) for (let k = 0; k < 5; k++) st.P.fw.push({ flame: true, x: W * f.x + rnd(-10, 10), y: H * 0.8, px: 0, py: 0, vx: rnd(-0.6, 0.6), vy: -rnd(7, 13) * (H / 800), life: rnd(22, 38), age: 0, s: rnd(14, 26) });
      }
      for (let i = st.P.fw.length - 1; i >= 0; i--) {
        const p = st.P.fw[i]; p.age += dt; if (p.age > p.life) { st.P.fw.splice(i, 1); continue; }
        const a = 1 - p.age / p.life;
        if (p.flame) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy *= 0.97; const s = p.s * (0.4 + a); const fgr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, s); fgr.addColorStop(0, `rgba(255,${200 + 55 * a | 0},${120 * a | 0},${a})`); fgr.addColorStop(0.5, `rgba(255,${90 * a | 0},0,${a * 0.6})`); fgr.addColorStop(1, "rgba(120,0,0,0)"); g.fillStyle = fgr; g.beginPath(); g.arc(p.x, p.y, s, 0, TAU); g.fill(); }
        else { p.px = p.x; p.py = p.y; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 0.035 * dt; p.vx *= 0.99; g.strokeStyle = `hsla(${p.hue},100%,${60 + 30 * a}%,${a})`; g.lineWidth = 2.2; g.beginPath(); g.moveTo(p.px, p.py); g.lineTo(p.x, p.y); g.stroke(); }
      }
      g.globalCompositeOperation = "source-over";
      if (st.snow) { if (st.P.snow.length < 130) for (let k = 0; k < 3; k++) st.P.snow.push({ x: rnd(0, W), y: -5, vy: rnd(0.5, 1.4), ph: rnd(0, TAU), s: rnd(1.2, 3.2) }); }
      for (let i = st.P.snow.length - 1; i >= 0; i--) { const p = st.P.snow[i]; p.y += p.vy * dt; p.ph += 0.02 * dt; p.x += Math.sin(p.ph) * 0.4; if (p.y > H) { st.P.snow.splice(i, 1); continue; } g.fillStyle = "rgba(255,255,255,.85)"; g.beginPath(); g.arc(p.x, p.y, p.s, 0, TAU); g.fill(); }
      if (st.gifts && Math.random() < 0.05 * dt && st.P.gift.length < 12) { const pal = [["#E3262E", "#8E0F14", "#F7D774"], ["#1F8F4E", "#0C4F2A", "#F2F2F2"], ["#2D63D8", "#122E73", "#F7D774"], ["#F2C14E", "#B07D12", "#C0182A"]][Math.floor(rnd(0, 4))]; st.P.gift.push({ x: rnd(W * 0.08, W * 0.92), y: -40, vy: rnd(1.5, 2.6), r: rnd(-0.5, 0.5), vr: rnd(-0.03, 0.03), s: rnd(26, 42) * (H / 800), c: pal, bounced: false }); }
      for (let i = st.P.gift.length - 1; i >= 0; i--) { const p = st.P.gift[i]; p.vy += 0.06 * dt; p.y += p.vy * dt; p.r += p.vr * dt; const floor = H * 0.86; if (p.y > floor && !p.bounced) { p.y = floor; p.vy = -p.vy * 0.35; p.bounced = true; p.vr *= 2; } if (p.y > H + 50) { st.P.gift.splice(i, 1); continue; } drawGift(g, p); }
      for (let i = st.P.conf.length - 1; i >= 0; i--) { const p = st.P.conf[i]; p.x += p.vx * dt + Math.sin(p.r) * 0.4; p.y += p.vy * dt; p.r += p.vr * dt; if (p.y > H + 20) { st.P.conf.splice(i, 1); continue; } g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.scale(1, Math.cos(p.r * 2)); g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.restore(); }
      if (now < st.rainUntil && st.P.money.length < 60 && Math.random() < 0.2 * dt) st.P.money.push(banknote(rnd(0, W), -20, rnd(-0.5, 0.5), rnd(1.6, 2.6) * (H / 800)));
      for (let i = st.P.money.length - 1; i >= 0; i--) {
        const m = st.P.money[i]; m.ph += 0.16 * dt; m.r += m.vr * dt;
        if (m.vy < 2.6 * (H / 800)) m.vy += 0.38 * (H / 800) * dt; else m.vy = 2.6 * (H / 800) + Math.sin(m.ph) * 0.5;
        m.vx *= Math.pow(0.97, dt); m.x += (m.vx + Math.sin(m.ph * 0.5) * 0.9) * dt; m.y += m.vy * dt;
        if (m.y > H + 30) { st.P.money.splice(i, 1); continue; }
        g.save(); g.translate(m.x, m.y); g.rotate(m.r); g.scale(1, 0.25 + 0.75 * Math.abs(Math.cos(m.ph)));
        g.fillStyle = m.c[0]; g.fillRect(-m.w / 2, -m.h / 2, m.w, m.h); g.strokeStyle = m.c[1]; g.lineWidth = 1.5; g.strokeRect(-m.w / 2 + 2.5, -m.h / 2 + 2.5, m.w - 5, m.h - 5);
        g.fillStyle = m.c[1]; g.beginPath(); g.arc(-m.w * 0.22, 0, m.h * 0.28, 0, TAU); g.fill(); g.font = `700 ${Math.round(m.h * 0.5)}px PNOswald, Oswald, sans-serif`; g.textAlign = "right"; g.textBaseline = "middle"; g.fillText(m.c[2], m.w / 2 - 4, 0.5);
        g.restore();
      }
      for (let i = st.P.notes.length - 1; i >= 0; i--) {
        const n = st.P.notes[i]; n.age += dt; if (n.age > n.life) { st.P.notes.splice(i, 1); continue; } n.ph += 0.08 * dt; n.x += (n.vx + Math.sin(n.ph) * 0.6) * dt; n.y += n.vy * dt;
        const a = Math.min(1, n.age / 8) * (1 - n.age / n.life); g.save(); g.globalAlpha = a; g.font = `700 ${n.s}px serif`; g.textAlign = "center"; g.shadowColor = "rgba(255,200,80,.95)"; g.shadowBlur = 12; g.fillStyle = "#FFE08A"; g.fillText(n.g, n.x, n.y); g.restore();
      }
      for (let i = st.P.loot.length - 1; i >= 0; i--) {
        const L = st.P.loot[i], age = now - L.t0; if (age < 0) continue;
        const p = Math.min(1, age / L.dur); if (age > L.dur + L.hold) { st.P.loot.splice(i, 1); continue; }
        const im = propImg[L.key]; if (!im || !im.complete || !im.naturalWidth) continue;
        const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        const x = (L.x0 + (L.x1 - L.x0) * e) * W, y = (L.y0 + (L.y1 - L.y0) * e) * H - Math.sin(Math.PI * p) * L.arc * H;
        const h = L.h * H * (1 + 0.35 * Math.sin(Math.PI * p)), w = h * im.naturalWidth / im.naturalHeight;
        g.save(); g.globalAlpha = age > L.dur ? Math.max(0, 1 - (age - L.dur) / L.hold) : 1; g.translate(x, y); g.rotate(L.spin * (p < 1 ? Math.sin(p * Math.PI * 2) * 0.5 : 0));
        g.shadowColor = "rgba(255,215,120,.95)"; g.shadowBlur = 18; g.drawImage(im, -w / 2, -h / 2, w, h); g.restore();
        if (p < 1) for (let k = 0; k < 3; k++) st.P.spark.push({ x: x + rnd(-w, w) * 0.4, y: y + rnd(-h, h) * 0.4, vx: rnd(-0.8, 0.8), vy: rnd(-0.8, 0.4), life: rnd(18, 34), age: 0 });
      }
      g.globalCompositeOperation = "lighter";
      for (let i = st.P.spark.length - 1; i >= 0; i--) { const d = st.P.spark[i]; d.x += d.vx * dt; d.y += d.vy * dt; d.age += dt; if (d.age > d.life) { st.P.spark.splice(i, 1); continue; } const a = 1 - d.age / d.life, r = 1.2 + 2.6 * a; g.fillStyle = `rgba(255,${210 + 45 * a | 0},${120 + 100 * a | 0},${a})`; g.fillRect(d.x - r, d.y - 0.6, r * 2, 1.2); g.fillRect(d.x - 0.6, d.y - r, 1.2, r * 2); }
      g.globalCompositeOperation = "source-over";
      if (st.P.mic) { const m = st.P.mic; if (!m.landed) { m.vy += 0.5 * dt; m.y += m.vy * dt; m.r += m.vr * dt; if (m.y > H * 0.79) { m.y = H * 0.79; m.landed = true; m.r = 1.45; api.flash(0.5); sfx("sfx_drop", 0.9); st.shake = 1.6; setTimeout(() => (st.shake = 0), 260); } } drawMic(g, m.x, m.y, m.r, m.s); }
      // publicul
      const cy = H * 0.9, n = 15, hands = st.crowd.hands;
      for (let row = 0; row < (st.crowd.on ? 2 : 0); row++) {
        for (let i = 0; i < n; i++) {
          const x = (i + (row ? 0.5 : 0)) * (W / (n - 1)) + Math.sin(i * 7.3) * 6, bob = Math.max(0, Math.sin(now / 160 + i * 1.7)) * 7 * (0.3 + st.bass) + st.pulse * 5 * ((i + row) % 2);
          const y = cy + row * H * 0.05 - bob, hr = (row ? 17 : 14) * (H / 800);
          g.fillStyle = row ? "#020104" : "#07050d";
          const up = ((i * 13 + row * 5) % 10) / 10 < hands;
          if (up) { g.strokeStyle = g.fillStyle; g.lineWidth = hr * 0.55; g.lineCap = "round"; const sw = Math.sin(now / 300 + i) * hr * 0.6; g.beginPath(); g.moveTo(x - hr * 0.7, y + hr); g.lineTo(x - hr * 1.2 + sw, y - hr * 2.2); g.moveTo(x + hr * 0.7, y + hr); g.lineTo(x + hr * 1.2 + sw, y - hr * 2.2); g.stroke();
            if ((i + row) % 4 === 0) { const lx = x + hr * 1.2 + sw, ly = y - hr * 2.4; const pg = g.createRadialGradient(lx, ly, 0, lx, ly, hr); pg.addColorStop(0, "rgba(255,255,240,.95)"); pg.addColorStop(1, "rgba(255,255,240,0)"); g.fillStyle = pg; g.beginPath(); g.arc(lx, ly, hr, 0, TAU); g.fill(); g.fillStyle = row ? "#020104" : "#07050d"; } }
          g.beginPath(); g.arc(x, y, hr, 0, TAU); g.fill(); g.beginPath(); g.roundRect(x - hr * 1.6, y + hr * 0.8, hr * 3.2, hr * 3, hr); g.fill();
          if (!row) { g.strokeStyle = theme.rim || "rgba(120,255,140,.35)"; g.lineWidth = 1.2; g.beginPath(); g.arc(x, y, hr, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
        }
      }
    };
    const dom = (now) => {
      const sh = st.shake * (0.5 + st.bass); const zx = sh ? rnd(-sh, sh) * 6 : 0, zy = sh ? rnd(-sh, sh) * 6 : 0;
      if (flashRef.current) flashRef.current.style.opacity = st.flash.toFixed(3);
      if (spotRef.current) spotRef.current.style.opacity = (st.spot * (0.85 + st.pulse * 0.15)).toFixed(3);
      if (beamsRef.current) beamsRef.current.style.opacity = st.beams ? (0.55 + st.pulse * 0.45).toFixed(3) : "0";
      if (treeRef.current) treeRef.current.style.filter = `brightness(${0.9 + st.pulse * 0.5}) drop-shadow(0 0 ${10 + st.pulse * 30}px rgba(255,210,110,.8))`;
      if (screensRef.current) screensRef.current.style.setProperty("--b", (st.pulse).toFixed(3));
      if (rootRef.current) rootRef.current.style.setProperty("--dark", st.dark);
      const f = figRef.current;
      if (f) {
        let ty = 0, sc = 1, op = st.figVisible ? 1 : 0, rot = 0;
        if (st.enter) {
          const p = Math.min(1, (now - st.enter.t0) / (st.enter.type === "drop" ? 700 : 900));
          if (st.enter.type === "drop") { const b = p < 1 ? 1 - Math.pow(1 - p, 3) : 1; ty = -(1 - b) * 700; if (p >= 1 && !st.enter.done) { st.enter.done = true; st.pop = 1; } }
          else if (st.enter.type === "rise") { ty = (1 - (1 - Math.pow(1 - p, 3))) * 200; op *= p; }
          else if (st.enter.type === "fade") { op *= p; sc = 0.94 + 0.06 * p; }
        }
        st.place.b += (st.placeT.b - st.place.b) * 0.06; st.place.s += (st.placeT.s - st.place.s) * 0.06; st.place.x = st.place.x ?? 0.5; st.place.x += ((st.placeT.x ?? 0.5) - st.place.x) * 0.06;
        ty -= st.place.b * (rootRef.current ? rootRef.current.clientHeight : 800); sc *= st.place.s;
        const RW = rootRef.current ? rootRef.current.clientWidth : 400, RH = rootRef.current ? rootRef.current.clientHeight : 800;
        const tx = st.wx != null ? (st.wx - st.cam) * RH * (st.camZ ?? 1) - RW / 2 : (st.place.x - 0.5) * RW;
        if (st.exit) { const p = Math.min(1, (now - st.exit.t0) / 480); ty -= p * p * (rootRef.current ? rootRef.current.clientHeight : 800) * 1.1; if (p >= 1) { st.figVisible = false; st.exit = null; } }
        sc *= 1 + st.pop * 0.06; ty -= st.pop * 14; rot = st.pop * 2.2 * st.tilt;
        if (st.poseMode === "beat" && !st.silhouette) { const ph = ((now - st.t0) / 60000) * (choreo.bpm || 96) * Math.PI; rot += Math.sin(ph) * 2.2; ty -= Math.abs(Math.sin(ph)) * 7; }
        { const mv = Math.abs((st.placeT.x ?? 0.5) - st.place.x); if (mv > 0.004 && st.wx == null) { const w = Math.min(1, mv * 25); ty -= Math.abs(Math.sin(now / 105)) * 12 * w; rot += Math.sin(now / 105) * 3.5 * w; } }
        f.style.transform = `translateX(calc(-50% + ${tx}px)) translateY(${ty}px) scale(${sc * st.flip}, ${sc}) rotate(${rot * st.flip}deg)`; f.style.opacity = op;
        st.geo.fig = { tx, ty, sc, rot, flip: st.flip };
        f.style.filter = st.silhouette ? `brightness(0) drop-shadow(0 0 14px ${theme.rimSolid || "#3BFF6A"})` : "none";
        poseRefs.current.forEach((im, i) => { if (im) im.style.opacity = i === st.pose ? 1 : 0; });
        if (shadowRef.current) shadowRef.current.style.opacity = st.figVisible && st.place.b < 0.05 && st.wx == null ? 0.6 : 0;
      }
      if (podiumRef.current) { const H2 = rootRef.current ? rootRef.current.clientHeight : 800; podiumRef.current.style.height = `${st.place.b * H2 + 18}px`; podiumRef.current.style.opacity = st.podiumOn && st.place.b > 0.03 && st.figVisible ? 1 : 0; }
      const T = st.troupe;
      troupe.forEach((d, i) => {
        const el2 = troupeRefs.current[i]; if (!el2) return; const D = T.D[i];
        T.hop[i] = (T.hop[i] || 0) * 0.8;
        if (D.from) {
          const p = D.dur ? Math.min(1, Math.max(0, (now - D.t0) / D.dur)) : 1, e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
          D.x = D.from.x + (D.to.x - D.from.x) * e; D.b = D.from.b + (D.to.b - D.from.b) * e; D.h = D.from.h + (D.to.h - D.from.h) * e; D.op = D.from.op + (D.to.op - D.from.op) * e;
          if (p >= 1 && D.exiting) { D.vis = false; D.op = 0; D.from = null; }
        }
        const hop = d.still ? 0 : (T.hop[i] || 0) * 15, sway = d.still ? 0 : Math.sin(now / 250 + (T.mode.startsWith("wave") ? i * 0.8 : 0)) * 3;
        let ty = -hop, rot = sway, sc = 1, sx = 1, op = D.vis ? D.op : 0;
        if (D.from && D.dur && Math.abs(D.to.x - D.from.x) > 0.02 && now - D.t0 < D.dur && now > D.t0) { ty -= Math.abs(Math.sin(now / 105)) * 12; rot += Math.sin(now / 105) * 3.5; }
        if (D.fx) {
          const p = Math.min(1, (now - D.fx.t0) / D.fx.dur), f = D.fx.type;
          if (f === "shake") rot += Math.sin(p * Math.PI * 8) * 6 * (1 - p);
          else if (f === "wobble") { rot += Math.sin(p * Math.PI * 5) * 10; ty += Math.abs(Math.sin(p * Math.PI * 5)) * 6; }
          else if (f === "shrink") sc = 1 - 0.28 * p;
          else if (f === "spin") { sx = Math.cos(p * Math.PI * 6); sc = 1 - 0.55 * p; op *= 1 - p * 0.9; }
          else if (f === "hop") ty -= Math.abs(Math.sin(p * Math.PI * 3)) * 26;
          else if (f === "pop") sc = 1 + 0.07 * Math.sin(p * Math.PI);
          else if (f === "tiptoe") { ty -= Math.abs(Math.sin(p * Math.PI * 8)) * 9; rot += Math.sin(p * Math.PI * 8) * 2; }
          else if (f === "sink") { ty += p * p * 160; op *= 1 - p; }
          else if (f === "slump") { sc = 1 - 0.06 * Math.min(1, p * 3); ty += Math.min(1, p * 3) * 10; }
          if (p >= 1 && !["shrink", "slump", "sink", "spin"].includes(f)) D.fx = null;
        }
        el2.style.left = `${D.x * 100}%`; el2.style.bottom = `${D.b * 100}%`; el2.style.height = `${D.h * 100}%`;
        el2.style.opacity = op.toFixed(3);
        el2.style.transform = `translateX(-50%) translateY(${ty}px) scale(${(D.flip ?? (d.flip ? -1 : 1)) * sx * sc}, ${sc}) rotate(${rot}deg)`;
      });
      if (camRef.current) {
        let tr = `translate(${zx}px,${zy}px) scale(${1 + st.zoom + st.bass * 0.025 + st.pulse * 0.012})`, origin = "50% 60%";
        if (st.focus) {
          const F = st.focus, P = ptPx(F.spec); let k = Math.min(1, (now - F.t0) / F.dur);
          if (F.out) k *= 1 - Math.min(1, (now - F.out) / F.dur);
          k = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
          const Z = 1 + (F.z - 1) * k, qx = P.x + (W * 0.5 - P.x) * k, qy = P.y + (H * F.cy - P.y) * k;
          tr = `translate(${qx - P.x * Z + zx}px,${qy - P.y * Z + zy}px) scale(${Z})`; origin = "0 0";
          if (F.out && now - F.out > F.dur) st.focus = null;
        }
        camRef.current.style.transformOrigin = origin; camRef.current.style.transform = tr;
      }
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); if (el) { try { el.pause(); } catch { /* gata */ } } };
  }, [started]); // eslint-disable-line react-hooks/exhaustive-deps

  const team = performer.team === "grinch" ? "grinch" : "santa";
  const riserStyle = theme.riser ? { background: theme.riser, boxShadow: theme.riserGlow || "0 -6px 22px rgba(90,255,120,.35)" } : undefined;
  return (
    <div ref={rootRef} style={{ ...st.root, background: theme.bg }} onClick={() => unlockAudio()}>
      <style>{CSS}</style>
      <div ref={camRef} style={st.cam}>
        {assets.studio && <img src={assets.studio} alt="" style={st.studio} />}
        <div style={{ ...st.darken }} />
        <canvas ref={backRef} style={st.canvas} />
        {theme.floor && <div className="ss-floor" style={{ "--fl": theme.floor }} />}
        {ui.sign && <div className="ss-sign"><div className="ss-signIn"><b>{ui.sign.text}</b>{ui.sign.sub && <span>{ui.sign.sub}</span>}</div></div>}
        <div ref={beamsRef} className="ss-beams" style={{ "--c": theme.beam || "rgba(255,220,140,.5)" }}><i /><i /><i /><i /><i /></div>
        {ui.screens && (
          <div ref={screensRef} className="ss-screens">
            {["santa", "grinch"].map((m, k) => (
              <div key={m} className={`ss-screen ${k ? "r" : "l"}`}>
                {assets.monkeys?.[m]?.length
                  ? <img src={assets.monkeys[m][0]} alt="" className="ss-monkeyFull" />
                  : <img src={`${assets.root || ""}/s4/mascota_${m}.webp`} alt="" className="ss-monkey" />}
                <div className="ss-scan" />
              </div>
            ))}
          </div>
        )}
        {ui.tree && <img ref={treeRef} src={`${assets.root || ""}/s4/bulgari/brad.webp`} alt="" className="ss-tree" />}
        <div ref={spotRef} style={{ ...st.spot, background: theme.spot || "radial-gradient(ellipse at 50% 100%, rgba(255,245,215,.55), rgba(255,245,215,0) 62%)" }} />
        <div ref={shadowRef} style={st.shadow} />
        {ui.led && <div className="ss-led"><div className="ss-ledTxt">{ui.led}</div></div>}
        {ui.vip && <div className="ss-vipDeck" style={{ bottom: `${ui.vip.deck * 100}%` }}><span>BACKSTAGE · SANTA VIP</span></div>}
        {ui.rope && <div className="ss-rope" style={{ left: `${ui.rope.l * 100}%`, right: `${ui.rope.r * 100}%`, bottom: `${ui.rope.b * 100}%`, height: `${ui.rope.h * 100}%` }}><i className="p1" /><i className="p2" /><b /></div>}
        <div ref={podiumRef} className="ss-podium" />
        <div className={`ss-riser l ${ui.risers ? "on" : ""}`} style={riserStyle} /><div className={`ss-riser r ${ui.risers ? "on" : ""}`} style={riserStyle} />
        <div ref={figRef} style={st.fig}>
          {poses.map((p, i) => <img key={p} ref={(el) => (poseRefs.current[i] = el)} src={p} alt={performer.name} style={{ ...st.pose, opacity: i === 0 ? 1 : 0 }} />)}
        </div>
        {troupe.map((d, i) => (
          <div key={i} ref={(el) => (troupeRefs.current[i] = el)} style={{ ...st.dancer, left: `${d.x * 100}%`, bottom: `${(d.b ?? 0.07) * 100}%`, height: `${(d.h ?? 0.32) * 100}%`, zIndex: d.z ?? 5, ...(d.aspect ? { aspectRatio: d.aspect } : null), ...(d.noShadow ? { filter: "none" } : null) }}>
            {d.poses.map((p, j) => <img key={p} ref={(el) => { (troupePoseRefs.current[i] = troupePoseRefs.current[i] || [])[j] = el; }} src={p} alt="" style={{ ...st.pose, opacity: j === 0 ? 1 : 0 }} />)}
          </div>
        ))}
        {ui.target && <div className="ss-target" style={{ left: `${ui.target.x * 100}%`, top: `${ui.target.y * 100}%`, width: `${(ui.target.r || 0.2) * 100}%` }}><i /><b>{ui.target.label}</b></div>}
        <canvas ref={frontRef} style={{ ...st.canvas, zIndex: 6 }} />
      </div>
      <div ref={flashRef} style={st.flash} />
      {ui.curtain && <div className="ss-curtain"><i /><i /></div>}

      {/* interfața */}
      <div style={st.top}>
        <div style={st.kicker}>NUMĂRUL ARTISTIC{counter ? ` · ${counter}` : ""}</div>
        <div style={{ display: "flex", gap: 8 }}>
          {onSkip && <button type="button" style={st.btn} onClick={onSkip}>SKIP ⏭</button>}
          {onClose && <button type="button" style={st.btn} onClick={onClose}>✕</button>}
        </div>
      </div>
      {ui.title && (
        <div className="ss-title">
          <div className="ss-titleK">{team === "grinch" ? "TEAM GRINCH" : "TEAM SANTA"} · CAP DE AFIȘ</div>
          <div className="ss-titleN" style={{ "--tc": theme.title || "#FBE3A0" }}>{performer.name.toUpperCase()}</div>
          <div className="ss-titleA">{choreo.act}</div>
        </div>
      )}
      {ui.applause && <div className="ss-applause">APLAUZE</div>}
      {ui.tally && (
        <div className="ss-tally">
          <div className="ss-tallyL">{ui.tally.label}<b key={ui.tally.k}>{ui.tally.got || 0}/{ui.tally.items.length}</b></div>
          <div className="ss-tallyR">{ui.tally.items.map((it, i) => <span key={i} className={i < (ui.tally.got || 0) ? (i === ui.tally.got - 1 ? "on new" : "on") : ""}>{it.prop || it.src ? <img src={it.src || assets.props?.[it.prop]} alt="" /> : it.emoji}</span>)}</div>
        </div>
      )}
      {ui.glint && <div key={ui.glint.k} className="ss-glint" style={{ left: `${ui.glint.x * 100}%`, top: `${ui.glint.y * 100}%` }}><i /><i /><s />{ui.glint.label && <b>{ui.glint.label}</b>}</div>}
      {ui.marquee && <div className="ss-marquee"><span>{ui.marquee}</span></div>}
      {ui.pip && <div key={ui.pip.k} className="ss-pip"><img src={ui.pip.src} alt="" />{ui.pip.label && <b>{ui.pip.label}</b>}</div>}
      {ui.big && <div key={ui.big.k} className="ss-big" style={{ "--tc": theme.title || "#FBE3A0" }}>{ui.big.text}</div>}
      {ui.no && <div key={ui.no.k} className="ss-no" style={{ left: `${ui.no.x * 100}%`, top: `${ui.no.y * 100}%`, fontSize: ui.no.size, WebkitTextStroke: `${ui.no.size > 60 ? 3 : 2}px #111` }}>NO!</div>}
      {ui.host && (hostImg
        ? <img src={hostImg} alt={hostName} className="ss-hostBig" />
        : <div className="ss-host"><div style={st.hostBadge}>🎤</div></div>)}
      {ui.bubble && (
        <div key={ui.bubble.k} className={`ss-bubble ${ui.bubble.host ? (hostImg ? "hostBig" : "host") : choreo.bubbleTop ? "top" : ""}`}>
          <b style={{ color: ui.bubble.host || ui.bubble.who === hostName ? "#C99A2E" : team === "grinch" ? "#2F9E3A" : "#D3262E" }}>{ui.bubble.who}:</b> {ui.bubble.text}
        </div>
      )}
      {!started && (
        <div style={st.startWrap}><button type="button" style={st.startBtn} onClick={() => { if (music && soundOn) primeShowAudio(music); else unlockAudio(); setStarted(true); }}>▶ PORNEȘTE NUMĂRUL</button></div>
      )}
    </div>
  );
}

const st = {
  root: { position: "absolute", inset: 0, overflow: "hidden", color: "#fff", fontFamily: "PNInter, Inter, system-ui, sans-serif", userSelect: "none", "--dark": 0.55 },
  cam: { position: "absolute", inset: 0, transformOrigin: "50% 60%", willChange: "transform" },
  studio: { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" },
  darken: { position: "absolute", inset: 0, background: "#000", opacity: "var(--dark)", transition: "opacity .6s" },
  canvas: { position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 2 },
  spot: { position: "absolute", left: "-10%", right: "-10%", top: 0, bottom: "8%", zIndex: 3, pointerEvents: "none", opacity: 0, mixBlendMode: "screen" },
  shadow: { position: "absolute", left: "50%", bottom: "13%", width: "46%", height: 26, transform: "translateX(-50%)", borderRadius: "50%", background: "radial-gradient(ellipse, rgba(0,0,0,.75), rgba(0,0,0,0) 70%)", zIndex: 4, opacity: 0 },
  fig: { position: "absolute", left: "50%", bottom: "14%", height: "58%", aspectRatio: "720 / 1080", zIndex: 5, transformOrigin: "50% 100%", opacity: 0, willChange: "transform, filter" },
  dancer: { position: "absolute", aspectRatio: "720 / 1080", transformOrigin: "50% 100%", opacity: 0, willChange: "transform", filter: "drop-shadow(0 8px 10px rgba(0,0,0,.55))" },
  pose: { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain", transition: "opacity .06s" },
  flash: { position: "absolute", inset: 0, background: "#fff", opacity: 0, pointerEvents: "none", zIndex: 20 },
  top: { position: "absolute", left: 0, right: 0, top: 0, zIndex: 30, display: "flex", justifyContent: "space-between", alignItems: "center", padding: "calc(12px + env(safe-area-inset-top,0px)) 12px 0 14px" },
  kicker: { fontSize: 11, fontWeight: 800, letterSpacing: ".18em", color: "rgba(255,255,255,.8)", textShadow: "0 1px 4px #000" },
  btn: { height: 34, padding: "0 12px", borderRadius: 999, border: "1px solid rgba(255,255,255,.25)", background: "rgba(10,10,16,.55)", color: "#fff", fontWeight: 800, fontSize: 12, cursor: "pointer" },
  hostBadge: { width: 70, height: 70, borderRadius: "50%", background: "radial-gradient(circle at 35% 30%, #3a2c12, #120d06)", border: "2px solid #D7A63C", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 32, boxShadow: "0 0 18px rgba(215,166,60,.45)" },
  startWrap: { position: "absolute", inset: 0, zIndex: 40, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,.55)" },
  startBtn: { padding: "16px 26px", borderRadius: 16, border: 0, background: "linear-gradient(180deg,#FBE3A0,#D7A63C)", color: "#24170a", fontWeight: 900, fontSize: 17, fontFamily: "PNOswald, Oswald, sans-serif", letterSpacing: ".05em", boxShadow: "0 5px 0 #8c6219", cursor: "pointer" },
};

const CSS = `
.ss-beams{position:absolute;inset:0;z-index:2;pointer-events:none;opacity:0;mix-blend-mode:screen}
.ss-beams i{position:absolute;top:-6%;width:22%;height:96%;left:39%;transform-origin:50% 0;background:linear-gradient(180deg,var(--c),rgba(255,255,255,0) 85%);clip-path:polygon(44% 0,56% 0,100% 100%,0 100%);filter:blur(2px);animation:ssBeam 4s ease-in-out infinite alternate}
.ss-beams i:nth-child(1){animation-delay:-1s;left:6%}.ss-beams i:nth-child(2){animation-delay:-2.4s;left:22%}.ss-beams i:nth-child(4){animation-delay:-.6s;left:56%}.ss-beams i:nth-child(5){animation-delay:-3.1s;left:72%}
@keyframes ssBeam{0%{transform:rotate(-22deg)}100%{transform:rotate(22deg)}}
.ss-screens{position:absolute;left:0;right:0;top:9%;z-index:2;display:flex;justify-content:space-between;padding:0 4%;pointer-events:none}
.ss-screen{position:relative;width:27%;aspect-ratio:3/4;border-radius:8px;overflow:hidden;background:#05070d;border:3px solid #1a1d28;box-shadow:0 0 calc(10px + var(--b,0)*30px) rgba(120,180,255,.35);animation:ssIn .6s both}
.ss-monkey{position:absolute;inset:8% 6% 6%;width:88%;height:auto;border-radius:50%;transform:translateY(calc(var(--b,0)*-8px)) rotate(calc(var(--b,0)*6deg));filter:saturate(1.2)}
.ss-screen.r .ss-monkey{transform:translateY(calc(var(--b,0)*-8px)) rotate(calc(var(--b,0)*-6deg))}
.ss-monkeyFull{position:absolute;bottom:0;left:50%;height:95%;transform:translateX(-50%) translateY(calc(var(--b,0)*-6px))}
.ss-scan{position:absolute;inset:0;background:repeating-linear-gradient(0deg,rgba(0,0,0,.25) 0 2px,transparent 2px 4px);mix-blend-mode:multiply}
.ss-podium{position:absolute;left:50%;bottom:13%;width:44%;transform:translateX(-50%);z-index:4;opacity:0;border-radius:6px 6px 0 0;background:linear-gradient(180deg,#FFE9A8 0%,#E0AE45 18%,#B7832A 60%,#7A5317 100%);box-shadow:0 -6px 24px rgba(255,210,110,.45),inset 0 3px 0 rgba(255,255,255,.6);overflow:hidden}
.ss-podium span{position:absolute;left:0;right:0;top:18%;text-align:center;font:700 64px/1 PNOswald,Oswald,sans-serif;color:#5a3a0c;text-shadow:0 2px 0 rgba(255,240,200,.7)}
.ss-riser{position:absolute;bottom:13%;width:34%;height:17%;z-index:3;border-radius:6px 6px 0 0;background:linear-gradient(180deg,#FFE9A8 0%,#E0AE45 16%,#B7832A 60%,#7A5317 100%);box-shadow:0 -6px 22px rgba(255,210,110,.4),inset 0 3px 0 rgba(255,255,255,.6);transform:translateY(120%);opacity:0;transition:transform .7s cubic-bezier(.2,1.2,.4,1),opacity .3s}
.ss-riser.l{left:-1%}.ss-riser.r{right:-1%}.ss-riser.on{transform:none;opacity:1}
.ss-hostBig{position:absolute;left:-8%;bottom:0;height:52%;width:auto;z-index:22;filter:drop-shadow(0 10px 18px rgba(0,0,0,.7));animation:ssHost .55s cubic-bezier(.2,1.3,.4,1) both;pointer-events:none}
.ss-bubble.hostBig{left:38%;right:10px;bottom:calc(30% + env(safe-area-inset-bottom,0px))}
.ss-no{position:absolute;z-index:24;transform:translate(-50%,-50%);font:700 76px/1 PNOswald,Oswald,sans-serif;color:#fff;letter-spacing:.02em;-webkit-text-stroke:3px #111;text-shadow:0 6px 0 #111,0 0 30px rgba(255,40,40,.9);padding:10px 22px;background:radial-gradient(circle,rgba(230,20,30,.95) 0 48%,rgba(230,20,30,0) 72%);animation:ssNo .95s cubic-bezier(.2,1.6,.4,1) both;pointer-events:none}
@keyframes ssNo{0%{opacity:0;transform:translate(-50%,-50%) scale(.2) rotate(-12deg)}18%{opacity:1;transform:translate(-50%,-50%) scale(1.15) rotate(4deg)}30%{transform:translate(-50%,-50%) scale(1) rotate(-2deg)}80%{opacity:1}100%{opacity:0;transform:translate(-50%,-50%) scale(1.05)}}
.ss-led{position:absolute;left:8%;right:8%;top:11%;height:21%;z-index:1;border-radius:6px;background:repeating-linear-gradient(90deg,rgba(0,0,0,.35) 0 2px,transparent 2px 5px),radial-gradient(ellipse at 50% 50%,#5a0510,#16020a 75%);border:3px solid #1c1c24;box-shadow:0 0 40px rgba(255,30,60,.35);overflow:hidden}
.ss-ledTxt{position:absolute;left:0;right:0;top:50%;transform:translateY(-50%);text-align:center;font:700 46px/1 PNOswald,Oswald,sans-serif;letter-spacing:.08em;color:#ff4d5e;text-shadow:0 0 12px #ff2440,0 0 30px #ff2440;animation:ssLed 1s steps(2) infinite}
@keyframes ssLed{50%{opacity:.75}}
.ss-vipDeck{position:absolute;left:-2%;right:-2%;bottom:30%;height:4.5%;z-index:3;background:linear-gradient(180deg,#2a2a36,#0b0b12);border-top:2px solid #ff3045;box-shadow:0 -4px 20px rgba(255,40,70,.5),0 10px 24px rgba(0,0,0,.6)}
.ss-vipDeck span{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font:700 13px/1 PNOswald,Oswald,sans-serif;letter-spacing:.3em;color:#ffd0d6;text-shadow:0 0 8px #ff2a48,0 0 16px #ff2a48;white-space:nowrap}
.ss-rope{position:absolute;left:44%;right:-4%;bottom:4%;height:17%;z-index:9;pointer-events:none}
.ss-rope i{position:absolute;bottom:0;width:12px;height:100%;border-radius:6px 6px 2px 2px;background:linear-gradient(90deg,#8a6a1c,#ffe9a0 45%,#a07a22);box-shadow:0 0 8px rgba(255,220,120,.5)}
.ss-rope i::before{content:"";position:absolute;left:-5px;top:-8px;width:22px;height:14px;border-radius:50%;background:radial-gradient(circle at 40% 35%,#fff3c4,#c9971f)}
.ss-rope i::after{content:"";position:absolute;left:-10px;bottom:-4px;width:32px;height:8px;border-radius:50%;background:#7a5a14}
.ss-rope .p1{left:0}.ss-rope .p2{right:6%}
.ss-rope b{position:absolute;left:8px;right:calc(6% + 4px);top:10%;height:24%;border-radius:0 0 50% 50%/0 0 100% 100%;border-bottom:9px solid #a3001a;filter:drop-shadow(0 3px 3px rgba(0,0,0,.5))}
.ss-floor{position:absolute;left:0;right:0;bottom:0;height:46%;z-index:3;pointer-events:none;background:linear-gradient(0deg,var(--fl) 0%,var(--fl) 30%,rgba(0,0,0,0) 100%)}
.ss-bubble.top{bottom:auto;top:calc(56px + env(safe-area-inset-top,0px))}
.ss-marquee{position:absolute;left:5%;right:5%;top:15%;z-index:23;text-align:center;padding:12px 8px;border-radius:14px;background:linear-gradient(180deg,#3a0c12,#16040a);border:3px solid #C99A2E;box-shadow:0 0 30px rgba(255,200,90,.55),inset 0 0 18px rgba(0,0,0,.7);animation:ssMq .7s cubic-bezier(.2,1.5,.4,1) both}
.ss-marquee::before{content:"";position:absolute;inset:5px;border-radius:10px;background:radial-gradient(circle,#FFF3B0 0 2.2px,transparent 3px) 0 0/14px 14px;-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;padding:4px;animation:ssBulbs .5s steps(2) infinite}
.ss-marquee span{position:relative;font:700 34px/1.05 PNOswald,Oswald,sans-serif;letter-spacing:.04em;background:linear-gradient(180deg,#fff,#FBE3A0 55%,#C99A2E);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 0 10px rgba(255,210,110,.8))}
@keyframes ssMq{0%{opacity:0;transform:scale(.4)}100%{opacity:1;transform:none}}
@keyframes ssBulbs{50%{opacity:.45}}
.ss-pip{position:absolute;left:10px;bottom:calc(14% + env(safe-area-inset-bottom,0px));z-index:24;width:34%;aspect-ratio:3/4;border-radius:12px;overflow:hidden;background:radial-gradient(ellipse at 50% 30%,#2b3550,#0b0e18);border:3px solid #fff;box-shadow:0 8px 24px rgba(0,0,0,.6);animation:ssPip .35s cubic-bezier(.2,1.5,.4,1) both}
.ss-pip img{position:absolute;left:50%;top:-4%;height:170%;transform:translateX(-50%)}
.ss-pip b{position:absolute;left:0;right:0;bottom:0;padding:4px 6px;background:#d3262e;color:#fff;font:700 12px/1 PNOswald,Oswald,sans-serif;letter-spacing:.12em;text-align:center}
@keyframes ssPip{0%{transform:scale(.3) rotate(-8deg);opacity:0}100%{transform:none;opacity:1}}
.ss-tree{position:absolute;left:-10%;bottom:13%;height:46%;width:auto;z-index:4;animation:ssIn .8s both}
.ss-title{position:absolute;left:0;right:0;top:34%;z-index:25;text-align:center;animation:ssTitle 3.6s ease both;pointer-events:none}
.ss-titleK{font-size:12px;font-weight:800;letter-spacing:.22em;color:rgba(255,255,255,.85)}
.ss-titleN{font:700 54px/1.05 PNOswald,Oswald,sans-serif;letter-spacing:.03em;background:linear-gradient(180deg,#fff,var(--tc) 60%,#B9832A);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 4px 12px rgba(0,0,0,.8));padding:4px 0}
.ss-titleA{font-size:14px;font-weight:600;color:#EDE6D3;text-shadow:0 2px 6px #000;padding:0 24px}
@keyframes ssTitle{0%{opacity:0;transform:scale(1.4);letter-spacing:.3em}15%{opacity:1;transform:scale(1)}80%{opacity:1}100%{opacity:0;transform:scale(.96)}}
.ss-big{position:absolute;left:0;right:0;top:20%;z-index:24;text-align:center;font:700 64px/1.14 PNOswald,Oswald,sans-serif;background:linear-gradient(180deg,#fff,var(--tc) 60%,#B9832A);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 4px 14px rgba(0,0,0,.85));animation:ssBig 2.4s cubic-bezier(.2,1.4,.4,1) both;pointer-events:none;padding:6px 0}
@keyframes ssBig{0%{opacity:0;transform:scale(.3) rotate(-6deg)}20%{opacity:1;transform:scale(1.08) rotate(2deg)}35%{transform:scale(1)}85%{opacity:1}100%{opacity:0}}
.ss-applause{position:absolute;left:50%;top:9%;transform:translateX(-50%);z-index:26;padding:6px 18px;border-radius:8px;background:#1a0505;border:2px solid #ff3030;color:#ff4a4a;font:700 22px/1 PNOswald,Oswald,sans-serif;letter-spacing:.2em;text-shadow:0 0 10px #ff2020,0 0 22px #ff2020;box-shadow:0 0 24px rgba(255,40,40,.6);animation:ssBlink .5s steps(2) infinite}
@keyframes ssBlink{0%{opacity:1}50%{opacity:.35}}
.ss-host{position:absolute;left:10px;bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:22;animation:ssHost .5s cubic-bezier(.2,1.3,.4,1) both}
@keyframes ssHost{0%{transform:translateX(-120%)}100%{transform:none}}
.ss-bubble{position:absolute;left:12px;right:12px;bottom:calc(120px + env(safe-area-inset-bottom,0px));z-index:23;max-width:440px;margin:0 auto;background:#FFFDF6;color:#151515;border:3px solid #151515;border-radius:18px;padding:10px 14px;font-weight:700;font-size:15.5px;line-height:1.35;box-shadow:0 8px 0 rgba(0,0,0,.35);animation:ssPop .35s cubic-bezier(.3,1.7,.55,1) both}
.ss-bubble.host{left:96px;bottom:calc(40px + env(safe-area-inset-bottom,0px))}
@keyframes ssPop{0%{transform:scale(.5);opacity:0}100%{transform:scale(1);opacity:1}}
@keyframes ssIn{0%{opacity:0;transform:translateY(20px)}100%{opacity:1;transform:none}}
.ss-curtain{position:absolute;inset:0;z-index:19;pointer-events:none}
.ss-curtain i{position:absolute;top:0;bottom:0;width:52%;background:repeating-linear-gradient(90deg,#5a0610 0 18px,#8d0d1c 18px 30px,#5a0610 30px 44px);box-shadow:inset 0 -40px 60px rgba(0,0,0,.6);animation:ssCurL 1.6s cubic-bezier(.6,0,.3,1) .2s forwards}
.ss-curtain i:first-child{left:0}.ss-curtain i:last-child{right:0;animation-name:ssCurR}
@keyframes ssCurL{to{transform:translateX(-100%)}}@keyframes ssCurR{to{transform:translateX(100%)}}
.ss-tally{position:absolute;left:10px;right:10px;bottom:calc(10px + env(safe-area-inset-bottom,0px));z-index:24;display:flex;align-items:center;gap:10px;padding:7px 10px;border-radius:14px;background:linear-gradient(180deg,rgba(28,10,6,.92),rgba(10,4,2,.92));border:2px solid #C99A2E;box-shadow:0 0 22px rgba(255,190,80,.35);animation:ssIn .4s ease both}
.ss-tallyL{font:700 13px/1 PNOswald,Oswald,sans-serif;letter-spacing:.14em;color:#FBE3A0;text-align:center;min-width:64px}
.ss-tallyL b{display:block;margin-top:3px;font-size:24px;letter-spacing:.02em;color:#fff;text-shadow:0 0 12px #ffb840;animation:ssPop .45s cubic-bezier(.3,1.8,.5,1) both}
.ss-tallyR{flex:1;display:flex;justify-content:space-between;gap:4px}
.ss-tallyR span{flex:1;max-width:40px;aspect-ratio:1;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:19px;background:rgba(255,255,255,.06);border:1.5px dashed rgba(255,255,255,.25);filter:grayscale(1) brightness(.45);opacity:.6}
.ss-tallyR span img{width:78%;height:78%;object-fit:contain}
.ss-tallyR span.on{filter:none;opacity:1;border:2px solid #F7C948;background:radial-gradient(circle,rgba(255,215,110,.35),rgba(255,215,110,.05));box-shadow:0 0 10px rgba(255,200,80,.6)}
.ss-tallyR span.new{animation:ssLootIn .6s cubic-bezier(.3,1.9,.5,1) both}
@keyframes ssLootIn{0%{transform:scale(2.2) rotate(-20deg)}100%{transform:none}}
.ss-target{position:absolute;z-index:7;aspect-ratio:1;transform:translate(-50%,-50%);pointer-events:none;animation:ssPop .4s cubic-bezier(.3,1.7,.5,1) both}
.ss-target i{position:absolute;inset:0;border-radius:50%;border:3px solid #ff3b3b;box-shadow:0 0 14px #ff2a2a,inset 0 0 14px rgba(255,40,40,.5);background:linear-gradient(#ff3b3b,#ff3b3b) 50% 0/3px 22% no-repeat,linear-gradient(#ff3b3b,#ff3b3b) 50% 100%/3px 22% no-repeat,linear-gradient(#ff3b3b,#ff3b3b) 0 50%/22% 3px no-repeat,linear-gradient(#ff3b3b,#ff3b3b) 100% 50%/22% 3px no-repeat;animation:ssTgt 1.6s linear infinite}
.ss-target b{position:absolute;left:50%;top:-34px;transform:translateX(-50%);white-space:nowrap;padding:4px 9px;border-radius:6px;background:#ff2a2a;color:#fff;font:700 14px/1 PNOswald,Oswald,sans-serif;letter-spacing:.12em;box-shadow:0 0 14px rgba(255,40,40,.8);animation:ssBlink .6s steps(2) infinite}
@keyframes ssTgt{0%{transform:rotate(0) scale(1)}50%{transform:rotate(180deg) scale(.86)}100%{transform:rotate(360deg) scale(1)}}
.ss-glint{position:absolute;z-index:23;width:0;height:0;pointer-events:none}
.ss-glint i{position:absolute;left:-90px;top:-3px;width:180px;height:6px;border-radius:3px;background:linear-gradient(90deg,rgba(255,255,255,0),#fff 45%,#fff 55%,rgba(255,255,255,0));box-shadow:0 0 18px #ffe9a0;animation:ssGlint 1.5s cubic-bezier(.2,1.4,.4,1) both}
.ss-glint i+i{transform:rotate(90deg)}
.ss-glint s{position:absolute;left:-46px;top:-46px;width:92px;height:92px;border-radius:50%;background:radial-gradient(circle,#fff 0 12%,rgba(255,236,160,.9) 22%,rgba(255,200,80,0) 70%);animation:ssGlintC 1.5s ease both}
.ss-glint b{position:absolute;left:28px;top:-120px;font:700 64px/1 PNOswald,Oswald,sans-serif;color:#FFE27A;-webkit-text-stroke:3px #2a1600;text-shadow:0 5px 0 #2a1600,0 0 26px rgba(255,210,90,.9);transform:rotate(-12deg);animation:ssPang .9s cubic-bezier(.2,1.8,.4,1) both;white-space:nowrap}
@keyframes ssGlint{0%{opacity:0;scale:0 1}18%{opacity:1;scale:1.25 1}100%{opacity:0;scale:.6 1;rotate:45deg}}
@keyframes ssGlintC{0%{opacity:0;transform:scale(.2)}15%{opacity:1;transform:scale(1.3)}100%{opacity:0;transform:scale(.8)}}
@keyframes ssPang{0%{opacity:0;transform:rotate(-12deg) scale(.2)}60%{opacity:1;transform:rotate(-8deg) scale(1.15)}100%{opacity:1;transform:rotate(-12deg) scale(1)}}
.ss-sign{position:absolute;left:13%;right:13%;top:18.5%;height:11.5%;z-index:2;border-radius:12px;padding:8px;background:linear-gradient(180deg,#6b4310,#2a1704);box-shadow:0 0 34px rgba(255,190,80,.45),inset 0 0 0 2px #E8B04A;animation:ssIn .6s ease both}
.ss-sign:before,.ss-sign:after{content:"";position:absolute;inset:3px;border-radius:10px;background:radial-gradient(circle,#FFF6C8 0 2.2px,#FFC23A 3px,rgba(255,180,40,0) 4.4px) 0 0/13px 13px;-webkit-mask:linear-gradient(#000,#000) content-box,linear-gradient(#000,#000);-webkit-mask-composite:xor;mask-composite:exclude;padding:5px;animation:ssBulb .5s steps(2) infinite}
.ss-sign:after{background-position:6.5px 6.5px;animation-delay:.25s}
@keyframes ssBulb{0%{opacity:1}50%{opacity:.15}100%{opacity:1}}
.ss-signIn{position:absolute;inset:11px;border-radius:6px;background:radial-gradient(ellipse at 50% 40%,#3a1206,#120502 80%);display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden}
.ss-signIn b{font:700 34px/1 PNOswald,Oswald,sans-serif;letter-spacing:.12em;color:#FFE7A0;text-shadow:0 0 8px #ffb02a,0 0 22px #ff8a00}
.ss-signIn span{margin-top:3px;font:700 10px/1 PNOswald,Oswald,sans-serif;letter-spacing:.38em;color:#ff9a6a;text-shadow:0 0 8px #ff4a2a}
`;
