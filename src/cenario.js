// Peças para montar cenários: relevo, árvores, pedras, nuvens, água e um construtor que junta tudo em poucas malhas.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { ajuste, ruido, tempo } from './grafica.js';

/* ---------- acaso repetível: o mesmo mapa sai sempre igual ---------- */
let seed = 1;
export const semente = s => { seed = s; };
export const rnd = (a = 0, b = 1) => a + ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646 * (b - a);
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function onda(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), u = x - ix, v = y - iy, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return (hash(ix, iy) * (1 - a) + hash(ix + 1, iy) * a) * (1 - b) + (hash(ix, iy + 1) * (1 - a) + hash(ix + 1, iy + 1) * a) * b;
}
export const fbm = (x, y, n = 4) => { let v = 0, a = 0.5, t = 0; for (let i = 0; i < n; i++) { v += a * onda(x, y); t += a; a *= 0.5; x = x * 2.03 + 17; y = y * 2.03 + 9; } return v / t; };
/** cristas de montanha */
export const crista = (x, y, n = 4) => { let v = 0, a = 0.5, t = 0, w = 1; for (let i = 0; i < n; i++) { const r = 1 - Math.abs(onda(x, y) * 2 - 1); v += a * r * r * w; w = r; t += a; a *= 0.5; x = x * 2.1 + 31; y = y * 2.1 + 5; } return v / t; };
export const passo = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const C = h => new THREE.Color(h);
export const mistura = (a, b, t) => C(a).lerp(C(b), t);

/* ---------- geometrias com cor por vértice ---------- */
/** f(x, y, z, nx, ny, nz) devolve a cor; ou uma cor fixa */
export function cor(geo, f) {
  const p = geo.attributes.position, n = geo.attributes.normal, out = new Float32Array(p.count * 3), c = new THREE.Color(), fixed = typeof f !== 'function' && c.set(f);
  for (let i = 0; i < p.count; i++) { if (!fixed) c.set(f(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i))); c.toArray(out, i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(out, 3)); return geo;
}
/** junta geometrias (posição, normal, cor) numa só, com índice */
export function juntar(list, extra = []) {
  let nv = 0, ni = 0; for (const g of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const names = ['position', 'normal', ...extra], arrays = names.map(() => new Float32Array(nv * 3)), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let v = 0, k = 0;
  for (const g of list) {
    names.forEach((a, i) => { const at = g.attributes[a]; if (at) arrays[i].set(at.array.subarray(0, at.count * 3), v * 3); else if (a === 'color') arrays[i].fill(1, v * 3, (v + g.attributes.position.count) * 3); });
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[k++] = g.index.array[i] + v; else for (let i = 0; i < g.attributes.position.count; i++) idx[k++] = v + i;
    v += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry(); names.forEach((a, i) => out.setAttribute(a, new THREE.BufferAttribute(arrays[i], 3))); out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}
const mm = new THREE.Matrix4(), qq = new THREE.Quaternion(), ee = new THREE.Euler(), pp = new THREE.Vector3(), ss = new THREE.Vector3();
export const matriz = (x, y, z, sx = 1, sy = sx, sz = sx, ry = 0, rx = 0, rz = 0) => mm.compose(pp.set(x, y, z), qq.setFromEuler(ee.set(rx, ry, rz, 'YXZ')), ss.set(sx, sy, sz));
const em = (g, ...a) => g.applyMatrix4(matriz(...a));
/** esfera facetada e amassada, com vértices soldados para a luz ficar macia */
export function pelota(det, amt, freq, s = 0) {
  const src = new THREE.IcosahedronGeometry(1, det), p = src.attributes.position, map = new Map(), pos = [], idx = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = [x, y, z].map(v => Math.round(v * 1e4)).join();
    if (!map.has(k)) { map.set(k, pos.length / 3); const f = 1 + (fbm(x * freq + s + 9, (y + z * 1.7) * freq + s, 3) - 0.5) * 2 * amt; pos.push(x * f, y * f, z * f); }
    idx.push(map.get(k));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** tubo que segue pontos, com raio variável */
export function tubo(pts, r0, r1, seg = 10, lados = 7) {
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, 1, lados), p = g.attributes.position, c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), o = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) { c.getPointAt(i / seg, o); const r = r0 + (r1 - r0) * i / seg; for (let j = 0; j <= lados; j++) { const k = i * (lados + 1) + j; p.setXYZ(k, o.x + (p.getX(k) - o.x) * r, o.y + (p.getY(k) - o.y) * r, o.z + (p.getZ(k) - o.z) * r); } }
  return g;
}
const rboxes = new Map();
/** caixa com quinas arredondadas de verdade (o raio não estica) */
export function caixa(w, h, d, r = 0.12, seg = 1) {
  const k = [w, h, d, r, seg].join(); r = Math.min(r, w / 2.01, h / 2.01, d / 2.01);
  if (!rboxes.has(k)) rboxes.set(k, new RoundedBoxGeometry(w, h, d, seg, r));
  return rboxes.get(k);
}
export const cil = (a, b, h, n = 16) => new THREE.CylinderGeometry(a, b, h, n);
export const torno = (pts, n = 24) => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), n);

