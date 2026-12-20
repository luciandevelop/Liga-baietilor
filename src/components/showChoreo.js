import { kevinMachine, marvCannon } from "./showWorlds";
// ══════════════════════════════════════════════════════════════════
// 🎬 COREGRAFIILE numerelor artistice (Războiul Sărbătorilor).
// script(at, s, ctx): at(secunda, () => ...) programează ce se întâmplă pe scenă.
// s = API-ul scenei (ShowStage.jsx): smoke, lasers, flames, confetti, fireworks, sleigh,
// comet, micDrop, performer, say, host, title, big, applause, tree, screens, beams, ...
// Replicile vin din showLines.js (ctx.lines, ctx.introLine).
// ══════════════════════════════════════════════════════════════════

// Bucățile comune: intro cu prezentatorul, cele 3 replici, finalul cu aplauze.
function opening(at, s, ctx, hostOff = 4.6) {
  at(0, () => { s.title(true); s.host(true, ctx.introLine); });
  at(3.7, () => s.title(false));
  at(hostOff, () => s.host(false));
}
function sayLines(at, s, ctx, times = [9.5, 15.8, 22]) {
  times.forEach((t, k) => { if (ctx.lines[k]) { at(t, () => s.say(ctx.lines[k])); at(t + 5.2, () => s.say(null)); } });
}

// ── CHELOO · „Hater de serviciu" ──
// Piesa (34 s, beat hip-hop constant ~91 BPM, măsura 2,64 s de la 0,5). Vine plictisit, cu berea în mână,
// berile vin din 10 în 10 (contorul de pe firmă), cere banii și pleacă acasă cu banii și cu lada.
// Cadre largi + prim-planuri („bani", „inima" sunt tăiate la genunchi). Fără efecte sonore.
const CH_WIDE = [0, 1], CH_CLOSE = [-0.08, 1.35];
const CH_MOUTH = { fig: 1, fx: 0.44, fy: 0.13 }, CH_HAND = { fig: 1, fx: 0.82, fy: 0.33 }, CH_PALM = { fig: 1, fx: 0.37, fy: 0.45 };
const CH_LADA = { actor: "lada", fx: 0.5, fy: 0.2 };
const cheloo = {
  act: "Hater de serviciu · Berile din 10 în 10",
  dur: 34, bpm: 91, bubbleTop: true,
  theme: {
    bg: "radial-gradient(ellipse at 50% 30%, #1d1410 0%, #0a0705 70%)", laser: "#FF3B30", smoke: "rgba(200,190,180,A)",
    beam: "rgba(255,190,120,.32)", rim: "rgba(255,170,110,.4)", rimSolid: "#FF7A2F", title: "#FFD2A8", floor: "rgba(16,10,8,.92)",
    spot: "radial-gradient(ellipse at 50% 82%, rgba(255,230,200,.5), rgba(255,230,200,0) 58%)", confetti: ["#C77A1E", "#F7D774", "#ffffff", "#FF3B30"],
  },
  troupe(a) {
    return a.lada ? [{ id: "lada", poses: [a.lada], still: true, x: 0.15, b: 0.12, h: 0.16, aspect: "520 / 433", z: 7 }] : [];
  },
  script(at, s, ctx) {
    const L = ctx.lines;
    const say = (k, t, d) => { if (L[k]) { at(t, () => s.say(L[k])); at(t + d, () => s.say(null)); } };
    const shot = (pose, [b, sc], x = 0.5) => { s.place(b, sc, true, x); s.performer({ pose }); };
    const bere = (t, to) => at(t, () => s.loot("bere", CH_LADA, to, { dur: 0.5, h: 0.07, arc: 0.1, hold: 0 }));
    const beri = (t, n) => at(t, () => { s.sign("BERI: " + n, "DIN 10 ÎN 10"); s.flash(0.2); });
    opening(at, s, ctx, 3.0);
    at(0, () => { s.dark(0.6); s.crowd(0.3); s.spot(0.4); s.smoke(true, 1.2); });
    at(2.4, () => s.title(false));
    // 2,7: intră plictisit
    at(2.7, () => { s.place(0, 1, true, -0.25); s.performer({ enter: "fade", pose: "intrare", mode: "fixed", flip: 1 }); s.spot(0.9); s.beams(true); s.dark(0.45); });
    at(2.8, () => s.place(0, 1, false, 0.5));
    say(0, 3.2, 2.4);
    // 5,8: vine lada; berile din 10 în 10
    at(5.78, () => { s.dancer("lada", { enter: "lift", dur: 0.5 }); shot("bea", CH_WIDE, 0.55); });
    beri(5.78, 10); bere(6.0, CH_MOUTH);
    say(1, 6.2, 2.4);
    // 8,4: rap
    at(8.42, () => { shot("rap", CH_WIDE, 0.55); s.flash(0.7); s.lasers(true, { n: 7, mode: "fan" }); s.crowd(0.8); s.dark(0.3); });
    beri(8.42, 20); [8.6, 9.9].forEach((t) => bere(t, CH_HAND));
    say(2, 8.6, 2.3);
    at(11.06, () => shot("bea", CH_WIDE, 0.55)); beri(11.06, 30); bere(11.1, CH_MOUTH);
    at(12.4, () => shot("rap", CH_WIDE, 0.55)); beri(12.4, 40); bere(12.6, CH_HAND);
    // 13,7: „Lăsați-vă de emisiunea asta!"
    at(13.7, () => { shot("lasati", CH_WIDE, 0.55); s.sign(null); s.lasers(false); s.dark(0.45); s.crowd(0.4); });
    say(3, 13.8, 2.5);
    // 16,3: „Dați-mi banii!"
    at(16.34, () => { shot("bani", CH_CLOSE); s.spot(1); });
    say(4, 16.4, 2.5);
    at(17.6, () => s.loot("bani", [1.1, 0.25], CH_PALM, { dur: 0.6, h: 0.07, arc: 0.12, hold: 0.5 }));
    // 19: refrenul — DIN 10 ÎN 10
    at(18.98, () => { shot("rap", CH_WIDE, 0.55); s.big("DIN 10 ÎN 10!"); s.flash(1); s.shake(0.4); s.lasers(true, { n: 9, mode: "scan" }); s.crowd(1); s.dark(0.25); s.smoke(true, 2.4, true); });
    at(19.4, () => s.shake(0));
    [19.3, 20.0, 20.6].forEach((t) => bere(t, CH_HAND));
    at(21.62, () => { s.big(null); shot("bea", CH_WIDE, 0.55); }); beri(21.62, 50); bere(21.7, CH_MOUTH);
    // 24,3: „Mi se rupe... inima."
    at(24.26, () => { shot("inima", CH_CLOSE); s.lasers(false); s.dark(0.6); s.spot(1); s.crowd(0.3); s.sign(null); });
    say(5, 24.3, 2.6);
    at(26.9, () => { shot("rap", CH_WIDE, 0.55); s.lasers(true, { n: 7, mode: "fan" }); s.dark(0.3); s.crowd(0.8); }); beri(26.9, 60); bere(27.1, CH_HAND);
    // 29,5: pleacă acasă, cu banii și cu lada
    at(29.54, () => { s.sign(null); shot("pleaca", CH_WIDE, 0.5); s.lasers(false); s.dark(0.45); });
    say(6, 29.6, 2.2);
    at(30.6, () => { s.place(0, 1, false, -0.35); s.dancer("lada", { exit: "slideL", dur: 1.6 }); });
    at(32.0, () => { s.sign("A PLECAT", "CU BANII ȘI CU BERILE"); s.crowd(0.5); s.spot(0.5); });
  },
};

const mosCraciun = {
  act: "Intrare triumfală cu sania, orchestră și balet de Crăciun",
  // Sincronizat pe piesa lui („Ghioca Numero Uno”, 35,6 s, ~129 BPM): intro 0–3,4 · strofa de la 3,5 ·
  // pauză 8,9 → lovitura de la 9,2 (aterizarea) · pauză 17,9 → refrenul de la 18,2 (balul renilor) · final 33+.
  dur: 35.6, bpm: 129, poseGap: 700, mirror: true, dance: ["neutru", "victorie", "balet"], troupeGap: 900,
  theme: {
    bg: "linear-gradient(180deg, #050a1d 0%, #0c1736 55%, #1a0f1f 100%)", laser: "#FFD66B", smoke: "rgba(255,236,210,A)",
    beam: "rgba(255,220,150,.42)", rim: "rgba(255,215,140,.4)", rimSolid: "#FFD66B", title: "#FBE3A0",
    spot: "radial-gradient(ellipse at 50% 100%, rgba(255,240,205,.6), rgba(255,240,205,0) 62%)", confetti: ["#F7D774", "#E3262E", "#ffffff", "#C99A2E"],
  },
  // Trupa: 4 reni + Rudolf, coregraful, mereu la mijloc. Pozițiile de bază; mișcările sunt în script.
  troupe(a) {
    const out = [];
    const ren = a.reindeer || [];
    // Formație în V: doi reni în față lângă Rudolf, doi pe podiumul din spate.
    if (ren.length) [["r1", 0.14, 0.2, 0.29, 0, 4], ["r2", 0.3, 0.05, 0.33, 1, 5], ["r3", 0.7, 0.05, 0.33, 0, 5], ["r4", 0.86, 0.2, 0.29, 1, 4]].forEach(([id, x, b, h, f, z]) => out.push({ id, group: "ren", poses: ren, x, b, h, flip: !!f, z }));
    if (a.rudolf?.length) out.push({ id: "rudolf", poses: a.rudolf, x: 0.5, b: 0.04, h: 0.38, z: 6 });
    return out;
  },
  script(at, s, ctx) {
    opening(at, s, ctx, 3.4);
    at(0, () => { s.stars(true); s.moon(true); s.snow(true); s.dark(0.25); s.crowd(0.1); });
    at(3.5, () => s.sleigh(4.4));
    at(7.95, () => s.dive(1.25));
    at(9.2, () => { s.flash(1); s.performer({ enter: "drop", pose: "neutru", mode: "beat" }); s.confetti(140); s.sfx("pg_boom", 0.5); s.crowd(0.7); s.beams(true); s.spot(0.9); s.tree(true); s.smoke(true, 0.8); s.moon(false); });
    at(10.0, () => s.screens(true));
    at(10.0, () => s.say(ctx.lines[0])); at(13.6, () => s.say(null));
    at(12.0, () => { s.performer({ mode: "fixed", pose: "cadou" }); s.gifts(true); s.sfx("sfx_whoosh", 0.4); });
    at(13.5, () => s.performer({ mode: "beat" }));
    at(13.9, () => s.say(ctx.lines[1])); at(17.7, () => s.say(null));
    at(15.6, () => { s.performer({ mode: "fixed", pose: "cadou" }); s.confetti(60); });
    at(16.8, () => s.performer({ mode: "beat" }));
    // Pauza din piesă: se face întuneric.
    at(17.9, () => { s.gifts(false); s.dark(0.8); s.beams(false); s.spot(1); });
    // REFRENUL = BALUL RENILOR (măsuri de 1,86 s de la 18,2).
    at(18.2, () => { s.performer({ exit: "up" }); s.flash(0.8); s.big("RENII, LA MINE!"); s.tree(false); s.screens(false); });
    at(18.6, () => { s.puff(0.5); s.dancer("rudolf", { enter: "lift", dur: 0.7 }); s.troupeMode("freeze", 0); s.sfx("pg_whistle", 0.7); });
    at(20.06, () => { s.dancer(["r1", "r2"], { enter: "slideL", dur: 1.3, stagger: 0.15 }); s.dancer(["r3", "r4"], { enter: "slideR", dur: 1.3, stagger: 0.15 }); s.beams(true); s.dark(0.35); s.troupeMode("sync"); });
    at(21.92, () => { s.troupeMode("sync"); s.crowd(1); s.flash(0.3); });
    // Renii din margini își schimbă locurile prin spate; cei din mijloc ies în față.
    at(23.78, () => { s.dancer("r1", { x: 0.86, dur: 1.6 }); s.dancer("r4", { x: 0.14, dur: 1.6 }); s.dancer(["r2", "r3"], { x: [0.36, 0.64], dur: 0.8 }); });
    at(24.7, () => s.dancer(["r2", "r3"], { x: [0.3, 0.7], dur: 0.8 }));
    at(25.64, () => { s.troupeMode("wave"); s.fireworks(2); });
    at(26.57, () => s.troupeMode("waveBack"));
    at(27.5, () => { s.troupeMode("freeze", 1); s.big("HEY!"); s.flash(0.5); s.sfx("pg_pow", 0.5); });
    // Coregraful coboară, renii se dau în lături, Moșul aterizează la mijloc.
    at(28.0, () => s.risers(true));
    at(28.2, () => { s.puff(0.5); s.dancer("rudolf", { exit: "lift", dur: 0.6 }); s.dancer(["r4", "r2"], { x: [0.08, 0.24], b: 0.3, h: 0.25, dur: 1.0 }); s.dancer(["r3", "r1"], { x: [0.76, 0.92], b: 0.3, h: 0.25, dur: 1.0 }); s.troupeMode("sync"); });
    at(29.36, () => { s.flash(1); s.tree(true); s.screens(true); s.performer({ enter: "drop", pose: "victorie", mode: "beat" }); s.confetti(160); s.sfx("pg_boom", 0.5); });
    at(29.6, () => s.say(ctx.lines[2])); at(33.2, () => s.say(null));
    at(31.22, () => { s.performer({ mode: "fixed", pose: ["hohoho", "victorie"] }); s.troupeMode("freeze", 1); s.big("HO HO HO!"); s.sfx("sfx_bells", 0.6); s.fireworks(6); s.confetti(200); });
    at(33.3, () => s.applause(true));
  },
};

