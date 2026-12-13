import { useEffect, useMemo, useRef, useState } from "react";
import "@fontsource/bangers/400.css";
import { buildShow, renderShow, loadShowImages, ensureShowFonts, SHOW_MUSIC, SHOW_FONT } from "./snowShowEngine";
import { audioCtx, loadSnd, unlockAudio } from "./xmasAudio";

// ══════════════════════════════════════════════════════════════════
// ❄️ BĂTAIA CU BULGĂRI — spectacolul pe tot ecranul (~2,5 min, melodia în buclă).
//   Primește cei doi jucători + duelul calculat (computeSnowballDuel).
//   Ceasul filmului = ceasul melodiei (în buclă), ca să nu se desincronizeze.
//   „Sari” oprește tot și merge direct la rezultat.
// ══════════════════════════════════════════════════════════════════
const codeOf = (p) => p?.code || (String(p?.figure?.neutru || "").match(/personaje\/(.+?)_neutru/) || [])[1] || p?.uid || p?.name;

export default function SnowballShow({ A, B, duel, seed = "", soundOn = true, onToggleSound, onDone }) {
  const PA = useMemo(() => ({ ...A, code: codeOf(A) }), [A]);
  const PB = useMemo(() => ({ ...B, code: codeOf(B) }), [B]);
  const show = useMemo(() => buildShow({ A: PA, B: PB, duel, seed }), [PA, PB, duel, seed]);
  const canvas = useRef(null);
  const imgs = useRef(null);
  const clock = useRef(null);
  const audio = useRef({ src: null, gain: null });
  const doneRef = useRef(false);
  const soundRef = useRef(soundOn);
  const [ready, setReady] = useState(false);

  const stopMusic = (ms = 250) => {
    const { src, gain } = audio.current; const ctx = audioCtx();
    if (!src || !gain || !ctx) return;
    try { const t = ctx.currentTime; gain.gain.cancelScheduledValues(t); gain.gain.setValueAtTime(gain.gain.value, t); gain.gain.linearRampToValueAtTime(0, t + ms / 1000); src.stop(t + ms / 1000 + 0.05); } catch { /* deja oprit */ }
    audio.current = { src: null, gain: null };
  };
  // pornește (sau repornește) melodia de la secunda `at` și leagă ceasul filmului de ea.
  // Până se încarcă melodia (sau dacă telefonul ține sunetul blocat) merge pe ceasul telefonului.
  const startAt = (at, withSound) => {
    stopMusic(80);
    clock.current = perfClock(at);
    const ctx = audioCtx();
    if (!withSound || !ctx) return;
    loadSnd(SHOW_MUSIC).then((b) => {
      if (!b || doneRef.current || !soundRef.current) return;
      try {
        if (ctx.state === "suspended") ctx.resume().catch(() => {});
        const from = clock.current();
        const src = ctx.createBufferSource(); src.buffer = b; src.loop = true; const gain = ctx.createGain();
        src.connect(gain).connect(ctx.destination);
        const t0 = ctx.currentTime + 0.05; src.start(t0, Math.max(0, from + 0.05) % b.duration);
        // pornește încet (1,5 s) și nu urlă
        gain.gain.setValueAtTime(0.0001, t0); gain.gain.linearRampToValueAtTime(0.62, t0 + 1.5);
        audio.current = { src, gain };
        const lat = ctx.outputLatency || ctx.baseLatency || 0;
        const pc = perfClock(from + 0.05);
        clock.current = () => (ctx.state === "running" ? ctx.currentTime - t0 + from + 0.05 - lat : pc());
      } catch { /* rămâne ceasul telefonului */ }
    });
  };

  // încărcare: imagini + font + melodie
  useEffect(() => {
    let dead = false;
    document.body.style.overflow = "hidden";
    const font = ensureShowFonts();
    Promise.all([loadShowImages([PA, PB]), font, soundRef.current ? loadSnd(SHOW_MUSIC) : null])
      .then(([im]) => { if (dead) return; imgs.current = im; setReady(true); });
    return () => { dead = true; document.body.style.overflow = ""; stopMusic(150); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // bucla de desen
  useEffect(() => {
    if (!ready) return undefined;
    let raf = 0, endAt = 0;
    unlockAudio();
    startAt(0, soundRef.current);
    const draw = () => {
      const cv = canvas.current; if (!cv) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = cv.clientWidth, H = cv.clientHeight;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const t = clock.current ? clock.current() : 0;
      renderShow(g, show, Math.min(t, show.end), W, H, imgs.current);
      if (t >= show.end) { if (!endAt) endAt = performance.now(); if (performance.now() - endAt > 1600) { finish(); return; } }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  function finish() { if (doneRef.current) return; doneRef.current = true; stopMusic(400); onDone?.(); }
  function toggleSound() {
    const nv = !soundRef.current; soundRef.current = nv; onToggleSound?.(nv);
    const t = clock.current ? clock.current() : 0;
    if (nv) { unlockAudio(); startAt(t, true); } else { stopMusic(150); clock.current = perfClock(t); }
  }

  return (
    <div style={st.wrap}>
      <canvas ref={canvas} style={st.canvas} />
      {!ready && (
        <div style={st.loading}>
          <div style={st.spin}>❄️</div>
          <div style={{ fontFamily: `${SHOW_FONT}, Impact, sans-serif`, fontSize: 26, letterSpacing: 1 }}>SE FAC BULGĂRII…</div>
        </div>
      )}
      <button type="button" style={{ ...st.btn, left: 12 }} onClick={toggleSound} aria-label="Sunet">{soundRef.current ? "🔊" : "🔇"}</button>
      <button type="button" style={{ ...st.btn, right: 12, width: "auto", padding: "0 16px", fontWeight: 800 }} onClick={finish}>Sari ⏭</button>
      <style>{"@keyframes sbsSpin{to{transform:rotate(360deg)}}"}</style>
    </div>
  );
}

function perfClock(at) { const p0 = performance.now(); return () => (performance.now() - p0) / 1000 + at; }

const st = {
  wrap: { position: "fixed", inset: 0, zIndex: 3000, background: "#050916", touchAction: "none", userSelect: "none" },
  canvas: { position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" },
  loading: { position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, color: "#fff" },
  spin: { fontSize: 44, animation: "sbsSpin 1.4s linear infinite" },
  btn: { position: "absolute", bottom: "calc(14px + env(safe-area-inset-bottom, 0px))", height: 42, width: 42, borderRadius: 999, border: "1px solid rgba(255,255,255,0.35)", background: "rgba(8,12,30,0.72)", color: "#fff", fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center", backdropFilter: "blur(6px)" },
};
