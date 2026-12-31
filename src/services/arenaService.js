import { auth } from "../firebase";

// ══════════════════════════════════════════════════════════════════
// ⚔️ ARENA DIN MEEREEN — legătura aplicației cu serverul (/api/arena).
// Aplicația nu decide nimic: trimite alegerea, serverul trage câștigătorii și
// răspunde doar cu ce are voie jucătorul să vadă.
// ══════════════════════════════════════════════════════════════════
const ENDPOINT = "/api/arena";

export const ARENA_ERRORS = {
  closed: "Turneul s-a încheiat.",
  champ_closed: "Campionul se putea alege doar până la primul termen.",
  champ_locked: "Ți-ai ales deja campionul. Alegerea e definitivă.",
  fight_closed: "Lupta asta nu mai e deschisă.",
  fighter: "Luptător necunoscut.",
  fight: "Luptă necunoscută.",
  not_player: "Nu ești jucător activ.",
  not_arena: "Surpriza mică a etapei nu e Arena.",
  not_revealed: "Surpriza mică nu a fost dezvăluită încă.",
  not_finished: "Turneul nu s-a terminat încă (termenul finalei nu a trecut).",
  admin_only: "Doar Adminul poate face asta.",
  auth: "Sesiunea a expirat. Reîncarcă aplicația.",
  network: "Nu există conexiune. Încearcă din nou.",
  server: "Eroare pe server. Încearcă din nou.",
};
export const arenaErrorText = (code) => ARENA_ERRORS[code] || "Ceva n-a mers. Încearcă din nou.";

export async function arenaCall(action, payload = {}) {
  const user = auth.currentUser;
  if (!user) return { ok: false, error: "auth" };
  let token;
  try { token = await user.getIdToken(); } catch { return { ok: false, error: "auth" }; }
  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ action, ...payload }),
    });
    return await res.json().catch(() => ({ ok: false, error: "server" }));
  } catch {
    return { ok: false, error: "network" };
  }
}

export const getArenaGate = (gameweekId) => arenaCall("gate", { gameweekId });
export const getArenaResults = (gameweekId) => arenaCall("results", { gameweekId });
export const getArenaAdminState = (gameweekId) => arenaCall("adminState", { gameweekId });
