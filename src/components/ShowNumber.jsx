import { useEffect, useMemo, useRef, useState } from "react";
import { NUMBERS, EDITION_OPENING, numberText } from "./showLines";
import { HOST_NAME, edition as editionOf } from "../services/showConfig";
import { audioCtx, playSnd, unlockAudio, useXmasSound } from "./xmasAudio";
import ShowStage from "./ShowStage";
import { choreoFor } from "./showChoreo";
import { showAssetsFor } from "./showAssets";
import { fontFaces } from "./PorcNorocosGame";
import ShowStudio from "./ShowStudio";

// ══════════════════════════════════════════════════════════════════
// 🎭 NUMERELE ARTISTICE ale capilor de afiș (~30 s fiecare, SKIP oricând).
// Pentru fiecare cap: prezentatorul îl anunță, personajul intră sub reflector, 3 replici,
// aplauze. Muzica numărului: /s4/show/numar_<personaj>.mp3 (o aduce Lu; dacă lipsește,
// numărul merge fără ea). Imaginea prezentatorului: /s4/show/nan_<ediție>.webp (provizoriu: insignă).
// ══════════════════════════════════════════════════════════════════
const DUR = { intro: 4200, enter: 1600, line: 6200, outro: 3000 };

function useMusic(src, on) {
  const ref = useRef(null);
  useEffect(() => {
    if (!on || !src) return undefined;
    const ctx = audioCtx(); const el = new Audio(); el.src = src; el.preload = "auto";
    let g = null;
    try { if (ctx) { const s = ctx.createMediaElementSource(el); g = ctx.createGain(); g.gain.value = 0.55; s.connect(g).connect(ctx.destination); } } catch { g = null; }
    el.play().catch(() => {}); ref.current = el;
    return () => { try { el.pause(); } catch { /* gata */ } };
  }, [src, on]);
  return ref;
}

export function HostBadge({ n, size = 64 }) {
  const [ok, setOk] = useState(true);
  return ok
    ? <img src={`/s4/show/nan_${n}.webp`} alt={HOST_NAME} onError={() => setOk(false)} style={{ height: size * 1.6, width: "auto", objectFit: "contain", filter: "drop-shadow(0 8px 12px rgba(0,0,0,.6))" }} />
    : <div style={{ width: size, height: size, borderRadius: "50%", background: "radial-gradient(circle at 35% 30%, #3a2c12, #120d06)", border: "2px solid #D7A63C", display: "flex", alignItems: "center", justifyContent: "center", fontSize: size * 0.45, boxShadow: "0 0 18px rgba(215,166,60,.45)" }}>🎤</div>;
}

// Coada de numere: personajele cu număr propriu (coregrafie + poze) rulează pe scena animată (ShowStage);
// celelalte rămân pe numărul simplu de mai jos (ClassicNumber).
// `studio` (opțional): înaintea fiecărui număr, studioul cu Nan Degru, tabelele și taberele (ShowStudio).
// onDone (opțional): cheamat când s-a ajuns la capătul numerelor (văzute sau cu SKIP), nu la ✕.
export default function ShowNumber({ queue, edition, figureOf, nameOf, onClose, onDone = null, again = {}, studio = null }) {
  const [i, setI] = useState(0);
  const [inStudio, setInStudio] = useState(!!studio);
  const cur = queue[i];
  if (!cur) return null;
  const next = () => { if (i + 1 < queue.length) { setI(i + 1); if (studio) setInStudio(true); } else { onDone?.(); onClose(); } };
  const team = cur.team === "grinch" ? "grinch" : "santa";
  if (studio && inStudio) return <ShowStudio key={`studio-${i}`} n={edition} {...studio} focus={{ uid: cur.uid, team }} first={i === 0} onDone={() => setInStudio(false)} onClose={onClose} />;
  const stage = showAssetsFor(cur.character, nameOf(cur.uid), team);
  if (stage) return <StageNumber key={i} cur={cur} team={team} stage={stage} edition={edition} pos={i} total={queue.length} isAgain={!!again[cur.uid]} onNext={next} onClose={onClose} />;
  return <ClassicNumber key={i} queue={[cur]} pos={i} total={queue.length} edition={edition} figureOf={figureOf} nameOf={nameOf} again={again} onDone={next} onClose={onClose} />;
}

