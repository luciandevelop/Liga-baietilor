import { useEffect, useState } from "react";
import SectionCard from "./SectionCard";
import { subscribeToGameweekMatches } from "../services/matchesStore";
import { linkGameweekToEspn, chooseEspnEvent, unlinkEspn, runEspnTickNow, getEspnCandidates } from "../services/liveService";
import { color, font, radius } from "../matchdayTheme";

// ══════════════════════════════════════════════════════════════════
// ⚽ SCORURI LIVE AUTOMATE (ESPN) — PROBA, în Admin → Rezultate.
// Serverul citește ESPN la fiecare 5 minute (ceasul existent) și scrie
// DOAR în câmpurile de probă (espn, liveProbe). Aici Adminul vede:
//   • ce meci ESPN a fost legat de fiecare meci (✅ / ❌ + alegere manuală)
//   • ce a citit proba: stare, minut, scor, marcatori, cornere, cartonașe
// Lista pornește închisă; ascultarea meciurilor (citiri Firestore)
// rulează DOAR cât lista e deschisă.
// ══════════════════════════════════════════════════════════════════

const STATUS_RO = {
  NS: "Neînceput", "1H": "Repriza 1", HT: "Pauză", "2H": "Repriza 2", ET: "Prelungiri", BT: "Pauză prelungiri",
  P: "Penaltiuri", FT: "Final", AET: "Final (după prelungiri)", PEN: "Final (după penaltiuri)",
  PST: "Amânat", CANC: "Anulat", ABD: "Abandonat", SUSP: "Suspendat",
};
const fmtKick = (ms) => (ms ? new Date(ms).toLocaleString("ro-RO", { timeZone: "Europe/Bucharest", weekday: "short", day: "2-digit", hour: "2-digit", minute: "2-digit" }) : "");
const fmtTime = (ms) => (ms ? new Date(ms).toLocaleTimeString("ro-RO", { timeZone: "Europe/Bucharest", hour: "2-digit", minute: "2-digit" }) : "");
const ERR = { auth: "Nu ești logat.", admin_only: "Doar Adminul poate face asta.", server_not_configured: "Serverul nu e configurat." };

