import { useEffect } from "react";
import "@fontsource/mountains-of-christmas/700.css";
import { useSeasonCast, S4CFG } from "./SeasonIdentity";
import { playLoop, unlockAudio, useXmasSound } from "./xmasAudio";
import SubBrad from "./SubBrad";

// ══════════════════════════════════════════════════════════════════
// 🎄 Partea LIVE din „Cuminte sau Obraznic?” (Sezonul 4): scena „Sub bradul lui Moș”
// (SubBrad.jsx), bara de forțe, graficul bursei și punctajul (bază max 150 + bonus duel).
// Aceleași cifre ca Bursa clasică — doar prezentarea e de Crăciun.
// Muzica live: muz_bursa (piesa aleasă de Lu).
// ══════════════════════════════════════════════════════════════════
const XF = "'Mountains of Christmas', 'Oswald', Impact, sans-serif";
const teamOf = (cast, uid) => (cast?.[uid]?.team === "grinch" ? "grinch" : cast?.[uid]?.team === "santa" ? "santa" : null);
// graficul bursei: liniile celor două tabere, globuri de brad la fiecare validare
function Chart({ series, totalSteps, cMe, cOpp, hasOpp, cap }) {
  const W = 340, H = 170, pl = 28, pr = 14, pt = 14, pb = 22;
  const maxV = Math.max(cap, ...series.map((p) => Math.max(p.rawA, p.rawB)));
  const yMax = Math.min(320, Math.ceil((maxV + 1) / 75) * 75);
  const x = (i) => pl + (totalSteps <= 1 ? 0 : (i / (totalSteps - 1)) * (W - pl - pr));
  const y = (v) => pt + (1 - v / yMax) * (H - pt - pb);
  const path = (k) => series.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p[k]).toFixed(1)}`).join(" ");
  const last = series.length - 1;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block" }}>
      <defs>
        <linearGradient id="bxxA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={cMe} stopOpacity=".35" /><stop offset="1" stopColor={cMe} stopOpacity="0" /></linearGradient>
        <filter id="bxxG"><feGaussianBlur stdDeviation="2.4" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        <pattern id="bxxCane" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="10" height="10" fill="#fff" /><rect width="5" height="10" fill="#d0202e" /></pattern>
      </defs>
      {Array.from({ length: yMax / 75 + 1 }).map((_, k) => <g key={k}><line x1={pl} x2={W - pr} y1={y(k * 75)} y2={y(k * 75)} stroke="rgba(233,196,106,.12)" /><text x={pl - 5} y={y(k * 75) + 3} fill="rgba(246,239,226,.4)" fontSize="8.5" textAnchor="end">{k * 75}</text></g>)}
      <rect x={pl} y={y(cap) - 1.5} width={W - pl - pr} height="3" fill="url(#bxxCane)" opacity=".75" rx="1.5" />
      <text x={W - pr} y={y(cap) - 5} fill="rgba(246,239,226,.55)" fontSize="8" textAnchor="end">plafon {cap}</text>
      {Array.from({ length: totalSteps }).map((_, i) => <text key={i} x={x(i)} y={H - 6} fill={i <= last ? "rgba(246,239,226,.6)" : "rgba(246,239,226,.25)"} fontSize="8.5" textAnchor="middle">{i ? `#${i}` : "start"}</text>)}
      {series.length > 1 && <path key={`a${last}`} className="bxx-fade" d={`${path("rawA")} L${x(last)},${y(0)} L${x(0)},${y(0)} Z`} fill="url(#bxxA)" />}
      {hasOpp && <path key={`o${last}`} className="bxx-draw" pathLength="1000" d={path("rawB")} fill="none" stroke={cOpp} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" filter="url(#bxxG)" />}
      <path key={`m${last}`} className="bxx-draw" pathLength="1000" d={path("rawA")} fill="none" stroke={cMe} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" filter="url(#bxxG)" />
      {series.map((p, i) => <g key={i}>
        {hasOpp && <circle cx={x(i)} cy={y(p.rawB)} r={i === last ? 5.5 : 3.6} fill={cOpp} stroke="#fff" strokeWidth="1" className={i === last ? "bxx-pulse" : ""} />}
        <circle cx={x(i)} cy={y(p.rawA)} r={i === last ? 6 : 4} fill={cMe} stroke="#fff" strokeWidth="1.2" className={i === last ? "bxx-pulse" : ""} />
        <circle cx={x(i) - 1.3} cy={y(p.rawA) - 1.4} r="1.2" fill="#fff" opacity=".8" />
      </g>)}
    </svg>
  );
}

export default function BursaXmasDuel({ me, oppUid, nameOf, avatarOf, mine, opp, series, totalSteps, cap = 150, final, reversalKey, isBye, cast: castProp }) {
  const { cast: castLive } = useSeasonCast(); const cast = castProp || castLive;
  const myT = teamOf(cast, me) || "santa";
  const oppT = teamOf(cast, oppUid) || (myT === "santa" ? "grinch" : "santa");
  const TM = S4CFG.teams[myT], TO = S4CFG.teams[oppT];
  const a = mine?.raw || 0, b = opp?.raw || 0;
  const share = a + b > 0 ? a / (a + b) : 0.5;

  const sound = useXmasSound();
  useEffect(() => { if (!sound.on) return undefined; const m = playLoop("muz_bursa", 0.4); return () => m.stop(500); }, [sound.on]); // muzica live (piesa aleasă de Lu)


  return (
    <div onPointerDown={unlockAudio} style={{ ...st.wrap, background: `radial-gradient(90% 70% at 0% 30%, ${TM.c1}55, transparent 60%), radial-gradient(90% 70% at 100% 30%, ${TO.c1}55, transparent 60%), linear-gradient(180deg, #0b1024 0%, #090d1c 60%, #060914 100%)` }}>
      <style>{CSS}</style>
      <div aria-hidden="true" style={st.flakes}>{FLAKES.map((f, i) => <span key={i} style={{ position: "absolute", top: -10, left: `${f.left}%`, width: f.s, height: f.s, borderRadius: "50%", background: "rgba(255,255,255,.75)", animation: `bxFall ${f.d}s linear ${f.del}s infinite` }} />)}</div>
      <button type="button" onClick={sound.toggle} aria-label="Sunet" style={st.soundBtn}>{sound.on ? "🔊" : "🔇"}</button>
      <div style={st.kicker}>🎄 SUB BRADUL LUI MOȘ</div>
      <div style={st.sub}>🎁 cadou dacă iei puncte · 🌿 nuia dacă nu</div>

      <SubBrad me={me} oppUid={oppUid} nameOf={nameOf} avatarOf={avatarOf} series={series} final={final} reversalKey={reversalKey} TM={{ ...TM, id: myT }} TO={{ ...TO, id: oppT }} soundOn={sound.on} />
      {!oppUid && <div style={{ textAlign: "center", color: "rgba(246,239,226,.7)", fontSize: 12.5, marginTop: 8 }}>{isBye ? "Fără adversar etapa asta — primești +25 dacă ai trimis lista." : "Adversar necunoscut"}</div>}

      {oppUid && (
        <div style={st.barWrap}>
          <div style={{ ...st.bar, width: `${(share * 100).toFixed(1)}%`, background: `linear-gradient(90deg, ${TM.c1}, ${TM.c2})`, boxShadow: `0 0 14px ${TM.glow}` }} />
          <div style={{ ...st.bar, width: `${((1 - share) * 100).toFixed(1)}%`, background: `linear-gradient(90deg, ${TO.c2}, ${TO.c1})`, boxShadow: `0 0 14px ${TO.glow}` }} />
          <div style={{ ...st.knot, left: `calc(${(share * 100).toFixed(1)}% - 7px)` }} />
        </div>
      )}

      <div style={st.board}>
        <div style={st.boardHead}><span>Graficul bursei</span><span style={{ opacity: 0.6 }}>scor brut după fiecare meci validat</span></div>
        <Chart series={series} totalSteps={Math.max(totalSteps, 2)} cMe={TM.text} cOpp={TO.text} hasOpp={!!oppUid} cap={cap} />
      </div>

      <div style={st.scores}>
        {[[mine, TM, nameOf(me)], ...(oppUid ? [[opp, TO, nameOf(oppUid)]] : [])].map(([r, T, n], i) => (
          <div key={i} style={{ ...st.scoreCol, borderColor: `${T.text}55` }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: T.text, marginBottom: 2 }}>{n}</div>
            <div style={st.row}><span>Bază (max 150)</span><b>{r?.participated ? r.base : 0}</b></div>
            <div style={st.row}><span>Bonus duel</span><b>{r?.participated ? r.duelBonus : 0}</b></div>
            <div style={{ ...st.row, borderTop: "1px solid rgba(255,255,255,.1)", paddingTop: 4 }}><span>Total</span><b style={{ fontFamily: XF, fontSize: 20, color: T.text }}>{r?.total || 0}</b></div>
          </div>
        ))}
      </div>
      <div style={st.foot}>{final ? "Punctaj definitiv — etapa s-a încheiat." : "Provizoriu până la finalul etapei."}</div>
    </div>
  );
}

