// ══════════════════════════════════════════════════════════════════
// ❄️ BĂTAIA CU BULGĂRI — spectacolul (canvas 2D, fără React).
//
// Structura, ca să se înțeleagă tot:
//   INTRO   titlu · cei doi jucători · „cum se joacă” · RUNDA 1
//   RUNDA   rafala lui A (3 bulgări spre curtea lui B)
//           rafala lui B (3 bulgări spre curtea lui A)
//           tabela rundei: lovituri, cine ia runda, totalul
//   (×3: 20 p · 30 p · 50 p)
//   FINAL   tabela finală, câștigătorul, învinsul făcut om de zăpadă
//
// Aruncările și ascunzătorile sunt EXACT cele din joc (computeSnowballDuel).
// Restul (căzături, replici, gaguri) e doar spectacol și nu schimbă nimic.
// Totul e o funcție de timp, sincronizată cu melodia muz_bulgari.
// ══════════════════════════════════════════════════════════════════
import { SHOW_BEATS, SHOW_FACES, SHOW_LINES } from "./snowShowData";

export const SHOW_MUSIC = "muz_bulgari";
export const SHOW_END = 72.55;
export const SHOW_FONT = "Bangers";
const UI = `Oswald, "Arial Narrow", Impact, sans-serif`;
const COMIC = (px) => `${px}px ${SHOW_FONT}, Impact, "Arial Black", sans-serif`;
const UIF = (px, w = 700) => `${w} ${px}px ${UI}`;

// ── utilitare ─────────────────────────────────────────────────────
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, u) => a + (b - a) * u;
const RAD = Math.PI / 180;
const E = {
  lin: (u) => u,
  in: (u) => u * u,
  out: (u) => 1 - (1 - u) * (1 - u),
  io: (u) => (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u)),
  back: (u) => { const c = 1.7; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); },
};
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const h01 = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// ── timpul muzicii ────────────────────────────────────────────────
export function barT(b) {
  const k = b * 4, n = SHOW_BEATS.length;
  if (k <= 0) return SHOW_BEATS[0] + k * 0.395;
  if (k >= n - 1) return SHOW_BEATS[n - 1] + (k - (n - 1)) * 0.403;
  const i = Math.floor(k);
  return SHOW_BEATS[i] + (SHOW_BEATS[i + 1] - SHOW_BEATS[i]) * (k - i);
}
function makeWarp(segs) {
  const s = segs.filter((x) => x.t1 > x.t0).sort((a, b) => a.t0 - b.t0); const c = [];
  for (const x of s) { if (c.length && x.t0 < c[c.length - 1].t1) continue; c.push(x); }
  return (t) => { let w = t; for (const x of c) { if (t <= x.t0) break; w -= (Math.min(t, x.t1) - x.t0) * (1 - x.rate); } return w; };
}

// ── pista unui personaj ──────────────────────────────────────────
class Track {
  constructor(init) { this.init = { ...init }; this.cur = { ...init }; this.c = []; this.loops = []; this.t = -1e9; }
  set(t, p) { return this.go(t, t, p); }
  go(t0, t1, p, ease = E.io, o = {}) {
    if (t0 < this.t) t0 = this.t; if (t1 < t0) t1 = t0;
    const from = { ...this.cur }, to = { ...this.cur, ...p };
    this.c.push({ t0, t1, from, to, ease, wob: o.wob || null });
    this.cur = to; this.t = t1; return this;
  }
  loop(t0, t1, fn) { this.loops.push({ t0, t1, fn }); return this; }
  at(t) {
    let k = null; for (let i = this.c.length - 1; i >= 0; i--) if (this.c[i].t0 <= t) { k = this.c[i]; break; }
    let s;
    if (!k) s = { ...this.init };
    else {
      const u = k.t1 > k.t0 ? clamp((t - k.t0) / (k.t1 - k.t0), 0, 1) : 1, e = k.ease(u); s = {};
      for (const key in k.to) { const a = k.from[key], b = k.to[key]; s[key] = typeof b === "number" && typeof a === "number" ? a + (b - a) * e : b; }
      if (k.wob && u < 1) { const o = k.wob(u, t - k.t0); for (const key in o) s[key] = (s[key] || 0) + o[key]; }
    }
    for (const L of this.loops) if (t >= L.t0 && t < L.t1) { const o = L.fn(t - L.t0, (t - L.t0) / (L.t1 - L.t0)); for (const key in o) s[key] = (s[key] || 0) + o[key]; }
    return s;
  }
}

// ══════════════════════════════════════════════════════════════════
// CURTEA (poza de fundal 1024×1536 + cele 4 ascunzători decupate)
// ══════════════════════════════════════════════════════════════════
export const SCENE = { W: 1024, H: 1536, YH: 200, PH: 430 };
export const SCENE_FILES = {
  curte: "/s4/bulgari/curte.webp", brad: "/s4/bulgari/brad.webp", om: "/s4/bulgari/om.webp", omCorp: "/s4/bulgari/om_corp.webp",
  omCap: "/s4/bulgari/om_cap.webp", sanie: "/s4/bulgari/sanie.webp", casuta: "/s4/bulgari/casuta.webp",
};
const depth = (y) => (y - SCENE.YH) / 800;
const OM_CAP = { x: 208, y: 0, w: 314, h: 292, iw: 748, ih: 900 };
export const COVERS = [
  { id: 0, type: "brad", name: "BRAD", x: 214, y: 888, rel: 1.3, aspect: 701 / 900, hideDx: 0.14, sink: 0.46, peek: 0.3, side: -1 },
  { id: 1, type: "om", name: "OM DE ZĂPADĂ", x: 392, y: 1128, rel: 1.06, aspect: 748 / 900, hideDx: 0.1, sink: 0.6, peek: 0.5, side: -1 },
  { id: 2, type: "sanie", name: "SANIE", x: 866, y: 1168, rel: 0.86, aspect: 619 / 900, hideDx: -0.08, sink: 0.36, peek: 0.46, side: -1 },
  { id: 3, type: "casuta", name: "CĂSUȚA", x: 812, y: 876, rel: 1.04, aspect: 894 / 900, hideDx: -0.12, sink: 0.24, peek: 0.42, side: -1 },
];
const LIGHTS = [[11, 200], [118, 244], [248, 267], [330, 300], [388, 322], [519, 294], [580, 325], [670, 338], [742, 340], [811, 348], [884, 342], [942, 343], [1003, 333], [275, 498], [537, 492], [385, 521], [634, 513]];
const covH = (c) => c.rel * SCENE.PH * depth(c.y);
const covW = (c) => covH(c) * c.aspect;
const charH = (y) => SCENE.PH * depth(y);
const hideSpot = (c) => ({ x: c.x + c.hideDx * covW(c), y: c.y - 8, sink: c.sink });
function peekSpot(c) { const side = c.side; const hc = charH(c.y); const extra = c.type === "brad" || c.type === "casuta" ? 0 : hc * 0.1; return { x: clamp(c.x + side * (covW(c) * c.peek + extra), 70, 970), y: c.y - 4, side }; }

const TEAM = {
  santa: { c1: "#FF3B4E", c2: "#FFD36B", label: "TEAM SANTA" },
  grinch: { c1: "#3EE07A", c2: "#C77DFF", label: "TEAM GRINCH" },
};
const teamOf = (p) => TEAM[p?.faction === "grinch" || p?.team === "grinch" ? "grinch" : "santa"];
function faceOf(P, pose) { const f = SHOW_FACES[P?.code]?.[pose]; return f ? [f[0] - 360, f[1] - 1060] : [0, -840]; }
function charPoint(s, lx, ly) {
  const K = charH(s.y) / 960; const x = lx * K * s.sx; let y = ly * K * s.sy; const r = (s.rot || 0) * RAD, c = Math.cos(r), sn = Math.sin(r);
  const by = s.y + (s.sink || 0) * charH(s.y);
  if (s.pivot) { const py = -0.5 * charH(s.y); y -= py; return [s.x + x * c - y * sn, by + py + x * sn + y * c]; }
  return [s.x + x * c - y * sn, by + x * sn + y * c];
}

// ══════════════════════════════════════════════════════════════════
// REGIA
// ══════════════════════════════════════════════════════════════════
// ── timpii (în secunde; melodia merge în buclă, deci nu ne grăbim) ──
const INTRO = { title: [0, 3], A: [3, 6.4], B: [6.4, 9.8], rules: [9.8, 15.2], round0: [15.2, 18.2] };
const RAF = { first: 3.6, step: 4.8, tail: 4.6 }; // primul bulgăre, pasul între bulgări, după ultimul
const RAF_LEN = RAF.first + 2 * RAF.step + RAF.tail; // ≈ 17.8 s
const ROUND_CARD = 3.2, SCORE_CARD = 5.4, FINAL_CARD = 6, CELEB = 6.5;
const ROUND_INFO = [{ name: "RUNDA 1", value: 20, spots: 4 }, { name: "RUNDA 2", value: 30, spots: 3 }, { name: "FINALA", value: 50, spots: 3 }];
function makePlan() {
  let t = INTRO.round0[1]; const rounds = [];
  for (let r = 0; r < 3; r++) {
    const title = r === 0 ? null : t; if (r > 0) t += ROUND_CARD;
    const raf = [t, t + RAF_LEN]; t += 2 * RAF_LEN;
    const score = t; if (r < 2) t += SCORE_CARD;
    rounds.push({ r, title, raf, score, end: t });
  }
  return { rounds, final: t, celeb: t + FINAL_CARD, end: t + FINAL_CARD + CELEB };
}
const impOf = (s0, j) => s0 + RAF.first + j * RAF.step;