/* ---------- vegetação e pedras (cada uma é uma malha só) ---------- */
const copa = (blobs, det) => juntar(blobs.map(([x, y, z, r, ry = r * 0.86], i) => {
  const g = em(pelota(det, 0.3, 1.7, i * 3.1), x, y, z, r, ry, r, i);
  return g;
}));
const tronco = (h, r0, r1, c, bend = 0.15) => cor(tubo([[0, -0.3, 0], [bend, h * 0.4, 0], [-bend * 0.4, h * 0.75, bend * 0.5], [0, h, 0]], r0, r1, 5, 6), (x, y) => mistura(c, 0x000000, 0.35 * (1 - passo(0, h * 0.4, y))));
/** normais puxadas para o centro da copa: a luz envolve a árvore inteira, não cada bolota */
function fofa(g, cy, k = 0.6) {
  const p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(), w = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.set(p.getX(i), p.getY(i) - cy, p.getZ(i)).normalize(); w.fromBufferAttribute(n, i).lerp(v, k).normalize(); n.setXYZ(i, w.x, w.y, w.z); }
  return g;
}
/** det 0 = versão leve, para as árvores distantes */
export function arvore(kind, dark, light, bark = 0x5d4330, det = 1) {
  const sets = {
    redonda: [[0, 4.1, 0, 1.75], [1.25, 3.5, 0.4, 1.15], [-1.2, 3.6, -0.3, 1.2], [0.2, 3.4, -1.25, 1.1], [-0.2, 3.3, 1.25, 1.1], [0.35, 5.2, 0.2, 1.05]],
    alta: [[0, 5.6, 0, 1.3, 1.5], [0.7, 4.5, 0.3, 1, 1], [-0.7, 4.7, -0.3, 1, 1], [0.1, 3.7, 0.7, 0.8], [0.1, 6.9, 0, 0.8, 1]],
    larga: [[0, 4.4, 0, 1.6, 1.1], [1.8, 4, 0.4, 1.3, 0.9], [-1.8, 4.1, 0, 1.35, 0.9], [0.4, 3.9, -1.7, 1.2, 0.9], [-0.3, 3.9, 1.7, 1.2, 0.9]],
    moita: [[0, 0.55, 0, 0.95, 0.75], [0.85, 0.4, 0.2, 0.65, 0.55], [-0.8, 0.42, -0.1, 0.7, 0.55], [0.1, 0.4, 0.75, 0.6, 0.5]]
  };
  const list = sets[kind], top = Math.max(...list.map(b => b[1] + b[3])), bot = Math.min(...list.map(b => b[1] - b[3]));
  const leaf = fofa(copa(list, det), (top + bot) / 2);
  cor(leaf, (x, y, z, nx, ny) => mistura(dark, light, passo(0, 1, (y - bot) / (top - bot) * 0.62 + (ny * 0.5 + 0.5) * 0.3 + (fbm(x * 1.6 + 5, y * 1.6 + z, 2) - 0.5) * 0.45)));
  return kind === 'moita' ? leaf : juntar([tronco(kind === 'alta' ? 4.4 : 3.4, 0.3, 0.13, bark), leaf], ['color']);
}
export function pinheiro(dark, light, snow, det = 1) {
  const parts = [cor(tubo([[0, -0.3, 0], [0, 2, 0]], 0.26, 0.2, 2, 6), 0x54392a)], N = det ? 14 : 8;
  [[1.9, 2.1, 1.1], [1.6, 1.9, 2.25], [1.25, 1.75, 3.35], [0.9, 1.55, 4.4], [0.55, 1.35, 5.35]].forEach(([r, h, y], t) => {
    // saia: topo, meio caído e borda recortada, com a parte de baixo fechada
    const pos = [], idx = [], col = [], c = new THREE.Color();
    [[0.02, 1, 0.55], [0.5, 0.52, 0.8], [1, 0, 1], [0.35, 0.14, 0]].forEach(([k, up, b], ring) => {
      for (let j = 0; j < N; j++) {
        const a = (j + t * 0.5) / N * Math.PI * 2, w = j % 2 ? 1 : 0.78, rr = r * k * (ring === 2 ? w * (0.94 + hash(j, t) * 0.14) : 1);
        pos.push(Math.sin(a) * rr, y + h * up - (ring === 2 ? (j % 2) * 0.2 : 0), Math.cos(a) * rr);
        c.copy(C(dark)).lerp(C(light), b * (0.55 + t * 0.11));
        if (ring === 3) c.multiplyScalar(0.45); if (snow && ring < 3) c.lerp(C(0xf4f8ff), ring === 2 ? (j % 2 ? 0.55 : 0.9) : 0.95);
        col.push(c.r, c.g, c.b);
      }
    });
    for (let q = 0; q < 3; q++) for (let j = 0; j < N; j++) { const a = q * N + j, b = q * N + (j + 1) % N; idx.push(a, a + N, b, b, a + N, b + N); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); parts.push(g);
  });
  return juntar(parts, ['color']);
}
export function pedra(base, topo, s = 0, det = 2) {
  const g = pelota(det, 0.42, 1.25, s), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, Math.max(-0.45, p.getY(i) * 0.8));
  g.computeVertexNormals();
  return cor(g, (x, y, z, nx, ny) => mistura(mistura(base, 0x000000, 0.4 * (1 - passo(-0.45, 0.3, y))), topo, passo(0.45, 0.85, ny + (fbm(x * 3, z * 3, 2) - 0.5) * 0.7)));
}
export function palmeira() {
  const stem = tubo([[0, -0.5, 0], [0.15, 3, 0], [0.6, 6.2, 0], [1.4, 9, 0]], 0.42, 0.24, 18, 8), p = stem.attributes.position;
  cor(stem, (x, y) => mistura(0x6f5138, 0xa88862, 0.5 + 0.5 * Math.sin(y * 7)));
  const parts = [stem], N = 12;
  for (let f = 0; f < 10; f++) {
    const a = f / 10 * 6.283 + (f % 2) * 0.2, lift = f % 2 ? 0.75 : 0.25, len = 4.6 + hash(f, 3) * 0.8, pos = [], idx = [], col = [], c = new THREE.Color();
    for (let i = 0; i <= N; i++) {
      const t = i / N, d = t * len, y = Math.sin(t * 2.2) * lift * 1.9 - t * t * (2.6 - lift), w = 0.85 * Math.sin(Math.PI * (t * 0.86 + 0.1)) * (i % 2 ? 1 : 0.58);
      for (const s of [-1, 0, 1]) { pos.push(d, y - Math.abs(s) * w * 0.55, s * w); c.copy(C(0x1f6d3a)).lerp(C(0x7cbf4c), t * 0.6 + (s ? 0 : 0.35)); col.push(c.r, c.g, c.b); }
    }
    for (let i = 0; i < N; i++) for (const s of [0, 1]) { const q = i * 3 + s; idx.push(q, q + 1, q + 3, q + 3, q + 1, q + 4); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    parts.push(em(g, 1.4, 8.9, 0, 1, 1, 1, a));
  }
  for (let i = 0; i < 4; i++) parts.push(cor(em(new THREE.SphereGeometry(0.27, 8, 6), 1.4 + Math.sin(i * 1.6) * 0.35, 8.6, Math.cos(i * 1.6) * 0.35), 0x6b4a2c));
  return juntar(parts, ['color']);
}
export function cacto(dark = 0x2f5c3a, light = 0x7fa65a) {
  const arm = (pts, r) => { const g = tubo(pts, r, r * 0.9, 10, 12), p = g.attributes.position, c = new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(...q))), o = new THREE.Vector3();
    for (let i = 0; i <= 10; i++) { c.getPointAt(i / 10, o); for (let j = 0; j <= 12; j++) { const k = i * 13 + j, f = (j % 2 ? 1.08 : 0.84) * (i > 8 ? (i === 10 ? 0.25 : 0.82) : 1); p.setXYZ(k, o.x + (p.getX(k) - o.x) * f, o.y + (p.getY(k) - o.y) * f, o.z + (p.getZ(k) - o.z) * f); } }
    g.computeVertexNormals(); let k = 0; const c2 = Array.from({ length: p.count }, (_, i) => (i % 13) % 2); return cor(g, (x, y) => mistura(dark, light, c2[k++] * 0.55 + passo(0, 7, y) * 0.35)); };
  return juntar([arm([[0, -0.4, 0], [0.05, 2.5, 0], [0, 4.5, 0], [0, 6.6, 0]], 0.62), arm([[0.4, 2.4, 0], [1.5, 2.5, 0], [1.85, 3.2, 0], [1.8, 4.9, 0]], 0.4), arm([[-0.4, 3.1, 0], [-1.3, 3.2, 0.1], [-1.6, 3.8, 0.1], [-1.55, 5.4, 0.1]], 0.36)], ['color']);
}
export function tufo(dark, light, n = 6, h = 0.9) {
  const pos = [], idx = [], col = [], nor = [], a = C(dark), b = C(light), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const t = i / n * 6.283 + hash(i, 1), x = Math.sin(t) * 0.22, z = Math.cos(t) * 0.22, H = h * (0.6 + hash(i, 5) * 0.6), w = 0.075, lx = Math.sin(t) * 0.3 * H, lz = Math.cos(t) * 0.3 * H, sx = Math.cos(t) * w, sz = -Math.sin(t) * w, k = pos.length / 3;
    [[x - sx, 0, z - sz, 0], [x + sx, 0, z + sz, 0], [x + lx * 0.4 - sx * 0.7, H * 0.6, z + lz * 0.4 - sz * 0.7, 0.6], [x + lx * 0.4 + sx * 0.7, H * 0.6, z + lz * 0.4 + sz * 0.7, 0.6], [x + lx, H, z + lz, 1]].forEach(([X, Y, Z, m]) => { pos.push(X, Y, Z); nor.push(0, 1, 0); c.copy(a).lerp(b, m); col.push(c.r, c.g, c.b); });
    idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3, k + 2, k + 3, k + 4);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g;
}
export function flor() {
  const pos = [0, 0.62, 0], idx = [], col = [0.95, 0.75, 0.25], nor = [0, 1, 0], N = 10;
  for (let j = 0; j < N; j++) { const a = j / N * 6.283, r = j % 2 ? 0.17 : 0.08; pos.push(Math.sin(a) * r, 0.62 + (j % 2) * 0.03, Math.cos(a) * r); col.push(1, 1, 1); nor.push(0, 1, 0); idx.push(0, j + 1, (j + 1) % N + 1); }
  const k = N + 1; pos.push(-0.02, 0, 0, 0.02, 0, 0, 0, 0.6, 0); for (let i = 0; i < 3; i++) { col.push(0.12, 0.28, 0.1); nor.push(0, 1, 0); } idx.push(k, k + 1, k + 2);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g;
}