// ── RUDOLF DJ · „Santa VIP – Grinch, acces interzis" ──
// Piesa „Rudolf DJ" (30 s): intro 0–2,8 · liniște 2,8–5,2 · build 5,26–15,8 · DROP 15,82 → final.
// Rudolf în prim-plan la pupitru; TEAM SANTA în spatele lui, în backstage. În colțul din dreapta: intrarea,
// bodyguardul și coada Grinchilor, ca la club. Fiecare primește „NO!" și pleacă; coada înaintează.
const RUD = { x: 0.3, b: -0.12, s: 0.72 };                        // Rudolf (performer), în stânga-centru
const BOOTH = { x: 0.3, b: 0.03, h: 0.16 };                       // pupitrul, în fața lui
const GUARD = { x: 0.9, b: 0, h: 0.28 };                          // bodyguardul, colț dreapta jos
const QUEUE = [                                                    // coada: de la ușă spre spate, în dreapta-sus (perspectivă)
  { x: 0.66, b: 0.17, h: 0.21 }, { x: 0.75, b: 0.25, h: 0.175 }, { x: 0.83, b: 0.32, h: 0.15 }, { x: 0.9, b: 0.38, h: 0.13 },
];
const QUEUE_WAIT = { x: 1.1, b: 0.42, h: 0.12 };                  // cei care așteaptă în afara ecranului
const DECK = 0.44;                                                 // podiumul backstage din spatele lui Rudolf
const VIP_BACK = { x: [0.07, 0.17, 0.27, 0.37, 0.47, 0.57, 0.67], b: DECK - 0.005, h: 0.19 };
const GRINCH_LINE = [
  ["marv", "slow", 7.38], ["banciu", "shake", 9.49], ["scrooge", "shrink", 11.41], ["harry", "sit", 13.33],
  ["marcus", "hop", 23.01], ["bad-santa", "wobble", 24.94], ["cheloo", "sit", 26.87], ["grinch", "spin", 28.77],
];
// Reacțiile (fără sunete în plus, fără replici): fiecare pleacă altfel, spre dreapta.
const REACT = {
  slow: (at, s, id, T) => { at(T + 0.45, () => s.fx(id, "slump", 1.2)); at(T + 0.7, () => s.dancer(id, { x: 1.25, dur: 1.5, exit: "slideR" })); },
  shake: (at, s, id, T) => { at(T + 0.2, () => s.fx(id, "shake", 0.8)); at(T + 0.95, () => s.dancer(id, { exit: "slideR", dur: 0.9 })); },
  shrink: (at, s, id, T) => { at(T + 0.25, () => { s.fx(id, "shrink", 1.2); s.dancer(id, { exit: "slideR", dur: 1.3 }); }); },
  sit: (at, s, id, T) => { at(T + 0.9, () => s.fx(id, "sink", 0.7)); at(T + 1.6, () => s.dancer(id, { hide: true, dur: 0 })); },
  hop: (at, s, id, T) => { at(T + 0.2, () => s.fx(id, "hop", 0.8)); at(T + 0.95, () => s.dancer(id, { exit: "slideR", dur: 0.7 })); },
  wobble: (at, s, id, T) => { at(T + 0.25, () => s.fx(id, "wobble", 1.4)); at(T + 0.45, () => s.dancer(id, { exit: "slideR", dur: 1.4 })); },
  spin: (at, s, id, T) => { at(T + 0.25, () => s.fx(id, "spin", 0.9)); at(T + 1.15, () => s.dancer(id, { hide: true, dur: 0 })); },
};

const rudolf = {
  act: "DJ set la Polul Nord · Santa VIP",
  dur: 30, bpm: 123, poseGap: 480, dance: ["dj"], troupeGap: 488,
  theme: {
    bg: "linear-gradient(180deg, #03040c 0%, #0a0616 50%, #150409 100%)", laser: "#FF2A3C", smoke: "rgba(255,170,180,A)",
    beam: "rgba(255,60,80,.24)", rim: "rgba(255,80,100,.4)", rimSolid: "#FF2A3C", title: "#FF9AA6", floor: "rgba(10,4,12,.9)",
    spot: "radial-gradient(ellipse at 37% 70%, rgba(255,190,200,.4), rgba(255,190,200,0) 45%)", confetti: ["#FF2A3C", "#ffffff", "#FFD66B", "#7BD957"],
  },
  troupe(a) {
    const out = [];
    if (a.booth) out.push({ id: "booth", poses: [a.booth], aspect: "900 / 495", still: true, noShadow: true, ...BOOTH, z: 6 });
    (a.santa || []).forEach((m, k) => out.push({ id: `vip-${m.id}`, group: "vip", poses: m.poses, x: VIP_BACK.x[k % 7], b: VIP_BACK.b, h: VIP_BACK.h, z: 4 }));
    (a.grinch || []).forEach((m) => out.push({ id: m.id, group: "gteam", names: ["neutru", "infrangere"], poses: m.poses, still: true, ...QUEUE_WAIT, z: 4 }));
    if (a.bodyguard?.length) out.push({ id: "bodyguard", names: ["brate", "no"], poses: a.bodyguard, still: true, ...GUARD, z: 8 });
    return out;
  },
  script(at, s, ctx) {
    opening(at, s, ctx, 4.8);
    // Coada: după fiecare refuz, ceilalți înaintează un loc.
    const line = GRINCH_LINE.map(([id]) => id);
    const fillQueue = (from, dur) => line.slice(from).forEach((id, j) => s.dancer(id, { ...(QUEUE[j] || QUEUE_WAIT), dur, stagger: 0 }));
    at(0, () => { s.dark(0.85); s.crowdOn(false); s.stars(true); s.aurora(true); });
    // 5,26: se aprinde festivalul.
    at(5.26, () => {
      s.flash(0.9); s.dark(0.35); s.place(RUD.b, RUD.s, true, RUD.x); s.performer({ enter: "fade", pose: "dj", mode: "beat" });
      s.vip(true, DECK); s.rope({ l: 0.8, r: -0.06, b: 0.0, h: 0.09 }); s.led("RUDOLF DJ"); s.lasers(true, { n: 8, mode: "fan" }); s.beams(true); s.spot(0.4); s.smoke(true, 1.0);
      s.dancer("booth", { ...BOOTH, dur: 0.4 }); s.dancer("vip", { ...VIP_BACK, dur: 0.5, stagger: 0.06 }); s.dancer("bodyguard", { ...GUARD, dur: 0.4 }); s.pose("bodyguard", "brate");
      line.forEach((id) => s.pose(id, "neutru")); fillQueue(0, 0.5);
      s.troupeMode("sync");
    });
    at(9.9, () => s.performer({ mode: "fixed", pose: "coregraf" })); at(10.9, () => s.performer({ mode: "beat" }));
    at(12.0, () => s.troupeMode("wave"));
    GRINCH_LINE.forEach(([id, how, T], k) => {
      at(T, () => { s.pose("bodyguard", "no"); s.fx("bodyguard", "pop", 0.4); s.no(0.84, 0.62, 46); });
      at(T + 0.18, () => s.pose(id, "infrangere"));
      at(T + 0.65, () => s.pose("bodyguard", "brate"));
      REACT[how](at, s, id, T);
      at(T + 1.3, () => fillQueue(k + 1, 0.6));
    });
    // Build: Rudolf pregătește drop-ul.
    at(13.9, () => { s.performer({ mode: "fixed", pose: "dj" }); s.troupeMode("sync"); s.shake(0.12); });
    [13.91, 14.52, 14.86, 15.24, 15.58].forEach((t, k) => at(t, () => { s.flash(0.12 + k * 0.05); s.shake(0.12 + k * 0.06); }));
    // DROP: Rudolf sare, backstage-ul explodează în spatele lui.
    at(15.82, () => {
      s.shake(0.45); s.flash(1); s.performer({ mode: "fixed", pose: "sare" }); s.place(RUD.b + 0.04, RUD.s + 0.06, false, RUD.x);
      s.flames(2); s.fireworks(3); s.confetti(160); s.lasers(true, { n: 12, mode: "scan" }); s.big("DROP!"); s.dark(0.2); s.troupeMode("sync");
    });
    at(16.3, () => s.shake(0.3));
    at(16.8, () => { s.dance(["maini", "sare", "victorie", "coregraf"]); s.performer({ mode: "beat", pose: "maini" }); });
    at(18.2, () => { s.flames(1); s.troupeMode("wave"); });
    // O secundă cu bodyguardul, impasibil în mijlocul drop-ului.
    at(19.18, () => { s.performer({ visible: false }); s.dancer("booth", { hide: true, dur: 0 }); s.dancer("vip", { hide: true, dur: 0 }); s.dancer("gteam", { hide: true, dur: 0 }); s.rope(null);
      s.dancer("bodyguard", { x: 0.5, b: 0, h: 0.8, dur: 0 }); s.pose("bodyguard", "brate"); s.shake(0); s.dark(0.6); });
    at(20.13, () => { s.dancer("bodyguard", { ...GUARD, dur: 0 }); s.performer({ visible: true }); s.dancer("booth", { ...BOOTH, dur: 0 }); s.dancer("vip", { ...VIP_BACK, dur: 0 });
      s.rope({ l: 0.8, r: -0.06, b: 0.0, h: 0.09 }); fillQueue(4, 0); s.dark(0.2); s.shake(0.3); s.flames(2); s.confetti(100); s.troupeMode("sync"); });
    at(21.11, () => { s.fireworks(3); s.troupeMode("waveBack"); });
    at(22.3, () => { s.shake(0.12); s.place(RUD.b, RUD.s, false, RUD.x); s.dance(["dj", "maini"]); s.dark(0.3); s.lasers(true, { n: 9, mode: "fan" }); s.troupeMode("sync"); });
    at(25.5, () => s.troupeMode("wave"));
    at(29.3, () => { s.performer({ mode: "fixed", pose: "maini" }); s.confetti(160); s.fireworks(3); s.applause(true); });
  },
};

// ── KEVIN · „Reacția în lanț" ──
// Piesa „Kevin Rockin'" (30 s, ~141 BPM, bătăi la ~0,85 s): pauza de la 25,5 s → lovitura de la 26,0 s = finalul.
const KEVIN_M = { press: 6.0, carHit: 10.27, carLand: 11.98, bellHit: 12.82, ironHit: 13.66, growth: 15.0, giantLand: 21.34, row3Times: [21.5, 22.2, 23.05, 23.89], stall: 24.1, drop: 26.0 };
const kevinWorld = kevinMachine(KEVIN_M);
const kevin = {
  act: "Reacția în lanț de Revelion",
  dur: 30.05, bpm: 141, bubbleTop: true, world: kevinWorld,
  theme: {
    bg: "radial-gradient(ellipse at 50% 20%, #23123d 0%, #0c0718 55%, #05030a 100%)", laser: "#FFD66B", smoke: "rgba(230,220,255,A)",
    beam: "rgba(255,215,140,.22)", rim: "rgba(255,215,140,.4)", rimSolid: "#FFD66B", title: "#FBE3A0",
    spot: "radial-gradient(ellipse at 30% 80%, rgba(255,235,200,.35), rgba(255,235,200,0) 40%)", confetti: ["#F7D774", "#E3262E", "#ffffff", "#2D63D8", "#1F8F4E"],
  },
  script(at, s, ctx) {
    const W = kevinWorld, S = W.S;
    opening(at, s, ctx, 4.2);
    at(0, () => { s.dark(0.6); s.crowdOn(false); s.beams(true); });
    // Kevin cu detonatorul.
    at(4.31, () => { s.place(0.06, 0.8, true); s.performer({ wx: 0.16, enter: "fade", pose: "detonator", mode: "fixed" }); s.spot(0.8); s.dark(0.35); });
    at(S.press, () => { s.performer({ pose: "detonator" }); s.flash(0.3); s.sfx("sfx_click", 0.7); s.spot(0.3); });
    at(6.9, () => s.say(ctx.lines[0])); at(10.1, () => s.say(null));
    S.row1.forEach((t, i) => at(t + 0.15, () => s.sfx("sfx_tap", 0.18 + i * 0.01)));
    at(S.carHit, () => s.sfx("sfx_click", 0.5));
    at(S.carHit + 0.85, () => s.sfx("sfx_whoosh", 0.55));
    at(S.carLand, () => s.sfx("pg_boing", 0.6));
    at(S.bellHit, () => s.ding(0.55));
    at(S.ironHit, () => { s.sfx("sfx_drop", 0.8); s.shake(0.4); s.pip(ctx.pose("tipat"), "KEVIN"); });
    at(S.ironHit + 0.25, () => s.shake(0));
    at(S.ironHit + 1.7, () => s.pip(null));
    // Refrenul: domino-urile cresc.
    at(S.bucketLand, () => { s.sfx("sfx_crash", 0.35); s.flash(0.25); });
    at(15.2, () => s.say(ctx.lines[1])); at(19.6, () => s.say(null));
    S.growth.forEach((t, i) => at(t + 0.1, () => s.sfx("sfx_tap", 0.25 + i * 0.08)));
    at(S.giantLand, () => { s.sfx("pg_boom", 0.75); s.shake(0.9); s.flash(0.5); s.pip(ctx.pose("tipat"), "KEVIN"); });
    at(S.giantLand + 0.45, () => s.shake(0)); at(S.giantLand + 1.5, () => s.pip(null));
    S.row3.forEach((t) => at(t + 0.12, () => s.sfx("sfx_tap", 0.3)));
    at(22.3, () => s.say(ctx.lines[2])); at(25.4, () => s.say(null));
    // Se blochează. Kevin vine și îl împinge, pe pauza din piesă.
    at(24.75, () => { s.performer({ wx: W.pos.poke + 0.012, pose: "deget", enter: "fade" }); s.spot(0.9); s.dark(0.55); });
    at(26.0, () => { s.flash(1); s.performer({ pose: "tada" }); s.dark(0.25); s.spot(0.4); s.sfx("pg_chain", 0.5); });
    at(26.35, () => { s.sfx("sfx_whoosh", 0.7); });
    at(26.75, () => { s.marquee("LA MULȚI ANI 2027!"); s.fireworks(6); s.confetti(220); s.beams(true); });
    at(28.2, () => s.fireworks(4));
    at(28.6, () => s.applause(true));
  },
};

