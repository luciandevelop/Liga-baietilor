import { useEffect, useState } from "react";
import { EDITION_OPENING } from "./showLines";
import { HOST_NAME, SHOW_NAME } from "../services/showConfig";
import { primeShowAudio, stopShowAudio } from "./ShowStage";
import { useXmasSound } from "./xmasAudio";
import { fontFaces } from "./PorcNorocosGame";

// ══════════════════════════════════════════════════════════════════
// 📺 STUDIOUL — înaintea numerelor artistice (Războiul Sărbătorilor).
// Nan Degru la pupitrul din mijloc, cu maimuțele lângă el; în stânga și în dreapta tabelele
// electronice cu scorul ediției (LIVE), sus generalul spre Trofeu; jos, cele două tabere la pupitre,
// cu capii de afiș în față. Înaintea fiecărui număr, reflectorul îl alege pe cel care urcă pe scenă.
// Muzica: /s4/show/studio.mp3.
// Datele vin din ecranul Războiului (aceleași calcule ca bara Santa–Grinch).
// ══════════════════════════════════════════════════════════════════
const TEAM = {
  santa: { label: "TEAM SANTA", short: "SANTA", c: "#FF5A5F", c2: "#7E0E18", led: "#FF5A4D", mascot: "/s4/mascota_santa.webp", monkey: "Maimuța Santa" },
  grinch: { label: "TEAM GRINCH", short: "GRINCH", c: "#7BD957", c2: "#11502A", led: "#7CFF5E", mascot: "/s4/mascota_grinch.webp", monkey: "Maimuța Grinch" },
};
const BG = {
  1: "radial-gradient(ellipse at 50% 30%, #4a3510 0%, #1a1206 55%, #060402 100%)",
  2: "radial-gradient(ellipse at 50% 30%, #4a1218 0%, #12200f 60%, #040604 100%)",
  3: "radial-gradient(ellipse at 50% 30%, #35145a 0%, #120a28 60%, #04030a 100%)",
  4: "radial-gradient(ellipse at 50% 30%, #14326a 0%, #0b1226 60%, #03050a 100%)",
};
const f1 = (x) => (Math.round((Number(x) || 0) * 10) / 10).toLocaleString("ro-RO");