export function buildShow({ A, B, duel, seed = "" }) {
  const rand = rng(hashStr(`${seed}|${A?.code || A?.name}|${B?.code || B?.name}`));
  const pick = (arr) => arr[Math.floor(rand() * arr.length) % arr.length];
  const chance = (p) => rand() < p;
  const used = new Set();
  const line = (cat, opp) => { const pool = SHOW_LINES[cat] || [""]; let c = pool.filter((s) => !used.has(s)); if (!c.length) c = pool; const s = pick(c); used.add(s); return s.replaceAll("{o}", opp?.name || ""); };
  const P = { A, B }, other = (k) => (k === "A" ? "B" : "A");
  const PL = makePlan();
  const S = { A, B, duel, end: PL.end, tHud: INTRO.rules[0], tFinal: PL.celeb, rafs: [], bubbles: [], stamps: [], cards: [], cams: [], balls: [], bursts: [], covEv: [], flashes: [], shakes: [], dots: [], score: [], marks: [], captions: [] };
  const tr = { A: mkChar(), B: mkChar() };
  S.tracks = tr; S.decals = { A: [], B: [] }; S.fx = { A: [], B: [] }; S.mounds = { A: [], B: [] };

  // încetinitor scurt la fiecare lovitură
  const segs = [];
  PL.rounds.forEach((pl, r) => [pl.raf[0], pl.raf[1]].forEach((s0, q) => [0, 1, 2].forEach((j) => {
    const x = duel.rounds[r].throws[j]; const hit = q === 0 ? x.aHit : x.bHit;
    if (hit) { const ti = impOf(s0, j); segs.push({ t0: ti - 0.3, t1: ti, rate: 0.35 }, { t0: ti, t1: ti + 0.12, rate: 0.03 }); }
  })));
  const W = makeWarp(segs); S.W = W;
  const w = (t) => W(t);

  // bule: câte una pe ecran, cât să apuci să citești
  let bubbleFree = 0;
  const say = (who, t0, text, o = {}) => {
    if (!text || t0 < bubbleFree) return false;
    const dur = o.dur || clamp(2.2 + text.length * 0.05, 2.8, 3.8);
    const t1 = Math.min(t0 + dur, o.until ?? 1e9); if (t1 - t0 < 2.2) return false;
    S.bubbles.push({ who, t0, t1, text, shout: !!o.shout, inset: !!o.inset, seed: rand() });
    bubbleFree = t1 + 0.4; return true;
  };
  const cap = (t0, t1, text, kind = "") => S.captions.push({ t0, t1, text, kind });
  const fx = (k, t0, t1, kind, extra = {}) => S.fx[k].push({ t0, t1, kind, ...extra });
  const decal = (k, t0, t1, where, extra = {}) => S.decals[k].push({ t0, t1, where, seed: rand(), ...extra });
  const burst = (yard, t, x, y, o = {}) => S.bursts.push({ yard, t, x, y, n: o.n ?? 18, spd: o.spd ?? 520, up: o.up ?? 0.6, size: o.size ?? 9, life: o.life ?? 0.9, kind: o.kind || "snow", seed: rand() * 1000 });

  // INTRO
  S.cards.push({ kind: "title", t0: INTRO.title[0], t1: INTRO.title[1] });
  S.cards.push({ kind: "intro", who: "A", t0: INTRO.A[0], t1: INTRO.A[1] });
  S.cards.push({ kind: "intro", who: "B", t0: INTRO.B[0], t1: INTRO.B[1] });
  say("A", INTRO.A[0] + 0.4, line("open", B), { until: INTRO.A[1] - 0.1 });
  bubbleFree = INTRO.B[0]; say("B", INTRO.B[0] + 0.4, line("open", A), { until: INTRO.B[1] - 0.1 });
  S.cards.push({ kind: "rules", t0: INTRO.rules[0], t1: INTRO.rules[1] });
  S.cards.push({ kind: "round", r: 0, t0: INTRO.round0[0], t1: INTRO.round0[1] });
  S.cams.push({ t: 0, yard: "B", cx: 512, cy: 700, vw: 1024 }, { t: INTRO.round0[1], yard: "B", cx: 512, cy: 760, vw: 1024 });

  const throwStyles = ["clasic", "clasic", "genunchi", "salt", "fenta", "invartit"];
  const hitKinds = ["cap", "cap", "ureche", "fund", "burta", "peste"];
  const moves = ["fuga", "fuga", "alunecare", "rostogol", "varfuri"];
  let aPts = 0, bPts = 0; let lastHit = "";

  PL.rounds.forEach((pl) => {
    const r = pl.r; const RD = duel.rounds[r];
    if (pl.title != null) S.cards.push({ kind: "round", r, t0: pl.title, t1: pl.title + ROUND_CARD });

    pl.raf.forEach((s0, q) => {
      const th = q === 0 ? "A" : "B", df = other(th);
      const Pth = P[th], Pdf = P[df];
      const hides = RD.throws.map((x) => (th === "A" ? x.bHide : x.aHide));
      const targets = RD.throws.map((x) => (th === "A" ? x.aThrow : x.bThrow));
      const hits = RD.throws.map((x) => (th === "A" ? x.aHit : x.bHit));
      const imps = [0, 1, 2].map((j) => impOf(s0, j));
      const raf = { th, df, r, s0, t0: s0, t1: s0 + RAF_LEN, hides, targets, hits, styles: [], imps, wimps: imps.map(w) };
      S.rafs.push(raf);
      const c = tr[df];
      // intră în curte și fuge la prima ascunzătoare (se vede clar unde)
      const ws = w(s0);
      const h0 = hideSpot(COVERS[hides[0]]);
      c.set(ws, { x: 980, y: 1330, sink: 0, rot: 0, sx: 1, sy: 1, pose: "n", pivot: 0, alpha: 1, top: 1 });
      c.go(ws + 0.4, w(s0 + 1.7), { x: h0.x, y: h0.y }, E.io, { wob: (u, dt) => ({ sink: -Math.abs(Math.sin(dt * 14)) * 0.04 }) });
      c.set(c.t, { top: 0 });
      c.go(c.t, c.t + 0.25, { sink: h0.sink }, E.in);
      S.cams.push({ t: s0, yard: df, cx: 512, cy: 760, vw: 1024 });
      cap(s0, s0 + 2.1, `RAFALA LUI ${(Pth?.name || "").toUpperCase()}`, "title");

      [0, 1, 2].forEach((j) => {
        const tI = imps[j], wI = w(tI);
        const cv = COVERS[hides[j]], hs = hideSpot(cv), pk = peekSpot(cv);
        const tgt = COVERS[targets[j]];
        const nextStop = j < 2 ? imps[j + 1] - 1.4 : s0 + RAF_LEN - 2.7;
        // mutarea la ascunzătoarea j
        if (j > 0) {
          const t0 = Math.max(c.t, w(tI - 3.1)), t1 = w(tI - 1.95);
          let mv = pick(moves); if (hides[j] === hides[j - 1]) mv = "stai";
          relocate(c, df, t0, t1, mv, hs);
          if (mv === "alunecare" && chance(0.6)) say(df, tI - 2.9, line("slip", Pth), { until: tI - 0.6 });
        }
        // povestea bulgărelui, pas cu pas
        cap(j === 0 ? s0 + 2.1 : tI - 3.1, tI - 1.4, `${Pdf?.name || ""} se ascunde…`, "step");
        cap(tI - 1.4, tI, `${Pth?.name || ""} țintește: ${tgt.name}`, "aim");
        cap(tI, tI + 1.7, hits[j] ? `LOVIT! ${Pdf?.name || ""} era după ${cv.name}` : `RATAT! ${Pdf?.name || ""} era după ${cv.name}`, hits[j] ? "hit" : "miss");
        S.marks.push({ yard: df, kind: "hide", spot: hides[j], t0: tI - 1.85, t1: tI, who: df });
        S.marks.push({ yard: df, kind: "target", spot: targets[j], t0: tI - 1.4, t1: tI + 0.5, who: th, n: j + 1 });
        S.cams.push({ t: tI - 1.5, yard: df, ...camAt(1024) }, { t: tI - 0.9, yard: df, ...frameOf([cv, tgt]) });
        // iese să se uite chiar înainte de bulgăre
        c.set(Math.max(c.t, wI - 0.55), { top: 1 });
        c.go(c.t, wI - 0.32, { x: pk.x, y: pk.y, sink: 0.12 }, E.out);
        const style = pick(throwStyles); raf.styles.push(style);
        S.balls.push({ yard: df, raf: S.rafs.length - 1, j, tR: w(tI - 0.6), tI: wI, target: null, hit: hits[j], th });
        S.dots.push({ who: th, r, j, t: tI, hit: hits[j] });
        S.stamps.push({ yard: df, t0: tI, t1: tI + 1.7, hit: hits[j] });
        if (hits[j]) {
          let kd = pick(hitKinds); if (kd === lastHit) kd = pick(hitKinds);
          if (kd === "cap" && (cv.type === "brad" || cv.type === "casuta")) kd = "peste";
          lastHit = kd;
          hitReaction(df, wI, kd, w(tI + 1.5), pk.x < 512 ? 1 : -1);
          S.flashes.push({ t: tI });
          S.shakes.push({ w: wI, amp: 16 });
          S.balls[S.balls.length - 1].kind = kd;
          const st0 = c.at(wI - 0.001); const hc = charH(st0.y);
          const dirH = pk.x < 512 ? 1 : -1; const hc0 = { cx: pk.x + dirH * hc * 0.4, cy: pk.y - hc * 0.5 };
          S.cams.push({ t: tI - 0.05, yard: df, ...frameOf([cv, tgt]) }, { t: tI + 0.18, yard: df, ...hc0, vw: Math.max(520, hc * 1.75) }, { t: tI + 1.5, yard: df, ...hc0, vw: Math.max(500, hc * 1.65) });
          say(df, tI + 0.3, line(kd === "cap" || kd === "peste" ? "head" : kd === "ureche" ? "ear" : kd === "fund" ? "butt" : "belly", Pth), { until: nextStop });
        } else {
          coverHit(df, targets[j], wI);
          S.shakes.push({ w: wI, amp: 6 });
          c.set(wI + 0.05, { pose: "v" });
          c.go(wI + 0.05, wI + 1.4, { sink: 0 }, E.lin, { wob: (u, dt) => ({ sink: -Math.abs(Math.sin(dt * 11)) * 0.07 }) });
          c.set(c.t, { pose: "n" });
          S.cams.push({ t: tI + 1.3, yard: df, ...frameOf([cv, tgt]) });
          const tp = tgt.type;
          if (tp === "casuta" && chance(0.7)) say("house", tI + 0.3, line("house"), { shout: true, until: nextStop });
          else if (chance(0.8)) say(df, tI + 0.3, line(tp === "om" ? "snowman" : tp === "brad" ? "tree" : tp === "sanie" ? "sled" : "taunt", Pth), { until: nextStop });
        }
        S.cams.push({ t: tI + 1.9, yard: df, ...camAt(1024) });
      });
      // bilanțul rafalei
      const nh = hits.filter(Boolean).length;
      const tTally = imps[2] + 2.0;
      S.cards.push({ kind: "tally", th, n: nh, t0: tTally, t1: s0 + RAF_LEN - 0.05 });
      if (nh >= 2) say(th, tTally + 0.1, line("brag", Pdf), { inset: true, until: s0 + RAF_LEN - 0.05 });
      else if (nh === 0) say(th, tTally + 0.1, line("whiff", Pdf), { inset: true, until: s0 + RAF_LEN - 0.05 });
    });

    // tabela rundei
    aPts += RD.aGain; bPts += RD.bGain;
    S.score.push({ t: pl.score + 0.6, a: aPts, b: bPts });
    if (r < 2) S.cards.push({ kind: "score", r, aHits: RD.aHits, bHits: RD.bHits, winner: RD.winner, gain: [RD.aGain, RD.bGain], total: [aPts, bPts], t0: pl.score, t1: pl.end - 0.05 });
  });

  // FINAL
  const fw = duel.aPoints > duel.bPoints ? "A" : duel.bPoints > duel.aPoints ? "B" : null; const fl = fw ? other(fw) : null;
  S.final = { winner: fw, a: duel.aPoints, b: duel.bPoints, rounds: duel.rounds.map((x) => [x.aGain, x.bGain]), r3: { aHits: duel.rounds[2].aHits, bHits: duel.rounds[2].bHits, winner: duel.rounds[2].winner } };
  S.cards.push({ kind: "final", t0: PL.final, t1: PL.celeb - 0.05 });
  const fy = fw || "A";
  S.finalYard = fy;
  const wf = w(PL.celeb);
  const gk = fw ? fl : "B";
  const cw = tr[fy], cl = tr[gk];
  cw.set(wf - 0.01, { x: 470, y: 1290, sink: 0, rot: 0, sx: 1, sy: 1, pose: fw ? "v" : "n", pivot: 0, alpha: 1, top: 0 });
  if (fw) {
    cw.loop(wf, wf + CELEB + 1, (dt) => ({ sink: -Math.abs(Math.sin(dt * 7)) * 0.06, rot: Math.sin(dt * 7) * 4 }));
    for (let q = 0; q < 5; q++) burst(fy, wf + q * 0.5, 300 + q * 110, 560, { n: 40, spd: 420, up: 0.5, kind: "confetti", life: 2.2, size: 12 });
  }
  S.guest = { who: gk };
  cl.set(wf - 0.01, { x: 760, y: 1250, sink: 0, rot: 0, sx: 1, sy: 1, pose: fw ? "i" : "n", pivot: 0, alpha: 1, top: 0 });
  S.mounds[gk].push({ t0: wf + 0.6, t1: wf + 1.4, half: !fw });
  if (fw) { decal(fl, wf + 1.4, wf + 30, "carrot"); decal(fl, wf + 1.5, wf + 30, "bucket"); }
  else S.mounds.A.push({ t0: wf + 0.6, t1: wf + 1.4, half: true });
  S.cams.push({ t: PL.final, yard: fy, cx: 512, cy: 760, vw: 1024 }, { t: PL.celeb, yard: fy, cx: 610, cy: 1020, vw: 760 }, { t: PL.end, yard: fy, cx: 610, cy: 1000, vw: 700 });
  bubbleFree = PL.celeb + 0.2;
  if (fw) { say(fl, PL.celeb + 0.5, line("buried", P[fw]), { dur: 3 }); say(fw, PL.celeb + 3.6, line("finalWin", P[fl]), { dur: 2.8, until: PL.end }); }
  else say("A", PL.celeb + 0.5, line("finalTie", B), { dur: 3.2 });
  S.cards.push({ kind: "end", t0: PL.celeb + 1.5, t1: PL.end + 5 });

  S.cams.sort((a, b) => a.t - b.t);
  S.balls.forEach((b) => {
    const raf = S.rafs[b.raf];
    if (b.hit) { const st = tr[b.yard].at(b.tI); const kd = b.kind; const [fx0, fy0] = faceOf(P[b.yard], st.pose); const lp = kd === "burta" ? [fx0 * 0.4, -480] : kd === "fund" ? [10, -400] : kd === "ureche" ? [fx0 + 70, fy0] : [fx0, fy0]; const [x, y] = charPoint(st, lp[0], lp[1]); b.target = { x, y }; }
    else { const cv = COVERS[raf.targets[b.j]]; b.target = { x: cv.x, y: cv.y - covH(cv) * 0.5 }; }
  });
  return S;

  // ── mișcări ──
  function relocate(c, k, t0, t1, mv, hs) {
    const fromX = c.cur.x, fromY = c.cur.y, side = Math.sign(hs.x - fromX) || 1;
    c.go(t0, t0 + 0.08, { sink: 0, rot: 0, pose: "n", pivot: 0, sx: 1, sy: 1, top: 1 }, E.out);
    const a = c.t, b = Math.max(a + 0.1, t1 - 0.1);
    if (mv === "stai") { c.go(a, (a + b) / 2, { x: fromX + side * 30 }, E.out); c.go((a + b) / 2, b, { x: hs.x, y: hs.y }, E.io); }
    else if (mv === "rostogol") { c.set(a, { pivot: 1, sx: 0.85, sy: 0.85 }); c.go(a, b, { x: hs.x, y: hs.y, rot: side * 720 }, E.io); c.set(b, { rot: 0, pivot: 0, sx: 1, sy: 1 }); }
    else if (mv === "alunecare") {
      const m = (a + b) / 2;
      c.go(a, m, { x: lerp(fromX, hs.x, 0.5), y: lerp(fromY, hs.y, 0.5) }, E.in, { wob: (u, dt) => ({ sink: -Math.abs(Math.sin(dt * 18)) * 0.04 }) });
      c.set(m, { pivot: 1 }); c.go(m, m + 0.1, { rot: -side * 95, sink: -0.1 }, E.out); c.go(m + 0.1, b - 0.05, { x: hs.x, y: hs.y, sink: 0.3 }, E.out);
      c.go(b - 0.05, b, { rot: 0, sink: 0 }, E.out); c.set(b, { pivot: 0 });
      fx(k, m + 0.1, b + 0.8, "stars"); burst(k, m + 0.15, lerp(fromX, hs.x, 0.6), lerp(fromY, hs.y, 0.6) - 20, { n: 16, spd: 380 });
    } else if (mv === "varfuri") c.go(a, b, { x: hs.x, y: hs.y }, E.lin, { wob: (u, dt) => ({ sink: -Math.abs(Math.sin(dt * 12)) * 0.08, rot: Math.sin(dt * 12) * 5 }) });
    else c.go(a, b, { x: hs.x, y: hs.y }, E.io, { wob: (u, dt) => ({ sink: -Math.abs(Math.sin(dt * 18)) * 0.05, rot: side * 7 }) });
    c.set(Math.max(c.t, t1 - 0.1), { top: 0 });
    c.go(c.t, t1 + 0.06, { sink: hs.sink, rot: 0, pose: "n", sx: 1, sy: 1 }, E.in);
    burst(k, t1, hs.x, hs.y - 10, { n: 8, spd: 220, size: 7 });
  }
  function hitReaction(k, t, kind, until, side) {
    const c = tr[k]; const end = Math.min(t + 1.15, until); const dir = side;
    c.set(t, { pose: "n", pivot: 0, rot: 0, sink: 0.08, sx: 1, sy: 1 });
    if (kind === "cap" || kind === "peste") {
      decal(k, t, end + 0.6, "face", { size: 1 });
      fx(k, t + 0.25, end + 0.4, "stars");
      if (kind === "cap") {
        c.go(t, t + 0.05, { sx: 1.08, sy: 0.92 }, E.out);
        c.go(t + 0.05, t + 0.36, { rot: dir * 88, sx: 1, sy: 1 }, E.in);
        c.go(t + 0.36, t + 0.5, { rot: dir * 80 }, E.out); c.go(t + 0.5, t + 0.58, { rot: dir * 88 }, E.in);
        burst(k, t + 0.36, c.cur.x + dir * 200, c.cur.y - 10, { n: 22, spd: 420 });
        c.go(Math.max(t + 0.6, end - 0.32), end, { rot: 0, pose: "i" }, E.back);
      } else {
        c.set(t + 0.04, { pivot: 1 });
        c.go(t + 0.04, t + 0.45, { rot: dir * 360, sink: -0.3 }, E.out);
        c.go(t + 0.45, t + 0.6, { sink: 0.05 }, E.in); c.set(t + 0.6, { rot: 0, pivot: 0 });
        c.go(t + 0.6, t + 0.7, { sx: 1.1, sy: 0.85 }, E.out); c.go(t + 0.7, t + 0.82, { sx: 1, sy: 1, pose: "i" }, E.out);
        c.loop(t + 0.82, end, (dt, u) => ({ rot: Math.sin(dt * 9) * 9 * (1 - u) }));
      }
    } else if (kind === "ureche") {
      decal(k, t, end + 0.6, "ear", { size: 1 });
      c.go(t, t + 0.7, { sx: 1 }, E.lin, { wob: (u) => ({ sx: Math.cos(u * Math.PI * 4) - 1, rot: Math.sin(u * Math.PI * 4) * 6 }) });
      c.loop(t + 0.7, end, (dt, u) => ({ rot: Math.sin(dt * 9) * 9 * (1 - u) }));
      c.set(end - 0.25, { pose: "i" });
      fx(k, t + 0.05, end + 0.5, "redEar"); fx(k, t + 0.7, end + 0.4, "stars");
    } else if (kind === "fund") {
      decal(k, t, end + 0.6, "butt", { size: 1 });
      c.go(t, t + 0.3, { sink: -0.42, sy: 1.15, sx: 0.88, rot: dir * 10 }, E.out);
      c.go(t + 0.3, t + 0.56, { sink: 0.05, sy: 0.88, sx: 1.1, rot: 0 }, E.in);
      c.go(t + 0.56, t + 0.66, { sy: 1, sx: 1 }, E.out);
      c.loop(t + 0.66, end, (dt) => ({ x: Math.sin(dt * 44) * 6, rot: Math.sin(dt * 22) * 5 }));
      fx(k, t + 0.56, end + 0.3, "shiver");
    } else {
      decal(k, t, end + 0.6, "belly", { size: 1 });
      c.go(t, t + 0.13, { sy: 0.8, sx: 1.14, sink: 0.12 }, E.out);
      c.go(t + 0.13, t + 0.45, { sy: 0.92, sx: 1.05 }, E.io);
      c.set(t + 0.45, { pose: "i" }); c.go(t + 0.45, end, { sy: 1, sx: 1, sink: 0.05 }, E.io);
      fx(k, t + 0.2, end + 0.3, "sweat");
    }
    const st = c.at(t); const [fx0, fy0] = faceOf(P[k], "n"); const [px, py] = charPoint(st, fx0, fy0);
    burst(k, t, px, py, { n: 30, spd: 620, up: 0.2, size: 11 });
    return end;
  }
  function coverHit(k, spot, t) {
    const cv = COVERS[spot];
    S.covEv.push({ yard: k, raf: S.rafs.length - 1, spot, t, kind: cv.type, side: chance(0.5) ? 1 : -1 });
    burst(k, t, cv.x, cv.y - covH(cv) * 0.5, { n: 26, spd: 560, up: 0.4, size: 11 });
    if (cv.type === "brad") burst(k, t + 0.05, cv.x, cv.y - covH(cv) * 0.75, { n: 40, spd: 100, up: -0.2, size: 8, life: 1.5, kind: "fall" });
    if (cv.type === "casuta") burst(k, t + 0.05, cv.x, cv.y - covH(cv) * 0.8, { n: 30, spd: 260, up: 0.7, size: 8, life: 1.2 });
  }
}
function mkChar() { return new Track({ x: -400, y: 1300, sink: 0, rot: 0, sx: 1, sy: 1, alpha: 1, pose: "n", pivot: 0, top: 0 }); }
const camAt = (vw) => ({ cx: 512, cy: 760, vw });
function frameOf(covs) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  covs.forEach((c) => { const w = covW(c), h = covH(c); x0 = Math.min(x0, c.x - w * 0.62); x1 = Math.max(x1, c.x + w * 0.62); y0 = Math.min(y0, c.y - h); y1 = Math.max(y1, c.y); });
  const vw = clamp(x1 - x0 + 120, 560, 1024);
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 + 40, vw };
}

