// Products and delivery pieces modelled from primitives. Each stands on y = 0 and is about 3 units tall.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const mat = (color, roughness = 0.5, metalness = 0, extra) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
const steel = () => mat(0xc9cbce, 0.24, 1);
const black = () => mat(0x1b1d1f, 0.45, 0.2);
const cream = () => mat(0xf1ece2, 0.5);
const orange = () => mat(0xc4521d, 0.45);

function put(parent, geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
export const box = (p, w, h, d, material, x, y, z, r = 0.05) => put(p, new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2)), material, x, y, z);
export const cyl = (p, rt, rb, h, material, x, y, z, seg = 48) => put(p, new THREE.CylinderGeometry(rt, rb, h, seg), material, x, y, z);
const torus = (p, r, t, material, x, y, z, arc = Math.PI * 2) => put(p, new THREE.TorusGeometry(r, t, 20, 80, arc), material, x, y, z);

// A watch showing the visitor's own time.
function watch() {
  const g = new THREE.Group(), face = new THREE.Group();
  face.position.y = 1.55; g.add(face);
  const s = steel(), dial = mat(0x1d3a30, 0.45, 0.4), leather = mat(0x6b3b1f, 0.7), white = cream();
  const profile = [[0, -0.2], [0.9, -0.2], [1.02, -0.1], [1.05, 0.08], [0.98, 0.2], [0.87, 0.22], [0.84, 0.13], [0, 0.13]].map((p) => new THREE.Vector2(...p));
  put(face, new THREE.LatheGeometry(profile, 80), s).rotation.x = Math.PI / 2;
  put(face, new THREE.CircleGeometry(0.84, 80), dial, 0, 0, 0.14);
  for (let i = 0; i < 60; i++) {
    const big = i % 5 === 0, a = (-i / 60) * Math.PI * 2, r = big ? 0.7 : 0.77;
    put(face, new THREE.BoxGeometry(big ? 0.035 : 0.01, big ? 0.14 : 0.045, 0.02), big ? s : white, -Math.sin(a) * r, Math.cos(a) * r, 0.155).rotation.z = a;
  }
  const hand = (len, w, m, z) => { const pivot = new THREE.Group(); pivot.position.z = z; face.add(pivot); put(pivot, new THREE.BoxGeometry(w, len, 0.02), m, 0, len / 2 - 0.08, 0); return pivot; };
  const hour = hand(0.5, 0.065, white, 0.18), minute = hand(0.74, 0.042, white, 0.21), second = hand(0.84, 0.015, orange(), 0.24);
  cyl(face, 0.055, 0.055, 0.05, s, 0, 0, 0.26).rotation.x = Math.PI / 2;
  cyl(face, 0.13, 0.13, 0.22, s, 1.14, 0, 0).rotation.z = Math.PI / 2;
  for (const side of [1, -1]) {
    const curve = new THREE.CatmullRomCurve3([[0, 1, -0.02], [0, 1.45, -0.2], [0, 1.55, -0.75], [0, 1.15, -1.2]].map(([x, y, z]) => new THREE.Vector3(x, y * side, z)));
    for (let i = 0; i < 24; i++) {
      const t = (i + 0.5) / 24, link = put(face, new THREE.BoxGeometry(0.92 - t * 0.14, (curve.getLength() / 24) * 1.15, 0.09), leather);
      link.position.copy(curve.getPoint(t));
      link.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), curve.getTangent(t));
    }
  }
  g.userData.tick = () => {
    const now = new Date(), s2 = now.getSeconds() + now.getMilliseconds() / 1000, m = now.getMinutes() + s2 / 60, h = (now.getHours() % 12) + m / 60;
    second.rotation.z = (-s2 / 60) * Math.PI * 2; minute.rotation.z = (-m / 60) * Math.PI * 2; hour.rotation.z = (-h / 12) * Math.PI * 2;
  };
  g.userData.tick();
  return g;
}

function headphones() {
  const g = new THREE.Group(), shell = mat(0x202326, 0.35, 0.5), pad = mat(0x35302c, 0.85);
  torus(g, 1.12, 0.09, shell, 0, 1.55, 0, Math.PI);
  torus(g, 1.12, 0.14, pad, 0, 1.55, 0, Math.PI * 0.4).rotation.z = Math.PI * 0.3;
  for (const side of [1, -1]) {
    box(g, 0.1, 0.6, 0.14, steel(), side * 1.13, 1.28, 0);
    const cup = new THREE.Group(); cup.position.set(side * 1.08, 0.75, 0); cup.rotation.z = Math.PI / 2; g.add(cup);
    cyl(cup, 0.62, 0.62, 0.3, shell, 0, -side * 0.06, 0).scale.z = 0.86;
    cyl(cup, 0.4, 0.4, 0.04, steel(), 0, -side * 0.23, 0).scale.z = 0.86;
    torus(cup, 0.42, 0.17, pad, 0, side * 0.2, 0).rotation.x = Math.PI / 2;
  }
  return g;
}

