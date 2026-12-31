// Aparência dos aviões: cores, adesivos, cabines e o modelo 3D.
import * as THREE from 'three';
import { sculpt, E, C } from './sculpt.js';
import { LIVERIES, liveryCanvases, liveryThumb } from './liveries.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { TessellateModifier } from 'three/examples/jsm/modifiers/TessellateModifier.js';
import { juntar } from './cenario.js';
import { ajuste } from './grafica.js';

export const TEAM = [0x3f74ad, 0xc9732f];
export const COLORS = [['Do time', null], ['Vermelho', 0x9e3330], ['Vinho', 0x672736], ['Laranja', 0xc06c2e], ['Amarelo', 0xcba63f], ['Dourado', 0x9d834d],
  ['Verde limão', 0x86a343], ['Verde', 0x357353], ['Verde escuro', 0x27443a], ['Azul claro', 0x6597ad], ['Azul', 0x335487], ['Azul marinho', 0x232d47],
  ['Roxo', 0x604a80], ['Rosa', 0xb96a88], ['Branco', 0xd6d8d8], ['Prata', 0x9aa1a8], ['Cinza', 0x595f66], ['Preto', 0x202226]];
export const hexCss = h => '#' + h.toString(16).padStart(6, '0');

const mat = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o });
export const glow = (color, o = {}) => new THREE.MeshBasicMaterial({ color, ...o });
export function add(parent, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); parent.add(o); return o;
}
const ball = (r) => new THREE.SphereGeometry(r, 14, 10);
const cone = (r, h, n = 10) => new THREE.ConeGeometry(r, h, n);
const cyl = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n);
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const torus = (r, t) => new THREE.TorusGeometry(r, t, 8, 24);

