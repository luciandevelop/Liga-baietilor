import { useEffect, useRef } from "react";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { GammaCorrectionShader } from "three/examples/jsm/shaders/GammaCorrectionShader.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { mergeBufferGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// ══════════════════════════════════════════════════════════════════
// 🎁☠ CADOUL OTRĂVIT — ARENA 3D
//   Patinoarul din piața satului, noaptea. Gheața reflectă luminile. În spate, bradul uriaș de lumini.
//   Stânga: jucătorul Santa, în fața sculpturii-cadou de lumină aurie (închisă, cu fundă).
//   Dreapta: jucătorul Grinch, în fața aceluiași cadou, dar otrăvit: verde, strâmb, capacul deschis, fum toxic.
//   Doar prezentare: primește comenzi (cameră, ipostaze, acțiuni) de la ecranul jocului.
// ══════════════════════════════════════════════════════════════════
const C = (hex) => new THREE.Color(hex).convertSRGBToLinear();
const BASE_X = 4.7;           // podiumurile: x = ±4.7, pe gheață
const FIG_H = 5.6;            // înălțimea personajului (unități)
const RINK = { rx: 12.5, rz: 9, cz: 2.2 }; // patinoarul (elipsă), centrat la z = cz
const TEAMC = {
  santa: { rim: "#ffd27a", tint: [1, 0.97, 0.92], spot: "#ffe2a8", top: "#5a0a12", trim: "#f2c45a", stone: "#2a1a10", light: "#ffbf6a", sculpt: "#ffc75a" },
  grinch: { rim: "#8dffb0", tint: [0.95, 1, 0.96], spot: "#b6ffc8", top: "#0c1f14", trim: "#62ff8f", stone: "#121518", light: "#4dff88", sculpt: "#5dff8c" },
};
// camere [poziție, țintă]
const CAMS = {
  wide: [[0, 6.2, 29], [0, 5.6, -6]],
  arena: [[0, 3.5, 17.5], [0, 4.1, 0]],
  left: [[-1.6, 3.9, 11.5], [-BASE_X, 3.9, 0]],
  right: [[1.6, 3.9, 11.5], [BASE_X, 3.9, 0]],
  mid: [[0, 2.2, 10.5], [0, 1.6, 0]],
  vs: [[0, 1.7, 19.5], [0, 4.7, 0]],
  center: [[0, 3.4, 12.5], [0, 6.2, -8]],
  giftsL: [[-2.6, 3.3, 13.2], [-BASE_X, 2.3, 2.4]],
  giftsR: [[2.6, 3.3, 13.2], [BASE_X, 2.3, 2.4]],
  board: [[0, 3.6, 16.5], [0, 2.2, 2.4]],
  card: [[0, 3.4, 16.8], [0, 3.0, 1.6]],
};
// cadourile 3D: culoarea taberei care le TRIMITE
const GIFTC = {
  santa: { box: "#8f0f1e", rib: "#e8c46e", metal: 0.85 },
  grinch: { box: "#0d5a34", rib: "#a57cff", metal: 0.55 },
};
const GS = 0.86; // latura cadoului
const easeOutBack = (k) => { const c = 1.9; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
// lanțul: verigi pe două bucle în jurul cutiei (o geometrie)
function chainGeo(s) {
  const link = new THREE.TorusGeometry(0.05, 0.016, 6, 12).toNonIndexed(); const parts = [];
  const loop = (n, off) => { // n = normala planului buclei; off = deplasare pe normală
    const a = s * 0.56, b = s * 0.47; const segs = [[[-a, b], [a, b]], [[a, b], [a, -b]], [[a, -b], [-a, -b]], [[-a, -b], [-a, b]]]; let k = 0;
    segs.forEach(([p, q]) => { const len = Math.hypot(q[0] - p[0], q[1] - p[1]); const m = Math.max(2, Math.round(len / 0.088));
      for (let i = 0; i < m; i++) { const t = i / m; const u = p[0] + (q[0] - p[0]) * t, v = p[1] + (q[1] - p[1]) * t;
        const pos = n.x ? new THREE.Vector3(off, v, u) : new THREE.Vector3(u, v, off);
        const tan = (n.x ? new THREE.Vector3(0, q[1] - p[1], q[0] - p[0]) : new THREE.Vector3(q[0] - p[0], q[1] - p[1], 0)).normalize();
        const X = tan, Z = k % 2 ? new THREE.Vector3().crossVectors(tan, n) : n.clone(), Y = new THREE.Vector3().crossVectors(Z, X);
        const mtx = new THREE.Matrix4().makeBasis(X, Y, Z).scale(new THREE.Vector3(1.35, 1, 1)).setPosition(pos);
        parts.push(link.clone().applyMatrix4(mtx)); k++; } });
  };
  loop(new THREE.Vector3(0, 0, 1), s * 0.2); loop(new THREE.Vector3(1, 0, 0), -s * 0.2);
  return mergeBufferGeometries(parts);
}
const D3_CSS = `
.d3-layer{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:2;font-family:inherit}
.d3-lab{position:absolute;left:0;top:0;will-change:transform}
.d3-chip{display:inline-block;white-space:nowrap;font-weight:900;font-size:12px;line-height:1;padding:5px 9px;border-radius:999px;color:#fff;background:rgba(9,14,32,.78);border:1px solid rgba(255,255,255,.2);box-shadow:0 6px 16px rgba(0,0,0,.35);letter-spacing:.02em}
.d3-chip.wait{font-size:10.5px;font-weight:800;color:#d4dcf2;padding:4px 8px}
.d3-chip.good{background:linear-gradient(180deg,#ffe7a3,#e3aa3c);color:#2a1700;border-color:rgba(255,244,214,.9);box-shadow:0 0 18px rgba(255,196,80,.55)}
.d3-chip.gold{background:linear-gradient(180deg,#fff2bf,#f0b63c);color:#2a1700;border-color:#fff6d6;box-shadow:0 0 26px rgba(255,206,90,.9);font-size:14px}
.d3-chip.poison{background:#08110b;color:#7dff9a;border-color:rgba(125,255,154,.65);box-shadow:0 0 18px rgba(70,255,120,.5)}
.d3-chip.void{background:rgba(40,46,60,.9);color:#c9d0de}
.d3-chip.pop{animation:d3pop .55s cubic-bezier(.2,1.7,.4,1) both}
.d3-sm .d3-chip{font-size:10px;padding:3px 6px}
.d3-sm .d3-chip.gold{font-size:11px}
.d3-sm .d3-chip.wait{font-size:9px;padding:2px 5px}
.d3-sm .d3-bub{font-size:12px;padding:5px 9px;max-width:150px}
.d3-bub{font-weight:800;font-size:14px;line-height:1.25;color:#141a2e;background:#fff;padding:7px 11px;border-radius:14px;width:max-content;max-width:180px;box-shadow:0 10px 26px rgba(0,0,0,.4);position:relative;animation:d3pop .4s cubic-bezier(.2,1.6,.4,1) both}
.d3-bub:after{content:"";position:absolute;top:100%;left:var(--tail,50%);margin-left:-8px;border:8px solid transparent;border-top-color:#fff;border-bottom:0}
@keyframes d3pop{0%{transform:scale(.3);opacity:0}100%{transform:none;opacity:1}}
`;

function canvasTex(size, draw) {
  const c = document.createElement("canvas"); c.width = c.height = size; draw(c.getContext("2d"), size);
  const t = new THREE.CanvasTexture(c); t.needsUpdate = true; return t;
}
const dotTex = () => canvasTex(64, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.25, "rgba(255,255,255,.8)"); r.addColorStop(0.5, "rgba(255,255,255,.18)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, s, s); });
const softTex = () => canvasTex(64, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, "rgba(255,255,255,.55)"); r.addColorStop(0.5, "rgba(255,255,255,.22)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, s, s); });
const glowTex = () => canvasTex(128, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, "rgba(255,255,255,.9)"); r.addColorStop(0.2, "rgba(255,255,255,.35)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, s, s); });
const rayTex = () => canvasTex(128, (g, s) => { const r = g.createLinearGradient(0, 0, s, 0); r.addColorStop(0, "rgba(255,255,255,0)"); r.addColorStop(0.5, "rgba(255,255,255,1)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, s * 0.47, s, s * 0.06); const v = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,1)"); g.globalCompositeOperation = "destination-out"; g.fillStyle = v; g.fillRect(0, 0, s, s); });
const moonTex = () => canvasTex(256, (g, s) => { const r = g.createRadialGradient(s * 0.45, s * 0.42, s * 0.05, s / 2, s / 2, s * 0.32); r.addColorStop(0, "#fffdf2"); r.addColorStop(0.8, "#efe6c4"); r.addColorStop(1, "rgba(239,230,196,0)"); g.fillStyle = r; g.beginPath(); g.arc(s / 2, s / 2, s * 0.32, 0, 6.283); g.fill(); });

class Particles {
  constructor(max, tex, additive) {
    this.max = max; this.n = 0;
    this.p = new Float32Array(max * 3); this.v = new Float32Array(max * 3); this.c = new Float32Array(max * 4); this.s = new Float32Array(max);
    this.life = new Float32Array(max); this.maxLife = new Float32Array(max); this.g = new Float32Array(max); this.grow = new Float32Array(max); this.a0 = new Float32Array(max);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute("colorA", new THREE.BufferAttribute(this.c, 4).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute("size", new THREE.BufferAttribute(this.s, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setDrawRange(0, 0);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: tex }, uPx: { value: 1 } }, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: "uniform float uPx; attribute float size; attribute vec4 colorA; varying vec4 vC; void main(){ vC=colorA; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=size*uPx*(320.0/-mv.z); gl_Position=projectionMatrix*mv; }",
      fragmentShader: "uniform sampler2D map; varying vec4 vC; void main(){ vec4 t=texture2D(map,gl_PointCoord); gl_FragColor=vec4(vC.rgb, vC.a*t.a); }",
    });
    this.points = new THREE.Points(geo, this.mat); this.points.frustumCulled = false; this.geo = geo;
  }
  emit(x, y, z, vx, vy, vz, rgb, size, life, grav = 0, grow = 0, alpha = 1) {
    if (this.n >= this.max) return;
    const i = this.n++; this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.c.set([rgb[0], rgb[1], rgb[2], alpha], i * 4);
    this.s[i] = size; this.life[i] = life; this.maxLife[i] = life; this.g[i] = grav; this.grow[i] = grow; this.a0[i] = alpha;
  }
  update(dt) {
    for (let i = this.n - 1; i >= 0; i--) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        const j = --this.n;
        if (i !== j) { this.p.copyWithin(i * 3, j * 3, j * 3 + 3); this.v.copyWithin(i * 3, j * 3, j * 3 + 3); this.c.copyWithin(i * 4, j * 4, j * 4 + 4); this.s[i] = this.s[j]; this.life[i] = this.life[j]; this.maxLife[i] = this.maxLife[j]; this.g[i] = this.g[j]; this.grow[i] = this.grow[j]; this.a0[i] = this.a0[j]; }
        continue;
      }
      this.v[i * 3 + 1] -= this.g[i] * dt;
      this.p[i * 3] += this.v[i * 3] * dt; this.p[i * 3 + 1] += this.v[i * 3 + 1] * dt; this.p[i * 3 + 2] += this.v[i * 3 + 2] * dt;
      this.s[i] += this.grow[i] * dt;
      const k = this.life[i] / this.maxLife[i]; const fadeIn = Math.min(1, (this.maxLife[i] - this.life[i]) * 4);
      this.c[i * 4 + 3] = this.a0[i] * Math.min(1, k * 2.2) * fadeIn;
    }
    this.geo.setDrawRange(0, this.n);
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.colorA.needsUpdate = true; this.geo.attributes.size.needsUpdate = true;
  }
}

function merged(parts) { return mergeBufferGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p))); }
function at(geo, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s));
  return (geo.index ? geo.toNonIndexed() : geo).applyMatrix4(m);
}
// tub subțire între două puncte (muchiile sculpturilor de lumină)
function tube(a, b, r) {
  const d = new THREE.Vector3().subVectors(b, a); const len = d.length();
  const g = new THREE.CylinderGeometry(r, r, len, 6, 1, true).toNonIndexed();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)));
  return g;
}
const sag = (a, b, n, depth) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return new THREE.Vector3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * depth, a.z + (b.z - a.z) * t); });

