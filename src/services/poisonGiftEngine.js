// ══════════════════════════════════════════════════════════════════
// 🎁☠ CADOUL OTRĂVIT — motorul jocului (logică PURĂ, fără Firestore).
// Același cod rulează pe server (api/poison.js, cu aleatoriu crypto) și în demo/teste.
//
// TRIMITE 4 · BLOCHEAZĂ 1 · REFUZĂ 1
//   Atac:    fiecare trimite adversarului 4 meciuri distincte, unul blocat (obligatoriu).
//   Apărare: fiecare refuză 1 dintre cele 3 cadouri neblocate primite → rămân 3 meciuri.
//   Punctaj: suma punctelor de BAZĂ (scor + cornere + cartonașe, fără ×2, Joker, Lupul
//            Singuratic) din cele 3 meciuri păstrate = BRUT. Performanță = min(BRUT, 150).
//            Bonus: câștigător +50 / egalitate +25 fiecare (comparat pe BRUT). Max 200.
//
// Starea autoritară (secretă) stă DOAR pe server: poisonSecret/{gw}. Aplicația primește
// starea publică (poison/{gw}) și propria vedere (poison/{gw}/view/{uid}).
// ══════════════════════════════════════════════════════════════════
export const PG_TYPE_ID = "cadoul-otravit";
export const PG_NAME = "Cadoul Otrăvit";
export const PG_GIFTS = 4;
export const PG_KEEP = 3;
export const PG_CAP = 150;
export const PG_WIN_BONUS = 50;
export const PG_TIE_BONUS = 25;
export const PG_MAX = PG_CAP + PG_WIN_BONUS; // 200
export const PG_MIN_DEFENSE_WINDOW_MS = 60 * 60 * 1000; // apărarea are cel puțin 1 oră după termenul atacului
export const PG_LOCK_MS = 30 * 60 * 1000; // aceeași regulă de blocare ca pronosticurile (30 min înainte de start)

export const PG_ERRORS = {
  not_participant: "Nu faci parte din Cadoul Otrăvit în această etapă.",
  attack_closed: "Termenul pentru atac a expirat.",
  defense_closed: "Termenul pentru apărare a expirat.",
  already_attacked: "Atacul tău e deja confirmat și nu se mai poate modifica.",
  already_defended: "Apărarea ta e deja confirmată și nu se mai poate modifica.",
  gifts_count: "Trebuie să alegi exact 4 meciuri diferite.",
  gift_ineligible: "Unul dintre meciuri nu face parte din această etapă.",
  locked_missing: "Cadoul blocat trebuie să fie unul dintre cele 4 meciuri.",
  defense_not_open: "Apărarea începe după ce amândoi ați confirmat atacul.",
  refuse_invalid: "Poți refuza doar unul dintre cadourile primite.",
  refuse_locked: "Cadoul blocat cu lanțuri nu poate fi refuzat.",
  no_game: "Cadoul Otrăvit nu e pornit pentru această etapă.",
  deadlines: "Termenele nu sunt valide (atacul < apărarea ≤ blocarea primului meci).",
  phase_over: "Faza s-a încheiat deja; termenul ei nu mai poate fi schimbat.",
};

// ── Aleatoriu: injectat (server: node crypto; demo: crypto.getRandomValues) ──
export function pickDistinct(list, n, rng) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, n);
}

// ── Joc nou, din perechile tragerii oficiale (ordinea din drawLog) ──
// order: [a1, b1, a2, b2, …] · matches: [{ id, kickoffMs }] (toate meciurile etapei, instantaneu)
export function createGame({ gameweekId, order, mode, matches, attackMs, defenseMs, nowMs }) {
  const duels = [];
  for (let i = 0; i + 1 < order.length; i += 2) duels.push({ id: `d${duels.length + 1}`, a: order[i], b: order[i + 1] });
  const bye = order.length % 2 ? order[order.length - 1] : null;
  const firstLockMs = Math.min(...matches.map((m) => m.kickoffMs)) - PG_LOCK_MS;
  const g = { gameweekId, mode, duels, bye, matchIds: matches.map((m) => m.id), firstLockMs, attackMs, defenseMs, attacks: {}, defenses: {}, log: [], createdAtMs: nowMs };
  const err = checkDeadlines(g, attackMs, defenseMs, nowMs);
  if (err) return { ok: false, error: err };
  g.log.push({ at: nowMs, type: "setup", n: duels.length });
  return { ok: true, game: g };
}

export function checkDeadlines(g, attackMs, defenseMs, nowMs) {
  if (!(attackMs > nowMs) || !(defenseMs >= attackMs + PG_MIN_DEFENSE_WINDOW_MS) || !(defenseMs <= g.firstLockMs)) return "deadlines";
  return null;
}

