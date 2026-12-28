// Aparência dos aviões: cores, adesivos, cabines e o modelo 3D.
import * as THREE from 'three';
import { sculpt, E, C } from './sculpt.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { TessellateModifier } from 'three/examples/jsm/modifiers/TessellateModifier.js';

export const TEAM = [0x2f8bff, 0xff7a1a];
export const COLORS = [['Do time', null], ['Vermelho', 0xd7141a], ['Vinho', 0x7b1023], ['Laranja', 0xff7a00], ['Amarelo', 0xffd400], ['Dourado', 0xc99a2e],
  ['Verde limão', 0x8ce000], ['Verde', 0x0d9b4a], ['Verde escuro', 0x0b4d32], ['Azul claro', 0x35c6f4], ['Azul', 0x1756d6], ['Azul marinho', 0x14235c],
  ['Roxo', 0x7a2bd1], ['Rosa', 0xff4fa3], ['Branco', 0xf4f6f8], ['Prata', 0xb4bcc6], ['Cinza', 0x5b626b], ['Preto', 0x15171b]];
export const hexCss = h => '#' + h.toString(16).padStart(6, '0');

const mat = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o });
const glow = (color, o = {}) => new THREE.MeshBasicMaterial({ color, ...o });
function add(parent, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); parent.add(o); return o;
}
const ball = (r) => new THREE.SphereGeometry(r, 14, 10);
const cone = (r, h, n = 10) => new THREE.ConeGeometry(r, h, n);
const cyl = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n);
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const torus = (r, t) => new THREE.TorusGeometry(r, t, 8, 24);