// ══════════════════════════════════════════════════════════════════
// DESENUL
// ══════════════════════════════════════════════════════════════════
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function blob(g, r, seed, pts = 13) {
  const Pp = []; for (let i = 0; i < pts; i++) { const a = (i / pts) * Math.PI * 2, rr = r * (0.7 + h01(seed * 97 + i) * 0.55); Pp.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  g.beginPath(); const m0 = mid(Pp[pts - 1], Pp[0]); g.moveTo(m0[0], m0[1]);
  for (let i = 0; i < pts; i++) { const p = Pp[i], m = mid(p, Pp[(i + 1) % pts]); g.quadraticCurveTo(p[0], p[1], m[0], m[1]); }
  g.closePath();
}
function splat(g, x, y, r, seed, age) {
  g.save(); g.translate(x, y);
  g.fillStyle = "rgba(110,140,200,0.4)"; blob(g, r * 1.08, seed + 1); g.fill();
  const gr = g.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r); gr.addColorStop(0, "#ffffff"); gr.addColorStop(1, "#dfe9fb");
  g.fillStyle = gr; blob(g, r, seed); g.fill();
  for (let i = 0; i < 6; i++) { const a = h01(seed + i * 3) * 7, d = r * (1.15 + h01(seed + i * 5) * 0.5); g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, r * (0.1 + h01(seed + i) * 0.12), 0, 7); g.fill(); }
  const drip = clamp(age / 1.4, 0, 1) * r * 0.9;
  for (let i = 0; i < 3; i++) { const dx = (h01(seed + i * 11) - 0.5) * r * 1.2; g.beginPath(); g.ellipse(dx, r * 0.6 + drip * 0.5, r * 0.13, r * 0.25 + drip * 0.5, 0, 0, 7); g.fill(); }
  g.restore();
}
function star5(g, x, y, r, rot) { g.beginPath(); for (let s = 0; s < 10; s++) { const a = rot - Math.PI / 2 + s * Math.PI / 5, rr = s % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); }
function outlined(g, txt, x, y, fill, stroke, lw) { g.lineJoin = "round"; g.strokeStyle = stroke; g.lineWidth = lw; g.strokeText(txt, x, y); g.fillStyle = fill; g.fillText(txt, x, y); }
function burstShape(g, x, y, r, n, seed) { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2, rr = i % 2 ? r * (0.62 + h01(seed + i) * 0.12) : r * (0.95 + h01(seed + i * 3) * 0.15); g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.62); } g.closePath(); }
function wrap(g, text, maxW) { const words = text.split(" "); const out = []; let cur = ""; for (const wd of words) { const t = cur ? cur + " " + wd : wd; if (g.measureText(t).width > maxW && cur) { out.push(cur); cur = wd; } else cur = t; } if (cur) out.push(cur); return out; }
function fitFont(g, text, maxW, px, mk) { let p = px; g.font = mk(p); while (p > 9 && g.measureText(text).width > maxW) { p -= 1; g.font = mk(p); } return p; }

