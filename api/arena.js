// ══════════════════════════════════════════════════════════════════
// ⚔️ ARENA DIN MEEREEN (Surpriza Mică, Sezonul 5) — SERVERUL DE ÎNCREDERE.
//
// Câștigătorii luptelor se trag AICI, cu aleatoriu criptografic, o singură dată pe rundă,
// la prima cerere de după termenul rundei (într-o tranzacție: nu se mai schimbă niciodată).
// Alegerile jucătorilor stau doar pe server (colecția arena nu are reguli de citire pentru aplicație);
// alegerile celorlalți devin vizibile abia după termenul rundei lor.
//
//   POST /api/arena { action:"state",  gameweekId }                      → termenele, runda, alegerile mele, rezultatele, alegerile celorlalți (după termen)
//   POST /api/arena { action:"pick",   gameweekId, champ }               → campionul (doar în runda 1, o singură dată)
//   POST /api/arena { action:"pick",   gameweekId, fight, fighter }      → câștigătorul unei lupte din runda deschisă (se poate schimba până la termen)
//   POST /api/arena { action:"gate",   gameweekId }                      → ce mai am de ales (pop-up + blocarea pronosticurilor)
//   POST /api/arena { action:"results", gameweekId }                     → doar Admin: punctele tuturor (după ultimul termen)
//   POST /api/arena { action:"adminState", gameweekId }                  → doar Admin: cine a ales ce, pe runde
//   POST /api/arena { action:"testSetup", gameweekId:"test-…", minutes:[a,b,c] } → doar Admin: o etapă de test cu termene peste câteva minute
// Autentificare: „Authorization: Bearer <ID token Firebase>”.
//
// Date (doar server):  arena/{gw} = { results:{q1:…}, deadlines? (doar la test) } · arena/{gw}/picks/{uid} = { champ, picks:{q1:…}, updatedAt }
// ══════════════════════════════════════════════════════════════════
import { randomInt } from "node:crypto";
import { getAuth } from "firebase-admin/auth";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "./_lib/firebaseAdmin.js";
import {
  ARENA_TYPE_ID, ARENA_FIGHTERS, ARENA_FIGHTS, ARENA_ROUND_IDS,
  arenaDeadlines, arenaPhase, arenaPair, arenaValidPick, arenaMissing, arenaPoints,
} from "../src/services/arenaConfig.js";

const GW_RE = /^[A-Za-z0-9_-]{1,80}$/;
const isTest = (gw) => String(gw).startsWith("test-");
function send(res, code, body) { res.status(code).setHeader("Cache-Control", "no-store"); res.json(body); }
function safeJson(s) { try { return JSON.parse(s); } catch { return {}; } }

