import { useEffect, useMemo, useRef, useState } from "react";
import { font } from "../matchdayTheme";
import { SNOW_SPOTS, SNOW_ROUNDS, SNOW_THROWS, computeSnowballDuel, validateSnowball } from "../services/snowballLogic";
import { renderPickScene, pickSpotAt, loadShowImages, ensureShowFonts } from "./snowShowEngine";
import SnowballShow from "./SnowballShow";
import { unlockAudio, useXmasSound, playLoop } from "./xmasAudio";

// ══════════════════════════════════════════════════════════════════
// ❄️ BĂTAIA CU BULGĂRI — ecranul jucătorului.
//   1) Alegi: 3 runde × 3 aruncări — unde te ascunzi și unde arunci.
//   2) Trimiți (definitiv) și aștepți adversarul.
//   3) Bătaia = spectacolul pe tot ecranul (SnowballShow), apoi rezultatul.
// Primește datele gata încărcate (me/opp/alegeri) și onSubmit —
// nu citește și nu scrie singur nimic. Punctajul: snowballLogic.js.
// ══════════════════════════════════════════════════════════════════
const GOLD = "#E8C766", ICE = "#8FE3FF", RED = "#FF6A6A";
const STEPS = SNOW_ROUNDS.length * SNOW_THROWS * 2;
// În fiecare rundă: întâi te ascunzi de 3 ori, apoi arunci 3 bulgări (cerut de Lu, 10 dec).
const stepInfo = (s) => { const k = s % (SNOW_THROWS * 2); return { r: Math.floor(s / (SNOW_THROWS * 2)), t: k % SNOW_THROWS, kind: k < SNOW_THROWS ? "hide" : "throw" }; };
const emptyChoice = () => ({ throws: SNOW_ROUNDS.map(() => Array(SNOW_THROWS).fill(null)), hides: SNOW_ROUNDS.map(() => Array(SNOW_THROWS).fill(null)) });
const FACTION = { santa: { label: "TEAM SANTA", c: "#FF5A5A" }, grinch: { label: "TEAM GRINCH", c: "#4ADE80" } };

