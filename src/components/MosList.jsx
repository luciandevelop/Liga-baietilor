import { useEffect, useRef, useState } from "react";
import "@fontsource/great-vibes/400.css";
import "@fontsource/mountains-of-christmas/700.css";
import PlayerAvatar from "./PlayerAvatar";
import { playSnd, playLoop, unlockAudio, useXmasSound } from "./xmasAudio";

// ══════════════════════════════════════════════════════════════════
// 📜 LISTA LUI MOȘ CRĂCIUN — alegerile din „Cuminte sau Obraznic?” (Sezonul 4).
// Un sul de pergament care se derulează pe biroul lui Moș, la lumina lumânării.
// Numele se scriu cu pana, caligrafic; la trimitere se trântesc ștampilele
// CUMINTE / OBRAZNIC, apoi sigiliul de ceară și semnătura lui Moș.
// Sunete: muz_lista (muzica aleasă de Lu), sfx_pergament, sfx_pana, sfx_stampila_cuminte/obraznic, sfx_sigiliu, sfx_trimis.
// Doar prezentare: alegerea propriu-zisă rămâne în BursaScreen (PickerSheet).
// ══════════════════════════════════════════════════════════════════
const SCRIPT = "'Great Vibes', 'Segoe Script', cursive";
const XMASF = "'Mountains of Christmas', 'Great Vibes', serif";
const INK = "#2a160b";

export default function MosList({ slots, nameOf, avatarOf, editable, justFilled, onOpen, onClear, sealed }) {
  const { on, toggle } = useXmasSound();
  const [stampStep, setStampStep] = useState(sealed ? 9 : 0);
  const wasSealed = useRef(sealed);
  const music = useRef(null);

  useEffect(() => {
    const t = setTimeout(() => playSnd("sfx_pergament", on, 0.7), 150);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!on) { music.current?.stop(300); music.current = null; return undefined; }
    const start = () => { unlockAudio(); if (!music.current) music.current = playLoop("muz_lista", 0.4); };
    start(); window.addEventListener("pointerdown", start, { once: true });
    return () => { window.removeEventListener("pointerdown", start); music.current?.stop(400); music.current = null; };
  }, [on]);
  useEffect(() => { if (justFilled) playSnd("sfx_pana", on, 0.8); }, [justFilled, on]);
  // ștampilele, una câte una, când lista e trimisă
  useEffect(() => {
    if (sealed && !wasSealed.current) {
      setStampStep(0);
      const ts = [1, 2, 3, 4, 5, 6].map((k) => setTimeout(() => { setStampStep(k); playSnd(k <= 2 ? "sfx_stampila_cuminte" : k <= 4 ? "sfx_stampila_obraznic" : k === 5 ? "sfx_sigiliu" : "sfx_trimis", on, 0.9); }, 350 + k * 520));
      wasSealed.current = true;
      return () => ts.forEach(clearTimeout);
    }
    if (!sealed) { wasSealed.current = false; setStampStep(0); }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sealed]);

  const entry = (cat, idx, order) => {
    const uid = slots[cat][idx];
    const fresh = justFilled?.startsWith(`${cat}-${idx}-`);
    const stamped = sealed && stampStep >= order;
    return (
      <div key={`${cat}${idx}`} style={l.line}>
        <span style={l.num}>{idx + 1}.</span>
        {uid ? (
          <button type="button" style={l.entry} onClick={() => editable && onOpen(cat, idx)} disabled={!editable}>
            <span style={{ ...l.seal, background: cat === "perf" ? SEAL_RED : SEAL_COAL }}>
              <PlayerAvatar avatarId={avatarOf(uid)} nickname={nameOf(uid)} size={34} />
            </span>
            <span style={l.nameWrap}>
              <span key={uid} className={fresh ? "ml-write" : ""} style={l.name}>{nameOf(uid)}</span>
              {fresh && <Quill />}
            </span>
            {editable && <span role="button" tabIndex={0} style={l.x} onClick={(e) => { e.stopPropagation(); onClear(cat, idx); }}>×</span>}
            {stamped && <Stamp kind={cat} />}
          </button>
        ) : (
          <button type="button" style={l.empty} onClick={() => editable && onOpen(cat, idx)} disabled={!editable}>
            <span style={l.emptyInk}>atinge ca să scrii un nume…</span>
          </button>
        )}
      </div>
    );
  };

  return (
    <div style={{ ...l.desk, animation: sealed && stampStep >= 1 && stampStep <= 4 ? `mlShake${stampStep % 2 ? "A" : "B"} 260ms linear` : "none" }}>
      <style>{CSS}</style>
      <Snow />
      <div style={l.candle} />
      <button type="button" style={l.sound} onClick={toggle} aria-label="Sunet">{on ? "🔊" : "🔇"}</button>
      <div style={l.santa} className="ml-peek">
        <img src="/s4/mascota_santa.webp" alt="" style={l.santaImg} />
        <div style={l.bubble} className="ml-bubble">Ho-ho-ho!<br /><span style={{ fontSize: 13, fontFamily: "Georgia, serif", fontStyle: "italic" }}>Cine a fost cuminte?</span></div>
      </div>

      <div style={l.rod} className="ml-rod"><i style={{ ...l.knob, left: -10 }} /><i style={{ ...l.knob, right: -10 }} /></div>
      <div style={l.paper} className="ml-unroll">
        <div style={l.grain} />
        <div style={l.title}>Lista lui Moș Crăciun</div>
        <Holly />
        <div style={l.sub}>— Polul Nord · Ediția PLAY LEAGUE —</div>

        <div style={l.section}><span style={{ ...l.secTitle, color: "#1f6b35" }}>Cuminți</span><span style={l.secHint}>cred că fac multe puncte</span></div>
        {entry("perf", 0, 1)}{entry("perf", 1, 2)}
        <div style={{ ...l.section, marginTop: 14 }}><span style={{ ...l.secTitle, color: "#8b1a12" }}>Obraznici</span><span style={l.secHint}>cred că fac puține puncte</span></div>
        {entry("contra", 0, 3)}{entry("contra", 1, 4)}

        <div style={l.foot}>
          {sealed && stampStep >= 5 && <div className="ml-wax" style={l.wax}><span style={l.waxIn}>M</span></div>}
          {sealed && stampStep >= 6 && <div className="ml-write" style={l.sign}>Moș Crăciun</div>}
        </div>
      </div>
      <div style={{ ...l.rod, marginTop: -2 }} className="ml-rod2"><i style={{ ...l.knob, left: -10 }} /><i style={{ ...l.knob, right: -10 }} /></div>
    </div>
  );
}