function viewAt(S, t, W, H) {
  const ks = S.cams; let i = 0; while (i < ks.length - 1 && ks[i + 1].t <= t) i++;
  const a = ks[i], b = ks[i + 1] && ks[i + 1].yard === a.yard ? ks[i + 1] : null;
  const res = (k) => { if (k.face) { const st = S.tracks[k.face].at(S.W(t)); const [fx0, fy0] = faceOf(k.face === "A" ? S.A : S.B, st.pose); const [x, y] = charPoint(st, fx0, fy0); return { cx: x, cy: y + k.vw * 0.25, vw: k.vw }; } return k; };
  let v;
  if (!b || t <= a.t) v = res(a);
  else { const u = E.io(clamp((t - a.t) / Math.max(0.001, b.t - a.t), 0, 1)); const A0 = res(a), B0 = res(b); v = { cx: lerp(A0.cx, B0.cx, u), cy: lerp(A0.cy, B0.cy, u), vw: lerp(A0.vw, B0.vw, u) }; }
  const vw = clamp(v.vw, 240, 1024), vh = vw * H / W;
  const cx = vw >= 1024 ? 512 : clamp(v.cx, vw / 2, 1024 - vw / 2);
  const cy = clamp(v.cy, Math.min(760, -260 + vh / 2), Math.max(760, 1700 - vh / 2));
  return { yard: a.yard, cx, cy, vw, z: W / vw };
}

function drawPlate(g, img, v, W, H, shx, shy) {
  const z = v.z; const ox = W / 2 - v.cx * z + shx, oy = H / 2 - v.cy * z + shy;
  const top = oy, bot = oy + SCENE.H * z;
  if (top > 0) { const gr = g.createLinearGradient(0, 0, 0, top); gr.addColorStop(0, "#0b1426"); gr.addColorStop(1, "#26344d"); g.fillStyle = gr; g.fillRect(0, 0, W, top + 1); }
  if (bot < H) { const gr = g.createLinearGradient(0, bot - 1, 0, H); gr.addColorStop(0, "#616d91"); gr.addColorStop(1, "#4a5577"); g.fillStyle = gr; g.fillRect(0, bot - 1, W, H - bot + 1); }
  if (img) g.drawImage(img, ox, oy, SCENE.W * z, SCENE.H * z);
  return { ox, oy };
}
function drawLights(g, t, toScr, z) {
  g.save(); g.globalCompositeOperation = "lighter";
  LIGHTS.forEach(([x, y], i) => {
    const tw = 0.55 + 0.45 * Math.sin(t * (2 + h01(i) * 3) + i * 1.7); const [sx, sy] = toScr(x, y); const r = (16 + h01(i + 3) * 10) * z * 2.2;
    const gl = g.createRadialGradient(sx, sy, 0, sx, sy, r); gl.addColorStop(0, `rgba(255,205,120,${0.5 * tw})`); gl.addColorStop(1, "rgba(255,160,60,0)");
    g.fillStyle = gl; g.fillRect(sx - r, sy - r, r * 2, r * 2);
  });
  g.restore();
}
function drawShadow(g, x, y, w, alpha = 0.32) {
  g.save(); g.translate(x, y); g.scale(1, 0.18);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, w); gr.addColorStop(0, `rgba(10,18,45,${alpha})`); gr.addColorStop(1, "rgba(10,18,45,0)");
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, w, 0, 7); g.fill(); g.restore();
}

function coverState(S, yard, rafIdx, spot, w) {
  let shake = 0, hitAt = -1, side = 1;
  for (const e of S.covEv) { if (e.yard !== yard || e.raf !== rafIdx || e.spot !== spot || e.t > w) continue; const dt = w - e.t; hitAt = dt; side = e.side; if (dt < 0.8) shake += Math.sin(dt * 46) * 9 * (1 - dt / 0.8); }
  return { shake, hitAt, side };
}
function drawCoverImg(g, A, c, st) {
  const h = covH(c), wd = covW(c);
  drawShadow(g, c.x, c.y - 4, wd * 0.62);
  g.save(); g.translate(c.x + st.shake, c.y);
  if (c.type === "sanie" && st.hitAt >= 0) { const u = st.hitAt; const rot = u < 0.25 ? E.in(u / 0.25) * 82 : 82 + Math.sin((u - 0.25) * 16) * 4 * Math.max(0, 1 - (u - 0.25)); g.translate(st.side * wd * 0.35, 0); g.rotate(st.side * rot * RAD); g.translate(-st.side * wd * 0.35, 0); }
  if (c.type === "brad" && st.hitAt >= 0 && st.hitAt < 0.9) { g.rotate(Math.sin(st.hitAt * 30) * 2.5 * (1 - st.hitAt / 0.9) * RAD); }
  if (c.type === "om") { const img = st.hitAt >= 0 ? A.omCorp : A.om; if (img) g.drawImage(img, -wd / 2, -h, wd, h); }
  else { const img = A[c.type]; if (img) g.drawImage(img, -wd / 2, -h, wd, h); }
  if (c.type === "casuta" && st.hitAt >= 0 && st.hitAt < 1.4) { g.globalCompositeOperation = "lighter"; const a = 0.6 * (1 - st.hitAt / 1.4); const gl = g.createRadialGradient(wd * 0.15, -h * 0.4, 0, wd * 0.15, -h * 0.4, h * 0.6); gl.addColorStop(0, `rgba(255,220,140,${a})`); gl.addColorStop(1, "rgba(255,200,120,0)"); g.fillStyle = gl; g.fillRect(-wd, -h * 1.2, wd * 2.4, h * 1.6); g.globalCompositeOperation = "source-over"; }
  g.restore();
  if (c.type === "om" && st.hitAt >= 0 && A.omCap) {
    const k = h / OM_CAP.ih; const hw = OM_CAP.w * k, hh = OM_CAP.h * k;
    const x0 = c.x - wd / 2 + (OM_CAP.x + OM_CAP.w / 2) * k, y0 = c.y - h + hh / 2;
    const u = clamp(st.hitAt / 0.85, 0, 1);
    const x = x0 + st.side * u * wd * 1.3, y = y0 - Math.sin(u * Math.PI) * h * 0.55 + E.in(u) * (h - hh * 0.4);
    g.save(); g.translate(x, y); g.rotate(st.side * u * 520 * RAD); g.drawImage(A.omCap, -hw / 2, -hh / 2, hw, hh); g.restore();
  }
}

function drawChar(g, S, k, img, s, w) {
  if (!img || s.alpha <= 0) return;
  const P = k === "A" ? S.A : S.B;
  const Hc = charH(s.y), K = Hc / 960, sinkPx = (s.sink || 0) * Hc;
  const [fx0, fy0] = faceOf(P, s.pose);
  drawShadow(g, s.x, s.y + 2, Hc * 0.24, 0.35 * clamp(1 + Math.min(0, s.sink) * 2, 0.2, 1));
  g.save();
  g.beginPath(); g.rect(s.x - Hc * 3, s.y - Hc * 4, Hc * 6, Hc * 4 + 3); g.clip();
  g.translate(s.x, s.y + sinkPx);
  if (s.pivot) { g.translate(0, -Hc * 0.5); g.rotate(s.rot * RAD); g.translate(0, Hc * 0.5); } else g.rotate(s.rot * RAD);
  g.scale(s.sx, s.sy);
  g.drawImage(img, -360 * K, -1060 * K, 720 * K, 1080 * K);
  for (const d of S.decals[k]) {
    if (w < d.t0 || w > d.t1) continue;
    const age = w - d.t0; g.globalAlpha = clamp((d.t1 - w) / 0.5, 0, 1);
    if (d.where === "face") splat(g, (fx0 + (d.seed < 0.5 ? -42 : 42)) * K, (fy0 - 22) * K, 30 * K, d.seed * 100, age);
    else if (d.where === "ear") splat(g, (fx0 + 70) * K, fy0 * K, 26 * K, d.seed * 100, age);
    else if (d.where === "belly") splat(g, fx0 * 0.4 * K, -480 * K, 50 * K, d.seed * 100, age);
    else if (d.where === "butt") splat(g, 20 * K, -400 * K, 46 * K, d.seed * 100, age);
    else if (d.where === "carrot") { g.fillStyle = "#FF8A1F"; g.strokeStyle = "#5a2a00"; g.lineWidth = 6 * K; g.beginPath(); g.moveTo((fx0 - 8) * K, (fy0 + 10) * K); g.lineTo((fx0 + 130) * K, (fy0 + 30) * K); g.lineTo((fx0 - 8) * K, (fy0 + 44) * K); g.closePath(); g.fill(); g.stroke(); }
    else if (d.where === "bucket") { g.fillStyle = "#1c1c24"; g.save(); g.translate(fx0 * K, (fy0 - 150) * K); g.rotate(-0.15); roundRect(g, -80 * K, -130 * K, 160 * K, 130 * K, 10 * K); g.fill(); roundRect(g, -120 * K, -14 * K, 240 * K, 28 * K, 12 * K); g.fill(); g.fillStyle = "#B3202F"; g.fillRect(-80 * K, -44 * K, 160 * K, 24 * K); g.restore(); }
    g.globalAlpha = 1;
  }
  for (const f of S.fx[k]) {
    if (w < f.t0 || w > f.t1) continue;
    const dt = w - f.t0; g.globalAlpha = clamp((f.t1 - w) / 0.3, 0, 1) * clamp(dt / 0.12, 0, 1);
    const fx = fx0 * K, fy = fy0 * K, R = 140 * K;
    if (f.kind === "stars") { for (let q = 0; q < 4; q++) { const a = dt * 7 + q * Math.PI / 2; g.fillStyle = q % 2 ? "#FFE36B" : "#FFFFFF"; star5(g, fx + Math.cos(a) * R, fy - R * 0.9 + Math.sin(a) * R * 0.28, R * 0.24, a); g.fill(); } }
    else if (f.kind === "redEar") { const x = fx + 70 * K; const gl = g.createRadialGradient(x, fy, 1, x, fy, R * 0.5); gl.addColorStop(0, "rgba(255,40,40,0.9)"); gl.addColorStop(1, "rgba(255,40,40,0)"); g.fillStyle = gl; g.fillRect(x - R * 0.5, fy - R * 0.5, R, R); g.strokeStyle = "#fff"; g.lineWidth = 6 * K; for (let q = 1; q <= 2; q++) { const rr = R * (0.35 + q * 0.18) + (dt * 300 * K) % (R * 0.18); g.beginPath(); g.arc(x, fy, rr, -0.6, 0.6); g.stroke(); } }
    else if (f.kind === "shiver") { g.strokeStyle = "#9FDcff"; g.lineWidth = 7 * K; for (const sd of [-1, 1]) { g.beginPath(); for (let q = 0; q < 8; q++) { const y = -780 * K + q * 60 * K; const x = sd * (260 * K + Math.sin(dt * 30 + q) * 18 * K); q ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); } }
    else if (f.kind === "sweat") { for (let q = 0; q < 2; q++) { const u = ((dt * 1.3 + q * 0.5) % 1); g.fillStyle = "#7FD3FF"; g.beginPath(); const x = fx + (q ? 70 : -75) * K, y = fy - 60 * K + u * 80 * K, r = 16 * K; g.moveTo(x, y - r); g.quadraticCurveTo(x + r * 0.8, y + r * 0.4, x, y + r * 0.6); g.quadraticCurveTo(x - r * 0.8, y + r * 0.4, x, y - r); g.fill(); } }
    g.globalAlpha = 1;
  }
  g.restore();
}