export default function SnowballExperience({ me, opp, myChoice, oppChoice, oppSubmitted, onSubmit, resolved, isBye, startReveal = false }) {
  const { on: soundOn, toggle: toggleSound } = useXmasSound();
  const figs = useRef(null);
  const [figsReady, setFigsReady] = useState(false);
  const meP = useMemo(() => withCode(me), [me]);
  const oppP = useMemo(() => withCode(opp), [opp]);

  // alegeri în lucru
  const [draft, setDraft] = useState(emptyChoice);
  const [step, setStep] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  // dezvăluire
  const duel = useMemo(() => (myChoice && oppChoice ? computeSnowballDuel(myChoice, oppChoice) : null), [myChoice, oppChoice]);
  const [showOpen, setShowOpen] = useState(false);
  const [seen, setSeen] = useState(false);

  const phase = isBye ? "bye" : !myChoice ? (step >= STEPS ? "summary" : "pick") : !oppChoice ? "wait" : "reveal";

  useEffect(() => {
    let dead = false;
    Promise.all([loadShowImages([meP]), ensureShowFonts()]).then(([im]) => { if (!dead) { figs.current = im; setFigsReady(true); } });
    return () => { dead = true; };
  }, [meP]);

  const busy = useRef(false);
  function pick(spot) {
    if (busy.current) return;
    unlockAudio(); setTouched(true); busy.current = true;
    const { r, t, kind } = stepInfo(step);
    setDraft((d) => { const n = { throws: d.throws.map((x) => [...x]), hides: d.hides.map((x) => [...x]) }; (kind === "hide" ? n.hides : n.throws)[r][t] = spot; return n; });
    // lăsăm animația să se vadă (fuge și se ascunde / zboară bulgărele), apoi pasul următor
    setTimeout(() => { busy.current = false; setStep((s) => Math.min(STEPS, s + 1)); }, kind === "hide" ? 900 : 800);
  }
  function back() { setStep((s) => Math.max(0, s - 1)); setConfirming(false); }

  async function send() {
    if (!validateSnowball(draft)) { setError("Mai ai alegeri necompletate."); return; }
    setSending(true); setError("");
    try { await onSubmit(draft); } catch (e) { setError(e?.message || "Nu s-a putut trimite. Încearcă din nou."); setSending(false); }
  }

  // muzică în timpul alegerilor (aceeași piesă, mai încet, în buclă)
  const pickMusic = useRef(null);
  const [touched, setTouched] = useState(false);
  const wantMusic = soundOn && touched && (phase === "pick" || phase === "summary") && !showOpen;
  useEffect(() => {
    if (wantMusic && !pickMusic.current) pickMusic.current = playLoop("muz_bulgari", 0.28);
    if (!wantMusic && pickMusic.current) { pickMusic.current.stop(500); pickMusic.current = null; }
  }, [wantMusic]);
  useEffect(() => () => { if (pickMusic.current) { pickMusic.current.stop(200); pickMusic.current = null; } }, []);

  function runReveal() { if (!duel) return; unlockAudio(); setShowOpen(true); }
  function showDone() { setShowOpen(false); setSeen(true); }

  useEffect(() => { if (startReveal && phase === "reveal" && !showOpen && !seen) runReveal(); /* eslint-disable-next-line */ }, [startReveal, phase]);

  // ── randare ──
  const showStage = phase === "pick";
  const info = stepInfo(Math.min(step, STEPS - 1));
  const round = SNOW_ROUNDS[info.r];
  const curSpot = (info.kind === "hide" ? draft.hides : draft.throws)[info.r][info.t];
  const prevHide = info.kind === "hide" && info.t > 0 ? draft.hides[info.r][info.t - 1] : null;
  const play = seen && duel ? { me: duel.aHits, opp: duel.bHits, pts: [duel.aPoints, duel.bPoints] } : null;

  return (
    <div style={s.wrap}>
      <style>{CSS}</style>
      <header style={s.head}>
        <div>
          <div style={s.kicker}>Surpriza mică · max 100</div>
          <div style={s.title}>❄️ Bătaia cu bulgări</div>
        </div>
        <button type="button" style={s.sound} onClick={() => { unlockAudio(); setTouched(true); toggleSound(); }} aria-label="Sunet">{soundOn ? "🔊" : "🔇"}</button>
      </header>

      <VsBar me={me} opp={opp} play={play} />

      {phase === "bye" && <div style={s.card}><div style={s.big}>🍀</div><div style={s.cardTitle}>Ai stat pe margine etapa asta</div><div style={s.dim}>Număr impar de jucători — primești 50 de puncte, fără bătaie.</div></div>}

      {showStage && (
        <div style={s.stage}>
          <PickStage player={meP} round={info.r} kind={info.kind} spot={curSpot} prevSpot={prevHide} imgs={figsReady ? figs.current : null} onPick={pick} />
          <div style={s.stageTop}>
            <div style={s.stageRound}><b>{round.name}</b> · {round.value} p · {round.spots} ascunzători</div>
            <div style={{ ...s.stageAsk, color: info.kind === "hide" ? GOLD : "#FF8A8A" }}>
              {info.kind === "hide" ? `Unde te ascunzi la bulgărele ${info.t + 1}?` : `Unde arunci bulgărele ${info.t + 1}?`}
            </div>
            <div style={s.stageSub}>{info.kind === "hide" ? "Curtea ta · apasă pe ascunzătoare" : `Curtea lui ${opp?.name || "el"} · apasă unde crezi că se ascunde`}</div>
          </div>
        </div>
      )}

      {phase === "pick" && (
        <div style={s.card}>
          <Dots step={step} />
          <div style={s.prompt}>
            <span style={{ color: info.kind === "hide" ? GOLD : ICE }}>{info.kind === "hide" ? `🛡️ Ascunzătoarea ${info.t + 1}` : `❄️ Bulgărele ${info.t + 1}`}</span>
            <span style={s.promptSub}>{info.kind === "hide" ? "te ascunzi de 3 ori" : `arunci 3 spre ${opp?.name || "el"}`}</span>
          </div>
          <div style={s.slots}>
            {Array.from({ length: SNOW_THROWS }).map((_, t) => {
              const v = (info.kind === "hide" ? draft.hides : draft.throws)[info.r][t];
              return <span key={t} style={{ ...s.slotChip, borderColor: t === info.t ? (info.kind === "hide" ? GOLD : ICE) : "rgba(255,255,255,0.12)" }}>{v != null ? SNOW_SPOTS[v].emoji : t + 1}</span>;
            })}
          </div>
          <div style={{ ...s.grid, gridTemplateColumns: `repeat(${round.spots}, 1fr)` }}>
            {SNOW_SPOTS.slice(0, round.spots).map((sp) => {
              const cur = (info.kind === "hide" ? draft.hides : draft.throws)[info.r][info.t] === sp.id;
              return (
                <button key={sp.id} type="button" className="sb-spot" style={{ ...s.spot, ...(cur ? { borderColor: info.kind === "hide" ? GOLD : ICE, background: "rgba(255,255,255,0.08)" } : {}) }} onClick={() => pick(sp.id)}>
                  <span style={s.spotEmoji}>{sp.emoji}</span>
                  <span style={s.spotLbl}>{sp.label}</span>
                </button>
              );
            })}
          </div>
          <div style={s.rowBtns}>
            {step > 0 ? <button type="button" style={s.ghost} onClick={back}>↩ Înapoi</button> : <span style={s.dim}>Câștigă runda cine nimerește de mai multe ori.</span>}
          </div>
        </div>
      )}

      {phase === "summary" && (
        <div style={s.card}>
          <div style={s.cardTitle}>Alegerile tale</div>
          {SNOW_ROUNDS.map((R, r) => (
            <div key={r} style={s.sumRow}>
              <div style={s.sumHead}><b>{R.name}</b><span style={{ color: GOLD }}>{R.value} p</span></div>
              {Array.from({ length: SNOW_THROWS }).map((_, t) => (
                <div key={t} style={s.sumLine}>
                  <span style={s.dim}>#{t + 1}</span>
                  <span>🛡️ {SNOW_SPOTS[draft.hides[r][t]]?.emoji} {SNOW_SPOTS[draft.hides[r][t]]?.label}</span>
                  <span>❄️ {SNOW_SPOTS[draft.throws[r][t]]?.emoji} {SNOW_SPOTS[draft.throws[r][t]]?.label}</span>
                </div>
              ))}
            </div>
          ))}
          {!confirming ? (
            <div style={s.rowBtns}>
              <button type="button" style={s.ghost} onClick={back}>↩ Schimb ultima</button>
              <button type="button" style={s.cta} onClick={() => setConfirming(true)}>Trimite bulgării</button>
            </div>
          ) : (
            <div style={s.confirm}>
              <div style={{ fontWeight: 800, marginBottom: 6 }}>Sigur? După ce trimiți nu mai poți schimba nimic.</div>
              <div style={s.rowBtns}>
                <button type="button" style={s.ghost} onClick={() => setConfirming(false)} disabled={sending}>Mai stau</button>
                <button type="button" style={s.cta} onClick={send} disabled={sending}>{sending ? "Se trimite…" : "Da, trimite"}</button>
              </div>
            </div>
          )}
          {error && <div style={{ color: RED, marginTop: 8 }}>{error}</div>}
        </div>
      )}

      {phase === "wait" && (
        <div style={s.card}>
          <div style={s.big}>⏳</div>
          <div style={s.cardTitle}>Bulgării tăi sunt gata</div>
          <div style={s.dim}>{oppSubmitted ? "A trimis și el — bătaia începe imediat." : `Aștepți ca ${opp?.name || "adversarul"} să-și facă și el bulgării.`}</div>
        </div>
      )}

      {phase === "reveal" && !seen && (
        <button type="button" className="sb-pulse" style={{ ...s.cta, width: "100%", marginTop: 10, padding: "15px" }} onClick={runReveal}>▶ Pornește bătaia</button>
      )}
      {phase === "reveal" && seen && duel && <Final duel={duel} me={me} opp={opp} resolved={resolved} />}
      {phase === "reveal" && seen && (
        <button type="button" style={{ ...s.ghost, width: "100%", marginTop: 10 }} onClick={runReveal}>↺ Revezi bătaia</button>
      )}
      {showOpen && duel && (
        <SnowballShow A={meP} B={oppP} duel={duel} seed={`${meP?.code}-${oppP?.code}`} soundOn={soundOn} onToggleSound={(v) => { if (v !== soundOn) toggleSound(); }} onDone={showDone} />
      )}
    </div>
  );
}

