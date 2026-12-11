import { useEffect, useRef, useState } from "react";
import PlayerAvatar from "./PlayerAvatar";
import { getAvatarUrl } from "../assets/avatars";
import { mascotUrl } from "./SeasonIdentity";
import { playSnd } from "./xmasAudio";

// ══════════════════════════════════════════════════════════════════
// 🎄 SUB BRADUL LUI MOȘ — partea live din „Cuminte sau Obraznic?” (Sezonul 4).
// Moș stă lângă brad cu sacul și, după fiecare meci validat, împarte:
//   🎁 cadou celui care a luat puncte, 🌿 nuia celui care n-a luat nimic.
// Cine conduce se bucură (poza de victorie), celălalt e trist (poza de înfrângere).
// La răsturnare, Moș „se răzgândește” și mută cadourile. Doar spectacol: cifrele vin din Bursa.
// ══════════════════════════════════════════════════════════════════
function codeOf(avatarId) {
  const m = /avatars\/s4\/([^/?#]+)\.[a-z0-9]+$/i.exec(decodeURIComponent(getAvatarUrl(avatarId) || ""));
  return m ? m[1] : null;
}
function figSrc(avatarId, pose) { const c = codeOf(avatarId); const u = getAvatarUrl(avatarId) || ""; const base = u.slice(0, Math.max(0, u.indexOf("avatars/s4/"))); return c ? `${base}s4/personaje/${c}_${pose}.webp` : null; }
const S4_BASE = () => { const u = getAvatarUrl("s4/1") || ""; return u.slice(0, Math.max(0, u.indexOf("avatars/"))); };

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const LINE = {
  gift: (n) => pick([`Ho-ho-ho! ${n}, ăsta e pentru tine! 🎁`, `${n}, cadou! Așa da, pronostic!`, `Uite, ${n}, ai fost cuminte azi. 🎁`]),
  nuia: (n) => pick([`${n}… tu primești nuiaua. 🌿`, `${n}, iar n-ai nimerit? Nuia!`, `Pentru ${n}: o nuielușă, cu drag. 🌿`]),
  both: () => pick(["Azi sunt darnic: cadouri pentru amândoi! 🎁🎁", "Bravo, băieți, amândoi la cadouri!"]),
  none: () => pick(["Nuiele pentru toată lumea! 🌿🌿", "Doamne, ce oameni am pe listă… nuiele!"]),
  rev: () => pick(["Stai! M-am răzgândit! 🎅", "Ia dă cadourile înapoi, că s-a întors roata!"]),
  start: () => "Ho-ho-ho! Hai să vedem cine primește cadouri și cine primește nuiaua…",
  win: (n) => `${n}, tu ai fost cel mai cuminte! Toate cadourile sunt ale tale! 🎁`,
  tie: () => "Egalitate… vă împart cadourile frățește.",
};

function Gift({ c = "#c8202f", r = "#ffd34d", s = 26 }) {
  return (
    <svg width={s} height={s} viewBox="0 0 40 40" aria-hidden="true" style={{ display: "block", filter: "drop-shadow(0 3px 3px rgba(0,0,0,.45))" }}>
      <rect x="4" y="15" width="32" height="22" rx="3" fill={c} /><rect x="2" y="10" width="36" height="8" rx="2.5" fill={c} style={{ filter: "brightness(1.15)" }} />
      <rect x="17" y="10" width="6" height="27" fill={r} /><path d="M20 10 C13 1 5 5 12 10 Z M20 10 C27 1 35 5 28 10 Z" fill={r} /><circle cx="20" cy="10" r="2.6" fill={r} />
    </svg>
  );
}
function Nuia({ s = 34 }) {
  return (
    <svg width={s} height={s} viewBox="0 0 40 40" aria-hidden="true" style={{ display: "block", filter: "drop-shadow(0 3px 3px rgba(0,0,0,.45))" }}>
      {[-14, -7, 0, 7, 14].map((a, i) => <path key={i} d={`M20 38 L${20 + a * 0.9} 3`} stroke={i % 2 ? "#7a4a22" : "#5c3415"} strokeWidth="2.2" strokeLinecap="round" transform={`rotate(${a * 0.2} 20 38)`} />)}
      <path d="M12 9 l-4 -3 M27 7 l4 -3 M16 16 l-4 -1" stroke="#5c3415" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="14" y="24" width="12" height="5" rx="2" fill="#d0202e" /><path d="M20 29 l-5 7 M20 29 l5 7" stroke="#d0202e" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
const GIFT_COLS = [["#c8202f", "#ffd34d"], ["#1f7a46", "#ffffff"], ["#2a5bd7", "#ffd34d"], ["#f0f0f0", "#c8202f"], ["#7b2fbf", "#ffd34d"], ["#e0782a", "#ffffff"]];

function Tree() {
  const lights = Array.from({ length: 34 }, (_, i) => { const t = i / 34; const y = 40 + t * 190; const w = 18 + t * 92; return { x: 130 + Math.sin(i * 2.3) * w * 0.8, y, c: ["#ff4d4d", "#ffd34d", "#5cf08a", "#6fb6ff", "#ff8be0"][i % 5], d: (i % 7) * 0.31 }; });
  const balls = [[104, 120, "#d0202e"], [158, 150, "#e8b54a"], [118, 190, "#2a5bd7"], [175, 205, "#d0202e"], [82, 222, "#e8b54a"], [136, 88, "#c9d6e8"], [150, 236, "#7b2fbf"]];
  return (
    <svg viewBox="0 0 260 290" style={{ width: "100%", height: "100%", overflow: "visible" }} aria-hidden="true">
      <defs>
        <linearGradient id="sbPine" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#2f8a52" /><stop offset=".55" stopColor="#17542f" /><stop offset="1" stopColor="#0c3a20" /></linearGradient>
        <radialGradient id="sbStar"><stop offset="0" stopColor="#fff6c8" /><stop offset=".6" stopColor="#ffd34d" /><stop offset="1" stopColor="#e09a1a" /></radialGradient>
        <radialGradient id="sbGlow"><stop offset="0" stopColor="rgba(255,214,120,.55)" /><stop offset="1" stopColor="rgba(255,214,120,0)" /></radialGradient>
        {balls.map(([, , c], i) => <radialGradient key={i} id={`sbB${i}`} cx=".35" cy=".3" r=".75"><stop offset="0" stopColor="#ffffff" stopOpacity=".95" /><stop offset=".25" stopColor={c} /><stop offset="1" stopColor="#1a0a0a" /></radialGradient>)}
      </defs>
      <ellipse cx="130" cy="150" rx="135" ry="150" fill="url(#sbGlow)" />
      <rect x="118" y="244" width="24" height="34" rx="3" fill="#5c3415" />
      {[[130, 18, 52, 96], [130, 62, 82, 160], [130, 112, 112, 228], [130, 165, 132, 262]].map(([cx, top, half, bot], i) => (
        <path key={i} d={`M${cx} ${top} Q ${cx - half * 0.35} ${(top + bot) / 2} ${cx - half} ${bot} Q ${cx} ${bot + 14} ${cx + half} ${bot} Q ${cx + half * 0.35} ${(top + bot) / 2} ${cx} ${top} Z`} fill="url(#sbPine)" stroke="#0b311b" strokeWidth="1.5" />
      ))}
      {[[60, 120, 200, 104], [44, 186, 214, 168], [36, 246, 226, 230]].map(([x1, y1, x2, y2], i) => <path key={i} d={`M${x1} ${y1} Q 130 ${y1 + 22} ${x2} ${y2}`} stroke="#e8c766" strokeWidth="2.2" fill="none" strokeDasharray="1 4" strokeLinecap="round" opacity=".9" />)}
      {balls.map(([x, y], i) => <g key={i}><line x1={x} y1={y - 12} x2={x} y2={y - 7} stroke="#c9a24a" strokeWidth="1.4" /><circle cx={x} cy={y} r="8" fill={`url(#sbB${i})`} /></g>)}
      {lights.map((l, i) => <circle key={i} cx={l.x} cy={l.y} r="2.6" fill={l.c} className="sb-twinkle" style={{ animationDelay: `${l.d}s`, filter: `drop-shadow(0 0 4px ${l.c})` }} />)}
      <g className="sb-star" style={{ transformOrigin: "130px 16px" }}><path d="M130 -6 L136 10 L153 10 L139 20 L144 36 L130 26 L116 36 L121 20 L107 10 L124 10 Z" fill="url(#sbStar)" stroke="#b8862f" strokeWidth="1" style={{ filter: "drop-shadow(0 0 10px rgba(255,214,90,.9))" }} /></g>
    </svg>
  );
}

function Player({ side, avatarId, name, pose, team, raw, gifts, nuiele, flash }) {
  const [failed, setFailed] = useState(false);
  const src = figSrc(avatarId, pose);
  const left = side === "me";
  return (
    <div style={{ position: "absolute", bottom: 0, [left ? "left" : "right"]: -4, width: "39%", display: "flex", flexDirection: "column", alignItems: "center", zIndex: 3 }}>
      <div style={{ position: "relative", height: 214, display: "flex", alignItems: "flex-end", justifyContent: "center", width: "100%" }} className={flash ? "sb-hop" : ""}>
        {src && !failed
          ? <img key={src} src={src} alt={name} onError={() => setFailed(true)} draggable={false} className="sb-pose" style={{ height: "100%", width: "auto", maxWidth: "none", transform: left ? "none" : "scaleX(-1)", filter: "drop-shadow(0 12px 14px rgba(0,0,0,.6))" }} />
          : <div style={{ marginBottom: 20 }}><PlayerAvatar avatarId={avatarId} nickname={name} size={92} /></div>}
        {/* grămada de lângă picioare: cadouri + nuiele */}
        <div style={{ position: "absolute", bottom: -2, [left ? "right" : "left"]: -6, display: "flex", flexDirection: left ? "row-reverse" : "row", alignItems: "flex-end", gap: 1, maxWidth: 110, flexWrap: "wrap-reverse", justifyContent: left ? "flex-end" : "flex-start" }}>
          {Array.from({ length: Math.min(gifts, 6) }).map((_, i) => <span key={`g${i}`} className="sb-land"><Gift c={GIFT_COLS[i % 6][0]} r={GIFT_COLS[i % 6][1]} s={22 + (i % 2) * 4} /></span>)}
          {Array.from({ length: Math.min(nuiele, 3) }).map((_, i) => <span key={`n${i}`} className="sb-land"><Nuia s={30} /></span>)}
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 5, marginTop: 4 }}>
        <img src={mascotUrl(team.id)} alt="" width={16} height={16} style={{ borderRadius: "50%", boxShadow: `0 0 0 1.5px ${team.text}` }} />
        <span style={{ fontSize: 12.5, fontWeight: 900, color: "#F6EFE2", maxWidth: 110, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</span>
      </div>
      <div key={raw} className="sb-num" style={{ fontFamily: "'Mountains of Christmas', 'Oswald', Impact, sans-serif", fontWeight: 700, fontSize: 30, lineHeight: 1, color: team.text, textShadow: `0 0 16px ${team.glow}` }}>{raw}</div>
      <div style={{ fontSize: 9.5, color: "rgba(246,239,226,.6)", marginTop: 1 }}>🎁 {gifts} · 🌿 {nuiele}</div>
    </div>
  );
}

export default function SubBrad({ me, oppUid, nameOf, avatarOf, series, final, reversalKey, TM, TO, soundOn }) {
  const last = series[series.length - 1] || { rawA: 0, rawB: 0 };
  const counts = (k) => { let g = 0, n = 0; for (let i = 1; i < series.length; i++) { const d = series[i][k] - series[i - 1][k]; if (d > 0) g++; else n++; } return [g, n]; };
  const [gA, nA] = counts("rawA"); const [gB, nB] = counts("rawB");
  const a = last.rawA, b = last.rawB;
  const lead = !oppUid ? null : a > b ? "me" : b > a ? "opp" : "tie";
  const [line, setLine] = useState(LINE.start());
  const [flights, setFlights] = useState([]);
  const [hop, setHop] = useState({});
  const [rev, setRev] = useState(0);
  const prevLen = useRef(series.length);
  const fid = useRef(0);

  // un meci nou validat → Moș împarte
  useEffect(() => {
    const L = series.length;
    if (L > prevLen.current && L > 1) {
      const p = series[L - 2], c = series[L - 1];
      const dA = c.rawA - p.rawA, dB = c.rawB - p.rawB;
      const fl = [{ id: ++fid.current, to: "me", kind: dA > 0 ? "gift" : "nuia" }];
      if (oppUid) fl.push({ id: ++fid.current, to: "opp", kind: dB > 0 ? "gift" : "nuia", delay: 0.35 });
      setFlights(fl);
      setLine(!oppUid ? (dA > 0 ? LINE.gift(nameOf(me)) : LINE.nuia(nameOf(me))) : dA > 0 && dB > 0 ? LINE.both() : dA <= 0 && dB <= 0 ? LINE.none() : dA > 0 ? `${LINE.gift(nameOf(me))} ${LINE.nuia(nameOf(oppUid))}` : `${LINE.gift(nameOf(oppUid))} ${LINE.nuia(nameOf(me))}`);
      playSnd(dA > 0 || dB > 0 ? "sfx_trimis" : "sfx_stampila_obraznic", soundOn, 0.7);
      setHop({ me: dA > 0, opp: dB > 0 });
      const t = setTimeout(() => { setFlights([]); setHop({}); }, 1400);
      prevLen.current = L;
      return () => clearTimeout(t);
    }
    prevLen.current = L;
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [series.length]);
  useEffect(() => { if (!reversalKey) return undefined; setRev(reversalKey); setLine(LINE.rev()); const t = setTimeout(() => setRev(0), 2800); return () => clearTimeout(t); }, [reversalKey]);
  useEffect(() => { if (final && oppUid) setLine(lead === "tie" ? LINE.tie() : LINE.win(nameOf(lead === "me" ? me : oppUid))); /* eslint-disable-next-line */ }, [final]);

  const poseOf = (side) => (lead === null || lead === "tie" ? "neutru" : lead === side ? "victorie" : "infrangere");
  const base = S4_BASE();
  return (
    <div style={st.scene}>
      <style>{CSS}</style>
      <div style={st.window}><div style={st.moon} /><div style={st.snowSill} /></div>
      <div style={st.garland}>{Array.from({ length: 22 }).map((_, i) => <i key={i} className="sb-twinkle" style={{ ...st.bulb, left: `${i * 4.6 + 1}%`, top: 4 + Math.sin(i * 0.9) * 5, background: ["#ff4d4d", "#ffd34d", "#5cf08a", "#6fb6ff"][i % 4], animationDelay: `${(i % 5) * 0.4}s` }} />)}</div>
      <div style={st.floor} />
      <div style={st.tree}><Tree /></div>
      {/* sacul lui Moș, sub brad */}
      <div style={st.sack}>
        <svg width="70" height="64" viewBox="0 0 70 64" aria-hidden="true"><path d="M10 60 C2 40 10 22 24 18 L46 18 C60 22 68 40 60 60 Z" fill="#9a6a3a" stroke="#5c3a18" strokeWidth="2" /><path d="M22 18 Q35 10 48 18" stroke="#d0202e" strokeWidth="4" fill="none" /><rect x="28" y="4" width="16" height="14" rx="2" fill="#2a5bd7" /><rect x="34" y="4" width="4" height="14" fill="#ffd34d" /></svg>
      </div>

      <Player side="me" avatarId={avatarOf(me)} name={nameOf(me)} pose={poseOf("me")} team={TM} raw={a} gifts={gA} nuiele={nA} flash={hop.me} />
      {oppUid && <Player side="opp" avatarId={avatarOf(oppUid)} name={nameOf(oppUid)} pose={poseOf("opp")} team={TO} raw={b} gifts={gB} nuiele={nB} flash={hop.opp} />}

      {/* ce zboară din sac */}
      {flights.map((f) => <span key={f.id} className={`sb-fly-${f.to}`} style={{ ...st.flyer, animationDelay: `${f.delay || 0}s` }}>{f.kind === "gift" ? <Gift s={30} /> : <Nuia s={36} />}</span>)}

      {/* Moș vorbește */}
      <div key={line} className="sb-bubble" style={st.mos}>
        <img src={`${base}s4/mascota_santa.webp`} alt="Moș" style={st.mosImg} />
        <div style={st.mosText}>{line}</div>
      </div>
      {rev > 0 && <div key={rev} style={st.revWrap}><div className="sb-flash" style={st.flash} /><div className="sb-rev" style={st.revText}>RĂSTURNARE!</div></div>}
    </div>
  );
}

const CSS = `
@keyframes sbTw{0%,100%{opacity:1}50%{opacity:.35}}
@keyframes sbStar{0%,100%{transform:scale(1) rotate(0)}50%{transform:scale(1.08) rotate(6deg)}}
@keyframes sbPose{0%{transform:translateY(14px) scale(.95);opacity:.25}100%{transform:none;opacity:1}}
@keyframes sbHop{0%,100%{transform:translateY(0)}30%{transform:translateY(-14px)}60%{transform:translateY(0)}80%{transform:translateY(-5px)}}
@keyframes sbLand{0%{transform:translateY(-30px) scale(.5);opacity:0}70%{transform:translateY(2px) scale(1.08);opacity:1}100%{transform:none}}
@keyframes sbNum{0%{transform:scale(1.5);filter:brightness(2)}100%{transform:none}}
@keyframes sbFlyMe{0%{left:50%;bottom:52px;transform:scale(.4) rotate(0)}50%{left:33%;bottom:210px;transform:scale(1.1) rotate(-200deg)}100%{left:21%;bottom:22px;transform:scale(.9) rotate(-360deg);opacity:1}}
@keyframes sbFlyOpp{0%{left:50%;bottom:52px;transform:scale(.4) rotate(0)}50%{left:67%;bottom:210px;transform:scale(1.1) rotate(200deg)}100%{left:79%;bottom:22px;transform:scale(.9) rotate(360deg);opacity:1}}
@keyframes sbBubble{0%{opacity:0;transform:translate(-50%,-8px) scale(.85)}12%{opacity:1;transform:translate(-50%,0) scale(1)}100%{opacity:1;transform:translate(-50%,0)}}
@keyframes sbFlash{0%{opacity:0}8%{opacity:.95}30%{opacity:.15}45%{opacity:.7}100%{opacity:0}}
@keyframes sbRev{0%{transform:scale(3) rotate(-8deg);opacity:0}18%{transform:scale(.9) rotate(-3deg);opacity:1}30%{transform:scale(1.05)}85%{opacity:1}100%{transform:scale(1.1);opacity:0}}
.sb-twinkle{animation:sbTw 1.6s ease-in-out infinite}
.sb-star{animation:sbStar 3s ease-in-out infinite}
.sb-pose{animation:sbPose .5s cubic-bezier(.2,.9,.3,1)}
.sb-hop{animation:sbHop .9s ease-out .9s}
.sb-land{animation:sbLand .5s cubic-bezier(.2,.9,.3,1.2) both}
.sb-num{display:inline-block;animation:sbNum .6s ease-out}
.sb-fly-me{animation:sbFlyMe 1.1s cubic-bezier(.3,.1,.5,1) both}
.sb-fly-opp{animation:sbFlyOpp 1.1s cubic-bezier(.3,.1,.5,1) both}
.sb-bubble{animation:sbBubble .45s ease-out both}
.sb-flash{animation:sbFlash 1.2s ease-out both}
.sb-rev{animation:sbRev 2.7s cubic-bezier(.2,.9,.3,1) both}
`;
const st = {
  scene: { position: "relative", height: 430, borderRadius: 18, overflow: "hidden", marginTop: 8, background: "linear-gradient(180deg, #1a1030 0%, #2a1426 55%, #3a1a1a 100%)", border: "1px solid rgba(233,196,106,.25)" },
  window: { position: "absolute", left: 14, top: 58, width: 74, height: 96, borderRadius: "37px 37px 6px 6px", background: "linear-gradient(180deg, #0a1640, #3a5cae)", border: "4px solid #6b4426", boxShadow: "inset 0 0 18px rgba(0,0,0,.5)", overflow: "hidden" },
  moon: { position: "absolute", right: 12, top: 14, width: 18, height: 18, borderRadius: "50%", background: "#fff6dc", boxShadow: "0 0 14px rgba(255,246,220,.9)" },
  snowSill: { position: "absolute", left: 0, right: 0, bottom: 0, height: 16, background: "#eef3ff", borderRadius: "50% 50% 0 0" },
  garland: { position: "absolute", left: 0, right: 0, top: 0, height: 20 },
  bulb: { position: "absolute", width: 7, height: 9, borderRadius: "50% 50% 45% 45%", boxShadow: "0 0 8px currentColor" },
  floor: { position: "absolute", left: 0, right: 0, bottom: 0, height: 96, background: "repeating-linear-gradient(90deg, #4a2a16 0 46px, #3f2312 46px 48px), linear-gradient(180deg, #4a2a16, #2c170b)", boxShadow: "inset 0 18px 30px rgba(0,0,0,.45)" },
  tree: { position: "absolute", left: "50%", bottom: 64, width: 210, height: 236, marginLeft: -105, zIndex: 1 },
  sack: { position: "absolute", left: "50%", marginLeft: -35, bottom: 36, zIndex: 2 },
  pile: { position: "absolute", bottom: 40, display: "flex", alignItems: "flex-end", gap: 2, zIndex: 2 },
  flyer: { position: "absolute", zIndex: 6, marginLeft: -15, pointerEvents: "none" },
  mos: { position: "absolute", left: "50%", top: 24, transform: "translateX(-50%)", width: "86%", display: "flex", alignItems: "center", gap: 8, zIndex: 7, background: "rgba(255,248,234,.96)", color: "#5a0d10", borderRadius: 16, padding: "6px 10px 6px 6px", boxShadow: "0 8px 22px rgba(0,0,0,.45)", border: "2px solid #b3121f" },
  mosImg: { width: 40, height: 40, borderRadius: "50%", flexShrink: 0, boxShadow: "0 0 0 2px #e8b54a" },
  mosText: { fontSize: 13, fontWeight: 800, lineHeight: 1.3 },
  revWrap: { position: "absolute", inset: 0, zIndex: 9, display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none" },
  flash: { position: "absolute", inset: 0, background: "radial-gradient(circle, rgba(255,250,220,.95), rgba(255,220,150,.35) 45%, rgba(0,0,0,0) 75%)" },
  revText: { position: "relative", fontFamily: "'Mountains of Christmas', 'Oswald', Impact, sans-serif", fontWeight: 700, fontSize: 44, color: "#ffd34d", textShadow: "0 0 24px rgba(255,200,80,.8), 0 4px 0 #1a0505" },
};
