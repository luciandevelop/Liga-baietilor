// ══════════════════════════════════════════════════════════════════
// ⚽ SCORURI LIVE AUTOMATE (ESPN) — comenzile din Admin.
// Ticul automat NU e aici: rulează odată cu ceasul existent
// (/api/push?action=remind, cron-job.org) — vezi api/_lib/liveSync.js.
//
//   POST /api/live?action=link    (Admin) { gameweekId, force? }
//        → leagă meciurile etapei de ESPN; întoarce ✅/❌ + variante
//   POST /api/live?action=choose  (Admin) { matchId, league, eventId, home, away, date }
//        → legare aleasă manual
//   POST /api/live?action=candidates (Admin) { matchId } → variantele ESPN pentru alegere manuală
//   POST /api/live?action=unlink  (Admin) { matchId }
//   POST /api/live?action=tick    (Admin) → rulează ticul acum (pentru probă)
// ══════════════════════════════════════════════════════════════════
import { getAuth } from "firebase-admin/auth";
import { FieldValue } from "firebase-admin/firestore";

// Legătură schimbată/ștearsă → jucătorii nu mai văd datele vechi.
const CLEAR_LIVE_API = () => Object.fromEntries(["liveApiStatus", "liveApiScoreA", "liveApiScoreB", "liveApiMinute", "liveApiExtra",
  "liveApiEvents", "liveApiStats", "liveApiUpdatedAt", "liveApiSource"].map((k) => [k, FieldValue.delete()]));
import { getAdminDb } from "./_lib/firebaseAdmin.js";
import { linkOne, makeFetcher, runLiveTick } from "./_lib/liveSync.js";
import { teamScore, espnDateFor } from "./_lib/espnLive.js";

function send(res, code, body) { res.status(code).setHeader("Cache-Control", "no-store"); res.json(body); }

export default async function handler(req, res) {
  let db;
  try { db = getAdminDb(); } catch { return send(res, 500, { ok: false, error: "server_not_configured" }); }
  if (req.method !== "POST") return send(res, 405, { ok: false, error: "method" });
  let uid;
  try {
    const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    uid = (await getAuth().verifyIdToken(token)).uid;
  } catch { return send(res, 401, { ok: false, error: "auth" }); }
  if (!(await db.doc(`admins/${uid}`).get()).exists) return send(res, 403, { ok: false, error: "admin_only" });

  const action = String(req.query?.action || "");
  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});

  try {
    if (action === "link") {
      const gw = String(body.gameweekId || "");
      if (!gw) return send(res, 400, { ok: false, error: "gameweekId" });
      const snap = await db.collection("matches").where("gameweekId", "==", gw).get();
      const scoreboard = makeFetcher();
      const out = [];
      for (const d of snap.docs) {
        const m = d.data();
        const base = { id: d.id, homeTeam: m.homeTeam, awayTeam: m.awayTeam, kickoffMs: m.kickoffAt?.toMillis?.() || null, competitionName: m.competitionName || null };
        // legăturile alese manual nu se refac decât la cerere explicită
        if (m.espn?.eventId && (m.espn.by === "manual" || !body.force)) { out.push({ ...base, status: "linked", link: m.espn }); continue; }
        const r = await linkOne(m, scoreboard);
        if (r.status === "matched") {
          await d.ref.update({ espn: r.link });
          out.push({ ...base, status: "linked", link: r.link });
        } else {
          out.push({ ...base, status: r.status, candidates: r.candidates });
        }
      }
      out.sort((a, b) => (a.kickoffMs || 0) - (b.kickoffMs || 0));
      return send(res, 200, { ok: true, matches: out });
    }

    if (action === "choose") {
      const { matchId, league, eventId } = body;
      if (!matchId || !league || !eventId) return send(res, 400, { ok: false, error: "params" });
      const ref = db.doc(`matches/${matchId}`);
      const m = (await ref.get()).data();
      if (!m) return send(res, 404, { ok: false, error: "match" });
      // care parte e gazda la ESPN față de noi — după nume
      const H = { displayName: String(body.home || "") }, A = { displayName: String(body.away || "") };
      const straight = teamScore(m.homeTeam, H) + teamScore(m.awayTeam, A);
      const swapped = teamScore(m.homeTeam, A) + teamScore(m.awayTeam, H) > straight;
      const dateMs = Date.parse(body.date || "") || m.kickoffAt?.toMillis?.();
      const link = { league: String(league), eventId: String(eventId), swapped,
        espnHome: swapped ? A.displayName : H.displayName, espnAway: swapped ? H.displayName : A.displayName,
        date: espnDateFor(dateMs), by: "manual", at: Date.now() };
      await ref.update({ espn: link, liveProbe: FieldValue.delete(), ...CLEAR_LIVE_API() });
      return send(res, 200, { ok: true, link });
    }

    if (action === "candidates") {
      const m = (await db.doc(`matches/${body.matchId}`).get()).data();
      if (!m) return send(res, 404, { ok: false, error: "match" });
      const r = await linkOne(m, makeFetcher());
      return send(res, 200, { ok: true, status: r.status, candidates: r.candidates, suggested: r.link || null });
    }

    if (action === "unlink") {
      if (!body.matchId) return send(res, 400, { ok: false, error: "params" });
      await db.doc(`matches/${body.matchId}`).update({ espn: FieldValue.delete(), liveProbe: FieldValue.delete(), ...CLEAR_LIVE_API() });
      return send(res, 200, { ok: true });
    }

    if (action === "tick") {
      return send(res, 200, { ok: true, ...(await runLiveTick(db)) });
    }

    return send(res, 400, { ok: false, error: "action" });
  } catch (e) {
    return send(res, 500, { ok: false, error: String(e?.message || e) });
  }
}
