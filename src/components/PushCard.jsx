import { useEffect, useState } from "react";
import { getPushState, enablePush, disablePush, sendTestPush, syncPushIfOn, isIOS } from "../services/pushService";
import { color, font, radius } from "../matchdayTheme";

// 🔔 Cardul de pe Home (apare doar cât notificările NU sunt pornite) + rândul din Profil.
const HIDE_KEY = "pl_push_card_hidden_until";
const hiddenNow = () => { try { return Number(localStorage.getItem(HIDE_KEY) || 0) > Date.now(); } catch { return false; } };
const hideFor = (days) => { try { localStorage.setItem(HIDE_KEY, String(Date.now() + days * 864e5)); } catch { /* ignorăm */ } };

const ERR = {
  denied: "Ai blocat notificările. Le pornești din setările telefonului: Aplicații → PLAY LEAGUE (sau Chrome) → Notificări.",
  "ios-install": "Pe iPhone, pune întâi aplicația pe ecran: în Safari apasă Partajare → „Adaugă la ecranul principal”, apoi deschide-o de acolo.",
  unsupported: "Telefonul sau browserul ăsta nu suportă notificări.",
};
ERR.no_device = "Serverul nu are încă telefonul tău salvat. Apasă „Oprește”, apoi „Pornește” din nou.";
ERR.not_delivered = "Serverul a încercat, dar telefonul n-a primit-o. Fă-mi o poză cu mesajul ăsta.";
const errText = (e) => ERR[e?.message] || `N-a mers (${String(e?.message || "eroare").slice(0, 160)}). Fă-mi o poză cu mesajul ăsta.`;

export default function PushCard() {
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [done, setDone] = useState(false);
  const [gone, setGone] = useState(hiddenNow());

  useEffect(() => {
    let alive = true;
    getPushState().then((s) => { if (!alive) return; setState(s); if (s === "on") syncPushIfOn(); });
    return () => { alive = false; };
  }, []);

  if (gone || !state) return null;
  if (done) {
    return <div style={{ ...s.card, ...s.cardOk }}><div style={s.title}>✅ Gata, notificările sunt pornite</div><div style={s.text}>Ți-am trimis una de test. De acum îți dăm un semn doar când uiți un pronostic.</div></div>;
  }
  if (state !== "off" && state !== "ios-install") return null;

  async function onEnable() {
    setBusy(true); setMsg("");
    try {
      await enablePush();
      await sendTestPush().catch(() => {});
      setDone(true);
      setTimeout(() => setGone(true), 6000);
    } catch (e) { setMsg(errText(e)); if (e?.message === "denied") setState("denied"); }
    finally { setBusy(false); }
  }

  return (
    <div style={s.card}>
      <div style={s.title}>🔔 Nu mai rata niciun meci</div>
      {state === "ios-install" ? (
        <div style={s.text}>{ERR["ios-install"]}</div>
      ) : (
        <div style={s.text}>Îți dăm un semn doar când uiți să pui un pronostic: cu ~2 ore înainte și ultima strigare înainte să se blocheze. Atât.</div>
      )}
      {msg && <div style={s.err}>{msg}</div>}
      <div style={s.actions}>
        {state === "off" && <button type="button" style={s.primary} disabled={busy} onClick={onEnable}>{busy ? "Se pornește…" : "Activează notificările"}</button>}
        <button type="button" style={s.ghost} onClick={() => { hideFor(state === "ios-install" ? 7 : 3); setGone(true); }}>{state === "ios-install" ? "Am înțeles" : "Mai târziu"}</button>
      </div>
    </div>
  );
}