// ── MARV · „Omul-ghiulea" ──
// Piesa „Cascadoria secolului" (19,2 s): numărătoare pe bătăi 6,2 / 7,0 / 7,7 · pauza 10–12,4 (tunul „tușește")
// · lovitura de la 12,55 = lansarea · 15,56 intră în brad · 16,9 îi cade steaua în cap.
const MARV_M = { count: [6.22, 6.97, 7.71], dud: 9.31, coughs: [10.83, 11.81], launch: 12.55, slowFrom: 13.3, slowTo: 14.45, crash: 15.56, treeFall: 16.15, treeDown: 16.88 };
const marvWorld = marvCannon(MARV_M);
const marv = {
  act: "Omul-ghiulea · Cascadoria secolului",
  dur: 19.2, bpm: 140, bubbleTop: true, world: marvWorld,
  theme: {
    bg: "radial-gradient(ellipse at 50% 15%, #3a0d16 0%, #14050a 60%, #070205 100%)", laser: "#FFD66B", smoke: "rgba(240,230,225,A)",
    beam: "rgba(255,210,150,.22)", rim: "rgba(255,200,150,.4)", rimSolid: "#FFD66B", title: "#FBE3A0",
    spot: "radial-gradient(ellipse at 25% 75%, rgba(255,235,200,.4), rgba(255,235,200,0) 40%)", confetti: ["#E3262E", "#F7D774", "#ffffff", "#2D63D8"],
  },
  script(at, s, ctx) {
    const M = MARV_M;
    opening(at, s, ctx, 3.0);
    at(0, () => { s.dark(0.55); s.beams(true); s.crowd(0.25); });
    at(3.25, () => { s.place(0.06, 0.72, true); s.performer({ wx: 0.13, enter: "fade", pose: "salut", mode: "fixed" }); s.spot(0.9); s.dark(0.35); });
    at(3.4, () => s.say(ctx.lines[0])); at(5.6, () => s.say(null));
    // Sare în tun.
    at(5.74, () => { s.performer({ visible: false }); s.sfx("sfx_suck", 0.7); s.flash(0.2); s.spot(0.3); });
    M.count.forEach((t, k) => at(t, () => { s.big(String(3 - k)); s.flash(0.12); s.crowd(0.4 + k * 0.2); }));
    at(M.dud, () => { s.sfx("pg_boom", 0.25); s.shake(0.25); s.big("..."); });
    at(M.dud + 0.3, () => s.shake(0));
    M.coughs.forEach((t) => at(t, () => s.sfx("sfx_click", 0.6)));
    at(10.1, () => s.say(ctx.lines[1])); at(12.35, () => s.say(null));
    // Lansarea.
    at(M.launch, () => { s.flash(1); s.shake(0.8); s.sfx("pg_boom", 0.9); s.sfx("sfx_whoosh", 0.7); s.crowd(1); s.dark(0.25); });
    at(M.launch + 0.4, () => s.shake(0.2));
    at(M.slowFrom, () => s.shake(0)); at(M.slowTo, () => s.sfx("sfx_whoosh", 0.5));
    // Trece de țintă (uuuh), intră în brad, bradul se prăbușește.
    at(14.9, () => s.sfx("pg_lose", 0.5));
    at(M.crash, () => { s.flash(0.45); s.shake(0.9); s.sfx("sfx_crash", 0.7); s.sfx("pg_boom", 0.4); });
    at(M.crash + 0.4, () => s.shake(0));
    at(M.treeFall, () => s.sfx("sfx_whoosh", 0.5));
    at(M.treeDown, () => { s.flash(0.6); s.shake(1); s.sfx("pg_boom", 0.8); s.sfx("sfx_crash", 0.6); s.spot(0.5); });
    at(M.treeDown + 0.45, () => s.shake(0));
    at(17.15, () => { s.say(ctx.lines[2]); s.crowd(1); });
    at(18.2, () => s.applause(true, false));
  },
};

// ── GRINCH · „Ursu Grinchy" ──
// Piesa lui (33,6 s): șoaptă 0–3,2 · lovitura 3,27 · strofa 6–19,7 (4 versuri, ~3,3 s) · REFREN 20–27,2 (bătăi la 0,42 s)
// · pauză 27,25 (muzica tace, replica) · râsul + lovitura finală 30,79 · ultima lovitură 32,46.
// Grinch fură pe rând tot Crăciunul de pe scenă, apoi și sania Moșului; Moșul vine și se prinde.
const GS = 0.86;
const G_SACK = { fig: 1, fx: 0.3, fy: 0.33 };                      // sacul din spatele lui (poza „sac")
const G_HANDS = { fig: 1, fx: 0.5, fy: 0.08 };                     // mâinile ridicate (poza „stea")
const at_ = (id, fx = 0.5, fy = 0.5) => ({ actor: id, fx, fy });
const GTEAM_POS = [[0.08, 0.3, 0.2], [0.2, 0.3, 0.2], [0.32, 0.3, 0.2], [0.68, 0.3, 0.2], [0.8, 0.3, 0.2], [0.92, 0.3, 0.2], [0.5, 0.36, 0.17]];
const grinch = {
  act: "Ursu Grinchy · Hoțul de Crăciun",
  dur: 33.56, bpm: 143, poseGap: 420, dance: ["microfon", "stea", "maini"], troupeGap: 420, bubbleTop: true,
  theme: {
    bg: "radial-gradient(ellipse at 50% 30%, #0f2a14 0%, #07140a 55%, #020603 100%)", laser: "#5DFF7A", smoke: "rgba(170,255,180,A)",
    beam: "rgba(120,255,140,.3)", rim: "rgba(140,255,150,.4)", rimSolid: "#7CFF8E", title: "#B8FF9E", floor: "rgba(6,18,8,.92)", riser: "linear-gradient(180deg,#B9FFC2 0%,#3FA34D 14%,#17572A 60%,#06200F 100%)",
    spot: "radial-gradient(ellipse at 50% 82%, rgba(200,255,200,.45), rgba(200,255,200,0) 58%)", confetti: ["#3FD45A", "#7CFF8E", "#F7C948", "#1E7A30", "#ffffff"],
  },
  troupe(a) {
    const out = [];
    if (a.brad) out.push({ id: "brad", poses: [a.brad], still: true, x: 0.76, b: 0.14, h: 0.52, aspect: a.bradAspect, z: 3 });
    if (a.stea) out.push({ id: "steaB", poses: [a.stea], still: true, x: 0.76, b: 0.62, h: 0.08, aspect: "254 / 360", z: 3 });
    if (a.beculete) out.push({ id: "beculete", poses: [a.beculete], still: true, x: 0.27, b: 0.6, h: 0.13, aspect: "329 / 360", z: 2 });
    if (a.cadouri) out.push({ id: "cadouri", poses: [a.cadouri], still: true, x: 0.56, b: 0.14, h: 0.17, aspect: "258 / 360", z: 4 });
    if (a.caciula) out.push({ id: "caciula", poses: [a.caciula], still: true, x: 0.14, b: 0.14, h: 0.08, aspect: "360 / 347", z: 4 });
    (a.gteam || []).forEach((poses, i) => { const [x, b, h] = GTEAM_POS[i % GTEAM_POS.length]; out.push({ id: "gt" + i, group: "gteam", poses, x, b, h, z: i === 6 ? 2 : 3 }); });
    if (a.mos?.length) out.push({ id: "mos", names: ["soc", "neutru"], poses: a.mos, still: true, x: 0.17, b: 0.12, h: 0.44, z: 6 });
    if (a.sanie) out.push({ id: "sanie", poses: [a.sanie], still: true, x: 0.55, b: 0.12, h: 0.2, aspect: "1400 / 560", z: 7 });
    return out;
  },
  script(at, s, ctx) {
    const say = (k, t, d, who) => { at(t, () => s.say(ctx.lines[k], who)); at(t + d, () => s.say(null)); };
    let got = 0;
    const steal = (t, id, key, o = {}) => {
      at(t - 0.35, () => { s.performer({ mode: "fixed", pose: "sac" }); if (o.walk != null) s.place(0, GS, false, o.walk); });
      at(t, () => { s.loot(key, at_(id), G_SACK, { dur: o.dur ?? 0.6, h: o.h ?? 0.08, arc: o.arc ?? 0.16 }); s.dancer(id, { hide: true, dur: 0.15 }); s.sfx("sfx_sneak", 0.55); s.fx(id, "pop", 0.2); });
      at(t + (o.dur ?? 0.6), () => { got++; s.sfx("sfx_drop", 0.35); s.dark(Math.min(0.88, 0.62 + got * 0.08)); s.shake(0.15); });
      at(t + (o.dur ?? 0.6) + 0.25, () => s.shake(0));
    };
    opening(at, s, ctx, 2.9);
    // Scena e plină de Crăciun: brad cu stea, beculețe, sacul cu cadouri, căciula Moșului.
    at(0, () => { s.stars(true); s.moon(true); s.snow(true); s.dark(0.3); s.crowd(0.15); s.beams(true); s.spot(0.7); ["brad", "steaB", "beculete", "cadouri", "caciula"].forEach((id) => s.dancer(id, { dur: 0.01 })); });
    at(2.45, () => s.title(false));
    // 3,27: se sting luminile, Grinch intră pe vârfuri.
    at(3.27, () => { s.dark(0.62); s.beams(false); s.moon(false); s.place(0, GS, true, -0.25); s.performer({ enter: "fade", pose: "sac", mode: "fixed", flip: 1 }); s.place(0, GS, false, 0.32); s.sfx("sfx_sneak", 0.6); s.flash(0.25); });
    say(0, 3.7, 2.2);
    // STROFA: fură câte ceva pe fiecare vers; scena se întunecă la fiecare furt.
    steal(7.0, "beculete", "beculete", { h: 0.09 });
    at(8.0, () => s.performer({ mode: "fixed", pose: "maini" }));
    steal(10.2, "caciula", "caciula", { walk: 0.3, h: 0.07 });
    at(11.2, () => s.performer({ mode: "fixed", pose: "maini" }));
    steal(13.5, "cadouri", "cadouri", { walk: 0.42, h: 0.12, arc: 0.2 });
    // Mai e steaua: ținta, camera se apropie încet.
    at(16.4, () => { s.performer({ mode: "fixed", pose: "maini" }); s.place(0, GS, false, 0.4); const [x, y] = s.pt(at_("steaB")); s.target({ x, y, r: 0.11, label: "STEAUA" }); s.cam(at_("steaB"), 1.7, 3.2, 0.4); s.spot(0.4); s.sfx("pg_dark", 0.35); });
    at(19.7, () => s.cam(null));
    // REFRENUL: ia steaua, explodează scena, apare TEAM GRINCH.
    at(20.06, () => { s.target(null); s.loot("stea", at_("steaB"), G_HANDS, { dur: 0.55, h: 0.08, arc: 0.12 }); s.dancer("steaB", { hide: true, dur: 0.15 }); s.sfx("sfx_whoosh", 0.5); });
    at(20.64, () => {
      s.performer({ mode: "fixed", pose: "stea" }); s.flash(1); s.shake(0.4); s.big("GRINCHY!"); s.lasers(true); s.smoke(true, 0.7); s.beams(true); s.dark(0.2); s.spot(0.9); s.crowd(1);
      s.confetti(160); s.sfx("pg_boom", 0.5); s.risers(true);
      s.dancer(["gt0", "gt1", "gt2"], { enter: "slideL", dur: 0.9, stagger: 0.12 }); s.dancer(["gt3", "gt4", "gt5"], { enter: "slideR", dur: 0.9, stagger: 0.12 }); s.dancer("gt6", { enter: "lift", dur: 0.7 }); s.troupeMode("sync");
    });
    at(21.1, () => { s.shake(0); s.performer({ mode: "beat" }); s.mirror(true); });
    // „Tot Crăciunul l-a golit!" — intră și bradul în sac.
    at(22.31, () => { s.loot("brad", at_("brad", 0.5, 0.45), G_SACK, { dur: 0.7, h: 0.3, arc: 0.1, spin: 0.5 }); s.dancer("brad", { hide: true, dur: 0.2 }); s.sfx("sfx_suck", 0.5); });
    at(23.59, () => { s.big("TEAM GRINCH!"); s.fireworks(3); s.flash(0.4); s.troupeMode("wave"); });
    at(25.29, () => { s.troupeMode("waveBack"); s.confetti(120); });
    // Ultima bătaie: sare din scenă... și aterizează în sania Moșului.
    at(26.54, () => { s.mirror(false); s.performer({ exit: "up" }); s.puff(0.45); s.flash(0.6); s.troupeMode("freeze", 1); });
    at(26.96, () => { s.dancer(["gt0", "gt1", "gt2"], { exit: "slideL", dur: 0.6 }); s.dancer(["gt3", "gt4", "gt5"], { exit: "slideR", dur: 0.6 }); s.dancer("gt6", { exit: "lift", dur: 0.6 }); s.dancer("sanie", { enter: "slideR", dur: 0.7 }); s.sfx("sfx_bells", 0.7); s.risers(false); });
    // PAUZA: muzica tace. Vine Moșul și se prinde.
    at(27.25, () => { s.clearFx(); s.lasers(false); s.smoke(false); s.beams(false); s.dark(0.5); s.spot(0.8); s.crowd(0.3); s.dancer("mos", { enter: "slideL", dur: 0.6 }); s.pose("mos", "soc"); });
    at(27.7, () => { s.fx("mos", "shake", 0.7); s.cam(at_("mos", 0.5, 0.14), 2.0, 0, 0.36); });
    say(1, 27.75, 2.95, null);
    at(28.7, () => s.cam(at_("sanie", 0.83, 0.4), 2.4, 0, 0.42));
    // Râsul: Grinch zboară cu sania peste lună.
    at(30.79, () => { s.cam(null); s.dancer("sanie", { x: 1.45, b: 0.8, dur: 1.4 }); s.flash(0.7); s.big("HA! HA! HAAA!"); s.moon(true); s.sfx("pg_whistle", 0.5); s.spot(0.5); });
    at(31.6, () => s.sleigh(2.2));
    at(32.46, () => { s.applause(true); s.crowd(0.8); s.confetti(100); });
  },
};

