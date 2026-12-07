import { useEffect, useRef, useState } from "react";
import PlayerAvatar from "./PlayerAvatar";
import { getAvatarUrl } from "../assets/avatars";
import { teamScore, teamScoreDisplay } from "../services/scoringEngine";
import { characterById } from "../services/seasonCast";
import { useSeasonCast, S4CFG, mascotUrl } from "./SeasonIdentity";
import { playSnd, playLoop, useXmasSound, unlockAudio } from "./xmasAudio";

// ══════════════════════════════════════════════════════════════════
// ⚔️ PERECHILE DE CRĂCIUN — Duel de Echipe (2v2) în haina Sezonului 4.
//   ACEEAȘI regulă și ACELAȘI scor ca Duelul de Echipe (media punctelor
//   membrilor, aceeași funcție teamScore). Doar grafica: personajele în
//   picioare, în culorile taberelor; la final, pozele de victorie/înfrângere.
// ══════════════════════════════════════════════════════════════════

// Codul jucătorului = numele fișierului avatarului de sezon (ex. /avatars/s4/ghioca.webp → „ghioca”).
function codeOf(avatarId) {
  const url = getAvatarUrl(avatarId) || "";
  const m = /\/avatars\/s4\/([^/?#]+)\.[a-z0-9]+$/i.exec(decodeURIComponent(url));
  return m ? m[1] : null;
}
const teamOf = (cast, uid) => (cast?.[uid]?.team === "grinch" ? "grinch" : cast?.[uid]?.team === "santa" ? "santa" : null);

const KEYF = `
@keyframes pxIn{0%{opacity:0;transform:translateY(16px) scale(.96)}100%{opacity:1;transform:none}}
@keyframes pxLeft{0%{opacity:0;transform:translateX(-40px)}100%{opacity:1;transform:none}}
@keyframes pxRight{0%{opacity:0;transform:translateX(40px)}100%{opacity:1;transform:none}}
@keyframes pxVs{0%{opacity:0;transform:scale(.3) rotate(-20deg)}60%{opacity:1;transform:scale(1.18)}100%{opacity:1;transform:none}}
@keyframes pxBreath{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
@keyframes pxLead{0%,100%{opacity:.55}50%{opacity:1}}
@keyframes pxShine{0%{transform:translateX(-120%) skewX(-20deg)}100%{transform:translateX(320%) skewX(-20deg)}}
@keyframes pxFall{0%{transform:translate3d(0,-20px,0)}100%{transform:translate3d(18px,460px,0)}}
@keyframes pxBallL{0%{left:24%;top:44%;transform:scale(.55) rotate(0)}50%{left:50%;top:14%;transform:scale(1.15) rotate(200deg)}100%{left:72%;top:38%;transform:scale(.95) rotate(400deg)}}
@keyframes pxBallR{0%{left:72%;top:44%;transform:scale(.55) rotate(0)}50%{left:46%;top:14%;transform:scale(1.15) rotate(-200deg)}100%{left:22%;top:38%;transform:scale(.95) rotate(-400deg)}}
@keyframes pxBallLc{0%{left:24%;top:44%;transform:scale(.55)}100%{left:45%;top:22%;transform:scale(1.05)}}
@keyframes pxBallRc{0%{left:72%;top:44%;transform:scale(.55)}100%{left:51%;top:22%;transform:scale(1.05)}}
@keyframes pxSplat{0%{transform:scale(.2);opacity:1}35%{transform:scale(1.15);opacity:1}100%{transform:scale(1.35);opacity:0}}
@keyframes pxBits{0%{transform:translate(0,0);opacity:1}100%{transform:translate(var(--dx),var(--dy));opacity:0}}
@keyframes pxHit{0%,100%{transform:translateX(0)}20%{transform:translateX(-7px) rotate(-2deg)}45%{transform:translateX(6px) rotate(1.5deg)}70%{transform:translateX(-3px)}}
@keyframes pxBubble{0%{opacity:0;transform:translate(-50%,8px) scale(.6)}15%{opacity:1;transform:translate(-50%,0) scale(1.05)}80%{opacity:1;transform:translate(-50%,-4px)}100%{opacity:0;transform:translate(-50%,-10px)}}
`;
// replicile celui lovit de bulgăre (amuzante, fără să jignească)
const OUCH = ["Au! Fix pe guler!", "Ăsta a fost personal.", "Nu se pune, eram cu spatele!", "Gheață în urechi. Mersi.", "Ok, acum e război.", "Mi-ai stricat freza!", "Raportez la Moș.", "Hai că doare mai tare clasamentul."];
const FLAKES = Array.from({ length: 18 }, (_, i) => ({ left: (i * 37 + 11) % 100, d: 7 + (i % 5) * 1.6, del: -((i * 1.3) % 9), s: 2 + (i % 3) }));

function Figure({ uid, profiles, pose, height, delay = 0, flip }) {
  const p = profiles[uid] || {};
  const code = codeOf(p.avatarId);
  const [failed, setFailed] = useState(false);
  const src = code ? `/s4/personaje/${code}_${pose}.webp` : null;
  return (
    <div style={{ height, display: "flex", alignItems: "flex-end", justifyContent: "center", animation: `pxBreath ${3.2 + delay}s ease-in-out ${delay}s infinite` }}>
      {src && !failed ? (
        <img src={src} alt={p.nickname || ""} onError={() => setFailed(true)} draggable={false}
          style={{ height: "100%", width: "auto", maxWidth: "none", objectFit: "contain", transform: flip ? "scaleX(-1)" : "none", filter: "drop-shadow(0 10px 14px rgba(0,0,0,.6))", userSelect: "none" }} />
      ) : (
        <div style={{ marginBottom: 10 }}><PlayerAvatar avatarId={p.avatarId} nickname={p.nickname} size={Math.round(height * 0.42)} /></div>
      )}
    </div>
  );
}

function Side({ members, team, profiles, cast, score, pose, leading, align, enter, hit }) {
  const T = S4CFG.teams[team] || S4CFG.teams.santa;
  const names = members.map((u) => profiles[u]?.nickname || "…");
  const chars = members.map((u) => characterById(S4CFG, cast?.[u]?.character)?.name).filter(Boolean);
  const H = 196;
  return (
    <div style={{ position: "relative", flex: 1, minWidth: 0, display: "flex", flexDirection: "column", alignItems: "center", animation: enter }}>
      {leading && <div style={{ position: "absolute", inset: "-6px -2px 0", borderRadius: 18, boxShadow: `0 0 34px -4px ${T.glow}`, border: `1px solid ${T.text}88`, animation: "pxLead 2s ease-in-out infinite", pointerEvents: "none" }} />}
      <div style={{ display: "flex", alignItems: "center", gap: 5, marginTop: 6, marginBottom: 2 }}>
        <img src={mascotUrl(team)} alt="" width={18} height={18} style={{ borderRadius: "50%", boxShadow: `0 0 0 1.5px ${T.text}` }} />
        <span style={{ fontSize: 9.5, fontWeight: 900, letterSpacing: "0.14em", color: T.text }}>{T.label}</span>
      </div>
      {/* scena: două personaje în picioare, pe un cerc de lumină */}
      <div style={{ position: "relative", width: "100%", height: H + 14, animation: hit ? "pxHit .45s ease" : "none" }}>
        <div style={{ position: "absolute", left: "8%", right: "8%", bottom: 2, height: 26, borderRadius: "50%", background: `radial-gradient(closest-side, ${T.glow}, transparent)` }} />
        <div style={{ position: "absolute", left: "2%", right: "2%", bottom: -6, height: 22, borderRadius: "50%", background: "radial-gradient(closest-side, rgba(235,242,255,.55), rgba(235,242,255,.12) 70%, transparent)", filter: "blur(1px)" }} />
        <div style={{ position: "absolute", left: align === "left" ? "-4%" : "18%", bottom: 8, width: "62%", zIndex: 1, opacity: 0.96 }}>
          <Figure uid={members[1]} profiles={profiles} pose={pose} height={H * 0.9} delay={0.6} />
        </div>
        <div style={{ position: "absolute", left: align === "left" ? "30%" : "-6%", bottom: 4, width: "70%", zIndex: 2 }}>
          <Figure uid={members[0]} profiles={profiles} pose={pose} height={H} />
        </div>
      </div>
      <div style={{ fontSize: 11.5, fontWeight: 800, color: "#F6EFE2", textAlign: "center", lineHeight: 1.25, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{names.join(" & ")}</div>
      {chars.length > 0 && <div style={{ fontSize: 9, fontWeight: 800, letterSpacing: "0.06em", color: T.text, textTransform: "uppercase", textAlign: "center", marginTop: 2, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{chars.join(" · ")}</div>}
      <div style={{ marginTop: 6, fontSize: 30, fontWeight: 900, lineHeight: 1, color: T.text, textShadow: `0 0 18px ${T.glow}` }}>{teamScoreDisplay(score)}<span style={{ fontSize: 13, opacity: 0.75 }}>p</span></div>
      <div style={{ fontSize: 8.5, fontWeight: 800, letterSpacing: "0.12em", color: "rgba(246,239,226,.45)", marginTop: 2 }}>MEDIA ECHIPEI</div>
      {leading && <div style={{ marginTop: 4, fontSize: 9, fontWeight: 900, letterSpacing: "0.1em", color: T.text }}>ÎN AVANTAJ</div>}
    </div>
  );
}

export default function TeamDuelXmas({ myTeam, opponentTeam, profiles, liveScores, resolved, myPoints, cast: castProp }) {
  const { cast: castLive } = useSeasonCast(); const cast = castProp || castLive;
  const myT = teamOf(cast, myTeam[0]) || "santa";
  const oppT = teamOf(cast, opponentTeam[0]) || (myT === "santa" ? "grinch" : "santa");
  const myScore = teamScore(myTeam, liveScores);
  const oppScore = teamScore(opponentTeam, liveScores);
  const leading = resolved ? null : myScore > oppScore ? "me" : myScore < oppScore ? "opp" : "tie";
  const won = resolved ? myPoints === 200 : null;
  const draw = resolved ? myPoints === 100 : false;
  const poseMe = resolved ? (draw ? "neutru" : won ? "victorie" : "infrangere") : "neutru";
  const poseOpp = resolved ? (draw ? "neutru" : won ? "infrangere" : "victorie") : "neutru";
  const total = Math.max(1, myScore + oppScore); const share = myScore + oppScore > 0 ? myScore / total : 0.5;
  const TM = S4CFG.teams[myT], TO = S4CFG.teams[oppT];
  const preview = leading === "me" ? 200 : leading === "opp" ? 0 : 100;

  // 🔊 muzica originală + bulgării
  const sound = useXmasSound(); const soundRef = useRef(sound.on); soundRef.current = sound.on;
  useEffect(() => { if (!sound.on) return undefined; const m = playLoop("perechi_muzica", 0.28); return () => m.stop(500); }, [sound.on]);
  // ❄️ BĂTAIA CU BULGĂRI (doar spectacol, nu schimbă nimic din punctaj):
  // cine conduce aruncă în ceilalți; la egalitate, bulgării se ciocnesc în aer;
  // la final, câștigătorii trimit o rafală.
  const [balls, setBalls] = useState([]); const [hitSide, setHitSide] = useState({ L: 0, R: 0 }); const [bubble, setBubble] = useState(null);
  const seq = useRef(0);
  useEffect(() => {
    let reduce = false; try { reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { /* fără preferință */ }
    if (reduce) return undefined;
    const timers = [];
    const throwOne = (from) => {
      const id = ++seq.current; const clash = from === "both";
      setBalls((b) => [...b, ...(clash ? [{ id, kind: "Lc" }, { id: id + 0.5, kind: "Rc" }] : [{ id, kind: from }])]);
      playSnd("bulgare_arunca", soundRef.current, 0.5);
      timers.push(setTimeout(() => {
        setBalls((b) => b.filter((x) => x.id !== id && x.id !== id + 0.5));
        playSnd("bulgare_splat", soundRef.current, 0.7);
        if (clash) { setBubble({ id, side: "M", text: "Poof! Egalitate." }); return; }
        const target = from === "L" ? "R" : "L";
        setHitSide((h) => ({ ...h, [target]: id }));
        setBubble({ id, side: target, text: OUCH[Math.floor(Math.random() * OUCH.length)] });
        timers.push(setTimeout(() => setHitSide((h) => ({ ...h, [target]: 0 })), 480));
      }, 780));
      timers.push(setTimeout(() => setBubble((bb) => (bb && bb.id === id ? null : bb)), 2600));
    };
    if (resolved) {
      if (draw) timers.push(setTimeout(() => throwOne("both"), 1300));
      else { const from = won ? "L" : "R"; [1300, 1750, 2200].forEach((ms) => timers.push(setTimeout(() => throwOne(from), ms))); }
    } else {
      const pick = () => (leading === "me" ? "L" : leading === "opp" ? "R" : "both");
      timers.push(setTimeout(() => throwOne(pick()), 2200));
      const iv = setInterval(() => throwOne(pick()), 7000); timers.push({ iv });
    }
    return () => timers.forEach((t) => (t && t.iv ? clearInterval(t.iv) : clearTimeout(t)));
  }, [resolved, leading, won, draw]);

  return (
    <div onPointerDown={unlockAudio} style={{ ...st.wrap, background: `radial-gradient(90% 70% at 0% 40%, ${TM.c1}55, transparent 60%), radial-gradient(90% 70% at 100% 40%, ${TO.c1}55, transparent 60%), linear-gradient(180deg, #0b1024 0%, #090d1c 60%, #060914 100%)` }}>
      <style>{KEYF}</style>
      <div style={st.shine} />
      <div aria-hidden="true" style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none" }}>
        {FLAKES.map((f, i) => <span key={i} style={{ position: "absolute", top: -10, left: `${f.left}%`, width: f.s, height: f.s, borderRadius: "50%", background: "rgba(255,255,255,.75)", boxShadow: "0 0 6px rgba(255,255,255,.6)", animation: `pxFall ${f.d}s linear ${f.del}s infinite` }} />)}
      </div>
      <button type="button" onClick={sound.toggle} aria-label="Sunet" style={st.soundBtn}>{sound.on ? "🔊" : "🔇"}</button>
      <div style={st.kicker}>⚔️ PERECHILE DE CRĂCIUN</div>
      <div style={st.sub}>2 contra 2 · contează media punctelor din etapă</div>

      <div style={st.arena}>
        <Side members={myTeam} team={myT} profiles={profiles} cast={cast} score={myScore} pose={poseMe} leading={leading === "me"} align="left" enter="pxLeft .7s cubic-bezier(.2,.9,.3,1) .15s both" hit={!!hitSide.L} />
        <div style={st.vsCol}>
          <div style={{ ...st.vs, animation: "pxVs .6s cubic-bezier(.2,1.5,.4,1) .45s both" }}>VS</div>
        </div>
        <Side members={opponentTeam} team={oppT} profiles={profiles} cast={cast} score={oppScore} pose={poseOpp} leading={leading === "opp"} align="right" enter="pxRight .7s cubic-bezier(.2,.9,.3,1) .3s both" hit={!!hitSide.R} />
        {/* bulgării în zbor + pleoscăitul */}
        {balls.map((b) => <span key={b.id} style={{ ...st.ball, animation: `pxBall${b.kind} ${b.kind.endsWith("c") ? ".78s ease-out" : ".78s cubic-bezier(.3,.1,.6,1)"} both` }} />)}
        {bubble && (
          <div key={bubble.id} style={{ position: "absolute", top: "30%", left: bubble.side === "L" ? "25%" : bubble.side === "R" ? "75%" : "50%", zIndex: 6, pointerEvents: "none" }}>
            <div style={st.splat}>{[...Array(9)].map((_, k) => <i key={k} style={{ ...st.bit, "--dx": `${Math.cos(k * 0.7) * 46}px`, "--dy": `${Math.sin(k * 0.7) * 34 - 6}px` }} />)}</div>
            <div style={st.bubble}>{bubble.text}</div>
          </div>
        )}
      </div>

      {/* frânghia de lumină: cât din total are fiecare echipă */}
      <div style={st.barWrap}>
        <div style={{ ...st.bar, width: `${(share * 100).toFixed(1)}%`, background: `linear-gradient(90deg, ${TM.c1}, ${TM.c2})`, boxShadow: `0 0 14px ${TM.glow}` }} />
        <div style={{ ...st.bar, width: `${((1 - share) * 100).toFixed(1)}%`, background: `linear-gradient(90deg, ${TO.c2}, ${TO.c1})`, boxShadow: `0 0 14px ${TO.glow}` }} />
        <div style={{ ...st.knot, left: `calc(${(share * 100).toFixed(1)}% - 7px)` }} />
      </div>

      {!resolved && (
        <div style={st.preview}>
          <span style={st.previewL}>{leading === "tie" ? "Egalitate momentan" : "Dacă s-ar termina acum"}</span>
          <span style={{ ...st.previewR, color: preview ? "#F2CB6B" : "rgba(246,239,226,.5)" }}>+{preview}p pentru fiecare din echipa ta</span>
        </div>
      )}

      {resolved && (
        <div style={{ ...st.result, animation: "pxIn .6s ease .2s both" }}>
          {draw ? (
            <><div style={st.resIcon}>🤝</div><div style={st.resTitle}>EGALITATE</div><div style={st.resPts}>+100p</div></>
          ) : won ? (
            <><div style={st.resIcon}>🏆</div><div style={{ ...st.resTitle, color: TM.text }}>{TM.label} CÂȘTIGĂ DUELUL</div><div style={st.resPts}>+200p</div></>
          ) : (
            <><div style={{ ...st.resIcon, opacity: 0.6 }}>💔</div><div style={{ ...st.resTitle, color: "rgba(246,239,226,.55)" }}>ÎNFRÂNGERE · {TO.label} A FOST MAI BUNĂ</div><div style={{ ...st.resPts, color: "rgba(246,239,226,.5)", textShadow: "none" }}>+0p</div></>
          )}
        </div>
      )}
    </div>
  );
}

// Rând compact pentru celelalte confruntări.
export function TeamDuelXmasMini({ teamA, teamB, profiles, liveScores, resolved, results, cast: castProp }) {
  const { cast: castLive } = useSeasonCast(); const cast = castProp || castLive;
  const tA = teamOf(cast, teamA[0]) || "santa"; const tB = teamOf(cast, teamB[0]) || (tA === "santa" ? "grinch" : "santa");
  const A = S4CFG.teams[tA], B = S4CFG.teams[tB];
  const sA = teamScore(teamA, liveScores), sB = teamScore(teamB, liveScores);
  const lead = resolved ? null : sA > sB ? "a" : sA < sB ? "b" : null;
  const pA = results?.[teamA[0]]?.mainPoints, pB = results?.[teamB[0]]?.mainPoints;
  const half = (members, T, team, score, pts, isLead, right) => (
    <div style={{ display: "flex", alignItems: "center", gap: 5, flex: 1, minWidth: 0, flexDirection: right ? "row-reverse" : "row", padding: "4px 6px", borderRadius: 10, background: isLead ? `${T.c1}33` : "transparent", border: isLead ? `1px solid ${T.text}55` : "1px solid transparent" }}>
      <img src={mascotUrl(team)} alt="" width={16} height={16} style={{ borderRadius: "50%", flexShrink: 0 }} />
      <div style={{ display: "flex", flexShrink: 0 }}>{members.map((u, i) => <div key={u} style={{ marginLeft: i ? -6 : 0 }}><PlayerAvatar avatarId={profiles[u]?.avatarId} nickname={profiles[u]?.nickname} size={22} /></div>)}</div>
      <span style={{ fontSize: 9.5, fontWeight: 700, color: "rgba(246,239,226,.75)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1, textAlign: right ? "right" : "left" }}>{members.map((u) => profiles[u]?.nickname || "…").join(" & ")}</span>
      <span style={{ fontSize: 12, fontWeight: 900, color: T.text, flexShrink: 0 }}>{resolved ? `${pts ?? 0}p` : `${teamScoreDisplay(score)}p`}</span>
    </div>
  );
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 4, padding: "6px 6px", borderRadius: 12, background: "linear-gradient(90deg, rgba(179,18,31,.10), rgba(10,14,30,.6), rgba(30,122,58,.10))", border: "1px solid rgba(233,196,106,.16)" }}>
      {half(teamA, A, tA, sA, pA, lead === "a", false)}
      <span style={{ fontSize: 9, fontWeight: 900, color: "rgba(233,196,106,.7)", flexShrink: 0 }}>VS</span>
      {half(teamB, B, tB, sB, pB, lead === "b", true)}
    </div>
  );
}

const st = {
  wrap: { position: "relative", overflow: "hidden", borderRadius: 22, padding: "16px 10px 16px", border: "1px solid rgba(233,196,106,.35)", boxShadow: "0 24px 60px -26px rgba(0,0,0,.9), inset 0 1px 0 rgba(255,255,255,.05)" },
  soundBtn: { position: "absolute", right: 10, top: 10, zIndex: 7, width: 36, height: 36, borderRadius: 999, background: "rgba(8,8,22,.7)", border: "1px solid rgba(233,196,106,.35)", color: "#F6EFE2", fontSize: 16, cursor: "pointer" },
  ball: { position: "absolute", zIndex: 5, width: 22, height: 22, marginLeft: -11, marginTop: -11, borderRadius: "50%", background: "radial-gradient(circle at 35% 30%, #ffffff, #dfe9f7 55%, #a9bdd8)", boxShadow: "0 0 12px rgba(255,255,255,.65), inset -2px -3px 4px rgba(120,140,170,.45)", pointerEvents: "none" },
  splat: { position: "absolute", left: -28, top: -22, width: 56, height: 44, borderRadius: "46% 54% 50% 50% / 55% 45% 55% 45%", background: "radial-gradient(circle at 45% 40%, #fff, rgba(235,242,255,.85) 55%, rgba(235,242,255,0) 72%)", animation: "pxSplat .9s ease-out both" },
  bit: { position: "absolute", left: 24, top: 18, width: 7, height: 7, borderRadius: "50%", background: "#fff", boxShadow: "0 0 6px rgba(255,255,255,.8)", animation: "pxBits .7s ease-out both" },
  bubble: { position: "absolute", left: 0, top: -64, transform: "translate(-50%,0)", whiteSpace: "nowrap", padding: "6px 10px", borderRadius: 12, background: "#fff", color: "#141a2e", fontSize: 12, fontWeight: 900, boxShadow: "0 10px 24px rgba(0,0,0,.45)", animation: "pxBubble 1.9s ease both" },
  shine: { position: "absolute", top: 0, left: 0, width: "30%", height: "100%", background: "linear-gradient(90deg, transparent, rgba(255,255,255,.05), transparent)", animation: "pxShine 6s ease-in-out 1s infinite", pointerEvents: "none" },
  kicker: { textAlign: "center", fontSize: 13, fontWeight: 900, letterSpacing: "0.16em", color: "#E9C46A", textShadow: "0 0 14px rgba(233,196,106,.45)" },
  sub: { textAlign: "center", fontSize: 10.5, color: "rgba(246,239,226,.55)", marginTop: 2, marginBottom: 6 },
  arena: { position: "relative", display: "flex", alignItems: "flex-start", gap: 2 },
  vsCol: { width: 34, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", height: 230 },
  vs: { width: 40, height: 40, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 900, color: "#1a1206", background: "radial-gradient(circle at 35% 30%, #fff1bd, #E3B04B 60%, #9a6a1c)", boxShadow: "0 0 0 2px rgba(255,241,189,.5), 0 0 26px rgba(233,196,106,.7)", position: "relative", zIndex: 3 },
  barWrap: { position: "relative", display: "flex", height: 8, borderRadius: 999, overflow: "visible", background: "rgba(255,255,255,.06)", margin: "14px 6px 0" },
  bar: { height: "100%", transition: "width .8s cubic-bezier(.2,.9,.3,1)" },
  knot: { position: "absolute", top: -3, width: 14, height: 14, borderRadius: "50%", background: "radial-gradient(circle at 35% 30%, #fff6d6, #E9C46A)", boxShadow: "0 0 12px rgba(233,196,106,.8)", transition: "left .8s cubic-bezier(.2,.9,.3,1)" },
  preview: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: 14, padding: "10px 6px 0", borderTop: "1px solid rgba(233,196,106,.16)" },
  previewL: { fontSize: 10.5, color: "rgba(246,239,226,.5)" },
  previewR: { fontSize: 11.5, fontWeight: 900, textAlign: "right" },
  result: { textAlign: "center", marginTop: 14, paddingTop: 12, borderTop: "1px solid rgba(233,196,106,.2)" },
  resIcon: { fontSize: 32, marginBottom: 4, filter: "drop-shadow(0 0 10px rgba(233,196,106,.6))" },
  resTitle: { fontSize: 13.5, fontWeight: 900, letterSpacing: "0.06em", color: "#F2CB6B" },
  resPts: { fontSize: 26, fontWeight: 900, color: "#F2CB6B", marginTop: 2, textShadow: "0 0 20px rgba(233,196,106,.5)" },
};
