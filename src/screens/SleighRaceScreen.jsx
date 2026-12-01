import { useEffect, useMemo, useRef, useState } from "react";
import {
  freshGameState, buildTreasureHuntPreview, applyOutcome, advanceAfterReveal, cashOut, continueAfterCashout,
  TOTAL_STEPS, TREASURE_BONUS, START_LIVES, MAX_POINTS,
} from "../treasureHuntMockData";
import { getMyTreasureRun, saveTreasureRun, publishTreasureResult, computeTreasureFinalPoints, treasureRunStatus } from "../services/surprisesService";
import PiratesLeaderboard from "../components/PiratesLeaderboard";
import PageHeader from "../components/PageHeader";
import { useSeasonCast } from "../components/SeasonIdentity";
import { getAvatarUrl } from "../assets/avatars";
import SleighStage3D from "../components/SleighWorld3D";
import { SEASON_CASTS, characterById } from "../services/seasonCast";
import { OWNERS, ownerPose, MY_LINE, SIDEKICK, ANGEL, DEVIL, FUN, SUSPENSE, finalTitle, ownersForStep, seedOf } from "../sleighRaceTexts";

// ══════════════════════════════════════════════════════════════════
// 🛷 CURSA SĂNIILOR — Comoara Blestemată în haine de Crăciun (Sezonul 4).
// MECANICA E IDENTICĂ: același motor (treasureHuntMockData), aceleași salvări
// (saveTreasureRun / publishTreasureResult), aceeași rezolvare din Admin.
// Fluxul de stări de mai jos e copiat din TreasureHuntScreen (salvare ÎNAINTE de
// a arăta rezultatul, reluare exactă, fără „Reîncepe” în jocul real).
// Diferă doar prezentarea: fiecare jucător vede varianta TABEREI lui —
//   🎅 Santa: sania zboară peste 7 sate spre Polul Nord și livrează cadouri;
//   😈 Grinch: sania se strecoară prin 7 cartiere și fură cadouri.
// Personajul jucătorului (pozele lui din Sezonul 4) stă în sanie.
// ══════════════════════════════════════════════════════════════════

const TRAVEL_MS = { 1: 1900, 2: 1900, 3: 2100, 4: 2300, 5: 2300, 6: 2600, 7: 2600, treasure: 3200 };
const ARRIVAL_PAUSE_MS = 700;
const CHAPTER_INTRO_MS = 1700;
const LIFE_REACTION_MS = 3400;
const resultRevealMsFor = (step) => (step <= 3 ? 3900 : step <= 5 ? 4300 : 4700); // + timp pentru proprietarul care iese din casă
// Ușile citite din Firestore pot veni cu câmpurile în altă ordine ({outcome, label} în loc de {label, outcome}).
// Le aducem mereu la aceeași formă și le comparăm după conținut (casă cu casă), nu ca text.
const canonDoors = (doors) => (Array.isArray(doors) ? doors.map((d) => ({ label: d?.label, outcome: { type: d?.outcome?.type, value: d?.outcome?.value } })) : []);
const doorsKey = (doors) => canonDoors(doors).map((d) => `${d.label}|${d.outcome.type}|${d.outcome.value}`).join(";");
const zoneForStep = (step) => (step <= 3 ? "safe" : step <= 5 ? "danger" : "cursed");
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// ── TEXTELE, pe tabere ──
const TXT = {
  santa: {
    sub: "Moș Crăciun livrează cadourile", hero: "🎅",
    introTitle: "Sania e gata de plecare!",
    intro: [
      "Zbori peste 7 sate triste, fără lumini, până la POLUL NORD. La fiecare sat alegi pe ce horn lași cadoul — și casa se luminează. 🎅",
      "Primele 3 sate dorm liniștite: doar cadouri (+5, +10, +15).",
      "Urmează VISCOLUL și, la final, FURTUNA LUI GRINCH: cărbuni (−10) și capcane care îți iau o viață.",
      "Ai 2 ❤️. De la satul 3 te poți opri oricând cu ce ai strâns.",
      "Ajungi la Polul Nord? +25 bonus (maxim 100 PCT). Pierzi ambele vieți? 0 PCT.",
    ],
    start: "🛷 PORNEȘTE SANIA",
    zone: { safe: "SATELE LINIȘTITE", danger: "VISCOLUL", cursed: "FURTUNA LUI GRINCH" },
    arrive: {
      safe: ["Cer senin, coșuri fumegânde. Orice horn ascunde un cadou.", "Satul doarme. Copiii așteaptă cadourile."],
      danger: ["❄️ VISCOLUL! Nu vezi la doi pași — un horn e plin de cărbuni, altul e o capcană.", "Vântul îți smulge căciula. De aici, nu toate hornurile sunt prietenoase."],
      cursed: ["⚡ FURTUNA LUI GRINCH! Jumătate din hornuri sunt capcane.", "Fulgere verzi pe cer… Grinch te-a simțit. Polul Nord e aproape."],
    },
    ask: "PE CE HORN COBORI?",
    houses: ["Casa cu brad", "Casa cu clopoței", "Casa cu turn", "Casa din deal"],
    travel: ["Clopoțeii sună… 🔔", "Renii zboară spre următorul sat…", "Spre Polul Nord! ✨", "Hoo-hoo-hoo! 🎅"],
    finalTravel: ["Polul Nord se vede! 🌟", "Ultimul zbor… luminile atelierului te cheamă!"],
    gift: (v) => (v >= 20 ? `Ce cadou! Casa s-a luminat: +${v} 🎁✨` : v >= 15 ? `Cadou frumos! +${v} 🎁` : `Un cadouaș: +${v} 🎁`),
    coal: ["Cărbune în horn! −10 💨", "Ai călcat în cenușă… −10 🪨"],
    lifeFirst: ["Sania s-a răsturnat în nămeți! −1 ❤️ 🥶", "Un fulger te-a lovit din plin! −1 ❤️ ⚡", "Renii s-au speriat și te-au aruncat din sanie! −1 ❤️"],
    lifeSecond: ["A doua căzătură… sania e praf. 💥", "Grinch râde de pe munte… s-a terminat. 😈"],
    lastLife: "⚠️ ULTIMA VIAȚĂ — încă o capcană și pierzi tot!",
    cash: (t) => `Ai livrat cadouri de ${t} PCT. Te întorci acasă sau zbori mai departe?`,
    stop: (t) => `🏠 MĂ OPRESC — ${t} PCT`, go: "🛷 ZBOR MAI DEPARTE",
    stopped: { title: "TE-AI ÎNTORS ACASĂ", line: (t) => `Ai păstrat ${t} PCT. Renii mulțumesc. 🦌` },
    treasureTitle: "AI AJUNS LA POLUL NORD!", perfect: "💯 MAXIM ABSOLUT! Cadoul suprem e al tău!",
    treasureLine: ["Atelierul se deschide… sacul magic e al tău! 🎅✨", "Spiridușii aplaudă: ai livrat tot! 🎉"],
    overTitle: "SANIA A RĂMAS ÎN ZĂPADĂ", overLine: ["Ai pierdut ambele vieți. Poate la anul… ❄️", "Grinch a câștigat runda asta. 😈"],
    dest: "POLUL NORD", boardTitle: "🛷 CLASAMENTUL SĂNIILOR",
  },
  grinch: {
    sub: "Grinch fură cadourile", hero: "😈",
    introTitle: "Sania e gata de jaf!",
    intro: [
      "Furișează-te prin 7 cartiere până la ASCUNZĂTOAREA DIN MUNTE. La fiecare alegi o casă și îi bagi aspiratorul de cadouri pe horn. 😈",
      "Primele 3 cartiere dorm adânc: doar cadouri de furat (+5, +10, +15).",
      "Urmează PATRULA SPIRIDUȘILOR și, la final, ATELIERUL LUI MOȘ CRĂCIUN: cărbuni (−10) și capcane care îți iau o viață.",
      "Ai 2 ❤️. De la cartierul 3 poți fugi oricând cu prada.",
      "Ajungi la ascunzătoare? +25 bonus (maxim 100 PCT). Te prind de două ori? 0 PCT.",
    ],
    start: "😈 PORNEȘTE JAFUL",
    zone: { safe: "CARTIERUL ADORMIT", danger: "PATRULA SPIRIDUȘILOR", cursed: "ATELIERUL LUI MOȘ CRĂCIUN" },
    arrive: {
      safe: ["Toți dorm. Cadourile stau sub brad, neapărate. 🤫", "Luminițele clipesc… nimeni nu te vede."],
      danger: ["🚨 PATRULA SPIRIDUȘILOR! O casă are cărbuni, alta are alarmă.", "Pași mărunți pe zăpadă… nu ești singur."],
      cursed: ["🔦 ATELIERUL LUI MOȘ CRĂCIUN! Reflectoare peste tot — jumătate din uși sunt capcane.", "Clopoțeii de alarmă așteaptă. Prada mare e aproape."],
    },
    ask: "PE CE HORN BAGI ASPIRATORUL?",
    houses: ["Casa cu brad", "Casa cu clopoței", "Casa cu turn", "Casa din deal"],
    travel: ["În vârful picioarelor… 🤫", "Sania alunecă în întuneric…", "Încă o casă de golit… 😈", "Nimeni nu te-a văzut… încă."],
    finalTravel: ["Muntele e aproape! 😈", "Ultima fugă… ascunzătoarea te așteaptă!"],
    gift: (v) => (v >= 20 ? `Jaf de zile mari! Ai aspirat tot: +${v} 💰😈` : v >= 15 ? `Pradă bună! Casa a rămas fără lumini: +${v} 💰` : `Un cadou șterpelit: +${v} 💰`),
    coal: ["Ai aspirat un sac de cărbuni… cof-cof! −10 💨", "Surpriză: doar cărbuni în horn! −10 🪨"],
    lifeFirst: ["Te-a prins un spiriduș! −1 ❤️ 🚨", "Alarma a pornit! Abia ai scăpat. −1 ❤️", "Ai alunecat pe acoperiș! −1 ❤️ 🥶"],
    lifeSecond: ["Te-au prins de tot… prada e pierdută. 🚔", "Moș Crăciun te-a prins de guler. 🎅"],
    lastLife: "⚠️ ULTIMA VIAȚĂ — încă o capcană și te prind!",
    cash: (t) => `Ai furat cadouri de ${t} PCT. Fugi cu prada sau mai golești o casă?`,
    stop: (t) => `🏃 FUG CU PRADA — ${t} PCT`, go: "😈 MAI GOLESC O CASĂ",
    stopped: { title: "AI FUGIT CU PRADA", line: (t) => `Ai păstrat ${t} PCT. Nimeni nu bănuiește nimic. 🤫` },
    treasureTitle: "PRADA E LA ADĂPOST!", perfect: "💯 MAXIM ABSOLUT! Cel mai mare jaf de Crăciun!",
    treasureLine: ["Muntele strălucește de cadouri furate! 😈💚", "Crăciunul e al tău anul ăsta! 🎁"],
    overTitle: "TE-AU PRINS!", overLine: ["Ai pierdut ambele vieți. Prada se întoarce la copii… 🎅", "Spiridușii sărbătoresc. Tu nu. 🚔"],
    dest: "ASCUNZĂTOAREA", boardTitle: "😈 CLASAMENTUL SĂNIILOR",
  },
};