const FLAKES = Array.from({ length: 18 }, (_, i) => ({ left: (i * 37 + 11) % 100, d: 7 + (i % 5) * 1.6, del: -((i * 1.3) % 9), s: 2 + (i % 3) }));
const CSS = `
@keyframes bxLeft{0%{opacity:0;transform:translateX(-40px)}100%{opacity:1;transform:none}}
@keyframes bxRight{0%{opacity:0;transform:translateX(40px)}100%{opacity:1;transform:none}}
@keyframes bxBreath{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
@keyframes bxLead{0%,100%{opacity:.55}50%{opacity:1}}
@keyframes bxFall{0%{transform:translate3d(0,-20px,0)}100%{transform:translate3d(18px,760px,0)}}
@keyframes bxxDraw{from{stroke-dashoffset:1000}to{stroke-dashoffset:0}}
@keyframes bxxFade{from{opacity:0}to{opacity:1}}
@keyframes bxxPulse{0%,100%{opacity:1}50%{opacity:.55}}
@keyframes bxxNum{0%{transform:scale(1.5);filter:brightness(2)}100%{transform:none}}
@keyframes bxxPose{0%{transform:translateY(14px) scale(.94);opacity:.2}100%{transform:none;opacity:1}}
@keyframes bxxFlash{0%{opacity:0}8%{opacity:.95}30%{opacity:.15}45%{opacity:.7}100%{opacity:0}}
@keyframes bxxRev{0%{transform:scale(3) rotate(-8deg);opacity:0}18%{transform:scale(.9) rotate(-3deg);opacity:1}30%{transform:scale(1.05)}85%{opacity:1}100%{transform:scale(1.1);opacity:0}}
.bxx-draw{stroke-dasharray:1000;animation:bxxDraw 1s ease-out both}
.bxx-fade{animation:bxxFade .8s ease-out both}
.bxx-pulse{animation:bxxPulse 1.4s ease-in-out infinite}
.bxx-num{display:inline-block;animation:bxxNum .6s ease-out}
.bxx-pose{animation:bxxPose .5s cubic-bezier(.2,.9,.3,1)}
.bxx-flash{animation:bxxFlash 1.2s ease-out both}
.bxx-rev{animation:bxxRev 3.1s cubic-bezier(.2,.9,.3,1) both}
`;
const st = {
  wrap: { position: "relative", overflow: "hidden", borderRadius: 22, padding: "16px 10px 14px", marginBottom: 12, border: "1px solid rgba(233,196,106,.35)", boxShadow: "0 24px 60px -26px rgba(0,0,0,.9), inset 0 1px 0 rgba(255,255,255,.05)", color: "#F6EFE2" },
  flakes: { position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none" },
  soundBtn: { position: "absolute", right: 10, top: 10, zIndex: 7, width: 36, height: 36, borderRadius: 999, background: "rgba(8,8,22,.7)", border: "1px solid rgba(233,196,106,.35)", color: "#F6EFE2", fontSize: 16, cursor: "pointer" },
  kicker: { textAlign: "center", fontSize: 13, fontWeight: 900, letterSpacing: "0.16em", color: "#E9C46A", textShadow: "0 0 14px rgba(233,196,106,.45)" },
  sub: { textAlign: "center", fontSize: 11, color: "rgba(246,239,226,.6)", marginTop: 2 },
  arena: { position: "relative", display: "flex", alignItems: "stretch", gap: 4, marginTop: 6 },
  vsCol: { display: "flex", alignItems: "center", paddingTop: 70 },
  vs: { width: 40, height: 40, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 900, color: "#1a1206", background: "radial-gradient(circle at 35% 30%, #fff1bd, #E3B04B 60%, #9a6a1c)", boxShadow: "0 0 0 2px rgba(255,241,189,.5), 0 0 26px rgba(233,196,106,.7)", alignSelf: "flex-start" },
  barWrap: { position: "relative", display: "flex", height: 8, borderRadius: 999, background: "rgba(255,255,255,.06)", margin: "14px 6px 0" },
  bar: { height: "100%", transition: "width .9s cubic-bezier(.2,.8,.2,1)" },
  knot: { position: "absolute", top: -3, width: 14, height: 14, borderRadius: "50%", background: "#fff4d0", boxShadow: "0 0 12px rgba(255,240,190,.9)", transition: "left .9s cubic-bezier(.2,.8,.2,1)" },
  board: { marginTop: 14, padding: "10px 8px 6px", borderRadius: 14, background: "linear-gradient(180deg, rgba(5,8,20,.85), rgba(10,14,30,.85))", border: "1px solid rgba(233,196,106,.22)", boxShadow: "inset 0 0 24px rgba(0,0,0,.6)" },
  boardHead: { display: "flex", justifyContent: "space-between", fontSize: 10.5, fontWeight: 800, letterSpacing: "0.06em", color: "#E9C46A", marginBottom: 4 },
  scores: { display: "flex", gap: 8, marginTop: 10 },
  scoreCol: { flex: 1, border: "1px solid", borderRadius: 12, padding: "7px 9px", background: "rgba(0,0,0,.25)" },
  row: { display: "flex", justifyContent: "space-between", alignItems: "baseline", fontSize: 11.5, color: "rgba(246,239,226,.75)", padding: "1px 0" },
  foot: { textAlign: "center", fontSize: 10.5, color: "rgba(246,239,226,.4)", marginTop: 8 },
  revWrap: { position: "absolute", inset: -6, zIndex: 8, display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none" },
  flash: { position: "absolute", inset: 0, background: "radial-gradient(circle, rgba(255,250,220,.95), rgba(255,220,150,.35) 45%, rgba(0,0,0,0) 75%)" },
  revText: { position: "relative", fontFamily: XF, fontWeight: 700, fontSize: 40, lineHeight: 0.95, textAlign: "center", letterSpacing: 1 },
};