export const duelOf = (g, uid) => g.duels.find((d) => d.a === uid || d.b === uid) || null;
export const opponentOf = (g, uid) => { const d = duelOf(g, uid); return d ? (d.a === uid ? d.b : d.a) : null; };
export const bothAttacked = (g, d) => !!(g.attacks[d.a] && g.attacks[d.b]);
export const bothDefended = (g, d) => !!(g.defenses[d.a] && g.defenses[d.b]);
// Termenele efective nu pot depăși niciodată blocarea primului meci (chiar dacă un meci e mutat mai devreme).
export const attackDeadline = (g) => Math.min(g.attackMs, g.firstLockMs);
export const defenseDeadline = (g) => Math.min(g.defenseMs, g.firstLockMs);

export function duelPhase(g, d) {
  if (!bothAttacked(g, d)) return "attack";
  if (!bothDefended(g, d)) return "defense";
  return "revealed";
}

// Ce primește un jucător = atacul adversarului. Ce păstrează = primite − refuzat.
export const receivedBy = (g, uid) => { const o = opponentOf(g, uid); return o ? g.attacks[o] || null : null; };
export function keptBy(g, uid) {
  const r = receivedBy(g, uid); const def = g.defenses[uid];
  if (!r || !def) return null;
  return r.gifts.filter((m) => m !== def.refused);
}

// ── ATAC ──
export function applyAttack(g, uid, gifts, locked, nowMs) {
  const d = duelOf(g, uid);
  if (!d) return { ok: false, error: "not_participant" };
  if (g.attacks[uid]) return { ok: true, already: true }; // idempotent: confirmarea repetată nu schimbă nimic
  if (nowMs >= attackDeadline(g)) return { ok: false, error: "attack_closed" };
  if (!Array.isArray(gifts) || gifts.length !== PG_GIFTS || new Set(gifts).size !== PG_GIFTS) return { ok: false, error: "gifts_count" };
  if (gifts.some((m) => !g.matchIds.includes(m))) return { ok: false, error: "gift_ineligible" };
  if (!gifts.includes(locked)) return { ok: false, error: "locked_missing" };
  g.attacks[uid] = { gifts: [...gifts], locked, atMs: nowMs, auto: false };
  g.log.push({ at: nowMs, type: "attack", uid, duel: d.id, auto: false });
  return { ok: true };
}

// ── APĂRARE ──
export function applyDefense(g, uid, refused, nowMs) {
  const d = duelOf(g, uid);
  if (!d) return { ok: false, error: "not_participant" };
  if (g.defenses[uid]) return { ok: true, already: true };
  if (!bothAttacked(g, d)) return { ok: false, error: "defense_not_open" };
  if (nowMs >= defenseDeadline(g)) return { ok: false, error: "defense_closed" };
  const r = receivedBy(g, uid);
  if (!r.gifts.includes(refused)) return { ok: false, error: "refuse_invalid" };
  if (refused === r.locked) return { ok: false, error: "refuse_locked" };
  g.defenses[uid] = { refused, atMs: nowMs, auto: false };
  g.log.push({ at: nowMs, type: "defense", uid, duel: d.id, auto: false });
  return { ok: true };
}

// ── TERMENE: alegeri automate (aleatoriu sigur, o singură dată, jurnalizate). Idempotent. ──
export function applyDeadlines(g, nowMs, rng) {
  const changes = [];
  const everyone = g.duels.flatMap((d) => [d.a, d.b]);
  if (nowMs >= attackDeadline(g)) {
    everyone.forEach((uid) => {
      if (g.attacks[uid]) return;
      const gifts = pickDistinct(g.matchIds, PG_GIFTS, rng);
      const locked = gifts[Math.floor(rng() * PG_GIFTS)];
      g.attacks[uid] = { gifts, locked, atMs: attackDeadline(g), auto: true };
      g.log.push({ at: nowMs, type: "attack", uid, duel: duelOf(g, uid).id, auto: true });
      changes.push(uid);
    });
  }
  if (nowMs >= defenseDeadline(g)) {
    everyone.forEach((uid) => {
      if (g.defenses[uid]) return;
      const r = receivedBy(g, uid);
      if (!r) return;
      const options = r.gifts.filter((m) => m !== r.locked);
      const refused = options[Math.floor(rng() * options.length)];
      g.defenses[uid] = { refused, atMs: defenseDeadline(g), auto: true };
      g.log.push({ at: nowMs, type: "defense", uid, duel: duelOf(g, uid).id, auto: true });
      changes.push(uid);
    });
  }
  return changes;
}

// ── Prelungire (Admin): doar faze neîncheiate, niciodată peste blocarea primului meci ──
export function extendDeadlines(g, attackMs, defenseMs, nowMs) {
  const aOver = nowMs >= attackDeadline(g), dOver = nowMs >= defenseDeadline(g);
  if (aOver && attackMs !== g.attackMs) return { ok: false, error: "phase_over" };
  if (dOver && defenseMs !== g.defenseMs) return { ok: false, error: "phase_over" };
  const aNew = aOver ? g.attackMs : attackMs;
  if (!(aOver || aNew > nowMs) || !(defenseMs >= aNew + PG_MIN_DEFENSE_WINDOW_MS) || !(defenseMs <= g.firstLockMs)) return { ok: false, error: "deadlines" };
  g.attackMs = aNew; g.defenseMs = defenseMs;
  g.log.push({ at: nowMs, type: "extend", attackMs: aNew, defenseMs });
  return { ok: true };
}