// ── HARRY · „Portofele, portofele" ──
// Piesa lăutărească „Portofele" (34,9 s, ~132 BPM): voce de la 2,6 · strofa a doua de la ~15 · refrenul de la 22,2
// (pe „portofele, portofele": 22,2 și 23,1) · pauză 28,75 → lovitura de la 28,96 · finalul 32,6 / 33,5.
// Harry vine să cânte; Nan dansează lângă el și e golit de tot, pe ritm. Camera taie ca la TV.
const H_A = 0.3, H_B = 0.7;                   // Harry cântă în stânga / în dreapta
const NAN_A = 0.72, NAN_B = 0.28;             // Nan în dreapta / în stânga
const HUG = 0.357;                            // distanța Harry–Nan când îl ține pe după umăr
const NAN = { b: 0.14, h: 0.47 };
const HS = 0.86;                              // mărimea lui Harry
const nanPt = (fx, fy) => ({ actor: "nan", fx, fy });
const NAN_PT = { mic: nanPt(0.7, 0.31), ceas: nanPt(0.64, 0.33), telefon: nanPt(0.47, 0.3), cheie: nanPt(0.45, 0.5), portofel: nanPt(0.58, 0.5), papion: nanPt(0.5, 0.15) };
const H_HAND = { fig: 1, fx: 0.3, fy: 0.55 };  // mâna lui Harry de la spate
const H_MIC = { fig: 1, fx: 0.4, fy: 0.26 };   // microfonul (de aici ies notele)
const H_FACE = { fig: 1, fx: 0.47, fy: 0.22 };
const TOOTH = { fig: 1, fx: 0.472, fy: 0.213 }; // dintele de aur în poza „microfon"
const NAN_SAYS = ["Alo? Alo?... Cine mi-a luat microfonul?", "Ce voce are omul ăsta... simt că-mi fură ceva din suflet.", "Ce boier! Aruncă cu bani pe scenă!", "Stai... ăștia-s banii MEI?!"];
const HARRY_LOOT = [{ prop: "mic" }, { prop: "ceas" }, { prop: "telefon" }, { prop: "cheie" }, { prop: "portofel" }, { prop: "papion" }, { emoji: "🧥" }];
const harry = {
  act: "Portofele, portofele · Recital de buzunar",
  dur: 34.94, bpm: 132, poseGap: 440, dance: ["microfon", "mana"], bubbleTop: true, troupeGap: 440,
  theme: {
    bg: "radial-gradient(ellipse at 50% 25%, #3b1508 0%, #160805 55%, #070302 100%)", laser: "#FFD66B", smoke: "rgba(255,225,190,A)",
    beam: "rgba(255,200,110,.32)", rim: "rgba(255,200,120,.4)", rimSolid: "#FFD66B", title: "#FFD98A", floor: "rgba(26,11,4,.92)",
    spot: "radial-gradient(ellipse at 50% 80%, rgba(255,230,180,.5), rgba(255,230,180,0) 58%)", confetti: ["#F7C948", "#3FA34D", "#ffffff", "#C99A2E", "#2E7D32"],
  },
  troupe(a) { return a.nan?.length ? [{ id: "nan", names: ["prezinta", "buzunare", "camasa"], poses: a.nan, lock: true, x: NAN_A, ...NAN, z: 4 }] : []; },
  script(at, s, ctx) {
    const nanSay = (k, t, d) => { at(t, () => s.say(NAN_SAYS[k], ctx.hostName)); at(t + d, () => s.say(null)); };
    const harrySay = (k, t, d) => { at(t, () => s.say(ctx.lines[k])); at(t + d, () => s.say(null)); };
    let got = 0;
    const sing = (x) => { s.place(0, HS, false, x); s.performer({ mode: "beat", pose: "microfon" }); s.mirror(true); s.notes(true, H_MIC); };
    // Ciordeala: Harry îl ia pe Nan pe după umăr (din stânga sau din dreapta), camera taie aproape, obiectul zboară la el.
    const steal = (t, key, side) => {
      const nanX = side === "A" ? NAN_A : NAN_B;
      at(t - 0.4, () => { s.mirror(false); s.notes(false); s.place(0, HS, false, side === "A" ? nanX - HUG : nanX + HUG); s.performer({ mode: "fixed", pose: "umar", flip: side === "A" ? 1 : -1 }); s.dancer("nan", { flipBeat: false }); });
      at(t - 0.2, () => s.cam([side === "A" ? 0.55 : 0.45, 0.56], 1.55, 0));
      at(t, () => { s.loot(key, NAN_PT[key], H_HAND, { dur: 0.55, h: 0.06, arc: 0.1 }); s.sfx("sfx_sneak", 0.5); s.fx("nan", "pop", 0.4); });
      at(t + 0.55, () => { got++; s.tallyGot(got); s.sfx("sfx_cash", 0.75); });
      at(t + 0.8, () => { s.cam(null); sing(side === "A" ? H_A : H_B); });
    };
    opening(at, s, ctx, 2.9);
    at(0, () => { s.dark(0.8); s.crowd(0.25); s.beams(true); });
    at(2.45, () => s.title(false));
    // 2,6: vedeta urcă pe scenă din trapă, cu fum; Nan îl prezintă.
    at(2.6, () => {
      s.place(0, HS, true, H_A); s.performer({ enter: "rise", pose: "mana", mode: "fixed", flip: 1 }); s.puff(H_A); s.flash(0.7);
      s.dancer("nan", { x: NAN_A, ...NAN, dur: 0.01 }); s.pose("nan", "prezinta"); s.spot(0.9); s.dark(0.35); s.crowd(0.6);
      s.sign("HARRY", "LIVE · REVELION 2027"); s.tally({ label: "CIORDITE", items: HARRY_LOOT, got: 0 }); s.sfx("sfx_whoosh", 0.5);
    });
    steal(3.85, "mic", "A");
    at(4.8, () => s.cam(nanPt(0.55, 0.14), 2.1, 0, 0.36)); nanSay(0, 4.8, 1.6); at(6.41, () => s.cam(null));
    at(6.41, () => s.dancer("nan", { flipBeat: true }));
    at(7.31, () => { s.cam(H_FACE, 1.9, 0.5, 0.36); s.crowd(0.8); }); harrySay(0, 7.31, 2.6);
    steal(8.22, "ceas", "A");
    // Schimbă locurile dansând.
    at(9.05, () => { s.place(0, HS, false, H_B); s.dancer("nan", { x: NAN_B, dur: 1.1, flipBeat: true }); });
    steal(10.22, "telefon", "B");
    at(12.03, () => { s.flash(0.3); s.crowd(1); s.dancer("nan", { flipBeat: true }); });
    steal(13.68, "cheie", "B");
    at(14.5, () => { s.place(0, HS, false, H_A); s.dancer("nan", { x: NAN_A, dur: 1.1, flipBeat: true }); });
    // Strofa a doua: ținta pe portofel, camera se apropie încet de buzunar.
    at(16.0, () => s.dancer("nan", { flipBeat: false }));
    at(16.95, () => { const [x, y] = s.pt(NAN_PT.portofel); s.target({ x, y, r: 0.14, label: "PORTOFELUL" }); s.cam(NAN_PT.portofel, 2.0, 4.4, 0.55); s.dark(0.6); s.spot(1); s.crowd(0.3); s.sfx("pg_dark", 0.4); });
    nanSay(1, 18.6, 2.8);
    // REFRENUL: „portofele, portofele" — 22,2 îl scoate, 23,1 e la Harry.
    at(21.6, () => { s.cam(null); s.mirror(false); s.notes(false); s.place(0, HS, false, NAN_A - HUG); s.performer({ mode: "fixed", pose: "umar", flip: 1 }); });
    at(22.22, () => { s.target(null); s.cam([0.55, 0.56], 1.55, 0); s.loot("portofel", NAN_PT.portofel, H_HAND, { dur: 0.91, h: 0.1, arc: 0.22 }); s.sfx("sfx_sneak", 0.6); s.dark(0.3); });
    at(23.13, () => {
      s.cam(null); got++; s.tallyGot(got); s.sfx("sfx_cash", 0.95); s.sfx("pg_coin", 0.6); s.flash(0.55); s.shake(0.35); s.crowd(1); s.beams(true);
      s.place(0, HS, false, H_A); s.dance(["victorie", "microfon"]); s.performer({ mode: "beat", pose: "victorie" }); s.mirror(true);
      s.money(34, { fig: 1, fx: 0.55, fy: 0.2 }, 2.6); s.dancer("nan", { flipBeat: true }); s.fx("nan", "hop", 0.9);
    });
    at(23.5, () => s.shake(0));
    nanSay(2, 23.45, 1.6);
    // Nan se prinde.
    at(25.15, () => { s.pose("nan", "buzunare"); s.dancer("nan", { flipBeat: false }); s.fx("nan", "shake", 0.8); s.cam(nanPt(0.5, 0.3), 1.9, 0, 0.45); s.sfx("sfx_drop", 0.5); });
    nanSay(3, 25.15, 1.6);
    at(26.03, () => { s.loot("papion", NAN_PT.papion, H_HAND, { dur: 0.55, h: 0.05, arc: 0.12 }); s.sfx("sfx_sneak", 0.6); });
    at(26.58, () => { got++; s.tallyGot(got); s.sfx("sfx_cash", 0.75); });
    at(26.75, () => { s.cam(null); s.dance(["microfon", "mana"]); s.performer({ pose: "microfon" }); s.notes(true, H_MIC); }); harrySay(1, 26.75, 2.0);
    // Pauza din piesă → îi ia și sacoul.
    at(28.75, () => { s.mirror(false); s.notes(false); s.performer({ mode: "fixed", flip: 1 }); s.dark(0.7); s.spot(0.6); });
    at(28.96, () => {
      s.puff(NAN_A); s.pose("nan", "camasa"); s.fx("nan", "pop", 0.5); s.performer({ pose: "prada" }); s.place(0, HS + 0.04, false, H_A);
      got = 7; s.tallyGot(7); s.sfx("sfx_cash", 1); s.flash(0.8); s.shake(0.5); s.dark(0.25); s.spot(0.9); s.money(18, [0.5, 0.05], 1.2); s.confetti(140); s.fireworks(3); s.crowd(1); s.big("CIORDIT TOT!");
    });
    at(29.4, () => s.shake(0));
    harrySay(2, 29.68, 2.1);
    // Finalul: rânjetul, zoom pe dintele de aur, PANG!
    at(31.86, () => { s.performer({ pose: "microfon", mode: "fixed", flip: 1 }); s.place(0, HS, true, H_A); s.cam(TOOTH, 6.5, 0.7, 0.42); s.clearFx(); s.beams(false); s.dark(0.55); });
    at(32.58, () => { s.glint(0.5, 0.42, "PANG!"); s.ding(0.7); s.flash(0.35); s.shake(0.3); });
    at(32.85, () => s.shake(0));
    at(33.51, () => s.applause(true));
  },
};

