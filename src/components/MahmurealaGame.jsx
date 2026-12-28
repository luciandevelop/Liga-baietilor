import { useEffect, useRef, useState } from "react";
import { loadSnd, playSnd, unlockAudio, useXmasSound } from "./xmasAudio";
import { fontFaces, musicDuck, musicStart, musicStop } from "./PorcNorocosGame";
import { MAHMUR_MAX, MAHMUR_ROUNDS } from "../services/mahmurealaLogic";

// ══════════════════════════════════════════════════════════════════
// 🤢 MAHMUREALA — ecranul jocului (Jocurile de sărbători, 1–3 ian).
// 3 runde (noptiera, frigiderul, dulăpiorul), câte 3 leacuri ascunse, unul singur e bun.
// Alegi; maimuța taberei tale (mahmură) îți deschide unul rău și te întreabă: rămâi sau schimbi?
// Imaginile lui Lu stau în /s4/mahmureala/.
// ══════════════════════════════════════════════════════════════════
const TEAM_COLOR = { santa: "#FF5A5F", grinch: "#7BD957" };
const SFX = ["sfx_tap", "pg_unwrap", "porc_tobe", "pg_magic", "porc_monede", "pg_poison", "sfx_crash", "sfx_lose", "sfx_fanfare_santa", "sfx_fanfare_grinch", "pg_boom"];
const FILE = { apa: "cana_apa", varza: "cana_varza", vodca: "cana_vodca", ciorba: "caserola_ciorba", sarmale: "caserola_sarmale", salata: "caserola_salata", pastila: "cutie_pastila", albastra: "cutie_albastra", bomboana: "cutie_bomboana" };
const LABEL = Object.fromEntries(MAHMUR_ROUNDS.flatMap((r) => r.items.map((x) => [x.id, x.label])));
const LINES = {
  intro: [
    "Noptiera. Trei căni. Într-una e apă rece. În celelalte... ce-a mai rămas de aseară.",
    "Frigiderul. Ceva cald te învie. Restul te îngroapă.",
    "Dulăpiorul. Ultima rundă, 10 puncte. Alege cu cap... dacă mai ai unul.",
  ],
  open: {
    varza: "Stai, îți arăt eu una: zeamă de varză. Asta nu e leac, e armă chimică.",
    vodca: "Uite, aici e vodca de aseară. Cui pe cui? Nu azi, frate.",
    sarmale: "Aici sunt sarmalele de ieri. Reci, cu grăsimea pe ele ca gheața pe lac.",
    salata: "Aici e salata de boeuf de acum 3 zile. Musca a ales deja.",
    albastra: "Pastila albastră. Durerea de cap nu ți-o ia, dar îți dă alte griji.",
    bomboana: "O bomboană de tuse. Mahmureala nu se tratează cu mentă.",
  },
  ask: "Rămâi la ce-ai ales sau schimbi pe cealaltă?",
  good: ["Ia uite, mai trăiești!", "Te-ai înviat. Nici nu meritai.", "Leacul bun! Medicul de familie ar fi mândru."],
  bad: {
    varza: "Zeamă de varză. Acum ești mahmur ȘI umflat.",
    vodca: "Cui pe cui... Ne vedem la anul.",
    sarmale: "Sarmale reci la 8 dimineața. Stomacul tău a depus plângere.",
    salata: "Salată de boeuf de acum 3 zile. Ai câștigat o zi pe toaletă.",
    albastra: "Durerea de cap nu-ți trece, dar acum ai altă problemă.",
    bomboana: "Bomboană de tuse. Măcar ai respirația proaspătă.",
  },
};
const pickLine = (list, i) => list[Math.abs(i) % list.length];