function StageNumber({ cur, team, stage, edition, pos, total, isAgain, onNext, onClose }) {
  const { on: soundOn } = useXmasSound();
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const ch = choreoFor(cur.character, NUMBERS[cur.character], team);
  const txt = numberText(cur.character, editionOf(edition)?.vote);
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 3100, background: "#000" }}>
      <div style={{ position: "relative", height: "100%", maxWidth: 480, margin: "0 auto", overflow: "hidden" }}>
        <style>{fontFaces("/s4/porc")}</style>
        <ShowStage choreo={ch} troupe={ch.troupe ? ch.troupe(stage.troupe) : []} performer={stage.performer} hostName={HOST_NAME} hostImg={`/s4/show/nan_${edition}.webp`}
          introLine={isAgain && txt.again ? txt.again : txt.intro} lines={txt.lines} music={stage.music} soundOn={soundOn} assets={stage.assets} autoStart counter={`${pos + 1}/${total}`}
          onEnd={() => { timer.current = setTimeout(onNext, 1800); }} onSkip={onNext} onClose={onClose} />
      </div>
    </div>
  );
}

function ClassicNumber({ queue, edition, figureOf, nameOf, onClose, onDone, pos = 0, total, again = {} }) {
  // queue: [{ uid, character, team }]
  const [i, setI] = useState(0);
  const [stage, setStage] = useState("intro");
  const [line, setLine] = useState(0);
  const { on: soundOn } = useXmasSound();
  const cur = queue[i];
  const num = { ...(NUMBERS[cur?.character] || { act: "Număr surpriză", fx: "gala" }), ...numberText(cur?.character, editionOf(edition)?.vote) };
  const isAgain = !!again[cur?.uid];
  useMusic(cur ? `/s4/show/numar_${cur.character}.mp3` : null, soundOn && stage !== "intro");
  useEffect(() => { unlockAudio(); }, []);
  useEffect(() => {
    if (!cur) return undefined;
    setStage("intro"); setLine(0);
    const ts = [];
    let t = isAgain ? 3200 : DUR.intro;
    ts.push(setTimeout(() => { setStage("enter"); playSnd("sfx_whoosh", soundOn, 0.4); }, t)); t += DUR.enter;
    const lines = isAgain ? num.lines.slice(0, 1) : num.lines;
    lines.forEach((_, k) => { ts.push(setTimeout(() => { setStage("line"); setLine(k); }, t)); t += DUR.line; });
    ts.push(setTimeout(() => { setStage("outro"); playSnd("sfx_fanfare_" + (cur.team === "grinch" ? "grinch" : "santa"), soundOn, 0.5); }, t)); t += DUR.outro;
    ts.push(setTimeout(() => next(), t));
    return () => ts.forEach(clearTimeout);
  }, [i]); // eslint-disable-line react-hooks/exhaustive-deps
  function next() { if (i + 1 < queue.length) setI(i + 1); else (onDone || onClose)(); }
  const fxBits = useMemo(() => Array.from({ length: 26 }, (_, k) => ({ l: (k * 37) % 100, d: (k % 7) * 0.35, s: 4 + (k % 4) * 2 })), []);
  if (!cur) return null;
  const team = cur.team === "grinch" ? "grinch" : "santa";
  const name = nameOf(cur.uid);
  return (
    <div style={{ ...st.wrap, background: BG[edition] || BG[1] }} onClick={() => unlockAudio()}>
      <style>{KEYF}</style>
      <div style={st.top}>
        <div style={st.kicker}>NUMĂRUL ARTISTIC · {pos + i + 1}/{total || queue.length}</div>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" style={st.btn} onClick={next}>SKIP ⏭</button>
          <button type="button" style={st.btn} onClick={onClose}>✕</button>
        </div>
      </div>
      <div style={st.stage}>
        {/* efecte după tipul numărului */}
        <div style={st.fx} aria-hidden="true">{fxBits.map((b, k) => <i key={k} style={{ ...st.bit, left: `${b.l}%`, width: b.s, height: b.s, animationDelay: `${b.d}s`, background: FX_COLOR[num.fx] || "#FBE3A0", ...(num.fx === "lasere" || num.fx === "rap" ? st.laser : null) }} />)}</div>
        <div style={st.spot} />
        {stage !== "intro" && (
          <div style={st.figWrap}><img src={figureOf(cur.uid, stage === "outro" ? "victorie" : "neutru")} alt={name} style={{ ...st.fig, animation: stage === "enter" ? "snIn 1.2s cubic-bezier(.2,1.2,.4,1) both" : stage === "outro" ? "snJoy .7s ease-in-out 2" : "snBreath 2.6s ease-in-out infinite" }} /></div>
        )}
        <div style={st.host}><HostBadge n={edition} size={58} /><div style={st.hostName}>{HOST_NAME}</div></div>
        <div style={st.bubbleWrap}>
          {stage === "intro" && <div style={st.bubble}><b style={{ color: "#C99A2E" }}>{HOST_NAME}:</b> {isAgain ? num.again : num.intro}</div>}
          {stage === "line" && <div style={{ ...st.bubble, borderColor: team === "grinch" ? "#7BD957" : "#FF5A5F" }}><b style={{ color: team === "grinch" ? "#3d8a2a" : "#c0262c" }}>{name}:</b> {(isAgain ? num.lines.slice(0, 1) : num.lines)[line]}</div>}
          {stage === "outro" && <div style={st.applause}>👏 APLAUZE PENTRU {name.toUpperCase()}! 👏</div>}
        </div>
        <div style={st.act}>{num.act}</div>
      </div>
    </div>
  );
}