function Stamp({ kind }) {
  const nice = kind === "perf";
  return (
    <span className="ml-stamp" style={{ ...l.stamp, color: nice ? "#1d7a3c" : "#b3121f", borderColor: nice ? "#1d7a3c" : "#b3121f", transform: `rotate(${nice ? -9 : 7}deg)` }}>
      {nice ? "CUMINTE ✔" : "OBRAZNIC ✘"}
    </span>
  );
}
function Quill() {
  return (
    <svg className="ml-quill" width="34" height="46" viewBox="0 0 34 46" style={l.quill} aria-hidden="true">
      <path d="M30 2 C14 6 6 18 4 40 L7 41 C10 24 18 12 31 4 Z" fill="#f6efe2" stroke="#8c7a5e" strokeWidth="1.2" />
      <path d="M29 4 C17 12 10 24 6 40" stroke="#8c7a5e" strokeWidth="1" fill="none" />
      <path d="M4 40 L2 45 L6 41 Z" fill="#2a160b" />
    </svg>
  );
}
function Holly() {
  return (
    <svg width="150" height="26" viewBox="0 0 150 26" style={{ display: "block", margin: "2px auto 0" }} aria-hidden="true">
      <path d="M8 13 H62 M88 13 H142" stroke="#8a5a00" strokeWidth="1.4" />
      <path d="M75 13 c-9-9-18-6-20 0 c6-1 9 2 9 6 c4-3 8-2 11-6 Z" fill="#1f6b35" />
      <path d="M75 13 c9-9 18-6 20 0 c-6-1-9 2-9 6 c-4-3-8-2-11-6 Z" fill="#2a8a48" />
      <circle cx="72" cy="14" r="3.2" fill="#c8202f" /><circle cx="78" cy="14" r="3.2" fill="#d8303d" /><circle cx="75" cy="10" r="3.2" fill="#b3121f" />
    </svg>
  );
}
function Snow() {
  return <div style={l.snow} className="ml-snow" aria-hidden="true" />;
}

const SEAL_RED = "radial-gradient(circle at 35% 30%, #e0403e, #9c1016 62%, #6a080c)";
const SEAL_COAL = "radial-gradient(circle at 35% 30%, #5a5d66, #24262c 62%, #101114)";
const GRAIN = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.35  0 0 0 0 0.22  0 0 0 0 0.08  0 0 0 0.22 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")`;
const SNOWDOTS = Array.from({ length: 60 }, () => `${Math.round(Math.random() * 420)}px ${Math.round(Math.random() * 900)}px 0 ${Math.random() < 0.3 ? 1.6 : 0.8}px rgba(255,255,255,${(0.4 + Math.random() * 0.5).toFixed(2)})`).join(",");