/* ================= adesivos ================= */
// Silhuetas vistas de cima. Coordenadas de -50 a 50, nariz para cima; só a metade direita.
function half(c, pts) {
  c.beginPath(); c.moveTo(0, pts[0][1]);
  for (const [x, y] of pts) c.lineTo(x, y);
  for (let i = pts.length - 1; i >= 0; i--) c.lineTo(-pts[i][0], pts[i][1]);
  c.closePath(); c.fill();
}
const rect = (c, x, y, w, h) => c.fillRect(x - w / 2, y, w, h);
const both = (c, x, y, w, h) => { rect(c, x, y, w, h); rect(c, -x, y, w, h); };
/** w: fuselagem; asa: [yRaizFrente, xPonta, yPontaFrente, yPontaTrás, yRaizTrás]; cauda: idem; canard: idem */
function jet(c, { n = -46, t = 42, w = 5, wing, tail, canard }) {
  half(c, [[0, n], [w * 0.55, n + 12], [w, n + 28], [w, t - 6], [w * 0.6, t], [0, t]]);
  for (const s of [canard, wing, tail]) if (s) half(c, [[w * 0.6, s[0]], [s[1], s[2]], [s[1], s[3]], [w * 0.6, s[4]]]);
}
const prop = (c, x, y, len = 22) => { rect(c, x, y, len, 2.5); };
const PLANES = [
  ['F-14 Tomcat', c => { jet(c, { w: 9, wing: [-6, 46, 20, 27, 14], tail: [24, 24, 40, 46, 38] }); both(c, 11, -4, 3, 40); }],
  ['F-15 Eagle', c => { jet(c, { w: 9, wing: [-10, 38, 13, 21, 20], tail: [24, 23, 39, 45, 37] }); both(c, 6, 36, 5, 12); }],
  ['F-16 Falcon', c => { half(c, [[0, -18], [12, 4], [0, 6]]); jet(c, { w: 5, wing: [-6, 30, 16, 23, 20], tail: [27, 17, 39, 44, 39] }); both(c, 30, 10, 3, 18); }],
  ['F/A-18 Hornet', c => { half(c, [[0, -30], [8, -10], [13, 4], [0, 6]]); jet(c, { w: 7, wing: [-2, 35, 9, 18, 17], tail: [24, 21, 36, 43, 37] }); }],
  ['F-22 Raptor', c => jet(c, { w: 10, wing: [-14, 38, 14, 20, 27], tail: [25, 26, 36, 43, 40] })],
  ['F-35 Lightning', c => jet(c, { n: -42, t: 36, w: 10, wing: [-8, 34, 12, 19, 21], tail: [23, 22, 35, 41, 35] })],
  ['F-4 Phantom', c => { jet(c, { w: 8, wing: [-8, 34, 19, 26, 18], tail: [26, 20, 42, 46, 36] }); both(c, 34, 16, 2, 12); }],
  ['F-5 Tiger', c => { jet(c, { n: -49, w: 5, wing: [0, 26, 10, 18, 17], tail: [26, 15, 36, 41, 37] }); both(c, 26, 6, 3, 16); }],
  ['F-86 Sabre', c => jet(c, { n: -40, t: 40, w: 7, wing: [-10, 38, 14, 24, 8], tail: [24, 19, 37, 43, 34] })],
  ['F-104', c => { jet(c, { n: -50, w: 4.5, wing: [2, 21, 8, 14, 14], tail: [32, 14, 38, 43, 41] }); both(c, 21, 0, 3, 20); }],
  ['F-117', c => half(c, [[0, -46], [44, 30], [34, 36], [12, 18], [22, 40], [14, 44], [0, 30]])],
  ['A-10 Warthog', c => { jet(c, { n: -42, w: 6, wing: [-6, 47, -3, 9, 9], tail: [30, 22, 32, 41, 41] }); both(c, 12, 10, 8, 20); both(c, 22, 28, 3, 16); }],
  ['B-2 Spirit', c => half(c, [[0, -30], [50, 8], [46, 14], [31, 5], [22, 18], [11, 9], [0, 20]])],
  ['B-52', c => { jet(c, { w: 5, wing: [-18, 50, 8, 14, 0], tail: [28, 22, 38, 43, 39] }); both(c, 18, -18, 5, 14); both(c, 32, -10, 5, 14); }],
  ['SR-71', c => { half(c, [[0, -50], [7, -22], [9, 0], [28, 30], [24, 36], [6, 32], [0, 48]]); both(c, 18, 4, 7, 40); }],
  ['MiG-15', c => { jet(c, { n: -38, t: 40, w: 8, wing: [-8, 35, 14, 22, 6], tail: [26, 18, 38, 43, 36] }); c.clearRect(-4, -40, 8, 4); }],
  ['MiG-21', c => { jet(c, { n: -46, w: 6, wing: [-8, 30, 22, 26, 24], tail: [28, 16, 39, 43, 39] }); rect(c, 0, -50, 2, 8); }],
  ['MiG-29', c => { half(c, [[0, -24], [13, 2], [0, 4]]); jet(c, { w: 7, wing: [-4, 37, 17, 23, 20], tail: [26, 23, 40, 45, 38] }); both(c, 8, 4, 7, 36); }],
  ['Su-27', c => { half(c, [[0, -28], [14, 0], [0, 2]]); jet(c, { n: -48, w: 7, wing: [-6, 42, 17, 24, 20], tail: [25, 25, 39, 45, 37] }); both(c, 9, 0, 7, 40); rect(c, 0, 36, 5, 14); }],
  ['Su-57', c => { half(c, [[0, -34], [16, -4], [0, 0]]); jet(c, { w: 7, wing: [-4, 43, 18, 23, 25], tail: [27, 24, 38, 44, 40] }); both(c, 10, -2, 8, 38); }],
  ['J-20', c => { jet(c, { n: -48, w: 8, canard: [-20, 22, -8, -3, -6], wing: [2, 37, 26, 31, 34] }); both(c, 9, 34, 4, 12); }],
  ['Eurofighter', c => jet(c, { w: 7, canard: [-28, 18, -20, -16, -20], wing: [-10, 39, 27, 33, 30] })],
  ['Rafale', c => { jet(c, { w: 7, canard: [-24, 20, -13, -9, -14], wing: [-10, 37, 23, 30, 27] }); both(c, 37, 18, 3, 16); }],
  ['F-39 Gripen', c => { jet(c, { w: 6, canard: [-18, 19, -5, -1, -6], wing: [0, 33, 24, 33, 29] }); both(c, 33, 18, 3, 17); }],
  ['Mirage 2000', c => jet(c, { n: -48, w: 6, wing: [-18, 34, 29, 34, 31] })],
  ['Harrier', c => { jet(c, { n: -40, w: 9, wing: [-12, 36, 9, 14, 8], tail: [26, 20, 37, 41, 36] }); both(c, 13, -16, 6, 18); }],
  ['A-29 Super Tucano', c => { jet(c, { n: -38, w: 5, wing: [-8, 44, -3, 7, 9], tail: [28, 19, 32, 40, 40] }); prop(c, 0, -40); }],
  ['P-51 Mustang', c => { jet(c, { n: -36, w: 6, wing: [-12, 43, -3, 5, 10], tail: [28, 19, 33, 39, 39] }); prop(c, 0, -39, 24); }],
  ['Spitfire', c => { jet(c, { n: -36, w: 5, tail: [28, 17, 33, 38, 39] }); c.beginPath(); c.ellipse(0, -6, 45, 11, 0, 0, 7); c.fill(); prop(c, 0, -39, 24); }],
  ['P-38 Lightning', c => { both(c, 17, -26, 7, 68); half(c, [[0, -30], [6, -14], [6, 12], [0, 20]]); half(c, [[0, -10], [47, -4], [47, 4], [0, 8]]); rect(c, 0, 34, 40, 8); prop(c, 17, -28, 18); prop(c, -17, -28, 18); }],
  ['14-Bis', c => { for (const y of [6, 30]) { c.fillRect(-46, y, 92, 8); for (const x of [-44, -26, -8, 6, 24, 42]) c.fillRect(x, y - 10, 2, 18); } c.fillRect(-3, -40, 6, 50); c.fillRect(-13, -46, 26, 16); }]
];
const star = (c, x, y, r, n = 5, k = 0.45) => { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, d = i % 2 ? r * k : r; c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } c.closePath(); c.fill(); };
const dot = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
const poly = (c, col, pts) => { c.fillStyle = col; c.beginPath(); pts.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); c.fill(); };
const arcLine = (c, col, w, x, y, r, a, b) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(x, y, r, a, b); c.stroke(); };
const FUN = [
  ['Boca de tubarão', '#8b96a3', c => { poly(c, '#c8102e', [[-44, 0], [0, -14], [44, 0], [0, 34]]); for (let x = -32; x <= 24; x += 11) { poly(c, '#fff', [[x, -6], [x + 9, -7], [x + 5, 7]]); poly(c, '#fff', [[x, 18], [x + 9, 18], [x + 4, 6]]); } dot(c, -14, -28, 9, '#fff'); dot(c, -12, -28, 4, '#111'); }],
  ['Chamas', '#1a1a22', c => { poly(c, '#e4321b', [[-40, 40], [-36, -8], [-22, 8], [-10, -44], [6, 0], [22, -26], [26, 6], [40, -10], [38, 40]]); poly(c, '#ffb000', [[-26, 40], [-20, 10], [-8, 22], [2, -14], [12, 18], [24, 4], [26, 40]]); }],
  ['Raio', '#1756d6', c => poly(c, '#ffe14a', [[8, -46], [-24, 6], [-4, 6], [-12, 46], [26, -10], [4, -10]])],
  ['Caveira', '#15171b', c => { dot(c, 0, -8, 30, '#f2f2ea'); c.fillStyle = '#f2f2ea'; c.fillRect(-18, 10, 36, 22); dot(c, -12, -8, 9, '#15171b'); dot(c, 12, -8, 9, '#15171b'); poly(c, '#15171b', [[0, 2], [-6, 14], [6, 14]]); for (let x = -12; x <= 12; x += 8) { c.fillRect(x - 1, 22, 2, 10); } }],
  ['Estrela ninja', '#c8102e', c => { c.fillStyle = '#fff'; star(c, 0, 0, 44, 4, 0.28); dot(c, 0, 0, 8, '#c8102e'); }],
  ['Smiley voador', '#ffd400', c => { dot(c, -14, -12, 7, '#222'); dot(c, 14, -12, 7, '#222'); arcLine(c, '#222', 7, 0, 2, 26, 0.3, 2.84); }],
  ['Coração', '#fff', c => { dot(c, -16, -12, 19, '#ff2d6f'); dot(c, 16, -12, 19, '#ff2d6f'); poly(c, '#ff2d6f', [[-34, -5], [34, -5], [0, 36]]); }],
  ['Pizza', '#7a2bd1', c => { poly(c, '#ffd36b', [[-34, -28], [34, -28], [0, 42]]); c.fillStyle = '#c67a2b'; c.fillRect(-38, -38, 76, 12); for (const [x, y] of [[-14, -14], [13, -10], [0, 12]]) dot(c, x, y, 8, '#c8102e'); }],
  ['Olho vigia', '#ff7a00', c => { c.fillStyle = '#fff'; c.beginPath(); c.ellipse(0, 0, 42, 24, 0, 0, 7); c.fill(); dot(c, 0, 0, 18, '#2a7de1'); dot(c, 0, 0, 9, '#111'); dot(c, 6, -6, 4, '#fff'); }],
  ['Patinha', '#35c6f4', c => { dot(c, 0, 14, 20, '#3a2417'); for (const [x, y] of [[-27, -6], [-10, -26], [10, -26], [27, -6]]) dot(c, x, y, 10, '#3a2417'); }],
  ['Vôlei', '#2f8bff', c => { dot(c, 0, 0, 36, '#fff4d0'); arcLine(c, '#1b3f9c', 6, -40, 0, 42, -0.8, 0.8); arcLine(c, '#1b3f9c', 6, 40, 0, 42, 2.34, 3.94); arcLine(c, '#1b3f9c', 6, 0, -44, 40, 0.7, 2.44); }],
  ['Alvo', '#fff', c => { for (const [r, col] of [[40, '#d7141a'], [28, '#fff'], [17, '#d7141a'], [7, '#fff']]) dot(c, 0, 0, r, col); }],
  ['Ás de espadas', '#fff', c => { dot(c, -15, 4, 18, '#111'); dot(c, 15, 4, 18, '#111'); poly(c, '#111', [[-31, -4], [0, -44], [31, -4]]); poly(c, '#111', [[0, 6], [-13, 40], [13, 40]]); }],
  ['Coroa', '#14235c', c => { poly(c, '#ffd400', [[-36, 24], [-40, -24], [-18, -2], [0, -36], [18, -2], [40, -24], [36, 24]]); for (const x of [-40, 0, 40]) dot(c, x, x ? -26 : -38, 6, '#ff4fa3'); }],
  ['Banana turbo', '#0d9b4a', c => { c.strokeStyle = '#ffd400'; c.lineWidth = 17; c.lineCap = 'round'; c.beginPath(); c.arc(-4, -18, 38, 0.3, 2.4); c.stroke(); c.lineCap = 'butt'; c.fillStyle = '#fff'; for (const y of [-26, -12, 2]) c.fillRect(-38, y, 26, 4); }]
];
export const DECALS = [['Nenhum'], ...PLANES.map(([n, f]) => [n, f, 'jato']), ...FUN.map(([n, bg, f]) => [n, f, 'fun', bg])];
const decalCache = new Map();
export function decalCanvas(i) {
  if (decalCache.has(i)) return decalCache.get(i);
  const [name, draw, kind, bg] = DECALS[i];
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const c = cv.getContext('2d');
  c.translate(64, 64);
  const air = ['#1d2b4f', '#3d4a2b', '#5a1f2a', '#24555e', '#3b3f47'][i % 5];
  dot(c, 0, 0, 63, '#fff'); dot(c, 0, 0, 58, kind === 'jato' ? air : bg);
  if (kind === 'jato') {
    // desenha numa camada à parte para que recortes não furem o fundo
    const layer = document.createElement('canvas'); layer.width = layer.height = 128;
    const l = layer.getContext('2d'); l.translate(64, 60); l.scale(0.88, 0.88); l.fillStyle = '#f4f6f8'; draw(l);
    c.drawImage(layer, -64, -64);
    c.fillStyle = '#ffe14a'; c.font = 'bold 12px system-ui,sans-serif'; c.textAlign = 'center';
    c.fillText(name.split(' ')[0], 0, 53);
  } else { c.scale(0.95, 0.95); draw(c); }
  decalCache.set(i, cv);
  return cv;
}
const texCache = new Map();
function decalTex(i) {
  if (!texCache.has(i)) { const t = new THREE.CanvasTexture(decalCanvas(i)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; texCache.set(i, t); }
  return texCache.get(i);
}

/* ================= materiais ================= */
const paintMat = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, metalness: 0.03, clearcoat: 1, clearcoatRoughness: 0.08, ...o });
const soft = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...o });
const metal = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0.9, ...o });
const glassMat = (color, opacity, o = {}) => new THREE.MeshPhysicalMaterial({ color, transparent: true, opacity, roughness: 0.03, metalness: 0, clearcoat: 1, depthWrite: false, envMapIntensity: 2.2, ...o });

