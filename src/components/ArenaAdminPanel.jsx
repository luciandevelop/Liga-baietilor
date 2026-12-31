import { useEffect, useState } from "react";
import { auth } from "../firebase";
import { arenaCall, arenaErrorText, getArenaAdminState } from "../services/arenaService";
import { ARENA_FIGHTER_NAMES, ARENA_ROUND_IDS } from "../services/arenaConfig";
import ArenaSurprise from "./ArenaSurprise";

// ══════════════════════════════════════════════════════════════════
// ⚔️ ARENA DIN MEEREEN — Admin: termenele, cine a ales ce, rezultatele trase pe server.
// Plus un test pe serverul real (etapa „test-arena”, fără puncte), cu termene peste câteva minute.
// ══════════════════════════════════════════════════════════════════
const TEST_GW = "test-arena";
const fmt = (ms) => new Date(ms).toLocaleString("ro-RO", { timeZone: "Europe/Bucharest", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const LBL = { q1: "S1", q2: "S2", q3: "S3", q4: "S4", s1: "SF1", s2: "SF2", f: "F" };
const short = (id) => (ARENA_FIGHTER_NAMES[id] || "—").split(" ")[0];

export default function ArenaAdminPanel({ gameweekId }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const [test, setTest] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const r = await getArenaAdminState(gameweekId);
    if (r?.ok) { setData(r); setErr(""); } else { setData(null); setErr(arenaErrorText(r?.error)); }
  };
  useEffect(() => { load(); }, [gameweekId]); // eslint-disable-line react-hooks/exhaustive-deps

  const startTest = async () => {
    setBusy(true);
    const r = await arenaCall("testSetup", { gameweekId: TEST_GW, minutes: [3, 6, 9] });
    setBusy(false);
    if (r?.ok) setTest(true); else setErr(arenaErrorText(r?.error));
  };

  return (
    <div style={st.box}>
      <div style={st.h}>⚔️ Arena din Meereen</div>
      {err && <div style={st.err}>{err}</div>}
      {data && (
        <>
          <div style={st.line}>Termene: sferturi {fmt(data.deadlines[0])} · semifinale {fmt(data.deadlines[1])} · finala {fmt(data.deadlines[2])}</div>
          <div style={st.line}>Runda acum: <b>{data.phase <= 3 ? ["", "campion + sferturi", "semifinale", "finala"][data.phase] : "turneu încheiat"}</b></div>
          {Object.keys(data.results || {}).length > 0 && (
            <div style={st.line}>Rezultate: {Object.keys(data.results).map((k) => `${LBL[k]} ${short(data.results[k])}`).join(" · ")}</div>
          )}
          <div style={{ overflowX: "auto", marginTop: 8 }}>
            <table style={st.t}>
              <thead><tr><th style={st.th}>Jucător</th><th style={st.th}>👑</th>{[...ARENA_ROUND_IDS[1], ...ARENA_ROUND_IDS[2], ...ARENA_ROUND_IDS[3]].map((k) => <th key={k} style={st.th}>{LBL[k]}</th>)}<th style={st.th}>Pct</th></tr></thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.uid}>
                    <td style={st.td}>{r.nickname}</td>
                    <td style={st.td}>{r.champ ? short(r.champ) : "—"}</td>
                    {[...ARENA_ROUND_IDS[1], ...ARENA_ROUND_IDS[2], ...ARENA_ROUND_IDS[3]].map((k) => <td key={k} style={{ ...st.td, color: data.results?.[k] ? (data.results[k] === r.picks[k] ? "#8BD957" : "#F0555A") : undefined }}>{r.picks[k] ? short(r.picks[k]) : "—"}</td>)}
                    <td style={st.td}>{r.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button type="button" style={st.btn} onClick={load}>↻ Reîncarcă</button>
        </>
      )}
      <div style={st.sep} />
      <div style={st.line}>Test pe serverul real, fără puncte: termenele vin peste 3, 6 și 9 minute, ca să vezi tot turneul cap-coadă.</div>
      <button type="button" style={st.btn} disabled={busy || !auth.currentUser} onClick={startTest}>{busy ? "Se pornește…" : "▶ Pornește testul"}</button>
      {test && <ArenaSurprise gameweekId={TEST_GW} uid={auth.currentUser?.uid} />}
    </div>
  );
}

const st = {
  box: { marginTop: 10, padding: 12, borderRadius: 12, background: "rgba(224,188,74,.06)", border: "1px solid rgba(224,188,74,.3)", color: "#e8e2d2", fontSize: 13 },
  h: { fontWeight: 800, color: "#E0BC4A", marginBottom: 6 },
  err: { color: "#F0A090", marginBottom: 6 },
  line: { lineHeight: 1.5, marginTop: 3 },
  t: { borderCollapse: "collapse", fontSize: 11.5, minWidth: "100%" },
  th: { textAlign: "left", padding: "4px 6px", borderBottom: "1px solid rgba(255,255,255,.15)", color: "#bfb7a3", whiteSpace: "nowrap" },
  td: { padding: "4px 6px", borderBottom: "1px solid rgba(255,255,255,.06)", whiteSpace: "nowrap" },
  btn: { marginTop: 8, padding: "8px 12px", borderRadius: 10, border: "1px solid rgba(224,188,74,.5)", background: "rgba(224,188,74,.12)", color: "#F3D98A", fontWeight: 700, cursor: "pointer" },
  sep: { height: 1, background: "rgba(255,255,255,.1)", margin: "12px 0 6px" },
};