const CSS = `
@keyframes mlUnroll { from { clip-path: inset(0 0 100% 0); } to { clip-path: inset(0 0 0 0); } }
@keyframes mlRod2 { from { transform: translateY(-560px); } to { transform: none; } }
@keyframes mlWrite { from { clip-path: inset(-20% 100% -20% 0); } to { clip-path: inset(-20% -5% -20% 0); } }
@keyframes mlQuill { 0% { transform: translate(-8px, 4px) rotate(-8deg); opacity: 1; } 85% { transform: translate(160px, -2px) rotate(6deg); opacity: 1; } 100% { transform: translate(175px, -10px) rotate(10deg); opacity: 0; } }
@keyframes mlStamp { 0% { transform: scale(3.2) rotate(var(--r, -9deg)); opacity: 0; } 55% { transform: scale(0.92); opacity: 1; } 100% { opacity: 0.92; } }
@keyframes mlShakeA { 0%,100% { transform: none; } 20% { transform: translate(-4px, 2px); } 40% { transform: translate(4px, -2px); } 60% { transform: translate(-2px, 1px); } }
@keyframes mlShakeB { 0%,100% { transform: none; } 20% { transform: translate(4px, -2px); } 40% { transform: translate(-4px, 2px); } 60% { transform: translate(2px, -1px); } }
@keyframes mlWax { 0% { transform: scale(2.4) rotate(-40deg); opacity: 0; } 60% { transform: scale(0.9) rotate(-8deg); opacity: 1; } 100% { transform: scale(1) rotate(-12deg); } }
@keyframes mlPeek { 0% { transform: translateY(-40px) rotate(-12deg); opacity: 0; } 60% { transform: translateY(4px) rotate(4deg); opacity: 1; } 100% { transform: none; } }
@keyframes mlBubble { 0%,30% { transform: scale(0); } 55% { transform: scale(1.12); } 100% { transform: scale(1); } }
@keyframes mlSnow { from { transform: translateY(-900px); } to { transform: translateY(0); } }
@keyframes mlFlicker { 0%,100% { opacity: .85; } 40% { opacity: 1; } 60% { opacity: .7; } }
.ml-unroll { animation: mlUnroll 1300ms cubic-bezier(.3,.8,.3,1) both; }
.ml-rod2 { animation: mlRod2 1300ms cubic-bezier(.3,.8,.3,1) both; }
.ml-write { display: inline-block; animation: mlWrite 1100ms cubic-bezier(.4,.1,.4,1) both; }
.ml-quill { animation: mlQuill 1100ms ease-in-out both; }
.ml-stamp { animation: mlStamp 380ms cubic-bezier(.2,.9,.3,1.2) both; }
.ml-wax { animation: mlWax 600ms cubic-bezier(.2,.8,.2,1) both; }
.ml-peek { animation: mlPeek 800ms 300ms cubic-bezier(.2,.8,.2,1) both; }
.ml-bubble { transform-origin: 0% 100%; animation: mlBubble 1200ms 500ms ease-out both; }
.ml-snow { animation: mlSnow 22s linear infinite; }
`;

