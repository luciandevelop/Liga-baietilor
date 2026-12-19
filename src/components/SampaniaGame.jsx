import { useEffect, useRef, useState } from "react";
import { loadSnd, playSnd, unlockAudio, useXmasSound } from "./xmasAudio";
import { Snow, fontFaces, musicDuck, musicStart, musicStop } from "./PorcNorocosGame";
import { SAMPANIE_MOMENTS, SAMPANIE_ROUNDS } from "../services/sampanieLogic";

// ══════════════════════════════════════════════════════════════════
// 🍾 ȘAMPANIA — ecranul jocului (Jocurile de sărbători, 28–31 dec).
// 4 momente ale petrecerii, câte 4 pahare; alegi unul: șampanie +5, oțet / spart 0.
// Barmanul e un personaj din tabăra adversă: se strâmbă când nimerești, râde când nu.
// Grafică provizorie (petrecere desenată din cod); imaginile lui Lu se pun în /s4/sampanie/.
// ══════════════════════════════════════════════════════════════════
const TEAM_COLOR = { santa: "#FF5A5F", grinch: "#7BD957" };
const SFX = ["pg_pow", "sfx_crash", "porc_monede", "sfx_lose", "sfx_fanfare_santa", "sfx_fanfare_grinch", "porc_tobe", "pg_boom"];
const LINES = {
  intro: ["{name}: Alege un pahar, șefu'. Unul e cu șampanie... sau nu.", "{name}: Toate arată la fel. Asta e frumusețea.", "{name}: Hai, că la miezul nopții nu mai vezi nimic oricum."],
  good: ["{name}: Pe bune? Ți-a ieșit șampania. Noroc chior.", "{name}: Bea, bea, că la anul plătești tu.", "{name}: Fir-ar, chiar ăla era. Mai încearcă și pierzi."],
  bad: ["{name}: Oțet de mere, an vechi! Noroc!", "{name}: Ți-am turnat din sticla de murături. La mulți ani!", "{name}: Spart! Ca și speranțele tale de podium.", "{name}: Ce față ai făcut! Asta e pentru story."],
};
const pick = (list, i) => list[Math.abs(i) % list.length];
const fill = (s, name) => s.replace("{name}", name);

function Flute({ state }) {
  // state: idle | sel | good | bad | goodGhost | badGhost
  const liquid = state === "bad" || state === "badGhost" ? "#9DBB5A" : "url(#lg)";
  return (
    <svg viewBox="0 0 60 150" className={`sp-flute ${state}`}>
      <defs>
        <linearGradient id="lg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFF2B8" /><stop offset="1" stopColor="#E0A93C" /></linearGradient>
        <linearGradient id="gl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="rgba(255,255,255,.55)" /><stop offset=".5" stopColor="rgba(255,255,255,.08)" /><stop offset="1" stopColor="rgba(255,255,255,.4)" /></linearGradient>
      </defs>
      <path d="M14 6 L46 6 L42 74 Q30 86 18 74 Z" fill={liquid} opacity={state === "badGhost" || state === "goodGhost" ? 0.55 : 0.95} />
      <path d="M12 4 L48 4 L44 76 Q30 90 16 76 Z" fill="url(#gl)" stroke="rgba(255,255,255,.75)" strokeWidth="1.4" />
      <rect x="28.5" y="84" width="3" height="48" fill="rgba(255,255,255,.7)" />
      <ellipse cx="30" cy="136" rx="17" ry="5" fill="rgba(255,255,255,.55)" />
      {(state === "bad") && <path d="M20 20 L30 34 L24 44 L36 58 M38 18 L32 30 L40 40" stroke="#fff" strokeWidth="1.6" fill="none" />}
      {(state === "good" || state === "sel") && [0, 1, 2, 3, 4].map((k) => <circle key={k} className="sp-bub" cx={20 + k * 5} cy="70" r="1.6" fill="#fff" style={{ animationDelay: `${k * 0.25}s` }} />)}
    </svg>
  );
}

