import { useState } from "react";
import { getPushAdminStatus } from "../services/pushService";

// 🔔 Admin: cine are notificările pornite + rularea manuală a mementourilor (pentru test).
export default function PushAdminPanel() {
  const [players, setPlayers] = useState(null);
  const [lastError, setLastError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function load() {
    setBusy(true); setMsg("");
    try { const r = await getPushAdminStatus(); setPlayers(r.players); setLastError(r.lastError); } catch (e) { setMsg("Nu s-a putut citi: " + (e?.message || "eroare")); }
    finally { setBusy(false); }
  }
  async function remindNow() {
    setBusy(true); setMsg("");
    try {
      const r = await fetch("/api/push?action=remind").then((x) => x.json());
      setMsg(r.ok ? (r.matches ? `Meciuri care se blochează curând: ${r.matches}. Mementouri trimise: ${r.sent || 0}.` : "Niciun meci nu se blochează în următoarele ~2 ore — nimic de trimis.") : "Eroare la server.");
    } catch { setMsg("Eroare la server."); }
    finally { setBusy(false); }
  }

  const on = (players || []).filter((p) => p.devices > 0);
  const off = (players || []).filter((p) => p.devices === 0);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 13 }}>
      <div style={{ color: "#9099AC", lineHeight: 1.45 }}>
        Mementourile pleacă singure (verificare la ~10 minute): cu ~2 ore înainte de blocare și ultima strigare cu ~45 de minute înainte, doar la cine n-a pus pronostic.
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" disabled={busy} onClick={load} style={btn}>👥 Cine are notificările pornite</button>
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