const l = {
  desk: { position: "relative", overflow: "hidden", borderRadius: 18, padding: "64px 14px 18px", margin: "2px 0 12px", background: "radial-gradient(90% 60% at 20% 10%, rgba(255,170,80,0.28), transparent 60%), radial-gradient(70% 50% at 90% 100%, rgba(255,120,40,0.16), transparent 60%), repeating-linear-gradient(90deg, #3a1f12 0 38px, #331a0f 38px 40px, #3d2214 40px 86px), #2a160d", boxShadow: "inset 0 0 80px rgba(0,0,0,0.7)" },
  candle: { position: "absolute", left: -60, top: -60, width: 260, height: 260, borderRadius: "50%", background: "radial-gradient(circle, rgba(255,200,110,0.35), transparent 65%)", animation: "mlFlicker 2.4s ease-in-out infinite", pointerEvents: "none" },
  snow: { position: "absolute", left: 0, top: 0, width: 1, height: 1, boxShadow: SNOWDOTS, pointerEvents: "none", zIndex: 6 },
  sound: { position: "absolute", left: 10, top: 10, width: 38, height: 38, borderRadius: 999, border: "1px solid rgba(255,230,180,0.3)", background: "rgba(20,10,4,0.5)", color: "#fff", fontSize: 16, zIndex: 7 },
  santa: { position: "absolute", right: 8, top: 4, display: "flex", alignItems: "flex-start", gap: 6, zIndex: 7, flexDirection: "row-reverse" },
  santaImg: { width: 86, height: 86, filter: "drop-shadow(0 6px 10px rgba(0,0,0,0.6))" },
  bubble: { marginTop: 8, background: "#fff8ea", color: "#8b1a12", fontFamily: SCRIPT, fontSize: 24, lineHeight: 1.05, padding: "6px 12px 8px", borderRadius: "16px 16px 4px 16px", boxShadow: "0 6px 16px rgba(0,0,0,0.45)", textAlign: "center" },
  rod: { position: "relative", height: 20, margin: "0 -6px", borderRadius: 10, background: "linear-gradient(180deg, #8a5a2b, #d9a35a 35%, #6b3e17 70%, #3c210b)", boxShadow: "0 6px 12px rgba(0,0,0,0.55)", zIndex: 3 },
  knob: { position: "absolute", top: -4, width: 22, height: 28, borderRadius: 12, background: "radial-gradient(circle at 35% 30%, #fff1b8, #e0b040 45%, #8a6210)", boxShadow: "0 3px 6px rgba(0,0,0,0.5)" },
  paper: { position: "relative", margin: "-8px 2px 0", padding: "18px 16px 16px", background: "radial-gradient(120% 70% at 50% 0%, #fbf1d6 0%, #f3e0b4 55%, #e3c48a 100%)", boxShadow: "inset 0 0 34px rgba(120,70,20,0.45), inset 0 -18px 30px rgba(120,70,20,0.25)", clipPath: "polygon(0 0, 100% 0, 100% 100%, 0 100%)" },
  grain: { position: "absolute", inset: 0, backgroundImage: GRAIN, opacity: 0.9, pointerEvents: "none", mixBlendMode: "multiply" },
  title: { position: "relative", fontFamily: SCRIPT, fontSize: 44, lineHeight: 1.05, textAlign: "center", color: "#9c1219", textShadow: "0 1px 0 #fff4d6, 0 0 1px #5a0a0e, 1px 2px 0 rgba(150,90,10,0.35)" },
  sub: { position: "relative", textAlign: "center", fontFamily: "Georgia, serif", fontStyle: "italic", fontSize: 11.5, color: "#7a5a2a", letterSpacing: 0.6, marginBottom: 8 },
  section: { position: "relative", display: "flex", alignItems: "baseline", justifyContent: "space-between", borderBottom: "1.5px solid rgba(120,80,20,0.45)", paddingBottom: 2, marginBottom: 4 },
  secTitle: { fontFamily: SCRIPT, fontSize: 32, lineHeight: 1 },
  secHint: { fontFamily: "Georgia, serif", fontStyle: "italic", fontSize: 11.5, color: "#7a5a2a" },
  line: { position: "relative", display: "flex", alignItems: "center", gap: 6, minHeight: 56, borderBottom: "1px dashed rgba(110,70,20,0.45)" },
  num: { fontFamily: SCRIPT, fontSize: 24, color: "#7a5a2a", width: 18 },
  entry: { position: "relative", flex: 1, display: "flex", alignItems: "center", gap: 10, background: "none", border: "none", padding: "6px 0", minWidth: 0, cursor: "pointer", textAlign: "left" },
  seal: { width: 44, height: 44, borderRadius: "50%", display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0, boxShadow: "0 3px 6px rgba(60,20,0,0.45)" },
  nameWrap: { position: "relative", minWidth: 0, flex: 1 },
  name: { fontFamily: SCRIPT, fontSize: 34, lineHeight: 1.1, color: INK, whiteSpace: "nowrap", textShadow: "0 0 1px rgba(42,22,11,0.6)" },
  quill: { position: "absolute", left: 0, top: -24, pointerEvents: "none" },
  x: { color: "#8b1a12", fontSize: 22, padding: "0 6px", fontWeight: 700, zIndex: 2 },
  stamp: { position: "absolute", right: 4, top: "50%", marginTop: -17, padding: "4px 9px", border: "3px double", borderRadius: 6, fontFamily: XMASF, fontWeight: 700, fontSize: 17, letterSpacing: 1, background: "rgba(255,255,255,0.06)", mixBlendMode: "multiply", opacity: 0.92, pointerEvents: "none" },
  empty: { flex: 1, background: "none", border: "none", textAlign: "left", padding: "16px 0", cursor: "pointer" },
  emptyInk: { fontFamily: "Georgia, serif", fontStyle: "italic", fontSize: 13.5, color: "rgba(110,70,20,0.65)" },
  foot: { position: "relative", minHeight: 64, display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 14, marginTop: 6 },
  wax: { width: 58, height: 58, borderRadius: "50%", background: SEAL_RED, boxShadow: "0 5px 12px rgba(80,10,10,0.5), inset 0 0 0 4px rgba(255,255,255,0.08)", display: "flex", alignItems: "center", justifyContent: "center" },
  waxIn: { width: 42, height: 42, borderRadius: "50%", border: "2px dashed rgba(255,220,200,0.55)", color: "#ffe0d0", fontFamily: SCRIPT, fontSize: 30, display: "flex", alignItems: "center", justifyContent: "center" },
  sign: { fontFamily: SCRIPT, fontSize: 34, color: "#7a0f14" },
};