/* ================= cabines: um piloto esculpido em cada ================= */
const sphere = new THREE.SphereGeometry(1, 28, 20); sphere.userData.shared = true;
function orb(g, m, x, y, z, rx, ry = rx, rz = rx) { const o = add(g, sphere, m, x, y, z); o.scale.set(rx, ry, rz); return o; }
function tube(g, pts, r, m) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
  add(g, new THREE.TubeGeometry(curve, 24, r, 10), m);
  for (const p of [pts[0], pts[pts.length - 1]]) orb(g, m, ...p, r);
}
/** olho com esclera, íris, pupila e brilho, voltado um pouco para fora */
function eye(g, x, y, z, r, iris = 0x3a2414, turn = 0.22) {
  const e = new THREE.Group(); e.position.set(x, y, z); e.rotation.y = Math.sign(x) * turn; g.add(e);
  orb(e, paintMat(0xffffff, { roughness: 0.15 }), 0, 0, 0, r, r * 1.08, r * 0.7);
  orb(e, paintMat(iris), 0, -r * 0.04, r * 0.52, r * 0.62, r * 0.66, r * 0.25);
  orb(e, paintMat(0x07070a), 0, -r * 0.04, r * 0.71, r * 0.36, r * 0.4, r * 0.1);
  orb(e, glow(0xffffff), r * 0.2, r * 0.22, r * 0.8, r * 0.13);
  orb(e, glow(0xffffff), -r * 0.16, -r * 0.2, r * 0.8, r * 0.06);
}
const cache = new Map();
function sculpted(g, key, make, material) {
  if (!cache.has(key)) { const geo = make(); geo.userData.shared = true; cache.set(key, geo); }
  return add(g, cache.get(key), material ?? paintMat(0xffffff, { vertexColors: true, roughness: 0.5, metalness: 0, clearcoat: 0.45, clearcoatRoughness: 0.3 }));
}
/** tronco sentado na cabine, com gola ou cachecol */
const torso = (jacket, scarf) => [E([0, -0.02, -0.02], [0.4, 0.3, 0.32], jacket, 0.1), C([-0.3, 0.06, 0], [0.3, 0.06, 0], 0.13, 0.13, jacket, 0.14), C([0, 0.14, 0], [0, 0.34, 0], 0.17, 0.15, scarf, 0.04), E([0, 0.21, 0.03], [0.25, 0.09, 0.23], scarf, 0.04)];
const HY = 0.64; // altura do centro da cabeça
function goggles(g, y = HY + 0.3, z = 0.24, spread = 0.14) {
  const rim = metal(0xc9a24a);
  for (const s of [-1, 1]) {
    const t = add(g, new THREE.TorusGeometry(0.095, 0.028, 12, 28), rim, s * spread, y, z, -0.55, s * 0.25);
    orb(t, glassMat(0x7fe3ff, 0.75), 0, 0, 0, 0.085, 0.085, 0.03);
  }
  tube(g, [[-0.4, y - 0.1, 0.02], [-spread - 0.09, y, z - 0.02], [0, y + 0.01, z + 0.02], [spread + 0.09, y, z - 0.02], [0.4, y - 0.1, 0.02]], 0.022, soft(0x3a2416));
}