// ── SUNETE: fișiere reale (dacă există în /s4/audio/) — altfel efecte generate în browser. ──
const SFX_FILES = ["bells", "whoosh", "drop", "gift", "coal", "crash", "thunder", "fanfare_santa", "fanfare_grinch", "cash", "click", "alarm", "suck", "sneak", "lose"];
// Volumul fiecărui efect, calculat din tăria lui (LUFS) → toate stau ~8 dB SUB muzică; clicul abia se aude.
const SFX_VOL = { bells: 0.39, whoosh: 0.37, drop: 0.58, gift: 0.69, coal: 0.25, crash: 0.24, thunder: 0.6, fanfare_santa: 0.47, fanfare_grinch: 0.41, cash: 0.2, click: 0.13, alarm: 0.14, suck: 0.33, sneak: 0.27, lose: 0.22 };
const MUSIC_VOL = 0.95; // muzica la nivel plin (piesele sunt deja egalizate la −16 LUFS)
let AC = null;
const ac = () => { try { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === "suspended") AC.resume(); } catch { AC = null; } return AC; };
function tone(c, t0, f, dur, type = "sine", vol = 0.15, f2) { const o = c.createOscillator(); const g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); o.connect(g).connect(c.destination); o.start(t0); o.stop(t0 + dur + 0.05); }
function noise(c, t0, dur, freq, q, vol, type = "bandpass", f2) { const b = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = c.createBufferSource(); s.buffer = b; const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t0); if (f2) f.frequency.exponentialRampToValueAtTime(f2, t0 + dur); f.Q.value = q; const g = c.createGain(); g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); s.connect(f).connect(g).connect(c.destination); s.start(t0); }
const bell = (c, t, f, v = 0.05) => { [1, 2.76, 5.4, 8.93].forEach((m, i) => tone(c, t, f * m, 0.5 / (i + 1), "sine", v / (i + 1))); };
const SYNTH = {
  bells: (c, t) => { for (let i = 0; i < 8; i++) bell(c, t + i * 0.09 + (i % 2) * 0.02, 1800 + (i % 3) * 260, 0.035); },
  whoosh: (c, t) => noise(c, t, 0.9, 300, 1.2, 0.25, "bandpass", 2600),
  gift: (c, t) => { [784, 988, 1175, 1568].forEach((f, i) => bell(c, t + i * 0.07, f, 0.05)); },
  coal: (c, t) => { noise(c, t, 0.5, 400, 0.6, 0.45, "lowpass"); tone(c, t, 140, 0.4, "triangle", 0.12, 60); },
  crash: (c, t) => { noise(c, t, 0.8, 900, 0.4, 0.7, "lowpass", 120); tone(c, t, 110, 0.6, "sine", 0.35, 40); for (let i = 0; i < 4; i++) bell(c, t + 0.1 + i * 0.07, 2200 - i * 300, 0.03); },
  thunder: (c, t) => { noise(c, t, 1.6, 200, 0.5, 0.55, "lowpass", 60); },
  fanfare_santa: (c, t) => SYNTH.fanfare(c, t), fanfare_grinch: (c, t) => SYNTH.fanfare(c, t), drop: (c, t) => SYNTH.gift(c, t), suck: (c, t) => SYNTH.whoosh(c, t), sneak: (c, t) => SYNTH.click(c, t), lose: (c, t) => SYNTH.coal(c, t),
  fanfare: (c, t) => { [523, 659, 784, 1046, 1318].forEach((f, i) => { tone(c, t + i * 0.12, f, 0.9, "triangle", 0.09); bell(c, t + i * 0.12, f * 2, 0.02); }); },
  cash: (c, t) => { bell(c, t, 2100, 0.06); bell(c, t + 0.12, 2600, 0.06); },
  click: (c, t) => tone(c, t, 900, 0.06, "square", 0.03),
  alarm: (c, t) => { for (let i = 0; i < 4; i++) tone(c, t + i * 0.22, i % 2 ? 660 : 880, 0.2, "square", 0.04); },
};
function useAudio(team) {
  const [on, setOn] = useState(() => { try { return localStorage.getItem("sr_sound") !== "0"; } catch { return true; } });
  const files = useRef({});
  const music = useRef(null);
  const onRef = useRef(on); onRef.current = on;
  useEffect(() => { // efectele reale (orchestră); lipsa unui fișier nu e o eroare — atunci se folosește sinteza
    SFX_FILES.forEach((n) => { const a = new Audio(`/s4/audio/sfx_${n}.mp3`); a.preload = "auto"; a.addEventListener("canplaythrough", () => { files.current[n] = a; }, { once: true }); a.load(); });
    return () => { try { music.current?.src?.stop(); music.current?.el?.pause(); } catch { /* */ } music.current = null; };
  }, []);
  const play = (n) => {
    if (!onRef.current) return;
    const f = files.current[n];
    if (f) { try { const a = f.cloneNode(); a.volume = SFX_VOL[n] ?? 0.3; a.play().catch(() => {}); return; } catch { /* sinteză */ } }
    const c = ac(); if (!c) return; try { SYNTH[n]?.(c, c.currentTime + 0.01); } catch { /* sunetul nu blochează jocul */ }
  };
  // Muzica (buclă fără pauză, prin WebAudio): /s4/audio/cursa_santa.mp3 · /s4/audio/cursa_grinch.mp3 — le poți înlocui cu ale tale.
  // Punctele de buclă (secunde): /s4/audio/cursa_loop.json = { santa: {start, end}, grinch: {start, end} } — 0 = de la început / până la final.
  const startMusic = () => {
    if (!onRef.current || music.current) return;
    const key = team === "grinch" ? "grinch" : "santa";
    const url = `/s4/audio/cursa_${key}.mp3`;
    const c = ac(); music.current = { pending: true };
    const fallback = () => { const el = new Audio(url); el.loop = true; el.volume = MUSIC_VOL; el.play().catch(() => {}); music.current = { el }; };
    if (!c) { fallback(); return; }
    const loopInfo = fetch("/s4/audio/cursa_loop.json").then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
    Promise.all([fetch(url).then((r) => { if (!r.ok) throw new Error("lipsă"); return r.arrayBuffer(); }).then((ab) => c.decodeAudioData(ab)), loopInfo]).then(([buf, li]) => {
      if (!music.current?.pending || !onRef.current) { music.current = null; return; }
      const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
      const L = li?.[key]; // intro-ul piesei se aude o dată, apoi se repetă doar bucla
      if (L && L.end > L.start && L.end <= buf.duration) { src.loopStart = L.start; src.loopEnd = L.end; }
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, c.currentTime); g.gain.exponentialRampToValueAtTime(MUSIC_VOL, c.currentTime + 1.5);
      src.connect(g).connect(c.destination); src.start(); music.current = { src, g };
    }).catch(() => { music.current = null; });
  };
  const stopMusic = () => { const m = music.current; music.current = null; try { if (m?.g) { const c = ac(); m.g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.8); m.src.stop(c.currentTime + 0.9); } m?.el?.pause(); } catch { /* */ } };
  const toggle = () => { const n = !on; setOn(n); onRef.current = n; try { localStorage.setItem("sr_sound", n ? "1" : "0"); } catch { /* */ } if (!n) stopMusic(); else startMusic(); };
  return { on, play, toggle, startMusic, stopMusic };
}

// ══════════════════════════════════════════════════════════════════
// SCENA: cer, aurore, munți, 7 case pe drum, destinația, sania animată, zăpadă și efecte.
// ══════════════════════════════════════════════════════════════════
const ST = [ // poziții (% din scenă) + scara de perspectivă; 0 = START, 1–7 = casele, 8 = destinația
  { x: 50, y: 90, s: 1 },
  { x: 21, y: 79, s: 0.94 }, { x: 76, y: 70, s: 0.88 }, { x: 27, y: 61, s: 0.82 }, { x: 73, y: 52, s: 0.76 },
  { x: 29, y: 44, s: 0.7 }, { x: 70, y: 36, s: 0.64 }, { x: 36, y: 28.5, s: 0.58 },
  { x: 54, y: 15, s: 0.6 },
];
const SKY = {
  santa: {
    safe: "linear-gradient(180deg,#0a1440 0%,#1b2f7a 45%,#3d58a8 78%,#7f96cf 100%)",
    danger: "linear-gradient(180deg,#1a2233 0%,#3a4a63 50%,#7f8ea6 100%)",
    cursed: "linear-gradient(180deg,#050d0a 0%,#0f2a1e 45%,#203a35 80%,#38524d 100%)",
  },
  grinch: {
    safe: "linear-gradient(180deg,#061614 0%,#0f2e3a 45%,#24496b 78%,#5a7fa6 100%)",
    danger: "linear-gradient(180deg,#141a24 0%,#2d3a4d 50%,#6c7b92 100%)",
    cursed: "linear-gradient(180deg,#1a0808 0%,#3d1414 40%,#6b2a1a 75%,#a8562a 100%)",
  },
};
const TEAMC = {
  santa: { main: "#D7263D", gold: "#F4C95D", glow: "255,200,110", trail: ["255,215,120", "255,255,255", "255,120,110"] },
  grinch: { main: "#1E9E50", gold: "#B98CFF", glow: "120,255,160", trail: ["120,255,150", "190,150,255", "220,255,220"] },
};