export default function EspnLivePanel({ gameweek, initialMatches }) {
  const [open, setOpen] = useState(false);
  const [matches, setMatches] = useState(initialMatches || []);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [linkInfo, setLinkInfo] = useState({}); // matchId -> { status, candidates }
  const [picking, setPicking] = useState(null); // matchId cu lista de variante deschisă

  useEffect(() => { if (!open && initialMatches) setMatches(initialMatches); }, [initialMatches, open]);
  useEffect(() => {
    if (!open || !gameweek?.id) return undefined;
    return subscribeToGameweekMatches(gameweek.id, (rows) => setMatches(rows));
  }, [open, gameweek?.id]);

  const sorted = [...matches].sort((a, b) => (a.kickoffAt?.toMillis?.() || 0) - (b.kickoffAt?.toMillis?.() || 0));
  const linkedCount = sorted.filter((m) => m.espn?.eventId).length;

  async function run(label, fn) {
    setBusy(label); setMsg("");
    try { await fn(); } catch (e) { setMsg(`⚠️ ${ERR[e.message] || e.message}`); } finally { setBusy(""); }
  }

  const handleLink = () => run("link", async () => {
    const r = await linkGameweekToEspn(gameweek.id);
    const info = {};
    r.matches.forEach((m) => { info[m.id] = { status: m.status, candidates: m.candidates || [] }; });
    setLinkInfo(info);
    const ok = r.matches.filter((m) => m.status === "linked").length;
    const manual = r.matches.filter((m) => m.status === "unsupported").length;
    const todo = r.matches.length - ok - manual;
    setMsg(`🔗 ${ok} din ${r.matches.length - manual} meciuri legate de ESPN.${manual ? ` ${manual} din SuperLiga rămân manuale.` : ""}${todo ? " Pe cele ❌ alege-le din listă." : ""}`);
    setOpen(true);
  });
  const handleTick = () => run("tick", async () => {
    const r = await runEspnTickNow();
    setMsg(r.matches ? `▶ Citit acum: ${r.matches} meciuri în desfășurare, ${r.updated} actualizate.` : "▶ Niciun meci în desfășurare acum (nimic de citit).");
  });
  const handlePickOpen = (m) => run(`pick_${m.id}`, async () => {
    const r = await getEspnCandidates(m.id);
    setLinkInfo((p) => ({ ...p, [m.id]: { ...(p[m.id] || {}), candidates: r.candidates } }));
    setPicking(m.id);
  });
  const handleChoose = (m, c) => run(`pick_${m.id}`, async () => {
    await chooseEspnEvent(m.id, c);
    setPicking(null);
    setLinkInfo((p) => ({ ...p, [m.id]: { ...(p[m.id] || {}), status: "linked" } }));
    setMsg(`✅ ${m.homeTeam} – ${m.awayTeam} legat manual de ${c.home} – ${c.away}.`);
  });
  const handleUnlink = (m) => run(`pick_${m.id}`, async () => { await unlinkEspn(m.id); setMsg(`Dezlegat: ${m.homeTeam} – ${m.awayTeam}.`); });

  if (!gameweek) return null;
  return (
    <SectionCard title="⚽ Scoruri live automate · PROBĂ">
      <p style={s.hint}>
        Serverul citește ESPN la fiecare 5 minute, cât se joacă meciurile. <b>În probă nu se schimbă nimic din ce văd jucătorii</b> și nimic din punctaj. Compari aici cu Flashscore.
      </p>
      <p style={s.hint}>Legate acum: <b>{linkedCount} / {sorted.length}</b></p>
      <div style={s.row}>
        <button type="button" style={s.btn} disabled={!!busy} onClick={handleLink}>{busy === "link" ? "Se leagă…" : "🔗 Leagă meciurile de ESPN"}</button>
        <button type="button" style={s.smallBtn} disabled={!!busy} onClick={handleTick}>{busy === "tick" ? "…" : "▶ Citește acum"}</button>
        <button type="button" style={s.smallBtn} onClick={() => setOpen((o) => !o)}>{open ? "▲ Ascunde" : "👁 Arată proba"}</button>
      </div>
      {msg && <div style={s.msg}>{msg}</div>}

      {open && (
        <div style={s.list}>
          {sorted.map((m) => {
            const link = m.espn?.eventId ? m.espn : null;
            const p = m.liveProbe;
            const info = linkInfo[m.id];
            const cands = info?.candidates || [];
            return (
              <div key={m.id} style={s.item}>
                <div style={s.kick}>{fmtKick(m.kickoffAt?.toMillis?.())} · {m.competitionName || ""}</div>
                <div style={s.teams}>{m.homeTeam} – {m.awayTeam}</div>
                {link ? (
                  <div style={s.ok}>
                    ✅ ESPN: {link.espnHome} – {link.espnAway} <span style={s.faint}>({link.league}{link.by === "manual" ? ", ales manual" : ""})</span>
                    <button type="button" style={s.linkBtn} disabled={!!busy} onClick={() => handlePickOpen(m)}>Schimbă</button>
                    <button type="button" style={s.linkBtn} disabled={!!busy} onClick={() => handleUnlink(m)}>Dezleagă</button>
                  </div>
                ) : (info?.status === "unsupported" || m.espn?.unsupported) ? (
                  <div style={s.faint}>⚪ SuperLiga nu e la zi pe ESPN — meciul ăsta rămâne manual, ca acum.</div>
                ) : (
                  <div style={s.bad}>
                    ❌ {info?.status === "ambiguous" ? "Mai multe variante — alege tu" : "Negăsit automat"}
                    <button type="button" style={s.linkBtn} disabled={!!busy} onClick={() => handlePickOpen(m)}>Alege din listă</button>
                  </div>
                )}
                {picking === m.id && (
                  <div style={s.pickBox}>
                    {cands.length === 0 && <div style={s.faint}>ESPN nu are meciuri în ziua asta pentru liga căutată.</div>}
                    {cands.map((c) => (
                      <button type="button" key={c.eventId} style={s.cand} disabled={!!busy} onClick={() => handleChoose(m, c)}>
                        {c.home} – {c.away} <span style={s.faint}>· {fmtTime(Date.parse(c.date))} · {c.league}</span>
                      </button>
                    ))}
                    <button type="button" style={s.linkBtn} onClick={() => setPicking(null)}>Închide</button>
                  </div>
                )}
                {p ? (
                  <div style={s.probe}>
                    <div>
                      <b style={s.score}>{p.scoreA ?? "–"} – {p.scoreB ?? "–"}</b>
                      {" "}· {STATUS_RO[p.status] || p.status}{p.clock && !["NS", "FT", "AET", "PEN"].includes(p.status) ? ` · ${p.clock}` : ""}
                      <span style={s.faint}> · citit {fmtTime(p.updatedAt)}</span>
                    </div>
                    {["BT", "ET", "P", "AET", "PEN"].includes(p.espnStatus) && (
                      <div style={s.faint}>Meciul a continuat cu {p.extraTimePlayed ? "prelungiri" : "penaltiuri"} — aici e doar rezultatul din 90 de minute.</div>
                    )}
                    {(p.events || []).filter((e) => e.type !== "yellow").map((e) => (
                      <div key={e.id} style={s.ev}>
                        {e.type === "goal" ? "⚽" : "🟥"} {e.minuteLabel || `${e.minute}'`} {e.player || ""}
                        {e.ownGoal ? " (autogol)" : e.penalty ? " (penalty)" : ""} · {e.team === "home" ? m.homeTeam : e.team === "away" ? m.awayTeam : "?"}
                      </div>
                    ))}
                    {(p.corners?.home != null || p.yellow) && (
                      <div style={s.faint}>
                        Cornere {p.corners?.home ?? "?"}–{p.corners?.away ?? "?"}{p.extraTimePlayed ? (p.cornersAt != null ? ` (citite la ${p.cornersAt}', verifică)` : " (includ prelungirile, verifică)") : ""} · Galbene {p.yellow?.home ?? 0}–{p.yellow?.away ?? 0} · Roșii {p.red?.home ?? 0}–{p.red?.away ?? 0}
                      </div>
                    )}
                  </div>
                ) : link ? <div style={s.faint}>Proba pornește singură cu 10 minute înainte de start.</div> : null}
              </div>
            );
          })}
        </div>
      )}
    </SectionCard>
  );
}

