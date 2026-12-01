// ══════════════════════════════════════════════════════════════════
// 🎲 TRAGEREA LA SORȚI PE SERVER + JURNAL PUBLIC (Vercel Serverless Function)
//
// De ce pe server: Adminul e și participant. Aleatoriul se produce AICI
// (crypto), o singură dată, și se scrie într-un jurnal pe care aplicația
// nu-l poate modifica (regula drawLog: write = false). Nicio re-tragere.
//
//   GET  /api/draw                                         → verificare
//   POST /api/draw { action:"draw", gameweekId, slot, format, mode, season }   (doar Admin)
//   POST /api/draw { action:"reset", gameweekId:"test-…", slot }              (doar Admin, doar teste)
// Autentificare: header „Authorization: Bearer <ID token Firebase>”.
//
// Date: drawLog/{gameweekId}__{slot} = { mode, format, participants, order, pairs|groups|halves, createdAt, createdBy, method }
// ══════════════════════════════════════════════════════════════════
import { randomInt } from "node:crypto";
import { getAuth } from "firebase-admin/auth";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "./_lib/firebaseAdmin.js";
import { buildDrawLog } from "../src/services/drawEngine.js";
import { SEASON_CASTS } from "../src/services/seasonCast.js";

const rng = () => randomInt(0, 2 ** 32) / 2 ** 32;          // aleatoriu criptografic, pe server
const GW_RE = /^[A-Za-z0-9_-]{1,80}$/;
const SLOT_RE = /^[a-z][A-Za-z0-9]{0,30}$/;

function send(res, code, body) { res.status(code).setHeader("Cache-Control", "no-store"); res.json(body); }
function safeJson(s) { try { return JSON.parse(s); } catch { return {}; } }

export default async function handler(req, res) {
  let db;
  try { db = getAdminDb(); } catch { return send(res, 500, { ok: false, error: "server_not_configured" }); }
  if (req.method === "GET") return send(res, 200, { ok: true, service: "draw", firebase: true });
  if (req.method !== "POST") return send(res, 405, { ok: false, error: "method" });

  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  let uid;
  try { uid = (await getAuth().verifyIdToken(token)).uid; } catch { return send(res, 401, { ok: false, error: "auth" }); }
  const isAdmin = (await db.doc(`admins/${uid}`).get()).exists;
  if (!isAdmin) return send(res, 403, { ok: false, error: "admin_only" });

  const body = typeof req.body === "string" ? safeJson(req.body) : (req.body || {});
  const { action, gameweekId, slot } = body;
  if (!GW_RE.test(String(gameweekId || ""))) return send(res, 400, { ok: false, error: "gameweek" });
  if (!SLOT_RE.test(String(slot || ""))) return send(res, 400, { ok: false, error: "slot" });
  const logRef = db.doc(`drawLog/${gameweekId}__${slot}`);

  try {
    if (action === "reset") {
      if (!String(gameweekId).startsWith("test-")) return send(res, 400, { ok: false, error: "not_test" });
      await logRef.delete();
      return send(res, 200, { ok: true });
    }
    if (action !== "draw") return send(res, 400, { ok: false, error: "action" });

    const { format, mode } = body;
    const cfg = SEASON_CASTS[body.season || "s4"];
    if (!cfg) return send(res, 400, { ok: false, error: "season" });

    // Deja tras? Întoarcem EXACT tragerea existentă — niciodată una nouă.
    // Cerere cu alt mod/format pentru aceeași surpriză → REFUZ (nu se poate „încerca altfel”).
    const same = (l) => l.mode === mode && l.format === format;
    const prev = await logRef.get();
    if (prev.exists) {
      const l = prev.data();
      return same(l) ? send(res, 200, { ok: true, already: true, log: l }) : send(res, 409, { ok: false, error: "already_other", log: l });
    }

    const users = (await db.collection("users").get()).docs.map((d) => ({ uid: d.id, ...d.data() }));
    const castDoc = mode === "faction" ? (await db.doc(`seasonNumbers/${cfg.docId}`).get()).data() || null : null;
    const r = buildDrawLog({ gameweekId, slot, mode, format, cfg, users, castDoc, rng, createdBy: uid });
    if (!r.ok) return send(res, 400, r);
    const log = r.log;
    // Două cereri simultane: tranzacția blochează documentul, iar create() eșuează dacă există deja.
    // Cea de-a doua primește tragerea primei — niciodată o a doua tragere.
    let out;
    try {
      out = await db.runTransaction(async (tx) => {
        const again = await tx.get(logRef);
        if (again.exists) return { already: true, log: again.data() };
        tx.create(logRef, { ...log, createdAt: FieldValue.serverTimestamp() });
        return { already: false, log };
      });
    } catch (e) {
      const l = (await logRef.get()).data();
      if (!l) throw e;
      out = { already: true, log: l };
    }
    if (!same(out.log)) return send(res, 409, { ok: false, error: "already_other", log: out.log });
    return send(res, 200, { ok: true, ...out });
  } catch (e) {
    return send(res, 500, { ok: false, error: "server" });
  }
}
