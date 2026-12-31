// Pilotos da loja do Roblox: 32 cabeças esculpidas, no mesmo formato das do jogo ([emoji, nome, construtor]) mais o preço.
// Tudo precisa caber na cúpula: esfera de raio 0.78 em volta de (0, 0.73, 0).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { sculpt, E, C } from '../../src/sculpt.js';
import { add, glow, paintMat, soft, metal, glassMat, orb, tube, eye, sculpted, goggles, HY } from '../../src/skins.js';

const liso = (r = 0.3) => paintMat(0xffffff, { vertexColors: true, roughness: r, metalness: 0 });
const par = f => { f(-1); f(1); };
const olhos = (g, x, y, z, r, cor, t) => par(s => eye(g, s * x, y, z, r, cor, t));
const boca = (g, w, y, z, cor, r = 0.011, cai = 0.035) => tube(g, [[-w, y, z - w * 0.35], [0, y - cai, z], [w, y, z - w * 0.35]], r, soft(cor));
const focinho = (g, y, z, cor = 0x17171c, r = 0.055) => orb(g, paintMat(cor), 0, y, z, r, r * 0.72, r * 0.66);
const sorriso = (g, y, z, cor, w = 0.08) => par(s => tube(g, [[0, y, z], [s * w * 0.4, y - 0.05, z - 0.012], [s * w, y - 0.03, z - 0.035]], 0.0105, soft(cor)));
const cone = (r, h, n = 14) => new THREE.ConeGeometry(r, h, n), cil = (a, b, h, n = 24) => new THREE.CylinderGeometry(a, b, h, n);
/** chapéu de torno: pontos [raio, altura] */
const torno = (g, pts, mat, x = 0, y = 0, z = 0, rx = 0, rz = 0, n = 36) => add(g, casca(new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), n)), mat, x, y, z, rx, 0, rz);
/** a cabine junta as peças num material de um lado só: aqui a casca ganha o lado de dentro de verdade */
const casca = g => { const p = g.attributes.position, n = g.attributes.normal, k = p.count, pos = [...p.array, ...p.array], nor = [...n.array, ...Array.from(n.array, v => -v)], id = [...g.index.array], q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); q.setIndex([...id, ...id.flatMap((_, i) => (i % 3 ? [] : [id[i] + k, id[i + 2] + k, id[i + 1] + k]))]); return q; };
const recorte = (g, pts, mat, x, y, z, esp = 0.02, rx = 0, ry = 0, rz = 0) => { const s = new THREE.Shape(); pts.forEach(([a, b], i) => i ? s.lineTo(a, b) : s.moveTo(a, b)); return add(g, new THREE.ExtrudeGeometry(s, { depth: esp, bevelEnabled: false }), mat, x, y, z, rx, ry, rz); };

