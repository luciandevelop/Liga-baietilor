import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { GammaCorrectionShader } from "three/examples/jsm/shaders/GammaCorrectionShader.js";
import { mergeBufferGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// ══════════════════════════════════════════════════════════════════
// 🛷 CURSA SĂNIILOR — LUMEA 3D (noapte de iarnă, ceață, aurore, lumini cu strălucire).
// Doar prezentare: nu știe nimic de puncte sau de rezultate — primește comenzi de la ecran
// (zbori de la casa X la Y, arată efectul Z). Fără WebGL → ecranul folosește scena 2D.
// ══════════════════════════════════════════════════════════════════
const C = (hex) => new THREE.Color(hex).convertSRGBToLinear();
const STOP_X = [0, -16, 15, -13, 14, -15, 12, -9, 0];
const stopPos = (i) => new THREE.Vector3(STOP_X[i], 0, -i * 44);
const HOUSE_OFF = [[-10.5, 2.5], [-3.6, -0.6], [3.6, -0.6], [10.5, 2.5]];
const TEAM3 = {
  santa: { body: "#b3121f", trim: "#f2c45a", seat: "#5e0b14", sack: "#c8202f", glow: "#ffcf7a", trail: [[1, 0.82, 0.45], [1, 1, 1], [1, 0.45, 0.4]] },
  grinch: { body: "#13703a", trim: "#b98cff", seat: "#24113d", sack: "#6b35c9", glow: "#7dff9a", trail: [[0.45, 1, 0.6], [0.75, 0.6, 1], [0.85, 1, 0.9]] },
};
const ZONE3 = {
  santa: {
    safe: { top: "#050b24", hor: "#2a3f86", fog: "#0e1a3e", dens: 0.0027, aur: 1, snow: [1.2, -3.2], hemi: 0.4 },
    danger: { top: "#1a2130", hor: "#6d7c95", fog: "#3c4860", dens: 0.0085, aur: 0, snow: [20, -10], hemi: 0.5 },
    cursed: { top: "#020805", hor: "#123323", fog: "#0b1f16", dens: 0.0042, aur: 0.15, snow: [7, -6], hemi: 0.3 },
  },
  grinch: {
    safe: { top: "#03100d", hor: "#163f4a", fog: "#0b2026", dens: 0.0027, aur: 1, snow: [1.2, -3.2], hemi: 0.4 },
    danger: { top: "#161b26", hor: "#5f6c84", fog: "#39445a", dens: 0.0085, aur: 0, snow: [20, -10], hemi: 0.5 },
    cursed: { top: "#0c0303", hor: "#4a1810", fog: "#2a0d09", dens: 0.004, aur: 0.1, snow: [6, -6], hemi: 0.32 },
  },
};

function canvasTex(size, draw) {
  const c = document.createElement("canvas"); c.width = c.height = size; draw(c.getContext("2d"), size);
  const t = new THREE.CanvasTexture(c); t.needsUpdate = true; return t;
}
const dotTex = () => canvasTex(64, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.35, "rgba(255,255,255,.75)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, s, s); });
const glowTex = () => canvasTex(128, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, "rgba(255,255,255,.9)"); r.addColorStop(0.2, "rgba(255,255,255,.35)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, s, s); });
const moonTex = () => canvasTex(256, (g, s) => { const r = g.createRadialGradient(s * 0.45, s * 0.42, s * 0.05, s / 2, s / 2, s * 0.32); r.addColorStop(0, "#fffdf2"); r.addColorStop(0.8, "#efe6c4"); r.addColorStop(1, "rgba(239,230,196,0)"); g.fillStyle = r; g.beginPath(); g.arc(s / 2, s / 2, s * 0.32, 0, 6.283); g.fill(); g.fillStyle = "rgba(180,170,140,.25)"; [[0.42, 0.44, 0.05], [0.56, 0.55, 0.035], [0.5, 0.38, 0.025]].forEach(([x, y, rr]) => { g.beginPath(); g.arc(s * x, s * y, s * rr, 0, 6.283); g.fill(); }); });
const stripeTex = () => { const t = canvasTex(64, (g, s) => { g.fillStyle = "#fff"; g.fillRect(0, 0, s, s); g.fillStyle = "#c81d2c"; for (let i = -s; i < s * 2; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 8, 0); g.lineTo(i + 8 - s, s); g.lineTo(i - s, s); g.fill(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 6); return t; };

// ── particule (aditive sau normale), un singur Points per sistem ──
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
      uniforms: { map: { value: tex } }, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: "attribute float size; attribute vec4 colorA; varying vec4 vC; void main(){ vC=colorA; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=size*(320.0/-mv.z); gl_Position=projectionMatrix*mv; }",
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
      if (this.life[i] <= 0) { // scoatem particula: o înlocuim cu ultima
        const j = --this.n;
        if (i !== j) { this.p.copyWithin(i * 3, j * 3, j * 3 + 3); this.v.copyWithin(i * 3, j * 3, j * 3 + 3); this.c.copyWithin(i * 4, j * 4, j * 4 + 4); this.s[i] = this.s[j]; this.life[i] = this.life[j]; this.maxLife[i] = this.maxLife[j]; this.g[i] = this.g[j]; this.grow[i] = this.grow[j]; this.a0[i] = this.a0[j]; }
        continue;
      }
      this.v[i * 3 + 1] -= this.g[i] * dt;
      this.p[i * 3] += this.v[i * 3] * dt; this.p[i * 3 + 1] += this.v[i * 3 + 1] * dt; this.p[i * 3 + 2] += this.v[i * 3 + 2] * dt;
      this.s[i] += this.grow[i] * dt;
      const k = this.life[i] / this.maxLife[i]; this.c[i * 4 + 3] = this.a0[i] * Math.min(1, k * 2.2);
    }
    this.geo.setDrawRange(0, this.n);
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.colorA.needsUpdate = true; this.geo.attributes.size.needsUpdate = true;
  }
}

function groundH(x, z) {
  let h = 1.6 * Math.sin(x * 0.045) * Math.cos(z * 0.031) + 0.9 * Math.sin(x * 0.11 + z * 0.07) + 0.5 * Math.sin(z * 0.13 - x * 0.05);
  h += Math.max(0, Math.abs(x) - 42) * 0.32; // dealuri pe margini
  return h;
}

const BULB_COLS = ["#ff3b3b", "#ffd34d", "#3bd16f", "#4fa8ff", "#ff7ad9"];
function houseMaterials(envMap) {
  const std = (c, r = 0.85, m = 0) => new THREE.MeshStandardMaterial({ color: C(c), roughness: r, metalness: m, envMap, envMapIntensity: 0.4 });
  return {
    wall: ["#6e4630", "#b9a891", "#4f607c", "#7d5238"].map((c) => std(c)), roof: ["#7a1c24", "#2a3c64", "#33553a", "#55284a"].map((c) => std(c, 0.7)),
    snow: std("#d3ddef", 0.95), chim: std("#7a3326"), door: std("#3b2416"), wreath: std("#1f6b35", 0.7),
    bow: new THREE.MeshBasicMaterial({ color: C("#ff2a3a").multiplyScalar(1.6) }),
    bulbs: BULB_COLS.map((c) => { const m = new THREE.MeshBasicMaterial({ color: C(c).multiplyScalar(2.2) }); m.userData.base = C(c).multiplyScalar(2.2); return m; }),
    shadow: new THREE.MeshBasicMaterial({ color: 0x000814, transparent: true, opacity: 0.28, depthWrite: false }),
    bulbOff: new THREE.MeshStandardMaterial({ color: C("#2a2d36"), roughness: 0.6 }),
    treeOn: new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(2.3, 2.3, 2.3) }),
    treeOff: new THREE.MeshStandardMaterial({ color: C("#2a2d36"), roughness: 0.6 }),
    fol: std("#17402b", 0.9), presents: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.1, envMap, envMapIntensity: 0.6 }),
  };
}
function makeHouse(v, M) {
  const g = new THREE.Group(); const parts = {};
  const add = (key, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
    const gg = (geo.index ? geo.toNonIndexed() : geo).applyMatrix4(m); (parts[key] = parts[key] || []).push(gg);
  };
  const w = 5, d = 4.4, h = 3.3;
  add("wall", new THREE.BoxGeometry(w, h, d), 0, h / 2, 0);
  const gable = new THREE.Shape(); gable.moveTo(-w / 2, 0); gable.lineTo(w / 2, 0); gable.lineTo(0, 2.3); gable.lineTo(-w / 2, 0);
  add("wall", new THREE.ExtrudeGeometry(gable, { depth: d, bevelEnabled: false }), 0, h, -d / 2);
  const slope = Math.atan2(2.3, w / 2); const len = Math.hypot(w / 2, 2.3) + 0.5;
  [-1, 1].forEach((sg) => {
    add("roof", new THREE.BoxGeometry(len, 0.28, d + 0.8), sg * w / 4, h + 1.15, 0, 0, 0, -sg * slope);
    add("snow", new THREE.BoxGeometry(len - 0.15, 0.42, d + 0.95), sg * (w / 4 + 0.03), h + 1.43, 0, 0, 0, -sg * slope);
  });
  add("chim", new THREE.BoxGeometry(0.75, 1.8, 0.75), 1.4, h + 2.2, -0.6);
  add("snow", new THREE.BoxGeometry(0.95, 0.22, 0.95), 1.4, h + 3.15, -0.6);
  [[-1.4, 1.9], [1.4, 1.9]].forEach(([x, y]) => add("win", new THREE.PlaneGeometry(0.85, 0.85), x, y, d / 2 + 0.02));
  add("win", new THREE.PlaneGeometry(0.85, 0.85), w / 2 + 0.02, 1.9, 0, 0, Math.PI / 2, 0);
  add("win", new THREE.CircleGeometry(0.38, 16), 0, h + 0.9, d / 2 + 0.02);
  add("door", new THREE.PlaneGeometry(1.05, 1.9), 0, 0.95, d / 2 + 0.03);
  add("wreath", new THREE.TorusGeometry(0.3, 0.09, 8, 20), 0, 1.45, d / 2 + 0.08);
  add("bow", new THREE.SphereGeometry(0.08, 8, 8), 0, 1.18, d / 2 + 0.12);
  for (let i = 0; i < 11; i++) { const x = -w / 2 - 0.2 + (i / 10) * (w + 0.4); const sag = Math.sin((i / 10) * Math.PI) * 0.18; add(`b${i % 5}`, new THREE.SphereGeometry(0.1, 8, 8), x, h + 0.05 - sag, d / 2 + 0.45); }
  const winMat = new THREE.MeshBasicMaterial({ color: C("#ffbf5e").multiplyScalar(2.6) }); winMat.userData.base = winMat.color.clone();
  const matOf = { wall: M.wall[v % 4], roof: M.roof[v % 4], snow: M.snow, chim: M.chim, win: winMat, door: M.door, wreath: M.wreath, bow: M.bow };
  Object.entries(parts).forEach(([k, list]) => { const mat = k[0] === "b" && k.length === 2 ? M.bulbs[+k[1]] : matOf[k]; g.add(new THREE.Mesh(mergeBufferGeometries(list), mat)); });
  const sh = new THREE.Mesh(new THREE.CircleGeometry(4.2, 24), M.shadow); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.05; sh.scale.set(1.15, 0.9, 1); g.add(sh);
  const bulbMeshes = g.children.filter((m) => M.bulbs.includes(m.material));
  // bradul din curte, cu instalație (se aprinde la Santa / se stinge când fură Grinch)
  const tx = w / 2 + 1.9, tz = d / 2 + 1.4;
  const fparts = [[1.25, 1.6, 0.9], [0.95, 1.3, 1.8], [0.6, 1.0, 2.6]].map(([r, hh, y]) => { const c = new THREE.ConeGeometry(r, hh, 10); c.translate(tx, y, tz); return c.toNonIndexed(); });
  g.add(new THREE.Mesh(mergeBufferGeometries(fparts), M.fol));
  const tb = []; const tcol = [];
  for (let i = 0; i < 16; i++) { const y = 0.5 + (i / 16) * 2.4; const r = 1.15 * (1 - (y - 0.3) / 3.0) + 0.05; const a = i * 2.4; const sg = new THREE.SphereGeometry(0.075, 6, 6).toNonIndexed(); sg.translate(tx + Math.cos(a) * r, y, tz + Math.sin(a) * r); tb.push(sg); const c = C(BULB_COLS[i % 5]); for (let k = 0; k < sg.attributes.position.count; k++) tcol.push(c.r, c.g, c.b); }
  const star = new THREE.OctahedronGeometry(0.22).toNonIndexed(); star.translate(tx, 3.25, tz); tb.push(star); const sc = C("#ffd34d"); for (let k = 0; k < star.attributes.position.count; k++) tcol.push(sc.r, sc.g, sc.b);
  const tg = mergeBufferGeometries(tb); tg.setAttribute("color", new THREE.Float32BufferAttribute(tcol, 3));
  const treeLights = new THREE.Mesh(tg, M.treeOn); g.add(treeLights);
  // cadourile de pe prag (apar la Santa / dispar la Grinch)
  const pb = []; const pcol = [];
  [[-1.3, 0.55, d / 2 + 1.0, "#c8202f", "#f2c45a"], [-0.5, 0.42, d / 2 + 1.5, "#2a7d46", "#f2c45a"], [0.9, 0.5, d / 2 + 1.1, "#4fa8ff", "#ffffff"]].forEach(([x, sz, z, c1, c2]) => {
    [[sz, sz, sz, c1], [sz * 1.04, sz * 1.02, sz * 0.22, c2], [sz * 0.22, sz * 1.02, sz * 1.04, c2]].forEach(([a, b, c, col]) => { const bg = new THREE.BoxGeometry(a, b, c).toNonIndexed(); bg.translate(x, sz / 2, z); pb.push(bg); const cc = C(col); for (let k = 0; k < bg.attributes.position.count; k++) pcol.push(cc.r, cc.g, cc.b); });
  });
  const pg = mergeBufferGeometries(pb); pg.setAttribute("color", new THREE.Float32BufferAttribute(pcol, 3));
  const presents = new THREE.Mesh(pg, M.presents); g.add(presents);
  g.userData = { winMat, bulbMeshes, treeLights, presents, chimTop: new THREE.Vector3(1.4, h + 3.4, -0.6), door: new THREE.Vector3(0, 0.1, d / 2 + 1.4), state: "lit" };
  return g;
}