/* ---------- materiais ---------- */
/** balança com o vento conforme a altura do vértice */
function vento(m, k) {
  m.onBeforeCompile = sh => {
    sh.uniforms.tempo = tempo;
    sh.vertexShader = 'uniform float tempo;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec2 vo = instanceMatrix[3].xz; float vh = max(position.y, 0.0); vh = vh * vh / (vh + 2.0);
        transformed.x += (sin(tempo * 1.6 + vo.x * 0.12 + vo.y * 0.09) + sin(tempo * 3.7 + vo.x + position.y) * 0.35) * vh * ${k.toFixed(3)};
        transformed.z += cos(tempo * 1.3 + vo.y * 0.13) * vh * ${(k * 0.6).toFixed(3)};
      #endif`);
    // folhas finas: a face de trás recebe a mesma luz da frente, senão metade do capim fica preta
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  m.customProgramCacheKey = () => 'vento' + k; return m;
}
export const fosco = (o = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, ...o });
export const folha = (k = 0.03, o = {}) => vento(fosco({ side: THREE.DoubleSide, ...o }), k);
const MATS = {
  fosco: () => fosco(),
  duplo: () => fosco({ side: THREE.DoubleSide }),
  liso: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.05 }),
  metal: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.75 }),
  vidro: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.6, envMapIntensity: 1.6 }),
  luz: () => new THREE.MeshBasicMaterial({ vertexColors: true })
};

