import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { loadSnd, playSnd, unlockAudio, useXmasSound } from "./xmasAudio";
import { Snow, fontFaces, musicDuck, musicStart, musicStop } from "./PorcNorocosGame";
import { COLIND_HOSTS, COLIND_END } from "./colindLines";
import { COLIND_ROWS, COLIND_MAX, COLIND_LIVES } from "../services/colindLogic";

// ══════════════════════════════════════════════════════════════════
// 🎤 COLINDĂTORII — ecranul jocului (Jocurile de sărbători, 25–27 dec).
// Telefonul doar AFIȘEAZĂ: ce e în spatele ușilor vine de la `adapter` (server în aplicație,
// logică locală în demo), abia după ce ai bătut la ușă.
// Grafică provizorie: curtea și căsuța de la „Bătaia cu bulgări” (ale lui Lu). Când vin
// imaginile noi, se pun în /s4/colind/ (fundal.webp, casa.webp) și apar singure.
// ══════════════════════════════════════════════════════════════════
const TEAM_COLOR = { santa: "#FF5A5F", grinch: "#7BD957" };
const SFX = ["sfx_bells", "porc_pasi", "porc_monede", "sfx_lose", "bulgare_splat", "sfx_fanfare_santa", "sfx_fanfare_grinch", "sfx_whoosh", "porc_tobe"];
const PROPS_BAD = ["💦", "🧹", "🐕", "🥾"];

function useImg(src, fallback) {
  const [ok, setOk] = useState(null);
  useEffect(() => { const i = new Image(); i.onload = () => setOk(true); i.onerror = () => setOk(false); i.src = src; }, [src]);
  return ok ? src : fallback;
}

