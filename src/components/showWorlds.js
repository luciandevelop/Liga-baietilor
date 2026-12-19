// ══════════════════════════════════════════════════════════════════
// 🌍 LUMILE numerelor artistice: scene mai late decât ecranul, prin care camera se plimbă.
// Totul e calculat din timpul piesei (fără fizică acumulată), deci e același la fiecare redare.
// Coordonate: x și y în unități de înălțimea ecranului (H); podeaua scenei e la y = 0.80.
// ══════════════════════════════════════════════════════════════════
const TAU = Math.PI * 2;
const FLOOR = 0.8;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, p) => a + (b - a) * p;
const easeIn = (p) => p * p;
const easeOut = (p) => 1 - (1 - p) * (1 - p);
const easeIO = (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
const prog = (t, t0, d) => clamp((t - t0) / d, 0, 1);
const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// ── desenele obiectelor (folosite până vin pozele lui Lu) ──
function drawDomino(g, w, h, idx, img) {
  if (img && img.complete && img.naturalWidth) { g.drawImage(img, -w, -h, w, h); return; }
  const r = Math.min(w, h) * 0.14, th = w * 0.22;
  g.fillStyle = "#b9b3a6"; g.beginPath(); g.roundRect(-w + th, -h - th * 0.6, w, h, r); g.fill();               // grosimea
  const gr = g.createLinearGradient(-w, -h, 0, 0); gr.addColorStop(0, "#fffdf6"); gr.addColorStop(1, "#e3ddcf");
  g.fillStyle = gr; g.beginPath(); g.roundRect(-w, -h, w, h, r); g.fill();
  g.strokeStyle = "rgba(0,0,0,.25)"; g.lineWidth = Math.max(1, w * 0.04); g.stroke();
  g.fillStyle = "#1d1d1d"; g.fillRect(-w * 0.85, -h * 0.505, w * 0.7, Math.max(1, h * 0.018));
  const pip = (cx, cy) => { g.beginPath(); g.arc(-w + cx * w, -h + cy * h, w * 0.085, 0, TAU); g.fill(); };
  const a = 1 + Math.floor(hash(idx) * 6), b = 1 + Math.floor(hash(idx + 9) * 6);
  const P = { 1: [[0.5, 0.25]], 2: [[0.3, 0.12], [0.7, 0.38]], 3: [[0.3, 0.12], [0.5, 0.25], [0.7, 0.38]], 4: [[0.3, 0.12], [0.7, 0.12], [0.3, 0.38], [0.7, 0.38]], 5: [[0.3, 0.12], [0.7, 0.12], [0.5, 0.25], [0.3, 0.38], [0.7, 0.38]], 6: [[0.3, 0.1], [0.7, 0.1], [0.3, 0.25], [0.7, 0.25], [0.3, 0.4], [0.7, 0.4]] };
  P[a].forEach(([x, y]) => pip(x, y)); P[b].forEach(([x, y]) => pip(x, y + 0.5));
}
function drawCar(g, L, img, spin) {
  if (img && img.complete && img.naturalWidth) { const h = L * img.naturalHeight / img.naturalWidth; g.drawImage(img, -L / 2, -h, L, h); return; }
  const H = L * 0.42;
  const b = g.createLinearGradient(0, -H, 0, 0); b.addColorStop(0, "#ff4b4b"); b.addColorStop(1, "#a40f14");
  g.fillStyle = b; g.beginPath(); g.roundRect(-L / 2, -H * 0.62, L, H * 0.42, H * 0.12); g.fill();
  g.beginPath(); g.moveTo(-L * 0.25, -H * 0.6); g.quadraticCurveTo(-L * 0.18, -H, 0, -H); g.lineTo(L * 0.12, -H); g.quadraticCurveTo(L * 0.25, -H * 0.95, L * 0.3, -H * 0.6); g.fill();
  g.fillStyle = "rgba(180,220,255,.85)"; g.beginPath(); g.moveTo(-L * 0.17, -H * 0.64); g.quadraticCurveTo(-L * 0.12, -H * 0.9, 0, -H * 0.9); g.lineTo(0, -H * 0.64); g.fill();
  g.beginPath(); g.moveTo(L * 0.04, -H * 0.64); g.lineTo(L * 0.04, -H * 0.9); g.lineTo(L * 0.12, -H * 0.9); g.quadraticCurveTo(L * 0.2, -H * 0.85, L * 0.24, -H * 0.64); g.fill();
  [-L * 0.28, L * 0.28].forEach((x) => { g.save(); g.translate(x, -H * 0.2); g.rotate(spin); g.fillStyle = "#151515"; g.beginPath(); g.arc(0, 0, H * 0.22, 0, TAU); g.fill(); g.fillStyle = "#c9c9c9"; g.beginPath(); g.arc(0, 0, H * 0.1, 0, TAU); g.fill(); g.fillStyle = "#151515"; g.fillRect(-H * 0.02, -H * 0.1, H * 0.04, H * 0.2); g.restore(); });
}
function drawBall(g, r, img) {
  if (img && img.complete && img.naturalWidth) { g.drawImage(img, -r, -r, 2 * r, 2 * r); return; }
  const gr = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r); gr.addColorStop(0, "#6b6f80"); gr.addColorStop(0.45, "#1b1c25"); gr.addColorStop(1, "#050507");
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
  g.fillStyle = "#000"; [[-0.2, -0.35], [0.08, -0.42], [-0.05, -0.12]].forEach(([x, y]) => { g.beginPath(); g.arc(x * r, y * r, r * 0.09, 0, TAU); g.fill(); });
}
function drawBell(g, s, img, glow) {
  if (glow > 0) { const gg = g.createRadialGradient(0, s * 0.5, 0, 0, s * 0.5, s * 1.6); gg.addColorStop(0, `rgba(255,220,120,${0.6 * glow})`); gg.addColorStop(1, "rgba(255,220,120,0)"); g.fillStyle = gg; g.beginPath(); g.arc(0, s * 0.5, s * 1.6, 0, TAU); g.fill(); }
  if (img && img.complete && img.naturalWidth) { const w = s * 1.2, h = w * img.naturalHeight / img.naturalWidth; g.drawImage(img, -w / 2, 0, w, h); return; }
  const gr = g.createLinearGradient(-s * 0.6, 0, s * 0.6, 0); gr.addColorStop(0, "#7a5512"); gr.addColorStop(0.35, "#ffe08a"); gr.addColorStop(0.6, "#d6a23a"); gr.addColorStop(1, "#6b4a10");
  g.fillStyle = gr; g.beginPath(); g.moveTo(-s * 0.18, 0); g.quadraticCurveTo(-s * 0.32, s * 0.05, -s * 0.34, s * 0.4); g.quadraticCurveTo(-s * 0.4, s * 0.75, -s * 0.6, s * 0.85); g.lineTo(s * 0.6, s * 0.85); g.quadraticCurveTo(s * 0.4, s * 0.75, s * 0.34, s * 0.4); g.quadraticCurveTo(s * 0.32, s * 0.05, s * 0.18, 0); g.closePath(); g.fill();
  g.fillStyle = "#5a3e0c"; g.beginPath(); g.ellipse(0, s * 0.85, s * 0.6, s * 0.08, 0, 0, TAU); g.fill();
  g.fillStyle = "#3a2a08"; g.beginPath(); g.arc(0, s * 0.92, s * 0.09, 0, TAU); g.fill();
}
function drawIron(g, s, img) {
  if (img && img.complete && img.naturalWidth) { const w = s * 1.3, h = w * img.naturalHeight / img.naturalWidth; g.drawImage(img, -w / 2, -h / 2, w, h); return; }
  const gr = g.createLinearGradient(0, -s * 0.3, 0, s * 0.3); gr.addColorStop(0, "#d9dde4"); gr.addColorStop(1, "#5c626d");
  g.fillStyle = "#2a2d33"; g.beginPath(); g.moveTo(-s * 0.6, s * 0.25); g.lineTo(s * 0.6, s * 0.25); g.lineTo(s * 0.45, s * 0.05); g.quadraticCurveTo(-s * 0.3, -s * 0.05, -s * 0.6, s * 0.25); g.fill();
  g.fillStyle = gr; g.beginPath(); g.moveTo(-s * 0.55, s * 0.2); g.lineTo(s * 0.55, s * 0.2); g.lineTo(s * 0.4, s * 0.04); g.quadraticCurveTo(-s * 0.3, -s * 0.02, -s * 0.55, s * 0.2); g.fill();
  g.strokeStyle = "#1c1e22"; g.lineWidth = s * 0.12; g.lineCap = "round"; g.beginPath(); g.moveTo(-s * 0.25, s * 0.02); g.quadraticCurveTo(-s * 0.1, -s * 0.38, s * 0.25, -s * 0.3); g.lineTo(s * 0.3, s * 0.0); g.stroke();
}
function drawBucket(g, s, img) {
  if (img && img.complete && img.naturalWidth) { const w = s * 1.1, h = w * img.naturalHeight / img.naturalWidth; g.drawImage(img, -w / 2, -h, w, h); return; }
  const gr = g.createLinearGradient(-s * 0.4, 0, s * 0.4, 0); gr.addColorStop(0, "#5f6670"); gr.addColorStop(0.4, "#dfe3ea"); gr.addColorStop(1, "#555b64");
  g.fillStyle = gr; g.beginPath(); g.moveTo(-s * 0.4, -s); g.lineTo(s * 0.4, -s); g.lineTo(s * 0.32, 0); g.lineTo(-s * 0.32, 0); g.closePath(); g.fill();
  g.fillStyle = "#2c63d8"; g.beginPath(); g.ellipse(0, -s, s * 0.4, s * 0.08, 0, 0, TAU); g.fill();
  g.strokeStyle = "#3b4048"; g.lineWidth = s * 0.04; g.beginPath(); g.arc(0, -s, s * 0.42, Math.PI, 0); g.stroke();
}
function drawRocket(g, s, k) {
  const cols = ["#e3262e", "#2d63d8", "#1f8f4e", "#f2c14e", "#b03ad8"];
  g.fillStyle = "#f4f4f4"; g.beginPath(); g.roundRect(-s * 0.12, -s, s * 0.24, s * 0.8, s * 0.05); g.fill();
  g.fillStyle = cols[k % 5]; g.fillRect(-s * 0.12, -s * 0.72, s * 0.24, s * 0.12); g.fillRect(-s * 0.12, -s * 0.42, s * 0.24, s * 0.12);
  g.beginPath(); g.moveTo(-s * 0.12, -s); g.lineTo(0, -s * 1.25); g.lineTo(s * 0.12, -s); g.fill();
  g.beginPath(); g.moveTo(-s * 0.12, -s * 0.32); g.lineTo(-s * 0.26, -s * 0.12); g.lineTo(-s * 0.12, -s * 0.2); g.fill();
  g.beginPath(); g.moveTo(s * 0.12, -s * 0.32); g.lineTo(s * 0.26, -s * 0.12); g.lineTo(s * 0.12, -s * 0.2); g.fill();
}
function spark(g, x, y, r, t) {
  const gg = g.createRadialGradient(x, y, 0, x, y, r * 3); gg.addColorStop(0, "rgba(255,255,220,1)"); gg.addColorStop(0.3, "rgba(255,200,80,.8)"); gg.addColorStop(1, "rgba(255,120,0,0)");
  g.fillStyle = gg; g.beginPath(); g.arc(x, y, r * 3, 0, TAU); g.fill();
  g.strokeStyle = "rgba(255,230,140,.9)"; g.lineWidth = 1.5;
  for (let k = 0; k < 8; k++) { const a = hash(k + Math.floor(t * 30)) * TAU, l = r * (2 + hash(k * 3 + Math.floor(t * 30)) * 4); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
}

// ══════════════════════════════════════════════════════════════════
// 👦 KEVIN · „Reacția în lanț" — mașinăria de Revelion.
// M = momentele din piesă: press (detonatorul), growth (începe refrenul → domino-urile tot mai mari),
// giantLand (domino-ul uriaș cade), stall (ultimul domino se blochează), drop (Kevin îl împinge → finalul).
// ══════════════════════════════════════════════════════════════════
export function kevinMachine(M) {
  const S = {};
  S.press = M.press; S.sparkEnd = M.press + 0.85;
  // Rândul 1: 14 domino-uri pe podea, tot mai repede.
  const R1 = { x0: 0.45, step: 0.034, n: 14, h: 0.07 };
  S.row1 = []; { let t = S.sparkEnd; for (let i = 0; i < R1.n; i++) { S.row1.push(t); t += (M.carHit - S.sparkEnd - 0.2) / R1.n; } }
  S.carHit = M.carHit;                                   // ultimul domino lovește mașinuța
  S.carLand = M.carLand; S.ballGo = S.carLand + 0.08; S.bellHit = M.bellHit; S.ironGo = S.bellHit + 0.15; S.ironHit = M.ironHit;
  S.bucketLand = M.growth;                               // găleata cade pe primul domino mic
  // Rândul care crește: 8 domino-uri, fiecare de ~1,46 ori mai mare.
  const G = []; { let x = 1.97, h = 0.07; for (let i = 0; i < 8; i++) { G.push({ x, h, w: h * 0.42 }); x += h * 0.62; h *= 1.46; } }
  // Fiecare începe să cadă când îl atinge cel dinainte (la ~75% din căderea lui); totul încape între growth și giantLand.
  const durBase = G.map((d) => 0.6 + d.h);
  const span = durBase.slice(0, 7).reduce((a, b) => a + b * 0.75, 0) + durBase[7];
  const f = (M.giantLand - M.growth) / span;
  S.gdur = durBase.map((d) => d * f);
  S.growth = []; { let t = M.growth; for (let i = 0; i < 8; i++) { S.growth.push(t); t += S.gdur[i] * 0.75; } }
  S.giantLand = M.giantLand;
  const R3 = { x0: G[7].x + G[7].w + G[7].h + 0.05, step: 0.034, n: 5, h: 0.07 };
  S.row3 = M.row3Times; S.stall = M.stall; S.drop = M.drop; S.launch = M.drop + 0.35;
  const FUSE0 = R3.x0 + R3.n * R3.step + 0.16, RACK = FUSE0 + 0.16;
  const KEVIN_POKE_X = R3.x0 + (R3.n - 1) * R3.step + 0.05;

  const width = RACK + 0.5;
  const pos = {
    kevin: 0.16, wire: [0.25, 0.42], ramp: [0.99, 1.11], seesaw: { x: 1.31, y: 0.77, L: 0.1 }, gallows: 1.46, bell: 1.54, iron: { x: 1.64, y: 0.2, L: 0.2 },
    pedestal: { x: 1.82, top: 0.37 }, poke: KEVIN_POKE_X, rack: RACK, fuse: FUSE0, G, R3,
  };

  // Unde se uită camera (x) și cât de departe (z < 1 = mai larg).
  function camera(t) {
    if (t < S.press + 0.2) return { x: 0.2, z: 1 };
    if (t < S.sparkEnd) return { x: lerp(0.2, 0.5, prog(t, S.press, S.sparkEnd - S.press)), z: 1 };
    if (t < S.carHit) { const k = S.row1.findIndex((tt) => tt > t); const i = k < 0 ? R1.n - 1 : Math.max(0, k - 1); return { x: R1.x0 + i * R1.step + 0.06, z: 1 }; }
    if (t < S.carLand) return { x: lerp(0.95, 1.22, prog(t, S.carHit, S.carLand - S.carHit)), z: 1 };
    if (t < S.bellHit) return { x: 1.36, z: 0.92 };
    if (t < S.bucketLand) return { x: 1.62, z: 0.9 };
    if (t < S.giantLand) {
      const k = S.growth.findIndex((tt) => tt > t); const i = k < 0 ? 7 : Math.max(0, k - 1); const d = G[i];
      return { x: d.x + d.h * 0.55, z: clamp(0.62 / (d.h + 0.12), 0.42, 0.95) };
    }
    if (t < S.stall) return { x: lerp(G[7].x + G[7].h * 0.6, R3.x0 + 0.1, prog(t, S.giantLand, 1.2)), z: lerp(0.5, 1, easeIO(prog(t, S.giantLand + 0.2, 1.4))) };
    return { x: KEVIN_POKE_X + 0.06, z: 1, snap: t > S.drop && t < S.drop + 0.4 };
  }

  function draw(g, W, H, t, cam, z, img) {
    const U = H * z, fy = FLOOR * H;
    const X = (wx) => (wx - cam) * U, Y = (wy) => fy - (FLOOR - wy) * U;
    // fundal: coloane de lumină aurii, în parallax, ca să se simtă mișcarea camerei
    for (let i = 0; i < 26; i++) {
      const wx = i * 0.3, px = (wx - cam * 0.5) * U * 0.9; if (px < -60 || px > W + 60) continue;
      const gr = g.createLinearGradient(px, 0, px, fy); gr.addColorStop(0, "rgba(255,210,120,0)"); gr.addColorStop(0.5, "rgba(255,210,120,.10)"); gr.addColorStop(1, "rgba(255,210,120,.02)");
      g.fillStyle = gr; g.fillRect(px - 10, 0, 20, fy);
      g.fillStyle = "rgba(255,225,150,.7)"; g.beginPath(); g.arc(px, fy * 0.18, 3, 0, TAU); g.fill();
    }
    // podeaua lucioasă
    const fl = g.createLinearGradient(0, fy, 0, H); fl.addColorStop(0, "rgba(255,220,160,.22)"); fl.addColorStop(0.02, "rgba(60,40,70,.55)"); fl.addColorStop(1, "rgba(10,6,16,.9)");
    g.fillStyle = fl; g.fillRect(0, fy, W, H - fy);
    g.fillStyle = "rgba(255,230,170,.5)"; g.fillRect(0, fy - 1, W, 2);

    // firul detonatorului + scânteia
    g.strokeStyle = "#141414"; g.lineWidth = Math.max(2, U * 0.006); g.beginPath(); g.moveTo(X(pos.wire[0]), Y(0.795)); g.quadraticCurveTo(X((pos.wire[0] + pos.wire[1]) / 2), Y(0.805), X(pos.wire[1]), Y(0.795)); g.stroke();
    if (t > S.press && t < S.sparkEnd) { const p = prog(t, S.press, S.sparkEnd - S.press); spark(g, X(lerp(pos.wire[0], pos.wire[1], p)), Y(0.797), U * 0.008, t); }

    // rândul 1
    for (let i = 0; i < R1.n; i++) {
      const p = prog(t, S.row1[i], 0.22), a = (i === R1.n - 1 ? 1.45 : 1.15) * easeIn(p);
      g.save(); g.translate(X(R1.x0 + i * R1.step + R1.h * 0.4), Y(FLOOR)); g.rotate(a); drawDomino(g, R1.h * 0.4 * U, R1.h * U, i, img.domino); g.restore();
    }

    // rampa
    g.fillStyle = "#8a5a2b"; g.beginPath(); g.moveTo(X(pos.ramp[0]), Y(FLOOR)); g.lineTo(X(pos.ramp[1]), Y(0.74)); g.lineTo(X(pos.ramp[1]), Y(FLOOR)); g.closePath(); g.fill();
    g.fillStyle = "#b27a3e"; g.beginPath(); g.moveTo(X(pos.ramp[0]), Y(FLOOR)); g.lineTo(X(pos.ramp[1]), Y(0.74)); g.lineTo(X(pos.ramp[1]), Y(0.748)); g.lineTo(X(pos.ramp[0] + 0.012), Y(FLOOR)); g.closePath(); g.fill();

    // balansoarul
    const ss = pos.seesaw; const flip = easeOut(prog(t, S.carLand, 0.16)); const ang = lerp(0.3, -0.3, flip);
    g.fillStyle = "#6b4a22"; g.beginPath(); g.moveTo(X(ss.x - 0.03), Y(FLOOR)); g.lineTo(X(ss.x), Y(ss.y)); g.lineTo(X(ss.x + 0.03), Y(FLOOR)); g.closePath(); g.fill();
    g.save(); g.translate(X(ss.x), Y(ss.y)); g.rotate(-ang); g.fillStyle = "#c08a4a"; g.fillRect(-ss.L * U, -U * 0.008, ss.L * 2 * U, U * 0.014); g.restore();
    const endY = (side) => ss.y - Math.sin(ang) * ss.L * side * -1;               // side: -1 stânga, +1 dreapta

    // mașinuța: rulează, urcă rampa, sare, aterizează pe balansoar
    const CL = 0.085;
    { let cx = 0.95, cy = FLOOR, rot = 0;
      if (t >= S.carHit) {
        const pr = prog(t, S.carHit, 0.85);
        if (t < S.carHit + 0.85) { const d = easeIn(pr); cx = lerp(0.95, pos.ramp[1], d); if (cx > pos.ramp[0]) { const q = (cx - pos.ramp[0]) / (pos.ramp[1] - pos.ramp[0]); cy = lerp(FLOOR, 0.74, q); rot = -0.45; } }
        else { const pj = prog(t, S.carHit + 0.85, S.carLand - S.carHit - 0.85); cx = lerp(pos.ramp[1], ss.x - ss.L * 0.75, pj); cy = lerp(0.74, endY(-1) - 0.004, pj) - Math.sin(pj * Math.PI) * 0.13; rot = lerp(-0.45, 0.3, pj); if (t >= S.carLand) { cx = ss.x - ss.L * 0.75; cy = ss.y + Math.sin(ang) * ss.L * 0.75; rot = ang; } }
      }
      g.save(); g.translate(X(cx), Y(cy)); g.rotate(rot); drawCar(g, CL * U, img.car, t > S.carHit ? (t - S.carHit) * 25 : 0); g.restore();
    }

    // spânzurătoarea pentru clopot și fier
    g.fillStyle = "#5a3d1c"; g.fillRect(X(pos.gallows) - U * 0.008, Y(0.2), U * 0.016, (FLOOR - 0.2) * U); g.fillRect(X(pos.gallows), Y(0.2) - U * 0.006, (0.3) * U, U * 0.014);
    // clopotul
    const bellA = t > S.bellHit ? Math.exp(-(t - S.bellHit) * 1.6) * Math.sin((t - S.bellHit) * 9) * 0.45 : 0;
    g.strokeStyle = "#2a1a08"; g.lineWidth = 2;
    g.save(); g.translate(X(pos.bell), Y(0.2)); g.rotate(-bellA); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 0.06 * U); g.stroke(); g.translate(0, 0.06 * U); drawBell(g, 0.1 * U, img.bell, t > S.bellHit ? Math.exp(-(t - S.bellHit) * 2) : 0); g.restore();

    // bila de bowling: sare de pe balansoar în clopot, apoi cade
    { const r = 0.028; let bx = ss.x + ss.L * 0.8, by = endY(1) - r - 0.006;
      if (t < S.carLand) by = ss.y - Math.sin(0.3) * ss.L * 0.8 * -1 - r;
      if (t >= S.ballGo && t < S.bellHit) { const p = prog(t, S.ballGo, S.bellHit - S.ballGo); bx = lerp(ss.x + ss.L * 0.8, pos.bell - 0.05, p); by = lerp(ss.y - 0.04, 0.36, p) - Math.sin(p * Math.PI) * 0.22; }
      if (t >= S.bellHit) { const p = prog(t, S.bellHit, 0.6); bx = lerp(pos.bell - 0.05, pos.bell - 0.1, p); by = lerp(0.36, FLOOR - r, easeIn(p)); }
      g.save(); g.translate(X(bx), Y(by)); g.rotate(t * 3); drawBall(g, r * U, img.ball); g.restore(); }

    // fierul de călcat: pendul, lovit de clopot, lovește găleata
    { const ir = pos.iron; let a = 0;
      if (t > S.ironGo) a = t < S.ironHit ? easeIn(prog(t, S.ironGo, S.ironHit - S.ironGo)) * 0.95 : 0.95 - Math.min(0.5, (t - S.ironHit) * 1.2) + Math.sin((t - S.ironHit) * 6) * 0.05 * Math.exp(-(t - S.ironHit));
      const ix = ir.x + Math.sin(a) * ir.L, iy = ir.y + Math.cos(a) * ir.L;
      g.strokeStyle = "#cfc6ad"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X(ir.x), Y(ir.y)); g.lineTo(X(ix), Y(iy)); g.stroke();
      g.save(); g.translate(X(ix), Y(iy) + 0.02 * U); g.rotate(-a * 0.6); drawIron(g, 0.06 * U, img.iron); g.restore(); }

    // piedestalul și găleata (se răstoarnă cu confetti și cade pe primul domino)
    { const pd = pos.pedestal;
      const pg = g.createLinearGradient(X(pd.x - 0.035), 0, X(pd.x + 0.035), 0); pg.addColorStop(0, "#d8d2c4"); pg.addColorStop(0.5, "#fffaf0"); pg.addColorStop(1, "#bdb6a6");
      g.fillStyle = pg; g.fillRect(X(pd.x - 0.03), Y(pd.top), 0.06 * U, (FLOOR - pd.top) * U); g.fillStyle = "#C99A2E"; g.fillRect(X(pd.x - 0.04), Y(pd.top) - 3, 0.08 * U, 6);
      let bx = pd.x, by = pd.top, rot = 0;
      if (t > S.ironHit) { const p = prog(t, S.ironHit, S.bucketLand - S.ironHit); rot = easeOut(Math.min(1, p * 1.6)) * 1.9; bx = lerp(pd.x, G[0].x - 0.05, p); by = lerp(pd.top, FLOOR - 0.01, easeIn(p)); }
      g.save(); g.translate(X(bx), Y(by)); g.rotate(rot); drawBucket(g, 0.07 * U, img.bucket); g.restore();
      // confetti din găleată (determinist)
      if (t > S.ironHit + 0.05) for (let i = 0; i < 90; i++) {
        const ts = S.ironHit + 0.05 + i * 0.012; if (t < ts) break; const dt = t - ts; const px0 = lerp(pd.x, G[0].x, Math.min(1, (ts - S.ironHit) / (S.bucketLand - S.ironHit))) + 0.03;
        const x = px0 + (hash(i) - 0.3) * 0.25 * dt, y = pd.top - 0.05 + 0.4 * dt * dt + (hash(i + 3) - 0.6) * 0.15 * dt; if (y > FLOOR) continue;
        g.fillStyle = ["#F7D774", "#E3262E", "#ffffff", "#2D63D8", "#1F8F4E"][i % 5]; g.save(); g.translate(X(x), Y(y)); g.rotate(dt * 8 + i); g.fillRect(-3, -1.5, 6, 3); g.restore();
      }
    }

    // domino-urile care cresc
    G.forEach((d, i) => {
      const t0 = S.growth[i], dur = S.gdur[i], maxA = i === 7 ? Math.PI / 2 : 1.12;
      const p = prog(t, t0, dur), a = maxA * easeIn(p);
      g.save(); g.translate(X(d.x + d.w), Y(FLOOR)); g.rotate(a); drawDomino(g, d.w * U, d.h * U, 40 + i, img.domino); g.restore();
    });
    // praf când cade uriașul
    if (t > S.giantLand && t < S.giantLand + 1.2) {
      const p = prog(t, S.giantLand, 1.2);
      for (let i = 0; i < 26; i++) { const x = G[7].x + G[7].h * hash(i), y = FLOOR - 0.01 - p * 0.12 * hash(i + 7); g.fillStyle = `rgba(230,215,190,${0.35 * (1 - p)})`; g.beginPath(); g.arc(X(x), Y(y), (0.02 + p * 0.06 * hash(i + 2)) * U, 0, TAU); g.fill(); }
    }
    // rândul 3 (ultimul se blochează și se clatină până îl împinge Kevin)
    for (let i = 0; i < R3.n; i++) {
      const x = R3.x0 + i * R3.step + R3.h * 0.4; let a;
      if (i < R3.n - 1) a = 1.15 * easeIn(prog(t, S.row3[i], 0.22));
      else if (t < S.drop) a = t > S.stall ? Math.sin((t - S.stall) * 14) * 0.12 * Math.exp(-(t - S.stall) * 1.5) + 0.05 : 0;
      else a = 1.45 * easeIn(prog(t, S.drop, 0.2));
      g.save(); g.translate(X(x), Y(FLOOR)); g.rotate(a); drawDomino(g, R3.h * 0.4 * U, R3.h * U, 80 + i, img.domino); g.restore();
    }
    // după împingere: domino-urile lui Kevin (căzute) până la fitil
    if (t >= S.drop) for (let i = 0; i < 4; i++) { const x = KEVIN_POKE_X + 0.02 + i * R3.step + R3.h * 0.4; g.save(); g.translate(X(x), Y(FLOOR)); g.rotate(1.15 * easeIn(prog(t, S.drop + 0.05 + i * 0.05, 0.12))); drawDomino(g, R3.h * 0.4 * U, R3.h * U, 90 + i, img.domino); g.restore(); }
    // fitilul + rachetele
    g.strokeStyle = "#3a2a18"; g.lineWidth = 2; g.beginPath(); g.moveTo(X(pos.fuse), Y(0.795)); g.lineTo(X(pos.rack), Y(0.79)); g.stroke();
    if (t > S.drop + 0.2 && t < S.launch) spark(g, X(lerp(pos.fuse, pos.rack, prog(t, S.drop + 0.2, S.launch - S.drop - 0.2))), Y(0.793), U * 0.008, t);
    g.fillStyle = "#3b3b44"; g.fillRect(X(pos.rack) - 4, Y(0.79), 0.26 * U, 0.012 * U);
    for (let k = 0; k < 6; k++) {
      const lt = S.launch + k * 0.09, up = t > lt ? Math.pow(t - lt, 2) * 3.2 : 0; if (up > 1.4) continue;
      const rx = pos.rack + 0.02 + k * 0.045, ry = 0.79 - up;
      if (t > lt) { const fg = g.createLinearGradient(0, Y(ry), 0, Y(ry + 0.12)); fg.addColorStop(0, "rgba(255,230,150,.95)"); fg.addColorStop(1, "rgba(255,90,0,0)"); g.fillStyle = fg; g.fillRect(X(rx) - 3, Y(ry), 6, 0.12 * U); }
      g.save(); g.translate(X(rx), Y(ry)); drawRocket(g, 0.07 * U, k); g.restore();
    }
  }

  return { width, camera, draw, S, pos, R1, G, R3 };
}