function Fireworks({ on }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!on) return undefined;
    const cv = ref.current; const g = cv.getContext("2d"); let raf = 0, alive = true; const dpr = Math.min(2, window.devicePixelRatio || 1);
    const r = cv.getBoundingClientRect(); cv.width = r.width * dpr; cv.height = r.height * dpr; g.scale(dpr, dpr);
    const parts = []; let t = 0;
    const burst = () => { const x = 40 + Math.random() * (r.width - 80), y = 60 + Math.random() * r.height * 0.4, hue = Math.floor(Math.random() * 360); for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2, v = 1.5 + Math.random() * 2.5; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 60 + Math.random() * 30, hue }); } };
    const tick = () => { if (!alive) return; t++; if (t % 28 === 1) burst(); g.fillStyle = "rgba(0,0,0,.18)"; g.fillRect(0, 0, r.width, r.height);
      for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.x += p.vx; p.y += p.vy; p.vy += 0.035; p.life--; if (p.life <= 0) { parts.splice(i, 1); continue; } g.fillStyle = `hsla(${p.hue},100%,65%,${p.life / 90})`; g.fillRect(p.x, p.y, 2.4, 2.4); }
      raf = requestAnimationFrame(tick); };
    tick(); return () => { alive = false; cancelAnimationFrame(raf); };
  }, [on]);
  return <canvas ref={ref} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 25, mixBlendMode: "screen", opacity: on ? 1 : 0 }} />;
}

