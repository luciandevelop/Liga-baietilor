import { useState } from "react";

// ══════════════════════════════════════════════════════════════════
// 🔔 Sunetele surprizelor de Crăciun (Sacul lui Moș, Perechile de Crăciun)
//   Web Audio: un singur context, fiecare sunet decodat o singură dată
//   (ușor pentru iPhone). Pornește abia după prima atingere (regula
//   browserelor). Un singur buton ON/OFF, memorat pe telefon.
//   Muzica (sac_muzica, perechi_muzica) și bulgării sunt ORIGINALE,
//   generate de la zero pe colinde tradiționale din domeniul public.
// ══════════════════════════════════════════════════════════════════
const KEY = "pl_xmas_sound";
const A = { ctx: null, buf: {}, loading: {} };

export function audioCtx() {
  if (A.ctx) return A.ctx;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  try { A.ctx = new AC(); } catch { A.ctx = null; }
  return A.ctx;
}
export function unlockAudio() { const c = audioCtx(); if (c && c.state === "suspended") c.resume().catch(() => {}); }
export function loadSnd(name) {
  const ctx = audioCtx(); if (!ctx) return Promise.resolve(null);
  if (A.buf[name]) return Promise.resolve(A.buf[name]);
  if (!A.loading[name]) {
    A.loading[name] = fetch(`/s4/audio/${name}.mp3`).then((r) => { if (!r.ok) throw new Error("lipsă"); return r.arrayBuffer(); })
      .then((ab) => new Promise((ok, bad) => ctx.decodeAudioData(ab, ok, bad)))
      .then((b) => { A.buf[name] = b; return b; })
      .catch(() => { delete A.loading[name]; return null; });
  }
  return A.loading[name];
}
export function playSnd(name, on, vol = 0.8) {
  if (!on || !name) return; const ctx = audioCtx(); if (!ctx) return;
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  loadSnd(name).then((b) => { if (!b) return; try { const src = ctx.createBufferSource(); src.buffer = b; const g = ctx.createGain(); g.gain.value = vol; src.connect(g).connect(ctx.destination); src.start(); } catch { /* fără sunet */ } });
}
// Muzică în buclă, cu intrare lină. Întoarce { stop, duck }.
export function playLoop(name, vol = 0.35) {
  const ctx = audioCtx(); let src = null, g = null, dead = false, level = 1;
  if (ctx) {
    loadSnd(name).then((b) => {
      if (!b || dead) return;
      try {
        src = ctx.createBufferSource(); src.buffer = b; src.loop = true; g = ctx.createGain();
        g.gain.setValueAtTime(0, ctx.currentTime); g.gain.linearRampToValueAtTime(vol * level, ctx.currentTime + 1.4);
        src.connect(g).connect(ctx.destination); src.start();
      } catch { src = null; }
    });
  }
  return {
    stop(ms = 400) { dead = true; if (!src || !g) return; try { const t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + ms / 1000); src.stop(t + ms / 1000 + 0.05); } catch { /* deja oprit */ } },
    duck(l = 1, ms = 500) { level = l; if (!g) return; try { const t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(vol * l, t + ms / 1000); } catch { /* fără sunet */ } },
  };
}
export function useXmasSound() {
  const [on, setOn] = useState(() => { try { return localStorage.getItem(KEY) !== "0"; } catch { return true; } });
  const toggle = () => setOn((v) => { const nv = !v; try { localStorage.setItem(KEY, nv ? "1" : "0"); } catch { /* fără memorie locală */ } if (nv) unlockAudio(); return nv; });
  return { on, toggle };
}
