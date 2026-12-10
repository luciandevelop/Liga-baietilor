import { useEffect, useState } from "react";
import { getPushAdminStatus } from "../services/pushService";

const SRC = { cronjob: "cron-job.org", github: "GitHub", app: "aplicație" };
function ago(ms) {
  if (ms < 60000) return "acum câteva secunde";
  const m = Math.round(ms / 60000);
  if (m < 60) return `acum ${m} min`;
  const h = Math.round(m / 60);
  if (h < 48) return `acum ${h} h`;
  return `acum ${Math.round(h / 24)} zile`;
}

// 🔔 Admin: cine are notificările pornite + rularea manuală a mementourilor (pentru test).
export default function PushAdminPanel() {
  const [players, setPlayers] = useState(null);
  const [lastError, setLastError] = useState(null);
  const [clock, setClock] = useState(undefined);
  const [skew, setSkew] = useState(0);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function load() {
    setBusy(true); setMsg("");
    try {
      const r = await getPushAdminStatus();
      setPlayers(r.players); setLastError(r.lastError); setClock(r.clock); setSkew(Date.now() - r.serverNow);
    } catch (e) { setMsg("Nu s-a putut citi: " + (e?.message || "eroare")); }
    finally { setBusy(false); }
  }
  useEffect(() => { load(); }, []);
  async function remindNow() {
    setBusy(true); setMsg("");
    try {
      const r = await fetch("/api/push?action=remind").then((x) => x.json());
      setMsg(!r.ok ? "Eroare la server." : r.skipped ? "Verificarea tocmai a rulat acum câteva secunde — n-a fost nevoie de încă una." : (r.matches ? `Meciuri care se blochează curând: ${r.matches}. Mementouri trimise: ${r.sent || 0}.` : "Niciun meci nu se blochează în următoarele ~2 ore — nimic de trimis."));
    } catch { setMsg("Eroare la server."); }
    finally { setBusy(false); }
  }

  const on = (players || []).filter((p) => p.devices > 0);
  const off = (players || []).filter((p) => p.devices === 0);
  const now = Date.now() - skew;
  const since = clock?.at ? now - clock.at : null;
  const fresh = since != null && since < 12 * 60000;
  const others = clock?.by ? Object.entries(clock.by).filter(([k]) => k !== clock.source).sort((a, b) => b[1] - a[1]) : [];
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 13 }}>
      {clock !== undefined && (
        <div style={{ borderRadius: 10, padding: "9px 11px", background: fresh ? "rgba(94,232,154,0.10)" : "rgba(255,120,120,0.10)", border: `1px solid ${fresh ? "rgba(94,232,154,0.35)" : "rgba(255,120,120,0.35)"}`, lineHeight: 1.45 }}>
          {since == null
            ? <b style={{ color: "#FF9B9B" }}>🕒 Ceasul n-a sunat încă niciodată.</b>
            : <b style={{ color: fresh ? "#5EE89A" : "#FF9B9B" }}>{fresh ? "🟢" : "⚠️"} Ultima verificare: {ago(since)} · de la {SRC[clock.source] || clock.source}</b>}
          {others.length > 0 && <div style={{ color: "#9099AC", fontSize: 12 }}>{others.map(([k, t]) => `${SRC[k] || k}: ${ago(now - t)}`).join(" · ")}</div>}
          {!fresh && since != null && <div style={{ color: "#9099AC", fontSize: 12 }}>Ar trebui să sune la ~5 minute. Dacă scrie mai mult de 12 min, ceasul nu merge.</div>}
        </div>
      )}
      <div style={{ color: "#9099AC", lineHeight: 1.45 }}>
        Mementourile pleacă singure: cu ~2 ore înainte de blocare și ultima strigare cu ~45 de minute înainte, doar la cine n-a pus pronostic.
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" disabled={busy} onClick={load} style={btn}>🔄 Reîncarcă</button>
        <button type="button" disabled={busy} onClick={remindNow} style={btn}>⏰ Verifică mementourile acum</button>
      </div>
      {msg && <div style={{ color: "#E8C766" }}>{msg}</div>}
      {players && (
        <div style={{ lineHeight: 1.5 }}>
          <div><b style={{ color: "#5EE89A" }}>Pornite ({on.length}):</b> {on.map((p) => `${p.nickname}${p.devices > 1 ? ` (${p.devices} telefoane)` : ""}`).join(", ") || "—"}</div>
          <div style={{ marginTop: 4 }}><b style={{ color: "#FF9B9B" }}>Încă nu ({off.length}):</b> {off.map((p) => p.nickname).join(", ") || "—"}</div>
          {lastError && <div style={{ marginTop: 8, fontSize: 11.5, color: "#9099AC", wordBreak: "break-word" }}>Ultima eroare ({new Date(lastError.at).toLocaleString("ro-RO")}, {lastError.action}): {lastError.detail}</div>}
        </div>
      )}
    </div>
  );
}

const btn = { minHeight: 40, borderRadius: 10, border: "1px solid rgba(255,255,255,0.12)", background: "#1A1F2C", color: "#fff", fontWeight: 600, fontSize: 13, padding: "0 12px", cursor: "pointer" };