function House({ variant = 0, passed, current, team }) {
  const roof = ["#B3263A", "#2E6FB5", "#6B3FA0", "#8A4B22"][variant % 4];
  const wall = ["#f3e2c7", "#e8eef7", "#efe0f3", "#f1dfcf"][variant % 4];
  const robbed = passed && team === "grinch";
  const win = robbed ? "#2a2f3d" : "#FFD66B";
  return (
    <svg viewBox="0 0 60 56" width="60" height="56" style={{ overflow: "visible", filter: current ? `drop-shadow(0 0 10px rgba(${TEAMC[team].glow},.95))` : "drop-shadow(0 3px 4px rgba(0,0,0,.5))" }}>
      <rect x="38" y="8" width="7" height="14" fill="#6d4c3d" />
      {!robbed && <circle className="sr-smoke" cx="41.5" cy="4" r="3.5" fill="rgba(235,240,255,.6)" />}
      <path d="M6 28 L30 8 L54 28Z" fill={roof} />
      <path d="M6 28 L30 8 L54 28 L50 28 L30 12 L10 28Z" fill="#fff" opacity=".9" />
      <rect x="10" y="27" width="40" height="26" fill={wall} />
      <rect x="15" y="32" width="9" height="9" rx="1.5" fill={win} className={robbed ? "" : "sr-win"} />
      <rect x="36" y="32" width="9" height="9" rx="1.5" fill={win} className={robbed ? "" : "sr-win"} style={{ animationDelay: ".7s" }} />
      <rect x="26" y="39" width="8" height="14" rx="1" fill="#7b4a2a" />
      <path d="M4 53 Q30 47 56 53 L56 56 L4 56Z" fill="#f4f8ff" />
      {passed && <text x="30" y="2" textAnchor="middle" fontSize="13">{team === "grinch" ? "💚" : "🎁"}</text>}
    </svg>
  );
}
function Destination({ team, glow }) {
  if (team === "grinch") {
    return (
      <svg viewBox="0 0 140 110" width="140" height="110" style={{ overflow: "visible", filter: `drop-shadow(0 0 ${glow ? 26 : 12}px rgba(120,255,160,.7))` }}>
        <path d="M0 110 L30 52 L44 64 L70 4 L94 58 L108 46 L140 110Z" fill="#1d2a2a" />
        <path d="M70 4 L80 28 L74 26 L68 32 L62 24 L58 30Z" fill="#e8f2ff" />
        <path d="M30 52 L38 66 L33 62 L28 68Z M108 46 L116 62 L110 58Z" fill="#e8f2ff" />
        <path d="M56 110 Q56 80 70 76 Q84 80 84 110Z" fill="#7CFF8A" className="sr-cave" />
        <path d="M60 110 Q60 86 70 83 Q80 86 80 110Z" fill="#d6ffe0" opacity=".7" />
        {glow && <text x="70" y="102" textAnchor="middle" fontSize="16">🎁🎁</text>}
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 140 110" width="140" height="110" style={{ overflow: "visible", filter: `drop-shadow(0 0 ${glow ? 26 : 12}px rgba(255,210,120,.8))` }}>
      <rect x="66" y="0" width="8" height="40" fill="url(#srPole)" />
      <defs><pattern id="srPole" width="8" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><rect width="8" height="10" fill="#fff" /><rect width="8" height="5" fill="#D7263D" /></pattern></defs>
      <text x="70" y="2" textAnchor="middle" fontSize="18" className="sr-star">⭐</text>
      <path d="M14 62 L70 30 L126 62Z" fill="#9e1f2e" />
      <path d="M14 62 L70 30 L126 62 L118 62 L70 36 L22 62Z" fill="#fff" />
      <rect x="22" y="60" width="96" height="48" fill="#5b3a26" />
      <rect x="22" y="60" width="96" height="6" fill="#fff" opacity=".85" />
      {[30, 50, 82, 102].map((x, i) => <rect key={i} x={x} y="72" width="12" height="13" rx="2" fill="#FFD66B" className="sr-win" style={{ animationDelay: `${i * 0.4}s` }} />)}
      <path d="M58 108 V86 a12 12 0 0 1 24 0 V108Z" fill={glow ? "#FFE9A8" : "#3a2416"} />
      <path d="M10 108 Q70 100 130 108 L130 110 L10 110Z" fill="#f4f8ff" />
    </svg>
  );
}
function Sleigh({ team, code, portrait }) {
  const [ok, setOk] = useState(true);
  const c = TEAMC[team];
  return (
    <div style={{ position: "relative", width: 150, height: 92 }}>
      {team === "santa" ? (
        <svg viewBox="0 0 70 40" width="62" height="36" style={{ position: "absolute", left: 88, top: 34 }} className="sr-deer">
          {[0, 1].map((k) => (
            <g key={k} transform={`translate(${k * 30} ${k * 2})`}>
              <path d="M4 18 Q10 10 22 12 L26 6 L28 12 Q30 18 24 22 L8 24Z" fill="#8b5a3c" />
              <path d="M24 6 l-3 -6 M24 6 l4 -6 M26 6 l2 -4" stroke="#d9b48a" strokeWidth="1.6" strokeLinecap="round" />
              <g className="sr-legs"><path d="M8 23 l-3 10 M12 23 l1 10 M18 22 l-2 10 M22 21 l3 9" stroke="#6b4329" strokeWidth="2.2" strokeLinecap="round" /></g>
            </g>
          ))}
          <path d="M-8 22 Q20 16 34 20" stroke="#F4C95D" strokeWidth="1.2" fill="none" />
        </svg>
      ) : (
        <div className="sr-jet" style={{ position: "absolute", left: -26, top: 46, width: 34, height: 18, borderRadius: "50%", background: "radial-gradient(ellipse at right, rgba(170,255,190,.95), rgba(80,255,140,.5) 40%, transparent 75%)", filter: "blur(1px)" }} />
      )}
      {/* sacul cu cadouri */}
      <div style={{ position: "absolute", left: 4, top: 22, width: 34, height: 34, borderRadius: "45% 45% 40% 40%", background: team === "santa" ? "radial-gradient(circle at 35% 30%, #e04a5c, #8e1424)" : "radial-gradient(circle at 35% 30%, #a06cf0, #45217a)", boxShadow: "inset -4px -4px 8px rgba(0,0,0,.35)" }}>
        <span style={{ position: "absolute", top: -9, left: 6, fontSize: 13 }}>🎁</span>
      </div>
      {/* personajul jucătorului (jumătatea de sus a imaginii întregi), sau portretul */}
      <div style={{ position: "absolute", left: 34, top: 0, width: 46, height: 52, overflow: "hidden", display: "flex", justifyContent: "center" }}>
        {code && ok ? (
          <img src={`/s4/personaje/${code}_neutru.webp`} alt="" onError={() => setOk(false)} style={{ height: 104, width: "auto", maxWidth: "none", filter: "drop-shadow(0 2px 3px rgba(0,0,0,.5))" }} />
        ) : portrait ? (
          <img src={portrait} alt="" style={{ width: 40, height: 40, marginTop: 12, borderRadius: "50%", objectFit: "cover", objectPosition: "50% 20%", boxShadow: `0 0 0 2px ${c.gold}` }} />
        ) : <span style={{ fontSize: 30, marginTop: 14 }}>{team === "grinch" ? "😈" : "🎅"}</span>}
      </div>
      {/* sania */}
      <svg viewBox="0 0 100 50" width="104" height="52" style={{ position: "absolute", left: 6, top: 38, overflow: "visible" }}>
        <defs>
          <linearGradient id={`srBody${team}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={team === "santa" ? "#ef3b52" : "#2bbf68"} /><stop offset="1" stopColor={team === "santa" ? "#8e1424" : "#0d5a2d"} /></linearGradient>
          <linearGradient id={`srGold${team}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={team === "santa" ? "#fff0b8" : "#e3d0ff"} /><stop offset=".5" stopColor={c.gold} /><stop offset="1" stopColor={team === "santa" ? "#a8741a" : "#6b3fc4"} /></linearGradient>
        </defs>
        <path d="M6 6 Q4 30 22 32 L80 32 Q94 30 96 12 L88 12 Q86 22 78 22 L24 22 Q16 20 14 6Z" fill={`url(#srBody${team})`} />
        <path d="M6 6 Q4 30 22 32 L80 32 Q94 30 96 12" fill="none" stroke={`url(#srGold${team})`} strokeWidth="3" />
        <path d="M14 32 L14 40 M80 32 L80 40" stroke={`url(#srGold${team})`} strokeWidth="3" />
        <path d="M0 40 L88 40 Q100 40 100 30 Q100 24 94 26" fill="none" stroke={`url(#srGold${team})`} strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="50" cy="27" r="3" fill={c.gold} />
      </svg>
    </div>
  );
}

// Camera: zoom pe casa curentă (fără margini goale), larg în zbor, pe destinație la final.
function cameraFor(focus, zoom) {
  if (focus == null || zoom <= 1) return { transform: "translate(0,0) scale(1)", origin: "50% 50%" };
  const p = ST[focus]; const sx = p.x, sy = p.y - 4;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const tx = clamp((50 - sx) * 0.75, (100 - sx) * (1 - zoom), sx * (zoom - 1));
  const ty = clamp((56 - sy) * 0.75, (100 - sy) * (1 - zoom), sy * (zoom - 1));
  return { transform: `translate(${tx}%, ${ty}%) scale(${zoom})`, origin: `${sx}% ${sy}%` };
}
function Stage({ team, zone, step, travel, effect, finale, dim, code, portrait, sound, height = 400, banner, focus = null, zoom = 1 }) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const sleighRef = useRef(null);
  const pos = useRef({ x: 0, y: 0, s: 1, face: 1 });
  const travelRef = useRef(null);
  const effectRef = useRef(null);
  const [flash, setFlash] = useState(0);
  const [plate, setPlate] = useState(false); // fundal pictat (opțional): /s4/cursa/fundal_santa.webp | fundal_grinch.webp
  const zoneRef = useRef(zone); zoneRef.current = zone;
  const stepRef = useRef(step); stepRef.current = step;
  const finaleRef = useRef(finale); finaleRef.current = finale;

  useEffect(() => { if (travel) travelRef.current = { ...travel, t0: performance.now() }; }, [travel?.key]);
  useEffect(() => {
    if (!effect) return;
    effectRef.current = { ...effect, fresh: true };
    if (effect.type === "crash") {
      setFlash((k) => k + 1);
      try { wrapRef.current?.animate([{ transform: "translate(0,0)" }, { transform: "translate(-8px,3px)" }, { transform: "translate(7px,-4px)" }, { transform: "translate(-5px,2px)" }, { transform: "translate(0,0)" }], { duration: 500 }); } catch { /* */ }
    }
  }, [effect?.key]);

  // Fulgere în furtuna lui Grinch (varianta Santa) — cu tunet.
  useEffect(() => {
    if (zone !== "cursed" || team !== "santa" || finale) return undefined;
    let t; const loop = () => { t = setTimeout(() => { setFlash((k) => k + 1); sound?.play("thunder"); loop(); }, 2600 + Math.random() * 3200); };
    loop(); return () => clearTimeout(t);
  }, [zone, team, finale]);

  useEffect(() => {
    const cv = canvasRef.current, wrap = wrapRef.current; if (!cv || !wrap) return undefined;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const ctx = cv.getContext("2d"); const dpr = Math.min(2, window.devicePixelRatio || 1);
    let W = 0, H = 0, raf = 0, last = performance.now(), vis = true;
    const size = () => { const r = wrap.getBoundingClientRect(); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    size();
    const P = []; const SNOW = [];
    const flake = (y) => ({ x: Math.random() * W, y: y ?? -6, r: 0.8 + Math.random() * 2.4, sp: 18 + Math.random() * 30, ph: Math.random() * 6 });
    for (let i = 0; i < 90; i++) SNOW.push(flake(Math.random() * H));
    const at = (i) => ({ x: (ST[i].x / 100) * W, y: (ST[i].y / 100) * H, s: ST[i].s });
    const io = new IntersectionObserver(([e]) => { vis = e.isIntersecting; }); io.observe(cv);
    let fwT = 0;
    const firework = (x, y, cols) => { for (let i = 0; i < 46; i++) { const a = (i / 46) * Math.PI * 2, v = 60 + Math.random() * 90; P.push({ k: "spark", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 40, life: 1.4 + Math.random() * 0.6, max: 2, r: 1.6 + Math.random() * 1.4, c: cols[i % cols.length] }); } };
    const draw = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (vis && !document.hidden) {
        const z = zoneRef.current, tc = TEAMC[team];
        // ── poziția saniei: în zbor (arc între case) sau plutind deasupra casei curente ──
        const tr = travelRef.current;
        let p, moving = false;
        if (tr) {
          const k = Math.min(1, (now - tr.t0) / tr.dur); const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
          const a = at(tr.from), b = at(tr.to); const mx = (a.x + b.x) / 2, my = Math.min(a.y, b.y) - H * 0.1;
          const x = (1 - e) ** 2 * a.x + 2 * (1 - e) * e * mx + e * e * b.x;
          const y = (1 - e) ** 2 * a.y + 2 * (1 - e) * e * my + e * e * b.y;
          p = { x, y, s: a.s + (b.s - a.s) * e }; moving = k < 1;
          if (Math.abs(b.x - a.x) > 2) pos.current.face = b.x > a.x ? 1 : -1;
          pos.current.tilt = moving ? Math.max(-14, Math.min(14, (b.y - a.y) / H * -40 * (1 - Math.abs(0.5 - e)))) : 0;
          if (k >= 1) travelRef.current = null;
        } else {
          const i = finaleRef.current === "treasure" ? 8 : Math.min(stepRef.current, 7);
          const a = at(i); p = { x: a.x, y: a.y - 14 * a.s + Math.sin(now / 420) * 3, s: a.s }; pos.current.tilt = Math.sin(now / 700) * 2;
        }
        pos.current.x = p.x; pos.current.y = p.y; pos.current.s = p.s;
        const el = sleighRef.current;
        if (el) {
          const sc = 0.86 * p.s;
          el.style.transform = `translate(${p.x - 75 * sc}px, ${p.y - 86 * sc}px) scale(${sc * pos.current.face}, ${sc}) rotate(${(pos.current.tilt || 0) * pos.current.face}deg)`;
        }
        ctx.clearRect(0, 0, W, H);
        // ── dâra de sclipici ──
        if (moving || Math.random() < 0.25) {
          const n = moving ? 4 : 1;
          for (let i = 0; i < n; i++) P.push({ k: "trail", x: p.x - pos.current.face * 30 * p.s + (Math.random() - 0.5) * 10, y: p.y - 6 * p.s + (Math.random() - 0.5) * 8, vx: -pos.current.face * (10 + Math.random() * 20), vy: 6 + Math.random() * 10, life: 0.9 + Math.random() * 0.6, max: 1.5, r: 0.8 + Math.random() * 1.8, c: tc.trail[Math.floor(Math.random() * 3)] });
        }
        // ── efectele (o singură dată per eveniment) ──
        const ef = effectRef.current;
        if (ef?.fresh) {
          ef.fresh = false;
          if (ef.type === "gift") for (let i = 0; i < 60; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, v = 80 + Math.random() * 140; P.push({ k: i % 3 ? "conf" : "spark", x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 160, life: 1.6, max: 1.6, r: 2 + Math.random() * 2, rot: Math.random() * 6, c: ["255,214,102", "215,38,61", "30,158,80", "120,200,255", "255,255,255"][i % 5] }); }
          if (ef.type === "coal") for (let i = 0; i < 26; i++) P.push({ k: "smoke", x: p.x + (Math.random() - 0.5) * 30, y: p.y + (Math.random() - 0.5) * 16, vx: (Math.random() - 0.5) * 30, vy: -20 - Math.random() * 30, life: 1.8, max: 1.8, r: 8 + Math.random() * 12, c: i % 4 ? "40,40,48" : "255,120,40" });
          if (ef.type === "crash") for (let i = 0; i < 50; i++) { const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 160; P.push({ k: "spark", x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, g: 260, life: 1.2, max: 1.2, r: 1.5 + Math.random() * 3, c: i % 3 ? "240,246,255" : "255,90,90" }); }
        }
        if (finaleRef.current === "treasure") { fwT -= dt; if (fwT <= 0) { fwT = 0.45; const d = at(8); firework(d.x + (Math.random() - 0.5) * W * 0.6, d.y + Math.random() * H * 0.25, team === "grinch" ? ["120,255,150", "190,150,255", "255,255,255"] : ["255,214,102", "255,120,110", "255,255,255", "120,200,255"]); } }
        // ── zăpada (viscol = vânt puternic) ──
        const wind = z === "danger" ? 170 : z === "cursed" ? 60 : 12;
        const dens = z === "danger" ? 90 : z === "cursed" ? 60 : 55;
        ctx.fillStyle = "#fff";
        for (let i = 0; i < dens; i++) {
          const f = SNOW[i]; f.y += f.sp * dt * (z === "danger" ? 2.2 : 1); f.x += (wind * (0.6 + f.r / 3) + Math.sin(now / 900 + f.ph) * 10) * dt;
          if (f.y > H + 6 || f.x > W + 10) { SNOW[i] = flake(); if (wind > 50) { SNOW[i].x = -10; SNOW[i].y = Math.random() * H; } }
          ctx.globalAlpha = 0.85; ctx.beginPath();
          if (z === "danger") { ctx.ellipse(f.x, f.y, f.r * 2.4, f.r * 0.8, 0.25, 0, 6.283); } else ctx.arc(f.x, f.y, f.r, 0, 6.283);
          ctx.fill();
        }
        // ── particule ──
        for (let i = P.length - 1; i >= 0; i--) {
          const q = P[i]; q.life -= dt; if (q.life <= 0) { P.splice(i, 1); continue; }
          q.vy += (q.g || 0) * dt; q.x += q.vx * dt; q.y += q.vy * dt; const a = Math.min(1, q.life / q.max * 1.6);
          if (q.k === "smoke") { q.r += dt * 14; const g = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, q.r); g.addColorStop(0, `rgba(${q.c},${a * 0.7})`); g.addColorStop(1, `rgba(${q.c},0)`); ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, 6.283); ctx.fill(); }
          else if (q.k === "conf") { q.rot += dt * 8; ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot); ctx.globalAlpha = a; ctx.fillStyle = `rgb(${q.c})`; ctx.fillRect(-q.r, -q.r * 1.6, q.r * 2, q.r * 3.2); ctx.restore(); }
          else { ctx.globalAlpha = a; ctx.fillStyle = `rgb(${q.c})`; ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, 6.283); ctx.fill(); ctx.globalAlpha = a * 0.3; ctx.beginPath(); ctx.arc(q.x, q.y, q.r * 3.2, 0, 6.283); ctx.fill(); }
        }
        ctx.globalAlpha = 1;
      }
      if (!reduce) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    const ro = new ResizeObserver(size); ro.observe(wrap);
    return () => { cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); };
  }, [team]);

  const destScale = 0.62 + Math.min(step, 7) * 0.05 + (finale === "treasure" ? 0.35 : 0);
  const cam = cameraFor(focus, zoom);
  return (
    <div ref={wrapRef} style={{ position: "relative", height, borderRadius: 22, overflow: "hidden", background: SKY[team][zone], transition: "background 1.2s ease", border: `1px solid rgba(${TEAMC[team].glow},.35)`, boxShadow: `0 18px 40px -18px rgba(0,0,0,.8), 0 0 40px -16px rgba(${TEAMC[team].glow},.5)`, isolation: "isolate" }}>
      <div className="sr-world" style={{ position: "absolute", inset: 0, transform: cam.transform, transformOrigin: cam.origin, transition: "transform 1.4s cubic-bezier(.45,0,.2,1)" }}>
      {/* fundal pictat (dacă îl pui): cer + munți + dealuri, FĂRĂ case — casele și sania se desenează peste */}
      <img src={`/s4/cursa/fundal_${team}.webp`} alt="" onLoad={() => setPlate(true)} onError={() => setPlate(false)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", display: plate ? "block" : "none", filter: zone === "danger" ? "saturate(.6) brightness(.85)" : zone === "cursed" ? (team === "santa" ? "hue-rotate(40deg) brightness(.6)" : "sepia(.5) hue-rotate(-30deg) brightness(.7)") : "none", transition: "filter 1.2s" }} />
      {/* stele + aurora */}
      <div aria-hidden="true" className="sr-stars" style={{ position: "absolute", inset: 0, opacity: zone === "safe" ? 0.9 : 0.35 }} />
      <div aria-hidden="true" className="sr-aurora" style={{ position: "absolute", left: "-20%", right: "-20%", top: "-6%", height: "46%", opacity: zone === "safe" ? 0.75 : zone === "cursed" ? 0.25 : 0.15, background: team === "santa" ? "radial-gradient(60% 50% at 30% 60%, rgba(80,255,170,.55), transparent 70%), radial-gradient(50% 45% at 70% 40%, rgba(140,110,255,.45), transparent 70%)" : "radial-gradient(60% 50% at 30% 60%, rgba(80,255,140,.6), transparent 70%), radial-gradient(50% 45% at 70% 40%, rgba(190,90,255,.5), transparent 70%)", filter: "blur(18px)", transition: "opacity 1.2s" }} />
      <div aria-hidden="true" style={{ position: "absolute", right: "10%", top: "6%", width: 40, height: 40, borderRadius: "50%", background: "radial-gradient(circle at 40% 40%, #fffbe8, #f0e3b0)", boxShadow: "0 0 36px 10px rgba(255,246,214,.35)", opacity: zone === "danger" ? 0.35 : 1 }} />
      {/* munți */}
      <svg aria-hidden="true" viewBox="0 0 400 220" preserveAspectRatio="none" style={{ position: "absolute", left: 0, right: 0, bottom: 0, width: "100%", height: "70%", display: plate ? "none" : "block" }}>
        <path d="M0 220 L0 70 L40 40 L80 66 L130 18 L180 60 L220 30 L270 68 L320 24 L360 56 L400 40 L400 220Z" fill={zone === "cursed" && team === "grinch" ? "#3a1a1a" : "#22304f"} opacity=".7" />
        <path d="M130 18 L142 34 L136 32 L130 38 L124 30Z M320 24 L332 40 L326 38 L320 44 L314 36Z M220 30 L230 44 L222 42Z" fill="#eef4ff" opacity=".8" />
        <path d="M0 220 L0 120 Q60 90 120 112 Q190 80 250 110 Q320 86 400 108 L400 220Z" fill="#dfe9fb" />
        <path d="M0 220 L0 170 Q90 140 200 162 Q300 140 400 158 L400 220Z" fill="#f4f8ff" />
        {[[20, 118], [44, 112], [356, 104], [378, 110], [8, 160], [388, 152]].map(([x, y], i) => <path key={i} d={`M${x} ${y} l9 -26 l9 26Z`} fill="#16352a" />)}
      </svg>
      {/* atmosferă pe zone */}
      {zone === "danger" && <div aria-hidden="true" className="sr-fog" style={{ position: "absolute", inset: 0, background: "linear-gradient(100deg, rgba(220,230,245,.0) 0%, rgba(220,230,245,.35) 40%, rgba(220,230,245,.05) 70%)", backgroundSize: "200% 100%" }} />}
      {zone === "cursed" && team === "santa" && <div aria-hidden="true" className="sr-clouds" style={{ position: "absolute", left: "-10%", right: "-10%", top: 0, height: "38%", background: "radial-gradient(40% 60% at 20% 30%, rgba(10,40,25,.9), transparent 70%), radial-gradient(45% 60% at 60% 20%, rgba(15,50,30,.85), transparent 70%), radial-gradient(40% 60% at 95% 35%, rgba(10,35,25,.9), transparent 70%)" }} />}
      {zone === "cursed" && team === "grinch" && (
        <>
          <div aria-hidden="true" className="sr-beam" style={{ position: "absolute", left: "8%", bottom: "-10%", width: 70, height: "120%", transformOrigin: "50% 100%", background: "linear-gradient(0deg, rgba(255,230,150,.55), rgba(255,230,150,0))", filter: "blur(6px)" }} />
          <div aria-hidden="true" className="sr-beam sr-beam2" style={{ position: "absolute", right: "8%", bottom: "-10%", width: 70, height: "120%", transformOrigin: "50% 100%", background: "linear-gradient(0deg, rgba(255,200,120,.5), rgba(255,200,120,0))", filter: "blur(6px)" }} />
          <div aria-hidden="true" className="sr-alarm" style={{ position: "absolute", inset: 0, background: "radial-gradient(60% 30% at 50% 0%, rgba(255,60,40,.35), transparent 70%)" }} />
        </>
      )}
      {finale === "treasure" && <div aria-hidden="true" className="sr-rays" style={{ position: "absolute", left: `${ST[8].x}%`, top: `${ST[8].y - 2}%`, width: 420, height: 420, marginLeft: -210, marginTop: -210, borderRadius: "50%", background: `repeating-conic-gradient(from 0deg, rgba(${TEAMC[team].glow},.32) 0deg 7deg, transparent 7deg 18deg)`, WebkitMaskImage: "radial-gradient(circle, #000 18%, transparent 68%)", maskImage: "radial-gradient(circle, #000 18%, transparent 68%)" }} />}
      {/* destinația */}
      <div style={{ position: "absolute", left: `${ST[8].x}%`, top: `${ST[8].y}%`, transform: `translate(-50%,-62%) scale(${destScale})`, transition: "transform 1.6s cubic-bezier(.3,1.2,.4,1)" }}>
        <Destination team={team} glow={finale === "treasure"} />
        <div style={{ textAlign: "center", fontSize: 9.5, fontWeight: 900, letterSpacing: ".14em", color: "#fff", textShadow: "0 1px 4px #000", marginTop: -4 }}>{TXT[team].dest}</div>
      </div>
      {/* casele */}
      {ST.slice(1, 8).map((p, i) => (
        <div key={i} style={{ position: "absolute", left: `${p.x}%`, top: `${p.y}%`, transform: `translate(-50%,-80%) scale(${p.s * 1.08})`, opacity: i + 1 > step + 1 && finale !== "treasure" ? 0.82 : 1 }}>
          {i + 1 === step && !finale && <div className="sr-ring" style={{ position: "absolute", left: "50%", top: "78%", width: 86, height: 26, transform: "translate(-50%,-50%)", borderRadius: "50%", border: `2px solid rgba(${TEAMC[team].glow},.9)`, boxShadow: `0 0 16px rgba(${TEAMC[team].glow},.8)` }} />}
          <House variant={i} team={team} passed={i + 1 < step || (i + 1 === step && finale === "treasure")} current={i + 1 === step && !finale} />
          <div style={{ position: "absolute", left: "50%", top: "100%", transform: "translateX(-50%)", fontSize: 10, fontWeight: 900, color: "#fff", background: "rgba(10,14,30,.6)", borderRadius: 999, padding: "0 6px", whiteSpace: "nowrap" }}>{i + 1}</div>
        </div>
      ))}
      <div style={{ position: "absolute", left: `${ST[0].x}%`, top: `${ST[0].y}%`, transform: "translate(-50%,-30%)", fontSize: 10, fontWeight: 900, color: "#0b1120", background: "#F4C95D", borderRadius: 999, padding: "2px 8px", letterSpacing: ".1em" }}>START</div>
      {/* particule + sania */}
      <canvas ref={canvasRef} aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }} />
      <div ref={sleighRef} className={finale === "gameover" ? "sr-wreck" : ""} style={{ position: "absolute", left: 0, top: 0, transformOrigin: "0 0", willChange: "transform", pointerEvents: "none" }}>
        <div className={effect?.type === "crash" ? "sr-spin" : "sr-bob"} key={effect?.key || 0}><Sleigh team={team} code={code} portrait={portrait} /></div>
      </div>
      {/* prim-plan: brazi întunecați, pentru adâncime */}
      <svg aria-hidden="true" viewBox="0 0 400 120" preserveAspectRatio="none" style={{ position: "absolute", left: 0, right: 0, bottom: -2, width: "100%", height: "22%", pointerEvents: "none" }}>
        {[[-6, 1.25], [22, 0.9], [352, 1.1], [384, 1.35]].map(([x, k], i) => (
          <g key={i} transform={`translate(${x} ${120 - 108 * k}) scale(${k})`}>
            <path d="M24 0 L42 34 L34 34 L50 64 L38 64 L56 100 L-8 100 L10 64 L-2 64 L14 34 L6 34Z" fill="#0d2419" />
            <path d="M24 0 L32 16 L24 13 L16 16Z M14 34 L22 40 L30 36 L34 34Z" fill="#eef4ff" opacity=".85" />
          </g>
        ))}
      </svg>
      {/* număr plutitor la rezultat */}
      {effect?.text && (
        <div key={effect.key} className="sr-float" style={{ position: "absolute", left: `${ST[Math.min(step, 7)].x}%`, top: `${ST[Math.min(step, 7)].y - 16}%`, transform: "translate(-50%,-50%)", fontSize: 30, fontWeight: 900, color: effect.type === "gift" ? "#FFE08A" : effect.type === "coal" ? "#cfd3dc" : "#ff6b6b", textShadow: "0 3px 0 rgba(0,0,0,.45), 0 0 18px rgba(0,0,0,.6)", whiteSpace: "nowrap", pointerEvents: "none" }}>{effect.text}</div>
      )}
      </div>
      {flash > 0 && <div key={`f${flash}`} aria-hidden="true" className="sr-flash" style={{ position: "absolute", inset: 0, pointerEvents: "none", background: zone === "cursed" && team === "santa" && effect?.type !== "crash" ? "rgba(150,255,170,.55)" : "rgba(255,70,70,.45)" }} />}
      {finale === "gameover" && <div aria-hidden="true" style={{ position: "absolute", inset: 0, background: "rgba(5,8,16,.55)", transition: "opacity 1s" }} />}
      {dim && <div aria-hidden="true" style={{ position: "absolute", inset: 0, background: "rgba(5,8,16,.35)" }} />}
      {/* bandoul de zonă / călătorie */}
      {banner && <div key={banner} className="sr-banner" style={{ position: "absolute", left: "50%", top: 12, transform: "translateX(-50%)", padding: "6px 14px", borderRadius: 999, fontSize: 12, fontWeight: 900, letterSpacing: ".06em", color: "#fff", background: "rgba(8,12,26,.72)", border: `1px solid rgba(${TEAMC[team].glow},.6)`, backdropFilter: "blur(4px)", maxWidth: "86%", textAlign: "center", lineHeight: 1.25 }}>{banner}</div>}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════