function speaker() {
  const g = new THREE.Group(), body = mat(0x2b3532, 0.9), cap = black();
  const tube = new THREE.Group(); tube.position.y = 0.82; tube.rotation.z = Math.PI / 2; g.add(tube);
  cyl(tube, 0.8, 0.8, 2.5, body);
  for (let i = -11; i <= 11; i++) torus(tube, 0.8, 0.012, cap, 0, i * 0.1, 0).rotation.x = Math.PI / 2;
  for (const side of [1, -1]) {
    cyl(tube, 0.82, 0.82, 0.14, cap, 0, side * 1.3, 0);
    cyl(tube, 0.55, 0.55, 0.06, steel(), 0, side * 1.38, 0);
    cyl(tube, 0.42, 0.42, 0.08, body, 0, side * 1.39, 0);
  }
  for (const [i, x] of [-0.4, 0, 0.4].entries()) cyl(g, 0.09, 0.09, 0.08, i === 1 ? orange() : steel(), x, 1.63, 0, 24);
  return g;
}

function charger() {
  const g = new THREE.Group();
  cyl(g, 1.2, 1.25, 0.28, mat(0xdfe1e3, 0.3, 0.8), 0, 0.14, 0, 80);
  cyl(g, 1.02, 1.02, 0.05, cream(), 0, 0.3, 0, 80);
  torus(g, 0.55, 0.012, steel(), 0, 0.33, 0).rotation.x = Math.PI / 2;
  cyl(g, 0.04, 0.04, 0.06, mat(0x2f8f5b, 0.4, 0, { emissive: 0x2f8f5b }), 0, 0.16, 1.22, 16);
  const cable = new THREE.CatmullRomCurve3([[0, 0.14, -1.2], [0.2, 0.07, -1.9], [1.1, 0.06, -2], [1.9, 0.06, -1.3]].map((p) => new THREE.Vector3(...p)));
  put(g, new THREE.TubeGeometry(cable, 60, 0.06, 12), cream());
  return g;
}

function candle() {
  const g = new THREE.Group(), flames = [];
  const glass = mat(0xc8b59a, 0.12, 0.1, { transparent: true, opacity: 0.45 });
  for (const [x, z, h, c] of [[-0.95, 0.1, 1.5, 0xe7d3b5], [0.35, -0.35, 2.05, 0xb9623a], [1.15, 0.55, 1.05, 0xf1ece2]]) {
    cyl(g, 0.55, 0.52, h * 0.82, mat(c, 0.6), x, h * 0.41 + 0.05, z);
    const jar = put(g, new THREE.CylinderGeometry(0.62, 0.6, h, 48, 1, true), glass, x, h / 2, z);
    jar.castShadow = false; jar.material.side = THREE.DoubleSide;
    cyl(g, 0.018, 0.018, 0.16, black(), x, h * 0.82 + 0.12, z, 8);
    const flame = put(g, new THREE.SphereGeometry(0.1, 24, 24), mat(0xffb347, 1, 0, { emissive: 0xff9a2e, emissiveIntensity: 2 }), x, h * 0.82 + 0.32, z);
    flame.scale.y = 2; flame.castShadow = false; flames.push(flame);
    const light = new THREE.PointLight(0xff9a3c, 1.4, 4); light.position.copy(flame.position); g.add(light);
  }
  g.userData.tick = ({ time }) => flames.forEach((f, i) => { f.scale.set(1 + Math.sin(time * 9 + i * 2) * 0.06, 2 + Math.sin(time * 13 + i) * 0.2, 1); });
  return g;
}

function mat3d() {
  const g = new THREE.Group(), foam = mat(0x3f6b5a, 0.9), edge = mat(0x2c4a3f, 0.9);
  const roll = new THREE.Group(); roll.position.set(0, 0.7, -0.5); roll.rotation.z = Math.PI / 2; g.add(roll);
  cyl(roll, 0.7, 0.7, 2.5, foam);
  for (let r = 0.14; r < 0.68; r += 0.12) for (const s of [1, -1]) torus(roll, r, 0.016, edge, 0, s * 1.26, 0).rotation.x = Math.PI / 2;
  for (const x of [-0.7, 0.7]) torus(roll, 0.72, 0.045, black(), 0, x, 0).rotation.x = Math.PI / 2;
  box(g, 2.5, 0.07, 1.8, foam, 0, 0.04, 0.4, 0.02);
  return g;
}