function drawMound(g, s, m, w) {
  if (w < m.t0) return; const u = E.out(clamp((w - m.t0) / (m.t1 - m.t0), 0, 1)); const Hc = charH(s.y); const hgt = (m.half ? 0.35 : 0.62) * Hc * u; const hw = Hc * 0.36;
  const gr = g.createLinearGradient(0, s.y - hgt, 0, s.y); gr.addColorStop(0, "#ffffff"); gr.addColorStop(1, "#c3d1ee");
  g.fillStyle = gr; g.beginPath(); g.moveTo(s.x - hw - 20, s.y + 4); g.quadraticCurveTo(s.x - hw, s.y - hgt * 0.8, s.x - hw * 0.4, s.y - hgt); g.quadraticCurveTo(s.x, s.y - hgt * 1.08, s.x + hw * 0.4, s.y - hgt); g.quadraticCurveTo(s.x + hw, s.y - hgt * 0.8, s.x + hw + 20, s.y + 4); g.closePath(); g.fill();
  if (u > 0.95 && !m.half) { g.fillStyle = "#1a1a24"; [0.2, 0.42].forEach((f) => { g.beginPath(); g.arc(s.x, s.y - hgt * f * 1.4, Hc * 0.022, 0, 7); g.fill(); }); g.strokeStyle = "#5a3a22"; g.lineWidth = Hc * 0.018; g.beginPath(); g.moveTo(s.x - hw * 0.8, s.y - hgt * 0.75); g.lineTo(s.x - hw * 1.5, s.y - hgt * 1.05); g.moveTo(s.x + hw * 0.8, s.y - hgt * 0.75); g.lineTo(s.x + hw * 1.5, s.y - hgt * 1.0); g.stroke(); }
}

function drawBursts(g, S, yard, w) {
  for (const b of S.bursts) {
    if (b.yard !== yard) continue; const dt = w - b.t; if (dt < 0 || dt > b.life) continue;
    for (let i = 0; i < b.n; i++) {
      const r1 = h01(b.seed + i), r2 = h01(b.seed + i * 7 + 3), r3 = h01(b.seed + i * 13 + 5); let x, y; const sz = b.size * (0.5 + r3);
      if (b.kind === "fall") { x = b.x + (r1 - 0.5) * 260; y = b.y + r2 * 120 + dt * (220 + r3 * 260); }
      else { const a = -Math.PI / 2 + (r1 - 0.5) * Math.PI * (2 - b.up); const v = b.spd * (0.35 + r2 * 0.8); x = b.x + Math.cos(a) * v * dt; y = b.y + Math.sin(a) * v * dt + 900 * dt * dt; }
      const al = 1 - dt / b.life;
      if (b.kind === "confetti") { g.save(); g.translate(x, y - 140 * dt); g.rotate(dt * 9 + i); g.fillStyle = ["#FF3B4E", "#FFD36B", "#3EE07A", "#4FC3FF", "#C77DFF"][i % 5]; g.globalAlpha = al; g.fillRect(-sz / 2, -sz / 4, sz, sz / 2); g.restore(); }
      else { g.globalAlpha = al; g.fillStyle = i % 4 ? "#ffffff" : "#d4e2ff"; g.beginPath(); g.arc(x, y, sz * (1 - dt / b.life * 0.5), 0, 7); g.fill(); }
    }
  }
  g.globalAlpha = 1;
}

function drawYard(g, S, yard, w, v, W, H, A, opts = {}) {
  let shx = 0, shy = 0;
  for (const sh of S.shakes || []) { const dt = w - sh.w; if (dt < 0 || dt > 0.4) continue; const a = sh.amp * (1 - dt / 0.4); shx += Math.sin(dt * 90) * a; shy += Math.cos(dt * 77) * a * 0.6; }
  const { ox, oy } = drawPlate(g, A.curte, v, W, H, shx, shy);
  const z = v.z; const toScr = (x, y) => [ox + x * z, oy + y * z];
  drawLights(g, opts.tLights ?? w, toScr, z);
  g.save(); g.translate(ox, oy); g.scale(z, z);
  const rafIdx = opts.rafIdx ?? -1; const r = opts.round ?? 0;
  const items = [];
  COVERS.forEach((c) => { if (r > 0 && c.id === 3) return; items.push({ y: c.y, draw: () => drawCoverImg(g, A, c, coverState(S, yard, rafIdx, c.id, w)) }); });
  (opts.chars || []).forEach(({ k, s, img }) => { items.push({ y: s.top >= 0.5 ? 1e5 + s.y : s.y, draw: () => { drawChar(g, S, k, img, s, w); for (const m of S.mounds?.[k] || []) drawMound(g, s, m, w); } }); });
  items.sort((p, q) => p.y - q.y).forEach((it) => it.draw());
  drawBursts(g, S, yard, w);
  g.restore();
  return { toScr, z };
}

// ── elementele de deasupra ──
function drawBubble(g, b, ax, ay, W, H, t, below = false) {
  const age = t - b.t0, left = b.t1 - t; const pop = age < 0.16 ? E.back(age / 0.16) : left < 0.18 ? clamp(left / 0.18, 0, 1) : 1;
  if (pop <= 0.01) return;
  const fs = clamp(W * 0.05, 16, 22); g.font = COMIC(fs);
  const lines = wrap(g, b.text.toUpperCase(), Math.min(W * 0.66, 300));
  const tw = Math.max(...lines.map((l) => g.measureText(l).width)); const lh = fs * 1.1;
  const bw = tw + 26, bh = lines.length * lh + 18;
  const bx = clamp(ax - bw / 2, 8, W - bw - 8); let by = below ? ay + 26 : ay - bh - 30;
  by = clamp(by, 120, H - bh - 70);
  const cx = bx + bw / 2, cy = by + bh / 2;
  g.save(); g.translate(cx, cy); g.rotate((b.seed - 0.5) * 0.05); g.scale(pop, pop); g.translate(-cx, -cy);
  g.fillStyle = b.shout ? "#FFE45C" : "#ffffff"; g.strokeStyle = "#0d1430"; g.lineWidth = 3.5;
  if (b.shout) { burstShape(g, cx, cy, Math.max(bw * 0.62, bh * 1.2), 14, b.seed * 100); g.fill(); g.stroke(); }
  else {
    roundRect(g, bx, by, bw, bh, 14); g.fill(); g.stroke();
    const tx = clamp(ax, bx + 20, bx + bw - 20); const ey = below ? by : by + bh; const tipY = below ? Math.max(ay, by - 30) : Math.min(ay - 4, by + bh + 30);
    g.beginPath(); g.moveTo(tx - 10, ey); g.lineTo(ax, tipY); g.lineTo(tx + 10, ey); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = "#ffffff"; g.fillRect(tx - 8.5, below ? ey - 0.5 : ey - 4, 17, 4.5);
  }
  g.fillStyle = "#101426"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = COMIC(fs);
  lines.forEach((l, i) => g.fillText(l, cx, by + 9 + lh * (i + 0.5)));
  g.restore();
}
function faceCrop(g, img, P, x, y, r, ring) {
  if (!img) return; const f = SHOW_FACES[P?.code]?.n || [360, 220];
  g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.closePath(); g.fillStyle = "#1a2440"; g.fill(); g.clip();
  g.drawImage(img, f[0] - 80, f[1] - 84, 160, 160, x - r, y - r, r * 2, r * 2); g.restore();
  g.strokeStyle = ring; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
}
function glassPanel(g, x, y, w, h, r, border) {
  g.save(); roundRect(g, x, y, w, h, r); g.fillStyle = "rgba(8,12,30,0.84)"; g.fill(); g.lineWidth = 2; g.strokeStyle = border || "rgba(255,215,110,0.55)"; g.stroke(); g.restore();
}

function drawHud(g, S, t, W, imgs) {
  const hh = 64;
  const grd = g.createLinearGradient(0, 0, 0, hh); grd.addColorStop(0, "rgba(6,10,26,0.95)"); grd.addColorStop(1, "rgba(10,18,44,0.9)");
  g.fillStyle = grd; g.fillRect(0, 0, W, hh); g.fillStyle = "rgba(255,215,110,0.65)"; g.fillRect(0, hh - 2, W, 2);
  let a = 0, b = 0, pop = -9; for (const sc of S.score) if (sc.t <= t) { a = sc.a; b = sc.b; pop = t - sc.t; }
  let rr = 0; for (const c of S.cards) if (c.kind === "round" && c.t0 <= t) rr = c.r;
  const side = (who, P, pts, right) => {
    const tm = teamOf(P); const x = right ? W - 28 : 28;
    faceCrop(g, imgs?.[P?.code]?.n, P, x, 30, 20, tm.c1);
    g.textAlign = right ? "right" : "left"; g.textBaseline = "alphabetic";
    const nx = right ? W - 54 : 54; const maxW = W / 2 - 54 - 44;
    fitFont(g, (P?.name || "?").toUpperCase(), maxW, 17, (p) => UIF(p));
    outlined(g, (P?.name || "?").toUpperCase(), nx, 27, "#ffffff", "#0d1430", 3);
    for (let j = 0; j < 3; j++) {
      const d = S.dots.find((q) => q.who === who && q.r === rr && q.j === j); const done = d && d.t <= t;
      const xx = right ? nx - (2 - j) * 15 - 6 : nx + j * 15 + 6, yy = 44;
      g.beginPath(); g.arc(xx, yy, 5.5, 0, 7); g.fillStyle = done ? (d.hit ? "#5CFF9A" : "rgba(255,255,255,0.18)") : "rgba(255,255,255,0.07)"; g.fill();
      g.lineWidth = 1.2; g.strokeStyle = "rgba(255,255,255,0.35)"; g.stroke();
      if (done && !d.hit) { g.strokeStyle = "rgba(255,255,255,0.55)"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(xx - 3, yy - 3); g.lineTo(xx + 3, yy + 3); g.moveTo(xx + 3, yy - 3); g.lineTo(xx - 3, yy + 3); g.stroke(); }
    }
    const sc = pop >= 0 && pop < 0.6 ? 1 + (0.6 - pop) : 1;
    g.save(); g.translate(right ? W / 2 + 30 : W / 2 - 30, 40); g.scale(sc, sc); g.textAlign = "center"; g.font = COMIC(30); outlined(g, String(pts), 0, 0, "#FFE36B", "#0d1430", 4); g.restore();
  };
  side("A", S.A, a, false); side("B", S.B, b, true);
  const RI = ROUND_INFO[rr]; g.textAlign = "center"; g.font = UIF(11); g.fillStyle = "rgba(255,255,255,0.8)"; g.fillText(`${RI.name} · ${RI.value}P`, W / 2, 14);
  g.font = UIF(10, 400); g.fillStyle = "rgba(255,255,255,0.45)"; g.fillText("TOTAL", W / 2, 58);
}