/* ---------- construtor: junta tudo que é parado em uma malha por material e por região ---------- */
export class Obra {
  constructor(g) { this.g = g; this.bins = new Map(); this.base = new THREE.Matrix4(); }
  /** o: mat (nome em MATS), ao (escurece a base), k (multiplica cor de luz) */
  por(geo, c, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, o = {}) {
    const m = new THREE.Matrix4().multiplyMatrices(this.base, matriz(x, y, z, o.sx ?? o.s ?? 1, o.sy ?? o.s ?? 1, o.sz ?? o.s ?? 1, ry, rx, rz));
    const e = m.elements, far = Math.hypot(e[12], e[14]) > 80, key = (o.mat || 'fosco') + (far ? (Math.floor(Math.atan2(e[12], e[14]) / 1.5708) + 2) : 'p');
    const g = new THREE.BufferGeometry(); g.setAttribute('position', geo.attributes.position.clone()); g.setAttribute('normal', geo.attributes.normal.clone()); if (geo.index) g.setIndex(geo.index);
    if (typeof c === 'function' || c !== null || !geo.attributes.color) cor(g, c ?? 0xffffff); else g.setAttribute('color', geo.attributes.color.clone());
    const col = g.attributes.color;
    if (o.k) for (let i = 0; i < col.array.length; i++) col.array[i] *= o.k;
    if (o.ao) { const p = g.attributes.position; geo.boundingBox ?? geo.computeBoundingBox(); const b = geo.boundingBox, H = b.max.y - b.min.y || 1; for (let i = 0; i < p.count; i++) { const f = 1 - o.ao * (1 - passo(0, 0.6, (p.getY(i) - b.min.y) / H)); col.setXYZ(i, col.getX(i) * f, col.getY(i) * f, col.getZ(i) * f); } }
    g.applyMatrix4(m); if (!this.bins.has(key)) this.bins.set(key, []); this.bins.get(key).push(g); return this;
  }
  /** desenha f com origem, giro e escala próprios */
  em(x, y, z, ry, s, f) { const old = this.base; this.base = old.clone().multiply(matriz(x, y, z, s, s, s, ry)); f(this); this.base = old; return this; }
  fim() {
    for (const [key, list] of this.bins) {
      const o = new THREE.Mesh(juntar(list, ['color']), MATS[key.slice(0, -1)]()), near = key.endsWith('p');
      o.castShadow = near && !/^(luz)/.test(key); o.receiveShadow = near; this.g.add(o);
    }
    this.bins.clear();
  }
}
/** objetos repetidos, separados em setores para a placa só desenhar o que a câmera vê. list: [x, y, z, escala|[sx,sy,sz], ry, cor?, rx?, rz?] */
export function muitos(g, geo, mat, list, { sombra = true, setores = 6, perto = 72, leve = null } = {}) {
  const bins = new Map(), c = new THREE.Color(), out = [];
  for (const it of list) { const d = Math.hypot(it[0], it[2]), k = (d < perto ? 'p' : 'l') + Math.floor((Math.atan2(it[0], it[2]) / 6.2832 + 0.5) * setores * 0.9999); if (!bins.has(k)) bins.set(k, []); bins.get(k).push(it); }
  for (const [k, l] of bins) {
    const m = new THREE.InstancedMesh(leve && k[0] === 'l' ? leve : geo, mat, l.length);
    l.forEach(([x, y, z, s, ry = 0, tint, rx = 0, rz = 0], i) => { const [a, b, d] = Array.isArray(s) ? s : [s, s, s]; m.setMatrixAt(i, matriz(x, y, z, a, b, d, ry, rx, rz)); if (tint !== undefined) m.setColorAt(i, c.set(tint)); });
    m.castShadow = sombra && k[0] === 'p'; m.receiveShadow = k[0] === 'p'; m.computeBoundingSphere(); g.add(m); out.push(m);
  }
  return out;
}