export default function SampaniaGame({ adapter, me, cast = {}, figureBase = "/s4/personaje", audioBase = "/s4/audio", fontBase = "/s4/porc", skipIntro = false, onClose, onReplay, onDone, errorText = () => null }) {
  const [entered, setEntered] = useState(skipIntro);
  const [view, setView] = useState(null);
  const [sel, setSel] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [scene, setScene] = useState(null);   // { pick, stage: drink|reveal, next, reveal }
  const timers = useRef([]);
  const { on: soundOn, toggle } = useXmasSound();
  const soundRef = useRef(soundOn); soundRef.current = soundOn;
  const snd = (n, v = 0.8) => playSnd(n, soundRef.current, v * 0.5);
  const at = (ms, fn) => { timers.current.push(setTimeout(fn, ms)); };
  const who = (id) => cast[id] || { name: id || "Barmanul", figureCode: null, team: "" };
  const musicUrl = `${audioBase}/sampanie_muzica.mp3`, fallbackMusic = `${audioBase}/perechi_muzica.mp3`;

  useEffect(() => {
    let alive = true; SFX.forEach((n) => loadSnd(n));
    adapter.load().then((v) => { if (alive) { setView(v); if (v.phase === "done") setEntered(true); } }).catch((e) => setErr(errorText(e?.code) || "Nu s-a putut încărca jocul."));
    return () => { alive = false; timers.current.forEach(clearTimeout); musicStop(300); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  function startMusic() { if (!soundRef.current) return; fetch(musicUrl, { method: "HEAD" }).then((r) => musicStart(r.ok ? musicUrl : fallbackMusic, 0.45)).catch(() => musicStart(fallbackMusic, 0.45)); }
  function enter() { unlockAudio(); startMusic(); setEntered(true); snd("pg_pow", 0.8); }
  function onMute() { const n = !soundOn; toggle(); if (n) { unlockAudio(); if (entered) startMusic(); } else musicStop(250); }

  async function drink() {
    if (sel == null || busy || !view) return; unlockAudio(); setBusy(true); setErr("");
    try {
      const v = await adapter.glass(sel, view.step);
      const p = v.picks[v.picks.length - 1];
      musicDuck(0.6);
      setScene({ pick: p, stage: "drink", next: v, reveal: v.roundReveal || v.reveal?.[p.round] || null });
      snd("porc_tobe", 0.5);
      at(1500, () => { setScene((s) => s && { ...s, stage: "reveal" }); if (p.good) { snd("pg_pow", 1); snd("porc_monede", 0.7); } else { snd("sfx_crash", 0.9); } });
      at(v.phase === "done" ? 4800 : 5200, () => next(v));
      setSel(null);
    } catch (e) { if (e?.view) setView(e.view); setErr(errorText(e?.code) || "Nu s-a putut trimite alegerea."); }
    setBusy(false);
  }
  function next(v) {
    timers.current.forEach(clearTimeout); timers.current = []; setScene(null); setView(v); musicDuck(1);
    if (v.phase === "done") { if (v.points >= 15) { snd(`sfx_fanfare_${me?.team === "grinch" ? "grinch" : "santa"}`, 0.9); snd("pg_boom", 0.6); } else if (v.points === 0) snd("sfx_lose", 0.6); else snd("porc_monede", 0.8); onDone && onDone(v.points); }
  }

  const st = view; const done = st?.phase === "done";
  const round = scene ? scene.pick.round : st?.round ?? 0;
  const host = scene ? who(scene.pick.host) : who(st?.host);
  const glassState = (i) => {
    if (scene) {
      if (i === scene.pick.glass) return scene.stage === "drink" ? "sel" : scene.pick.good ? "good" : "bad";
      if (scene.stage === "reveal" && scene.reveal) return scene.reveal[i] ? "goodGhost" : "badGhost";
      return "idle";
    }
    return sel === i ? "sel" : "idle";
  };
  const hostPose = scene?.stage === "reveal" ? (scene.pick.good ? "infrangere" : "victorie") : "neutru";
  const line = scene?.stage === "reveal" ? fill(pick(scene.pick.good ? LINES.good : LINES.bad, round * 7 + scene.pick.glass), host.name) : fill(pick(LINES.intro, round), host.name);

  return (
    <div style={S.root}>
      <style>{fontFaces(fontBase) + CSS}</style>
      <div className={`sp-bg r${Math.min(round, 3)}`} />
      <div className="sp-lasers"><i /><i /><i /><i /></div>
      <Snow />
      <Fireworks on={done && st.points === 20} />

      <div style={S.head}>
        <div>
          <div className="sp-title">ȘAMPANIA</div>
          <div style={S.step}>{!st ? "" : done ? "Petrecerea s-a terminat" : `Runda ${st.round + 1} din 4 · ${st.goodLeft} din 4 pahare cu șampanie`}</div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" style={S.round} onClick={onMute} aria-label="Sunet">{soundOn ? "🔊" : "🔇"}</button>
          {onClose && <button type="button" style={S.round} onClick={onClose} aria-label="Închide">✕</button>}
        </div>
      </div>

      {st && entered && !done && (
        <>
          <div style={S.clockWrap}><div className="sp-clock">{SAMPANIE_MOMENTS[round].split(" · ")[0]}</div><div style={S.moment}>{SAMPANIE_MOMENTS[round].split(" · ")[1]}</div></div>
          <div style={S.pts}>{SAMPANIE_ROUNDS.map((g, i) => { const p = st.picks.find((x) => x.round === i); return <span key={i} style={{ ...S.ptDot, background: p ? (p.good ? "#FBE3A0" : "#5a2a2a") : "rgba(255,255,255,.15)" }}>{p ? (p.good ? "🥂" : "✗") : i + 1}</span>; })}<b style={{ marginLeft: 8 }}>{st.points} PCT</b></div>
          {host.figureCode && <img className="sp-host" src={`${figureBase}/${host.figureCode}_${hostPose}.webp`} alt={host.name} />}
          <div style={S.bubbleWrap}><div style={S.bubble} key={line}><b style={{ color: TEAM_COLOR[host.team] || "#C99A2E" }}>{line.split(":")[0]}:</b>{line.slice(line.indexOf(":") + 1)}</div></div>
          <div style={S.bar}>
            {[0, 1, 2, 3].map((i) => (
              <button key={i} type="button" className="sp-glassBtn" disabled={!!scene || busy} onClick={() => { unlockAudio(); setSel(i); }} aria-label={`Paharul ${i + 1}`}>
                <Flute state={glassState(i)} />
                {scene?.stage === "reveal" && i === scene.pick.glass && <span className={`sp-chip ${scene.pick.good ? "good" : "bad"}`}>{scene.pick.good ? "+5 🥂" : "OȚET!"}</span>}
              </button>
            ))}
          </div>
          {!scene && (
            <div style={S.panel}>
              {err && <div style={S.err}>{err}</div>}
              <button type="button" style={{ ...S.btn, ...S.gold, ...(sel == null ? S.off : null) }} disabled={sel == null || busy} onClick={drink}>{sel == null ? "ALEGE UN PAHAR" : "BEA PAHARUL!"}</button>
            </div>
          )}
          {scene?.stage === "reveal" && <div style={S.tap} onClick={() => next(scene.next)}>Atinge ca să continui</div>}
        </>
      )}

      {done && entered && (
        <div style={S.card}>
          {me?.figureCode && <img src={`${figureBase}/${me.figureCode}_${st.points >= 15 ? "victorie" : st.points === 0 ? "infrangere" : "neutru"}.webp`} alt="" style={S.cardFig} />}
          <div className="sp-cardTitle">{st.points === 20 ? "LA MULȚI ANI, CAMPIONE!" : st.points === 0 ? "AN NOU CU OȚET" : "NOROC!"}</div>
          <div style={S.cardPts}>+{st.points}<small> PCT</small></div>
          <div style={S.sum}>{st.picks.map((p, i) => <div key={i} style={S.sumRow}><span>{SAMPANIE_MOMENTS[i]}</span><b style={{ color: p.good ? "#FBE3A0" : "#ff8a8a" }}>{p.good ? "🥂 +5" : "oțet · 0"}</b></div>)}</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }}>
            {onReplay && <button type="button" style={{ ...S.btn, ...S.gold }} onClick={onReplay}>JOACĂ DIN NOU</button>}
            {onClose && <button type="button" style={{ ...S.btn, ...S.ghost }} onClick={onClose}>Închide</button>}
          </div>
        </div>
      )}

      {!entered && (
        <div style={S.intro}>
          <div style={S.introCard}>
            <div style={{ fontSize: 46 }}>🍾🥂</div>
            <div className="sp-title big">ȘAMPANIA</div>
            <div style={S.introSub}>Petrecerea de Revelion</div>
            <p style={S.introP}>4 momente ale petrecerii, câte 4 pahare. La fiecare alegi unul: <b>șampanie +5 PCT</b>, oțet sau pahar spart — nimic. Joci toate cele 4 runde.</p>
            {err && <div style={S.err}>{err}</div>}
            <button type="button" style={{ ...S.btn, ...S.gold, width: "100%" }} disabled={!view} onClick={enter}>INTRĂ LA PETRECERE</button>
            {onClose && <button type="button" style={{ ...S.btn, ...S.ghost, width: "100%", marginTop: 8 }} onClick={onClose}>Închide</button>}
          </div>
        </div>
      )}
    </div>
  );
}

const S = {
  root: { position: "relative", width: "100%", height: "100%", overflow: "hidden", background: "#07040f", color: "#F5F1E6", fontFamily: "PNInter, Inter, system-ui, sans-serif", userSelect: "none" },
  head: { position: "absolute", left: 0, right: 0, top: 0, zIndex: 20, display: "flex", justifyContent: "space-between", alignItems: "flex-start", padding: "18px 12px 0 14px" },
  step: { marginTop: 4, fontSize: 12.5, fontWeight: 600, color: "#E9E2CF", textShadow: "0 1px 4px #000" },
  round: { width: 42, height: 42, borderRadius: "50%", border: "1px solid rgba(255,255,255,.25)", background: "rgba(10,12,20,.55)", fontSize: 18, color: "#fff", cursor: "pointer" },
  clockWrap: { position: "absolute", left: 0, right: 0, top: 70, zIndex: 10, textAlign: "center" },
  moment: { fontSize: 12, fontWeight: 800, letterSpacing: ".2em", color: "#FBE3A0" },
  pts: { position: "absolute", left: 12, right: 12, top: 152, zIndex: 10, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontSize: 15 },
  ptDot: { width: 30, height: 30, borderRadius: 15, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 800 },
  bubbleWrap: { position: "absolute", left: 12, right: 12, top: 196, zIndex: 12, display: "flex", justifyContent: "center" },
  bubble: { maxWidth: 420, background: "#FFFDF6", color: "#151515", border: "3px solid #151515", borderRadius: 18, padding: "9px 13px", fontWeight: 700, fontSize: 15, lineHeight: 1.35, boxShadow: "0 8px 0 rgba(0,0,0,.35)", animation: "spPop .35s cubic-bezier(.3,1.7,.55,1) both" },
  bar: { position: "absolute", left: 8, right: 8, bottom: 150, zIndex: 11, display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 4, padding: "0 4px 14px", background: "linear-gradient(180deg, rgba(0,0,0,0) 70%, rgba(60,36,10,.9) 70%, rgba(30,18,6,.95) 100%)", borderRadius: 12 },
  panel: { position: "absolute", left: 10, right: 10, bottom: "calc(10px + env(safe-area-inset-bottom,0px))", zIndex: 22, borderRadius: 20, padding: 12, background: "linear-gradient(180deg, rgba(14,16,26,.8), rgba(8,9,16,.92))", border: "1px solid rgba(255,255,255,.12)" },
  btn: { width: "100%", minHeight: 52, borderRadius: 14, border: 0, fontWeight: 900, fontSize: 16, letterSpacing: ".04em", cursor: "pointer", fontFamily: "PNOswald, Oswald, sans-serif" },
  gold: { background: "linear-gradient(180deg,#FBE3A0,#D7A63C)", color: "#24170a", boxShadow: "0 4px 0 #8c6219" },
  ghost: { background: "rgba(255,255,255,.08)", color: "#eee", border: "1px solid rgba(255,255,255,.2)", minHeight: 44 },
  off: { opacity: 0.55 },
  err: { color: "#FF9A9A", fontSize: 13, textAlign: "center", marginBottom: 6 },
  tap: { position: "absolute", left: 0, right: 0, bottom: 40, zIndex: 22, textAlign: "center", fontSize: 13, color: "#cfc6ad" },
  card: { position: "absolute", left: 10, right: 10, bottom: "calc(10px + env(safe-area-inset-bottom,0px))", zIndex: 26, borderRadius: 22, padding: 16, background: "linear-gradient(180deg, rgba(40,24,50,.95), rgba(12,8,16,.97))", border: "1px solid rgba(243,213,126,.55)", animation: "spUp .6s cubic-bezier(.2,1.3,.5,1) both" },
  cardFig: { position: "absolute", right: 4, top: -120, height: 190, width: "auto", filter: "drop-shadow(0 10px 12px rgba(0,0,0,.6))" },
  cardPts: { fontSize: 52, fontWeight: 900, color: "#fff", fontFamily: "PNOswald, Oswald, sans-serif" },
  sum: { display: "flex", flexDirection: "column", gap: 4, marginTop: 6 },
  sumRow: { display: "flex", justifyContent: "space-between", fontSize: 13, background: "rgba(255,255,255,.05)", borderRadius: 8, padding: "5px 8px" },
  intro: { position: "absolute", inset: 0, zIndex: 40, display: "flex", alignItems: "center", justifyContent: "center", padding: 18, background: "radial-gradient(ellipse at 50% 40%, rgba(5,7,14,.35), rgba(5,7,14,.85))" },
  introCard: { width: "100%", maxWidth: 400, textAlign: "center", padding: "22px 18px 18px", borderRadius: 26, background: "linear-gradient(180deg, rgba(40,24,50,.88), rgba(10,6,14,.94))", border: "1px solid rgba(243,213,126,.45)" },
  introSub: { fontSize: 13, letterSpacing: ".1em", textTransform: "uppercase", color: "#cfc6ad", fontWeight: 600 },
  introP: { fontSize: 15, lineHeight: 1.45, color: "#EDE6D3", margin: "12px 0 14px" },
};

const CSS = `
.sp-title{padding-bottom:3px;font:700 23px/1.25 PNOswald,Oswald,sans-serif;letter-spacing:.05em;background:linear-gradient(180deg,#FFF1C2,#E2B04A 60%,#B9832A);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 2px 6px rgba(0,0,0,.7))}
.sp-title.big{font-size:36px;margin-top:6px}
.sp-cardTitle{padding-bottom:3px;font:700 24px/1.25 PNOswald,Oswald,sans-serif;letter-spacing:.04em;background:linear-gradient(180deg,#FFF1C2,#E2B04A 60%,#B9832A);-webkit-background-clip:text;background-clip:text;color:transparent;max-width:64%}
.sp-bg{position:absolute;inset:0;transition:background 1s}
.sp-bg.r0{background:radial-gradient(ellipse at 50% 0%,#3a1a5e 0%,#12081f 55%,#05030a 100%)}
.sp-bg.r1{background:radial-gradient(ellipse at 50% 0%,#5a1a6e 0%,#1a0828 55%,#06030b 100%)}
.sp-bg.r2{background:radial-gradient(ellipse at 50% 0%,#7a2050 0%,#24081e 55%,#08030a 100%)}
.sp-bg.r3{background:radial-gradient(ellipse at 50% 0%,#8a6a20 0%,#2a1808 55%,#0a0603 100%)}
.sp-lasers i{position:absolute;top:-10%;width:3px;height:80%;transform-origin:50% 0;opacity:.35;animation:spLaser 3s ease-in-out infinite alternate;mix-blend-mode:screen}
.sp-lasers i:nth-child(1){left:15%;background:linear-gradient(#ff3b8a,transparent)}
.sp-lasers i:nth-child(2){left:40%;background:linear-gradient(#7a5cff,transparent);animation-delay:.7s}
.sp-lasers i:nth-child(3){left:65%;background:linear-gradient(#3bd1ff,transparent);animation-delay:1.3s}
.sp-lasers i:nth-child(4){left:88%;background:linear-gradient(#ffd23b,transparent);animation-delay:.3s}
.sp-clock{font:700 64px/1 PNOswald,Oswald,sans-serif;letter-spacing:.04em;color:#fff;text-shadow:0 0 24px rgba(255,214,102,.6),0 4px 0 #000}
.sp-host{position:absolute;right:-6%;bottom:calc(150px + 9vh);height:34%;max-height:290px;width:auto;z-index:9;filter:drop-shadow(0 10px 14px rgba(0,0,0,.7));animation:spIn .6s both}
.sp-glassBtn{position:relative;background:none;border:0;padding:0;cursor:pointer;display:flex;justify-content:center;-webkit-tap-highlight-color:transparent}
.sp-flute{width:72%;height:auto;transition:transform .25s,filter .25s;filter:drop-shadow(0 8px 8px rgba(0,0,0,.6))}
.sp-flute.sel{transform:translateY(-14px) scale(1.06);filter:drop-shadow(0 0 14px rgba(255,214,102,.95))}
.sp-flute.good{transform:translateY(-22px) scale(1.12) rotate(-8deg);filter:drop-shadow(0 0 22px rgba(255,214,102,1))}
.sp-flute.bad{animation:spShake .1s linear 6;filter:drop-shadow(0 0 16px rgba(255,60,60,.9)) grayscale(.3)}
.sp-flute.goodGhost,.sp-flute.badGhost{opacity:.55;transform:scale(.92)}
.sp-bub{animation:spBub 1.2s linear infinite}
.sp-chip{position:absolute;top:-34px;left:50%;transform:translateX(-50%);padding:6px 10px;border-radius:999px;font:700 16px/1 PNOswald,Oswald,sans-serif;white-space:nowrap;animation:spPop .35s cubic-bezier(.3,1.7,.55,1) both}
.sp-chip.good{background:linear-gradient(180deg,#FBE3A0,#D7A63C);color:#24170a;box-shadow:0 0 20px rgba(255,214,102,.7)}
.sp-chip.bad{background:linear-gradient(180deg,#B6D46A,#5E7A24);color:#fff}
@keyframes spLaser{0%{transform:rotate(-25deg)}100%{transform:rotate(25deg)}}
@keyframes spPop{0%{transform:scale(.5);opacity:0}100%{transform:scale(1);opacity:1}}
@keyframes spIn{0%{transform:translateX(40px);opacity:0}100%{transform:none;opacity:1}}
@keyframes spUp{0%{transform:translateY(110%)}100%{transform:none}}
@keyframes spShake{0%,100%{transform:translateX(0)}25%{transform:translateX(-5px) rotate(-3deg)}75%{transform:translateX(5px) rotate(3deg)}}
@keyframes spBub{0%{transform:translateY(0);opacity:1}100%{transform:translateY(-60px);opacity:0}}
`;