// Rândul din Profil → Cont: stare + pornește/oprește + test.
export function PushSettingsRow() {
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    getPushState().then(async (st) => {
      setState(st);
      if (st === "on") { const err = await syncPushIfOn(); if (err) setMsg(errText(err)); }
    });
  }, []);
  if (!state) return null;

  async function run(fn, okMsg) {
    setBusy(true); setMsg("");
    try { await fn(); setMsg(okMsg); } catch (e) { setMsg(errText(e)); }
    finally { setBusy(false); setState(await getPushState()); }
  }
  const label = { on: "Pornite", off: "Oprite", denied: "Blocate", "ios-install": "Doar cu aplicația pe ecran", unsupported: "Indisponibile" }[state];

  return (
    <div style={s.row}>
      <div style={s.rowHead}>
        <span>🔔 Notificări</span>
        <span style={{ ...s.badge, ...(state === "on" ? s.badgeOn : null) }}>{label}</span>
      </div>
      {(state === "denied" || state === "ios-install" || state === "unsupported") && <div style={s.rowHelp}>{ERR[state]}</div>}
      <div style={s.rowActions}>
        {state === "off" && <button type="button" style={s.smallPrimary} disabled={busy} onClick={() => run(async () => { await enablePush(); await sendTestPush().catch(() => {}); }, "Gata! Ți-am trimis una de test.")}>Pornește</button>}
        {state === "on" && <button type="button" style={s.small} disabled={busy} onClick={() => run(sendTestPush, "Trimisă ✅ — ar trebui să apară în câteva secunde.")}>Trimite un test</button>}
        {state === "on" && <button type="button" style={s.small} disabled={busy} onClick={() => run(disablePush, "Notificările sunt oprite.")}>Oprește</button>}
      </div>
      {msg && <div style={s.rowMsg}>{msg}</div>}
      {isIOS() && state === "on" && <div style={s.rowHelp}>Pe iPhone merg doar când deschizi PLAY LEAGUE de pe ecran.</div>}
    </div>
  );
}

const s = {
  card: {
    background: "linear-gradient(155deg, rgba(74,222,128,0.10), rgba(12,18,14,0.6) 60%)", border: "1px solid rgba(74,222,128,0.35)",
    borderRadius: radius.lg, padding: "14px 16px 16px", marginBottom: 18, fontFamily: font.body, color: color.textPrimary,
  },
  cardOk: { background: "linear-gradient(155deg, rgba(74,222,128,0.16), rgba(12,18,14,0.6) 70%)" },
  title: { fontFamily: font.display, fontSize: 15, letterSpacing: "0.04em", fontWeight: 700, marginBottom: 6 },
  text: { fontSize: 13, lineHeight: 1.45, color: "#C9CFDB" },
  err: { fontSize: 12.5, lineHeight: 1.4, color: "#FFB4B4", marginTop: 8 },
  actions: { display: "flex", gap: 10, marginTop: 12, flexWrap: "wrap" },
  primary: { flex: "1 1 auto", minHeight: 44, borderRadius: 12, border: "none", background: "linear-gradient(180deg, #5EE89A, #2FBF6B)", color: "#06210F", fontWeight: 800, fontSize: 14, fontFamily: font.body, cursor: "pointer", padding: "0 16px" },
  ghost: { minHeight: 44, borderRadius: 12, border: `1px solid ${color.border}`, background: "transparent", color: color.textSecondary, fontWeight: 600, fontSize: 13, fontFamily: font.body, cursor: "pointer", padding: "0 14px" },
  row: { padding: "14px 16px", borderBottom: `1px solid ${color.borderSubtle}`, fontFamily: font.body, color: color.textPrimary },
  rowHead: { display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13.5, fontWeight: 600 },
  badge: { fontSize: 11.5, fontWeight: 700, padding: "3px 9px", borderRadius: 999, background: color.surfaceElevated, color: color.textSecondary },
  badgeOn: { background: "rgba(74,222,128,0.15)", color: "#5EE89A" },
  rowHelp: { fontSize: 12, lineHeight: 1.45, color: color.textSecondary, marginTop: 8 },
  rowActions: { display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" },
  smallPrimary: { minHeight: 40, borderRadius: 10, border: "none", background: "linear-gradient(180deg, #5EE89A, #2FBF6B)", color: "#06210F", fontWeight: 800, fontSize: 13, padding: "0 14px", cursor: "pointer", fontFamily: font.body },
  small: { minHeight: 40, borderRadius: 10, border: `1px solid ${color.border}`, background: color.surfaceElevated, color: color.textPrimary, fontWeight: 600, fontSize: 13, padding: "0 14px", cursor: "pointer", fontFamily: font.body },
  rowMsg: { fontSize: 12, color: color.goldLight, marginTop: 8 },
};