// ── BUDDY · „Trepak-ul lui Buddy" ──
// Piesa (33 s, ~150 BPM): intro 0–3,4 · intrarea 3,5 · dansul de la 6,78 (dens 8,5–12) · partea calmă 12,8–23
// (accente 16,49 / 18,17) · finalul rapid de la 23,59 · ultima lovitură 32,03.
// Buddy dansează căzăcește, urcă pe podiumul Moșului cu căciula lui, pronosticul 1–0 se face 1–1 în 90+3,
// Moșul își ia căciula înapoi și râde; Buddy: „MĂ ARDEȚI ȘI DE CRĂCIUN?!" — și îi iau foc pantalonii.
const BS = 1.12;                                   // mărimea lui Buddy (pozele lui au loc și pentru săritură)
const B_X = 0.4;                                   // podiumul și Buddy în final
const B_PB = 0.05;                                 // cât de sus stă pe podium
const B_HAT = { fig: 1, fx: 0.549, fy: 0.37 };     // căciula Moșului pe capul lui (poza „caciula")
const B_FACE = { fig: 1, fx: 0.5, fy: 0.42 };
const buddy = {
  act: "Trepak-ul lui Buddy · Mă ardeți și de Crăciun?!",
  dur: 33.0, bpm: 150, poseGap: 400, dance: ["cazacesc", "saritura"], troupeGap: 400, bubbleTop: true,
  theme: {
    bg: "radial-gradient(ellipse at 50% 28%, #3a0f16 0%, #170709 55%, #060203 100%)", laser: "#FFD66B", smoke: "rgba(255,232,200,A)",
    beam: "rgba(255,215,140,.34)", rim: "rgba(255,210,140,.4)", rimSolid: "#FFD66B", title: "#FBE3A0", floor: "rgba(24,8,10,.92)",
    riser: "linear-gradient(180deg,#FFE7A0 0%,#D7A63C 14%,#8A1A22 60%,#2A0608 100%)", riserGlow: "0 -6px 22px rgba(255,200,90,.35)",
    spot: "radial-gradient(ellipse at 50% 82%, rgba(255,236,200,.5), rgba(255,236,200,0) 58%)", confetti: ["#E3262E", "#2F9E3A", "#F7D774", "#ffffff", "#C99A2E"],
  },
  troupe(a) {
    const out = [];
    (a.team || []).forEach((poses, i) => { const [x, b, h] = GTEAM_POS[i % GTEAM_POS.length]; out.push({ id: "st" + i, poses, x, b, h, z: 3 }); });
    if (a.podium) out.push({ id: "podium", poses: [a.podium], still: true, x: B_X, b: 0.12, h: 0.12, aspect: "640 / 349", z: 4 });
    if (a.flacari) out.push({ id: "foc", poses: [a.flacari], still: true, x: B_X, b: 0.19, h: 0.085, aspect: "640 / 347", z: 8, noShadow: true });
    if (a.mos?.length) out.push({ id: "mos", names: ["neutru", "rade"], poses: a.mos, still: true, x: 0.77, b: 0.12, h: 0.4, z: 6 });
    return out;
  },
  script(at, s, ctx) {
    const say = (k, t, d, who) => { if (ctx.lines[k]) { at(t, () => s.say(ctx.lines[k], who)); at(t + d, () => s.say(null)); } };
    const team = ["st0", "st1", "st2", "st3", "st4", "st5"];
    opening(at, s, ctx, 2.9);
    at(0, () => { s.stars(true); s.snow(true); s.dark(0.55); s.crowd(0.25); s.beams(true); s.spot(0.5); });
    at(2.45, () => s.title(false));
    // 3,5: intră țanțoș, din stânga.
    at(3.5, () => { s.place(0, BS, true, -0.2); s.performer({ enter: "fade", pose: "intrare", mode: "fixed", flip: 1 }); s.place(0, BS, false, 0.5); s.flash(0.4); s.spot(0.9); s.dark(0.35); s.crowd(0.6); s.sfx("sfx_whoosh", 0.5); });
    say(0, 4.1, 2.5);
    at(5.08, () => { s.flash(0.25); s.crowd(0.8); });
    // 6,78: TREPAK! Dans căzăcesc, intră coechipierii pe praticabile.
    at(6.78, () => {
      s.performer({ mode: "beat", pose: "cazacesc" }); s.mirror(true); s.flash(1); s.shake(0.4); s.lasers(true, { n: 7, mode: "fan" }); s.beams(true); s.risers(true);
      s.dancer(team.slice(0, 3), { enter: "slideL", dur: 0.9, stagger: 0.12 }); s.dancer(team.slice(3), { enter: "slideR", dur: 0.9, stagger: 0.12 }); s.troupeMode("sync");
      s.confetti(120); s.crowd(1); s.dark(0.2); s.sfx("pg_boom", 0.45);
    });
    at(7.2, () => s.shake(0));
    [8.48, 9.5, 10.29, 11.56].forEach((t) => at(t, () => { s.flash(0.35); s.shake(0.25); }));
    [8.8, 9.8, 10.6, 11.9].forEach((t) => at(t, () => s.shake(0)));
    at(11.98, () => { s.big("HOPA!"); s.confetti(80); });
    at(12.77, () => { s.troupeMode("wave"); s.lasers(true, { mode: "scan", n: 9 }); });
    // 14,6: se oprește, apare podiumul Moșului.
    at(14.6, () => { s.mirror(false); s.performer({ mode: "fixed", pose: "intrare", flip: 1 }); s.place(0, BS, false, B_X - 0.22); s.troupeMode("freeze", 1); s.lasers(false); s.dark(0.45); });
    at(15.2, () => { s.dancer("podium", { enter: "lift", dur: 0.8 }); s.sfx("sfx_bells", 0.6); s.spot(1); });
    // 16,49: sare pe podium.
    at(16.49, () => { s.performer({ pose: "saritura", mode: "fixed", flip: 1 }); s.place(B_PB, BS, false, B_X); s.sfx("sfx_whoosh", 0.5); });
    at(17.24, () => { s.performer({ pose: "soc" }); s.loot("caciula", [0.95, 0.05], B_HAT, { dur: 0.5, h: 0.07, arc: 0.1, hold: 0 }); });
    at(17.74, () => { s.performer({ pose: "caciula" }); s.flash(0.8); s.big("BUDDY Nr. 1!"); s.confetti(140); s.crowd(1); s.troupeMode("wave"); s.beams(true); s.dark(0.25); s.sfx("pg_coin", 0.6); });
    at(18.9, () => s.big(null));
    at(18.95, () => { s.sign("1 – 0", "PRONOSTICUL LUI BUDDY · +120 PCT"); s.sfx("sfx_cash", 0.7); });
    say(1, 19.39, 2.3);
    // Vine Moșul. Prelungiri...
    at(20.26, () => { s.dancer("mos", { enter: "slideR", dur: 0.8 }); s.pose("mos", "neutru"); });
    at(21.47, () => {
      s.sign("90+3'", "PRELUNGIRI..."); s.dark(0.65); s.spot(0.6); s.crowd(0.3); s.beams(false); s.risers(false); s.sfx("pg_dark", 0.45);
      s.dancer(team.slice(0, 3), { exit: "slideL", dur: 0.7 }); s.dancer(team.slice(3), { exit: "slideR", dur: 0.7 });
    });
    // 22,70: GOL. 1–1. Căciula zboară la Moș.
    at(22.7, () => {
      s.sign("1 – 1", "GOL ÎN 90+3' · 0 PCT"); s.performer({ pose: "soc" }); s.flash(0.9); s.shake(0.6); s.sfx("pg_whistle", 0.6); s.sfx("pg_lose", 0.5);
      s.loot("caciula", B_HAT, { actor: "mos", fx: 0.52, fy: 0.44 }, { dur: 0.75, h: 0.07, arc: 0.18, hold: 0.1 });
    });
    at(23.1, () => s.shake(0));
    // 23,59: finalul rapid. Moșul râde.
    at(23.59, () => { s.pose("mos", "rade"); s.fx("mos", "wobble", 1.2); s.dark(0.35); s.spot(0.9); s.crowd(0.8); });
    say(2, 23.65, 2.5, "Moș Crăciun");
    // 26,33: POANTA.
    at(26.33, () => { s.sign(null); s.performer({ pose: "oftica" }); s.big(ctx.lines[3]); s.cam(B_FACE, 1.45, 0.4, 0.5); s.flash(0.6); s.shake(0.4); s.sfx("pg_boom", 0.4); });
    at(26.7, () => s.shake(0));
    // 27,04: îi iau foc pantalonii, la propriu.
    at(27.04, () => { s.dancer("foc", { dur: 0.25 }); s.smoke(true, 1.2, true); s.flash(0.5); s.sfx("sfx_thunder", 0.35); s.fx("foc", "wobble", 5); });
    at(28.11, () => { s.cam(null); s.dance(["saritura", "oftica"]); s.performer({ mode: "beat", pose: "saritura" }); s.mirror(true); s.lasers(true, { n: 7, mode: "fan" }); s.beams(true); s.crowd(1); s.fx("mos", "wobble", 1.4); });
    [29.73, 31.2].forEach((t) => at(t, () => { s.fx("mos", "wobble", 1.3); s.fx("foc", "wobble", 2); s.flash(0.3); }));
    // 32,03: ultima lovitură.
    at(32.03, () => { s.mirror(false); s.performer({ mode: "fixed", pose: "oftica" }); s.flash(1); s.shake(0.5); s.confetti(160); s.fireworks(3); s.sfx("pg_boom", 0.5); });
    at(32.4, () => { s.shake(0); s.applause(true); });
  },
};

// ── OLAF · „Olaf Topuria · Welcome to Hell" ──
// Piesa (30,7 s, ~125 BPM): intro cu crainicul 0–3,4 · lovitura 3,52 · strofa până la ~11,2 · refrenul ~11,4–18,9 ·
// partea a doua 18,9–26,4 (respiră la 23,0) · pauză 26,5 · finalul de la 27,25.
// Intrare UFC cu eșarfa Galatasaray, combinație pe manechinul-Grinch, KO, centura, baclava... torțele îl topesc.
const OS = 1.15;                                   // mărimea lui Olaf
const O_X = 0.36;                                  // poziția de luptă
const O_BELT = { fig: 1, fx: 0.5, fy: 0.36 };      // centura deasupra capului (poza „centura")
const O_TRAY = { fig: 1, fx: 0.59, fy: 0.74 };     // tava (poza „baclava")
const O_FACE = { fig: 1, fx: 0.47, fy: 0.46 };
const olaf = {
  act: "Olaf Topuria · Welcome to Hell",
  dur: 30.7, bpm: 125, poseGap: 480, dance: ["centura", "intrare"], troupeGap: 480, bubbleTop: true,
  theme: {
    bg: "radial-gradient(ellipse at 50% 28%, #3d0a12 0%, #160407 55%, #060102 100%)", laser: "#FDB912", smoke: "rgba(255,190,150,A)",
    beam: "rgba(253,185,18,.32)", rim: "rgba(253,185,18,.42)", rimSolid: "#FDB912", title: "#FFD54A", floor: "rgba(26,6,8,.92)",
    riser: "linear-gradient(180deg,#FFE27A 0%,#FDB912 14%,#A90432 62%,#3A0410 100%)", riserGlow: "0 -6px 22px rgba(253,185,18,.38)",
    spot: "radial-gradient(ellipse at 50% 82%, rgba(255,226,170,.5), rgba(255,226,170,0) 58%)", confetti: ["#FDB912", "#A90432", "#ffffff", "#F7D774"],
  },
  troupe(a) {
    const out = [];
    (a.team || []).forEach((poses, i) => { const [x, b, h] = GTEAM_POS[i % GTEAM_POS.length]; out.push({ id: "st" + i, poses, x, b, h, z: 3 }); });
    if (a.manechin) out.push({ id: "manechin", poses: [a.manechin], still: true, x: 0.68, b: 0.12, h: 0.3, aspect: "260 / 647", z: 4 });
    if (a.manechinJos) out.push({ id: "manJos", poses: [a.manechinJos], still: true, x: 0.72, b: 0.12, h: 0.13, aspect: "520 / 323", z: 4 });
    return out;
  },
  script(at, s, ctx) {
    const say = (k, t, d, who) => { if (ctx.lines[k]) { at(t, () => s.say(ctx.lines[k], who)); at(t + d, () => s.say(null)); } };
    const team = ["st0", "st1", "st2", "st3", "st4", "st5"];
    const hit = (t, pose) => {
      at(t, () => { s.performer({ pose }); s.fx("manechin", "wobble", 0.5); s.sfx("pg_pow", 0.6); s.flash(0.25); s.shake(0.3); s.crowd(1); });
      at(t + 0.28, () => { s.performer({ pose: "garda" }); s.shake(0); });
    };
    opening(at, s, ctx, 2.9);
    at(0, () => { s.dark(0.6); s.crowd(0.3); s.beams(true); s.smoke(true, 0.8); s.spot(0.5); });
    at(2.45, () => s.title(false));
    // 3,52: intrarea în cușcă.
    at(3.52, () => {
      s.place(0, OS, true, -0.2); s.performer({ enter: "fade", pose: "intrare", mode: "fixed", flip: 1 }); s.place(0, OS, false, 0.5);
      s.flash(1); s.flames(2); s.lasers(true, { n: 7, mode: "fan" }); s.smoke(true, 1.6, true); s.crowd(1); s.dark(0.3); s.spot(0.9); s.big("WELCOME TO HELL"); s.sfx("pg_boom", 0.5);
    });
    say(0, 4.7, 2.4);
    at(5.62, () => s.flames(1)); at(6.44, () => s.flash(0.3));
    // 7,3: runda 1, manechinul-Grinch.
    at(7.3, () => { s.dancer("manechin", { enter: "lift", dur: 0.6 }); s.place(0, OS, false, O_X); s.performer({ pose: "garda", flip: 1 }); s.sign("RUNDA 1", "OLAF VS GRINCH"); s.ding(0.7); s.lasers(false); s.smoke(true, 0.6); });
    hit(8.5, "pumn"); hit(9.46, "pumn"); hit(10.4, "picior");
    // 11,38: KO.
    at(11.38, () => {
      s.performer({ pose: "picior" }); s.dancer("manechin", { hide: true, dur: 0.1 }); s.dancer("manJos", { dur: 0.05 }); s.fx("manJos", "pop", 0.4);
      s.sign(null); s.big("KO ÎN PRIMA RUNDĂ!"); s.flash(1); s.shake(0.6); s.confetti(160); s.flames(2); s.crowd(1); s.sfx("pg_pow", 0.8); s.sfx("pg_boom", 0.5);
    });
    at(11.86, () => { s.shake(0); s.performer({ pose: "intrare" }); s.place(0, OS, false, 0.47); });
    // Centura vine din cer; refrenul: CIM-BOM-BOM, intră coechipierii.
    at(12.6, () => s.loot("centura", [0.5, -0.05], O_BELT, { dur: 0.5, h: 0.06, arc: 0.06, hold: 0 }));
    at(13.12, () => {
      s.performer({ pose: "centura", mode: "beat" }); s.mirror(true); s.flash(0.8); s.big("CIM-BOM-BOM!"); s.risers(true); s.beams(true); s.lasers(true, { n: 9, mode: "scan" });
      s.dancer(team.slice(0, 3), { enter: "slideL", dur: 0.9, stagger: 0.12 }); s.dancer(team.slice(3), { enter: "slideR", dur: 0.9, stagger: 0.12 }); s.troupeMode("sync");
      s.dancer("manJos", { hide: true, dur: 0.4 }); s.sfx("pg_coin", 0.5);
    });
    say(1, 15.24, 2.4);
    at(17.18, () => s.troupeMode("wave")); at(18.14, () => s.flash(0.4));
    // 18,6: tava cu baclava. Prim-plan.
    at(18.62, () => { s.mirror(false); s.performer({ mode: "fixed", pose: "intrare" }); s.loot("baclava", [1.05, 0.55], O_TRAY, { dur: 0.48, h: 0.07, arc: 0.08, hold: 0 }); s.troupeMode("freeze", 1); });
    at(19.1, () => { s.place(-0.07, OS, true, 0.47); s.performer({ pose: "baclava" }); s.cam(O_FACE, 1.6, 0.35, 0.45); s.sfx("pg_coin", 0.5); });
    say(2, 19.3, 2.2);
    at(21.02, () => {
      s.cam(null); s.place(0, OS, true, 0.5); s.performer({ mode: "beat", pose: "centura" }); s.mirror(true); s.troupeMode("wave");
      s.big("CIM-BOM-BOM!"); s.confetti(140); s.flash(0.6);
    });
    // 23,0: fanii aprind torțele... și omul de zăpadă începe să se topească.
    at(23.0, () => { s.flames(3); s.smoke(true, 2.4, true); s.dark(0.4); s.sfx("pg_boom", 0.4); s.shake(0.3); });
    at(23.3, () => s.shake(0));
    at(23.4, () => s.say("Nu! Fără torțe lângă omul de zăpadă!", ctx.hostName)); at(25.6, () => s.say(null));
    at(24.88, () => { s.flames(2); s.place(0, OS * 0.95, false, 0.5); });
    at(25.84, () => { s.flames(2); s.place(0, OS * 0.9, false, 0.5); });
    // 26,5: pauza. S-a topit.
    at(26.5, () => {
      s.mirror(false); s.performer({ mode: "fixed", pose: "topit" }); s.place(0, OS, true, 0.5); s.troupeMode("freeze", 1); s.lasers(false); s.beams(false);
      s.dark(0.6); s.spot(1); s.crowd(0.3); s.sfx("sfx_suck", 0.7); s.cam(O_FACE, 1.4, 0.3, 0.5);
    });
    // 27,25: poanta.
    at(27.25, () => { s.big(ctx.lines[3]); s.flash(1); s.confetti(180); s.fireworks(3); s.lasers(true, { n: 9, mode: "fan" }); s.beams(true); s.dark(0.25); s.crowd(1); s.troupeMode("wave"); s.sfx("pg_boom", 0.5); });
    at(28.7, () => s.cam(null));
    at(29.64, () => { s.applause(true); s.confetti(120); });
  },
};

