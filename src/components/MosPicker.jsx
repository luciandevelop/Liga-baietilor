import { useEffect, useRef, useState } from "react";
import "@fontsource/great-vibes/400.css";
import PlayerAvatar from "./PlayerAvatar";
import { playSnd, useXmasSound } from "./xmasAudio";

// ══════════════════════════════════════════════════════════════════
// 🎄 Alegerea colegului pentru Lista lui Moș („Cuminte sau Obraznic?”).
// Colegii „trăiesc”: se leagănă, se roagă să fie aleși la Cuminți, se sperie
// și amenință când alegi la Obraznici, reacționează când îi alegi.
// DOAR spectacol: alegerea e exact aceeași (onPick(uid)), regulile nu se schimbă.
// ══════════════════════════════════════════════════════════════════
const SCRIPT = "'Great Vibes', 'Segoe Script', cursive";
const LINES = {
  perfIdle: ["Alege-mă pe mine, sunt cel mai bun!", "Nu sunt eu prietenul tău?", "Pe mine! Pe mine! 🙋", "Am fost cuminte tot anul. Aproape.", "Fac puncte, jur pe sania lui Moș!", "Dacă nu mă alegi, plâng. Pe bune.", "Ți-am dat like la toate pozele…", "Eu sunt investiția sigură, frate!", "Hai, că-ți fac cinste la o bere. 🍺", "Uită-te la mine. Ăsta e un om cuminte."],
  perfPicked: ["Știam eu că mă iubești! ❤️", "Nu te dezamăgesc, frate!", "Ai ochi buni. 😎", "Moșule, ai auzit? Sunt cuminte!"],
  jealous: ["Ce are el și n-am eu?", "Serios? EL?", "Bine. Ține minte asta.", "Trădare la Polul Nord!"],
  contraIdle: ["Nu crezi că o să mă supăr?", "Vrei să încetăm prietenia?", "Nu mai primești nimic de Crăciun!", "Ce am eu și n-are el?", "Eu? Obraznic? Sunt un înger! 😇", "Te țin minte, să știi.", "Mă duc să-i spun lui Moș!", "Gândește-te bine ce faci…", "Îți aduce Moș nuiaua, să știi. 🌿", "Nu pe mine, te rog… 🥺"],
  contraPicked: ["Asta e trădare!", "Ok. Război.", "Îți iei nuiaua, să știi. 🌿", "Vedem cine râde la final. 😏", "Bine… nu te mai salut."],
  relief: ["Fiuu… 😮‍💨", "Am scăpat!", "Săracu' de el…"],
};
const pickOne = (arr, avoid) => { let x; let n = 0; do { x = arr[Math.floor(Math.random() * arr.length)]; n++; } while (x === avoid && n < 5); return x; };

export default function MosPicker({ perf, list, taken, current, nameOf, avatarOf, onPick, onClose }) {
  const { on } = useXmasSound();
  const free = list.filter((u) => !taken.has(u));
  const [bubbles, setBubbles] = useState({}); // uid → { text, k }
  const [scared, setScared] = useState({}); // uid → true
  const [chosen, setChosen] = useState(null);
  const seq = useRef(0);
  const lastLine = useRef(null);

  // colegii vorbesc pe rând, câte 2, cât timp e deschisă foaia
  useEffect(() => {
    if (chosen || free.length === 0) return undefined;
    const tick = () => {
      // doi colegi de pe rânduri diferite, ca baloanele să nu se suprapună
      const sh = free.slice().sort(() => Math.random() - 0.5); const row = (u) => Math.floor(list.indexOf(u) / 3);
      const pool = sh.length ? [sh[0], ...sh.slice(1).filter((u) => row(u) !== row(sh[0])).slice(0, 1)] : [];
      const nb = {};
      pool.forEach((u) => { const t = pickOne(perf ? LINES.perfIdle : LINES.contraIdle, lastLine.current); lastLine.current = t; nb[u] = { text: t, k: ++seq.current }; });
      setBubbles(nb);
      if (!perf) { const sc = {}; free.slice().sort(() => Math.random() - 0.5).slice(0, Math.min(3, free.length)).forEach((u) => { sc[u] = true; }); setScared(sc); }
    };
    tick();
    const iv = setInterval(tick, 2600);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosen, perf, free.length]);

  function choose(uid) {
    if (chosen) return;
    setChosen(uid);
    playSnd(perf ? "sfx_stampila_cuminte" : "sfx_stampila_obraznic", on, 0.6);
    const others = free.filter((u) => u !== uid).sort(() => Math.random() - 0.5);
    const nb = { [uid]: { text: pickOne(perf ? LINES.perfPicked : LINES.contraPicked), k: ++seq.current } };
    if (others[0]) nb[others[0]] = { text: pickOne(perf ? LINES.jealous : LINES.relief), k: ++seq.current };
    setBubbles(nb); setScared({});
    setTimeout(() => onPick(uid), 1300);
  }

  return (
    <div style={p.back} onClick={onClose}>
      <style>{CSS}</style>
      <div className="bx-sheet" style={p.sheet} onClick={(e) => e.stopPropagation()}>
        <div style={p.grip} />
        <div style={p.title}>Pe cine scrii la {perf ? <span style={{ color: "#1f6b35" }}>Cuminți</span> : <span style={{ color: "#8b1a12" }}>Obraznici</span>}?</div>
        <div style={p.sub}>{perf ? "Toți vor pe lista bună. Unii chiar o merită." : "Atenție: cei de pe listă te țin minte."}</div>
        <div style={p.grid}>
          {list.map((uid, i) => {
            const isTaken = taken.has(uid);
            const isCur = uid === current;
            const b = bubbles[uid];
            const isChosen = chosen === uid;
            return (
              <button key={uid} type="button" disabled={isTaken || !!chosen} onClick={() => choose(uid)}
                className={isChosen ? "mp-chosen" : scared[uid] ? "mp-scared" : ""}
                style={{ ...p.cell, ...(isCur ? { borderColor: perf ? "#1f6b35" : "#8b1a12" } : {}), ...(isTaken ? p.taken : {}), ...(isChosen ? { borderColor: perf ? "#1f6b35" : "#8b1a12", background: perf ? "rgba(31,107,53,0.14)" : "rgba(139,26,18,0.12)" } : {}) }}>
                {b && <span key={b.k} className={i % 3 === 1 ? "mp-bubble" : "mp-bubble-side"} style={{ ...p.bubble, ...(i % 3 === 0 ? { left: 4, transform: "none" } : i % 3 === 2 ? { left: "auto", right: 4, transform: "none" } : {}) }}>{b.text}</span>}
                <span className="mp-bob" style={{ display: "inline-flex", position: "relative", animationDelay: `${(i % 7) * -0.37}s` }}>
                  <PlayerAvatar avatarId={avatarOf(uid)} nickname={nameOf(uid)} size={54} />
                  {scared[uid] && !chosen && <span style={p.emoji}>😱</span>}
                  {isChosen && <span style={p.emoji}>{perf ? "😇" : "😈"}</span>}
                </span>
                <span style={p.name}>{nameOf(uid)}</span>
                {isTaken && <span style={p.tag}>e deja pe listă</span>}
              </button>
            );
          })}
        </div>
        <button type="button" style={p.close} onClick={onClose}>Închide</button>
      </div>
    </div>
  );
}