function blender() {
  const g = new THREE.Group(), glass = mat(0xbfd8d0, 0.08, 0.1, { transparent: true, opacity: 0.35 });
  cyl(g, 0.66, 0.72, 0.75, mat(0x2d4a40, 0.35, 0.3), 0, 0.38, 0);
  cyl(g, 0.11, 0.11, 0.05, orange(), 0, 0.42, 0.7).rotation.x = Math.PI / 2;
  cyl(g, 0.55, 0.58, 1, mat(0x7a9a4f, 0.6), 0, 1.3, 0);
  put(g, new THREE.CylinderGeometry(0.66, 0.6, 1.7, 48, 1, true), glass, 0, 1.6, 0).castShadow = false;
  cyl(g, 0.68, 0.68, 0.22, black(), 0, 2.55, 0);
  torus(g, 0.28, 0.06, black(), 0, 2.66, 0, Math.PI);
  return g;
}

function band() {
  const g = new THREE.Group(), rubber = black();
  const loop = torus(g, 1.05, 0.17, rubber, 0, 1.25, 0);
  loop.scale.set(0.86, 1.08, 2.1);
  box(g, 0.78, 1.45, 0.3, mat(0x101214, 0.15, 0.6), 0, 1.25, 0.56, 0.14);
  box(g, 0.56, 1.1, 0.02, mat(0x0d1a24, 0.1, 0, { emissive: 0x0d2233 }), 0, 1.25, 0.72);
  for (const [y, w, c] of [[1.55, 0.34, 0xffffff], [1.3, 0.42, 0x8fd1b0], [1.05, 0.26, 0xff8552]]) {
    box(g, w, 0.08, 0.01, mat(c, 0.6, 0, { emissive: c, emissiveIntensity: 0.6 }), 0, y, 0.735, 0.01);
  }
  return g;
}

export const MODELS = { watch, headphones, speaker, charger, candle, mat: mat3d, blender, band };

export function parcel() {
  const g = new THREE.Group(), card = mat(0xb98a57, 0.85), tape = mat(0xd9602a, 0.5);
  box(g, 1.3, 0.95, 1.05, card, 0, 0.48, 0, 0.04);
  box(g, 0.2, 0.012, 1.06, tape, 0, 0.962, 0, 0.004);
  for (const z of [0.53, -0.53]) box(g, 0.2, 0.34, 0.012, tape, 0, 0.79, z, 0.004);
  box(g, 0.42, 0.26, 0.012, cream(), 0.34, 0.36, 0.532, 0.004);
  return g;
}

export function van() {
  const g = new THREE.Group(), paint = mat(0xf1ece2, 0.3, 0.3), glass = mat(0x223038, 0.1, 0.8);
  box(g, 1.9, 1.15, 1.1, paint, -0.35, 1, 0, 0.12);
  box(g, 0.75, 0.85, 1.1, paint, 1, 0.85, 0, 0.2);
  box(g, 0.45, 0.34, 1.12, glass, 1.12, 1.04, 0, 0.06);
  box(g, 2.7, 0.16, 1.14, orange(), 0.02, 0.6, 0, 0.04);
  const wheels = [];
  for (const x of [-0.85, 0.95]) for (const z of [0.55, -0.55]) {
    const w = new THREE.Group(); w.position.set(x, 0.3, z); g.add(w);
    cyl(w, 0.3, 0.3, 0.2, black(), 0, 0, 0, 32).rotation.x = Math.PI / 2;
    box(w, 0.3, 0.06, 0.23, steel(), 0, 0, 0, 0.01);
    wheels.push(w);
  }
  g.userData.wheels = wheels;
  return g;
}

export function house(roof = 0xc4521d, wall = 0xefe8da) {
  const g = new THREE.Group();
  box(g, 1.5, 1.1, 1.3, mat(wall, 0.8), 0, 0.55, 0);
  const top = put(g, new THREE.ConeGeometry(1.25, 0.8, 4), mat(roof, 0.7), 0, 1.5, 0); top.rotation.y = Math.PI / 4;
  box(g, 0.34, 0.6, 0.04, mat(0x3a2b20, 0.7), -0.25, 0.3, 0.66, 0.01);
  box(g, 0.34, 0.3, 0.04, mat(0x223038, 0.15, 0.7), 0.35, 0.62, 0.66, 0.01);
  return g;
}
