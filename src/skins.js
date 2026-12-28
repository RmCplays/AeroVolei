// Aparência dos aviões: cores, adesivos, cabines e o modelo 3D.
import * as THREE from 'three';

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

/* ================= cabines ================= */
const eyes = (g, x, y, z, r = 0.1, pupil = 0x111111) => { for (const s of [-1, 1]) { add(g, ball(r), mat(0xffffff), s * x, y, z); add(g, ball(r * 0.55), glow(pupil), s * x, y, z + r * 0.7); } };
const glass = (g, color, r = 0.72, y = 0.25, o = 0.28) => add(g, ball(r), mat(color, { transparent: true, opacity: o, depthWrite: false }), 0, y, 0);
export const COCKPITS = [
  ['✈️', 'Clássica', g => add(g, ball(0.42), mat(0x222838), 0, 0, 0)],
  ['🐠', 'Aquário', g => { glass(g, 0x8fd8ff); add(g, cyl(0.6, 0.6, 0.3), mat(0x2a9be0, { transparent: true, opacity: 0.55 }), 0, 0.08, 0); const fish = mat(0xff7a00); add(g, ball(0.2), fish, 0, 0.34, 0).scale.set(1, 0.8, 1.4); add(g, cone(0.16, 0.26, 4), fish, 0, 0.34, -0.38, Math.PI / 2); eyes(g, 0.11, 0.4, 0.22, 0.06); add(g, torus(0.56, 0.06), mat(0xc99a2e), 0, 0.02, 0, Math.PI / 2); }],
  ['👽', 'Alienígena', g => { const skin = mat(0x6ee06a); add(g, ball(0.45), skin, 0, 0.45, 0).scale.set(1, 1.15, 0.9); for (const s of [-1, 1]) { add(g, ball(0.15), glow(0x0a0a12), s * 0.19, 0.5, 0.36).scale.set(0.8, 1.3, 0.6); add(g, cyl(0.025, 0.025, 0.4, 6), skin, s * 0.2, 1.05, 0, 0, 0, -s * 0.4); add(g, ball(0.09), glow(0xb6ff4a), s * 0.29, 1.24, 0); } glass(g, 0xb8ffdc, 0.8, 0.35, 0.18); }],
  ['🐱', 'Gato', g => { const fur = mat(0xf0a14a); add(g, ball(0.46), fur, 0, 0.4, 0); for (const s of [-1, 1]) add(g, cone(0.17, 0.36, 4), fur, s * 0.28, 0.85, 0, 0, 0, -s * 0.3); eyes(g, 0.17, 0.48, 0.38, 0.11, 0x0a5a1a); add(g, ball(0.06), mat(0xff6f91), 0, 0.33, 0.46); for (const s of [-1, 1]) for (const dy of [0.3, 0.38]) add(g, box(0.45, 0.015, 0.015), glow(0xffffff), s * 0.38, dy, 0.42, 0, 0, s * (dy - 0.34) * 3); }],
  ['🐶', 'Cachorro', g => { const fur = mat(0xb07a45), dark = mat(0x5a3a22); add(g, ball(0.45), fur, 0, 0.4, 0); for (const s of [-1, 1]) add(g, ball(0.2), dark, s * 0.45, 0.45, 0).scale.set(0.5, 1.6, 0.8); add(g, ball(0.22), mat(0xe9c9a0), 0, 0.28, 0.36); add(g, ball(0.09), mat(0x151515), 0, 0.35, 0.57); eyes(g, 0.17, 0.55, 0.36, 0.09); add(g, ball(0.08), mat(0xff5a76), 0, 0.14, 0.5).scale.set(1, 1.6, 0.6); add(g, torus(0.33, 0.07), mat(0xd7141a), 0, 0.05, 0, Math.PI / 2); }],
  ['🐸', 'Sapo', g => { const s_ = mat(0x3fbf3f); add(g, ball(0.5), s_, 0, 0.3, 0).scale.set(1.2, 0.8, 1); for (const s of [-1, 1]) add(g, ball(0.2), s_, s * 0.27, 0.68, 0.1); eyes(g, 0.27, 0.72, 0.24, 0.12); add(g, box(0.6, 0.05, 0.05), mat(0x8a1f2b), 0, 0.24, 0.5); }],
  ['🐧', 'Pinguim', g => { add(g, ball(0.45), mat(0x1b1f2a), 0, 0.45, 0).scale.set(1, 1.2, 1); add(g, ball(0.34), mat(0xffffff), 0, 0.36, 0.18); eyes(g, 0.13, 0.62, 0.38, 0.09); add(g, cone(0.11, 0.3, 8), mat(0xffa21a), 0, 0.46, 0.57, Math.PI / 2); }],
  ['🤖', 'Robô', g => { const metal = mat(0xaab4c4); add(g, box(0.75, 0.6, 0.6), metal, 0, 0.4, 0); add(g, box(0.62, 0.2, 0.05), glow(0x111822), 0, 0.48, 0.31); for (const s of [-1, 1]) { add(g, box(0.14, 0.09, 0.03), glow(0x34f5ff), s * 0.16, 0.48, 0.34); add(g, cyl(0.1, 0.1, 0.12), mat(0xd7141a), s * 0.44, 0.4, 0, 0, 0, Math.PI / 2); } add(g, box(0.36, 0.06, 0.03), glow(0xffd400), 0, 0.23, 0.31); add(g, cyl(0.03, 0.03, 0.35, 6), metal, 0, 0.86, 0); add(g, ball(0.1), glow(0xff3030), 0, 1.08, 0); }],
  ['🧑‍🚀', 'Astronauta', g => { add(g, ball(0.5), mat(0xf2f4f8), 0, 0.45, 0); add(g, ball(0.36), mat(0xc99a2e, { emissive: 0x4a3500 }), 0, 0.48, 0.24).scale.set(1.1, 0.85, 0.8); for (const s of [-1, 1]) add(g, cyl(0.13, 0.13, 0.12), mat(0x1756d6), s * 0.5, 0.45, 0, 0, 0, Math.PI / 2); add(g, box(0.5, 0.45, 0.25), mat(0xc4cad4), 0, 0.25, -0.45); }],
  ['🦄', 'Unicórnio', g => { const w = mat(0xffffff); add(g, ball(0.43), w, 0, 0.42, 0); add(g, ball(0.24), mat(0xffc4dd), 0, 0.3, 0.36); add(g, cone(0.11, 0.65, 8), mat(0xffd400, { emissive: 0x554400 }), 0, 1.05, 0.14, 0.25); for (const s of [-1, 1]) add(g, cone(0.11, 0.26, 4), w, s * 0.26, 0.84, -0.02, 0, 0, -s * 0.3); [0xff4fa3, 0xff7a00, 0xffd400, 0x35c6f4, 0x7a2bd1].forEach((c, i) => add(g, ball(0.17), mat(c), 0, 0.84 - i * 0.15, -0.25 - Math.sin(i * 0.7) * 0.2)); eyes(g, 0.17, 0.52, 0.36, 0.08); }],
  ['🦈', 'Tubarão', g => { const s_ = mat(0x6f8799); add(g, ball(0.46), s_, 0, 0.3, 0).scale.set(1, 0.9, 1.35); add(g, cone(0.3, 0.75, 4), s_, 0, 0.92, -0.18, -0.45).scale.set(0.3, 1, 1); add(g, box(0.55, 0.16, 0.1), mat(0x7b1023), 0, 0.16, 0.56); for (let i = -2; i <= 2; i++) { add(g, cone(0.05, 0.1, 4), mat(0xffffff), i * 0.11, 0.2, 0.62, Math.PI); add(g, cone(0.05, 0.1, 4), mat(0xffffff), i * 0.11 + 0.05, 0.11, 0.62); } eyes(g, 0.29, 0.45, 0.45, 0.07); }],
  ['🐼', 'Panda', g => { const w = mat(0xffffff), k = mat(0x161616); add(g, ball(0.48), w, 0, 0.42, 0); for (const s of [-1, 1]) { add(g, ball(0.18), k, s * 0.35, 0.83, 0); add(g, ball(0.15), k, s * 0.18, 0.49, 0.37).scale.set(0.9, 1.2, 0.7); add(g, ball(0.05), glow(0xffffff), s * 0.17, 0.51, 0.49); } add(g, ball(0.08), k, 0, 0.33, 0.48); }],
  ['🦆', 'Pato de borracha', g => { const y = mat(0xffd400, { emissive: 0x332800 }); add(g, ball(0.45), y, 0, 0.18, -0.1).scale.set(1, 0.75, 1.25); add(g, ball(0.32), y, 0, 0.68, 0.14); add(g, ball(0.16), mat(0xff7a00), 0, 0.62, 0.48).scale.set(1.2, 0.5, 1.2); eyes(g, 0.13, 0.76, 0.38, 0.07); add(g, cone(0.16, 0.34, 8), y, 0, 0.4, -0.7, -1); }],
  ['🦖', 'Dinossauro', g => { const d = mat(0x2f9e58); add(g, ball(0.4), d, 0, 0.45, -0.05); add(g, box(0.45, 0.26, 0.55), d, 0, 0.5, 0.34); add(g, box(0.4, 0.1, 0.5), mat(0x23774a), 0, 0.24, 0.32, 0.25); for (let i = -1; i <= 1; i++) add(g, cone(0.045, 0.11, 4), mat(0xffffff), i * 0.14, 0.34, 0.6, Math.PI); eyes(g, 0.2, 0.72, 0.16, 0.1); for (let i = 0; i < 4; i++) add(g, cone(0.11, 0.24, 4), mat(0xff7a00), 0, 0.93 - i * 0.19, -0.15 - i * 0.16, -0.4 - i * 0.3); }],
  ['🐙', 'Polvo', g => { const p = mat(0xe0529c); add(g, ball(0.46), p, 0, 0.55, 0).scale.set(1, 1.1, 1); eyes(g, 0.17, 0.56, 0.4, 0.12); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; for (let j = 0; j < 3; j++) add(g, ball(0.14 - j * 0.03), p, Math.sin(a) * (0.42 + j * 0.2), 0.17 - j * 0.04 + (j === 2 ? 0.1 : 0), Math.cos(a) * (0.42 + j * 0.2)); } }],
  ['🎃', 'Abóbora', g => { const o = mat(0xff7a00); for (let i = 0; i < 6; i++) add(g, ball(0.32), o, Math.sin(i / 6 * 6.283) * 0.2, 0.4, Math.cos(i / 6 * 6.283) * 0.2).scale.set(1, 1.2, 1); add(g, cyl(0.06, 0.1, 0.25, 6), mat(0x3d6b1f), 0, 0.88, 0, 0, 0, 0.3); const fire = glow(0xfff06a); for (const s of [-1, 1]) add(g, cone(0.11, 0.16, 3), fire, s * 0.18, 0.52, 0.52); add(g, box(0.38, 0.08, 0.05), fire, 0, 0.27, 0.53); }]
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
  o.traverse(x => { x.geometry?.dispose(); x.material?.dispose(); });
}
export function planeMesh(team, mine, skin) {
  const s = cleanSkin(skin), col = i => COLORS[i][1] ?? TEAM[team];
  const g = new THREE.Group(), body = mat(col(s.paint)), white = mat(0xe8eefc), dark = mat(0x222838);
  const tips = mat(col(s.tips), { emissive: col(s.tips), emissiveIntensity: 0.25 }), ring = mat(col(s.ring), { emissive: col(s.ring), emissiveIntensity: 0.4 });
  add(g, cyl(0.55, 0.3, 3, 10), body, 0, 0, -0.1, Math.PI / 2);
  add(g, cone(0.55, 0.9), white, 0, 0, 1.85, Math.PI / 2);
  add(g, box(4.6, 0.16, 1.15), body, 0, 0, 0.25);
  for (const x of [-2.1, 2.1]) add(g, box(0.65, 0.22, 1.22), tips, x, 0, 0.25);
  add(g, box(1.8, 0.12, 0.6), white, 0, 0, -1.45);
  add(g, box(0.14, 0.9, 0.7), body, 0, 0.5, -1.45);
  add(g, box(0.18, 0.3, 0.72), tips, 0, 0.95, -1.45);
  add(g, torus(0.52, 0.12), ring, 0, 0, -0.75);
  if (s.decal) {
    const m = new THREE.MeshBasicMaterial({ map: decalTex(s.decal), transparent: true, alphaTest: 0.1 });
    for (const x of [-1.22, 1.22]) add(g, new THREE.PlaneGeometry(1.08, 1.08), m, x, 0.095, 0.25, -Math.PI / 2, 0, Math.PI);
  }
  const cockpit = new THREE.Group(); cockpit.position.set(0, 0.42, 0.55); g.add(cockpit);
  COCKPITS[s.cockpit][2](cockpit);
  const propeller = add(g, box(2, 0.14, 0.06), dark, 0, 0, 2.35);
  const flameColor = COLORS[s.turbo][1];
  const flame = add(g, cone(0.42, 2.6), glow(flameColor, { transparent: true, opacity: 0.9 }), 0, 0, -2.9, -Math.PI / 2);
  add(flame, cone(0.2, 1.6), glow(0xffffff, { transparent: true, opacity: s.turbo === 17 ? 0.15 : 0.7 }), 0, -0.3, 0);
  // marcador acima: seta verde no seu avião; nos outros, losango na cor do time
  if (mine) add(g, cone(0.45, 0.8, 4), glow(0x6dff9a), 0, 2.6, 0, Math.PI);
  else if (team !== null) add(g, new THREE.OctahedronGeometry(0.28), glow(TEAM[team]), 0, 2.3, 0);
  g.scale.setScalar(1.05); g.rotation.order = 'YXZ';
  return { g, prop: propeller, flame };
}