// ECRANUL (fluxul de stări copiat din TreasureHuntScreen; doar prezentarea diferă)
// ══════════════════════════════════════════════════════════════════
export default function SleighRaceScreen(props) {
  const realMode = !props.previewMode && !!props.gameweekId && !!props.user?.uid;
  const [finishedTick, setFinishedTick] = useState(0);
  const { cast } = useSeasonCast();
  const [previewTeam, setPreviewTeam] = useState(props.team || "santa");
  const entry = realMode ? cast?.[props.user.uid] : null;
  const team = realMode ? (entry?.team === "grinch" ? "grinch" : "santa") : previewTeam;
  const portrait = entry?.avatarId ? getAvatarUrl(entry.avatarId) : null;
  const code = props.figureCode ?? (portrait ? portrait.split("/").pop().replace(/\.[a-z0-9]+$/i, "") : null);
  // Casele aparțin adversarilor: din distribuția publică (sau lista dată de demo); fără distribuție → doar numele personajelor.
  const myChar = props.characterId ?? entry?.character ?? null;
  const rivals = useMemo(() => {
    if (props.rivals) return props.rivals.filter((r) => characterById(SEASON_CASTS.s4, r.character)?.team !== team);
    const codeOf = (url) => (url ? url.split("/").pop().replace(/\.[a-z0-9]+$/i, "") : null);
    if (cast) return Object.values(cast).filter((e) => e.team && e.team !== team && e.character).sort((a, b) => (a.pos || 99) - (b.pos || 99)).map((e) => ({ character: e.character, code: codeOf(getAvatarUrl(e.avatarId)) }));
    return SEASON_CASTS.s4.characters.filter((c) => c.team !== team).map((c) => ({ character: c.id, code: null }));
  }, [props.rivals, cast, team]);
  const seed = seedOf(`${props.gameweekId || "demo"}_${props.user?.uid || ""}`);
  const game = <SleighGame {...props} team={team} code={code} portrait={portrait} myChar={myChar} rivals={rivals} seed={seed} onFinished={realMode ? () => setFinishedTick((t) => t + 1) : undefined} />;
  return (
    <>
      {!realMode && !props.team && (
        <div style={s.teamSwitch}>
          {["santa", "grinch"].map((t) => <button key={t} type="button" onClick={() => setPreviewTeam(t)} style={{ ...s.teamBtn, ...(previewTeam === t ? (t === "santa" ? s.teamBtnSanta : s.teamBtnGrinch) : {}) }}>{t === "santa" ? "🎅 Varianta Santa" : "😈 Varianta Grinch"}</button>)}
        </div>
      )}
      <div key={team}>{game}</div>
      {realMode && <PiratesLeaderboard gameweekId={props.gameweekId} myUid={props.user.uid} finishedTick={finishedTick} resolved={!!props.resolved} title={TXT[team].boardTitle} />}
    </>
  );
}

