import { useEffect, useMemo, useRef, useState } from "react";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../firebase";
import { getAvatarUrl } from "../assets/avatars";
import { characterById, figureUrl } from "../services/seasonCast";
import { getSeasonCast, getSeasonDraft, playerCode, seasonAvatarIdFor } from "../services/seasonCastService";
import { S4CFG, useSeasonCast, mascotUrl } from "./SeasonIdentity";

// ══════════════════════════════════════════════════════════════════
// 🎄 Intro-ul Sezonului 4 „CINE FURĂ CRĂCIUNUL?” — 15 secunde, O SINGURĂ DATĂ per jucător.
//   Apare după ACTIVAREA din Admin (distribuția publică seasonNumbers/season4).
//   Cadou → titlu → tabăra → personajul tău → echipa ta → ipostaza de victorie → „INTRĂ ÎN SEZON”.
//   Muzica echipei: public/s4/audio/intro_santa.mp3 · intro_grinch.mp3 (pornește la atingerea cadoului).
//   „Văzut”: seasonIntro/{uid}.s4 = true (+ copie pe telefon, ca să nu reapară dacă scrierea eșuează).
//   Admin: previzualizare pe orice jucător, fără să salveze nimic (SeasonIntroS4AdminPreview).
// ══════════════════════════════════════════════════════════════════
const T = { team: 3300, hero: 4800, mates: 8600, win: 11800, end: 13300 };
const MISSION = { santa: "Misiunea ta: SALVEAZĂ CRĂCIUNUL!", grinch: "Misiunea ta: FURĂ CRĂCIUNUL!" };
const LS = (uid) => `pl_intro_s4_${uid}`;
const codeFromUrl = (url) => (url ? decodeURIComponent(url.split("/").pop() || "").replace(/\.[a-z0-9]+$/i, "") : null);
const isLeader = (cid) => Object.values(S4CFG.leaders).includes(cid);

// Datele intro-ului din distribuția publică (după activare).
function introFromCast(cast, uid, nickname) {
  const me = cast?.[uid];
  if (!me || !S4CFG.teams[me.team]) return null;
  const myUrl = getAvatarUrl(me.avatarId);
  const mates = Object.entries(cast)
    .filter(([u, e]) => u !== uid && e.team === me.team)
    .sort((a, b) => (a[1].pos || 99) - (b[1].pos || 99))
    .map(([u, e]) => ({ uid: u, url: getAvatarUrl(e.avatarId), name: characterById(S4CFG, e.character)?.name || "" }));
  return { team: me.team, characterId: me.character, code: codeFromUrl(myUrl), portrait: myUrl, nickname, mates };
}