function makeSleigh(team, envMap, figureUrl, portraitUrl, glow) {
  const T = TEAM3[team];
  const g = new THREE.Group();
  const body = team === "grinch"
    ? new THREE.MeshStandardMaterial({ color: C("#0f3a22"), roughness: 0.62, metalness: 0.15, envMap, envMapIntensity: 0.6 })
    : new THREE.MeshStandardMaterial({ color: C(T.body), roughness: 0.32, metalness: 0.25, envMap, envMapIntensity: 1.1 });
  const gold = team === "grinch"
    ? new THREE.MeshStandardMaterial({ color: C("#7a4bd0"), emissive: C("#3a1580"), roughness: 0.35, metalness: 0.6, envMap, envMapIntensity: 1 })
    : new THREE.MeshStandardMaterial({ color: C(T.trim), roughness: 0.22, metalness: 1, envMap, envMapIntensity: 1.6 });
  const sh = new THREE.Shape();
  sh.moveTo(-2.4, 0); sh.lineTo(1.5, 0); sh.quadraticCurveTo(2.6, 0, 2.75, 0.95); sh.quadraticCurveTo(2.9, 1.9, 2.25, 2.1); sh.quadraticCurveTo(1.85, 2.15, 1.95, 1.75);
  sh.quadraticCurveTo(1.9, 1.15, 1.0, 1.1); sh.lineTo(-1.2, 1.1); sh.quadraticCurveTo(-1.65, 1.15, -1.75, 1.85); sh.lineTo(-2.45, 1.95); sh.quadraticCurveTo(-2.75, 1.1, -2.6, 0.5); sh.quadraticCurveTo(-2.55, 0, -2.4, 0);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 2.1, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 3, curveSegments: 18 });
  geo.translate(0, 0, -1.05);
  g.add(new THREE.Mesh(geo, body));
  const edge = [[-2.45, 1.95], [-1.75, 1.85], [-1.2, 1.12], [1.0, 1.12], [1.95, 1.75], [2.25, 2.1], [2.75, 1.4]];
  [-1.17, 1.17].forEach((z) => {
    const curve = new THREE.CatmullRomCurve3(edge.map(([x, y]) => new THREE.Vector3(x, y, z)));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.075, 8), gold));
    const run = new THREE.CatmullRomCurve3([[-2.7, -0.55], [0.5, -0.6], [2.2, -0.55], [3.05, -0.25], [3.25, 0.35], [2.95, 0.75], [2.65, 0.45]].map(([x, y]) => new THREE.Vector3(x, y, z * 0.85)));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(run, 60, 0.09, 8), gold));
    [-1.7, 0, 1.5].forEach((x) => { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.65, 8), gold); s.position.set(x, -0.28, z * 0.85); g.add(s); });
  });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 2.0), new THREE.MeshStandardMaterial({ color: C(T.seat), roughness: 0.95 })); seat.position.set(-1.55, 1.35, 0); g.add(seat);
  const sack = new THREE.Mesh(new THREE.SphereGeometry(0.95, 24, 16), new THREE.MeshStandardMaterial({ color: C(T.sack), roughness: 0.8 })); sack.scale.set(0.95, 1.1, 1); sack.position.set(-2.05, 2.25, 0); g.add(sack);
  if (team === "grinch") { // furtunul încolăcit lângă sac (aspiratorul de cadouri)
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.12, 10, 28), new THREE.MeshStandardMaterial({ color: C("#1f6b35"), emissive: C("#0b3a18"), roughness: 0.5 }));
    coil.position.set(-2.5, 1.5, 1.1); coil.rotation.y = 0.4; g.add(coil);
    const nz = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.32, 0.7, 14), gold); nz.position.set(-2.05, 1.05, 0); g.add(nz);
  }
  [["#e8eef8", "#d7263d", -2.4, 3.2, 0.3], ["#2a7d46", "#f2c45a", -1.75, 3.05, -0.35], ["#f2c45a", "#b3121f", -2.0, 3.35, -0.05]].forEach(([c1, c2, x, y, z], i) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.55), new THREE.MeshStandardMaterial({ color: C(c1), roughness: 0.5 })); b.position.set(x, y, z); b.rotation.set(0.3 * i, 0.5 * i, 0.2); g.add(b);
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.58, 0.12), new THREE.MeshStandardMaterial({ color: C(c2), roughness: 0.4, metalness: 0.4 })); r.position.copy(b.position); r.rotation.copy(b.rotation); g.add(r);
  });
  // felinarul din față (strălucește)
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 12), new THREE.MeshBasicMaterial({ color: C(T.glow).multiplyScalar(3) })); lamp.position.set(2.3, 2.3, 0); g.add(lamp);
  const lampGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: C(T.glow), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); lampGlow.scale.set(2.4, 2.4, 1); lampGlow.position.copy(lamp.position); g.add(lampGlow);
  // personajul jucătorului: jumătatea de sus a imaginii întregi (sau portretul)
  const rider = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: true, alphaTest: 0.08 }));
  rider.position.set(-0.45, 2.25, 0); rider.scale.set(0.001, 0.001, 1); g.add(rider);
  const loader = new THREE.TextureLoader();
  const useTex = (tex, frac, w, h) => { tex.encoding = THREE.sRGBEncoding; tex.repeat.set(1, frac); tex.offset.set(0, 1 - frac); rider.material.map = tex; rider.material.needsUpdate = true; rider.scale.set(w, h, 1); rider.position.y = 1.15 + h / 2; };
  const portrait = () => portraitUrl && loader.load(portraitUrl, (t) => useTex(t, 1, 1.5, 1.5));
  if (figureUrl) loader.load(figureUrl, (t) => useTex(t, 0.6, 2.9, 2.9 * 1.5 * 0.6), undefined, portrait); else portrait();
  // Grinch: duze cu flacără verde; Santa: praf de stele (din particule)
  const jets = [];
  if (team === "grinch") {
    [-0.55, 0.55].forEach((z) => {
      const j = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.6, 16, 1, true), new THREE.MeshBasicMaterial({ color: C("#7dff9a").multiplyScalar(2.2), transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }));
      j.rotation.z = Math.PI / 2; j.position.set(-3.25, 0.7, z); g.add(j); jets.push(j);
    });
  }
  const light = new THREE.PointLight(C(T.glow), 1.1, 16, 2); light.position.set(0.5, 1.5, 0); g.add(light);
  const blob = new THREE.Mesh(new THREE.CircleGeometry(2.6, 24), new THREE.MeshBasicMaterial({ color: 0x000814, transparent: true, opacity: 0.25, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2;
  g.userData = { jets, blob, sack, nozzle: new THREE.Vector3(-2.05, 0.7, 0) };
  return g;
}

function makeDestination(team, envMap, glow, M) {
  const g = new THREE.Group();
  const std = (c, r = 0.8, m = 0) => new THREE.MeshStandardMaterial({ color: C(c), roughness: r, metalness: m, envMap, envMapIntensity: 0.5 });
  const lights = [];
  if (team === "grinch") {
    const geo = new THREE.ConeGeometry(30, 46, 40, 12);
    const pos = geo.attributes.position; const col = [];
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const n = Math.sin(x * 0.4) * Math.cos(z * 0.35) * 1.6 + Math.sin(y * 0.5 + x) * 0.8;
      pos.setXYZ(i, x + x * n * 0.03, y, z + z * n * 0.03);
      const snow = y > 12 ? 1 : 0; const c = snow ? C("#b9c6dc") : C("#23272f"); col.push(c.r, c.g, c.b);
    }
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
    const peak = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true })); peak.position.y = 21; g.add(peak);
    const cave = new THREE.Mesh(new THREE.CircleGeometry(5.5, 32, 0, Math.PI), new THREE.MeshBasicMaterial({ color: C("#6dff8e").multiplyScalar(2.4) })); cave.position.set(0, 0.1, 27.6); g.add(cave);
    lights.push(cave);
    for (let i = 0; i < 14; i++) {
      const s = 0.9 + Math.random() * 1.2; const b = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), std(["#c8202f", "#f2c45a", "#3bd16f", "#4fa8ff", "#b98cff"][i % 5], 0.5));
      b.position.set((Math.random() - 0.5) * 14, s / 2 + Math.floor(i / 6) * 1.1, 31 + Math.random() * 4); b.rotation.y = Math.random() * 3; g.add(b);
    }
    const pl = new THREE.PointLight(C("#7dff9a"), 1.3, 50, 2); pl.position.set(0, 4, 32); g.add(pl);
  } else {
    const ws = makeHouse(0, M); ws.scale.set(2.7, 2.4, 2.4); g.add(ws);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 22, 24), new THREE.MeshStandardMaterial({ map: stripeTex(), roughness: 0.4 })); pole.position.set(-11, 11, 9); g.add(pole);
    const star = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: C("#ffd66b"), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); star.scale.set(9, 9, 1); star.position.set(-11, 22.5, 9); g.add(star);
    const starCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.9), new THREE.MeshBasicMaterial({ color: C("#ffe08a").multiplyScalar(3) })); starCore.position.copy(star.position); g.add(starCore);
    lights.push(starCore);
    const gift = new THREE.Group(); gift.position.set(9, 0, 10);
    const gb = new THREE.Mesh(new THREE.BoxGeometry(5, 4, 5), std("#c8202f", 0.45, 0.1)); gb.position.y = 2; gift.add(gb);
    const lid = new THREE.Group(); lid.position.y = 4.2;
    lid.add(new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.8, 5.5), std("#c8202f", 0.45, 0.1)));
    const rib = std("#f2c45a", 0.25, 1);
    [[5.6, 0.85, 1], [1, 0.85, 5.6]].forEach(([a, b, c]) => lid.add(new THREE.Mesh(new THREE.BoxGeometry(a, b, c), rib)));
    gift.add(lid); [[5.05, 4.05, 1], [1, 4.05, 5.05]].forEach(([a, b, c]) => { const r = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), rib); r.position.y = 2; gift.add(r); });
    const inner = new THREE.PointLight(C("#ffd66b"), 0, 40, 2); inner.position.y = 4.5; gift.add(inner);
    g.add(gift); g.userData.lid = lid; g.userData.giftLight = inner;
    const pl = new THREE.PointLight(C("#ffbf5e"), 1.1, 60, 2); pl.position.set(0, 8, 16); g.add(pl);
  }
  // raza de lumină (la final)
  // raza de lumină: se estompează spre vârf și spre margini (nu „perete”)
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 3.6, 90, 40, 1, true), new THREE.ShaderMaterial({
    uniforms: { col: { value: C(team === "grinch" ? "#7dff9a" : "#ffd66b") }, a: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: "varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv=uv; vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.0); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }",
    fragmentShader: "uniform vec3 col; uniform float a; varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ float edge=pow(abs(dot(vN,vV)),2.0); float fade=pow(1.0-vUv.y,1.6); gl_FragColor=vec4(col*1.6, edge*fade*a); }",
  }));
  beam.position.set(team === "grinch" ? 0 : 9, 45, team === "grinch" ? 30 : 10); g.add(beam);
  g.userData.beam = beam; g.userData.glowParts = lights;
  return g;
}