/* ================= pinturas ================= */
export const DECALS = LIVERIES;
export const decalCanvas = liveryThumb;
const livCache = new Map();
function livTex(i) {
  if (!livCache.has(i)) {
    const c = liveryCanvases(i), t = cv => { const x = new THREE.CanvasTexture(cv); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; return x; };
    livCache.set(i, { top: { value: t(c.top) }, side: { value: t(c.side) } });
  }
  return livCache.get(i);
}
/** linhas de painel, rebites, juntas dos comandos e fuligem: uma vista de cima e uma de lado, iguais para todos os aviões */
let detail;
function detailTex() {
  if (detail) return detail;
  const S = 1024, make = draw => { const cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, S, S); draw(c); const t = new THREE.CanvasTexture(cv); t.anisotropy = 8; return { value: t }; };
  const seg = (c, pts, w = 2.2, o = 0.5) => { c.strokeStyle = `rgba(20,24,34,${o})`; c.lineWidth = w; c.lineJoin = c.lineCap = 'round'; c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); };
  const rivets = (c, x0, y0, x1, y1, step = 9) => { const n = Math.floor(Math.hypot(x1 - x0, y1 - y0) / step); c.fillStyle = 'rgba(20,24,34,0.28)'; for (let i = 0; i <= n; i++) { c.beginPath(); c.arc(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, 1.5, 0, 7); c.fill(); } };
  const smudge = (c, x, y, rx, ry, o) => { c.save(); c.translate(x, y); c.scale(rx, ry); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(18,16,18,${o})`); g.addColorStop(1, 'rgba(18,16,18,0)'); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); };
  const top = make(c => { // x → coluna, z → linha
    const X = x => (x / 5.4 + 0.5) * S, Z = z => (0.5 - z / 5.4) * S, T = (list, w, o) => seg(c, list.map(([x, z]) => [X(x), Z(z)]), w, o);
    for (const s of [-1, 1]) {
      smudge(c, X(s * 0.72), Z(0.2), 0.3 / 5.4 * S, 1 / 5.4 * S, 0.34); // sombra na raiz da asa
      T([[s * 1.35, -0.28], [s * 1.35, 0.0], [s * 2.3, -0.08], [s * 2.33, -0.3]], 3.2, 0.62); // aileron
      T([[s * 0.66, -0.2], [s * 0.66, 0.02], [s * 1.28, 0.0], [s * 1.28, -0.3]], 2.6, 0.5); // flape
      for (const x of [0.95, 1.65, 2.0]) { T([[s * x, 0.75], [s * x, 0.02]], 1.8, 0.34); rivets(c, X(s * (x - 0.05)), Z(0.68), X(s * (x - 0.05)), Z(0.06)); }
      T([[s * 0.62, 0.52], [s * 2.35, 0.38]], 1.8, 0.32); rivets(c, X(s * 0.7), Z(0.47), X(s * 2.3), Z(0.34));
      T([[s * 0.24, -1.92], [s * 1.0, -1.96]], 3, 0.55); // profundor
      c.fillStyle = 'rgba(20,24,34,0.30)'; c.beginPath(); c.arc(X(s * 1.12), Z(0.27), 7, 0, 7); c.fill();
    }
    T([[0, -0.55], [0, -1.7]], 1.6, 0.25);
  });
  const side = make(c => { // z → coluna, y → linha
    const Z = z => (z / 5.4 + 0.5) * S, Y = y => (1 - (y + 1) / 2.7) * S, T = (list, w, o) => seg(c, list.map(([z, y]) => [Z(z), Y(y)]), w, o);
    for (const z of [1.02, 0.42, -0.3, -1.42]) { T([[z, -0.62], [z, 0.62]], 2, 0.36); rivets(c, Z(z - 0.05), Y(-0.55), Z(z - 0.05), Y(0.55)); }
    T([[1.0, 0.26], [-1.9, 0.2]], 1.6, 0.25); T([[1.0, -0.33], [-1.5, -0.12]], 1.6, 0.25);
    T([[0.42, 0.18], [0.14, 0.18], [0.14, -0.08], [0.42, -0.08]], 2.2, 0.42); // portinhola
    T([[-1.92, 0.26], [-2.0, 1.12]], 3, 0.55); // leme de direção
    smudge(c, Z(0.25), Y(-0.2), 1.05 / 5.4 * S, 0.16 / 2.7 * S, 0.5); // fuligem do escapamento
    smudge(c, Z(0.1), Y(-0.42), 1.3 / 5.4 * S, 0.3 / 2.7 * S, 0.3);
  });
  return detail = { top, side };
}
/** projeta a pintura (se houver) e os detalhes de painel, de cima e de lado */
function applyLivery(meshes, mats, i) {
  const wrap = i && LIVERIES[i][1].top === LIVERIES[i][1].side, u = i ? livTex(i) : null, d = detailTex(), v = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const o of meshes) {
    o.updateMatrix(); nm.getNormalMatrix(o.matrix);
    for (const [from, to, f] of [['position', 'livPos', () => v.applyMatrix4(o.matrix)], ['normal', 'livNor', () => v.applyMatrix3(nm).normalize()]]) {
      const a = o.geometry.attributes[from], out = new Float32Array(a.count * 3);
      for (let k = 0; k < a.count; k++) { v.fromBufferAttribute(a, k); f(); v.toArray(out, k * 3); }
      o.geometry.setAttribute(to, new THREE.BufferAttribute(out, 3));
    }
    const angle = wrap && o.geometry.userData.angle;
    if (angle) {
      const pos = o.geometry.attributes.livPos, nor = o.geometry.attributes.livNor;
      for (let k = 0; k < pos.count; k++) { pos.setX(k, angle(k) * 0.58); nor.setXYZ(k, 0, 1, 0); }
    }
  }
  for (const m of mats) {
    m.customProgramCacheKey = () => i ? 'livery' : 'painel';
    m.onBeforeCompile = sh => {
      sh.uniforms.detTop = d.top; sh.uniforms.detSide = d.side; if (u) { sh.uniforms.livTop = u.top; sh.uniforms.livSide = u.side; }
      sh.vertexShader = 'attribute vec3 livPos, livNor; varying vec3 vLP, vLN, vDP, vDN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLP = livPos; vLN = livNor; vDP = position; vDN = normal;');
      sh.fragmentShader = 'uniform sampler2D livTop, livSide, detTop, detSide; varying vec3 vLP, vLN, vDP, vDN;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + (i ? `
        float lw = smoothstep(0.47, 0.53, abs(vLN.x) / (abs(vLN.x) + abs(vLN.y) + 1e-4));
        vec4 lt = texture2D(livTop, vLP.xz / 5.4 + 0.5), ls = texture2D(livSide, vec2(vLP.z / 5.4 + 0.5, (vLP.y + 1.0) / 2.7));
        vec4 lv = mix(lt, ls, lw);
        diffuseColor.rgb = mix(diffuseColor.rgb, lv.rgb, lv.a);` : '') + `
        float dw = smoothstep(0.35, 0.6, abs(vDN.x) / (abs(vDN.x) + abs(vDN.y) + 1e-4));
        vec3 det = mix(texture2D(detTop, vDP.xz / 5.4 + 0.5).rgb, texture2D(detSide, vec2(vDP.z / 5.4 + 0.5, (vDP.y + 1.0) / 2.7)).rgb, dw);
        diffuseColor.rgb *= det * (0.84 + 0.16 * smoothstep(-0.5, 0.35, vDP.y));`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.75, roughnessFactor, det.g);');
    };
  }
}
/** junta as peças paradas que usam o mesmo material: menos chamadas de desenho */
function fuse(group, meshes, attrs = []) {
  const by = new Map(); for (const o of meshes) { if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(o); }
  for (const [m, list] of by) {
    const geos = list.map(o => { o.updateMatrix(); const s = o.geometry, g = new THREE.BufferGeometry(); for (const a of ['position', 'normal', ...attrs]) if (s.attributes[a]) g.setAttribute(a, s.attributes[a].clone()); if (s.index) g.setIndex(s.index); g.applyMatrix4(o.matrix); if (o.matrix.determinant() < 0) throw new Error('peça espelhada'); return g; });
    const mesh = new THREE.Mesh(juntar(geos, attrs.filter(a => a === 'color' || geos.every(g => g.attributes[a]))), m);
    list.forEach(o => { group.remove(o); if (!o.geometry.userData.shared) o.geometry.dispose(); }); group.add(mesh);
  }
}

/* ================= materiais ================= */
export const paintMat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.38, metalness: 0.05, ...o });
/** lataria: tinta com verniz por cima */
const coat = (color, o = {}) => ajuste.leve ? paintMat(color, { roughness: 0.45, polygonOffset: !!o.polygonOffset, polygonOffsetFactor: o.polygonOffsetFactor ?? 0 }) : new THREE.MeshPhysicalMaterial({ color, roughness: 0.55, metalness: 0, clearcoat: 0.32, clearcoatRoughness: 0.24, envMapIntensity: 0.65, specularIntensity: 0.45, ...o });
export const soft = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...o });
export const metal = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0.9, ...o });
export const glassMat = (color, opacity, o = {}) => new THREE.MeshStandardMaterial({ color, transparent: true, opacity, roughness: 0.05, metalness: 0, depthWrite: false, envMapIntensity: 2.2, ...o });

/* ================= cabines: um piloto esculpido em cada ================= */
const sphere = new THREE.SphereGeometry(1, 12, 8), grao = new THREE.SphereGeometry(1, 7, 5); sphere.userData.shared = grao.userData.shared = true;
export function orb(g, m, x, y, z, rx, ry = rx, rz = rx) { const o = add(g, Math.max(rx, ry, rz) < 0.05 ? grao : sphere, m, x, y, z); o.scale.set(rx, ry, rz); return o; }
export function tube(g, pts, r, m) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
  add(g, new THREE.TubeGeometry(curve, pts.length > 2 ? 9 : 2, r, 5), m);
  for (const p of [pts[0], pts[pts.length - 1]]) orb(g, m, ...p, r);
}
/** olho com esclera, íris, pupila e brilho, voltado um pouco para fora */
export function eye(g, x, y, z, r, iris = 0x3a2414, turn = 0.22) {
  const e = new THREE.Group(); e.position.set(x, y, z); e.rotation.y = Math.sign(x) * turn; g.add(e); e.userData.blink = true;
  orb(e, paintMat(0xffffff, { roughness: 0.15 }), 0, 0, 0, r, r * 1.08, r * 0.7);
  orb(e, paintMat(iris), 0, -r * 0.04, r * 0.52, r * 0.62, r * 0.66, r * 0.25);
  orb(e, paintMat(0x07070a), 0, -r * 0.04, r * 0.71, r * 0.36, r * 0.4, r * 0.1);
  orb(e, glow(0xffffff), r * 0.2, r * 0.22, r * 0.8, r * 0.13);
  orb(e, glow(0xffffff), -r * 0.16, -r * 0.2, r * 0.8, r * 0.06);
}
const cache = new Map();
export function sculpted(g, key, make, material) {
  if (!cache.has(key)) { const geo = make(); geo.userData.shared = true; cache.set(key, geo); }
  return add(g, cache.get(key), material ?? paintMat(0xffffff, { vertexColors: true, roughness: 0.5, metalness: 0 }));
}
/** tronco sentado na cabine, com gola ou cachecol */
const torso = () => []; // só a cabeça aparece
export const HY = 0.64; // altura do centro da cabeça
export function goggles(g, y = HY + 0.3, z = 0.24, spread = 0.14) {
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
    add(g, new THREE.TorusGeometry(0.47, 0.065, 8, 32), metal(0xd8ad52), 0, 0.14, 0, Math.PI / 2);
    add(g, new THREE.SphereGeometry(0.6, 32, 20, 0, 6.283, 0, 2.45), glassMat(0xcdefff, 0.17, { side: THREE.DoubleSide }), 0, 0.57, 0);
    add(g, new THREE.SphereGeometry(0.57, 28, 12, 0, 6.283, 1.35, 1.05), glassMat(0x2fa8ee, 0.34), 0, 0.57, 0);
    add(g, new THREE.CircleGeometry(0.556, 40), glassMat(0x9fe2ff, 0.3, { side: THREE.DoubleSide }), 0, 0.695, 0, -Math.PI / 2);
    for (let i = 0; i < 26; i++) { const a = i * 2.4, d = 0.06 + (i % 7) * 0.045; orb(g, soft([0xe8c58c, 0xd08a5a, 0xf0e0b8][i % 3]), Math.sin(a) * d, 0.17 + (i % 3) * 0.012, Math.cos(a) * d, 0.045, 0.032, 0.045); }
    for (const [x, h] of [[-0.28, 0.42], [-0.2, 0.3], [0.3, 0.36]]) tube(g, [[x, 0.18, -0.12], [x + 0.06, 0.18 + h * 0.35, -0.14], [x - 0.04, 0.18 + h * 0.7, -0.1], [x + 0.03, 0.18 + h, -0.12]], 0.024, soft(0x35a853));
    const fish = new THREE.Group(); fish.position.set(0.02, 0.5, 0.06); fish.rotation.y = 0.55; g.add(fish); fish.userData.swim = true;
    sculpted(fish, 'fish', () => sculpt([E([0, 0, 0.03], [0.14, 0.17, 0.23], 0xff7a12), C([0, 0, -0.14], [0, 0, -0.23], 0.06, 0.035, 0xff7a12), C([0, 0.01, -0.24], [0, 0.13, -0.38], 0.03, 0.05, 0xffa22e, 0.05), C([0, -0.01, -0.24], [0, -0.13, -0.38], 0.03, 0.05, 0xffa22e, 0.05), C([0, 0.14, 0.03], [0, 0.23, -0.08], 0.045, 0.022, 0xffa22e, 0.04), E([-0.15, -0.05, 0.04], [0.03, 0.05, 0.09], 0xffa22e, 0.04), E([0.15, -0.05, 0.04], [0.03, 0.05, 0.09], 0xffa22e, 0.04)], { paint: [E([0, 0, -0.02], [0.3, 0.3, 0.035], 0xfff4e0), E([0, 0, -0.19], [0.3, 0.3, 0.028], 0xfff4e0)], cell: 0.018 }));
    eye(fish, -0.095, 0.05, 0.17, 0.058, 0x123c66, 0.7); eye(fish, 0.095, 0.05, 0.17, 0.058, 0x123c66, 0.7);
    tube(fish, [[-0.04, -0.055, 0.25], [0, -0.07, 0.262], [0.04, -0.055, 0.25]], 0.012, soft(0xa8361c));
    const bubble = glassMat(0xffffff, 0.75);
    [[0.22, 0.12, 0.03], [0.27, 0.05, 0.022], [-0.25, 0.14, 0.026], [0.18, 0.2, 0.018], [-0.2, 0.08, 0.02]].forEach(([x, z, r], i) => { orb(g, bubble, x, 0.25 + i * 0.09, z, r).userData.bubble = i / 5; });
  }],
  ['👽', 'Alienígena', g => {
    const skin = 0x7fdc62;
    sculpted(g, 'alien', () => sculpt([...torso(0x4a3fa8, 0xbfc6d6), E([0, HY + 0.11, -0.02], [0.4, 0.37, 0.37], skin), E([0, HY - 0.1, 0.06], [0.23, 0.2, 0.24], skin, 0.18), C([-0.17, HY + 0.4, 0], [-0.29, HY + 0.62, 0], 0.04, 0.022, skin, 0.05), C([0.17, HY + 0.4, 0], [0.29, HY + 0.62, 0], 0.04, 0.022, skin, 0.05)], { paint: [E([0, HY + 0.43, 0.1], [0.07, 0.06, 0.1], 0x55b840), E([0.16, HY + 0.36, 0.2], 0.04, 0x55b840)] }));
    for (const s of [-1, 1]) {
      const e = new THREE.Group(); e.position.set(s * 0.165, HY + 0.05, 0.31); e.rotation.set(0, s * 0.42, s * 0.5); g.add(e); e.userData.blink = true;
      orb(e, paintMat(0x0b0b1c, { roughness: 0.05 }), 0, 0, 0, 0.105, 0.16, 0.06);
      orb(e, glow(0xffffff), s * -0.025, 0.065, 0.06, 0.028); orb(e, glow(0x9fd8ff), 0.025, -0.06, 0.058, 0.012);
      orb(g, soft(0xc8ff5a, { emissive: 0x8fdc20, emissiveIntensity: 1.2 }), s * 0.295, HY + 0.65, 0, 0.065).userData.pulse = 1.2;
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
    const tongue = sculpted(g, 'tongue', () => sculpt([C([0, HY - 0.17, 0.34], [0, HY - 0.27, 0.38], 0.05, 0.055, 0xff6f85)], { cell: 0.015 }));
    tongue.userData.pant = true;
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
    add(g, new RoundedBoxGeometry(0.72, 0.56, 0.56, 5, 0.17), shell, 0, HY + 0.03, 0);
    add(g, new RoundedBoxGeometry(0.58, 0.3, 0.08, 4, 0.04), dark, 0, HY + 0.07, 0.275);
    for (const s of [-1, 1]) {
      orb(g, led, s * 0.13, HY + 0.09, 0.318, 0.062, 0.072, 0.018).userData.blink = true;
      add(g, new THREE.CylinderGeometry(0.13, 0.13, 0.1, 32), accent, s * 0.39, HY + 0.03, 0, 0, 0, Math.PI / 2);
      add(g, new THREE.TorusGeometry(0.075, 0.022, 10, 28), metal(0xeef2f8), s * 0.445, HY + 0.03, 0, 0, Math.PI / 2);
    }
    tube(g, [[-0.07, HY - 0.015, 0.322], [0, HY - 0.035, 0.324], [0.07, HY - 0.015, 0.322]], 0.012, led);
    for (let i = -2; i <= 2; i++) add(g, new RoundedBoxGeometry(0.04, 0.09, 0.04, 2, 0.015), metal(0x8792a6), i * 0.065, HY - 0.17, 0.275);
    tube(g, [[0, HY + 0.3, 0], [0.01, HY + 0.42, -0.02], [0, HY + 0.52, -0.01]], 0.02, metal(0xaab4c6));
    orb(g, soft(0xff4030, { emissive: 0xff2010, emissiveIntensity: 0.9 }), 0, HY + 0.56, -0.01, 0.065).userData.pulse = 0.9;
  }],
  ['🧑‍🚀', 'Astronauta', g => {
    sculpted(g, 'astro', () => sculpt([...torso(0xe9edf4, 0xaeb8c8), E([0, HY + 0.05, -0.02], [0.4, 0.4, 0.39], 0xf4f6fa, 0.03)], { paint: [E([0, HY + 0.46, -0.02], [0.07, 0.1, 0.5], 0xe0432f)] }));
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
    sculpted(g, 'shark', () => sculpt([E([0, HY, 0.03], [0.35, 0.31, 0.39], gray, 0.18), C([0, HY + 0.02, 0.2], [0, HY + 0.01, 0.48], 0.24, 0.085, gray, 0.14), C([0, HY + 0.22, -0.1], [0, HY + 0.55, -0.3], 0.13, 0.012, gray, 0.09)], { paint: [E([0, HY - 0.3, 0.2], [0.34, 0.26, 0.45], 0xf4f7fb)], cuts: [E([0, HY - 0.135, 0.42], [0.21, 0.085, 0.17], 0x8c1f33, 0.02)] }));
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
    sculpted(g, 'duck', () => sculpt([E([0, HY + 0.02, 0.08], [0.31, 0.3, 0.29], y, 0.07)], { paint: [E([-0.2, HY - 0.05, 0.3], 0.06, 0xff9a3a), E([0.2, HY - 0.05, 0.3], 0.06, 0xff9a3a)] }), paintMat(0xffffff, { vertexColors: true, roughness: 0.18, metalness: 0 }));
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
      const parts = [E([0, HY + 0.08, -0.03], [0.36, 0.39, 0.34], p)], suck = [];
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
      add(g, geo, fire, 0, HY + 0.02, 0).userData.candle = true;
    }
    tube(g, [[0.03, HY + 0.38, 0], [0.2, HY + 0.44, 0.05], [0.23, HY + 0.34, 0.12], [0.15, HY + 0.36, 0.14]], 0.018, soft(0x4d7a26));
  }]
];

const muted = new WeakSet(), tmp = new THREE.Color();
const calm = c => { const l = c.r * 0.3 + c.g * 0.55 + c.b * 0.15; return c.setRGB(c.r + (l - c.r) * 0.28, c.g + (l - c.g) * 0.28, c.b + (l - c.b) * 0.28).multiplyScalar(0.93); };
export function mute(group) {
  group.traverse(o => {
    if (!o.isMesh) return;
    const a = o.geometry.attributes.color;
    if (o.material.vertexColors) { if (a && !muted.has(a)) { muted.add(a); for (let i = 0; i < a.count; i++) { calm(tmp.fromBufferAttribute(a, i)); a.setXYZ(i, tmp.r, tmp.g, tmp.b); } } }
    else if (!muted.has(o.material)) { muted.add(o.material); calm(o.material.color); }
  });
}

/** funde as peças da cabine que não se mexem, guardando a cor nos vértices */
export function compact(cockpit) {
  cockpit.updateMatrixWorld(true);
  const inv = cockpit.matrixWorld.clone().invert(), groups = [[cockpit, []]], live = o => ['blink', 'bubble', 'pulse', 'swim', 'pant', 'candle'].some(k => o.userData[k] !== undefined);
  const walk = (o, host) => { for (const c of [...o.children]) { let h = host; if (live(c) && !c.isMesh) groups.push(h = [c, []]); if (c.isMesh && !live(c) && !c.material.transparent && (c.material.isMeshBasicMaterial || !c.material.emissive.getHex())) h[1].push(c); if (!(live(c) && c.isMesh)) walk(c, h); } };
  walk(cockpit, groups[0]);
  for (const [host, list] of groups) for (const shiny of [0, 1]) {
    const part = list.filter(o => ((o.material.metalness ?? 0) > 0.5) === !!shiny); if (part.length < 2) continue;
    const back = host.matrixWorld.clone().invert(), geos = part.map(o => {
      const s = o.geometry, g = new THREE.BufferGeometry(), n = s.attributes.position.count, col = new Float32Array(n * 3), k = o.material.color, a = o.material.vertexColors && s.attributes.color;
      for (let i = 0; i < n; i++) { col[i * 3] = k.r * (a ? a.getX(i) : 1); col[i * 3 + 1] = k.g * (a ? a.getY(i) : 1); col[i * 3 + 2] = k.b * (a ? a.getZ(i) : 1); }
      g.setAttribute('position', s.attributes.position.clone()); g.setAttribute('normal', s.attributes.normal.clone()); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); if (s.index) g.setIndex(s.index);
      return g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(back, o.matrixWorld));
    });
    const mesh = new THREE.Mesh(juntar(geos, ['color']), paintMat(0xffffff, { vertexColors: true, roughness: shiny ? 0.25 : 0.4, metalness: shiny ? 0.85 : 0 }));
    for (const o of part) { [...o.children].forEach(c => { if (!part.includes(c)) { c.applyMatrix4(new THREE.Matrix4().multiplyMatrices(back, o.matrixWorld)); host.add(c); } }); o.parent.remove(o); if (!o.geometry.userData.shared) o.geometry.dispose(); }
    host.add(mesh);
  }
}

/* pequenas animações do piloto: balanço leve, piscadas, bolhas */
function animator(cockpit, aqua) {
  const found = { blink: [], bubble: [], pulse: [], swim: [], pant: [], candle: [] };
  cockpit.traverse(o => { for (const k in found) if (o.userData[k] !== undefined) found[k].push([o, o.scale.clone(), o.position.clone(), o.rotation.y]); });
  const phase = Math.random() * 20, period = 3 + Math.random() * 2.5, home = cockpit.position.clone(), pivot = new THREE.Vector3(0, HY * cockpit.scale.y, 0), turned = new THREE.Vector3();
  return time => {
    const t = time + phase;
    if (!aqua) { // gira em torno do centro da cabeça, para ela não sair da cúpula
      cockpit.rotation.set(Math.sin(t * 2.3) * 0.03, Math.sin(t * 0.8) * 0.13, Math.sin(t * 1.7) * 0.05);
      cockpit.position.copy(home).add(pivot).sub(turned.copy(pivot).applyEuler(cockpit.rotation)); cockpit.position.y += Math.sin(t * 3.1) * 0.008;
    }
    const c = t % period, shut = c < 0.16 ? Math.max(0.08, Math.abs(c - 0.08) / 0.08) : 1;
    for (const [o, sc] of found.blink) o.scale.y = sc.y * shut;
    for (const [o, , pos] of found.bubble) { const k = (t * 0.35 + o.userData.bubble) % 1; o.position.set(pos.x + Math.sin(t * 4 + o.userData.bubble * 9) * 0.015, 0.22 + k * 0.45, pos.z); }
    for (const [o, , pos, ry] of found.swim) { o.position.set(pos.x + Math.sin(t * 0.9) * 0.07, pos.y + Math.sin(t * 1.9) * 0.025, pos.z); o.rotation.y = ry + Math.sin(t * 0.9 + 1.4) * 0.45 + Math.sin(t * 7) * 0.07; }
    for (const [o] of found.pulse) o.material.emissiveIntensity = o.userData.pulse * (0.65 + 0.35 * Math.sin(t * 3));
    for (const [o, sc, pos] of found.pant) { const k = Math.max(0, Math.sin(t * 0.7)) * Math.sin(t * 9); o.position.y = pos.y + k * 0.012; }
    for (const [o, sc] of found.candle) o.material.color.setRGB(1, 0.72 + 0.08 * Math.sin(t * 11) + 0.05 * Math.sin(t * 27), 0.12);
  };
}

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
export function surface(nu, nv, f, flip = false) {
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
const hull = (z0, z1, grow = 0, a0 = -Math.PI, a1 = Math.PI) => {
  const nu = Math.ceil((z1 - z0) * (ajuste.leve ? 4 : 7)) + 2, nv = ajuste.leve ? 20 : 36;
  const g = surface(nu, nv, (u, v) => {
    const z = z0 + (z1 - z0) * u, [rx, ry, cy] = bodyAt(z), a = a0 + (a1 - a0) * v;
    return [Math.sin(a) * (rx + grow), cy + Math.cos(a) * (ry + grow), z];
  });
  g.userData.angle = k => a0 + (a1 - a0) * (k % (nv + 1)) / nv;
  return g;
};
/* asa: perfil aerodinâmico, afunilada e com ponta arredondada. s = 0 na raiz, 1 na ponta */
export function wingShape({ root, span, chord, taper, sweep, y, dihedral, thick, fillet = 0 }) {
  return (s) => {
    const round = s > 0.82 ? Math.sqrt(Math.max(0, 1 - ((s - 0.82) / 0.18) ** 2)) : 1;
    const c = chord * (1 - (1 - taper) * s) * (0.16 + 0.84 * round);
    const f = fillet ? Math.max(0, 1 - s / fillet) ** 2 : 0; // a raiz engrossa e se funde à fuselagem
    return { x: root + span * s, c: c * (1 + f * 0.22), lead: sweep.z - sweep.back * s - (chord * (1 - (1 - taper) * s) - c) * 0.45 + f * 0.12, y: y + dihedral * s + f * 0.03, t: thick * c * (0.25 + 0.75 * round) * (1 + f * 2.1) };
  };
}
const foil = u => 5 * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4);
export function wingGeo(shape, s0, s1, side) {
  return surface(Math.max(2, Math.ceil((s1 - s0) * (ajuste.leve ? 12 : 22))), ajuste.leve ? 12 : 22, (i, j) => {
    const s = s0 + (s1 - s0) * i, w = shape(s), top = j <= 0.5, q = top ? j * 2 : (1 - j) * 2, u = (1 - Math.cos(q * Math.PI)) / 2;
    return [side * w.x, w.y + (top ? 1 : -1) * foil(u) * w.t, w.lead - w.c * u];
  }, side < 0);
}
export function planeMesh(team, mine, skin) {
  const s = cleanSkin(skin), col = i => COLORS[i][1] ?? TEAM[team];
  const g = new THREE.Group();
  const body = coat(col(s.paint)), tips = coat(col(s.tips)), ring = coat(col(s.ring), { metalness: 0.5, roughness: 0.25 });
  const stripe = coat(0xf1f3f8, { polygonOffset: true, polygonOffsetFactor: -3 }), dark = soft(0x161b26, { roughness: 0.4 }), steel = metal(0xaeb7c6), burnt = metal(0x6d5a4c, { roughness: 0.42 }), brass = metal(0xb98f4a, { roughness: 0.35 });
  // fuselagem e capô bojudo, com a fresta por onde sai o ar do motor
  add(g, hull(-2.15, 1.3), body);
  add(g, hull(1.12, 1.24, -0.03), dark);
  const cowl = hull(1.22, 1.95), cp = cowl.attributes.position;
  for (let i = 0; i < cp.count; i++) { const z = cp.getZ(i), t = (z - 1.22) / 0.73, k = 1 + 0.075 * Math.sin(Math.min(1, t * 1.25 + 0.18) * Math.PI) ** 0.8; cp.setXY(i, cp.getX(i) * k, cp.getY(i) * k); }
  cowl.computeVertexNormals(); add(g, cowl, body);
  add(g, hull(1.30, 1.37, 0.055), ring);
  add(g, new THREE.TorusGeometry(0.405, 0.055, 8, 32), steel, 0, 0, 1.93);
  add(g, new THREE.CylinderGeometry(0.4, 0.4, 0.26, 32, 1, true).toNonIndexed(), soft(0x11151d, { side: THREE.BackSide }), 0, 0, 1.8, Math.PI / 2);
  add(g, new THREE.CircleGeometry(0.4, 32), dark, 0, 0, 1.7);
  // motor radial à vista dentro do capô
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, c = add(g, new THREE.CylinderGeometry(0.052, 0.062, 0.2, 10), steel, Math.sin(a) * 0.27, Math.cos(a) * 0.27, 1.8, 0, 0, -a); c.rotation.order = 'ZYX'; if (!ajuste.leve) for (const h of [-0.05, 0, 0.05]) add(g, new THREE.CylinderGeometry(0.075, 0.075, 0.014, 8), dark, Math.sin(a) * (0.27 + h), Math.cos(a) * (0.27 + h), 1.8, 0, 0, -a); }
  add(g, new THREE.SphereGeometry(0.17, 18, 10), brass, 0, 0, 1.76).scale.z = 0.8;
  for (const z of [-1.12, -0.8]) { const [rx, ry, cy] = bodyAt(z); add(g, new THREE.TorusGeometry(1, 0.045, 6, 36), ring, 0, cy, z).scale.set(rx + 0.025, ry + 0.025, 0.6); }
  // tomada de ar sob o motor e radiador na barriga
  const scoop = (z0, z1, w, h, y) => surface(10, 14, (u, v) => { const z = z0 + (z1 - z0) * u, a = v * Math.PI, k = Math.sin(Math.min(1, u * 1.6 + 0.08) * Math.PI / 2), [, ry, cy] = bodyAt(z); return [Math.cos(a) * w * (0.55 + 0.45 * k), cy - ry * 0.94 + y - Math.sin(a) * h * k, z]; });
  add(g, scoop(0.15, 1.5, 0.2, 0.2, 0), body); { const [, ry, cy] = bodyAt(1.5); const m = add(g, new THREE.CircleGeometry(0.19, 24), dark, 0, cy - ry * 0.94 - 0.07, 1.505); m.scale.y = 0.68; add(g, new THREE.TorusGeometry(0.19, 0.022, 8, 28), steel, 0, cy - ry * 0.94 - 0.07, 1.505).scale.y = 0.68; }
  // asas com carenagem na raiz, estabilizadores e leme
  const main = wingShape({ root: 0.3, span: 2.3, chord: 1.45, taper: 0.55, sweep: { z: 0.95, back: 0.45 }, y: -0.14, dihedral: 0.3, thick: 0.085, fillet: 0.34 });
  const tail = wingShape({ root: 0.15, span: 0.98, chord: 0.72, taper: 0.55, sweep: { z: -1.4, back: 0.32 }, y: 0.14, dihedral: 0.06, thick: 0.075, fillet: 0.4 });
  const fin = wingShape({ root: 0.22, span: 1.06, chord: 0.9, taper: 0.5, sweep: { z: -1.22, back: 0.62 }, y: 0, dihedral: 0, thick: 0.075, fillet: 0.45 });
  for (const side of [1, -1]) {
    add(g, wingGeo(main, 0, 0.74, side), body); add(g, wingGeo(main, 0.74, 1, side), tips); add(g, wingGeo(main, 0.715, 0.745, side), stripe).position.y = 0.006;
    add(g, wingGeo(tail, 0, 0.66, side), body); add(g, wingGeo(tail, 0.66, 1, side), tips);
    const on = main(0.5), nx = side * on.x;
    orb(g, glassMat(0xfff4d8, 0.9, { emissive: 0xffe9b8, emissiveIntensity: 0.7 }), nx, on.y + 0.005, on.lead - 0.03, 0.075, 0.035, 0.035); // farol
    orb(g, soft(side > 0 ? 0xff3b30 : 0x34e07a, { emissive: side > 0 ? 0xff2a18 : 0x18e060, emissiveIntensity: 1.6 }), side * 2.56, 0.17, 0.3, 0.035, 0.032, 0.09);
    for (const s0 of [0.52, 0.72, 0.9]) { const w = main(s0); add(g, grao, dark, side * w.x, w.y - 0.03, w.lead - w.c * 0.72).scale.set(0.022, 0.03, 0.13); } // dobradiças
  }
  for (const [s0, s1, m] of [[0, 0.7, body], [0.7, 1, tips]]) add(g, wingGeo(fin, s0, s1, 1), m, 0, 0, 0, 0, 0, Math.PI / 2);
  tube(g, [[-2.05, 0.085, 0.4], [-2.05, 0.085, 0.92]], 0.016, steel); // tubo de velocidade
  tube(g, [[0, 0.5, -0.55], [0, 0.82, -0.62]], 0.016, dark); tube(g, [[0, 0.8, -0.62], [0, 1.0, -1.2], [0, 1.24, -1.86]], 0.006, dark); // antena e fio
  orb(g, soft(0xffffff, { emissive: 0xffffff, emissiveIntensity: 1 }), 0, 0.13, -2.17, 0.03);
  // escapamentos em arco, queimados na ponta
  if (s.decal !== 1 && s.decal !== 2) for (const side of [1, -1]) for (let i = 0; i < 4; i++) { const z = 1.12 - i * 0.17; tube(g, [[side * 0.55, -0.16, z + 0.03], [side * 0.655, -0.17, z], [side * 0.68, -0.19, z - 0.13]], 0.042, burnt); orb(g, dark, side * 0.682, -0.192, z - 0.166, 0.03, 0.03, 0.012); }
  // cabine aberta: borda, para-brisa e piloto
  // cúpula redonda e pequena, do tamanho do aquário, com a cabeça dentro
  const aqua = s.cockpit === 1;
  // fundo escuro e borda da cabine, assentados sobre a fuselagem
  const onTop = (u, a, lift) => {
    const x = Math.sin(a) * 0.43 * u, z = 0.24 + Math.cos(a) * 0.44 * u, [rx, ry, cy] = bodyAt(z);
    return [x, cy + ry * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2)) + lift, z];
  };
  add(g, surface(6, 40, (u, v) => onTop(u, v * Math.PI * 2, 0.012)), dark);
  const rim = Array.from({ length: 40 }, (_, i) => new THREE.Vector3(...onTop(1, i / 40 * Math.PI * 2, 0.015)));
  add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim, true), 40, 0.032, 6, true), metal(0x50565f, { roughness: 0.4 }));
  const cockpit = new THREE.Group(); cockpit.position.set(0, aqua ? 0.36 : 0.41, 0.24); cockpit.scale.setScalar(aqua ? 0.85 : 0.64); g.add(cockpit);
  COCKPITS[s.cockpit][2](cockpit);
  mute(cockpit); compact(cockpit);
  if (!aqua) add(g, new THREE.SphereGeometry(0.52, ajuste.leve ? 16 : 24, ajuste.leve ? 10 : 16), glassMat(0xcfe6f2, 0.16, { envMapIntensity: 2.4 }), 0, 0.88, 0.24);
  // hélice com cubo arredondado
  const propeller = new THREE.Group(); propeller.position.z = 2.02; g.add(propeller);
  add(propeller, new THREE.LatheGeometry(Array.from({ length: 9 }, (_, i) => { const t = i / 8; return new THREE.Vector2(0.24 * Math.sqrt(Math.max(0, 1 - t * t)), t * 0.46); }), 20), ring, 0, 0, -0.05, Math.PI / 2);
  const blade = surface(ajuste.leve ? 7 : 16, ajuste.leve ? 6 : 10, (i, j) => { const r = 0.12 + i * 1.02, c = 0.24 * Math.sqrt(Math.max(0, 1 - (2 * i - 1.05) ** 2 * 0.86)), a = j * Math.PI * 2, tw = 0.75 - i * 0.45, x = Math.cos(a) * c / 2, z = Math.sin(a) * 0.022; return [x * Math.cos(tw) - z * Math.sin(tw), r, x * Math.sin(tw) + z * Math.cos(tw)]; });
  { // pás escuras com a ponta amarela
    const p = blade.attributes.position, col = new Float32Array(p.count * 3), a = new THREE.Color(0x1a1e27), b = new THREE.Color(0xd9a92e);
    for (let i = 0; i < p.count; i++) (p.getY(i) > 0.97 ? b : a).toArray(col, i * 3);
    blade.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  const bladeMat = soft(0xffffff, { vertexColors: true, roughness: 0.35 });
  for (let i = 0; i < 3; i++) add(propeller, blade.clone(), bladeMat, 0, 0, 0.06, 0, 0, i * Math.PI * 2 / 3);
  blade.dispose(); fuse(propeller, propeller.children.filter(o => o.material === bladeMat), ['color']);
  add(propeller, new THREE.RingGeometry(0.3, 1.14, 28), glow(0xdfe8ff, { transparent: true, opacity: 0.045, side: THREE.DoubleSide, depthWrite: false }), 0, 0, 0.07);
  // turbo: chama em camadas
  const flame = new THREE.Group(); flame.position.set(0, 0.12, -2.12); flame.rotation.x = -Math.PI / 2; g.add(flame);
  const flameColor = COLORS[s.turbo][1], dim = s.turbo === 17;
  for (const [r, len, c, o] of [[0.33, 2.7, flameColor, 0.45], [0.23, 2.0, flameColor, 0.85], [0.11, 1.2, 0xffffff, dim ? 0.12 : 0.85]]) {
    const pts = Array.from({ length: 20 }, (_, i) => { const t = i / 19; return new THREE.Vector2(r * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.14)) ** 0.8 * (1 - t * t * 0.3), t * len); });
    pts[19].x = 0.002;
    const geo = new THREE.LatheGeometry(pts, 16), p = geo.attributes.position, rgba = [], tint = new THREE.Color(c);
    for (let i = 0; i < p.count; i++) rgba.push(tint.r, tint.g, tint.b, Math.max(0, 1 - p.getY(i) / len) ** 0.8);
    geo.setAttribute('color', new THREE.Float32BufferAttribute(rgba, 4));
    add(flame, geo, glow(0xffffff, { vertexColors: true, transparent: true, opacity: Math.min(1, o * 1.25), depthWrite: false, side: THREE.DoubleSide }));
  }
  add(g, new THREE.CylinderGeometry(0.15, 0.12, 0.22, 28, 1, true), metal(0x6c7484, { side: THREE.DoubleSide }), 0, 0.12, -2.16, Math.PI / 2);
  const painted = [body, tips, stripe];
  applyLivery(g.children.filter(o => painted.includes(o.material)), painted, s.decal);
  fuse(g, g.children.filter(o => painted.includes(o.material)), ['livPos', 'livNor']);
  fuse(g, g.children.filter(o => o.isMesh && [ring, dark, steel, burnt, brass].includes(o.material) && !o.children.length));
  g.traverse(o => { if (o.isMesh && !o.material.transparent) { o.castShadow = true; o.receiveShadow = !!o.material.isMeshStandardMaterial; } });
  // marcador acima: seta verde no seu avião; nos outros, losango na cor do time
  if (mine) add(g, cone(0.2, 0.36, 4), glow(0x6dff9a), 0, 2.35, 0, Math.PI);
  else if (team !== null) add(g, new THREE.OctahedronGeometry(0.2), glow(TEAM[team]), 0, 2.4, 0);
  g.scale.setScalar(1.05); g.rotation.order = 'YXZ';
  return { g, prop: propeller, flame, anim: animator(cockpit, s.cockpit === 1) };
}