export default function ShowStudio({ n = 1, teams = {}, score = {}, totals = {}, status = "LIVE", focus = null, first = true, root = "", onDone, onClose }) {
  const o = EDITION_OPENING[n] || { host: [] };
  const fTeam = focus?.team === "grinch" ? "grinch" : "santa";
  const steps = first
    ? [
      ...(o.host || []).map((t) => ({ who: "host", t, d: 3000 })),
      o.santa ? { who: "santa", t: o.santa, d: 2500 } : null,
      o.grinch ? { who: "grinch", t: o.grinch, d: 2500 } : null,
      { who: "host", t: `Primul pe scenă, din ${TEAM[fTeam].label}...`, d: 2600, reveal: true },
    ].filter(Boolean)
    : [{ who: "host", t: `Următorul cap de afiș, din ${TEAM[fTeam].label}...`, d: 2800, reveal: true }];
  const [k, setK] = useState(0);
  const { on: soundOn } = useXmasSound();
  // Muzica studioului (/s4/show/studio.mp3, adusă de Lu): pornește la fiecare intrare în studio, de la început;
  // numărul care urmează o înlocuiește cu muzica lui.
  useEffect(() => { if (soundOn) primeShowAudio(`${root}/s4/show/studio.mp3`); else stopShowAudio(); }, [soundOn]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (k >= steps.length) { onDone?.(); return undefined; }
    const t = setTimeout(() => setK((x) => x + 1), steps[k].d);
    return () => clearTimeout(t);
  }, [k]); // eslint-disable-line react-hooks/exhaustive-deps
  const step = steps[Math.min(k, steps.length - 1)];
  const reveal = !!step.reveal;
  const who = step.who === "host" ? { name: HOST_NAME, c: "#C99A2E", b: "#151515" } : { name: TEAM[step.who].monkey, c: step.who === "grinch" ? "#3d8a2a" : "#c0262c", b: TEAM[step.who].c };

  return (
    <div style={{ ...st.wrap, background: BG[n] || BG[1] }}>
      <style>{fontFaces(root + "/s4/porc") + KEYF}</style>
      <div style={st.top}>
        <div style={st.kicker}>📺 {SHOW_NAME.toUpperCase()} · EDIȚIA {n}</div>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" style={st.btn} onClick={() => onDone?.()}>SKIP ⏭</button>
          <button type="button" style={st.btn} onClick={() => onClose?.()}>✕</button>
        </div>
      </div>

      {/* Generalul — spre Trofeu */}
      <div style={st.trophy}>
        <div style={st.dots} />
        <span style={{ ...st.trSide, color: TEAM.santa.led, textShadow: `0 0 10px ${TEAM.santa.led}` }}>SANTA {totals.santa ?? 0}</span>
        <span style={st.trMid}>🏆 GENERAL · TROFEUL</span>
        <span style={{ ...st.trSide, color: TEAM.grinch.led, textShadow: `0 0 10px ${TEAM.grinch.led}`, textAlign: "right" }}>{totals.grinch ?? 0} GRINCH</span>
      </div>

      {/* Replica */}
      <div style={st.bubbleZone}>
        <div key={k} style={{ ...st.bubble, borderColor: who.b }}><b style={{ color: who.c }}>{who.name}:</b> {step.t}</div>
      </div>

      <div style={st.stage}>
        <div style={st.beamL} /><div style={st.beamR} />
        <div style={st.ledWall} />

        {/* Tabelele electronice: scorul ediției */}
        {["santa", "grinch"].map((t) => (
          <div key={t} style={{ ...st.board, [t === "santa" ? "left" : "right"]: "2.5%", borderColor: TEAM[t].c, boxShadow: `0 0 18px ${TEAM[t].c}55, inset 0 0 22px rgba(0,0,0,.8)` }}>
            <div style={{ ...st.boardHead, background: TEAM[t].c2 }}>{TEAM[t].short}</div>
            <div style={{ ...st.boardNum, color: TEAM[t].led, textShadow: `0 0 8px ${TEAM[t].led}, 0 0 22px ${TEAM[t].led}88` }}>{f1(score[t])}</div>
            <div style={st.boardDots} />
            <div style={st.boardFoot}>EDIȚIA {n} · {status}</div>
          </div>
        ))}

        {/* Prezentatorul, la pupitrul din mijloc, cu maimuțele */}
        <img src={`${root}/s4/show/nan_${n}.webp`} alt={HOST_NAME} style={st.host} onError={(e) => { e.currentTarget.style.visibility = "hidden"; }} />
        <img src={root + TEAM.santa.mascot} alt="" style={{ ...st.mascot, left: "27%", animation: step.who === "santa" ? "ssHop .5s ease-in-out infinite alternate" : "none" }} />
        <img src={root + TEAM.grinch.mascot} alt="" style={{ ...st.mascot, right: "27%", animation: step.who === "grinch" ? "ssHop .5s ease-in-out infinite alternate" : "none" }} />
        <div style={st.hostDesk}><span>{HOST_NAME.toUpperCase()}</span></div>

        {/* Taberele la pupitre; capii de afiș în față */}
        {["santa", "grinch"].map((t) => {
          const list = teams[t] || [];
          const back = list.filter((m) => !m.cap), caps = list.filter((m) => m.cap);
          const sideOn = reveal && fTeam === t;
          return (
            <div key={t} style={{ ...st.pod, [t === "santa" ? "left" : "right"]: 0, animation: first ? `${t === "santa" ? "ssInL" : "ssInR"} .7s cubic-bezier(.2,1.1,.4,1) both` : "none" }}>
              {sideOn && <div style={st.spotBeam} />}
              {[back.slice(0, Math.ceil(back.length / 2)), back.slice(Math.ceil(back.length / 2))].map((row, r) => row.map((m, j) => {
                const w = 34, span = r ? [18, 100] : [0, 82], left = row.length > 1 ? span[0] + (j * (span[1] - span[0] - w)) / (row.length - 1) : (span[0] + span[1] - w) / 2;
                return <img key={m.uid} src={m.img} alt={m.name} style={{ ...st.backImg, left: `${left}%`, width: `${w}%`, bottom: r ? "14%" : "26%", height: r ? "40%" : "36%", opacity: reveal ? 0.45 : 1 }} onError={(e) => { e.currentTarget.style.visibility = "hidden"; }} />;
              }))}
              {caps.map((m, j) => {
                const on = reveal && focus?.uid === m.uid, left = caps.length > 1 ? 4 + j * 40 : 24;
                return (
                  <div key={m.uid} style={{ ...st.cap, left: `${left}%`, opacity: reveal && !on ? 0.5 : 1, transform: on ? "scale(1.14) translateY(-4%)" : "none", zIndex: on ? 1 : 0 }}>
                    <img src={m.img} alt={m.name} style={{ ...st.capImg, filter: on ? `drop-shadow(0 0 14px #FBE3A0) drop-shadow(0 0 4px ${TEAM[t].c})` : "drop-shadow(0 8px 10px rgba(0,0,0,.6))" }} onError={(e) => { e.currentTarget.style.visibility = "hidden"; }} />
                    <div style={{ ...st.capTag, background: on ? "#FBE3A0" : "rgba(0,0,0,.72)", color: on ? "#151515" : "#fff" }}>{m.name}</div>
                  </div>
                );
              })}
              <div style={{ ...st.desk, background: `linear-gradient(180deg, ${TEAM[t].c} 0%, ${TEAM[t].c2} 70%, #0b0606 100%)` }}>
                <div style={st.deskLed}>{TEAM[t].label}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const KEYF = `
@keyframes ssInL{0%{transform:translateX(-60%);opacity:0}100%{transform:none;opacity:1}}
@keyframes ssInR{0%{transform:translateX(60%);opacity:0}100%{transform:none;opacity:1}}
@keyframes ssHop{0%{transform:translateY(0)}100%{transform:translateY(-8px)}}
@keyframes ssPop{0%{transform:scale(.85);opacity:0}100%{transform:none;opacity:1}}
@keyframes ssSweepL{0%,100%{transform:rotate(18deg)}50%{transform:rotate(-6deg)}}
@keyframes ssSweepR{0%,100%{transform:rotate(-18deg)}50%{transform:rotate(6deg)}}
@keyframes ssBeam{0%,100%{opacity:.55}50%{opacity:.9}}
`;
const LED_FONT = "PNOswald, Oswald, sans-serif";
const st = {
  wrap: { position: "fixed", inset: 0, zIndex: 3100, color: "#F5F1E6", display: "flex", flexDirection: "column", maxWidth: 480, margin: "0 auto", overflow: "hidden", fontFamily: "PNInter, system-ui, sans-serif" },
  top: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 12px 0", position: "relative", zIndex: 6 },
  kicker: { fontSize: 11, fontWeight: 800, letterSpacing: ".12em", color: "#FBE3A0" },
  btn: { minHeight: 36, padding: "0 12px", borderRadius: 999, border: "1px solid rgba(255,255,255,.3)", background: "rgba(0,0,0,.45)", color: "#fff", fontWeight: 800, fontSize: 13, cursor: "pointer" },
  trophy: { position: "relative", margin: "10px 10px 0", padding: "8px 12px", borderRadius: 10, background: "#07070a", border: "1px solid #3a3020", boxShadow: "inset 0 0 18px rgba(0,0,0,.9), 0 0 14px rgba(251,227,160,.15)", display: "flex", alignItems: "center", gap: 6, zIndex: 5, overflow: "hidden" },
  dots: { position: "absolute", inset: 0, background: "radial-gradient(circle, transparent 1.1px, rgba(0,0,0,.45) 1.5px) 0 0/4px 4px", pointerEvents: "none" },
  trSide: { flex: 1, font: `700 21px/1 ${LED_FONT}`, letterSpacing: ".06em" },
  trMid: { font: `700 11px/1.2 ${LED_FONT}`, letterSpacing: ".14em", color: "#FBE3A0", textShadow: "0 0 8px rgba(251,227,160,.7)", textAlign: "center" },
  bubbleZone: { minHeight: 74, display: "flex", alignItems: "center", justifyContent: "center", padding: "8px 12px 0", position: "relative", zIndex: 6 },
  bubble: { maxWidth: 440, background: "#FFFDF6", color: "#151515", border: "3px solid #151515", borderRadius: 16, padding: "8px 12px", fontWeight: 700, fontSize: 14.5, lineHeight: 1.3, boxShadow: "0 6px 0 rgba(0,0,0,.35)", animation: "ssPop .3s ease-out both" },
  stage: { position: "relative", flex: 1, overflow: "hidden" },
  beamL: { position: "absolute", left: "8%", top: -40, width: "34%", height: "85%", background: "linear-gradient(180deg, rgba(255,236,190,.28), rgba(255,236,190,0))", clipPath: "polygon(40% 0, 60% 0, 100% 100%, 0 100%)", transformOrigin: "50% 0", animation: "ssSweepL 6s ease-in-out infinite", pointerEvents: "none" },
  beamR: { position: "absolute", right: "8%", top: -40, width: "34%", height: "85%", background: "linear-gradient(180deg, rgba(255,236,190,.28), rgba(255,236,190,0))", clipPath: "polygon(40% 0, 60% 0, 100% 100%, 0 100%)", transformOrigin: "50% 0", animation: "ssSweepR 6s ease-in-out infinite", pointerEvents: "none" },
  ledWall: { position: "absolute", left: "30%", right: "30%", top: "4%", height: "44%", borderRadius: 10, background: "radial-gradient(circle, rgba(251,227,160,.16) 1px, transparent 1.6px) 0 0/7px 7px, linear-gradient(180deg, rgba(251,227,160,.08), rgba(0,0,0,0))", border: "1px solid rgba(251,227,160,.18)" },
  board: { position: "absolute", top: "6%", width: "29%", borderRadius: 10, border: "2px solid", background: "#060608", overflow: "hidden", textAlign: "center", zIndex: 3 },
  boardHead: { font: `700 13px/1 ${LED_FONT}`, letterSpacing: ".16em", color: "#fff", padding: "6px 0" },
  boardNum: { font: `700 34px/1.25 ${LED_FONT}`, letterSpacing: ".02em", padding: "4px 2px 0", fontVariantNumeric: "tabular-nums" },
  boardDots: { position: "absolute", left: 0, right: 0, top: 25, bottom: 0, background: "radial-gradient(circle, transparent 1.1px, rgba(0,0,0,.5) 1.5px) 0 0/4px 4px", pointerEvents: "none" },
  boardFoot: { font: `600 9.5px/1.3 ${LED_FONT}`, letterSpacing: ".1em", color: "#cfc6ad", padding: "2px 4px 6px" },
  host: { position: "absolute", left: "50%", bottom: "41%", height: "46%", transform: "translateX(-50%)", zIndex: 2, filter: "drop-shadow(0 10px 16px rgba(0,0,0,.7))" },
  mascot: { position: "absolute", bottom: "47%", width: "12%", zIndex: 4, filter: "drop-shadow(0 6px 8px rgba(0,0,0,.6))" },
  hostDesk: { position: "absolute", left: "32%", right: "32%", bottom: "39%", height: "9%", borderRadius: "14px 14px 4px 4px", background: "linear-gradient(180deg, #F7D774 0%, #B8862A 45%, #5a3c10 100%)", boxShadow: "0 -4px 18px rgba(251,227,160,.35)", zIndex: 3, display: "flex", alignItems: "center", justifyContent: "center" },
  pod: { position: "absolute", bottom: 0, width: "50%", height: "50%", zIndex: 4 },
  spotBeam: { position: "absolute", left: "5%", right: "5%", bottom: 0, height: "260%", background: "linear-gradient(0deg, rgba(255,240,200,.42), rgba(255,240,200,0))", clipPath: "polygon(35% 0, 65% 0, 100% 100%, 0 100%)", animation: "ssBeam 1s ease-in-out infinite", pointerEvents: "none" },
    backImg: { position: "absolute", objectFit: "contain", objectPosition: "50% 100%", transition: "opacity .3s", zIndex: 0 },
    cap: { position: "absolute", bottom: "2%", width: "52%", height: "62%", transformOrigin: "50% 100%", transition: "transform .35s cubic-bezier(.2,1.2,.4,1), opacity .3s" },
  capImg: { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain", objectPosition: "50% 100%" },
  capTag: { position: "absolute", top: "3%", left: "50%", transform: "translateX(-50%)", width: "max-content", padding: "2px 8px", borderRadius: 999, font: `700 11px/1.3 ${LED_FONT}`, letterSpacing: ".04em", whiteSpace: "nowrap", position: "relative", zIndex: 2 },
  desk: { position: "absolute", left: "3%", right: "3%", bottom: 0, height: "15%", borderRadius: "10px 10px 0 0", boxShadow: "0 -6px 18px rgba(0,0,0,.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 2 },
  deskLed: { font: `700 13px/1 ${LED_FONT}`, letterSpacing: ".16em", color: "#FFF6DA", textShadow: "0 0 8px rgba(255,240,200,.8)" },
};
// numele prezentatorului pe pupitru
st.hostDesk = { ...st.hostDesk, font: `700 12px/1 ${LED_FONT}`, letterSpacing: ".16em", color: "#2a1a04" };
