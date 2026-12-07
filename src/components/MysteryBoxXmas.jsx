import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { GammaCorrectionShader } from "three/examples/jsm/shaders/GammaCorrectionShader.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeBufferGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import PlayerAvatar from "./PlayerAvatar";
import { getAvatarUrl } from "../assets/avatars";
import { playSnd as playFile, playLoop, useXmasSound, unlockAudio } from "./xmasAudio";

// ══════════════════════════════════════════════════════════════════
// 🎁 SACUL LUI MOȘ — Mystery Box în varianta de Crăciun (Sezonul 4).
//   ACEEAȘI mecanică, ACELEAȘI date ca Mystery Box (40 de cutii, o alegere +
//   o singură rejucare), logica rămâne în MysteryBoxExperience. Aici e doar
//   îmbrăcămintea: Sala Cadourilor — un palat de iarnă noaptea, podea de
//   marmură-oglindă, coloane, ferestre cu aurore, bradul uriaș în mijloc și
//   cele 40 de cadouri care plutesc în spirală în jurul lui.
//   Rotești bradul cu degetul, atingi un cadou → zboară spre tine, se
//   dezleagă funda, capacul sare și iese premiul (aur, magie… sau cărbune).
// ══════════════════════════════════════════════════════════════════

const N = 40;
const TURNS = 3.1;
const STEP = (Math.PI * 2 * TURNS) / N;
const Y0 = 1.35, DY = 0.212;
const R0 = 6.15, R1 = 4.55;
const GS = 1.12; // latura cadoului
const BODY_H = GS * 0.9;
const STAGE = new THREE.Vector3(0, 4.9, 12.2);
const CAM_HOME = { pos: [0, 6.4, 18.4], look: [0, 5.5, 0] };
const CAM_STAGE = { pos: [0, 5.55, 16.6], look: [0, 4.85, 12.2] };

const C = (hex) => new THREE.Color(hex).convertSRGBToLinear();
const slotOf = (i) => { const k = i / (N - 1); return { a: i * STEP, r: R0 + (R1 - R0) * k, y: Y0 + i * DY }; };
const easeInOut = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const easeOut = (k) => 1 - Math.pow(1 - k, 3);
const clamp01 = (x) => Math.max(0, Math.min(1, x));

// ── tipurile de premiu (culoare, sunet, efect) ──
export function xmasTier(value, joker) {
  if (value === joker) return "joker";
  if (value >= 100) return "100";
  if (value >= 75) return "75";
  if (value >= 50) return "50";
  if (value > 0) return "low";
  return "zero";
}
const TIER = {
  joker: { col: "#ffd56a", rgb: [1, 0.84, 0.42], ring: "#ffd56a", label: "JOKER EXTRA" },
  100: { col: "#ffc94d", rgb: [1, 0.8, 0.3], ring: "#ffcf5a" },
  75: { col: "#b98bff", rgb: [0.72, 0.52, 1], ring: "#b98bff" },
  50: { col: "#72c6ff", rgb: [0.45, 0.78, 1], ring: "#72c6ff" },
  low: { col: "#f0b47c", rgb: [0.94, 0.7, 0.48], ring: "#e7b07a" },
  zero: { col: "#5dff8a", rgb: [0.36, 1, 0.54], ring: "#4a5a50" },
};

// ── hârtiile de împachetat (8 modele) ──
const RIBBON = { gold: "#e8c15a", silver: "#e4e8f0", red: "#c8142c" };
const PAPERS = [
  { base: "#8c0e1e", alt: "#a8152a", pat: "stripes", rib: "gold" },
  { base: "#0e482c", alt: "#14603a", pat: "dots", rib: "gold" },
  { base: "#0f183c", alt: "#1b2960", pat: "stars", rib: "gold" },
  { base: "#efe5d2", alt: "#c9b897", pat: "plaid", rib: "red" },
  { base: "#46125c", alt: "#5f1b7c", pat: "snow", rib: "silver" },
  { base: "#a3112a", alt: "#f6efe6", pat: "candy", rib: "silver" },
  { base: "#131313", alt: "#2a2418", pat: "foil", rib: "gold" },
  { base: "#0c3d48", alt: "#13606c", pat: "zig", rib: "silver" },
];

function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.encoding = THREE.sRGBEncoding; t.needsUpdate = true; return t;
}
function star5(g, x, y, r) { g.beginPath(); for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * 0.42 : r; const a = -Math.PI / 2 + (i * Math.PI) / 5; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); }
function paperTex(p) {
  return canvasTex(256, 256, (g, s) => {
    g.fillStyle = p.base; g.fillRect(0, 0, s, s);
    g.fillStyle = p.alt; g.strokeStyle = p.alt;
    const gold = "rgba(233,196,104,.9)";
    if (p.pat === "stripes") { for (let x = 0; x < s; x += 32) { g.fillRect(x, 0, 14, s); g.fillStyle = gold; g.fillRect(x + 20, 0, 2, s); g.fillStyle = p.alt; } }
    else if (p.pat === "dots") { for (let y = 8; y < s; y += 32) for (let x = (y / 32) % 2 ? 24 : 8; x < s; x += 32) { g.beginPath(); g.arc(x, y, 7, 0, 6.283); g.fill(); g.fillStyle = gold; g.beginPath(); g.arc(x + 16, y + 16, 2.2, 0, 6.283); g.fill(); g.fillStyle = p.alt; } }
    else if (p.pat === "stars") { g.fillStyle = gold; for (let i = 0; i < 26; i++) { const x = (i * 97) % s, y = (i * 61 + 13) % s; star5(g, x, y, 4 + (i % 3) * 2.5); } }
    else if (p.pat === "plaid") { g.globalAlpha = 0.55; g.fillStyle = "#1d5a37"; for (let x = 0; x < s; x += 64) { g.fillRect(x, 0, 22, s); g.fillRect(0, x, s, 22); } g.fillStyle = "#b3162c"; for (let x = 30; x < s; x += 64) { g.fillRect(x, 0, 6, s); g.fillRect(0, x, s, 6); } g.globalAlpha = 1; }
    else if (p.pat === "snow") { g.strokeStyle = "rgba(235,240,255,.75)"; g.lineWidth = 2; for (let i = 0; i < 18; i++) { const x = (i * 83 + 20) % s, y = (i * 47 + 30) % s, r = 6 + (i % 3) * 3; for (let k = 0; k < 3; k++) { const a = (k * Math.PI) / 3; g.beginPath(); g.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.stroke(); } } }
    else if (p.pat === "candy") { g.save(); g.translate(s / 2, s / 2); g.rotate(-Math.PI / 4); for (let x = -s; x < s; x += 36) g.fillRect(x, -s, 18, s * 2); g.restore(); }
    else if (p.pat === "foil") { g.strokeStyle = "rgba(233,196,104,.55)"; g.lineWidth = 1.5; for (let x = -s; x < s * 2; x += 28) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + s, s); g.stroke(); g.beginPath(); g.moveTo(x, s); g.lineTo(x + s, 0); g.stroke(); } }
    else if (p.pat === "zig") { g.strokeStyle = "rgba(228,232,240,.6)"; g.lineWidth = 3; for (let y = 10; y < s; y += 30) { g.beginPath(); for (let x = 0; x <= s; x += 16) g.lineTo(x, y + ((x / 16) % 2 ? 8 : -8)); g.stroke(); } }
    // funda: banda în cruce, cu lucire
    const rc = RIBBON[p.rib]; const bw = 34; const m = s / 2 - bw / 2;
    const band = (horiz) => { const gr = horiz ? g.createLinearGradient(0, m, 0, m + bw) : g.createLinearGradient(m, 0, m + bw, 0); gr.addColorStop(0, rc); gr.addColorStop(0.45, "#ffffff"); gr.addColorStop(0.55, rc); gr.addColorStop(1, rc); g.fillStyle = gr; g.globalAlpha = 0.95; if (horiz) g.fillRect(0, m, s, bw); else g.fillRect(m, 0, bw, s); g.globalAlpha = 1; g.fillStyle = "rgba(0,0,0,.18)"; if (horiz) { g.fillRect(0, m, s, 2); g.fillRect(0, m + bw - 2, s, 2); } else { g.fillRect(m, 0, 2, s); g.fillRect(m + bw - 2, 0, 2, s); } };
    band(false); band(true);
  });
}
// atlasul cu numerele cadourilor (eticheta aurie)
function numberAtlas() {
  return canvasTex(512, 512, (g) => {
    for (let i = 0; i < N; i++) {
      const cx = (i % 8) * 64 + 32, cy = Math.floor(i / 8) * 64 + 32;
      const r = g.createRadialGradient(cx - 6, cy - 8, 2, cx, cy, 28); r.addColorStop(0, "#5a0f1c"); r.addColorStop(1, "#24060c");
      g.fillStyle = r; g.beginPath(); g.arc(cx, cy, 26, 0, 6.283); g.fill();
      g.lineWidth = 3.5; g.strokeStyle = "#e9c46a"; g.beginPath(); g.arc(cx, cy, 25, 0, 6.283); g.stroke();
      g.fillStyle = "#fff6df"; g.font = "800 25px 'Helvetica Neue', Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(i + 1), cx, cy + 1.5);
    }
  });
}
const radial = (stops) => canvasTex(128, 128, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); stops.forEach(([o, c]) => r.addColorStop(o, c)); g.fillStyle = r; g.fillRect(0, 0, s, s); }, false);
const burstTex = () => canvasTex(256, 256, (g, s) => { g.translate(s / 2, s / 2); for (let i = 0; i < 18; i++) { g.rotate((Math.PI * 2) / 18); const L = i % 2 ? s * 0.32 : s * 0.48; const gr = g.createLinearGradient(0, 0, 0, -L); gr.addColorStop(0, "rgba(255,255,255,.9)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.beginPath(); g.moveTo(-3, 0); g.lineTo(0, -L); g.lineTo(3, 0); g.fill(); } }, false);
function jokerCardTex() {
  return canvasTex(256, 360, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, "#fff1b8"); gr.addColorStop(0.5, "#e7b33f"); gr.addColorStop(1, "#a8761c");
    g.fillStyle = gr; g.beginPath(); g.roundRect ? g.roundRect(6, 6, w - 12, h - 12, 22) : g.rect(6, 6, w - 12, h - 12); g.fill();
    g.strokeStyle = "#4a2b05"; g.lineWidth = 5; g.stroke();
    g.fillStyle = "#3a1f02"; g.textAlign = "center"; g.font = "900 34px 'Helvetica Neue', Arial, sans-serif"; g.fillText("JOKER", w / 2, 72); g.fillText("EXTRA", w / 2, 112);
    g.font = "120px serif"; g.fillText("🃏", w / 2, 250); g.font = "800 22px 'Helvetica Neue', Arial, sans-serif"; g.fillText("dublezi încă un meci", w / 2, 318);
  });
}

// ── particule (scântei, fum, confetti) ──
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
    this.uScale = { value: 300 };
    this.mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: tex }, uScale: this.uScale }, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: "uniform float uScale; attribute float size; attribute vec4 colorA; varying vec4 vC; void main(){ vC=colorA; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=size*uScale/-mv.z; gl_Position=projectionMatrix*mv; }",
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
      this.v[i * 3] *= 0.992; this.v[i * 3 + 2] *= 0.992;
      this.p[i * 3] += this.v[i * 3] * dt; this.p[i * 3 + 1] += this.v[i * 3 + 1] * dt; this.p[i * 3 + 2] += this.v[i * 3 + 2] * dt;
      this.s[i] += this.grow[i] * dt;
      const k = this.life[i] / this.maxLife[i]; const fadeIn = Math.min(1, (this.maxLife[i] - this.life[i]) * 6);
      this.c[i * 4 + 3] = this.a0[i] * Math.min(1, k * 2.2) * fadeIn;
    }
    this.geo.setDrawRange(0, this.n);
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.colorA.needsUpdate = true; this.geo.attributes.size.needsUpdate = true;
  }
}

function at(geo, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  return g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
}
const merged = (parts) => mergeBufferGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)));
function bowGeo() {
  const loop = new THREE.TorusGeometry(0.15, 0.052, 8, 20);
  const tail = new THREE.BoxGeometry(0.075, 0.3, 0.014);
  return merged([
    at(loop.clone(), -0.14, 0.11, 0, 0.25, 0.45, 0.75, 1.15, 0.72, 1),
    at(loop.clone(), 0.14, 0.11, 0, 0.25, -0.45, -0.75, 1.15, 0.72, 1),
    at(new THREE.SphereGeometry(0.075, 12, 10), 0, 0.075, 0),
    at(tail.clone(), -0.09, -0.01, 0.12, -1.25, 0, 0.5),
    at(tail.clone(), 0.09, -0.01, 0.12, -1.25, 0, -0.5),
  ]);
}