const withCode = (p) => (p ? { ...p, code: p.code || (String(p.figure?.neutru || "").match(/personaje\/(.+?)_neutru/) || [])[1] || p.uid } : p);

// curtea (aceeași ca în bătaie): apeși direct pe ascunzătoare
function PickStage({ player, round, kind, spot, prevSpot, imgs, onPick }) {
  const ref = useRef(null);
  const anim = useRef({ spot: null, at: 0, kind: null });
  if (anim.current.spot !== spot || anim.current.kind !== kind) anim.current = { spot, kind, at: performance.now(), prev: anim.current.kind === kind && kind === "hide" ? (anim.current.spot ?? prevSpot) : prevSpot };
  useEffect(() => {
    const cv = ref.current; if (!cv) return undefined;
    let raf = 0; const t0 = performance.now();
    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2); const W = cv.clientWidth, H = cv.clientHeight;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const since = (performance.now() - anim.current.at) / 1000;
      renderPickScene(g, W, H, { player, round, kind, spot, prevSpot: anim.current.prev, moveU: since / 0.7, throwU: since / 0.45, imgs, t: (performance.now() - t0) / 1000 });
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [player, round, kind, spot, imgs]);
  function tap(e) {
    const cv = ref.current; if (!cv) return; const r = cv.getBoundingClientRect();
    const id = pickSpotAt(r.width, r.height, round, e.clientX - r.left, e.clientY - r.top, imgs?.scene);
    if (id != null) onPick(id);
  }
  return <canvas ref={ref} onClick={tap} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", cursor: "pointer", touchAction: "manipulation" }} />;
}

