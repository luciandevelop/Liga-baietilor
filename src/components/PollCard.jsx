import { Component, useEffect, useState } from "react";
import { getCurrentPoll, submitVote, fmtKickoff, fmtLeft, POLL_ERRORS } from "../services/pollService";
import ClubLogo from "./ClubLogo";
import { color, font, radius } from "../matchdayTheme";

// 🗳️ Votul etapei pe Home: cardul + ecranul de vot / rezultate. Votul e FINAL.
function PollCardInner() {
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    let alive = true;
    getCurrentPoll().then((d) => { if (alive) setData(d); }).catch((e) => console.error("Vot:", e));
    const t = setInterval(() => setNow(Date.now()), 30000);
    const onVoted = () => getCurrentPoll().then((d) => { if (alive) setData(d); }).catch(() => {});
    window.addEventListener("poll:voted", onVoted);
    return () => { alive = false; clearInterval(t); window.removeEventListener("poll:voted", onVoted); };
  }, []);

  const poll = data?.poll;
  if (!poll) return null;
  const isOpen = poll.status === "open" && now < poll.closesAt;
  const voted = !!data.myVote;
  if (isOpen && !voted && !data.canVote) return null; // vizitatorii nu votează

  const ask = [poll.fill.slots ? `${poll.fill.slots} meciuri pentru etapă` : null, poll.motw.pick ? "cele 3 ale săptămânii" : null].filter(Boolean).join(" și ");
  return (
    <>
      <button type="button" style={isOpen && !voted ? s.cardHot : s.card} onClick={() => setOpen(true)}>
        <div style={s.cardHead}>
          <span style={s.cardTitle}>🗳️ VOTUL ETAPEI · {poll.title}</span>
          <span style={s.cardArrow}>→</span>
        </div>
        {isOpen && !voted && <div style={s.cardText}>Alege {ask}. <b style={{ color: color.goldLight }}>Se închide în {fmtLeft(poll.closesAt - now)}.</b></div>}
        {isOpen && voted && <div style={s.cardText}>Ai votat ✓ · {data.results?.voters || 1} {data.results?.voters === 1 ? "vot" : "voturi"} până acum · vezi rezultatele</div>}
        {!isOpen && <div style={s.cardText}>Votul s-a închis · vezi rezultatele</div>}
        {isOpen && !voted && <div style={s.cardCta}>Votează acum</div>}
      </button>
      {open && <PollSheet data={data} onClose={() => setOpen(false)} onVoted={(d) => setData((prev) => ({ ...prev, ...d }))} />}
    </>
  );
}