export default function MahmurealaGame({ adapter, me, figureBase = "/s4/personaje", audioBase = "/s4/audio", fontBase = "/s4/porc", assetBase = "/s4/mahmureala", skipIntro = false, onClose, onReplay, onDone, errorText = () => null }) {
  const [entered, setEntered] = useState(skipIntro);
  const [view, setView] = useState(null);
  const [sel, setSel] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [scene, setScene] = useState(null);   // { pick, stage: drum|reveal, next, reveal }
  const timers = useRef([]);
  const { on: soundOn, toggle } = useXmasSound();
  const soundRef = useRef(soundOn); soundRef.current = soundOn;
  const snd = (n, v = 0.8) => playSnd(n, soundRef.current, v * 0.5);
  const at = (ms, fn) => { timers.current.push(setTimeout(fn, ms)); };
  const team = me?.team === "grinch" ? "grinch" : "santa";
  const hostName = team === "grinch" ? "Maimuța Grinch" : "Maimuța Santa";
  const img = (name) => `${assetBase}/${name}.webp`;
  const musicUrl = `${audioBase}/mahmureala_muzica.mp3`;

  useEffect(() => {
    let alive = true; SFX.forEach((n) => loadSnd(n));
    adapter.load().then((v) => { if (alive) { setView(v); if (v.phase === "done") setEntered(true); } }).catch((e) => setErr(errorText(e?.code) || "Nu s-a putut încărca jocul."));
    return () => { alive = false; timers.current.forEach(clearTimeout); musicStop(300); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  function startMusic() { if (soundRef.current) musicStart(musicUrl, 0.45); }
  function enter() { unlockAudio(); startMusic(); setEntered(true); snd("pg_unwrap", 0.7); }
  function onMute() { const n = !soundOn; toggle(); if (n) { unlockAudio(); if (entered) startMusic(); } else musicStop(250); }

  async function choose() {
    if (sel == null || busy || !view || view.phase !== "pick") return; unlockAudio(); setBusy(true); setErr("");
    try {
      const v = await adapter.leac(sel, view.step);
      setView(v); snd("pg_unwrap", 0.9);
    } catch (e) { if (e?.view) setView(e.view); setErr(errorText(e?.code) || "Nu s-a putut trimite alegerea."); }
    setBusy(false);
  }
  async function decide(switched) {
    if (busy || !view || view.phase !== "swap") return; unlockAudio(); setBusy(true); setErr("");
    try {
      const v = await adapter.schimb(switched, view.step);
      const p = v.picks[v.picks.length - 1];
      musicDuck(0.55);
      setScene({ pick: p, stage: "drum", next: v, reveal: v.roundReveal || v.reveal?.[p.round] || null });
      snd("porc_tobe", 0.5);
      at(1400, () => { setScene((s) => s && { ...s, stage: "reveal" }); if (p.good) { snd("pg_magic", 1); snd("porc_monede", 0.7); } else { snd(p.item === "salata" || p.item === "sarmale" ? "pg_poison" : "sfx_crash", 0.9); } });
      at(v.phase === "done" ? 5000 : 5400, () => next(v));
      setSel(null);
    } catch (e) { if (e?.view) setView(e.view); setErr(errorText(e?.code) || "Nu s-a putut trimite alegerea."); }
    setBusy(false);
  }
  function next(v) {
    timers.current.forEach(clearTimeout); timers.current = []; setScene(null); setView(v); musicDuck(1);
    if (v.phase === "done") { if (v.points >= 15) { snd(`sfx_fanfare_${team}`, 0.9); snd("pg_boom", 0.5); } else if (v.points === 0) snd("sfx_lose", 0.6); else snd("porc_monede", 0.8); onDone && onDone(v.points); }
  }

  const st = view; const done = st?.phase === "done";
  const round = scene ? scene.pick.round : Math.min(st?.round ?? 0, MAHMUR_ROUNDS.length - 1);
  const R = MAHMUR_ROUNDS[round];
  const swap = !scene && st?.phase === "swap" ? st.cur : null;

  // Ce arată fiecare din cele 3 locuri.
  function slot(i) {
    if (scene) {
      const p = scene.pick, item = scene.reveal?.[i];
      if (i === p.opened) return { src: img(FILE[item]), cls: "opened", chip: { bad: true, text: "✗" } };
      if (i === p.final) return scene.stage === "drum" ? { src: img(R.closed), cls: "drum" } : { src: img(FILE[p.item]), cls: p.good ? "good" : "bad", chip: { bad: !p.good, text: p.good ? `+${p.pts} PCT` : "✗ 0 PCT" }, label: LABEL[p.item] };
      return scene.stage === "drum" ? { src: img(R.closed), cls: "idle" } : { src: img(FILE[item]), cls: "ghost", label: LABEL[item] };
    }
    if (swap) {
      if (i === swap.opened) return { src: img(FILE[st.openedItem]), cls: "opened", chip: { bad: true, text: "✗" }, label: LABEL[st.openedItem] };
      if (i === swap.first) return { src: img(R.closed), cls: "sel", tag: "ALES DE TINE" };
      return { src: img(R.closed), cls: "other", tag: "CEALALTĂ" };
    }
    return { src: img(R.closed), cls: sel === i ? "sel" : "idle" };
  }

  let line;
  if (scene?.stage === "reveal") line = scene.pick.good ? `${pickLine(LINES.good, round)} +${scene.pick.pts} PCT.` : LINES.bad[scene.pick.item];
  else if (scene) line = "Hai să vedem...";
  else if (swap) line = `${LINES.open[st.openedItem] || "Uite unul rău."} ${LINES.ask}`;
  else line = LINES.intro[round];

  return (
    <div style={S.root}>
      <style>{fontFaces(fontBase) + CSS}</style>
      <img src={img("fundal")} alt="" style={S.bg} />
      <div style={S.shade} />

      <div style={S.head}>
        <div>
          <div className="mh-title">MAHMUREALA</div>
          <div style={S.step}>{!st ? "" : done ? "Dimineața s-a terminat" : `Runda ${round + 1} din 3 · ${R.name}`}</div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" style={S.round} onClick={onMute} aria-label="Sunet">{soundOn ? "🔊" : "🔇"}</button>
          {onClose && <button type="button" style={S.round} onClick={onClose} aria-label="Închide">✕</button>}
        </div>
      </div>

      {st && entered && !done && (
        <>
          <div style={S.hud}>
            {MAHMUR_ROUNDS.map((r, i) => { const p = st.picks.find((x) => x.round === i) || (scene && scene.stage === "reveal" && scene.pick.round === i ? scene.pick : null); return <span key={r.id} style={{ ...S.dot, ...(p ? (p.good ? S.dotGood : S.dotBad) : i === round ? S.dotNow : null) }}>{p ? (p.good ? `+${r.pts}` : "✗") : r.pts}</span>; })}
            <b style={S.hudPts}>{scene?.stage === "reveal" ? scene.next.points : st.points}<small> / {MAHMUR_MAX} PCT</small></b>
          </div>
          <div style={S.bubbleWrap}><div style={S.bubble} key={line}><b style={{ color: TEAM_COLOR[team] }}>{hostName}:</b> {line}</div></div>
          <div style={S.banner}><div className="mh-room">{R.name}</div><div style={S.bannerSub}>{R.what} · leacul bun = <b style={{ color: "#FBE3A0" }}>+{R.pts} PCT</b></div></div>
          <img className={`mh-host ${scene?.stage === "reveal" ? (scene.pick.good ? "sad" : "laugh") : ""}`} src={img(`maimuta_${team}_stand`)} alt={hostName} />
          <div style={S.row}>
            {[0, 1, 2].map((i) => {
              const v = slot(i);
              const can = !scene && !busy && st.phase === "pick";
              return (
                <button key={i} type="button" className={`mh-slot ${v.cls}`} disabled={!can} onClick={() => { unlockAudio(); setSel(i); snd("sfx_tap", 0.5); }} aria-label={`Leacul ${i + 1}`}>
                  {v.tag && <span className={`mh-tag ${v.cls}`}>{v.tag}</span>}
                  <img key={v.src} src={v.src} alt="" className="mh-img" />
                  {v.chip && <span className={`mh-chip ${v.chip.bad ? "bad" : "good"}`}>{v.chip.text}</span>}
                  {v.label && <span className="mh-label">{v.label}</span>}
                </button>
              );
            })}
          </div>
          {!scene && (
            <div style={S.panel}>
              {err && <div style={S.err}>{err}</div>}
              {st.phase === "swap" ? (
                <div style={{ display: "flex", gap: 8 }}>
                  <button type="button" style={{ ...S.btn, ...S.stay }} disabled={busy} onClick={() => decide(false)}>RĂMÂN LA ASTA</button>
                  <button type="button" style={{ ...S.btn, ...S.gold }} disabled={busy} onClick={() => decide(true)}>SCHIMB PE CEALALTĂ</button>
                </div>
              ) : (
                <button type="button" style={{ ...S.btn, ...S.gold, ...(sel == null ? S.off : null) }} disabled={sel == null || busy} onClick={choose}>{sel == null ? "ALEGE UN LEAC" : "IAU ASTA!"}</button>
              )}
            </div>
          )}
          {scene?.stage === "reveal" && <div style={S.tap} onClick={() => next(scene.next)}>Atinge ca să continui</div>}
        </>
      )}

      {done && entered && (
        <div style={S.card}>
          {me?.figureCode && <img src={`${figureBase}/${me.figureCode}_${st.points >= 15 ? "victorie" : st.points === 0 ? "infrangere" : "neutru"}.webp`} alt="" style={S.cardFig} />}
          <div className="mh-cardTitle">{st.points === MAHMUR_MAX ? "TREAZ CA UN CLOPOȚEL!" : st.points === 0 ? "ÎNGROPAT ÎN CONFETTI" : st.points >= 15 ? "TE-AI ÎNVIAT!" : "MAI DORMI PUȚIN"}</div>
          <div style={S.cardPts}>+{st.points}<small> PCT</small></div>
          <div style={S.sum}>
            {st.picks.map((p) => (
              <div key={p.round} style={S.sumRow}>
                <span>{MAHMUR_ROUNDS[p.round].name} · {p.switched ? "ai schimbat" : "ai rămas"} → {LABEL[p.item]}</span>
                <b style={{ color: p.good ? "#8BD957" : "#ff8a8a", whiteSpace: "nowrap" }}>{p.good ? `+${p.pts}` : "0"}</b>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }}>
            {onReplay && <button type="button" style={{ ...S.btn, ...S.gold }} onClick={onReplay}>JOACĂ DIN NOU</button>}
            {onClose && <button type="button" style={{ ...S.btn, ...S.ghost }} onClick={onClose}>Închide</button>}
          </div>
        </div>
      )}

      {!entered && (
        <div style={S.intro}>
          <div style={S.introCard}>
            <img src={img(`maimuta_${team}_sit`)} alt="" style={S.introImg} />
            <div className="mh-title big">MAHMUREALA</div>
            <div style={S.introSub}>Dimineața de 1 ianuarie</div>
            <p style={S.introP}>3 runde, câte 3 leacuri ascunse — doar unul e bun (<b>5, 5 și 10 PCT</b>). După ce alegi, maimuța {team === "grinch" ? "Grinch" : "Santa"} îți arată unul rău și te întreabă: <b>rămâi sau schimbi?</b></p>
            {err && <div style={S.err}>{err}</div>}
            <button type="button" style={{ ...S.btn, ...S.gold, width: "100%" }} disabled={!view} onClick={enter}>TREZEȘTE-TE</button>
            {onClose && <button type="button" style={{ ...S.btn, ...S.ghost, width: "100%", marginTop: 8 }} onClick={onClose}>Închide</button>}
          </div>
        </div>
      )}
    </div>
  );
}

const S = {
  root: { position: "relative", width: "100%", height: "100%", overflow: "hidden", background: "#0b0d14", color: "#F5F1E6", fontFamily: "PNInter, Inter, system-ui, sans-serif", userSelect: "none" },
  bg: { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 30%" },
  shade: { position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(6,8,14,.65) 0%, rgba(6,8,14,.15) 22%, rgba(6,8,14,.1) 45%, rgba(6,8,14,.75) 68%, rgba(6,8,14,.95) 100%)" },
  head: { position: "absolute", left: 0, right: 0, top: 0, zIndex: 20, display: "flex", justifyContent: "space-between", alignItems: "flex-start", padding: "18px 12px 0 14px" },
  step: { marginTop: 4, fontSize: 12.5, fontWeight: 600, color: "#E9E2CF", textShadow: "0 1px 4px #000" },
  round: { width: 42, height: 42, borderRadius: "50%", border: "1px solid rgba(255,255,255,.25)", background: "rgba(10,12,20,.55)", fontSize: 18, color: "#fff", cursor: "pointer" },
  hud: { position: "absolute", left: 12, right: 12, top: 78, zIndex: 12, display: "flex", alignItems: "center", gap: 6, padding: "8px 12px", borderRadius: 16, background: "rgba(8,10,18,.6)", border: "1px solid rgba(255,255,255,.1)", backdropFilter: "blur(4px)" },
  dot: { minWidth: 38, height: 30, borderRadius: 15, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 800, background: "rgba(255,255,255,.12)", color: "#cfc6ad", padding: "0 6px" },
  dotNow: { background: "rgba(251,227,160,.22)", color: "#FBE3A0", boxShadow: "0 0 0 2px rgba(251,227,160,.6) inset" },
  dotGood: { background: "#3f7a2a", color: "#eaffd9" },
  dotBad: { background: "#5a2a2a", color: "#ffd0d0" },
  hudPts: { marginLeft: "auto", fontFamily: "PNOswald, Oswald, sans-serif", fontSize: 26, color: "#fff" },
  bubbleWrap: { position: "absolute", left: 12, right: 12, top: 132, zIndex: 13, display: "flex", justifyContent: "center" },
  bubble: { maxWidth: 440, background: "#FFFDF6", color: "#151515", border: "3px solid #151515", borderRadius: 18, padding: "9px 13px", fontWeight: 700, fontSize: 15, lineHeight: 1.35, boxShadow: "0 8px 0 rgba(0,0,0,.35)", animation: "mhPopB .35s cubic-bezier(.3,1.7,.55,1) both" },
  banner: { position: "absolute", left: 14, bottom: 330, zIndex: 11, maxWidth: "56%" },
  bannerSub: { fontSize: 13, fontWeight: 700, color: "#E9E2CF", textShadow: "0 1px 4px #000", marginTop: 2 },
  row: { position: "absolute", left: 6, right: 6, bottom: 132, zIndex: 14, display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 6, alignItems: "end" },
  panel: { position: "absolute", left: 10, right: 10, bottom: "calc(10px + env(safe-area-inset-bottom,0px))", zIndex: 22, borderRadius: 20, padding: 12, background: "linear-gradient(180deg, rgba(14,16,26,.8), rgba(8,9,16,.92))", border: "1px solid rgba(255,255,255,.12)" },
  btn: { width: "100%", minHeight: 52, borderRadius: 14, border: 0, fontWeight: 900, fontSize: 15, letterSpacing: ".03em", cursor: "pointer", fontFamily: "PNOswald, Oswald, sans-serif", lineHeight: 1.1, padding: "6px 8px" },
  gold: { background: "linear-gradient(180deg,#FBE3A0,#D7A63C)", color: "#24170a", boxShadow: "0 4px 0 #8c6219" },
  stay: { background: "linear-gradient(180deg,#9FD3FF,#4A8FD6)", color: "#0b1a2c", boxShadow: "0 4px 0 #2a5a8c" },
  ghost: { background: "rgba(255,255,255,.08)", color: "#eee", border: "1px solid rgba(255,255,255,.2)", minHeight: 44 },
  off: { opacity: 0.55 },
  err: { color: "#FF9A9A", fontSize: 13, textAlign: "center", marginBottom: 6 },
  tap: { position: "absolute", left: 0, right: 0, bottom: 44, zIndex: 22, textAlign: "center", fontSize: 13, color: "#cfc6ad" },
  card: { position: "absolute", left: 10, right: 10, bottom: "calc(10px + env(safe-area-inset-bottom,0px))", zIndex: 26, borderRadius: 22, padding: 16, background: "linear-gradient(180deg, rgba(24,28,40,.95), rgba(8,9,14,.97))", border: "1px solid rgba(243,213,126,.55)", animation: "mhUp .6s cubic-bezier(.2,1.3,.5,1) both" },
  cardFig: { position: "absolute", right: 4, top: -120, height: 190, width: "auto", filter: "drop-shadow(0 10px 12px rgba(0,0,0,.6))" },
  cardPts: { fontSize: 52, fontWeight: 900, color: "#fff", fontFamily: "PNOswald, Oswald, sans-serif" },
  sum: { display: "flex", flexDirection: "column", gap: 4, marginTop: 6 },
  sumRow: { display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12.5, background: "rgba(255,255,255,.05)", borderRadius: 8, padding: "6px 8px" },
  intro: { position: "absolute", inset: 0, zIndex: 40, display: "flex", alignItems: "center", justifyContent: "center", padding: 18, background: "radial-gradient(ellipse at 50% 40%, rgba(5,7,14,.35), rgba(5,7,14,.85))" },
  introCard: { width: "100%", maxWidth: 400, textAlign: "center", padding: "18px 18px 18px", borderRadius: 26, background: "linear-gradient(180deg, rgba(24,28,40,.9), rgba(8,9,14,.95))", border: "1px solid rgba(243,213,126,.45)" },
  introImg: { height: 170, width: "auto", marginTop: -6, filter: "drop-shadow(0 10px 12px rgba(0,0,0,.6))" },
  introSub: { fontSize: 13, letterSpacing: ".1em", textTransform: "uppercase", color: "#cfc6ad", fontWeight: 600 },
  introP: { fontSize: 15, lineHeight: 1.45, color: "#EDE6D3", margin: "12px 0 14px" },
};

const CSS = `
.mh-title{padding-bottom:3px;font:700 23px/1.25 PNOswald,Oswald,sans-serif;letter-spacing:.05em;background:linear-gradient(180deg,#FFF1C2,#E2B04A 60%,#B9832A);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 2px 6px rgba(0,0,0,.7))}
.mh-title.big{font-size:36px;margin-top:4px}
.mh-room{font:700 34px/1.05 PNOswald,Oswald,sans-serif;letter-spacing:.04em;color:#fff;text-shadow:0 3px 0 #000,0 0 18px rgba(0,0,0,.8)}
.mh-cardTitle{padding-bottom:3px;font:700 24px/1.25 PNOswald,Oswald,sans-serif;letter-spacing:.04em;background:linear-gradient(180deg,#FFF1C2,#E2B04A 60%,#B9832A);-webkit-background-clip:text;background-clip:text;color:transparent;max-width:64%}
.mh-host{position:absolute;right:-3%;bottom:300px;height:min(36vh,330px);width:auto;z-index:10;filter:drop-shadow(0 12px 14px rgba(0,0,0,.7));animation:mhIn .6s both;transform-origin:50% 100%}
.mh-host.laugh{animation:mhLaugh .5s ease-in-out 3}
.mh-host.sad{filter:drop-shadow(0 12px 14px rgba(0,0,0,.7)) grayscale(.35)}
.mh-slot{position:relative;background:none;border:0;padding:26px 0 30px;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;-webkit-tap-highlight-color:transparent;min-height:170px}
.mh-slot:disabled{cursor:default}
.mh-img{width:94%;max-height:128px;object-fit:contain;filter:drop-shadow(0 10px 10px rgba(0,0,0,.65));transition:transform .25s,filter .25s,opacity .25s;animation:mhFlip .45s cubic-bezier(.3,1.4,.5,1) both}
.mh-slot.sel .mh-img{transform:translateY(-12px) scale(1.06);filter:drop-shadow(0 0 16px rgba(255,214,102,.95))}
.mh-slot.other .mh-img{filter:drop-shadow(0 0 12px rgba(159,211,255,.8))}
.mh-slot.drum .mh-img{animation:mhPulse .35s ease-in-out infinite alternate}
.mh-slot.good .mh-img{transform:translateY(-16px) scale(1.12);filter:drop-shadow(0 0 22px rgba(139,217,87,1))}
.mh-slot.bad .mh-img{animation:mhShake .1s linear 6;filter:drop-shadow(0 0 16px rgba(255,60,60,.9))}
.mh-slot.opened .mh-img{opacity:.6;filter:grayscale(.4) drop-shadow(0 8px 8px rgba(0,0,0,.6))}
.mh-slot.ghost .mh-img{opacity:.55;transform:scale(.92)}
.mh-tag{position:absolute;top:2px;left:50%;transform:translateX(-50%);padding:4px 8px;border-radius:999px;font:700 11px/1 PNInter,Inter,sans-serif;letter-spacing:.05em;white-space:nowrap}
.mh-tag.sel{background:#FBE3A0;color:#24170a}
.mh-tag.other{background:#9FD3FF;color:#0b1a2c}
.mh-chip{position:absolute;top:0;left:50%;transform:translateX(-50%);padding:6px 10px;border-radius:999px;font:700 15px/1 PNOswald,Oswald,sans-serif;white-space:nowrap;animation:mhPop .35s cubic-bezier(.3,1.7,.55,1) both}
.mh-chip.good{background:linear-gradient(180deg,#B8F08A,#4E9A2C);color:#0d2004;box-shadow:0 0 20px rgba(139,217,87,.7)}
.mh-chip.bad{background:linear-gradient(180deg,#FF8A8A,#B82C2C);color:#fff}
.mh-label{position:absolute;bottom:0;left:2px;right:2px;text-align:center;font:700 11.5px/1.2 PNInter,Inter,sans-serif;color:#F5F1E6;text-shadow:0 1px 3px #000}
@keyframes mhPop{0%{transform:translateX(-50%) scale(.5);opacity:0}100%{transform:translateX(-50%) scale(1);opacity:1}}
@keyframes mhPopB{0%{transform:scale(.5);opacity:0}100%{transform:scale(1);opacity:1}}
@keyframes mhFlip{0%{transform:scaleX(0);opacity:.2}100%{transform:scaleX(1);opacity:1}}
@keyframes mhPulse{0%{transform:scale(1)}100%{transform:scale(1.07) translateY(-6px)}}
@keyframes mhIn{0%{transform:translateX(40px);opacity:0}100%{transform:none;opacity:1}}
@keyframes mhUp{0%{transform:translateY(110%)}100%{transform:none}}
@keyframes mhLaugh{0%,100%{transform:rotate(0)}50%{transform:rotate(-4deg) translateY(-6px)}}
@keyframes mhShake{0%,100%{transform:translateX(0)}25%{transform:translateX(-5px) rotate(-3deg)}75%{transform:translateX(5px) rotate(3deg)}}
`;