export function createSleighWorld(container, { team, figureUrl, portraitUrl, onPick, onLabels, onLightning }) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  } catch { return null; }
  if (!renderer.getContext()) return null;
  const LOW = (navigator.hardwareConcurrency || 8) <= 4;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, LOW ? 1.2 : 1.6));
  renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:manipulation";
  container.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(48, 1, 0.5, 2000);
  const dot = dotTex(), glow = glowTex();

  // reflexii pentru metal (aur) — mediu simplu, generat
  const envScene = new THREE.Scene();
  const es = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true }));
  { const p = es.geometry.attributes.position; const col = []; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 10; const c = new THREE.Color().lerpColors(C("#1a2350"), C("#ffd9a0"), Math.max(0, y) ** 0.6); col.push(c.r, c.g, c.b); } es.geometry.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); }
  envScene.add(es);
  const pm = new THREE.PMREMGenerator(renderer); const envMap = pm.fromScene(envScene, 0.04).texture; pm.dispose();

  // cer (gradient), stele, lună, aurore
  const skyU = { top: { value: C(ZONE3[team].safe.top) }, hor: { value: C(ZONE3[team].safe.hor) } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(950, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: skyU,
    vertexShader: "varying vec3 vP; void main(){ vP=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
    fragmentShader: "uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float h=clamp(vP.y*1.6,0.0,1.0); gl_FragColor=vec4(mix(hor,top,pow(h,0.7)),1.0); }",
  }));
  scene.add(sky);
  { const n = 1400, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const th = Math.random() * 6.283, ph = Math.acos(Math.random() * 0.92); p.set([Math.sin(ph) * Math.cos(th) * 880, Math.cos(ph) * 880 + 20, Math.sin(ph) * Math.sin(th) * 880], i * 3); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(p, 3));
    scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ size: 1.7, sizeAttenuation: false, color: 0xffffff, transparent: true, opacity: 0.85, map: dot, depthWrite: false, fog: false }))); }
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex(), fog: false, depthWrite: false })); moon.scale.set(80, 80, 1); moon.position.set(260, 300, -760); scene.add(moon);
  const moonGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: C("#c9d8ff"), blending: THREE.AdditiveBlending, transparent: true, opacity: 0.6, fog: false, depthWrite: false })); moonGlow.scale.set(320, 320, 1); moonGlow.position.copy(moon.position); scene.add(moonGlow);
  const aurU = { uTime: { value: 0 }, uAlpha: { value: 1 }, uC1: { value: team === "santa" ? C("#38ffb0") : C("#3dff7a") }, uC2: { value: team === "santa" ? C("#8a6bff") : C("#c35cff") } };
  const aurMat = new THREE.ShaderMaterial({
    uniforms: aurU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    vertexShader: "uniform float uTime; varying vec2 vUv; void main(){ vUv=uv; vec3 p=position; p.z+=sin(p.x*0.012+uTime*0.3)*40.0; p.y+=sin(p.x*0.02+uTime*0.5)*6.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0); }",
    fragmentShader: "uniform float uTime; uniform float uAlpha; uniform vec3 uC1; uniform vec3 uC2; varying vec2 vUv; void main(){ float x=vUv.x*7.0; float n=(sin(x*1.7+uTime*0.5)*0.5+0.5)*(sin(x*3.3-uTime*0.8)*0.5+0.5); float v=smoothstep(0.0,0.3,vUv.y)*(1.0-smoothstep(0.45,1.0,vUv.y)); float rays=0.55+0.45*sin(vUv.x*140.0+uTime*1.5+sin(vUv.x*24.0)*3.0); vec3 col=mix(uC1,uC2,smoothstep(0.2,0.9,vUv.y)); gl_FragColor=vec4(col*1.4, pow(n,1.3)*v*rays*0.55*uAlpha); }",
  });
  [[-80, 230, -620, 900], [120, 270, -700, 800]].forEach(([x, y, z, w]) => { const a = new THREE.Mesh(new THREE.PlaneGeometry(w, 220, 120, 1), aurMat); a.position.set(x, y, z); scene.add(a); });

  // lumini + ceață
  const hemi = new THREE.HemisphereLight(C("#8fb0ff"), C("#121828"), 0.55); scene.add(hemi);
  const moonLight = new THREE.DirectionalLight(C("#b8ccff"), 0.5); moonLight.position.set(120, 180, 60); scene.add(moonLight);
  scene.fog = new THREE.FogExp2(C(ZONE3[team].safe.fog), 0.0027);

  // teren de zăpadă
  const tg = new THREE.PlaneGeometry(760, 980, 150, 190); tg.rotateX(-Math.PI / 2); tg.translate(0, 0, -170);
  { const p = tg.attributes.position; const col = []; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); const h = groundH(x, z); p.setY(i, h); const c = new THREE.Color().lerpColors(C("#6f7f9f"), C("#a9b7d3"), Math.min(1, Math.max(0, (h + 2) / 6))); col.push(c.r, c.g, c.b); }
    tg.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); tg.computeVertexNormals(); }
  scene.add(new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, envMap, envMapIntensity: 0.25 })));

  // munți în depărtare
  for (let i = 0; i < 9; i++) {
    const r = 70 + Math.random() * 70, h = 90 + Math.random() * 90;
    const geo = new THREE.ConeGeometry(r, h, 36, 10); const p = geo.attributes.position; const col = [];
    for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k); const n = 1 + 0.12 * Math.sin(x * 0.08 + z * 0.05) + 0.08 * Math.sin(y * 0.2); p.setXYZ(k, x * n, y, z * n); const c = y > h * 0.12 ? C("#aebbd4") : C("#1c2540"); col.push(c.r, c.g, c.b); }
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }));
    m.position.set(-420 + i * 105 + (Math.random() - 0.5) * 40, h / 2 - 8, -450 - Math.random() * 70); scene.add(m);
  }

  // pădure de brazi (instanțe)
  {
    const parts = [], snowParts = [];
    [[2.6, 3.4, 2.4], [2.0, 3.0, 4.2], [1.3, 2.4, 5.8]].forEach(([r, h, y]) => { const c = new THREE.ConeGeometry(r, h, 10); c.translate(0, y, 0); parts.push(c); const s = new THREE.ConeGeometry(r * 0.72, h * 0.42, 10); s.translate(0, y + h * 0.3, 0); snowParts.push(s); });
    const trunk = new THREE.CylinderGeometry(0.3, 0.4, 1.6, 6); trunk.translate(0, 0.8, 0); parts.push(trunk);
    const fol = mergeBufferGeometries(parts.map((p) => p.toNonIndexed())), sno = mergeBufferGeometries(snowParts.map((p) => p.toNonIndexed()));
    const N = 520; const im1 = new THREE.InstancedMesh(fol, new THREE.MeshStandardMaterial({ color: C("#16382a"), roughness: 0.9 }), N); const im2 = new THREE.InstancedMesh(sno, new THREE.MeshStandardMaterial({ color: C("#c3cfe6"), roughness: 0.95 }), N);
    const m4 = new THREE.Matrix4(); let k = 0; let guard = 0;
    const routeDist = (x, z) => { let d = 1e9; for (let i = 0; i < 9; i++) { const s = stopPos(i); d = Math.min(d, Math.hypot(x - s.x, (z - s.z) * 0.8)); } return d; };
    while (k < N && guard++ < 6000) {
      const x = (Math.random() - 0.5) * 300, z = 40 - Math.random() * 520;
      if (routeDist(x, z) < 19 || Math.abs(x) < 6) continue;
      let blocked = false; for (let i = 0; i < 9 && !blocked; i++) { const c = stopPos(i); if (x > c.x - 17 && x < c.x + 20 && z > c.z - 8 && z < c.z + 44) blocked = true; }
      const dc = stopPos(8); if (Math.hypot(x - dc.x, z - (dc.z - 16)) < 72) blocked = true;
      if (blocked) continue;
      const sc = 0.8 + Math.random() * 1.1; m4.compose(new THREE.Vector3(x, groundH(x, z) - 0.2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.random() * 6, 0)), new THREE.Vector3(sc, sc * (0.9 + Math.random() * 0.4), sc));
      im1.setMatrixAt(k, m4); im2.setMatrixAt(k, m4); k++;
    }
    im1.count = im2.count = k; scene.add(im1, im2);
  }

  // satele: 4 case la fiecare oprire 1–7
  const HM = houseMaterials(envMap);
  const stops = [];
  for (let i = 1; i <= 7; i++) {
    const c = stopPos(i); const houses = [];
    HOUSE_OFF.forEach(([dx, dz], v) => {
      const h = makeHouse((v + i) % 4, HM); const x = c.x + dx, z = c.z + dz;
      h.position.set(x, groundH(x, z) - 0.15, z); h.rotation.y = (dx / 10.5) * -0.22; scene.add(h); houses.push(h);
    });
    stops[i] = houses;
  }
  // Santa pleacă printre case triste (fără lumini, fără cadouri) și lasă lumină în urmă;
  // Grinch pleacă printre case pline de lumini și cadouri și lasă întuneric în urmă.
  const setHouse = (h, st) => {
    const u = h.userData; u.state = st;
    if (st === "lit") u.winMat.color.copy(u.winMat.userData.base); else if (st === "dim") u.winMat.color.copy(u.winMat.userData.base).multiplyScalar(0.12); else u.winMat.color.copy(C("#14161e"));
    const on = st === "lit"; u.bulbMeshes.forEach((m) => { m.material = on ? m.userData.onMat : HM.bulbOff; });
    u.treeLights.material = on ? HM.treeOn : HM.treeOff; u.presents.visible = on;
  };
  stops.forEach((hs) => hs && hs.forEach((h) => { h.userData.bulbMeshes.forEach((m) => { m.userData.onMat = m.material; }); setHouse(h, team === "grinch" ? "lit" : "dim"); }));
  const dest = makeDestination(team, envMap, glow, HM); const dp = stopPos(8).add(new THREE.Vector3(0, 0, -16)); dest.position.set(dp.x, groundH(dp.x, dp.z) - 0.3, dp.z); scene.add(dest);
  // lumini calde la satul curent
  const stopLights = [0, 1].map(() => { const l = new THREE.PointLight(C("#ffb35c"), 0.9, 26, 2); scene.add(l); return l; });
  // inele de selecție (case alese)
  const ringMat = new THREE.MeshBasicMaterial({ color: C(TEAM3[team].glow).multiplyScalar(2), transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
  const rings = [0, 1, 2, 3].map(() => { const r = new THREE.Mesh(new THREE.RingGeometry(4.3, 4.65, 48), ringMat); r.rotation.x = -Math.PI / 2; r.visible = false; scene.add(r); return r; });

  // sania
  const sleigh = makeSleigh(team, envMap, figureUrl, portraitUrl, glow); scene.add(sleigh); scene.add(sleigh.userData.blob);
  const giftBox = (c1, c2, s0 = 0.8) => { const gg = new THREE.Group(); gg.add(new THREE.Mesh(new THREE.BoxGeometry(s0, s0, s0), new THREE.MeshStandardMaterial({ color: C(c1), roughness: 0.4, envMap, envMapIntensity: 0.8 }))); const rb = new THREE.MeshBasicMaterial({ color: C(c2).multiplyScalar(1.6) }); gg.add(new THREE.Mesh(new THREE.BoxGeometry(s0 * 1.04, s0 * 1.04, s0 * 0.2), rb), new THREE.Mesh(new THREE.BoxGeometry(s0 * 0.2, s0 * 1.04, s0 * 1.04), rb)); gg.visible = false; scene.add(gg); return gg; };
  const dropBox = giftBox("#c8202f", "#ffd34d", 0.9);
  const loot = [giftBox("#c8202f", "#ffd34d"), giftBox("#2a7d46", "#ffffff"), giftBox("#4fa8ff", "#ffd34d")];
  const hoseTex = (() => { const t = canvasTex(64, (g2, sz) => { g2.fillStyle = "#1c6b34"; g2.fillRect(0, 0, sz, sz); g2.fillStyle = "#0c3318"; for (let y = 0; y < sz; y += 8) g2.fillRect(0, y, sz, 3); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 8); return t; })();
  const hose = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 1, 14, 1, true), new THREE.MeshStandardMaterial({ map: hoseTex, emissive: C("#0b4a1c"), roughness: 0.5, side: THREE.DoubleSide }));
  hose.geometry.translate(0, -0.5, 0); hose.visible = false; scene.add(hose);
  const alarmLight = new THREE.PointLight(C("#ff2a2a"), 0, 30, 2); scene.add(alarmLight);
  // particule
  const sparks = new Particles(2600, dot, true); scene.add(sparks.points);
  const smoke = new Particles(500, dot, false); scene.add(smoke.points);
  // ninsoarea (urmează camera)
  const SN = 2200; const snowP = new Float32Array(SN * 3); for (let i = 0; i < SN; i++) snowP.set([(Math.random() - 0.5) * 120, Math.random() * 70, (Math.random() - 0.5) * 120], i * 3);
  const snowGeo = new THREE.BufferGeometry(); snowGeo.setAttribute("position", new THREE.BufferAttribute(snowP, 3).setUsage(THREE.DynamicDrawUsage));
  const snowPts = new THREE.Points(snowGeo, new THREE.PointsMaterial({ size: 0.2, map: dot, transparent: true, depthWrite: false, color: 0xffffff, opacity: 0.95 })); snowPts.frustumCulled = false; scene.add(snowPts);
  // reflectoare (Grinch, atelierul) — conuri de lumină
  const beams = [0, 1].map((k) => {
    const piv = new THREE.Group(); const m = new THREE.Mesh(new THREE.ConeGeometry(9, 70, 32, 1, true), new THREE.MeshBasicMaterial({ color: C("#ffe2a0"), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.position.y = 35; m.rotation.x = Math.PI; piv.add(m); const s = stopPos(6 + k); piv.position.set(s.x + (k ? 22 : -22), 0, s.z - 10); scene.add(piv); piv.userData.m = m; return piv;
  });

  // post-procesare: strălucire (bloom) + gamma
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.85, 0.45, 0.9); composer.addPass(bloom);
  composer.addPass(new ShaderPass(GammaCorrectionShader));

  // ── stare ──
  const S = {
    zone: "safe", zoneT: 1, from: null, to: null, mode: "intro", at: 0, travel: null, choice: 0, shake: 0, crash: null, finale: null, dead: false,
    act: null, hold: null, alarm: null, sackT: 0, sackTarget: 0, pendingTotal: 0, touched: {},
    camPos: new THREE.Vector3(0, 40, 60), camLook: new THREE.Vector3(0, 0, -120), face: 0, t0: performance.now(), lightningT: 3, flashT: 0, fwT: 0, lidT: 0,
  };
  const Z = () => ZONE3[team][S.zone];
  const cur = { top: C(ZONE3[team].safe.top), hor: C(ZONE3[team].safe.hor), fog: C(ZONE3[team].safe.fog), dens: 0.0027, aur: 1, hemi: 0.55, snow: [1.2, -3.2] };
  const hover = (i) => { const s = stopPos(i); return i === 8 ? new THREE.Vector3(s.x + (team === "grinch" ? -8 : -2), 17, s.z + (team === "grinch" ? 16 : 10)) : new THREE.Vector3(s.x, 10.5, s.z + 3.5); };
  sleigh.position.copy(hover(0));

  // ── selectare prin atingere (raycast pe casele satului curent) ──
  const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2();
  const onDown = (e) => {
    if (!S.choice || S.mode !== "stop") return;
    const r = renderer.domElement.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hs = stops[S.at] || []; let best = -1, bd = 1e9;
    hs.forEach((h, i) => { if (i >= S.choice) return; const hit = ray.intersectObject(h, true)[0]; if (hit && hit.distance < bd) { bd = hit.distance; best = i; } });
    if (best >= 0) onPick?.(best);
  };
  renderer.domElement.addEventListener("pointerdown", onDown);

  // ── dimensiune ──
  let W = 1, H = 1;
  const resize = () => { const r = container.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height); renderer.setSize(W, H, false); composer.setSize(W, H); bloom.resolution.set(W / 2, H / 2); camera.aspect = W / H; camera.fov = W / H < 0.9 ? 56 : 48; camera.updateProjectionMatrix(); };
  resize(); const ro = new ResizeObserver(resize); ro.observe(container);

  const tmpV = new THREE.Vector3(), look = new THREE.Vector3(), dir = new THREE.Vector3();
  const labelOut = [0, 1, 2, 3, 4].map(() => ({ x: 0, y: 0, v: false })); // 0–3 = numerele caselor · 4 = ușa casei alese (proprietarul)
  let raf = 0, last = performance.now(), running = true, visible = true;
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }); io.observe(container);

  function impact(A) {
    const h = A.h; const top = h.localToWorld(h.userData.chimTop.clone());
    S.sackTarget = S.pendingTotal;
    (S.touched[S.at] = S.touched[S.at] || {})[A.i] = true;
    if (A.type === "gift") {
      if (team === "santa") { burst(top, 170, [[1, 0.84, 0.36], [1, 1, 1], [1, 0.35, 0.3], [0.4, 1, 0.55], [0.45, 0.75, 1]], 11, 1.1, 1.7, 7); setHouse(h, "lit"); const m = h.userData.winMat; m.color.copy(C("#ffe08a").multiplyScalar(6)); setTimeout(() => { if (h.userData.state === "lit") m.color.copy(m.userData.base); }, 1400); }
      else { burst(top, 70, [[0.5, 1, 0.6], [0.8, 0.6, 1], [1, 1, 1]], 6, 0.8, 1.0, 3); setHouse(h, "robbed"); }
    } else if (A.type === "coal") {
      const src = team === "grinch" ? sleigh.userData.sack.getWorldPosition(new THREE.Vector3()) : top;
      for (let i = 0; i < 46; i++) smoke.emit(src.x + (Math.random() - 0.5) * 1.5, src.y + Math.random(), src.z + (Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 2, 2 + Math.random() * 3, (Math.random() - 0.5) * 2, [0.06, 0.06, 0.08], 3 + Math.random() * 3, 2.2, -0.5, 4, 0.85);
      burst(src, 40, [[1, 0.45, 0.1], [1, 0.7, 0.2]], 6, 0.6, 1.1, 6);
    } else if (A.type === "crash") {
      S.crash = performance.now(); S.shake = 0.7;
      burst(sleigh.position.clone(), 140, [[1, 1, 1], [0.85, 0.92, 1], [1, 0.4, 0.4]], 12, 1.2, 1.4, 12);
      if (team === "santa") S.flashT = 0.42; else S.alarm = { h, t0: performance.now() };
    }
  }
  function trailAt(p, n, spread = 0.6) {
    const tc = TEAM3[team].trail;
    for (let i = 0; i < n; i++) { const c = tc[(Math.random() * 3) | 0]; sparks.emit(p.x + (Math.random() - 0.5) * spread, p.y + (Math.random() - 0.5) * spread, p.z + (Math.random() - 0.5) * spread, (Math.random() - 0.5) * 1.2, -0.6 - Math.random(), (Math.random() - 0.5) * 1.2, c, 0.5 + Math.random() * 0.9, 0.9 + Math.random() * 0.9, 1.2); }
  }
  function burst(p, n, cols, speed, size, life, grav = 9) {
    for (let i = 0; i < n; i++) { const th = Math.random() * 6.283, ph = Math.acos(2 * Math.random() - 1), v = speed * (0.4 + Math.random() * 0.6); const c = cols[i % cols.length]; sparks.emit(p.x, p.y, p.z, Math.sin(ph) * Math.cos(th) * v, Math.cos(ph) * v * 0.8 + speed * 0.35, Math.sin(ph) * Math.sin(th) * v, c, size * (0.6 + Math.random() * 0.8), life * (0.7 + Math.random() * 0.5), grav); }
  }

  const frame = (now) => {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!visible || document.hidden) return;
    const t = (now - S.t0) / 1000;
    // ── tranziția atmosferei pe zone ──
    const z = Z(); const k = 1 - Math.exp(-dt * 1.6);
    cur.top.lerp(C(z.top), k); cur.hor.lerp(C(z.hor), k); cur.fog.lerp(C(z.fog), k); cur.dens += (z.dens - cur.dens) * k; cur.aur += (z.aur - cur.aur) * k; cur.hemi += (z.hemi - cur.hemi) * k;
    cur.snow[0] += (z.snow[0] - cur.snow[0]) * k; cur.snow[1] += (z.snow[1] - cur.snow[1]) * k;
    skyU.top.value.copy(cur.top); skyU.hor.value.copy(cur.hor); scene.fog.color.copy(cur.fog); scene.fog.density = cur.dens; aurU.uAlpha.value = cur.aur; aurU.uTime.value = t;
    hemi.intensity = cur.hemi; hemi.color.copy(C("#8fb0ff"));
    // fulgere (Santa, furtuna lui Grinch) / alarmă + reflectoare (Grinch, atelierul)
    if (S.zone === "cursed" && team === "santa" && !S.finale) {
      S.lightningT -= dt; if (S.lightningT <= 0) { S.lightningT = 2.8 + Math.random() * 3.2; S.flashT = 0.42; onLightning?.(); }
    }
    if (S.flashT > 0) { S.flashT -= dt; const f = S.flashT > 0.3 || (S.flashT < 0.2 && S.flashT > 0.12) ? 1 : 0; hemi.intensity += f * 3.2; hemi.color.copy(C("#9dffb8")); }
    const alarm = S.zone === "cursed" && team === "grinch" && !S.finale;
    beams.forEach((b, i) => { b.userData.m.material.opacity += ((alarm ? 0.16 : 0) - b.userData.m.material.opacity) * k; b.rotation.z = Math.sin(t * (0.55 + i * 0.2) + i * 2) * 0.55; b.rotation.x = Math.cos(t * 0.4 + i) * 0.2; });
    if (alarm) { hemi.color.lerpColors(C("#8fb0ff"), C("#ff5a40"), 0.5 + 0.5 * Math.sin(t * 5)); }
    // beculețele de pe case
    HM.bulbs.forEach((m, i) => { m.color.copy(m.userData.base).multiplyScalar(0.5 + 0.5 * Math.sin(t * 2.4 + i * 1.3)); });
    // ── sania ──
    let p;
    if (S.travel) {
      const tr = S.travel; let q = Math.min(1, (now - tr.t0) / tr.dur); const e = q < 0.5 ? 4 * q * q * q : 1 - (-2 * q + 2) ** 3 / 2;
      const a = tr.start || hover(tr.from), b = hover(tr.to); const mid = a.clone().lerp(b, 0.5); mid.y += 9 + a.distanceTo(b) * 0.08;
      p = new THREE.Vector3().copy(a).multiplyScalar((1 - e) ** 2).addScaledVector(mid, 2 * (1 - e) * e).addScaledVector(b, e * e);
      const ahead = Math.min(1, e + 0.02); const pa = new THREE.Vector3().copy(a).multiplyScalar((1 - ahead) ** 2).addScaledVector(mid, 2 * (1 - ahead) * ahead).addScaledVector(b, ahead * ahead);
      dir.subVectors(pa, p); if (dir.lengthSq() > 1e-6) { const yaw = Math.atan2(-dir.z, dir.x); S.face += (yaw - S.face) * Math.min(1, dt * 6); sleigh.rotation.set(0, S.face, Math.atan2(dir.y, Math.hypot(dir.x, dir.z)) * 0.8); }
      trailAt(new THREE.Vector3(-2.9, 0.9, 0).applyMatrix4(sleigh.matrixWorld), 5);
      if (q >= 1) { S.travel = null; S.at = tr.to; S.mode = tr.to === 8 && S.finale === "treasure" ? "treasure" : "stop"; }
    } else {
      const base = S.hold || hover(S.at); p = base.clone(); p.y += Math.sin(t * 1.6) * 0.35;
      const want = S.at === 8 ? 0.35 : 0.18; S.face += (want - S.face) * Math.min(1, dt * 2.5);
      sleigh.rotation.set(Math.sin(t * 1.3) * 0.04, S.face, Math.sin(t * 1.6) * 0.03);
      if (Math.random() < 0.5) trailAt(new THREE.Vector3(-2.9, 0.9, 0).applyMatrix4(sleigh.matrixWorld), 1);
    }
    // ── ACȚIUNEA la casa aleasă: sania zboară deasupra hornului; Santa lasă cadoul, Grinch îl aspiră ──
    if (S.act) {
      const A = S.act; const e = (now - A.t0) / 1000; const h = A.h;
      const top = h.localToWorld(h.userData.chimTop.clone());
      const above = top.clone().add(new THREE.Vector3(team === "grinch" ? 2.4 : 0.3, team === "grinch" ? 5.2 : 5.6, 0.8));
      if (e < 0.55) { const q = e / 0.55; const k2 = q < 0.5 ? 2 * q * q : 1 - (-2 * q + 2) ** 2 / 2; p.lerpVectors(A.from, above, k2); p.y += Math.sin(q * Math.PI) * 1.5; }
      else { p.copy(above); p.y += Math.sin(t * 1.6) * 0.25; }
      S.hold = above;
      if (team === "santa") {
        if (e >= 0.55 && e < 1.0) { const q = (e - 0.55) / 0.45; dropBox.visible = true; dropBox.position.set(above.x - 0.3 + (top.x - above.x + 0.3) * q, above.y - 0.6 + (top.y - above.y + 0.6) * q * q, above.z + (top.z - above.z) * q); dropBox.rotation.y += dt * 9; dropBox.rotation.x += dt * 4; trailAt(dropBox.position, 2, 0.3); }
        else dropBox.visible = false;
      } else {
        sleigh.updateMatrixWorld(); const nz = sleigh.userData.nozzle.clone().applyMatrix4(sleigh.matrixWorld);
        let len = 0; if (e >= 0.5 && e < 0.8) len = (e - 0.5) / 0.3; else if (e >= 0.8 && e < 1.7) len = 1; else if (e >= 1.7 && e < 2.05) len = 1 - (e - 1.7) / 0.35;
        hose.visible = len > 0.01;
        if (hose.visible) {
          const dv = new THREE.Vector3().subVectors(top, nz); const dist = dv.length();
          hose.position.copy(nz); hose.scale.set(1, dist * len, 1); hose.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dv.normalize());
          hose.material.map.offset.y = -t * 3;
          if (e >= 0.75 && e < 1.15) for (let k = 0; k < 4; k++) { const a = Math.random() * 6.283, r = 1.2 + Math.random() * 1.5; sparks.emit(top.x + Math.cos(a) * r, top.y + Math.random() * 0.8, top.z + Math.sin(a) * r, -Math.cos(a) * r * 2.5, 2 + Math.random() * 3, -Math.sin(a) * r * 2.5, k % 2 ? [0.5, 1, 0.6] : [0.9, 1, 0.95], 0.5 + Math.random() * 0.6, 0.45, 0); }
        }
        if (A.type === "gift") loot.forEach((L, k) => {
          const q = (e - 1.0 - k * 0.12) / 0.5;
          if (q > 0 && q < 1) { L.visible = true; const sk = sleigh.userData.sack.getWorldPosition(new THREE.Vector3()); const mid = nz.clone(); L.position.set(q < 0.6 ? top.x + (mid.x - top.x) * (q / 0.6) : mid.x + (sk.x - mid.x) * ((q - 0.6) / 0.4), q < 0.6 ? top.y + (mid.y - top.y) * (q / 0.6) : mid.y + (sk.y - mid.y) * ((q - 0.6) / 0.4), q < 0.6 ? top.z + (mid.z - top.z) * (q / 0.6) : mid.z + (sk.z - mid.z) * ((q - 0.6) / 0.4)); L.rotation.y += dt * 10; L.scale.setScalar(1 - q * 0.5); }
          else L.visible = false;
        });
      }
      if (!A.hit && e >= 1.0) { A.hit = true; impact(A); }
      if (e > 2.4) { S.act = null; hose.visible = false; dropBox.visible = false; loot.forEach((L) => { L.visible = false; }); }
    }
    if (S.alarm) { // Grinch prins: casa clipește roșu/albastru, sirenă de lumină
      const e = (now - S.alarm.t0) / 1000; const m = S.alarm.h.userData.winMat;
      if (e < 2.2) { const red = Math.floor(e * 6) % 2 === 0; m.color.copy(red ? C("#ff2a2a") : C("#2a6bff")).multiplyScalar(3); alarmLight.color.copy(red ? C("#ff2a2a") : C("#2a6bff")); alarmLight.intensity = 2.2; alarmLight.position.copy(S.alarm.h.position).add(new THREE.Vector3(0, 6, 4)); }
      else { alarmLight.intensity = 0; setHouse(S.alarm.h, S.alarm.h.userData.state); S.alarm = null; }
    }
    // sacul: Santa îl golește livrând, Grinch îl umple furând
    S.sackT += (S.sackTarget - S.sackT) * Math.min(1, dt * 2.2);
    { const f = Math.max(0, Math.min(1, S.sackT / 100)); const k3 = team === "grinch" ? 0.65 + f * 0.85 : 1.2 - f * 0.55; sleigh.userData.sack.scale.set(0.95 * k3, 1.1 * k3, k3); }
    if (S.crash) { // sania se dă peste cap
      const c = (now - S.crash) / 1000; if (c < 1.1) { sleigh.rotation.x += Math.sin(c * Math.PI) * 6.283 * Math.min(1, c / 1.1); p.y -= Math.sin(c * Math.PI) * 3.5; } else S.crash = null;
    }
    if (S.dead) { const g = groundH(p.x, p.z); p.y = g + 0.9; sleigh.rotation.set(0.25, S.face, 2.6); }
    sleigh.position.copy(p);
    sleigh.userData.jets.forEach((j) => { j.scale.set(1, 0.8 + Math.random() * 0.5, 1); });
    sleigh.userData.blob.position.set(p.x, groundH(p.x, p.z) + 0.08, p.z); sleigh.userData.blob.material.opacity = Math.max(0, 0.32 - (p.y - groundH(p.x, p.z)) * 0.012);
    // ── luminile și inelele satului curent ──
    const hs = stops[S.at] || [];
    stopLights.forEach((l, i) => { const h = hs[i * 2 + 1] || hs[i]; if (h) { l.position.set(h.position.x, h.position.y + 3.5, h.position.z + 4); l.intensity = 0.9; } else l.intensity = 0; });
    rings.forEach((r, i) => { const h = hs[i]; const on = S.mode === "stop" && !S.travel && S.choice && i < S.choice && h; r.visible = !!on; if (on) { r.position.set(h.position.x, h.position.y + 0.12, h.position.z); const s = 1 + 0.06 * Math.sin(t * 4 + i); r.scale.set(s, s, s); } });
    ringMat.opacity = 0.55 + 0.35 * Math.sin(t * 4);
    // ── destinația la final ──
    if (S.finale === "treasure") {
      S.fwT -= dt; const d = dest.position;
      if (S.fwT <= 0) { S.fwT = 0.38; const fp = new THREE.Vector3(d.x + (Math.random() - 0.5) * 60, 30 + Math.random() * 22, d.z + 10 + (Math.random() - 0.5) * 30); burst(fp, 90, team === "grinch" ? [[0.5, 1, 0.6], [0.8, 0.6, 1], [1, 1, 1]] : [[1, 0.85, 0.4], [1, 0.4, 0.35], [1, 1, 1], [0.5, 0.8, 1]], 14, 1.3, 1.6, 5); }
      dest.userData.beam.material.uniforms.a.value += (0.55 - dest.userData.beam.material.uniforms.a.value) * k;
      if (dest.userData.lid) { S.lidT = Math.min(1, S.lidT + dt * 0.8); const L = dest.userData.lid; L.position.y = 4.2 + S.lidT * 5; L.rotation.z = S.lidT * 0.9; L.position.x = S.lidT * 2.5; dest.userData.giftLight.intensity = S.lidT * 2.4; if (Math.random() < 0.6) burst(new THREE.Vector3(d.x + 9, d.y + 4.6, d.z + 10), 3, [[1, 0.85, 0.4], [1, 1, 1]], 8, 1, 1.4, -2); }
    } else dest.userData.beam.material.uniforms.a.value *= 0.9;
    dest.userData.glowParts.forEach((m) => { m.scale.setScalar(1 + 0.08 * Math.sin(t * 3)); });
    // ── ninsoarea ──
    const sp = snowGeo.attributes.position.array; const cx = camera.position.x, cz = camera.position.z;
    for (let i = 0; i < SN; i++) {
      let x = sp[i * 3] + cur.snow[0] * dt, y = sp[i * 3 + 1] + cur.snow[1] * dt * (0.7 + (i % 7) * 0.08), zz = sp[i * 3 + 2] + Math.sin(t + i) * dt * 0.6;
      if (y < camera.position.y - 40) y += 70; if (x - cx > 60) x -= 120; if (x - cx < -60) x += 120; if (zz - cz > 40) zz -= 120; if (zz - cz < -80) zz += 120;
      sp[i * 3] = x; sp[i * 3 + 1] = y; sp[i * 3 + 2] = zz;
    }
    snowGeo.attributes.position.needsUpdate = true;
    sparks.update(dt); smoke.update(dt);
    // ── camera ──
    const tp = new THREE.Vector3(), tl = new THREE.Vector3();
    if (S.mode === "intro") { tp.set(Math.sin(t * 0.08) * 8, 26, 46); tl.set(0, 4, -110); }
    else if (S.travel) { const f = new THREE.Vector3(Math.cos(S.face), 0, -Math.sin(S.face)); tp.copy(p).addScaledVector(f, -17).add(new THREE.Vector3(0, 7, 0)).add(new THREE.Vector3(9, 0, 9)); tl.copy(p).addScaledVector(f, 14); }
    else if (S.mode === "treasure") {
      const d = dest.position; const a = Math.sin(t * 0.22) * 0.55;
      if (team === "grinch") { tp.set(d.x + Math.sin(a) * 20, 13, d.z + 50 + Math.cos(a) * 3); tl.set(d.x - 3, 9, d.z + 28); }
      else { tp.set(d.x + 4 + Math.sin(a) * 26, 11, d.z + 40 + Math.cos(a) * 4); tl.set(d.x + 2, 8.5, d.z + 6); }
    }
    else if (S.dead) { tp.copy(p).add(new THREE.Vector3(8, 5, 14)); tl.copy(p); }
    else { const c = stopPos(S.at); tp.set(c.x + 4, 9.5, c.z + 29); tl.set(c.x, 6.6, c.z - 2); if (S.at === 0) { tp.set(c.x + 6, 12, c.z + 26); tl.set(c.x, 8, c.z - 6); } }
    const ck = 1 - Math.exp(-dt * (S.travel ? 3.2 : 1.9));
    S.camPos.lerp(tp, ck); S.camLook.lerp(tl, ck);
    camera.position.copy(S.camPos);
    if (S.shake > 0) { S.shake -= dt; camera.position.x += (Math.random() - 0.5) * 1.2 * S.shake; camera.position.y += (Math.random() - 0.5) * 1.2 * S.shake; }
    camera.lookAt(S.camLook);
    // ── etichetele caselor (în ecran) ──
    if (onLabels) {
      for (let i = 0; i < 4; i++) {
        const h = hs[i]; const o = labelOut[i];
        if (h && S.mode === "stop" && !S.travel && S.choice && i < S.choice) { tmpV.set(h.position.x, h.position.y + 8.2, h.position.z + 1); tmpV.project(camera); o.x = (tmpV.x * 0.5 + 0.5) * W; o.y = (-tmpV.y * 0.5 + 0.5) * H; o.v = tmpV.z < 1; } else o.v = false;
      }
      { const o = labelOut[4]; const oh = S.ownerH; // ușa casei alese: aici iese proprietarul
        if (oh && !S.travel && S.mode === "stop") { tmpV.copy(oh.localToWorld(oh.userData.door.clone())); tmpV.project(camera); o.x = (tmpV.x * 0.5 + 0.5) * W; o.y = (-tmpV.y * 0.5 + 0.5) * H; o.v = tmpV.z < 1; } else o.v = false; }
      onLabels(labelOut);
    }
    composer.render();
  };
  raf = requestAnimationFrame(frame);

  const api = {
    setZone(z) { S.zone = z || "safe"; },
    setIntro(on) { if (on) { S.mode = "intro"; S.at = 0; S.travel = null; } else if (S.mode === "intro") S.mode = "stop"; },
    setAt(i) { if (!S.travel) { if (S.at !== i) S.hold = null; S.at = i; if (S.mode !== "treasure") S.mode = "stop"; } api.setPassed(i); },
    setPassed(at) {
      stops.forEach((hs, si) => hs && hs.forEach((h, hi) => {
        if (si < at) setHouse(h, team === "grinch" ? "robbed" : "lit");
        else if (!(si === at && S.touched[si]?.[hi])) setHouse(h, team === "grinch" ? "lit" : "dim");
      }));
    },
    setTotal(v) { S.pendingTotal = v || 0; if (!S.act) S.sackTarget = S.pendingTotal; },
    travel(from, to, dur) { const start = (S.hold || hover(from)).clone(); S.mode = "stop"; S.at = from; S.hold = null; S.act = null; S.ownerH = null; hose.visible = false; S.travel = { from, to, dur, t0: performance.now(), start }; },
    setChoice(n) { S.choice = n || 0; },
    act(type, houseIndex) {
      const h = (stops[S.at] || [])[houseIndex]; S.ownerH = h || null; if (!h) { api.effect(type, houseIndex); return; }
      S.act = { type, i: houseIndex, h, t0: performance.now(), from: sleigh.position.clone(), hit: false };
    },
    effect(type, houseIndex) {
      const h = (stops[S.at] || [])[houseIndex];
      const top = h ? h.localToWorld(h.userData.chimTop.clone()) : sleigh.position.clone();
      if (type === "gift") {
        burst(top, 170, [[1, 0.84, 0.36], [1, 1, 1], [1, 0.35, 0.3], [0.4, 1, 0.55], [0.45, 0.75, 1]], 11, 1.1, 1.7, 7);
        if (h) { const m = h.userData.winMat; const old = m.color.clone(); m.color.copy(C("#ffe08a").multiplyScalar(6)); setTimeout(() => m.color.copy(old), 1500); }
      } else if (type === "coal") {
        for (let i = 0; i < 46; i++) smoke.emit(top.x + (Math.random() - 0.5) * 1.5, top.y + Math.random(), top.z + (Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 2, 2 + Math.random() * 3, (Math.random() - 0.5) * 2, [0.06, 0.06, 0.08], 3 + Math.random() * 3, 2.2, -0.5, 4, 0.85);
        burst(top, 40, [[1, 0.45, 0.1], [1, 0.7, 0.2]], 6, 0.6, 1.1, 6);
      } else if (type === "crash") {
        S.crash = performance.now(); S.shake = 0.7;
        burst(sleigh.position.clone(), 140, [[1, 1, 1], [0.85, 0.92, 1], [1, 0.4, 0.4]], 12, 1.2, 1.4, 12);
      }
    },
    finale(type) {
      S.finale = type || null;
      if (type === "treasure") { S.mode = "treasure"; S.at = 8; S.travel = null; }
      if (type === "gameover") { S.dead = true; } else S.dead = false;
    },
    setWashed(on) { renderer.domElement.style.filter = on ? "grayscale(.65) brightness(.72)" : "none"; },
    dispose() {
      running = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onDown);
      scene.traverse((o) => { o.geometry?.dispose?.(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach((mm) => { mm.map?.dispose?.(); mm.dispose?.(); }); });
      envMap.dispose(); dot.dispose(); glow.dispose(); composer.renderTarget1?.dispose?.(); composer.renderTarget2?.dispose?.();
      renderer.dispose(); renderer.forceContextLoss?.();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    },
  };
  return api;
}