function Avatar({ p, size = 40 }) {
  const ring = FACTION[p?.faction]?.c || GOLD;
  return p?.img
    ? <img src={p.img} alt="" style={{ width: size, height: size, borderRadius: "50%", objectFit: "cover", objectPosition: "50% 22%", boxShadow: `0 0 0 2px ${ring}` }} />
    : <span style={{ width: size, height: size, borderRadius: "50%", display: "inline-flex", alignItems: "center", justifyContent: "center", background: "#1a2236", boxShadow: `0 0 0 2px ${ring}`, fontWeight: 800 }}>{(p?.name || "?").charAt(0)}</span>;
}

function VsBar({ me, opp, play }) {
  const side = (p, hits, pts, right) => (
    <div style={{ display: "flex", alignItems: "center", gap: 8, flexDirection: right ? "row-reverse" : "row", minWidth: 0, flex: 1 }}>
      <Avatar p={p} />
      <div style={{ minWidth: 0, textAlign: right ? "right" : "left" }}>
        <div style={s.vsName}>{p?.name || "?"}</div>
        <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: 0.6, color: FACTION[p?.faction]?.c || "#9aa" }}>{FACTION[p?.faction]?.label || ""}</div>
      </div>
      {play && <div style={s.vsScore}><span key={pts} className="sb-pop">{pts}</span><small style={s.vsHits}>❄️ {hits}</small></div>}
    </div>
  );
  return (
    <div style={s.vs}>
      {side(me, play?.me, play?.pts?.[0], false)}
      <span style={s.vsMid}>VS</span>
      {side(opp, play?.opp, play?.pts?.[1], true)}
    </div>
  );
}

function Dots({ step }) {
  return (
    <div style={s.dots}>
      {SNOW_ROUNDS.map((R, r) => (
        <div key={r} style={s.dotGroup}>
          {Array.from({ length: SNOW_THROWS * 2 }).map((_, k) => {
            const i = r * SNOW_THROWS * 2 + k;
            return <i key={k} style={{ ...s.dot, background: i < step ? (k >= SNOW_THROWS ? ICE : GOLD) : i === step ? "#fff" : "rgba(255,255,255,0.15)" }} />;
          })}
        </div>
      ))}
    </div>
  );
}