function drawCard(g, S, c, t, W, H, imgs) {
  const age = t - c.t0, left = c.t1 - t; if (age < 0 || left < 0) return;
  const k = E.back(clamp(age / 0.3, 0, 1)), out = clamp(left / 0.25, 0, 1);
  g.save(); g.globalAlpha = out; g.textAlign = "center"; g.textBaseline = "middle";
  const P = (who) => (who === "A" ? S.A : S.B);
  if (c.kind === "title") {
    g.translate(W / 2, H * 0.36); g.scale(k, k); g.rotate(-0.05);
    const fs = Math.min(W * 0.18, 84); g.font = COMIC(fs); outlined(g, "BĂTAIA", 0, -fs * 0.55, "#ffffff", "#0d1430", 10);
    g.font = COMIC(fs * 0.74); outlined(g, "CU BULGĂRI", 0, fs * 0.22, "#BFE3FF", "#0d1430", 9);
    g.font = UIF(Math.min(16, W * 0.04)); outlined(g, "SURPRIZA MICĂ · ETAPA 3", 0, fs * 0.8, "#FFE36B", "#0d1430", 4);
  } else if (c.kind === "intro") {
    const Pp = P(c.who), tm = teamOf(Pp), img = imgs?.[Pp?.code]?.v;
    g.fillStyle = "rgba(4,8,20,0.45)"; g.fillRect(0, 0, W, H);
    const fh = H * 0.62, fw = fh * 720 / 1080, x = lerp(c.who === "A" ? -fw : W + fw, W / 2, E.out(clamp(age / 0.35, 0, 1)));
    if (img) g.drawImage(img, x - fw / 2, H * 0.92 - fh, fw, fh);
    g.translate(W / 2, H * 0.83); g.scale(k, k);
    g.fillStyle = tm.c1; g.beginPath(); g.moveTo(-W * 0.44, -30); g.lineTo(W * 0.46, -30); g.lineTo(W * 0.42, 30); g.lineTo(-W * 0.46, 30); g.fill();
    fitFont(g, (Pp?.name || "").toUpperCase(), W * 0.8, 40, COMIC); outlined(g, (Pp?.name || "").toUpperCase(), 0, 2, "#ffffff", "#0d1430", 6);
    g.font = UIF(14); g.fillStyle = "#ffffff"; g.fillText(tm.label, 0, 46);
  } else if (c.kind === "rules") {
    g.fillStyle = "rgba(4,8,20,0.55)"; g.fillRect(0, 0, W, H);
    const cw = Math.min(W * 0.9, 380), ch = 300; g.translate(W / 2, H * 0.47); g.scale(k, k);
    glassPanel(g, -cw / 2, -ch / 2, cw, ch, 20);
    g.font = COMIC(34); outlined(g, "CUM SE JOACĂ", 0, -ch / 2 + 36, "#FFE36B", "#0d1430", 5);
    const rows = [["3 RUNDE", "20 p · 30 p · finala 50 p"], ["RAFALE DE 3", "fiecare aruncă 3 bulgări în curtea celuilalt"], ["LOVIT = +1", "bulgărele cade fix unde s-a ascuns"], ["RUNDA", "o ia cine lovește mai des · egal = se împart"]];
    rows.forEach(([a, b2], i) => { const y = -ch / 2 + 86 + i * 52; g.font = UIF(17); g.fillStyle = "#ffffff"; g.fillText(a, 0, y); g.font = UIF(13, 400); g.fillStyle = "#BFD0EE"; g.fillText(b2, 0, y + 20); });
  } else if (c.kind === "round") {
    const RI = ROUND_INFO[c.r];
    g.fillStyle = "rgba(4,8,20,0.5)"; g.fillRect(0, 0, W, H);
    g.translate(W / 2, H * 0.42); g.scale(k, k); g.rotate(-0.04);
    g.fillStyle = "rgba(8,12,30,0.88)"; g.fillRect(-W * 0.62, -70, W * 1.24, 140); g.fillStyle = c.r === 2 ? "#FFD36B" : "#ffffff"; g.fillRect(-W * 0.62, -70, W * 1.24, 5); g.fillRect(-W * 0.62, 65, W * 1.24, 5);
    g.font = COMIC(Math.min(68, W * 0.16)); outlined(g, RI.name, 0, -16, c.r === 2 ? "#FFD36B" : "#ffffff", "#0d1430", 8);
    g.font = UIF(18); g.fillStyle = "#BFE3FF"; g.fillText(`${RI.value} DE PUNCTE  ·  ${RI.spots} ASCUNZĂTORI`, 0, 34);
    if (c.r === 1) { g.font = UIF(14, 400); g.fillStyle = "#FFB4B4"; g.fillText("Căsuța iese din joc", 0, 56); }
  } else if (c.kind === "tally") {
    const Pp = P(c.th);
    g.translate(W / 2, H * 0.3); g.scale(k, k);
    glassPanel(g, -W * 0.42, -34, W * 0.84, 68, 16);
    g.font = UIF(14, 400); g.fillStyle = "#BFD0EE"; g.fillText(`RAFALA LUI ${(Pp?.name || "").toUpperCase()}`, 0, -14);
    g.font = COMIC(30); outlined(g, `${c.n} DIN 3 LOVITURI`, 0, 14, c.n ? "#5CFF9A" : "#ffffff", "#0d1430", 4);
  } else if (c.kind === "score") {
    g.fillStyle = "rgba(4,8,20,0.6)"; g.fillRect(0, 0, W, H);
    const cw = Math.min(W * 0.92, 400), ch = Math.min(H * 0.66, 470);
    g.translate(W / 2, H * 0.5); g.scale(k, k);
    glassPanel(g, -cw / 2, -ch / 2, cw, ch, 22);
    const RI = ROUND_INFO[c.r];
    g.font = COMIC(38); outlined(g, `${RI.name} · ${RI.value} P`, 0, -ch / 2 + 34, "#FFE36B", "#0d1430", 5);
    const fh = ch * 0.42, fw2 = fh * 720 / 1080;
    [["A", -cw * 0.25, c.aHits], ["B", cw * 0.25, c.bHits]].forEach(([who, x, n]) => {
      const Pp = P(who); const win = c.winner === who, lose = c.winner && c.winner !== who; const img = imgs?.[Pp?.code]?.[win ? "v" : lose ? "i" : "n"];
      if (img) g.drawImage(img, x - fw2 / 2, -ch / 2 + 62, fw2, fh);
      fitFont(g, (Pp?.name || "").toUpperCase(), cw * 0.44, 18, (p) => UIF(p)); g.fillStyle = "#ffffff"; g.fillText((Pp?.name || "").toUpperCase(), x, -ch / 2 + 70 + fh);
      g.font = UIF(13, 400); g.fillStyle = "#BFD0EE"; g.fillText(`${n} ${n === 1 ? "lovitură" : "lovituri"}`, x, -ch / 2 + 92 + fh);
    });
    const y0 = -ch / 2 + 120 + fh;
    const nm = c.winner === "A" ? S.A?.name : c.winner === "B" ? S.B?.name : null;
    fitFont(g, nm ? `${nm.toUpperCase()} IA RUNDA  +${Math.max(...c.gain)}` : `EGAL · +${c.gain[0]} / +${c.gain[1]}`, cw - 30, 30, COMIC);
    outlined(g, nm ? `${nm.toUpperCase()} IA RUNDA  +${Math.max(...c.gain)}` : `EGAL · +${c.gain[0]} / +${c.gain[1]}`, 0, y0 + 8, "#5CFF9A", "#0d1430", 4);
    g.fillStyle = "rgba(255,255,255,0.15)"; g.fillRect(-cw * 0.4, y0 + 34, cw * 0.8, 1.5);
    g.font = UIF(14, 400); g.fillStyle = "#BFD0EE"; g.fillText("TOTAL DUPĂ " + RI.name, 0, y0 + 56);
    g.font = COMIC(40); outlined(g, `${c.total[0]} – ${c.total[1]}`, 0, y0 + 90, "#ffffff", "#0d1430", 5);
  } else if (c.kind === "final") {
    const f = S.final; g.fillStyle = "rgba(4,8,20,0.62)"; g.fillRect(0, 0, W, H);
    const cw = Math.min(W * 0.92, 400), ch = 440; g.translate(W / 2, H * 0.5); g.scale(k, k);
    glassPanel(g, -cw / 2, -ch / 2, cw, ch, 22, "#FFD36B");
    g.font = COMIC(34); outlined(g, "FINALA · 50 P", 0, -ch / 2 + 32, "#FFE36B", "#0d1430", 5);
    const nm3 = f.r3.winner === "A" ? S.A?.name : f.r3.winner === "B" ? S.B?.name : null;
    g.font = UIF(15, 400); g.fillStyle = "#BFD0EE"; g.fillText(`${f.r3.aHits} – ${f.r3.bHits} lovituri · ${nm3 ? nm3 + " ia finala" : "egal"}`, 0, -ch / 2 + 62);
    g.fillStyle = "rgba(255,255,255,0.15)"; g.fillRect(-cw * 0.42, -ch / 2 + 82, cw * 0.84, 1.5);
    g.font = COMIC(26); g.fillStyle = "#ffffff"; g.fillText("TABELA FINALĂ", 0, -ch / 2 + 110);
    const colA = -cw * 0.04, colB = cw * 0.3, colN = -cw * 0.42;
    g.fillStyle = "#BFD0EE";
    fitFont(g, (S.A?.name || "").toUpperCase(), cw * 0.3, 13, (p) => UIF(p)); g.fillText((S.A?.name || "").toUpperCase(), colA, -ch / 2 + 142);
    fitFont(g, (S.B?.name || "").toUpperCase(), cw * 0.3, 13, (p) => UIF(p)); g.fillText((S.B?.name || "").toUpperCase(), colB, -ch / 2 + 142);
    ["RUNDA 1", "RUNDA 2", "FINALA"].forEach((n, i) => { const y = -ch / 2 + 176 + i * 38; g.font = UIF(15); g.fillStyle = "#ffffff"; g.textAlign = "left"; g.fillText(n, colN, y); g.textAlign = "center"; g.font = COMIC(26); g.fillStyle = f.rounds[i][0] > f.rounds[i][1] ? "#5CFF9A" : "#ffffff"; g.fillText(String(f.rounds[i][0]), colA, y); g.fillStyle = f.rounds[i][1] > f.rounds[i][0] ? "#5CFF9A" : "#ffffff"; g.fillText(String(f.rounds[i][1]), colB, y); });
    g.fillStyle = "rgba(255,215,110,0.5)"; g.fillRect(-cw * 0.42, -ch / 2 + 290, cw * 0.84, 2);
    g.textAlign = "left"; g.font = UIF(17); g.fillStyle = "#FFE36B"; g.fillText("TOTAL", colN, -ch / 2 + 322); g.textAlign = "center"; g.font = COMIC(40); outlined(g, String(f.a), colA, -ch / 2 + 322, "#FFE36B", "#0d1430", 4); outlined(g, String(f.b), colB, -ch / 2 + 322, "#FFE36B", "#0d1430", 4);
    const nm = f.winner === "A" ? S.A?.name : f.winner === "B" ? S.B?.name : null;
    fitFont(g, nm ? `${nm.toUpperCase()} CÂȘTIGĂ BĂTAIA!` : "EGALITATE!", cw - 30, 30, COMIC); outlined(g, nm ? `${nm.toUpperCase()} CÂȘTIGĂ BĂTAIA!` : "EGALITATE!", 0, -ch / 2 + 390, "#5CFF9A", "#0d1430", 5);
  } else if (c.kind === "end") {
    const f = S.final; const nm = f.winner === "A" ? S.A?.name : f.winner === "B" ? S.B?.name : null;
    g.translate(W / 2, H * 0.8); g.scale(k, k); g.rotate(-0.04);
    fitFont(g, nm ? nm.toUpperCase() : "EGALITATE", W * 0.86, Math.min(44, W * 0.1), COMIC); outlined(g, nm ? nm.toUpperCase() : "EGALITATE", 0, -18, "#FFE36B", "#0d1430", 7);
    g.font = COMIC(Math.min(28, W * 0.065)); outlined(g, nm ? "CÂȘTIGĂ BĂTAIA!" : "NICIUNUL N-A CEDAT", 0, 20, "#ffffff", "#0d1430", 5);
    g.font = COMIC(34); outlined(g, `${f.a} – ${f.b}`, 0, 60, "#BFE3FF", "#0d1430", 5);
  }
  g.restore();
}