export default function SeasonIntroS4({ uid, nickname, preview = null, onClose }) {
  const { cast } = useSeasonCast();
  const data = useMemo(() => preview || introFromCast(cast, uid, nickname), [preview, cast, uid, nickname]);
  const [show, setShow] = useState(!!preview);
  const [phase, setPhase] = useState(0);      // 0 = cadoul · 1 titlu · 2 tabăra · 3 personajul · 4 echipa · 5 victorie · 6 final
  const [failed, setFailed] = useState({});
  const audio = useRef(null);
  const timers = useRef([]);

  // Văzut deja? (telefonul ăsta sau Firestore)
  useEffect(() => {
    if (preview || !uid || !data) return undefined;
    let alive = true;
    try { if (localStorage.getItem(LS(uid))) return undefined; } catch { /* fără stocare: întrebăm Firestore */ }
    getDoc(doc(db, "seasonIntro", uid))
      .then((s) => { if (!alive) return; if (s.exists() && s.data().s4 === true) { try { localStorage.setItem(LS(uid), "1"); } catch { /* */ } } else setShow(true); })
      .catch(() => { if (alive) setShow(true); });
    return () => { alive = false; };
  }, [preview, uid, data]);

  // imaginile se încarcă din timp, cât stă cadoul pe ecran
  useEffect(() => {
    if (!show || !data) return;
    [figureUrl(S4CFG, data.code, "neutru"), figureUrl(S4CFG, data.code, "victorie"), ...data.mates.map((m) => m.url)].filter(Boolean).forEach((u) => { const im = new Image(); im.src = u; });
  }, [show, data]);

  useEffect(() => () => { timers.current.forEach(clearTimeout); if (audio.current) audio.current.pause(); }, []);

  if (!show || !data) return null;
  const team = S4CFG.teams[data.team];
  const ch = characterById(S4CFG, data.characterId);
  const g = data.team === "grinch";
  const fig = (k) => (failed[k] ? null : figureUrl(S4CFG, data.code, k));

  function start() {
    if (phase) return;
    try {
      const a = new Audio(`/s4/audio/intro_${data.team}.mp3`);
      a.volume = 0.9; audio.current = a; a.play().catch(() => {});
    } catch { /* fără sunet */ }
    setPhase(1);
    timers.current = [
      setTimeout(() => setPhase(2), T.team), setTimeout(() => setPhase(3), T.hero), setTimeout(() => setPhase(4), T.mates),
      setTimeout(() => setPhase(5), T.win), setTimeout(() => setPhase(6), T.end),
    ];
  }
  function skip() { timers.current.forEach(clearTimeout); setPhase(6); }
  function close() {
    const a = audio.current;
    if (a) { let v = a.volume; const iv = setInterval(() => { v -= 0.08; if (v <= 0) { clearInterval(iv); a.pause(); } else a.volume = v; }, 40); }
    setShow(false);
    if (!preview && uid) {
      try { localStorage.setItem(LS(uid), "1"); } catch { /* */ }
      setDoc(doc(db, "seasonIntro", uid), { s4: true, at: serverTimestamp() }, { merge: true }).catch(() => {});
    }
    onClose?.();
  }

  const c1 = team.c1, c2 = team.c2, glow = g ? "rgba(134,224,95,.55)" : "rgba(246,210,122,.55)";
  const conf = g ? ["#86E05F", "#A78BFA", "#2FA84F", "#EAFBE6", "#7C3AED"] : ["#F6D27A", "#E5383B", "#FFF3D6", "#E3B04B", "#B3121F"];
  return (
    <div style={{ ...st.wrap, background: `radial-gradient(80% 55% at 50% 58%, ${phase >= 2 ? `${c1}66` : "rgba(40,30,60,.5)"} 0%, transparent 70%), radial-gradient(60% 40% at 50% 100%, ${phase >= 2 ? `${c2}44` : "transparent"} 0%, transparent 70%), linear-gradient(180deg, #05070f 0%, #0b0a18 55%, #040308 100%)` }}
      className={phase === 2 ? "s4i-shake" : ""}>
      <style>{CSS}</style>
      <div style={st.bgPoster} />
      <Snow />

      {/* ── 0: cadoul (pornește muzica — telefoanele cer o atingere pentru sunet) ── */}
      {phase === 0 && (
        <div style={st.gate}>
          <div style={st.kicker}>PLAY LEAGUE · SEZONUL 4</div>
          <button type="button" onClick={start} style={st.giftBtn} aria-label="Deschide cadoul">
            <GiftSvg />
          </button>
          <div style={st.gateTitle}>Sezonul 4 a început!</div>
          <div style={st.gateSub}>Atinge cadoul ca să afli în ce tabără ești și cine ești.</div>
          <div style={st.gateHint}>🔊 cu sunet</div>
        </div>
      )}

      {phase >= 1 && (
        <div style={st.stage}>
          {[2, 3, 5].includes(phase) && <div key={`f${phase}`} className="s4i-flash" style={st.flash} />}

          {/* titlul: mare la început, apoi urcă în antet */}
          <div style={{ ...st.titleBox, ...(phase >= 2 ? st.titleUp : null) }}>
            <div className="s4i-in" style={st.kicker}>PLAY LEAGUE · SEZONUL 4</div>
            <div style={st.title}>
              {"CINE FURĂ CRĂCIUNUL?".split(" ").map((w, i) => (
                <span key={i} className="s4i-drop" style={{ display: "inline-block", marginRight: ".28em", animationDelay: `${0.25 + i * 0.32}s` }}>{w}</span>
              ))}
            </div>
          </div>

          {/* tabăra */}
          {phase >= 2 && (
            <div style={st.teamBox}>
              <div key={phase >= 5 ? "m" : "t"} className="s4i-in" style={{ ...st.teamSub, color: team.text }}>{phase >= 5 ? MISSION[data.team] : "TABĂRA TA"}</div>
              <div className="s4i-slam" style={{ ...st.teamLabel, color: team.ink, textShadow: `0 4px 0 ${c1}, 0 8px 0 rgba(0,0,0,.45), 0 0 34px ${glow}` }}>
                <img src={mascotUrl(data.team)} alt="" style={{ ...st.mascot, boxShadow: `0 0 0 2px ${team.text}, 0 0 16px ${glow}` }} />
                <span>TEAM <span style={{ color: team.text }}>{team.short.toUpperCase()}</span></span>
                <img src={mascotUrl(data.team)} alt="" style={{ ...st.mascot, boxShadow: `0 0 0 2px ${team.text}, 0 0 16px ${glow}` }} />
              </div>
            </div>
          )}

          {/* personajul */}
          {phase >= 3 && (
            <>
              <div className="s4i-beam" style={{ ...st.beam, background: `linear-gradient(180deg, ${glow} 0%, transparent 78%)` }} />
              <div className="s4i-halo" style={{ ...st.halo, background: `radial-gradient(closest-side, ${glow}, transparent)` }} />
              <div className="s4i-rise" style={st.figBox}>
                {fig("neutru") ? (
                  <>
                    <img src={fig("neutru")} alt="" onError={() => setFailed((f) => ({ ...f, neutru: true }))}
                      style={{ ...st.figImg, opacity: phase >= 5 && fig("victorie") ? 0 : 1, filter: `drop-shadow(0 0 18px ${glow})` }} />
                    {phase >= 5 && fig("victorie") && (
                      <img src={fig("victorie")} alt="" className="s4i-pop" onError={() => setFailed((f) => ({ ...f, victorie: true }))}
                        style={{ ...st.figImg, filter: `drop-shadow(0 0 22px ${glow})` }} />
                    )}
                  </>
                ) : data.portrait ? (
                  <img src={data.portrait} alt="" style={{ ...st.portrait, borderColor: team.text, boxShadow: `0 0 30px ${glow}` }} />
                ) : null}
              </div>
              <div style={st.plateBox}>
                {isLeader(data.characterId) && <div className="s4i-in" style={{ ...st.leader, animationDelay: ".9s" }}>👑 LIDERUL TABEREI</div>}
                <div className="s4i-in" style={{ ...st.youAre, animationDelay: ".35s" }}>TU EȘTI</div>
                <div className="s4i-plate" style={{ ...st.plate, background: `linear-gradient(180deg, ${c1} 0%, ${c1}cc 60%, rgba(0,0,0,.55) 100%)`, borderColor: team.text, boxShadow: `0 0 0 2px rgba(0,0,0,.6), 0 0 26px ${glow}, 0 10px 22px rgba(0,0,0,.6)` }}>
                  {ch?.name || "?"}
                </div>
                <div className="s4i-in" style={{ ...st.nick, animationDelay: ".8s" }}>{data.nickname}</div>
              </div>
            </>
          )}

          {/* echipa ta */}
          {phase >= 4 && data.mates.length > 0 && (
            <div style={st.matesBox}>
              <div className="s4i-in" style={{ ...st.matesTitle, color: team.text }}>ECHIPA TA</div>
              <div style={st.matesRow}>
                {data.mates.map((m, i) => (
                  <div key={m.uid || i} className="s4i-mate" style={{ ...st.mate, animationDelay: `${0.1 + i * 0.13}s` }}>
                    <div style={{ ...st.mateImg, borderColor: team.text, background: `${c1}55` }}>
                      {m.url ? <img src={m.url} alt="" style={st.mateImgEl} /> : null}
                    </div>
                    <div style={st.mateName}>{m.name}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {phase >= 5 && <Confetti colors={conf} />}

          {phase >= 6 && (
            <div style={st.btnRow}>
              <button type="button" className="s4i-in" onClick={close}
                style={{ ...st.btn, background: `linear-gradient(180deg, ${team.text} 0%, ${c2} 100%)`, color: g ? "#10260C" : "#3a0a06", boxShadow: `0 0 0 2px rgba(0,0,0,.5), 0 0 30px ${glow}, 0 10px 24px rgba(0,0,0,.6)` }}>
                INTRĂ ÎN SEZON
              </button>
            </div>
          )}
          {phase < 6 && <button type="button" style={st.skip} onClick={skip}>Sari ›</button>}
        </div>
      )}
    </div>
  );
}

function GiftSvg() {
  return (
    <svg viewBox="0 0 120 130" width="150" height="162" className="s4i-wiggle" style={{ overflow: "visible", filter: "drop-shadow(0 0 26px rgba(246,210,122,.55)) drop-shadow(0 14px 18px rgba(0,0,0,.6))" }}>
      <defs>
        <linearGradient id="s4iBox" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFF1C9" /><stop offset=".5" stopColor="#E3B04B" /><stop offset="1" stopColor="#9A6A1C" /></linearGradient>
        <linearGradient id="s4iRib" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset="1" stopColor="#CFD6E6" /></linearGradient>
      </defs>
      <ellipse cx="60" cy="124" rx="44" ry="6" fill="rgba(0,0,0,.45)" />
      <rect x="16" y="56" width="88" height="66" rx="8" fill="url(#s4iBox)" />
      <rect x="10" y="40" width="100" height="22" rx="6" fill="url(#s4iBox)" />
      <rect x="52" y="40" width="16" height="82" fill="url(#s4iRib)" />
      <rect x="10" y="40" width="100" height="22" rx="6" fill="none" stroke="rgba(255,255,255,.35)" />
      <path d="M60 40 C40 14 18 22 30 36 C36 42 50 41 60 40 Z" fill="url(#s4iRib)" />
      <path d="M60 40 C80 14 102 22 90 36 C84 42 70 41 60 40 Z" fill="url(#s4iRib)" />
      <circle cx="60" cy="39" r="6" fill="#fff" />
      <text x="60" y="98" textAnchor="middle" fontSize="26" fontWeight="900" fill="rgba(80,45,8,.55)" fontFamily="Oswald, 'Arial Narrow', sans-serif">?</text>
    </svg>
  );
}

function rnd(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function Snow() {
  const flakes = useMemo(() => { const r = rnd(7); return Array.from({ length: 46 }, () => ({ x: r() * 100, d: 6 + r() * 7, delay: -r() * 12, s: 2 + r() * 4, o: 0.35 + r() * 0.55, drift: (r() - 0.5) * 40 })); }, []);
  return (
    <div style={st.layer} aria-hidden="true">
      {flakes.map((f, i) => (
        <span key={i} style={{ position: "absolute", top: -10, left: `${f.x}%`, width: f.s, height: f.s, borderRadius: "50%", background: "#fff", opacity: f.o, filter: f.s > 5 ? "blur(1.2px)" : "none", "--dx": `${f.drift}px`, animation: `s4iSnow ${f.d}s linear ${f.delay}s infinite` }} />
      ))}
    </div>
  );
}
function Confetti({ colors }) {
  const bits = useMemo(() => { const r = rnd(29); return Array.from({ length: 56 }, (_, i) => ({ x: 50 + (r() - 0.5) * 30, dx: (r() - 0.5) * 340, up: 180 + r() * 260, c: colors[i % colors.length], w: 6 + r() * 6, rot: r() * 720, d: 1.6 + r() * 1.2 })); }, [colors]);
  return (
    <div style={st.layer} aria-hidden="true">
      {bits.map((b, i) => (
        <span key={i} style={{ position: "absolute", left: `${b.x}%`, top: "58%", width: b.w, height: b.w * 0.45, background: b.c, borderRadius: 2, "--dx": `${b.dx}px`, "--up": `${-b.up}px`, "--rot": `${b.rot}deg`, animation: `s4iConf ${b.d}s cubic-bezier(.2,.7,.4,1) both` }} />
      ))}
    </div>
  );
}

// ── Admin: previzualizarea intro-ului pe orice jucător (din distribuția activă sau din ciornă). Nu salvează nimic. ──
export function SeasonIntroS4AdminPreview({ players = [] }) {
  const [src, setSrc] = useState(null);
  const [uid, setUid] = useState("");
  const [open, setOpen] = useState(null);
  useEffect(() => {
    Promise.all([getSeasonCast(S4CFG).catch(() => null), getSeasonDraft(S4CFG).catch(() => null)]).then(([c, d]) => setSrc({ cast: c?.active ? c.cast || {} : null, chars: d?.chars || {} }));
  }, []);
  const byUid = useMemo(() => Object.fromEntries(players.map((p) => [p.uid, p])), [players]);
  const charOf = (u) => (src?.cast ? src.cast[u]?.character : src?.chars?.[u]) || null;
  const list = players.filter((p) => p.status === "active" && charOf(p.uid));
  function build(u) {
    const p = byUid[u];
    if (src.cast) return introFromCast(src.cast, u, p?.nickname || "");
    const ch = characterById(S4CFG, charOf(u));
    if (!ch) return null;
    const mates = list.filter((q) => q.uid !== u && characterById(S4CFG, charOf(q.uid))?.team === ch.team)
      .map((q) => ({ uid: q.uid, url: getAvatarUrl(seasonAvatarIdFor(S4CFG, q)), name: characterById(S4CFG, charOf(q.uid))?.name || "" }));
    return { team: ch.team, characterId: ch.id, code: playerCode(p), portrait: getAvatarUrl(seasonAvatarIdFor(S4CFG, p)), nickname: p.nickname || "", mates };
  }
  if (!src) return <p style={st.admHint}>Se încarcă…</p>;
  if (!list.length) return <p style={st.admHint}>Intro-ul se poate vedea după ce alegi personajele în panoul de mai sus (și salvezi ciorna).</p>;
  return (
    <div style={st.admRow}>
      <select value={uid} onChange={(e) => setUid(e.target.value)} style={st.admSelect}>
        <option value="">— alege jucătorul —</option>
        {list.map((p) => <option key={p.uid} value={p.uid}>{p.nickname} · {characterById(S4CFG, charOf(p.uid))?.name}</option>)}
      </select>
      <button type="button" disabled={!uid} onClick={() => setOpen(build(uid))} style={st.admBtn}>▶ Vezi intro-ul</button>
      {open && <SeasonIntroS4 preview={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

const CSS = `
@keyframes s4iSnow { 0%{transform:translate(0,-10px)} 100%{transform:translate(var(--dx),105vh)} }
@keyframes s4iWiggle { 0%,100%{transform:rotate(0) scale(1)} 8%{transform:rotate(-7deg) scale(1.04)} 16%{transform:rotate(6deg) scale(1.04)} 24%{transform:rotate(-4deg)} 32%{transform:rotate(0) scale(1)} }
@keyframes s4iIn { 0%{opacity:0;transform:translateY(10px)} 100%{opacity:1;transform:none} }
@keyframes s4iDrop { 0%{opacity:0;transform:translateY(-60px) scale(1.5);filter:blur(6px)} 60%{opacity:1;transform:translateY(4px) scale(.97);filter:blur(0)} 100%{opacity:1;transform:none} }
@keyframes s4iSlam { 0%{opacity:0;transform:scale(2.6)} 55%{opacity:1;transform:scale(.94)} 75%{transform:scale(1.04)} 100%{transform:scale(1)} }
@keyframes s4iFlash { 0%{opacity:.85} 100%{opacity:0} }
@keyframes s4iShake { 0%,100%{transform:none} 15%{transform:translate(-6px,3px)} 30%{transform:translate(5px,-4px)} 45%{transform:translate(-4px,2px)} 60%{transform:translate(3px,-2px)} 80%{transform:translate(-1px,1px)} }
@keyframes s4iRise { 0%{opacity:0;transform:translate(-50%,60px) scale(.9)} 100%{opacity:1;transform:translate(-50%,0) scale(1)} }
@keyframes s4iBeam { 0%{opacity:0;transform:translateX(-50%) scaleY(.2)} 100%{opacity:1;transform:translateX(-50%) scaleY(1)} }
@keyframes s4iHalo { 0%,100%{opacity:.75;transform:translateX(-50%) scale(1)} 50%{opacity:1;transform:translateX(-50%) scale(1.08)} }
@keyframes s4iPlate { 0%{opacity:0;transform:scale(.4) rotate(-6deg)} 60%{opacity:1;transform:scale(1.08) rotate(1deg)} 100%{transform:none} }
@keyframes s4iPop { 0%{opacity:0;transform:scale(.92)} 50%{opacity:1;transform:scale(1.05)} 100%{transform:scale(1)} }
@keyframes s4iMate { 0%{opacity:0;transform:translateY(24px) scale(.6)} 70%{opacity:1;transform:translateY(-3px) scale(1.06)} 100%{transform:none} }
@keyframes s4iConf { 0%{opacity:1;transform:translate(0,0) rotate(0)} 45%{transform:translate(calc(var(--dx)*.7),var(--up)) rotate(calc(var(--rot)*.5))} 100%{opacity:0;transform:translate(var(--dx),40vh) rotate(var(--rot))} }
.s4i-wiggle{animation:s4iWiggle 2.2s ease-in-out infinite;transform-origin:50% 90%}
.s4i-in{animation:s4iIn .6s ease-out both}
.s4i-drop{animation:s4iDrop .8s cubic-bezier(.2,.8,.2,1) both}
.s4i-slam{animation:s4iSlam .7s cubic-bezier(.2,.8,.2,1) both}
.s4i-flash{animation:s4iFlash .7s ease-out both}
.s4i-shake{animation:s4iShake .5s .15s both}
.s4i-rise{animation:s4iRise 1.1s cubic-bezier(.2,.8,.2,1) both}
.s4i-beam{animation:s4iBeam .9s ease-out both;transform-origin:50% 0}
.s4i-halo{animation:s4iHalo 2.6s ease-in-out infinite}
.s4i-plate{animation:s4iPlate .7s .5s cubic-bezier(.2,.8,.2,1) both}
.s4i-pop{animation:s4iPop .6s ease-out both}
.s4i-mate{animation:s4iMate .55s cubic-bezier(.2,.8,.2,1) both}
`;

const DISPLAY = "Oswald, 'Arial Narrow', sans-serif";
const st = {
  wrap: { position: "fixed", inset: 0, zIndex: 5000, overflow: "hidden", color: "#fff", fontFamily: "Inter, system-ui, sans-serif" },
  bgPoster: { position: "absolute", inset: "-20px", backgroundImage: "url(/s4/fundal.webp)", backgroundSize: "cover", backgroundPosition: "center", opacity: 0.16, filter: "blur(10px) saturate(1.2)" },
  layer: { position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" },
  gate: { position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "0 24px", textAlign: "center", gap: 10 },
  kicker: { fontWeight: 800, fontSize: 11, letterSpacing: ".34em", color: "rgba(255,243,214,.75)" },
  giftBtn: { background: "none", border: 0, padding: 10, margin: "14px 0 4px", cursor: "pointer" },
  gateTitle: { fontFamily: DISPLAY, fontWeight: 700, fontSize: 30, letterSpacing: ".04em", color: "#FFE7A8", textShadow: "0 0 22px rgba(246,210,122,.5)" },
  gateSub: { fontSize: 14, lineHeight: 1.4, color: "rgba(255,255,255,.82)", maxWidth: 300 },
  gateHint: { marginTop: 6, fontSize: 11.5, color: "rgba(255,255,255,.5)" },
  stage: { position: "absolute", inset: 0, maxWidth: 480, margin: "0 auto" },
  flash: { position: "absolute", inset: 0, background: "#fff", zIndex: 40, pointerEvents: "none" },
  titleBox: { position: "absolute", left: 0, right: 0, top: "33%", textAlign: "center", padding: "0 14px", transition: "top .9s cubic-bezier(.2,.8,.2,1), transform .9s cubic-bezier(.2,.8,.2,1)", transformOrigin: "50% 0", zIndex: 10 },
  titleUp: { top: "calc(env(safe-area-inset-top,0px) + 14px)", transform: "scale(.62)" },
  title: { marginTop: 10, fontFamily: DISPLAY, fontWeight: 700, fontSize: "clamp(36px,11vw,52px)", lineHeight: 1.05, letterSpacing: ".02em", color: "#FFE7A8", textShadow: "0 3px 0 #6E0A13, 0 0 30px rgba(246,210,122,.55), 0 10px 24px rgba(0,0,0,.6)" },
  teamBox: { position: "absolute", left: 0, right: 0, top: "max(calc(env(safe-area-inset-top,0px) + 13%), 100px)", textAlign: "center", zIndex: 12 },
  teamSub: { fontWeight: 900, fontSize: 12.5, letterSpacing: ".22em", textTransform: "uppercase" },
  teamLabel: { marginTop: 4, display: "inline-flex", alignItems: "center", gap: 10, whiteSpace: "nowrap", fontFamily: DISPLAY, fontWeight: 700, fontSize: "clamp(28px,9vw,46px)", lineHeight: 1, letterSpacing: ".03em" },
  mascot: { width: 32, height: 32, borderRadius: "50%", objectFit: "cover", background: "#0c1322", flexShrink: 0 },
  beam: { position: "absolute", left: "50%", top: "22%", width: "78%", height: "60%", clipPath: "polygon(38% 0, 62% 0, 100% 100%, 0 100%)", opacity: 0.9, zIndex: 2 },
  halo: { position: "absolute", left: "50%", bottom: "max(24%, 176px)", width: "92%", height: "48%", zIndex: 2 },
  figBox: { position: "absolute", left: "50%", bottom: "max(23%, 172px)", height: "min(50%, calc(100% - 340px))", aspectRatio: "720 / 1080", zIndex: 5, display: "flex", alignItems: "flex-end", justifyContent: "center" },
  figImg: { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain", transition: "opacity .35s" },
  portrait: { width: "72%", aspectRatio: "600 / 840", objectFit: "cover", borderRadius: 16, border: "3px solid", marginBottom: "12%" },
  plateBox: { position: "absolute", left: 0, right: 0, bottom: "max(19%, 156px)", display: "flex", flexDirection: "column", alignItems: "center", zIndex: 14 },
  leader: { marginBottom: 4, padding: "3px 10px", borderRadius: 999, background: "rgba(0,0,0,.55)", border: "1px solid rgba(246,210,122,.8)", color: "#FFE7A8", fontSize: 10.5, fontWeight: 900, letterSpacing: ".14em" },
  youAre: { fontWeight: 900, fontSize: 11, letterSpacing: ".3em", color: "rgba(255,255,255,.85)", textShadow: "0 2px 6px rgba(0,0,0,.8)" },
  plate: { marginTop: 4, padding: "8px 22px 7px", borderRadius: 14, border: "2px solid", fontFamily: DISPLAY, fontWeight: 700, fontSize: "clamp(24px,7.5vw,34px)", letterSpacing: ".05em", textTransform: "uppercase", color: "#fff", textShadow: "0 2px 0 rgba(0,0,0,.45)", maxWidth: "92%", textAlign: "center" },
  nick: { marginTop: 6, fontSize: 13, fontWeight: 700, letterSpacing: ".06em", color: "rgba(255,255,255,.78)", textShadow: "0 2px 6px rgba(0,0,0,.8)" },
  matesBox: { position: "absolute", left: 0, right: 0, bottom: "calc(env(safe-area-inset-bottom,0px) + 76px)", textAlign: "center", zIndex: 15 },
  matesTitle: { fontWeight: 900, fontSize: 10.5, letterSpacing: ".3em", marginBottom: 6 },
  matesRow: { display: "flex", justifyContent: "center", gap: 6, padding: "0 8px" },
  mate: { width: 44, display: "flex", flexDirection: "column", alignItems: "center" },
  mateImg: { width: 40, height: 40, borderRadius: "50%", overflow: "hidden", border: "2px solid", boxShadow: "0 4px 10px rgba(0,0,0,.5)" },
  mateImgEl: { width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 22%" },
  mateName: { marginTop: 3, fontSize: 8.5, fontWeight: 800, lineHeight: 1.1, color: "rgba(255,255,255,.85)", textAlign: "center", maxWidth: 46, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  btnRow: { position: "absolute", left: 0, right: 0, bottom: "calc(env(safe-area-inset-bottom,0px) + 16px)", display: "flex", justifyContent: "center", zIndex: 30 },
  btn: { minWidth: 240, minHeight: 50, borderRadius: 14, border: "2px solid rgba(255,255,255,.75)", fontFamily: DISPLAY, fontWeight: 700, fontSize: 19, letterSpacing: ".12em", cursor: "pointer" },
  skip: { position: "absolute", right: 14, bottom: "calc(env(safe-area-inset-bottom,0px) + 18px)", background: "rgba(0,0,0,.35)", border: "1px solid rgba(255,255,255,.2)", borderRadius: 999, padding: "6px 12px", color: "rgba(255,255,255,.7)", fontSize: 13, zIndex: 30 },
  admRow: { display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" },
  admSelect: { flex: "1 1 200px", minWidth: 0, padding: "9px 10px", borderRadius: 10, background: "#101827", color: "#fff", border: "1px solid rgba(255,255,255,.18)", fontSize: 14 },
  admBtn: { padding: "9px 14px", borderRadius: 10, border: "1px solid rgba(246,210,122,.6)", background: "rgba(246,210,122,.14)", color: "#FFE7A8", fontWeight: 800, fontSize: 14 },
  admHint: { margin: 0, fontSize: 13, color: "rgba(255,255,255,.65)" },
};
