import { collection, doc, getDoc, getDocs } from "firebase/firestore";
import { auth, db } from "../firebase";
import { DRAW_ERRORS } from "./drawEngine";

// ══════════════════════════════════════════════════════════════════
// 🎲 Tragerea pe server (api/draw.js) + citirea jurnalului public.
// Tipurile de surpriză → formatul tragerii (cum își formează jocul perechile).
// ══════════════════════════════════════════════════════════════════
const ENDPOINT = "/api/draw";

export const DRAW_FORMAT_BY_TYPE = {
  "duel-random": "pairs",
  trivia: "pairs",
  zaruri: "pairs",
  "bursa-prietenilor": "pairs",
  "team-duel-random": "teams",
  "half-random": "halves",
  "penalty-pvp": "pairs",
  "snowball-fight": "pairs",
  "hide-seek": "pairs",
  "glass-bridge": "pairs",
};
export const drawFormatFor = (type) => DRAW_FORMAT_BY_TYPE[type] || null;

const SERVER_ERRORS = {
  auth: "Sesiunea a expirat. Ieși și intră din nou.",
  admin_only: "Doar Adminul poate porni tragerea.",
  season_inactive: "Sezonul 4 nu e activat încă: tragerea Santa vs Grinch nu e disponibilă.",
  server_not_configured: "Serverul nu e configurat.",
  already_other: "Pentru această surpriză s-a tras deja, cu alt mod sau alt tip de joc. Tragerea nu se poate reface.",
  server: "Eroare pe server. Încearcă din nou.",
  network: "Nu există conexiune. Încearcă din nou.",
};
export function drawErrorText(r) {
  const base = DRAW_ERRORS[r?.error] || SERVER_ERRORS[r?.error] || "Tragerea nu s-a putut face.";
  const extra = r?.unassigned?.length ? ` (${r.unassigned.join(", ")})` : r?.counts ? ` (${Object.entries(r.counts).map(([t, n]) => `${t} ${n}`).join(" · ")})` : "";
  return base + extra;
}

// Admin: tragerea O SINGURĂ DATĂ. Dacă există deja, serverul întoarce aceeași tragere.
export async function requestDraw({ gameweekId, slot, format, mode, season = "s4" }) {
  const user = auth.currentUser;
  if (!user) return { ok: false, error: "auth" };
  let token;
  try { token = await user.getIdToken(); } catch { return { ok: false, error: "auth" }; }
  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ action: "draw", gameweekId, slot, format, mode, season }),
    });
    return await res.json().catch(() => ({ ok: false, error: "server" }));
  } catch {
    return { ok: false, error: "network" };
  }
}

// Modul efectiv: cel ales în Admin; dacă nu e ales și sezonul tematic e ACTIV → „classic” pe server
// (aprobat: în Sezonul 4 ambele moduri trag pe server, cu jurnal). În afara lui: null = exact ca înainte.
export async function effectiveDrawMode(chosen, season = "s4") {
  if (chosen) return chosen;
  try {
    const snap = await getDoc(doc(db, "seasonNumbers", season === "s4" ? "season4" : season));
    return snap.exists() && snap.data().active === true ? "classic" : null;
  } catch { return null; }
}

// Ordinea oficială pentru o surpriză — aruncă eroare cu text clar dacă nu se poate.
export async function officialOrder(args) {
  const r = await requestDraw(args);
  if (!r.ok) throw new Error(drawErrorText(r));
  return r.log.order;
}

export async function getDrawLog(gameweekId, slot) {
  const snap = await getDoc(doc(db, "drawLog", `${gameweekId}__${slot}`));
  return snap.exists() ? snap.data() : null;
}
export async function listDrawLogs() {
  const snap = await getDocs(collection(db, "drawLog"));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
}

// Verificare publică: perechile folosite de joc = perechile din jurnal?
export function matchesLog(log, order) {
  if (!log || !Array.isArray(order)) return false;
  return log.order.length === order.length && log.order.every((u, i) => u === order[i]);
}