function insetRect(W, H) { const w = Math.min(W * 0.36, 170), h = w * 1.18; return { x: 10, y: H - h - 64, w, h }; }
function drawInset(g, S, raf, t, W, H, imgs) {
  const R = insetRect(W, H); const Pp = raf.th === "A" ? S.A : S.B; const tm = teamOf(Pp);
  const appear = clamp((t - raf.t0) / 0.3, 0, 1) * clamp((raf.t1 - t) / 0.25, 0, 1); if (appear <= 0) return;
  let pose = "n", lunge = 0;
  raf.imps.forEach((tI, j) => {
    if (t >= tI - 1.0 && t < tI - 0.6) pose = "v";
    if (t >= tI - 0.6 && t < tI - 0.3) { pose = "n"; lunge = 1 - (t - (tI - 0.6)) / 0.3; }
    if (t >= tI && t < tI + 1.7) pose = raf.hits[j] ? "v" : "i";
  });
  const img = imgs?.[Pp?.code]?.[pose];
  g.save(); g.globalAlpha = appear;
  roundRect(g, R.x, R.y, R.w, R.h, 16); g.fillStyle = "rgba(8,12,30,0.86)"; g.fill();
  g.save(); roundRect(g, R.x, R.y, R.w, R.h, 16); g.clip();
  const gl = g.createRadialGradient(R.x + R.w / 2, R.y + R.h * 0.5, 4, R.x + R.w / 2, R.y + R.h * 0.5, R.w); gl.addColorStop(0, tm.c1 + "55"); gl.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gl; g.fillRect(R.x, R.y, R.w, R.h);
  if (img) { const fh = R.h * 1.55 * (1 + lunge * 0.12), fw = fh * 720 / 1080; g.drawImage(img, R.x + R.w / 2 - fw / 2, R.y + R.h * 0.04 - (fh - R.h * 1.55) * 0.3, fw, fh); }
  g.restore();
  roundRect(g, R.x, R.y, R.w, R.h, 16); g.lineWidth = 3; g.strokeStyle = tm.c1; g.stroke();
  g.fillStyle = "rgba(8,12,30,0.9)"; g.fillRect(R.x + 1.5, R.y + R.h - 30, R.w - 3, 28.5);
  g.textAlign = "center"; g.textBaseline = "middle"; fitFont(g, `${(Pp?.name || "").toUpperCase()} ARUNCĂ`, R.w - 12, 15, (p) => UIF(p)); g.fillStyle = "#fff"; g.fillText(`${(Pp?.name || "").toUpperCase()} ARUNCĂ`, R.x + R.w / 2, R.y + R.h - 15);
  g.restore();
}

function drawMarks(g, S, raf, t, toScr, z, W) {
  for (const m of S.marks) {
    if (m.yard !== raf.df || t < m.t0 || t > m.t1 || m.t0 < raf.t0 || m.t1 > raf.t1 + 0.5) continue;
    const c = COVERS[m.spot]; const a = clamp((t - m.t0) / 0.15, 0, 1) * clamp((m.t1 - t) / 0.15, 0, 1);
    g.save(); g.globalAlpha = a;
    if (m.kind === "target") {
      const [x, y] = toScr(c.x, c.y - covH(c) * 0.5); const r = clamp(covW(c) * z * 0.42, 26, 70) * (1 + Math.sin(t * 12) * 0.05);
      g.strokeStyle = "#FF3B4E"; g.lineWidth = 4; g.shadowColor = "rgba(0,0,0,0.6)"; g.shadowBlur = 6;
      g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.beginPath(); g.arc(x, y, r * 0.42, 0, 7); g.stroke();
      g.beginPath(); g.moveTo(x - r - 12, y); g.lineTo(x - r * 0.42, y); g.moveTo(x + r * 0.42, y); g.lineTo(x + r + 12, y); g.moveTo(x, y - r - 12); g.lineTo(x, y - r * 0.42); g.moveTo(x, y + r * 0.42); g.lineTo(x, y + r + 12); g.stroke();
      g.shadowBlur = 0;
      const lbl = `ȚINTA: ${c.name}`; g.font = UIF(14); const tw = g.measureText(lbl).width + 18; const lx = clamp(x - tw / 2, 6, W - tw - 6), ly = y + r + 16;
      roundRect(g, lx, ly, tw, 24, 12); g.fillStyle = "#FF3B4E"; g.fill(); g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(lbl, lx + tw / 2, ly + 12.5);
    } else {
      const Pp = m.who === "A" ? S.A : S.B; const tm = teamOf(Pp);
      const [x, y] = toScr(c.x, c.y - covH(c) * 1.02); const yy = y - 10 + Math.sin(t * 6) * 3;
      const lbl = `${(Pp?.name || "").toUpperCase()} E AICI`; g.font = UIF(13); const tw = g.measureText(lbl).width + 18;
      const lx = clamp(x - tw / 2, 6, W - tw - 6);
      roundRect(g, lx, yy - 34, tw, 24, 12); g.fillStyle = tm.c1; g.fill();
      g.beginPath(); g.moveTo(x - 7, yy - 10); g.lineTo(x, yy - 1); g.lineTo(x + 7, yy - 10); g.closePath(); g.fill();
      g.fillStyle = "#0d1430"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(lbl, lx + tw / 2, yy - 21.5);
    }
    g.restore();
  }
}
function drawCoverTags(g, raf, toScr, alpha) {
  g.save(); g.globalAlpha = alpha; g.font = UIF(11); g.textAlign = "center"; g.textBaseline = "middle";
  COVERS.forEach((c) => {
    if (raf.r > 0 && c.id === 3) return;
    const [x, y] = toScr(c.x, c.y + 18); const tw = g.measureText(c.name).width + 14;
    roundRect(g, x - tw / 2, y, tw, 19, 9.5); g.fillStyle = "rgba(8,12,30,0.72)"; g.fill(); g.fillStyle = "rgba(255,255,255,0.88)"; g.fillText(c.name, x, y + 10);
  });
  g.restore();
}

// ══════════════════════════════════════════════════════════════════
// CADRUL
// ══════════════════════════════════════════════════════════════════
export function renderShow(g, S, t, W, H, assets) {
  const A = assets?.scene || {}; const imgs = assets?.chars || {};
  const w = S.W(t);
  g.save(); g.fillStyle = "#050916"; g.fillRect(0, 0, W, H);
  const v = viewAt(S, t, W, H);
  const raf = S.rafs.find((q) => t >= q.t0 && t < q.t1) || null;
  const rafIdx = raf ? S.rafs.indexOf(raf) : -1;
  const finalPhase = t >= S.tFinal;
  const chars = [];
  if (raf) chars.push({ k: raf.df, s: S.tracks[raf.df].at(w) });
  if (finalPhase) { const fy = S.finalYard; chars.push({ k: fy, s: S.tracks[fy].at(w) }); const gk = S.guest.who; chars.push({ k: gk, s: S.tracks[gk].at(w) }); }
  chars.forEach((c) => { const code = (c.k === "A" ? S.A : S.B)?.code; c.img = imgs?.[code]?.[c.s.pose] || imgs?.[code]?.n; });
  const round = raf ? raf.r : finalPhase ? 2 : (() => { let rr = 0; for (const c of S.cards) if (c.kind === "round" && c.t0 <= t) rr = c.r; return rr; })();
  const yard = raf ? raf.df : finalPhase ? S.finalYard : v.yard;
  const res = drawYard(g, S, yard, w, v, W, H, A, { rafIdx, round, chars, tLights: t });
  g.fillStyle = "#ffffff";
  for (let q = 0; q < 46; q++) { const sp = 40 + h01(q) * 90, x = ((h01(q + 9) * W + Math.sin(t * 0.7 + q) * 24) % W + W) % W, y = (h01(q + 3) * H + t * sp) % H; const r = 1 + h01(q + 7) * (q % 9 === 0 ? 5 : 2.4); g.globalAlpha = q % 9 === 0 ? 0.35 : 0.3 + h01(q + 5) * 0.5; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  g.globalAlpha = 1;
  const vg = g.createRadialGradient(W / 2, H * 0.5, Math.min(W, H) * 0.4, W / 2, H * 0.5, Math.max(W, H) * 0.78); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,15,0.45)"); g.fillStyle = vg; g.fillRect(0, 0, W, H);

  if (raf) {
    const tagA = clamp((t - raf.t0 - 0.2) / 0.3, 0, 1) * clamp((raf.t1 - t) / 0.3, 0, 1);
    drawCoverTags(g, raf, res.toScr, tagA * 0.95);
    drawMarks(g, S, raf, t, res.toScr, res.z, W);
    const R = insetRect(W, H);
    for (const b of S.balls) {
      if (S.rafs[b.raf] !== raf || w < b.tR || w > b.tI) continue;
      const u = (w - b.tR) / (b.tI - b.tR); const [tx, ty] = res.toScr(b.target.x, b.target.y);
      const sx = R.x + R.w * 0.8, sy = R.y + R.h * 0.2; const cx = lerp(sx, tx, 0.5), cy = Math.min(sy, ty) - H * 0.2;
      const pt = (uu) => [(1 - uu) * (1 - uu) * sx + 2 * (1 - uu) * uu * cx + uu * uu * tx, (1 - uu) * (1 - uu) * sy + 2 * (1 - uu) * uu * cy + uu * uu * ty];
      const rEnd = Math.max(5, 0.05 * charH(b.target.y + 300) * res.z), r0 = 26;
      for (let q = 5; q >= 1; q--) { const uq = Math.max(0, u - q * 0.035); const [x, y] = pt(uq); g.globalAlpha = 0.1 * (6 - q); g.fillStyle = "#FFD75A"; g.beginPath(); g.arc(x, y, lerp(r0, rEnd, uq), 0, 7); g.fill(); }
      g.globalAlpha = 1; const [x, y] = pt(u); const r = lerp(r0, rEnd, u);
      const gl = g.createRadialGradient(x, y, r * 0.5, x, y, r * 2); gl.addColorStop(0, "rgba(255,215,90,0.6)"); gl.addColorStop(1, "rgba(255,215,90,0)"); g.fillStyle = gl; g.beginPath(); g.arc(x, y, r * 2, 0, 7); g.fill();
      const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r); gr.addColorStop(0, "#ffffff"); gr.addColorStop(1, "#c5d5f2"); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    for (const st of S.stamps) {
      if (st.yard !== raf.df || t < st.t0 || t > st.t1) continue; const age = t - st.t0; const k = age < 0.14 ? E.back(age / 0.14) : 1; const fade = clamp((st.t1 - t) / 0.2, 0, 1);
      g.save(); g.globalAlpha = fade; g.translate(W * 0.71, H * 0.66); g.rotate(st.hit ? -0.1 : 0.06); g.scale(k, k);
      const rr = Math.min(W * (st.hit ? 0.25 : 0.19), st.hit ? 108 : 80);
      g.fillStyle = st.hit ? "#FF3B4E" : "#5b6b95"; g.strokeStyle = "#0d1430"; g.lineWidth = 4; burstShape(g, 0, 0, rr, st.hit ? 13 : 9, 7); g.fill(); g.stroke();
      if (st.hit) { g.fillStyle = "#FFE45C"; burstShape(g, 0, 0, rr * 0.78, 13, 9); g.fill(); }
      g.textAlign = "center"; g.textBaseline = "middle"; g.font = COMIC(st.hit ? rr * 0.44 : rr * 0.38);
      outlined(g, st.hit ? "LOVIT!" : "RATAT!", 0, 0, st.hit ? "#B3001B" : "#ffffff", st.hit ? "#ffffff" : "#0d1430", 5);
      g.restore();
    }
    for (const f of S.flashes) { const age = t - f.t; if (age >= 0 && age < 0.12) { g.fillStyle = `rgba(255,255,255,${0.6 * (1 - age / 0.12)})`; g.fillRect(0, 0, W, H); } }
    // panoul de sus: ce bulgăre e și ce se întâmplă acum
    const Pp = raf.th === "A" ? S.A : S.B;
    let jNow = 2; for (let j = 0; j < 3; j++) if (t < raf.imps[j] + 1.7) { jNow = j; break; }
    const capNow = S.captions.filter((c) => t >= c.t0 && t < c.t1 && c.t0 >= raf.t0 - 0.01 && c.t1 <= raf.t1 + 0.01);
    const title = capNow.find((c) => c.kind === "title"); const step = capNow.find((c) => c.kind !== "title");
    if (t < raf.imps[2] + 1.7) {
      g.save(); g.textAlign = "center"; g.textBaseline = "middle";
      const capY = 100; const cw2 = Math.min(W * 0.92, 390);
      glassPanel(g, W / 2 - cw2 / 2, capY - 30, cw2, 62, 16);
      if (title) { fitFont(g, title.text, cw2 - 24, 26, COMIC); outlined(g, title.text, W / 2, capY - 8, "#FFE36B", "#0d1430", 4); g.font = UIF(14, 400); g.fillStyle = "#BFD0EE"; g.fillText(`3 bulgări spre curtea lui ${(raf.df === "A" ? S.A : S.B)?.name || ""}`, W / 2, capY + 17); }
      else {
        g.font = COMIC(26); outlined(g, `BULGĂRELE ${jNow + 1} DIN 3`, W / 2, capY - 9, "#ffffff", "#0d1430", 4);
        if (step) { const col = step.kind === "aim" ? "#FF8A8A" : step.kind === "hit" ? "#5CFF9A" : step.kind === "miss" ? "#BFD0EE" : "#FFE36B"; fitFont(g, step.text, cw2 - 24, 16, (p) => UIF(p)); g.fillStyle = col; g.fillText(step.text, W / 2, capY + 17); }
      }
      g.restore();
    }
    void Pp;
    drawInset(g, S, raf, t, W, H, imgs);
  }
  for (const b of S.bubbles) {
    if (t < b.t0 || t > b.t1) continue;
    let ax, ay, below = false;
    if (b.inset || (raf && b.who === raf.th)) { const R = insetRect(W, H); ax = R.x + R.w * 0.6; ay = R.y + 8; }
    else if (b.who === "house") { const c = COVERS[3]; [ax, ay] = res.toScr(c.x, c.y - covH(c) * 0.8); }
    else {
      const ch = chars.find((c) => c.k === b.who);
      if (ch) { const Pp = b.who === "A" ? S.A : S.B; const [fx0, fy0] = faceOf(Pp, ch.s.pose); const [px, py] = charPoint(ch.s, fx0, fy0 - 100); [ax, ay] = res.toScr(px, py); }
      else { ax = W / 2; ay = H * 0.6; below = true; }
    }
    ax = clamp(ax, 24, W - 24); ay = clamp(ay, 130, H - 40);
    drawBubble(g, b, ax, ay, W, H, t, below);
  }
  for (const c of S.cards) drawCard(g, S, c, t, W, H, imgs);
  if (t >= S.tHud) drawHud(g, S, t, W, imgs);
  g.restore();
}

