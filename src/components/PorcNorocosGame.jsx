import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { audioCtx, loadSnd, playSnd, unlockAudio, useXmasSound } from "./xmasAudio";
import { PIGS, PORC_VALUES } from "../services/porcNorocosLogic";
import { PORC_LINES, pickLine, fillLine } from "./porcNorocosLines";

// ═════════════════════════════════════════════════════════════════
// 🐷 PORCUL NOROCOS — ecranul jocului (Sezonul 4 · Etapa 4).
// Telefonul doar AFIȘEAZĂ: valorile vin de la `adapter` (server în aplicație,
// logică locală în demo) abia după fiecare alegere confirmată.
// Grafica și sunetele: ale lui Lu (ChatGPT / Pixabay / Suno). Nu se deformează
// imaginile: totul se scalează proporțional.
// ═════════════════════════════════════════════════════════════════

const PIG_NAME = Object.fromEntries(PIGS.map((p) => [p.id, p.name]));
const PEN_RATIO = 595 / 1100;
// Locurile din țarc: fx = poziția pe lățimea ecranului, y = unde stau copitele
// (în % din înălțimea țarcului), h = înălțimea porcului față de țarc.
const SLOTS = [
  { fx: 0.33, y: 46, h: 0.36, z: 1 }, { fx: 0.67, y: 46, h: 0.36, z: 1 },
  { fx: 0.17, y: 71, h: 0.44, z: 3 }, { fx: 0.5, y: 72, h: 0.45, z: 4 }, { fx: 0.83, y: 71, h: 0.44, z: 3 },
];
// Becurile din fundalul târgului (detectate automat), în % din imagine.
const LIGHTS = [[96.39,22.01],[94.34,19.08],[15.92,7.55],[24.41,21.22],[9.86,22.14],[77.93,21.61],[82.81,23.11],[85.06,23.24],[19.73,11.85],[17.68,8.98],[25.49,11.46],[29.79,9.83],[34.67,25],[5.86,5.79],[87.7,22.79],[33.69,8.4],[6.35,1.17],[32.32,24.48],[72.07,28.19],[37.4,25.52],[41.02,17.19],[12.79,9.44],[11.82,1.11],[42.58,25.39],[28.61,17.38],[52.64,25.26],[22.27,32.49],[18.55,20.44],[47.66,26.43],[21.68,9.77],[44.14,26.76],[68.95,27.67],[21.88,30.99],[40.04,22.59],[28.71,5.86],[8.11,30.4],[91.11,29.88],[94.34,29.69],[11.13,30.53],[25.2,36.39],[38.67,21.42],[45.51,28.71],[25.1,8.66],[17.48,30.4],[26.27,31.12],[88.96,30.53],[91.6,27.34],[26.86,21.03],[80.66,27.47],[54.1,26.76]];
const TEAM_COLOR = { santa: "#FF5A5F", grinch: "#7BD957" };
const TEAM_NAME = { santa: "TEAM SANTA", grinch: "TEAM GRINCH" };
const REVEAL_AT = 3080; // lovitura de cinel din porc_tobe.mp3
const SFX = ["porc_pasi", "porc_tobe", "porc_monede", "sfx_lose", "sfx_whoosh", "pg_boing", "pg_whistle", "sfx_fanfare_santa", "sfx_fanfare_grinch",
  ...PIGS.flatMap((p) => [`porc_oink_${p.id}`, `porc_guitat_${p.id}`])];

// ── Muzica de fundal: un singur <audio> (nu se decodează tot cântecul în memorie),
//    trecut prin Web Audio ca să-i putem coborî volumul și pe iPhone. ──
// Muzica rămâne mereu în prim-plan; efectele merg mai încet, pe fundal (cerința lui Lu).
const MUSIC_VOL = 0.5, SFX_VOL = 0.5, DUCK_SCENE = 0.85, DUCK_DRUM = 0.7;
const MUS = { el: null, gain: null, url: "", vol: MUSIC_VOL, level: 1, on: false };
function rampMusic(target, ms) {
  const ctx = audioCtx();
  if (MUS.gain && ctx) {
    const t = ctx.currentTime, g = MUS.gain.gain;
    try { g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(target, t + ms / 1000); } catch { /* fără sunet */ }
  } else if (MUS.el) { try { MUS.el.volume = Math.max(0, Math.min(1, target)); } catch { /* iOS */ } }
}
export function musicStart(url, vol = MUSIC_VOL) {
  const ctx = audioCtx();
  if (!MUS.el || MUS.url !== url) {
    if (MUS.el) { try { MUS.el.pause(); } catch { /* deja oprit */ } }
    const el = new Audio(); el.src = url; el.loop = true; el.preload = "auto"; el.setAttribute("playsinline", "");
    MUS.el = el; MUS.url = url; MUS.gain = null;
    if (ctx) { try { const src = ctx.createMediaElementSource(el); const g = ctx.createGain(); g.gain.value = 0; src.connect(g).connect(ctx.destination); MUS.gain = g; } catch { MUS.gain = null; } }
  }
  MUS.vol = vol; MUS.on = true;
  try { const p = MUS.el.play(); if (p && p.catch) p.catch(() => {}); } catch { /* fără sunet */ }
  rampMusic(MUS.vol * MUS.level, 1400);
}
export function musicDuck(level, ms = 400) { MUS.level = level; if (MUS.on) rampMusic(MUS.vol * level, ms); }
export function musicStop(ms = 400) {
  MUS.on = false; if (!MUS.el) return; rampMusic(0, ms);
  const el = MUS.el; setTimeout(() => { if (!MUS.on) { try { el.pause(); } catch { /* deja oprit */ } } }, ms + 80);
}

function seeded(seed) {
  let h = 2166136261; for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function preload(src) { if (!src) return; const i = new Image(); i.decoding = "async"; i.src = src; }

// ── Ninsoare (canvas, ușoară pentru telefon) ──
export function Snow({ heavy = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current; if (!cv) return undefined; const g = cv.getContext("2d"); if (!g) return undefined;
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let W = 0, H = 0, flakes = [], raf = 0, last = performance.now(), alive = true;
    const mk = (any) => { const z = Math.random(); return { x: Math.random() * W, y: any ? Math.random() * H : -8, r: 0.7 + z * 2.4, v: 16 + z * 52, dr: (Math.random() - 0.5) * 16, ph: Math.random() * 6.28, a: 0.3 + z * 0.6 }; };
    const size = () => {
      const r = cv.getBoundingClientRect(); W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(((W * H) / (reduce ? 9000 : 3400)) * (heavy ? 1.8 : 1)); flakes = Array.from({ length: n }, () => mk(true));
    };
    const tick = (now) => {
      if (!alive) return; const dt = Math.min(0.05, (now - last) / 1000); last = now;
      g.clearRect(0, 0, W, H); g.fillStyle = "#fff";
      for (const f of flakes) {
        f.y += f.v * dt; f.ph += dt * 1.3; f.x += (f.dr + Math.sin(f.ph) * 10) * dt;
        if (f.y > H + 6) Object.assign(f, mk(false)); if (f.x < -6) f.x = W + 6; else if (f.x > W + 6) f.x = -6;
        g.globalAlpha = f.a; g.beginPath(); g.arc(f.x, f.y, f.r, 0, 6.2832); g.fill();
      }
      raf = requestAnimationFrame(tick);
    };
    size(); raf = requestAnimationFrame(tick);
    const ro = new ResizeObserver(size); ro.observe(cv);
    return () => { alive = false; cancelAnimationFrame(raf); ro.disconnect(); };
  }, [heavy]);
  // stilul stă pe element (nu doar în CSS-ul Porcului): Colindătorii și Șampania folosesc același Snow
  // fără CSS-ul de aici — fără mărime fixă, canvasul creștea la fiecare redimensionare și bloca telefonul
  return <canvas ref={ref} className="pn-snow" aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", zIndex: 15, pointerEvents: "none" }} />;
}

// ── Bula de dialog (textul apare literă cu literă; atingerea îl afișează tot) ──
function Bubble({ name, team, text, tail = "right" }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0); const id = setInterval(() => setN((k) => { if (k >= text.length) { clearInterval(id); return k; } return k + 2; }), 26);
    return () => clearInterval(id);
  }, [text]);
  return (
    <div className={`pn-bubble pn-tail-${tail}`} onClick={() => setN(text.length)} role="status">
      <b style={{ color: TEAM_COLOR[team] || "#C99A2E" }}>{name}</b>
      <span>{text.slice(0, n)}<span className="pn-ghost">{text.slice(n)}</span></span>
    </div>
  );
}