export function OpeningLines({ n }) {
  const o = EDITION_OPENING[n]; if (!o) return null;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {o.host.map((l, k) => <div key={k} style={st.miniBubble}><b style={{ color: "#C99A2E" }}>{HOST_NAME}:</b> {l}</div>)}
      <div style={{ ...st.miniBubble, borderLeft: "3px solid #FF5A5F" }}><b style={{ color: "#FF7A7F" }}>Maimuța Santa:</b> {o.santa}</div>
      <div style={{ ...st.miniBubble, borderLeft: "3px solid #7BD957" }}><b style={{ color: "#8BE06A" }}>Maimuța Grinch:</b> {o.grinch}</div>
    </div>
  );
}

const BG = {
  1: "radial-gradient(ellipse at 50% 20%, #3b2a0c 0%, #120c04 55%, #050302 100%)",
  2: "radial-gradient(ellipse at 50% 20%, #3a0f12 0%, #0f1c12 60%, #040705 100%)",
  3: "radial-gradient(ellipse at 50% 20%, #2a0f45 0%, #0d0820 60%, #04030a 100%)",
  4: "radial-gradient(ellipse at 50% 20%, #10264a 0%, #0a0f1f 60%, #03050a 100%)",
};
const FX_COLOR = { sanie: "#FBE3A0", capcane: "#FF9A3C", lasere: "#FF3B5C", spiridusi: "#7BD957", gheata: "#BFE8FF", cor: "#FBE3A0", brad: "#7BD957", cabaret: "#FF6FB5",
  sabotaj: "#7BD957", magie: "#B48CFF", cascadorii: "#FF9A3C", bani: "#FBE3A0", standup: "#FFFFFF", rap: "#7A5CFF", stiri: "#6EC3FF", dans: "#FF6FB5" };