// Marmura-oglindă: reflexie ușor încețoșată + vene aurii fine
const MarbleShader = {
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
  vertexShader: "uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW; void main(){ vUv=textureMatrix*vec4(position,1.0); vW=(modelMatrix*vec4(position,1.0)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
  fragmentShader: `uniform vec3 color; uniform sampler2D tDiffuse; varying vec4 vUv; varying vec3 vW;
    float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1.0,0.0)),f.x), mix(h(i+vec2(0.0,1.0)),h(i+vec2(1.0,1.0)),f.x), f.y); }
    float fbm(vec2 p){ return n(p)*0.5+n(p*2.1)*0.25+n(p*4.3)*0.125+n(p*8.7)*0.0625; }
    void main(){
      vec2 q = vW.xz*0.16;
      float vein = 1.0-abs(sin((q.x*1.3+q.y*0.7+fbm(q*1.6)*4.0)*3.1));
      vein = pow(vein, 26.0);
      float cloud = fbm(q*0.9);
      vec4 uv = vUv; uv.xy += (vec2(n(q*5.0), n(q*5.0+7.0))-0.5)*0.006*uv.w;
      float o=0.009*uv.w; vec3 r=texture2DProj(tDiffuse,uv).rgb*0.3;
      r+=texture2DProj(tDiffuse,uv+vec4(o,0.0,0.0,0.0)).rgb*0.175; r+=texture2DProj(tDiffuse,uv-vec4(o,0.0,0.0,0.0)).rgb*0.175;
      r+=texture2DProj(tDiffuse,uv+vec4(0.0,o*1.6,0.0,0.0)).rgb*0.175; r+=texture2DProj(tDiffuse,uv-vec4(0.0,o*1.6,0.0,0.0)).rgb*0.175;
      float d = length(vW.xz); float edge = smoothstep(16.0, 34.0, d);
      vec3 base = color*(0.75+cloud*0.55) + vec3(0.62,0.48,0.22)*vein*0.14;
      float nearCam = smoothstep(6.0, 17.0, vW.z);
      gl_FragColor = vec4(base + r*(0.6-edge*0.45-nearCam*0.32), 1.0);
    }`,
};

