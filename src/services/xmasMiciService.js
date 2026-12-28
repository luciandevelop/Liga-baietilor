import { auth } from "../firebase";

// ══════════════════════════════════════════════════════════════════
// 🎄 JOCURILE DE SĂRBĂTORI — legătura aplicației cu serverul (/api/xmas).
// Aplicația nu decide nimic: trimite doar alegerea, serverul răspunde cu
// ce are voie jucătorul să vadă. Nicio citire directă din Firestore aici.
// ══════════════════════════════════════════════════════════════════
const ENDPOINT = "/api/xmas";

export const XMAS_ERRORS = {
  too_early: "Jocul nu a început încă.",
  closed: "Termenul jocului a trecut.",
  finished: "Ai terminat deja jocul.",
  no_pick: "Alege întâi o casă.",
  pos: "Alege întâi un leac.",
  phase: "Pasul ăsta s-a încheiat deja. Redeschide jocul.",
  stale: "Alegerea a fost deja înregistrată.",
  not_started: "Jocul nu a pornit.",
  not_player: "Nu ești jucător activ.",
  no_team: "Nu ai o tabără în sezonul ăsta.",
  not_this_game: "Surpriza mică a etapei nu e asta.",
  not_revealed: "Surpriza mică nu a fost dezvăluită încă.",
  admin_only: "Doar Adminul poate face asta.",
  resolved: "Surpriza e deja rezolvată — resetarea nu mai are efect.",
  auth: "Sesiunea a expirat. Reîncarcă aplicația.",
  network: "Nu există conexiune. Încearcă din nou.",
  server: "Eroare pe server. Încearcă din nou.",
};
export const xmasErrorText = (code) => XMAS_ERRORS[code] || "Ceva n-a mers. Încearcă din nou.";

export async function xmasCall(action, payload = {}) {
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

// Starea mea la cele 4 jocuri (fără secrete).
export const getXmasStatus = (gameweekId) => xmasCall("status", { gameweekId });
// Admin: punctele tuturor + bonusul taberei (după termen termină și jocurile abandonate).
export const getXmasResults = (gameweekId) => xmasCall("results", { gameweekId });
// Oricine: cine a terminat fiecare joc și cu câte puncte (doar cei care au terminat).
export const getXmasFinished = (gameweekId) => xmasCall("finished", { gameweekId });
// Admin: șterge propriul joc de test („test-…”).
export const resetXmasTest = (gameweekId) => xmasCall("reset", { gameweekId });
// Admin: „încă o șansă" pentru un jucător la un joc (îi șterge jocul; îl ia de la zero, cu alt noroc).
export const resetXmasPlayer = (gameweekId, game, targetUid) => xmasCall("resetPlayer", { gameweekId, game, targetUid });

// Porcul Norocos jucat pe server (ce primește ecranul jocului).
export function porcServerAdapter(gameweekId) {
  const unwrap = (r) => {
    if (r?.ok) return r.view;
    const e = new Error(r?.error || "server"); e.code = r?.error || "server"; e.view = r?.view || null; throw e;
  };
  return {
    load: async () => unwrap(await xmasCall("state", { gameweekId, game: "porc" })),
    sell: async (pig, step) => unwrap(await xmasCall("sell", { gameweekId, game: "porc", pig, step })),
    decide: async (choice, step) => unwrap(await xmasCall("decide", { gameweekId, game: "porc", choice, step })),
  };
}

// Colindătorii jucat pe server.
export function colindServerAdapter(gameweekId) {
  const unwrap = (r) => {
    if (r?.ok) return r.view;
    const e = new Error(r?.error || "server"); e.code = r?.error || "server"; e.view = r?.view || null; throw e;
  };
  return {
    load: async () => unwrap(await xmasCall("state", { gameweekId, game: "colind" })),
    knock: async (house, step) => unwrap(await xmasCall("knock", { gameweekId, game: "colind", house, step })),
    stop: async (step) => unwrap(await xmasCall("stop", { gameweekId, game: "colind", step })),
  };
}

// Șampania jucată pe server.
export function sampanieServerAdapter(gameweekId) {
  const unwrap = (r) => {
    if (r?.ok) return r.view;
    const e = new Error(r?.error || "server"); e.code = r?.error || "server"; e.view = r?.view || null; throw e;
  };
  return {
    load: async () => unwrap(await xmasCall("state", { gameweekId, game: "sampanie" })),
    glass: async (glass, step) => unwrap(await xmasCall("glass", { gameweekId, game: "sampanie", glass, step })),
  };
}

// Mahmureala jucată pe server.
export function mahmurealaServerAdapter(gameweekId) {
  const unwrap = (r) => {
    if (r?.ok) return r.view;
    const e = new Error(r?.error || "server"); e.code = r?.error || "server"; e.view = r?.view || null; throw e;
  };
  return {
    load: async () => unwrap(await xmasCall("state", { gameweekId, game: "mahmureala" })),
    leac: async (pos, step) => unwrap(await xmasCall("leac", { gameweekId, game: "mahmureala", pos, step })),
    schimb: async (switched, step) => unwrap(await xmasCall("schimb", { gameweekId, game: "mahmureala", switched, step })),
  };
}