const KEYF = `
@keyframes snIn{0%{transform:translateY(60px) scale(.8);opacity:0}100%{transform:none;opacity:1}}
@keyframes snJoy{0%,100%{transform:none}50%{transform:translateY(-14px) scale(1.03)}}
@keyframes snBreath{0%,100%{transform:scaleY(1)}50%{transform:scaleY(1.015)}}
@keyframes snFall{0%{transform:translateY(-10vh)}100%{transform:translateY(110vh)}}
@keyframes snLaser{0%{transform:rotate(-30deg);opacity:.2}50%{opacity:.9}100%{transform:rotate(30deg);opacity:.2}}
@keyframes snSpot{0%,100%{opacity:.75}50%{opacity:1}}
`;
const st = {
  wrap: { position: "fixed", inset: 0, zIndex: 3100, color: "#F5F1E6", display: "flex", flexDirection: "column", maxWidth: 480, margin: "0 auto", overflow: "hidden" },
  top: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 12px 0", position: "relative", zIndex: 5 },
  kicker: { fontSize: 12, fontWeight: 800, letterSpacing: ".14em", color: "#FBE3A0" },
  btn: { minHeight: 38, padding: "0 12px", borderRadius: 999, border: "1px solid rgba(255,255,255,.3)", background: "rgba(0,0,0,.45)", color: "#fff", fontWeight: 800, fontSize: 13, cursor: "pointer" },
  stage: { position: "relative", flex: 1 },
  fx: { position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none" },
  bit: { position: "absolute", top: -20, borderRadius: "50%", opacity: 0.8, animation: "snFall 4.5s linear infinite" },
  laser: { width: 3, height: "70vh", top: "-10vh", borderRadius: 2, opacity: 0.5, transformOrigin: "50% 0", animation: "snLaser 2.4s ease-in-out infinite alternate" },
  spot: { position: "absolute", left: "50%", top: 0, width: "120%", height: "100%", transform: "translateX(-50%)", background: "linear-gradient(180deg, rgba(255,240,190,0) 0%, rgba(255,236,170,.2) 70%, rgba(255,236,170,0) 100%)", clipPath: "polygon(42% 0, 58% 0, 88% 100%, 12% 100%)", animation: "snSpot 1.6s ease-in-out infinite", pointerEvents: "none" },
  figWrap: { position: "absolute", left: "50%", bottom: "6%", height: "58%", transform: "translateX(-50%)" },
  fig: { height: "100%", width: "auto", maxWidth: "none", transformOrigin: "50% 100%", filter: "drop-shadow(0 14px 18px rgba(0,0,0,.7))" },
  host: { position: "absolute", left: 10, top: 14, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, zIndex: 3 },
  hostName: { fontSize: 11, fontWeight: 900, letterSpacing: ".1em", color: "#FBE3A0", background: "rgba(0,0,0,.55)", padding: "3px 8px", borderRadius: 999 },
  bubbleWrap: { position: "absolute", left: 12, right: 12, top: "14%", display: "flex", justifyContent: "center", zIndex: 4 },
  bubble: { maxWidth: 420, background: "#FFFDF6", color: "#151515", border: "3px solid #151515", borderRadius: 18, padding: "10px 14px", fontWeight: 700, fontSize: 16, lineHeight: 1.35, boxShadow: "0 8px 0 rgba(0,0,0,.35)" },
  applause: { fontSize: 20, fontWeight: 900, color: "#FBE3A0", textShadow: "0 2px 10px #000", textAlign: "center" },
  act: { position: "absolute", left: 0, right: 0, bottom: 14, textAlign: "center", fontSize: 12.5, fontWeight: 700, color: "#cfc6ad", textShadow: "0 1px 4px #000" },
  miniBubble: { background: "rgba(255,255,255,.06)", border: "1px solid rgba(255,255,255,.1)", borderRadius: 12, padding: "8px 10px", fontSize: 13.5, lineHeight: 1.35 },
};