// Gheața: oglindă cu distorsiune fină, neclaritate, zgârieturi de patine și brumă
const IceShader = {
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
  vertexShader: "uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW; void main(){ vUv=textureMatrix*vec4(position,1.0); vW=(modelMatrix*vec4(position,1.0)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
  fragmentShader: `uniform vec3 color; uniform sampler2D tDiffuse; varying vec4 vUv; varying vec3 vW;
    float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1.0,0.0)),f.x), mix(h(i+vec2(0.0,1.0)),h(i+vec2(1.0,1.0)),f.x), f.y); }
    void main(){
      vec2 q = vW.xz;
      float nn = n(q*0.9)*0.55 + n(q*3.1)*0.3 + n(q*9.0)*0.15;
      vec4 uv = vUv; uv.xy += (vec2(n(q*0.8), n(q*0.8+9.0))-0.5) * 0.009 * uv.w;
      float o = 0.0045*uv.w; vec3 r = texture2DProj(tDiffuse, uv).rgb*0.32;
      r += texture2DProj(tDiffuse, uv+vec4(o,0.0,0.0,0.0)).rgb*0.17; r += texture2DProj(tDiffuse, uv-vec4(o,0.0,0.0,0.0)).rgb*0.17;
      r += texture2DProj(tDiffuse, uv+vec4(0.0,o*2.0,0.0,0.0)).rgb*0.17; r += texture2DProj(tDiffuse, uv-vec4(0.0,o*2.0,0.0,0.0)).rgb*0.17;
      float s1 = smoothstep(0.975, 1.0, sin(q.x*2.3 + sin(q.y*0.6)*5.0 + n(q*0.4)*7.0)*0.5+0.5);
      float s2 = smoothstep(0.985, 1.0, sin((q.x*0.5+q.y)*3.7 + n(q*0.7)*6.0)*0.5+0.5);
      float frost = smoothstep(0.5, 0.9, nn);
      vec2 e = (q-vec2(0.0, ${RINK.cz.toFixed(2)}))/vec2(${RINK.rx.toFixed(2)}, ${RINK.rz.toFixed(2)}); float edge = smoothstep(0.62, 1.0, length(e));
      vec3 base = color * (0.7 + nn*0.6);
      vec3 col = base + r*(0.78 - frost*0.35 - edge*0.3) + (s1+s2)*0.03 + (frost*0.06 + edge*0.09)*vec3(0.75,0.85,1.0);
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export function createDuelWorld(container, { leftTeam = "santa", rightTeam = "grinch", left = {}, right = {}, onFirstFrame }) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" }); } catch { return null; }
  if (!renderer.getContext()) return null;
  const LOW = (navigator.hardwareConcurrency || 8) <= 4;
  const PR = Math.min(window.devicePixelRatio || 1, LOW ? 1.25 : 1.75);
  renderer.setPixelRatio(PR);
  renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
  container.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.3, 2000);
  const dot = dotTex(), soft = softTex(), glow = glowTex(), ray = rayTex();
  const uTime = { value: 0 }; const uPx = { value: PR };

  const envScene = new THREE.Scene();
  const es = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true }));
  { const p = es.geometry.attributes.position; const col = []; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 10; const c = new THREE.Color().lerpColors(C("#141c40"), C("#ffcf8a"), Math.max(0, y) ** 0.7); col.push(c.r, c.g, c.b); } es.geometry.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); }
  envScene.add(es);
  const pm = new THREE.PMREMGenerator(renderer); const envMap = pm.fromScene(envScene, 0.04).texture; pm.dispose();
  const std = (c, r = 0.8, m = 0, extra = {}) => new THREE.MeshStandardMaterial({ color: C(c), roughness: r, metalness: m, envMap, envMapIntensity: 0.6, ...extra });

  // luminițe (puncte care sclipesc, cu strălucire)
  function fairy(points, colors, size = 0.5, tw = 0.5, mult = 2.2) {
    const n = points.length; const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), ph = new Float32Array(n);
    points.forEach((p, i) => { pos.set([p.x, p.y, p.z], i * 3); const c = C(colors[i % colors.length] || colors[0]); col.set([c.r * mult, c.g * mult, c.b * mult], i * 3); ph[i] = Math.random(); });
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setAttribute("phase", new THREE.BufferAttribute(ph, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { map: { value: dot }, uTime, uPx, uSize: { value: size }, uTw: { value: tw } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: "uniform float uTime; uniform float uPx; uniform float uSize; uniform float uTw; attribute vec3 color; attribute float phase; varying vec3 vC; void main(){ float s=sin(uTime*(1.4+phase*2.2)+phase*40.0)*0.5+0.5; float k=mix(1.0, 0.35+0.9*s, uTw); vC=color*k; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=uSize*uPx*(300.0/-mv.z)*(0.85+0.3*k); gl_Position=projectionMatrix*mv; }",
      fragmentShader: "uniform sampler2D map; varying vec3 vC; void main(){ float a=texture2D(map,gl_PointCoord).a; gl_FragColor=vec4(vC*a, a); }",
    });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; return pts;
  }

  // ── cer, stele, lună, aurore ──
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(950, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { top: { value: C("#02061a") }, hor: { value: C("#1b2858") } },
    vertexShader: "varying vec3 vP; void main(){ vP=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
    fragmentShader: "uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float h=clamp(vP.y*1.5,0.0,1.0); gl_FragColor=vec4(mix(hor,top,pow(h,0.6)),1.0); }",
  })));
  { const n = 1400, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const th = Math.random() * 6.283, ph = Math.acos(Math.random() * 0.9); p.set([Math.sin(ph) * Math.cos(th) * 880, Math.cos(ph) * 880 + 30, Math.sin(ph) * Math.sin(th) * 880], i * 3); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(p, 3));
    scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ size: 1.5, sizeAttenuation: false, color: 0xffffff, transparent: true, opacity: 0.8, map: dot, depthWrite: false, fog: false }))); }
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex(), fog: false, depthWrite: false })); moon.scale.set(64, 64, 1); moon.position.set(-260, 300, -720); scene.add(moon);
  const moonGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: C("#c9d8ff"), blending: THREE.AdditiveBlending, transparent: true, opacity: 0.5, fog: false, depthWrite: false })); moonGlow.scale.set(280, 280, 1); moonGlow.position.copy(moon.position); scene.add(moonGlow);
  const aurMat = new THREE.ShaderMaterial({
    uniforms: { uTime, uC1: { value: C("#2fffb0") }, uC2: { value: C("#8d5cff") } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    vertexShader: "uniform float uTime; varying vec2 vUv; void main(){ vUv=uv; vec3 p=position; p.z+=sin(p.x*0.012+uTime*0.3)*40.0; p.y+=sin(p.x*0.02+uTime*0.5)*6.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0); }",
    fragmentShader: "uniform float uTime; uniform vec3 uC1; uniform vec3 uC2; varying vec2 vUv; void main(){ float x=vUv.x*7.0; float n=(sin(x*1.7+uTime*0.5)*0.5+0.5)*(sin(x*3.3-uTime*0.8)*0.5+0.5); float v=smoothstep(0.0,0.3,vUv.y)*(1.0-smoothstep(0.45,1.0,vUv.y)); float rays=0.55+0.45*sin(vUv.x*140.0+uTime*1.5+sin(vUv.x*24.0)*3.0); vec3 col=mix(uC1,uC2,smoothstep(0.2,0.9,vUv.y)); gl_FragColor=vec4(col*1.2, pow(n,1.3)*v*rays*0.38); }",
  });
  [[-80, 230, -580, 900], [180, 270, -660, 800]].forEach(([x, y, z, w]) => { const a = new THREE.Mesh(new THREE.PlaneGeometry(w, 220, 120, 1), aurMat); a.position.set(x, y, z); scene.add(a); });

  // ── lumini, ceață ──
  scene.add(new THREE.HemisphereLight(C("#7f9cff"), C("#0c1020"), 0.28));
  const moonLight = new THREE.DirectionalLight(C("#a9bfff"), 0.28); moonLight.position.set(-80, 160, 60); scene.add(moonLight);
  scene.fog = new THREE.FogExp2(C("#0b1434"), 0.0105);

  // ── zăpada din jurul patinoarului (cu sclipiri) ──
  const gnd = new THREE.PlaneGeometry(400, 400, 110, 110); gnd.rotateX(-Math.PI / 2);
  { const p = gnd.attributes.position; const col = []; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); const d = Math.hypot(x / 1.4, z); const h = d < 20 ? 0 : (Math.sin(x * 0.08) * Math.cos(z * 0.06) * 1.2 + Math.sin(x * 0.17 + z * 0.11) * 0.5) * Math.min(1, (d - 20) / 20) + Math.max(0, d - 70) * 0.1; p.setY(i, h - 0.02);
      const c = new THREE.Color().lerpColors(C("#3d4867"), C("#7683a5"), Math.min(1, Math.max(0, 0.5 + h * 0.06 + Math.sin(x * 1.3 + z * 0.9) * 0.05))); col.push(c.r, c.g, c.b); }
    gnd.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); gnd.computeVertexNormals(); }
  scene.add(new THREE.Mesh(gnd, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, envMap, envMapIntensity: 0.3 })));
  { const pts = []; for (let i = 0; i < 1600; i++) { const a = Math.random() * 6.283, r = 1.08 + Math.random() * 1.6; const x = Math.cos(a) * RINK.rx * r, z = RINK.cz + Math.sin(a) * RINK.rz * r; if (z > 19) continue; pts.push(new THREE.Vector3(x, 0.03, z)); }
    scene.add(fairy(pts, ["#dfe9ff", "#ffffff", "#cfe0ff"], 0.09, 1, 1.2)); }

  // ── patinoarul: gheață-oglindă + mantinelă cu luminițe ──
  const iceGeo = new THREE.CircleGeometry(1, 128); iceGeo.scale(RINK.rx, RINK.rz, 1);
  const ice = new Reflector(iceGeo, { shader: IceShader, color: C("#0b1830"), clipBias: 0.003, multisample: 0, textureWidth: 512, textureHeight: 512 });
  ice.rotation.x = -Math.PI / 2; ice.position.set(0, 0.01, RINK.cz); scene.add(ice);
  { const outer = new THREE.Shape(); outer.absellipse(0, 0, RINK.rx + 0.4, RINK.rz + 0.4, 0, Math.PI * 2, false, 0);
    const hole = new THREE.Path(); hole.absellipse(0, 0, RINK.rx, RINK.rz, 0, Math.PI * 2, true, 0); outer.holes.push(hole);
    const wall = new THREE.ExtrudeGeometry(outer, { depth: 0.62, bevelEnabled: false, curveSegments: 96 }); wall.rotateX(-Math.PI / 2); wall.translate(0, 0, RINK.cz);
    scene.add(new THREE.Mesh(wall, std("#cfd6e4", 0.45, 0.05)));
    const cap = new THREE.ExtrudeGeometry(outer, { depth: 0.08, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 96 }); cap.rotateX(-Math.PI / 2); cap.translate(0, 0.62, RINK.cz);
    scene.add(new THREE.Mesh(cap, std("#3b2416", 0.5, 0.1)));
    const pts = []; for (let i = 0; i < 190; i++) { const a = (i / 190) * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * (RINK.rx + 0.2), 0.8, RINK.cz + Math.sin(a) * (RINK.rz + 0.2))); }
    scene.add(fairy(pts, ["#ffd9a0", "#ffe7c2", "#ffcf88"], 0.42, 0.35, 2.2)); }

  // ── bradul uriaș de lumini ──
  const tree = new THREE.Group(); tree.position.set(0, 0, -19);
  { const tiers = []; const N = 9;
    for (let i = 0; i < N; i++) { const k = i / (N - 1); const r = 7.6 * (1 - k * 0.86), h = 4.4 - k * 1.2, y = 1.6 + k * 17;
      const g = new THREE.ConeGeometry(r, h, 30, 2, true); const p = g.attributes.position;
      for (let v = 0; v < p.count; v++) { if (p.getY(v) < -h * 0.4) { const a = Math.atan2(p.getZ(v), p.getX(v)); const j = 1 + 0.09 * Math.sin(a * 11 + i) + 0.05 * Math.sin(a * 23 + i * 2); p.setX(v, p.getX(v) * j); p.setZ(v, p.getZ(v) * j); p.setY(v, p.getY(v) - 0.35 * Math.abs(Math.sin(a * 11 + i))); } }
      g.computeVertexNormals(); tiers.push(at(g, 0, y, 0)); }
    tiers.push(at(new THREE.CylinderGeometry(0.7, 1.0, 2.4, 10), 0, 1.2, 0));
    tree.add(new THREE.Mesh(merged(tiers), std("#0a1d15", 0.85, 0, { side: THREE.DoubleSide, envMapIntensity: 0.35 })));
    // ghirlande în spirală (ca luminile adevărate înfășurate) + luminițe risipite
    const pts = [], cols = [];
    const surf = (y) => 7.6 * (1 - Math.min(1, (y - 1.4) / 19.2) * 0.9) * 0.97 + 0.15;
    for (let s = 0; s < 4; s++) for (let i = 0; i < 260; i++) { const t = i / 260; const y = 1.6 + t * 18.6; const a = t * Math.PI * 2 * 6.5 + s * (Math.PI / 2); const r = surf(y) * (0.94 + 0.06 * Math.sin(i * 0.7)); pts.push(new THREE.Vector3(Math.cos(a) * r, y - 0.4 * Math.abs(Math.sin(a * 2.2)), Math.sin(a) * r)); cols.push(i % 9 === 0 ? "#ffd34d" : "#ffdcae"); }
    for (let i = 0; i < 520; i++) { const y = 1.6 + Math.random() * 18.4; const a = Math.random() * 6.283; const r = surf(y) * (0.6 + Math.random() * 0.4); pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); cols.push(["#ffe2b8", "#ffd27a", "#ff5a4a", "#ffe2b8", "#fff2dc"][i % 5]); }
    const fl = fairy(pts, ["#ffdcae"], 0.55, 0.6, 2.4); { const ca = fl.geometry.attributes.color; cols.forEach((c, i) => { const cc = C(c); ca.setXYZ(i, cc.r * 2.4, cc.g * 2.4, cc.b * 2.4); }); }
    tree.add(fl);
    // globuri metalice
    const balls = [[], []];
    for (let i = 0; i < 46; i++) { const y = 2 + Math.random() * 16.5; const a = i * 2.39; const r = surf(y) * 0.98; balls[i % 2].push(at(new THREE.SphereGeometry(0.34 - y * 0.008, 14, 10), Math.cos(a) * r, y - 0.2, Math.sin(a) * r)); }
    tree.add(new THREE.Mesh(merged(balls[0]), std("#9e0f1d", 0.18, 0.75, { envMapIntensity: 1.3 })), new THREE.Mesh(merged(balls[1]), std("#c99a3a", 0.16, 0.95, { envMapIntensity: 1.4 })));
    // steaua
    const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5; const r = i % 2 ? 0.55 : 1.35; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    const star = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 }), new THREE.MeshBasicMaterial({ color: C("#ffd36b").multiplyScalar(3.2) }));
    star.position.set(0, 21.3, -0.15); tree.add(star);
    const sg = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: C("#ffc85a"), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.9 })); sg.scale.set(11, 11, 1); sg.position.set(0, 21.3, 0.2); tree.add(sg);
    const rays = new THREE.Group(); rays.position.set(0, 21.3, 0.4);
    [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4].forEach((r, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(i < 2 ? 16 : 9, i < 2 ? 16 : 9), new THREE.MeshBasicMaterial({ map: ray, color: C("#ffdf9a").multiplyScalar(1.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: i < 2 ? 0.75 : 0.4 })); m.rotation.z = r; rays.add(m); });
    tree.add(rays); tree.userData.rays = rays;
    const tl = new THREE.PointLight(C("#ffcf8a"), 1.3, 40, 2); tl.position.set(0, 7, 9); tree.add(tl);
    // cadouri elegante sub brad
    [[-4.2, 1.3, "#7a0c16", "#e8c06a"], [-2.3, 0.9, "#0f4a2c", "#e8c06a"], [-0.6, 1.5, "#e9e4da", "#a8141f"], [1.4, 1.0, "#1b2c5a", "#e8c06a"], [3.1, 1.25, "#c39a3c", "#7a0c16"], [4.6, 0.8, "#7a0c16", "#ffffff"], [0.6, 0.7, "#0f4a2c", "#ffffff"]].forEach(([x, s, c1, c2], i) => {
      const gg = new THREE.Group(); gg.position.set(x, s / 2, 7.4 + (i % 3) * 0.9); gg.rotation.y = i * 0.6 - 1.2;
      gg.add(new THREE.Mesh(new THREE.BoxGeometry(s, s, s), std(c1, 0.5, 0.05)));
      const rib = std(c2, 0.25, 0.7, { envMapIntensity: 1.2 });
      gg.add(new THREE.Mesh(new THREE.BoxGeometry(s * 1.02, s * 1.02, s * 0.16), rib), new THREE.Mesh(new THREE.BoxGeometry(s * 0.16, s * 1.02, s * 1.02), rib));
      tree.add(gg);
    });
  }
  scene.add(tree);

  // ── ghirlande de becuri deasupra pieței + stâlpii lor ──
  { const pts = [], wire = [];
    [-3, 4.5].forEach((z, j) => { const a = new THREE.Vector3(-15, 10.8 - j * 0.6, z), b = new THREE.Vector3(15, 10.8 - j * 0.6, z); const s = sag(a, b, 38, 2.4); pts.push(...s); wire.push(s); });
    scene.add(fairy(pts, ["#ffcf85", "#ffe0ae"], 0.85, 0.15, 2.4));
    wire.forEach((s) => scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(s), new THREE.LineBasicMaterial({ color: C("#0a0d14") }))));
    [-15.3, 15.3].forEach((x) => [-3, 4.5].forEach((z, j) => { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.17, 11.2 - j * 0.6, 10), std("#14171f", 0.4, 0.8)); pole.position.set(x, (11.2 - j * 0.6) / 2, z); scene.add(pole);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), new THREE.MeshBasicMaterial({ color: C("#ffd9a0").multiplyScalar(2.5) })); lamp.position.set(x, 11.3 - j * 0.6, z); scene.add(lamp); })); }

  // ── sculpturile-cadou de lumină (aurie la Santa; otrăvită la Grinch) ──
  function giftSculpture(team, side) {
    const T = TEAMC[team]; const g = new THREE.Group(); const poison = team === "grinch"; const s = 4.6, hs = s / 2, r = 0.075;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const box = [], lid = [], lights = [];
    const edges = (lo, hi, out) => { const c = [V(-hs, lo, -hs), V(hs, lo, -hs), V(hs, lo, hs), V(-hs, lo, hs)], d = c.map((p) => V(p.x, hi, p.z));
      for (let i = 0; i < 4; i++) { out.push([c[i], c[(i + 1) % 4]], [d[i], d[(i + 1) % 4]], [c[i], d[i]]); } };
    edges(0, s * 0.82, box); edges(0, s * 0.18, lid);
    // panglica: pe mijlocul fețelor
    box.push([V(0, 0, hs), V(0, s * 0.82, hs)], [V(0, 0, -hs), V(0, s * 0.82, -hs)], [V(hs, 0, 0), V(hs, s * 0.82, 0)], [V(-hs, 0, 0), V(-hs, s * 0.82, 0)]);
    lid.push([V(0, s * 0.18, -hs), V(0, s * 0.18, hs)], [V(-hs, s * 0.18, 0), V(hs, s * 0.18, 0)]);
    const mat = new THREE.MeshBasicMaterial({ color: C(T.sculpt).multiplyScalar(poison ? 1.9 : 2.3) });
    const ribbon = new THREE.MeshBasicMaterial({ color: C(poison ? "#b46bff" : "#ff4250").multiplyScalar(2.2) });
    const toGeo = (list) => merged(list.map(([a, b]) => tube(a, b, r)));
    const bodyM = new THREE.Mesh(toGeo(box.slice(0, 12)), mat), ribM = new THREE.Mesh(toGeo(box.slice(12)), ribbon);
    const lidG = new THREE.Group(); lidG.add(new THREE.Mesh(toGeo(lid.slice(0, 12)), mat), new THREE.Mesh(toGeo(lid.slice(12)), ribbon));
    // funda: două bucle + nod
    const bow = new THREE.Group(); [-1, 1].forEach((k) => { const t = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.07, 8, 32), ribbon); t.position.set(k * 0.62, s * 0.18 + 0.45, 0); t.rotation.set(0, 0, k * 0.5); t.scale.set(1, 0.7, 1); bow.add(t); });
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), ribbon); knot.position.y = s * 0.18 + 0.12; bow.add(knot); lidG.add(bow);
    g.add(bodyM, ribM, lidG);
    // luminițe pe muchii
    [...box.slice(0, 12)].forEach(([a, b]) => { const n = Math.round(a.distanceTo(b) / 0.32); for (let i = 0; i <= n; i++) lights.push(new THREE.Vector3().lerpVectors(a, b, i / n)); });
    const fl = fairy(lights, poison ? ["#7dff9a", "#5dff8c", "#c08bff"] : ["#ffe0a0", "#ffd36b", "#fff1d0"], 0.42, poison ? 1 : 0.4, 2.2); g.add(fl);
    // interior: lumină caldă sau toxică
    const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: C(T.light), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: poison ? 0.85 : 0.5 })); core.scale.set(7, 7, 1); core.position.y = s * 0.45; g.add(core);
    const pl = new THREE.PointLight(C(T.light), poison ? 2.2 : 1.6, 18, 2); pl.position.set(0, s * 0.5, 1.5); g.add(pl);
    if (poison) { // capac săltat strâmb, lumină verde din interior
      lidG.position.set(0.35, s * 0.82 + 0.75, -0.2); lidG.rotation.set(-0.38, 0.25, 0.22);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(hs * 1.1, hs * 0.92, 5.5, 32, 1, true), new THREE.ShaderMaterial({
        uniforms: { col: { value: C("#5dff8c") }, uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
        fragmentShader: "uniform vec3 col; uniform float uTime; varying vec2 vUv; void main(){ float f=(1.0-vUv.y); float w=0.6+0.4*sin(vUv.x*40.0+uTime*2.0+vUv.y*6.0); gl_FragColor=vec4(col, f*f*0.28*w); }",
      }));
      beam.position.y = s * 0.82 + 2.75; g.add(beam);
    } else { lidG.position.y = s * 0.82; }
    g.position.set(side * 7.6, 0, -4.4); g.rotation.y = side * (poison ? 0.42 : 0.32) ; g.rotation.z = poison ? side * 0.05 : 0;
    g.userData = { lid: lidG, core, poison, fl };
    return g;
  }
  const scL = giftSculpture(leftTeam, -1), scR = giftSculpture(rightTeam, 1); scene.add(scL, scR);

  // ── podiumurile + reflectoarele ──
  function podium(team, x) {
    const T = TEAMC[team]; const g = new THREE.Group(); g.position.set(x, 0, 0.6);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.15, 0.62, 48), std(T.stone, 0.35, 0.35, { envMapIntensity: 0.9 })); base.position.y = 0.31; g.add(base);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(1.78, 1.78, 0.06, 48), std(T.top, 0.7)); top.position.y = 0.64; g.add(top);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.045, 8, 72), new THREE.MeshBasicMaterial({ color: C(T.trim).multiplyScalar(2.6) })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.63; g.add(ring);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.16, 0.03, 8, 72), new THREE.MeshBasicMaterial({ color: C(T.trim).multiplyScalar(1.6) })); ring2.rotation.x = Math.PI / 2; ring2.position.y = 0.04; g.add(ring2);
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 2.9, 15, 40, 1, true), new THREE.ShaderMaterial({
      uniforms: { col: { value: C(T.spot) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: "varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv=uv; vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.0); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }",
      fragmentShader: "uniform vec3 col; varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ float edge=pow(abs(dot(vN,vV)),2.5); float fade=smoothstep(0.0,0.45,vUv.y)*pow(1.0-vUv.y*0.6,1.5); gl_FragColor=vec4(col, edge*fade*0.16); }",
    }));
    cone.position.y = 8.1; g.add(cone);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ map: glow, color: C(T.spot).multiplyScalar(0.55), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); pool.rotation.x = -Math.PI / 2; pool.position.y = 0.68; g.add(pool);
    const sl = new THREE.SpotLight(C(T.spot), 2.0, 30, 0.36, 0.7, 1.4); sl.position.set(0, 15.5, 1.5); sl.target.position.set(0, 0, 0); g.add(sl, sl.target);
    return g;
  }
  scene.add(podium(leftTeam, -BASE_X), podium(rightTeam, BASE_X));

  // ── pădurea (siluete în ceață), munți, luminile satului în depărtare ──
  { const parts = [];
    [[2.3, 4.2, 2.6], [1.8, 3.8, 4.8], [1.25, 3.2, 6.8], [0.7, 2.4, 8.6]].forEach(([r, h, y]) => parts.push(at(new THREE.ConeGeometry(r, h, 9), 0, y, 0)));
    parts.push(at(new THREE.CylinderGeometry(0.25, 0.35, 1.6, 6), 0, 0.8, 0));
    const N = 320; const im = new THREE.InstancedMesh(merged(parts), std("#0b1c16", 0.95, 0, { envMapIntensity: 0.2 }), N);
    const m4 = new THREE.Matrix4(); let k = 0, guard = 0;
    while (k < N && guard++ < 8000) { const x = (Math.random() - 0.5) * 300, z = -26 - Math.random() * 150 + (Math.abs(x) > 30 ? Math.random() * 50 : 0); if (Math.abs(x) < 26 && z > -26) continue; if (Math.hypot(x, z + 19) < 14) continue; const sc = 1 + Math.random() * 1.4; m4.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.random() * 6, 0)), new THREE.Vector3(sc, sc * (0.9 + Math.random() * 0.6), sc)); im.setMatrixAt(k++, m4); }
    // câțiva brazi mai aproape, pe laterale (încadrează scena)
    [[-24, -8, 1.9], [-28, 2, 2.3], [-21, -16, 1.6], [24, -8, 1.9], [28, 2, 2.3], [21, -16, 1.6], [-33, -2, 2.6], [33, -2, 2.6]].forEach(([x, z, sc]) => { if (k >= N) return; m4.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion(), new THREE.Vector3(sc, sc * 1.2, sc)); im.setMatrixAt(k++, m4); });
    im.count = k; scene.add(im);
    const side = []; [[-24, -8, 1.9], [-28, 2, 2.3], [-21, -16, 1.6], [24, -8, 1.9], [28, 2, 2.3], [21, -16, 1.6]].forEach(([x, z, sc], j) => { for (let i = 0; i < 60; i++) { const y = 1.5 + Math.random() * 7.5 * sc * 1.2 * 0.8; const r = (2.3 * sc) * (1 - (y / (9.6 * sc * 1.2))) * 0.95; const a = Math.random() * 6.283; side.push(new THREE.Vector3(x + Math.cos(a) * r, y, z + Math.sin(a) * r)); } });
    scene.add(fairy(side, ["#ffd9a0", "#ffe9c8", "#ffcf7a"], 0.45, 0.6, 1.8)); }
  for (let i = 0; i < 8; i++) { const r = 70 + Math.random() * 60, h = 80 + Math.random() * 80; const geo = new THREE.ConeGeometry(r, h, 30, 8); const p = geo.attributes.position; const col = []; for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k); const n = 1 + 0.12 * Math.sin(x * 0.08 + z * 0.05); p.setXYZ(k, x * n, y, z * n); const c = y > h * 0.15 ? C("#8d9bbb") : C("#161e36"); col.push(c.r, c.g, c.b); } geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals(); const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true })); m.position.set(-380 + i * 110, h / 2 - 6, -430 - Math.random() * 60); scene.add(m); }
  { const pts = []; for (let i = 0; i < 70; i++) pts.push(new THREE.Vector3((Math.random() - 0.5) * 120, 0.8 + Math.random() * 5, -48 - Math.random() * 40)); const b = fairy(pts, ["#ffc070", "#ffdca0", "#ff9a5a"], 2.6, 0.2, 0.9); b.material.fog = false; scene.add(b); }

  // ── personajele (fotografiile decupate), pe podium ──
  const loader = new THREE.TextureLoader();
  function fighter(team, x, spec) {
    const T = TEAMC[team];
    const g = new THREE.Group(); g.position.set(x, 0.66, 0.6);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: C(T.rim), blending: THREE.AdditiveBlending, transparent: true, opacity: 0.5, depthWrite: false })); halo.scale.set(6, 7.4, 1); halo.position.set(0, FIG_H * 0.55, -0.4); g.add(halo);
    const mat = new THREE.SpriteMaterial({ transparent: true, alphaTest: 0.08, color: new THREE.Color(...T.tint), opacity: 0 });
    const spr = new THREE.Sprite(mat); spr.center.set(0.5, 20 / 1080); spr.scale.set(0.001, FIG_H, 1); g.add(spr);
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.25, 32), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.02; shadow.scale.set(1, 0.42, 1); g.add(shadow);
    const tex = {}; let want = "neutru"; let failed = false;
    const apply = () => {
      const t = tex[want] || tex.neutru; if (!t) return;
      mat.map = t; mat.needsUpdate = true; spr.center.set(0.5, 20 / 1080); spr.scale.set(FIG_H * (t.image.width / t.image.height), FIG_H, 1); mat.opacity = 1;
    };
    const load = (pose) => new Promise((res) => {
      const url = spec.figures?.[pose]; if (!url) { res(null); return; }
      loader.load(url, (t) => { t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; tex[pose] = t; res(t); }, undefined, () => res(null));
    });
    load("neutru").then((t) => {
      if (t) { apply(); load("victorie").then(apply); load("infrangere").then(apply); return; }
      failed = true; if (!spec.portrait) return; // fără decupaj: portretul, pe un panou
      loader.load(spec.portrait, (pt) => { pt.encoding = THREE.sRGBEncoding; if (!failed) return; mat.map = pt; mat.needsUpdate = true; mat.opacity = 1; spr.scale.set(3, 4.2, 1); spr.center.set(0.5, -0.12); });
    });
    scene.add(g);
    return { g, spr, halo, show: (pose) => { want = pose; apply(); }, base: x };
  }
  const F = { L: fighter(leftTeam, -BASE_X, left), R: fighter(rightTeam, BASE_X, right) };

  // ── particule: scântei, fum, ninsoare ──
  const sparks = new Particles(2400, dot, true); scene.add(sparks.points);
  const smoke = new Particles(1000, soft, false); scene.add(smoke.points);
  sparks.mat.uniforms.uPx = uPx; smoke.mat.uniforms.uPx = uPx;
  const SN = LOW ? 900 : 1600; const snowP = new Float32Array(SN * 3); for (let i = 0; i < SN; i++) snowP.set([(Math.random() - 0.5) * 60, Math.random() * 26, (Math.random() - 0.5) * 44], i * 3);
  const snowGeo = new THREE.BufferGeometry(); snowGeo.setAttribute("position", new THREE.BufferAttribute(snowP, 3).setUsage(THREE.DynamicDrawUsage));
  const snowPts = new THREE.Points(snowGeo, new THREE.PointsMaterial({ size: 0.14, map: dot, transparent: true, depthWrite: false, color: 0xffffff, opacity: 0.85 })); snowPts.frustumCulled = false; scene.add(snowPts);
  const scOf = { [leftTeam === "grinch" ? "poison" : "gold"]: scL, [rightTeam === "grinch" ? "poison" : "gold"]: scR };

  // ══ CADOURILE 3D: cutie, capac, fundă, lanț; zbor în arc cu încetinitorul, alunecare pe gheață, deschidere cu suspans ══
  const giftGeo = {
    body: new RoundedBoxGeometry(GS, GS * 0.76, GS, 3, 0.07), lid: new RoundedBoxGeometry(GS * 1.07, GS * 0.2, GS * 1.07, 3, 0.05),
    ribA: new THREE.BoxGeometry(GS * 1.012, GS * 0.765, GS * 0.15), ribB: new THREE.BoxGeometry(GS * 0.15, GS * 0.765, GS * 1.012),
    lribA: new THREE.BoxGeometry(GS * 1.08, GS * 0.21, GS * 0.16), lribB: new THREE.BoxGeometry(GS * 0.16, GS * 0.21, GS * 1.08),
    loop: new THREE.TorusGeometry(GS * 0.15, GS * 0.042, 8, 20), knot: new THREE.SphereGeometry(GS * 0.075, 10, 8),
    seam: new THREE.BoxGeometry(GS * 1.03, GS * 0.05, GS * 1.03), inside: new THREE.PlaneGeometry(GS * 0.9, GS * 0.9),
    chain: chainGeo(GS), lock: new RoundedBoxGeometry(GS * 0.26, GS * 0.22, GS * 0.1, 2, 0.02), shackle: new THREE.TorusGeometry(GS * 0.08, GS * 0.022, 8, 16, Math.PI),
    shadow: new THREE.CircleGeometry(GS * 0.78, 24),
    beam: new THREE.CylinderGeometry(GS * 0.5, GS * 0.38, 7, 28, 1, true),
  };
  const chainMat = std("#c9ced8", 0.28, 0.95, { envMapIntensity: 1.6 }), lockMat = std("#d8a93c", 0.3, 0.9, { envMapIntensity: 1.5 });
  const gifts = new Map(); const beams = [];
  const slotPos = (side, i, n) => new THREE.Vector3((side === "L" ? -BASE_X : BASE_X) + (i - (n - 1) / 2) * 1.2, 0, 4.2 + ((i + (side === "L" ? 0 : 1)) % 2) * 0.35);
  function makeGift(team) {
    const T = GIFTC[team] || GIFTC.santa;
    const root = new THREE.Group(); const spin = new THREE.Group(); spin.position.y = GS * 0.45; root.add(spin);
    const bodyMat = std(T.box, 0.4, 0.08, { envMapIntensity: 1.0 });
    const ribMat = std(T.rib, 0.22, T.metal, { envMapIntensity: 1.5, emissive: new THREE.Color(0, 0, 0) });
    const body = new THREE.Mesh(giftGeo.body, bodyMat); body.position.y = -GS * 0.06;
    const ra = new THREE.Mesh(giftGeo.ribA, ribMat), rb = new THREE.Mesh(giftGeo.ribB, ribMat); ra.position.y = rb.position.y = -GS * 0.06;
    const inside = new THREE.Mesh(giftGeo.inside, new THREE.MeshBasicMaterial({ color: 0xffffff })); inside.rotation.x = -Math.PI / 2; inside.position.y = GS * 0.322; inside.visible = false;
    spin.add(body, ra, rb, inside);
    const lid = new THREE.Group(); lid.position.y = GS * 0.33;
    lid.add(new THREE.Mesh(giftGeo.lid, bodyMat), new THREE.Mesh(giftGeo.lribA, ribMat), new THREE.Mesh(giftGeo.lribB, ribMat));
    [-1, 1].forEach((k) => { const l = new THREE.Mesh(giftGeo.loop, ribMat); l.position.set(k * GS * 0.14, GS * 0.2, 0); l.rotation.set(0, 0, k * 0.55); l.scale.set(1, 0.72, 1); lid.add(l); });
    const kn = new THREE.Mesh(giftGeo.knot, ribMat); kn.position.y = GS * 0.13; lid.add(kn);
    spin.add(lid);
    const seam = new THREE.Mesh(giftGeo.seam, new THREE.MeshBasicMaterial({ color: C("#fff1cf").multiplyScalar(3), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); seam.position.y = GS * 0.235; spin.add(seam);
    const chain = new THREE.Group(); chain.add(new THREE.Mesh(giftGeo.chain, chainMat));
    const lock = new THREE.Mesh(giftGeo.lock, lockMat); lock.position.set(-GS * 0.2, -GS * 0.1, GS * 0.6);
    const sh = new THREE.Mesh(giftGeo.shackle, chainMat); sh.position.set(-GS * 0.2, GS * 0.01, GS * 0.6); chain.add(lock, sh); spin.add(chain);
    const glowS = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: C("#ffd27a"), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); glowS.position.y = GS * 0.6; glowS.scale.set(2.6, 2.6, 1); root.add(glowS);
    const shadow = new THREE.Mesh(giftGeo.shadow, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; root.add(shadow);
    scene.add(root);
    return { root, spin, lid, seam, inside, chain, glow: glowS, shadow, bodyMat, ribMat, T };
  }
  function applyState(G, state) {
    const o = G.o; G.state = state; G.anim = null;
    o.root.visible = state !== "hidden"; o.root.scale.setScalar(1);
    const opened = ["good", "gold", "poison", "void"].includes(state);
    o.lid.visible = !opened; o.lid.position.set(0, GS * 0.33, 0); o.lid.rotation.set(0, 0, 0);
    o.spin.rotation.set(0, G.yaw, 0);
    o.chain.visible = !!G.locked && !opened; o.seam.material.opacity = 0;
    o.inside.visible = opened; o.inside.material.color.copy(state === "poison" ? C("#43ff7c").multiplyScalar(2.2) : state === "void" ? C("#1a1d24") : C("#ffd27a").multiplyScalar(state === "gold" ? 3.2 : 2.2));
    o.bodyMat.color.copy(state === "poison" ? C("#121416") : state === "void" ? C("#3a3f4a") : C(o.T.box));
    o.ribMat.color.copy(state === "poison" ? C("#24352a") : C(o.T.rib)); o.ribMat.emissive.copy(state === "poison" ? C("#1fd45a") : new THREE.Color(0, 0, 0));
    o.glow.material.color.copy(state === "poison" ? C("#3dff7a") : C("#ffcf6a"));
    o.glow.material.opacity = state === "gold" ? 0.85 : state === "good" ? 0.5 : state === "poison" ? 0.38 : 0;
    o.glow.scale.setScalar(state === "gold" ? 3.6 : 2.5);
  }
  // listă: [{ id, side, slot, n, team, locked, state }] — pune cadourile la locul lor (fără animație)
  function setGifts(list) {
    const keep = new Set(list.map((x) => x.id));
    [...gifts.keys()].forEach((id) => { if (!keep.has(id)) { const G = gifts.get(id); scene.remove(G.o.root); G.o.bodyMat.dispose(); G.o.ribMat.dispose(); gifts.delete(id); setLabel(`g:${id}`, null); } });
    list.forEach((x) => {
      let G = gifts.get(x.id);
      if (!G || G.team !== x.team) { if (G) { scene.remove(G.o.root); } G = { id: x.id, team: x.team, o: makeGift(x.team), pos: new THREE.Vector3(), home: new THREE.Vector3(), yaw: (Math.random() - 0.5) * 0.7, seed: Math.random() * 10 }; gifts.set(x.id, G); }
      G.side = x.side; G.locked = !!x.locked; G.stag = (x.slot ?? 0) % 2 === 1; G.home.copy(slotPos(x.side, x.slot ?? 0, x.n ?? 1)); G.pos.copy(G.home);
      applyState(G, x.state || "wrapped");
    });
  }
  const after = (G, ms, type, extra = {}) => { G.anim = { type: "wait", t0: performance.now(), until: performance.now() + ms, next: { type, ...extra } }; };
  function landFx(p) { for (let i = 0; i < 26; i++) { const a = Math.random() * 6.283; sparks.emit(p.x, 0.08, p.z, Math.cos(a) * 1.6, 0.4 + Math.random() * 0.8, Math.sin(a) * 1.0, [0.85, 0.92, 1], 0.12 + Math.random() * 0.12, 0.6 + Math.random() * 0.4, 2.2); } }
  function addBeam(p, col, big) {
    const m = new THREE.Mesh(giftGeo.beam, new THREE.ShaderMaterial({
      uniforms: { col: { value: C(col) }, a: { value: 0 }, uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
      fragmentShader: "uniform vec3 col; uniform float a; uniform float uTime; varying vec2 vUv; void main(){ float f=pow(1.0-vUv.y,1.6); float w=0.65+0.35*sin(vUv.x*50.0-uTime*3.0+vUv.y*8.0); gl_FragColor=vec4(col*1.8, f*a*w); }",
    }));
    m.position.set(p.x, 3.5 + GS * 0.5, p.z); m.scale.set(big ? 1.4 : 1, 1, big ? 1.4 : 1); scene.add(m); beams.push({ m, t0: performance.now(), big });
  }
  function pop(G, kind) {
    const o = G.o; const p = o.root.position;
    G.anim = { type: "pop", t0: performance.now(), c0: o.bodyMat.color.clone(), r0: o.ribMat.color.clone(), kind };
    if (G.locked) for (let i = 0; i < 40; i++) sparks.emit(p.x, p.y + GS * 0.4, p.z, (Math.random() - 0.5) * 5, 1 + Math.random() * 3, (Math.random() - 0.5) * 4, [0.85, 0.88, 0.95], 0.18, 0.7, 6);
    o.chain.visible = false; o.seam.material.opacity = 0;
    o.inside.visible = true;
    const y = p.y + GS * 0.6;
    if (kind === "good" || kind === "gold") {
      const big = kind === "gold";
      o.inside.material.color.copy(C("#ffd27a").multiplyScalar(big ? 3.2 : 2.2));
      o.glow.material.color.copy(C("#ffcf6a")); o.glow.scale.setScalar(big ? 3.6 : 2.5);
      for (let i = 0; i < (big ? 220 : 90); i++) { const a = Math.random() * 6.283, r = Math.random(); sparks.emit(p.x, y, p.z, Math.cos(a) * r * (big ? 3.4 : 2.2), 3 + Math.random() * (big ? 6 : 4), Math.sin(a) * r * 2, i % 5 ? [1, 0.8, 0.35] : [1, 0.96, 0.85], 0.22 + Math.random() * 0.3, 1.1 + Math.random() * 0.9, 3.2); }
      addBeam(p, big ? "#ffd36b" : "#ffcf7a", big);
      if (big) S.shake = 0.18;
    } else if (kind === "poison") {
      o.inside.material.color.copy(C("#43ff7c").multiplyScalar(2.2));
      o.glow.material.color.copy(C("#3dff7a")); o.glow.scale.setScalar(2.5);
      for (let i = 0; i < 110; i++) { const a = Math.random() * 6.283, r = Math.random(); smoke.emit(p.x + Math.cos(a) * 0.25, y, p.z + Math.sin(a) * 0.25, Math.cos(a) * r * 1.5, 0.8 + Math.random() * 1.6, Math.sin(a) * r * 1.1, [0.2, 0.8 + Math.random() * 0.15, 0.36], 0.45 + Math.random() * 0.6, 1.6 + Math.random() * 1.1, -0.15, 0.75, 0.42); }
      for (let i = 0; i < 40; i++) sparks.emit(p.x, y, p.z, (Math.random() - 0.5) * 3, 1 + Math.random() * 3, (Math.random() - 0.5) * 2, [0.3, 1, 0.45], 0.16, 0.9, 2);
    } else {
      o.inside.material.color.copy(C("#1a1d24"));
      for (let i = 0; i < 40; i++) smoke.emit(p.x, y, p.z, (Math.random() - 0.5) * 1.4, 0.6 + Math.random(), (Math.random() - 0.5) * 1, [0.55, 0.58, 0.64], 0.5, 1.4, 0, 0.6, 0.3);
    }
  }
  function updGift(G, now, dt) {
    const o = G.o, p = G.pos; let a = G.anim;
    if (a && a.type === "wait" && now >= a.until) { G.anim = a = { ...a.next, t0: now }; if (a.start) a.start(G); }
    if (a) {
      const e = (now - a.t0) / 1000;
      if (a.type === "appear") { const k = Math.min(1, e / 0.5); o.root.scale.setScalar(Math.max(0.001, easeOutBack(k))); p.copy(a.at); p.y += Math.sin(now / 320 + G.seed) * 0.07; o.spin.rotation.y = G.yaw + e * 0.7; }
      else if (a.type === "fly") {
        const T = Math.min(1, e / a.D); const u = T + a.slow * Math.sin(2 * Math.PI * T) / (2 * Math.PI);
        const iu = 1 - u; p.set(iu * iu * a.p0.x + 2 * u * iu * a.c.x + u * u * a.p1.x, iu * iu * a.p0.y + 2 * u * iu * a.c.y + u * u * a.p1.y, iu * iu * a.p0.z + 2 * u * iu * a.c.z + u * u * a.p1.z);
        o.spin.rotation.set(0, a.y0 + u * a.yaw, -a.dir * u * Math.PI * 2 * a.flips);
        o.root.scale.setScalar(1);
        if (T >= 1) { landFx(a.p1); o.spin.rotation.set(0, o.spin.rotation.y, 0); G.anim = { type: "slide", t0: now, from: a.p1.clone(), to: a.to.clone(), D: a.slideD, y0: o.spin.rotation.y, yv: a.dir * 1.6, bump: a.bump }; }
      } else if (a.type === "slide") {
        const k = Math.min(1, e / a.D); const q = 1 - Math.pow(1 - k, 3); p.lerpVectors(a.from, a.to, q); o.spin.rotation.y = a.y0 + a.yv * q;
        if (k >= 1) { G.yaw = o.spin.rotation.y; if (a.bump) { a.bump(G); after(G, 1300, "fade"); } else G.anim = null; }
      } else if (a.type === "lift") {
        const k = Math.min(1, e / 0.7); const s = k * k * (3 - 2 * k); p.copy(a.from); p.y += s * 1.8 + Math.sin(e * 3) * 0.08 * s; o.spin.rotation.y = a.y0 + e * 1.1; o.spin.rotation.z = Math.sin(e * 5) * 0.06 * s;
        o.glow.material.color.copy(C("#ffffff")); o.glow.material.opacity = 0.3 * s; o.glow.scale.setScalar(2.2);
      } else if (a.type === "shake") {
        const k = Math.min(1, e / a.D); const amp = 0.015 + k * k * 0.1; p.copy(G.home); p.y += k > 0.8 ? Math.sin(((k - 0.8) / 0.2) * Math.PI) * 0.14 : 0;
        o.spin.rotation.z = Math.sin(e * 44) * amp; o.spin.rotation.x = Math.sin(e * 37 + 1) * amp * 0.7;
        o.seam.material.opacity = Math.pow(k, 1.5);
        o.glow.material.color.copy(C("#fff3d6")); o.glow.material.opacity = 0.35 * k * k; o.glow.scale.setScalar(1.6 + k);
        if (k > 0.45 && Math.random() < 0.5) sparks.emit(p.x + (Math.random() - 0.5) * GS, p.y + GS * 0.68, p.z + (Math.random() - 0.5) * GS, (Math.random() - 0.5) * 0.6, 0.6 + Math.random() * 0.8, (Math.random() - 0.5) * 0.6, [1, 0.95, 0.85], 0.12, 0.5, 0);
        if (k >= 1) { o.spin.rotation.set(0, G.yaw, 0); pop(G, a.kind); if (a.onPop) a.onPop(); }
      } else if (a.type === "pop") {
        const k = Math.min(1, e / 0.75); const q = 1 - Math.pow(1 - k, 3); p.copy(G.home);
        o.lid.position.set(0, GS * 0.33 + q * 1.5, -q * 0.6); o.lid.rotation.set(-q * 1.9, 0, q * 0.4); o.lid.scale.setScalar(1 - k * 0.5);
        const ck = Math.min(1, e / 0.6);
        if (a.kind === "poison") { o.bodyMat.color.lerpColors(a.c0, C("#121416"), ck); o.ribMat.color.lerpColors(a.r0, C("#24352a"), ck); o.ribMat.emissive.copy(C("#1fd45a")).multiplyScalar(ck); }
        if (a.kind === "void") o.bodyMat.color.lerpColors(a.c0, C("#3a3f4a"), ck);
        const peak = a.kind === "gold" ? 0.85 : a.kind === "good" ? 0.5 : a.kind === "poison" ? 0.38 : 0;
        o.glow.material.opacity = peak * (1 + (1 - k) * 1.4);
        if (k >= 1) { o.lid.visible = false; o.lid.scale.setScalar(1); G.state = a.kind; G.anim = null; }
      } else if (a.type === "fade") {
        const k = Math.min(1, e / 0.8); o.root.scale.setScalar(Math.max(0.001, 1 - k)); p.y = k * 0.3;
        if (k > 0.1 && k < 0.6 && Math.random() < 0.6) sparks.emit(p.x, p.y + 0.4, p.z, (Math.random() - 0.5) * 2, 1 + Math.random() * 2, (Math.random() - 0.5) * 2, [1, 1, 1], 0.14, 0.6, 2);
        if (k >= 1) { G.anim = null; o.root.visible = false; G.state = "hidden"; }
      }
    }
    o.root.position.copy(p);
    o.shadow.position.y = -p.y + 0.02; o.shadow.material.opacity = 0.42 * Math.max(0, 1 - p.y / 5); o.shadow.scale.setScalar(1 + p.y * 0.12);
    // efecte de repaus: fum din cele otrăvite, sclipici din cele bune
    if (!G.anim && o.root.visible) {
      if (G.state === "poison" && Math.random() < 0.12) smoke.emit(p.x + (Math.random() - 0.5) * 0.4, GS * 0.8, p.z, (Math.random() - 0.5) * 0.2, 0.35 + Math.random() * 0.3, 0, [0.2, 0.78, 0.34], 0.35 + Math.random() * 0.35, 2.2, -0.03, 0.32, 0.24);
      if ((G.state === "gold" || G.state === "good") && Math.random() < (G.state === "gold" ? 0.35 : 0.12)) sparks.emit(p.x + (Math.random() - 0.5) * 0.6, GS * 0.8, p.z + (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.3, 0.8 + Math.random() * 0.8, 0, [1, 0.82, 0.4], 0.14 + Math.random() * 0.1, 1.4, 0.1);
    }
  }

  // ── etichete (puncte, ceas) și baloane de replică: elemente HTML poziționate din 3D ──
  if (!document.getElementById("d3-css")) { const s = document.createElement("style"); s.id = "d3-css"; s.textContent = D3_CSS; document.head.appendChild(s); }
  const layer = document.createElement("div"); layer.className = "d3-layer"; container.appendChild(layer);
  const labels = new Map();
  function setLabel(key, text, cls = "", anchor) {
    const old = labels.get(key);
    if (text == null) { if (old) { old.el.remove(); labels.delete(key); } return; }
    if (old && old.text === text && old.cls === cls) { if (anchor) old.anchor = anchor; return; }
    if (old) old.el.remove();
    const el = document.createElement("div"); el.className = "d3-lab";
    const inner = document.createElement("div"); inner.className = cls; inner.textContent = text; el.appendChild(inner); layer.appendChild(el);
    labels.set(key, { el, inner, text, cls, anchor: anchor || old?.anchor });
  }
  const giftAnchor = (id) => () => { const G = gifts.get(id); if (!G || !G.o.root.visible) return null; const lift = !G.anim && G.stag ? GS * 0.75 : 0; return tmp2.copy(G.o.root.position).setY(G.o.root.position.y + GS * 1.5 + lift); };
  const headAnchor = (side) => () => tmp2.set(F[side].g.position.x, FIG_H + 1.25, 0.6);
  const tmp2 = new THREE.Vector3();

  // ── post-procesare ──
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.85, 0.5, 0.82); composer.addPass(bloom);
  composer.addPass(new ShaderPass(GammaCorrectionShader));

  // ── stare ──
  const S = { cam: "wide", camPos: new THREE.Vector3(0, 12, 44), camLook: new THREE.Vector3(...CAMS.wide[1]), t0: performance.now(), act: { L: null, R: null }, shake: 0 };
  let W = 1, H = 1;
  const resize = () => {
    const r = container.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height); layer.classList.toggle("d3-sm", H < 420); labels.forEach((l) => { l.w = 0; });
    renderer.setSize(W, H, false); composer.setSize(W, H); bloom.resolution.set(W / 2, H / 2);
    const q = LOW ? 0.4 : 0.55; ice.getRenderTarget().setSize(Math.round(W * PR * q), Math.round(H * PR * q));
    camera.aspect = W / H; const asp = W / H; camera.fov = asp < 0.9 ? Math.min(80, Math.max(58, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(23.5)) / asp)))) : 44; camera.updateProjectionMatrix();
  };
  resize(); const ro = new ResizeObserver(resize); ro.observe(container);
  let raf = 0, last = performance.now(), running = true, visible = true;
  const io = new IntersectionObserver((en) => { visible = en[0]?.isIntersecting !== false; }); io.observe(container);
  const tmp = new THREE.Vector3();
  const frame = (now) => {
    if (!running) return; raf = requestAnimationFrame(frame);
    if (!visible || S.paused) { last = now; return; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now; const t = (now - S.t0) / 1000;
    uTime.value = t;
    tree.userData.rays.rotation.z = t * 0.05;
    const sp = snowGeo.attributes.position.array;
    for (let i = 0; i < SN; i++) { sp[i * 3 + 1] -= dt * (1.1 + (i % 7) * 0.16); sp[i * 3] += Math.sin(t * 0.7 + i) * dt * 0.22; if (sp[i * 3 + 1] < 0) { sp[i * 3 + 1] = 25; sp[i * 3] = (Math.random() - 0.5) * 60; } }
    snowGeo.attributes.position.needsUpdate = true;
    // fum toxic din cadoul otrăvit + praf auriu din cel bun
    const P = scOf.poison, G = scOf.gold;
    if (P && Math.random() < 0.7) { const o = P.position; smoke.emit(o.x + (Math.random() - 0.5) * 2.4, 4.4 + Math.random() * 0.8, o.z + (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 0.5, 0.7 + Math.random() * 0.6, (Math.random() - 0.5) * 0.4, [0.22, 0.85, 0.42], 2.2 + Math.random() * 2, 3.6, -0.05, 1.6, 0.22); }
    if (P && Math.random() < 0.35) { const o = P.position; smoke.emit(o.x + (Math.random() - 0.5) * 7, 0.25, o.z + 2 + Math.random() * 5, (Math.random() - 0.5) * 0.3 - Math.sign(o.x) * 0.25, 0.05, 0.25, [0.2, 0.7, 0.35], 3 + Math.random() * 3, 5, 0, 1.0, 0.14); }
    if (G && Math.random() < 0.5) { const o = G.position; sparks.emit(o.x + (Math.random() - 0.5) * 4.4, 0.4 + Math.random() * 3.6, o.z + (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 0.2, 0.35 + Math.random() * 0.4, 0, [1, 0.78, 0.38], 0.16 + Math.random() * 0.14, 3.2, -0.02); }
    if (P) P.userData.core.material.opacity = 0.7 + Math.sin(t * 3.1) * 0.12 + (Math.random() < 0.04 ? 0.25 : 0);
    sparks.update(dt); smoke.update(dt);
    ["L", "R"].forEach((k) => {
      const f = F[k]; const a = S.act[k]; const dir = k === "L" ? 1 : -1;
      let x = f.base, y = 0.66, sy = 1, rot = 0;
      sy += Math.sin(t * 2.1 + (k === "L" ? 0 : 1.7)) * 0.01;
      if (a) {
        const e = (now - a.t0) / 1000;
        if (a.type === "wind") { const q = Math.min(1, e / 0.35); rot = -dir * 0.12 * q; x -= dir * 0.25 * q; }
        else if (a.type === "throw") { const q = Math.min(1, e / 0.25); rot = dir * 0.16 * Math.sin(q * Math.PI); x += dir * 0.5 * Math.sin(q * Math.PI); if (e > 0.6) S.act[k] = null; }
        else if (a.type === "hit") { x += -dir * Math.sin(e * 40) * Math.max(0, 0.35 - e * 0.5); rot = -dir * 0.1 * Math.max(0, 1 - e * 2); if (e > 0.9) S.act[k] = null; }
        else if (a.type === "hop") { y += Math.abs(Math.sin(e * 7)) * 0.7 * Math.max(0, 1 - e / 1.6); if (e > 1.6) S.act[k] = null; }
        else if (a.type === "sad") { sy *= 0.97; }
      }
      f.g.position.set(x, y, 0.6); if (f.spr.material.map && f.spr.center.y > 0) f.spr.scale.y = FIG_H * sy; f.spr.material.rotation = rot;
      f.halo.material.opacity = 0.42 + Math.sin(t * 1.6 + (k === "L" ? 0 : 2)) * 0.08;
    });
    // cadourile + coloanele de lumină + sărbătoarea câștigătorului
    gifts.forEach((G) => updGift(G, now, dt));
    for (let i = beams.length - 1; i >= 0; i--) { const b = beams[i]; const e = (now - b.t0) / 1000; const L = b.big ? 2.4 : 1.6; b.m.material.uniforms.a.value = Math.min(1, e * 5) * Math.max(0, 1 - e / L) * (b.big ? 0.9 : 0.6); b.m.scale.y = 0.6 + Math.min(1, e * 3) * 0.4; if (e > L) { scene.remove(b.m); b.m.material.dispose(); beams.splice(i, 1); } }
    if (S.party && now < S.party.until) { const f = F[S.party.side]; const cols = S.party.team === "grinch" ? [[0.35, 1, 0.5], [0.7, 0.5, 1], [1, 1, 1]] : [[1, 0.8, 0.3], [1, 0.3, 0.3], [1, 1, 1]];
      for (let i = 0; i < 4; i++) sparks.emit(f.g.position.x + (Math.random() - 0.5) * 5, 9 + Math.random() * 2, 0.6 + (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 1.5, -1 - Math.random() * 2, 0, cols[i % 3], 0.22 + Math.random() * 0.2, 3.5, 0.6); }
    // camera: urmărește cadoul în zbor · se apropie de cadoul care se deschide · sau poziția aleasă
    let cp, cl, kk = 1 - Math.pow(0.003, dt);
    const fol = S.follow && S.follow.anim && S.follow.anim.type !== "wait" ? S.follow : null;
    if (S.follow && !S.follow.anim) S.follow = null;
    if (fol) { const gp = fol.o.root.position; const d = fol.anim.dir || 0; cl = [gp.x + d * 0.8, Math.max(1.2, gp.y * 0.85 + 0.6), gp.z]; cp = [gp.x - d * 1.8, Math.max(2.2, gp.y * 0.6 + 1.9), gp.z + 7.8]; kk = 1 - Math.pow(0.00004, dt); }
    else if (S.focus) { const h = S.focus.home; const sh = S.focus.anim?.type === "shake" ? Math.min(1, (now - S.focus.anim.t0) / 1000 / S.focus.anim.D) : 1; const near = 7.4 - sh * 1.6; cl = [h.x * 0.9, 1.55, h.z - 1.0]; cp = [h.x * 0.72, 2.0 + near * 0.22, h.z + near]; kk = 1 - Math.pow(0.0015, dt); }
    else { const c = CAMS[S.cam] || CAMS.wide; cp = [c[0][0] + Math.sin(t * 0.21) * 0.6, c[0][1] + Math.sin(t * 0.29) * 0.18, c[0][2]]; cl = c[1]; }
    S.camPos.lerp(tmp.set(...cp), kk);
    S.camLook.lerp(tmp.set(...cl), kk);
    camera.position.copy(S.camPos);
    if (S.shake > 0) { S.shake -= dt; camera.position.x += (Math.random() - 0.5) * S.shake; camera.position.y += (Math.random() - 0.5) * S.shake; }
    camera.lookAt(S.camLook);
    camera.updateMatrixWorld();
    labels.forEach((l) => {
      const p = l.anchor?.(); if (!p) { l.el.style.display = "none"; return; }
      tmp.copy(p).project(camera); if (tmp.z > 1 || tmp.z < -1) { l.el.style.display = "none"; return; }
      l.el.style.display = "";
      if (!l.w) { l.w = l.inner.offsetWidth || 60; l.h = l.inner.offsetHeight || 24; }
      const f = l.shift === "-30%" ? 0.3 : l.shift === "-70%" ? 0.7 : 0.5;
      const ax = (tmp.x * 0.5 + 0.5) * W, ay = (-tmp.y * 0.5 + 0.5) * H;
      const x = Math.max(6, Math.min(W - l.w - 6, ax - l.w * f)), y = Math.max(6, ay - l.h);
      l.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      if (l.shift) { const tp = Math.round(Math.max(12, Math.min(88, ((ax - x) / l.w) * 100))); if (tp !== l.tp) { l.tp = tp; l.inner.style.setProperty("--tail", `${tp}%`); } }
    });
    composer.render();
    if (!S.firstDone) { S.firstDone = true; setTimeout(() => onFirstFrame?.(), 60); }
  };
  raf = requestAnimationFrame(frame);

  return {
    setCamera(name, snap) { if (!CAMS[name]) return; S.cam = name; if (snap) { S.camPos.set(...CAMS[name][0]); S.camLook.set(...CAMS[name][1]); } },
    setPose(side, pose) { F[side]?.show(pose); },
    act(side, type) { S.act[side] = type ? { type, t0: performance.now() } : null; },
    shake(v = 0.6) { S.shake = v; },
    sparkle(side, rgb = [1, 0.85, 0.4]) { const f = F[side]; for (let i = 0; i < 120; i++) sparks.emit(f.g.position.x, 2 + Math.random() * 3, 0.9, (Math.random() - 0.5) * 6, 2 + Math.random() * 5, (Math.random() - 0.5) * 4, rgb, 0.4 + Math.random() * 0.5, 1.2 + Math.random(), 4); },
    toxic(side) { const f = F[side]; for (let i = 0; i < 160; i++) smoke.emit(f.g.position.x + (Math.random() - 0.5) * 2, 0.8 + Math.random() * 2, 0.9, (Math.random() - 0.5) * 2.4, 0.8 + Math.random() * 1.6, (Math.random() - 0.5) * 1.2, [0.2, 0.85, 0.35], 2.5 + Math.random() * 3, 2.2 + Math.random(), -0.2, 2.4, 0.45); },
    pause(v) { S.paused = !!v; },
    celebrate(side, team, ms = 3800) { S.party = side ? { side, team, until: performance.now() + ms } : null; },
    // ── cadouri ──
    setGifts(list) { S.follow = null; S.focus = null; setGifts(list || []); },
    // cadouri care apar în aer, lângă cel care le aruncă (încărcarea)
    spawnAir(list, side) {
      const dir = side === "L" ? 1 : -1; const base = side === "L" ? -BASE_X : BASE_X;
      setGifts(list.map((x, i) => ({ ...x, side, slot: i, n: list.length, state: "wrapped" })));
      list.forEach((x, i) => { const G = gifts.get(x.id); G.anim = { type: "appear", t0: performance.now() + i * 120, at: new THREE.Vector3(base + dir * (1.25 + (i % 2) * 0.62), 1.7 + i * 0.6, 1.9 + (i % 2) * 0.25) }; G.o.root.scale.setScalar(0.001);
        for (let k = 0; k < 30; k++) sparks.emit(G.anim.at.x, G.anim.at.y, G.anim.at.z, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, [1, 0.9, 0.6], 0.14, 0.6, 0); });
    },
    // aruncă cadourile (în ordine) spre partea „to”; primul e urmărit de cameră, cu încetinitorul
    throwGifts(ids, to, { follow = true, gap = 0.42, D = 1.35 } = {}) {
      const dir = to === "R" ? 1 : -1; let end = 0; const n = ids.length; const t0 = performance.now();
      ids.forEach((id, i) => {
        const G = gifts.get(id); if (!G) return;
        const slow = follow && i === 0 ? 0.8 : 0.2; const dur = follow && i === 0 ? D * 2.3 : D;
        const delay = i === 0 ? 0 : follow ? D * 2.3 * 0.92 + (i - 1) * gap : i * gap;
        G.side = to; G.home.copy(slotPos(to, i, n));
        const p1 = new THREE.Vector3(G.home.x - dir * 1.5, 0, G.home.z - 0.25);
        after(G, delay * 1000, "fly", { start: (g) => { const p0 = g.pos.clone(); g.anim.p0 = p0; g.anim.c = new THREE.Vector3((p0.x + p1.x) / 2, Math.max(p0.y, 0) + 7.2 + i * 0.4, (p0.z + p1.z) / 2 - 0.6); }, p1, to: G.home.clone(), D: dur, slow, dir, flips: 1, yaw: dir * (0.5 + Math.random() * 0.6), y0: G.o.spin.rotation.y, slideD: 0.95 });
        end = Math.max(end, delay + dur + 0.95);
      });
      if (follow && ids.length) S.follow = gifts.get(ids[0]) || null;
      return Math.round(end * 1000) + (performance.now() - t0);
    },
    liftGift(id) { const G = gifts.get(id); if (!G) return; G.anim = { type: "lift", t0: performance.now(), from: G.pos.clone(), y0: G.o.spin.rotation.y }; },
    // cadoul refuzat zboară înapoi, alunecă și se lovește ușor de podiumul celuilalt
    throwBack(id, to, onBump, { follow = true } = {}) {
      const G = gifts.get(id); if (!G) return 0; const dir = to === "R" ? 1 : -1; const base = to === "R" ? BASE_X : -BASE_X;
      const p1 = new THREE.Vector3(base - dir * 2.6, 0, 4.1), dest = new THREE.Vector3(base - dir * 0.95, 0, 2.95); const D = follow ? 2.6 : 1.3;
      G.anim = { type: "wait", until: 0, next: { type: "fly", start: (g) => { const p0 = g.pos.clone(); g.anim.p0 = p0; g.anim.c = new THREE.Vector3((p0.x + p1.x) / 2, p0.y + 6.4, (p0.z + p1.z) / 2); }, p1, to: dest, D, slow: follow ? 0.72 : 0.2, dir, flips: 1, yaw: dir * 0.8, y0: G.o.spin.rotation.y, slideD: 0.7, bump: () => { onBump?.(); for (let i = 0; i < 24; i++) sparks.emit(dest.x, 0.6, dest.z, (Math.random() - 0.5) * 3, 1 + Math.random() * 2, (Math.random() - 0.5) * 2, [1, 1, 1], 0.14, 0.6, 3); } } };
      if (follow) S.follow = G;
      return Math.round((D + 0.7) * 1000);
    },
    // deschiderea cu suspans: tremură, lumină prin crăpătura capacului, apoi aur / fum toxic
    openGift(id, kind, { slow = false, focus = true, onPop } = {}) {
      const G = gifts.get(id); if (!G) return 0; const D = slow ? 1.9 : 1.0;
      G.anim = { type: "shake", t0: performance.now(), D, kind, onPop };
      S.focus = focus ? G : null;
      return Math.round((D + 0.75) * 1000);
    },
    fadeGift(id) { const G = gifts.get(id); if (G) G.anim = { type: "fade", t0: performance.now() }; },
    unfocus() { S.focus = null; S.follow = null; },
    giftLabel(id, text, cls = "") { setLabel(`g:${id}`, text, text == null ? "" : `d3-chip ${cls}`, giftAnchor(id)); },
    say(side, text) {
      setLabel(`s:${side}`, text || null, "d3-bub", headAnchor(side));
      const l = labels.get(`s:${side}`); if (l) { l.shift = side === "L" ? "-30%" : "-70%"; l.inner.style.setProperty("--tail", side === "L" ? "30%" : "70%"); }
    },
    clearLabels() { [...labels.keys()].forEach((k) => setLabel(k, null)); },
    dispose() {
      running = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      layer.remove();
      scene.traverse((o) => { o.geometry?.dispose?.(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach((mm) => { mm.map?.dispose?.(); mm.dispose?.(); }); });
      ice.getRenderTarget().dispose(); envMap.dispose(); [dot, soft, glow, ray].forEach((x) => x.dispose());
      composer.renderTarget1?.dispose?.(); composer.renderTarget2?.dispose?.();
      renderer.dispose(); renderer.forceContextLoss?.();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    },
  };
}

// ── componenta React ──
let GL_OK = null;
export function webglAvailable() {
  if (GL_OK !== null) return GL_OK;
  try { const c = document.createElement("canvas"); GL_OK = !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl"))); } catch { GL_OK = false; }
  return GL_OK;
}
export default function DuelStage3D({ leftTeam = "santa", rightTeam = "grinch", left, right, camera = "wide", poseL = "neutru", poseR = "neutru", height = 420, radius = 22, paused = false, onFail, onReady, children, apiRef, style }) {
  const box = useRef(null); const eng = useRef(null);
  useEffect(() => {
    let alive = true;
    const api = createDuelWorld(box.current, { leftTeam, rightTeam, left: left || {}, right: right || {}, onFirstFrame: () => { if (alive) onReady?.(api); } });
    if (!api) { GL_OK = false; onFail?.(); return undefined; }
    eng.current = api; if (apiRef) apiRef.current = api;
    api.setCamera(camera, true); api.setPose("L", poseL); api.setPose("R", poseR);
    return () => { alive = false; api.dispose(); eng.current = null; if (apiRef) apiRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leftTeam, rightTeam, left?.figures?.neutru, right?.figures?.neutru]);
  useEffect(() => { eng.current?.setCamera(camera); }, [camera]);
  useEffect(() => { eng.current?.setPose("L", poseL); }, [poseL]);
  useEffect(() => { eng.current?.setPose("R", poseR); }, [poseR]);
  useEffect(() => { eng.current?.pause(paused); }, [paused]);
  return (
    <div style={{ position: "relative", height, borderRadius: radius, overflow: "hidden", background: "#050b1c", isolation: "isolate", ...style }}>
      <div ref={box} style={{ position: "absolute", inset: 0 }} />
      <div aria-hidden="true" style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 1, background: "radial-gradient(120% 90% at 50% 45%, transparent 55%, rgba(0,0,0,.5) 100%)" }} />
      {children}
    </div>
  );
}