// ── HRUȘCĂ · „Florile dalbe, ediția PLAY LEAGUE" ──
// După replica lui Grinch nu mai punem niciun efect sonor: curge doar melodia (cerința lui Lu).
// Piesa (33,4 s): intro „Florile dalbe" 0,5–4,5 · strofa cu cor 4,5–16,5 · „Primiți colindătorii?" ~17,6–19,1 ·
// „NU!" 19,59 · „Ia nuiaua!" 20,1–20,9 · ROCK de la 21,62 · „La anul și la mulți ani... cu puncte!" 29,33–31,5 · lovitura 31,9.
const HRS = 1.0;                                    // mărimea lui Hrușcă
const H_DOOR_X = 0.78;
const HR_FACE = { fig: 1, fx: 0.5, fy: 0.42 };
const hrusca = {
  act: "Florile dalbe · ediția PLAY LEAGUE",
  dur: 33.4, bpm: 120, poseGap: 500, dance: ["rock", "canta"], troupeGap: 900, bubbleTop: true,
  theme: {
    bg: "radial-gradient(ellipse at 50% 26%, #1d2448 0%, #0b0e22 55%, #03040b 100%)", laser: "#FFD66B", smoke: "rgba(230,236,255,A)",
    beam: "rgba(255,226,160,.3)", rim: "rgba(255,214,140,.4)", rimSolid: "#FFD66B", title: "#FBE3A0", floor: "rgba(10,12,26,.92)",
    riser: "linear-gradient(180deg,#FFE7A0 0%,#D7A63C 14%,#7A1A22 60%,#22060A 100%)", riserGlow: "0 -6px 22px rgba(255,200,90,.32)",
    spot: "radial-gradient(ellipse at 50% 82%, rgba(255,236,200,.5), rgba(255,236,200,0) 58%)", confetti: ["#E3262E", "#F7D774", "#ffffff", "#2F9E3A"],
  },
  troupe(a) {
    const out = [];
    (a.team || []).forEach((poses, i) => { const [x, b, h] = GTEAM_POS[i % GTEAM_POS.length]; out.push({ id: "st" + i, poses, x, b, h, z: 3 }); });
    if (a.usa?.length) out.push({ id: "usa", names: ["inchisa", "deschisa"], poses: a.usa, still: true, x: H_DOOR_X, b: 0.12, h: 0.42, aspect: "560 / 690", z: 4 });
    return out;
  },
  script(at, s, ctx) {
    const say = (k, t, d, who) => { if (ctx.lines[k]) { at(t, () => s.say(ctx.lines[k], who)); at(t + d, () => s.say(null)); } };
    const team = ["st0", "st1", "st2", "st3", "st4", "st5"];
    opening(at, s, ctx, 4.4);
    at(0, () => { s.snow(true); s.stars(true); s.dark(0.55); s.crowd(0.2); s.spot(0.4); s.smoke(true, 0.5); });
    // 1: colinda începe solemn.
    at(1.0, () => { s.place(0, HRS, true, 0.5); s.performer({ enter: "fade", pose: "canta", mode: "fixed" }); s.spot(0.9); });
    // 4,5: strofa, intră corul de colindători.
    at(4.5, () => {
      s.risers(true); s.beams(true); s.crowd(0.6); s.dark(0.4); s.sfx("sfx_bells", 0.5);
      s.dancer(team.slice(0, 3), { enter: "slideL", dur: 1.1, stagger: 0.15 }); s.dancer(team.slice(3), { enter: "slideR", dur: 1.1, stagger: 0.15 }); s.troupeMode("wave");
    });
    at(5.5, () => s.performer({ pose: "stea" })); at(8.5, () => s.flash(0.25));
    at(10.5, () => s.performer({ pose: "canta" })); at(12.5, () => s.performer({ pose: "stea" })); at(14.0, () => s.flash(0.25));
    // 15,5: ușa Grinchilor. Corul pleacă, Hrușcă se duce să colinde.
    at(15.5, () => {
      s.dancer("usa", { enter: "lift", dur: 0.7 }); s.pose("usa", "inchisa"); s.risers(false); s.beams(false); s.dark(0.5);
      s.dancer(team.slice(0, 3), { exit: "slideL", dur: 0.8 }); s.dancer(team.slice(3), { exit: "slideR", dur: 0.8 });
    });
    at(16.3, () => { s.performer({ pose: "bate", flip: 1 }); s.place(0, HRS, false, 0.32); });
    [17.0, 17.3, 17.6].forEach((t) => at(t, () => { s.fx("usa", "shake", 0.18); s.sfx("sfx_tap", 0.9); }));
    say(0, 17.65, 1.5);
    // 19,55: NU! Se deschide ușa, iese brațul cu nuiaua.
    at(19.55, () => { s.pose("usa", "deschisa"); s.say(ctx.lines[2], "Grinch"); s.flash(0.5); s.shake(0.5); });
    at(19.9, () => s.shake(0));
    // 20,9: trântește ușa; Hrușcă rămâne cu nuiaua în mână.
    at(20.9, () => {
      s.say(null); s.pose("usa", "inchisa"); s.fx("usa", "shake", 0.3);
      s.place(-0.07, HRS, true, 0.32); s.performer({ pose: "nuia" }); s.cam(HR_FACE, 1.55, 0.3, 0.45);
    });
    // 21,62: ROCK.
    at(21.62, () => {
      s.cam(null); s.dancer("usa", { hide: true, dur: 0.3 }); s.place(0, HRS, true, 0.5); s.performer({ mode: "beat", pose: "rock" }); s.mirror(true);
      s.lasers(true, { n: 9, mode: "fan" }); s.beams(true); s.smoke(true, 1.8, true); s.flash(1); s.shake(0.5); s.dark(0.2); s.crowd(1); s.risers(true);
      // revin pe praticabile (x explicit: după ieșire, ținta lor rămăsese în afara scenei)
      s.dancer(team.slice(0, 3), { enter: "slideL", dur: 0.7, stagger: 0.1, x: [0, 1, 2].map((k) => GTEAM_POS[k][0]) });
      s.dancer(team.slice(3), { enter: "slideR", dur: 0.7, stagger: 0.1, x: [3, 4, 5].map((k) => GTEAM_POS[k][0]) }); s.troupeMode("sync");
      s.big("ROCK DE CRĂCIUN!");
    });
    at(22.0, () => s.shake(0));
    at(23.8, () => { s.big("VĂ LUĂM PUNCTELE!"); s.flash(0.5); s.lasers(true, { n: 9, mode: "scan" }); });
    at(25.6, () => { s.flash(0.4); s.confetti(80); s.troupeMode("wave"); });
    at(27.4, () => { s.big("TEAM SANTA E MEREU SUS!"); s.confetti(140); s.flash(0.5); });
    // 29: liniște. Urarea.
    at(29.0, () => { s.mirror(false); s.performer({ mode: "fixed", pose: "final" }); s.troupeMode("freeze", 1); s.lasers(false); s.dark(0.35); s.spot(1); s.crowd(0.5); });
    at(29.33, () => s.big(ctx.lines[1]));
    // 31,9: lovitura finală.
    at(31.9, () => { s.flash(1); s.confetti(220); s.lasers(true, { n: 9, mode: "fan" }); s.beams(true); s.crowd(1); s.troupeMode("wave"); });
  },
};

// ── BAD SANTA & MARCUS · „Zero alcool. Doar proteine." ──
// Același număr pentru amândoi; se schimbă doar finalul: la numărul lui Bad Santa, Marcus cedează și bea;
// la numărul lui Marcus, Bad Santa face flotări și se prăbușește. Fără efecte sonore: curge doar piesa (minimal).
// Piesa (35,3 s, 124 BPM): „Ziua a treia... Mai merge unu'?" 0–2,5 · beat de la 3,0 · „Zero alcool. Doar proteine." ~8,1–10,4 ·
// „Hai, mă... doar un shot!" 16,5–18,75 · „ZECE FLOTĂRI!" 19,5–20,8 · tensiune 21–24,7 · „Noroc, campionule!" ~24,3 ·
// liniște 24,75 · DROP 25,25 · lovitura finală 33,5.
const D_BS_X = 0.3, D_MK_X = 0.72, D_H = 0.62;
function makeDuo(ending) {
  const bsWins = ending === "bad-santa";
  return {
    act: "Zero alcool. Doar proteine.",
    dur: 35.3, bpm: 124, bubbleTop: true,
    theme: {
      bg: "radial-gradient(ellipse at 50% 26%, #2a0e34 0%, #11061a 55%, #050208 100%)", laser: "#FF2D7A", smoke: "rgba(220,180,255,A)",
      beam: "rgba(255,90,170,.3)", rim: "rgba(255,120,190,.4)", rimSolid: "#FF2D7A", title: "#FFC2E0", floor: "rgba(16,6,20,.92)",
      spot: "radial-gradient(ellipse at 50% 82%, rgba(255,220,240,.45), rgba(255,220,240,0) 58%)", confetti: ["#FF2D7A", "#7BD957", "#F7D774", "#ffffff"],
    },
    troupe(a) {
      const out = [];
      if (a.masa) out.push({ id: "masa", poses: [a.masa], still: true, x: 0.13, b: 0.12, h: 0.25, aspect: "560 / 577", z: 2 });
      if (a.saltea) out.push({ id: "saltea", poses: [a.saltea], still: true, x: 0.72, b: 0.1, h: 0.1, aspect: "700 / 243", z: 2, noShadow: true });
      if (a.bs?.length) out.push({ id: "bs", names: ["petrece", "obosit", "flotare", "prabusit"], poses: a.bs, still: true, x: D_BS_X, b: 0.12, h: D_H, z: 4 });
      if (a.mk?.length) out.push({ id: "mk", names: ["stretch", "shake", "scandalizat", "beat", "victorie"], poses: a.mk, still: true, x: D_MK_X, b: 0.12, h: D_H, z: 4 });
      if (a.shotZoom) out.push({ id: "bsZoom", poses: [a.shotZoom], still: true, x: 0.36, b: -0.02, h: 0.82, z: 6, noShadow: true });
      return out;
    },
    script(at, s, ctx) {
      const L = ctx.lines;
      const say = (k, t, d, who) => { if (L[k]) { at(t, () => s.say(L[k], who)); at(t + d, () => s.say(null)); } };
      // dans pe bătăi: schimbă ipostazele unui personaj din 2 în 2 timpi
      const groove = (id, names, t0, t1, step = 0.968) => { let k = 0; for (let t = t0; t < t1 - 0.01; t += step, k++) { const nm = names[k % names.length]; at(t, () => s.pose(id, nm)); } };
      opening(at, s, ctx, 3.0);
      at(0, () => { s.dark(0.65); s.crowd(0.2); s.smoke(true, 0.8); s.spot(0.4); });
      at(0.3, () => { s.dancer(["masa", "bs"], { dur: 0.6 }); s.pose("bs", "obosit"); });
      at(2.4, () => s.title(false));
      // 3,0: pornește beat-ul. Ziua 3 de chef.
      at(3.0, () => { s.sign("ZIUA 3", "DE PETRECERE"); s.lasers(true, { n: 7, mode: "fan" }); s.beams(true); s.crowd(0.8); s.dark(0.3); s.flash(0.5); });
      groove("bs", ["petrece", "obosit"], 3.0, 10.6);
      say(0, 4.3, 2.6, "Bad Santa");
      // 7: vine Marcus cu salteaua lui.
      at(7.0, () => { s.dancer("saltea", { enter: "lift", dur: 0.6 }); s.dancer("mk", { enter: "slideR", dur: 0.8 }); s.pose("mk", "stretch"); });
      at(8.1, () => { s.pose("mk", "shake"); s.fx("mk", "pop", 0.3); });
      say(1, 10.6, 2.6, "Marcus");
      groove("mk", ["stretch", "victorie"], 10.6, 13.2);
      at(10.6, () => s.pose("bs", "obosit"));
      say(2, 13.3, 2.9, "Bad Santa");
      groove("bs", ["petrece", "obosit"], 13.3, 16.4); at(13.3, () => s.pose("mk", "scandalizat"));
      // 16,5: „Hai, mă... doar un shot!" — prim-plan cu Bad Santa.
      at(16.5, () => { s.sign(null); s.dancer("bs", { hide: true, dur: 0.2 }); s.dancer("bsZoom", { dur: 0.3 }); s.dark(0.55); s.spot(0.8); s.lasers(false); });
      at(18.75, () => {
        s.loot("shot", { actor: "bsZoom", fx: 0.2, fy: 0.55 }, { actor: "mk", fx: 0.62, fy: 0.42 }, { dur: 0.55, h: 0.06, arc: 0.12, hold: 0.3 });
        s.dancer("bsZoom", { hide: true, dur: 0.25 }); s.dancer("bs", { dur: 0.25 }); s.pose("bs", "petrece"); s.pose("mk", "scandalizat");
      });
      // 19,5: „ZECE FLOTĂRI!"
      at(19.5, () => {
        s.pose("mk", "victorie"); s.big("ZECE FLOTĂRI!"); s.flash(0.7); s.shake(0.4); s.dark(0.25); s.lasers(true, { n: 9, mode: "scan" });
        s.loot("smoothie", { actor: "mk", fx: 0.35, fy: 0.42 }, { actor: "bs", fx: 0.6, fy: 0.45 }, { dur: 0.55, h: 0.08, arc: 0.12, hold: 0.3 });
      });
      at(19.9, () => s.shake(0));
      if (bsWins) {
        // Marcus cedează.
        at(21.0, () => { s.pose("mk", "scandalizat"); s.pose("bs", "petrece"); s.lasers(false); s.dark(0.5); });
        say(3, 21.1, 2.3, "Marcus");
        at(22.6, () => { s.pose("mk", "beat"); s.fx("mk", "pop", 0.4); s.flash(0.4); });
        say(4, 24.25, 0.6, "Bad Santa");
        at(24.75, () => { s.dark(0.85); s.spot(0.2); s.crowd(0.1); });
        at(25.25, () => { s.sign("ZIUA 4", "DE PETRECERE"); s.dark(0.2); s.spot(0.9); s.crowd(1); s.flash(1); s.lasers(true, { n: 9, mode: "fan" }); s.beams(true); s.confetti(160); s.smoke(true, 1.6, true); });
        groove("bs", ["petrece", "obosit"], 25.25, 33.4); groove("mk", ["beat", "stretch"], 25.25, 33.4);
        say(5, 27.0, 3.0, "Bad Santa");
        at(30.3, () => { s.sign(null); s.big("ZIUA 4 DE CHEF!"); s.confetti(120); });
        at(33.5, () => { s.pose("bs", "petrece"); s.pose("mk", "beat"); s.flash(1); s.shake(0.5); s.confetti(220); });
      } else {
        // Bad Santa cedează: flotări pe salteaua lui Marcus.
        at(21.0, () => { s.dancer("bs", { x: 0.47, dur: 0.6 }); s.pose("bs", "flotare"); s.dancer("mk", { x: 0.8, dur: 0.6 }); s.pose("mk", "victorie"); s.lasers(false); s.dark(0.5); });
        say(3, 21.2, 2.0, "Marcus");
        [21.7, 22.4, 23.0].forEach((t) => at(t, () => s.fx("bs", "shake", 0.35)));
        at(23.5, () => { s.pose("bs", "prabusit"); s.fx("bs", "slump", 0.5); s.pose("mk", "scandalizat"); });
        say(4, 24.25, 0.6, "Bad Santa");
        at(24.75, () => { s.dark(0.85); s.spot(0.2); s.crowd(0.1); });
        at(25.25, () => { s.sign("ZIUA 1", "DIN 150 DE ANI"); s.dark(0.2); s.spot(0.9); s.crowd(1); s.flash(1); s.lasers(true, { n: 9, mode: "fan" }); s.beams(true); s.confetti(160); });
        groove("mk", ["victorie", "stretch"], 25.25, 33.4);
        say(5, 26.4, 2.6, "Marcus");
        say(6, 29.2, 3.6, "Bad Santa");
        at(33.5, () => { s.pose("mk", "victorie"); s.flash(1); s.shake(0.5); s.confetti(220); });
      }
      at(33.9, () => s.shake(0));
    },
  };
}
const duoBadSanta = makeDuo("bad-santa"), duoMarcus = makeDuo("marcus");