// ── tun, plasă, stea (desenate până vin pozele lui Lu) ──
function drawCannon(g, U0, ang, recoil, img) {
  const U = U0 * 0.72;
  // roțile și afetul
  g.save(); g.translate(-recoil * U * 0.03, 0);
  g.fillStyle = "#5a1414"; g.beginPath(); g.moveTo(-0.14 * U, 0); g.lineTo(0.12 * U, 0); g.lineTo(0.05 * U, -0.1 * U); g.lineTo(-0.1 * U, -0.1 * U); g.closePath(); g.fill();
  g.strokeStyle = "#C99A2E"; g.lineWidth = 3; g.stroke();
  // țeava
  g.save(); g.translate(0, -0.1 * U); g.rotate(-ang);
  if (img && img.complete && img.naturalWidth) { const w = 0.36 * U, h = w * img.naturalHeight / img.naturalWidth; g.drawImage(img, -w * 0.25, -h / 2, w, h); }
  else {
    const L = 0.36 * U, r0 = 0.06 * U, r1 = 0.045 * U;
    const gr = g.createLinearGradient(0, -r0, 0, r0); gr.addColorStop(0, "#fff1b8"); gr.addColorStop(0.35, "#e0ae45"); gr.addColorStop(0.7, "#9a6a1c"); gr.addColorStop(1, "#5a3a0c");
    g.fillStyle = gr; g.beginPath(); g.moveTo(-0.08 * U, -r0); g.lineTo(L, -r1); g.lineTo(L, r1); g.lineTo(-0.08 * U, r0); g.closePath(); g.fill();
    g.beginPath(); g.arc(-0.08 * U, 0, r0, Math.PI / 2, Math.PI * 1.5); g.fill();
    g.fillStyle = "#C21F2E"; [0.06, 0.18, 0.3].forEach((p) => g.fillRect(p * U, -r0 * 1.02, 0.025 * U, r0 * 2.04));
    g.fillStyle = "#fff"; g.font = `700 ${0.028 * U}px PNOswald, Oswald, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("MARV", 0.24 * U, 0);
    g.fillStyle = "#1b1206"; g.beginPath(); g.ellipse(L, 0, 0.012 * U, r1 * 0.95, 0, 0, TAU); g.fill();
  }
  g.restore();
  [-0.09, 0.07].forEach((x) => { g.save(); g.translate(x * U, -0.01 * U); g.fillStyle = "#3a2008"; g.beginPath(); g.arc(0, 0, 0.055 * U, 0, TAU); g.fill(); g.strokeStyle = "#C99A2E"; g.lineWidth = 3; g.stroke(); for (let k = 0; k < 6; k++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0.05 * U, 0); g.stroke(); } g.restore(); });
  g.restore();
}
function drawNet(g, U, sag) {
  const w = 0.32 * U, h = 0.2 * U;
  g.strokeStyle = "#c9c9d6"; g.lineWidth = 4; g.beginPath(); g.moveTo(-w / 2, 0); g.lineTo(-w / 2, -h); g.moveTo(w / 2, 0); g.lineTo(w / 2, -h); g.stroke();
  g.strokeStyle = "rgba(240,240,255,.7)"; g.lineWidth = 1;
  for (let i = 0; i <= 12; i++) { const x = -w / 2 + (w * i) / 12, y = -h + Math.sin((i / 12) * Math.PI) * (0.03 + sag) * U; g.beginPath(); g.moveTo(x, -h); g.lineTo(x, y + 0.02 * U); g.stroke(); }
  g.beginPath(); for (let i = 0; i <= 12; i++) { const x = -w / 2 + (w * i) / 12, y = -h + Math.sin((i / 12) * Math.PI) * (0.03 + sag) * U; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
  g.fillStyle = "#C21F2E"; g.fillRect(-w / 2 - 6, -h - 4, 12, 8); g.fillRect(w / 2 - 6, -h - 4, 12, 8);
}
function drawStar(g, r, img) {
  if (img && img.complete && img.naturalWidth) { g.drawImage(img, -r, -r, 2 * r, 2 * r); return; }
  const gr = g.createRadialGradient(-r * 0.2, -r * 0.3, r * 0.1, 0, 0, r); gr.addColorStop(0, "#fff6c8"); gr.addColorStop(0.5, "#ffd34d"); gr.addColorStop(1, "#b07a12");
  g.fillStyle = gr; g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.45 : r; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fill();
  g.strokeStyle = "#8a5a0c"; g.lineWidth = 2; g.stroke();
}

// ══════════════════════════════════════════════════════════════════
// 🦹 MARV · „Omul-ghiulea" — tunul de circ.
// M: inCannon (intră în tun), count [3,2,1], dud (primul BUM, doar fum), launch (al doilea BUM),
// slowFrom/slowTo (încetinitorul), crash (intră în brad), emerge (iese încâlcit), starHit (îi cade steaua în cap).
// ══════════════════════════════════════════════════════════════════
export function marvCannon(M) {
  // Tunul lui Lu (imagine 490×477): gura țevii la (0,888 · 0,126) din imagine, fitilul în spate la (0,06 · 0,55).
  const CANNON = { x: 0.37, ang: 0.62, h: 0.34, w: 0.34 * 490 / 477 };
  const MUZZLE = { x: CANNON.x + (0.888 - 0.5) * CANNON.w, y: FLOOR - (1 - 0.126) * CANNON.h };
  const FUSE = { x: CANNON.x + (0.06 - 0.5) * CANNON.w, y: FLOOR - (1 - 0.55) * CANNON.h };
  const NET = 1.75, TREE = { x: 2.45, h: 0.78 };
  const LAND = { x: TREE.x - 0.02, y: FLOOR - 0.32 };
  const width = TREE.x + 1.05;
  // traiectoria: parabolă cu încetinitor la mijloc (timpul se „întinde" între slowFrom și slowTo)
  const flightP = (t) => {
    if (t <= M.launch) return 0; if (t >= M.crash) return 1;
    const tot = M.crash - M.launch, a = (M.slowFrom - M.launch) / tot, b = (M.slowTo - M.launch) / tot, u = (t - M.launch) / tot;
    // pe porțiunea [a,b] parcurge doar 18% din drum
    const pa = a * 0.9, pb = pa + 0.18;
    if (u < a) return (u / a) * pa; if (u < b) return pa + ((u - a) / (b - a)) * (pb - pa); return pb + ((u - b) / (1 - b)) * (1 - pb);
  };
  const flightPos = (p) => ({ x: lerp(MUZZLE.x, LAND.x, p), y: lerp(MUZZLE.y, LAND.y, p) - Math.sin(p * Math.PI) * 0.22 });

  function camera(t) {
    if (t < M.launch) return { x: 0.27, z: 1 };
    if (t < M.crash) { const f = flightPos(flightP(t)); return { x: f.x + 0.08, z: 0.92, snap: true }; }
    if (t < M.treeDown) return { x: TREE.x + 0.02, z: 1 };
    return { x: TREE.x + 0.18, z: 0.5 };
  }

  function draw(g, W, H, t, cam, z, img) {
    const U = H * z, fy = FLOOR * H;
    const X = (wx) => (wx - cam) * U, Y = (wy) => fy - (FLOOR - wy) * U;
    // fundal de circ: dungi de cort în parallax + becuri
    for (let i = -2; i < 30; i++) {
      const wx = i * 0.12, px = (wx - cam * 0.45) * U * 0.95; if (px < -80 || px > W + 80) continue;
      g.fillStyle = i % 2 ? "rgba(150,20,35,.32)" : "rgba(240,220,200,.07)"; g.beginPath(); g.moveTo(px, 0); g.lineTo(px + 0.12 * U, 0); g.lineTo(px + 0.16 * U, fy * 0.55); g.lineTo(px + 0.04 * U, fy * 0.55); g.closePath(); g.fill();
      g.fillStyle = `rgba(255,225,150,${0.5 + 0.5 * Math.abs(Math.sin(t * 4 + i))})`; g.beginPath(); g.arc(px, fy * 0.55, 3, 0, TAU); g.fill();
    }
    const fl = g.createLinearGradient(0, fy, 0, H); fl.addColorStop(0, "rgba(255,200,150,.25)"); fl.addColorStop(0.03, "rgba(70,20,30,.6)"); fl.addColorStop(1, "rgba(14,4,8,.92)");
    g.fillStyle = fl; g.fillRect(0, fy, W, H - fy); g.fillStyle = "rgba(255,220,170,.5)"; g.fillRect(0, fy - 1, W, 2);

    // tunul (recul la fiecare BUM, tuse la rateu)
    const rec = (t0) => (t > t0 && t < t0 + 0.6 ? Math.sin(prog(t, t0, 0.6) * Math.PI) : 0);
    const cough = M.coughs.reduce((a, c) => a + (t > c && t < c + 0.3 ? Math.sin(prog(t, c, 0.3) * Math.PI) * 0.4 : 0), 0);
    const shakeA = t > M.dud && t < M.launch ? Math.sin(t * 40) * 0.015 * Math.exp(-(t - M.dud) * 0.8) : 0;
    if (img.cannonFull && img.cannonFull.complete && img.cannonFull.naturalWidth) {
      const r = rec(M.dud) * 0.5 + rec(M.launch) + cough, w = CANNON.w * U, h = CANNON.h * U;
      g.save(); g.translate(X(CANNON.x) - r * 0.03 * U, Y(FLOOR)); g.rotate(-(shakeA + cough * 0.04 + r * 0.03)); g.drawImage(img.cannonFull, -w / 2, -h, w, h); g.restore();
    } else { g.save(); g.translate(X(CANNON.x), Y(FLOOR)); drawCannon(g, U, CANNON.ang + shakeA + cough * 0.05, rec(M.dud) * 0.5 + rec(M.launch) + cough, img.cannon); g.restore(); }
    // fitilul
    if (t > M.count[2] && t < M.dud) { const p = prog(t, M.count[2], M.dud - M.count[2]); spark(g, X(FUSE.x - 0.04 + p * 0.04), Y(FUSE.y + 0.03 - p * 0.03), U * 0.008, t); }
    // fum: la rateu (inele mici), la lansare (nor mare)
    const puff = (t0, n, big) => { if (t < t0 || t > t0 + 2.2) return; const p = prog(t, t0, 2.2);
      for (let i = 0; i < n; i++) { const d = (0.05 + hash(i) * (big ? 0.35 : 0.12)) * easeOut(p), a = -CANNON.ang + (hash(i + 5) - 0.5) * (big ? 1.4 : 0.8);
        const x = MUZZLE.x + Math.cos(a) * d, y = MUZZLE.y + Math.sin(a) * d - p * 0.05, r = (big ? 0.05 : 0.025) + p * (big ? 0.09 : 0.05) * hash(i + 2);
        g.fillStyle = `rgba(235,230,225,${(big ? 0.55 : 0.45) * (1 - p)})`; g.beginPath(); g.arc(X(x), Y(y), r * U, 0, TAU); g.fill(); } };
    puff(M.dud, 10, false); M.coughs.forEach((c) => puff(c, 5, false)); puff(M.launch, 28, true);
    if (t > M.launch && t < M.launch + 0.18) { const gg = g.createRadialGradient(X(MUZZLE.x), Y(MUZZLE.y), 0, X(MUZZLE.x), Y(MUZZLE.y), 0.3 * U); gg.addColorStop(0, "rgba(255,250,210,1)"); gg.addColorStop(0.4, "rgba(255,160,40,.8)"); gg.addColorStop(1, "rgba(255,80,0,0)"); g.fillStyle = gg; g.beginPath(); g.arc(X(MUZZLE.x), Y(MUZZLE.y), 0.3 * U, 0, TAU); g.fill(); }

    // plasa de siguranță (o ratează)
    const sag = t > M.slowTo && t < M.crash ? Math.sin(prog(t, M.slowTo, 0.5) * Math.PI) * 0.01 : 0;
    let netTop = 0.26;
    if (img.net && img.net.complete && img.net.naturalWidth) {
      const h = 0.34 * U, w = h * img.net.naturalWidth / img.net.naturalHeight; netTop = 0.36;
      g.save(); g.translate(X(NET), Y(FLOOR)); g.scale(1, 1 + sag * 3); g.drawImage(img.net, -w / 2, -h, w, h); g.restore();
    } else {
      g.save(); g.translate(X(NET), Y(FLOOR)); drawNet(g, U, sag);
      const tg = (r, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(0, -0.17 * U, r * U, r * 0.35 * U, 0, 0, TAU); g.fill(); };
      tg(0.1, "#ffffff"); tg(0.075, "#E3262E"); tg(0.05, "#ffffff"); tg(0.025, "#E3262E");
      g.restore();
    }
    g.fillStyle = "#fff"; g.font = `700 ${0.03 * U}px PNOswald, Oswald, sans-serif`; g.textAlign = "center"; g.fillText("🎯 ȚINTA", X(NET), Y(FLOOR - netTop));

    // bradul uriaș (se clatină la impact, cad globurile, se sting/aprind luminile)
    let wob = t > M.crash ? Math.sin((t - M.crash) * 11) * 0.09 * Math.exp(-(t - M.crash) * 1.6) : 0;
    if (t > M.treeFall) { const p = prog(t, M.treeFall, M.treeDown - M.treeFall); wob = easeIn(p) * 1.48 + (t > M.treeDown ? Math.sin((t - M.treeDown) * 20) * 0.03 * Math.exp(-(t - M.treeDown) * 5) : 0); }
    const tr = img.tree, fallen = img.treeDown && img.treeDown.complete && img.treeDown.naturalWidth && t > M.treeDown;
    if (fallen) {
      const w = 0.85 * U, h = w * img.treeDown.naturalHeight / img.treeDown.naturalWidth;
      const bump = t < M.treeDown + 0.3 ? Math.sin(prog(t, M.treeDown, 0.3) * Math.PI) * 0.015 * U : 0;
      g.drawImage(img.treeDown, X(TREE.x - 0.08), Y(FLOOR) - h + 0.01 * U - bump, w, h);
    } else if (tr && tr.complete && tr.naturalWidth) {
      const th = TREE.h * U, tw = th * tr.naturalWidth / tr.naturalHeight;
      g.save(); g.translate(X(TREE.x), Y(FLOOR)); g.rotate(wob); g.drawImage(tr, -tw / 2, -th, tw, th);
      // steaua din vârf (cade în cap la starHit)
      g.restore();

    }
    if (t > M.crash) for (let i = 0; i < 14; i++) {
      const ts = M.crash + hash(i) * 0.3, p = clamp((t - ts) / 0.9, 0, 1); if (t < ts) continue;
      const x = TREE.x + (hash(i + 4) - 0.5) * 0.4 + (hash(i + 8) - 0.5) * 0.15 * p, y = lerp(FLOOR - 0.15 - hash(i + 1) * 0.5, FLOOR - 0.015, easeIn(p));
      g.fillStyle = ["#E3262E", "#F7D774", "#2D63D8", "#1F8F4E", "#C0C0C0"][i % 5]; g.beginPath(); g.arc(X(x), Y(y), 0.014 * U, 0, TAU); g.fill();
      g.fillStyle = "rgba(255,255,255,.6)"; g.beginPath(); g.arc(X(x) - 2, Y(y) - 2, 0.004 * U, 0, TAU); g.fill();
    }
    // bradul cade: praf, scântei din luminițe, globuri care se rostogolesc
    if (t > M.treeDown && t < M.treeDown + 1.6) {
      const p = prog(t, M.treeDown, 1.6);
      for (let i = 0; i < 30; i++) { const x = TREE.x + 0.05 + hash(i) * 0.75, y = FLOOR - 0.02 - p * 0.14 * hash(i + 7); g.fillStyle = `rgba(235,225,205,${0.4 * (1 - p)})`; g.beginPath(); g.arc(X(x), Y(y), (0.02 + p * 0.07 * hash(i + 2)) * U, 0, TAU); g.fill(); }
      for (let i = 0; i < 18; i++) { if (hash(i + Math.floor(t * 20)) > 0.5) continue; const x = TREE.x + 0.1 + hash(i + 3) * 0.6, y = FLOOR - 0.03 - hash(i + 9) * 0.12; spark(g, X(x), Y(y), U * 0.004 * (1 - p), t + i); }
      for (let i = 0; i < 10; i++) { const x = TREE.x + 0.2 + hash(i + 11) * 0.5 + p * (hash(i) - 0.3) * 0.4, y = FLOOR - 0.014; g.fillStyle = ["#E3262E", "#F7D774", "#2D63D8", "#1F8F4E", "#C0C0C0"][i % 5]; g.beginPath(); g.arc(X(x), Y(y), 0.014 * U, 0, TAU); g.fill(); }
    }
    // Marv după prăbușire: aruncat lângă brad, încâlcit în luminițe, cu steluțe în jurul capului
    if (t > M.treeDown && img.tangled && img.tangled.complete && img.tangled.naturalWidth) {
      const im = img.tangled, h = 0.48 * U, w = h * im.naturalWidth / im.naturalHeight, mx = TREE.x - 0.1;
      const pop = Math.min(1, (t - M.treeDown) / 0.25);
      g.save(); g.globalAlpha = pop; g.translate(X(mx), Y(FLOOR)); g.rotate(Math.sin(t * 3) * 0.03); g.drawImage(im, -w / 2, -h, w, h); g.restore(); g.globalAlpha = 1;
      for (let k = 0; k < 4; k++) { const a = t * 5 + (k * TAU) / 4; g.save(); g.translate(X(mx) + Math.cos(a) * 0.05 * U, Y(FLOOR - 0.42) + Math.sin(a) * 0.015 * U); drawStar(g, 0.012 * U, null); g.restore(); }
    }
    // Marv în zbor (pozele lui)
    if (t > M.launch && t < M.crash) {
      const p = flightP(t), f = flightPos(p), f2 = flightPos(Math.min(1, p + 0.01)), ang = Math.atan2((f2.y - f.y), (f2.x - f.x));
      const tumble = t > M.slowFrom && t < M.slowTo; const im = tumble ? img.tumble : img.fly;
      // linii de viteză
      g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 2;
      for (let k = 0; k < 9; k++) { const o = (hash(k) - 0.5) * 0.16, l = 0.12 + hash(k + 3) * 0.2; g.beginPath(); g.moveTo(X(f.x - 0.06) - Math.cos(ang) * 0, Y(f.y + o)); g.lineTo(X(f.x - 0.06 - l), Y(f.y + o - Math.tan(ang) * l)); g.stroke(); }
      if (im && im.complete && im.naturalWidth) {
        const w = (tumble ? 0.18 : 0.34) * U, h = w * im.naturalHeight / im.naturalWidth;
        g.save(); g.translate(X(f.x), Y(f.y)); g.rotate(tumble ? (t - M.slowFrom) * 9 : ang); g.drawImage(im, -w / 2, -h / 2, w, h); g.restore();
      }
    }

    // contorul de distanță, ca la transmisiile sportive (fix pe ecran)
    if (t > M.launch && t < M.treeDown + 0.2) {
      const p = flightP(t), m = (p * 52.7).toFixed(1).replace(".", ",");
      const past = p > 0.66, rec = past;
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.scale(g.canvas.width / W, g.canvas.height / H);
      const bx = W * 0.06, by = H * 0.17, bw = W * 0.88, bh = 54;
      g.fillStyle = "rgba(8,10,22,.82)"; g.beginPath(); g.roundRect(bx, by, bw, bh, 10); g.fill();
      g.fillStyle = rec ? "#E3262E" : "#2D63D8"; g.beginPath(); g.roundRect(bx, by, 92, bh, [10, 0, 0, 10]); g.fill();
      g.fillStyle = "#fff"; g.font = "700 15px PNOswald, Oswald, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "700 13px PNOswald, Oswald, sans-serif"; g.fillText(t > M.crash ? "RATAT!" : past ? "AI TRECUT" : "DISTANȚĂ", bx + 46, by + bh / 2 - (past && t <= M.crash ? 7 : 0)); if (past && t <= M.crash) g.fillText("DE ȚINTĂ!", bx + 46, by + bh / 2 + 8);
      g.font = "700 30px PNOswald, Oswald, sans-serif"; g.textAlign = "left"; g.fillStyle = rec && Math.floor(t * 6) % 2 ? "#FFD66B" : "#fff"; g.fillText(`${m} m`, bx + 108, by + bh / 2 + 1);
      g.textAlign = "right"; g.font = "700 13px PNOswald, Oswald, sans-serif"; g.fillStyle = "rgba(255,255,255,.75)"; if (!(t > M.slowFrom && t < M.slowTo)) g.fillText("ȚINTA: 35,0 m", bx + bw - 12, by + bh / 2);
      if (t > M.slowFrom && t < M.slowTo) { g.textAlign = "right"; g.font = "700 13px PNOswald, Oswald, sans-serif"; g.fillStyle = "#FFD66B"; g.fillText("● SLOW MOTION", bx + bw - 12, by + bh / 2); }
      g.restore();
    }
  }
  return { width, camera, draw, M, LAND, TREE, CANNON };
}
