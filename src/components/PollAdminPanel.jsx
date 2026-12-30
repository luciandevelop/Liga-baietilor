import { useEffect, useMemo, useState } from "react";
import { parseMatchesText } from "../services/adminService";
import { adminPoll, createPoll, closePoll, markPollApplied, deletePoll, fmtKickoff, fmtLeft } from "../services/pollService";

// 🗳️ Admin → Săptămânii: creezi votul etapei, vezi cine a votat, aplici rezultatul în etapă.
// Aplicarea folosește EXACT importul obișnuit (aceleași sigle/competiții) + salvarea Meciurilor Săptămânii.
const fmtLine = (d) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
};
const kick = (m) => (m.kickoffAt?.toMillis ? m.kickoffAt.toMillis() : Number(m.kickoffMs) || 0);

export default function PollAdminPanel({ gameweek, matches, onApply }) {
  const gwId = gameweek?.id;
  const [view, setView] = useState(null); // răspunsul de la server
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  // formularul de creare
  const [text, setText] = useState("");
  const [slots, setSlots] = useState(0);
  const [motwIds, setMotwIds] = useState([]);
  const [hours, setHours] = useState(12);
  // selecția pentru aplicare
  const [pickFill, setPickFill] = useState([]);
  const [pickMotw, setPickMotw] = useState([]);

  async function load() {
    if (!gwId) return;
    try {
      const v = await adminPoll(gwId);
      setView(v);
      if (v.poll) {
        const rf = [...v.poll.fill.candidates].sort((a, b) => (v.results.fill[b.key] || 0) - (v.results.fill[a.key] || 0));
        const rm = [...v.poll.motw.candidates].sort((a, b) => (v.results.motw[b.matchId] || 0) - (v.results.motw[a.matchId] || 0));
        setPickFill(rf.slice(0, v.poll.fill.slots).map((c) => c.key));
        setPickMotw(rm.slice(0, v.poll.motw.pick).map((c) => c.matchId));
      }
    } catch (e) { setMsg("Nu s-a putut citi votul: " + e.message); }
  }
  useEffect(() => { setView(null); setMsg(""); setText(""); setMotwIds([]); setSlots(Math.max(0, 20 - (matches?.length || 0))); load(); }, [gwId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!view?.poll) setSlots(Math.max(0, 20 - (matches?.length || 0))); }, [matches?.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const parsed = useMemo(() => {
    if (!text.trim()) return { list: [], error: "" };
    try {
      const { matches: ms } = parseMatchesText(text);
      return { list: ms.map((m) => ({ homeTeam: m.homeTeam, awayTeam: m.awayTeam, kickoffMs: m.kickoffAt.getTime(), competitionName: m.competitionName || "", line: `${m.homeTeam} - ${m.awayTeam} | ${fmtLine(m.kickoffAt)}` })), error: "" };
    } catch (e) { return { list: [], error: e.message }; }
  }, [text]);

  if (!gwId) return <div style={st.muted}>Alege întâi etapa (sus).</div>;
  if (!view) return <div style={st.muted}>Se încarcă votul…</div>;

  async function run(fn) { setBusy(true); setMsg(""); try { await fn(); } catch (e) { setMsg("Eroare: " + e.message); } finally { setBusy(false); } }

  // ── NU există vot pentru etapa asta: formularul ──
  if (!view.poll) {
    const motwOk = motwIds.length === 0 || motwIds.length >= 4;
    const fillOk = !text.trim() || (parsed.list.length > 0 && slots > 0 && slots < parsed.list.length);
    const canPublish = !busy && !parsed.error && fillOk && motwOk && (parsed.list.length > 0 || motwIds.length > 0);
    const title = gameweek.title || `Etapa ${gameweek.number || ""}`.trim();
    return (
      <div style={st.wrap}>
        <div style={st.muted}>Jucătorii primesc notificare când publici, plus un memento cu ~2 ore înainte de închidere (doar cine n-a votat). Votul fiecăruia e final.</div>

        <div style={st.label}>1 · Completarea etapei <span style={st.muted}>(lipești candidații în formatul de import)</span></div>
        <textarea style={st.textarea} rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder={"# Premier League\nArsenal - Chelsea | 2026-12-20 17:00"} />
        {parsed.error && <div style={st.err}>{parsed.error}</div>}
        {parsed.list.length > 0 && (
          <div style={st.row}>
            <span>{parsed.list.length} candidați · intră în etapă</span>
            <input type="number" min={1} max={Math.max(1, parsed.list.length - 1)} value={slots} onChange={(e) => setSlots(Number(e.target.value))} style={st.num} />
            <span>meciuri</span>
          </div>
        )}

        <div style={st.label}>2 · Candidații pentru Meciurile Săptămânii <span style={st.muted}>(din meciurile etapei, bifează 5; jucătorii aleg 3)</span></div>
        <div style={st.list}>
          {(matches || []).slice().sort((a, b) => kick(a) - kick(b)).map((m) => (
            <label key={m.id} style={st.check}>
              <input type="checkbox" checked={motwIds.includes(m.id)} onChange={() => setMotwIds((p) => (p.includes(m.id) ? p.filter((x) => x !== m.id) : [...p, m.id]))} />
              <span>{m.homeTeam} – {m.awayTeam} <span style={st.muted}>· {fmtKickoff(kick(m))}</span></span>
            </label>
          ))}
          {!matches?.length && <div style={st.muted}>Etapa nu are încă meciuri.</div>}
        </div>
        {!motwOk && <div style={st.err}>Bifează cel puțin 4 candidați (recomandat 5), sau niciunul.</div>}

        <div style={st.label}>3 · Cât durează votul</div>
        <div style={st.row}>
          {[6, 12, 24, 48, 72].map((h) => <button key={h} type="button" style={{ ...st.chip, ...(hours === h ? st.chipOn : null) }} onClick={() => setHours(h)}>{h} ore</button>)}
        </div>

        <button type="button" style={{ ...st.primary, ...(canPublish ? null : st.off) }} disabled={!canPublish} onClick={() => run(async () => {
          if (!window.confirm(`Publici votul pentru ${title}? Toți jucătorii cu notificări primesc mesaj acum.`)) return;
          const r = await createPoll({
            gameweekId: gwId, title, closesAt: Date.now() + hours * 3600000,
            fill: { slots: parsed.list.length ? slots : 0, candidates: parsed.list },
            motw: { candidates: (matches || []).filter((m) => motwIds.includes(m.id)).map((m) => ({ matchId: m.id, homeTeam: m.homeTeam, awayTeam: m.awayTeam, kickoffMs: kick(m), competitionName: m.competitionName || "" })) },
          });
          setMsg(`✓ Votul e publicat. Notificări trimise: ${r.notified}.`);
          await load();
        })}>🗳️ Publică votul și anunță jucătorii</button>
        {msg && <div style={st.msg}>{msg}</div>}
      </div>
    );
  }

  // ── EXISTĂ vot: stare, rezultate, aplicare ──
  const { poll, results, voted, notVoted } = view;
  const isOpen = poll.status === "open";
  const fillRanked = [...poll.fill.candidates].sort((a, b) => (results.fill[b.key] || 0) - (results.fill[a.key] || 0));
  const motwRanked = [...poll.motw.candidates].sort((a, b) => (results.motw[b.matchId] || 0) - (results.motw[a.matchId] || 0));
  const tieAt = (ranked, counts, idOf, n) => n > 0 && ranked.length > n && (counts[idOf(ranked[n - 1])] || 0) === (counts[idOf(ranked[n])] || 0);
  const fillTie = tieAt(fillRanked, results.fill, (c) => c.key, poll.fill.slots);
  const motwTie = tieAt(motwRanked, results.motw, (c) => c.matchId, poll.motw.pick);
  const applyOk = pickFill.length === poll.fill.slots && pickMotw.length === poll.motw.pick && poll.status !== "applied";

  return (
    <div style={st.wrap}>
      <div style={st.status}>
        {poll.status === "applied" ? "✅ Rezultatul a fost aplicat în etapă." : isOpen ? `🟢 Deschis · se închide în ${fmtLeft(poll.closesAt - Date.now())}` : "🔒 Închis — alege și aplică rezultatul."}
      </div>
      <div style={st.line}><b style={{ color: "#5EE89A" }}>Au votat ({voted.length}):</b> {voted.join(", ") || "—"}</div>
      <div style={st.line}><b style={{ color: "#FF9B9B" }}>N-au votat ({notVoted.length}):</b> {notVoted.join(", ") || "—"}</div>

      {poll.fill.slots > 0 && (
        <>
          <div style={st.label}>Completarea etapei · intră {poll.fill.slots} {fillTie && <span style={st.tie}>⚖️ egalitate la limită — alegi tu</span>}</div>
          {fillRanked.map((c) => (
            <label key={c.key} style={st.check}>
              <input type="checkbox" disabled={poll.status === "applied"} checked={pickFill.includes(c.key)} onChange={() => setPickFill((p) => (p.includes(c.key) ? p.filter((x) => x !== c.key) : [...p, c.key]))} />
              <span><b>{results.fill[c.key] || 0}</b> · {c.homeTeam} – {c.awayTeam} <span style={st.muted}>· {c.competitionName} · {fmtKickoff(c.kickoffMs)}</span></span>
            </label>
          ))}
          <div style={st.muted}>Bifate: {pickFill.length}/{poll.fill.slots}</div>
        </>
      )}
      {poll.motw.pick > 0 && (
        <>
          <div style={st.label}>Meciurile Săptămânii · intră 3 {motwTie && <span style={st.tie}>⚖️ egalitate la limită — alegi tu</span>}</div>
          {motwRanked.map((c) => (
            <label key={c.matchId} style={st.check}>
              <input type="checkbox" disabled={poll.status === "applied"} checked={pickMotw.includes(c.matchId)} onChange={() => setPickMotw((p) => (p.includes(c.matchId) ? p.filter((x) => x !== c.matchId) : [...p, c.matchId]))} />
              <span><b>{results.motw[c.matchId] || 0}</b> · ⭐ {c.homeTeam} – {c.awayTeam}</span>
            </label>
          ))}
          <div style={st.muted}>Bifate: {pickMotw.length}/3</div>
        </>
      )}

      <div style={st.row}>
        <button type="button" style={st.btn} disabled={busy} onClick={() => run(load)}>↻ Reîncarcă</button>
        {isOpen && <button type="button" style={st.btn} disabled={busy} onClick={() => run(async () => { if (!window.confirm("Închizi votul acum?")) return; await closePoll(gwId); await load(); })}>🔒 Închide votul acum</button>}
        {poll.status !== "applied" && <button type="button" style={st.btn} disabled={busy} onClick={() => run(async () => { if (!window.confirm("Ștergi votul și toate voturile? Nu se poate anula.")) return; await deletePoll(gwId); setMsg("Votul a fost șters."); await load(); })}>🗑 Șterge votul</button>}
      </div>

      {poll.status !== "applied" && (
        <button type="button" style={{ ...st.primary, ...(applyOk && !isOpen ? null : st.off) }} disabled={!applyOk || isOpen || busy} onClick={() => run(async () => {
          const chosen = poll.fill.candidates.filter((c) => pickFill.includes(c.key));
          const groups = {};
          chosen.forEach((c) => { (groups[c.competitionName] = groups[c.competitionName] || []).push(c.line); });
          const fillText = Object.entries(groups).map(([comp, lines]) => (comp ? `# ${comp}\n` : "") + lines.join("\n")).join("\n");
          const lines = [
            chosen.length ? `Intră în etapă: ${chosen.map((c) => `${c.homeTeam} – ${c.awayTeam}`).join(", ")}` : null,
            pickMotw.length ? `Meciurile Săptămânii: ${poll.motw.candidates.filter((c) => pickMotw.includes(c.matchId)).map((c) => `${c.homeTeam} – ${c.awayTeam}`).join(", ")}` : null,
          ].filter(Boolean).join("\n\n");
          if (!window.confirm(`Aplic în etapă?\n\n${lines}`)) return;
          const r = await onApply({ fillText, featuredIds: pickMotw });
          await markPollApplied(gwId);
          setMsg(`✓ Aplicat. Meciuri adăugate: ${r?.created ?? 0}.${r?.warnings?.length ? " ⚠️ " + r.warnings.join(" ") : ""}`);
          await load();
        })}>{isOpen ? "Aplică în etapă (după închidere)" : "✅ Aplică în etapă"}</button>
      )}
      {msg && <div style={st.msg}>{msg}</div>}
    </div>
  );
}

const st = {
  wrap: { display: "flex", flexDirection: "column", gap: 8, fontSize: 13, color: "#fff" },
  muted: { color: "#9099AC", fontSize: 12, fontWeight: 400 },
  label: { marginTop: 10, fontWeight: 800, color: "#E8C766", fontSize: 13 },
  textarea: { width: "100%", background: "#0E1119", color: "#fff", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 10, padding: 10, fontFamily: "ui-monospace, monospace", fontSize: 12.5, boxSizing: "border-box" },
  row: { display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" },
  num: { width: 64, minHeight: 36, background: "#0E1119", color: "#fff", border: "1px solid rgba(255,255,255,0.2)", borderRadius: 8, padding: "0 8px", fontSize: 15 },
  list: { display: "flex", flexDirection: "column", gap: 2, maxHeight: 320, overflowY: "auto" },
  check: { display: "flex", gap: 10, alignItems: "flex-start", padding: "8px 4px", borderBottom: "1px solid rgba(255,255,255,0.05)", lineHeight: 1.35, cursor: "pointer" },
  chip: { minHeight: 38, padding: "0 14px", borderRadius: 999, border: "1px solid rgba(255,255,255,0.15)", background: "#1A1F2C", color: "#fff", fontWeight: 700, cursor: "pointer" },
  chipOn: { background: "#E8C766", color: "#0A0A0B", border: "1px solid #E8C766" },
  primary: { marginTop: 10, minHeight: 46, borderRadius: 12, border: "none", background: "linear-gradient(180deg, #FFF6D9 0%, #E8C766 30%, #D4AF37 62%, #8A6A1E 100%)", color: "#0A0A0B", fontWeight: 800, fontSize: 14, cursor: "pointer" },
  off: { opacity: 0.45, cursor: "default" },
  btn: { minHeight: 38, borderRadius: 10, border: "1px solid rgba(255,255,255,0.12)", background: "#1A1F2C", color: "#fff", fontWeight: 600, fontSize: 12.5, padding: "0 12px", cursor: "pointer" },
  status: { fontWeight: 800, fontSize: 14 },
  line: { lineHeight: 1.45 },
  tie: { color: "#FFB86B", fontWeight: 700, fontSize: 12, marginLeft: 6 },
  err: { color: "#FFB4B4", fontSize: 12.5 },
  msg: { color: "#E8C766", fontSize: 13, whiteSpace: "pre-wrap" },
};