function Final({ duel, me, opp, resolved }) {
  const won = duel.aPoints > duel.bPoints, tie = duel.aPoints === duel.bPoints;
  return (
    <div style={s.card} className="sb-fade">
      <div style={s.bannerKick}>{resolved ? "Rezultat final" : "Rezultat (se confirmă la final de etapă)"}</div>
      <div style={{ ...s.cardTitle, fontSize: 22, color: tie ? GOLD : won ? "#5EE89A" : RED }}>{tie ? "Egalitate!" : won ? "Ai câștigat bătaia! ❄️🏆" : "Te-a îngropat în zăpadă 🥶"}</div>
      <div style={s.finalScore}><span>{me?.name}</span><b>{duel.aPoints} – {duel.bPoints}</b><span>{opp?.name}</span></div>
      {duel.rounds.map((R, r) => (
        <div key={r} style={s.sumLine}>
          <b style={{ minWidth: 62 }}>{R.name}</b>
          <span style={s.dim}>nimerite {R.aHits}–{R.bHits}</span>
          <span style={{ color: R.winner === "A" ? "#5EE89A" : R.winner === "B" ? RED : GOLD, fontWeight: 800 }}>+{R.aGain} / +{R.bGain}</span>
        </div>
      ))}
    </div>
  );
}

const CSS = `
@keyframes sbPop { 0% { transform: scale(1.6); color: #fff; } 100% { transform: scale(1); } }
@keyframes sbBanner { 0% { opacity: 0; transform: translate(-50%, -40%) scale(0.85); } 15% { opacity: 1; transform: translate(-50%, -50%) scale(1); } 85% { opacity: 1; } 100% { opacity: 0; } }
@keyframes sbPulse { 0%,100% { box-shadow: 0 0 0 0 rgba(232,199,102,0.5); } 50% { box-shadow: 0 0 0 10px rgba(232,199,102,0); } }
@keyframes sbFade { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
.sb-pop { display: inline-block; animation: sbPop 500ms ease-out; }
.sb-banner { animation: sbBanner 2200ms ease-out both; }
.sb-pulse { animation: sbPulse 1.6s ease-in-out infinite; }
.sb-fade { animation: sbFade 500ms ease-out both; }
.sb-spot:active { transform: scale(0.95); }
`;