const CSS = `
@keyframes mpBob { 0%,100% { transform: translateY(0) rotate(0); } 50% { transform: translateY(-3px) rotate(-2deg); } }
@keyframes mpScared { 0%,100% { transform: translateX(0); } 25% { transform: translateX(-2px) rotate(-1deg); } 75% { transform: translateX(2px) rotate(1deg); } }
@keyframes mpBubble { 0% { opacity: 0; transform: translate(-50%, 6px) scale(.7); } 12% { opacity: 1; transform: translate(-50%, 0) scale(1.04); } 85% { opacity: 1; } 100% { opacity: 0; transform: translate(-50%, -4px); } }
@keyframes mpBubbleSide { 0% { opacity: 0; transform: translateY(6px) scale(.7); } 12% { opacity: 1; transform: none; } 85% { opacity: 1; } 100% { opacity: 0; } }
@keyframes mpChosen { 0% { transform: scale(1); } 35% { transform: scale(1.12) rotate(-2deg); } 100% { transform: scale(1.04); } }
.mp-bob { animation: mpBob 2.4s ease-in-out infinite; }
.mp-scared { animation: mpScared .22s linear infinite; }
.mp-chosen { animation: mpChosen .5s cubic-bezier(.2,.9,.3,1.3) both; }
.mp-bubble { animation: mpBubble 2.5s ease-out both; }
.mp-bubble-side { animation: mpBubbleSide 2.5s ease-out both; }
`;
const p = {
  back: { position: "fixed", inset: 0, background: "rgba(4,6,14,0.72)", zIndex: 80, display: "flex", alignItems: "flex-end", justifyContent: "center" },
  sheet: { width: "100%", maxWidth: 520, maxHeight: "86vh", overflowY: "auto", overflowX: "hidden", borderRadius: "22px 22px 0 0", padding: "10px 12px 18px", background: "radial-gradient(120% 70% at 50% 0%, #fbf1d6 0%, #f1ddb0 60%, #e2c48a 100%)", borderTop: "3px solid #b8862f", color: "#2a160b", boxShadow: "0 -12px 40px rgba(0,0,0,0.5)" },
  grip: { width: 44, height: 5, borderRadius: 3, background: "rgba(90,60,20,0.35)", margin: "0 auto 8px" },
  title: { fontFamily: SCRIPT, fontSize: 36, lineHeight: 1.05 },
  sub: { fontFamily: "Georgia, serif", fontStyle: "italic", fontSize: 12.5, color: "#7a5a2a", margin: "2px 0 14px" },
  grid: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", columnGap: 10, rowGap: 14, paddingTop: 50 },
  cell: { position: "relative", display: "flex", flexDirection: "column", alignItems: "center", gap: 4, padding: "12px 4px 10px", borderRadius: 14, border: "1.5px solid rgba(138,90,0,0.3)", background: "rgba(255,248,230,0.65)", color: "#2a160b", cursor: "pointer", overflow: "visible" },
  taken: { opacity: 0.4, filter: "grayscale(0.8)" },
  name: { fontFamily: SCRIPT, fontSize: 21, lineHeight: 1.1, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  tag: { fontSize: 10.5, fontStyle: "italic", color: "#7a5a2a" },
  emoji: { position: "absolute", right: -8, top: -6, fontSize: 20 },
  bubble: { position: "absolute", bottom: "calc(100% - 10px)", left: "50%", transform: "translateX(-50%)", zIndex: 5, width: 150, padding: "7px 9px", borderRadius: 12, background: "#fff", color: "#2a160b", fontSize: 12.5, fontWeight: 700, lineHeight: 1.25, boxShadow: "0 6px 16px rgba(60,30,0,0.35)", border: "1.5px solid #2a160b", pointerEvents: "none" },
  close: { width: "100%", marginTop: 14, padding: "12px", borderRadius: 12, border: "1.5px solid rgba(90,60,20,0.4)", background: "transparent", color: "#5a3a12", fontWeight: 800, fontSize: 14 },
};