function PollSheet({ data, onClose, onVoted, forced = false, onSkip = null }) {
  const { poll } = data;
  const [fill, setFill] = useState([]);
  const [motw, setMotw] = useState([]);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const now = Date.now();
  const isOpen = poll.status === "open" && now < poll.closesAt;
  const showResults = !!data.myVote || !isOpen;
  const results = data.results;
  const ready = fill.length === poll.fill.slots && motw.length === poll.motw.pick;

  const toggle = (list, setList, id, max) => {
    if (list.includes(id)) setList(list.filter((x) => x !== id));
    else if (list.length < max) setList([...list, id]);
  };
  async function send() {
    setBusy(true); setErr("");
    try { onVoted(await submitVote(poll.gameweekId, fill, motw)); setConfirm(false); window.dispatchEvent(new Event("poll:voted")); }
    catch (e) { setErr(POLL_ERRORS[e.message] || `N-a mers (${e.message}).`); setConfirm(false); }
    finally { setBusy(false); }
  }

  const ranked = (items, idOf, counts) => [...items].sort((a, b) => (counts?.[idOf(b)] || 0) - (counts?.[idOf(a)] || 0));
  const voters = Math.max(1, results?.voters || 0);
  const Row = ({ m, id, picked, mine, count, onClick, lead, star }) => (
    <button type="button" onClick={onClick} disabled={!onClick} style={{ ...s.row, ...(picked ? s.rowPicked : null), ...(lead ? s.rowLead : null), cursor: onClick ? "pointer" : "default" }}>
      <div style={s.rowTop}>
        <ClubLogo teamName={m.homeTeam} size={26} />
        <div style={s.rowMid}>
          <div style={s.teams}>{star ? "⭐ " : ""}{m.homeTeam} – {m.awayTeam}</div>
          <div style={s.meta}>{[m.competitionName, m.kickoffMs ? fmtKickoff(m.kickoffMs) : null].filter(Boolean).join(" · ")}</div>
        </div>
        <ClubLogo teamName={m.awayTeam} size={26} />
        {onClick && <span style={{ ...s.check, ...(picked ? s.checkOn : null) }}>{picked ? "✓" : ""}</span>}
      </div>
      {count != null && (
        <div style={s.barWrap}>
          <div style={{ ...s.bar, width: `${Math.round((count / voters) * 100)}%`, ...(lead ? s.barLead : null) }} />
          <span style={s.barTxt}>{count} {count === 1 ? "vot" : "voturi"}{mine ? " · ✓ votul tău" : ""}</span>
        </div>
      )}
    </button>
  );

  const fillCounts = results?.fill, motwCounts = results?.motw;
  const fillList = showResults ? ranked(poll.fill.candidates, (c) => c.key, fillCounts) : poll.fill.candidates;
  const motwList = showResults ? ranked(poll.motw.candidates, (c) => c.matchId, motwCounts) : poll.motw.candidates;
  const fillLeaders = new Set(fillList.slice(0, poll.fill.slots).map((c) => c.key));
  const motwLeaders = new Set(motwList.slice(0, 3).map((c) => c.matchId));

  return (
    <div style={s.overlay} role="dialog" aria-modal="true">
      <div style={s.sheet}>
        <div style={s.sheetHead}>
          <div>
            <div style={s.sheetKicker}>🗳️ VOTUL ETAPEI</div>
            <div style={s.sheetTitle}>{poll.title}</div>
            <div style={s.sheetSub}>{isOpen ? `Se închide în ${fmtLeft(poll.closesAt - now)}` : "Votul s-a închis"}{showResults && results ? ` · ${results.voters} ${results.voters === 1 ? "vot" : "voturi"}` : ""}</div>
          </div>
          {!(forced && !showResults) && <button type="button" style={s.close} onClick={onClose} aria-label="Închide">✕</button>}
        </div>

        {forced && !showResults && <div style={s.gateNote}>🔒 Întâi votezi, apoi intri în aplicație. Durează un minut.</div>}
        {forced && !showResults && onSkip && <button type="button" style={s.skip} onClick={onSkip}>Admin: votez mai târziu →</button>}
        {!showResults && <div style={s.note}>Votul e <b>final</b>: după ce îl trimiți nu se mai poate schimba. Rezultatele le vezi imediat după.</div>}

        {poll.fill.slots > 0 && (
          <section style={s.section}>
            <div style={s.secHead}>
              <span>COMPLETEAZĂ ETAPA</span>
              {!showResults ? <span style={s.counter}>{fill.length}/{poll.fill.slots}</span> : <span style={s.secHint}>intră primele {poll.fill.slots}</span>}
            </div>
            {!showResults && <div style={s.secHint2}>Alege exact {poll.fill.slots} meciuri.</div>}
            {fillList.map((c) => (
              <Row key={c.key} m={c} id={c.key}
                picked={!showResults && fill.includes(c.key)}
                onClick={!showResults ? () => toggle(fill, setFill, c.key, poll.fill.slots) : null}
                count={showResults ? fillCounts?.[c.key] || 0 : null}
                mine={data.myVote?.fill?.includes(c.key)}
                lead={showResults && fillLeaders.has(c.key)} />
            ))}
          </section>
        )}

        {poll.motw.pick > 0 && (
          <section style={s.section}>
            <div style={s.secHead}>
              <span>MECIURILE SĂPTĂMÂNII</span>
              {!showResults ? <span style={s.counter}>{motw.length}/3</span> : <span style={s.secHint}>primele 3 au punctaj dublu</span>}
            </div>
            {!showResults && <div style={s.secHint2}>Alege exact 3 din {poll.motw.candidates.length}. Punctaj dublu.</div>}
            {motwList.map((c) => (
              <Row key={c.matchId} m={c} id={c.matchId} star
                picked={!showResults && motw.includes(c.matchId)}
                onClick={!showResults ? () => toggle(motw, setMotw, c.matchId, 3) : null}
                count={showResults ? motwCounts?.[c.matchId] || 0 : null}
                mine={data.myVote?.motw?.includes(c.matchId)}
                lead={showResults && motwLeaders.has(c.matchId)} />
            ))}
          </section>
        )}

        {showResults && <div style={s.note}>Lu aplică rezultatul în etapă după ce se închide votul. La egalitate decide el.</div>}
        {forced && showResults && <button type="button" style={{ ...s.primary, width: "100%", marginTop: 14 }} onClick={onClose}>Intră în aplicație →</button>}
        {err && <div style={s.err}>{err}</div>}

        {!showResults && (
          <div style={s.footer}>
            {!confirm ? (
              <button type="button" style={{ ...s.primary, ...(ready ? null : s.primaryOff) }} disabled={!ready || busy} onClick={() => setConfirm(true)}>
                {ready ? "Trimite votul" : `Mai alege ${Math.max(0, poll.fill.slots - fill.length) + Math.max(0, poll.motw.pick - motw.length)}`}
              </button>
            ) : (
              <div style={s.confirm}>
                <div style={s.confirmTxt}>Sigur? Votul nu se mai poate schimba.</div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button type="button" style={s.ghost} disabled={busy} onClick={() => setConfirm(false)}>Mai verific</button>
                  <button type="button" style={s.primary} disabled={busy} onClick={send}>{busy ? "Se trimite…" : "Da, trimite"}</button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

class Guard extends Component {
  constructor(p) { super(p); this.state = { failed: false }; }
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e) { console.error("Votul etapei — ascuns după o eroare:", e); }
  render() { return this.state.failed ? null : this.props.children; }
}
export default function PollCard() { return <Guard><PollCardInner /></Guard>; }

// 🔒 Votul OBLIGATORIU: cât timp votul etapei e deschis și jucătorul activ n-a votat, fereastra
// acoperă aplicația (orice ecran) și nu se poate închide până nu votează. După vot vede rezultatele
// și intră. Vizitatorii nu o văd (serverul spune cine poate vota). Adminul o poate amâna, ca să poată
// repara/șterge votul din Admin. Dacă serverul nu răspunde, NU blochează pe nimeni.
function PollGateInner({ enabled, isAdmin }) {
  const [data, setData] = useState(null);
  const [skipped, setSkipped] = useState(false);
  const [done, setDone] = useState(false);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    const load = () => getCurrentPoll().then((d) => { if (alive) setData(d); }).catch(() => {});
    load();
    const onShow = () => { if (document.visibilityState === "visible") { setNow(Date.now()); load(); } };
    document.addEventListener("visibilitychange", onShow);
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => { alive = false; document.removeEventListener("visibilitychange", onShow); clearInterval(t); };
  }, [enabled]);
  const poll = data?.poll;
  const mustVote = !!poll && poll.status === "open" && now < poll.closesAt && data.canVote && !data.myVote;
  if (!enabled || skipped || done || !poll) return null;
  if (!mustVote && !data.myVote) return null;
  if (!mustVote && data.myVote && !data.justVoted) return null;
  return (
    <PollSheet data={data} forced onSkip={isAdmin ? () => setSkipped(true) : null}
      onClose={() => setDone(true)} onVoted={(d) => setData((prev) => ({ ...prev, ...d, justVoted: true }))} />
  );
}
export function PollGate(props) { return <Guard><PollGateInner {...props} /></Guard>; }

const s = {
  card: { display: "block", width: "100%", textAlign: "left", background: color.surface, border: `1px solid ${color.border}`, borderRadius: radius.lg, padding: "14px 16px", marginBottom: 18, cursor: "pointer", fontFamily: font.body, color: color.textPrimary },
  cardHot: { display: "block", width: "100%", textAlign: "left", background: "linear-gradient(155deg, rgba(212,175,55,0.22), rgba(20,16,8,0.7) 65%)", border: "1px solid rgba(232,199,102,0.6)", borderRadius: radius.lg, padding: "14px 16px 16px", marginBottom: 18, cursor: "pointer", fontFamily: font.body, color: color.textPrimary, boxShadow: "0 0 30px -12px rgba(232,199,102,0.6)" },
  cardHead: { display: "flex", justifyContent: "space-between", alignItems: "center" },
  cardTitle: { fontFamily: font.display, fontSize: 13.5, letterSpacing: "0.12em", fontWeight: 700, color: color.goldLight },
  cardArrow: { color: color.goldLight, fontSize: 16 },
  cardText: { fontSize: 13, lineHeight: 1.45, color: "#D5DAE4", marginTop: 6 },
  cardCta: { marginTop: 12, textAlign: "center", padding: "11px 0", borderRadius: 12, background: color.goldMetalGradient, color: color.goldOn, fontWeight: 800, fontSize: 14 },
  overlay: { position: "fixed", inset: 0, zIndex: 1000, background: "rgba(3,5,9,0.86)", overflowY: "auto", WebkitOverflowScrolling: "touch" },
  sheet: { maxWidth: 480, margin: "0 auto", minHeight: "100%", background: color.bgBase, padding: "18px 14px 120px", fontFamily: font.body, color: color.textPrimary },
  sheetHead: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 },
  sheetKicker: { fontFamily: font.display, fontSize: 12, letterSpacing: "0.16em", color: color.goldLight, fontWeight: 700 },
  sheetTitle: { fontFamily: font.display, fontSize: 26, fontWeight: 700, lineHeight: 1.1, marginTop: 2 },
  sheetSub: { fontSize: 12.5, color: color.textSecondary, marginTop: 4 },
  close: { width: 44, height: 44, borderRadius: 12, border: `1px solid ${color.border}`, background: color.surface, color: color.textPrimary, fontSize: 18, cursor: "pointer", flex: "none" },
  note: { fontSize: 12.5, lineHeight: 1.45, color: "#C9CFDB", background: color.surface, border: `1px solid ${color.border}`, borderRadius: 12, padding: "10px 12px", margin: "6px 0 10px" },
  section: { marginTop: 16 },
  secHead: { display: "flex", justifyContent: "space-between", alignItems: "center", fontFamily: font.display, fontSize: 13, letterSpacing: "0.12em", color: color.goldHi, fontWeight: 700 },
  counter: { fontFamily: font.display, fontSize: 14, color: color.goldLight, background: color.goldBg, border: `1px solid ${color.goldBorder}`, borderRadius: 999, padding: "2px 10px" },
  secHint: { fontFamily: font.body, fontSize: 11, letterSpacing: 0, color: color.textSecondary, fontWeight: 600 },
  secHint2: { fontSize: 12, color: color.textSecondary, margin: "4px 0 8px" },
  row: { display: "block", width: "100%", textAlign: "left", background: color.surface, border: `1px solid ${color.border}`, borderRadius: 14, padding: "10px 12px", marginTop: 8, color: color.textPrimary, fontFamily: font.body },
  rowPicked: { border: `1px solid ${color.gold}`, background: "linear-gradient(155deg, rgba(212,175,55,0.16), rgba(18,22,31,1) 70%)" },
  rowLead: { border: "1px solid rgba(232,199,102,0.45)" },
  rowTop: { display: "flex", alignItems: "center", gap: 10 },
  rowMid: { flex: 1, minWidth: 0 },
  teams: { fontSize: 14, fontWeight: 700, lineHeight: 1.25 },
  meta: { fontSize: 11.5, color: color.textSecondary, marginTop: 2 },
  check: { width: 26, height: 26, borderRadius: 8, border: `2px solid ${color.border}`, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 14, flex: "none", color: color.goldOn },
  checkOn: { background: color.goldGradient, border: `2px solid ${color.gold}` },
  barWrap: { position: "relative", height: 22, marginTop: 8, background: color.surfaceInset, borderRadius: 8, overflow: "hidden" },
  bar: { position: "absolute", left: 0, top: 0, bottom: 0, background: "rgba(144,153,172,0.35)", borderRadius: 8 },
  barLead: { background: "linear-gradient(90deg, rgba(212,175,55,0.75), rgba(232,199,102,0.45))" },
  barTxt: { position: "relative", fontSize: 11.5, fontWeight: 700, lineHeight: "22px", paddingLeft: 8, color: color.textPrimary },
  err: { color: "#FFB4B4", fontSize: 13, marginTop: 12 },
  gateNote: { fontSize: 13.5, lineHeight: 1.45, fontWeight: 700, color: color.goldLight, background: "rgba(212,175,55,0.12)", border: "1px solid rgba(232,199,102,0.45)", borderRadius: 12, padding: "10px 12px", margin: "2px 0 8px" },
  skip: { background: "none", border: "none", color: color.textSecondary, fontSize: 12, textDecoration: "underline", padding: "2px 0 8px", cursor: "pointer", fontFamily: font.body },
  footer: { position: "fixed", left: 0, right: 0, bottom: 0, padding: "12px 14px calc(12px + env(safe-area-inset-bottom))", background: "linear-gradient(180deg, rgba(10,13,20,0), rgba(10,13,20,0.96) 30%)", display: "flex", justifyContent: "center" },
  primary: { flex: 1, maxWidth: 452, minHeight: 50, borderRadius: 14, border: "none", background: color.goldMetalGradient, color: color.goldOn, fontWeight: 800, fontSize: 15, cursor: "pointer", fontFamily: font.body },
  primaryOff: { opacity: 0.45, cursor: "default" },
  ghost: { flex: 1, minHeight: 50, borderRadius: 14, border: `1px solid ${color.border}`, background: color.surface, color: color.textPrimary, fontWeight: 700, fontSize: 14, cursor: "pointer", fontFamily: font.body },
  confirm: { width: "100%", maxWidth: 452, background: color.surfaceElevated, border: `1px solid ${color.goldBorder}`, borderRadius: 16, padding: 12 },
  confirmTxt: { fontSize: 13.5, fontWeight: 700, marginBottom: 10, textAlign: "center" },
};