export const COCKPITS = [
  ['✈️', 'Clássica', g => {
    sculpted(g, 'pilot', () => sculpt([...torso(0x7a4a2a, 0xf2f2f2), E([0, HY, 0], [0.34, 0.34, 0.33], 0xf0bd93), E([0, HY + 0.08, -0.04], [0.39, 0.35, 0.38], 0x5b3519, 0.02), E([0, HY - 0.02, 0.33], 0.055, 0xe9ab84, 0.04), E([-0.34, HY - 0.04, 0], [0.09, 0.15, 0.14], 0x5b3519, 0.03), E([0.34, HY - 0.04, 0], [0.09, 0.15, 0.14], 0x5b3519, 0.03)], { cuts: [E([0, HY - 0.09, 0.42], [0.29, 0.29, 0.2], 0xf0bd93, 0.04)] }));
    eye(g, -0.11, HY + 0.01, 0.235, 0.072, 0x2b5d8a); eye(g, 0.11, HY + 0.01, 0.235, 0.072, 0x2b5d8a);
    tube(g, [[-0.09, HY - 0.15, 0.27], [0, HY - 0.18, 0.29], [0.09, HY - 0.15, 0.27]], 0.014, soft(0x8a3b36));
    goggles(g, HY + 0.2, 0.31, 0.13);
  }],
  ['🐠', 'Aquário', g => {
    add(g, new THREE.TorusGeometry(0.47, 0.065, 16, 48), metal(0xd8ad52), 0, 0.14, 0, Math.PI / 2);
    add(g, new THREE.SphereGeometry(0.6, 48, 32, 0, 6.283, 0, 2.45), glassMat(0xcdefff, 0.17, { side: THREE.DoubleSide }), 0, 0.57, 0);
    add(g, new THREE.SphereGeometry(0.57, 40, 24, 0, 6.283, 1.35, 1.05), glassMat(0x2fa8ee, 0.34), 0, 0.57, 0);
    add(g, new THREE.CircleGeometry(0.556, 40), glassMat(0x9fe2ff, 0.3, { side: THREE.DoubleSide }), 0, 0.695, 0, -Math.PI / 2);
    for (let i = 0; i < 26; i++) { const a = i * 2.4, d = 0.06 + (i % 7) * 0.045; orb(g, soft([0xe8c58c, 0xd08a5a, 0xf0e0b8][i % 3]), Math.sin(a) * d, 0.17 + (i % 3) * 0.012, Math.cos(a) * d, 0.045, 0.032, 0.045); }
    for (const [x, h] of [[-0.28, 0.42], [-0.2, 0.3], [0.3, 0.36]]) tube(g, [[x, 0.18, -0.12], [x + 0.06, 0.18 + h * 0.35, -0.14], [x - 0.04, 0.18 + h * 0.7, -0.1], [x + 0.03, 0.18 + h, -0.12]], 0.024, soft(0x35a853));
    const fish = new THREE.Group(); fish.position.set(0.02, 0.5, 0.06); fish.rotation.y = 0.55; g.add(fish);
    sculpted(fish, 'fish', () => sculpt([E([0, 0, 0.03], [0.14, 0.17, 0.23], 0xff7a12), C([0, 0, -0.14], [0, 0, -0.23], 0.06, 0.035, 0xff7a12), C([0, 0.01, -0.24], [0, 0.13, -0.38], 0.03, 0.05, 0xffa22e, 0.05), C([0, -0.01, -0.24], [0, -0.13, -0.38], 0.03, 0.05, 0xffa22e, 0.05), C([0, 0.14, 0.03], [0, 0.23, -0.08], 0.045, 0.022, 0xffa22e, 0.04), E([-0.15, -0.05, 0.04], [0.03, 0.05, 0.09], 0xffa22e, 0.04), E([0.15, -0.05, 0.04], [0.03, 0.05, 0.09], 0xffa22e, 0.04)], { paint: [E([0, 0, -0.02], [0.3, 0.3, 0.035], 0xfff4e0), E([0, 0, -0.19], [0.3, 0.3, 0.028], 0xfff4e0)], cell: 0.018 }));
    eye(fish, -0.095, 0.05, 0.17, 0.058, 0x123c66, 0.7); eye(fish, 0.095, 0.05, 0.17, 0.058, 0x123c66, 0.7);
    tube(fish, [[-0.04, -0.055, 0.25], [0, -0.07, 0.262], [0.04, -0.055, 0.25]], 0.012, soft(0xa8361c));
    for (const [x, y, r] of [[0.24, 0.66, 0.03], [0.3, 0.77, 0.042], [0.2, 0.9, 0.022]]) orb(g, glassMat(0xffffff, 0.5), x, y, 0.1, r);
  }],
  ['👽', 'Alienígena', g => {
    const skin = 0x7fdc62;
    sculpted(g, 'alien', () => sculpt([...torso(0x4a3fa8, 0xbfc6d6), E([0, HY + 0.11, -0.02], [0.4, 0.37, 0.37], skin), E([0, HY - 0.1, 0.06], [0.23, 0.2, 0.24], skin, 0.18), C([-0.17, HY + 0.4, 0], [-0.29, HY + 0.62, 0], 0.04, 0.022, skin, 0.05), C([0.17, HY + 0.4, 0], [0.29, HY + 0.62, 0], 0.04, 0.022, skin, 0.05)], { paint: [E([0, HY + 0.43, 0.1], [0.07, 0.06, 0.1], 0x55b840), E([0.16, HY + 0.36, 0.2], 0.04, 0x55b840)] }));
    for (const s of [-1, 1]) {
      const e = new THREE.Group(); e.position.set(s * 0.165, HY + 0.05, 0.31); e.rotation.set(0, s * 0.42, s * 0.5); g.add(e);
      orb(e, paintMat(0x0b0b1c, { roughness: 0.05 }), 0, 0, 0, 0.105, 0.16, 0.06);
      orb(e, glow(0xffffff), s * -0.025, 0.065, 0.06, 0.028); orb(e, glow(0x9fd8ff), 0.025, -0.06, 0.058, 0.012);
      orb(g, soft(0xc8ff5a, { emissive: 0x8fdc20, emissiveIntensity: 1.2 }), s * 0.295, HY + 0.65, 0, 0.065);
    }
    tube(g, [[-0.06, HY - 0.18, 0.285], [0, HY - 0.21, 0.3], [0.06, HY - 0.18, 0.285]], 0.013, soft(0x2c6b22));
  }],
  ['🐱', 'Gato', g => {
    const fur = 0xf29a3f, cream = 0xfff0d8;
    sculpted(g, 'cat', () => sculpt([...torso(0x6b4226, 0xd7263d), E([0, HY + 0.02, 0], [0.39, 0.33, 0.34], fur), E([-0.2, HY - 0.08, 0.09], [0.2, 0.16, 0.2], fur, 0.1), E([0.2, HY - 0.08, 0.09], [0.2, 0.16, 0.2], fur, 0.1), C([-0.23, HY + 0.2, -0.02], [-0.33, HY + 0.47, -0.02], 0.13, 0.018, fur, 0.05), C([0.23, HY + 0.2, -0.02], [0.33, HY + 0.47, -0.02], 0.13, 0.018, fur, 0.05), E([-0.07, HY - 0.11, 0.29], [0.11, 0.085, 0.09], cream, 0.035), E([0.07, HY - 0.11, 0.29], [0.11, 0.085, 0.09], cream, 0.035)], { paint: [C([-0.25, HY + 0.22, 0.09], [-0.31, HY + 0.4, 0.06], 0.065, 0.015, 0xff9fae), C([0.25, HY + 0.22, 0.09], [0.31, HY + 0.4, 0.06], 0.065, 0.015, 0xff9fae), E([0, HY + 0.3, 0.2], [0.028, 0.12, 0.2], 0xc4681c), E([-0.11, HY + 0.29, 0.2], [0.025, 0.09, 0.2], 0xc4681c), E([0.11, HY + 0.29, 0.2], [0.025, 0.09, 0.2], 0xc4681c), E([-0.4, HY, 0.1], [0.14, 0.022, 0.2], 0xc4681c), E([0.4, HY, 0.1], [0.14, 0.022, 0.2], 0xc4681c)] }));
    eye(g, -0.145, HY + 0.06, 0.28, 0.096, 0x52b83a); eye(g, 0.145, HY + 0.06, 0.28, 0.096, 0x52b83a);
    orb(g, paintMat(0xf0708a), 0, HY - 0.07, 0.385, 0.045, 0.032, 0.03);
    const line = soft(0x7a3a1a);
    for (const s of [-1, 1]) { tube(g, [[0, HY - 0.095, 0.39], [s * 0.035, HY - 0.15, 0.375], [s * 0.09, HY - 0.135, 0.365]], 0.01, line); for (const d of [-0.035, 0.02, 0.075]) tube(g, [[s * 0.14, HY - 0.11 + d * 0.5, 0.35], [s * 0.32, HY - 0.11 + d, 0.33], [s * 0.5, HY - 0.14 + d * 1.5, 0.25]], 0.0065, soft(0xffffff)); }
    goggles(g, HY + 0.26, 0.25);
  }],
  ['🐶', 'Cachorro', g => {
    const fur = 0xc98a4b, ear = 0x6e4322, cream = 0xf7e3c4;
    sculpted(g, 'dog', () => sculpt([...torso(0x274a8a, 0xffd23a), E([0, HY + 0.02, -0.03], [0.34, 0.34, 0.32], fur), E([0, HY - 0.1, 0.2], [0.2, 0.15, 0.21], cream, 0.07), C([-0.27, HY + 0.24, -0.04], [-0.43, HY - 0.14, 0.04], 0.08, 0.13, ear, 0.035), C([0.27, HY + 0.24, -0.04], [0.43, HY - 0.14, 0.04], 0.08, 0.13, ear, 0.035)], { paint: [E([0, HY + 0.15, 0.3], [0.055, 0.22, 0.14], cream), E([0.15, HY + 0.08, 0.27], [0.12, 0.14, 0.12], 0x8a5428)] }));
    eye(g, -0.13, HY + 0.09, 0.25, 0.082); eye(g, 0.13, HY + 0.09, 0.25, 0.082);
    orb(g, paintMat(0x1a1210), 0, HY - 0.04, 0.4, 0.085, 0.062, 0.055);
    const line = soft(0x4a2a18);
    for (const s of [-1, 1]) tube(g, [[0, HY - 0.09, 0.415], [s * 0.04, HY - 0.16, 0.39], [s * 0.11, HY - 0.14, 0.35]], 0.012, line);
    sculpted(g, 'tongue', () => sculpt([C([0, HY - 0.17, 0.34], [0, HY - 0.27, 0.38], 0.05, 0.055, 0xff6f85)], { cell: 0.015 }));
    goggles(g, HY + 0.28, 0.2);
  }],
  ['🐸', 'Sapo', g => {
    const sk = 0x4cc247;
    sculpted(g, 'frog', () => sculpt([...torso(0x2f6b3a, 0xff8a1f), E([0, HY - 0.06, 0], [0.45, 0.28, 0.35], sk), E([-0.21, HY + 0.2, 0.06], 0.17, sk, 0.09), E([0.21, HY + 0.2, 0.06], 0.17, sk, 0.09)], { paint: [E([0, HY - 0.25, 0.2], [0.34, 0.14, 0.3], 0xd9f2a0), E([-0.27, HY - 0.07, 0.3], 0.055, 0xff9b9b), E([0.27, HY - 0.07, 0.3], 0.055, 0xff9b9b)] }));
    eye(g, -0.21, HY + 0.23, 0.18, 0.115, 0xc98a10, 0.1); eye(g, 0.21, HY + 0.23, 0.18, 0.115, 0xc98a10, 0.1);
    tube(g, [[-0.26, HY - 0.05, 0.3], [-0.13, HY - 0.12, 0.345], [0, HY - 0.135, 0.355], [0.13, HY - 0.12, 0.345], [0.26, HY - 0.05, 0.3]], 0.016, soft(0x1f5c1c));
    for (const s of [-1, 1]) orb(g, soft(0x1f5c1c), s * 0.045, HY + 0.035, 0.345, 0.016);
  }],
  ['🐧', 'Pinguim', g => {
    const navy = 0x1d2740;
    sculpted(g, 'penguin', () => sculpt([...torso(navy, 0xe8344a), E([0, HY + 0.02, 0], [0.34, 0.37, 0.33], navy)], { paint: [E([-0.1, HY + 0.03, 0.29], [0.15, 0.19, 0.14], 0xfdfdfd), E([0.1, HY + 0.03, 0.29], [0.15, 0.19, 0.14], 0xfdfdfd), E([0, HY - 0.13, 0.28], [0.22, 0.14, 0.18], 0xfdfdfd)] }));
    eye(g, -0.11, HY + 0.07, 0.27, 0.075, 0x14324a); eye(g, 0.11, HY + 0.07, 0.27, 0.075, 0x14324a);
    sculpted(g, 'beak', () => sculpt([C([0, HY - 0.05, 0.3], [0, HY - 0.08, 0.5], 0.085, 0.022, 0xffa51f), C([0, HY - 0.11, 0.3], [0, HY - 0.115, 0.43], 0.055, 0.02, 0xf08612, 0.012)], { cell: 0.014 }));
    goggles(g, HY + 0.27, 0.22);
  }],
  ['🤖', 'Robô', g => {
    const shell = paintMat(0xd8dfea, { metalness: 0.55, roughness: 0.28 }), dark = paintMat(0x10151f, { roughness: 0.06 }), accent = paintMat(0xe0432f), led = soft(0x34f5ff, { emissive: 0x22d8ff, emissiveIntensity: 1.4 });
    sculpted(g, 'robotbody', () => sculpt([...torso(0x8d99ad, 0x3a4252)]), paintMat(0xffffff, { vertexColors: true, metalness: 0.5 }));
    add(g, new RoundedBoxGeometry(0.72, 0.56, 0.56, 5, 0.17), shell, 0, HY + 0.03, 0);
    add(g, new RoundedBoxGeometry(0.58, 0.3, 0.08, 4, 0.04), dark, 0, HY + 0.07, 0.275);
    for (const s of [-1, 1]) {
      orb(g, led, s * 0.13, HY + 0.09, 0.318, 0.062, 0.072, 0.018);
      add(g, new THREE.CylinderGeometry(0.13, 0.13, 0.1, 32), accent, s * 0.39, HY + 0.03, 0, 0, 0, Math.PI / 2);
      add(g, new THREE.TorusGeometry(0.075, 0.022, 10, 28), metal(0xeef2f8), s * 0.445, HY + 0.03, 0, 0, Math.PI / 2);
    }
    tube(g, [[-0.07, HY - 0.015, 0.322], [0, HY - 0.035, 0.324], [0.07, HY - 0.015, 0.322]], 0.012, led);
    for (let i = -2; i <= 2; i++) add(g, new RoundedBoxGeometry(0.04, 0.09, 0.04, 2, 0.015), metal(0x8792a6), i * 0.065, HY - 0.17, 0.275);
    tube(g, [[0, HY + 0.3, 0], [0.01, HY + 0.42, -0.02], [0, HY + 0.52, -0.01]], 0.02, metal(0xaab4c6));
    orb(g, soft(0xff4030, { emissive: 0xff2010, emissiveIntensity: 0.9 }), 0, HY + 0.56, -0.01, 0.065);
  }],
  ['🧑‍🚀', 'Astronauta', g => {
    sculpted(g, 'astro', () => sculpt([...torso(0xe9edf4, 0xaeb8c8), E([0, HY + 0.05, -0.02], [0.4, 0.4, 0.39], 0xf4f6fa, 0.03)], { paint: [E([0.2, 0.06, 0.28], [0.09, 0.07, 0.08], 0x1756d6), E([0, HY + 0.46, -0.02], [0.07, 0.1, 0.5], 0xe0432f)] }));
    const R = 0.41, f0 = Math.PI / 2 - 0.95, f1 = 1.9, t0 = 0.98, t1 = 1.05;
    add(g, new THREE.SphereGeometry(R, 48, 32, f0, f1, t0, t1), paintMat(0xffb428, { metalness: 0.95, roughness: 0.07, envMapIntensity: 1.6 }), 0, HY + 0.05, -0.02);
    const on = (f, t) => [-R * Math.cos(f) * Math.sin(t), HY + 0.05 + R * Math.cos(t), -0.02 + R * Math.sin(f) * Math.sin(t)];
    const edge = [];
    for (let i = 0; i < 12; i++) edge.push(on(f0 + f1 * i / 12, t0));
    for (let i = 0; i < 8; i++) edge.push(on(f0 + f1, t0 + t1 * i / 8));
    for (let i = 0; i < 12; i++) edge.push(on(f0 + f1 * (1 - i / 12), t0 + t1));
    for (let i = 0; i < 8; i++) edge.push(on(f0, t0 + t1 * (1 - i / 8)));
    add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge.map(p => new THREE.Vector3(...p)), true), 96, 0.028, 10, true), paintMat(0xc4ccda, { metalness: 0.7 }));
    for (const s of [-1, 1]) add(g, new THREE.CylinderGeometry(0.1, 0.1, 0.09, 28), paintMat(0x2f6fe0), s * 0.4, HY + 0.03, 0, 0, 0, Math.PI / 2);
    add(g, new RoundedBoxGeometry(0.52, 0.5, 0.26, 4, 0.09), paintMat(0xc4cad6), 0, 0.22, -0.4);
  }],
  ['🦄', 'Unicórnio', g => {
    const w = 0xfdf8ff;
    const mane = [0xff5aa8, 0xff8a3d, 0xffd83a, 0x49c9f2, 0x8b5cf0];
    sculpted(g, 'unicorn', () => sculpt([...torso(0xb48cf2, 0xff8fc8), E([0, HY + 0.02, -0.02], [0.32, 0.34, 0.31], w), E([0, HY - 0.12, 0.2], [0.21, 0.16, 0.2], 0xffd3e6, 0.1), C([-0.21, HY + 0.24, -0.05], [-0.31, HY + 0.5, -0.05], 0.085, 0.015, w, 0.04), C([0.21, HY + 0.24, -0.05], [0.31, HY + 0.5, -0.05], 0.085, 0.015, w, 0.04)], { paint: [C([-0.22, HY + 0.27, 0.02], [-0.29, HY + 0.45, 0], 0.045, 0.012, 0xffb3d1), C([0.22, HY + 0.27, 0.02], [0.29, HY + 0.45, 0], 0.045, 0.012, 0xffb3d1), E([-0.23, HY - 0.07, 0.24], 0.055, 0xff9fc4), E([0.23, HY - 0.07, 0.24], 0.055, 0xff9fc4)] }));
    sculpted(g, 'mane', () => sculpt(mane.map((c, i) => { const t = [[0, 0.32, -0.04], [0.04, 0.31, -0.22], [-0.03, 0.18, -0.37], [0.05, -0.02, -0.41], [-0.02, -0.22, -0.37]][i]; return E([t[0], HY + t[1], t[2]], [0.14, 0.15, 0.17], c, 0.05); })));
    eye(g, -0.125, HY + 0.07, 0.25, 0.085, 0x6a3fd0); eye(g, 0.125, HY + 0.07, 0.25, 0.085, 0x6a3fd0);
    const lash = soft(0x3a2450);
    for (const s of [-1, 1]) { tube(g, [[s * 0.19, HY + 0.12, 0.29], [s * 0.245, HY + 0.17, 0.27]], 0.011, lash); orb(g, soft(0xc4628f), s * 0.065, HY - 0.1, 0.39, 0.018, 0.024, 0.012); }
    tube(g, [[-0.07, HY - 0.18, 0.375], [0, HY - 0.21, 0.385], [0.07, HY - 0.18, 0.375]], 0.011, soft(0xc4628f));
    const gold = paintMat(0xffc83a, { metalness: 0.85, roughness: 0.18 });
    const horn = new THREE.Group(); horn.position.set(0, HY + 0.29, 0.17); horn.rotation.x = 0.4; horn.scale.setScalar(1.18); g.add(horn);
    add(horn, new THREE.ConeGeometry(0.075, 0.46, 32), gold, 0, 0.22, 0);
    add(horn, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 60 }, (_, i) => { const t = i / 59, r = 0.075 * (1 - t) + 0.004; return new THREE.Vector3(Math.sin(t * 25) * r, t * 0.43, Math.cos(t * 25) * r); })), 120, 0.012, 8), gold);
  }],
  ['🦈', 'Tubarão', g => {
    const gray = 0x6d8fae;
    sculpted(g, 'shark', () => sculpt([C([0, -0.02, -0.06], [0, 0.4, -0.02], 0.34, 0.3, gray, 0.1), E([0, HY, 0.03], [0.35, 0.31, 0.39], gray, 0.18), C([0, HY + 0.02, 0.2], [0, HY + 0.01, 0.48], 0.24, 0.085, gray, 0.14), C([0, HY + 0.22, -0.1], [0, HY + 0.55, -0.3], 0.13, 0.012, gray, 0.09), C([-0.26, 0.2, 0], [-0.52, 0.12, -0.14], 0.1, 0.015, gray, 0.07), C([0.26, 0.2, 0], [0.52, 0.12, -0.14], 0.1, 0.015, gray, 0.07)], { paint: [E([0, HY - 0.3, 0.2], [0.34, 0.26, 0.45], 0xf4f7fb), E([0, 0.08, 0.25], [0.25, 0.35, 0.2], 0xf4f7fb)], cuts: [E([0, HY - 0.135, 0.42], [0.21, 0.085, 0.17], 0x8c1f33, 0.02)] }));
    eye(g, -0.23, HY + 0.1, 0.26, 0.068, 0x10151f, 0.75); eye(g, 0.23, HY + 0.1, 0.26, 0.068, 0x10151f, 0.75);
    const tooth = new THREE.ConeGeometry(0.026, 0.07, 10), ivory = paintMat(0xffffff);
    for (let i = -4; i <= 4; i++) { const x = i * 0.038, z = 0.41 - i * i * 0.0052; add(g, tooth, ivory, x, HY - 0.085, z, Math.PI); if (i < 4) add(g, tooth, ivory, x + 0.019, HY - 0.18, z - 0.012); }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) tube(g, [[s * (0.31 - i * 0.005), HY - 0.02, 0.12 - i * 0.07], [s * (0.33 - i * 0.005), HY - 0.1, 0.11 - i * 0.07]], 0.01, soft(0x3f5a74));
  }],
  ['🐼', 'Panda', g => {
    const w = 0xfbfbf8, k = 0x1c1c22;
    sculpted(g, 'panda', () => sculpt([...torso(k, 0x3fae5a), E([0, HY + 0.03, 0], [0.39, 0.35, 0.34], w), E([0, HY - 0.1, 0.22], [0.17, 0.12, 0.15], w, 0.09), E([-0.28, HY + 0.32, -0.04], [0.14, 0.14, 0.09], k, 0.025), E([0.28, HY + 0.32, -0.04], [0.14, 0.14, 0.09], k, 0.025)], { paint: [C([-0.14, HY + 0.08, 0.32], [-0.21, HY - 0.02, 0.3], 0.095, 0.1, k), C([0.14, HY + 0.08, 0.32], [0.21, HY - 0.02, 0.3], 0.095, 0.1, k)] }));
    eye(g, -0.135, HY + 0.055, 0.3, 0.066); eye(g, 0.135, HY + 0.055, 0.3, 0.066);
    orb(g, paintMat(0x17171c), 0, HY - 0.065, 0.37, 0.06, 0.043, 0.04);
    for (const s of [-1, 1]) tube(g, [[0, HY - 0.1, 0.375], [s * 0.035, HY - 0.155, 0.36], [s * 0.09, HY - 0.14, 0.34]], 0.01, soft(0x2a2a30));
    goggles(g, HY + 0.28, 0.23);
  }],
  ['🦆', 'Pato de borracha', g => {
    const y = 0xffd31a;
    sculpted(g, 'duck', () => sculpt([E([0, 0.13, -0.06], [0.42, 0.3, 0.45], y), C([0, 0.18, -0.36], [0, 0.42, -0.6], 0.17, 0.035, y, 0.12), E([0, HY + 0.02, 0.08], [0.31, 0.3, 0.29], y, 0.07), E([-0.36, 0.17, -0.08], [0.11, 0.17, 0.27], y, 0.035), E([0.36, 0.17, -0.08], [0.11, 0.17, 0.27], y, 0.035)], { paint: [E([-0.2, HY - 0.05, 0.3], 0.06, 0xff9a3a), E([0.2, HY - 0.05, 0.3], 0.06, 0xff9a3a)] }), paintMat(0xffffff, { vertexColors: true, roughness: 0.18, metalness: 0 }));
    eye(g, -0.11, HY + 0.11, 0.31, 0.066, 0x14202c); eye(g, 0.11, HY + 0.11, 0.31, 0.066, 0x14202c);
    sculpted(g, 'bill', () => sculpt([E([0, HY - 0.045, 0.4], [0.165, 0.05, 0.13], 0xff8a14), E([0, HY - 0.105, 0.37], [0.12, 0.038, 0.1], 0xe86c08, 0.012)], { cell: 0.014 }), paintMat(0xffffff, { vertexColors: true, roughness: 0.2 }));
  }],
  ['🦖', 'Dinossauro', g => {
    const gr = 0x35b06a;
    sculpted(g, 'dino', () => sculpt([...torso(gr, 0x7b3fd1), E([0, HY + 0.06, -0.04], [0.33, 0.31, 0.3], gr), E([0, HY - 0.01, 0.25], [0.26, 0.17, 0.27], gr, 0.13), E([-0.18, HY + 0.27, 0.07], 0.13, gr, 0.07), E([0.18, HY + 0.27, 0.07], 0.13, gr, 0.07), E([0, HY - 0.19, 0.2], [0.21, 0.08, 0.25], 0xd6ee9c, 0.03), ...[[0.42, -0.02], [0.33, -0.25], [0.14, -0.36], [-0.08, -0.36]].map(([y, z]) => C([0, HY + y - 0.08, z + 0.05], [0, HY + y + 0.06, z - 0.07], 0.08, 0.012, 0xff9a2e, 0.02))], { cuts: [E([0, HY - 0.11, 0.45], [0.23, 0.04, 0.2], 0x8c2f3a, 0.02)], paint: [E([0.17, HY + 0.12, -0.3], 0.07, 0x23844c), E([-0.2, HY - 0.02, -0.25], 0.08, 0x23844c)] }));
    eye(g, -0.18, HY + 0.3, 0.16, 0.086, 0xe0a012, 0.3); eye(g, 0.18, HY + 0.3, 0.16, 0.086, 0xe0a012, 0.3);
    for (const s of [-1, 1]) orb(g, soft(0x14502c), s * 0.085, HY + 0.085, 0.49, 0.024, 0.018, 0.018);
    const tooth = new THREE.ConeGeometry(0.022, 0.062, 10), ivory = paintMat(0xffffff);
    for (let i = -4; i <= 4; i++) add(g, tooth, ivory, i * 0.047, HY - 0.095, 0.485 - i * i * 0.0062, Math.PI);
  }],
  ['🐙', 'Polvo', g => {
    const p = 0xee5fa7;
    sculpted(g, 'octo', () => {
      const parts = [E([0, HY + 0.08, -0.03], [0.36, 0.39, 0.34], p), E([0, 0.28, 0], [0.27, 0.22, 0.26], p, 0.14)], suck = [];
      for (let i = 0; i < 6; i++) {
        const a = (i + 0.5) / 6 * 6.283, sx = Math.sin(a), sz = Math.cos(a), tw = i % 2 ? 0.22 : -0.22;
        const at = (d, y, t = 0) => [sx * d + sz * t, y, sz * d - sx * t];
        const pts = [at(0.14, 0.24), at(0.4, 0.1), at(0.58, 0.12, tw * 0.5), at(0.63, 0.27, tw), at(0.55, 0.34, tw)], rs = [0.13, 0.095, 0.07, 0.05, 0.028];
        for (let j = 0; j < 4; j++) parts.push(C(pts[j], pts[j + 1], rs[j], rs[j + 1], p, 0.045));
        suck.push(E(at(0.66, 0.2, tw * 0.8), 0.045, 0xffc2de), E(at(0.6, 0.34, tw), 0.04, 0xffc2de));
      }
      return sculpt(parts, { paint: [...suck, E([0.14, HY + 0.4, 0.08], 0.07, 0xd8408c), E([-0.19, HY + 0.3, 0.14], 0.045, 0xd8408c), E([-0.23, HY - 0.07, 0.24], 0.06, 0xff9ac8), E([0.23, HY - 0.07, 0.24], 0.06, 0xff9ac8)], cell: 0.024 });
    }, paintMat(0xffffff, { vertexColors: true, roughness: 0.3, metalness: 0 }));
    eye(g, -0.135, HY + 0.08, 0.28, 0.105, 0x3b1d6e); eye(g, 0.135, HY + 0.08, 0.28, 0.105, 0x3b1d6e);
    tube(g, [[-0.075, HY - 0.1, 0.31], [0, HY - 0.14, 0.32], [0.075, HY - 0.1, 0.31]], 0.015, soft(0x8a1f55));
  }],
  ['🎃', 'Abóbora', g => {
    sculpted(g, 'pumpkin', () => sculpt([...torso(0x2c2340, 0x6a3fd0), ...Array.from({ length: 10 }, (_, i) => { const a = i / 10 * 6.283; return E([Math.sin(a) * 0.19, HY + 0.02, Math.cos(a) * 0.19], [0.2, 0.33, 0.2], i % 2 ? 0xff7d0a : 0xf96f00, 0.028); }), C([0, HY + 0.3, 0], [0.07, HY + 0.52, -0.04], 0.075, 0.042, 0x4d7a26, 0.04)]), paintMat(0xffffff, { vertexColors: true, roughness: 0.35, metalness: 0 }));
    const fire = glow(0xffe45c);
    const shape = pts => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); return s; };
    const face = [shape([[-0.2, 0.05], [-0.07, 0.06], [-0.13, 0.17]]), shape([[0.2, 0.05], [0.07, 0.06], [0.13, 0.17]]), shape([[-0.035, -0.03], [0.035, -0.03], [0, 0.03]]),
      shape([[-0.22, -0.07], [-0.13, -0.09], [-0.09, -0.06], [-0.04, -0.1], [0.04, -0.1], [0.09, -0.06], [0.13, -0.09], [0.22, -0.07], [0.13, -0.18], [0.04, -0.2], [0, -0.16], [-0.06, -0.2], [-0.13, -0.18]])];
    for (const f of face) {
      // curva o recorte para acompanhar a abóbora
      const geo = new TessellateModifier(0.035, 6).modify(new THREE.ShapeGeometry(f)), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sqrt(Math.max(0, 0.405 * 0.405 - x * x)) + 0.004 - p.getY(i) ** 2 * 0.55); }
      add(g, geo, fire, 0, HY + 0.02, 0);
    }
    tube(g, [[0.03, HY + 0.38, 0], [0.2, HY + 0.44, 0.05], [0.23, HY + 0.34, 0.12], [0.15, HY + 0.36, 0.14]], 0.018, soft(0x4d7a26));
  }]
];