export default async function handler(req, res) {
  let db;
  try { db = getAdminDb(); } catch { return send(res, 500, { ok: false, error: "server_not_configured" }); }
  if (req.method === "GET") return send(res, 200, { ok: true, service: "arena", firebase: true });
  if (req.method !== "POST") return send(res, 405, { ok: false, error: "method" });

  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  let uid;
  try { uid = (await getAuth().verifyIdToken(token)).uid; } catch { return send(res, 401, { ok: false, error: "auth" }); }

  const body = typeof req.body === "string" ? safeJson(req.body) : (req.body || {});
  const { action, gameweekId } = body;
  if (!GW_RE.test(String(gameweekId || ""))) return send(res, 400, { ok: false, error: "gameweek" });

  const now = Date.now();
  const rootRef = db.doc(`arena/${gameweekId}`);
  const picksCol = db.collection(`arena/${gameweekId}/picks`);
  const isAdmin = async () => (await db.doc(`admins/${uid}`).get()).exists;
  const isActive = async (id) => { const u = await db.doc(`users/${id}`).get(); return u.exists && (u.data().status || "active") === "active"; };

  try {
    // ── Admin: o etapă de test (fără puncte), cu termene peste câteva minute, ca să se poată verifica tot fluxul ──
    if (action === "testSetup") {
      if (!(await isAdmin())) return send(res, 403, { ok: false, error: "admin_only" });
      if (!isTest(gameweekId)) return send(res, 400, { ok: false, error: "not_test" });
      const m = Array.isArray(body.minutes) && body.minutes.length === 3 ? body.minutes.map(Number) : [3, 6, 9];
      if (!m.every((x) => Number.isFinite(x) && x > 0 && x < 24 * 60) || !(m[0] < m[1] && m[1] < m[2])) return send(res, 400, { ok: false, error: "minutes" });
      const old = await picksCol.get();
      await Promise.all(old.docs.map((d) => d.ref.delete()));
      const deadlines = m.map((x) => now + x * 60 * 1000);
      await rootRef.set({ results: {}, deadlines, test: true, createdAt: FieldValue.serverTimestamp() });
      return send(res, 200, { ok: true, deadlines });
    }

    // ── Configurația etapei: Surpriza Mică trebuie să fie chiar Arena și să fie dezvăluită ──
    async function loadConfig() {
      if (isTest(gameweekId)) {
        if (!(await isAdmin())) return { error: "admin_only" };
        const r = await rootRef.get();
        const dl = r.exists ? arenaDeadlines(NaN, r.data().deadlines) : null;
        return dl ? { deadlines: dl } : { error: "no_test" };
      }
      const [pub, sec, gw] = await Promise.all([
        db.doc(`weeklySurprises/${gameweekId}`).get(),
        db.doc(`weeklySurprises/${gameweekId}/secret/bonus`).get(),
        db.doc(`gameweeks/${gameweekId}`).get(),
      ]);
      if (!sec.exists || sec.data().type !== ARENA_TYPE_ID) return { error: "not_arena" };
      if (!pub.exists || !pub.data().bonusRevealed) return { error: "not_revealed" };
      const ws = gw.exists && gw.data().weekStart?.toMillis ? gw.data().weekStart.toMillis() : NaN;
      const dl = arenaDeadlines(ws, sec.data().config?.deadlines);
      return dl ? { deadlines: dl } : { error: "no_deadlines" };
    }

    // ── Trage (o singură dată) câștigătorii rundelor al căror termen a trecut ──
    async function ensureResults(dl) {
      const phase = arenaPhase(now, dl);
      const snap = await rootRef.get();
      let results = (snap.exists && snap.data().results) || {};
      const due = [1, 2, 3].filter((r) => r < phase && ARENA_ROUND_IDS[r].some((id) => !results[id]));
      if (!due.length) return results;
      results = await db.runTransaction(async (tx) => {
        const cur = await tx.get(rootRef);
        const out = { ...((cur.exists && cur.data().results) || {}) };
        for (const r of [1, 2, 3]) {
          if (r >= phase) break;
          for (const id of ARENA_ROUND_IDS[r]) {
            if (out[id]) continue;                         // un rezultat tras NU se mai schimbă
            const p = arenaPair(id, out);
            out[id] = p[randomInt(0, 2)];
          }
        }
        tx.set(rootRef, { results: out, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
        return out;
      });
      return results;
    }

    const cfg = await loadConfig();
    if (cfg.error) {
      if (action === "gate") return send(res, 200, { ok: true, obligations: [], blocking: false });
      return send(res, 200, { ok: false, error: cfg.error });
    }
    const dl = cfg.deadlines;
    const phase = arenaPhase(now, dl);
    const results = await ensureResults(dl);
    // Rezultatele se arată doar pentru rundele încheiate (la test, ca și la etapa reală).
    const closedIds = Object.keys(ARENA_FIGHTS).filter((id) => ARENA_FIGHTS[id].r < phase);
    const shownResults = Object.fromEntries(closedIds.filter((id) => results[id]).map((id) => [id, results[id]]));
    const myRef = picksCol.doc(uid);

    if (action === "gate") {
      if (phase > 3 || !(isTest(gameweekId) || (await isActive(uid)))) return send(res, 200, { ok: true, obligations: [], blocking: false });
      const me = (await myRef.get()).data() || {};
      const missing = arenaMissing(phase, me, results);
      const obligations = missing.length ? [{ kind: "arena", round: phase, closes: dl[phase - 1], blocking: true, missing: missing.length }] : [];
      return send(res, 200, { ok: true, obligations, blocking: obligations.length > 0, now });
    }

    if (action === "state") {
      const me = (await myRef.get()).data() || {};
      const out = { ok: true, now, deadlines: dl, phase, results: shownResults, me: { champ: me.champ || null, picks: me.picks || {} } };
      if (phase > 1) {
        // Alegerile celorlalți: doar pentru luptele din rundele încheiate; campionii, după runda 1.
        const all = await picksCol.get();
        const others = {}, champs = {};
        all.docs.forEach((d) => {
          const v = d.data();
          if (v.champ) champs[d.id] = v.champ;
          closedIds.forEach((id) => { if (v.picks?.[id]) { (others[id] = others[id] || {})[d.id] = v.picks[id]; } });
        });
        out.others = others;
        out.champs = champs;
      }
      return send(res, 200, out);
    }

    if (action === "pick") {
      if (!isTest(gameweekId) && !(await isActive(uid))) return send(res, 200, { ok: false, error: "not_player" });
      if (phase > 3) return send(res, 200, { ok: false, error: "closed" });
      if (body.champ !== undefined) {
        const champ = String(body.champ);
        if (phase !== 1) return send(res, 200, { ok: false, error: "champ_closed" });
        if (!ARENA_FIGHTERS.includes(champ)) return send(res, 400, { ok: false, error: "fighter" });
        const r = await db.runTransaction(async (tx) => {
          const cur = await tx.get(myRef);
          if (cur.exists && cur.data().champ) return { ok: false, error: "champ_locked", champ: cur.data().champ };
          tx.set(myRef, { uid, champ, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
          return { ok: true, champ };
        });
        return send(res, 200, r);
      }
      const fight = String(body.fight || ""), fighter = String(body.fighter || "");
      if (!arenaValidPick(phase, fight, fighter, results)) return send(res, 200, { ok: false, error: ARENA_FIGHTS[fight] ? "fight_closed" : "fight" });
      await myRef.set({ uid, picks: { [fight]: fighter }, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
      return send(res, 200, { ok: true, fight, fighter });
    }

    if (action === "results" || action === "adminState") {
      if (!(await isAdmin())) return send(res, 403, { ok: false, error: "admin_only" });
      const [users, all] = await Promise.all([db.collection("users").get(), picksCol.get()]);
      const active = users.docs.filter((u) => (u.data().status || "active") === "active");
      const byUid = Object.fromEntries(all.docs.map((d) => [d.id, d.data()]));
      if (action === "adminState") {
        const rows = active.map((u) => {
          const e = byUid[u.id] || {};
          return { uid: u.id, nickname: u.data().nickname || u.id, champ: e.champ || null, picks: e.picks || {}, points: arenaPoints(e, results).total };
        });
        return send(res, 200, { ok: true, now, deadlines: dl, phase, results, rows });
      }
      if (phase < 4) return send(res, 200, { ok: false, error: "not_finished", deadlines: dl });
      const rows = active.map((u) => { const p = arenaPoints(byUid[u.id] || {}, results); return { uid: u.id, points: p.total, hits: p.hits, champOk: p.champOk, champ: byUid[u.id]?.champ || null }; });
      return send(res, 200, { ok: true, results, rows });
    }

    return send(res, 400, { ok: false, error: "action" });
  } catch (e) {
    console.error("arena", action, e);
    return send(res, 500, { ok: false, error: "server" });
  }
}