function SleighGame({ onBack, previewMode, previewState, embedded, user, gameweekId, resolved, myResult, onFinished, team, code, portrait, myChar, rivals, seed }) {
  const T = TXT[team];
  const realMode = !previewMode && !!gameweekId && !!user?.uid;
  const sound = useAudio(team);
  const [loadState, setLoadState] = useState(realMode ? "loading" : "ready");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [hasRun, setHasRun] = useState(false);
  const [syncNote, setSyncNote] = useState("");
  const [reloadTick, setReloadTick] = useState(0);
  const mountedRef = useRef(true);
  const pendingRef = useRef(null);
  const busyRef = useRef(false); // o singură salvare odată (dublu-tap, casă din imagine + buton)
  useEffect(() => { mountedRef.current = true; return () => { mountedRef.current = false; }; }, []);

  const [game, setGame] = useState(() => (previewMode ? buildTreasureHuntPreview(previewState) : freshGameState()));
  const [visualPhase, setVisualPhase] = useState(previewMode ? "choice" : "intro");
  const [travel, setTravel] = useState(null);
  const [effect, setEffect] = useState(null);
  const [banner, setBanner] = useState("");
  const [use3D, setUse3D] = useState(true); // fără WebGL → scena 2D
  const timers = useRef([]);
  const later = (fn, ms) => { if (!mountedRef.current) return null; const t = setTimeout(fn, ms); timers.current.push(t); return t; };
  useEffect(() => () => { timers.current.forEach(clearTimeout); }, []);

  useEffect(() => {
    timers.current.forEach(clearTimeout); timers.current = [];
    if (previewMode) {
      const g = buildTreasureHuntPreview(previewState);
      setGame(g); setTravel(null); setEffect(null); setBanner("");
      setVisualPhase(previewState === "A" ? "intro" : resolveDirectPhase(g));
      if (g.phase === "revealed") showOutcomeFx(g);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewMode, previewState]);

  function runToGame(run) {
    return { step: run.step, total: run.total, lives: run.lives, phase: run.phase, doors: canonDoors(run.doors), chosenIndex: run.chosenIndex ?? null, ...(run.preTreasureTotal != null ? { preTreasureTotal: run.preTreasureTotal } : {}) };
  }
  function sameGame(a, b) {
    return a.step === b.step && a.total === b.total && a.lives === b.lives && a.phase === b.phase && (a.chosenIndex ?? null) === (b.chosenIndex ?? null) && doorsKey(a.doors) === doorsKey(b.doors);
  }
  function publishMine() {
    if (!realMode) return;
    publishTreasureResult(gameweekId, user.uid).catch((err) => console.warn("Cursa Săniilor: rezultatul public nu s-a putut publica acum:", err?.code || err?.message));
  }
  function resumeFromGame(g) {
    timers.current.forEach(clearTimeout); timers.current = [];
    setGame(g); setTravel(null); setHasRun(true);
    if (g.phase === "choosing") { setVisualPhase("choice"); setBanner(T.zone[zoneForStep(g.step)]); return; }
    if (g.phase === "revealed") {
      if (g.doors[g.chosenIndex]?.outcome.type === "life") { setVisualPhase("lifeReaction"); return; }
      setVisualPhase("resultReveal");
      later(() => proceedAfterResult(g), resultRevealMsFor(g.step));
      return;
    }
    if (["treasure", "cashedout", "gameover"].includes(g.phase)) publishMine();
    setVisualPhase(resolveDirectPhase(g));
  }
  async function persist(next, retry, current) {
    setSaving(true); setSaveError("");
    try { await saveTreasureRun(gameweekId, user.uid, next); return "ok"; } catch (err) {
      try {
        const run = await getMyTreasureRun(gameweekId, user.uid);
        if (run) { const server = runToGame(run); if (sameGame(server, next)) return "ok"; if (!current || !sameGame(server, current)) return { resync: server }; }
      } catch (_) { /* fără rețea */ }
      if (mountedRef.current) setSaveError(err?.message || "Nu s-a putut salva. Încearcă din nou.");
      pendingRef.current = retry;
      return "error";
    } finally { if (mountedRef.current) setSaving(false); }
  }
  async function guard(next, retry, current) {
    if (busyRef.current) return false; // a doua atingere cât prima încă se salvează → ignorată
    busyRef.current = true;
    let res;
    try { res = await persist(next, retry, current); } finally { busyRef.current = false; }
    if (!mountedRef.current) return false; // ecranul s-a închis între timp: la redeschidere se reia de pe server
    if (res === "ok") return true;
    if (res !== "error") { setSyncNote("Jocul a fost sincronizat cu ultima stare salvată."); later(() => setSyncNote(""), 4000); resumeFromGame(res.resync); }
    return false;
  }
  useEffect(() => {
    if (!realMode) return undefined;
    let cancelled = false;
    setLoadState("loading");
    getMyTreasureRun(gameweekId, user.uid)
      .then((run) => { if (cancelled) return; if (run) resumeFromGame(runToGame(run)); setLoadState("ready"); })
      .catch((err) => { console.error("Cursa Săniilor: eroare la încărcare:", err); if (!cancelled) setLoadState("error"); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [realMode, gameweekId, user?.uid, reloadTick]);

  function resolveDirectPhase(g) {
    if (g.phase === "revealed") return g.doors[g.chosenIndex]?.outcome.type === "life" ? "lifeReaction" : "resultReveal";
    if (g.phase === "choosing") return "choice";
    return g.phase;
  }
  useEffect(() => {
    if (realMode && onFinished && ["treasure", "cashedout", "gameover"].includes(visualPhase)) onFinished();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visualPhase, realMode]);

  const restartHandler = (previewMode || realMode) ? null : handleRestart;
  const chosenOutcome = game.chosenIndex != null ? game.doors[game.chosenIndex]?.outcome : null;
  const isSecondLifeLoss = chosenOutcome?.type === "life" && game.lives <= 0;
  const zone = zoneForStep(game.step);
  const owners = useMemo(() => ownersForStep(rivals, game.step, game.doors.length, seed)
    .map((r) => ({ ...r, ...(OWNERS[r.character] || {}), name: characterById(SEASON_CASTS.s4, r.character)?.name || "" })), [rivals, game.step, game.doors.length, seed]);
  const houseLabel = (i) => owners[i]?.house || T.houses[i];
  const sidekickLine = useMemo(() => pick(SIDEKICK[team].lines), [game.step, team]); // eslint-disable-line react-hooks/exhaustive-deps
  const angelDevil = useMemo(() => ({ a: pick(ANGEL)(game.total), d: pick(DEVIL)() }), [visualPhase === "cashout", game.total]); // eslint-disable-line react-hooks/exhaustive-deps
  const myCharName = characterById(SEASON_CASTS.s4, myChar)?.name || null;

  function showOutcomeFx(g) {
    const o = g.doors[g.chosenIndex]?.outcome; if (!o) return;
    const key = Date.now();
    // proprietarul iese din casă și reacționează + o glumă + suspansul de pe sanie
    const kind = o.type === "life" ? "trap" : o.value < 0 ? "coal" : "win";
    const ow = owners[g.chosenIndex];
    const extra = {
      suspense: pick(SUSPENSE[team]), fun: pick(FUN[team][kind]),
      owner: ow?.name ? { name: ow.name, line: ow[kind] || "", url: ow.code ? `/s4/personaje/${ow.code}_${ownerPose(team, kind)}.webp` : null } : null,
    };
    sound.play(team === "grinch" ? "suck" : "drop");
    if (o.type === "life") { setEffect({ type: "crash", key, ...extra, text: team === "grinch" ? "PRINS! −1 ❤️" : "BUF! −1 ❤️" }); later(() => { sound.play(team === "grinch" ? "alarm" : "thunder"); sound.play("crash"); }, 1000); }
    else if (o.value < 0) { setEffect({ type: "coal", key, ...extra, text: `${o.value} 🪨` }); later(() => sound.play("coal"), 1000); }
    else { setEffect({ type: "gift", key, ...extra, text: team === "grinch" ? `+${o.value} 💰` : `+${o.value} 🎁` }); later(() => sound.play(team === "grinch" ? "cash" : "gift"), 1000); }
  }

  async function handleStart() {
    sound.startMusic(); sound.play(team === "grinch" ? "sneak" : "bells");
    if (realMode) { if (saving) return; if (!(await guard(game, handleStart, null))) return; setHasRun(true); }
    startArrivalSequence(game);
  }
  function startArrivalSequence(state) {
    setGame(state); setEffect(null);
    setVisualPhase("arrival");
    later(() => {
      setVisualPhase("chapterIntro"); setBanner(T.zone[zoneForStep(state.step)]);
      later(() => {
        setVisualPhase("possibilitiesReveal");
        const revealMs = state.doors.length === 3 ? 1900 : zoneForStep(state.step) === "cursed" ? 2700 : 2300;
        later(() => setVisualPhase("choice"), revealMs);
      }, CHAPTER_INTRO_MS);
    }, ARRIVAL_PAUSE_MS);
  }
  async function handlePick(doorIndex) {
    if (visualPhase !== "choice" || saving) return;
    sound.startMusic(); sound.play("click");
    const next = applyOutcome(game, doorIndex);
    if (realMode && !(await guard(next, () => handlePick(doorIndex), game))) return;
    const outcome = next.doors[doorIndex].outcome;
    setGame(next); setVisualPhase("resultReveal"); showOutcomeFx(next);
    later(() => { if (outcome.type === "life") setVisualPhase("lifeReaction"); else proceedAfterResult(next); }, resultRevealMsFor(game.step));
  }
  async function proceedAfterResult(state) {
    const next = advanceAfterReveal(state);
    if (realMode && !(await guard(next, () => proceedAfterResult(state), state))) return;
    if (next.phase === "cashout") { setGame(next); setVisualPhase("cashout"); sound.play("cash"); return; }
    if (next.phase === "treasure") { publishMine(); beginFinalTravel(next, state.step); return; }
    beginTravel(next, next.step, TRAVEL_MS[next.step] ?? 2300, state.step);
  }
  async function handleReactionDone() {
    if (saving) return;
    if (isSecondLifeLoss) {
      const final = advanceAfterReveal(game);
      if (realMode && !(await guard(final, handleReactionDone, game))) return;
      publishMine(); setGame(final); setVisualPhase("gameover"); sound.play("lose");
    } else proceedAfterResult(game);
  }
  function beginTravel(nextState, toStation, durationMs, fromStep = game.step) {
    setVisualPhase("travel"); setEffect(null); setBanner(pick(T.travel));
    setTravel({ from: fromStep, to: toStation, dur: durationMs, key: Date.now() });
    sound.play("whoosh"); later(() => sound.play(team === "grinch" ? "sneak" : "bells"), 300);
    later(() => { setTravel(null); startArrivalSequence(nextState); }, durationMs + 150);
  }
  function beginFinalTravel(nextState, fromStep = game.step) {
    setVisualPhase("finalTravel"); setEffect(null); setBanner(pick(T.finalTravel));
    setTravel({ from: fromStep, to: 8, dur: TRAVEL_MS.treasure, key: Date.now() });
    sound.play("whoosh"); later(() => sound.play(team === "grinch" ? "sneak" : "bells"), 400);
    later(() => { setGame(nextState); setTravel(null); setVisualPhase("treasure"); setBanner(""); sound.play(team === "grinch" ? "fanfare_grinch" : "fanfare_santa"); }, TRAVEL_MS.treasure + 300);
  }
  async function handleCashOut() {
    if (realMode) {
      if (saving) return;
      const next = cashOut(game);
      if (!(await guard(next, handleCashOut, game))) return;
      publishMine(); setGame(next); setVisualPhase("cashedout"); sound.play("cash"); return;
    }
    setGame((g) => cashOut(g)); setVisualPhase("cashedout"); sound.play("cash");
  }
  async function handleContinueRisk() {
    if (realMode && saving) return;
    const next = continueAfterCashout(game);
    if (realMode && !(await guard(next, handleContinueRisk, game))) return;
    beginTravel(next, next.step, TRAVEL_MS[next.step] ?? 2300, game.step);
  }
  function handleRestart() {
    timers.current.forEach(clearTimeout); timers.current = [];
    const g = previewMode ? buildTreasureHuntPreview(previewState) : freshGameState();
    setGame(g); setTravel(null); setEffect(null); setBanner("");
    setVisualPhase(previewMode ? (previewState === "A" ? "intro" : resolveDirectPhase(g)) : "intro");
  }

  const saveBanner = realMode && (saving || saveError || syncNote) ? (
    <div style={{ ...s.saveBanner, ...(saveError ? s.saveBannerErr : null) }}>
      {saveError ? (<><span>⚠️ {saveError}</span><button type="button" style={s.retryBtn} onClick={() => { const fn = pendingRef.current; if (fn) { setSaveError(""); fn(); } }}>↻ Reîncearcă</button></>) : saving ? "Se salvează…" : syncNote}
    </div>
  ) : null;
  const finalNote = realMode && ["treasure", "gameover", "cashedout"].includes(visualPhase) ? <div style={s.realNote}>Punctele intră în clasament după ce Adminul rezolvă surpriza.</div> : null;

  if (realMode && loadState === "loading") return wrapPage(embedded, onBack, team, <div style={s.realNote}>Se pregătește sania…</div>);
  if (realMode && loadState === "error") {
    return wrapPage(embedded, onBack, team, <div style={s.realNote}>Nu s-a putut încărca jocul.<button type="button" style={s.retryBtn} onClick={() => setReloadTick((t) => t + 1)}>↻ Încearcă din nou</button></div>);
  }
  if (realMode && resolved) {
    const status = hasRun ? treasureRunStatus(game) : "not-played";
    const points = myResult?.bonusPoints ?? (hasRun ? computeTreasureFinalPoints(game) : 0);
    const detail = status === "treasure" ? `Ai ajuns la ${T.dest.toLowerCase()}!` : status === "cashedout" ? "Te-ai oprit la timp și ai păstrat punctele." : status === "gameover" ? "Ai pierdut ambele vieți." : status === "unfinished" ? "Nu ai terminat cursa — ai primit punctele strânse până la rezolvare." : "Nu ai jucat Cursa Săniilor.";
    return wrapPage(embedded, onBack, team, <div style={s.card}><div style={s.cardTitle}>CURSA S-A ÎNCHEIAT</div><div style={s.bigPts}>{points} PCT</div><div style={s.line}>{detail}</div></div>);
  }

  // ── Scena e montată mereu; sub ea se schimbă doar cardul fazei. ──
  const finale = visualPhase === "treasure" ? "treasure" : visualPhase === "gameover" ? "gameover" : null;
  const stageStep = visualPhase === "intro" ? 0 : game.step;
  let card = null;
  if (visualPhase === "intro") {
    card = (
      <div className="sr-pop" style={s.card}>
        <div style={s.kicker}>{T.hero} {T.sub.toUpperCase()}</div>
        <div style={s.title}>CURSA SĂNIILOR</div>
        <div style={s.cardTitle}>{T.introTitle}</div>
        {myCharName && MY_LINE[myChar] && <div style={s.myLine}><b>Tu ești {myCharName}:</b> „{MY_LINE[myChar]}”</div>}
        <div style={{ display: "grid", gap: 6, margin: "10px 0 4px", textAlign: "left" }}>{T.intro.map((l, i) => <div key={i} style={s.introLine}>{l}</div>)}</div>
        <button type="button" style={s.goldBtn} onClick={handleStart} disabled={saving}>{T.start}</button>
        <div style={{ fontSize: 9.5, color: "rgba(255,255,255,.4)", marginTop: 8 }}>Efecte sonore: instrumente FluidR3_GM (CC BY 3.0)</div>
      </div>
    );
  } else if (visualPhase === "chapterIntro" || visualPhase === "arrival") {
    card = <div className="sr-pop" style={s.card}><div style={s.cardTitle}>{zone === "safe" ? `${T.hero} ${team === "santa" ? "SATUL" : "CARTIERUL"} ${game.step}` : T.zone[zone]}</div><div style={s.line}>{pick(T.arrive[zone])}</div></div>;
  } else if (visualPhase === "possibilitiesReveal") {
    card = <div className="sr-pop" style={s.card}><div style={s.cardTitle}>🎒 AICI SE ASCUND…</div><Chips doors={game.doors} anim /><div style={s.line}>{zone === "safe" ? "Toate casele au cadouri. Care e cel mai mare?" : zone === "danger" ? "Una dintre case îți ia o viață." : "Două case bune. Două capcane."}</div></div>;
  } else if (visualPhase === "choice") {
    card = (
      <div className="sr-pop" style={s.card}>
        <div style={s.cardTitle}>{game.step >= TOTAL_STEPS ? "⚡ ULTIMA CASĂ — ALEGE!" : T.ask}</div>
        <Chips doors={game.doors} small />
        {game.lives === 1 && game.step >= 4 && <div className="sr-warn" style={s.warn}>{T.lastLife}</div>}
        <div style={s.sidekick}><span style={s.sidekickWho}>{SIDEKICK[team].who} <span style={s.zvon}>ZVON</span></span>„{sidekickLine}”</div>
        <div style={{ ...s.houseGrid, gridTemplateColumns: "1fr" }}>
          {game.doors.map((d, i) => (
            <button key={i} type="button" style={s.houseBtn} onClick={() => handlePick(i)} disabled={saving}>
              <span style={s.houseNum}>{i + 1}</span>
              <span style={{ display: "grid", gap: 2, minWidth: 0 }}>
                <span style={s.houseName}>{houseLabel(i)}</span>
                {owners[i]?.desc && <span style={s.houseDesc}>{owners[i].desc}</span>}
              </span>
            </button>
          ))}
        </div>
        <div style={{ ...s.line, fontSize: 11 }}>Poți atinge și casa direct, în imagine.</div>
      </div>
    );
  } else if (visualPhase === "resultReveal") {
    const o = chosenOutcome;
    card = (
      <div className="sr-pop" style={{ ...s.card, animationDelay: "1s" }}>
        <div style={s.cardTitle}>{o?.type === "life" ? (team === "grinch" ? "Te-au prins! −1 ❤️" : "Capcană! −1 ❤️") : o?.value < 0 ? `Cărbune! ${o.value} 🪨` : T.gift(o?.value || 0)}</div>
        {effect?.fun && <div style={s.line}>{effect.fun}</div>}
        {!use3D && effect?.owner && <div style={s.ownerQuote}><b>{effect.owner.name}:</b> „{effect.owner.line}”</div>}
        <div style={s.revealList}>
          {game.doors.map((d, i) => {
            const chosen = i === game.chosenIndex; const oc = d.outcome;
            return (
              <div key={i} style={{ ...s.revealRow, ...(chosen ? s.revealChosen : {}) }}>
                <span>{houseLabel(i)}{chosen ? (team === "grinch" ? " 😈" : " 🎅") : ""}</span>
                <b style={{ color: oc.type === "life" ? "#ff7b7b" : oc.value < 0 ? "#c9ced8" : "#8ff0a6" }}>{oc.type === "life" ? "💔 −1 viață" : oc.value < 0 ? `🪨 ${oc.value}` : `🎁 +${oc.value}`}</b>
              </div>
            );
          })}
        </div>
      </div>
    );
  } else if (visualPhase === "lifeReaction") {
    card = <LifeCard T={T} second={isSecondLifeLoss} onDone={handleReactionDone} />;
  } else if (visualPhase === "cashout") {
    card = (
      <div className="sr-pop" style={s.card}>
        <div style={s.cardTitle}>💰 AI STRÂNS {game.total} PCT</div>
        <div style={s.line}>{T.cash(game.total)}</div>
        <div style={s.adRow}>
          <div style={{ ...s.adBubble, ...s.angel }}><b>😇 Îngerașul</b><span>„{angelDevil.a}”</span></div>
          <div style={{ ...s.adBubble, ...s.devil }}><b>😈 Drăcușorul</b><span>„{angelDevil.d}”</span></div>
        </div>
        {game.lives === 1 && <div className="sr-warn" style={s.warn}>{T.lastLife}</div>}
        <button type="button" style={{ ...s.goldBtn, ...s.stopBtn }} onClick={handleCashOut} disabled={saving}>{T.stop(game.total)}</button>
        <button type="button" style={s.goldBtn} onClick={handleContinueRisk} disabled={saving}>{T.go}</button>
      </div>
    );
  } else if (visualPhase === "cashedout") {
    card = <div className="sr-pop" style={s.card}><div style={s.cardTitle}>{T.stopped.title}</div><div style={s.bigPts}>{game.total} PCT</div><div style={s.line}>{T.stopped.line(game.total)}</div><TitleBadge team={team} title={finalTitle(team, "cashedout", game.total)} who={myCharName} />{restartHandler && <button type="button" style={s.goldBtn} onClick={restartHandler}>Joacă din nou (test)</button>}</div>;
  } else if (visualPhase === "treasure") {
    card = <TreasureCard T={T} game={game} onRestart={restartHandler} badge={<TitleBadge team={team} title={finalTitle(team, "treasure", game.total)} who={myCharName} />} />;
  } else if (visualPhase === "gameover") {
    card = <div className="sr-pop" style={{ ...s.card, ...s.cardDark }}><div style={s.cardTitle}>{T.overTitle}</div><div style={s.bigPts}>0 PCT</div><div style={s.line}>{pick(T.overLine)}</div><TitleBadge team={team} title={finalTitle(team, "gameover", 0)} who={myCharName} />{restartHandler && <button type="button" style={s.goldBtn} onClick={restartHandler}>Joacă din nou (test)</button>}</div>;
  }
  return wrapPage(embedded, onBack, team, (
    <>
      {saveBanner}
      <Hud game={game} sound={sound} team={team} />
      {use3D ? (
        <SleighStage3D team={team} zone={visualPhase === "intro" ? "safe" : zone} step={stageStep} travel={travel} effect={effect} finale={finale}
          intro={visualPhase === "intro"} choiceCount={visualPhase === "choice" ? game.doors.length : 0} chosenIndex={game.chosenIndex} onPick={handlePick}
          figureUrl={code ? `/s4/personaje/${code}_neutru.webp` : null} portraitUrl={portrait} sound={sound} banner={visualPhase === "intro" ? "" : banner}
          height={embedded ? 400 : 440} houseNames={game.doors.map((_, i) => houseLabel(i))} total={game.total} showOwner={["resultReveal", "lifeReaction"].includes(visualPhase)} onFail={() => setUse3D(false)} />
      ) : (
      <Stage team={team} zone={visualPhase === "intro" ? "safe" : zone} step={stageStep} travel={travel} effect={effect} finale={finale} dim={visualPhase === "cashout"} code={code} portrait={portrait} sound={sound} banner={visualPhase === "intro" ? "" : banner} height={embedded ? 380 : 420}
        focus={finale === "treasure" ? 8 : ["intro", "travel", "finalTravel"].includes(visualPhase) ? null : Math.min(game.step, 7)}
        zoom={finale === "treasure" ? 1.5 : finale === "gameover" ? 1.3 : ["intro", "travel", "finalTravel"].includes(visualPhase) ? 1 : 1.55} />
      )}
      <div style={{ marginTop: 12 }}>{card}</div>
      {finalNote}
    </>
  ));
}

function Chips({ doors, anim, small }) {
  const labels = useMemo(() => { // ordine FIXĂ (nu trădează poziția casei)
    const rank = (o) => (o.type === "life" ? -1000 : o.value);
    return [...doors].map((d) => d.outcome).sort((a, b) => rank(b) - rank(a)).map((o) => (o.type === "life" ? "💔 −1" : o.value < 0 ? `🪨 ${o.value}` : `🎁 +${o.value}`));
  }, [doors]);
  return <div style={{ display: "flex", gap: 6, justifyContent: "center", flexWrap: "wrap", margin: small ? "6px 0 2px" : "10px 0 6px" }}>{labels.map((l, i) => <span key={i} className={anim ? "sr-pop" : ""} style={{ ...s.chip, ...(small ? s.chipSmall : {}), animationDelay: `${i * 0.3}s` }}>{l}</span>)}</div>;
}
function LifeCard({ T, second, onDone }) {
  const [line] = useState(() => pick(second ? T.lifeSecond : T.lifeFirst));
  useEffect(() => { const t = setTimeout(onDone, LIFE_REACTION_MS); return () => clearTimeout(t); }, [onDone]);
  return (
    <div className="sr-pop sr-shake-soft" style={{ ...s.card, ...s.cardDanger }}>
      <div style={{ fontSize: 34 }}>💔</div>
      <div style={s.cardTitle}>{line}</div>
      <button type="button" style={s.ghostBtn} onClick={onDone}>Continuă →</button>
    </div>
  );
}
function TreasureCard({ T, game, onRestart, badge }) {
  const pre = game.preTreasureTotal ?? Math.max(0, game.total - TREASURE_BONUS);
  const bonus = Math.max(0, game.total - pre);
  const capped = pre + TREASURE_BONUS > MAX_POINTS;
  const [line] = useState(() => (game.total >= 100 ? T.perfect : pick(T.treasureLine)));
  return (
    <div className="sr-pop" style={{ ...s.card, ...s.cardGold }}>
      <div style={s.cardTitle}>{game.total >= 100 ? "💯 " : "🏆 "}{T.treasureTitle}</div>
      <div style={s.breakdown}>
        <div style={s.bRow}><span>Puncte strânse pe drum</span><b>{pre} PCT</b></div>
        <div style={s.bRow}><span>Bonus destinație{capped ? " (plafon 100)" : ""}</span><b style={{ color: "#8ff0a6" }}>+{bonus} PCT</b></div>
        <div style={{ ...s.bRow, ...s.bTotal }}><span>TOTAL</span><b>{game.total} PCT</b></div>
      </div>
      <div style={s.line}>{line}</div>
      {badge}
      {onRestart && <button type="button" style={s.goldBtn} onClick={onRestart}>Joacă din nou (test)</button>}
    </div>
  );
}
// Titlul de final — făcut să fie pozat și trimis în grup.
function TitleBadge({ team, title, who }) {
  const g = team === "grinch";
  return (
    <div className="sr-pop" style={{ ...s.badge, animationDelay: ".5s", borderColor: g ? "rgba(134,224,95,.75)" : "rgba(255,214,102,.8)", background: g ? "linear-gradient(160deg,#0f3a1d,#1c0b36)" : "linear-gradient(160deg,#5a0b16,#2a1603)" }}>
      <div style={s.badgeKick}>{who ? `${who.toUpperCase()} · ` : ""}TITLUL TĂU</div>
      <div style={{ ...s.badgeTitle, color: g ? "#C8F56A" : "#FFE08A" }}>{g ? "😈" : "🏅"} {title}</div>
      <div style={s.badgeHint}>📸 Fă o captură și trimite-o în grup!</div>
    </div>
  );
}
function Hud({ game, sound, team }) {
  const c = TEAMC[team];
  return (
    <div style={{ ...s.hud, borderColor: `rgba(${c.glow},.35)` }}>
      <span style={s.hudItem}>{team === "grinch" ? "😈" : "🛷"} {team === "grinch" ? "CASA" : "SATUL"} {Math.min(game.step, TOTAL_STEPS)}/{TOTAL_STEPS}</span>
      <span style={{ ...s.hudItem, color: "#FFE08A", fontSize: 15 }}>🎁 {game.total} PCT</span>
      <span style={s.hudItem}>{Array.from({ length: START_LIVES }, (_, i) => (i < game.lives ? "❤️" : "🖤")).join("")}</span>
      <button type="button" style={s.soundBtn} onClick={sound.toggle} aria-label="Sunet">{sound.on ? "🔊" : "🔇"}</button>
    </div>
  );
}
function wrapPage(embedded, onBack, team, content) {
  const inner = (
    <div style={s.wrap}>
      <style>{CSS}</style>
      {!embedded && <PageHeader title={`🛷 Cursa Săniilor · ${team === "grinch" ? "Grinch" : "Santa"}`} onBack={onBack} />}
      {content}
    </div>
  );
  return embedded ? inner : <div style={s.page}>{inner}</div>;
}

const CSS = `
.sr-pop{animation:srPop .45s cubic-bezier(.2,1.4,.4,1) both}
@keyframes srPop{0%{transform:scale(.92) translateY(8px);opacity:0}100%{transform:none;opacity:1}}
.sr-stars{background-image:radial-gradient(1.2px 1.2px at 8% 12%,#fff,transparent),radial-gradient(1px 1px at 22% 30%,#fff,transparent),radial-gradient(1.6px 1.6px at 37% 8%,#fff,transparent),radial-gradient(1px 1px at 52% 22%,#fff,transparent),radial-gradient(1.4px 1.4px at 66% 14%,#fff,transparent),radial-gradient(1px 1px at 81% 28%,#fff,transparent),radial-gradient(1.3px 1.3px at 93% 6%,#fff,transparent),radial-gradient(1px 1px at 14% 40%,#fff,transparent),radial-gradient(1px 1px at 60% 36%,#fff,transparent),radial-gradient(1.2px 1.2px at 44% 44%,#fff,transparent);animation:srTwinkle 3.2s ease-in-out infinite}
@keyframes srTwinkle{0%,100%{filter:brightness(1)}50%{filter:brightness(.55)}}
.sr-aurora{animation:srAurora 9s ease-in-out infinite alternate}
@keyframes srAurora{0%{transform:translateX(-4%) skewX(-6deg)}100%{transform:translateX(5%) skewX(6deg)}}
.sr-fog{animation:srFog 3.5s linear infinite}
@keyframes srFog{from{background-position:0% 0}to{background-position:-200% 0}}
.sr-clouds{animation:srClouds 7s ease-in-out infinite alternate}
@keyframes srClouds{from{transform:translateX(-3%)}to{transform:translateX(3%)}}
.sr-beam{animation:srBeam 4.5s ease-in-out infinite alternate}
.sr-beam2{animation-duration:3.7s;animation-direction:alternate-reverse}
@keyframes srBeam{from{transform:rotate(-28deg)}to{transform:rotate(24deg)}}
.sr-alarm{animation:srAlarm 1.1s ease-in-out infinite}
@keyframes srAlarm{0%,100%{opacity:.35}50%{opacity:1}}
.sr-win{animation:srWin 2.6s ease-in-out infinite}
@keyframes srWin{0%,100%{opacity:1}50%{opacity:.6}}
.sr-smoke{animation:srSmoke 2.4s ease-out infinite}
@keyframes srSmoke{0%{transform:translateY(0) scale(.6);opacity:.8}100%{transform:translateY(-14px) scale(1.6);opacity:0}}
.sr-star{animation:srStar 1.6s ease-in-out infinite;transform-origin:center}
@keyframes srStar{0%,100%{opacity:1}50%{opacity:.6}}
.sr-cave{animation:srCave 1.8s ease-in-out infinite}
@keyframes srCave{0%,100%{opacity:.75}50%{opacity:1}}
.sr-ring{animation:srRing 1.3s ease-in-out infinite}
@keyframes srRing{0%,100%{transform:translate(-50%,-50%) scale(.9);opacity:.6}50%{transform:translate(-50%,-50%) scale(1.15);opacity:1}}
.sr-bob{animation:srBob 1.8s ease-in-out infinite}
@keyframes srBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
.sr-legs{animation:srLegs .32s linear infinite;transform-origin:15px 23px}
@keyframes srLegs{0%,100%{transform:skewX(14deg)}50%{transform:skewX(-14deg)}}
.sr-jet{animation:srJet .18s linear infinite}
@keyframes srJet{0%,100%{transform:scaleX(1);opacity:.9}50%{transform:scaleX(1.25);opacity:1}}
.sr-spin{animation:srSpin .9s cubic-bezier(.3,1.4,.5,1) both}
@keyframes srSpin{0%{transform:rotate(0)}40%{transform:rotate(-200deg) translateY(-10px)}100%{transform:rotate(-360deg)}}
.sr-wreck>div{transform:rotate(160deg) translateY(-20px);transition:transform .8s ease;filter:grayscale(.6) brightness(.7)}
.sr-rays{animation:srRays 14s linear infinite}
@keyframes srRays{to{transform:rotate(360deg)}}
.sr-flash{animation:srFlash .55s ease-out both}
@keyframes srFlash{0%{opacity:0}12%{opacity:1}100%{opacity:0}}
.sr-shake{animation:srShake .5s linear both}
@keyframes srShake{0%,100%{transform:translate(0,0)}20%{transform:translate(-8px,3px)}40%{transform:translate(7px,-4px)}60%{transform:translate(-5px,2px)}80%{transform:translate(4px,-2px)}}
.sr-shake-soft{animation:srPop .45s both, srShake .5s .1s linear both}
.sr-float{animation:srFloat 1.9s cubic-bezier(.2,1.2,.4,1) both}
@keyframes srFloat{0%{transform:translate(-50%,-10%) scale(.4);opacity:0}25%{transform:translate(-50%,-60%) scale(1.25);opacity:1}70%{opacity:1}100%{transform:translate(-50%,-140%) scale(1);opacity:0}}
.sr-banner{animation:srPop .5s cubic-bezier(.2,1.4,.4,1) both}
.sr-owner{animation:srOwner .7s 1.25s cubic-bezier(.2,1.5,.4,1) both;transform-origin:50% 100%}
@keyframes srOwner{0%{transform:translateX(-50%) translateY(18%) scale(.55);opacity:0}100%{transform:translateX(-50%) translateY(0) scale(1);opacity:1}}
.sr-bubble{animation:srBubble .45s 1.7s cubic-bezier(.2,1.4,.4,1) both}
@keyframes srBubble{0%{transform:translateX(-50%) scale(.5);opacity:0}100%{transform:translateX(-50%) scale(1);opacity:1}}
.sr-sus{animation:srSus 1.15s ease-out both}
@keyframes srSus{0%{transform:translate(-50%,-50%) scale(.8);opacity:0}15%{transform:translate(-50%,-50%) scale(1);opacity:1}80%{opacity:1}100%{transform:translate(-50%,-50%) scale(1);opacity:0}}
.sr-warn{animation:srWarn 1.6s ease-in-out infinite}
@keyframes srWarn{0%,100%{box-shadow:0 0 0 0 rgba(255,80,80,.4)}50%{box-shadow:0 0 0 6px rgba(255,80,80,0)}}
@media (prefers-reduced-motion: reduce){.sr-rays,.sr-pop,.sr-stars,.sr-aurora,.sr-fog,.sr-clouds,.sr-beam,.sr-alarm,.sr-win,.sr-smoke,.sr-ring,.sr-bob,.sr-legs,.sr-jet,.sr-spin,.sr-flash,.sr-shake,.sr-float,.sr-warn,.sr-owner,.sr-bubble,.sr-sus{animation:none!important}}
`;
const s = {
  page: { minHeight: "100dvh" },
  wrap: { maxWidth: 460, margin: "0 auto", padding: "0 12px 24px", color: "#eef2fa" },
  teamSwitch: { display: "flex", gap: 6, justifyContent: "center", margin: "8px 0" },
  teamBtn: { flex: 1, border: "1px solid rgba(255,255,255,.2)", background: "rgba(255,255,255,.05)", color: "#fff", borderRadius: 12, padding: "9px 8px", fontWeight: 800, fontSize: 12.5 },
  teamBtnSanta: { background: "linear-gradient(180deg,#e0384e,#8e1424)", borderColor: "#F4C95D" },
  teamBtnGrinch: { background: "linear-gradient(180deg,#25b25e,#0d5a2d)", borderColor: "#B98CFF" },
  hud: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, margin: "10px 0", padding: "9px 12px", borderRadius: 16, border: "1px solid", background: "linear-gradient(160deg,#26101a 0%,#121a2c 60%,#0e1524 100%)" },
  hudItem: { fontSize: 12.5, fontWeight: 900, color: "#fff" },
  soundBtn: { border: "1px solid rgba(255,255,255,.2)", background: "rgba(0,0,0,.25)", color: "#fff", borderRadius: 999, width: 34, height: 30 },
  card: { borderRadius: 20, padding: "14px 14px", textAlign: "center", background: "linear-gradient(160deg,#26101a 0%,#121a2c 55%,#0e1524 100%)", border: "1px solid rgba(232,199,102,.35)", boxShadow: "0 14px 30px -16px rgba(0,0,0,.8)" },
  cardDark: { background: "linear-gradient(180deg,#141826,#06080f)" },
  cardDanger: { background: "linear-gradient(180deg,#2a0e14,#0e0608)", borderColor: "rgba(255,90,90,.5)" },
  cardGold: { borderColor: "rgba(255,214,102,.7)", boxShadow: "0 0 40px -10px rgba(255,214,102,.55)" },
  kicker: { fontSize: 10.5, fontWeight: 900, letterSpacing: ".16em", color: "#F4C95D" },
  title: { fontSize: 30, fontWeight: 900, letterSpacing: ".04em", margin: "4px 0 2px", background: "linear-gradient(180deg,#fff6d0,#f4c95d 45%,#b97a1c)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent", filter: "drop-shadow(0 2px 6px rgba(0,0,0,.6))" },
  cardTitle: { fontSize: 15, fontWeight: 900, color: "#FFE08A", lineHeight: 1.3 },
  line: { fontSize: 12.5, color: "#d6deee", lineHeight: 1.45, marginTop: 6 },
  introLine: { fontSize: 12.5, color: "#d6deee", lineHeight: 1.45, paddingLeft: 10, borderLeft: "2px solid rgba(244,201,93,.5)" },
  bigPts: { fontSize: 36, fontWeight: 900, color: "#FFE08A", margin: "6px 0", textShadow: "0 0 18px rgba(255,214,102,.5)" },
  chip: { fontSize: 14, fontWeight: 900, color: "#fff", background: "rgba(255,255,255,.08)", border: "1px solid rgba(244,201,93,.45)", borderRadius: 10, padding: "6px 10px" },
  chipSmall: { fontSize: 11.5, padding: "3px 8px" },
  warn: { margin: "8px 0 2px", fontSize: 11.5, fontWeight: 800, color: "#ffb3b3", background: "rgba(220,50,60,.16)", border: "1px solid rgba(255,90,90,.5)", borderRadius: 10, padding: "6px 8px" },
  houseGrid: { display: "grid", gap: 8, marginTop: 10 },
  houseBtn: { display: "flex", alignItems: "center", gap: 10, padding: "12px 12px", borderRadius: 14, border: "1px solid rgba(244,201,93,.45)", background: "linear-gradient(180deg, rgba(255,214,102,.12), rgba(255,255,255,.03))", color: "#fff", cursor: "pointer", textAlign: "left" },
  houseNum: { width: 26, height: 26, borderRadius: "50%", flexShrink: 0, display: "grid", placeItems: "center", fontWeight: 900, fontSize: 13, color: "#1a1206", background: "linear-gradient(180deg,#FFF1C1,#F4CB68 50%,#C98A22)", boxShadow: "0 0 12px rgba(244,203,104,.5)" },
  houseName: { fontSize: 12.5, fontWeight: 900, color: "#FFE08A" },
  houseDesc: { fontSize: 11, fontWeight: 600, color: "rgba(230,236,247,.75)", fontStyle: "italic", lineHeight: 1.3 },
  myLine: { margin: "8px 0 2px", fontSize: 12.5, color: "#fff", lineHeight: 1.4, padding: "8px 10px", borderRadius: 12, background: "rgba(255,214,102,.1)", border: "1px solid rgba(255,214,102,.35)" },
  sidekick: { margin: "8px 0 2px", padding: "8px 10px", borderRadius: 12, background: "rgba(255,255,255,.06)", border: "1px dashed rgba(255,255,255,.25)", fontSize: 12, color: "#e6ecf7", lineHeight: 1.4, textAlign: "left" },
  sidekickWho: { display: "flex", alignItems: "center", gap: 6, fontSize: 10.5, fontWeight: 900, letterSpacing: ".06em", color: "#FFE08A", marginBottom: 2 },
  zvon: { fontSize: 9, fontWeight: 900, letterSpacing: ".1em", padding: "1px 6px", borderRadius: 999, background: "rgba(255,255,255,.12)", color: "rgba(255,255,255,.75)" },
  ownerQuote: { marginTop: 8, fontSize: 12, color: "#1b2340", background: "#fffaf0", borderRadius: 12, padding: "7px 10px", lineHeight: 1.35 },
  adRow: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 10 },
  adBubble: { display: "grid", gap: 3, padding: "8px 9px", borderRadius: 12, fontSize: 11.5, lineHeight: 1.35, textAlign: "left" },
  angel: { background: "rgba(160,220,255,.1)", border: "1px solid rgba(160,220,255,.45)", color: "#e8f6ff" },
  devil: { background: "rgba(255,90,90,.1)", border: "1px solid rgba(255,90,90,.45)", color: "#ffe9e9" },
  badge: { margin: "12px auto 2px", padding: "10px 12px", borderRadius: 16, border: "2px solid", maxWidth: 320 },
  badgeKick: { fontSize: 9.5, fontWeight: 900, letterSpacing: ".18em", color: "rgba(255,255,255,.7)" },
  badgeTitle: { fontSize: 20, fontWeight: 900, letterSpacing: ".03em", margin: "3px 0", lineHeight: 1.15 },
  badgeHint: { fontSize: 10.5, color: "rgba(255,255,255,.6)" },
  revealList: { display: "grid", gap: 5, marginTop: 10 },
  revealRow: { display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12.5, padding: "7px 10px", borderRadius: 10, background: "rgba(255,255,255,.05)", color: "#e6ecf7" },
  revealChosen: { background: "rgba(244,201,93,.16)", border: "1px solid rgba(244,201,93,.7)" },
  goldBtn: { width: "100%", marginTop: 10, padding: "13px 12px", borderRadius: 14, border: 0, fontWeight: 900, fontSize: 14, letterSpacing: ".04em", color: "#2a1603", background: "linear-gradient(180deg,#FFF1C1 0%,#F4CB68 35%,#C98A22 75%,#8E5A12 100%)", boxShadow: "0 10px 24px rgba(240,170,60,.25), inset 0 1px 0 rgba(255,255,255,.7)", cursor: "pointer" },
  stopBtn: { background: "linear-gradient(180deg,#9ff0b5,#2e9e57)", color: "#062012" },
  ghostBtn: { marginTop: 10, padding: "10px 18px", borderRadius: 12, border: "1px solid rgba(255,255,255,.3)", background: "transparent", color: "#fff", fontWeight: 800, fontSize: 12.5, cursor: "pointer" },
  breakdown: { display: "grid", gap: 6, margin: "10px auto 4px", maxWidth: 280 },
  bRow: { display: "flex", justifyContent: "space-between", fontSize: 12.5, color: "#d6deee" },
  bTotal: { borderTop: "1px solid rgba(255,255,255,.15)", paddingTop: 6, fontSize: 15, color: "#FFE08A" },
  saveBanner: { margin: "8px 0", padding: "7px 10px", borderRadius: 12, fontSize: 11.5, textAlign: "center", color: "#cfd6e4", background: "rgba(255,255,255,.05)" },
  saveBannerErr: { color: "#FFC2C4", background: "rgba(240,85,90,0.14)", border: "1px solid rgba(240,85,90,0.35)" },
  retryBtn: { marginLeft: 8, padding: "4px 10px", borderRadius: 8, border: "1px solid rgba(244,201,93,.5)", background: "transparent", color: "#FFE08A", fontSize: 11.5, fontWeight: 700, cursor: "pointer" },
  realNote: { textAlign: "center", fontSize: 11.5, color: "rgba(255,255,255,.6)", padding: "14px 6px", lineHeight: 1.45 },
};
