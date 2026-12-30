// Os 10 cenários em volta da arena. Relevo contínuo, luz própria e objetos repetidos em lotes.
import * as THREE from 'three';
import { ruido, tempo } from './grafica.js';
import { Obra, agua, arvore, cacto, caixa, cil, cor, crista, fbm, flor, folha, fosco, juntar, lugares, matriz, mistura, muitos, nuvens, onda, palmeira, passo, pedra, pelota, pinheiro, relevo, rnd, semente, tubo, torno, tufo } from './cenario.js';

let detalhe = 2; // configuração "Detalhes do cenário"
const qtd = n => Math.round(n * [0.35, 0.7, 1][detalhe]);
const TAU = Math.PI * 2, plano = r => passo(64, 104, r); // perto da arena o chão é plano
const formas = new Map(); // formas caras de gerar ficam guardadas entre partidas
const forma = (k, f) => { if (!formas.has(k)) { const g = f(); g.userData.shared = true; formas.set(k, g); } return formas.get(k); };
const vario = (a, b) => mistura(a, b, rnd());

/* ---------- peças usadas em mais de um mapa ---------- */
function grama(g, alt, dark, light, n, { max = 118, livre = () => true, h = 0.8 } = {}) {
  if (!detalhe) return;
  const geo = tufo(dark, light, 6, h);
  muitos(g, geo, folha(0.09), lugares(qtd(n), { min: 44, max, livre, junto: 9 }).map(([x, z]) => [x, alt(x, z) - 0.05, z, rnd(0.8, 1.7), rnd(0, TAU)]), { sombra: false, setores: 8, perto: 80 });
}
function flores(g, alt, cores, n, livre) {
  if (!detalhe) return;
  muitos(g, flor(), folha(0.09), lugares(qtd(n), { min: 44, max: 100, junto: 12, livre }).map(([x, z]) => [x, alt(x, z), z, rnd(1.1, 1.9), rnd(0, TAU), cores[Math.floor(rnd(0, cores.length))]]), { sombra: false, setores: 5 });
}
const pedras = (g, alt, n, base, topo, { min = 48, max = 170, tam = [0.6, 3], livre } = {}) => [0, 1, 2].forEach(k => muitos(g, pedra(base, topo, k * 7 + 1, k ? 1 : 2), fosco(), lugares(Math.round(n / 3), { min, max, livre }).map(([x, z]) => { const s = rnd(...tam); return [x, alt(x, z) + s * 0.1, z, [s * rnd(0.8, 1.3), s * rnd(0.6, 1), s], rnd(0, TAU)]; })));
const arvores = (g, alt, [geo, leve], n, { min = 58, max = 200, tam = [0.8, 1.5], livre, cores = [0xffffff, 0xd8e6c8], junto = 5, k = 0.012 } = {}) => muitos(g, geo, folha(k), lugares(qtd(n), { min, max, livre, junto }).map(([x, z]) => [x, alt(x, z) - 0.1, z, rnd(...tam), rnd(0, TAU), vario(...cores)]), { leve, perto: [0, 72, 100][detalhe] });

