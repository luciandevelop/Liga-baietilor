import { useEffect, useMemo, useState } from "react";
import { useSeasonCast } from "./SeasonIdentity";
import { figureCodeOf } from "./XmasMiciHub";
import ShowNumber, { HostBadge, OpeningLines } from "./ShowNumber";
import { primeShowAudio } from "./ShowStage";
import { DISTINCTION_LINES, MOMENT_LINES, fillShow, pickStable } from "./showLines";
import { EDITIONS, HOST_NAME, SHOW_NAME, SHOW_SUB, TROPHY_BONUS, edition as edMeta, membersOf, votePhase } from "../services/showConfig";
import { computeShow, editionMoments } from "../services/showEngine";
import { getShow, loadShowData, sendShowVote, showErrorText } from "../services/showService";
import { refreshGate } from "./ShowGate";

// ══════════════════════════════════════════════════════════════════
// 📺 RĂZBOIUL SĂRBĂTORILOR — ecranul jucătorilor (Surpriza Mare, Etapa 4).
// Cele 4 ediții (cea curentă colorată), votul capilor de afiș, deschiderea cu numerele
// artistice, emisiunea LIVE (bara Santa–Grinch + rezumatul), Marele Verdict și trofeul.
// `source` permite demo-ul local (fără server).
// ══════════════════════════════════════════════════════════════════
const TEAM = {
  santa: { label: "TEAM SANTA", c: "#FF5A5F", c2: "#B3121F", glow: "rgba(255,90,95,.45)", mascot: "/s4/mascota_santa.webp" },
  grinch: { label: "TEAM GRINCH", c: "#7BD957", c2: "#1E7A3A", glow: "rgba(123,217,87,.45)", mascot: "/s4/mascota_grinch.webp" },
};
const ED_BG = {
  1: "linear-gradient(160deg, #3b2a0c 0%, #140d05 60%)",
  2: "linear-gradient(160deg, #4a1015 0%, #0f2416 70%)",
  3: "linear-gradient(160deg, #2c1150 0%, #0d0820 70%)",
  4: "linear-gradient(160deg, #11305c 0%, #0a0f1f 70%)",
};
const fmt = (ms) => new Date(ms).toLocaleString("ro-RO", { timeZone: "Europe/Bucharest", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const f1 = (x) => (Math.round(x * 10) / 10).toLocaleString("ro-RO");
const DEFAULT_SOURCE = { getShow, sendShowVote, loadShowData };

export default function RazboiulScreen({ gameweekId, uid, profiles = {}, resolved, myResult, source = DEFAULT_SOURCE, castOverride = null, nowOverride = null, codeOverride = null, figureBase = "/s4/personaje", assetRoot = "" }) {
  const live = useSeasonCast();
  const cfg = live.cfg;
  const cast = castOverride || live.cast || {};
  const [srv, setSrv] = useState(null);
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const [sel, setSel] = useState(null);         // ediția deschisă pe ecran
  const [picks, setPicks] = useState([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [numbers, setNumbers] = useState(null);
  // Numerele văzute (ca la story): scorul unei ediții apare abia după ce ai ajuns la capătul numerelor ei (SKIP e voie).
  const seenKey = (n) => `pl_show_seen_${gameweekId}_${uid}_${n}`;
  const [seenTick, setSeenTick] = useState(0);
  const isSeen = (n) => { try { return localStorage.getItem(seenKey(n)) === "1"; } catch { return true; } };
  const markSeen = (n) => { try { localStorage.setItem(seenKey(n), "1"); } catch { /* fără stocare: nu blocăm */ } setSeenTick((x) => x + 1); };
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    Promise.all([source.getShow(gameweekId), source.loadShowData(gameweekId, tick > 0)]).then(([s, d]) => {
      if (!alive) return;
      if (!s?.ok) { setErr(showErrorText(s?.error)); return; }
      setErr(""); setSrv(s); setData(d);
      if (s.open?.myVote) setPicks(s.open.myVote);
    }).catch(() => alive && setErr(showErrorText("network")));
    return () => { alive = false; };
  }, [gameweekId, tick]); // eslint-disable-line react-hooks/exhaustive-deps

  const now = nowOverride ?? srv?.now ?? Date.now();
  const capiByN = useMemo(() => Object.fromEntries(Object.entries(srv?.capi || {}).map(([n, c]) => [Number(n), c])), [srv]);
  const show = useMemo(() => (srv && data ? computeShow({ editions: srv.editions, capiByN, cast, matchPoints: data.matchPoints, matches: data.matches, seed: gameweekId }) : null), [srv, data, capiByN, cast, gameweekId]);
  const charOf = (u) => cfg.characters.find((c) => c.id === cast[u]?.character) || null;
  const nameOf = (u) => charOf(u)?.name || profiles[u]?.nickname || "?";
  const nickOf = (u) => profiles[u]?.nickname || "";
  const figureOf = (u, pose = "neutru") => `${figureBase}/${(codeOverride ? codeOverride(u) : figureCodeOf(cast[u]?.avatarId)) || "x"}_${pose}.webp`;

  // Ediția „curentă”: cea cu vot deschis, altfel prima neterminată, altfel ultima.
  const current = useMemo(() => {
    if (!srv || !show) return 1;
    // întâi ediția cu capi aleși ale cărei numere nu le-ai văzut, apoi cea în desfășurare, apoi votul deschis
    const unseen = show.editions.find((e) => capiByN[e.n] && !isSeen(e.n));
    if (unseen) return unseen.n;
    const live = show.editions.find((e) => capiByN[e.n] && !e.finished);
    if (live) return live.n;
    if (srv.open) return srv.open.n;
    const next = show.editions.find((e) => !e.finished);
    return next ? next.n : 4;
  }, [srv, show, capiByN, seenTick]); // eslint-disable-line react-hooks/exhaustive-deps
  const viewN = sel || current;
  const lockedAny = Object.keys(capiByN || {}).some((n) => !isSeen(Number(n)));

  if (err) return <div style={st.err}>{err}</div>;
  if (!srv || !show) return <div style={st.loading}>Se încarcă emisiunea…</div>;

  const ed = show.editions.find((e) => e.n === viewN);
  const win = srv.windows.find((w) => w.n === viewN);
  const vPhase = votePhase(win, now);
  const capi = capiByN[viewN];
  const myTeam = srv.myTeam;
  const twice = (u) => Object.entries(capiByN).some(([n, c]) => Number(n) < viewN && [...(c.santa || []), ...(c.grinch || [])].includes(u));
  // Pornește numerele capilor unei ediții (din butonul mare, din cartonașul „🔒 Vezi numerele” sau din lacătul de sus).
  function openNumbers(n) {
    const c = capiByN[n], e = show.editions.find((x) => x.n === n);
    if (!c || !e) return;
    setSel(n);
    const queue = ["santa", "grinch"].flatMap((t) => (c[t] || []).map((u) => ({ uid: u, team: t, character: cast[u]?.character })));
    primeShowAudio("/s4/show/studio.mp3"); // pornește studioul (telefonul cere apăsarea pentru sunet)
    // studioul: taberele la pupitre (capii în față), scorul ediției și generalul spre Trofeu
    const teams = Object.fromEntries(["santa", "grinch"].map((t) => [t, membersOf(cast, t).map((u) => ({ uid: u, name: nameOf(u), img: figureOf(u), cap: (c[t] || []).includes(u) }))]));
    const studio = { teams, score: { santa: e.team.santa.score, grinch: e.team.grinch.score }, totals: show.totals, status: e.finished ? "FINAL" : `LIVE · ${e.validated}/${e.matchCount}` };
    setNumbers({ n, queue, studio });
  }
  const firstUnseen = show.editions.find((x) => capiByN[x.n] && !isSeen(x.n))?.n;

  async function vote() {
    if (picks.length !== 2 || busy) return;
    setBusy(true); setMsg("");
    const r = await source.sendShowVote(gameweekId, viewN, picks);
    setBusy(false);
    if (!r?.ok) { setMsg(showErrorText(r?.error)); return; }
    setMsg("Votul a fost salvat. Îl poți schimba până la închidere.");
    refreshGate(true); setTick((t) => t + 1);
  }
  const togglePick = (u) => setPicks((p) => (p.includes(u) ? p.filter((x) => x !== u) : p.length >= 2 ? [p[1], u] : [...p, u]));

  return (
    <div style={st.wrap}>
      {/* ── Antetul emisiunii ── */}
      <div style={st.hero}>
        <div style={st.heroTop}>
          <img src={assetRoot + TEAM.santa.mascot} alt="" style={st.mascot} />
          <div style={{ textAlign: "center", flex: 1 }}>
            <div style={st.heroTitle}>{SHOW_NAME.toUpperCase()}</div>
            <div style={st.heroSub}>{SHOW_SUB} · cu {HOST_NAME}</div>
          </div>
          <img src={assetRoot + TEAM.grinch.mascot} alt="" style={st.mascot} />
        </div>
        <div style={{ ...st.race, cursor: lockedAny ? "pointer" : "default" }} onClick={() => { if (lockedAny && firstUnseen) openNumbers(firstUnseen); }}>
          <div style={{ ...st.raceSide, color: TEAM.santa.c }}>{lockedAny ? "🔒" : show.totals.santa}<small> PCT</small></div>
          <div style={st.raceMid}>🏆 TROFEUL<br /><small>{lockedAny ? "▶ apasă și vezi numerele" : show.trophy ? (show.trophy === "tie" ? "egalitate · +30 fiecare" : `${TEAM[show.trophy].label} · +${TROPHY_BONUS}${show.decidedEarly ? " (deja decis)" : ""}`) : "se decide la final"}</small></div>
          <div style={{ ...st.raceSide, color: TEAM.grinch.c, textAlign: "right" }}>{lockedAny ? "🔒" : show.totals.grinch}<small> PCT</small></div>
        </div>
        {resolved && myResult?.mainPoints != null && <div style={st.final}>Rezultatul tău final: <b>{myResult.mainPoints} PCT</b></div>}
      </div>

      {/* ── Cele 4 ediții ── */}
      <div style={st.strip}>
        {EDITIONS.map((e) => {
          const r = show.editions.find((x) => x.n === e.n), w = srv.windows.find((x) => x.n === e.n);
          const isCur = e.n === current, on = e.n === viewN;
          const started = !!capiByN[e.n] || votePhase(w, now) === "open";
          const label = capiByN[e.n] && !isSeen(e.n) ? "▶ Vezi numerele" : r.finished ? (r.winner === "tie" ? `Egal · +${e.tie}` : `${TEAM[r.winner].label.split(" ")[1]} · +${e.win}`) : votePhase(w, now) === "open" ? "VOT DESCHIS" : capiByN[e.n] ? "ÎN DIRECT" : `Vine în curând · vot din ${fmt(w.opens)}`;
          return (
            <button key={e.n} type="button" onClick={() => (capiByN[e.n] && !isSeen(e.n) ? openNumbers(e.n) : setSel(e.n))} style={{ ...st.edCard, background: started || r.finished ? ED_BG[e.n] : "rgba(255,255,255,.04)", filter: started || r.finished ? "none" : "grayscale(1)", opacity: started || r.finished ? 1 : 0.7, ...(on ? st.edOn : null), ...(isCur ? st.edCur : null) }}>
              <div style={st.edN}>EDIȚIA {e.n}</div>
              <div style={st.edName}>{e.name}</div>
              <div style={st.edPts}>{e.win} PCT</div>
              <div style={{ ...st.edLabel, color: votePhase(w, now) === "open" ? "#FBE3A0" : "#cfc6ad" }}>{label}</div>
            </button>
          );
        })}
      </div>

      {/* ── Ediția aleasă ── */}
      <div style={{ ...st.panel, background: ED_BG[viewN] }}>
        <div style={st.panelHead}>
          <div>
            <div style={st.panelN}>EDIȚIA {viewN} · {ed.matchCount} meciuri</div>
            <div style={st.panelName}>{edMeta(viewN).name}</div>
          </div>
          <HostBadge n={viewN} size={46} />
        </div>

        {/* VOTUL */}
        {vPhase === "soon" && <div style={st.note}>Votul pentru capii de afiș se deschide {fmt(win.opens)} și se închide {fmt(win.closes)}.</div>}
        {vPhase === "open" && srv.open?.n === viewN && (
          <div style={st.voteBox}>
            <div style={st.voteTitle}>ALEGE 2 CAPI DE AFIȘ {edMeta(viewN).vote === "adversari" ? "DIN TABĂRA ADVERSĂ" : "DIN TABĂRA TA"}</div>
            <div style={st.voteHint}>{edMeta(viewN).vote === "adversari" ? "Votezi adversarii în care ai cea mai mică încredere. Punctele lor contează dublu pentru tabăra lor." : "Votezi coechipierii în care ai cea mai mare încredere. Punctele lor contează dublu pentru tabăra voastră."}</div>
            <div style={st.voteMeta}>Se închide {fmt(win.closes)} · au votat {srv.counts?.[viewN] || 0} jucători</div>
            <div style={st.grid}>
              {(srv.open.candidates || []).map((u) => {
                const on = picks.includes(u);
                return (
                  <button key={u} type="button" onClick={() => togglePick(u)} style={{ ...st.cand, ...(on ? st.candOn : null) }}>
                    <img src={figureOf(u)} alt="" style={st.candImg} onError={(e) => { e.currentTarget.style.visibility = "hidden"; }} />
                    <div style={st.candName}>{nameOf(u)}</div>
                    <div style={st.candNick}>{nickOf(u)}</div>
                    {on && <div style={st.candTick}>✓</div>}
                  </button>
                );
              })}
            </div>
            {msg && <div style={st.msg}>{msg}</div>}
            <button type="button" style={{ ...st.primary, ...(picks.length === 2 ? null : st.off) }} disabled={picks.length !== 2 || busy} onClick={vote}>
              {busy ? "Se salvează…" : srv.open.myVote ? "SCHIMBĂ VOTUL" : picks.length === 2 ? "TRIMITE VOTUL" : `MAI ALEGE ${2 - picks.length}`}
            </button>
            {srv.open.myVote && <div style={st.voted}>Votul tău: <b>{srv.open.myVote.map(nameOf).join(" și ")}</b></div>}
          </div>
        )}

        {/* DESCHIDEREA: capii de afiș */}
        {capi && (
          <>
            <OpeningLines n={viewN} />
            <div style={st.capiTitle}>CAPII DE AFIȘ</div>
            <div style={st.capiRow}>
              {["santa", "grinch"].map((t) => (
                <div key={t} style={{ ...st.capiTeam, borderColor: TEAM[t].c }}>
                  <div style={{ ...st.capiTeamName, color: TEAM[t].c }}>{TEAM[t].label}</div>
                  <div style={{ display: "flex", gap: 6, justifyContent: "center" }}>
                    {(capi[t] || []).map((u) => (
                      <div key={u} style={st.cap}>
                        <img src={figureOf(u, "victorie")} alt="" style={st.capImg} />
                        <div style={st.capName}>{nameOf(u)}</div>
                        <div style={st.capPts}>{isSeen(viewN) ? `${f1(ed.pts[u] || 0)} p · ×2` : "🔒 · ×2"}</div>
                        {twice(u) && <div style={st.capTwice}>A DOUA OARĂ!</div>}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <button type="button" style={st.primary} onClick={() => openNumbers(viewN)}>▶ NUMERELE ARTISTICE ALE CAPILOR</button>
            <VotesReveal capi={capi} nameOf={nameOf} />
          </>
        )}

        {/* LIVE + VERDICT */}
        {capi && !isSeen(viewN) && (
          <div style={st.lockCard}>
            🔒 <b>Scorul ediției apare după ce vezi numerele capilor de afiș.</b>
            <div style={{ fontSize: 12.5, opacity: .85, marginTop: 4 }}>Poți da SKIP, dar trebuie să ajungi până la capăt.</div>
            <button type="button" style={{ ...st.primary, marginTop: 10 }} onClick={() => openNumbers(viewN)}>▶ VEZI NUMERELE</button>
          </div>
        )}
        {capi && isSeen(viewN) && (
          <>
            <ScoreBar ed={ed} />
            {ed.finished ? <Verdict ed={ed} nameOf={nameOf} figureOf={figureOf} /> : <div style={st.note}>Meciuri validate: {ed.validated} din {ed.matchCount}. Scorul taberei = (punctele tuturor + punctele capilor) / {ed.team.santa.members || 8}.</div>}
            <Moments ed={ed} capi={capi} cast={cast} nameOf={nameOf} figureOf={figureOf} matches={data.matches} />
          </>
        )}
        {!capi && vPhase !== "open" && vPhase !== "soon" && <div style={st.note}>Se aleg capii de afiș…</div>}
      </div>

      {myTeam && <div style={st.teamNote}>Joci pentru <b style={{ color: TEAM[myTeam].c }}>{TEAM[myTeam].label}</b>. Ediția câștigată aduce puncte tuturor membrilor taberei; trofeul: +{TROPHY_BONUS} pentru fiecare.</div>}

      {numbers && <ShowNumber queue={numbers.queue} edition={numbers.n} studio={numbers.studio} onDone={() => markSeen(numbers.n)} figureOf={figureOf} nameOf={nameOf} again={Object.fromEntries(numbers.queue.map((q) => [q.uid, twice(q.uid)]))} onClose={() => setNumbers(null)} />}
    </div>
  );
}

function ScoreBar({ ed }) {
  const s = ed.team.santa.score, g = ed.team.grinch.score, tot = s + g;
  const pct = tot > 0 ? (s / tot) * 100 : 50;
  return (
    <div style={st.bar}>
      <div style={st.barHead}><span style={{ color: TEAM.santa.c }}>SANTA {f1(s)}</span><span style={st.barMid}>{ed.finished ? "FINAL" : "LIVE"}</span><span style={{ color: TEAM.grinch.c }}>{f1(g)} GRINCH</span></div>
      <div style={st.barTrack}>
        <div style={{ ...st.barFillS, width: `${pct}%` }} />
        <div style={{ ...st.barFillG, width: `${100 - pct}%` }} />
        <div style={{ ...st.barKnob, left: `calc(${pct}% - 14px)` }}>⚔️</div>
      </div>
    </div>
  );
}

function Verdict({ ed, nameOf, figureOf }) {
  const w = ed.winner;
  const line = w === "tie" ? pickStable(MOMENT_LINES.final_tie, ed.n) : pickStable(MOMENT_LINES[`final_${w}`], ed.n);
  return (
    <div style={st.verdict}>
      <div style={st.verdictKicker}>MARELE VERDICT</div>
      <div style={{ ...st.verdictWin, color: w === "tie" ? "#FBE3A0" : TEAM[w].c }}>{w === "tie" ? "EGALITATE" : `${TEAM[w].label} CÂȘTIGĂ`}</div>
      <div style={st.verdictPts}>{w === "tie" ? `+${edMeta(ed.n).tie} PCT pentru toți` : `+${edMeta(ed.n).win} PCT pentru fiecare membru`}</div>
      <div style={st.miniBubble}><b style={{ color: "#C99A2E" }}>{HOST_NAME}:</b> {line}</div>
      {ed.distinctions && (
        <div style={st.distRow}>
          {["omul", "teapa", "erou"].map((k) => {
            const u = ed.distinctions[k]; if (!u) return null;
            return (
              <div key={k} style={st.dist}>
                <img src={figureOf(u, k === "teapa" ? "infrangere" : "victorie")} alt="" style={st.distImg} />
                <div style={st.distTitle}>{DISTINCTION_LINES[k].title}</div>
                <div style={st.distName}>{nameOf(u)} · {f1(ed.pts[u] || 0)} p</div>
                <div style={st.distText}>{fillShow(pickStable(DISTINCTION_LINES[k].text, `${ed.n}${k}`), { name: nameOf(u) })}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Moments({ ed, capi, cast, nameOf, figureOf, matches }) {
  const list = editionMoments({ result: ed, capi, cast });
  if (!list.length) return null;
  const mName = (id) => { const m = matches.find((x) => x.id === id); return m ? `${m.homeTeam} – ${m.awayTeam}` : ""; };
  const vote = edMeta(ed.n).vote;
  return (
    <div style={st.moments}>
      <div style={st.momentsTitle}>REZUMATUL EMISIUNII</div>
      {list.slice().reverse().slice(0, 30).map((m, k) => {
        const key = `${ed.n}_${m.type}_${m.matchId}_${m.uid || m.team}`;
        const pool = m.type === "cap_zero" ? MOMENT_LINES[`cap_zero_${vote}`] : m.type === "final" ? MOMENT_LINES[`final_${m.team || "tie"}`] : MOMENT_LINES[m.type];
        const txt = fillShow(pickStable(pool, key), { name: m.uid ? nameOf(m.uid) : "", team: m.team ? TEAM[m.team].label : m.uid && cast[m.uid]?.team ? TEAM[cast[m.uid].team].label : "" });
        return (
          <div key={k} style={st.moment}>
            {m.uid ? <img src={figureOf(m.uid, m.type === "cap_zero" ? "infrangere" : "victorie")} alt="" style={st.momentImg} /> : <div style={st.momentIcon}>{m.type === "final" ? "🏆" : m.type === "revenire" ? "🔥" : "📣"}</div>}
            <div style={{ flex: 1 }}>
              <div style={st.momentTag}>{TAGS[m.type]}{m.matchId ? ` · ${mName(m.matchId)}` : ""}</div>
              <div style={st.momentTxt}>{txt}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
const TAGS = { exact: "SCOR EXACT", exact_cap: "CAP DE AFIȘ · SCOR EXACT", lup: "🐺 LUPUL SINGURATIC", cap_zero: "CAP DE AFIȘ FĂRĂ PUNCTE", lider: "SCHIMBARE DE LIDER", revenire: "REVENIRE SPECTACULOASĂ", final: "FINALUL EDIȚIEI" };

// Votul e secret: jucătorii văd doar tragerile la sorți (dacă au fost), nu cine pe cine a votat.
function VotesReveal({ capi, nameOf }) {
  const [open, setOpen] = useState(false);
  if (!capi?.draws?.length) return null;
  return (
    <div style={{ marginTop: 8 }}>
      <button type="button" style={st.link} onClick={() => setOpen((o) => !o)}>{open ? "▲ Ascunde" : "🎲 Trageri la sorți"}</button>
      {open && (
        <div style={st.votesList}>
          {(capi.draws || []).map((d, k) => <div key={k} style={st.drawRow}>🎲 {d.reason === "egalitate" ? `Egalitate la ${d.votes} voturi` : "Fără voturi"} ({d.team === "santa" ? "Santa" : "Grinch"}): tras la sorți {d.picked.map(nameOf).join(", ")} dintre {d.among.map(nameOf).join(", ")}</div>)}
        </div>
      )}
    </div>
  );
}

const st = {
  lockCard: { marginTop: 14, padding: "14px 14px 12px", borderRadius: 14, background: "rgba(0,0,0,.35)", border: "1px solid rgba(251,227,160,.35)", color: "#FBE3A0", fontSize: 14, textAlign: "center" },
  wrap: { display: "flex", flexDirection: "column", gap: 12, color: "#F5F1E6" },
  loading: { padding: 20, textAlign: "center", color: "#cfc6ad" },
  err: { padding: 14, color: "#FFB4B4", background: "rgba(255,80,80,.08)", borderRadius: 12 },
  hero: { borderRadius: 20, padding: 14, background: "radial-gradient(ellipse at top, #3b2a0c, #0d0904 75%)", border: "1px solid rgba(243,213,126,.45)", boxShadow: "0 12px 30px rgba(0,0,0,.5)" },
  heroTop: { display: "flex", alignItems: "center", gap: 8 },
  mascot: { width: 50, height: 50, borderRadius: "50%", objectFit: "cover", border: "2px solid rgba(243,213,126,.6)" },
  heroTitle: { fontSize: 21, fontWeight: 900, letterSpacing: ".05em", background: "linear-gradient(180deg,#FFF1C2,#E2B04A 60%,#B9832A)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" },
  heroSub: { fontSize: 11.5, color: "#cfc6ad", letterSpacing: ".06em" },
  race: { display: "flex", alignItems: "center", marginTop: 10, gap: 6 },
  raceSide: { flex: 1, fontSize: 28, fontWeight: 900 },
  raceMid: { flex: 1.2, textAlign: "center", fontSize: 13, fontWeight: 900, color: "#FBE3A0", lineHeight: 1.2 },
  final: { marginTop: 8, textAlign: "center", color: "#8BD957", fontSize: 14 },
  strip: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 },
  edCard: { textAlign: "left", borderRadius: 14, padding: "10px 10px", border: "1px solid rgba(255,255,255,.12)", color: "#F5F1E6", cursor: "pointer", fontFamily: "inherit", minHeight: 96 },
  edOn: { boxShadow: "0 0 0 2px #FBE3A0" },
  edCur: { borderColor: "rgba(243,213,126,.7)" },
  edN: { fontSize: 10.5, fontWeight: 800, letterSpacing: ".12em", color: "#FBE3A0" },
  edName: { fontSize: 14, fontWeight: 900, lineHeight: 1.15, marginTop: 2 },
  edPts: { fontSize: 11.5, color: "#cfc6ad", marginTop: 2 },
  edLabel: { fontSize: 11.5, fontWeight: 800, marginTop: 6 },
  panel: { borderRadius: 18, padding: 14, border: "1px solid rgba(255,255,255,.12)", display: "flex", flexDirection: "column", gap: 10 },
  panelHead: { display: "flex", justifyContent: "space-between", alignItems: "center" },
  panelN: { fontSize: 11, fontWeight: 800, letterSpacing: ".12em", color: "#FBE3A0" },
  panelName: { fontSize: 20, fontWeight: 900 },
  note: { fontSize: 13, color: "#d8d1bf", background: "rgba(0,0,0,.25)", borderRadius: 12, padding: "8px 10px", lineHeight: 1.4 },
  voteBox: { background: "rgba(0,0,0,.3)", borderRadius: 14, padding: 12, display: "flex", flexDirection: "column", gap: 8 },
  voteTitle: { fontSize: 15, fontWeight: 900, letterSpacing: ".03em", color: "#FBE3A0" },
  voteHint: { fontSize: 12.5, color: "#d8d1bf", lineHeight: 1.4 },
  voteMeta: { fontSize: 12, color: "#bdb6a6" },
  grid: { display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6 },
  cand: { position: "relative", borderRadius: 12, border: "1px solid rgba(255,255,255,.14)", background: "rgba(255,255,255,.05)", padding: "6px 4px", color: "#F5F1E6", cursor: "pointer", fontFamily: "inherit", display: "flex", flexDirection: "column", alignItems: "center" },
  candOn: { border: "2px solid #FBE3A0", background: "rgba(251,227,160,.14)" },
  candImg: { height: 74, width: "auto", objectFit: "contain" },
  candName: { fontSize: 11, fontWeight: 800, textAlign: "center", lineHeight: 1.15, marginTop: 2 },
  candNick: { fontSize: 10, color: "#bdb6a6" },
  candTick: { position: "absolute", top: 4, right: 4, width: 20, height: 20, borderRadius: 10, background: "#FBE3A0", color: "#24170a", fontWeight: 900, fontSize: 12, display: "flex", alignItems: "center", justifyContent: "center" },
  primary: { minHeight: 50, border: 0, borderRadius: 14, fontWeight: 900, fontSize: 15, letterSpacing: ".04em", color: "#24170a", background: "linear-gradient(180deg,#FBE3A0,#D7A63C)", boxShadow: "0 4px 0 #8c6219", cursor: "pointer", fontFamily: "inherit" },
  off: { opacity: 0.5 },
  msg: { fontSize: 13, color: "#FBE3A0" },
  voted: { fontSize: 13, color: "#8BD957", textAlign: "center" },
  capiTitle: { fontSize: 16, fontWeight: 900, letterSpacing: ".1em", textAlign: "center", color: "#FBE3A0", marginTop: 4 },
  capiRow: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 },
  capiTeam: { border: "1px solid", borderRadius: 14, padding: 8, background: "rgba(0,0,0,.25)" },
  capiTeamName: { fontSize: 11.5, fontWeight: 900, letterSpacing: ".1em", textAlign: "center", marginBottom: 4 },
  cap: { flex: 1, display: "flex", flexDirection: "column", alignItems: "center" },
  capImg: { height: 96, width: "auto", objectFit: "contain", filter: "drop-shadow(0 6px 8px rgba(0,0,0,.6))" },
  capName: { fontSize: 11.5, fontWeight: 800, textAlign: "center", lineHeight: 1.1 },
  capPts: { fontSize: 11, color: "#FBE3A0" },
  capTwice: { fontSize: 9.5, fontWeight: 900, color: "#24170a", background: "#FBE3A0", borderRadius: 6, padding: "1px 5px", marginTop: 2 },
  link: { background: "none", border: "none", color: "#FBE3A0", fontWeight: 700, fontSize: 13, cursor: "pointer", padding: 0, fontFamily: "inherit" },
  votesList: { marginTop: 6, display: "flex", flexDirection: "column", gap: 3, fontSize: 12.5 },
  voteRow: { color: "#e3dccb" },
  drawRow: { color: "#bdb6a6", fontStyle: "italic" },
  bar: { background: "rgba(0,0,0,.35)", borderRadius: 14, padding: "10px 10px 12px" },
  barHead: { display: "flex", justifyContent: "space-between", fontSize: 14, fontWeight: 900 },
  barMid: { fontSize: 11, color: "#FBE3A0", letterSpacing: ".14em" },
  barTrack: { position: "relative", height: 22, borderRadius: 11, overflow: "hidden", marginTop: 8, display: "flex", background: "#222" },
  barFillS: { background: "linear-gradient(90deg,#B3121F,#FF5A5F)", transition: "width .8s" },
  barFillG: { background: "linear-gradient(90deg,#7BD957,#1E7A3A)", transition: "width .8s" },
  barKnob: { position: "absolute", top: -3, width: 28, height: 28, fontSize: 18, textAlign: "center", transition: "left .8s" },
  verdict: { background: "rgba(0,0,0,.35)", borderRadius: 14, padding: 12, display: "flex", flexDirection: "column", gap: 8, alignItems: "stretch" },
  verdictKicker: { fontSize: 11, fontWeight: 800, letterSpacing: ".16em", color: "#FBE3A0", textAlign: "center" },
  verdictWin: { fontSize: 24, fontWeight: 900, textAlign: "center" },
  verdictPts: { fontSize: 13, textAlign: "center", color: "#e3dccb" },
  miniBubble: { background: "rgba(255,255,255,.06)", border: "1px solid rgba(255,255,255,.1)", borderRadius: 12, padding: "8px 10px", fontSize: 13.5, lineHeight: 1.35 },
  distRow: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6 },
  dist: { background: "rgba(255,255,255,.05)", borderRadius: 12, padding: 6, display: "flex", flexDirection: "column", alignItems: "center", gap: 2 },
  distImg: { height: 70, width: "auto", objectFit: "contain" },
  distTitle: { fontSize: 10, fontWeight: 900, letterSpacing: ".06em", color: "#FBE3A0", textAlign: "center" },
  distName: { fontSize: 11, fontWeight: 800, textAlign: "center" },
  distText: { fontSize: 10.5, color: "#d8d1bf", textAlign: "center", lineHeight: 1.3 },
  moments: { display: "flex", flexDirection: "column", gap: 6 },
  momentsTitle: { fontSize: 13, fontWeight: 900, letterSpacing: ".12em", color: "#FBE3A0" },
  moment: { display: "flex", gap: 8, alignItems: "center", background: "rgba(0,0,0,.28)", borderRadius: 12, padding: "6px 8px" },
  momentImg: { height: 46, width: 34, objectFit: "contain" },
  momentIcon: { width: 34, textAlign: "center", fontSize: 22 },
  momentTag: { fontSize: 10.5, fontWeight: 900, letterSpacing: ".06em", color: "#FBE3A0" },
  momentTxt: { fontSize: 13, lineHeight: 1.3 },
  teamNote: { fontSize: 12.5, color: "#bdb6a6", textAlign: "center" },
};
