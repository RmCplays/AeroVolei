// Cenários em volta da arena. Objetos repetidos usam InstancedMesh para não pesar.
import * as THREE from 'three';
import { A } from './sim.js';

const mat = (color, o = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...o });
const glow = (color, o = {}) => new THREE.MeshBasicMaterial({ color, ...o });
const box = new THREE.BoxGeometry(1, 1, 1), ball = new THREE.IcosahedronGeometry(1, 1), cone = new THREE.ConeGeometry(1, 1, 8),
  pyramid = new THREE.ConeGeometry(1, 1, 4), cyl = new THREE.CylinderGeometry(1, 1, 1, 10), prism = new THREE.CylinderGeometry(1, 1, 1, 3),
  arch = new THREE.CylinderGeometry(1, 1, 1, 14, 1, false, -Math.PI / 2, Math.PI);

const dummy = new THREE.Object3D();
/** list: [x, y, z, sx, sy, sz, ry?, rx?, rz?] */
function many(g, geo, m, list) {
  const mesh = new THREE.InstancedMesh(geo, m, list.length);
  list.forEach(([x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0], i) => {
    dummy.position.set(x, y, z); dummy.scale.set(sx, sy, sz); dummy.rotation.set(rx, ry, rz); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.frustumCulled = false; g.add(mesh); return mesh;
}
const one = (g, geo, m, x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) => {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.set(rx, ry, rz); g.add(o); return o;
};
const rnd = (a, b) => a + Math.random() * (b - a);
/** pontos fora da arena */
function spots(n, min = 8, max = 150, free = () => true) {
  const out = [];
  while (out.length < n) {
    const a = rnd(0, 6.283), r = rnd(30, max), x = Math.sin(a) * r, z = Math.cos(a) * r;
    if ((Math.abs(x) > A.HW + min || Math.abs(z) > A.HL + min) && free(x, z)) out.push([x, z]);
  }
  return out;
}
const ground = (g, color, y = -0.3) => one(g, new THREE.CircleGeometry(320, 48), mat(color, { flatShading: false }), 0, y, 0, 1, 1, 1, 0, -Math.PI / 2);
function clouds(g, color = 0xffffff, n = 22) {
  const list = [];
  for (let i = 0; i < n; i++) { const a = rnd(0, 6.283), r = rnd(120, 200), y = rnd(40, 90); for (let j = 0; j < 4; j++) list.push([Math.sin(a) * r + j * 7, y + rnd(-2, 2), Math.cos(a) * r, rnd(6, 11), rnd(3, 5), rnd(5, 8)]); }
  many(g, ball, glow(color, { fog: false, transparent: true, opacity: 0.92 }), list);
}
function pines(g, pts, leaf, snow) {
  const sizes = pts.map(() => rnd(0.7, 1.6));
  many(g, cyl, mat(0x5b3a22), pts.map(([x, z], i) => [x, 1.5 * sizes[i], z, 0.5, 3 * sizes[i], 0.5]));
  many(g, cone, mat(leaf), pts.map(([x, z], i) => [x, 5 * sizes[i], z, 3 * sizes[i], 6 * sizes[i], 3 * sizes[i]]));
  many(g, cone, mat(snow ?? leaf), pts.map(([x, z], i) => [x, 8 * sizes[i], z, 2 * sizes[i], 4.5 * sizes[i], 2 * sizes[i]]));
}
function ring(n, r0, r1, make) { return Array.from({ length: n }, (_, i) => { const a = i / n * 6.283 + rnd(-0.1, 0.1), r = rnd(r0, r1); return make(Math.sin(a) * r, Math.cos(a) * r); }); }
function mountains(g, color, cap, n = 26) {
  const m = ring(n, 185, 230, (x, z) => [x, z, rnd(30, 70), rnd(28, 55)]);
  many(g, cone, mat(color, { fog: false }), m.map(([x, z, h, w]) => [x, h / 2 - 1, z, w, h, w, x]));
  if (cap) many(g, cone, mat(cap, { fog: false }), m.map(([x, z, h, w]) => [x, h * 0.84 - 0.8, z, w * 0.34, h * 0.33, w * 0.34, x]));
}
/** avião parado, para aeroporto e base */
function parked(g, x, z, ry, color, s = 1) {
  const p = new THREE.Group(), m = mat(color), d = mat(0x38414d);
  one(p, cyl, m, 0, 2, 0, 1, 10, 1, 0, Math.PI / 2); one(p, cone, m, 0, 2, 6.5, 1, 3, 1, 0, Math.PI / 2);
  one(p, box, m, 0, 1.8, 0, 14, 0.3, 2.6); one(p, box, m, 0, 2.2, -4.4, 6, 0.25, 1.4); one(p, box, d, 0, 4, -4.4, 0.3, 3, 1.8);
  for (const k of [-1, 1]) one(p, cyl, d, k * 1.2, 0.6, 0, 0.3, 1.2, 0.3);
  p.position.set(x, 0, z); p.rotation.y = ry; p.scale.setScalar(s); g.add(p);
}
function hangar(g, x, z, ry, color) {
  const h = new THREE.Group();
  one(h, arch, mat(color, { side: THREE.DoubleSide }), 0, 0, 0, 11, 18, 11, 0, -Math.PI / 2);
  one(h, box, mat(0x1c232c), 0, 3.5, 8.6, 14, 7, 0.4);
  h.position.set(x, 0, z); h.rotation.y = ry; g.add(h);
}
function windows(base, lit) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const x = c.getContext('2d'); x.fillStyle = base; x.fillRect(0, 0, 64, 128);
  for (let i = 4; i < 60; i += 12) for (let j = 4; j < 124; j += 10) { x.fillStyle = Math.random() < 0.45 ? lit : '#1b2338'; x.fillRect(i, j, 7, 6); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export const MAPS = {
  floresta: { name: 'Floresta', sky: 0x9fd3f5, fog: [110, 330], build(g) {
    ground(g, 0x3f7f35); mountains(g, 0x35694a, null, 34); clouds(g);
    pines(g, spots(520, 8, 170), 0x1f6b34);
    many(g, ball, mat(0x7d8578), spots(60, 5, 150).map(([x, z]) => [x, 0, z, rnd(1, 3), rnd(0.8, 2), rnd(1, 3), x]));
  } },
  deserto: { name: 'Deserto', sky: 0xf4c98a, fog: [110, 330], build(g) {
    ground(g, 0xd9aa5f); clouds(g, 0xffe6c2, 8); mountains(g, 0xb86a3c, null, 18);
    many(g, ball, mat(0xe3b76e), spots(70, 28, 180).map(([x, z]) => [x, -1, z, rnd(12, 26), rnd(3, 7), rnd(7, 14), x]));
    const cac = spots(90, 6, 130), green = mat(0x3d7a3a);
    many(g, cyl, green, cac.map(([x, z]) => [x, 3, z, 0.8, 6, 0.8]));
    many(g, cyl, green, cac.flatMap(([x, z]) => [[x + 1.5, 3, z, 0.45, 2.2, 0.45, 0, 0, Math.PI / 2], [x + 2.4, 4.3, z, 0.5, 2.8, 0.5]]));
    for (const [x, z, s] of [[-95, 100, 38], [-130, 45, 28], [115, -105, 45]]) one(g, pyramid, mat(0xc79a52), x, s * 0.4, z, s, s * 0.8, s, Math.PI / 4);
    one(g, ball, glow(0xfff1c0, { fog: false }), 120, 70, 190, 14, 14, 14);
  } },
  aeroporto: { name: 'Aeroporto', sky: 0xaed8f7, fog: [120, 340], build(g) {
    ground(g, 0x6c9a4e); clouds(g); mountains(g, 0x6f89a8, null, 22);
    for (const x of [-60, 60]) {
      one(g, box, mat(0x3a3f47), x, -0.15, 0, 24, 0.1, 320);
      many(g, box, glow(0xffffff), Array.from({ length: 26 }, (_, i) => [x, -0.05, -150 + i * 12, 1, 0.05, 6]));
      many(g, box, glow(0xffd84a), Array.from({ length: 40 }, (_, i) => [x + (i % 2 ? 13 : -13), 0.3, -150 + (i >> 1) * 15, 0.5, 0.6, 0.5]));
    }
    parked(g, -60, 40, Math.PI, 0xf2f4f8, 1.4); parked(g, 60, -55, 0, 0xf2f4f8, 1.4); parked(g, -40, -62, 0.6, 0xd9534f); parked(g, 40, 66, -2.4, 0x3b82c4);
    for (let i = 0; i < 4; i++) hangar(g, -95, -60 + i * 36, Math.PI / 2, 0x9aa7b5);
    one(g, box, mat(0xdfe5ec), 0, 6, 85, 70, 12, 16); one(g, box, mat(0x3f7fb5), 0, 7, 76.8, 66, 6, 0.5);
    one(g, cyl, mat(0xdfe5ec), 92, 18, 30, 3, 36, 3); one(g, cyl, mat(0x2b4c66), 92, 39, 30, 7, 6, 7); one(g, cone, mat(0xd7141a), 92, 45, 30, 8, 5, 8);
    pines(g, spots(90, 90, 175, x => Math.abs(x) > 110), 0x2e7d46);
  } },
  base: { name: 'Base militar', sky: 0xb9c4c9, fog: [100, 320], build(g) {
    ground(g, 0x7a7a4e); clouds(g, 0xdfe3e6); mountains(g, 0x5d6650, null, 28);
    one(g, box, mat(0x4a4f55), 58, -0.15, 0, 22, 0.1, 280);
    for (let i = 0; i < 4; i++) parked(g, 58, -75 + i * 48, -Math.PI / 2, 0x7d8894, 0.9);
    for (let i = 0; i < 3; i++) hangar(g, -70, -40 + i * 40, Math.PI / 2, 0x5c6b45);
    many(g, prism, mat(0x4d5b36), Array.from({ length: 12 }, (_, i) => [-36 + (i % 6) * 14, 2, i < 6 ? 58 : 74, 5, 9, 4, 0, -Math.PI / 2]));
    const olive = mat(0x55602f), dark = mat(0x2d3128);
    for (const [x, z, r] of [[-22, -58, 0.3], [-4, -62, -0.2], [16, -57, 0.1], [-48, 52, 2]]) {
      const t = new THREE.Group(); one(t, box, dark, 0, 1, 0, 6, 1.6, 9); one(t, box, olive, 0, 2.3, 0, 5, 1.4, 7); one(t, box, olive, 0, 3.6, -0.5, 3, 1.4, 3); one(t, cyl, dark, 0, 3.7, 3.4, 0.3, 5.5, 0.3, 0, Math.PI / 2);
      t.position.set(x, 0, z); t.rotation.y = r; g.add(t);
    }
    for (const [x, z] of [[-48, -70], [44, 70], [-95, 70], [96, -70]]) {
      many(g, cyl, dark, [[-2, -2], [2, -2], [-2, 2], [2, 2]].map(([a, b]) => [x + a, 6, z + b, 0.3, 12, 0.3]));
      one(g, box, olive, x, 13, z, 6, 3, 6); one(g, pyramid, dark, x, 16, z, 5.4, 3, 5.4, Math.PI / 4);
    }
    one(g, box, olive, 0, 5, -88, 14, 10, 10);
    const dish = one(g, new THREE.SphereGeometry(1, 16, 8, 0, 6.283, 0, 0.9), mat(0xd5dbe0, { side: THREE.DoubleSide }), 0, 18, -88, 9, 9, 9, 0, 1.2);
    dish.rotation.order = 'YXZ';
    one(g, cyl, dark, 0, 12, -88, 0.8, 5, 0.8);
    many(g, box, mat(0xa3946a), Array.from({ length: 60 }, (_, i) => [-44 + i * 1.5, 0.6 + (i % 2) * 0.3, -46, 1.4, 1.1, 1.6]));
    return (dt) => { dish.rotation.y += dt * 0.8; };
  } },
  oceano: { name: 'Oceano', sky: 0x8fcdf2, fog: [120, 340], build(g) {
    ground(g, 0x12689e, -1.2); clouds(g);
    const waves = many(g, pyramid, mat(0x4fa8d6), spots(500, 4, 180).map(([x, z]) => [x, -1.1, z, rnd(1, 3), rnd(0.3, 0.9), rnd(0.4, 1), 0.78]));
    const grey = mat(0x7c8794), deck = mat(0x3c434c);
    const carrier = new THREE.Group();
    one(carrier, box, grey, 0, 3, 0, 20, 8, 90); one(carrier, box, deck, 0, 7.4, 0, 30, 1, 98); one(carrier, box, grey, 11, 13, 10, 6, 11, 14); one(carrier, cyl, deck, 11, 22, 10, 0.3, 8, 0.3);
    many(carrier, box, glow(0xffffff), Array.from({ length: 10 }, (_, i) => [-3, 7.95, -42 + i * 9, 0.6, 0.05, 5]));
    for (let i = 0; i < 4; i++) { const p = new THREE.Group(); parked(p, 0, 0, 0, 0x9aa5b1, 0.55); p.position.set(-9, 7.9, -30 + i * 15); p.rotation.y = 1.2; carrier.add(p); }
    carrier.position.set(-72, 0, 20); g.add(carrier);
    for (const [x, z, r] of [[80, 55, -0.6], [60, -95, 1.2], [-40, -130, 2]]) {
      const s = new THREE.Group(); one(s, box, grey, 0, 2, 0, 9, 5, 34); one(s, box, mat(0xb8c0ca), 0, 7, -2, 6, 6, 10); one(s, cyl, deck, 0, 12, -2, 0.3, 7, 0.3); one(s, pyramid, grey, 0, 2, 21, 6, 8, 3.5, 0, Math.PI / 2); s.position.set(x, -1, z); s.rotation.y = r; g.add(s);
    }
    return (dt, now) => { waves.position.y = Math.sin(now / 700) * 0.25; carrier.position.y = Math.sin(now / 1600) * 0.3; };
  } },
  cidade: { name: 'Cidade à noite', sky: 0x151a3a, fog: [100, 320], build(g) {
    ground(g, 0x1d212c);
    const blocks = spots(230, 12, 180);
    [['#30395c', '#ffd96a'], ['#3b2f52', '#8fe8ff'], ['#27414a', '#fff2b0']].forEach(([base, lit], k) => {
      many(g, box, glow(0xffffff, { map: windows(base, lit) }), blocks.filter((_, i) => i % 3 === k).map(([x, z]) => { const h = rnd(10, 30) + (Math.hypot(x, z) > 100 ? rnd(0, 30) : 0); return [x, h / 2, z, rnd(7, 13), h, rnd(7, 13)]; }));
    });
    one(g, ball, glow(0xfff6d6, { fog: false }), -110, 90, 190, 11, 11, 11);
    many(g, ball, glow(0xffffff, { fog: false }), Array.from({ length: 160 }, () => { const a = rnd(0, 6.283); return [Math.sin(a) * 230, rnd(50, 140), Math.cos(a) * 230, 0.5, 0.5, 0.5]; }));
  } },
  neve: { name: 'Montanhas nevadas', sky: 0xbfd9ee, fog: [100, 320], build(g) {
    ground(g, 0xeef4fb); mountains(g, 0x6d7f9c, 0xffffff, 40); clouds(g, 0xf4f8ff, 14);
    pines(g, spots(240, 8, 160), 0x2c5a52, 0xf4f8ff);
    for (const [x, z] of spots(14, 8, 80)) { const w = mat(0xffffff); one(g, ball, w, x, 1.8, z, 2, 2, 2); one(g, ball, w, x, 4.4, z, 1.3, 1.3, 1.3); one(g, cone, mat(0xff7a00), x, 4.4, z + 1.7, 0.25, 1.2, 0.25, 0, Math.PI / 2); one(g, cyl, mat(0x222222), x, 6, z, 0.8, 1.2, 0.8); }
    const flakes = new THREE.Points(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 900 }, () => new THREE.Vector3(rnd(-90, 90), rnd(0, 60), rnd(-100, 100)))), new THREE.PointsMaterial({ color: 0xffffff, size: 0.35 }));
    g.add(flakes);
    return (dt) => { flakes.position.y -= dt * 5; if (flakes.position.y < -20) flakes.position.y = 0; };
  } },
  vulcao: { name: 'Vulcão', sky: 0x4a1f1c, fog: [100, 310], build(g) {
    ground(g, 0x2a2220); mountains(g, 0x3b2a28, null, 30);
    const lava = glow(0xff5a14), stream = glow(0xff6a1a, { fog: false });
    many(g, box, lava, spots(80, 6, 170).map(([x, z]) => [x, -0.2, z, rnd(3, 16), 0.1, rnd(1, 3), rnd(0, 3)]));
    many(g, ball, mat(0x463a37), spots(160, 6, 170).map(([x, z]) => [x, 0.5, z, rnd(1, 4), rnd(1, 5), rnd(1, 4), x]));
    one(g, new THREE.CylinderGeometry(14, 62, 60, 14), mat(0x7a4636, { fog: false, emissive: 0x1c0a06 }), 0, 29, 160, 1, 1, 1);
    one(g, cyl, stream, 0, 59.4, 160, 13, 0.6, 13);
    for (const a of [-0.5, 0.15, 0.7]) {
      // escorre pela encosta: eixo y da caixa alinhado com a superfície do cone
      const flow = one(g, box, stream, Math.sin(a) * 38.4, 29.5, 160 - Math.cos(a) * 38.4, 3, 75, 1);
      flow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-Math.sin(a) * 48, 60, Math.cos(a) * 48).normalize());
    }
    const smoke = many(g, ball, mat(0x5a4a48, { fog: false }), Array.from({ length: 14 }, (_, i) => [rnd(-6, 6) + i, 66 + i * 4, 160, 6 + i, 5 + i * 0.7, 6 + i]));
    return (dt, now) => { smoke.position.x = Math.sin(now / 1500) * 3; lava.color.setHSL(0.045 + Math.sin(now / 500) * 0.012, 1, 0.54); };
  } },
  ilha: { name: 'Ilha tropical', sky: 0x7fd8f5, fog: [120, 340], build(g) {
    ground(g, 0x17a9b8, -1.6); clouds(g);
    one(g, cyl, mat(0xf0d79a), 0, -1.1, 0, 68, 1.6, 74);
    const palms = spots(70, 6, 66, (x, z) => (x / 62) ** 2 + (z / 68) ** 2 < 1);
    many(g, cyl, mat(0x8a5a30), palms.map(([x, z]) => [x, 4.5, z, 0.55, 9, 0.55, 0, 0.08, 0.08]));
    many(g, cone, mat(0x25944a), palms.flatMap(([x, z]) => Array.from({ length: 5 }, (_, i) => { const a = i / 5 * 6.283; return [x - 0.4 + Math.sin(a) * 2.6, 8.9, z + 0.4 + Math.cos(a) * 2.6, 1.1, 5.5, 0.25, a, 1.85]; })));
    for (const [x, z] of ring(9, 110, 180, (x, z) => [x, z])) { one(g, ball, mat(0xf0d79a), x, -2, z, 18, 4, 14); one(g, cone, mat(0x2b8a46), x, 7, z, 10, 16, 10); }
    for (const [x, z] of spots(9, 45, 130)) { one(g, box, mat(0xa0522d), x, -0.8, z, 3, 1.4, 8); one(g, pyramid, mat(0xffffff), x, 4, z, 3, 8, 0.3, Math.PI / 4); }
  } },
  espaco: { name: 'Espaço', sky: 0x0b1430, fog: [90, 330], build(g) {
    const stars = [];
    for (let i = 0; i < 700; i++) { const a = rnd(0, 6.283), r = rnd(130, 200); stars.push(new THREE.Vector3(Math.cos(a) * r, rnd(-40, 130), Math.sin(a) * r)); }
    g.add(new THREE.Points(new THREE.BufferGeometry().setFromPoints(stars), new THREE.PointsMaterial({ color: 0xcdd9ff, size: 0.9, fog: false })));
    const planet = one(g, ball, mat(0xc7784a, { fog: false }), -130, 40, 150, 30, 30, 30);
    one(g, new THREE.TorusGeometry(44, 2.5, 4, 48), mat(0xe8c48a, { fog: false }), -130, 40, 150, 1, 1, 0.3, 0, 1.3);
    one(g, ball, mat(0x6f86c9, { fog: false }), 140, 70, -140, 14, 14, 14);
    return (dt) => { planet.rotation.y += dt * 0.05; };
  } }
};
export const MAP_IDS = Object.keys(MAPS);
let lastMap = '';
/** 'random' sorteia sem repetir o mapa da partida anterior; o fundo do menu não conta (match = false) */
export function pickMap(choice, match = true) {
  const pool = MAP_IDS.filter(id => id !== lastMap);
  const id = MAPS[choice] ? choice : pool[Math.random() * pool.length | 0];
  if (match) lastMap = id;
  return id;
}
let current = null;
export function setMap(scene, id) {
  if (current?.id === id) return;
  if (current) {
    scene.remove(current.group);
    current.group.traverse(o => {
      if (o.isInstancedMesh) o.dispose();
      // as formas básicas são compartilhadas entre os mapas e ficam
      if (o.geometry && ![box, ball, cone, pyramid, cyl, prism, arch].includes(o.geometry)) o.geometry.dispose();
      o.material?.map?.dispose(); o.material?.dispose();
    });
  }
  const m = MAPS[id] || MAPS.espaco, group = new THREE.Group();
  const update = m.build(group);
  scene.add(group);
  scene.background = new THREE.Color(m.sky);
  scene.fog = new THREE.Fog(m.sky, ...m.fog);
  current = { id, group, update };
}
export function updateMap(dt, now) { current?.update?.(dt, now); }