/** avião de passageiros: fuselagem com janelas, asas enflechadas e motores */
function jato(o, x, z, ry, s, faixa, y = 0) {
  o.em(x, y, z, ry, s, q => {
    const branco = 0xeef1f4, L = 15;
    q.por(torno([[0, -L], [0.35, -L], [1.1, -L * 0.72], [1.7, -L * 0.42], [1.8, 0], [1.8, L * 0.62], [1.55, L * 0.8], [1, L * 0.92], [0.4, L * 0.985], [0, L]], 28), (px, py, pz) => pz < -0.9 ? 0xaab4bf : pz < -0.35 && pz > -0.75 ? faixa : branco, 0, 3.3, 0, 0, Math.PI / 2, 0, { mat: 'liso' });
    const asa = (root, tip, span, sweep, t, vert) => { // painel afilado
      const g = new THREE.BoxGeometry(1, 1, 1, 10, 4, 8), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const k = p.getX(i) + 0.5, c = root + (tip - root) * k, u = p.getZ(i); p.setXYZ(i, k * span, p.getY(i) * t * (1 - k * 0.6) * Math.sqrt(Math.max(0.02, 1 - 4 * u * u)), u * c - sweep * k); }
      g.computeVertexNormals(); return vert ? g.applyMatrix4(matriz(0, 0, 0, 1, 1, 1, 0, 0, Math.PI / 2)) : g;
    };
    const w = asa(5, 1.7, 13.5, 6.5, 0.7), h = asa(2.6, 1.1, 5, 2.6, 0.35), espelho = g => { const m = g.clone(); m.applyMatrix4(new THREE.Matrix4().makeScale(-1, 1, 1)); const a = m.index.array; for (let i = 0; i < a.length; i += 3) [a[i], a[i + 1]] = [a[i + 1], a[i]]; return m; };
    for (const [g, py, pz, rz] of [[w, 2.4, 1, 0.07], [h, 4, -12.6, 0.08]]) { q.por(g, 0xc8ced6, 0, py, pz, 0, 0, rz, { mat: 'liso' }); q.por(espelho(g), 0xc8ced6, 0, py, pz, 0, 0, -rz, { mat: 'liso' }); }
    q.por(asa(4.2, 1.9, 6, 3.6, 0.4, true), faixa, 0, 4.6, -12, 0, 0, 0, { mat: 'liso' });
    for (const k of [-1, 1]) {
      q.por(torno([[0.55, -1.9], [0.8, -1], [0.95, 0.4], [0.9, 1.2], [0.72, 1.35], [0.66, 1], [0, 0.7]], 20), (a, b) => b > 1.1 ? 0xc3c9d1 : faixa, k * 5, 1.75, 1.8, 0, Math.PI / 2, 0, { mat: 'liso' });
      for (let i = 0; i < 26; i++) q.por(caixa(0.06, 0.42, 0.3, 0.1), 0x1c2a3c, k * 1.72, 3.8, -8.5 + i * 0.66, 0, 0, 0, { mat: 'vidro' });
      for (const d of [-0.3, 0.3]) q.por(cil(0.5, 0.5, 0.3, 14), 0x22262d, k * 2 + d, 0.5, -0.4, 0, 0, Math.PI / 2); q.por(cil(0.12, 0.12, 2, 8), 0x9aa3ad, k * 2, 1.5, -0.4);
    }
    q.por(caixa(2.1, 0.62, 1.1, 0.25, 2), 0x18283c, 0, 4.15, 12.2, 0, 0.5, 0, { mat: 'vidro' }); q.por(cil(0.35, 0.35, 0.5, 12), 0x22262d, 0, 0.35, 10.5, 0, 0, Math.PI / 2).por(cil(0.1, 0.1, 1.6, 8), 0x9aa3ad, 0, 1.2, 10.5);
  });
}
/** caça parado, com bicos, entradas de ar e deriva dupla */
function caca(o, x, z, ry, s, c, y = 0) {
  o.em(x, y, z, ry, s, q => {
    q.por(torno([[0, -6.2], [0.55, -6.2], [0.75, -4], [0.95, -1], [0.85, 2], [0.6, 4], [0.3, 6], [0, 7.4]], 20), c, 0, 1.8, 0, 0, Math.PI / 2, 0, { mat: 'liso', sx: 1.25 });
    const chapa = (pts, t) => { const sh = new THREE.Shape(); pts.forEach(([a, b], i) => i ? sh.lineTo(a, b) : sh.moveTo(a, b)); const g = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.06, bevelSegments: 2 }); g.translate(0, 0, -t / 2); g.rotateX(Math.PI / 2); return g; };
    q.por(chapa([[-6, -2.6], [-1, 2.4], [1, 2.4], [6, -2.6], [6, -3.6], [1, -3.4], [-1, -3.4], [-6, -3.6]], 0.14), mistura(c, 0x000000, 0.12), 0, 1.75, 0, 0, 0, 0, { mat: 'liso' });
    q.por(chapa([[-3, -6.2], [-0.8, -4.2], [0.8, -4.2], [3, -6.2], [3, -6.9], [-3, -6.9]], 0.1), mistura(c, 0x000000, 0.12), 0, 1.75, 0, 0, 0, 0, { mat: 'liso' });
    for (const k of [-1, 1]) {
      q.por(chapa([[0, -3.4], [2.5, -5.4], [2.5, -6.4], [0, -5.9]], 0.1).applyMatrix4(matriz(0, 0, 0, 1, 1, 1, 0, 0, Math.PI / 2 - k * 0.25)), c, k * 0.8, 2.2, 0, 0, 0, 0, { mat: 'liso' });
      q.por(caixa(0.8, 0.95, 4.4, 0.25, 2), mistura(c, 0x000000, 0.18), k * 1.15, 1.55, 0.2, 0, 0, 0, { mat: 'liso' }); q.por(caixa(0.62, 0.75, 0.2, 0.15), 0x12151a, k * 1.15, 1.55, 2.35);
      q.por(cil(0.45, 0.55, 0.9, 16), 0x3a3f47, k * 0.55, 1.8, -6.3, 0, Math.PI / 2, 0, { mat: 'metal' }); q.por(cil(0.3, 0.3, 0.2, 12), 0x202329, k * 1.6, 0.3, -0.6, 0, 0, Math.PI / 2).por(cil(0.08, 0.08, 1.4, 8), 0x9aa3ad, k * 1.5, 0.9, -0.6);
      q.por(torno([[0, -1.6], [0.12, -1.6], [0.12, 1], [0, 1.6]], 10), 0xe3e5e7, k * 4.2, 1.35, -1.6, 0, Math.PI / 2);
    }
    q.por(torno([[0, -2], [0.42, -1.2], [0.55, 0], [0.4, 1.2], [0, 1.9]], 18), 0x2b3f55, 0, 2.45, 2.6, 0, Math.PI / 2, 0, { mat: 'vidro' }); q.por(cil(0.22, 0.22, 0.2, 12), 0x202329, 0, 0.22, 4.6, 0, 0, Math.PI / 2).por(cil(0.07, 0.07, 1.3, 8), 0x9aa3ad, 0, 0.8, 4.6);
  });
}
/** hangar com telhado curvo, nervuras, portão e luzes */
function hangar(o, x, z, ry, c, s = 1) {
  o.em(x, 0, z, ry, s, q => {
    const arco = new THREE.CylinderGeometry(9, 9, 20, 28, 1, true, -Math.PI / 2, Math.PI); arco.applyMatrix4(matriz(0, 0, 0, 1, 1, 1, 0, -Math.PI / 2));
    q.por(arco, (px, py) => Math.floor(Math.atan2(py, px) * 14) % 2 ? c : mistura(c, 0xffffff, 0.1), 0, 1.5, 0, 0, 0, 0, { mat: 'duplo' });
    for (let i = 0; i < 6; i++) { const t = new THREE.TorusGeometry(9.1, 0.16, 6, 28, Math.PI); q.por(t, mistura(c, 0x000000, 0.35), 0, 1.5, -10 + i * 4); }
    for (const k of [-1, 1]) q.por(caixa(0.6, 2, 20.4, 0.1), mistura(c, 0x000000, 0.25), k * 9, 0.7, 0, 0, 0, 0, { ao: 0.4 });
    const frente = new THREE.CircleGeometry(8.9, 28, 0, Math.PI); q.por(frente, mistura(c, 0xffffff, 0.2), 0, 1.5, 9.4); q.por(frente, mistura(c, 0x000000, 0.2), 0, 1.5, -9.8, Math.PI);
    q.por(caixa(13, 7, 0.4, 0.08), 0x39424f, 0, 3.4, 9.6); for (let i = 0; i < 6; i++) q.por(caixa(0.12, 6.8, 0.2, 0.04), 0x222933, -5.4 + i * 2.16, 3.4, 9.85);
    for (let i = 0; i < 5; i++) q.por(caixa(1.6, 0.9, 0.12, 0.05), 0x9fc8e4, -4.4 + i * 2.2, 5.9, 9.86, 0, 0, 0, { mat: 'vidro' });
    q.por(caixa(5, 0.35, 0.35, 0.1), 0xffe9b8, 0, 7.7, 9.9, 0, 0, 0, { mat: 'luz', k: 1.4 });
  });
}
function cabana(o, x, y, z, ry, neve) {
  o.em(x, y, z, ry, 1, q => {
    for (let i = 0; i < 7; i++) { const c = i % 2 ? 0x7a5236 : 0x6b4730; for (const k of [-1, 1]) { q.por(cil(0.3, 0.3, 7.4, 8), c, 0, 0.3 + i * 0.52, k * 2.7, 0, 0, Math.PI / 2); q.por(cil(0.3, 0.3, 5.8, 8), c, k * 3.3, 0.3 + i * 0.52, 0, 0, Math.PI / 2); } }
    for (const k of [-1, 1]) { q.por(caixa(8.2, 0.28, 4.3, 0.1), 0x4a3527, 0, 5, k * 1.75, 0, k * 0.62); if (neve) q.por(caixa(8.4, 0.42, 4.2, 0.2, 2), 0xf5f8fd, 0, 5.28, k * 1.72, 0, k * 0.62); }
    const tri = new THREE.Shape(); tri.moveTo(-2.9, 0); tri.lineTo(2.9, 0); tri.lineTo(0, 2.2); const tg = new THREE.ExtrudeGeometry(tri, { depth: 0.3, bevelEnabled: false }); for (const k of [-1, 1]) q.por(tg, 0x6b4730, k * 3.2 - 0.15, 3.8, 0, Math.PI / 2);
    q.por(caixa(1.3, 2.4, 0.25, 0.08), 0x3c2a1e, 0.2, 1.3, 2.95); for (const k of [-1.9, 2.1]) { q.por(caixa(1.4, 1.3, 0.2, 0.06), 0x3c2a1e, k, 2, 2.95); q.por(caixa(1.1, 1, 0.24, 0.05), 0xffcf7a, k, 2, 2.97, 0, 0, 0, { mat: 'luz', k: 1.3 }); }
    q.por(caixa(1.1, 3, 1.1, 0.12), 0x7d7a76, 2.1, 6, -0.8); if (neve) q.por(caixa(1.3, 0.3, 1.3, 0.14), 0xf5f8fd, 2.1, 7.6, -0.8);
  });
}
/** fumaça ou vapor em bolotas que sobem e crescem */
function fumaca(g, x, y, z, c, { n = 12, tam = 5, alto = 40, desvio = 14, vel = 0.05, opaca = 1 } = {}) {
  const m = new THREE.InstancedMesh(forma('puff', () => pelota(2, 0.22, 1.4)), fosco({ vertexColors: false, color: c, fog: false, transparent: opaca < 1, opacity: opaca, depthWrite: opaca === 1 }), n); m.frustumCulled = false; g.add(m);
  return () => { for (let i = 0; i < n; i++) { const t = (i / n + tempo.value * vel) % 1, s = tam * (0.35 + t * 1.5) * Math.min(1, t * 8) * Math.min(1, (1 - t) * 3); m.setMatrixAt(i, matriz(x + desvio * t * t + Math.sin(i * 2.4) * tam * 0.3, y + alto * t, z + Math.cos(i * 1.7) * tam * 0.3, s, s * 0.85, s, i + tempo.value * 0.1)); } m.instanceMatrix.needsUpdate = true; };
}
/** pontos que caem ou sobem dentro de uma caixa: neve, brasas, poeira */
function pontos(g, c, n, size, vy, box = [150, 60, 170], o = {}) {
  const pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) pos.set([rnd(0, 1), rnd(0, 1), rnd(0, 1)], i * 3);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: o.soma ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { tempo, c: { value: new THREE.Color(c).multiplyScalar(o.k ?? 1) }, b: { value: new THREE.Vector3(...box) } },
    vertexShader: `uniform float tempo; uniform vec3 b; varying float vA; void main() { vec3 p = position; float f = fract(position.x * 91.7); p.y = fract(p.y + tempo * ${(vy / box[1]).toFixed(4)} * (0.6 + f * 0.8)); vA = smoothstep(0.0, 0.08, p.y) * smoothstep(1.0, 0.85, p.y); p = (p - vec3(0.5, 0.0, 0.5)) * b; p.x += sin(tempo * (0.5 + f) + f * 40.0) * 1.6; p.z += cos(tempo * 0.6 + f * 70.0) * 1.2; vec4 v = viewMatrix * vec4(p, 1.0); gl_PointSize = clamp(${size.toFixed(2)} * (0.6 + f * 0.8) * 620.0 / -v.z, 1.0, 14.0); gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform vec3 c; varying float vA; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(c, smoothstep(0.5, 0.15, d) * vA * 0.9);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const p = new THREE.Points(geo, m); p.frustumCulled = false; p.renderOrder = 7; g.add(p);
}
function passaros(g, n, c = 0x2c333d) {
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.35, 0, 0, -0.3, 1.3, 0.1, -0.15, 0, 0, 0.35, -1.3, 0.1, -0.15, 0, 0, -0.3], 3)); geo.computeVertexNormals();
  const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }), n); m.frustumCulled = false; g.add(m);
  return () => { for (let i = 0; i < n; i++) { const a = tempo.value * 0.09 + (i % 5) * 0.05 + Math.floor(i / 5) * 1.7, r = 85 + (i % 5) * 4 + Math.floor(i / 5) * 9; m.setMatrixAt(i, matriz(Math.sin(a) * r, 36 + Math.floor(i / 5) * 5 + Math.sin(tempo.value + i) * 1.5, Math.cos(a) * r, 1, 0.4 + Math.sin(tempo.value * 7 + i * 1.3) * 5, 1, a + Math.PI / 2)); } m.instanceMatrix.needsUpdate = true; };
}
const juntas = (...f) => (dt, now) => f.forEach(x => x?.(dt, now));

/* ---------- mapas ---------- */
export const MAPS = {
  floresta: { name: 'Floresta', luz: { dir: [0.55, 0.72, 0.42], top: 0x2f76c8, horizon: 0xbfdcea, chao: 0x5f7a45, sol: 0xffeccb, forca: 3.3, sombra: 1.25, veu: 0.5, fog: [150, 560] }, build(g, l) {
    const alt = (x, z, r = Math.hypot(x, z)) => -1.2 + plano(r) * (fbm(x * 0.018 + 3, z * 0.018) * 15 - 4) + passo(170, 340, r) * crista(x * 0.0075 + 2, z * 0.0075, 5) * 118;
    relevo(g, alt, (x, y, z, ny) => { const t = fbm(x * 0.03, z * 0.03 + 7), c = mistura(0x47742f, 0x86a04a, t * 1.1); c.lerp(new THREE.Color(0x77736a), passo(0.86, 0.68, ny) * passo(10, 30, y)); return c.lerp(new THREE.Color(0xeff4fa), passo(58, 74, y + t * 18)); });
    const clareira = (x, z) => fbm(x * 0.02 + 40, z * 0.02) > 0.42;
    arvores(g, alt, [1, 0].map(d => forma('pinho' + d, () => pinheiro(0x1f4a30, 0x5f8f4a, false, d))), 380, { max: 260, livre: (x, z) => alt(x, z) < 42 });
    arvores(g, alt, [1, 0].map(d => forma('redonda' + d, () => arvore('redonda', 0x2c5a2a, 0x93b54e, undefined, d))), 190, { livre: clareira, cores: [0xffffff, 0xe6dcae] });
    arvores(g, alt, [1, 0].map(d => forma('larga' + d, () => arvore('larga', 0x2f6030, 0x86ab48, undefined, d))), 80, { livre: clareira, tam: [0.9, 1.6] });
    arvores(g, alt, [1, 0].map(d => forma('betula' + d, () => arvore('alta', 0x5a7a30, 0xc7c35c, 0xd8d4c8, d))), 80, { livre: clareira, cores: [0xffffff, 0xf0cf90] });
    muitos(g, forma('moita', () => arvore('moita', 0x2f5a2b, 0x86a94a)), folha(0.03), lugares(qtd(260), { min: 46, max: 150, junto: 4 }).map(([x, z]) => [x, alt(x, z), z, rnd(0.7, 1.6), rnd(0, TAU), vario(0xffffff, 0xd9e2b0)]));
    pedras(g, alt, 60, 0x7f8078, 0x7f9a55); grama(g, alt, 0x47742f, 0xa9bd5c, 5200); flores(g, alt, [0xf3f0e6, 0xe8c14c, 0xc98ac9, 0xe07a5c], 700);
    const o = new Obra(g); cabana(o, -66, alt(-66, -52), -52, 0.9); cabana(o, 70, alt(70, 58), 58, -2.2);
    for (let i = 0; i < 26; i++) { const a = -0.9 + i * 0.075, x = Math.sin(a) * 60, z = -Math.cos(a) * 60 - 4; o.por(caixa(0.3, 1.7, 0.3, 0.06), 0x7d6248, x, alt(x, z) + 0.6, z, -a); for (const h of [0.6, 1.15]) o.por(caixa(4.6, 0.2, 0.12, 0.05), 0x8c7054, x, alt(x, z) + h, z, -a); }
    o.fim(); return juntas(nuvens(g, l), passaros(g, 15));
  } },
  deserto: { name: 'Deserto', luz: { dir: [0.75, 0.5, -0.3], top: 0x4a7fbd, horizon: 0xf3d6ac, chao: 0xc48c55, sol: 0xffd9a0, forca: 3.6, sombra: 1.15, veu: 0.35, fog: [130, 440], exposicao: 0.84 }, build(g, l) {
    const mesas = [[-150, 120, 34, 46], [-185, 40, 26, 34], [160, 150, 40, 52], [195, -30, 30, 40], [120, -170, 36, 44], [-90, -190, 44, 56], [20, 215, 36, 38], [-215, -90, 40, 60], [235, 70, 44, 66]];
    const alt = (x, z, r = Math.hypot(x, z)) => {
      const d = Math.abs(((x * 0.022 + z * 0.012 + fbm(x * 0.01, z * 0.01) * 2.2) % 1 + 1) % 1 - 0.35), duna = Math.max(0, 1 - d * 1.9); let h = -1.2 + plano(r) * (duna * duna * 9 + fbm(x * 0.012, z * 0.012) * 7 - 3);
      for (const [mx, mz, R, H] of mesas) { const q = Math.hypot(x - mx, z - mz) + (fbm(x * 0.05 + mx, z * 0.05) - 0.5) * 26, t = passo(R + 9, R - 5, q); if (t > 0) h += (t * 0.72 + passo(R - 6, R - 12, q) * 0.28) * H; }
      return h + passo(300, 420, r) * crista(x * 0.008, z * 0.008) * 60;
    };
    relevo(g, alt, (x, y, z, ny) => { const s = passo(0.9, 0.62, ny) * passo(3, 12, y), e = Math.floor(y / 3.4 + fbm(x * 0.03, z * 0.03) * 1.6); return mistura(mistura(0xd49f63, 0xeec58c, fbm(x * 0.03, z * 0.03) * 0.7 + ny * 0.3), [0xb0603c, 0xc97a4c, 0x9c5236, 0xd08f62][((e % 4) + 4) % 4], s); }, { grao: 0.16 });
    muitos(g, forma('cacto', () => cacto()), fosco(), lugares(qtd(120), { min: 58, max: 190, livre: (x, z) => alt(x, z) < 12 }).map(([x, z]) => [x, alt(x, z), z, rnd(0.7, 1.35), rnd(0, TAU), vario(0xffffff, 0xe6d8a8)]));
    pedras(g, alt, 110, 0xa8623f, 0xd99e6c, { tam: [0.7, 4] }); muitos(g, tufo(0x8c7a42, 0xcdb878, 12, 1.2), folha(0.05), lugares(qtd(520), { min: 46, max: 150, junto: 4 }).map(([x, z]) => [x, alt(x, z), z, rnd(0.8, 1.6), rnd(0, TAU)]), { sombra: false });
    const o = new Obra(g);
    // arco natural de pedra
    o.por(tubo([[-16, -4, 0], [-13, 12, 2], [-2, 21, 0], [10, 14, -2], [15, -4, 0]], 5.5, 4, 26, 12), (x, y, z) => [0xb0603c, 0xc97a4c, 0x9c5236, 0xd08f62][((Math.floor(y / 2.6 + onda(x * 0.2, z * 0.2))) % 4 + 4) % 4], -82, alt(-82, 84), 84, 0.7);
    for (const [x, z, s] of [[96, 92, 26], [128, 70, 17]]) for (let i = 0; i < 12; i++) { const w = s * 2 * (1 - i / 12); o.por(caixa(w, s * 0.13, w, 0.12), i % 2 ? 0xd3a368 : 0xc7965c, x, alt(x, z) + s * 0.12 * i, z, 0.4, 0, 0, { ao: 0.25 }); }
    // caravana: tendas listradas
    for (const [x, z, r, c] of [[-62, -60, 0.6, 0xb5493a], [-72, -50, 1.4, 0x3f6d8f], [64, -62, -0.7, 0xc98a34]]) o.em(x, alt(x, z), z, r, 1, q => { q.por(new THREE.ConeGeometry(4.6, 3, 12, 1, true), (a, b, c2) => Math.floor((Math.atan2(a, c2) + 3.2) / 0.5236) % 2 ? c : 0xeee0c4, 0, 4.3, 0, 0, 0, 0, { mat: 'duplo' }); q.por(new THREE.CylinderGeometry(4.5, 4.2, 2.9, 12, 1, true, 0.4, 5.5), (a, b, c2) => Math.floor((Math.atan2(a, c2) + 3.2) / 0.5236) % 2 ? c : 0xeee0c4, 0, 1.4, 0, 0, 0, 0, { mat: 'duplo' }); q.por(cil(0.1, 0.1, 7, 8), 0x7a5a3a, 0, 3, 0); });
    o.fim(); pontos(g, 0xffe2b4, 160, 0.06, 0.7); return juntas(nuvens(g, l, { n: 9, luz: 0xfff0da, alto: [70, 110] }), passaros(g, 5));
  } },
  aeroporto: { name: 'Aeroporto', luz: { dir: [-0.5, 0.75, 0.45], top: 0x2f78cc, horizon: 0xc3def0, chao: 0x7a8a68, sol: 0xfff1da, forca: 3.2, sombra: 1.3, veu: 0.7, fog: [140, 460] }, build(g, l) {
    const alt = (x, z, r = Math.hypot(x, z)) => -1.2 + passo(190, 260, r) * (fbm(x * 0.013, z * 0.013) * 26 - 6) + passo(280, 410, r) * crista(x * 0.007 + 5, z * 0.007) * 70;
    const pista = x => Math.abs(Math.abs(x) - 74) < 13;
    relevo(g, alt, (x, y, z, ny) => mistura(mistura(0x5c8a3d, 0x9bb158, fbm(x * 0.03, z * 0.03)), 0x8c9aa8, passo(18, 60, y)));
    const o = new Obra(g), asf = 0x474c55;
    for (const k of [-1, 1]) {
      const x = k * 74; o.por(caixa(24, 0.3, 420, 0.05), asf, x, -1.16, 0); for (const e of [-1, 1]) o.por(caixa(0.5, 0.06, 416, 0.01), 0xe9ecef, x + e * 11, -0.99, 0);
      for (let i = 0; i < 34; i++) o.por(caixa(0.8, 0.06, 6, 0.01), 0xe9ecef, x, -0.99, -200 + i * 12);
      for (let i = 0; i < 8; i++) for (const e of [-1, 1]) o.por(caixa(1.3, 0.06, 16, 0.01), 0xe9ecef, x - 8.6 + i * 2.45, -0.99, e * 196);
      for (let i = 0; i < 44; i++) for (const e of [-1, 1]) o.por(new THREE.SphereGeometry(0.22, 8, 6), i % 2 ? 0xffd27a : 0xdfeaff, x + e * 12.6, -0.8, -210 + i * 9.8, 0, 0, 0, { mat: 'luz', k: 2 });
    }
    for (const k of [-1, 1]) o.por(caixa(170, 0.28, 16, 0.05), 0x555b65, 0, -1.17, k * 62).por(caixa(168, 0.06, 0.35, 0.01), 0xe0b53c, 0, -1.01, k * 62);
    jato(o, -74, 62, Math.PI, 1.15, 0x2f6fb0, -1); jato(o, 74, -88, 0, 1.15, 0xc4553d, -1); jato(o, -30, 92, Math.PI * 0.9, 1, 0x3c8a6a, -1); jato(o, 26, 94, -Math.PI * 0.94, 1, 0xd08a2e, -1);
    for (let i = 0; i < 4; i++) hangar(o, -112, -75 + i * 36, Math.PI / 2, [0x9db0c2, 0xb8a487, 0x9db0c2, 0x8fae9c][i], 1.25);
    // terminal: vidro em módulos, cobertura em onda e pontes de embarque
    o.em(0, -1.1, 122, Math.PI, 1, q => {
      q.por(caixa(120, 11, 18, 0.4), 0xd9dee4, 0, 5.5, -2, 0, 0, 0, { ao: 0.25 }); for (let i = 0; i < 28; i++) q.por(caixa(3.7, 7.6, 0.4, 0.08), i % 3 ? 0x4b80a6 : 0x5f97bb, -56.7 + i * 4.2, 5.4, 7.2, 0, 0, 0, { mat: 'vidro' });
      const te = new THREE.PlaneGeometry(128, 26, 60, 1); te.rotateX(-Math.PI / 2); const p = te.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.sin(p.getX(i) * 0.16) * 1.3); te.computeVertexNormals(); q.por(te, 0xf0f2f4, 0, 12.8, 0, 0, 0, 0, { mat: 'duplo' });
      for (const x of [-30, 26]) { q.por(caixa(3, 3, 17, 0.3), 0xc4ccd5, -x - 6, 4.6, 15); q.por(cil(0.4, 0.4, 4, 10), 0x78818c, -x - 6, 1.6, 20); }
    });
    // torre de controle
    o.em(112, -1.2, 40, 0, 1, q => { q.por(torno([[0, 0], [5, 0], [4.4, 2], [2.5, 6], [2.1, 30], [3.4, 34], [5.6, 36.4], [0, 36.4]], 24), 0xe4e8ec, 0, 0, 0, 0, 0, 0, { mat: 'liso' }); q.por(cil(6.6, 5.4, 4, 16), 0x2c5574, 0, 38.4, 0, 0, 0, 0, { mat: 'vidro' }); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; q.por(caixa(0.18, 4.2, 0.18, 0.04), 0xeef1f4, Math.sin(a) * 6.05, 38.4, Math.cos(a) * 6.05, a, -0.29); } q.por(torno([[0, 1.8], [3, 1.6], [7.4, 0.5], [7.4, 0], [0, 0]], 24), 0xc4553d, 0, 40.4, 0, 0, 0, 0, { mat: 'liso' }); q.por(cil(0.1, 0.16, 6, 8), 0xd6dade, 0, 45, 0).por(new THREE.SphereGeometry(0.4, 10, 8), 0xff4a38, 0, 48, 0, 0, 0, 0, { mat: 'luz', k: 3 }); });
    // veículos e biruta
    for (const [x, z, r, c] of [[-46, 74, 0.4, 0xd9a92e], [-20, 72, 1.6, 0xe6e9ec], [44, 72, -0.5, 0xd9a92e], [-58, -62, 1.2, 0xc4553d], [40, -66, 0.2, 0xe6e9ec]]) o.em(x, -1, z, r, 1, q => { q.por(caixa(2.2, 1.1, 4.6, 0.25, 2), c, 0, 0.95, 0, 0, 0, 0, { mat: 'liso' }).por(caixa(1.9, 1, 1.7, 0.25, 2), 0x2b4258, 0, 1.85, 1, 0, 0, 0, { mat: 'vidro' }); for (const a of [-1, 1]) for (const b of [-1.4, 1.4]) q.por(cil(0.45, 0.45, 0.35, 14), 0x23272e, a, 0.42, b, 0, 0, Math.PI / 2); });
    o.por(cil(0.12, 0.16, 8, 8), 0xd6dade, 56, 2.8, -58); for (let i = 0; i < 5; i++) o.por(new THREE.CylinderGeometry(0.75 - i * 0.1, 0.65 - i * 0.1, 1, 14, 1, true), i % 2 ? 0xf0f0ee : 0xe0662e, 56.6 + i * 0.98, 6.5 - i * 0.12, -58, 0, 0, Math.PI / 2 - 0.1, { mat: 'duplo' });
    o.fim(); const livre = (x, z) => !pista(x) && Math.abs(Math.abs(z) - 62) > 9 && !(z > 78 && z < 140 && Math.abs(x) < 72) && Math.abs(x) < 400;
    arvores(g, alt, [1, 0].map(d => forma('redonda' + d, () => arvore('redonda', 0x2c5a2a, 0x93b54e, undefined, d))), 180, { min: 135, max: 260, livre: (x, z) => livre(x, z) && Math.abs(x) > 128 }); arvores(g, alt, [1, 0].map(d => forma('pinho' + d, () => pinheiro(0x1f4a30, 0x5f8f4a, false, d))), 120, { min: 170, max: 280, livre });
    grama(g, alt, 0x5c8a3d, 0xaebf66, 3600, { livre, h: 0.6 }); return juntas(nuvens(g, l, { n: 24 }), passaros(g, 5));
  } },
  base: { name: 'Base militar', luz: { dir: [0.4, 0.55, -0.6], top: 0x5b7f9e, horizon: 0xd2d2c2, chao: 0x7c7657, sol: 0xffe6bd, forca: 2.9, sombra: 1.35, veu: 0.9, fog: [110, 400] }, build(g, l) {
    const alt = (x, z, r = Math.hypot(x, z)) => -1.2 + passo(105, 190, r) * (fbm(x * 0.016, z * 0.016) * 24 - 5) + passo(200, 350, r) * crista(x * 0.008 + 9, z * 0.008) * 80;
    relevo(g, alt, (x, y, z, ny) => { const t = fbm(x * 0.03, z * 0.03); return mistura(mistura(0x837752, 0x6d7a45, passo(0.42, 0.6, t)), 0x6f6c62, passo(0.88, 0.7, ny)); });
    const o = new Obra(g); o.por(caixa(26, 0.3, 300, 0.05), 0x575a5e, 72, -1.16, 0); for (let i = 0; i < 22; i++) o.por(caixa(0.7, 0.06, 6, 0.01), 0xd8b341, 72, -0.99, -128 + i * 12);
    for (let i = 0; i < 4; i++) caca(o, 71, -72 + i * 46, -Math.PI / 2 - 0.35, 1.25, i % 2 ? 0x7f8a93 : 0x6f7a66, -1);
    for (let i = 0; i < 3; i++) hangar(o, -100, -52 + i * 40, Math.PI / 2, 0x66724e, 1.25);
    const oliva = 0x5f6a40, esc = 0x343830;
    for (const [x, z, r] of [[-30, -64, 0.3], [-8, -68, -0.25], [18, -63, 0.15], [-66, 56, 2]]) o.em(x, -1.2, z, r, 1.05, q => { // blindado
      for (const k of [-1, 1]) { q.por(caixa(1.3, 1.5, 8.4, 0.6, 3), esc, k * 2.2, 0.8, 0); for (let i = 0; i < 6; i++) q.por(cil(0.55, 0.55, 0.3, 16), 0x4b5138, k * 2.75, 0.75, -3 + i * 1.2, 0, 0, Math.PI / 2); q.por(caixa(1.5, 0.18, 8.6, 0.08), oliva, k * 2.2, 1.68, 0); }
      q.por(caixa(3.6, 1.3, 8, 0.4, 2), oliva, 0, 1.75, 0); q.por(torno([[0, 1.3], [1.1, 1.25], [1.9, 0.7], [2.1, 0], [0, 0]], 14), mistura(oliva, 0xffffff, 0.08), 0, 2.3, -0.4, 0, 0, 0, { sz: 1.15 });
      q.por(cil(0.17, 0.2, 5.6, 12), oliva, 0, 2.95, 4.2, 0, Math.PI / 2).por(cil(0.28, 0.28, 0.8, 12), esc, 0, 2.95, 6.8, 0, Math.PI / 2).por(cil(0.55, 0.55, 0.2, 14), esc, 0.6, 3.65, -0.7).por(cil(0.03, 0.03, 3, 6), esc, -1.1, 4.6, -1.6);
    });
    for (let i = 0; i < 10; i++) o.em(-42 + (i % 5) * 18, -1.2, i < 5 ? 66 : 84, 0, 1, q => { const s = new THREE.CylinderGeometry(4, 4, 10, 18, 1, true, -Math.PI / 2, Math.PI); s.rotateX(-Math.PI / 2); q.por(s, (a, b, c) => mistura(0x6d7349, 0x8a8a5c, onda(a * 0.7, c * 0.5)), 0, 0, 0, 0, 0, 0, { mat: 'duplo', sy: 0.9 }); q.por(new THREE.CircleGeometry(4, 18, 0, Math.PI), 0x585e3b, 0, 0, -4.9, 0, 0, 0, { mat: 'duplo', sy: 0.9 }); q.por(caixa(1.8, 2.4, 0.1, 0.05), 0x2f3324, 0, 1.2, -5, 0); });
    for (const [x, z] of [[-60, -74], [58, 78], [-104, 78], [106, -76]]) o.em(x, -1.2, z, Math.atan2(-x, -z), 1, q => { for (const a of [-2, 2]) for (const b of [-2, 2]) q.por(tubo([[a * 1.4, 0, b * 1.4], [a, 13, b]], 0.2, 0.2, 2, 6), 0x5b4a36); for (let i = 0; i < 4; i++) for (const k of [-1, 1]) q.por(tubo([[-2.6 + i * 0.16, 1 + i * 3, k * (2.6 - i * 0.16)], [2.5 - i * 0.16, 3.8 + i * 3, k * (2.5 - i * 0.16)]], 0.09, 0.09, 1, 5), 0x6b5840); q.por(caixa(6, 0.4, 6, 0.1), 0x6b5840, 0, 13, 0); for (const k of [-1, 1]) q.por(caixa(6, 1.3, 0.2, 0.05), oliva, 0, 13.8, k * 2.9).por(caixa(0.2, 1.3, 6, 0.05), oliva, k * 2.9, 13.8, 0); q.por(new THREE.ConeGeometry(5, 2.2, 4), 0x4a4f3a, 0, 17.6, 0, Math.PI / 4); for (const a of [-2, 2]) for (const b of [-2, 2]) q.por(cil(0.12, 0.12, 3.6, 6), 0x5b4a36, a, 15, b); q.por(cil(0.6, 0.45, 0.9, 14), 0xfff0c8, 0, 14.9, 3, 0, Math.PI / 2, 0, { mat: 'luz', k: 1.8 }); });
    // sacos de areia, caixotes e tambores
    const saco = new THREE.CapsuleGeometry(0.34, 0.75, 3, 8); saco.rotateZ(Math.PI / 2); saco.scale(1, 0.75, 1.1); const sacos = [];
    for (const [cx, cz, n, a0] of [[-22, -54, 26, 2.2], [20, -54, 26, 2.2], [0, 56, 26, -0.95]]) for (let h = 0; h < 4; h++) for (let i = 0; i < n; i++) { const a = a0 + (i + (h % 2) * 0.5) / n * 1.9; sacos.push([cx + Math.sin(a) * 9, -0.95 + h * 0.46, cz + Math.cos(a) * 4, 1, a, vario(0xb09a6c, 0x94835b)]); }
    muitos(g, cor(saco, 0xffffff), fosco(), sacos);
    for (let i = 0; i < 24; i++) { const [x, z] = [[-50, 58], [-54, -56], [54, -52]][i % 3], a = x + rnd(-6, 6), b = z + rnd(-4, 4); if (i % 2) o.por(caixa(1.7, 1.4, 1.7, 0.08), 0x6f6a42, a, -0.5, b, rnd(0, 3)).por(caixa(1.8, 0.14, 1.8, 0.05), 0x4d4b30, a, 0.1, b, 0); else o.por(torno([[0, 0], [0.55, 0], [0.58, 0.5], [0.55, 0.55], [0.58, 1], [0.55, 1.5], [0, 1.5]], 16), i % 4 ? 0x9a4a34 : 0x4c5a6b, a, -1.2, b, 0, 0, 0, { mat: 'metal' }); }
    const cerca = []; for (let i = 0; i < 90; i++) { const a = i / 90 * TAU; cerca.push([Math.sin(a) * 128, alt(Math.sin(a) * 128, Math.cos(a) * 128) + 1.6, Math.cos(a) * 128, 1, a]); }
    muitos(g, juntar([caixa(0.16, 4, 0.16, 0.03), ...[0, 1, 2, 3].map(i => caixa(9, 0.05, 0.05, 0.02).clone().translate(4.4, -1 + i * 0.8, 0))].map(q => cor(q.clone(), 0x7d8278)), ['color']), fosco(), cerca, { sombra: false });
    o.por(caixa(18, 9, 12, 0.3), 0x7a7d66, 0, 3.2, -104, 0, 0, 0, { ao: 0.35 }).por(caixa(12, 1.4, 0.2, 0.05), 0x263440, 0, 5, -97.9, 0, 0, 0, { mat: 'vidro' }).por(cil(1.2, 1.6, 5, 16), 0x62665a, 0, 10, -104); o.fim();
    const dish = new THREE.Group(), d = new Obra(dish); d.por(torno([[0, 0], [2.5, 0.35], [5, 1.4], [7.4, 3.3], [7.6, 3.2], [5.1, 1.2], [2.5, 0.1], [0, -0.3]], 32), 0xd4d8d6, 0, 0, 0, 0, 1.15, 0, { mat: 'duplo' }); for (let i = 0; i < 3; i++) { const a = i * 2.09; d.por(tubo([[Math.sin(a) * 5, 1.4, Math.cos(a) * 5], [0, 5, 0]], 0.1, 0.1, 1, 5), 0x7d8278, 0, 0, 0, 0, 1.15); } d.fim(); dish.position.set(0, 15.5, -104); g.add(dish);
    arvores(g, alt, [1, 0].map(d => forma('pinhoSeco' + d, () => pinheiro(0x33432b, 0x7d8552, false, d))), 240, { min: 138, max: 290 }); pedras(g, alt, 60, 0x77736a, 0x8b8560, { min: 100 }); grama(g, alt, 0x7a6f45, 0xb3a86a, 2600, { livre: x => Math.abs(x - 72) > 15 });
    return juntas(nuvens(g, l, { n: 22, luz: 0xf4f0e6 }), dt => { dish.rotation.y += dt * 0.7; }, fumaca(g, -170, 14, -120, 0x5d5a55, { alto: 60, tam: 6 }));
  } },
  oceano: { name: 'Oceano', luz: { dir: [-0.6, 0.6, 0.5], top: 0x1f69bd, horizon: 0xb5dbee, chao: 0x2b6c92, sol: 0xfff0d2, forca: 3.3, sombra: 1.3, veu: 0.7, fog: [150, 480] }, build(g, l) {
    const mar = agua(g, l, { y: -5.5, raso: 0x1f86a4, fundo: 0x0b4470, prof: () => 9, espuma: 0.8 }), o = new Obra(g), aco = 0x737d88, casco = 0x5a646f, vermelho = 0x8c3f34;
    // a arena fica numa plataforma sobre pilares
    o.por(caixa(108, 2.4, 96, 0.6, 2), 0x6e7681, 0, -2.45, 0, 0, 0, 0, { ao: 0.3 }).por(caixa(108.6, 0.5, 96.6, 0.2), 0xd8a72f, 0, -1.6, 0);
    for (const x of [-46, -16, 16, 46]) for (const z of [-40, 0, 40]) o.por(torno([[2.3, -12], [2.3, -1], [3.2, 1.4], [0, 1.4]], 18), (a, y) => y < -3.4 ? 0x4a5a4e : 0xc9973a, x, -5, z);
    for (const s of [-1, 1]) { for (let i = 0; i < 28; i++) o.por(cil(0.07, 0.07, 1.3, 6), 0xe2e5e8, s * 53.5, -0.6, -47 + i * 3.48).por(cil(0.07, 0.07, 1.3, 6), 0xe2e5e8, -53 + i * 3.93, -0.6, s * 47.4); for (const h of [-0.35, 0.02]) o.por(caixa(0.09, 0.09, 95, 0.03), 0xe2e5e8, s * 53.5, h, 0).por(caixa(107, 0.09, 0.09, 0.03), 0xe2e5e8, 0, h, s * 47.4); }
    /** casco com proa afilada: seções ao longo do comprimento */
    const navio = (L, B, D, sheer = 1.5) => { const N = 26, M = 8, pos = [], idx = []; for (let i = 0; i <= N; i++) { const t = i / N, w = B / 2 * Math.min(1, Math.pow(Math.max(0, 1 - t) * 3.2, 0.62)) * (0.82 + 0.18 * Math.min(1, t * 6)), z = (t - 0.5) * L; for (let j = 0; j <= M; j++) { const a = j / M, k = Math.abs(a * 2 - 1), y = -D + D * Math.pow(k, 1.6) + sheer * t * t * k; pos.push((a < 0.5 ? -1 : 1) * w * Math.pow(k, 0.32), y, z + (k * 0.5) * sheer * t * 2); } } for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } for (let i = 0; i < N; i++) { const a = i * (M + 1), b = a + M, c = a + M + 1, d = c + M; idx.push(a, c, b, b, c, d); } const k0 = pos.length / 3; for (let j = 0; j <= M; j++) pos.push(pos[j * 3], pos[j * 3 + 1], pos[j * 3 + 2]); for (let j = 1; j < M; j++) idx.push(k0, k0 + j + 1, k0 + j); const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(idx); const f = q.toNonIndexed(); f.computeVertexNormals(); return f; };
    const pintura = (x, y) => y < -6.2 ? vermelho : y < -5.7 ? 0x23272e : casco;
    const cg = new THREE.Group(), c = new Obra(cg); // porta-aviões
    c.por(navio(118, 26, 10, 2), pintura, 0, 2.5, 0, 0, 0, 0, { mat: 'duplo' }); { const s = new THREE.Shape(); [[-17, -60], [16, -60], [20, -20], [20, 30], [12, 60], [-8, 66], [-20, 34], [-24, 0], [-20, -30]].forEach(([a, b], i) => i ? s.lineTo(a, b) : s.moveTo(a, b)); const d = new THREE.ExtrudeGeometry(s, { depth: 1.2, bevelEnabled: true, bevelSize: 0.4, bevelThickness: 0.3, bevelSegments: 2 }); d.rotateX(Math.PI / 2); d.scale(1, 1, 1); c.por(d, (x, y) => y > 0 ? 0x43484f : aco, 0, 4.6, 0); }
    for (let i = 0; i < 12; i++) c.por(caixa(0.6, 0.06, 5, 0.01), 0xe9ecef, -4 - i * 0.75 + 4, 4.98, -50 + i * 9, -0.08); for (const k of [-1, 1]) c.por(caixa(0.35, 0.06, 116, 0.01), 0xd8b341, k * 9 - 3, 4.98, 0, -0.08);
    c.em(15, 4.8, 4, 0, 1, q => { q.por(caixa(6, 5, 18, 0.5, 2), aco, 0, 2.5, 0, 0, 0, 0, { ao: 0.2 }).por(caixa(5, 3.4, 11, 0.4, 2), 0x828c97, 0, 6.6, 1).por(caixa(5.4, 1.2, 9, 0.2), 0x24394c, 0, 7.6, 1.4, 0, 0, 0, { mat: 'vidro' }).por(caixa(4, 1, 8, 0.3), aco, 0, 8.9, 1).por(cil(0.25, 0.4, 11, 10), 0x9aa3ad, 0, 14, 0); for (const h of [12, 14.5, 17]) q.por(caixa(5 - (h - 12) * 0.6, 0.16, 0.3, 0.05), 0x9aa3ad, 0, h, 0); q.por(caixa(3.4, 1.6, 0.4, 0.15), 0xc4cad0, 0, 11, 0.6).por(new THREE.SphereGeometry(1.1, 16, 12), 0xe6e9ec, 0, 10.2, -4.5); });
    for (let i = 0; i < 5; i++) caca(c, -13, -34 + i * 14, 0.9, 0.72, i % 2 ? 0x8f9aa5 : 0x7d8994, 4.95); for (let i = 0; i < 3; i++) caca(c, 8, -46 + i * 11, -0.6, 0.72, 0x8f9aa5, 4.95); c.fim(); cg.traverse(m => { m.castShadow = false; }); cg.position.set(-118, 0, 14); cg.rotation.y = 0.16; g.add(cg);
    for (const [x, z, r, s] of [[116, 74, -0.7, 1], [96, -126, 1.2, 1], [-60, -170, 2, 0.9], [170, -20, 0.2, 1.2]]) o.em(x, 0, z, r, s, q => { // fragata
      q.por(navio(56, 10, 7.5, 2.4), (a, y) => y < -5 ? vermelho : y < -4.5 ? 0x23272e : aco, 0, 1, 0, 0, 0, 0, { mat: 'duplo' }); q.por(caixa(6.6, 3.4, 18, 0.5, 2), 0x8a949f, 0, 2.6, -4).por(caixa(5.4, 2.8, 7.5, 0.5, 2), 0x959fa9, 0, 5.6, -1).por(caixa(5.6, 0.9, 6, 0.2), 0x24394c, 0, 6.2, 0, 0, 0, 0, { mat: 'vidro' }).por(cil(1.1, 1.5, 4, 14), casco, 0, 6, -9.4, 0, -0.15).por(cil(0.18, 0.35, 9, 8), 0x9aa3ad, 0, 11, -2.6).por(caixa(3.4, 0.9, 0.3, 0.1), 0xc4cad0, 0, 13, -2.6);
      q.por(torno([[0, 1.5], [0.9, 1.3], [1.4, 0], [0, 0]], 16), 0x8a949f, 0, 1.7, 12).por(cil(0.14, 0.17, 4.4, 10), casco, 0, 2.6, 14.6, 0, Math.PI / 2 - 0.1);
    });
    for (const [x, z] of [[62, 30], [-64, -50], [58, -58], [-20, 76], [34, 82]]) o.por(torno([[0, -1], [1.1, -0.8], [1.3, 0], [1, 0.5], [0.35, 1], [0.25, 3], [0, 3]], 16), (a, y) => y > 0.5 && y < 1.6 ? 0xf0f0ee : 0xc4452f, x, -5.3, z).por(new THREE.SphereGeometry(0.3, 10, 8), 0xffd27a, x, -2, z, 0, 0, 0, { mat: 'luz', k: 2.4 });
    o.fim(); const ilha = (x, z, r = Math.hypot(x, z)) => -14 + passo(300, 420, r) * crista(x * 0.007 + 1, z * 0.007) * 74 * passo(0.45, 0.7, fbm(x * 0.004 + 3, z * 0.004)); relevo(g, ilha, (x, y, z, ny) => mistura(0x6f8a5c, 0x8d9aa2, passo(0.9, 0.7, ny)));
    return juntas(nuvens(g, l, { n: 26 }), passaros(g, 20, 0xe9edf0), (dt, now) => { cg.position.y = Math.sin(now / 1900) * 0.35; cg.rotation.z = Math.sin(now / 2600) * 0.006; mar.position.y = -5.5 + Math.sin(now / 1700) * 0.15; });
  } },
  cidade: { name: 'Cidade à noite', luz: { dir: [-0.45, 0.62, 0.65], top: 0x070b20, horizon: 0x3a3560, chao: 0x4a4a68, sol: 0xdfe6ff, forca: 2.3, sombra: 2.4, ceu: 0x8d97cc, estrelas: 0.8, nevoa: 0x2c2a4c, fog: [90, 380], exposicao: 1.15, reflexo: 1, contra: 0.9 }, build(g, l) {
    relevo(g, () => -1.25, () => 0x2b2f3b, { grao: 0.2 });
    const o = new Obra(g), P = 40, ruas = [-180, -140, -100, -60, 60, 100, 140, 180];
    for (const k of ruas) { o.por(caixa(11, 0.12, 420, 0.03), 0x23262f, k, -1.16, 0).por(caixa(420, 0.12, 11, 0.03), 0x23262f, 0, -1.17, k); for (let i = 0; i < 40; i++) o.por(caixa(0.25, 0.04, 3, 0.01), 0xd9c06a, k, -1.08, -195 + i * 10).por(caixa(3, 0.04, 0.25, 0.01), 0xd9c06a, -195 + i * 10, -1.08, k); }
    // prédios: janelas desenhadas pela placa, nítidas de perto e calmas de longe
    const list = [], topo = []; semente(41);
    for (let bx = -5; bx <= 5; bx++) for (let bz = -5; bz <= 5; bz++) { if (Math.abs(bx) < 2 && Math.abs(bz) < 2) continue; for (const [ox, oz] of [[-7.2, -7.2], [7.2, -7.2], [-7.2, 7.2], [7.2, 7.2]]) { if (rnd() < 0.12) continue; const x = bx * P + ox, z = bz * P + oz, d = Math.hypot(x, z); if (d > 225) continue; const h = rnd(11, 26) + passo(80, 170, d) * rnd(6, 52), w = rnd(10.5, 13), dd = rnd(10.5, 13), c = vario(0x4a4f6a, [0x6a5a5e, 0x4e6470, 0x5c5478][Math.floor(rnd(0, 3))]);
      list.push([x, h / 2 - 1.2, z, [w, h, dd], 0, c]); if (h > 24 && rnd() < 0.75) { const h2 = h * rnd(0.2, 0.45); list.push([x, h + h2 / 2 - 1.2, z, [w * 0.68, h2, dd * 0.68], 0, c]); topo.push([x, h + h2 - 1.2, z, w * 0.68, d]); } else topo.push([x, h - 1.2, z, w, d]); } }
    const m = new THREE.MeshLambertMaterial(); m.onBeforeCompile = sh => {
      sh.vertexShader = 'varying vec3 vB, vBn; varying vec3 vS;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 es = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vB = position * es + vec3(0.0, es.y * 0.5, 0.0); vBn = normal; vS = vec3(instanceMatrix[3].xz, es.y);');
      sh.fragmentShader = 'varying vec3 vB, vBn, vS; float hs(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (abs(vBn.y) < 0.5) {
          vec3 b = clamp(vB, vec3(-200.0), vec3(200.0)); // na borda do prédio a placa pode entregar uma posição absurda
          vec2 q = vec2(abs(vBn.x) > 0.5 ? b.z : b.x, b.y), cel = vec2(1.55, 2.3), id = floor(q / cel), f = abs(fract(q / cel) - 0.5), w = clamp(fwidth(q / cel), 1e-4, 4.0);
          vec2 vS2 = floor(vS.xy * 4.0 + 0.5); float tipo = hs(vec3(vS2, 1.0)); vec2 lim = tipo > 0.6 ? vec2(0.46, 0.30) : tipo > 0.3 ? vec2(0.32, 0.34) : vec2(0.26, 0.42);
          float jan = (1.0 - smoothstep(lim.x - w.x, lim.x + w.x, f.x)) * (1.0 - smoothstep(lim.y - w.y, lim.y + w.y, f.y)), longe = smoothstep(0.35, 1.0, max(w.x, w.y));
          float r = hs(vec3(id + vS2 * 3.1, abs(vBn.x) * 7.0 + 2.0)), aceso = step(0.68, r + hs(vec3(id.y, vS2)) * 0.12);
          vec3 cl = mix(vec3(1.0, 0.70, 0.36), vec3(0.62, 0.82, 1.0), step(0.82, fract(r * 57.0))) * (0.55 + 0.75 * fract(r * 91.0));
          jan = mix(jan, lim.x * lim.y * 4.0, longe) * smoothstep(0.5, 0.7, vS.z - b.y); aceso = mix(aceso, 0.36, longe);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.07, 0.12), jan); totalEmissiveRadiance += cl * jan * aceso * 0.95;
          diffuseColor.rgb *= 0.55 + 0.45 * smoothstep(0.0, 9.0, b.y); totalEmissiveRadiance += vec3(0.9, 0.5, 0.25) * exp(-max(b.y, 0.0) * 0.35) * 0.10;
        }`);
    };
    muitos(g, new THREE.BoxGeometry(1, 1, 1), m, list, { sombra: false, setores: 8 });
    for (const [x, y, z, w, d] of topo) { o.por(new THREE.BoxGeometry(w + 0.4, 0.7, w + 0.4), 0x3b3f55, x, y + 0.2, z); if (d < 150) { o.por(caixa(2.4, 1.4, 2, 0.15), 0x5a6072, x - w * 0.2, y + 1.1, z + 1.5); if (rnd() < 0.4) o.por(torno([[0, 3.2], [1.5, 2.2], [1.5, 0], [0, 0]], 14), 0x6a5446, x + w * 0.2, y + 1.6, z - 1.5); } if (rnd() < 0.35) o.por(cil(0.08, 0.2, 9, 6), 0x7d8494, x, y + 4.6, z).por(new THREE.SphereGeometry(0.35, 8, 6), 0xff3b2c, x, y + 9.2, z, 0, 0, 0, { mat: 'luz', k: 3.5 }); }
    // letreiros de néon nas fachadas viradas para a arena
    const neon = (t, c) => { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const k = cv.getContext('2d'); k.textAlign = 'center'; k.textBaseline = 'middle'; k.font = 'italic 900 84px "Arial Black",Arial,sans-serif'; k.lineWidth = 5; k.strokeStyle = c; k.strokeRect(8, 8, 496, 112); k.fillStyle = c; k.fillText(t, 256, 68, 470); const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; const mt = new THREE.MeshBasicMaterial({ map: tx, transparent: true, side: THREE.DoubleSide, depthWrite: false }); mt.color.setScalar(2); return mt; };
    for (const [t, c, x, y, z, r, w] of [['HOTEL', '#ff5fa2', -64.8, 13, -72, Math.PI / 2, 9], ['AERO BAR', '#4fe0ff', -26, 12, -66.2, 0, 11], ['CINEMA', '#ffc04a', 30, 14, -66.2, 0, 11], ['VÔLEI', '#7dff9a', 26, 12, 66.2, Math.PI, 10], ['RÁDIO 80', '#ff7a4a', -34, 14, 66.2, Math.PI, 12]]) { const s = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), neon(t, c)); s.position.set(x, y, z); s.rotation.y = r; g.add(s); }
    const postes = []; for (const k of [-60, 60]) for (let i = 0; i < 9; i++) { postes.push([k - Math.sign(k) * 6.4, -1.2, -96 + i * 24, 1, k > 0 ? Math.PI / 2 : -Math.PI / 2]); postes.push([-96 + i * 24, -1.2, k - Math.sign(k) * 6.4, 1, k > 0 ? 0 : Math.PI]); }
    const livreP = postes.filter(([x, , z]) => Math.abs(x) > 52.5 || Math.abs(z) > 46); muitos(g, juntar([cor(tubo([[0, 0, 0], [0, 7, 0], [0, 8.4, 0.8], [0, 8.6, 2.6]], 0.13, 0.08, 10, 6), 0x6a7284)], ['color']), fosco(), livreP);
    const lum = new THREE.SphereGeometry(0.4, 10, 6); lum.scale(1, 0.4, 1.6); lum.translate(0, 8.5, 2.7); muitos(g, cor(lum, new THREE.Color(0xffc987).multiplyScalar(3)), new THREE.MeshBasicMaterial({ vertexColors: true }), livreP, { sombra: false });
    const poca = new THREE.CircleGeometry(6.5, 20); poca.rotateX(-Math.PI / 2); { const p = poca.attributes.position, a = new Float32Array(p.count * 4); for (let i = 0; i < p.count; i++) a.set([1, 0.62, 0.3, i ? 0 : 0.32], i * 4); poca.setAttribute('color', new THREE.BufferAttribute(a, 4)); } muitos(g, poca, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), livreP.map(([x, , z, , r]) => [x + Math.sin(r) * 2.7, -1.02, z + Math.cos(r) * 2.7, 1]), { sombra: false });
    o.fim();
    // trânsito: faróis e lanternas
    const N = qtd(150), carros = new THREE.InstancedMesh(juntar([cor(caixa(1.9, 0.8, 4.2, 0.25).clone(), 0x3a4052), cor(new THREE.BoxGeometry(1.6, 0.7, 2.1).translate(0, 0.65, -0.2), 0x12161f), ...[-0.6, 0.6].flatMap(x => [cor(new THREE.BoxGeometry(0.45, 0.25, 0.15).translate(x, 0.05, 2.1), new THREE.Color(0xfff2d0).multiplyScalar(4)), cor(new THREE.BoxGeometry(0.45, 0.22, 0.15).translate(x, 0.05, -2.1), new THREE.Color(0xff2a18).multiplyScalar(3))])], ['color']), new THREE.MeshBasicMaterial({ vertexColors: true }), N), cs = Array.from({ length: N }, () => [Math.floor(rnd(0, 8)), rnd() < 0.5, rnd(-200, 200), rnd(9, 17), rnd() < 0.5 ? 1 : -1]); carros.frustumCulled = false; g.add(carros);
    // lua
    const lua = new THREE.Mesh(cor(new THREE.SphereGeometry(13, 40, 28), (x, y, z) => mistura(0xa9b4d2, 0xfaf6e8, passo(0.4, 0.58, fbm(x * 0.16 + 9, y * 0.16 + z * 0.1, 4)))), new THREE.MeshBasicMaterial({ fog: false, vertexColors: true })); lua.material.color.setScalar(1.3); lua.position.set(-150, 205, 217); g.add(lua);
    return () => { cs.forEach(([k, eixo, p0, v, s], i) => { const p = ((p0 + tempo.value * v * s + 200) % 400 + 400) % 400 - 200, lado = ruas[k] + s * 2.6 * (eixo ? 1 : -1); carros.setMatrixAt(i, eixo ? matriz(lado, -0.55, p, 1, 1, 1, s > 0 ? 0 : Math.PI) : matriz(p, -0.55, lado, 1, 1, 1, s * Math.PI / 2)); }); carros.instanceMatrix.needsUpdate = true; };
  } },
  neve: { name: 'Montanhas nevadas', luz: { dir: [0.7, 0.42, 0.5], top: 0x3d7cc0, horizon: 0xdbe6f2, chao: 0xb8c8de, sol: 0xffe3bd, forca: 2.7, sombra: 1.25, ceu: 0xa8c8f0, veu: 0.5, fog: [150, 600], exposicao: 0.78 }, build(g, l) {
    const lago = [-92, 78], alt = (x, z, r = Math.hypot(x, z)) => { const d = Math.hypot(x - lago[0], (z - lago[1]) * 1.3); return -1.2 + (plano(r) * (fbm(x * 0.02, z * 0.02) * 15 - 4) + passo(140, 300, r) * crista(x * 0.0085 + 4, z * 0.0085 + 1, 5) * 138) * passo(26, 52, d) - passo(34, 22, d) * 1.2; };
    relevo(g, alt, (x, y, z, ny) => mistura(0xeef3fa, mistura(0x65707f, 0x8b93a0, fbm(x * 0.05, y * 0.08)), passo(0.84, 0.66, ny + (fbm(x * 0.06, z * 0.06) - 0.5) * 0.18) * passo(6, 26, y)), { grao: 0.1 });
    const gelo = new THREE.Mesh(new THREE.CircleGeometry(33, 48), new THREE.MeshStandardMaterial({ color: 0x9cc6dc, roughness: 0.12, metalness: 0.1, envMapIntensity: 1.4 })); gelo.rotation.x = -Math.PI / 2; gelo.scale.y = 0.77; gelo.position.set(lago[0], -1.75, lago[1]); g.add(gelo);
    const livre = (x, z) => Math.hypot(x - lago[0], (z - lago[1]) * 1.3) > 36 && alt(x, z) < 60;
    arvores(g, alt, [1, 0].map(d => forma('pinhoNeve' + d, () => pinheiro(0x24483f, 0x4f7a63, true, d))), 520, { max: 250, livre, cores: [0xffffff, 0xdfe9f5], k: 0.008 }); arvores(g, alt, [1, 0].map(d => forma('pinhoFrio' + d, () => pinheiro(0x24483f, 0x5b8a70, false, d))), 120, { max: 200, livre });
    pedras(g, alt, 70, 0x737d8b, 0xf3f7fc, { livre }); const o = new Obra(g);
    for (const [x, z, r] of [[-64, -56, 0.8], [-78, -40, 1.2], [68, -58, -0.8], [74, 54, -2.3]]) cabana(o, x, alt(x, z), z, r, true);
    for (const [x, z] of [[-48, 57], [49, -56], [-30, -58], [57, 47], [22, 58]]) o.em(x, alt(x, z), z, Math.atan2(-x, -z), 1, q => { const w = 0xf6f9fd; q.por(pelota(2, 0.05, 2), w, 0, 1.1, 0, 0, 0, 0, { s: 1.5 }).por(pelota(2, 0.05, 2), w, 0, 3, 0, 0, 0, 0, { s: 1.05 }).por(pelota(2, 0.04, 2), w, 0, 4.4, 0, 0, 0, 0, { s: 0.72 }); q.por(new THREE.ConeGeometry(0.13, 0.9, 10), 0xe0782c, 0, 4.4, 1, 0, Math.PI / 2); for (const k of [-1, 1]) q.por(new THREE.SphereGeometry(0.09, 8, 6), 0x1c1f26, k * 0.24, 4.62, 0.66).por(tubo([[k * 0.9, 3.1, 0], [k * 1.7, 3.6, 0.2], [k * 2.2, 4.1, 0.1]], 0.07, 0.04, 6, 5), 0x5a4230); for (const y of [2.7, 3.1]) q.por(new THREE.SphereGeometry(0.1, 8, 6), 0x1c1f26, 0, y, 1.02); q.por(new THREE.TorusGeometry(0.66, 0.17, 8, 20), 0xb5493a, 0, 3.8, 0, 0, Math.PI / 2).por(torno([[0, 1.1], [0.5, 1.1], [0.55, 0.1], [0.95, 0.06], [0.95, 0], [0, 0]], 20), 0x2a2e38, 0, 4.95, 0); });
    o.fim(); pontos(g, 0xffffff, qtd(1500), 0.13, -4.2); return juntas(nuvens(g, l, { n: 18, luz: 0xffffff }), fumaca(g, -62, 7, -56, 0xdfe5ee, { n: 7, tam: 1.3, alto: 13, desvio: 4, vel: 0.09, opaca: 0.35 }), fumaca(g, 69, 7, -57, 0xdfe5ee, { n: 7, tam: 1.3, alto: 13, desvio: 4, vel: 0.08, opaca: 0.35 }));
  } },
  vulcao: { name: 'Vulcão', luz: { dir: [0.3, 0.6, -0.7], top: 0x1c0f1c, horizon: 0xa84a2c, chao: 0x5a2a1e, sol: 0xffdcc4, forca: 2.7, sombra: 2.1, ceu: 0xc4a4a0, nevoa: 0x7a3626, fog: [100, 400], exposicao: 1, reflexo: 0.8, contra: 1.2 }, build(g, l) {
    const V = [0, 205], rio = (x, z) => { const a = Math.atan2(x, z), r = Math.hypot(x, z); let d = 99; for (const [c, k, f] of [[0.62, 0.16, 0.035], [-0.7, 0.2, 0.03], [2.5, 0.25, 0.028], [-2.3, 0.22, 0.033]]) { let q = a - c - Math.sin(r * f) * k; q = Math.atan2(Math.sin(q), Math.cos(q)); d = Math.min(d, Math.abs(q) * r); } return d; };
    const alt = (x, z, r = Math.hypot(x, z)) => { const d = Math.hypot(x - V[0], z - V[1]) + (fbm(x * 0.04, z * 0.04) - 0.5) * 14, cone = d < 125 ? 118 * Math.pow(1 - d / 125, 1.55) : 0, cr = passo(17, 9, d) * 24; let h = -1.2 + plano(r) * (fbm(x * 0.022, z * 0.022) * 18 - 4) + passo(190, 340, r) * crista(x * 0.009 + 7, z * 0.009, 5) * 85 * passo(90, 150, d); h = Math.max(h, cone - 2 + h * 0.3) - cr; return r > 62 ? h - passo(6, 2.5, rio(x, z)) * passo(62, 72, r) * 1.6 * passo(200, 150, r) : h; };
    relevo(g, alt, (x, y, z, ny) => mistura(mistura(0x3c302e, 0x594642, fbm(x * 0.04, z * 0.04)), 0x7a4a3a, passo(30, 90, y) * 0.7), { grao: 0.34, facetas: false });
    // lava: rios no chão e escorrendo pelo cone, com crosta que se move
    const lm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, uniforms: { tempo, gr: { value: ruido() } }, vertexShader: 'attribute float borda; varying float vB; varying vec3 vW; void main() { vB = borda; vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `uniform sampler2D gr; uniform float tempo; varying float vB; varying vec3 vW; void main() { vec2 p = vW.xz * 0.035 + vec2(0.0, vW.y * 0.03); float a = texture2D(gr, p + tempo * vec2(0.006, 0.010)).r, b = texture2D(gr, p * 2.3 - tempo * vec2(0.008, 0.004)).g, k = a * 0.65 + b * 0.35, q = smoothstep(0.36, 0.62, k), e = smoothstep(0.0, 0.42, vB + (k - 0.5) * 0.5); vec3 c = mix(vec3(2.6, 0.62, 0.08), vec3(0.32, 0.05, 0.02), q); c += vec3(2.0, 1.3, 0.3) * smoothstep(0.42, 0.28, k); gl_FragColor = vec4(c, e);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
    const fita = (pts, larg) => { const pos = [], bo = [], idx = []; pts.forEach(([x, z], i) => { const [ax, az] = pts[Math.max(0, i - 1)], [bx, bz] = pts[Math.min(pts.length - 1, i + 1)], L = Math.hypot(bx - ax, bz - az) || 1, nx = (bz - az) / L, nz = -(bx - ax) / L, w = larg(i / (pts.length - 1)); for (let j = 0; j <= 4; j++) { const s = j / 2 - 1, X = x + nx * s * w, Z = z + nz * s * w; pos.push(X, alt(X, Z) + 0.7, Z); bo.push(1 - Math.abs(s)); } }); for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < 4; j++) { const a = i * 5 + j, b = a + 5; idx.push(a, a + 1, b, b, a + 1, b + 1); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('borda', new THREE.Float32BufferAttribute(bo, 1)); q.setIndex(idx); const o = new THREE.Mesh(q, lm); o.frustumCulled = false; lm.side = THREE.DoubleSide; g.add(o); };
    for (const [c, k, f] of [[0.62, 0.16, 0.035], [-0.7, 0.2, 0.03], [2.5, 0.25, 0.028], [-2.3, 0.22, 0.033]]) fita(Array.from({ length: 60 }, (_, i) => { const r = 66 + i * 1.9, a = c + Math.sin(r * f) * k; return [Math.sin(a) * r, Math.cos(a) * r]; }), t => 4.6 * Math.min(1, t * 8 + 0.2) * Math.min(1, (1 - t) * 5));
    for (const a of [2.6, 3.25, 3.8]) fita(Array.from({ length: 50 }, (_, i) => { const d = 10 + i * 1.75, b = a + Math.sin(d * 0.07 + a * 5) * 0.13; return [V[0] + Math.sin(b) * d, V[1] + Math.cos(b) * d]; }), t => (2.2 + t * 2.6) * Math.min(1, (1 - t) * 4 + 0.1));
    const lago = new THREE.Mesh(new THREE.SphereGeometry(13, 24, 8, 0, TAU, 0, 0.9), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.85, 0.15), fog: false })); lago.scale.y = 0.5; lago.position.set(V[0], 84, V[1]); g.add(lago);
    pedras(g, alt, 200, 0x352b2a, 0x5b4944, { tam: [0.6, 4.6], livre: (x, z) => rio(x, z) > 7 });
    const o = new Obra(g); for (const [x, z] of lugares(26, { min: 62, max: 150, livre: (a, b) => rio(a, b) > 8 })) { const h = rnd(5, 16); for (let i = 0; i < 5; i++) { const a = i * 1.26; o.por(new THREE.CylinderGeometry(0.9, 1.1, h * (0.5 + rnd() * 0.6), 6), vario(0x3b3130, 0x57474a), x + Math.sin(a) * 1.5, alt(x, z) + h * 0.2, z + Math.cos(a) * 1.5, rnd(0, 1), 0.06 * (i - 2), 0, { ao: 0.4 }); } }
    // árvores queimadas
    const seca = juntar([tubo([[0, -0.4, 0], [0.2, 2.4, 0], [-0.1, 4.6, 0.2], [0.3, 6.6, 0]], 0.32, 0.05, 8, 6), tubo([[0.15, 2.4, 0], [1.2, 3.7, 0.2], [1.5, 5, 0.1]], 0.14, 0.03, 5, 5), tubo([[-0.05, 3.4, 0.1], [-1.1, 4.4, -0.3], [-1.3, 5.6, -0.2]], 0.12, 0.03, 5, 5), tubo([[0, 4.6, 0.2], [0.4, 5.3, 1], [0.3, 6.2, 1.3]], 0.09, 0.02, 4, 5)].map(q => cor(q, 0x2a2120)), ['color']); muitos(g, seca, fosco(), lugares(qtd(110), { min: 56, max: 160, livre: (x, z) => rio(x, z) > 7 }).map(([x, z]) => [x, alt(x, z), z, rnd(0.7, 1.5), rnd(0, TAU)]));
    o.fim(); pontos(g, 0xff8a3a, qtd(420), 0.09, 3.4, [170, 46, 190], { soma: true, k: 2.6 }); return fumaca(g, V[0], 92, V[1], 0x57423f, { n: 20, tam: 17, alto: 95, desvio: 60, vel: 0.02 });
  } },
  ilha: { name: 'Ilha tropical', luz: { dir: [0.45, 0.78, 0.4], top: 0x1d78cf, horizon: 0xbfe6f0, chao: 0xb9a878, sol: 0xfff0d0, forca: 3.4, sombra: 1.3, veu: 0.55, fog: [150, 470], exposicao: 0.86 }, build(g, l) {
    const raio = (x, z) => { const a = Math.atan2(x, z); return 98 + Math.sin(a * 3 + 1) * 10 + Math.sin(a * 5) * 6 + Math.sin(a * 2 + 4) * 9; };
    const alt = (x, z, r = Math.hypot(x, z)) => { const b = raio(x, z); let h = -1.2 + passo(64, 80, r) * (fbm(x * 0.05, z * 0.05) - 0.45) * 3 * passo(b, b - 14, r) - passo(b - 6, b + 34, r) * 15; const m = Math.hypot(x + 40, z - 84); h += passo(34, 6, m) * passo(56, 70, r) * 17 * (0.7 + fbm(x * 0.06, z * 0.06) * 0.6); return h + passo(250, 390, r) * crista(x * 0.008 + 3, z * 0.008 + 2) * 120 * passo(0.47, 0.66, fbm(x * 0.007 + 8, z * 0.007)); };
    relevo(g, alt, (x, y, z, ny) => { const r = Math.hypot(x, z), verde = passo(0.46, 0.56, fbm(x * 0.03 + 2, z * 0.03)) * passo(raio(x, z) - 10, raio(x, z) - 24, r) + passo(2, 5, y); return mistura(mistura(0xdcc08a, 0xf0dcae, fbm(x * 0.05, z * 0.05)).lerp(new THREE.Color(0xb59a68), passo(-2.2, -3.4, y)), mistura(0x4c8a3f, 0x86a94c, fbm(x * 0.04, z * 0.04 + 9)), Math.min(1, verde)).lerp(new THREE.Color(0x7d7a6c), passo(0.82, 0.66, ny) * passo(4, 9, y)); }, { grao: 0.2 });
    agua(g, l, { y: -2.9, raso: 0x4fd0cc, fundo: 0x0f6fa6, prof: (x, z, r) => r > 220 ? 10 : Math.max(0, -2.9 - alt(x, z)), espuma: 0.9 });
    const terra = (x, z) => alt(x, z) > -2.4;
    muitos(g, forma('palmeira', palmeira), folha(0.012), lugares(qtd(120), { min: 58, max: 112, livre: terra, junto: 4 }).map(([x, z]) => [x, alt(x, z), z, rnd(0.75, 1.25), rnd(0, TAU), vario(0xffffff, 0xe8e6b8)]));
    muitos(g, forma('moitaT', () => arvore('moita', 0x2c6638, 0x8cc04e)), folha(0.03), lugares(qtd(170), { min: 50, max: 104, livre: (x, z) => alt(x, z) > -1.7, junto: 4 }).map(([x, z]) => [x, alt(x, z), z, rnd(0.7, 1.7), rnd(0, TAU)]));
    grama(g, alt, 0x4c8a3f, 0xa9c45e, 2400, { livre: (x, z) => alt(x, z) > -1.6, max: 100 }); flores(g, alt, [0xe8608c, 0xf3b23c, 0xf6efe4, 0xe25a3c], 420, (x, z) => alt(x, z) > -1.6); pedras(g, alt, 70, 0x77736a, 0x9a9680, { min: 60, max: 130, tam: [0.6, 3] });
    const o = new Obra(g);
    for (const [x, z, r] of [[-66, -50, 0.9], [66, -54, -0.8], [70, 44, -2.2]]) o.em(x, alt(x, z), z, r, 1.1, q => { // cabana de palha sobre estacas
      for (const a of [-2.4, 2.4]) for (const b of [-2, 2]) q.por(cil(0.16, 0.2, 5.6, 8), 0x7d5c3c, a, 2, b); q.por(caixa(6, 0.3, 5, 0.08), 0x9a7650, 0, 0.8, 0); for (let i = 0; i < 3; i++) q.por(new THREE.ConeGeometry(4.9 - i * 1.25, 1.9, 16, 1, true), i % 2 ? 0xc2a05c : 0xae8b4c, 0, 5 + i * 0.95, 0, i * 0.2, 0, 0, { mat: 'duplo' }); q.por(caixa(5, 1.1, 0.3, 0.08), 0xa8825a, 0, 1.6, 2.2).por(caixa(5.4, 0.14, 0.8, 0.05), 0xc79f6e, 0, 2.2, 2.3).por(caixa(5, 3, 0.2, 0.05), 0x8d6a46, 0, 2.4, -2.1); });
    for (let i = 0; i < 16; i++) { const [x, z] = lugares(1, { min: 60, max: 96, livre: (a, b) => alt(a, b) > -1.9 && alt(a, b) < 0.4 })[0] ?? [0, -999]; if (z < -900) continue; const c = [0xd9543f, 0x3d86b8, 0xe0a93a, 0x4a9a7c][i % 4]; o.em(x, alt(x, z), z, rnd(0, TAU), 1, q => { q.por(new THREE.ConeGeometry(2.5, 0.95, 12, 1, true), (a, b, d) => Math.floor((Math.atan2(a, d) + 3.2) / 0.5236) % 2 ? c : 0xf4f0e6, 0, 3.4, 0, 0, 0.12, 0, { mat: 'duplo' }).por(cil(0.06, 0.06, 3.9, 6), 0xe8e4da, 0, 1.7, 0, 0, 0.12); for (const k of [-1.2, 1.2]) q.por(caixa(0.9, 0.12, 2.2, 0.05), c, k, 0.45, 0.2).por(caixa(0.9, 0.12, 1.1, 0.05), c, k, 0.75, -1.25, 0, 0.6).por(caixa(0.8, 0.35, 0.1, 0.03), 0xe8e4da, k, 0.2, 1).por(caixa(0.8, 0.35, 0.1, 0.03), 0xe8e4da, k, 0.2, -0.7); }); }
    const barcos = new THREE.Group(), b = new Obra(barcos); // veleiros
    for (const [x, z, r, c] of [[150, 40, 0.5, 0xc4553d], [-150, -60, 2, 0x2f6fb0], [60, -165, 1, 0xe0a93a], [-110, 150, -0.6, 0x3c8a6a]]) b.em(x, -2.7, z, r, 1.3, q => { q.por(torno([[0, -5.5], [0.7, -5], [1.5, -2.5], [1.7, 0], [1.3, 3], [0, 6]], 20), (a, y, d) => d > 0.4 ? c : 0xf2f0ea, 0, 0.7, 0, 0, Math.PI / 2, 0, { sz: 0.75 }); q.por(caixa(2.3, 0.14, 7.4, 0.06), 0xb98d5c, 0, 1.15, -0.8).por(cil(0.09, 0.13, 13, 8), 0xd9d4c6, 0, 7, 0.6); const v = (p, d) => { const f = new THREE.BufferGeometry(), N = 8, pos = [], id = []; for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const t = i / N, u = j / N; pos.push(Math.sin(u * Math.PI) * Math.sin(t * 2.6 + 0.3) * 0.9, 2 + t * p, d * u * (1 - t * 0.97)); } for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const k = i * (N + 1) + j; id.push(k, k + 1, k + N + 1, k + N + 1, k + 1, k + N + 2); } f.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); f.setIndex(id); f.computeVertexNormals(); return f; }; q.por(v(11, -5.2), 0xf6f3ec, 0, 0, 0.5, 0, 0, 0, { mat: 'duplo' }).por(v(9.5, 4.3), c, 0, 0, 0.9, 0, 0, 0, { mat: 'duplo' }); });
    b.fim(); g.add(barcos); // píer
    for (let i = 0; i < 26; i++) o.por(caixa(3.6, 0.18, 1, 0.05), i % 2 ? 0xa37f56 : 0x957149, 4, -1.6, -84 - i * 1.1); for (let i = 0; i < 7; i++) for (const k of [-1, 1]) o.por(cil(0.2, 0.2, 5, 8), 0x7d5c3c, 4 + k * 1.7, -3, -85 - i * 4.4);
    o.fim(); return juntas(nuvens(g, l, { n: 20 }), passaros(g, 15, 0xeef1f2), (dt, now) => { barcos.position.y = Math.sin(now / 900) * 0.2; });
  } },
  espaco: { name: 'Espaço', arquibancada: false, luz: { dir: [0.55, 0.55, -0.62], top: 0x05060f, horizon: 0x0b1024, chao: 0x101a34, sol: 0xfff0dc, forca: 3.4, sombra: 1.1, ceu: 0x8fa2de, estrelas: 1.6, nebulosa: 0.38, nevoa: 0x070a18, fog: [200, 900], exposicao: 1, reflexo: 1, contra: 1.1 }, build(g, l) {
    const sun = new THREE.Vector3(...l.dir).normalize(), o = new Obra(g);
    const planeta = (x, y, z, r, cores, faixas, atm, s = 1) => {
      const cols = cores.map(c => new THREE.Color(c));
      const W = 512, H = 256, px = new Uint8Array(W * H * 4), k = new THREE.Color();
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const th = (1 - j / (H - 1)) * Math.PI, ph = i / W * TAU, a = -Math.cos(ph) * Math.sin(th), b = Math.cos(th), c = Math.sin(ph) * Math.sin(th);
        const n = fbm(a * 2.4 + 15 + s, b * (faixas ? 9 : 2.4) + c * (faixas ? 0.7 : 2.4) + 9, 5), nu = faixas ? 0 : passo(0.55, 0.7, fbm(a * 3.5 + c + 40, b * 6 + c * 2 + 30, 4)) * 0.8;
        k.copy(cols[0]).lerp(cols[1], faixas ? onda(b * 9 + n * 1.6 + 30, s) * 0.8 + n * 0.2 : passo(0.5, 0.535, n)).multiplyScalar(0.8 + n * 0.4).lerp(cols[2], faixas ? passo(0.6, 0.75, n) : Math.max(nu, passo(0.8, 0.92, Math.abs(b) + n * 0.12)));
        px.set([k.r * 255, k.g * 255, k.b * 255, 255].map(v => Math.min(255, v)), (j * W + i) * 4);
      }
      const map = new THREE.DataTexture(px, W, H); map.wrapS = THREE.RepeatWrapping; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.needsUpdate = true;
      const geo = new THREE.SphereGeometry(r, 56, 36);
      const m = new THREE.ShaderMaterial({ fog: false, uniforms: { sun: { value: sun }, atm: { value: new THREE.Color(atm) }, map: { value: map } }, vertexShader: 'varying vec3 vN, vV; varying vec2 vU; void main() { vU = uv; vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: `uniform vec3 sun, atm; uniform sampler2D map; varying vec3 vN, vV; varying vec2 vU; void main() { vec3 vC = texture2D(map, vU).rgb, n = normalize(vN); float d = dot(n, sun), k = smoothstep(-0.12, 0.55, d), f = pow(1.0 - clamp(dot(n, vV), 0.0, 1.0), 2.6); gl_FragColor = vec4(vC * (k * 1.25 + 0.012) + atm * f * smoothstep(-0.35, 0.5, d) * 1.5, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
      m.map = map; const p = new THREE.Mesh(geo, m); p.position.set(x, y, z); g.add(p);
      const h = new THREE.Mesh(new THREE.SphereGeometry(r * 1.09, 48, 32), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, uniforms: { sun: { value: sun }, atm: { value: new THREE.Color(atm) } }, vertexShader: 'varying vec3 vN, vV; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: `uniform vec3 sun, atm; varying vec3 vN, vV; void main() { vec3 n = normalize(vN); float f = pow(clamp(-dot(n, vV) * 2.4, 0.0, 1.0), 2.5) * smoothstep(-0.4, 0.5, dot(n, sun)); gl_FragColor = vec4(atm * f * 0.9, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); h.position.copy(p.position); g.add(h); return p;
    };
    const terra = planeta(-190, 70, 330, 95, [0x1c3f6e, 0x66784a, 0xe4eaf0], false, 0x5aa8ff), gig = planeta(-320, 120, -230, 62, [0xc98f62, 0xe6c9a0, 0x9c5a40], true, 0xffb27a, 4), lua = planeta(260, 150, 190, 20, [0x8a8f9c, 0xb9bdc6, 0xd9dce2], false, 0x99a5c0, 8);
    const anel = new THREE.RingGeometry(80, 128, 96, 10); { const p = anel.attributes.position, c = new Float32Array(p.count * 4); for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getY(i)), v = onda(r * 0.42, 3), k = mistura(0xa98a6a, 0xecd9b8, v); c.set([k.r, k.g, k.b, passo(80, 86, r) * passo(128, 118, r) * (0.25 + v * 0.65)], i * 4); } anel.setAttribute('color', new THREE.BufferAttribute(c, 4)); } const an = new THREE.Mesh(anel, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false })); an.position.copy(gig.position); an.rotation.set(1.25, 0.35, 0); g.add(an);
    // estação que sustenta a arena
    const casco = 0x8e97a6, escuro = 0x3a4150;
    o.por(torno([[0, -9], [14, -9], [22, -6.5], [44, -3.2], [54, -2], [55, -1.4], [54, -1.2], [0, -1.2]], 8), (x, y) => y < -5 ? escuro : 0x6f7888, 0, 0, 0, Math.PI / 8);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; o.por(caixa(36, 0.35, 0.5, 0.1), i > 1 && i < 6 ? 0xf0782a : 0x3a8cf0, Math.sin(a) * 50.2, -1.05, Math.cos(a) * 50.2, a, 0, 0, { mat: 'luz', k: 1.6 }); o.por(caixa(2, 1.6, 34, 0.3), 0x6b7484, Math.sin(a + 0.39) * 34, -4.6, Math.cos(a + 0.39) * 34, a + 0.39, 0.12, 0, { mat: 'metal' }); }
    o.por(torno([[0, -44], [2, -44], [2.6, -40], [2.6, -30], [5, -26], [6, -18], [4, -14], [4, -8], [0, -8]], 24), casco, 0, 0, 0, 0, 0, 0, { mat: 'metal' }); o.por(new THREE.TorusGeometry(15, 1.8, 14, 48), 0xc6ccd6, 0, -24, 0, 0, Math.PI / 2, 0, { mat: 'metal' }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; o.por(cil(0.6, 0.6, 12, 10), escuro, Math.sin(a) * 9, -24, Math.cos(a) * 9, a, Math.PI / 2, 0, { mat: 'metal' }); }
    for (const s of [-1, 1]) { // painéis solares e módulos
      o.por(cil(0.7, 0.7, 44, 10), 0x6b7484, s * 70, -4, 0, 0, 0, Math.PI / 2, { mat: 'metal' }); for (let i = 0; i < 3; i++) for (const k of [-1, 1]) { const x = s * (66 + i * 11.5); o.por(caixa(9.6, 0.2, 24, 0.05), 0x23407c, x, -3.6, k * 15, 0, 0, s * 0.12, { mat: 'vidro' }).por(caixa(10, 0.1, 24.4, 0.04), 0xc9b27a, x, -3.72, k * 15, 0, 0, s * 0.12, { mat: 'metal' }); for (let j = 1; j < 6; j++) o.por(caixa(9.6, 0.05, 0.12, 0.02), 0xaebbd6, x, -3.47, k * (3 + j * 4), 0, 0, s * 0.12); }
      o.em(0, -2, s * 66, 0, 1, q => { q.por(new THREE.CapsuleGeometry(4.4, 9, 8, 28), 0xd2d7df, 0, 0, 0, 0, 0, Math.PI / 2, { mat: 'liso' }); for (const x of [-4.6, 0, 4.6]) q.por(new THREE.TorusGeometry(4.5, 0.28, 8, 36), escuro, x, 0, 0, Math.PI / 2, 0, 0, { mat: 'metal' }); for (let i = 0; i < 5; i++) q.por(cil(0.55, 0.55, 0.3, 16), 0xffd79a, -4.4 + i * 2.2, 1.6, -s * 4.1, 0, Math.PI / 2 - s * 0.35, 0, { mat: 'luz', k: 1.7 }); q.por(caixa(5, 2.6, 12, 0.5, 2), 0x8e97a6, 0, -0.6, -s * 9, 0, 0, 0, { mat: 'metal' }); q.por(torno([[0, 0], [1.5, 0.2], [3, 1.1], [3.1, 1], [1.5, 0], [0, -0.2]], 24), 0xe6e9ee, 3, 5.4, 0, 0, s * 0.7, 0, { mat: 'duplo' }).por(cil(0.12, 0.2, 6, 8), 0x9aa3ad, -4, 6.6, 0); });
    }
    o.fim(); // cinturão de asteroides
    const ast = new THREE.Group(); [3, 11, 19].forEach(k => muitos(ast, pedra(0x5a5662, 0x8f8a94, k, 2), fosco({ fog: false }), Array.from({ length: qtd(70) }, () => { const a = rnd(0, TAU), r = rnd(95, 210), s = rnd(0.8, 6) * (rnd() < 0.12 ? 2.4 : 1); return [Math.sin(a) * r, rnd(-34, 26) + Math.sin(a * 2) * 12, Math.cos(a) * r, [s, s * rnd(0.7, 1), s * rnd(0.8, 1.3)], rnd(0, TAU), undefined, rnd(0, TAU)]; }), { sombra: false })); g.add(ast);
    return dt => { terra.rotation.y += dt * 0.012; gig.rotation.y += dt * 0.02; lua.rotation.y += dt * 0.01; ast.rotation.y += dt * 0.004; };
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
/** monta o cenário; devolve o mapa se algo mudou, para a luz acompanhar */
export function setMap(scene, id, nivel = detalhe) {
  if (!MAPS[id]) id = 'espaco';
  if (current?.id === id && nivel === detalhe) return null;
  detalhe = nivel;
  if (current) {
    scene.remove(current.group);
    current.group.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
  }
  const m = MAPS[id], group = new THREE.Group();
  semente(1 + MAP_IDS.indexOf(id) * 977);
  const update = m.build(group, m.luz);
  scene.add(group);
  current = { id, group, update };
  return m;
}
export function updateMap(dt, now) { current?.update?.(dt, now); }