// ── FUEGO · „Împodobim bradul... la păcănele" ──
// Piesa (30,9 s, colind, 4 fraze): 3–9,5 · 11–16,5 · 18–24,5 (vârf la 19,2) · 26–30,9; respiră la 10, 17, 25.
// Fuego și Irina Logout împodobesc bradul; păcăneaua îl cheamă, pune globurile pe roșu la ruletă, iese verde.
// Sunete puține și încete, cerute de Lu: rolele păcănelei, bila ruletei.
const FS = 0.8, F_X = 0.7;
const F_TREE = { actor: "brad", fx: 0.5, fy: 0.45 };
const fuego = {
  act: "Împodobim bradul... la păcănele",
  dur: 30.9, bpm: 125, bubbleTop: true,
  theme: {
    bg: "radial-gradient(ellipse at 50% 26%, #3a1410 0%, #170808 55%, #060203 100%)", laser: "#FFC94A", smoke: "rgba(255,226,190,A)",
    beam: "rgba(255,210,140,.3)", rim: "rgba(255,200,120,.4)", rimSolid: "#FFC94A", title: "#FBE3A0", floor: "rgba(22,8,8,.92)",
    spot: "radial-gradient(ellipse at 50% 82%, rgba(255,236,200,.5), rgba(255,236,200,0) 58%)", confetti: ["#E3262E", "#F7D774", "#ffffff", "#2F9E3A"],
  },
  troupe(a) {
    const out = [];
    if (a.brad?.length) out.push({ id: "brad", names: ["gol", "plin"], poses: a.brad, still: true, x: 0.36, b: 0.12, h: 0.34, aspect: "701 / 900", z: 3 });
    if (a.irina?.length) out.push({ id: "irina", names: ["canta", "scandalizata"], poses: a.irina, still: true, x: 0.15, b: 0.12, h: 0.42, z: 4 });
    if (a.pacanea) out.push({ id: "pacanea", poses: [a.pacanea], still: true, x: 0.88, b: 0.12, h: 0.3, aspect: "420 / 629", z: 3 });
    if (a.ruleta) out.push({ id: "ruleta", poses: [a.ruleta], still: true, x: 0.48, b: 0.1, h: 0.15, aspect: "480 / 428", z: 7, noShadow: true });
    return out;
  },
  script(at, s, ctx) {
    const L = ctx.lines;
    const say = (k, t, d, who) => { if (L[k]) { at(t, () => s.say(L[k], who)); at(t + d, () => s.say(null)); } };
    opening(at, s, ctx, 3.0);
    at(0, () => { s.snow(true); s.dark(0.55); s.crowd(0.2); s.spot(0.5); s.dancer("brad", { dur: 0.01 }); s.pose("brad", "gol"); });
    at(2.4, () => s.title(false));
    // 3: intră Fuego și Irina Logout.
    at(3.0, () => {
      s.place(0, FS, true, F_X); s.performer({ enter: "fade", pose: "canta", mode: "fixed" }); s.dancer("irina", { enter: "slideL", dur: 0.9 }); s.pose("irina", "canta");
      s.beams(true); s.dark(0.35); s.crowd(0.6); s.spot(0.9);
    });
    say(0, 3.3, 2.4, "Irina Logout");
    // împodobesc bradul: globurile zboară în brad
    [4.84, 7.56, 8.74].forEach((t) => {
      at(t, () => { s.performer({ pose: "glob", flip: -1 }); s.loot("glob", { fig: 1, fx: 0.65, fy: 0.22 }, F_TREE, { dur: 0.6, h: 0.05, arc: 0.12, hold: 0 }); s.flash(0.15); });
      at(t + 0.9, () => s.performer({ pose: "canta" }));
    });
    // 10: bradul e gata
    at(10.0, () => { s.pose("brad", "plin"); s.fx("brad", "pop", 0.4); s.flash(0.5); s.confetti(90); s.crowd(1); s.performer({ pose: "canta", flip: 1 }); });
    // 13,5: se aprinde păcăneaua
    at(13.52, () => { s.dancer("pacanea", { enter: "lift", dur: 0.6 }); s.performer({ pose: "hipnotizat", flip: 1 }); s.place(0, FS, false, 0.56); s.ding(0.22); s.dark(0.5); s.spot(0.7); });
    say(1, 13.7, 2.4, "Fuego");
    // 15,4: trage de manetă — se învârt rolele... 777!
    at(15.4, () => { s.performer({ pose: "maneta" }); s.fx("pacanea", "shake", 1.2); });
    for (let k = 0; k < 10; k++) at(15.45 + k * 0.12, () => s.sfx("sfx_click", 0.22));
    at(16.75, () => { s.big("777!"); s.sfx("pg_coin", 0.3); s.flash(0.4); s.confetti(60, ["#F7D774", "#FFC94A", "#ffffff"]); });
    // 17: Irina vede ce urmează
    at(17.0, () => s.pose("irina", "scandalizata"));
    say(2, 17.05, 2.0, "Irina Logout");
    // 18: apare ruleta; globurile pleacă din brad pe roșu
    at(18.0, () => { s.dancer("ruleta", { enter: "lift", dur: 0.5 }); s.performer({ pose: "hipnotizat" }); });
    [18.2, 18.5, 18.8].forEach((t) => at(t, () => s.loot("glob", F_TREE, { actor: "ruleta", fx: 0.5, fy: 0.4 }, { dur: 0.45, h: 0.045, arc: 0.1, hold: 0 })));
    at(19.0, () => { s.pose("brad", "gol"); s.fx("brad", "shake", 0.3); });
    say(3, 19.22, 2.2, "Fuego");
    // 19,3: se învârte ruleta; bila încetinește
    at(19.3, () => { s.fx("ruleta", "wobble", 3.6); s.dark(0.6); s.spot(0.5); });
    { let t = 19.3, dt = 0.08; while (t < 22.85) { const tt = t; at(tt, () => s.sfx("sfx_tap", 0.25)); t += dt; dt *= 1.12; } }
    // 23: VERDE.
    at(23.0, () => {
      s.say(L[4], "Fuego"); s.big("A IEȘIT VERDE!"); s.performer({ pose: "disperat" }); s.flash(0.8); s.shake(0.4); s.sfx("pg_lose", 0.3);
      s.lasers(true, { n: 5, mode: "fan" });
    });
    at(23.4, () => s.shake(0));
    at(25.5, () => { s.say(null); s.sign("0 · VERDE", "CASA CÂȘTIGĂ"); });
    // 25,6: Irina dă... logout.
    say(5, 25.6, 2.8, "Irina Logout");
    at(28.6, () => s.dancer("irina", { exit: "slideL", dur: 0.9 }));
    at(29.14, () => { s.sign(null); s.dark(0.45); s.spot(1); });
    at(30.2, () => { s.flash(0.6); s.confetti(140); });
  },
};

// ── CRĂCIUNIȚA · „Cabaret can-can · Eu țin cu cine câștigă" ──
// Piesa (33,5 s, can-can ~158 BPM, măsura 1,52 s): intro vorbit 0,3–4,9 · build 5–7,1 · strofa 7,4–18 ·
// pauză (fără bas) 18–19,2 · refren 19,3–25,4 · refren 2 25,4–31,4 · „Eu țin cu cine câștigă!" · final 32,6.
// Moșul în stânga, Grinch în dreapta: pupic unuia, ochiul celuilalt; fularele după scor. Fără efecte sonore.
const CS = 1.0;
const CR_KISS = { fig: 1, fx: 0.21, fy: 0.41 };     // mâna cu pupicul (poza „pupic")
const craciunita = {
  act: "Cabaret can-can · Eu țin cu cine câștigă",
  dur: 33.5, bpm: 158, bubbleTop: true,
  theme: {
    bg: "radial-gradient(ellipse at 50% 26%, #3d0a1f 0%, #19050d 55%, #070205 100%)", laser: "#FF4F8B", smoke: "rgba(255,210,230,A)",
    beam: "rgba(255,120,170,.32)", rim: "rgba(255,150,190,.42)", rimSolid: "#FF4F8B", title: "#FFD0E2", floor: "rgba(26,6,14,.92)",
    spot: "radial-gradient(ellipse at 50% 82%, rgba(255,226,238,.55), rgba(255,226,238,0) 58%)", confetti: ["#E3262E", "#F7D774", "#ffffff", "#FF4F8B", "#1E3D9B"],
  },
  troupe(a) {
    const out = [];
    if (a.mos?.length) out.push({ id: "mos", names: ["neutru", "rade", "infrangere"], poses: a.mos, still: true, x: 0.12, b: 0.2, h: 0.33, z: 3 });
    if (a.grinch?.length) out.push({ id: "grinch", names: ["neutru", "victorie", "infrangere"], poses: a.grinch, still: true, x: 0.88, b: 0.2, h: 0.33, z: 3 });
    return out;
  },
  script(at, s, ctx) {
    const L = ctx.lines;
    const say = (k, t, d) => { if (L[k]) { at(t, () => s.say(L[k], "Crăciunița")); at(t + d, () => s.say(null)); } };
    const kicks = (t0, t1) => { let k = 0; for (let t = t0; t < t1 - 0.01; t += 0.76, k++) { const f = k % 2 ? -1 : 1; at(t, () => s.performer({ pose: "cancan", flip: f })); } };
    const groove = (id, names, t0, t1) => { let k = 0; for (let t = t0; t < t1 - 0.01; t += 0.76, k++) { const nm = names[k % names.length]; at(t, () => s.pose(id, nm)); } };
    opening(at, s, ctx, 3.0);
    at(0, () => { s.dark(0.7); s.crowd(0.2); s.spot(0.3); s.dancer(["mos", "grinch"], { dur: 0.01 }); s.pose("mos", "neutru"); s.pose("grinch", "neutru"); });
    at(2.4, () => s.title(false));
    // 3: intră vedeta.
    at(3.0, () => { s.place(0, CS, true, 0.5); s.performer({ enter: "fade", pose: "evantai", mode: "fixed", flip: 1 }); s.sign("CABARET", "CRĂCIUNIȚA"); s.beams(true); s.spot(1); s.dark(0.4); s.crowd(0.6); });
    say(0, 3.2, 2.6);
    at(5.0, () => { s.performer({ pose: "reverenta" }); s.flash(0.3); s.crowd(0.8); });
    at(6.3, () => s.performer({ pose: "evantai" }));
    // 7,4: „Pentru Moș un pupic..."
    at(7.4, () => { s.sign(null); s.place(0, CS, false, 0.4); s.performer({ pose: "pupic", flip: 1 }); s.lasers(true, { n: 5, mode: "fan" }); s.dark(0.3); });
    [7.55, 7.9, 8.25].forEach((t) => at(t, () => s.loot("inima", CR_KISS, { actor: "mos", fx: 0.5, fy: 0.22 }, { dur: 0.6, h: 0.045, arc: 0.08, hold: 0.1 })));
    at(8.3, () => { s.pose("mos", "rade"); s.fx("mos", "pop", 0.4); });
    say(1, 7.5, 1.45);
    // 8,9: „...pentru Grinch un zâmbet"
    at(8.94, () => { s.place(0, CS, false, 0.6); s.performer({ pose: "pupic", flip: -1 }); });
    [9.05, 9.4].forEach((t) => at(t, () => s.loot("inima", CR_KISS, { actor: "grinch", fx: 0.5, fy: 0.22 }, { dur: 0.6, h: 0.045, arc: 0.08, hold: 0.1 })));
    at(9.7, () => { s.pose("grinch", "victorie"); s.fx("grinch", "pop", 0.4); s.performer({ pose: "evantai", flip: -1 }); });
    say(2, 9.0, 1.4);
    // 10,4: can-can la mijloc
    at(10.44, () => { s.place(0, CS, false, 0.5); s.flash(0.4); s.beams(true); });
    kicks(10.44, 13.4);
    say(3, 10.6, 2.7);
    // 13,4: Steaua dimineața, FCSB la cină
    at(13.48, () => { s.place(0, CS, false, 0.42); s.performer({ pose: "steaua", flip: 1 }); s.sign("STEAUA", "DIMINEAȚA"); s.flash(0.3); });
    at(15.0, () => { s.place(0, CS, false, 0.58); s.performer({ pose: "fcsb", flip: 1 }); s.sign("FCSB", "LA CINĂ"); s.flash(0.3); });
    say(4, 13.6, 2.7);
    // 16,4: amândouă fularele; amândoi cred că-i a lor
    at(16.52, () => { s.sign(null); s.place(0, CS, false, 0.5); s.performer({ pose: "doua_fulare" }); s.pose("mos", "rade"); s.pose("grinch", "victorie"); s.confetti(60); });
    say(5, 16.5, 2.75);
    // 18: pauza din piesă
    at(18.0, () => { s.performer({ pose: "evantai", flip: 1 }); s.lasers(false); s.dark(0.8); s.spot(1); s.crowd(0.3); s.pose("mos", "neutru"); s.pose("grinch", "neutru"); });
    // 19,3: REFRENUL — Hop, hop, can-can!
    at(19.3, () => { s.big("HOP, HOP, CAN-CAN!"); s.flash(1); s.shake(0.4); s.dark(0.2); s.crowd(1); s.lasers(true, { n: 9, mode: "fan" }); s.beams(true); s.confetti(140); s.smoke(true, 1.2); });
    at(19.7, () => s.shake(0));
    kicks(19.3, 25.3);
    at(19.3, () => s.dancer(["mos", "grinch"], { x: [0.15, 0.85], dur: 0.8 }));
    groove("mos", ["rade", "neutru"], 19.3, 25.3); groove("grinch", ["victorie", "neutru"], 19.3, 25.3);
    at(22.34, () => { s.sign("UNDE-I SCORUL", "ACOLO-I DORUL"); s.flash(0.5); s.lasers(true, { n: 11, mode: "scan" }); });
    // 25,4: refrenul 2 — fularele după scor
    at(25.4, () => { s.sign("1 – 0", "STEAUA · FCSB · LIVE"); s.place(0, CS, false, 0.45); s.performer({ pose: "steaua", flip: 1 }); s.pose("mos", "neutru"); s.pose("grinch", "neutru"); s.lasers(true, { n: 7, mode: "fan" }); });
    say(6, 25.5, 1.4);
    at(26.92, () => { s.sign("1 – 1", "STEAUA · FCSB · LIVE"); s.place(0, CS, false, 0.5); s.performer({ pose: "evantai", flip: -1 }); s.fx("mos", "pop", 0.3); s.fx("grinch", "pop", 0.3); });
    at(28.44, () => { s.sign("1 – 2", "STEAUA · FCSB · LIVE"); s.place(0, CS, false, 0.56); s.performer({ pose: "fcsb", flip: 1 }); s.flash(0.6); s.shake(0.3); });
    at(28.8, () => s.shake(0));
    say(7, 28.6, 2.3);
    kicks(29.96, 31.0);
    // 31: EU ȚIN CU CINE CÂȘTIGĂ!
    at(31.0, () => { s.sign(null); s.place(0, CS, false, 0.5); s.performer({ pose: "doua_fulare", flip: 1 }); s.big("EU ȚIN CU CINE CÂȘTIGĂ!"); s.flash(1); s.confetti(180); s.pose("mos", "infrangere"); s.pose("grinch", "infrangere"); s.fx("mos", "slump", 0.5); s.fx("grinch", "slump", 0.5); });
    at(32.6, () => { s.performer({ pose: "reverenta" }); s.dark(0.45); s.spot(1); s.confetti(200); s.lasers(false); });
  },
};