// ── Vederi: ce poate vedea fiecare (separare strictă public / privat) ──
export function publicState(g) {
  return {
    gameweekId: g.gameweekId, mode: g.mode, bye: g.bye, matchIds: g.matchIds, firstLockMs: g.firstLockMs,
    attackMs: attackDeadline(g), defenseMs: defenseDeadline(g),
    duels: g.duels.map((d) => {
      const phase = duelPhase(g, d);
      const st = (u) => ({ uid: u, attacked: !!g.attacks[u], defended: !!g.defenses[u], autoAttack: !!g.attacks[u]?.auto, autoDefense: !!g.defenses[u]?.auto });
      const base = { id: d.id, phase, a: st(d.a), b: st(d.b) };
      if (phase !== "revealed") return base; // conținutul rămâne secret
      const side = (u) => ({ sent: g.attacks[u].gifts, locked: g.attacks[u].locked, refused: g.defenses[u].refused, kept: keptBy(g, u) });
      return { ...base, reveal: { [d.a]: side(d.a), [d.b]: side(d.b) } };
    }),
    pending: g.duels.some((d) => duelPhase(g, d) !== "revealed"),
    // jurnalul public: CINE și CÂND (manual sau automat) — niciodată CE a ales
    log: g.log.map((l) => ({ at: l.at, type: l.type, duel: l.duel || null, uid: l.uid || null, auto: !!l.auto })),
  };
}
export function privateView(g, uid) {
  const d = duelOf(g, uid);
  if (!d) return { uid, participant: false };
  const me = g.attacks[uid] || null, myDef = g.defenses[uid] || null;
  const v = { uid, participant: true, duel: d.id, opponent: opponentOf(g, uid), myAttack: me ? { gifts: me.gifts, locked: me.locked, auto: me.auto } : null, received: null, myDefense: myDef ? { refused: myDef.refused, auto: myDef.auto } : null };
  if (bothAttacked(g, d)) { const r = receivedBy(g, uid); v.received = { gifts: r.gifts, locked: r.locked }; }
  return v;
}

// ── PUNCTAJ ──
// Punctele de BAZĂ ale unui jucător pe un meci, din matchPoints (fără ×2, Joker, Lupul Singuratic).
export const basePoints = (mp) => (mp ? (mp.scorePoints || 0) + (mp.cornersPoints || 0) + (mp.cardsPoints || 0) : 0);
// Meci soluționat: terminat cu rezultat complet (scor + cornere + cartonașe) SAU amânat/anulat (= 0 puncte).
export function isSettled(m) {
  if (!m) return true; // scos din etapă → 0 puncte, soluționat
  if (m.status === "postponed" || m.status === "cancelled") return true;
  const ok = (x) => Number.isInteger(x) && x >= 0;
  return m.status === "finished" && ok(m.realScoreA) && ok(m.realScoreB) && ok(m.realCorners) && ok(m.realCards);
}
export function finalPoints(brutA, brutB) {
  const perfA = Math.min(brutA, PG_CAP), perfB = Math.min(brutB, PG_CAP);
  const bonusA = brutA > brutB ? PG_WIN_BONUS : brutA === brutB ? PG_TIE_BONUS : 0;
  const bonusB = brutB > brutA ? PG_WIN_BONUS : brutA === brutB ? PG_TIE_BONUS : 0;
  return { perfA, perfB, bonusA, bonusB, finalA: perfA + bonusA, finalB: perfB + bonusB };
}
// matchById: { id: match|undefined } · mpOf(uid, matchId) → document matchPoints sau null
export function scoreDuel(keptA, keptB, uidA, uidB, matchById, mpOf) {
  const side = (uid, kept) => kept.map((mid) => {
    const m = matchById[mid]; const settled = isSettled(m);
    const counts = m && m.status === "finished" && settled;
    return { matchId: mid, settled, points: counts ? basePoints(mpOf(uid, mid)) : 0, voided: !m || m.status === "postponed" || m.status === "cancelled" };
  });
  const A = side(uidA, keptA), B = side(uidB, keptB);
  const brutA = A.reduce((s, x) => s + x.points, 0), brutB = B.reduce((s, x) => s + x.points, 0);
  const done = [...A, ...B].every((x) => x.settled);
  return { A, B, brutA, brutB, done, ...finalPoints(brutA, brutB) };
}
// Toate duelurile, pentru Rezolvă / montajul general (doar dueluri dezvăluite).
export function scoreAll(g, matchById, mpOf) {
  return g.duels.map((d) => {
    const kA = keptBy(g, d.a), kB = keptBy(g, d.b);
    if (!kA || !kB) return { duel: d.id, a: d.a, b: d.b, missing: true };
    return { duel: d.id, a: d.a, b: d.b, ...scoreDuel(kA, kB, d.a, d.b, matchById, mpOf) };
  });
}