export const PILOTOS = [
  ['🦊', 'Raposa', g => {
    const o = 0xe06a26, b = 0xfff1e0, k = 0x2a1c18;
    sculpted(g, 'raposa', () => sculpt([E([0, HY + 0.03, -0.02], [0.35, 0.31, 0.32], o), E([-0.2, HY - 0.08, 0.1], [0.18, 0.15, 0.17], b, 0.08), E([0.2, HY - 0.08, 0.1], [0.18, 0.15, 0.17], b, 0.08), C([0, HY - 0.05, 0.2], [0, HY - 0.09, 0.44], 0.14, 0.045, o, 0.09), C([-0.21, HY + 0.2, -0.03], [-0.3, HY + 0.53, -0.04], 0.13, 0.015, o, 0.05), C([0.21, HY + 0.2, -0.03], [0.3, HY + 0.53, -0.04], 0.13, 0.015, o, 0.05)], { paint: [E([0, HY - 0.17, 0.32], [0.13, 0.08, 0.2], b), C([-0.23, HY + 0.24, 0.07], [-0.285, HY + 0.42, 0.03], 0.06, 0.014, b), C([0.23, HY + 0.24, 0.07], [0.285, HY + 0.42, 0.03], 0.06, 0.014, b), E([-0.31, HY + 0.54, -0.04], [0.09, 0.09, 0.1], k), E([0.31, HY + 0.54, -0.04], [0.09, 0.09, 0.1], k)] }));
    olhos(g, 0.145, HY + 0.05, 0.255, 0.07, 0xb06a14); focinho(g, HY - 0.075, 0.475, k, 0.05); sorriso(g, HY - 0.12, 0.44, k, 0.09);
  }, 100],
  ['🐰', 'Coelho', g => {
    const w = 0xeee9e4, r = 0xf2a9b6;
    sculpted(g, 'coelho', () => sculpt([E([0, HY - 0.02, 0], [0.33, 0.31, 0.31], w), E([-0.09, HY - 0.12, 0.25], [0.12, 0.09, 0.1], w, 0.05), E([0.09, HY - 0.12, 0.25], [0.12, 0.09, 0.1], w, 0.05), C([-0.12, HY + 0.24, -0.04], [-0.17, HY + 0.7, -0.1], 0.085, 0.07, w, 0.05), C([0.12, HY + 0.24, -0.04], [0.17, HY + 0.52, 0.0], 0.085, 0.08, w, 0.05), C([0.17, HY + 0.52, 0], [0.3, HY + 0.46, 0.12], 0.08, 0.05, w, 0.04)], { paint: [C([-0.125, HY + 0.3, 0.05], [-0.17, HY + 0.68, -0.02], 0.042, 0.035, r), C([0.125, HY + 0.3, 0.05], [0.165, HY + 0.47, 0.08], 0.042, 0.03, r), E([-0.23, HY - 0.08, 0.22], 0.055, r), E([0.23, HY - 0.08, 0.22], 0.055, r)] }));
    olhos(g, 0.13, HY + 0.06, 0.26, 0.078, 0x7a3b46); focinho(g, HY - 0.055, 0.345, 0xd97a8c, 0.036); sorriso(g, HY - 0.085, 0.345, 0x8f5560, 0.075);
    for (const x of [-0.026, 0.026]) add(g, new RoundedBoxGeometry(0.046, 0.075, 0.02, 2, 0.008), paintMat(0xffffff), x, HY - 0.2, 0.315); goggles(g, HY + 0.235, 0.225);
  }, 100],
  ['🐻', 'Urso', g => {
    const f = 0x8a5a36, c = 0xd9b58a;
    sculpted(g, 'urso', () => sculpt([E([0, HY + 0.03, 0], [0.38, 0.35, 0.33], f), E([0, HY - 0.1, 0.24], [0.16, 0.12, 0.14], c, 0.07), E([-0.28, HY + 0.31, -0.03], [0.13, 0.13, 0.08], f, 0.04), E([0.28, HY + 0.31, -0.03], [0.13, 0.13, 0.08], f, 0.04)], { paint: [E([-0.28, HY + 0.31, 0.06], [0.075, 0.075, 0.06], c), E([0.28, HY + 0.31, 0.06], [0.075, 0.075, 0.06], c)] }));
    olhos(g, 0.135, HY + 0.07, 0.29, 0.064, 0x2a1810); focinho(g, HY - 0.04, 0.375, 0x1b1210, 0.062); sorriso(g, HY - 0.085, 0.375, 0x3a2416); goggles(g, HY + 0.29, 0.22);
  }, 100],
  ['🐷', 'Porco', g => {
    const p = 0xefa3ac, d = 0xd9808c;
    sculpted(g, 'porco', () => sculpt([E([0, HY + 0.01, 0], [0.38, 0.35, 0.34], p), C([0, HY - 0.06, 0.25], [0, HY - 0.06, 0.4], 0.14, 0.135, d, 0.05), C([-0.23, HY + 0.24, 0.02], [-0.31, HY + 0.4, 0.12], 0.11, 0.025, p, 0.05), C([0.23, HY + 0.24, 0.02], [0.31, HY + 0.4, 0.12], 0.11, 0.025, p, 0.05)], { paint: [E([-0.26, HY - 0.09, 0.25], 0.06, 0xf6bcc2), E([0.26, HY - 0.09, 0.25], 0.06, 0xf6bcc2)], cuts: [E([-0.05, HY - 0.055, 0.55], [0.026, 0.042, 0.06], 0x7d3a45, 0.01), E([0.05, HY - 0.055, 0.55], [0.026, 0.042, 0.06], 0x7d3a45, 0.01)] }));
    olhos(g, 0.15, HY + 0.1, 0.28, 0.07, 0x3a2a30); boca(g, 0.1, HY - 0.23, 0.31, 0x8f4652);
  }, 100],
  ['🐮', 'Vaquinha', g => {
    const w = 0xf0ece4, k = 0x2a2624, r = 0xe9a9a4, ch = 0xe8dcc0;
    sculpted(g, 'vaca', () => sculpt([E([0, HY + 0.05, -0.02], [0.33, 0.33, 0.31], w), E([0, HY - 0.13, 0.19], [0.25, 0.15, 0.18], r, 0.07), C([-0.3, HY + 0.17, -0.02], [-0.5, HY + 0.12, 0.02], 0.07, 0.075, k, 0.04), C([0.3, HY + 0.17, -0.02], [0.5, HY + 0.12, 0.02], 0.07, 0.075, w, 0.04), C([-0.17, HY + 0.32, -0.02], [-0.25, HY + 0.5, 0], 0.055, 0.02, ch, 0.02), C([0.17, HY + 0.32, -0.02], [0.25, HY + 0.5, 0], 0.055, 0.02, ch, 0.02)], { paint: [E([-0.17, HY + 0.12, 0.22], [0.14, 0.17, 0.16], k), E([0.2, HY + 0.28, -0.1], [0.17, 0.13, 0.2], k)], cuts: [E([-0.09, HY - 0.09, 0.4], [0.03, 0.022, 0.05], 0x8d4a48, 0.01), E([0.09, HY - 0.09, 0.4], [0.03, 0.022, 0.05], 0x8d4a48, 0.01)] }));
    olhos(g, 0.135, HY + 0.1, 0.255, 0.072, 0x3a2416); boca(g, 0.11, HY - 0.185, 0.365, 0x8d4a48);
    torno(g, [[0.001, 0.075], [0.045, 0.07], [0.055, 0.03], [0.075, 0], [0.07, -0.004], [0.001, -0.004]], metal(0xd8ad52), 0, HY - 0.36, 0.23); orb(g, metal(0x9a7a34), 0, HY - 0.375, 0.23, 0.022);
  }, 100],
  ['🐵', 'Macaco', g => {
    const f = 0x6e4a30, c = 0xe3b98f;
    sculpted(g, 'macaco', () => sculpt([E([0, HY + 0.05, -0.03], [0.35, 0.34, 0.33], f), E([-0.1, HY + 0.07, 0.2], [0.14, 0.13, 0.12], c, 0.05), E([0.1, HY + 0.07, 0.2], [0.14, 0.13, 0.12], c, 0.05), E([0, HY - 0.12, 0.2], [0.21, 0.14, 0.16], c, 0.05), E([-0.38, HY + 0.04, -0.02], [0.1, 0.12, 0.05], f, 0.03), E([0.38, HY + 0.04, -0.02], [0.1, 0.12, 0.05], f, 0.03), C([0, HY + 0.34, 0], [0.05, HY + 0.47, 0.04], 0.07, 0.015, f, 0.05)], { paint: [E([-0.385, HY + 0.04, 0.05], [0.06, 0.075, 0.05], c), E([0.385, HY + 0.04, 0.05], [0.06, 0.075, 0.05], c)] }));
    olhos(g, 0.105, HY + 0.08, 0.29, 0.062, 0x4a2c16, 0.12); for (const s of [-1, 1]) orb(g, soft(0x6b3f28), s * 0.028, HY - 0.055, 0.352, 0.013); boca(g, 0.13, HY - 0.13, 0.365, 0x7a4630, 0.012, 0.05);
  }, 100],
  ['🐊', 'Jacaré', g => {
    const v = 0x4f8a45, c = 0xcfdca0;
    sculpted(g, 'jacare', () => sculpt([E([0, HY + 0.04, -0.1], [0.32, 0.29, 0.27], v), C([0, HY - 0.02, 0.08], [0, HY - 0.05, 0.5], 0.2, 0.135, v, 0.1), C([0, HY - 0.15, 0.05], [0, HY - 0.17, 0.46], 0.17, 0.11, c, 0.02), E([-0.15, HY + 0.23, 0.06], 0.115, v, 0.06), E([0.15, HY + 0.23, 0.06], 0.115, v, 0.06), E([-0.06, HY + 0.07, 0.52], 0.045, v, 0.03), E([0.06, HY + 0.07, 0.52], 0.045, v, 0.03), ...[[-0.12, 0.3], [-0.24, 0.24], [-0.33, 0.12]].flatMap(([z, y]) => [-0.09, 0.09].map(x => C([x, HY + y - 0.04, z], [x * 1.2, HY + y + 0.08, z - 0.05], 0.05, 0.01, 0x3a6a34, 0.02)))], { paint: [E([0.14, HY + 0.02, -0.2], 0.07, 0x3a6a34)] }));
    olhos(g, 0.15, HY + 0.26, 0.135, 0.078, 0xc9a21a, 0.15); const d = paintMat(0xffffff), t = cone(0.02, 0.055, 8); par(s => { for (let i = 0; i < 5; i++) add(g, t, d, s * (0.185 - i * 0.012), HY - 0.1, 0.2 + i * 0.075, Math.PI); });
  }, 150],
  ['🐔', 'Galo', g => {
    const w = 0xf2ede2, r = 0xb93a34, y = 0xe0a030;
    sculpted(g, 'galo', () => sculpt([E([0, HY + 0.02, -0.03], [0.29, 0.34, 0.29], w), E([0, HY - 0.22, -0.02], [0.33, 0.16, 0.31], w, 0.1), ...[[0.34, 0.12, 0.09], [0.43, 0, 0.11], [0.4, -0.14, 0.1], [0.3, -0.25, 0.08]].map(([h, z, k]) => E([0, HY + h, z], [0.04, k, k * 0.85], r, 0.03)), E([-0.05, HY - 0.23, 0.27], [0.045, 0.085, 0.04], r, 0.015), E([0.05, HY - 0.23, 0.27], [0.045, 0.085, 0.04], r, 0.015)]));
    sculpted(g, 'galo2', () => sculpt([C([0, HY - 0.03, 0.24], [0, HY - 0.07, 0.43], 0.085, 0.015, y), C([0, HY - 0.09, 0.24], [0, HY - 0.105, 0.36], 0.055, 0.015, 0xc47f1c, 0.01)], { cell: 0.014 })); olhos(g, 0.13, HY + 0.08, 0.215, 0.07, 0x7a3a10, 0.4);
  }, 100],
  ['🦉', 'Coruja', g => {
    const b = 0x7d5a3c, c = 0xdcc19a;
    sculpted(g, 'coruja', () => sculpt([E([0, HY, -0.02], [0.37, 0.36, 0.32], b), E([-0.14, HY + 0.06, 0.2], [0.17, 0.17, 0.12], c, 0.03), E([0.14, HY + 0.06, 0.2], [0.17, 0.17, 0.12], c, 0.03), C([-0.21, HY + 0.24, 0], [-0.32, HY + 0.5, 0.02], 0.1, 0.012, b, 0.05), C([0.21, HY + 0.24, 0], [0.32, HY + 0.5, 0.02], 0.1, 0.012, b, 0.05)], { paint: [E([0, HY - 0.25, 0.25], [0.2, 0.12, 0.2], c), ...[-0.1, 0, 0.1].map(x => E([x, HY - 0.24, 0.32], [0.026, 0.035, 0.1], b))] }));
    olhos(g, 0.14, HY + 0.07, 0.275, 0.115, 0xd99a1c, 0.12); sculpted(g, 'corujabico', () => sculpt([C([0, HY - 0.01, 0.31], [0, HY - 0.12, 0.355], 0.05, 0.012, 0xd9952a)], { cell: 0.014 }));
    par(s => tube(g, [[s * 0.04, HY + 0.16, 0.33], [s * 0.17, HY + 0.25, 0.28], [s * 0.3, HY + 0.36, 0.13]], 0.02, soft(0x523722)));
  }, 150],
  ['🐦', 'Tucano', g => {
    const k = 0x1f232b;
    sculpted(g, 'tucano', () => sculpt([E([0, HY + 0.04, -0.12], [0.29, 0.32, 0.28], k)], { paint: [E([0, HY - 0.13, 0.12], [0.22, 0.2, 0.2], 0xf3ead2), E([-0.14, HY + 0.1, 0.12], [0.11, 0.11, 0.12], 0x3f8fae), E([0.14, HY + 0.1, 0.12], [0.11, 0.11, 0.12], 0x3f8fae)] }));
    sculpted(g, 'tucanobico', () => sculpt([C([0, HY + 0.03, 0.1], [0, HY + 0.05, 0.42], 0.13, 0.115, 0xdf8a24, 0.08), C([0, HY + 0.05, 0.42], [0, HY - 0.1, 0.58], 0.11, 0.035, 0xdf8a24, 0.08), C([0, HY - 0.075, 0.12], [0, HY - 0.09, 0.42], 0.085, 0.05, 0xc96a1c, 0.012)], { paint: [E([0, HY - 0.1, 0.62], [0.09, 0.09, 0.1], 0x23252c), E([0, HY + 0.17, 0.35], [0.04, 0.05, 0.25], 0xe8c04a)], cell: 0.02 }));
    olhos(g, 0.155, HY + 0.12, 0.115, 0.07, 0x1a2a3a, 0.6);
  }, 150],
  ['🦁', 'Leão', g => {
    const f = 0xd9a24a, j = 0x8f5324, c = 0xf4e0bb;
    sculpted(g, 'juba', () => sculpt([...Array.from({ length: 13 }, (_, i) => { const a = i / 13 * 6.283; return E([Math.sin(a) * 0.35, HY + 0.02 + Math.cos(a) * 0.33, -0.06 - (i % 2) * 0.04], [0.15, 0.15, 0.13], i % 2 ? j : 0xa3622c, 0.05); }), E([0, HY, -0.16], [0.34, 0.34, 0.24], j, 0.08)]));
    sculpted(g, 'leao', () => sculpt([E([0, HY + 0.01, 0.06], [0.28, 0.27, 0.26], f), E([-0.065, HY - 0.1, 0.29], [0.1, 0.08, 0.08], c, 0.03), E([0.065, HY - 0.1, 0.29], [0.1, 0.08, 0.08], c, 0.03), C([0, HY + 0.06, 0.27], [0, HY - 0.03, 0.34], 0.05, 0.05, f, 0.05), E([-0.23, HY + 0.27, 0.02], [0.08, 0.08, 0.05], f, 0.03), E([0.23, HY + 0.27, 0.02], [0.08, 0.08, 0.05], f, 0.03)]));
    olhos(g, 0.12, HY + 0.07, 0.27, 0.062, 0x9a6414); focinho(g, HY - 0.045, 0.385, 0x4a2618, 0.048); sorriso(g, HY - 0.075, 0.385, 0x6b3a1c);
  }, 200],
  ['🐘', 'Elefante', g => {
    const c = 0x8c97a6, r = 0xd9a9ae;
    sculpted(g, 'elefante', () => sculpt([E([0, HY + 0.06, -0.05], [0.31, 0.32, 0.3], c), C([0, HY - 0.02, 0.2], [0, HY - 0.2, 0.36], 0.12, 0.085, c, 0.08), C([0, HY - 0.2, 0.36], [0, HY - 0.24, 0.5], 0.085, 0.07, c, 0.05), C([0, HY - 0.24, 0.5], [0, HY - 0.12, 0.58], 0.07, 0.055, c, 0.04), E([-0.41, HY + 0.05, -0.06], [0.21, 0.25, 0.045], c, 0.04), E([0.41, HY + 0.05, -0.06], [0.21, 0.25, 0.045], c, 0.04)], { paint: [E([-0.43, HY + 0.03, 0.01], [0.14, 0.17, 0.05], r), E([0.43, HY + 0.03, 0.01], [0.14, 0.17, 0.05], r)] }));
    olhos(g, 0.145, HY + 0.1, 0.225, 0.064, 0x33404f, 0.35); par(s => tube(g, [[s * 0.13, HY - 0.13, 0.22], [s * 0.155, HY - 0.2, 0.32], [s * 0.15, HY - 0.17, 0.42]], 0.026, paintMat(0xf3eee0)));
  }, 150],
  ['🦒', 'Girafa', g => {
    const y = 0xe0b45c, b = 0x9a5f2c, c = 0xf4e2bd;
    sculpted(g, 'girafa', () => sculpt([E([0, HY + 0.07, -0.05], [0.26, 0.29, 0.27], y), C([0, HY - 0.03, 0.12], [0, HY - 0.1, 0.36], 0.19, 0.155, c, 0.09), C([0, HY - 0.15, -0.1], [0, HY - 0.42, -0.16], 0.17, 0.19, y, 0.07), C([-0.11, HY + 0.3, -0.03], [-0.13, HY + 0.49, -0.02], 0.035, 0.03, y, 0.03), C([0.11, HY + 0.3, -0.03], [0.13, HY + 0.49, -0.02], 0.035, 0.03, y, 0.03), E([-0.135, HY + 0.52, -0.02], 0.055, b, 0.015), E([0.135, HY + 0.52, -0.02], 0.055, b, 0.015), C([-0.23, HY + 0.18, -0.08], [-0.42, HY + 0.24, -0.06], 0.06, 0.025, y, 0.03), C([0.23, HY + 0.18, -0.08], [0.42, HY + 0.24, -0.06], 0.06, 0.025, y, 0.03)], { paint: [[0.16, 0.22, 0.09], [-0.2, 0.12, -0.05], [0.24, 0.02, -0.12], [0, 0.31, -0.15], [-0.12, -0.28, 0.0], [0.13, -0.33, -0.02], [-0.05, 0.12, -0.32], [0.12, -0.14, -0.28]].map(([x, h, z]) => E([x, HY + h, z], [0.075, 0.065, 0.075], b)), cuts: [E([-0.055, HY - 0.04, 0.52], [0.02, 0.026, 0.04], 0x6d4524, 0.008), E([0.055, HY - 0.04, 0.52], [0.02, 0.026, 0.04], 0x6d4524, 0.008)] }));
    olhos(g, 0.17, HY + 0.12, 0.155, 0.07, 0x3a2414, 0.45); boca(g, 0.1, HY - 0.17, 0.49, 0x7d5230);
  }, 150],
  ['🐝', 'Abelha', g => {
    const y = 0xe3b238, k = 0x2a231c;
    sculpted(g, 'abelha', () => sculpt([E([0, HY + 0.01, 0], [0.35, 0.34, 0.33], y)], { paint: [E([0, HY + 0.02, -0.17], [0.5, 0.5, 0.05], k), E([0, HY + 0.02, -0.32], [0.5, 0.5, 0.04], k), E([-0.23, HY - 0.08, 0.24], 0.055, 0xe79a5c), E([0.23, HY - 0.08, 0.24], 0.055, 0xe79a5c)] }));
    olhos(g, 0.135, HY + 0.07, 0.275, 0.095, 0x2a1a10); boca(g, 0.075, HY - 0.1, 0.335, 0x4a3418); const asa = glassMat(0xdff2ff, 0.55, { side: THREE.DoubleSide }); par(s => { tube(g, [[s * 0.1, HY + 0.31, 0.06], [s * 0.15, HY + 0.45, 0.08], [s * 0.2, HY + 0.53, 0.13]], 0.016, soft(k)); orb(g, soft(k), s * 0.205, HY + 0.545, 0.14, 0.042); const o = orb(g, asa, s * 0.32, HY + 0.26, -0.28, 0.2, 0.12, 0.015); o.rotation.set(0, s * 0.4, s * 0.6); });
  }, 150],
  ['🦫', 'Capivara', g => {
    const f = 0x9b6b42, e = 0x6d482c;
    sculpted(g, 'capivara', () => sculpt([E([0, HY + 0.05, -0.08], [0.29, 0.29, 0.3], f), C([0, HY - 0.01, 0.12], [0, HY - 0.05, 0.36], 0.22, 0.19, f, 0.08), E([-0.22, HY + 0.29, -0.14], [0.065, 0.075, 0.05], e, 0.03), E([0.22, HY + 0.29, -0.14], [0.065, 0.075, 0.05], e, 0.03)], { paint: [E([0, HY + 0.01, 0.56], [0.15, 0.13, 0.08], e)], cuts: [E([-0.06, HY + 0.05, 0.565], [0.022, 0.018, 0.04], 0x2a1a10, 0.008), E([0.06, HY + 0.05, 0.565], [0.022, 0.018, 0.04], 0x2a1a10, 0.008)] }));
    par(s => { eye(g, s * 0.2, HY + 0.14, 0.16, 0.058, 0x2a1810, 0.9); tube(g, [[s * 0.15, HY + 0.205, 0.2], [s * 0.225, HY + 0.195, 0.14]], 0.018, soft(e)); }); tube(g, [[-0.09, HY - 0.12, 0.525], [0, HY - 0.105, 0.55], [0.09, HY - 0.12, 0.525]], 0.01, soft(0x4a2f1c));
    orb(g, paintMat(0xe08a2a, { roughness: 0.5 }), 0, HY + 0.42, -0.06, 0.105, 0.095, 0.105); orb(g, paintMat(0x4d8a3a), 0.03, HY + 0.525, -0.06, 0.055, 0.012, 0.03); // laranja na cabeça
  }, 250],
  ['🦎', 'Axolote', g => {
    const p = 0xf0b3bf, d = 0xc9506b;
    sculpted(g, 'axolote', () => sculpt([E([0, HY - 0.02, 0.02], [0.41, 0.29, 0.33], p), E([0, HY + 0.12, -0.03], [0.3, 0.2, 0.26], p, 0.1), ...[-1, 1].flatMap(s => [[0.16, 0.56, 0.3], [0.03, 0.6, 0.06], [-0.1, 0.55, -0.16]].flatMap(([a, x, h]) => [C([s * 0.33, HY + a, -0.08], [s * x, HY + h, -0.18], 0.045, 0.025, p, 0.03), ...[0.45, 0.72, 1].map(t => E([s * (0.33 + (x - 0.33) * t), HY + a + (h - a) * t + 0.035, -0.08 - 0.1 * t], [0.032, 0.055, 0.03], d, 0.02))]))], { paint: [E([-0.27, HY - 0.08, 0.26], 0.055, 0xe78a9c), E([0.27, HY - 0.08, 0.26], 0.055, 0xe78a9c)] }));
    par(s => { const e = new THREE.Group(); e.position.set(s * 0.23, HY + 0.07, 0.26); e.rotation.y = s * 0.5; g.add(e); e.userData.blink = true; orb(e, paintMat(0x14121a, { roughness: 0.1 }), 0, 0, 0, 0.062, 0.068, 0.045); orb(e, glow(0xffffff), 0.015, 0.024, 0.042, 0.016); }); boca(g, 0.15, HY - 0.05, 0.352, 0x9a4458, 0.012, 0.045);
  }, 250],
  ['⛄', 'Boneco de neve', g => {
    const w = 0xf2f5f8, k = paintMat(0x1f2228);
    sculpted(g, 'neve', () => sculpt([E([0, HY - 0.02, 0], [0.35, 0.33, 0.33], w)])); olhos(g, 0.12, HY + 0.07, 0.275, 0.05, 0x101318); sculpted(g, 'cenoura', () => sculpt([C([0, HY - 0.02, 0.3], [0.02, HY - 0.04, 0.6], 0.055, 0.012, 0xdc7a28)], { cell: 0.014 }));
    for (let i = -2; i <= 2; i++) orb(g, k, i * 0.065, HY - 0.17 + i * i * 0.014, 0.295 - i * i * 0.006, 0.02);
    const feltro = soft(0x22252d, { roughness: 0.8 }); torno(g, [[0.001, 0.36], [0.22, 0.36], [0.235, 0.34], [0.21, 0.02], [0.36, 0], [0.365, -0.02], [0.001, -0.02]], feltro, 0, HY + 0.23, -0.02, -0.08); torno(g, [[0.217, 0.09], [0.222, 0.08], [0.215, 0.03]], soft(0xb03a38), 0, HY + 0.23, -0.02, -0.08); add(g, new THREE.TorusGeometry(0.27, 0.075, 10, 30), soft(0xb03a38, { roughness: 0.9 }), 0, HY - 0.29, 0, Math.PI / 2);
  }, 150],
  ['🧟', 'Zumbi', g => {
    const v = 0x86a06c, k = 0x2f3a28;
    sculpted(g, 'zumbi', () => sculpt([E([0, HY + 0.02, 0], [0.33, 0.35, 0.32], v), E([0, HY - 0.18, 0.05], [0.25, 0.14, 0.25], v, 0.08), E([-0.34, HY - 0.02, 0], [0.05, 0.08, 0.06], v, 0.03), E([0.34, HY - 0.02, 0], [0.05, 0.08, 0.06], v, 0.03), ...[[-0.2, 0.3, 0.06], [-0.07, 0.35, 0.1], [0.08, 0.35, 0.08], [0.2, 0.29, 0.02], [0, 0.32, -0.15], [-0.2, 0.22, -0.2], [0.2, 0.22, -0.2]].map(([x, y, z]) => E([x, HY + y, z], [0.12, 0.08, 0.13], k, 0.04))], { paint: [E([-0.125, HY + 0.06, 0.3], [0.11, 0.1, 0.09], 0x5f7350), E([0.125, HY + 0.06, 0.3], [0.11, 0.1, 0.09], 0x5f7350), E([0.2, HY - 0.12, 0.24], [0.06, 0.05, 0.08], 0xa8544a)], cuts: [E([0, HY - 0.16, 0.32], [0.12, 0.045, 0.1], 0x3a1c1c, 0.015)] }));
    eye(g, -0.125, HY + 0.07, 0.275, 0.085, 0xb33a2c); eye(g, 0.125, HY + 0.05, 0.285, 0.06, 0xb33a2c); for (const [x, h] of [[-0.06, -0.135], [0.02, -0.135], [0.06, -0.185]]) add(g, new RoundedBoxGeometry(0.036, 0.042, 0.02, 2, 0.007), paintMat(0xd9d3a8), x, HY + h, 0.31);
    tube(g, [[-0.24, HY + 0.23, 0.19], [-0.13, HY + 0.2, 0.275]], 0.009, soft(0x4a2620)); for (let i = 0; i < 3; i++) tube(g, [[-0.22 + i * 0.035, HY + 0.255 - i * 0.012, 0.2 + i * 0.026], [-0.21 + i * 0.035, HY + 0.185 - i * 0.012, 0.215 + i * 0.026]], 0.007, soft(0x4a2620));
  }, 200],
  ['👻', 'Fantasma', g => {
    sculpted(g, 'fantasma', () => sculpt([E([0, HY + 0.12, 0], [0.33, 0.34, 0.31], 0xe9eef6), C([0, HY + 0.05, 0], [0, HY - 0.22, 0], 0.32, 0.34, 0xe9eef6, 0.08), ...Array.from({ length: 7 }, (_, i) => { const a = i / 7 * 6.283; return E([Math.sin(a) * 0.27, HY - 0.33, Math.cos(a) * 0.27], [0.12, 0.11, 0.12], 0xdbe3f0, 0.05); })], { cuts: [E([0, HY - 0.1, 0.37], [0.065, 0.085, 0.12], 0x2a2f45, 0.02)] }), paintMat(0xffffff, { vertexColors: true, roughness: 0.6, emissive: 0x33405c, emissiveIntensity: 0.35 }));
    par(s => { const e = new THREE.Group(); e.position.set(s * 0.12, HY + 0.12, 0.285); e.rotation.y = s * 0.35; g.add(e); e.userData.blink = true; orb(e, paintMat(0x1a1d2e, { roughness: 0.1 }), 0, 0, 0, 0.062, 0.09, 0.03); orb(e, glow(0xffffff), 0.016, 0.034, 0.028, 0.018); orb(g, soft(0xe3a6b8), s * 0.21, HY + 0.0, 0.275, 0.042, 0.026, 0.016); });
  }, 200],
  ['💀', 'Caveira', g => {
    const o = 0xe6dfcb, k = 0x1c1a20;
    sculpted(g, 'caveira', () => sculpt([E([0, HY + 0.09, -0.02], [0.35, 0.34, 0.35], o), E([0, HY - 0.16, 0.13], [0.2, 0.15, 0.18], o, 0.08), E([-0.21, HY - 0.06, 0.18], [0.09, 0.06, 0.09], o, 0.05), E([0.21, HY - 0.06, 0.18], [0.09, 0.06, 0.09], o, 0.05)], { cuts: [E([-0.13, HY + 0.05, 0.34], [0.1, 0.1, 0.14], k, 0.02), E([0.13, HY + 0.05, 0.34], [0.1, 0.1, 0.14], k, 0.02), C([0, HY - 0.05, 0.4], [0, HY - 0.09, 0.4], 0.02, 0.04, k, 0.01)], paint: [E([0, HY - 0.195, 0.33], [0.16, 0.007, 0.1], k), ...[-0.1, -0.05, 0, 0.05, 0.1].map(x => E([x, HY - 0.195, 0.33], [0.007, 0.05, 0.1], k))] }));
    par(s => { orb(g, glow(0xff9a3a), s * 0.13, HY + 0.05, 0.265, 0.034).userData.blink = true; }); tube(g, [[0.1, HY + 0.4, 0.13], [0.15, HY + 0.31, 0.22], [0.11, HY + 0.25, 0.27], [0.17, HY + 0.19, 0.27]], 0.008, soft(0x5a5348));
  }, 200],
  ['🤕', 'Múmia', g => {
    const f = 0xd9cba6, m = soft(0xe4d8b6, { roughness: 0.9 }); sculpted(g, 'mumia', () => sculpt([E([0, HY + 0.03, 0], [0.34, 0.37, 0.33], f)], { paint: [E([0, HY + 0.07, 0.32], [0.26, 0.07, 0.14], 0x2b2620)] }));
    const faixa = (y, inc, rz, r, t = 0.042) => { const o = add(g, new THREE.TorusGeometry(r, t, 6, 34), m, 0, y, 0, Math.PI / 2 + inc, 0, 0); o.rotation.order = 'ZXY'; o.rotation.z = rz; o.scale.set(1, 0.97, 0.75); };
    faixa(HY + 0.31, 0.05, 0.12, 0.21); faixa(HY + 0.235, -0.04, -0.14, 0.275); faixa(HY + 0.19, 0.03, 0.1, 0.305); faixa(HY - 0.055, 0.05, 0.1, 0.325); faixa(HY - 0.12, -0.05, -0.1, 0.312); faixa(HY - 0.2, 0.05, 0.08, 0.275); faixa(HY - 0.27, 0, -0.06, 0.22);
    olhos(g, 0.115, HY + 0.07, 0.268, 0.062, 0x3f8f5a); tube(g, [[0.3, HY - 0.05, 0.08], [0.42, HY - 0.12, 0.1], [0.4, HY - 0.26, 0.14], [0.47, HY - 0.35, 0.12]], 0.028, m);
  }, 200],
  ['🧛', 'Vampiro', g => {
    const p = 0xd9cfd2, k = 0x1b1a22;
    sculpted(g, 'vampiro', () => sculpt([E([0, HY + 0.02, 0], [0.31, 0.35, 0.31], p), E([0, HY - 0.2, 0.06], [0.2, 0.13, 0.21], p, 0.08), E([0, HY + 0.2, -0.07], [0.34, 0.22, 0.3], k, 0.02), C([0, HY + 0.3, 0.17], [0, HY + 0.17, 0.3], 0.08, 0.012, k, 0.03), C([-0.31, HY + 0.05, -0.02], [-0.37, HY + 0.17, -0.07], 0.05, 0.012, p, 0.02), C([0.31, HY + 0.05, -0.02], [0.37, HY + 0.17, -0.07], 0.05, 0.012, p, 0.02)]));
    olhos(g, 0.12, HY + 0.04, 0.265, 0.066, 0xa8242a); par(s => { tube(g, [[s * 0.05, HY + 0.115, 0.305], [s * 0.19, HY + 0.155, 0.25]], 0.014, soft(k)); add(g, cone(0.016, 0.065, 8), paintMat(0xffffff), s * 0.055, HY - 0.17, 0.283, Math.PI); }); boca(g, 0.1, HY - 0.13, 0.293, 0x7a1f2a, 0.012, 0.012); orb(g, paintMat(p), 0, HY - 0.03, 0.325, 0.03, 0.045, 0.03);
    const gola = (cor, k, z) => add(g, casca(new THREE.CylinderGeometry(0.47 * k, 0.28 * k, 0.36, 30, 1, true, Math.PI * 0.42, Math.PI * 1.16)), soft(cor), 0, HY - 0.2, z); gola(k, 1, -0.04); gola(0x8f1f2b, 0.965, -0.035);
  }, 250],
  ['🥷', 'Ninja', g => {
    const k = 0x252a36, pele = 0xe3b48c, faixa = 0xa83232;
    sculpted(g, 'ninja', () => sculpt([E([0, HY + 0.03, 0], [0.35, 0.36, 0.34], k)], { paint: [E([0, HY + 0.05, 0.32], [0.25, 0.075, 0.14], pele)] })); olhos(g, 0.12, HY + 0.045, 0.285, 0.062, 0x3a2414); par(s => tube(g, [[s * 0.05, HY + 0.095, 0.335], [s * 0.19, HY + 0.135, 0.28]], 0.013, soft(0x1a1410)));
    const v = soft(faixa, { roughness: 0.8 }), t = add(g, new THREE.TorusGeometry(0.325, 0.04, 8, 40), v, 0, HY + 0.18, 0, Math.PI / 2 - 0.05); t.scale.z = 1.35; add(g, new RoundedBoxGeometry(0.2, 0.085, 0.03, 3, 0.012), metal(0xb8c0cc), 0, HY + 0.185, 0.355, -0.15); orb(g, v, 0.03, HY + 0.17, -0.36, 0.06, 0.055, 0.045); tube(g, [[0.05, HY + 0.17, -0.38], [0.2, HY + 0.12, -0.5], [0.33, HY + 0.2, -0.52]], 0.026, v); tube(g, [[0.03, HY + 0.15, -0.38], [0.14, HY + 0.02, -0.5], [0.27, HY + 0.0, -0.54]], 0.026, v);
  }, 200],
  ['🍍', 'Abacaxi', g => {
    sculpted(g, 'abacaxi', () => sculpt([E([0, HY - 0.03, 0], [0.33, 0.38, 0.32], 0xd69a30), ...Array.from({ length: 46 }, (_, i) => { const y = 1 - (i + 0.5) / 46 * 2, a = i * 2.39996, r = Math.sqrt(1 - y * y), x = Math.sin(a) * r, z = Math.cos(a) * r; return z > 0.62 && y > -0.62 && y < 0.55 ? null : E([x * 0.315, HY - 0.03 + y * 0.365, z * 0.305], 0.05, i % 2 ? 0xb87a20 : 0xe2ac42, 0.02); }).filter(Boolean)]));
    const f = paintMat(0x4c8a48, { side: THREE.DoubleSide }), f2 = paintMat(0x3a6e3c, { side: THREE.DoubleSide }); for (let i = 0; i < 15; i++) { const k = i < 7 ? 0 : i < 12 ? 1 : 2, a = i * 2.4, inc = [0.85, 0.5, 0.15][k], h = [0.26, 0.32, 0.36][k], o = add(g, cone(0.055, h, 6), i % 2 ? f : f2, Math.sin(a) * (0.09 - k * 0.03) + Math.sin(a) * Math.sin(inc) * h * 0.45, HY + 0.33 + Math.cos(inc) * h * 0.42, Math.cos(a) * (0.09 - k * 0.03) + Math.cos(a) * Math.sin(inc) * h * 0.45); o.rotation.order = 'YXZ'; o.rotation.y = a; o.rotation.x = inc; o.scale.z = 0.45; }
    olhos(g, 0.115, HY + 0.05, 0.275, 0.08, 0x4a2c10); boca(g, 0.09, HY - 0.11, 0.33, 0x6b4210, 0.013, 0.045);
    const arm = paintMat(0x20242c); par(s => { add(g, new THREE.TorusGeometry(0.098, 0.017, 8, 26), arm, s * 0.115, HY + 0.05, 0.345, 0, s * 0.2); }); tube(g, [[-0.03, HY + 0.06, 0.365], [0.03, HY + 0.06, 0.365]], 0.014, arm);
  }, 200],
  ['🍩', 'Rosquinha', g => {
    const o = new THREE.Group(); o.position.set(0, HY + 0.06, 0); o.rotation.x = 0.06; g.add(o); add(o, new THREE.TorusGeometry(0.255, 0.165, 18, 44), paintMat(0xc98d4e, { roughness: 0.6 })); const cob = add(o, new THREE.TorusGeometry(0.255, 0.168, 18, 44, 6.284), paintMat(0xdf7f9f, { roughness: 0.22 }), 0, 0, 0.022); cob.scale.set(0.985, 0.985, 0.97);
    const pos = cob.geometry.attributes.position; for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), a = Math.atan2(y, x), lim = -0.02 + Math.sin(a * 7) * 0.035 + Math.sin(a * 4 + 1) * 0.02; if (z < lim) { const r = Math.hypot(x, y), k = 0.255 + (r - 0.255) * 0.86; pos.setXYZ(i, x / r * k, y / r * k, Math.max(z, -0.1)); } } cob.geometry.computeVertexNormals();
    const cores = [0xf1d04a, 0x5fb4c4, 0xf2f2ee, 0x7fb35a, 0x8f6ac0]; for (let i = 0; i < 40; i++) { const a = i * 2.4, r = 0.255 + Math.sin(i * 7.3) * 0.1, q = r - 0.255, z = Math.sqrt(Math.max(0, 0.168 ** 2 - q * q)) * 0.97 + 0.026; if (Math.abs(Math.cos(a) * r) < 0.2 && Math.abs(Math.sin(a) * r - 0.0) < 0.22 && Math.sin(a) * r < 0.1) continue; const m = add(o, new THREE.CapsuleGeometry(0.0105, 0.036, 2, 6), soft(cores[i % 5]), Math.cos(a) * r, Math.sin(a) * r, z); m.rotation.z = i * 1.7; }
    olhos(o, 0.215, 0.1, 0.165, 0.07, 0x3a2418, 0.15); tube(o, [[-0.1, -0.215, 0.185], [0, -0.265, 0.19], [0.1, -0.215, 0.185]], 0.013, soft(0x7a2f48)); par(s => orb(o, soft(0xf3a8bd), s * 0.24, -0.03, 0.175, 0.035, 0.022, 0.012));
  }, 250],
  ['🏴‍☠️', 'Pirata', g => {
    const p = 0xdba377, b = 0x3a2418, k = 0x1c1d24;
    sculpted(g, 'pirata', () => sculpt([E([0, HY - 0.01, 0], [0.32, 0.33, 0.31], p), E([0, HY - 0.02, 0.32], 0.055, 0xcf9266, 0.03), E([0, HY - 0.24, 0.12], [0.24, 0.17, 0.21], b, 0.05), C([-0.27, HY - 0.05, 0.03], [-0.2, HY - 0.25, 0.1], 0.08, 0.1, b, 0.05), C([0.27, HY - 0.05, 0.03], [0.2, HY - 0.25, 0.1], 0.08, 0.1, b, 0.05), E([-0.08, HY - 0.1, 0.31], [0.1, 0.035, 0.05], b, 0.03), E([0.08, HY - 0.1, 0.31], [0.1, 0.035, 0.05], b, 0.03)], { paint: [E([0, HY - 0.155, 0.36], [0.07, 0.022, 0.1], 0x8a3b36)] }));
    eye(g, 0.12, HY + 0.05, 0.25, 0.068, 0x2f5f4a); orb(g, soft(k), -0.12, HY + 0.05, 0.265, 0.082, 0.08, 0.05); tube(g, [[-0.34, HY + 0.1, 0.02], [-0.12, HY + 0.09, 0.31], [0.1, HY + 0.2, 0.28], [0.3, HY + 0.24, 0.1]], 0.012, soft(k));
    const f = soft(0x24262f, { roughness: 0.8 }), ou = paintMat(0xc9a248, { metalness: 0.4 }), pts = [[-0.46, 0.05], [-0.34, 0.17], [-0.17, 0.33], [0, 0.4], [0.17, 0.33], [0.34, 0.17], [0.46, 0.05], [0.28, 0.0], [0, -0.03], [-0.28, 0.0]]; recorte(g, pts, f, 0, HY + 0.2, 0.17, 0.05, -0.16); recorte(g, pts, f, 0, HY + 0.2, -0.22, 0.05, 0.12); sculpted(g, 'pirata2', () => sculpt([E([0, HY + 0.27, -0.02], [0.33, 0.19, 0.24], 0x24262f)]), soft(0x24262f, { roughness: 0.8 }));
    tube(g, [[-0.45, HY + 0.26, 0.225], [-0.3, HY + 0.41, 0.2], [0, HY + 0.6, 0.155], [0.3, HY + 0.41, 0.2], [0.45, HY + 0.26, 0.225]], 0.018, ou); const w = paintMat(0xeae6da); orb(g, w, 0, HY + 0.41, 0.2, 0.065, 0.06, 0.03); orb(g, w, 0, HY + 0.355, 0.205, 0.038, 0.03, 0.025); par(s => { orb(g, soft(k), s * 0.025, HY + 0.41, 0.228, 0.017, 0.019, 0.008); tube(g, [[s * -0.1, HY + 0.3, 0.215], [s * 0.1, HY + 0.36, 0.212]], 0.011, w); }); orb(g, metal(0xd8ad52), 0.33, HY - 0.13, 0.02, 0.03);
  }, 250],
  ['🪓', 'Viking', g => {
    const p = 0xe6b48c, r = 0xb0602c, ferro = metal(0x8f98a6, { roughness: 0.4 });
    sculpted(g, 'viking', () => sculpt([E([0, HY + 0.01, 0], [0.32, 0.33, 0.31], p), E([0, HY - 0.03, 0.31], [0.06, 0.065, 0.06], 0xd99c76, 0.03), E([0, HY - 0.24, 0.13], [0.26, 0.16, 0.2], r, 0.05), C([-0.1, HY - 0.3, 0.2], [-0.07, HY - 0.44, 0.3], 0.1, 0.035, r, 0.05), C([0.1, HY - 0.3, 0.2], [0.07, HY - 0.44, 0.3], 0.1, 0.035, r, 0.05), C([-0.29, HY + 0.03, 0.02], [-0.22, HY - 0.22, 0.1], 0.07, 0.1, r, 0.05), C([0.29, HY + 0.03, 0.02], [0.22, HY - 0.22, 0.1], 0.07, 0.1, r, 0.05), C([-0.03, HY - 0.1, 0.33], [-0.2, HY - 0.17, 0.27], 0.05, 0.022, r, 0.02), C([0.03, HY - 0.1, 0.33], [0.2, HY - 0.17, 0.27], 0.05, 0.022, r, 0.02)]));
    olhos(g, 0.12, HY + 0.05, 0.255, 0.064, 0x3f7a9a); par(s => tube(g, [[s * 0.05, HY + 0.13, 0.305], [s * 0.19, HY + 0.14, 0.25]], 0.02, soft(r)));
    torno(g, Array.from({ length: 10 }, (_, i) => { const a = i / 9 * 1.45; return [Math.sin(a) * 0.365, Math.cos(a) * 0.36]; }), ferro, 0, HY + 0.1, -0.02); add(g, new THREE.TorusGeometry(0.36, 0.035, 8, 40), metal(0xb98f4a), 0, HY + 0.155, -0.02, Math.PI / 2); tube(g, [[0, HY + 0.16, 0.345], [0, HY + 0.36, 0.23], [0, HY + 0.47, -0.02], [0, HY + 0.36, -0.27]], 0.03, metal(0xb98f4a)); add(g, new RoundedBoxGeometry(0.055, 0.16, 0.035, 2, 0.012), ferro, 0, HY + 0.08, 0.36);
    sculpted(g, 'chifres', () => sculpt([-1, 1].flatMap(s => [C([s * 0.33, HY + 0.24, -0.02], [s * 0.48, HY + 0.3, 0.0], 0.075, 0.055, 0xe9dfc4, 0.03), C([s * 0.48, HY + 0.3, 0], [s * 0.53, HY + 0.52, 0.04], 0.055, 0.012, 0xe9dfc4, 0.04)]), { cell: 0.02 }));
  }, 250],
  ['🛡️', 'Cavaleiro', g => {
    const f = metal(0x9aa4b4, { roughness: 0.32 }), e = metal(0x6d7686, { roughness: 0.4 }), k = soft(0x0d0f14), ou = metal(0xb98f4a), pl = soft(0xa83238, { roughness: 0.8 });
    torno(g, [[0.001, 0.4], [0.1, 0.39], [0.22, 0.34], [0.32, 0.22], [0.36, 0.08], [0.365, -0.12], [0.33, -0.3], [0.36, -0.34]], f, 0, HY + 0.05, -0.02); // elmo
    sculpted(g, 'viseira', () => sculpt([E([0, HY + 0.03, 0.05], [0.345, 0.21, 0.36], 0xffffff), C([0, HY - 0.03, 0.3], [0, HY - 0.07, 0.46], 0.15, 0.05, 0xffffff, 0.1)], { cell: 0.03 }), metal(0x8a94a4, { roughness: 0.32 }));
    par(s => { const o = add(g, new RoundedBoxGeometry(0.2, 0.034, 0.05, 2, 0.012), k, s * 0.135, HY + 0.09, 0.37, 0, s * 0.42, s * -0.08); orb(g, glow(0x9fdcff), s * 0.125, HY + 0.09, 0.398, 0.02, 0.013, 0.008).userData.blink = true; for (let i = 0; i < 4; i++) add(g, cil(0.011, 0.011, 0.03, 8), k, s * (0.07 + i * 0.045), HY - 0.07 - (i % 2) * 0.045, 0.4 - i * 0.037, Math.PI / 2); orb(g, ou, s * 0.36, HY + 0.08, -0.01, 0.05); });
    tube(g, [[0, HY + 0.24, 0.32], [0, HY + 0.42, 0.14], [0, HY + 0.46, -0.06], [0, HY + 0.32, -0.28]], 0.022, ou); sculpted(g, 'pluma', () => sculpt([C([0, HY + 0.46, -0.02], [0, HY + 0.62, -0.1], 0.05, 0.085, 0xa83238, 0.04), C([0, HY + 0.62, -0.1], [0, HY + 0.6, -0.3], 0.085, 0.07, 0xa83238, 0.05), C([0, HY + 0.6, -0.3], [0, HY + 0.38, -0.44], 0.07, 0.03, 0x8a262c, 0.05)]), soft(0xffffff, { vertexColors: true, roughness: 0.85 }));
  }, 250],
  ['🧙', 'Mago', g => {
    const p = 0xe3b896, w = 0xe8e6e0, az = 0x3a3f7a;
    sculpted(g, 'mago', () => sculpt([E([0, HY - 0.02, 0], [0.3, 0.31, 0.29], p), E([0, HY - 0.05, 0.31], [0.055, 0.07, 0.07], 0xd99f7e, 0.03), E([0, HY - 0.2, 0.13], [0.23, 0.14, 0.18], w, 0.05), C([0, HY - 0.28, 0.2], [0.02, HY - 0.52, 0.25], 0.15, 0.03, w, 0.07), C([-0.28, HY + 0.02, 0], [-0.22, HY - 0.24, 0.07], 0.07, 0.1, w, 0.05), C([0.28, HY + 0.02, 0], [0.22, HY - 0.24, 0.07], 0.07, 0.1, w, 0.05), C([-0.02, HY - 0.12, 0.31], [-0.19, HY - 0.18, 0.24], 0.045, 0.02, w, 0.02), C([0.02, HY - 0.12, 0.31], [0.19, HY - 0.18, 0.24], 0.045, 0.02, w, 0.02)]));
    olhos(g, 0.115, HY + 0.02, 0.245, 0.06, 0x3f6fa0); par(s => tube(g, [[s * 0.04, HY + 0.1, 0.29], [s * 0.13, HY + 0.135, 0.265], [s * 0.21, HY + 0.09, 0.2]], 0.022, soft(w)));
    const f = soft(az, { roughness: 0.85 }); torno(g, [[0.5, -0.03], [0.505, -0.015], [0.3, 0.025], [0.29, 0.06], [0.2, 0.26], [0.11, 0.42]], f, 0, HY + 0.17, -0.03, -0.1); sculpted(g, 'magoponta', () => sculpt([C([0, HY + 0.5, -0.05], [0.05, HY + 0.68, -0.13], 0.135, 0.06, az, 0.05), C([0.05, HY + 0.68, -0.13], [0.17, HY + 0.68, -0.17], 0.06, 0.02, az, 0.04)], { cell: 0.02 }), soft(0xffffff, { vertexColors: true, roughness: 0.85 }));
    torno(g, [[0.297, 0.03], [0.302, 0.045], [0.275, 0.1], [0.268, 0.09]], metal(0xc9a248), 0, HY + 0.17, -0.03, -0.1); const est = Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? 0.022 : 0.055; return [Math.cos(a) * r, Math.sin(a) * r]; }), am = glow(0xe8c65a); recorte(g, est, am, -0.06, HY + 0.38, 0.215, 0.008, -0.42, -0.2); recorte(g, est, am, 0.12, HY + 0.33, 0.215, 0.008, -0.42, 0.45); recorte(g, est, am, 0.03, HY + 0.52, 0.115, 0.008, -0.42, 0.1);
  }, 300],
  ['🏐', 'Bola de vôlei', g => {
    const R = 0.36, cv = [0xf0ead8, 0xd9ad3c, 0x33568a]; // três painéis curvos por face, como numa bola de verdade
    const q = new THREE.Group(); q.position.y = HY + 0.03; q.rotation.set(0.12, 0.35, 0.1); g.add(q); add(q, new THREE.SphereGeometry(R * 0.985, 32, 20), soft(0x4a4438));
    const eixos = [[[1, 0, 0], [0, 1, 0]], [[-1, 0, 0], [0, 1, 0]], [[0, 1, 0], [0, 0, 1]], [[0, -1, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0]], [[0, 0, -1], [1, 0, 0]]];
    eixos.forEach(([n, u], f) => { const N = new THREE.Vector3(...n), U = new THREE.Vector3(...u), W = N.clone().cross(U); for (let k = 0; k < 3; k++) { const pos = [], idx = [], a = 14, b = 6, v = new THREE.Vector3(); for (let i = 0; i <= a; i++) for (let j = 0; j <= b; j++) { const s = Math.tan((i / a * 2 - 1) * 0.755), t = Math.tan(((k + 0.03 + j / b * 0.94) / 3 * 2 - 1) * 0.765), m = Math.min(i, a - i, j * 1.5, (b - j) * 1.5); v.copy(N).addScaledVector(U, s).addScaledVector(W, t).normalize().multiplyScalar(R * (m === 0 ? 0.985 : 1.01)); pos.push(v.x, v.y, v.z); } for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { const p = i * (b + 1) + j, r = p + b + 1; idx.push(p, r, p + 1, r, r + 1, p + 1); } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals(); add(q, geo, paintMat(cv[(k + f) % 3], { roughness: 0.45 })); } });
    olhos(g, 0.12, HY + 0.08, 0.315, 0.09, 0x2a1c14, 0.3); boca(g, 0.12, HY - 0.07, 0.385, 0x3a2a20, 0.015, 0.055); add(g, new THREE.TorusGeometry(0.335, 0.042, 8, 44), soft(0xa83a38, { roughness: 0.85 }), 0, HY + 0.225, -0.01, Math.PI / 2 - 0.12);
  }, 300],
  ['🐲', 'Dragão', g => {
    const r = 0x9e3030, e = 0x6d1f26, o = 0xd9a848;
    sculpted(g, 'dragao', () => sculpt([E([0, HY + 0.04, -0.09], [0.31, 0.29, 0.29], r), C([0, HY - 0.01, 0.1], [0, HY - 0.06, 0.42], 0.2, 0.13, r, 0.09), E([-0.07, HY + 0.05, 0.46], 0.055, r, 0.03), E([0.07, HY + 0.05, 0.46], 0.055, r, 0.03), C([0, HY - 0.16, 0.05], [0, HY - 0.17, 0.4], 0.15, 0.09, o, 0.02), C([-0.19, HY + 0.22, -0.02], [-0.22, HY + 0.21, 0.16], 0.055, 0.03, e, 0.04), C([0.19, HY + 0.22, -0.02], [0.22, HY + 0.21, 0.16], 0.055, 0.03, e, 0.04), C([-0.17, HY + 0.26, -0.15], [-0.29, HY + 0.48, -0.3], 0.065, 0.045, o, 0.03), C([-0.29, HY + 0.48, -0.3], [-0.26, HY + 0.64, -0.36], 0.045, 0.01, o, 0.03), C([0.17, HY + 0.26, -0.15], [0.29, HY + 0.48, -0.3], 0.065, 0.045, o, 0.03), C([0.29, HY + 0.48, -0.3], [0.26, HY + 0.64, -0.36], 0.045, 0.01, o, 0.03), ...[[0.33, 0.02], [0.35, -0.13], [0.27, -0.29], [0.11, -0.37]].map(([y, z]) => C([0, HY + y - 0.06, z], [0, HY + y + 0.08, z - 0.07], 0.05, 0.01, o, 0.02)), C([-0.28, HY - 0.02, -0.08], [-0.5, HY + 0.04, -0.24], 0.07, 0.01, e, 0.03), C([0.28, HY - 0.02, -0.08], [0.5, HY + 0.04, -0.24], 0.07, 0.01, e, 0.03)], { cuts: [E([-0.06, HY + 0.065, 0.53], [0.02, 0.018, 0.04], 0x2a0f10, 0.008), E([0.06, HY + 0.065, 0.53], [0.02, 0.018, 0.04], 0x2a0f10, 0.008)] }));
    olhos(g, 0.15, HY + 0.13, 0.185, 0.075, 0xd99a1c, 0.35); const d = paintMat(0xf5f0e2), t = cone(0.02, 0.062, 8); par(s => { for (let i = 0; i < 4; i++) add(g, t, d, s * (0.165 - i * 0.018), HY - 0.12, 0.24 + i * 0.085, Math.PI); });
  }, 300],
  ['👑', 'Rei', g => {
    const p = 0xe0ab80, b = 0xd9cdb4, ou = paintMat(0xe0b040, { metalness: 0.75, roughness: 0.25 });
    sculpted(g, 'rei', () => sculpt([E([0, HY - 0.03, 0], [0.31, 0.32, 0.3], p), E([0, HY - 0.05, 0.31], 0.055, 0xd3966c, 0.03), E([0, HY - 0.25, 0.12], [0.24, 0.14, 0.19], b, 0.05), C([-0.28, HY - 0.02, 0], [-0.21, HY - 0.24, 0.08], 0.075, 0.1, b, 0.05), C([0.28, HY - 0.02, 0], [0.21, HY - 0.24, 0.08], 0.075, 0.1, b, 0.05), C([-0.02, HY - 0.12, 0.31], [-0.17, HY - 0.13, 0.26], 0.045, 0.02, b, 0.02), C([0.02, HY - 0.12, 0.31], [0.17, HY - 0.13, 0.26], 0.045, 0.02, b, 0.02), E([0, HY + 0.12, -0.08], [0.31, 0.2, 0.26], b, 0.03)]));
    olhos(g, 0.115, HY + 0.03, 0.25, 0.066, 0x3a5a8a); par(s => tube(g, [[s * 0.05, HY + 0.115, 0.285], [s * 0.19, HY + 0.125, 0.23]], 0.018, soft(b))); boca(g, 0.05, HY - 0.175, 0.315, 0x8a3b36);
    const c = new THREE.CylinderGeometry(0.335, 0.29, 0.26, 60, 6, true), q = c.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i); if (y > -0.05) { const a = Math.atan2(q.getX(i), q.getZ(i)), t = Math.abs(((a / 6.28318 * 7 + 7) % 1) - 0.5) * 2; q.setY(i, -0.05 + (y + 0.05) * (0.3 + 0.95 * (1 - t))); } } c.computeVertexNormals(); add(g, casca(c), ou, 0, HY + 0.31, -0.02);
    add(g, new THREE.TorusGeometry(0.292, 0.026, 8, 44), ou, 0, HY + 0.19, -0.02, Math.PI / 2); sculpted(g, 'veludo', () => sculpt([E([0, HY + 0.26, -0.02], [0.26, 0.17, 0.26], 0x8f2436)]), soft(0xffffff, { vertexColors: true, roughness: 0.9 }));
    for (let i = 0; i < 7; i++) { const a = (i + 0.5) / 7 * 6.28318; orb(g, ou, Math.sin(a) * 0.345, HY + 0.505, Math.cos(a) * 0.345 - 0.02, 0.034); orb(g, paintMat([0xb0303a, 0x2f6aa8, 0x3a8a56][i % 3], { roughness: 0.1 }), Math.sin(a) * 0.312, HY + 0.262, Math.cos(a) * 0.312 - 0.02, 0.033, 0.04, 0.033); }
  }, 300],
];