/* ---------- relevo, água, nuvens ---------- */
const RAIOS = [0, 26, 40, 50, 58, 64, 70, 76, 82, 89, 96, 104, 112, 121, 130, 140, 150, 161, 172, 184, 196, 209, 222, 236, 250, 265, 280, 296, 312, 330, 350, 372, 396, 424];
function disco(altura, seg = 160) {
  const pos = [], idx = [];
  RAIOS.forEach((r, i) => { for (let j = 0; j < seg; j++) { const a = (j + (i % 2) * 0.5) / seg * 6.2832, x = Math.sin(a) * r, z = Math.cos(a) * r; pos.push(x, altura(x, z, r), z); } });
  for (let i = 0; i < RAIOS.length - 1; i++) for (let j = 0; j < seg; j++) { const k = (j + 1) % seg, a = i * seg + j, b = i * seg + k, c = a + seg, d = b + seg; if (i % 2) idx.push(a, c, d, a, d, b); else idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** altura(x, z, r) e pintura(x, y, z, inclinação) */
export function relevo(g, altura, pintura, { grao = 0.3, escala = 0.045, facetas = false } = {}) {
  const geo = cor(disco(altura), (x, y, z, nx, ny) => pintura(x, y, z, ny)), m = fosco({ flatShading: facetas });
  if (!ajuste.leve) m.onBeforeCompile = sh => {
    sh.uniforms.gr = { value: ruido() };
    sh.vertexShader = 'varying vec3 vW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
    sh.fragmentShader = 'varying vec3 vW; uniform sampler2D gr;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float g1 = texture2D(gr, vW.xz * ${escala.toFixed(4)}).r, g2 = texture2D(gr, vW.xz * ${(escala * 0.23).toFixed(4)} + vW.y * 0.01).g, g3 = texture2D(gr, vW.xz * ${(escala * 5).toFixed(4)}).r;
      diffuseColor.rgb *= 1.0 + ((g1 - 0.5) * 1.1 + (g2 - 0.5) * 1.5 + (g3 - 0.5) * 0.7) * ${grao.toFixed(3)};`);
  };
  m.customProgramCacheKey = () => 'relevo' + (ajuste.leve ? '' : grao + '/' + escala);
  const o = new THREE.Mesh(geo, m); o.receiveShadow = true; g.add(o); return o;
}
/** água com ondas, reflexo do céu e espuma na margem. fundo(x, z) = profundidade em metros */
export function agua(g, l, { y = -1.2, raso, fundo: deep, prof = () => 9, espuma = 0.6 }) {
  const geo = disco(() => 0, 96), p = geo.attributes.position, d = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) d[i] = prof(p.getX(i), p.getZ(i), Math.hypot(p.getX(i), p.getZ(i)));
  geo.setAttribute('prof', new THREE.BufferAttribute(d, 1));
  const sun = new THREE.Vector3(...l.dir).normalize(), sc = C(l.sol);
  const m = new THREE.ShaderMaterial({
    uniforms: { gr: { value: ruido() }, tempo, raso: { value: C(raso) }, deep: { value: C(deep) }, top: { value: C(l.top) }, hor: { value: C(l.horizon) }, sun: { value: sun }, sunC: { value: sc }, luz: { value: (l.forca ?? 3) / 3 }, fogN: { value: l.fog[0] }, fogF: { value: l.fog[1] }, fogC: { value: C(l.nevoa ?? l.horizon) }, esp: { value: espuma } },
    vertexShader: `attribute float prof; varying vec3 vW; varying float vP, vZ; void main() { vP = prof; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 v = viewMatrix * w; vZ = -v.z; gl_Position = projectionMatrix * v; }`,
    fragmentShader: /* glsl */`
      uniform sampler2D gr; uniform float tempo, luz, fogN, fogF, esp; uniform vec3 raso, deep, top, hor, sun, sunC, fogC; varying vec3 vW; varying float vP, vZ;
      float H(vec2 p) { return texture2D(gr, p * 0.021 + vec2(tempo * 0.010, tempo * 0.006)).r + texture2D(gr, p * 0.034 - vec2(tempo * 0.009, -tempo * 0.012)).g * 0.8 + texture2D(gr, p * 0.11 + vec2(-tempo * 0.02, tempo * 0.016)).r * 0.28; }
      void main() {
        vec2 p = vW.xz; float e = 0.45, h = H(p), hx = H(p + vec2(e, 0.0)), hz = H(p + vec2(0.0, e));
        vec3 V = normalize(cameraPosition - vW); float dist = length(cameraPosition - vW), calm = 1.0 / (1.0 + dist * 0.009);
        vec3 n = normalize(vec3((h - hx) * 2.3 * calm, 1.0, (h - hz) * 2.3 * calm)), r = reflect(-V, n); r.y = abs(r.y);
        float f = 0.03 + 0.72 * pow(1.0 - clamp(dot(n, V), 0.0, 1.0), 4.0);
        vec3 water = mix(raso, deep, smoothstep(0.0, 7.0, vP)); water *= luz * (0.72 + 0.4 * smoothstep(0.7, 1.35, h));
        vec3 c = mix(water, mix(hor, top, 1.0 - pow(max(1.0 - r.y, 0.0), 2.6)), f);
        c += sunC * luz * (pow(max(dot(r, sun), 0.0), 260.0) * 5.0 + pow(max(dot(r, sun), 0.0), 24.0) * 0.12);
        float crest = smoothstep(1.40, 1.58, h + texture2D(gr, p * 0.09).g * 0.3) * 0.3, shore = smoothstep(1.5 + 0.8 * sin(tempo * 0.8 + h * 5.0), 0.0, vP) * smoothstep(0.75, 1.1, h + 0.25);
        c = mix(c, vec3(0.95) * luz, clamp(crest + shore, 0.0, 1.0) * esp);
        c = mix(c, fogC, smoothstep(fogN, fogF, vZ));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const o = new THREE.Mesh(geo, m); o.position.y = y; g.add(o); return o;
}
/** nuvens com volume, claras em cima e com a cor do céu embaixo */
export function nuvens(g, l, { n = 20, luz = 0xffffff, sombra, alto = [48, 105], longe = [190, 330], tam = [13, 26] } = {}) {
  const sun = new THREE.Vector3(...l.dir).normalize();
  const m = new THREE.ShaderMaterial({
    uniforms: { a: { value: C(luz) }, b: { value: C(sombra ?? l.top).lerp(C(luz), 0.62) }, hor: { value: C(l.horizon) }, sun: { value: sun }, sc: { value: C(l.sol) } },
    vertexShader: `varying vec3 vN, vV; varying float vY; void main() { vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vN = normalize(mat3(instanceMatrix) * normal); vV = normalize(cameraPosition - w.xyz); vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 a, b, hor, sun, sc; varying vec3 vN, vV; varying float vY; void main() {
      vec3 n = normalize(vN); float d = dot(n, sun) * 0.5 + 0.5, k = smoothstep(0.12, 0.85, d * 0.6 + (n.y * 0.5 + 0.5) * 0.4), rim = pow(1.0 - min(abs(dot(n, vV)), 1.0), 2.5);
      vec3 c = mix(b, a * 1.12, k) + sc * rim * d * 0.18; c = mix(hor, c, smoothstep(0.0, 70.0, vY) * 0.75 + 0.1);
      gl_FragColor = vec4(mix(c, hor, rim * 0.25), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  });
  const out = [];
  for (let k = 0; k < 3; k++) {
    const bl = []; for (let i = 0; i < 9; i++) { const x = (i - 4) * 0.42 + rnd(-0.1, 0.1), e = 1 - (x / 2.2) ** 2, r = (0.34 + rnd(0, 0.3)) * (0.5 + e * 0.6); bl.push(em(pelota(ajuste.leve ? 1 : 2, 0.16, 1.3, i + k * 9), x, r * 0.45 + rnd(0, 0.24) * e, rnd(-0.32, 0.32), r)); }
    const geo = juntar(bl), p = geo.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, p.getY(i) * 0.22); geo.computeVertexNormals();
    const list = []; for (let i = k; i < n; i += 3) { const a = i / n * 6.283 + rnd(-0.15, 0.15), r = rnd(...longe), s = rnd(...tam); list.push([Math.sin(a) * r, rnd(...alto), Math.cos(a) * r, [s * 1.25, s, s], a + rnd(-0.4, 0.4)]); }
    out.push(...muitos(g, geo, m, list, { sombra: false, setores: 2 }));
  }
  for (const o of out) { o.frustumCulled = false; o.receiveShadow = false; }
  return dt => { for (const o of out) o.rotation.y += dt * 0.0016; };
}
/** pontos sorteados fora da arena e da arquibancada. livre(x, z) pode recusar */
export function lugares(n, { min = 60, max = 160, livre = () => true, junto = 0 } = {}) {
  const out = []; let cx = 0, cz = 0;
  for (let t = 0; out.length < n && t < n * 40; t++) {
    let x, z;
    if (junto && t % junto) { x = cx + rnd(-9, 9); z = cz + rnd(-9, 9); } else { const a = rnd(0, 6.2832), r = min + (max - min) * Math.sqrt(rnd()); x = cx = Math.sin(a) * r; z = cz = Math.cos(a) * r; }
    if ((Math.abs(x) > 54 || Math.abs(z) > 47) && livre(x, z)) out.push([x, z]);
  }
  return out;
}