// ══════════════════════════════════════════════════════════════════
// Componenta React: montează lumea și îi transmite comenzile ecranului.
// ══════════════════════════════════════════════════════════════════
export default function SleighStage3D({ team, zone, step, travel, effect, finale, intro, choiceCount, chosenIndex, onPick, figureUrl, portraitUrl, sound, banner, height = 420, onFail, houseNames = [], total = 0, showOwner = true }) {
  const boxRef = useRef(null);
  const eng = useRef(null);
  const labels = useRef([]);
  const ownerEl = useRef(null);
  const pickRef = useRef(onPick); pickRef.current = onPick;
  const [flash, setFlash] = useState(0);
  useEffect(() => {
    const api = createSleighWorld(boxRef.current, {
      team, figureUrl, portraitUrl,
      onPick: (i) => pickRef.current?.(i),
      onLightning: () => { setFlash((k) => k + 1); sound?.play("thunder"); },
      onLabels: (arr) => arr.forEach((o, i) => {
        if (i === 4) { // proprietarul stă la ușa casei alese (ținut în ecran, ca replica să nu iasă din cadru)
          const el = ownerEl.current; if (!el) return;
          if (o.v) { const W = boxRef.current?.clientWidth || 360; const x = Math.max(92, Math.min(W - 92, o.x)); el.style.display = "block"; el.style.transform = `translate(${x}px, ${o.y}px)`; } else el.style.display = "none";
          return;
        }
        const el = labels.current[i]; if (!el) return; if (o.v) { el.style.display = "flex"; el.style.transform = `translate(${o.x}px, ${o.y}px) translate(-50%,-100%)`; } else el.style.display = "none";
      }),
    });
    if (!api) { onFail?.(); return undefined; }
    eng.current = api;
    return () => { api.dispose(); eng.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [team, figureUrl, portraitUrl]);
  useEffect(() => { eng.current?.setZone(zone); }, [zone, team]);
  useEffect(() => { eng.current?.setIntro(!!intro); }, [intro, team]);
  useEffect(() => { if (!travel) eng.current?.setAt(finale === "treasure" ? 8 : step); }, [step, travel, finale, team]);
  useEffect(() => { if (travel) eng.current?.travel(travel.from, travel.to, travel.dur); }, [travel?.key]);
  // la pornire (după intro) sania zboară de la START la prima casă
  const prevIntro = useRef(intro);
  useEffect(() => { if (prevIntro.current && !intro && step === 1 && !travel) eng.current?.travel(0, 1, 1900); prevIntro.current = intro; }, [intro]);
  useEffect(() => { eng.current?.setChoice(choiceCount || 0); }, [choiceCount, team]);
  useEffect(() => { if (effect) { eng.current?.act(effect.type, chosenIndex ?? 0); if (effect.type === "crash") { const t = setTimeout(() => setFlash((k) => k + 1), 1000); return () => clearTimeout(t); } } return undefined; }, [effect?.key]);
  useEffect(() => { eng.current?.setTotal(total); }, [total, team]);
  useEffect(() => { eng.current?.finale(finale); eng.current?.setWashed(finale === "gameover"); }, [finale, team]);
  return (
    <div style={{ position: "relative", height, borderRadius: 22, overflow: "hidden", background: "#050b1c", boxShadow: "0 18px 40px -18px rgba(0,0,0,.8)", border: `1px solid ${team === "grinch" ? "rgba(125,255,154,.35)" : "rgba(255,207,122,.35)"}`, isolation: "isolate" }}>
      <div ref={boxRef} style={{ position: "absolute", inset: 0 }} />
      <div aria-hidden="true" style={{ position: "absolute", inset: 0, pointerEvents: "none", background: "radial-gradient(120% 90% at 50% 45%, transparent 55%, rgba(0,0,0,.55) 100%)" }} />
      {[0, 1, 2, 3].map((i) => (
        <button key={i} type="button" ref={(el) => { labels.current[i] = el; }} onClick={() => onPick?.(i)}
          aria-label={houseNames[i] || `Casa ${i + 1}`}
          style={{ position: "absolute", left: 0, top: 0, display: "none", alignItems: "center", justifyContent: "center", width: 34, height: 34, padding: 0, borderRadius: "50%", border: "2px solid #fff6d6", background: "radial-gradient(circle at 35% 30%, #FFF1C1, #F4CB68 45%, #C98A22)", color: "#1a1206", fontWeight: 900, fontSize: 16, boxShadow: "0 0 18px rgba(255,214,102,.85), 0 4px 10px rgba(0,0,0,.5)", cursor: "pointer" }}>
          {i + 1}
        </button>
      ))}
      {effect?.suspense && <div key={`s${effect.key}`} className="sr-sus" style={{ position: "absolute", left: "50%", top: "44%", padding: "7px 14px", borderRadius: 999, fontSize: 15, fontWeight: 900, color: "#fff", background: "rgba(8,12,26,.72)", border: "1px solid rgba(255,255,255,.25)", whiteSpace: "nowrap", pointerEvents: "none", zIndex: 6 }}>{effect.suspense}</div>}
      <div ref={ownerEl} aria-hidden="true" style={{ position: "absolute", left: 0, top: 0, display: "none", width: 0, height: 0, pointerEvents: "none", zIndex: 5 }}>
        {showOwner && effect?.owner && (
          <div key={`o${effect.key}`}>
            {effect.owner.url && <img src={effect.owner.url} alt="" className="sr-owner" style={{ position: "absolute", left: 0, bottom: 0, height: Math.round(height * 0.42), transform: "translateX(-50%)", filter: "drop-shadow(0 6px 10px rgba(0,0,0,.7)) drop-shadow(0 0 14px rgba(255,236,170,.35))" }} onError={(e) => { e.currentTarget.style.display = "none"; }} />}
            <div className="sr-bubble" style={{ position: "absolute", left: 0, bottom: Math.round(height * 0.42) + 6, transform: "translateX(-50%)", width: 176, padding: "7px 9px", borderRadius: 12, background: "#fffaf0", color: "#1b2340", fontSize: 11.5, fontWeight: 800, lineHeight: 1.3, textAlign: "center", boxShadow: "0 6px 16px rgba(0,0,0,.55)" }}>
              <div style={{ fontSize: 9.5, fontWeight: 900, letterSpacing: ".06em", color: team === "grinch" ? "#1E7A3A" : "#B3121F", marginBottom: 2 }}>{(effect.owner.name || "").toUpperCase()}</div>
              {effect.owner.line}
              <span style={{ position: "absolute", left: "50%", bottom: -6, width: 12, height: 12, background: "#fffaf0", transform: "translateX(-50%) rotate(45deg)" }} />
            </div>
          </div>
        )}
      </div>
      {effect?.text && <div key={effect.key} className="sr-float" style={{ animationDelay: "1s", position: "absolute", left: "50%", top: "34%", fontSize: 34, fontWeight: 900, color: effect.type === "gift" ? "#FFE08A" : effect.type === "coal" ? "#d6dae3" : "#ff6b6b", textShadow: "0 3px 0 rgba(0,0,0,.45), 0 0 24px rgba(0,0,0,.7)", whiteSpace: "nowrap", pointerEvents: "none" }}>{effect.text}</div>}
      {flash > 0 && <div key={`f${flash}`} aria-hidden="true" className="sr-flash" style={{ position: "absolute", inset: 0, pointerEvents: "none", background: effect?.type === "crash" ? "rgba(255,70,70,.45)" : "rgba(170,255,190,.35)" }} />}
      {banner && <div key={banner} className="sr-banner" style={{ position: "absolute", left: "50%", top: 12, transform: "translateX(-50%)", padding: "6px 14px", borderRadius: 999, fontSize: 12, fontWeight: 900, letterSpacing: ".06em", color: "#fff", background: "rgba(8,12,26,.72)", border: `1px solid ${team === "grinch" ? "rgba(125,255,154,.6)" : "rgba(255,207,122,.6)"}`, backdropFilter: "blur(4px)", maxWidth: "86%", textAlign: "center", lineHeight: 1.25, pointerEvents: "none" }}>{banner}</div>}
    </div>
  );
}