// ── Negustorul (cele 3 ipostaze stau una peste alta: schimbarea e instantă) ──
function Buyer({ code, pose = "neutru", mode, base, height, style }) {
  return (
    <div className={`pn-buyer pn-buyer-${mode}`} style={{ height, width: (height * 2) / 3, ...style }}>
      <div className={`pn-walk ${mode === "in" || mode === "out" ? "on" : ""}`}>
        {["neutru", "victorie", "infrangere"].map((k) => (
          <img key={k} src={`${base}/${code}_${k}.webp`} alt="" draggable={false} style={{ opacity: pose === k ? 1 : 0 }} />
        ))}
      </div>
    </div>
  );
}

function Mud({ n = 12 }) {
  const bits = useMemo(() => Array.from({ length: n }, (_, i) => { const a = Math.PI + (i / (n - 1)) * Math.PI; const d = 40 + Math.random() * 70; return { dx: Math.cos(a) * d, dy: Math.sin(a) * d * 0.9 - 10, s: 6 + Math.random() * 10, dl: Math.random() * 0.08 }; }), [n]);
  return <div className="pn-mud">{bits.map((b, i) => <i key={i} style={{ width: b.s, height: b.s * 0.8, "--dx": `${b.dx}px`, "--dy": `${b.dy}px`, animationDelay: `${b.dl}s` }} />)}</div>;
}

function Rain({ points, coin, fall }) {
  const conf = points >= 15 ? (points === 20 ? 70 : 26) : 0;
  const coins = { 20: 44, 15: 22, 10: 9, 5: 4, 0: 0 }[points] ?? 0;
  const items = useMemo(() => [
    ...Array.from({ length: coins }, () => ({ k: "c", l: Math.random() * 100, d: Math.random() * 1.6, t: 1.5 + Math.random() * 1.4, s: 22 + Math.random() * 26, r: Math.random() * 900 - 450 })),
    ...Array.from({ length: conf }, () => ({ k: "f", l: Math.random() * 100, d: Math.random() * 1.2, t: 2 + Math.random() * 1.8, s: 6 + Math.random() * 6, r: Math.random() * 1080 - 540, c: ["#F3D57E", "#FF5A5F", "#7BD957", "#FFFFFF", "#6EC3FF"][Math.floor(Math.random() * 5)] })),
  ], [coins, conf]);
  return (
    <div className="pn-rain" aria-hidden="true">
      {points === 20 && <div className="pn-flash" />}
      {items.map((it, i) => it.k === "c"
        ? <img key={i} src={coin} alt="" className="pn-drop" style={{ left: `${it.l}%`, width: it.s, "--t": `${it.t}s`, "--d": `${it.d}s`, "--r": `${it.r}deg`, "--fall": `${fall}px` }} />
        : <i key={i} className="pn-drop pn-conf" style={{ left: `${it.l}%`, width: it.s, height: it.s * 1.6, background: it.c, "--t": `${it.t}s`, "--d": `${it.d}s`, "--r": `${it.r}deg`, "--fall": `${fall}px` }} />)}
    </div>
  );
}