// ── SCROOGE · „Maratonul de la Amsterdam" ──
// Piesa (26,9 s, ~158 BPM): intro liniștit 0,5–7,9 · beat de la 7,95 · pauză 17,5–19,4 · vârf 19,5–24,9 · final fără bas 25–26,9.
// Pleacă la maraton cu sacul de bani, intră „două minute" în coffeeshop, iese fumând, adoarme pe un nor;
// finishul vine singur la el. Locul 1 din 1. Fără efecte sonore.
const SC_MOUTH = { fig: 1, fx: 0.57, fy: 0.37 };   // moneda din gură (poza „medalie")
const scrooge = {
  act: "Maratonul de la Amsterdam",
  dur: 26.9, bpm: 158, bubbleTop: true,
  theme: {
    bg: "radial-gradient(ellipse at 50% 24%, #1c2a3a 0%, #0b121c 55%, #04070b 100%)", laser: "#5BE37A", smoke: "rgba(160,235,170,A)",
    beam: "rgba(255,190,110,.3)", rim: "rgba(255,200,120,.4)", rimSolid: "#FFB347", title: "#FFE0A8", floor: "rgba(8,12,18,.92)",
    spot: "radial-gradient(ellipse at 50% 82%, rgba(255,232,200,.5), rgba(255,232,200,0) 58%)", confetti: ["#F7D774", "#FF8C1A", "#ffffff", "#5BE37A"],
  },
  troupe(a) {
    const out = [];
    if (a.finish) out.push({ id: "finish", poses: [a.finish], still: true, x: 0.5, b: 0.2, h: 0.38, aspect: "900 / 383", z: 2, noShadow: true });
    if (a.shop) out.push({ id: "shop", poses: [a.shop], still: true, x: 0.78, b: 0.12, h: 0.42, aspect: "520 / 806", z: 3 });
    if (a.nor) out.push({ id: "nor", poses: [a.nor], still: true, x: 0.5, b: 0.3, h: 0.11, aspect: "900 / 227", z: 6, noShadow: true });
    if (a.dormit) out.push({ id: "dormit", poses: [a.dormit], still: true, x: 0.5, b: 0.35, h: 0.085, aspect: "900 / 223", z: 7, noShadow: true });
    return out;
  },
  script(at, s, ctx) {
    const L = ctx.lines;
    const say = (k, t, d) => { if (L[k]) { at(t, () => s.say(L[k])); at(t + d, () => s.say(null)); } };
    opening(at, s, ctx, 3.0);
    at(0, () => { s.dark(0.55); s.crowd(0.2); s.spot(0.4); s.stars(true); });
    at(2.4, () => s.title(false));
    // 2,8: la start, își numără banii
    at(2.8, () => { s.place(-0.03, 1, true, 0.5); s.performer({ enter: "fade", pose: "monede", mode: "fixed", flip: 1 }); s.sign("MARATONUL", "AMSTERDAM · START"); s.spot(0.9); s.beams(true); s.dark(0.4); s.crowd(0.5); });
    say(0, 3.0, 2.6);
    at(5.7, () => { s.place(0, 1, false, 0.4); s.performer({ pose: "alearga" }); });
    // 7,95: START! Aleargă; coffeeshopul vine din dreapta.
    at(7.95, () => { s.sign(null); s.flash(0.8); s.dark(0.25); s.crowd(0.9); s.lasers(true, { n: 5, mode: "fan" }); s.confetti(60); s.dancer("shop", { enter: "slideR", dur: 2.2 }); });
    say(1, 8.2, 2.3);
    // 10,6: se oprește la coffeeshop
    at(10.6, () => { s.place(-0.03, 1, false, 0.55); s.performer({ pose: "monede" }); s.fx("shop", "pop", 0.4); });
    say(2, 10.6, 1.8);
    at(12.2, () => { s.place(-0.03, 1, false, 0.74); });
    at(12.5, () => { s.performer({ visible: false }); s.smoke(true, 2.4, true); s.lasers(true, { n: 7, mode: "scan" }); s.fx("shop", "wobble", 1.0); });
    // 13,6: iese fumând
    at(13.6, () => { s.place(-0.03, 1, true, 0.5); s.performer({ enter: "fade", pose: "fumeaza" }); s.dark(0.5); s.spot(0.8); });
    say(3, 13.8, 2.6);
    at(16.4, () => { s.lasers(false); s.dancer("shop", { exit: "slideL", dur: 1.4 }); });
    // 17,5: pauza — adoarme pe un nor
    at(17.5, () => { s.performer({ visible: false }); s.dancer(["nor", "dormit"], { enter: "lift", dur: 0.9 }); s.dark(0.7); s.spot(0.5); s.smoke(true, 1.2, true); });
    at(18.4, () => { s.fx("nor", "wobble", 3); s.fx("dormit", "wobble", 3); });
    say(4, 17.7, 1.75);
    // 19,5: finishul vine singur la el
    at(19.5, () => { s.dancer("finish", { enter: "slideR", dur: 0.9 }); s.dark(0.3); s.crowd(1); s.lasers(true, { n: 9, mode: "fan" }); s.beams(true); });
    say(5, 19.55, 1.9);
    at(20.2, () => s.loot("moneda", [0.5, -0.05], SC_MOUTH, { dur: 0.5, h: 0.05, arc: 0.04, hold: 0 }));
    at(20.6, () => {
      s.dancer(["nor", "dormit"], { hide: true, dur: 0.3 }); s.smoke(false);
      s.place(-0.03, 0.68, true, 0.5); s.performer({ enter: "drop", pose: "medalie" }); s.big("LOCUL 1!"); s.flash(1); s.shake(0.4); s.confetti(160);
    });
    at(21.0, () => s.shake(0));
    say(6, 21.3, 1.8);
    // 23: locul 1... din 1. Și banii?
    at(23.1, () => { s.big(null); s.sign("LOCUL 1", "DIN 1 PARTICIPANT"); s.performer({ pose: "monede" }); s.confetti(80, ["#F7D774", "#FFC94A", "#ffffff"]); });
    say(7, 23.2, 2.0);
    // 25: fuge cu premiul
    at(25.3, () => { s.sign(null); s.performer({ pose: "alearga" }); s.place(0, 0.68, false, 1.3); s.dark(0.45); s.spot(0.6); s.lasers(false); });
    at(26.2, () => { s.flash(0.5); s.confetti(120); });
  },
};

// ── RADU BANCIU · „Stand-up · PLAY LEAGUE la control" ──
// Piesa (31,8 s, beat constant ~94 BPM): pauze scurte la 8,0 și 28,3–29,9 · final ~31.
// Stand-up la Comedy Club: ia la mișto grupul, replică cu replică. Cadre largi (tot corpul) și prim-planuri
// (pozele tăiate la coapse), ca la TV. Fără efecte sonore.
const BC_WIDE = [0, 0.85], BC_CLOSE = [-0.08, 1.7];
const banciu = {
  act: "Stand-up · PLAY LEAGUE la control",
  dur: 31.8, bpm: 94, bubbleTop: true,
  theme: {
    bg: "radial-gradient(ellipse at 50% 30%, #2a0d0d 0%, #120606 55%, #050202 100%)", laser: "#FF3B3B", smoke: "rgba(230,210,210,A)",
    beam: "rgba(255,170,120,.3)", rim: "rgba(255,170,140,.4)", rimSolid: "#FF5A3C", title: "#FFD9C2", floor: "rgba(20,8,8,.92)",
    spot: "radial-gradient(ellipse at 50% 82%, rgba(255,236,220,.55), rgba(255,236,220,0) 58%)", confetti: ["#FF3B3B", "#2F8FFF", "#ffffff", "#F7D774"],
  },
  troupe(a) {
    return a.comedy ? [{ id: "comedy", poses: [a.comedy], still: true, x: 0.5, b: 0.64, h: 0.16, aspect: "800 / 358", z: 1, noShadow: true }] : [];
  },
  script(at, s, ctx) {
    const L = ctx.lines;
    const shot = (pose, [b, sc]) => { s.place(b, sc, true, 0.5); s.performer({ pose }); };
    const say = (k, t, d) => { if (L[k]) { at(t, () => s.say(L[k])); at(t + d, () => s.say(null)); } };
    // râsul sălii după poantă
    const laugh = (t) => { at(t, () => { s.crowd(1); s.flash(0.25); }); at(t + 1.2, () => s.crowd(0.5)); };
    opening(at, s, ctx, 3.0);
    at(0, () => { s.dark(0.55); s.crowd(0.3); s.spot(0.4); s.dancer("comedy", { dur: 0.01 }); s.smoke(true, 0.6); });
    at(2.4, () => s.title(false));
    at(2.6, () => { s.place(...BC_WIDE, true, 0.5); s.performer({ enter: "fade", pose: "acru", mode: "fixed", flip: 1 }); s.spot(1); s.dark(0.4); s.beams(true); });
    say(0, 3.1, 2.8); laugh(5.4);
    at(6.0, () => shot("arata", BC_CLOSE));
    say(1, 6.1, 3.2); laugh(8.9);
    at(8.9, () => shot("rade", BC_CLOSE));
    at(9.4, () => shot("acru", BC_WIDE));
    say(2, 9.5, 3.4); laugh(12.5);
    at(12.9, () => shot("ridica", BC_CLOSE));
    say(3, 13.0, 3.4); laugh(16.0);
    at(16.4, () => shot("arata", BC_CLOSE));
    say(4, 16.5, 2.9); laugh(19.1);
    at(19.4, () => shot("rade", BC_CLOSE));
    say(5, 19.5, 3.2); laugh(22.3);
    at(22.7, () => shot("acru", BC_WIDE));
    say(6, 22.8, 2.6); laugh(25.0);
    at(25.4, () => shot("ridica", BC_CLOSE));
    say(7, 25.5, 2.7);
    at(28.3, () => { shot("acru", BC_WIDE); s.dark(0.6); });
    say(8, 28.3, 1.9);
    // 30,2: MIC DROP
    at(30.2, () => { s.performer({ pose: "micdrop" }); s.big("MIC DROP."); s.flash(1); s.shake(0.4); s.crowd(1); s.dark(0.3); s.confetti(160); s.lasers(true, { n: 7, mode: "fan" }); });
    at(30.6, () => s.shake(0));
  },
};

// Numărul de rezervă (până îi fac coregrafia proprie): lumini, confetti, replici, aplauze.
function generic(act, team) {
  const grinch = team === "grinch";
  return {
    act, bpm: 100,
    theme: {
      bg: grinch ? "radial-gradient(ellipse at 50% 30%, #122016 0%, #050806 70%)" : "radial-gradient(ellipse at 50% 30%, #2a0c10 0%, #080406 70%)",
      laser: grinch ? "#7BD957" : "#FF5A5F", smoke: "rgba(220,220,230,A)", beam: grinch ? "rgba(140,255,150,.35)" : "rgba(255,170,150,.38)",
      rim: "rgba(255,255,255,.25)", rimSolid: "#fff", title: grinch ? "#B9F5A0" : "#FBE3A0", confetti: grinch ? ["#7BD957", "#fff", "#2F9E3A"] : ["#FF5A5F", "#fff", "#F7D774"],
    },
    script(at, s, ctx) {
      opening(at, s, ctx);
      at(0, () => { s.dark(0.7); s.crowd(0.2); s.smoke(true, 1); });
      at(4.4, () => { s.flash(0.8); s.performer({ enter: "fade", pose: "neutru", mode: "beat" }); s.beams(true); s.spot(0.9); s.screens(true); s.dark(0.45); s.crowd(0.6); });
      sayLines(at, s, ctx);
      at(25.6, () => s.performer({ mode: "fixed", pose: "victorie" }));
      at(26.2, () => { s.confetti(180); s.applause(true); s.crowd(1); s.fireworks(3); });
    },
  };
}

const CHOREO = { cheloo, "mos-craciun": mosCraciun, rudolf, kevin, marv, harry, grinch, buddy, olaf, hrusca, "bad-santa": duoBadSanta, marcus: duoMarcus, fuego, craciunita, scrooge, banciu };
export function choreoFor(character, num, team) { return CHOREO[character] || generic(num?.act || "Număr surpriză", team); }