/* ================= avião ================= */
export const SKIN_KEYS = { paint: COLORS.length, tips: COLORS.length, ring: COLORS.length, turbo: COLORS.length, cockpit: COCKPITS.length, decal: DECALS.length };
export const DEFAULT_SKIN = { paint: 0, tips: 0, ring: 0, turbo: 4, cockpit: 0, decal: 0 };
export function cleanSkin(s) {
  const out = { ...DEFAULT_SKIN };
  for (const [k, n] of Object.entries(SKIN_KEYS)) { const v = s?.[k]; if (Number.isInteger(v) && v >= (k === 'turbo' ? 1 : 0) && v < n) out[k] = v; }
  return out;
}
export function disposeObject(o) {
  o.traverse(x => { if (x.geometry && !x.geometry.userData.shared) x.geometry.dispose(); x.material?.dispose(); });
}

/* perfil da fuselagem: [z, meia largura, meia altura, centro y] da cauda ao nariz */
const BODY = [[-2.15, 0.1, 0.13, 0.12], [-1.8, 0.21, 0.25, 0.1], [-1.2, 0.37, 0.4, 0.07], [-0.5, 0.54, 0.54, 0.03], [0.2, 0.62, 0.6, 0], [0.9, 0.61, 0.59, 0], [1.45, 0.56, 0.55, 0], [1.8, 0.49, 0.49, 0], [1.93, 0.41, 0.41, 0]];
const lerpCR = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
function bodyAt(z) {
  let i = 0; while (i < BODY.length - 2 && z > BODY[i + 1][0]) i++;
  const t = (z - BODY[i][0]) / (BODY[i + 1][0] - BODY[i][0]), at = j => BODY[Math.max(0, Math.min(BODY.length - 1, j))];
  return [1, 2, 3].map(k => lerpCR(at(i - 1)[k], at(i)[k], at(i + 1)[k], at(i + 2)[k], t));
}
/** grade de superfície: f(u, v) devolve [x, y, z] */
function surface(nu, nv, f, flip = false) {
  const pos = [], idx = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) pos.push(...f(i / nu, j / nv));
  const w = nv + 1;
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = i * w + j, b = a + w;
    if (flip) idx.push(a, a + 1, b, b, a + 1, b + 1); else idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  // costura: as bordas que se encontram dividem a mesma normal
  const n = g.attributes.normal;
  for (let i = 0; i <= nu; i++) { const a = i * w, b = a + nv; if (Math.hypot(pos[a * 3] - pos[b * 3], pos[a * 3 + 1] - pos[b * 3 + 1], pos[a * 3 + 2] - pos[b * 3 + 2]) < 1e-4) { const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); } }
  return g;
}
const hull = (z0, z1, grow = 0, a0 = 0, a1 = Math.PI * 2) => surface(Math.ceil((z1 - z0) * 18) + 2, 56, (u, v) => {
  const z = z0 + (z1 - z0) * u, [rx, ry, cy] = bodyAt(z), a = a0 + (a1 - a0) * v;
  return [Math.sin(a) * (rx + grow), cy + Math.cos(a) * (ry + grow), z];
}, true);
/* asa: perfil aerodinâmico, afunilada e com ponta arredondada. s = 0 na raiz, 1 na ponta */
function wingShape({ root, span, chord, taper, sweep, y, dihedral, thick }) {
  return (s) => {
    const round = s > 0.82 ? Math.sqrt(Math.max(0, 1 - ((s - 0.82) / 0.18) ** 2)) : 1;
    const c = chord * (1 - (1 - taper) * s) * (0.16 + 0.84 * round);
    return { x: root + span * s, c, lead: sweep.z - sweep.back * s - (chord * (1 - (1 - taper) * s) - c) * 0.45, y: y + dihedral * s, t: thick * c * (0.25 + 0.75 * round) };
  };
}
const foil = u => 5 * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4);
function wingGeo(shape, s0, s1, side) {
  return surface(30, 40, (i, j) => {
    const s = s0 + (s1 - s0) * i, w = shape(s), top = j <= 0.5, q = top ? j * 2 : (1 - j) * 2, u = (1 - Math.cos(q * Math.PI)) / 2;
    return [side * w.x, w.y + (top ? 1 : -1) * foil(u) * w.t, w.lead - w.c * u];
  }, side < 0);
}
export function planeMesh(team, mine, skin) {
  const s = cleanSkin(skin), col = i => COLORS[i][1] ?? TEAM[team];
  const g = new THREE.Group();
  const body = paintMat(col(s.paint)), tips = paintMat(col(s.tips)), ring = paintMat(col(s.ring), { metalness: 0.45, roughness: 0.2 });
  const cream = paintMat(0xf1f3f8), stripe = paintMat(0xf1f3f8, { polygonOffset: true, polygonOffsetFactor: -3 }), dark = soft(0x161b26, { roughness: 0.4 }), steel = metal(0xaeb7c6);
  // fuselagem, capô do motor, faixas e anel traseiro
  add(g, hull(-2.15, 1.93), body);
  add(g, hull(1.42, 1.93, 0.012), cream);
  add(g, hull(1.34, 1.42, 0.022), ring);
  add(g, new THREE.TorusGeometry(0.385, 0.045, 14, 48), steel, 0, 0, 1.93);
  add(g, new THREE.CircleGeometry(0.39, 40), dark, 0, 0, 1.915);
  add(g, hull(-1.12, -0.8, 0.028), ring);
  for (const z of [-1.12, -0.8]) { const [rx, ry, cy] = bodyAt(z); add(g, new THREE.TorusGeometry(1, 0.045, 10, 56), ring, 0, cy, z).scale.set(rx + 0.025, ry + 0.025, 0.6); }
  for (const a of [1.72, -1.72]) add(g, surface(40, 4, (u, v) => { const z = -0.76 + 2.08 * u, [rx, ry, cy] = bodyAt(z), an = a + (v - 0.5) * 0.17 * Math.sin(Math.PI * Math.min(1, u * 1.15 + 0.05)); return [Math.sin(an) * (rx + 0.008), cy + Math.cos(an) * (ry + 0.008), z]; }, true), cream);
  // asas, estabilizadores e leme
  const main = wingShape({ root: 0.3, span: 2.3, chord: 1.45, taper: 0.55, sweep: { z: 0.95, back: 0.45 }, y: -0.14, dihedral: 0.3, thick: 0.075 });
  const tail = wingShape({ root: 0.15, span: 0.98, chord: 0.72, taper: 0.55, sweep: { z: -1.4, back: 0.32 }, y: 0.14, dihedral: 0.06, thick: 0.065 });
  const fin = wingShape({ root: 0.22, span: 1.06, chord: 0.9, taper: 0.5, sweep: { z: -1.22, back: 0.62 }, y: 0, dihedral: 0, thick: 0.065 });
  for (const side of [1, -1]) {
    add(g, wingGeo(main, 0, 0.74, side), body); add(g, wingGeo(main, 0.74, 1, side), tips); add(g, wingGeo(main, 0.715, 0.745, side), stripe).position.y = 0.006;
    add(g, wingGeo(tail, 0, 0.66, side), body); add(g, wingGeo(tail, 0.66, 1, side), tips);
    orb(g, soft(side > 0 ? 0xff3b30 : 0x34e07a, { emissive: side > 0 ? 0xaa1008 : 0x0a8a3a }), side * 2.56, 0.17, 0.33, 0.045, 0.045, 0.1);
  }
  for (const [s0, s1, m] of [[0, 0.7, body], [0.7, 1, tips]]) add(g, wingGeo(fin, s0, s1, 1), m, 0, 0, 0, 0, 0, Math.PI / 2);
  // escapamentos
  for (const side of [1, -1]) for (let i = 0; i < 3; i++) { const e = add(g, new THREE.CylinderGeometry(0.05, 0.065, 0.24, 16), steel, side * 0.6, -0.16, 1.26 - i * 0.2, -1.15, 0, side * 0.3); orb(e, dark, 0, -0.12, 0, 0.042, 0.015, 0.042); }
  // adesivo acompanhando a curva da asa
  if (s.decal) {
    const m = new THREE.MeshStandardMaterial({ map: decalTex(s.decal), transparent: true, alphaTest: 0.1, roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -2 });
    for (const side of [1, -1]) {
      const geo = surface(14, 14, (i, j) => {
        const x = 1.3 + (i - 0.5) * 0.86, w = main((x - 0.3) / 2.3), z = w.lead - w.c * 0.5 + (j - 0.5) * 0.86;
        const u = Math.max(0.001, Math.min(1, (w.lead - z) / w.c));
        return [side * x, w.y + foil(u) * w.t + 0.008, z];
      }, side > 0);
      const uv = [];
      for (let i = 0; i <= 14; i++) for (let j = 0; j <= 14; j++) uv.push(side > 0 ? 1 - i / 14 : i / 14, j / 14);
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      add(g, geo, m);
    }
  }
  // cabine aberta: borda, para-brisa e piloto
  add(g, hull(-0.3, 0.92, 0.006, -0.78, 0.78), dark);
  const rim = Array.from({ length: 40 }, (_, i) => {
    const a = i / 40 * Math.PI * 2, x = Math.sin(a) * 0.44, z = 0.27 + Math.cos(a) * 0.62, [rx, ry, cy] = bodyAt(z);
    return new THREE.Vector3(x, cy + ry * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2)) + 0.02, z);
  });
  add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim, true), 80, 0.06, 12, true), soft(0x6b4528, { roughness: 0.45 }));
  add(g, new THREE.SphereGeometry(0.52, 40, 16, Math.PI * 0.18, Math.PI * 0.64, 1.02, 0.56), glassMat(0xbfe8ff, 0.3, { side: THREE.DoubleSide }), 0, 0.33, 0.49);
  tube(g, Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (0.18 + 0.08 * i), t = 1.02; return [-0.52 * Math.cos(a) * Math.sin(t), 0.33 + 0.52 * Math.cos(t), 0.49 + 0.52 * Math.sin(a) * Math.sin(t)]; }), 0.018, steel);
  const cockpit = new THREE.Group(); cockpit.position.set(0, 0.47, 0.24); g.add(cockpit);
  COCKPITS[s.cockpit][2](cockpit);
  // hélice com cubo arredondado
  const propeller = new THREE.Group(); propeller.position.z = 2.02; g.add(propeller);
  add(propeller, new THREE.LatheGeometry(Array.from({ length: 14 }, (_, i) => { const t = i / 13; return new THREE.Vector2(0.24 * Math.sqrt(Math.max(0, 1 - t * t)), t * 0.46); }), 40), ring, 0, 0, -0.05, Math.PI / 2);
  const blade = surface(16, 16, (i, j) => { const r = 0.12 + i * 1.02, c = 0.21 * Math.sqrt(Math.max(0, 1 - (2 * i - 1.05) ** 2 * 0.86)), a = j * Math.PI * 2, tw = 0.75 - i * 0.45, x = Math.cos(a) * c / 2, z = Math.sin(a) * 0.022; return [x * Math.cos(tw) - z * Math.sin(tw), r, x * Math.sin(tw) + z * Math.cos(tw)]; });
  for (let i = 0; i < 3; i++) add(propeller, blade.clone(), dark, 0, 0, 0.06, 0, 0, i * Math.PI * 2 / 3);
  blade.dispose();
  add(propeller, new THREE.RingGeometry(0.3, 1.14, 56), glow(0xdfe8ff, { transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false }), 0, 0, 0.07);
  // turbo: chama em camadas
  const flame = new THREE.Group(); flame.position.set(0, 0.12, -2.12); flame.rotation.x = -Math.PI / 2; g.add(flame);
  const flameColor = COLORS[s.turbo][1], dim = s.turbo === 17;
  for (const [r, len, c, o] of [[0.33, 2.7, flameColor, 0.45], [0.23, 2.0, flameColor, 0.85], [0.11, 1.2, 0xffffff, dim ? 0.12 : 0.85]]) {
    const pts = Array.from({ length: 20 }, (_, i) => { const t = i / 19; return new THREE.Vector2(r * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.14)) ** 0.8 * (1 - t * t * 0.3), t * len); });
    pts[19].x = 0.002;
    const geo = new THREE.LatheGeometry(pts, 28), p = geo.attributes.position, rgba = [], tint = new THREE.Color(c);
    for (let i = 0; i < p.count; i++) rgba.push(tint.r, tint.g, tint.b, Math.max(0, 1 - p.getY(i) / len) ** 0.8);
    geo.setAttribute('color', new THREE.Float32BufferAttribute(rgba, 4));
    add(flame, geo, glow(0xffffff, { vertexColors: true, transparent: true, opacity: Math.min(1, o * 1.25), depthWrite: false, side: THREE.DoubleSide }));
  }
  add(g, new THREE.CylinderGeometry(0.15, 0.12, 0.22, 28, 1, true), metal(0x6c7484, { side: THREE.DoubleSide }), 0, 0.12, -2.16, Math.PI / 2);
  // marcador acima: seta verde no seu avião; nos outros, losango na cor do time
  if (mine) add(g, cone(0.4, 0.7, 4), glow(0x6dff9a), 0, 2.75, 0, Math.PI);
  else if (team !== null) add(g, new THREE.OctahedronGeometry(0.26), glow(TEAM[team]), 0, 2.55, 0);
  g.scale.setScalar(1.05); g.rotation.order = 'YXZ';
  return { g, prop: propeller, flame };
}