export default function PorcNorocosGame({
  adapter, me, cast = {}, assetBase = "/s4/porc", figureBase = "/s4/personaje", avatarBase = "/avatars/s4/mini", audioBase = "/s4/audio",
  lines = PORC_LINES, layoutSeed = "porc", skipIntro = false, introExtra = null, resultExtra = null, onReplay, onDone, onClose,
  errorText = defaultErrorText,
}) {
  const rootRef = useRef(null);
  const [box, setBox] = useState({ W: 390, H: 760 });
  const [entered, setEntered] = useState(skipIntro);
  const [view, setView] = useState(null);      // ultima stare de la server
  const [shown, setShown] = useState(null);    // ce se vede (actualizat după animații)
  const [sel, setSel] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [scene, setScene] = useState(null);
  const [riskMode, setRiskMode] = useState(false);
  const [fx, setFx] = useState(null);
  const [shake, setShake] = useState(false);
  const timers = useRef([]);
  const slotRefs = useRef({});
  const coinRef = useRef(null);
  const drum = useRef(null);
  const { on: soundOn, toggle: toggleSound } = useXmasSound();
  const soundRef = useRef(soundOn); soundRef.current = soundOn;
  const A = assetBase;
  const coinSrc = `${A}/moneda.webp`;
  const musicUrl = `${audioBase}/porc_muzica.mp3`;
  const snd = (n, v = 0.8) => playSnd(n, soundRef.current, v * SFX_VOL);
  const at = (ms, fn) => { timers.current.push(setTimeout(fn, ms)); };
  const clearT = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  const who = (id) => cast[id] || { name: id, figureCode: id, team: "" };

  // Mărimea ecranului
  useLayoutEffect(() => {
    const el = rootRef.current; if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setBox({ W: Math.round(e.contentRect.width), H: Math.round(e.contentRect.height) }));
    ro.observe(el); return () => ro.disconnect();
  }, []);

  // Încărcare + preîncărcare imagini și sunete
  useEffect(() => {
    let alive = true;
    [`${A}/fundal_targ.webp`, `${A}/tarc.webp`, `${A}/tarc_fata.webp`, coinSrc, ...PIGS.flatMap((p) => [`${A}/porc_${p.id}.webp`, `${A}/porc_${p.id}_vandut.webp`])].forEach(preload);
    if (me?.figureCode) ["neutru", "victorie", "infrangere"].forEach((k) => preload(`${figureBase}/${me.figureCode}_${k}.webp`));
    SFX.forEach((n) => { loadSnd(n); });
    adapter.load().then((v) => {
      if (!alive) return; setView(v); setShown(v);
      if (v.phase === "done") { setEntered(true); setScene({ kind: "final", stage: "result", view: v }); }
    }).catch((e) => setErr(errorText(e?.code) || "Nu s-a putut încărca jocul."));
    if (skipIntro && soundRef.current) musicStart(musicUrl);
    return () => { alive = false; clearT(); musicStop(300); try { drum.current?.stop(); } catch { /* gata */ } };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Negustorul următor: îi preîncarc imaginile cât timp jucătorul alege
  useEffect(() => {
    const ids = [shown?.nextBuyer, view?.offerBuyer].filter(Boolean);
    ids.forEach((id) => ["neutru", "victorie", "infrangere"].forEach((k) => preload(`${figureBase}/${who(id).figureCode}_${k}.webp`)));
  }, [shown?.nextBuyer, view?.offerBuyer]); // eslint-disable-line react-hooks/exhaustive-deps

  // Oferta finală (și la revenirea în joc)
  useEffect(() => {
    if (entered && shown?.phase === "offer" && !scene && !riskMode && !busy) startOffer(shown);
  }, [entered, shown, scene, riskMode, busy]); // eslint-disable-line react-hooks/exhaustive-deps

  const layout = useMemo(() => {
    const rng = seeded(layoutSeed); const ids = PIGS.map((p) => p.id);
    for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
    return ids.map((id, i) => ({ id, slot: SLOTS[i], fd: (rng() * 6).toFixed(2), bd: (rng() * 2).toFixed(2) }));
  }, [layoutSeed]);

  function enter() {
    unlockAudio();
    if (soundRef.current) musicStart(musicUrl);
    setEntered(true);
    ["interlop", "betiv", "zburator"].forEach((id, i) => at(350 + i * 260, () => snd(`porc_oink_${id}`, 0.55)));
  }
  function onMute() {
    const next = !soundOn; toggleSound();
    if (next) { unlockAudio(); if (entered) musicStart(musicUrl); } else { musicStop(250); try { drum.current?.stop(); } catch { /* gata */ } }
  }
  function playH(name, vol) {
    const h = { src: null, dead: false, stop() { this.dead = true; try { this.src && this.src.stop(); } catch { /* gata */ } } };
    if (!soundRef.current) return h; const ctx = audioCtx(); if (!ctx) return h;
    loadSnd(name).then((b) => { if (!b || h.dead) return; try { const s = ctx.createBufferSource(); s.buffer = b; const g = ctx.createGain(); g.gain.value = vol * SFX_VOL; s.connect(g).connect(ctx.destination); s.start(); h.src = s; } catch { /* fără sunet */ } });
    return h;
  }

  // ── Selectare porc ──
  const picking = shown && (shown.phase === "pick" || (shown.phase === "offer" && riskMode));
  const canTap = (id) => !!shown && !scene && !busy && shown.unsold?.includes(id) && (shown.phase === "sell" || picking);
  function tapPig(id) {
    if (!canTap(id)) return; unlockAudio();
    setSel(id); snd(`porc_oink_${id}`, 0.85);
  }

  // Eroare de la server: arăt mesajul și, dacă serverul a trimis starea reală, o afișez pe aceea.
  function syncErr(e) {
    if (e?.view) { setView(e.view); setShown(e.view); setSel(null); setRiskMode(false); if (e.view.phase === "done") setScene({ kind: "final", stage: "result", view: e.view }); }
    setErr(errorText(e?.code) || "Nu s-a putut trimite alegerea. Încearcă din nou.");
  }

  // ── Vânzare ──
  async function sell() {
    if (!sel || busy || !view) return; setBusy(true); setErr("");
    try {
      const v = await adapter.sell(sel, view.step);
      const sale = v.sold[v.sold.length - 1];
      setView(v); setSel(null); runSale(sale, v);
    } catch (e) { syncErr(e); }
    setBusy(false);
  }
  function runSale(sale, nv) {
    clearT();
    const b = lines.buyers[sale.buyer] || {};
    const verdict = sale.value >= 15 ? b.bun : sale.value <= 5 ? b.prost : pickLine(lines.mijloc);
    setScene({ kind: "sale", sale, nv, line: b.vine || "Dă porcu' încoa'!", verdict: verdict || "Hai, gata.", stage: "enter", hopped: false });
    musicDuck(DUCK_SCENE); snd("porc_pasi", 1);
    at(520, () => { setScene((s) => s && { ...s, hopped: true }); snd("pg_boing", 0.3); });
    at(1250, () => setScene((s) => s && { ...s, stage: "talk" }));
    at(3900, () => { setScene((s) => s && { ...s, stage: "sold" }); snd(`porc_guitat_${sale.pig}`, 0.95); if (sale.pig === "lux") snd("pg_whistle", 0.45); });
    at(4650, () => { setScene((s) => s && { ...s, stage: "flip" }); snd("sfx_whoosh", 0.4); });
    at(5300, () => { setScene((s) => s && { ...s, stage: "verdict" }); if (sale.value >= 15) snd("sfx_lose", 0.32); else snd("porc_monede", sale.value === 10 ? 0.45 : 0.75); });
    at(8300, () => { setScene((s) => s && { ...s, stage: "exit" }); flyCoin(sale.value); snd("porc_pasi", 0.6); });
    at(9500, () => endSale(nv));
  }
  function endSale(nv) { clearT(); setScene(null); setShown(nv); musicDuck(1); }
  function flyCoin(value) {
    const el = coinRef.current, slot = slotRefs.current[value];
    if (!el || !slot || !el.animate) return;
    const a = el.getBoundingClientRect(), b = slot.getBoundingClientRect();
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    el.animate([{ transform: "translate(0,0) scale(1)" }, { transform: `translate(${dx}px,${dy}px) scale(${b.width / a.width})` }], { duration: 900, easing: "cubic-bezier(.55,-0.25,.6,1)", fill: "forwards" });
  }

  // ── Oferta ──
  function startOffer(nv) {
    clearT();
    const id = nv.offerBuyer; const b = lines.buyers[id] || {};
    setScene({ kind: "offer", buyer: id, line: fillLine(b.oferta || "Îți dau {x} PCT pe porcu' rămas.", nv.offer), stage: "enter", pose: "neutru" });
    musicDuck(DUCK_SCENE); snd("porc_pasi", 1);
    at(1250, () => setScene((s) => (s && s.kind === "offer" ? { ...s, stage: "talk" } : s)));
  }
  function risk() {
    if (busy) return; clearT();
    setScene((s) => s && { ...s, stage: "leave", line: pickLine(lines.refuz), pose: "infrangere" });
    at(1900, () => { setScene((s) => s && { ...s, stage: "out" }); snd("porc_pasi", 0.6); });
    at(3000, () => { setScene(null); setRiskMode(true); musicDuck(1); });
  }
  async function accept() {
    if (busy || !view) return; setBusy(true); setErr("");
    try {
      const v = await adapter.decide({ accept: true }, view.step);
      setView(v); clearT(); snd("porc_monede", 0.6);
      setScene((s) => s && { ...s, stage: "deal", line: pickLine(lines.accept), pose: "victorie" });
      at(1700, () => { setScene((s) => s && { ...s, stage: "out" }); snd("porc_pasi", 0.6); });
      at(2700, () => startFinal(v));
      onDone && onDone(v.points);
    } catch (e) { syncErr(e); }
    setBusy(false);
  }
  async function takeHome() {
    if (!sel || busy || !view) return; setBusy(true); setErr("");
    try {
      const v = await adapter.decide({ pig: sel }, view.step);
      setView(v); setSel(null); setRiskMode(false); startFinal(v);
      onDone && onDone(v.points);
    } catch (e) { syncErr(e); }
    setBusy(false);
  }

  // ── Finalul ──
  function startFinal(v) {
    clearT(); setScene({ kind: "final", stage: "drum", view: v }); musicDuck(DUCK_DRUM, 500);
    drum.current = playH("porc_tobe", 0.95);
    at(REVEAL_AT, () => revealFinal(v, false));
  }
  function revealFinal(v, skipped) {
    clearT(); if (skipped) { try { drum.current?.stop(); } catch { /* gata */ } }
    setShown(v); setScene({ kind: "final", stage: "reveal", view: v });
    const p = v.points;
    if (p >= 15) { snd(`sfx_fanfare_${me?.team === "grinch" ? "grinch" : "santa"}`, 0.8); snd("porc_monede", 0.55); }
    else if (p === 0) snd("sfx_lose", 0.36); else snd("porc_monede", p === 10 ? 0.7 : 0.5);
    at(skipped ? 250 : 1000, () => {
      setScene({ kind: "final", stage: "result", view: v }); setFx({ points: p, n: Date.now() });
      if (p === 0) { setShake(true); at(650, () => setShake(false)); }
    });
    at(5400, () => musicDuck(1, 1500));
  }
  function skip() {
    if (!scene) return;
    if (scene.kind === "sale") endSale(scene.nv);
    else if (scene.kind === "final" && scene.stage === "drum") revealFinal(scene.view, true);
    else if (scene.kind === "offer" && scene.stage === "enter") { clearT(); setScene((s) => s && { ...s, stage: "talk" }); }
    else if (scene.kind === "offer" && (scene.stage === "leave" || scene.stage === "out")) { clearT(); setScene(null); setRiskMode(true); musicDuck(1); }
  }

  // ── Dimensiuni ──
  const { W, H } = box;
  const panelH = Math.round(Math.max(112, Math.min(140, H * 0.16)));
  const penW = Math.min(W * 1.36, 660), penH = penW * PEN_RATIO;
  const slotLeft = (fx) => `${((fx * W - (W - penW) / 2) / penW) * 100}%`;
  const penBottom = panelH - penH * 0.07;
  const bgScale = Math.max(W / 1024, H / 1536), bgW = 1024 * bgScale, bgH = 1536 * bgScale;
  const final = scene?.kind === "final" ? scene : null;
  const saleSc = scene?.kind === "sale" ? scene : null;
  const offerSc = scene?.kind === "offer" ? scene : null;
  const soldMap = Object.fromEntries((shown?.sold || []).map((s) => [s.value, s]));
  const stepTxt = !shown ? "" : final || shown.phase === "done" ? "Târgul s-a închis" : shown.phase === "sell" ? `Vânzarea ${Math.min(3, shown.sold.length + 1)} din 3` : picking ? "Alegi porcul pe care-l iei acasă" : shown.phase === "offer" ? "Oferta finală" : "Alegi porcul pe care-l iei acasă";
  const buyerH = Math.min(H * 0.47, 430);
  const fpigH = Math.min(H * 0.25, 230);
  const finalPigH = Math.min(H * 0.23, 210);
  const bubbleTop = 140;
  const coinTop = Math.max(H * 0.36, 272);
  const coinSize = Math.min(H * 0.15, 118);
  const remainingVals = shown?.remainingValues || (shown?.phase !== "sell" && shown ? PORC_VALUES.filter((v) => !soldMap[v]) : null);

  const showSkip = (saleSc && saleSc.stage !== "exit") || (final && final.stage === "drum") || (offerSc && offerSc.stage !== "talk" && offerSc.stage !== "deal");
  const nb = shown?.nextBuyer ? who(shown.nextBuyer) : null;

  return (
    <div ref={rootRef} className={`pn-root ${shake ? "pn-shake" : ""}`}>
      <style>{css(A)}</style>

      {/* Fundal + becuri care pâlpâie */}
      <div className={`pn-bg ${fx?.points === 0 ? "sad" : ""}`} style={{ width: bgW, height: bgH, left: (W - bgW) / 2, top: (H - bgH) / 2 }}>
        <img src={`${A}/fundal_targ.webp`} alt="" draggable={false} />
        {LIGHTS.map(([x, y], i) => <i key={i} className="pn-bulb" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${(i * 0.37) % 3}s`, animationDuration: `${1.6 + (i % 5) * 0.45}s` }} />)}
      </div>
      <div className="pn-vign" />

      {/* Țarcul */}
      <div className={`pn-pen ${final ? "dim" : ""}`} style={{ width: penW, height: penH, bottom: penBottom }}>
        <img className="pn-pen-back" src={`${A}/tarc.webp`} alt="" draggable={false} />
        {entered && layout.map(({ id, slot, fd, bd }, i) => {
          const visible = !!shown && shown.unsold?.includes(id) && !final;
          const leaving = saleSc && saleSc.sale.pig === id && saleSc.hopped;
          if (!visible && !leaving) return null;
          const isSel = sel === id;
          return (
            <button key={id} type="button" aria-label={PIG_NAME[id]} onClick={() => tapPig(id)} disabled={!canTap(id)}
              className={`pn-pig ${isSel ? "sel" : ""} ${leaving ? "leave" : ""} ${picking ? "pickable" : ""}`}
              style={{ left: slotLeft(slot.fx), top: `${slot.y}%`, height: penH * slot.h, zIndex: slot.z, "--ed": `${i * 0.12}s`, "--fd": `${fd}s`, "--bd": `${bd}s` }}>
              <span className="ent"><span className="lift"><span className="fid"><img src={`${A}/porc_${id}.webp`} alt="" draggable={false} /></span></span></span>
              <span className="pn-hit" />
              {isSel && <span className="pn-mark"><span>{PIG_NAME[id]}</span></span>}
            </button>
          );
        })}
        <img className="pn-pen-front" src={`${A}/tarc_fata.webp`} alt="" draggable={false} />
      </div>

      {/* Scena: negustor, porc, monedă */}
      {(saleSc || offerSc) && <div className="pn-dim" />}
      {saleSc && (() => {
        const s = saleSc, b = who(s.sale.buyer), v = s.sale.value;
        const pose = s.stage === "verdict" || s.stage === "exit" ? (v >= 15 ? "victorie" : v <= 5 ? "infrangere" : "neutru") : "neutru";
        const late = ["sold", "flip", "verdict", "exit"].includes(s.stage);
        return (
          <>
            <Buyer code={b.figureCode} pose={pose} base={figureBase} height={buyerH} mode={s.stage === "enter" ? "in" : s.stage === "exit" ? "out" : "stay"} style={{ right: -W * 0.03, bottom: H * 0.075 }} />
            {s.hopped && (
              <div className={`pn-fpig ${s.stage === "exit" ? "out" : ""}`} style={{ left: W * 0.01, bottom: H * 0.08, height: fpigH }}>
                <div className="hop">
                  <img key={late ? "v" : "n"} className={late ? "pop" : ""} src={`${A}/porc_${s.sale.pig}${late ? "_vandut" : ""}.webp`} alt={PIG_NAME[s.sale.pig]} draggable={false} />
                </div>
                {s.stage === "sold" && <Mud />}
              </div>
            )}
            {s.stage !== "enter" && s.stage !== "exit" && (
              <div className="pn-bwrap" style={{ top: bubbleTop }}>
                <Bubble name={b.name} team={b.team} text={s.stage === "verdict" ? s.verdict : s.line} />
              </div>
            )}
            {["flip", "verdict", "exit"].includes(s.stage) && (
              <div className={`pn-rcoin ${s.stage === "exit" ? "going" : ""}`} style={{ left: W * 0.4, top: coinTop }}>
                <div className="pn-rcap">{PIG_NAME[s.sale.pig]} valora</div>
                <div ref={coinRef} className="pn-rcoin-fly" style={{ width: coinSize, height: coinSize }}>
                  <div className="pn-flip"><img src={coinSrc} alt="" /><span>{v}</span></div>
                </div>
              </div>
            )}
          </>
        );
      })()}
      {offerSc && (() => {
        const s = offerSc, b = who(s.buyer);
        return (
          <>
            <Buyer code={b.figureCode} pose={s.pose} base={figureBase} height={buyerH * 0.92} mode={s.stage === "enter" ? "in" : s.stage === "out" ? "out" : "stay"} style={{ right: -W * 0.05, bottom: panelH - 20 }} />
            {s.stage !== "enter" && s.stage !== "out" && (
              <div className="pn-bwrap" style={{ top: bubbleTop }}><Bubble name={b.name} team={b.team} text={s.line} /></div>
            )}
          </>
        );
      })()}

      {/* Finalul */}
      {final && (() => {
        const v = final.view, ids = Object.keys(v.reveal || {}), revealed = final.stage !== "drum";
        return (
          <>
            <div className={`pn-night ${revealed ? "lit" : ""}`} />
            {ids.map((id, i) => {
              const val = v.reveal[id], kept = v.keptPig === id;
              const mood = !revealed ? "shiver" : kept ? (val >= 10 ? "joy" : "sad") : "";
              return (
                <div key={id} className="pn-fin" style={{ left: `${i === 0 ? 27 : 73}%`, bottom: final.stage === "result" ? H * 0.5 : H * 0.27, height: finalPigH }}>
                  <div className="pn-spot" />
                  {kept && <div className="pn-mine">AL TĂU</div>}
                  <div className={`pn-fin-pig ${mood}`}><img src={`${A}/porc_${id}.webp`} alt={PIG_NAME[id]} draggable={false} /></div>
                  {revealed && (
                    <div className={`pn-fcoin ${kept || v.decision === "accept" ? "" : "other"}`} style={{ width: Math.min(H * 0.12, 96), height: Math.min(H * 0.12, 96) }}>
                      <div className="pn-flip"><img src={coinSrc} alt="" /><span>{val}</span></div>
                    </div>
                  )}
                  <div className="pn-fin-name">{PIG_NAME[id]}</div>
                </div>
              );
            })}
            {final.stage === "drum" && <div className="pn-drumtxt">{v.decision === "accept" ? `Ai bătut palma pe ${v.points} PCT… ce era în țarc?` : "Ce porc iei acasă?"}</div>}
            {final.stage === "result" && (() => {
              const p = v.points, other = ids.find((id) => id !== v.keptPig);
              const mePose = p >= 15 ? "victorie" : p <= 5 ? "infrangere" : "neutru";
              return (
                <div className="pn-card">
                  {me?.figureCode && <img className="pn-card-fig" src={`${figureBase}/${me.figureCode}_${mePose}.webp`} alt="" draggable={false} style={{ height: Math.min(H * 0.25, 200) }} />}
                  <div className="pn-card-title">{v.decision === "accept" ? "AI BĂTUT PALMA" : lines.finalTitle[p]}</div>
                  <div className="pn-card-pts"><img src={coinSrc} alt="" />+{p}<small>PCT</small></div>
                  <div className="pn-card-txt">
                    {v.decision === "accept"
                      ? `În țarc rămăseseră: ${ids.map((id) => `${PIG_NAME[id]} ${v.reveal[id]}`).join(" · ")}.`
                      : `${lines.final[p]}${other ? ` ${PIG_NAME[other]} valora ${v.reveal[other]}.` : ""}`}
                  </div>
                  <div className="pn-card-actions">
                    {onReplay && <button type="button" className="pn-btn gold" onClick={onReplay}>JOACĂ DIN NOU</button>}
                    {resultExtra}
                  </div>
                </div>
              );
            })()}
          </>
        );
      })()}

      <Snow heavy={fx?.points === 0} />

      {/* Antet + tabla cu valori */}
      <div className="pn-garland" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ left: `${3 + i * 7.2}%`, top: `${6 + Math.sin(i * 0.9) * 4 + (i % 2) * 3}px`, animationDelay: `${(i * 0.29) % 2}s` }} className={`b${i % 4}`} />)}</div>
      <div className="pn-head">
        <div>
          <div className="pn-title">PORCUL NOROCOS</div>
          <div className="pn-step">{stepTxt}</div>
        </div>
        <div className="pn-headbtns">
          <button type="button" className="pn-mute" onClick={onMute} aria-label={soundOn ? "Oprește sunetul" : "Pornește sunetul"}>{soundOn ? "🔊" : "🔇"}</button>
          {onClose && <button type="button" className="pn-mute" onClick={onClose} aria-label="Închide">✕</button>}
        </div>
      </div>
      <div className={`pn-board ${final ? "hide" : ""} ${saleSc || offerSc ? "dimmed" : ""}`}>
        {PORC_VALUES.map((v) => {
          const s = soldMap[v];
          return (
            <div key={v} ref={(el) => { slotRefs.current[v] = el; }} className={`pn-slot ${s ? "sold" : ""}`}>
              <img src={coinSrc} alt="" className="pn-slot-coin" />
              <span className="pn-slot-val">{v}</span>
              {s && <img className="pn-slot-pig" src={`${A}/porc_${s.pig}.webp`} alt={PIG_NAME[s.pig]} />}
            </div>
          );
        })}
      </div>

      {showSkip && <button type="button" className="pn-skip" onClick={skip}>SKIP ⏭</button>}

      {/* Panoul de jos */}
      {entered && shown && !final && (!scene || (offerSc && (offerSc.stage === "talk"))) && (
        <div className="pn-panel" style={{ minHeight: panelH - 14 }}>
          {err && <div className="pn-err">{err}</div>}
          {offerSc ? (
            <>
              <div className="pn-ptxt">Rămân porcii de <b>{remainingVals?.join(" și ")} PCT</b> — nu știi care e care.</div>
              <div className="pn-row">
                <button type="button" className="pn-btn green two" disabled={busy} onClick={accept}>BAT PALMA<small>{shown.offer} PCT sigur</small></button>
                <button type="button" className="pn-btn red two" disabled={busy} onClick={risk}>RISC<small>aleg porcul</small></button>
              </div>
            </>
          ) : shown.phase === "sell" ? (
            sel ? (
              <>
                <div className="pn-ptxt">Îi vinzi lui <b>{nb?.name}</b> porcul <b>{PIG_NAME[sel]}</b>?</div>
                <div className="pn-row">
                  <button type="button" className="pn-btn gold" disabled={busy} onClick={sell}>VINDE-L</button>
                  <button type="button" className="pn-btn ghost" onClick={() => setSel(null)}>Altul</button>
                </div>
              </>
            ) : (
              <div className="pn-buyerchip">
                {nb && <img src={`${avatarBase}/${nb.figureCode}.webp`} alt="" />}
                <div>
                  <div className="pn-bc-top">Vine negustorul</div>
                  <div className="pn-bc-name">{nb?.name} <span style={{ color: TEAM_COLOR[nb?.team] }}>· {TEAM_NAME[nb?.team] || ""}</span></div>
                  <div className="pn-bc-hint">Atinge porcul pe care i-l vinzi.</div>
                </div>
              </div>
            )
          ) : picking || shown.phase === "pick" ? (
            sel ? (
              <>
                <div className="pn-ptxt">Iei acasă porcul <b>{PIG_NAME[sel]}</b>?</div>
                <div className="pn-row">
                  <button type="button" className="pn-btn gold" disabled={busy} onClick={takeHome}>IA-L ACASĂ</button>
                  <button type="button" className="pn-btn ghost" onClick={() => setSel(null)}>Celălalt</button>
                </div>
              </>
            ) : (
              <div className="pn-ptxt big">
                {shown.phase === "pick" && !riskMode && <span className="pn-quote">„{lines.faraOferta}”</span>}
                Rămân <b>{remainingVals?.join(" și ")} PCT</b>. Atinge porcul pe care-l iei acasă.
              </div>
            )
          ) : null}
        </div>
      )}

      {fx && <Rain key={fx.n} points={fx.points} coin={coinSrc} fall={H + 140} />}

      {/* Intrarea în joc (pornește și sunetul) */}
      {!entered && (
        <div className="pn-intro">
          <div className="pn-intro-card">
            <img className="pn-intro-coin" src={coinSrc} alt="" />
            <h1>PORCUL NOROCOS</h1>
            <div className="pn-intro-sub">Târgul de porci de Crăciun</div>
            <div className="pn-intro-pigs">
              {["interlop", "betiv", "zburator"].map((id) => <img key={id} src={`${A}/porc_${id}.webp`} alt="" />)}
            </div>
            <p>Ai 5 porci: unul face <b>20 PCT</b>, altul <b>0</b>. Vinzi 3 negustorilor și vezi cât valorau. Pe ultimul îl iei acasă — sau bați palma pe oferta negustorului.</p>
            {introExtra}
            {err && !shown && <div className="pn-err" style={{ marginBottom: 10 }}>{err}</div>}
            <button type="button" className="pn-btn gold big" onClick={enter} disabled={!shown}>INTRĂ ÎN TÂRG</button>
            {onClose && <button type="button" className="pn-btn ghost" style={{ width: "100%", marginTop: 8, minHeight: 42 }} onClick={onClose}>Închide</button>}
          </div>
        </div>
      )}
    </div>
  );
}

function defaultErrorText(code) {
  return { too_early: "Jocul nu a început încă.", closed: "Termenul jocului a trecut.", finished: "Ai terminat deja jocul.", stale: "Alegerea a fost deja înregistrată.", network: "Nu există conexiune. Încearcă din nou." }[code] || null;
}

// Fonturile jocului se încarcă doar aici (nume proprii), ca să nu schimbe nimic în restul aplicației.
const LATIN_EXT = "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF";
const LATIN = "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD";
export const fontFaces = (A) => ["oswald", "inter"].map((f) => {
  const fam = f === "oswald" ? "PNOswald" : "PNInter", w = f === "oswald" ? "200 700" : "100 900";
  return `@font-face{font-family:${fam};font-style:normal;font-weight:${w};font-display:swap;src:url(${A}/fonts/${f}-latin-ext-wght-normal.woff2) format("woff2");unicode-range:${LATIN_EXT}}
@font-face{font-family:${fam};font-style:normal;font-weight:${w};font-display:swap;src:url(${A}/fonts/${f}-latin-wght-normal.woff2) format("woff2");unicode-range:${LATIN}}`;
}).join("\n");
const css = (A) => fontFaces(A) + CSS;

const CSS = `
.pn-root{position:relative;width:100%;height:100%;overflow:hidden;background:#05070d;color:#F5F1E6;font-family:PNInter,Inter,system-ui,-apple-system,sans-serif;isolation:isolate;user-select:none;-webkit-user-select:none;touch-action:manipulation}
.pn-root *{box-sizing:border-box}
.pn-root button{font-family:inherit;-webkit-tap-highlight-color:transparent}
.pn-bg{position:absolute;z-index:0;transition:filter 1s}
.pn-bg>img{width:100%;height:100%;display:block;animation:pnKen 40s ease-in-out infinite alternate}
.pn-bg.sad{filter:grayscale(.7) brightness(.7)}
.pn-bulb{position:absolute;width:3.2%;aspect-ratio:1;margin:-1.6% 0 0 -1.6%;border-radius:50%;background:radial-gradient(circle,rgba(255,244,200,.95) 0,rgba(255,200,90,.55) 28%,rgba(255,170,60,0) 70%);mix-blend-mode:screen;animation:pnTw 2s ease-in-out infinite alternate;pointer-events:none}
.pn-vign{position:absolute;inset:0;z-index:1;pointer-events:none;background:linear-gradient(180deg,rgba(4,6,14,.55) 0,rgba(4,6,14,0) 22%,rgba(4,6,14,0) 55%,rgba(4,6,14,.55) 100%)}
.pn-snow{position:absolute;inset:0;width:100%;height:100%;z-index:15;pointer-events:none}
.pn-pen{position:absolute;left:50%;transform:translateX(-50%);z-index:5;transition:opacity .6s,filter .6s}
.pn-pen.dim{opacity:.35;filter:brightness(.5)}
.pn-pen-back,.pn-pen-front{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;-webkit-user-drag:none}
.pn-pen-front{z-index:6}
.pn-pig{position:absolute;transform:translate(-50%,-100%);background:none;border:0;padding:0;cursor:pointer;display:block;pointer-events:none}
.pn-hit{position:absolute;left:16%;right:16%;top:14%;bottom:4%;border-radius:50%;pointer-events:auto;cursor:pointer}
.pn-pig:disabled .pn-hit{pointer-events:none}
.pn-pig:disabled{cursor:default}
.pn-pig .ent,.pn-pig .lift,.pn-pig .fid{display:block;height:100%}
.pn-pig .ent{animation:pnDrop .75s cubic-bezier(.3,1.45,.55,1) both;animation-delay:var(--ed)}
.pn-pig .lift{transition:transform .28s cubic-bezier(.3,1.7,.55,1),filter .28s;transform-origin:50% 100%}
.pn-pig.sel .lift{transform:translateY(-9%) scale(1.08);filter:drop-shadow(0 0 10px rgba(255,214,102,.95)) drop-shadow(0 0 2px #fff)}
.pn-pig .fid{animation:pnFidget 7s ease-in-out infinite;animation-delay:var(--fd);transform-origin:50% 100%}
.pn-pig img{display:block;height:100%;width:auto;animation:pnBreath 2.6s ease-in-out infinite;animation-delay:var(--bd);transform-origin:50% 100%;pointer-events:none}
.pn-pig.leave .ent{animation:pnHopOut .55s ease-in forwards}
.pn-pig.pickable:not(.sel) .lift{animation:pnBeg 1.4s ease-in-out infinite}
.pn-mark{position:absolute;left:50%;bottom:100%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:2px;animation:pnBob .7s ease-in-out infinite alternate;pointer-events:none;z-index:9}
.pn-mark span{background:linear-gradient(180deg,#FBE3A0,#D7A63C);color:#2A1A04;font:700 12px/1 PNOswald,Oswald,PNInter,Inter,sans-serif;letter-spacing:.04em;padding:5px 9px;border-radius:999px;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,.5)}
.pn-mark:after{content:"";width:0;height:0;border-left:8px solid transparent;border-right:8px solid transparent;border-top:10px solid #D7A63C}
.pn-dim{position:absolute;inset:0;z-index:8;background:linear-gradient(180deg,rgba(3,5,12,.25),rgba(3,5,12,.55));animation:pnFade .4s both;pointer-events:none}
.pn-buyer{position:absolute;z-index:10;pointer-events:none}
.pn-buyer-in{animation:pnIn 1.2s cubic-bezier(.2,.7,.3,1) both}
.pn-buyer-out{animation:pnOut 1.15s ease-in forwards}
.pn-walk{position:relative;width:100%;height:100%}
.pn-walk.on{animation:pnStep .3s ease-in-out infinite alternate}
.pn-walk img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;object-position:50% 100%;filter:drop-shadow(0 12px 14px rgba(0,0,0,.55))}
.pn-fpig{position:absolute;z-index:11;pointer-events:none}
.pn-fpig .hop{height:100%;animation:pnHopIn .8s cubic-bezier(.3,.9,.45,1) both;transform-origin:50% 100%}
.pn-fpig img{display:block;height:100%;width:auto;filter:drop-shadow(0 10px 10px rgba(0,0,0,.55))}
.pn-fpig img.pop{animation:pnPop .55s cubic-bezier(.3,1.9,.55,1),pnWob .5s .5s ease-in-out 2;transform-origin:50% 100%}
.pn-fpig.out{animation:pnOut 1.15s ease-in forwards}
.pn-mud{position:absolute;left:50%;bottom:6%;width:0;height:0}
.pn-mud i{position:absolute;border-radius:50%;background:radial-gradient(circle at 35% 35%,#7a5233,#3d2614);animation:pnSplash .75s cubic-bezier(.2,.8,.4,1) forwards;opacity:0}
.pn-bwrap{position:absolute;left:12px;right:12px;z-index:21;display:flex;justify-content:center;pointer-events:auto}
.pn-bubble{position:relative;max-width:440px;width:100%;background:#FFFDF6;color:#151515;border:3px solid #151515;border-radius:20px;padding:11px 14px 12px;font:700 16.5px/1.32 PNInter,Inter,sans-serif;box-shadow:0 8px 0 rgba(0,0,0,.35),0 14px 30px rgba(0,0,0,.45);animation:pnBub .35s cubic-bezier(.3,1.7,.55,1) both}
.pn-bubble b{display:block;font:700 13px/1 PNOswald,Oswald,PNInter,Inter,sans-serif;letter-spacing:.06em;text-transform:uppercase;margin-bottom:5px;-webkit-text-stroke:.3px #151515}
.pn-ghost{color:transparent}
.pn-bubble:after{content:"";position:absolute;bottom:-17px;width:26px;height:20px;background:#FFFDF6;border:3px solid #151515;border-top:0;border-left:0;transform:skewX(-35deg) rotate(18deg)}
.pn-tail-right:after{right:28%}
.pn-rcoin{position:absolute;z-index:21;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:6px;pointer-events:none}
.pn-rcap{font:700 14px/1 PNOswald,Oswald,PNInter,Inter,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#FBE3A0;background:rgba(10,8,4,.78);border:1px solid rgba(251,227,160,.45);padding:6px 12px;border-radius:999px;white-space:nowrap;animation:pnFade .35s both;transition:opacity .3s}
.pn-rcoin.going .pn-rcap{opacity:0}
.pn-rcoin-fly{position:relative;will-change:transform}
.pn-flip{position:relative;width:100%;height:100%;animation:pnFlip .75s cubic-bezier(.25,1.4,.5,1) both;filter:drop-shadow(0 6px 16px rgba(255,190,60,.55))}
.pn-flip img{width:100%;height:100%;display:block}
.pn-flip span{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:700 clamp(30px,10vw,52px)/1 PNOswald,Oswald,PNInter,Inter,sans-serif;color:#fff;-webkit-text-stroke:2px #5b3a06;paint-order:stroke fill;text-shadow:0 3px 0 #5b3a06,0 0 18px rgba(0,0,0,.6)}
.pn-night{position:absolute;inset:0;z-index:9;background:radial-gradient(ellipse at 50% 35%,rgba(0,0,0,.35),rgba(0,0,0,.82) 70%);animation:pnFade .5s both;transition:background .8s}
.pn-night.lit{background:radial-gradient(ellipse at 50% 35%,rgba(0,0,0,.15),rgba(0,0,0,.66) 75%)}
.pn-fin{position:absolute;z-index:12;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;pointer-events:none;transition:bottom .7s cubic-bezier(.3,1.2,.5,1)}
.pn-fin-pig{height:100%;transform-origin:50% 100%}
.pn-fin-pig img{height:100%;width:auto;display:block;filter:drop-shadow(0 12px 12px rgba(0,0,0,.6))}
.pn-fin-pig.shiver{animation:pnShiver .11s linear infinite}
.pn-fin-pig.joy{animation:pnJoy .6s cubic-bezier(.3,1.6,.5,1) 3}
.pn-fin-pig.sad{animation:pnSad .8s ease-out forwards}
.pn-fin-name{margin-top:6px;font:700 13px/1 PNOswald,Oswald,PNInter,Inter,sans-serif;letter-spacing:.05em;text-transform:uppercase;color:#F5F1E6;text-shadow:0 2px 6px #000}
.pn-spot{position:absolute;left:50%;bottom:-4%;width:170%;height:320%;transform:translateX(-50%);background:radial-gradient(ellipse 50% 7% at 50% 96%,rgba(255,236,170,.45),rgba(255,236,170,0) 100%),linear-gradient(180deg,rgba(255,240,190,0) 0%,rgba(255,236,170,.18) 55%,rgba(255,236,170,.1) 88%,rgba(255,236,170,0) 100%);clip-path:polygon(43% 0,57% 0,100% 100%,0 100%);-webkit-mask-image:linear-gradient(90deg,transparent,#000 30%,#000 70%,transparent);mask-image:linear-gradient(90deg,transparent,#000 30%,#000 70%,transparent);mix-blend-mode:screen;animation:pnSpot 1.2s ease-in-out infinite alternate;z-index:-1}
.pn-mine{position:absolute;top:-30px;font:700 12px/1 PNOswald,Oswald,PNInter,Inter,sans-serif;letter-spacing:.08em;color:#2A1A04;background:linear-gradient(180deg,#FBE3A0,#D7A63C);padding:5px 10px;border-radius:999px;box-shadow:0 3px 12px rgba(0,0,0,.5);z-index:2}
.pn-fcoin{position:absolute;bottom:calc(100% + 30px)}
.pn-fcoin.other{opacity:.85;transform:scale(.86)}
.pn-drumtxt{position:absolute;left:0;right:0;top:12%;z-index:13;text-align:center;font:700 22px/1.2 PNOswald,Oswald,PNInter,Inter,sans-serif;letter-spacing:.03em;color:#FBE3A0;text-shadow:0 2px 12px #000;animation:pnPulse .6s ease-in-out infinite alternate;padding:0 16px}
.pn-card{position:absolute;left:10px;right:10px;bottom:calc(10px + env(safe-area-inset-bottom,0px));z-index:26;border-radius:22px;padding:16px 16px 14px;background:linear-gradient(180deg,rgba(40,28,10,.95),rgba(14,11,6,.97));border:1px solid rgba(243,213,126,.55);box-shadow:0 -10px 40px rgba(0,0,0,.6),inset 0 1px 0 rgba(255,255,255,.1);animation:pnCard .6s cubic-bezier(.2,1.3,.5,1) both}
.pn-card-fig{position:absolute;right:2px;bottom:104px;width:auto;object-fit:contain;pointer-events:none;filter:drop-shadow(0 10px 12px rgba(0,0,0,.6));animation:pnFigUp .7s .15s cubic-bezier(.2,1.3,.5,1) both}
.pn-card-title{font:700 26px/1 PNOswald,Oswald,PNInter,Inter,sans-serif;letter-spacing:.04em;background:linear-gradient(180deg,#FFF1C2,#E2B04A 60%,#B9832A);-webkit-background-clip:text;background-clip:text;color:transparent;max-width:62%}
.pn-card-pts{display:flex;align-items:center;gap:8px;margin:8px 0 6px;font:700 56px/1 PNOswald,Oswald,PNInter,Inter,sans-serif;color:#fff;text-shadow:0 0 24px rgba(255,200,80,.5)}
.pn-card-pts img{width:46px;height:46px;animation:pnSpinY 2.4s linear infinite}
.pn-card-pts small{font-size:20px;color:#FBE3A0;margin-left:2px;align-self:flex-end;padding-bottom:8px}
.pn-card-txt{font:600 15px/1.4 PNInter,Inter,sans-serif;color:#EDE6D3;margin-bottom:12px;max-width:62%}
.pn-card-actions{position:relative;z-index:2;display:flex;flex-direction:column;gap:8px}
.pn-garland{position:absolute;left:0;right:0;top:0;height:22px;z-index:19;pointer-events:none;background:no-repeat}
.pn-garland:before{content:"";position:absolute;left:-2%;right:-2%;top:2px;height:18px;border-bottom:2px solid rgba(30,40,30,.9);border-radius:0 0 50% 50%/0 0 100% 100%}
.pn-garland i{position:absolute;width:9px;height:12px;border-radius:50% 50% 45% 45%;animation:pnBulb 1.4s ease-in-out infinite alternate}
.pn-garland i.b0{background:#FF4D4D;color:#FF4D4D}.pn-garland i.b1{background:#FFD45E;color:#FFD45E}.pn-garland i.b2{background:#59E07A;color:#59E07A}.pn-garland i.b3{background:#5EC8FF;color:#5EC8FF}
.pn-head{position:absolute;left:0;right:0;top:0;z-index:20;display:flex;align-items:flex-start;justify-content:space-between;padding:20px 12px 0 14px;pointer-events:none}
.pn-title{font:700 23px/1 PNOswald,Oswald,PNInter,Inter,sans-serif;letter-spacing:.05em;background:linear-gradient(180deg,#FFF1C2,#E2B04A 60%,#B9832A);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 2px 6px rgba(0,0,0,.7))}
.pn-step{margin-top:4px;font:600 12.5px/1 PNInter,Inter,sans-serif;color:#E9E2CF;text-shadow:0 1px 4px #000}
.pn-headbtns{display:flex;gap:8px;pointer-events:auto}
.pn-mute{pointer-events:auto;width:42px;height:42px;border-radius:50%;border:1px solid rgba(255,255,255,.25);background:rgba(10,12,20,.55);font-size:18px;line-height:1;cursor:pointer;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
.pn-board{position:absolute;left:0;right:0;top:66px;z-index:20;display:flex;justify-content:center;gap:clamp(6px,2.4vw,12px);transition:opacity .4s,filter .4s}
.pn-board.hide{opacity:0;pointer-events:none}
.pn-board.dimmed{filter:brightness(.55)}
.pn-slot{position:relative;width:clamp(50px,14.5vw,64px);aspect-ratio:1;transition:transform .3s}
.pn-slot-coin{width:100%;height:100%;display:block;filter:drop-shadow(0 4px 8px rgba(0,0,0,.6));animation:pnCoinGlow 2.4s ease-in-out infinite alternate}
.pn-slot-val{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:700 clamp(20px,6vw,26px)/1 PNOswald,Oswald,PNInter,Inter,sans-serif;color:#fff;-webkit-text-stroke:1.5px #5b3a06;paint-order:stroke fill;text-shadow:0 2px 0 #5b3a06}
.pn-slot.sold .pn-slot-coin{filter:grayscale(1) brightness(.45);animation:none}
.pn-slot.sold .pn-slot-val{color:#9a9a9a;-webkit-text-stroke:1.5px #222;text-shadow:none;text-decoration:line-through;text-decoration-thickness:3px;text-decoration-color:#FF5A5F}
.pn-slot-pig{position:absolute;right:-8px;bottom:-10px;height:62%;width:auto;filter:drop-shadow(0 2px 4px rgba(0,0,0,.8));animation:pnPop .5s cubic-bezier(.3,1.9,.55,1) both}
.pn-skip{position:absolute;right:12px;bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:24;border:1px solid rgba(255,255,255,.3);background:rgba(10,12,20,.7);color:#fff;font:700 13px/1 PNOswald,Oswald,PNInter,Inter,sans-serif;letter-spacing:.06em;padding:10px 14px;border-radius:999px;cursor:pointer;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
.pn-panel{position:absolute;left:10px;right:10px;bottom:calc(10px + env(safe-area-inset-bottom,0px));z-index:22;border-radius:20px;padding:14px;display:flex;flex-direction:column;justify-content:center;gap:10px;background:linear-gradient(180deg,rgba(14,16,26,.78),rgba(8,9,16,.9));border:1px solid rgba(255,255,255,.12);box-shadow:0 -6px 30px rgba(0,0,0,.45);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);animation:pnPanel .35s ease-out both}
.pn-ptxt{font:600 15px/1.4 PNInter,Inter,sans-serif;color:#EDE8DA;text-align:center}
.pn-ptxt b{color:#FBE3A0}
.pn-ptxt.big{font-size:15.5px}
.pn-quote{display:block;font-style:italic;color:#cfc8b6;margin-bottom:6px;font-size:14px}
.pn-row{display:flex;gap:10px}
.pn-btn{flex:1;min-height:50px;border-radius:14px;border:0;font:700 17px/1 PNOswald,Oswald,PNInter,Inter,sans-serif;letter-spacing:.05em;cursor:pointer;padding:0 12px;transition:transform .1s}
.pn-btn:active{transform:scale(.97)}
.pn-btn:disabled{opacity:.55}
.pn-btn.gold{background:linear-gradient(180deg,#FBE3A0,#D7A63C);color:#24170a;box-shadow:0 4px 0 #8c6219,0 8px 20px rgba(215,166,60,.35)}
.pn-btn.green{background:linear-gradient(180deg,#7BE08B,#2F9E4A);color:#06210d;box-shadow:0 4px 0 #1d6a30}
.pn-btn.red{flex:.7;background:linear-gradient(180deg,#FF7D7D,#C8333A);color:#2b0507;box-shadow:0 4px 0 #8a1f25}
.pn-btn.two{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-height:56px}
.pn-btn.two small{font:700 11.5px/1 PNInter,Inter,sans-serif;letter-spacing:.02em;opacity:.8;text-transform:none}
.pn-btn.ghost{flex:.55;background:rgba(255,255,255,.08);color:#eee;border:1px solid rgba(255,255,255,.2);font-size:15px}
.pn-btn.big{min-height:56px;font-size:20px;width:100%}
.pn-err{color:#FF8A8A;font:600 13px/1.3 PNInter,Inter,sans-serif;text-align:center}
.pn-buyerchip{display:flex;align-items:center;gap:12px}
.pn-buyerchip img{width:58px;height:58px;border-radius:50%;object-fit:cover;object-position:50% 12%;border:2px solid rgba(251,227,160,.7);flex:0 0 auto;box-shadow:0 4px 12px rgba(0,0,0,.5)}
.pn-bc-top{font:600 11px/1 PNInter,Inter,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#a9a294}
.pn-bc-name{font:700 19px/1.15 PNOswald,Oswald,PNInter,Inter,sans-serif;letter-spacing:.02em;margin:3px 0}
.pn-bc-name span{font-size:13px}
.pn-bc-hint{font:600 14px/1.3 PNInter,Inter,sans-serif;color:#FBE3A0;animation:pnPulse 1.1s ease-in-out infinite alternate}
.pn-rain{position:absolute;inset:0;z-index:28;pointer-events:none;overflow:hidden}
.pn-drop{position:absolute;top:-70px;animation:pnFall var(--t) cubic-bezier(.35,.1,.7,1) var(--d) forwards}
.pn-conf{border-radius:2px;animation-name:pnConf}
.pn-flash{position:absolute;inset:0;background:radial-gradient(circle at 50% 40%,rgba(255,240,180,.95),rgba(255,200,80,.35) 40%,rgba(255,200,80,0) 70%);animation:pnFlash 1.1s ease-out forwards}
.pn-intro{position:absolute;inset:0;z-index:40;display:flex;align-items:center;justify-content:center;padding:18px;background:radial-gradient(ellipse at 50% 40%,rgba(5,7,14,.35),rgba(5,7,14,.85));animation:pnFade .4s both}
.pn-intro-card{width:100%;max-width:400px;text-align:center;padding:22px 18px 18px;border-radius:26px;background:linear-gradient(180deg,rgba(30,22,10,.82),rgba(10,8,6,.92));border:1px solid rgba(243,213,126,.45);box-shadow:0 20px 60px rgba(0,0,0,.6);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
.pn-intro-coin{width:84px;height:84px;animation:pnSpinY 3s linear infinite;filter:drop-shadow(0 6px 18px rgba(255,190,60,.6))}
.pn-intro-card h1{margin:8px 0 2px;font:700 34px/1 PNOswald,Oswald,PNInter,Inter,sans-serif;letter-spacing:.05em;background:linear-gradient(180deg,#FFF1C2,#E2B04A 60%,#B9832A);-webkit-background-clip:text;background-clip:text;color:transparent}
.pn-intro-sub{font:600 13px/1 PNInter,Inter,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#cfc6ad}
.pn-intro-pigs{display:flex;justify-content:center;align-items:flex-end;gap:2px;margin:12px 0 4px;height:92px}
.pn-intro-pigs img{height:100%;width:auto;animation:pnBreath 2.4s ease-in-out infinite;transform-origin:50% 100%}
.pn-intro-pigs img:nth-child(2){height:112%;animation-delay:.5s}
.pn-intro-pigs img:nth-child(3){animation-delay:1s}
.pn-intro-card p{font:500 15px/1.45 PNInter,Inter,sans-serif;color:#EDE6D3;margin:10px 0 14px}
.pn-intro-card p b{color:#FBE3A0}
.pn-shake{animation:pnShake .6s}
@keyframes pnKen{from{transform:scale(1.02)}to{transform:scale(1.07) translateY(-1%)}}
@keyframes pnTw{0%{opacity:.25;transform:scale(.7)}100%{opacity:1;transform:scale(1.15)}}
@keyframes pnBulb{0%{opacity:.45;box-shadow:0 0 2px currentColor}100%{opacity:1;box-shadow:0 0 10px 2px currentColor}}
@keyframes pnDrop{0%{transform:translateY(-140%) scale(.9);opacity:0}60%{opacity:1}100%{transform:none}}
@keyframes pnBreath{0%,100%{transform:scaleY(1)}50%{transform:scaleY(1.025) scaleX(.99)}}
@keyframes pnFidget{0%,82%,100%{transform:none}86%{transform:translateY(-5%) rotate(-3deg)}90%{transform:translateY(0) rotate(2deg)}94%{transform:translateY(-2%) rotate(0)}}
@keyframes pnBeg{0%,100%{transform:none}50%{transform:translateY(-3%)}}
@keyframes pnHopOut{0%{transform:none;opacity:1}100%{transform:translate(-30%,-90%) scale(.7);opacity:0}}
@keyframes pnHopIn{0%{transform:translate(60%,-80%) scale(.5);opacity:0}35%{opacity:1}55%{transform:translate(25%,-45%) scale(.85)}82%{transform:translate(0,0) scale(1.06,.92)}100%{transform:none}}
@keyframes pnPop{0%{transform:scale(.6)}60%{transform:scale(1.14)}100%{transform:scale(1)}}
@keyframes pnWob{0%,100%{transform:rotate(0)}25%{transform:rotate(-5deg)}75%{transform:rotate(5deg)}}
@keyframes pnSplash{0%{transform:translate(0,0) scale(.4);opacity:1}100%{transform:translate(var(--dx),var(--dy)) scale(1);opacity:0}}
@keyframes pnIn{0%{transform:translateX(115%)}100%{transform:none}}
@keyframes pnOut{0%{transform:none}100%{transform:translateX(-190%)}}
@keyframes pnStep{0%{transform:translateY(0) rotate(-1deg)}100%{transform:translateY(-2.2%) rotate(1deg)}}
@keyframes pnBub{0%{transform:scale(.6) translateY(10px);opacity:0}100%{transform:none;opacity:1}}
@keyframes pnFlip{0%{transform:rotateY(90deg) scale(.5);opacity:0}50%{transform:rotateY(-25deg) scale(1.12);opacity:1}100%{transform:none}}
@keyframes pnFade{from{opacity:0}to{opacity:1}}
@keyframes pnShiver{0%{transform:translate(0,0) rotate(0)}25%{transform:translate(-1.5px,0) rotate(-1deg)}50%{transform:translate(1.5px,-1px) rotate(.8deg)}75%{transform:translate(-1px,0) rotate(-.6deg)}100%{transform:translate(0,0)}}
@keyframes pnJoy{0%,100%{transform:none}40%{transform:translateY(-18%) scale(1.06,.96)}70%{transform:translateY(0) scale(1.05,.95)}}
@keyframes pnSad{0%{transform:none;filter:none}100%{transform:scale(.94) translateY(3%) rotate(-4deg);filter:saturate(.5) brightness(.8)}}
@keyframes pnSpot{from{opacity:.65}to{opacity:1}}
@keyframes pnPulse{from{opacity:.7}to{opacity:1}}
@keyframes pnCard{0%{transform:translateY(110%)}100%{transform:none}}
@keyframes pnFigUp{0%{transform:translateY(40px);opacity:0}100%{transform:none;opacity:1}}
@keyframes pnSpinY{0%{transform:rotateY(0)}100%{transform:rotateY(360deg)}}
@keyframes pnCoinGlow{from{filter:drop-shadow(0 4px 8px rgba(0,0,0,.6)) brightness(.95)}to{filter:drop-shadow(0 0 10px rgba(255,200,80,.55)) brightness(1.08)}}
@keyframes pnBob{from{transform:translate(-50%,0)}to{transform:translate(-50%,-6px)}}
@keyframes pnPanel{from{transform:translateY(20px);opacity:0}to{transform:none;opacity:1}}
@keyframes pnFall{0%{transform:translateY(0) rotate(0)}100%{transform:translateY(var(--fall)) rotate(var(--r))}}
@keyframes pnConf{0%{transform:translateY(0) rotate(0) translateX(0)}50%{transform:translateY(calc(var(--fall) * .5)) rotate(calc(var(--r) * .5)) translateX(18px)}100%{transform:translateY(var(--fall)) rotate(var(--r)) translateX(-12px)}}
@keyframes pnFlash{0%{opacity:0}15%{opacity:1}100%{opacity:0}}
@keyframes pnShake{0%,100%{transform:none}20%{transform:translate(-8px,2px)}40%{transform:translate(7px,-3px)}60%{transform:translate(-5px,2px)}80%{transform:translate(3px,-1px)}}
@media (prefers-reduced-motion:reduce){.pn-bg>img,.pn-pig .fid,.pn-pig img,.pn-bulb,.pn-garland i{animation:none!important}}
`;