const s = {
  wrap: { color: "#EEF2F7", fontFamily: font.body, background: "linear-gradient(180deg, #0B1530 0%, #0A1222 100%)", borderRadius: 18, padding: 12, border: "1px solid rgba(232,199,102,0.22)" },
  head: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  kicker: { fontSize: 11, color: "#9AA6BF", letterSpacing: 0.5, textTransform: "uppercase" },
  title: { fontFamily: font.display, fontSize: 24, fontWeight: 800, color: "#fff", lineHeight: 1.1 },
  sound: { background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 999, width: 40, height: 40, color: "#fff", fontSize: 17 },
  vs: { display: "flex", alignItems: "center", gap: 8, background: "rgba(0,0,0,0.25)", borderRadius: 14, padding: "8px 10px", marginBottom: 10 },
  vsName: { fontWeight: 800, fontSize: 14, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 96 },
  vsMid: { fontFamily: font.display, fontWeight: 900, color: GOLD, fontSize: 14 },
  vsScore: { display: "flex", flexDirection: "column", alignItems: "center", fontFamily: font.display, fontSize: 24, fontWeight: 900, color: "#fff", minWidth: 34 },
  vsHits: { fontSize: 10.5, color: ICE, fontWeight: 700 },
  stage: { position: "relative", height: 470, borderRadius: 18, overflow: "hidden", background: "#0b1530", border: "1px solid rgba(255,215,110,0.25)", boxShadow: "0 10px 30px rgba(0,0,0,0.45)" },
  stageTop: { position: "absolute", left: 10, right: 10, top: 10, padding: "9px 12px 10px", borderRadius: 14, background: "rgba(8,12,30,0.78)", border: "1px solid rgba(255,215,110,0.35)", textAlign: "center", pointerEvents: "none", backdropFilter: "blur(4px)" },
  stageRound: { fontSize: 11.5, letterSpacing: ".06em", textTransform: "uppercase", color: "#BFD0EE" },
  stageAsk: { fontFamily: "Bangers, Impact, sans-serif", fontSize: 25, letterSpacing: ".5px", lineHeight: 1.1, marginTop: 2 },
  stageSub: { fontSize: 11.5, color: "#9AA6BF", marginTop: 2 },
  canvas: { position: "absolute", inset: 0 },
  stageTag: { position: "absolute", left: 10, top: 10, background: "rgba(5,10,24,0.72)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 999, padding: "5px 11px", fontSize: 12.5 },
  banner: { position: "absolute", left: "50%", top: "50%", transform: "translate(-50%,-50%)", textAlign: "center", background: "rgba(5,10,24,0.82)", border: `1px solid ${GOLD}`, borderRadius: 16, padding: "14px 18px", minWidth: 230, boxShadow: "0 0 40px rgba(232,199,102,0.25)" },
  bannerKick: { fontSize: 11.5, color: "#9AA6BF", textTransform: "uppercase", letterSpacing: 0.6 },
  bannerBig: { fontFamily: font.display, fontSize: 30, fontWeight: 900, color: "#fff", margin: "4px 0" },
  card: { background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.09)", borderRadius: 16, padding: 12, marginTop: 10, textAlign: "left" },
  cardTitle: { fontFamily: font.display, fontSize: 18, fontWeight: 800, marginBottom: 8 },
  big: { fontSize: 36, textAlign: "center" },
  dim: { color: "#9AA6BF", fontSize: 12.5 },
  prompt: { display: "flex", justifyContent: "space-between", alignItems: "baseline", margin: "8px 0 10px", fontFamily: font.display, fontSize: 18, fontWeight: 800 },
  promptSub: { fontSize: 12, color: "#9AA6BF", fontFamily: font.body, fontWeight: 600 },
  grid: { display: "grid", gap: 8 },
  spot: { display: "flex", flexDirection: "column", alignItems: "center", gap: 4, padding: "12px 4px", borderRadius: 14, border: "1.5px solid rgba(255,255,255,0.14)", background: "rgba(255,255,255,0.03)", color: "#fff", cursor: "pointer", transition: "transform 120ms" },
  spotEmoji: { fontSize: 30, lineHeight: 1 },
  spotLbl: { fontSize: 12, fontWeight: 700 },
  rowBtns: { display: "flex", gap: 8, justifyContent: "space-between", alignItems: "center", marginTop: 10 },
  ghost: { background: "transparent", border: "1px solid rgba(255,255,255,0.18)", color: "#fff", borderRadius: 12, padding: "10px 14px", fontWeight: 700, cursor: "pointer" },
  cta: { flex: 1, background: `linear-gradient(180deg, #F5D77E, ${GOLD})`, color: "#2A1C00", border: "none", borderRadius: 12, padding: "12px 14px", fontWeight: 900, fontSize: 15, cursor: "pointer" },
  confirm: { marginTop: 10, border: `1px solid ${GOLD}`, borderRadius: 12, padding: 10, background: "rgba(232,199,102,0.08)" },
  dots: { display: "flex", gap: 10, justifyContent: "center" },
  slots: { display: "flex", gap: 8, justifyContent: "center", marginBottom: 10 },
  slotChip: { width: 44, height: 44, borderRadius: 12, border: "1.5px solid", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 22, fontWeight: 800, color: "#9AA6BF", background: "rgba(0,0,0,0.25)" },
  dotGroup: { display: "flex", gap: 3 },
  dot: { width: 7, height: 7, borderRadius: "50%", display: "inline-block" },
  sumRow: { borderTop: "1px solid rgba(255,255,255,0.07)", padding: "8px 0" },
  sumHead: { display: "flex", justifyContent: "space-between", marginBottom: 4 },
  sumLine: { display: "grid", gridTemplateColumns: "auto 1fr 1fr", gap: 8, fontSize: 12.5, padding: "3px 0", alignItems: "center" },
  finalScore: { display: "flex", justifyContent: "center", alignItems: "baseline", gap: 12, fontFamily: font.display, fontSize: 15, margin: "4px 0 10px" },
};