// ══════════════════════════════════════════════════════════════════
// MOTORUL 3D
// ══════════════════════════════════════════════════════════════════
export function createGiftHall(container, { onTap, onFirstFrame } = {}) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" }); } catch { return null; }
  if (!renderer.getContext()) return null;
  const LOW = (navigator.hardwareConcurrency || 8) <= 4;
  const PR = Math.min(window.devicePixelRatio || 1, LOW ? 1.25 : 1.7);
  renderer.setPixelRatio(PR);
  renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:pan-y";
  container.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.3, 300);
  camera.layers.enable(1); // stratul 1 = etichete/avatare (nu se reflectă în podea)
  const uTime = { value: 0 }, uScale = { value: 300 }, uDim = { value: 1 };
  const dot = radial([[0, "rgba(255,255,255,1)"], [0.25, "rgba(255,255,255,.8)"], [0.5, "rgba(255,255,255,.18)"], [1, "rgba(255,255,255,0)"]]);
  const soft = radial([[0, "rgba(255,255,255,.6)"], [0.5, "rgba(255,255,255,.22)"], [1, "rgba(255,255,255,0)"]]);
  const glow = radial([[0, "rgba(255,255,255,.95)"], [0.18, "rgba(255,255,255,.4)"], [1, "rgba(255,255,255,0)"]]);
  const burst = burstTex();
  const disposables = [dot, soft, glow, burst];

  // mediul de reflexie (pentru globuri, stea, fundă)
  const envScene = new THREE.Scene();
  const es = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true }));
  { const p = es.geometry.attributes.position; const col = []; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 10, x = p.getX(i) / 10; const c = new THREE.Color().lerpColors(C("#0d1230"), C("#ffd29a"), Math.max(0, y) ** 0.8); const hot = Math.max(0, Math.sin(x * 9) * Math.sin(y * 7)) ** 18; c.r += hot * 3; c.g += hot * 2.4; c.b += hot * 1.4; col.push(c.r, c.g, c.b); } es.geometry.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); }
  envScene.add(es);
  const pm = new THREE.PMREMGenerator(renderer); const envMap = pm.fromScene(envScene, 0.03).texture; pm.dispose();
  es.geometry.dispose(); es.material.dispose();

  // luminițe care sclipesc
  function fairy(points, colors, size = 0.2, tw = 0.6, mult = 2.2) {
    const n = points.length; const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), ph = new Float32Array(n);
    points.forEach((p, i) => { pos.set([p.x, p.y, p.z], i * 3); const c = C(colors[i % colors.length]); col.set([c.r * mult, c.g * mult, c.b * mult], i * 3); ph[i] = Math.random(); });
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setAttribute("phase", new THREE.BufferAttribute(ph, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { map: { value: dot }, uTime, uScale, uDim, uSize: { value: size }, uTw: { value: tw } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: "uniform float uTime; uniform float uScale; uniform float uSize; uniform float uTw; uniform float uDim; attribute vec3 color; attribute float phase; varying vec3 vC; void main(){ float s=sin(uTime*(1.2+phase*2.4)+phase*40.0)*0.5+0.5; float k=mix(1.0,0.3+0.95*s,uTw); vC=color*k*uDim; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=uSize*uScale*(0.8+0.35*k)/-mv.z; gl_Position=projectionMatrix*mv; }",
      fragmentShader: "uniform sampler2D map; varying vec3 vC; void main(){ float a=texture2D(map,gl_PointCoord).a; gl_FragColor=vec4(vC*a,a); }",
    });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; return pts;
  }
  const std = (c, r = 0.8, m = 0, extra = {}) => new THREE.MeshStandardMaterial({ color: C(c), roughness: r, metalness: m, envMap, envMapIntensity: 0.7, ...extra });

  // ── fundal, ceață, lumini ──
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(120, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: C("#05061a") }, mid: { value: C("#1a0f2e") }, low: { value: C("#120a12") } },
    vertexShader: "varying vec3 vP; void main(){ vP=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
    fragmentShader: "uniform vec3 top; uniform vec3 mid; uniform vec3 low; varying vec3 vP; void main(){ float h=vP.y; vec3 c = h>0.0 ? mix(mid,top,pow(clamp(h*1.6,0.0,1.0),0.7)) : mix(mid,low,clamp(-h*3.0,0.0,1.0)); gl_FragColor=vec4(c,1.0); }",
  })));
  scene.fog = new THREE.FogExp2(C("#0a0918"), 0.021);
  const hemi = new THREE.HemisphereLight(C("#8796ff"), C("#2a140c"), 0.42); scene.add(hemi);
  const treeLight = new THREE.PointLight(C("#ffb25a"), 2.3, 36, 1.5); treeLight.position.set(0, 5.6, 2.4); scene.add(treeLight);
  const fill = new THREE.PointLight(C("#ffe9cf"), 1.05, 42, 1.6); fill.position.set(0, 8, 17); scene.add(fill);
  const rim = new THREE.DirectionalLight(C("#a9b8ff"), 0.4); rim.position.set(-10, 18, -14); scene.add(rim);

  // ── podeaua de marmură-oglindă ──
  const floorGeo = new THREE.CircleGeometry(40, 96);
  const floor = new Reflector(floorGeo, { shader: MarbleShader, color: C("#0b0c16"), clipBias: 0.003, multisample: 0, textureWidth: 512, textureHeight: 512 });
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  // lumina caldă de sub brad, pe podea
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), new THREE.MeshBasicMaterial({ map: soft, color: C("#ff9a3c"), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = 0.02; scene.add(m); }

  // ── sala: coloane de marmură cu inele aurii, ferestre cu aurore, ghirlande ──
  const COLS = []; for (let i = 0; i < 12; i++) { const th = THREE.MathUtils.degToRad(58 + (i * (360 - 116)) / 11); COLS.push(th); }
  const colR = 19.6;
  const colGeo = merged([at(new THREE.BoxGeometry(2.0, 0.7, 2.0), 0, 0.35, 0), at(new THREE.CylinderGeometry(0.72, 0.8, 15.2, 28, 1), 0, 8.3, 0), at(new THREE.BoxGeometry(2.1, 0.8, 2.1), 0, 16.3, 0)]);
  const colMesh = new THREE.InstancedMesh(colGeo, std("#d8d0c0", 0.32, 0.05, { envMapIntensity: 0.55 }), COLS.length);
  const ringGeo = merged([at(new THREE.TorusGeometry(0.82, 0.07, 8, 32), 0, 0.95, 0, Math.PI / 2), at(new THREE.TorusGeometry(0.76, 0.06, 8, 32), 0, 15.55, 0, Math.PI / 2), at(new THREE.TorusGeometry(0.75, 0.05, 8, 32), 0, 8.3, 0, Math.PI / 2)]);
  const ringMesh = new THREE.InstancedMesh(ringGeo, std("#e7bd5c", 0.25, 1, { emissive: C("#3a2405"), envMapIntensity: 1.3 }), COLS.length);
  const m4 = new THREE.Matrix4();
  COLS.forEach((th, i) => { m4.makeTranslation(Math.sin(th) * colR, 0, Math.cos(th) * colR); colMesh.setMatrixAt(i, m4); ringMesh.setMatrixAt(i, m4); });
  scene.add(colMesh, ringMesh);
  // ferestre arcuite cu aurora boreală și zăpadă care cade afară
  const winMat = new THREE.ShaderMaterial({
    uniforms: { uTime, uDim }, fog: false, depthWrite: true,
    vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
    fragmentShader: `uniform float uTime; uniform float uDim; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      void main(){
        vec2 uv=vUv; vec2 c=vec2(uv.x-0.5, uv.y-0.78);
        float archMask = uv.y<0.78 ? step(abs(uv.x-0.5),0.5) : step(length(vec2(c.x, c.y*1.75)), 0.5);
        if(archMask<0.5) discard;
        vec3 sky = mix(vec3(0.01,0.015,0.06), vec3(0.02,0.04,0.12), uv.y);
        float x=uv.x*3.0+uTime*0.05;
        float curtain = (sin(x*5.0+uTime*0.6+sin(uv.y*6.0+uTime*0.3)*1.5)*0.5+0.5);
        float band = smoothstep(0.35,0.7,uv.y)*(1.0-smoothstep(0.75,1.0,uv.y));
        float rays = 0.6+0.4*sin(uv.x*90.0+uTime*1.2+sin(uv.x*12.0)*2.0);
        vec3 aur = mix(vec3(0.15,1.0,0.6), vec3(0.6,0.35,1.0), smoothstep(0.5,0.9,uv.y));
        vec3 col = sky + aur*pow(curtain,1.6)*band*rays*0.55;
        vec2 sp = floor(vec2(uv.x*60.0, uv.y*90.0 + uTime*4.0));
        float star = step(0.985, h(sp)) * (0.5+0.5*sin(uTime*3.0+h(sp)*20.0));
        col += vec3(0.9,0.95,1.0)*star*0.6;
        float sx = fract(uv.x*14.0 + sin(uv.y*3.0+uTime)*0.08); float sy = fract(uv.y*9.0 + uTime*0.35 + h(vec2(floor(uv.x*14.0),1.0)));
        col += vec3(0.85,0.9,1.0)*smoothstep(0.08,0.0,length(vec2(sx-0.5,(sy-0.5)*1.4)))*0.55;
        float mull = step(abs(uv.x-0.5),0.012) + step(abs(uv.y-0.33),0.008)*step(uv.y,0.78) + step(abs(uv.y-0.62),0.008)*step(uv.y,0.78);
        float frame = step(0.47, abs(uv.x-0.5)) * step(uv.y,0.78);
        col = mix(col, vec3(0.55,0.42,0.18), clamp(mull+frame,0.0,1.0)*0.85);
        gl_FragColor=vec4(col*uDim,1.0);
      }`,
  });
  const winGeo = new THREE.PlaneGeometry(3.3, 11.8);
  for (let i = 0; i < COLS.length - 1; i++) { const th = (COLS[i] + COLS[i + 1]) / 2; const w = new THREE.Mesh(winGeo, winMat); w.position.set(Math.sin(th) * (colR + 0.6), 7.5, Math.cos(th) * (colR + 0.6)); w.lookAt(0, 7.5, 0); scene.add(w); }
  // ghirlande de lumini între capiteluri
  { const pts = []; for (let i = 0; i < COLS.length - 1; i++) { const a = COLS[i], b = COLS[i + 1]; for (let k = 0; k <= 26; k++) { const t = k / 26; const th = a + (b - a) * t; const y = 15.2 - Math.sin(t * Math.PI) * 2.1; pts.push(new THREE.Vector3(Math.sin(th) * (colR - 0.4), y, Math.cos(th) * (colR - 0.4))); } } scene.add(fairy(pts, ["#ffd79a", "#fff1d6", "#ffbf6a"], 0.34, 0.8, 2.1)); }

  // ── bradul uriaș ──
  const tree = new THREE.Group(); scene.add(tree);
  const TIERS = 9; const tierInfo = [];
  { const parts = [];
    for (let k = 0; k < TIERS; k++) {
      const f = k / (TIERS - 1); const yb = 0.85 + k * 1.3; const h = 2.75 - f * 0.95; const r = 4.25 * (1 - f * 0.85) + 0.32;
      tierInfo.push({ yb, h, r });
      const g = new THREE.ConeGeometry(r, h, 84, 6, true); const p = g.attributes.position; const col = [];
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const v = (y + h / 2) / h; const ang = Math.atan2(z, x);
        const saw = Math.abs((((ang * 15) / Math.PI) % 2 + 2) % 2 - 1);
        const jag = (1 - v) * (0.2 * saw + 0.07 * Math.sin(ang * 41 + k * 3));
        const rr = Math.hypot(x, z); const sc = rr > 1e-4 ? 1 + jag : 1;
        p.setXYZ(i, x * sc, y - (1 - v) * (1 - saw) * 0.26, z * sc);
        const c = new THREE.Color().lerpColors(C("#06200f"), C("#1f5a31"), Math.pow(1 - v, 0.8) * (0.55 + saw * 0.45));
        if (v < 0.12 && saw > 0.7) c.lerp(C("#cfe0f5"), 0.35);
        col.push(c.r, c.g, c.b);
      }
      g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.translate(0, yb + h / 2, 0); g.computeVertexNormals(); parts.push(g);
    }
    const tg = merged(parts);
    tree.add(new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.04, envMap, envMapIntensity: 0.35 })));
  }
  // smocuri de crengi (o singură desenare) — rup silueta de con și dau volum
  { const tuft = new THREE.ConeGeometry(0.4, 1.0, 7, 1); tuft.translate(0, -0.5, 0); { const p = tuft.attributes.position; const col = []; for (let i = 0; i < p.count; i++) { const v = -p.getY(i); const c = new THREE.Color().lerpColors(C("#0a2a15"), C("#2e7040"), v); col.push(c.r, c.g, c.b); } tuft.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); }
    const n = LOW ? 260 : 420; const im = new THREE.InstancedMesh(tuft, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, envMap, envMapIntensity: 0.3 }), n);
    const q = new THREE.Quaternion(), eu = new THREE.Euler(), cc = new THREE.Color();
    for (let i = 0; i < n; i++) { const k = Math.floor(Math.random() * TIERS); const t = tierInfo[k]; const v = 0.04 + Math.random() * 0.8; const ang = Math.random() * 6.283; const y = t.yb + v * t.h; const rr = t.r * (1 - v) * 0.98; const sc = (0.7 + Math.random() * 0.6) * (1 - k / (TIERS + 2));
      eu.set(0, -ang + Math.PI / 2, 0, "YXZ"); q.setFromEuler(eu); const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -(1.05 + Math.random() * 0.35)); q.multiply(tilt);
      m4.compose(new THREE.Vector3(Math.cos(ang) * rr, y, Math.sin(ang) * rr), q, new THREE.Vector3(sc, sc * (0.9 + Math.random() * 0.4), sc)); im.setMatrixAt(i, m4); im.setColorAt(i, cc.setScalar(0.75 + Math.random() * 0.5)); }
    tree.add(im); }
  const treeR = (y) => { for (let k = TIERS - 1; k >= 0; k--) { const t = tierInfo[k]; if (y >= t.yb) { const v = clamp01((y - t.yb) / t.h); return t.r * (1 - v) * 1.05; } } return tierInfo[0].r; };
  // (fără capace jos: o față lipită de podeaua-oglindă ar apărea ca o pată în reflexie)
  tree.add(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 1.4, 16, 1, true), std("#3b2414", 0.9)).translateY(0.7));
  // podiumul de catifea cu margine aurie
  { const vel = std("#4a0b16", 0.92, 0, { envMapIntensity: 0.25 }); tree.add(new THREE.Mesh(new THREE.CylinderGeometry(5.0, 5.25, 0.42, 72, 1, true), vel).translateY(0.21));
    const top = new THREE.Mesh(new THREE.CircleGeometry(5.0, 72), vel); top.rotation.x = -Math.PI / 2; top.position.y = 0.42; tree.add(top); }
  { const tr = new THREE.Mesh(new THREE.TorusGeometry(5.03, 0.07, 10, 96), std("#e9bf5e", 0.22, 1, { emissive: C("#5a3a08"), envMapIntensity: 1.4 })); tr.rotation.x = Math.PI / 2; tr.position.y = 0.43; tree.add(tr); }
  // globuri metalice
  { const n = 120; const im = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshStandardMaterial({ roughness: 0.16, metalness: 0.95, envMap, envMapIntensity: 1.6 }), n);
    const pal = [C("#b5122b"), C("#e3b04a"), C("#efe0c0"), C("#b5122b"), C("#e3b04a"), C("#7a1d6b")];
    for (let i = 0; i < n; i++) { const k = Math.floor(Math.random() * TIERS); const t = tierInfo[k]; const v = 0.05 + Math.random() * 0.55; const ang = Math.random() * 6.283; const y = t.yb + v * t.h * 0.95; const rr = t.r * (1 - v) * 1.06 + 0.06; const s = 0.15 + Math.random() * 0.1;
      m4.compose(new THREE.Vector3(Math.cos(ang) * rr, y - 0.15, Math.sin(ang) * rr), new THREE.Quaternion(), new THREE.Vector3(s, s, s)); im.setMatrixAt(i, m4); im.setColorAt(i, pal[i % pal.length]); }
    tree.add(im); }
  // luminițele bradului: o ghirlandă în spirală + sclipiri
  { const pts = []; const cols = []; const M = LOW ? 760 : 1100; for (let i = 0; i < M; i++) { const t = i / M; const y = 1.0 + t * 11.6; const ang = t * Math.PI * 2 * 10.5; const rr = treeR(y) * 1.04 + 0.12; pts.push(new THREE.Vector3(Math.cos(ang) * rr, y - 0.1, Math.sin(ang) * rr)); }
    for (let i = 0; i < 260; i++) { const y = 1 + Math.random() * 11.4; const ang = Math.random() * 6.283; const rr = treeR(y) * (0.9 + Math.random() * 0.12); pts.push(new THREE.Vector3(Math.cos(ang) * rr, y, Math.sin(ang) * rr)); }
    pts.forEach((_, i) => cols.push(i % 9 === 0 ? "#ff6b4a" : i % 4 === 0 ? "#ffc85a" : "#ffe2b0"));
    tree.add(fairy(pts, cols, 0.22, 0.75, 2.6)); }
  // ghirlande de mărgele aurii, căzute în valuri pe brad
  { const pts = []; for (let w = 0; w < 3; w++) { for (let i = 0; i < 230; i++) { const t = i / 230; const y0 = 2.0 + w * 3.4 + t * 2.6; const ang = t * Math.PI * 2 * 1.15 + w * 2.1; const sagY = y0 - Math.abs(Math.sin(t * Math.PI * 6)) * 0.45; const rr = treeR(sagY) * 1.08 + 0.18; pts.push(new THREE.Vector3(Math.cos(ang) * rr, sagY, Math.sin(ang) * rr)); } }
    tree.add(fairy(pts, ["#f3c35a", "#ffe0a0"], 0.1, 0.15, 1.5)); }
  // aura caldă din spatele bradului
  { const a = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: C("#ff9a3c"), blending: THREE.AdditiveBlending, transparent: true, opacity: 0.32, depthWrite: false, fog: false })); a.scale.set(22, 22, 1); a.position.set(0, 7, -3.5); scene.add(a); }
  // razele de lumină care intră pe ferestre
  { const sh = new THREE.ShaderMaterial({ uniforms: { uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
      fragmentShader: "uniform float uTime; varying vec2 vUv; void main(){ float f=smoothstep(0.0,0.35,vUv.y)*(1.0-smoothstep(0.55,1.0,vUv.y))*smoothstep(0.0,0.3,vUv.x)*(1.0-smoothstep(0.7,1.0,vUv.x)); float s=0.7+0.3*sin(vUv.x*20.0+uTime*0.4); gl_FragColor=vec4(vec3(0.55,0.75,1.0)*f*s*0.16, f*0.16); }" });
    [-1, 1].forEach((sd) => [0.9, 1.25].forEach((th0) => { const th = Math.PI + sd * th0; const m = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 26), sh); m.position.set(Math.sin(th) * 12, 8, Math.cos(th) * 12); m.lookAt(0, 8, 0); m.rotateZ(sd * 0.55); scene.add(m); })); }
  // steaua din vârf
  const starG = new THREE.Group(); starG.position.set(0, 13.55, 0); tree.add(starG);
  { const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.42 : 1; const a = Math.PI / 2 + (i * Math.PI) / 5; if (i) sh.lineTo(Math.cos(a) * r, Math.sin(a) * r); else sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    const sg = new THREE.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.07, bevelSegments: 2 }); sg.center();
    const st = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: C("#ffd25e"), emissive: C("#ffb43a"), emissiveIntensity: 1.7, metalness: 0.75, roughness: 0.25, envMap })); st.scale.setScalar(0.78); starG.add(st);
    const sGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: C("#ffcf6a"), blending: THREE.AdditiveBlending, transparent: true, opacity: 0.9, depthWrite: false, fog: false })); sGlow.scale.set(6, 6, 1); starG.add(sGlow);
    const sRays = new THREE.Sprite(new THREE.SpriteMaterial({ map: burst, color: C("#ffe6a8"), blending: THREE.AdditiveBlending, transparent: true, opacity: 0.55, depthWrite: false, fog: false })); sRays.scale.set(7.5, 7.5, 1); starG.add(sRays);
    starG.userData = { st, sRays }; }
  // praf auriu care plutește prin sală
  const DUST = 380; const dustGeo = new THREE.BufferGeometry(); const dustP = new Float32Array(DUST * 3);
  for (let i = 0; i < DUST; i++) { const a = Math.random() * 6.283, r = 2 + Math.random() * 15; dustP.set([Math.cos(a) * r, Math.random() * 16, Math.sin(a) * r], i * 3); }
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustP, 3));
  const dustMat = new THREE.ShaderMaterial({ uniforms: { map: { value: dot }, uScale, uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "uniform float uScale; uniform float uTime; varying float vA; void main(){ vec3 p=position; p.y=mod(p.y+uTime*0.25,16.0); p.x+=sin(uTime*0.4+position.z)*0.4; vA=0.35+0.35*sin(uTime*2.0+position.x*3.0); vec4 mv=modelViewMatrix*vec4(p,1.0); gl_PointSize=0.09*uScale/-mv.z; gl_Position=projectionMatrix*mv; }",
    fragmentShader: "uniform sampler2D map; varying float vA; void main(){ float a=texture2D(map,gl_PointCoord).a*vA; gl_FragColor=vec4(vec3(1.0,0.82,0.45)*a*1.6,a); }" });
  const dust = new THREE.Points(dustGeo, dustMat); dust.frustumCulled = false; scene.add(dust);

  // zăpadă magică, aproape de cameră — dă adâncime
  const FL = LOW ? 160 : 260; const flGeo = new THREE.BufferGeometry(); const flP = new Float32Array(FL * 3), flS = new Float32Array(FL);
  for (let i = 0; i < FL; i++) { flP.set([(Math.random() - 0.5) * 22, Math.random() * 14, 2 + Math.random() * 14], i * 3); flS[i] = 0.05 + Math.random() * 0.09; }
  flGeo.setAttribute("position", new THREE.BufferAttribute(flP, 3)); flGeo.setAttribute("sz", new THREE.BufferAttribute(flS, 1));
  const flakes = new THREE.Points(flGeo, new THREE.ShaderMaterial({ uniforms: { map: { value: soft }, uScale, uTime }, transparent: true, depthWrite: false,
    vertexShader: "uniform float uScale; uniform float uTime; attribute float sz; varying float vA; void main(){ vec3 p=position; float sp=0.35+sz*4.0; p.y=mod(p.y-uTime*sp,14.0); p.x+=sin(uTime*0.6+position.z*1.7)*0.5; vA=0.55; vec4 mv=modelViewMatrix*vec4(p,1.0); gl_PointSize=sz*uScale/-mv.z; gl_Position=projectionMatrix*mv; }",
    fragmentShader: "uniform sampler2D map; varying float vA; void main(){ float a=texture2D(map,gl_PointCoord).a*vA*1.6; gl_FragColor=vec4(vec3(1.0,0.98,0.95)*a,a); }" }));
  flakes.frustumCulled = false; flakes.layers.set(1); scene.add(flakes);

  // ── cadourile ──
  const papers = PAPERS.map((p) => paperTex(p)); disposables.push(...papers);
  const paperMats = PAPERS.map((p, i) => new THREE.MeshStandardMaterial({ map: papers[i], roughness: p.pat === "foil" ? 0.3 : 0.5, metalness: p.pat === "foil" ? 0.55 : 0.12, envMap, envMapIntensity: 0.85 }));
  const ribMats = { gold: std("#e8c15a", 0.28, 0.85, { envMapIntensity: 1.3 }), silver: std("#e4e8f0", 0.3, 0.8, { envMapIntensity: 1.3 }), red: std("#c8142c", 0.4, 0.25) };
  const bodyGeo = new RoundedBoxGeometry(GS, BODY_H, GS, 3, 0.06); bodyGeo.translate(0, 0, 0);
  const lidGeo = new RoundedBoxGeometry(GS * 1.07, GS * 0.2, GS * 1.07, 3, 0.05); lidGeo.translate(0, BODY_H / 2 + GS * 0.04, 0);
  const bowG = bowGeo(); bowG.translate(0, BODY_H / 2 + GS * 0.14, 0);
  // fiecare cadou: hârtie (perm), panglică după hârtie
  const perm = Array.from({ length: N }, (_, i) => (i * 5 + Math.floor(i / 8)) % PAPERS.length);
  const byPaper = PAPERS.map(() => []); perm.forEach((p, i) => byPaper[p].push(i));
  const ribKeys = ["gold", "silver", "red"]; const byRib = { gold: [], silver: [], red: [] }; perm.forEach((p, i) => byRib[PAPERS[p].rib].push(i));
  const slotIn = new Array(N); byPaper.forEach((arr) => arr.forEach((g, k) => { slotIn[g] = k; }));
  const ribSlot = new Array(N); ribKeys.forEach((k) => byRib[k].forEach((g, j) => { ribSlot[g] = j; }));
  const bodies = byPaper.map((arr, p) => { const m = new THREE.InstancedMesh(bodyGeo, paperMats[p], Math.max(1, arr.length)); m.frustumCulled = false; scene.add(m); return m; });
  const lids = byPaper.map((arr, p) => { const m = new THREE.InstancedMesh(lidGeo, paperMats[p], Math.max(1, arr.length)); m.frustumCulled = false; scene.add(m); return m; });
  const bows = {}; ribKeys.forEach((k) => { const m = new THREE.InstancedMesh(bowG, ribMats[k], Math.max(1, byRib[k].length)); m.frustumCulled = false; scene.add(m); bows[k] = m; });
  // lumina din cadourile deschise
  const innerGeo = new THREE.PlaneGeometry(GS * 0.86, GS * 0.86); innerGeo.rotateX(-Math.PI / 2); innerGeo.translate(0, BODY_H / 2 + 0.005, 0);
  const inner = new THREE.InstancedMesh(innerGeo, new THREE.MeshBasicMaterial({ map: soft, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), N); inner.frustumCulled = false; scene.add(inner);
  for (let i = 0; i < N; i++) inner.setColorAt(i, new THREE.Color(0, 0, 0));
  // ținte invizibile pentru atingere
  const proxy = new THREE.InstancedMesh(new THREE.BoxGeometry(GS * 1.5, GS * 1.6, GS * 1.5), new THREE.MeshBasicMaterial({ visible: false }), N); scene.add(proxy);
  // halouri (cadouri disponibile / al meu / deschise)
  const haloGeo = new THREE.BufferGeometry(); const haloP = new Float32Array(N * 3), haloC = new Float32Array(N * 4);
  haloGeo.setAttribute("position", new THREE.BufferAttribute(haloP, 3).setUsage(THREE.DynamicDrawUsage)); haloGeo.setAttribute("colorA", new THREE.BufferAttribute(haloC, 4).setUsage(THREE.DynamicDrawUsage));
  const halos = new THREE.Points(haloGeo, new THREE.ShaderMaterial({ uniforms: { map: { value: soft }, uScale, uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "uniform float uScale; uniform float uTime; attribute vec4 colorA; varying vec4 vC; void main(){ vC=colorA; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=2.6*uScale/-mv.z; gl_Position=projectionMatrix*mv; }",
    fragmentShader: "uniform sampler2D map; varying vec4 vC; void main(){ float a=texture2D(map,gl_PointCoord).a*vC.a; gl_FragColor=vec4(vC.rgb*a,a); }" }));
  halos.frustumCulled = false; scene.add(halos);
  // etichetele cu numere (o singură desenare pentru toate)
  const atlas = numberAtlas(); disposables.push(atlas);
  const tagGeo = new THREE.BufferGeometry(); const tagP = new Float32Array(N * 3), tagCell = new Float32Array(N), tagA = new Float32Array(N);
  for (let i = 0; i < N; i++) { tagCell[i] = i; tagA[i] = 1; }
  tagGeo.setAttribute("position", new THREE.BufferAttribute(tagP, 3).setUsage(THREE.DynamicDrawUsage)); tagGeo.setAttribute("cell", new THREE.BufferAttribute(tagCell, 1)); tagGeo.setAttribute("alpha", new THREE.BufferAttribute(tagA, 1).setUsage(THREE.DynamicDrawUsage));
  const tags = new THREE.Points(tagGeo, new THREE.ShaderMaterial({ uniforms: { map: { value: atlas }, uScale }, transparent: true, depthWrite: false,
    vertexShader: "uniform float uScale; attribute float cell; attribute float alpha; varying vec2 vCell; varying float vA; void main(){ vCell=vec2(mod(cell,8.0), floor(cell/8.0)); vA=alpha; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=0.5*uScale/-mv.z; gl_Position=projectionMatrix*mv; }",
    fragmentShader: "uniform sampler2D map; varying vec2 vCell; varying float vA; void main(){ vec2 uv=vec2((vCell.x+gl_PointCoord.x)/8.0, 1.0-(vCell.y+gl_PointCoord.y)/8.0); vec4 t=texture2D(map,uv); if(t.a*vA<0.05) discard; gl_FragColor=vec4(t.rgb, t.a*vA); }" }));
  tags.frustumCulled = false; tags.layers.set(1); scene.add(tags);

  // starea fiecărui cadou
  const G = Array.from({ length: N }, (_, i) => ({ i, st: "closed", tier: null, open: 0, sprite: null, key: "", clickable: false, mine: false, hidden: false, world: new THREE.Vector3() }));

  // avatar + valoare, desenate într-o singură imagine
  function ownerSprite(g, info) {
    const cv = document.createElement("canvas"); cv.width = 160; cv.height = 190; const x = cv.getContext("2d");
    const tex = new THREE.CanvasTexture(cv); tex.encoding = THREE.sRGBEncoding;
    const T = TIER[info.tier] || TIER.low;
    const draw = (img) => {
      x.clearRect(0, 0, 160, 190);
      if (info.owner) {
        x.save(); x.beginPath(); x.arc(80, 70, 56, 0, 6.283); x.closePath(); x.fillStyle = "#1b1426"; x.fill(); x.clip();
        if (img) { x.drawImage(img, 24, 14, 112, 112); if (info.refused) { const d = x.getImageData(24, 14, 112, 112); for (let k = 0; k < d.data.length; k += 4) { const l = d.data[k] * 0.3 + d.data[k + 1] * 0.59 + d.data[k + 2] * 0.11; d.data[k] = d.data[k + 1] = d.data[k + 2] = l * 0.7; } x.putImageData(d, 24, 14); } }
        else { x.fillStyle = "#f3e7cf"; x.font = "800 54px 'Helvetica Neue', Arial, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText((info.owner.name || "?").charAt(0).toUpperCase(), 80, 74); }
        x.restore();
        x.lineWidth = 7; x.strokeStyle = info.refused ? "#6b5a5a" : info.mine ? "#8be86a" : T.ring; x.beginPath(); x.arc(80, 70, 57, 0, 6.283); x.stroke();
        if (info.refused) { x.strokeStyle = "#ff5a5f"; x.lineWidth = 8; x.beginPath(); x.moveTo(36, 30); x.lineTo(124, 110); x.stroke(); }
      }
      const label = info.tier === "joker" ? "JOKER" : `${info.value}p`; const py = info.owner ? 140 : 70;
      x.font = "900 30px 'Helvetica Neue', Arial, sans-serif"; const tw = Math.max(70, x.measureText(label).width + 30);
      x.fillStyle = info.refused ? "rgba(40,30,34,.92)" : info.tier === "zero" ? "rgba(10,16,12,.95)" : "rgba(14,12,26,.92)";
      x.beginPath(); if (x.roundRect) x.roundRect(80 - tw / 2, py - 22, tw, 44, 22); else x.rect(80 - tw / 2, py - 22, tw, 44); x.fill();
      x.lineWidth = 3; x.strokeStyle = info.refused ? "#6b5a5a" : T.col; x.stroke();
      x.fillStyle = info.refused ? "#9a8b8b" : info.tier === "zero" ? "#7dff9a" : T.col; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(label, 80, py + 1);
      if (info.refused) { x.strokeStyle = "#ff5a5f"; x.lineWidth = 3; x.beginPath(); x.moveTo(80 - tw / 2 + 10, py); x.lineTo(80 + tw / 2 - 10, py); x.stroke(); }
      tex.needsUpdate = true;
    };
    draw(null);
    if (info.owner?.avatarUrl) { const img = new Image(); img.onload = () => { if (g.sprite && g.sprite.material.map === tex) draw(img); }; img.src = info.owner.avatarUrl; }
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
    const s = info.owner ? 1.45 : 1.05; spr.scale.set(s, s * (info.owner ? 190 / 160 : 0.45), 1); spr.layers.set(1); spr.renderOrder = 5;
    return spr;
  }
  let lastList = null;
  function setGifts(list) {
    lastList = list;
    list.forEach((info, i) => {
      const g = G[i]; if (!g || g.hidden) return;
      g.st = info.state; g.tier = info.tier || null; g.clickable = !!info.clickable; g.mine = !!info.mine;
      const key = info.state === "closed" ? "" : `${info.state}|${info.value}|${info.owner?.avatarUrl || ""}|${info.owner?.name || ""}|${info.refused ? 1 : 0}|${info.mine ? 1 : 0}`;
      if (key !== g.key) {
        if (g.sprite) { scene.remove(g.sprite); g.sprite.material.map.dispose(); g.sprite.material.dispose(); g.sprite = null; }
        g.key = key;
        if (key) { g.sprite = ownerSprite(g, info); scene.add(g.sprite); }
      }
      const c = info.state === "closed" ? [0, 0, 0] : TIER[info.tier]?.rgb || [1, 1, 1];
      const k = info.refused ? 0.25 : info.state === "revealed" ? 0.5 : 1.4;
      inner.setColorAt(i, new THREE.Color(c[0] * k, c[1] * k, c[2] * k));
    });
    if (inner.instanceColor) inner.instanceColor.needsUpdate = true;
  }

  // ── cinematica deschiderii (un cadou detaliat, separat) ──
  const sparks = new Particles(1400, dot, true); const smoke = new Particles(260, soft, false); const fire = new Particles(360, dot, true);
  [sparks.points, smoke.points, fire.points].forEach((p) => scene.add(p));
  [sparks, smoke, fire].forEach((p) => { p.uScale = uScale; p.mat.uniforms.uScale = uScale; });
  const beamMat = new THREE.ShaderMaterial({ uniforms: { col: { value: new THREE.Color(1, 0.8, 0.4) }, a: { value: 0 }, uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
    fragmentShader: "uniform vec3 col; uniform float a; uniform float uTime; varying vec2 vUv; void main(){ float f=pow(1.0-vUv.y,1.6); float s=0.75+0.25*sin(vUv.x*40.0+uTime*6.0+vUv.y*10.0); gl_FragColor=vec4(col*1.6, f*s*a); }" });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.42, 9, 32, 1, true).translate(0, 4.5, 0), beamMat); beam.visible = false; scene.add(beam);
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, fog: false })); flash.scale.set(9, 9, 1); scene.add(flash);
  const rays = new THREE.Sprite(new THREE.SpriteMaterial({ map: burst, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, fog: false })); rays.scale.set(8, 8, 1); scene.add(rays);
  const coalGeo = new THREE.DodecahedronGeometry(0.15, 0); const coalMat = std("#151515", 0.95, 0, { emissive: C("#3a1404"), envMapIntensity: 0.2 });
  const jokerTex = jokerCardTex(); disposables.push(jokerTex);
  const S = { rot: -0.35, rotVel: 0, rotTarget: null, lastInput: 0, cine: null, camPos: new THREE.Vector3(...CAM_HOME.pos), camLook: new THREE.Vector3(...CAM_HOME.look), shake: 0, t0: performance.now(), paused: false };

  function buildDetail(i) {
    const p = perm[i]; const grp = new THREE.Group();
    const body = new THREE.Mesh(bodyGeo, paperMats[p]); const lid = new THREE.Mesh(lidGeo, paperMats[p]); const bow = new THREE.Mesh(bowG, ribMats[PAPERS[p].rib]);
    const lidPivot = new THREE.Group(); lidPivot.add(lid, bow); grp.add(body, lidPivot);
    const leak = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, fog: false })); leak.scale.set(1.5, 0.55, 1); leak.position.set(0, BODY_H / 2 + 0.02, GS * 0.5); grp.add(leak);
    // lumina din interior, după ce sare capacul
    const glowIn = new THREE.Mesh(innerGeo, new THREE.MeshBasicMaterial({ map: soft, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0 })); glowIn.position.y = 0.01; grp.add(glowIn);
    scene.add(grp); return { grp, body, lid, bow, lidPivot, leak, glowIn };
  }
  function freeDetail(d) { if (!d) return; scene.remove(d.grp); d.leak.material.dispose(); d.glowIn.material.dispose(); }
  function worldOf(i, rot, out) { const s = slotOf(i); const a = s.a + rot; return out.set(Math.sin(a) * s.r, s.y, Math.cos(a) * s.r); }
  const nearestRot = (a) => { const want = -a; let r = want; while (r - S.rot > Math.PI) r -= Math.PI * 2; while (r - S.rot < -Math.PI) r += Math.PI * 2; return r; };

  function open(i, tier, { onPop } = {}) {
    if (S.cine) finishCine(true);
    const g = G[i]; g.hidden = true;
    const s = slotOf(i); S.rotTarget = nearestRot(s.a); S.rotVel = 0;
    S.cine = { i, tier, t0: performance.now(), onPop, phase: "turn", d: null, popped: false, coal: [], card: null };
    return 2550;
  }
  function closeReveal() { if (S.cine && S.cine.phase === "hold") { S.cine.phase = "back"; S.cine.tb = performance.now(); S.cine.from = S.cine.d.grp.position.clone(); } }
  function finishCine(force) {
    const c = S.cine; if (!c) return;
    freeDetail(c.d); c.coal.forEach((m) => scene.remove(m)); if (c.card) { scene.remove(c.card.grp); c.card.mat.dispose(); c.card.glowS.material.dispose(); }
    beam.visible = false; flash.material.opacity = 0; rays.material.opacity = 0;
    G[c.i].hidden = false; S.cine = null; S.rotTarget = null; uDim.value = 1;
    if (lastList && !force) setGifts(lastList); // starea venită cât timp cadoul era în cinematică
  }

  // ── atingere / rotire ──
  const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2();
  let ptr = null;
  const onDown = (e) => { ptr = { x: e.clientX, y: e.clientY, t: performance.now(), lastX: e.clientX, moved: false, h: false }; S.lastInput = performance.now(); };
  const onMove = (e) => {
    if (!ptr) return; const dx = e.clientX - ptr.lastX; const tx = e.clientX - ptr.x, ty = e.clientY - ptr.y;
    if (!ptr.h && Math.abs(tx) > 8 && Math.abs(tx) > Math.abs(ty)) ptr.h = true;
    if (Math.abs(tx) > 8 || Math.abs(ty) > 8) ptr.moved = true;
    if (ptr.h && !S.cine) { S.rot += dx * 0.0085; S.rotVel = dx * 0.0085 * 60; S.rotTarget = null; }
    ptr.lastX = e.clientX; S.lastInput = performance.now();
  };
  const onUp = (e) => {
    if (!ptr) return; const p = ptr; ptr = null; S.lastInput = performance.now();
    if (p.moved || performance.now() - p.t > 600 || S.cine) return;
    const r = renderer.domElement.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera); const hit = ray.intersectObject(proxy, false)[0];
    if (hit && hit.instanceId != null) {
      // nu se poate alege un cadou ascuns în spatele bradului
      const g = G[hit.instanceId]; const toCam = new THREE.Vector3().subVectors(camera.position, g.world).normalize(); const out = new THREE.Vector3(g.world.x, 0, g.world.z).normalize();
      if (toCam.dot(out) > -0.15) onTap?.(hit.instanceId);
    }
  };
  const el = renderer.domElement;
  el.addEventListener("pointerdown", onDown); window.addEventListener("pointermove", onMove); window.addEventListener("pointerup", onUp); window.addEventListener("pointercancel", onUp);

  // ── post-procesare ──
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.9, 0.55, 0.8); composer.addPass(bloom);
  composer.addPass(new ShaderPass(GammaCorrectionShader));

  let W = 1, H = 1;
  const resize = () => {
    const r = container.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height);
    renderer.setSize(W, H, false); composer.setSize(W, H); bloom.resolution.set(W / 2, H / 2);
    const q = LOW ? 0.42 : 0.6; floor.getRenderTarget().setSize(Math.round(W * PR * q), Math.round(H * PR * q));
    const asp = W / H; camera.aspect = asp; camera.fov = asp < 0.95 ? Math.min(74, Math.max(52, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(25)) / asp)))) : 50; camera.updateProjectionMatrix();
    uScale.value = (H * PR) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  };
  resize(); const ro = new ResizeObserver(resize); ro.observe(container);
  let raf = 0, last = performance.now(), running = true, visible = true;
  const io = new IntersectionObserver((en) => { visible = en[0]?.isIntersecting !== false; }); io.observe(container);
  const tmp = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), zero = new THREE.Matrix4().makeScale(0, 0, 0), em = new THREE.Euler();

  function cineStep(now, dt) {
    const c = S.cine; if (!c) return;
    const e = (now - c.t0) / 1000; const T = TIER[c.tier] || TIER.low; const st = STAGE;
    if (c.phase === "turn" && e > 0.55) { c.phase = "fly"; c.d = buildDetail(c.i); c.from = worldOf(c.i, S.rot, new THREE.Vector3()); c.tf = now; c.yaw0 = slotOf(c.i).a + S.rot; }
    if (c.phase === "fly") {
      const k = clamp01((now - c.tf) / 850); const q = easeInOut(k);
      const mid = new THREE.Vector3((c.from.x + st.x) / 2, Math.max(c.from.y, st.y) + 2.2, (c.from.z + st.z) / 2);
      const a = new THREE.Vector3().copy(c.from).lerp(mid, q), b = new THREE.Vector3().copy(mid).lerp(st, q); c.d.grp.position.copy(a.lerp(b, q));
      c.d.grp.rotation.set(Math.sin(q * Math.PI) * 0.4, c.yaw0 * (1 - q) + q * Math.PI * 2, 0);
      if (Math.random() < 0.6) sparks.emit(c.d.grp.position.x, c.d.grp.position.y, c.d.grp.position.z, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, [1, 0.85, 0.5], 0.12, 0.7, 0);
      if (k >= 1) { c.phase = "shake"; c.ts = now; c.d.grp.rotation.set(0, 0, 0); }
    }
    if (c.phase === "shake") {
      const k = clamp01((now - c.ts) / 1150); const amp = 0.02 + k * k * 0.11;
      c.d.grp.position.set(st.x + Math.sin(now * 0.07) * amp, st.y + Math.abs(Math.sin(now * 0.05)) * amp * 0.8, st.z);
      c.d.grp.rotation.z = Math.sin(now * 0.09) * amp * 0.9; c.d.grp.rotation.y = Math.sin(now * 0.04) * amp * 1.4;
      c.d.lidPivot.position.y = k > 0.55 ? Math.abs(Math.sin(now * 0.06)) * 0.06 * k : 0;
      c.d.leak.material.color.setRGB(...T.rgb); c.d.leak.material.opacity = k * k * 0.5;
      uDim.value = 1 - k * 0.4;
      if (k > 0.4 && Math.random() < k) { const ang = Math.random() * 6.283; sparks.emit(st.x + Math.cos(ang) * GS * 0.55, st.y + BODY_H / 2, st.z + Math.sin(ang) * GS * 0.55, Math.cos(ang) * 0.8, 0.6 + Math.random(), Math.sin(ang) * 0.8, T.rgb, 0.1, 0.5, 1.5); }
      if (k >= 1) { c.phase = "pop"; c.tp = now; pop(c, T); }
    }
    if (c.phase === "pop" || c.phase === "hold") {
      const ep = (now - c.tp) / 1000;
      // capacul zboară, funda se rotește separat
      const lk = clamp01(ep / 1.1);
      c.d.lidPivot.position.set(-lk * 1.6, BODY_H * 0 + lk * 3.0 - lk * lk * 2.2, lk * 0.6); c.d.lidPivot.rotation.set(-lk * 2.4, lk * 1.2, lk * 1.6);
      c.d.leak.material.opacity = Math.max(0, 0.5 - ep * 0.8); c.d.glowIn.material.color.setRGB(...T.rgb); c.d.glowIn.material.opacity = Math.min(1, ep * 3) * (c.tier === "zero" ? 0.35 : 1.15);
      c.d.grp.position.lerp(tmp.set(st.x, st.y - 0.15, st.z), 1 - Math.pow(0.02, dt)); c.d.grp.rotation.set(0, Math.sin(ep * 0.6) * 0.15, 0);
      beam.position.set(st.x, st.y + BODY_H / 2, st.z); beamMat.uniforms.a.value = Math.min(1, ep * 4) * (c.tier === "zero" ? 0.25 : 0.85) * Math.max(0.45, 1 - ep * 0.25);
      flash.material.opacity = Math.max(0, 0.75 - ep * 1.2) * (c.tier === "zero" ? 0.45 : 1); rays.material.opacity = Math.max(0, 0.9 - ep * 0.5) * (c.tier === "zero" ? 0 : 1); rays.material.rotation += dt * 0.4;
      if (c.tier === "100" || c.tier === "joker") { if (Math.random() < 0.55) { const a = Math.random() * 6.283; sparks.emit(st.x + Math.cos(a) * 3.4, st.y + 1.5 + Math.random() * 3, st.z - 1 + Math.sin(a) * 2, 0, -0.6, 0, Math.random() < 0.5 ? [1, 0.82, 0.35] : [1, 0.95, 0.8], 0.16, 2.4, 0.3); } }
      if (c.tier === "zero" && Math.random() < 0.6) smoke.emit(st.x + (Math.random() - 0.5) * 0.6, st.y + BODY_H / 2 + 0.1, st.z, (Math.random() - 0.5) * 0.5, 0.8 + Math.random() * 0.6, (Math.random() - 0.5) * 0.3, [0.16, 0.6, 0.28], 0.9 + Math.random() * 0.8, 2.6, -0.05, 1.4, 0.4);
      if (c.tier !== "zero" && Math.random() < 0.5) fire.emit(st.x + (Math.random() - 0.5) * 0.7, st.y + BODY_H / 2, st.z + (Math.random() - 0.5) * 0.7, 0, 1.2 + Math.random(), 0, T.rgb, 0.12, 1.2, 0);
      c.coal.forEach((m) => { const v = m.userData.v; v.y -= 9.8 * dt; m.position.addScaledVector(v, dt); m.rotation.x += dt * 4; m.rotation.z += dt * 3; const fl = st.y + BODY_H / 2 - 0.05; if (m.userData.inBox && m.position.y < fl) { m.position.y = fl; v.y = Math.abs(v.y) * 0.3; v.x *= 0.6; v.z *= 0.6; } });
      if (c.card) { const ck = easeOut(clamp01(ep / 1.2)); c.card.grp.position.set(st.x, st.y + 0.4 + ck * 1.6, st.z + 0.2); c.card.grp.rotation.y = ep * 1.6; c.card.glowS.material.opacity = 0.7 + Math.sin(ep * 4) * 0.2; }
      if (c.phase === "pop" && ep > 0.15 && !c.popped) { c.popped = true; c.onPop?.(); c.phase = "hold"; }
    }
    if (c.phase === "back") {
      const k = clamp01((now - c.tb) / 900); const q = easeInOut(k); const to = worldOf(c.i, S.rot, tmp);
      const mid = new THREE.Vector3((c.from.x + to.x) / 2, Math.max(c.from.y, to.y) + 1.8, (c.from.z + to.z) / 2);
      const a = new THREE.Vector3().copy(c.from).lerp(mid, q), b = new THREE.Vector3().copy(mid).lerp(to, q); c.d.grp.position.copy(a.lerp(b, q));
      c.d.grp.rotation.y = (slotOf(c.i).a + S.rot) * q; c.d.lidPivot.visible = false;
      beamMat.uniforms.a.value *= 0.9; uDim.value = 0.55 + q * 0.45; if (c.card) c.card.grp.scale.setScalar(Math.max(0.001, 1 - q));
      c.coal.forEach((m) => m.scale.setScalar(Math.max(0.001, 1 - q)));
      if (k >= 1) finishCine(false);
    }
  }
  function pop(c, T) {
    const st = STAGE; const top = st.y + BODY_H / 2;
    beam.visible = true; beamMat.uniforms.col.value.setRGB(...T.rgb); flash.position.set(st.x, top + 0.3, st.z + 0.3); flash.material.color.setRGB(...T.rgb); rays.position.copy(flash.position); rays.material.color.setRGB(...T.rgb);
    S.shake = c.tier === "100" || c.tier === "joker" ? 0.18 : 0.08;
    const n = c.tier === "100" ? 420 : c.tier === "joker" ? 360 : c.tier === "75" ? 300 : c.tier === "50" ? 220 : c.tier === "low" ? 150 : 40;
    for (let k = 0; k < n; k++) { const a = Math.random() * 6.283, sp = 1.5 + Math.random() * (c.tier === "100" ? 6 : 4); const up2 = 2 + Math.random() * 5;
      const col = c.tier === "100" ? (k % 3 === 0 ? [1, 1, 1] : k % 3 === 1 ? [1, 0.8, 0.3] : [1, 0.35, 0.3]) : T.rgb;
      sparks.emit(st.x, top, st.z, Math.cos(a) * sp, up2, Math.sin(a) * sp * 0.7, col, 0.1 + Math.random() * 0.12, 1.2 + Math.random() * 1.4, 4.5); }
    if (c.tier === "zero") {
      for (let k = 0; k < 90; k++) smoke.emit(st.x + (Math.random() - 0.5) * 0.8, top, st.z, (Math.random() - 0.5) * 2.2, 1 + Math.random() * 1.8, (Math.random() - 0.5) * 1.2, k % 3 ? [0.14, 0.5, 0.22] : [0.08, 0.1, 0.09], 1 + Math.random() * 1.4, 2.4 + Math.random(), -0.2, 1.6, 0.55);
      for (let k = 0; k < 9; k++) { const m = new THREE.Mesh(coalGeo, coalMat); m.position.set(st.x + (Math.random() - 0.5) * 0.4, top + 0.1, st.z + (Math.random() - 0.5) * 0.4); m.userData.v = new THREE.Vector3((Math.random() - 0.5) * 2.2, 3 + Math.random() * 2.5, (Math.random() - 0.5) * 1.2); m.userData.inBox = k < 5; m.scale.setScalar(0.8 + Math.random() * 0.6); scene.add(m); c.coal.push(m); }
    }
    if (c.tier === "joker") {
      const grp = new THREE.Group(); const mat = new THREE.MeshBasicMaterial({ map: jokerTex, transparent: true, toneMapped: false });
      const card = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.34), mat); grp.add(card);
      const back = new THREE.Mesh(card.geometry, mat); back.rotation.y = Math.PI; grp.add(back); // cartea se citește din ambele părți
      const glowS = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: C("#ffd56a"), blending: THREE.AdditiveBlending, transparent: true, opacity: 0.8, depthWrite: false })); glowS.scale.set(3.2, 3.2, 1); glowS.position.z = -0.05; grp.add(glowS);
      grp.position.set(st.x, top, st.z); scene.add(grp); c.card = { grp, mat, glowS };
    }
  }

  const frame = (now) => {
    if (!running) return; raf = requestAnimationFrame(frame);
    if (!visible || S.paused || document.hidden) { last = now; return; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now; const t = (now - S.t0) / 1000; uTime.value = t;
    // rotirea spiralei: inerție, autorotire lentă, aliniere la cadoul ales
    if (S.rotTarget != null) { S.rot += (S.rotTarget - S.rot) * (1 - Math.pow(0.0015, dt)); if (Math.abs(S.rotTarget - S.rot) < 0.002) S.rot = S.rotTarget; }
    else if (!ptr) { S.rot += S.rotVel * dt; S.rotVel *= Math.pow(0.08, dt); if (now - S.lastInput > 3500 && Math.abs(S.rotVel) < 0.05) S.rot += dt * 0.07; }
    starG.userData.st.rotation.y = t * 0.6; starG.userData.sRays.material.rotation = t * 0.08;
    // cadourile
    let ib = new Array(PAPERS.length).fill(0);
    for (let i = 0; i < N; i++) {
      const g = G[i]; const s = slotOf(i); const a = s.a + S.rot;
      const bob = Math.sin(t * 1.25 + i * 0.7) * 0.09; const x = Math.sin(a) * s.r, z = Math.cos(a) * s.r, y = s.y + bob;
      g.world.set(x, y, z);
      const opened = g.st !== "closed";
      em.set(Math.sin(t * 0.9 + i) * 0.05, a + Math.sin(t * 0.6 + i * 1.3) * 0.25, Math.cos(t * 0.8 + i) * 0.05); tmpQ.setFromEuler(em);
      const p = perm[i], si = slotIn[i], rk = PAPERS[p].rib, ri = ribSlot[i];
      if (g.hidden) { bodies[p].setMatrixAt(si, zero); lids[p].setMatrixAt(si, zero); bows[rk].setMatrixAt(ri, zero); inner.setMatrixAt(i, zero); proxy.setMatrixAt(i, zero); }
      else {
        m4.compose(tmp.set(x, y, z), tmpQ, tmpS.set(1, 1, 1));
        bodies[p].setMatrixAt(si, m4); proxy.setMatrixAt(i, m4);
        if (opened) { lids[p].setMatrixAt(si, zero); bows[rk].setMatrixAt(ri, zero); inner.setMatrixAt(i, m4); }
        else { lids[p].setMatrixAt(si, m4); bows[rk].setMatrixAt(ri, m4); inner.setMatrixAt(i, zero); }
      }
      ib[p]++;
      // eticheta cu numărul: puțin în fața cadoului, spre cameră
      tmp.subVectors(camera.position, g.world).normalize();
      tagP[i * 3] = x + tmp.x * 0.78; tagP[i * 3 + 1] = y - 0.05 + tmp.y * 0.78; tagP[i * 3 + 2] = z + tmp.z * 0.78;
      tagA[i] = g.hidden || opened ? 0 : 1;
      if (g.sprite) { g.sprite.position.set(x, y + GS * 1.05, z); g.sprite.visible = !g.hidden; }
      // halou: disponibil (auriu, pulsează) · al meu (verde) · deschis (culoarea premiului)
      haloP[i * 3] = x; haloP[i * 3 + 1] = y; haloP[i * 3 + 2] = z;
      let hc = [0, 0, 0], ha = 0;
      if (!g.hidden) { if (opened) { hc = g.mine ? [0.45, 1, 0.4] : (TIER[g.tier]?.rgb || [1, 1, 1]); ha = g.st === "revealed" ? 0.1 : g.mine ? 0.42 : 0.22; } else if (g.clickable) { hc = [1, 0.78, 0.38]; ha = 0.16 + Math.sin(t * 2.4 + i) * 0.07; } }
      haloC.set([hc[0], hc[1], hc[2], ha], i * 4);
    }
    bodies.forEach((m) => { m.instanceMatrix.needsUpdate = true; }); lids.forEach((m) => { m.instanceMatrix.needsUpdate = true; }); ribKeys.forEach((k) => { bows[k].instanceMatrix.needsUpdate = true; });
    inner.instanceMatrix.needsUpdate = true; proxy.instanceMatrix.needsUpdate = true; proxy.computeBoundingSphere?.();
    tagGeo.attributes.position.needsUpdate = true; tagGeo.attributes.alpha.needsUpdate = true; haloGeo.attributes.position.needsUpdate = true; haloGeo.attributes.colorA.needsUpdate = true;
    cineStep(now, dt);
    sparks.update(dt); smoke.update(dt); fire.update(dt);
    treeLight.intensity = 2.3 * (0.6 + uDim.value * 0.4); hemi.intensity = 0.42 * (0.55 + uDim.value * 0.45);
    // camera
    const c = S.cine; const toStage = c && c.phase !== "turn" && c.phase !== "back"; const ctg = toStage ? CAM_STAGE : CAM_HOME;
    const kk = 1 - Math.pow(toStage ? 0.02 : 0.05, dt);
    const drift = toStage ? 0 : 1;
    S.camPos.lerp(tmp.set(ctg.pos[0] + Math.sin(t * 0.17) * 0.7 * drift, ctg.pos[1] + Math.sin(t * 0.23) * 0.25 * drift, ctg.pos[2]), kk);
    S.camLook.lerp(tmp.set(...ctg.look), kk);
    camera.position.copy(S.camPos);
    if (S.shake > 0) { S.shake -= dt * 0.5; camera.position.x += (Math.random() - 0.5) * S.shake; camera.position.y += (Math.random() - 0.5) * S.shake; }
    camera.lookAt(S.camLook);
    composer.render();
    if (!S.firstDone) { S.firstDone = true; setTimeout(() => onFirstFrame?.(), 60); }
  };
  raf = requestAnimationFrame(frame);

  return {
    setGifts,
    open, closeReveal,
    focus(i) { if (S.cine) return; S.rotTarget = nearestRot(slotOf(i).a); S.rotVel = 0; S.lastInput = performance.now(); },
    pause(v) { S.paused = !!v; },
    dispose() {
      running = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      el.removeEventListener("pointerdown", onDown); window.removeEventListener("pointermove", onMove); window.removeEventListener("pointerup", onUp); window.removeEventListener("pointercancel", onUp);
      if (S.cine) finishCine(true);
      G.forEach((g) => { if (g.sprite) { g.sprite.material.map.dispose(); g.sprite.material.dispose(); } });
      scene.traverse((o) => { o.geometry?.dispose?.(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach((mm) => mm.dispose?.()); });
      [bodyGeo, lidGeo, bowG, coalGeo].forEach((g) => g.dispose()); coalMat.dispose(); Object.values(ribMats).forEach((m) => m.dispose()); paperMats.forEach((m) => m.dispose());
      disposables.forEach((x) => x.dispose()); floor.getRenderTarget().dispose(); envMap.dispose();
      composer.renderTarget1?.dispose?.(); composer.renderTarget2?.dispose?.();
      renderer.dispose(); renderer.forceContextLoss?.();
      if (el.parentNode === container) container.removeChild(el);
    },
  };
}

let GL_OK = null;
function webglOk() {
  if (GL_OK !== null) return GL_OK;
  try { const c = document.createElement("canvas"); GL_OK = !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl"))); } catch { GL_OK = false; }
  return GL_OK;
}

// ══════════════════════════════════════════════════════════════════
// SUNETELE: efectele din aplicație + muzica originală „sac_muzica” (în buclă)
// ══════════════════════════════════════════════════════════════════
const SND = { pick: "sfx_gift", fly: "sfx_whoosh", unwrap: "pg_unwrap", t100: "sfx_fanfare_santa", t75: "pg_magic", t50: "sfx_cash", tlow: "pg_coin", tzero: "sfx_coal", tzero2: "pg_dark", tjoker: "pg_magic", bells: "sfx_bells" };
const playSnd = (key, on, vol) => playFile(SND[key], on, vol);
const audioCtx = () => ({ resume: unlockAudio });
// replici de suspans, cât timp tremură cadoul
const SUSPENSE = ["Spiridușii verifică lista…", "Grinch își ține respirația…", "Se aude ceva clinchetind…", "Moșul zâmbește suspect…", "Cineva a lipit prea mult scotch…", "Renii pariază deja…"];

// ══════════════════════════════════════════════════════════════════
// MESAJELE (pe tonul sezonului)
// ══════════════════════════════════════════════════════════════════
const MSG = {
  joker: ["Moșul ți-a strecurat un JOKER EXTRA. Mai dublezi un meci etapa asta. Nu-l arde pe un 0-0.", "Spiridușii au greșit sacul și ți-au dat cartea cea bună: JOKER EXTRA. Nu le spune nimic.", "Grinch a vrut cartea asta. Tu ai luat-o. JOKER EXTRA: încă un meci la dublu."],
  100: ["Moșul te-a trecut pe lista celor cuminți. Pe bune. Nici noi nu știm cum.", "Ai găsit cadoul pentru care Grinch a stat trei ore la coadă. 100 de puncte, direct sub brad.", "Spiridușii au numărat de două ori. Chiar e 100. Grinch își rupe acum pulovărul.", "Ăsta e cadoul pe care îl scrii în scrisoare în fiecare an și nu-l primești niciodată. Anul ăsta, da."],
  75: ["Aproape cadoul perfect. Ca un pulover de Crăciun care chiar îți vine.", "75 de puncte. Moșul a fost generos, dar nu chiar la nivel de reni.", "Cadou serios. Nu te pune în fruntea listei, dar nici nu te scoate din ea."],
  50: ["Un cadou decent: ca vinul bun primit de la colegul pe care nu-l suporți.", "50 de puncte. Nici cărbune, nici ceas de lux. Echilibrat, ca un Crăciun la socri.", "Jumătate de sac de noroc. Restul l-a luat probabil Grinch."],
  low: ["Șosete. Măcar sunt de lână.", "Ai primit ce îți dă nașa în fiecare an: ceva util și puțin trist.", "Puncte de buzunar. Ajung de-un cozonac, nu de-o vacanță.", "Moșul a ezitat la tine. Se vede din cadou."],
  zero: ["Cărbune. Grinch a fost aici înaintea ta și a lăsat și bonul.", "Moșul a verificat lista de două ori. Ai picat de ambele dăți.", "Doar cărbune și un miros vag de Grinch. 0 puncte, dar măcar faci focul.", "Cutia era goală, cu excepția unui bilețel: „Te-am văzut ce pronosticuri pui. — Moșul”."],
};
export function xmasMessage(value, joker) { const list = MSG[xmasTier(value, joker)] || MSG.low; return list[Math.floor(Math.random() * list.length)]; }

// ══════════════════════════════════════════════════════════════════
// ECRANUL (aceleași reguli; doar altă îmbrăcăminte)
// ══════════════════════════════════════════════════════════════════
const X = {
  gold: "#E9C46A", goldSoft: "rgba(233,196,106,.35)", red: "#B3172B", green: "#1F7A45", ink: "#F6EFE2", dim: "rgba(246,239,226,.66)", faint: "rgba(246,239,226,.42)",
  panel: "linear-gradient(160deg, rgba(58,10,22,.55), rgba(10,16,34,.85))",
};
const TIER_CHIP = {
  joker: { bg: "linear-gradient(180deg,#fff1b8,#e3ae3c)", fg: "#2a1700", bd: "#fff3c9" },
  100: { bg: "linear-gradient(180deg,#ffe7a3,#e3aa3c)", fg: "#2a1700", bd: "#ffe6a6" },
  75: { bg: "rgba(185,139,255,.16)", fg: "#cdb0ff", bd: "rgba(185,139,255,.6)" },
  50: { bg: "rgba(114,198,255,.13)", fg: "#9fd8ff", bd: "rgba(114,198,255,.5)" },
  low: { bg: "rgba(240,180,124,.10)", fg: "#f3c79b", bd: "rgba(240,180,124,.38)" },
  zero: { bg: "rgba(10,18,12,.85)", fg: "#7dff9a", bd: "rgba(125,255,154,.45)" },
};
const KEYF = `
@keyframes xmbPop{0%{transform:translateY(24px) scale(.6);opacity:0}60%{transform:translateY(-4px) scale(1.05);opacity:1}100%{transform:none;opacity:1}}
@keyframes xmbGlow{0%,100%{box-shadow:0 0 24px -6px var(--g)}50%{box-shadow:0 0 44px -4px var(--g)}}
@keyframes xmbFade{from{opacity:0}to{opacity:1}}
@keyframes xmbHint{0%,100%{opacity:.55;transform:translateX(0)}50%{opacity:1;transform:translateX(6px)}}
`;

export default function MysteryBoxXmas({ board, picks, profiles, uid, resolved, allBoxesRevealed, jokerSentinel, formatBoxValue,
  distributionValues, totalCounts, remainingCounts, pendingBox, onSelect, onCancel, onConfirm, submitting, reveal, onRevealClose, error, myResult }) {
  const stageRef = useRef(null); const api = useRef(null);
  const [glFailed, setGlFailed] = useState(() => !webglOk());
  const [ready, setReady] = useState(false);
  const [popped, setPopped] = useState(false);
  const [touched, setTouched] = useState(false);
  const sound = useXmasSound(); const soundRef = useRef(sound.on); soundRef.current = sound.on;
  const musicRef = useRef(null); const [caption, setCaption] = useState("");

  const picksByBox = useMemo(() => Object.fromEntries(picks.map((p) => [p.boxIndex, p])), [picks]);
  const picksByUid = useMemo(() => { const m = {}; picks.forEach((p) => { (m[p.uid] = m[p.uid] || []).push(p); }); return m; }, [picks]);
  const myPicks = picks.filter((p) => p.uid === uid).sort((a, b) => a.pickNumber - b.pickNumber);
  const canPickMore = myPicks.length < 2;
  const firstVal = myPicks.length === 1 ? board[myPicks[0].boxIndex] : null;

  const giftStates = useMemo(() => board.map((value, idx) => {
    const pick = picksByBox[idx]; const tier = xmasTier(value, jokerSentinel);
    if (pick) {
      const own = picksByUid[pick.uid] || []; const refused = pick.pickNumber === 1 && own.length > 1;
      return { state: "open", value, tier, refused, mine: pick.uid === uid, owner: { name: profiles[pick.uid]?.nickname || "…", avatarUrl: getAvatarUrl(profiles[pick.uid]?.avatarId) } };
    }
    if (allBoxesRevealed) return { state: "revealed", value, tier };
    return { state: "closed", clickable: !resolved && canPickMore };
  }), [board, picksByBox, picksByUid, profiles, uid, allBoxesRevealed, resolved, canPickMore, jokerSentinel]);

  // motorul 3D
  const onTapRef = useRef(null);
  onTapRef.current = (idx) => { const g = giftStates[idx]; if (g?.state === "closed" && g.clickable) { playSnd("pick", soundRef.current, 0.55); onSelect(idx); } };
  useEffect(() => {
    if (glFailed || !stageRef.current) return undefined;
    let alive = true;
    const eng = createGiftHall(stageRef.current, { onTap: (i) => onTapRef.current?.(i), onFirstFrame: () => { if (alive) setReady(true); } });
    if (!eng) { GL_OK = false; setGlFailed(true); return undefined; }
    api.current = eng;
    return () => { alive = false; eng.dispose(); api.current = null; };
  }, [glFailed]);
  useEffect(() => { api.current?.setGifts(giftStates); }, [giftStates, ready]);
  useEffect(() => { if (pendingBox != null) api.current?.focus(pendingBox); }, [pendingBox]);
  useEffect(() => { api.current?.pause(pendingBox != null && !reveal); }, [pendingBox, reveal]);

  // cinematica: pornește când MysteryBoxExperience confirmă alegerea
  const revealKey = reveal ? `${reveal.idx}:${reveal.value}` : "";
  useEffect(() => {
    if (!reveal) { setPopped(false); return undefined; }
    const tier = xmasTier(reveal.value, jokerSentinel);
    if (!api.current) { setPopped(true); playSnd(`t${tier}`, soundRef.current); return undefined; }
    setPopped(false);
    // cinematica se vede doar dacă scena e pe ecran (alegerea poate veni din lista de jos)
    try { stageRef.current?.parentElement?.scrollIntoView({ behavior: "smooth", block: "center" }); } catch { /* browser vechi */ }
    playSnd("fly", soundRef.current, 0.5);
    const t1 = setTimeout(() => playSnd("unwrap", soundRef.current, 0.7), 1300);
    api.current.open(reveal.idx, tier, { onPop: () => { setPopped(true); playSnd(`t${tier}`, soundRef.current, tier === "100" ? 0.75 : 0.85); if (tier === "zero") setTimeout(() => playSnd("tzero2", soundRef.current, 0.5), 400); if (tier === "100" || tier === "joker") setTimeout(() => playSnd("bells", soundRef.current, 0.5), 900); } });
    return () => clearTimeout(t1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealKey]);
  useEffect(() => {
    if (!sound.on) return undefined;
    const m = playLoop("sac_muzica", 0.3); musicRef.current = m;
    return () => { m.stop(500); if (musicRef.current === m) musicRef.current = null; };
  }, [sound.on]);
  useEffect(() => { musicRef.current?.duck(reveal ? 0.3 : 1, 600); }, [!!reveal]);
  // replici de suspans până sare capacul
  useEffect(() => {
    if (!reveal || popped) { setCaption(""); return undefined; }
    let k = Math.floor(Math.random() * SUSPENSE.length); setCaption(SUSPENSE[k]);
    const iv = setInterval(() => { k = (k + 1) % SUSPENSE.length; setCaption(SUSPENSE[k]); }, 900);
    return () => clearInterval(iv);
  }, [revealKey, popped]);
  const closeReveal = () => { api.current?.closeReveal(); setPopped(false); onRevealClose(); };

  const closedLeft = board.length - picks.length;
  const subtitle = resolved
    ? "S-au deschis toate cadourile. Moșul își strânge sacul."
    : myPicks.length === 0
      ? "Alege un cadou din jurul bradului. Îl poți schimba o singură dată, dar primul rămâne deschis, pe numele tău."
      : myPicks.length === 1
        ? `Cadoul nr. ${myPicks[0].boxIndex + 1} ți-a adus ${formatBoxValue(firstVal)}. Îl păstrezi (nu mai apeși nimic) sau riști altul — o singură dată, definitiv.`
        : "Ți-ai deschis ambele cadouri. Restul sacului e al celorlalți.";
  const rTier = reveal ? xmasTier(reveal.value, jokerSentinel) : null;

  return (
    <div style={{ position: "relative" }} onPointerDown={() => { if (!touched) setTouched(true); audioCtx()?.resume?.(); }}>
      <style>{KEYF}</style>
      <div style={st.title}>🎁 SACUL LUI MOȘ</div>
      <div style={st.sub}>{subtitle}</div>

      {!glFailed && (
        <div style={st.stage}>
          <div ref={stageRef} style={{ position: "absolute", inset: 0 }} />
          <div aria-hidden="true" style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 1, background: "radial-gradient(120% 85% at 50% 42%, transparent 55%, rgba(0,0,0,.55) 100%)" }} />
          {!ready && <div style={st.loading}>Moșul aprinde luminile…</div>}
          <div style={st.chipTL}>🎁 {closedLeft} {closedLeft === 1 ? "cadou" : "cadouri"} sub brad</div>
          <button type="button" style={st.soundBtn} onClick={sound.toggle} aria-label="Sunet">{sound.on ? "🔊" : "🔇"}</button>
          {!touched && !reveal && ready && !resolved && canPickMore && <div style={st.hint}>↔ rotește bradul · atinge un cadou</div>}
          {caption && <div key={caption} style={st.caption}>{caption}</div>}
          {reveal && popped && (
            <div style={st.resultWrap}>
              <div style={{ ...st.resultCard, "--g": TIER[rTier]?.col || X.gold, animation: "xmbPop .55s cubic-bezier(.2,1.5,.4,1) both, xmbGlow 2.4s ease-in-out .6s infinite" }}>
                <div style={st.resultKicker}>CADOUL NR. {reveal.idx + 1}</div>
                <div style={{ ...st.resultValue, color: rTier === "zero" ? "#7dff9a" : TIER[rTier]?.col }}>{rTier === "zero" ? "CĂRBUNE · 0p" : formatBoxValue(reveal.value)}</div>
                <div style={st.resultMsg}>{reveal.message}</div>
                <button type="button" style={st.resultBtn} onClick={closeReveal}>Mai departe</button>
              </div>
            </div>
          )}
        </div>
      )}

      {glFailed && reveal && (
        <div style={st.overlay}>
          <div style={{ ...st.resultCard, "--g": TIER[rTier]?.col || X.gold, animation: "xmbPop .55s cubic-bezier(.2,1.5,.4,1) both" }}>
            <div style={st.resultKicker}>CADOUL NR. {reveal.idx + 1}</div>
            <div style={{ ...st.resultValue, color: rTier === "zero" ? "#7dff9a" : TIER[rTier]?.col }}>{rTier === "zero" ? "CĂRBUNE · 0p" : formatBoxValue(reveal.value)}</div>
            <div style={st.resultMsg}>{reveal.message}</div>
            <button type="button" style={st.resultBtn} onClick={closeReveal}>Mai departe</button>
          </div>
        </div>
      )}

      {myPicks.length === 1 && !resolved && !reveal && (
        <div style={st.decide}>
          Ai <b style={{ color: TIER[xmasTier(firstVal, jokerSentinel)]?.col }}>{formatBoxValue(firstVal)}</b> din cadoul nr. {myPicks[0].boxIndex + 1}.
          <div style={st.decideNote}>Pentru păstrat, nu mai apeși nimic. Alege alt cadou doar dacă vrei să riști.</div>
        </div>
      )}

      <div style={st.panel}>
        <div style={st.panelTitle}>CE E ÎN SACUL LUI MOȘ</div>
        <div style={st.distro}>
          {distributionValues.map((v) => { const t = xmasTier(v, jokerSentinel); const c = TIER_CHIP[t]; return (
            <div key={v} style={{ ...st.dChip, background: c.bg, border: `1px solid ${c.bd}` }}>
              <span style={{ ...st.dVal, color: c.fg }}>{t === "zero" ? "Cărbune" : t === "joker" ? "🃏 Joker Extra" : `${v}p`}</span>
              <span style={{ ...st.dCnt, color: t === "100" || t === "joker" ? "rgba(42,23,0,.75)" : X.faint }}>×{totalCounts[v]} · {remainingCounts[v] || 0} rămase</span>
            </div>
          ); })}
        </div>
      </div>

      <div style={st.panel}>
        <div style={st.panelTitle}>TOATE CADOURILE</div>
        <div style={{ ...st.grid, gridTemplateColumns: glFailed ? "repeat(5, 1fr)" : "repeat(8, 1fr)" }}>
          {board.map((value, idx) => {
            const g = giftStates[idx]; const pick = picksByBox[idx];
            if (g.state === "closed") return (
              <button key={idx} type="button" disabled={!g.clickable} onClick={() => { if (g.clickable) { api.current?.focus(idx); onTapRef.current(idx); } }}
                style={{ ...st.cell, ...(g.clickable ? st.cellOpen : {}), ...(pendingBox === idx ? st.cellSel : {}) }}>
                <span style={st.cellGift}>🎁</span><span style={st.cellNum}>{idx + 1}</span>
              </button>
            );
            const c = TIER_CHIP[g.tier];
            return (
              <div key={idx} style={{ ...st.cell, background: g.refused ? "rgba(255,255,255,.02)" : c.bg, border: `1px solid ${g.mine ? "#8be86a" : c.bd}`, opacity: g.refused ? 0.5 : g.state === "revealed" ? 0.7 : 1 }}>
                {pick && <PlayerAvatar avatarId={profiles[pick.uid]?.avatarId} nickname={profiles[pick.uid]?.nickname} size={glFailed ? 26 : 18} />}
                <span style={{ ...st.cellVal, color: g.refused ? "#9a8b8b" : c.fg, textDecoration: g.refused ? "line-through" : "none" }}>{g.tier === "joker" ? "🃏" : g.tier === "zero" ? "0" : value}</span>
              </div>
            );
          })}
        </div>
      </div>

      {error && <div style={st.err}>{error}</div>}

      {resolved && myResult?.bonusPoints != null && (
        <div style={st.final}>
          <div style={st.panelTitle}>REZULTATUL TĂU</div>
          <div style={{ fontSize: 26, fontWeight: 900, color: X.gold }}>{myResult.bonusPoints}p</div>
        </div>
      )}

      {pendingBox !== null && !reveal && (
        <div style={st.overlay} onClick={() => !submitting && onCancel()}>
          <div style={st.modal} onClick={(e) => e.stopPropagation()}>
            <div style={{ fontSize: 40, marginBottom: 8 }}>🎁</div>
            <div style={st.modalTitle}>{myPicks.length === 0 ? `Deschizi cadoul nr. ${pendingBox + 1}?` : `Riști cadoul nr. ${pendingBox + 1}?`}</div>
            <div style={st.modalText}>{myPicks.length === 0 ? "Alegerea e definitivă. Îl mai poți schimba o singură dată, după ce vezi ce e în el." : `Pierzi definitiv cele ${formatBoxValue(firstVal)} din primul cadou. Al doilea e final.`}</div>
            <div style={{ display: "flex", gap: 10 }}>
              <button type="button" style={st.btnGhost} disabled={submitting} onClick={onCancel}>Mai stau</button>
              <button type="button" style={st.btnGold} disabled={submitting} onClick={onConfirm}>{submitting ? "Se deschide…" : "Deschide cadoul"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const st = {
  title: { textAlign: "center", fontSize: 17, fontWeight: 900, letterSpacing: "0.08em", color: X.gold, marginBottom: 4, textShadow: "0 0 18px rgba(233,196,106,.35)" },
  sub: { textAlign: "center", fontSize: 12, lineHeight: 1.5, color: X.dim, margin: "0 6px 12px" },
  stage: { position: "relative", height: "min(74vh, 640px)", minHeight: 440, borderRadius: 20, overflow: "hidden", background: "#07081a", border: `1px solid ${X.goldSoft}`, boxShadow: "0 24px 60px -24px rgba(0,0,0,.9), inset 0 0 0 1px rgba(255,255,255,.03)", isolation: "isolate", marginBottom: 12 },
  loading: { position: "absolute", inset: 0, zIndex: 3, display: "flex", alignItems: "center", justifyContent: "center", color: X.dim, fontSize: 13, background: "#07081a" },
  chipTL: { position: "absolute", left: 10, top: 10, zIndex: 3, padding: "6px 11px", borderRadius: 999, background: "rgba(8,8,22,.72)", border: `1px solid ${X.goldSoft}`, color: X.ink, fontSize: 11.5, fontWeight: 800, pointerEvents: "none" },
  soundBtn: { position: "absolute", right: 10, top: 8, zIndex: 3, width: 38, height: 38, borderRadius: 999, background: "rgba(8,8,22,.72)", border: `1px solid ${X.goldSoft}`, color: X.ink, fontSize: 17, cursor: "pointer" },
  caption: { position: "absolute", left: 12, right: 12, top: 58, zIndex: 3, textAlign: "center", color: "#FFF3D6", fontSize: 15, fontWeight: 900, letterSpacing: "0.02em", textShadow: "0 2px 14px rgba(0,0,0,.9), 0 0 22px rgba(233,196,106,.45)", pointerEvents: "none", animation: "xmbFade .35s ease both" },
  hint: { position: "absolute", left: 0, right: 0, bottom: 14, zIndex: 3, textAlign: "center", color: X.ink, fontSize: 12, fontWeight: 700, textShadow: "0 2px 8px rgba(0,0,0,.8)", pointerEvents: "none", animation: "xmbHint 2.2s ease-in-out infinite" },
  resultWrap: { position: "absolute", left: 12, right: 12, bottom: 14, zIndex: 4, display: "flex", justifyContent: "center", animation: "xmbFade .3s ease both" },
  resultCard: { width: "100%", maxWidth: 360, boxSizing: "border-box", padding: "16px 16px 14px", borderRadius: 18, background: "linear-gradient(160deg, rgba(40,8,18,.94), rgba(8,12,30,.95))", border: "1px solid rgba(233,196,106,.55)", textAlign: "center" },
  resultKicker: { fontSize: 10.5, fontWeight: 800, letterSpacing: "0.14em", color: X.faint, marginBottom: 2 },
  resultValue: { fontSize: 34, fontWeight: 900, lineHeight: 1.1, marginBottom: 6, textShadow: "0 0 22px rgba(255,210,110,.35)" },
  resultMsg: { fontSize: 13, lineHeight: 1.45, color: X.ink, marginBottom: 12 },
  resultBtn: { width: "100%", padding: "11px 0", borderRadius: 12, border: "none", background: "linear-gradient(180deg,#F7D98A,#E3B04B)", color: "#1a1206", fontSize: 14, fontWeight: 900, cursor: "pointer" },
  decide: { textAlign: "center", fontSize: 13, color: X.ink, padding: "10px 12px", marginBottom: 12, borderRadius: 14, background: "rgba(233,196,106,.08)", border: `1px solid ${X.goldSoft}` },
  decideNote: { fontSize: 10.5, color: X.faint, marginTop: 4 },
  panel: { borderRadius: 16, padding: "11px 10px 10px", marginBottom: 12, background: X.panel, border: "1px solid rgba(233,196,106,.18)" },
  panelTitle: { textAlign: "center", fontSize: 10, fontWeight: 900, letterSpacing: "0.14em", color: X.gold, marginBottom: 8 },
  distro: { display: "flex", flexWrap: "wrap", gap: 6, justifyContent: "center" },
  dChip: { display: "flex", flexDirection: "column", alignItems: "center", gap: 1, borderRadius: 10, padding: "5px 9px", minWidth: 66 },
  dVal: { fontSize: 12, fontWeight: 900, lineHeight: 1.15 },
  dCnt: { fontSize: 8.5, lineHeight: 1.3 },
  grid: { display: "grid", gap: 5 },
  cell: { position: "relative", aspectRatio: "1 / 1", minWidth: 0, borderRadius: 9, border: "1px solid rgba(233,196,106,.16)", background: "rgba(255,255,255,.03)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 1, padding: 2, overflow: "hidden", color: X.ink },
  cellOpen: { border: "1px solid rgba(233,196,106,.45)", background: "linear-gradient(160deg, rgba(179,23,43,.28), rgba(31,122,69,.18))", cursor: "pointer" },
  cellSel: { outline: "2px solid #E9C46A", outlineOffset: -2 },
  cellGift: { fontSize: 14, lineHeight: 1 },
  cellNum: { fontSize: 9, fontWeight: 800, color: X.dim },
  cellVal: { fontSize: 10, fontWeight: 900, lineHeight: 1 },
  err: { textAlign: "center", fontSize: 12, color: "#ff7a7a", margin: "6px 0 10px" },
  final: { textAlign: "center", borderRadius: 16, padding: "14px 12px", marginTop: 4, background: X.panel, border: `1px solid ${X.goldSoft}` },
  overlay: { position: "fixed", inset: 0, zIndex: 1000, background: "rgba(3,3,10,.72)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 },
  modal: { width: "100%", maxWidth: 340, boxSizing: "border-box", textAlign: "center", padding: "24px 20px", borderRadius: 20, background: "linear-gradient(160deg, #2a0a14, #0c1226)", border: "1px solid rgba(233,196,106,.5)", boxShadow: "0 0 50px -10px rgba(233,196,106,.45)" },
  modalTitle: { fontSize: 17, fontWeight: 900, color: X.ink, marginBottom: 8 },
  modalText: { fontSize: 12.5, lineHeight: 1.5, color: X.dim, marginBottom: 18 },
  btnGhost: { flex: 1, padding: "12px 0", borderRadius: 12, background: "rgba(255,255,255,.06)", border: "1px solid rgba(255,255,255,.16)", color: X.dim, fontSize: 13, fontWeight: 800, cursor: "pointer" },
  btnGold: { flex: 1.5, padding: "12px 0", borderRadius: 12, border: "none", background: "linear-gradient(180deg,#F7D98A,#E3B04B)", color: "#1a1206", fontSize: 13.5, fontWeight: 900, cursor: "pointer" },
};
