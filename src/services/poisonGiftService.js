import { doc, getDoc, onSnapshot } from "firebase/firestore";
import { auth, db } from "../firebase";
import { PG_ERRORS } from "./poisonGiftEngine";

// ══════════════════════════════════════════════════════════════════
// 🎁☠ Cadoul Otrăvit — legătura aplicației cu serverul (api/poison.js).
// Aplicația NU scrie nimic din joc: doar trimite cereri și ascultă
// starea publică + propria vedere (regulile Firestore interzic restul).
// ══════════════════════════════════════════════════════════════════
const ENDPOINT = "/api/poison";
const EXTRA_ERRORS = {
  auth: "Sesiunea a expirat. Ieși și intră din nou.", admin_only: "Doar Adminul poate face asta.", network: "Nu există conexiune. Alegerea NU a fost trimisă — încearcă din nou.",
  server: "Eroare pe server. Încearcă din nou.", not_revealed: "Surpriza nu e încă dezvăluită.", wrong_type: "Surpriza principală a etapei nu e Cadoul Otrăvit.",
  few_matches: "Etapa are prea puține meciuri.", not_settled: "Mai sunt meciuri nesoluționate în dueluri.", not_revealed_all: "Nu toate duelurile au trecut de apărare.",
  finalized: "Etapa e deja finalizată: corectura după finalizare cere mecanismul de corecție (în așteptarea aprobării).",
  already_other: "Tragerea pentru această etapă s-a făcut deja în alt mod.", unequal: "Taberele nu sunt egale — tragerea Santa vs Grinch nu se poate face.",
  unassigned: "Unii jucători nu au tabără.", season_inactive: "Sezonul 4 nu e activat.",
};
export const pgErrorText = (r) => PG_ERRORS[r?.error] || EXTRA_ERRORS[r?.error] || r?.message || "Operațiunea nu s-a putut face.";

export async function pgCall(action, payload) {
  const user = auth.currentUser;
  if (!user) return { ok: false, error: "auth" };
  let token;
  try { token = await user.getIdToken(); } catch { return { ok: false, error: "auth" }; }
  try {
    const res = await fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ action, ...payload }) });
    return await res.json().catch(() => ({ ok: false, error: "server" }));
  } catch {
    return { ok: false, error: "network" };
  }
}
export const pgAttack = (gameweekId, gifts, locked) => pgCall("attack", { gameweekId, gifts, locked });
export const pgDefend = (gameweekId, refused) => pgCall("defend", { gameweekId, refused });
export const pgTick = (gameweekId) => pgCall("tick", { gameweekId });
export const pgSetup = (gameweekId, mode, attackMs, defenseMs) => pgCall("setup", { gameweekId, mode, attackMs, defenseMs });
export const pgExtend = (gameweekId, attackMs, defenseMs) => pgCall("extend", { gameweekId, attackMs, defenseMs });
export const pgResolve = (gameweekId) => pgCall("resolve", { gameweekId });

// Ascultători (se dezabonează automat la închiderea ecranului — apelantul întoarce funcția în useEffect)
export const listenPoisonPublic = (gw, cb) => onSnapshot(doc(db, "poison", gw), (s) => cb(s.exists() ? s.data() : null), () => cb(null));
export const listenPoisonView = (gw, uid, cb) => onSnapshot(doc(db, "poison", gw, "view", uid), (s) => cb(s.exists() ? s.data() : null), () => cb(null));

// Punctele de bază pentru meciurile păstrate — citiri directe pe ID (matchPoints/{meci}_{uid}).
export async function loadDuelMatchPoints(pairs) {
  const out = {};
  await Promise.all(pairs.map(async ([mid, uid]) => {
    const s = await getDoc(doc(db, "matchPoints", `${mid}_${uid}`));
    out[`${mid}_${uid}`] = s.exists() ? s.data() : null;
  }));
  return out;
}
