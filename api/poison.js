// ══════════════════════════════════════════════════════════════════
// 🎁☠ CADOUL OTRĂVIT — SERVERUL (Vercel Serverless Function, firebase-admin)
//
// Toate alegerile trec pe aici; aplicația nu poate scrie nimic din joc (reguli: write=false).
//   POST /api/poison { action:"setup",   gameweekId, mode, attackMs, defenseMs }   Admin: tragere + instantaneul meciurilor
//   POST /api/poison { action:"attack",  gameweekId, gifts:[4], locked }            jucător
//   POST /api/poison { action:"defend",  gameweekId, refused }                      jucător
//   POST /api/poison { action:"tick",    gameweekId }                               oricine logat: aplică termenele
//   POST /api/poison { action:"extend",  gameweekId, attackMs, defenseMs }          Admin
//   POST /api/poison { action:"resolve", gameweekId }                               Admin: punctele (înlocuire, nu adunare)
//   GET  /api/poison?cron=<CRON_SECRET>                                             pinger extern: termenele, fără nimeni online
// Date: poisonSecret/{gw} (NIMENI din aplicație) · poison/{gw} (public) · poison/{gw}/view/{uid} (doar jucătorul)
// ══════════════════════════════════════════════════════════════════
import { randomInt } from "node:crypto";
import { getAuth } from "firebase-admin/auth";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "./_lib/firebaseAdmin.js";
import { poisonStep } from "../src/services/poisonGiftServer.js";
import { PG_TYPE_ID } from "../src/services/poisonGiftEngine.js";
import { SEASON_CASTS } from "../src/services/seasonCast.js";

const rng = () => randomInt(0, 2 ** 32) / 2 ** 32;
const GW_RE = /^[A-Za-z0-9_-]{1,80}$/;
function send(res, code, body) { res.status(code).setHeader("Cache-Control", "no-store"); res.json(body); }
function safeJson(s) { try { return JSON.parse(s); } catch { return {}; } }
const ms = (t) => (t?.toMillis ? t.toMillis() : typeof t === "number" ? t : null);

async function runOne(db, { action, body, uid, isAdmin }) {
  const gw = body.gameweekId;
  const secRef = db.doc(`poisonSecret/${gw}`), pubRef = db.doc(`poison/${gw}`);
  // Citiri în afara tranzacției (date care nu țin de joc și nu se schimbă în timpul pasului)
  const data = {};
  // Meciurile se citesc doar unde contează (instantaneul de la pornire și calculul punctelor) — atacul/apărarea
  // folosesc lista înghețată din joc, deci nu costă citiri în plus.
  if (action === "setup" || action === "resolve") {
    const matchesSnap = await db.collection("matches").where("gameweekId", "==", gw).get();
    data.matches = matchesSnap.docs.map((d) => ({ id: d.id, ...d.data(), kickoffMs: ms(d.data().kickoffAt) }));
  }
  if (action === "setup") {
    data.users = (await db.collection("users").get()).docs.map((d) => ({ uid: d.id, ...d.data() }));
    data.castDoc = body.mode === "faction" ? (await db.doc(`seasonNumbers/${SEASON_CASTS.s4.docId}`).get()).data() || null : null;
  }
  if (action === "resolve") {
    const mp = await db.collection("matchPoints").where("gameweekId", "==", gw).get();
    data.matchPoints = Object.fromEntries(mp.docs.map((d) => [d.id, d.data()]));
    data.finalized = (await db.doc(`gameweeks/${gw}`).get()).data()?.status === "completed";
    const prev = await db.collection(`weeklySurprises/${gw}/results`).get();
    data.prevResults = Object.fromEntries(prev.docs.map((d) => [d.id, d.data()]));
  }
  return db.runTransaction(async (tx) => {
    const sec = await tx.get(secRef);
    const sup = await tx.get(db.doc(`weeklySurprises/${gw}`));
    const secMain = await tx.get(db.doc(`weeklySurprises/${gw}/secret/main`));
    const drawRef = db.doc(`drawLog/${gw}__main`);
    const draw = action === "setup" ? await tx.get(drawRef) : null;
    if (action === "setup" && secMain.data()?.type !== PG_TYPE_ID) return { status: 409, res: { ok: false, error: "wrong_type" } };
    data.revealed = !!sup.data()?.mainRevealed;
    data.drawLog = draw?.exists ? draw.data() : null;
    const out = poisonStep({ action, body, uid, isAdmin, nowMs: Date.now(), rng, game: sec.exists ? sec.data() : null, data, cfg: SEASON_CASTS.s4 });
    const w = out.writes;
    if (out.game && (w || action === "setup")) tx.set(secRef, out.game);
    if (w?.drawLog) tx.create(drawRef, { ...w.drawLog, createdAt: FieldValue.serverTimestamp() });
    if (w?.public) tx.set(pubRef, { ...w.public, updatedAt: FieldValue.serverTimestamp() });
    if (w?.views) Object.entries(w.views).forEach(([u, v]) => tx.set(db.doc(`poison/${gw}/view/${u}`), v));
    if (w?.results) {
      Object.values(w.results).forEach((r) => tx.set(db.doc(`weeklySurprises/${gw}/results/${r.uid}`), r, { merge: true }));
      tx.set(db.doc(`weeklySurprises/${gw}`), { mainResolved: true }, { merge: true });
    }
    return out;
  });
}

export default async function handler(req, res) {
  let db;
  try { db = getAdminDb(); } catch { return send(res, 500, { ok: false, error: "server_not_configured" }); }

  // Pinger extern (ex. cron-job.org la 5 minute): aplică termenele pentru toate jocurile în curs.
  if (req.method === "GET") {
    const key = String(req.query?.cron || "");
    if (!key) return send(res, 200, { ok: true, service: "poison" });
    if (!process.env.CRON_SECRET || key !== process.env.CRON_SECRET) return send(res, 403, { ok: false, error: "cron" });
    const open = await db.collection("poison").where("pending", "==", true).get();
    let n = 0;
    const now = Date.now();
    for (const d of open.docs) {
      // Tick DOAR dacă un termen a trecut și lipsesc alegeri (altfel pingul costă o singură citire).
      const p = d.data();
      const late = (p.duels || []).some((x) => (now >= p.attackMs && (!x.a.attacked || !x.b.attacked)) || (now >= p.defenseMs && (!x.a.defended || !x.b.defended)));
      if (!late) continue;
      try { const o = await runOne(db, { action: "tick", body: { gameweekId: d.id }, uid: "cron", isAdmin: false }); n += o.res?.auto || 0; } catch { /* următorul ping reîncearcă */ } }
    return send(res, 200, { ok: true, games: open.size, auto: n });
  }
  if (req.method !== "POST") return send(res, 405, { ok: false, error: "method" });

  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  let uid;
  try { uid = (await getAuth().verifyIdToken(token)).uid; } catch { return send(res, 401, { ok: false, error: "auth" }); }
  const body = typeof req.body === "string" ? safeJson(req.body) : (req.body || {});
  if (!GW_RE.test(String(body.gameweekId || ""))) return send(res, 400, { ok: false, error: "gameweek" });
  const isAdmin = (await db.doc(`admins/${uid}`).get()).exists;
  try {
    const out = await runOne(db, { action: body.action, body, uid, isAdmin });
    return send(res, out.status, out.res);
  } catch (e) {
    return send(res, 500, { ok: false, error: "server" });
  }
}