// ── fonturi (Oswald pentru texte, Bangers pentru bule) ──
export function ensureShowFonts() {
  if (typeof document === "undefined") return Promise.resolve();
  if (!document.querySelector("link[data-sbs-font]")) { const l = document.createElement("link"); l.rel = "stylesheet"; l.dataset.sbsFont = "1"; l.href = "https://fonts.googleapis.com/css2?family=Oswald:wght@400;700&display=swap"; document.head.appendChild(l); }
  if (!document.fonts?.load) return Promise.resolve();
  const to = new Promise((ok) => setTimeout(ok, 2500));
  return Promise.race([Promise.all([document.fonts.load("700 20px Oswald", "ĂȘȚ"), document.fonts.load("400 20px Oswald", "ĂȘȚ"), document.fonts.load(`20px ${SHOW_FONT}`, "ĂȘȚ")]).catch(() => null), to]);
}

// ── încărcare ──
const assetCache = {};
function loadImg(src) { if (!src) return Promise.resolve(null); if (assetCache[src]) return assetCache[src]; assetCache[src] = new Promise((ok) => { const im = new Image(); im.decoding = "async"; im.onload = () => ok(im); im.onerror = () => ok(null); im.src = src; }); return assetCache[src]; }
export function loadSceneImages() { const keys = Object.keys(SCENE_FILES); return Promise.all(keys.map((k) => loadImg(SCENE_FILES[k]))).then((arr) => Object.fromEntries(keys.map((k, i) => [k, arr[i]]))); }
export function loadShowImages(players) {
  const chars = {}; const jobs = [];
  players.forEach((P) => { if (!P?.code || chars[P.code]) return; chars[P.code] = {}; [["n", "neutru"], ["v", "victorie"], ["i", "infrangere"]].forEach(([k, name]) => { const src = P.figure?.[name]; jobs.push(loadImg(src).then((im) => { if (im) chars[P.code][k] = im; })); }); });
  return Promise.all([loadSceneImages(), ...jobs]).then(([scene]) => ({ scene, chars }));
}

// ══════════════════════════════════════════════════════════════════
// „ALEGI”: aceeași curte; apeși direct pe ascunzătoare
// ══════════════════════════════════════════════════════════════════
export function pickView(W, H) { const vw = 1024, vh = vw * H / W; return { cx: 512, cy: clamp(745, vh / 2 - 40, 1536 - vh / 2 + 80), vw, z: W / vw }; }
// harta de transparență a fiecărei ascunzători: apeși pe obiect, nu pe un dreptunghi
const alphaMaps = {};
function alphaMap(img, key) {
  if (alphaMaps[key] !== undefined || !img || typeof document === "undefined") return alphaMaps[key] || null;
  try {
    const w = Math.max(1, Math.round(img.naturalWidth / 6)), h = Math.max(1, Math.round(img.naturalHeight / 6));
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h; const g = cv.getContext("2d"); g.drawImage(img, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data; const a = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) a[i] = d[i * 4 + 3];
    alphaMaps[key] = { w, h, a };
  } catch { alphaMaps[key] = null; }
  return alphaMaps[key];
}
export function pickSpotAt(W, H, round, px, py, scene) {
  const v = pickView(W, H); const ox = W / 2 - v.cx * v.z, oy = H / 2 - v.cy * v.z;
  const x = (px - ox) / v.z, y = (py - oy) / v.z;
  const tol = 14 / v.z; // ~14 px pe ecran toleranță pentru degete
  const list = COVERS.filter((c) => !(round > 0 && c.id === 3)).sort((p, q) => q.y - p.y); // din față spre spate
  for (const c of list) {
    const w = covW(c), h = covH(c), x0 = c.x - w / 2, y0 = c.y - h;
    const m = alphaMap(scene?.[c.type], c.type);
    if (m) {
      for (const [dx, dy] of [[0, 0], [tol, 0], [-tol, 0], [0, tol], [0, -tol]]) {
        const u = (x + dx - x0) / w, q = (y + dy - y0) / h; if (u < 0 || u > 1 || q < 0 || q > 1) continue;
        if (m.a[Math.min(m.h - 1, Math.floor(q * m.h)) * m.w + Math.min(m.w - 1, Math.floor(u * m.w))] > 40) return c.id;
      }
    } else if (x > c.x - w * 0.4 && x < c.x + w * 0.4 && y > y0 && y < c.y) return c.id;
  }
  return null;
}
// st: { kind: "hide"|"throw", spot, prevSpot, moveU (0..1), round, player, imgs: {scene, chars}, t }
export function renderPickScene(g, W, H, st) {
  const A = st.imgs?.scene || {}; const v = pickView(W, H);
  const S = { A: st.player, B: st.player, decals: { A: [], B: [] }, fx: { A: [], B: [] }, mounds: { A: [], B: [] }, covEv: [], bursts: [], shakes: [] };
  const chars = [];
  if (st.kind === "hide" && st.spot != null) {
    const to = hideSpot(COVERS[st.spot]); const from = st.prevSpot != null && st.prevSpot !== st.spot ? hideSpot(COVERS[st.prevSpot]) : { x: 980, y: 1330, sink: 0 };
    const u = clamp(st.moveU ?? 1, 0, 1); const run = E.io(clamp(u / 0.8, 0, 1)), down = clamp((u - 0.8) / 0.2, 0, 1);
    const peek = 0.12;
    const s = { x: lerp(from.x, to.x, run), y: lerp(from.y, to.y, run), sink: u < 0.8 ? -Math.abs(Math.sin(u * 30)) * 0.05 : lerp(0, to.sink - peek, down), rot: u < 0.8 ? Math.sign(to.x - from.x) * 7 : 0, sx: 1, sy: 1, pose: "n", pivot: 0, alpha: 1 };
    chars.push({ k: "A", s, img: st.imgs?.chars?.[st.player?.code]?.n });
  }
  const res = drawYard(g, S, "A", st.t || 0, v, W, H, A, { round: st.round, chars, tLights: st.t || 0 });
  g.save(); g.font = UIF(12); g.textAlign = "center"; g.textBaseline = "middle";
  COVERS.forEach((c) => {
    if (st.round > 0 && c.id === 3) return;
    const sel = st.spot === c.id; const [x, y] = res.toScr(c.x, c.y + 14); const tw = g.measureText(c.name).width + 16;
    roundRect(g, x - tw / 2, y, tw, 22, 11); g.fillStyle = sel ? (st.kind === "throw" ? "#FF3B4E" : "#FFD36B") : "rgba(8,12,30,0.75)"; g.fill();
    g.fillStyle = sel ? "#0d1430" : "#fff"; g.fillText(c.name, x, y + 11.5);
  });
  if (st.kind === "throw" && st.spot != null) {
    const c = COVERS[st.spot]; const [x, y] = res.toScr(c.x, c.y - covH(c) * 0.5); const r = clamp(covW(c) * res.z * 0.45, 26, 64) * (1 + Math.sin((st.t || 0) * 7) * 0.06);
    // bulgărele zboară spre țintă, apoi se sparge
    const u = st.throwU ?? 9;
    if (u < 1) { const sx = W * 0.5, sy = H + 30, cx = (sx + x) / 2, cy = Math.min(sy, y) - H * 0.25; const p = (q) => [(1 - q) * (1 - q) * sx + 2 * (1 - q) * q * cx + q * q * x, (1 - q) * (1 - q) * sy + 2 * (1 - q) * q * cy + q * q * y]; const [bx, by] = p(u); const br = lerp(30, 9, u); const gr = g.createRadialGradient(bx - br * 0.35, by - br * 0.35, br * 0.1, bx, by, br); gr.addColorStop(0, "#ffffff"); gr.addColorStop(1, "#c5d5f2"); g.fillStyle = gr; g.beginPath(); g.arc(bx, by, br, 0, 7); g.fill(); }
    else if (u < 2.2) { const a = (u - 1) / 1.2; g.fillStyle = `rgba(255,255,255,${1 - a})`; for (let q = 0; q < 14; q++) { const ang = q / 14 * Math.PI * 2 + h01(q) , d = 10 + a * (40 + h01(q + 4) * 40); g.beginPath(); g.arc(x + Math.cos(ang) * d, y + Math.sin(ang) * d * 0.8 + a * a * 30, 3 + h01(q * 3) * 5 * (1 - a), 0, 7); g.fill(); } }
    g.strokeStyle = "#FF3B4E"; g.lineWidth = 4; g.shadowColor = "rgba(0,0,0,0.6)"; g.shadowBlur = 6;
    g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.beginPath(); g.arc(x, y, r * 0.42, 0, 7); g.stroke();
    g.beginPath(); g.moveTo(x - r - 12, y); g.lineTo(x - r * 0.42, y); g.moveTo(x + r * 0.42, y); g.lineTo(x + r + 12, y); g.moveTo(x, y - r - 12); g.lineTo(x, y - r * 0.42); g.moveTo(x, y + r * 0.42); g.lineTo(x, y + r + 12); g.stroke();
  }
  g.restore();
  g.fillStyle = "#fff"; const t = st.t || 0;
  for (let q = 0; q < 30; q++) { const sp = 30 + h01(q) * 60, x = (h01(q + 9) * W + Math.sin(t * 0.7 + q) * 18 + W) % W, y = (h01(q + 3) * H + t * sp) % H; g.globalAlpha = 0.3 + h01(q + 5) * 0.5; g.beginPath(); g.arc(x, y, 1 + h01(q + 7) * 2.2, 0, 7); g.fill(); }
  g.globalAlpha = 1;
}