export default function ColindatoriiGame({
  adapter, me, cast = {}, assetBase = "/s4/colind", fallbackBase = "/s4/bulgari", figureBase = "/s4/personaje", avatarBase = "/avatars/s4/mini", audioBase = "/s4/audio",
  hostLines = COLIND_HOSTS, skipIntro = false, onClose, onReplay, onDone, errorText = () => null, fontBase = "/s4/porc",
}) {
  const rootRef = useRef(null);
  const [box, setBox] = useState({ W: 390, H: 760 });
  const [entered, setEntered] = useState(skipIntro);
  const [view, setView] = useState(null);
  const [sel, setSel] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [scene, setScene] = useState(null);   // { pick, stage: knock|wait|open, line, prop }
  const timers = useRef([]);
  const { on: soundOn, toggle } = useXmasSound();
  const soundRef = useRef(soundOn); soundRef.current = soundOn;
  const snd = (n, v = 0.8) => playSnd(n, soundRef.current, v * 0.5);
  const at = (ms, fn) => { timers.current.push(setTimeout(fn, ms)); };
  const clearT = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  const bg = useImg(`${assetBase}/fundal.webp`, `${fallbackBase}/curte.webp`);
  const house = useImg(`${assetBase}/casa.webp`, `${fallbackBase}/casuta.webp`);
  const musicUrl = `${audioBase}/colind_muzica.mp3`;
  const fallbackMusic = `${audioBase}/sac_muzica.mp3`;
  const who = (id) => cast[id] || { name: id, figureCode: null, team: "" };

  useLayoutEffect(() => {
    const el = rootRef.current; if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setBox({ W: Math.round(e.contentRect.width), H: Math.round(e.contentRect.height) }));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  useEffect(() => {
    let alive = true;
    SFX.forEach((n) => loadSnd(n));
    adapter.load().then((v) => { if (alive) { setView(v); if (v.phase === "done") setEntered(true); } }).catch((e) => setErr(errorText(e?.code) || "Nu s-a putut încărca jocul."));
    return () => { alive = false; clearT(); musicStop(300); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function startMusic() {
    if (!soundRef.current) return;
    fetch(musicUrl, { method: "HEAD" }).then((r) => musicStart(r.ok ? musicUrl : fallbackMusic, 0.45)).catch(() => musicStart(fallbackMusic, 0.45));
  }
  function enter() { unlockAudio(); startMusic(); setEntered(true); snd("sfx_bells", 0.9); }
  function onMute() { const next = !soundOn; toggle(); if (next) { unlockAudio(); if (entered) startMusic(); } else musicStop(250); }

  async function knock() {
    if (sel == null || busy || !view) return; unlockAudio(); setBusy(true); setErr("");
    try {
      const v = await adapter.knock(sel, view.step);
      const pick = v.picks[v.picks.length - 1];
      const L = hostLines[pick.host] || { good: ["Intrați!"], bad: ["Valea!"] };
      const pool = pick.good ? L.good : L.bad;
      const line = pool[Math.floor(Math.random() * pool.length)];
      clearT(); musicDuck(0.6);
      setScene({ pick, stage: "knock", line, prop: PROPS_BAD[Math.floor(Math.random() * PROPS_BAD.length)], next: v });
      snd("sfx_bells", 1);
      at(1300, () => setScene((s) => s && { ...s, stage: "wait" }));
      at(2300, () => { setScene((s) => s && { ...s, stage: "open" }); if (pick.good) snd("porc_monede", 0.9); else { snd("bulgare_splat", 1); snd("sfx_lose", 0.5); } });
      at(v.phase === "done" ? 5600 : 6800, () => finishScene(v));
      setSel(null);
    } catch (e) {
      if (e?.view) setView(e.view);
      setErr(errorText(e?.code) || "Nu s-a putut trimite alegerea. Încearcă din nou.");
    }
    setBusy(false);
  }
  function finishScene(v) {
    clearT(); setScene(null); setView(v); musicDuck(1);
    if (v.phase === "done") { endSound(v); onDone && onDone(v.points); }
  }
  function endSound(v) {
    if (v.points >= 15) snd(`sfx_fanfare_${me?.team === "grinch" ? "grinch" : "santa"}`, 0.9);
    else if (v.points === 0) snd("sfx_lose", 0.6); else snd("porc_monede", 0.8);
  }
  async function stop() {
    if (busy || !view) return; setBusy(true); setErr("");
    try { const v = await adapter.stop(view.step); setView(v); endSound(v); onDone && onDone(v.points); }
    catch (e) { if (e?.view) setView(e.view); setErr(errorText(e?.code) || "Nu s-a putut trimite."); }
    setBusy(false);
  }

  const { W, H } = box;
  const st = view;
  const done = st?.phase === "done";
  const hosts = st?.hosts || [];
  const panelH = 150;

  return (
    <div ref={rootRef} style={S.root}>
      <style>{fontFaces(fontBase) + CSS}</style>
      <img src={bg} alt="" style={S.bg} draggable={false} />
      <div style={S.vign} />
      <Snow />

      {/* Antet */}
      <div style={S.head}>
        <div>
          <div className="cl-title">COLINDĂTORII</div>
          <div style={S.step}>{!st ? "" : done ? "Colindul s-a terminat" : `Rândul ${st.row + 1} din ${COLIND_ROWS.length} · ${st.goodLeft} din 4 case te primesc`}</div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" style={S.round} onClick={onMute} aria-label="Sunet">{soundOn ? "🔊" : "🔇"}</button>
          {onClose && <button type="button" style={S.round} onClick={onClose} aria-label="Închide">✕</button>}
        </div>
      </div>

      {/* Stare: vieți + puncte + rândurile */}
      {st && entered && (
        <div style={S.hud}>
          <div style={S.lives}>{Array.from({ length: COLIND_LIVES }, (_, i) => <span key={i} className={i < st.lives ? "cl-bell" : "cl-bell off"}>🔔</span>)}</div>
          <div style={S.rows}>{COLIND_ROWS.map((g, i) => <i key={i} style={{ ...S.dot, ...(i < (done ? 5 : st.row) ? S.dotDone : i === st.row && !done ? S.dotCur : null) }} />)}</div>
          <div style={S.pts}><span className="cl-pts">{st.points}</span><small> / {COLIND_MAX} PCT</small></div>
        </div>
      )}

      {/* Ulița: cele 4 case ale rândului */}
      {st && entered && !done && (
        <div style={{ ...S.street, bottom: panelH + 10 }}>
          {hosts.map((h, i) => {
            const c = who(h); const on = sel === i;
            return (
              <button key={`${st.row}_${i}`} type="button" className={`cl-house ${on ? "on" : ""}`} style={{ "--d": `${i * 0.08}s` }} onClick={() => { if (!scene && !busy) { unlockAudio(); setSel(i); snd("porc_pasi", 0.4); } }} aria-label={`Casa lui ${c.name}`}>
                <img src={house} alt="" draggable={false} />
                <span className="cl-plate"><img src={`${avatarBase}/${c.figureCode}.webp`} alt="" onError={(e) => { e.currentTarget.style.display = "none"; }} /><b>{c.name}</b></span>
                {on && <span className="cl-arrow">▼</span>}
              </button>
            );
          })}
        </div>
      )}

      {/* Scena de la ușă */}
      {scene && (() => {
        const c = who(scene.pick.host); const good = scene.pick.good;
        return (
          <div style={S.scene} onClick={() => scene.stage === "open" && scene.next.phase !== "done" && finishScene(scene.next)}>
            <div style={{ ...S.sceneDim, background: scene.stage === "open" ? (good ? "radial-gradient(ellipse at 50% 45%, rgba(255,214,102,.28), rgba(0,0,0,.82) 70%)" : "radial-gradient(ellipse at 50% 45%, rgba(255,40,40,.32), rgba(0,0,0,.86) 70%)") : "rgba(0,0,0,.7)" }} />
            <div className={`cl-door ${scene.stage}`}><img src={house} alt="" /></div>
            {scene.stage === "knock" && <div className="cl-knock">CIOC! CIOC!</div>}
            {scene.stage === "wait" && <div className="cl-knock wait">…</div>}
            {scene.stage === "open" && (
              <>
                <img className={`cl-host ${good ? "good" : "bad"}`} src={`${figureBase}/${c.figureCode}_${good ? "victorie" : "neutru"}.webp`} alt={c.name} />
                <div style={S.bubbleWrap}><div style={S.bubble}><b style={{ color: TEAM_COLOR[c.team] || "#C99A2E" }}>{c.name}:</b> {scene.line}</div></div>
                <div className={`cl-chip ${good ? "good" : "bad"}`}>{good ? "+5 PCT 🥨" : `TE-AM PRINS! −1 VIAȚĂ ${scene.prop}`}</div>
                {!good && <div className="cl-splash">{Array.from({ length: 10 }, (_, k) => <i key={k} style={{ "--a": `${k * 36}deg` }}>{scene.prop}</i>)}</div>}
                {good && <div className="cl-spark">{Array.from({ length: 12 }, (_, k) => <i key={k} style={{ "--a": `${k * 30}deg` }}>✨</i>)}</div>}
                {scene.next.phase !== "done" && <div style={S.tap}>Atinge ca să continui</div>}
              </>
            )}
            {me?.figureCode && <img className="cl-me" src={`${figureBase}/${me.figureCode}_${scene.stage === "open" ? (good ? "victorie" : "infrangere") : "neutru"}.webp`} alt="" />}
          </div>
        );
      })()}

      {/* Panoul de jos */}
      {entered && st && !done && !scene && (
        <div style={S.panel}>
          {err && <div style={S.err}>{err}</div>}
          {st.picks.length > 0 && (() => { const last = st.picks[st.picks.length - 1]; return <div style={S.last}>{last.good ? `${who(last.host).name} te-a primit: +5 PCT.` : `${who(last.host).name} te-a gonit: −1 viață.`}</div>; })()}
          {st.lives === 1 && st.points > 0 && <div style={S.warn}>Ai o singură viață: dacă te mai gonește cineva, pierzi tot.</div>}
          <div style={S.row}>
            <button type="button" style={{ ...S.btn, ...S.gold, ...(sel == null ? S.off : null) }} disabled={sel == null || busy} onClick={knock}>{sel == null ? "ALEGE O CASĂ" : `BATI LA UȘA LUI ${who(hosts[sel]).name.toUpperCase()}`}</button>
          </div>
          {st.picks.length > 0 && <button type="button" style={{ ...S.btn, ...S.ghost }} disabled={busy} onClick={stop}>MĂ OPRESC CU {st.points} PCT</button>}
        </div>
      )}

      {/* Finalul */}
      {done && entered && !scene && (
        <div style={S.card}>
          {me?.figureCode && <img src={`${figureBase}/${me.figureCode}_${st.points >= 15 ? "victorie" : st.points === 0 ? "infrangere" : "neutru"}.webp`} alt="" style={S.cardFig} />}
          <div className="cl-cardTitle">{st.points === 20 ? "ULIȚA E A TA!" : st.points === 0 ? "GONIT!" : "COLIND REUȘIT"}</div>
          <div style={S.cardPts}>+{st.points}<small> PCT</small></div>
          <div style={S.cardTxt}>{COLIND_END[st.ended] || ""}</div>
          {st.reveal && (
            <div style={S.reveal}>
              {st.reveal.map((r, ri) => (
                <div key={ri} style={S.revRow}>
                  {r.good.map((g, hi) => { const mine = st.picks.find((p) => p.row === ri && p.house === hi); return <span key={hi} style={{ ...S.revCell, background: g ? "rgba(123,217,87,.25)" : "rgba(255,90,95,.22)", outline: mine ? "2px solid #FBE3A0" : "none" }}>{g ? "🥨" : "🚪"}</span>; })}
                </div>
              ))}
              <div style={S.revNote}>🥨 te primea · 🚪 te gonea · chenar = alegerea ta</div>
            </div>
          )}
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }}>
            {onReplay && <button type="button" style={{ ...S.btn, ...S.gold }} onClick={onReplay}>JOACĂ DIN NOU</button>}
            {onClose && <button type="button" style={{ ...S.btn, ...S.ghost }} onClick={onClose}>Închide</button>}
          </div>
        </div>
      )}

      {/* Intrarea */}
      {!entered && (
        <div style={S.intro}>
          <div style={S.introCard}>
            <div style={{ fontSize: 46 }}>🎤🔔</div>
            <div className="cl-title big">COLINDĂTORII</div>
            <div style={S.introSub}>Ulița de Crăciun</div>
            <p style={S.introP}>Colinzi pe uliță: pe fiecare din cele 5 rânduri alegi o casă. Te primește: <b>+5 PCT</b>. Te gonește: pierzi o viață — a doua oară pierzi tot. Te poți opri oricând cu ce ai strâns.</p>
            {err && <div style={S.err}>{err}</div>}
            <button type="button" style={{ ...S.btn, ...S.gold, width: "100%" }} disabled={!view} onClick={enter}>PORNEȘTE COLINDUL</button>
            {onClose && <button type="button" style={{ ...S.btn, ...S.ghost, width: "100%", marginTop: 8 }} onClick={onClose}>Închide</button>}
          </div>
        </div>
      )}
    </div>
  );
}

const S = {
  root: { position: "relative", width: "100%", height: "100%", overflow: "hidden", background: "#05070d", color: "#F5F1E6", fontFamily: "PNInter, Inter, system-ui, sans-serif", userSelect: "none" },
  bg: { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", filter: "brightness(.85)" },
  vign: { position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(4,6,14,.6) 0, rgba(4,6,14,0) 25%, rgba(4,6,14,0) 55%, rgba(4,6,14,.6) 100%)", pointerEvents: "none" },
  head: { position: "absolute", left: 0, right: 0, top: 0, zIndex: 20, display: "flex", justifyContent: "space-between", alignItems: "flex-start", padding: "18px 12px 0 14px" },
  step: { marginTop: 4, fontSize: 12.5, fontWeight: 600, color: "#E9E2CF", textShadow: "0 1px 4px #000" },
  round: { width: 42, height: 42, borderRadius: "50%", border: "1px solid rgba(255,255,255,.25)", background: "rgba(10,12,20,.55)", fontSize: 18, color: "#fff", cursor: "pointer" },
  hud: { position: "absolute", left: 12, right: 12, top: 74, zIndex: 20, display: "flex", alignItems: "center", justifyContent: "space-between", background: "rgba(8,10,18,.6)", border: "1px solid rgba(255,255,255,.12)", borderRadius: 16, padding: "8px 12px", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)" },
  lives: { display: "flex", gap: 4, fontSize: 24 },
  rows: { display: "flex", gap: 6 },
  dot: { width: 12, height: 12, borderRadius: 6, background: "rgba(255,255,255,.2)" },
  dotDone: { background: "#FBE3A0" },
  dotCur: { background: "#fff", boxShadow: "0 0 10px #fff" },
  pts: { fontSize: 13, color: "#FBE3A0" },
  street: { position: "absolute", left: 10, right: 10, top: 140, zIndex: 10, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, alignContent: "center" },
  scene: { position: "absolute", inset: 0, zIndex: 30 },
  sceneDim: { position: "absolute", inset: 0, transition: "background .5s" },
  bubbleWrap: { position: "absolute", left: 12, right: 12, top: 120, display: "flex", justifyContent: "center", zIndex: 5 },
  bubble: { maxWidth: 420, background: "#FFFDF6", color: "#151515", border: "3px solid #151515", borderRadius: 18, padding: "10px 14px", fontWeight: 700, fontSize: 16, lineHeight: 1.35, boxShadow: "0 8px 0 rgba(0,0,0,.35)", animation: "clPop .35s cubic-bezier(.3,1.7,.55,1) both" },
  tap: { position: "absolute", left: 0, right: 0, bottom: 18, textAlign: "center", fontSize: 13, color: "#cfc6ad", animation: "clPulse 1s ease-in-out infinite alternate" },
  panel: { position: "absolute", left: 10, right: 10, bottom: "calc(10px + env(safe-area-inset-bottom,0px))", zIndex: 22, borderRadius: 20, padding: 12, display: "flex", flexDirection: "column", gap: 8, background: "linear-gradient(180deg, rgba(14,16,26,.8), rgba(8,9,16,.92))", border: "1px solid rgba(255,255,255,.12)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)" },
  last: { fontSize: 13.5, textAlign: "center", color: "#EDE8DA" },
  warn: { fontSize: 13, textAlign: "center", color: "#FFB4A8", fontWeight: 700 },
  row: { display: "flex", gap: 8 },
  btn: { flex: 1, minHeight: 50, borderRadius: 14, border: 0, fontWeight: 900, fontSize: 15, letterSpacing: ".04em", cursor: "pointer", fontFamily: "PNOswald, Oswald, PNInter, Inter, sans-serif" },
  gold: { background: "linear-gradient(180deg,#FBE3A0,#D7A63C)", color: "#24170a", boxShadow: "0 4px 0 #8c6219" },
  ghost: { background: "rgba(255,255,255,.08)", color: "#eee", border: "1px solid rgba(255,255,255,.2)", minHeight: 44 },
  off: { opacity: 0.55 },
  err: { color: "#FF9A9A", fontSize: 13, textAlign: "center" },
  card: { position: "absolute", left: 10, right: 10, bottom: "calc(10px + env(safe-area-inset-bottom,0px))", zIndex: 26, borderRadius: 22, padding: 16, background: "linear-gradient(180deg, rgba(40,28,10,.95), rgba(14,11,6,.97))", border: "1px solid rgba(243,213,126,.55)", animation: "clUp .6s cubic-bezier(.2,1.3,.5,1) both" },
  cardFig: { position: "absolute", right: 4, top: -120, height: 190, width: "auto", filter: "drop-shadow(0 10px 12px rgba(0,0,0,.6))" },
  cardPts: { fontSize: 52, fontWeight: 900, color: "#fff", fontFamily: "PNOswald, Oswald, sans-serif" },
  cardTxt: { fontSize: 14.5, color: "#EDE6D3", maxWidth: "64%" },
  reveal: { marginTop: 10, display: "flex", flexDirection: "column", gap: 4 },
  revRow: { display: "flex", gap: 4 },
  revCell: { flex: 1, textAlign: "center", borderRadius: 8, padding: "4px 0", fontSize: 16 },
  revNote: { fontSize: 11, color: "#bdb6a6", marginTop: 2 },
  intro: { position: "absolute", inset: 0, zIndex: 40, display: "flex", alignItems: "center", justifyContent: "center", padding: 18, background: "radial-gradient(ellipse at 50% 40%, rgba(5,7,14,.35), rgba(5,7,14,.85))" },
  introCard: { width: "100%", maxWidth: 400, textAlign: "center", padding: "22px 18px 18px", borderRadius: 26, background: "linear-gradient(180deg, rgba(30,22,10,.85), rgba(10,8,6,.93))", border: "1px solid rgba(243,213,126,.45)" },
  introSub: { fontSize: 13, letterSpacing: ".1em", textTransform: "uppercase", color: "#cfc6ad", fontWeight: 600 },
  introP: { fontSize: 15, lineHeight: 1.45, color: "#EDE6D3", margin: "12px 0 14px" },
};

const CSS = `
.cl-title{font:700 23px/1 PNOswald,Oswald,sans-serif;letter-spacing:.05em;background:linear-gradient(180deg,#FFF1C2,#E2B04A 60%,#B9832A);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 2px 6px rgba(0,0,0,.7))}
.cl-title.big{font-size:36px;margin-top:6px}
.cl-cardTitle{font:700 26px/1 PNOswald,Oswald,sans-serif;letter-spacing:.04em;background:linear-gradient(180deg,#FFF1C2,#E2B04A 60%,#B9832A);-webkit-background-clip:text;background-clip:text;color:transparent}
.cl-pts{font:700 22px/1 PNOswald,Oswald,sans-serif;color:#fff}
.cl-bell{display:inline-block;animation:clSwing 2.4s ease-in-out infinite;transform-origin:50% 10%}
.cl-bell.off{filter:grayscale(1) brightness(.4);animation:none}
.cl-house{position:relative;background:none;border:0;padding:0;cursor:pointer;animation:clIn .5s cubic-bezier(.2,1.3,.5,1) both;animation-delay:var(--d);-webkit-tap-highlight-color:transparent}
.cl-house>img{width:100%;height:auto;display:block;filter:drop-shadow(0 10px 12px rgba(0,0,0,.6));transition:transform .25s,filter .25s}
.cl-house.on>img{transform:translateY(-6px) scale(1.05);filter:drop-shadow(0 0 14px rgba(255,214,102,.95)) drop-shadow(0 0 3px #fff)}
.cl-plate{position:absolute;left:50%;bottom:4%;transform:translateX(-50%);display:flex;align-items:center;gap:5px;background:rgba(10,8,4,.82);border:1px solid rgba(251,227,160,.5);border-radius:999px;padding:3px 9px 3px 3px;white-space:nowrap;font:700 11.5px/1 PNOswald,Oswald,sans-serif;letter-spacing:.03em;color:#FBE3A0}
.cl-plate img{width:22px;height:22px;border-radius:50%;object-fit:cover;object-position:50% 15%}
.cl-arrow{position:absolute;left:50%;top:-8px;transform:translateX(-50%);color:#FBE3A0;font-size:20px;animation:clBob .6s ease-in-out infinite alternate;text-shadow:0 2px 6px #000}
.cl-door{position:absolute;left:50%;top:46%;width:78%;transform:translate(-50%,-50%);transition:transform .5s,opacity .5s}
.cl-door img{width:100%;display:block;filter:drop-shadow(0 16px 20px rgba(0,0,0,.7))}
.cl-door.knock{animation:clKnock .25s ease-in-out 4}
.cl-door.open{transform:translate(-50%,-50%) scale(1.15);opacity:.35}
.cl-knock{position:absolute;left:0;right:0;top:20%;text-align:center;font:700 40px/1 PNOswald,Oswald,sans-serif;color:#FBE3A0;text-shadow:0 4px 18px #000;animation:clPop .3s cubic-bezier(.3,1.7,.55,1) both}
.cl-knock.wait{font-size:60px;animation:clPulse .4s ease-in-out infinite alternate}
.cl-host{position:absolute;left:50%;bottom:16%;height:52%;width:auto;transform:translateX(-50%);filter:drop-shadow(0 14px 18px rgba(0,0,0,.7));animation:clHost .6s cubic-bezier(.2,1.4,.4,1) both}
.cl-host.bad{animation:clHost .6s cubic-bezier(.2,1.4,.4,1) both,clShake .12s .6s linear 6}
.cl-chip{position:absolute;left:50%;top:60%;transform:translateX(-50%);padding:10px 16px;border-radius:999px;font:700 19px/1.15 PNOswald,Oswald,sans-serif;letter-spacing:.04em;white-space:normal;max-width:86%;width:max-content;text-align:center;animation:clPop .4s .4s cubic-bezier(.3,1.7,.55,1) both;z-index:6}
.cl-chip.good{background:linear-gradient(180deg,#FBE3A0,#D7A63C);color:#24170a;box-shadow:0 0 30px rgba(255,214,102,.6)}
.cl-chip.bad{background:linear-gradient(180deg,#FF7D7D,#C8333A);color:#fff;box-shadow:0 0 30px rgba(255,60,60,.6)}
.cl-splash,.cl-spark{position:absolute;left:50%;top:55%;width:0;height:0;z-index:4}
.cl-splash i,.cl-spark i{position:absolute;font-style:normal;font-size:26px;animation:clBurst .9s ease-out forwards;transform:rotate(var(--a)) translateX(0)}
.cl-me{position:absolute;left:2%;bottom:3%;height:30%;width:auto;filter:drop-shadow(0 10px 12px rgba(0,0,0,.6));animation:clIn .5s both}
@keyframes clIn{0%{transform:translateY(30px);opacity:0}100%{transform:none;opacity:1}}
@keyframes clUp{0%{transform:translateY(110%)}100%{transform:none}}
@keyframes clPop{0%{transform:scale(.5);opacity:0}100%{transform:scale(1);opacity:1}}
@keyframes clPulse{from{opacity:.6}to{opacity:1}}
@keyframes clBob{from{transform:translate(-50%,0)}to{transform:translate(-50%,-6px)}}
@keyframes clSwing{0%,100%{transform:rotate(0)}10%{transform:rotate(14deg)}20%{transform:rotate(-12deg)}30%{transform:rotate(6deg)}40%{transform:rotate(0)}}
@keyframes clKnock{0%,100%{transform:translate(-50%,-50%)}50%{transform:translate(-50%,-50%) rotate(1.5deg) scale(1.02)}}
@keyframes clHost{0%{transform:translateX(-50%) translateY(40px) scale(.7);opacity:0}100%{transform:translateX(-50%);opacity:1}}
@keyframes clShake{0%,100%{margin-left:0}25%{margin-left:-8px}75%{margin-left:8px}}
@keyframes clBurst{0%{transform:rotate(var(--a)) translateX(0) scale(.5);opacity:1}100%{transform:rotate(var(--a)) translateX(140px) scale(1.1);opacity:0}}
`;