const s = {
  hint: { fontSize: 12, color: color.textSecondary, fontFamily: font.body, margin: "0 0 8px", lineHeight: 1.45 },
  row: { display: "flex", gap: 8, flexWrap: "wrap" },
  btn: { background: "rgba(212,175,55,0.14)", border: "1px solid rgba(212,175,55,0.45)", color: color.goldLight, borderRadius: 8, padding: "8px 12px", fontSize: 12, fontWeight: 800, cursor: "pointer", fontFamily: font.body },
  smallBtn: { background: "rgba(255,255,255,0.05)", border: `1px solid ${color.border}`, color: color.textSecondary, borderRadius: 8, padding: "8px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: font.body },
  msg: { marginTop: 10, fontSize: 12, color: color.textPrimary, fontFamily: font.body },
  list: { display: "flex", flexDirection: "column", gap: 8, marginTop: 12 },
  item: { padding: "10px 12px", borderRadius: radius.md, background: "rgba(255,255,255,0.03)", border: `1px solid ${color.border}` },
  kick: { fontSize: 10.5, color: color.textFaint, fontFamily: font.body, textTransform: "uppercase", letterSpacing: 0.4 },
  teams: { fontSize: 13.5, fontWeight: 800, color: color.textPrimary, fontFamily: font.body, margin: "2px 0 4px" },
  ok: { fontSize: 11.5, color: "#8BD957", fontFamily: font.body, display: "flex", alignItems: "center", flexWrap: "wrap", gap: 6 },
  bad: { fontSize: 11.5, color: "#F0930C", fontFamily: font.body, display: "flex", alignItems: "center", flexWrap: "wrap", gap: 6 },
  linkBtn: { background: "none", border: `1px solid ${color.border}`, color: color.textSecondary, borderRadius: 6, padding: "3px 8px", fontSize: 10.5, cursor: "pointer", fontFamily: font.body },
  pickBox: { marginTop: 8, display: "flex", flexDirection: "column", gap: 5 },
  cand: { textAlign: "left", background: "rgba(255,255,255,0.04)", border: `1px solid ${color.border}`, color: color.textPrimary, borderRadius: 6, padding: "7px 9px", fontSize: 11.5, cursor: "pointer", fontFamily: font.body },
  probe: { marginTop: 8, padding: "8px 10px", borderRadius: 8, background: "rgba(139,217,87,0.06)", border: "1px solid rgba(139,217,87,0.2)", fontSize: 12, color: color.textPrimary, fontFamily: font.body, display: "flex", flexDirection: "column", gap: 3 },
  score: { fontSize: 15 },
  ev: { fontSize: 11.5, color: color.textSecondary },
  faint: { fontSize: 11, color: color.textFaint, fontFamily: font.body },
};
