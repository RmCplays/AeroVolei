// Aviões da loja do Roblox: 15 modelos e um jato de combate, feitos em código. São só aparência; a caixa de colisão sai das medidas de cada um.
// Coordenadas do jogo: nariz em +z, para cima +y. Tudo precisa caber em |x| e |z| até 2.7 e y de -1 a 1.7, que é onde as pinturas são projetadas.
import * as THREE from 'three';
import { surface, wingShape, wingGeo } from '../../src/skins.js';

const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
const ESC = 0x171c27, ACO = 0xaeb7c6, ESCURO2 = 0x2b313d, LATAO = 0xb98f4a, QUEIMADO = 0x6d5a4c, BRANCO = 0xe9ebee;
/** ponta arredondada: linhas de perfil de z até z + d */
const bico = (z, d, rx, ry, cy, dc = 0, pot = 2) => [0.35, 0.62, 0.82, 0.94, 1].map(t => { const k = Math.max(0.012, (1 - t ** pot) ** (1 / 2)); return [z + d * t, rx * k, ry * k, cy + dc * t * t]; });
const cauda = (z, d, rx, ry, cy, dc = 0, pot = 2) => bico(z, -d, rx, ry, cy, dc, pot).reverse();

export class Modelo {
  constructor() { this.partes = []; this.tampas = []; this.helices = []; this.jatos = []; this.luzes = []; this.linhas = { corpo: [], asas: [] }; this.rastros = [2.5, 0.1, 0]; this.alto = 2.4; this.cab = { dy: 0, z: 0.24 }; }
  /** tipo: corpo, pontas, filete, anel, metal, escuro ou luz. o: { p: posição, r: giro, e: escala, cor, carta: 't'|'l', topo: ponto da pintura de cima, [x, z], para cada vértice } */
  por(tipo, geo, o = {}) {
    const m = new THREE.Matrix4().compose(V(...(o.p ?? [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r ?? [0, 0, 0]), o.ordem ?? 'XYZ')), V(...(o.e ?? [1, 1, 1])));
    this.partes.push({ tipo, geo, m, cor: o.cor, carta: o.carta, topo: o.topo, ang: geo.userData.ang, nv: geo.userData.nv, nariz: geo.userData.nariz }); return this;
  }
  /** fuselagem por perfis [z, meia largura, meia altura, centro y]; quad deixa a seção mais quadrada. Ponta que fica aberta é fechada no fim (fechar).
      nariz: a partir deste z (onde há um anel) as pinturas contínuas são coladas de frente, sem esticar no bico */
  casco(tipo, perfil, { x = 0, y = 0, a0 = -PI, a1 = PI, cresce = 0, quad = 1, sub = 4, nv = 34, cor, z0 = -9, z1 = 9, vinco = 0, nariz } = {}) {
    const at = j => perfil[clamp(j, 0, perfil.length - 1)], ler = q => { const i = Math.min(perfil.length - 2, Math.floor(q)), t = q - i, k = n => cr(at(i - 1)[n], at(i)[n], at(i + 1)[n], at(i + 2)[n], t); return [at(i)[0] + (at(i + 1)[0] - at(i)[0]) * t, Math.max(0.004, k(1)), Math.max(0.004, k(2)), k(3)]; };
    const qs = []; for (let i = 0; i <= (perfil.length - 1) * sub; i++) { const q = i / sub, z = ler(q)[0]; if (z >= z0 - 1e-6 && z <= z1 + 1e-6) qs.push(q); }
    const nu = qs.length - 1, sup = (s, p) => Math.sign(s) * Math.abs(s) ** p;
    const g = surface(nu, nv, (u, v) => { const [z, rx, ry, cy] = ler(qs[Math.round(u * nu)]), a = a0 + (a1 - a0) * v, c = Math.cos(a), s = Math.sin(a), baixo = c < 0 ? 1 + vinco * (1 - Math.abs(s)) : 1; return [x + sup(s, quad) * (rx + cresce), y + cy + sup(c, quad) * (ry + cresce) * baixo, z]; });
    if (tipo === 'corpo' || tipo === 'pontas') g.userData.ang = Float32Array.from({ length: (nu + 1) * (nv + 1) }, (_, k) => a0 + (a1 - a0) * (k % (nv + 1)) / nv);
    if (g.userData.ang) g.userData.nv = nv;
    if (nariz !== undefined && g.userData.ang) {
      const n = nv + 1, topo = new Float32Array((nu + 1) * n * 2), P = qs.map(ler); let rho = P[nu][1];
      for (let i = nu; i >= 0; i--) { if (i < nu) rho += Math.hypot(P[i + 1][0] - P[i][0], (P[i + 1][1] + P[i + 1][2] - P[i][1] - P[i][2]) / 2); for (let j = 0; j < n; j++) { const a = a0 + (a1 - a0) * j / nv; topo.set([Math.sin(a) * rho, 1.1 + Math.cos(a) * rho], (i * n + j) * 2); } }
      g.userData.nariz = { z: nariz, topo };
    }
    if (a1 - a0 > 6.28) for (const [i, d] of [[0, -1], [nu, 1]]) {
      const [z, rx, ry, cy] = ler(qs[i]); if (rx < 0.02 || ry < 0.015) continue;
      const p = g.attributes.position, pos = [x, y + cy, z - d * 0.03], idx = [], b = i * (nv + 1); for (let j = 0; j <= nv; j++) pos.push(p.getX(b + j), p.getY(b + j), z - d * 0.03); for (let j = 1; j <= nv; j++) idx.push(0, ...(d > 0 ? [j + 1, j] : [j, j + 1]));
      const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); t.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, k) => (k % 3 === 2 ? d : 0)), 3)); t.setIndex(idx);
      this.tampas.push([x, y + cy, z, d, tipo, t, { cor, topo: Float32Array.from({ length: pos.length / 3 * 2 }, (_, k) => { const v = k >> 1; return k & 1 ? clamp(z, -2, 2) + pos[v * 3 + 1] - y - cy : pos[v * 3]; }) }]);
    }
    this.por(tipo, g, { cor }); if (tipo === 'corpo') this.linhas.corpo.push({ x, y, ler, n: perfil.length - 1 });
    return z => { let q = 0; for (let i = 0; i < perfil.length - 1; i++) if (z >= perfil[i][0]) q = i + clamp((z - perfil[i][0]) / (perfil[i + 1][0] - perfil[i][0]), 0, 0.9999); return ler(q); };
  }
  /** par de asas. corte: onde começa a cor das pontas (1 = nenhuma) */
  asa(o, { corte = 0.74, lados = [1, -1], filete = true, x = 0, z = 0, cor = 'corpo', linhas = true } = {}) {
    const f = wingShape({ thick: 0.085, dihedral: 0, fillet: 0.3, taper: 0.6, ...o });
    for (const l of lados) {
      const p = { p: [x, 0, z], carta: 't' };
      this.por(cor, wingGeo(f, 0, corte, l), p); if (corte < 1) { this.por('pontas', wingGeo(f, corte, 1, l), p); if (filete) this.por('filete', wingGeo(f, corte - 0.03, corte + 0.004, l), { p: [x, 0.006, z] }); }
    }
    if (linhas) this.linhas.asas.push({ f, x, z }); return this;
  }
  /** leme: a asa em pé. tomba: inclina para fora (para lemes duplos); baixo: aponta para baixo; dobra: ponta de asa virada para cima, com a pintura da asa */
  leme(o, { x = 0, y = 0, z = 0, tomba = 0, baixo = false, corte = 0.7, dobra } = {}) {
    const f = wingShape({ y: 0, thick: 0.08, dihedral: 0, fillet: 0.35, taper: 0.5, ...o }), r = [0, 0, (baixo ? -PI / 2 : PI / 2) - tomba];
    const q = g => ({ p: [x, y, z], r, ...(dobra ? { topo: this.abrir(g, l => Math.sign(x) * (Math.abs(x) - l), z) } : { carta: 'l' }) });
    if (corte > 0) { const g = wingGeo(f, 0, corte, 1); this.por('corpo', g, q(g)); } if (corte < 1) { const g = wingGeo(f, corte, 1, 1); this.por('pontas', g, q(g)); }
    { const g = surface(12, 1, (i, j) => { const w = f(0), u = Math.min(0.999, i); return [w.x, w.y + (j ? -1 : 1) * w.t * 0.5 * Math.sin(Math.PI * Math.sqrt(u)), w.lead - w.c * i]; }); this.por(corte > 0 ? 'corpo' : 'pontas', g, q(g)); } // fecha a raiz, que pode aparecer por baixo
    return this;
  }
  /** tampa as pontas abertas, menos as que já têm um fundo escuro por dentro (bocas de motor e bocais) */
  fechar() {
    const p = new THREE.Vector3(), fundos = this.partes.filter(q => q.tipo === 'escuro').map(q => { q.geo.computeBoundingBox(); return q.geo.boundingBox.getCenter(p.clone()).applyMatrix4(q.m); });
    for (const [x, y, z, d, ...q] of this.tampas) if (!fundos.some(f => Math.hypot(f.x - x, f.y - y) < 0.12 && (f.z - z) * d < -0.016 && Math.abs(f.z - z) < 0.35)) this.por(...q); return this;
  }
  /** pintura de uma asa em pé: a mesma da asa deitada, com x na posição dada por fx(distância da raiz) */
  abrir(g, fx, z = 0) { const p = g.attributes.position; return Float32Array.from({ length: p.count * 2 }, (_, k) => (k & 1 ? p.getZ(k >> 1) + z : fx(p.getX(k >> 1)))); }
  /** cabine: fundo escuro e borda assentados em h(x, z), a altura da superfície */
  cabine(z, h) {
    const p = (u, a, l) => { const x = Math.sin(a) * 0.43 * u, q = z + Math.cos(a) * 0.44 * u; return [x, h(x, q) + l, q]; };
    this.por('escuro', surface(6, 40, (u, v) => p(u, v * PI * 2, 0.014)), { cor: ESC });
    const aro = Array.from({ length: 40 }, (_, i) => V(...p(1, i / 40 * PI * 2, 0.017))); this.por('metal', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(aro, true), 48, 0.034, 6, true), { cor: 0x50565f });
    this.cab = { dy: h(0, z) - 0.6, z }; return this;
  }
  tubo(pts, r, tipo = 'metal', cor = ACO, n = 6) { const c = pts.length > 2 ? new THREE.CatmullRomCurve3(pts.map(p => V(...p))) : new THREE.LineCurve3(V(...pts[0]), V(...pts[1])); this.por(tipo, new THREE.TubeGeometry(c, pts.length > 2 ? 14 : 1, r, n), { cor }); for (const p of [pts[0], pts.at(-1)]) this.bola(tipo, p, r, cor, 6); return this; }
  bola(tipo, p, r, cor, n = 14) { return this.por(tipo, new THREE.SphereGeometry(1, n, Math.max(5, Math.round(n * 0.65))), { p, e: typeof r === 'number' ? [r, r, r] : r, cor }); }
  aro(tipo, p, r, t, cor, giro = [0, 0, 0], e = [1, 1, 1]) { return this.por(tipo, new THREE.TorusGeometry(r, t, 9, 36), { p, r: giro, e, cor }); }
  luz(p, r, cor) { this.luzes.push([p, r, cor]); return this; }
  navegacao(x, y, z) { this.luz([-x, y, z], [0.035, 0.032, 0.09], 0x34e07a).luz([x, y, z], [0.035, 0.032, 0.09], 0xff3b30); this.rastros = [x, y, z - 0.2]; return this; }
  helice(p, r = 1.1, { eixo = 'z', pas = 3, cubo = 0.24, larga = 1, vel = 1 } = {}) { this.helices.push({ p, r, eixo, pas, cubo, larga, vel }); return this; }
  jato(x, y, z, e = 1) { this.jatos.push([x, y, z, e]); return this; }
  /** bocal de saída, com fundo escuro */
  bocal(x, y, z, r, { fundo = 0.24, cor = 0x6c7484, jato = r / 0.15 } = {}) {
    const pts = [[r * 0.8, fundo], [r * 1.04, fundo * 0.55], [r, 0], [r * 0.9, 0.005], [r * 0.82, fundo * 0.5]].map(([a, b]) => new THREE.Vector2(a, b));
    this.por('metal', new THREE.LatheGeometry(pts, 28), { p: [x, y, z], r: [PI / 2, 0, 0], cor }); this.por('escuro', new THREE.CircleGeometry(r * 0.86, 24), { p: [x, y, z + fundo * 0.45], r: [0, PI, 0], cor: 0x120f10 });
    if (jato) this.jato(x, y, z, jato); return this;
  }
  /** motor a jato: capa, boca com aro, pás e bocal */
  nacele(x, y, z0, z1, r, { jato, pontas = false } = {}) {
    const d = z1 - z0; this.casco('corpo', [[z0 + d * 0.06, r * 0.62, r * 0.62, 0], [z0 + d * 0.3, r * 0.86, r * 0.86, 0], [z0 + d * 0.62, r, r, 0], [z0 + d * 0.88, r * 0.98, r * 0.98, 0], [z1, r * 0.88, r * 0.88, 0]], { x, y, nv: 24, sub: 3 });
    this.aro('anel', [x, y, z1], r * 0.83, r * 0.12); this.por('escuro', new THREE.CylinderGeometry(r * 0.76, r * 0.7, d * 0.24, 24, 1, true), { p: [x, y, z1 - d * 0.12], r: [PI / 2, 0, 0], cor: ESC }); this.por('escuro', new THREE.CircleGeometry(r * 0.78, 24), { p: [x, y, z1 - d * 0.2], cor: ESC });
    for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; this.por('metal', new THREE.BoxGeometry(r * 0.13, r * 0.46, 0.012), { p: [x + Math.sin(a) * r * 0.46, y + Math.cos(a) * r * 0.46, z1 - d * 0.17], r: [0, 0.6, -a], ordem: 'ZYX', cor: 0x7d8797 }); }
    this.por('metal', new THREE.ConeGeometry(r * 0.24, r * 0.5, 16), { p: [x, y, z1 - d * 0.12], r: [PI / 2, 0, 0], cor: ACO }); return this.bocal(x, y, z0, r * 0.6, { fundo: d * 0.2, jato: jato ?? r / 0.32 });
  }
  /** motor radial à vista */
  radial(z, r, { x = 0, y = 0, n = 9 } = {}) {
    for (let i = 0; i < n; i++) { const a = i / n * PI * 2, q = k => [x + Math.sin(a) * r * k, y + Math.cos(a) * r * k, z]; this.por('metal', new THREE.CylinderGeometry(r * 0.13, r * 0.15, r * 0.5, 9), { p: q(0.66), r: [0, 0, -a], cor: ACO }); for (const k of [0.5, 0.62, 0.74, 0.86]) this.por('escuro', new THREE.CylinderGeometry(r * 0.19, r * 0.19, 0.016, 9), { p: q(k), r: [0, 0, -a], cor: ESC }); }
    return this.bola('metal', [x, y, z + 0.04], [r * 0.34, r * 0.34, r * 0.3], LATAO, 18);
  }
  janelas(f, z0, z1, n, alt, r = 0.052) { for (let i = 0; i < n; i++) { const z = z0 + (z1 - z0) * i / (n - 1), [, rx, ry, cy] = f(z), a = Math.asin(clamp(alt / ry, -1, 1)); for (const s of [-1, 1]) this.por('escuro', new THREE.SphereGeometry(1, 10, 7), { p: [s * (rx * Math.cos(a) - 0.002), cy + alt, z], r: [0, 0, s * a], e: [0.014, r * 1.25, r], cor: 0x20303f }); } return this; }
  farol(x, y, z) { return this.luz([x, y, z], [0.07, 0.035, 0.035], 0xfff0c8).luz([-x, y, z], [0.07, 0.035, 0.035], 0xfff0c8); }
}
const topoDe = (f, quad = 1) => (x, z) => { const [, rx, ry, cy] = f(z); return cy + ry * Math.max(0, 1 - Math.min(1, Math.abs(x) / rx) ** (2 / quad)) ** (quad / 2); };

/* ---------- os modelos: [nome, frase, preço, construtor] ---------- */
export const AVIOES = [
  ['Acrobata', 'Biplano de circo voador, com motor à mostra', 300, m => {
    const f = m.casco('corpo', [...cauda(-1.85, 0.36, 0.13, 0.17, 0.12), [-1.85, 0.13, 0.17, 0.12], [-1.3, 0.3, 0.34, 0.08], [-0.6, 0.5, 0.5, 0.05], [0.1, 0.57, 0.56, 0.02], [0.8, 0.57, 0.56, 0], [1.3, 0.53, 0.53, 0], [1.42, 0.47, 0.47, 0]]);
    m.por('escuro', new THREE.CircleGeometry(0.47, 32), { p: [0, 0, 1.42], cor: ESC }); m.radial(1.56, 0.62); m.aro('anel', [0, 0, 1.6], 0.68, 0.055); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + 0.2; m.tubo([[Math.sin(a) * 0.44, Math.cos(a) * 0.44, 1.36], [Math.sin(a) * 0.67, Math.cos(a) * 0.67, 1.6]], 0.02); }
    m.asa({ root: 0, span: 2.35, chord: 1.02, taper: 0.86, sweep: { z: 1.32, back: 0.1 }, y: 1.12, dihedral: 0.12, fillet: 0 }); m.asa({ root: 0.3, span: 1.95, chord: 0.98, taper: 0.86, sweep: { z: 0.92, back: 0.08 }, y: -0.36, dihedral: 0.16 });
    for (const s of [-1, 1]) { for (const z of [1.05, 0.55]) { m.tubo([[s * 1.7, -0.22, z - 0.35], [s * 1.75, 1.18, z]], 0.032, 'anel'); m.tubo([[s * 0.34, 0.45, z - 0.1], [s * 0.5, 1.13, z]], 0.028, 'anel'); } m.tubo([[s * 0.55, -0.25, 0.6], [s * 1.72, 1.16, 1.02]], 0.007, 'escuro', ESCURO2, 4); m.tubo([[s * 0.5, 1.12, 0.6], [s * 1.7, -0.2, 0.25]], 0.007, 'escuro', ESCURO2, 4); }
    m.asa({ root: 0.12, span: 0.95, chord: 0.72, taper: 0.72, sweep: { z: -1.3, back: 0.2 }, y: 0.16 }, { corte: 0.66, filete: false }); m.leme({ root: 0.2, span: 0.95, chord: 0.86, taper: 0.62, sweep: { z: -1.22, back: 0.4 } });
    for (const z of [-1.0, -0.8]) { const [, rx, ry, cy] = f(z); m.aro('anel', [0, cy, z], 1, 0.04, null, [0, 0, 0], [rx + 0.02, ry + 0.02, 0.6]); }
    m.cabine(-0.18, topoDe(f)).helice([0, 0, 1.86], 1.1).jato(0, 0.12, -2.16).navegacao(2.32, 1.24, 0.78).farol(1.2, -0.27, 0.86);
  }],
  ['Barão', 'Triplano da Primeira Guerra, três asas e muita pose', 300, m => {
    const f = m.casco('corpo', [...cauda(-1.8, 0.34, 0.1, 0.15, 0.14), [-1.8, 0.1, 0.15, 0.14], [-1.1, 0.33, 0.35, 0.08], [-0.4, 0.52, 0.52, 0.04], [0.3, 0.56, 0.56, 0], [1.05, 0.57, 0.57, 0]], { quad: 0.82 });
    m.casco('pontas', [[1.0, 0.6, 0.6, 0], [1.3, 0.62, 0.62, 0], [1.52, 0.56, 0.56, 0], [1.6, 0.46, 0.46, 0]]); m.aro('anel', [0, 0, 1.6], 0.44, 0.045); m.por('escuro', new THREE.CircleGeometry(0.56, 32), { p: [0, 0, 1.5], cor: ESC }); m.radial(1.5, 0.44);
    m.asa({ root: 0, span: 2.3, chord: 0.82, taper: 0.95, sweep: { z: 1.2, back: 0.02 }, y: 1.2, fillet: 0 }, { corte: 0.78 }); m.asa({ root: 0.35, span: 1.75, chord: 0.78, taper: 0.95, sweep: { z: 1.04, back: 0.02 }, y: 0.36, fillet: 0.2 }, { corte: 0.78 }); m.asa({ root: 0.35, span: 1.55, chord: 0.78, taper: 0.95, sweep: { z: 0.88, back: 0.02 }, y: -0.42, fillet: 0.2 }, { corte: 0.78 });
    for (const s of [-1, 1]) { m.por('anel', new THREE.CapsuleGeometry(0.05, 1.55, 4, 10), { p: [s * 1.5, 0.4, 0.68], r: [0.1, 0, 0], e: [0.5, 1, 1.9] }); m.tubo([[s * 0.42, 0.42, 0.95], [s * 0.4, 1.2, 0.98]], 0.026, 'anel'); m.tubo([[s * 0.42, 0.42, 0.6], [s * 0.4, 1.2, 0.62]], 0.026, 'anel'); m.por('metal', new THREE.CylinderGeometry(0.035, 0.035, 0.7, 10), { p: [s * 0.16, 0.6, 0.72], r: [PI / 2, 0, 0], cor: 0x3a404c }); }
    m.asa({ root: 0.1, span: 0.95, chord: 0.8, taper: 0.5, sweep: { z: -1.15, back: 0.45 }, y: 0.18 }, { corte: 0.62, filete: false }); m.leme({ root: 0.05, span: 0.98, chord: 0.72, taper: 0.8, sweep: { z: -1.5, back: 0.16 } }, { corte: 0.62 });
    m.cabine(-0.3, topoDe(f, 0.82)).helice([0, 0, 1.78], 1.05, { pas: 2, cubo: 0.2, larga: 1.25 }).jato(0, 0.12, -2.16).navegacao(2.26, 1.2, 0.82);
  }],
  ['Pelicano', 'Hidroavião bojudo com dois motores no alto da asa', 300, m => {
    const f = m.casco('corpo', [...cauda(-2.05, 0.4, 0.13, 0.17, 0.36, 0.05), [-2.05, 0.13, 0.17, 0.36], [-1.4, 0.27, 0.3, 0.25], [-0.7, 0.44, 0.44, 0.1], [0, 0.58, 0.56, 0.02], [0.8, 0.63, 0.6, 0], [1.5, 0.56, 0.54, 0.02], [1.9, 0.42, 0.42, 0.05], ...bico(1.9, 0.42, 0.42, 0.42, 0.05, 0.05, 1.3)], { vinco: 0.34 });
    m.casco('anel', [[-0.62, 0.45, 0.45, 0.1], [0, 0.585, 0.565, 0.02], [0.8, 0.635, 0.605, 0], [1.5, 0.565, 0.545, 0.02], [1.9, 0.425, 0.425, 0.05]], { a0: PI * 0.72, a1: PI * 1.28, cresce: 0.014, vinco: 0.34, nv: 16 });
    m.casco('corpo', [[-0.95, 0.05, 0.3, 0.72], [-0.7, 0.13, 0.34, 0.72], [-0.2, 0.2, 0.36, 0.72], [0.15, 0.15, 0.34, 0.72], [0.3, 0.04, 0.3, 0.72]], { nv: 20 });
    m.asa({ root: 0, span: 2.55, chord: 1.02, taper: 0.7, sweep: { z: 0.36, back: 0.16 }, y: 1.02, dihedral: 0.1, fillet: 0 });
    for (const s of [-1, 1]) {
      const x = s * 0.98; m.casco('corpo', [[-0.72, 0.02, 0.02, 0.06], [-0.4, 0.17, 0.17, 0.02], [0, 0.24, 0.24, 0], [0.42, 0.25, 0.25, 0], [0.56, 0.21, 0.21, 0]], { x, y: 1.14, nv: 22, sub: 3 }); m.aro('anel', [x, 1.14, 0.56], 0.2, 0.04); m.por('escuro', new THREE.CircleGeometry(0.2, 22), { p: [x, 1.14, 0.55], cor: ESC }); m.helice([x, 1.14, 0.66], 0.56, { cubo: 0.13 });
      m.casco('pontas', [...cauda(-0.35, 0.3, 0.13, 0.13, 0, 0.05), [-0.35, 0.13, 0.13, 0], [0.1, 0.16, 0.16, 0], [0.4, 0.13, 0.13, 0.02], ...bico(0.4, 0.22, 0.13, 0.13, 0.02, 0.06)], { x: s * 2.05, y: 0.2, nv: 18, sub: 2 }); for (const z of [-0.1, 0.18]) m.tubo([[s * 2.05, 0.32, z], [s * 2.0, 1.1, z - 0.05]], 0.026);
      m.tubo([[s * 0.5, 0.36, -0.25], [s * 1.35, 1.04, -0.2]], 0.026);
    }
    m.leme({ root: 0.42, span: 0.96, chord: 0.86, taper: 0.62, sweep: { z: -1.42, back: 0.4 } }); m.asa({ root: 0.05, span: 1.05, chord: 0.62, taper: 0.7, sweep: { z: -1.62, back: 0.18 }, y: 0.86, fillet: 0.1 }, { corte: 0.66, filete: false }); m.janelas(f, -0.75, 0.35, 4, 0.12, 0.075);
    m.cabine(1.02, topoDe(f)).jato(0, 0.42, -2.42).navegacao(2.5, 1.12, 0.1).farol(0.36, 0.08, 1.98);
  }],
  ['Albatroz', 'Planador de asas enormes e linhas de pássaro', 300, m => {
    const f = m.casco('corpo', [...cauda(-2.2, 0.28, 0.08, 0.09, 0.2), [-2.2, 0.08, 0.09, 0.2], [-1.6, 0.13, 0.14, 0.18], [-0.95, 0.26, 0.27, 0.12], [-0.3, 0.48, 0.47, 0.05], [0.4, 0.57, 0.54, 0.02], [1.1, 0.5, 0.47, 0], [1.7, 0.33, 0.31, -0.04], ...bico(1.7, 0.72, 0.33, 0.31, -0.04, -0.06, 1.2)], { nariz: 1.69 });
    m.asa({ root: 0.3, span: 2.36, chord: 0.86, taper: 0.42, sweep: { z: 0.62, back: 0.12 }, y: 0.2, dihedral: 0.34, thick: 0.1, fillet: 0.22 }, { corte: 0.78 });
    for (const s of [-1, 1]) m.leme({ root: 0, span: 0.4, chord: 0.3, taper: 0.45, sweep: { z: 0.42, back: 0.2 }, fillet: 0 }, { x: s * 2.58, y: 0.5, tomba: s * 0.28, corte: 0, dobra: true });
    m.leme({ root: 0.12, span: 1.0, chord: 0.66, taper: 0.62, sweep: { z: -1.72, back: 0.3 } }); m.asa({ root: 0, span: 0.98, chord: 0.48, taper: 0.5, sweep: { z: -1.92, back: 0.16 }, y: 1.12, fillet: 0 }, { corte: 0.62, filete: false });
    for (const z of [-1.3, -1.08]) { const [, rx, ry, cy] = f(z); m.aro('anel', [0, cy, z], 1, 0.05, null, [0, 0, 0], [rx + 0.012, ry + 0.012, 0.6]); } m.aro('anel', [0, -0.04, 1.72], 0.33, 0.026);
    m.tubo([[0, -0.1, 2.38], [0, -0.1, 2.62]], 0.014); m.bola('escuro', [0, -0.45, 0.3], [0.06, 0.16, 0.16], ESC); m.bocal(0, 0.2, -2.5, 0.085, { fundo: 0.14, jato: 0.7 });
    m.cabine(0.36, topoDe(f)).navegacao(2.6, 0.54, 0.36);
  }],
  ['Magnata', 'Jatinho executivo, para chegar com classe', 300, m => {
    const f = m.casco('corpo', [...cauda(-1.95, 0.45, 0.17, 0.18, 0.22, 0.06), [-1.95, 0.17, 0.18, 0.22], [-1.3, 0.37, 0.37, 0.12], [-0.5, 0.54, 0.53, 0.04], [0.3, 0.58, 0.57, 0.02], [1.0, 0.56, 0.55, 0], [1.55, 0.44, 0.42, -0.04], [2.0, 0.27, 0.25, -0.1], ...bico(2.0, 0.42, 0.27, 0.25, -0.1, -0.05, 1.15)], { nariz: 1.54 });
    m.asa({ root: 0.3, span: 2.18, chord: 1.38, taper: 0.38, sweep: { z: 0.72, back: 0.95 }, y: -0.3, dihedral: 0.26, fillet: 0.3 });
    for (const s of [-1, 1]) { m.leme({ root: 0, span: 0.52, chord: 0.46, taper: 0.5, sweep: { z: -0.32, back: 0.36 }, fillet: 0 }, { x: s * 2.42, y: -0.06, tomba: s * 0.22, corte: 0, dobra: true }); m.casco('corpo', [[-1.35, 0.1, 0.05, 0], [-1.0, 0.16, 0.06, 0], [-0.7, 0.1, 0.04, 0]], { x: s * 0.5, y: 0.34, nv: 14 }); m.nacele(s * 0.76, 0.36, -1.72, -0.42, 0.27, { jato: 0.85 }); }
    m.leme({ root: 0.2, span: 1.02, chord: 0.98, taper: 0.62, sweep: { z: -1.24, back: 0.62 } }, { corte: 0.62 }); m.asa({ root: 0, span: 0.98, chord: 0.56, taper: 0.5, sweep: { z: -1.82, back: 0.34 }, y: 1.2, fillet: 0 }, { corte: 0.6, filete: false });
    m.janelas(f, -0.72, 0.95, 6, 0.14, 0.066); m.aro('anel', [0, -0.045, 1.56], 1, 0.03, null, [0, 0, 0], [0.435, 0.42, 0.7]);
    m.cabine(0.5, topoDe(f)).navegacao(2.5, 0.36, -0.86).farol(0.62, -0.26, 0.62).luz([0, 0.28, -2.4], 0.03, 0xffffff);
  }],
  ['Gigante', 'Jumbo gorducho de quatro motores', 300, m => {
    const f = m.casco('corpo', [...cauda(-1.85, 0.62, 0.22, 0.24, 0.28, 0.12), [-1.85, 0.22, 0.24, 0.28], [-1.2, 0.5, 0.5, 0.13], [-0.4, 0.72, 0.7, 0.02], [0.4, 0.78, 0.74, -0.01], [1.1, 0.77, 0.74, 0], [1.6, 0.66, 0.66, -0.02], ...bico(1.6, 0.76, 0.66, 0.66, -0.02, -0.12, 1.5)], { nariz: 1.59 });
    const c = m.casco('corpo', [...cauda(-0.35, 0.65, 0.34, 0.3, 0.42, -0.2), [-0.35, 0.36, 0.32, 0.42], [0.2, 0.5, 0.42, 0.44], [0.75, 0.52, 0.43, 0.42], [1.15, 0.46, 0.38, 0.36], ...bico(1.15, 0.62, 0.44, 0.38, 0.36, -0.3)]);
    m.asa({ root: 0.4, span: 2.24, chord: 1.36, taper: 0.4, sweep: { z: 0.72, back: 0.82 }, y: -0.28, dihedral: 0.3, fillet: 0.3 });
    for (const s of [-1, 1]) { m.nacele(s * 1.12, -0.5, -0.18, 0.66, 0.22, { jato: 0.62 }); m.nacele(s * 1.82, -0.36, -0.5, 0.26, 0.19, { jato: 0.5 }); m.casco('corpo', [[-0.3, 0.03, 0.12, 0], [0.1, 0.05, 0.14, 0], [0.42, 0.03, 0.1, 0]], { x: s * 1.12, y: -0.26, nv: 12 }); m.casco('corpo', [[-0.6, 0.03, 0.1, 0], [-0.25, 0.045, 0.12, 0], [0.05, 0.03, 0.08, 0]], { x: s * 1.82, y: -0.15, nv: 12 }); }
    m.leme({ root: 0.34, span: 1.2, chord: 1.1, taper: 0.46, sweep: { z: -1.2, back: 0.82 } }, { corte: 0.4 }); m.asa({ root: 0.12, span: 1.12, chord: 0.76, taper: 0.45, sweep: { z: -1.5, back: 0.48 }, y: 0.3, dihedral: 0.14 }, { corte: 0.62, filete: false });
    m.janelas(f, -1.0, 1.35, 9, 0.12, 0.05).janelas(c, 0.05, 1.0, 4, 0.12, 0.05); m.aro('anel', [0, -0.02, 1.62], 0.655, 0.03);
    m.cabine(0.55, topoDe(c)).navegacao(2.6, 0.04, -0.12).luz([0, 0.42, -2.44], 0.032, 0xffffff);
  }],
  ['Duas Caudas', 'Caça de duas caudas e hélices gêmeas', 300, m => {
    const f = m.casco('corpo', [...cauda(-0.75, 0.5, 0.36, 0.36, 0.06, 0.04), [-0.75, 0.38, 0.38, 0.06], [-0.2, 0.52, 0.52, 0.03], [0.5, 0.56, 0.55, 0], [1.1, 0.5, 0.48, -0.02], [1.6, 0.34, 0.33, -0.04], ...bico(1.6, 0.56, 0.34, 0.33, -0.04, -0.03, 1.2)]);
    m.asa({ root: 0.25, span: 2.35, chord: 1.18, taper: 0.5, sweep: { z: 0.72, back: 0.3 }, y: -0.06, dihedral: 0.22, fillet: 0.2 });
    for (const s of [-1, 1]) {
      const x = s * 1.12; m.casco('corpo', [...cauda(-2.05, 0.2, 0.08, 0.11, 0.1), [-2.05, 0.08, 0.11, 0.1], [-1.4, 0.15, 0.17, 0.08], [-0.6, 0.25, 0.26, 0.04], [0.2, 0.31, 0.32, 0], [1.0, 0.32, 0.33, 0], [1.34, 0.28, 0.29, 0], [1.42, 0.24, 0.25, 0]], { x, y: 0.02, nv: 26, sub: 3 }); m.aro('anel', [x, 0.02, 1.42], 0.235, 0.04); m.por('escuro', new THREE.CircleGeometry(0.24, 24), { p: [x, 0.02, 1.41], cor: ESC }); m.aro('anel', [x, 0.09, -1.2], 1, 0.035, null, [0, 0, 0], [0.19, 0.2, 0.6]);
      m.bola('escuro', [x, -0.26, 0.7], [0.15, 0.11, 0.24], ESC); m.helice([x, 0.02, 1.5], 0.78, { cubo: 0.2, vel: s }).leme({ root: 0.05, span: 0.86, chord: 0.72, taper: 0.62, sweep: { z: -1.5, back: 0.32 } }, { x, y: 0.05 }).leme({ root: 0.04, span: 0.42, chord: 0.56, taper: 0.6, sweep: { z: -1.52, back: 0.2 } }, { x, y: 0.05, baixo: true, corte: 0.6 }).jato(x, 0.12, -2.24, 0.75);
      for (let i = 0; i < 4; i++) m.bola('metal', [x + s * 0.3, 0.08, 1.02 - i * 0.16], [0.045, 0.045, 0.06], QUEIMADO, 9);
    }
    m.por('corpo', (() => { const g = wingGeo(wingShape({ root: -1.12, span: 2.24, chord: 0.52, taper: 1, sweep: { z: -1.62, back: 0 }, y: 0.16, dihedral: 0, thick: 0.09 }), 0, 0.82, 1); return g; })(), { carta: 't' }); m.por('corpo', wingGeo(wingShape({ root: -1.12, span: 2.24, chord: 0.52, taper: 1, sweep: { z: -1.62, back: 0 }, y: 0.16, dihedral: 0, thick: 0.09 }), 0, 0.82, -1), { carta: 't' });
    m.cabine(0.42, topoDe(f)).navegacao(2.56, 0.17, 0.2); for (const [x, y] of [[-0.09, 0], [0.09, 0], [0, 0.1], [0, -0.11]]) m.tubo([[x, y - 0.05, 1.9], [x, y - 0.05, 2.3]], 0.024, 'metal', 0x3a404c);
  }],
  ['Arraia', 'Asa voadora silenciosa em forma de arraia', 300, m => {
    const larg = [[-1.35, 0.5, 0.13, 0.05], [-0.9, 0.78, 0.3, 0.05], [-0.2, 0.9, 0.46, 0.05], [0.5, 0.82, 0.52, 0.04], [1.1, 0.6, 0.42, 0.01], [1.6, 0.36, 0.25, -0.03], ...bico(1.6, 0.5, 0.36, 0.25, -0.03, -0.04, 1.2)], f = m.casco('corpo', [...cauda(-1.35, 0.3, 0.5, 0.13, 0.05), ...larg], { nv: 40 });
    m.asa({ root: 0.2, span: 2.45, chord: 2.7, taper: 0.17, sweep: { z: 1.45, back: 2.05 }, y: 0, dihedral: 0.02, thick: 0.075, fillet: 0.35 }, { corte: 0.72 });
    for (const s of [-1, 1]) { m.casco('corpo', [[-1.3, 0.15, 0.13, -0.08], [-0.7, 0.22, 0.17, -0.02], [-0.1, 0.24, 0.17, 0.02], [0.18, 0.21, 0.15, 0]], { x: s * 0.72, y: 0.34, nv: 20, quad: 0.8 }); m.aro('anel', [s * 0.72, 0.34, 0.18], 1, 0.12, null, [0, 0, 0], [0.2, 0.14, 0.24]); m.por('escuro', new THREE.CircleGeometry(1, 24), { p: [s * 0.72, 0.34, 0.16], e: [0.2, 0.14, 1], cor: ESC }); m.bocal(s * 0.72, 0.26, -1.42, 0.135, { fundo: 0.22, jato: 0.9 }); }
    m.tubo([[0, 0.08, -1.55], [0.06, 0.1, -2.0], [-0.05, 0.13, -2.4], [0.03, 0.16, -2.66]], 0.045, 'anel'); for (const s of [-1, 1]) m.leme({ root: 0.05, span: 0.5, chord: 0.52, taper: 0.4, sweep: { z: -0.5, back: 0.36 }, fillet: 0.4 }, { x: s * 1.2, y: 0.06, tomba: s * 0.5, corte: 0.5 });
    m.cabine(0.42, topoDe(f)).navegacao(2.6, 0.02, -0.72).farol(0.3, 0.02, 1.86);
  }],
  ['Flecha', 'Hélice atrás e asinhas na frente: parece que voa de ré', 300, m => {
    const f = m.casco('corpo', [[-1.85, 0.3, 0.3, 0.06], [-1.6, 0.4, 0.4, 0.05], [-1.0, 0.54, 0.53, 0.03], [-0.3, 0.58, 0.56, 0.01], [0.4, 0.52, 0.5, 0], [1.1, 0.36, 0.35, -0.03], [1.7, 0.21, 0.21, -0.06], ...bico(1.7, 0.9, 0.21, 0.21, -0.06, -0.04, 1.15)]);
    m.por('escuro', new THREE.CircleGeometry(0.3, 28), { p: [0, 0.06, -1.84], r: [0, PI, 0], cor: ESC }); m.aro('anel', [0, 0.06, -1.85], 0.29, 0.045); m.helice([0, 0.06, -1.98], 0.98, { cubo: -0.2 });
    m.asa({ root: 0.35, span: 2.2, chord: 1.32, taper: 0.42, sweep: { z: -0.05, back: 0.82 }, y: -0.08, dihedral: 0.06, fillet: 0.3 }); m.asa({ root: 0.12, span: 1.02, chord: 0.46, taper: 0.62, sweep: { z: 1.82, back: 0.12 }, y: 0.02, dihedral: 0.08, fillet: 0.2 }, { corte: 0.62, filete: false });
    for (const s of [-1, 1]) { m.leme({ root: -0.12, span: 1.05, chord: 0.72, taper: 0.55, sweep: { z: -0.82, back: 0.5 }, fillet: 0 }, { x: s * 2.42, y: 0, tomba: s * 0.08, corte: 0, dobra: true }); m.casco('corpo', [[-1.35, 0.1, 0.12, 0], [-0.8, 0.16, 0.2, 0], [-0.3, 0.17, 0.2, 0], [-0.12, 0.14, 0.17, 0]], { x: s * 0.58, y: 0.06, nv: 18 }); m.aro('anel', [s * 0.58, 0.06, -0.12], 1, 0.15, null, [0, 0, 0], [0.13, 0.16, 0.2]); m.por('escuro', new THREE.CircleGeometry(1, 20), { p: [s * 0.58, 0.06, -0.14], e: [0.13, 0.16, 1], cor: ESC }); }
    m.leme({ root: 0.3, span: 0.5, chord: 0.7, taper: 0.5, sweep: { z: -0.98, back: 0.4 } }, { corte: 0.5 }); m.jato(0, 0.06, -2.2, 0.95); m.cabine(-0.02, topoDe(f)).navegacao(2.48, 0.8, -1.42).farol(0.24, -0.04, 1.42);
  }],
  ['Libélula', 'Helicóptero ágil, com rotor de verdade', 300, m => {
    const f = m.casco('corpo', [...cauda(-0.7, 0.5, 0.42, 0.42, 0.12, 0.08), [-0.7, 0.44, 0.44, 0.12], [-0.1, 0.62, 0.62, 0.03], [0.6, 0.68, 0.66, -0.02], [1.15, 0.6, 0.58, -0.05], ...bico(1.15, 0.66, 0.6, 0.58, -0.05, -0.08, 1.6)]);
    m.casco('corpo', [...cauda(-2.3, 0.12, 0.07, 0.08, 0.36), [-2.3, 0.07, 0.08, 0.36], [-1.5, 0.12, 0.13, 0.3], [-0.8, 0.22, 0.24, 0.24], [-0.4, 0.3, 0.32, 0.22]], { nv: 20, sub: 3 }); m.casco('corpo', [...cauda(-0.75, 0.3, 0.2, 0.16, 0.62, -0.06), [-0.75, 0.22, 0.18, 0.62], [-0.35, 0.3, 0.24, 0.66], [0.02, 0.27, 0.2, 0.62], ...bico(0.02, 0.2, 0.27, 0.2, 0.62, -0.08)], { nv: 24, sub: 3 });
    m.por('metal', new THREE.CylinderGeometry(0.055, 0.085, 0.86, 14), { p: [0, 1.25, -0.38], cor: ACO }); m.aro('anel', [0, 1.52, -0.38], 0.12, 0.04, null, [PI / 2, 0, 0]); m.helice([0, 1.66, -0.38], 2.15, { eixo: 'y', pas: 4, cubo: 0.17, larga: 1.05, vel: 0.62 });
    m.leme({ root: 0.05, span: 0.82, chord: 0.52, taper: 0.55, sweep: { z: -2.02, back: 0.34 } }, { y: 0.36, corte: 0.4 }).leme({ root: 0.03, span: 0.46, chord: 0.46, taper: 0.55, sweep: { z: -2.05, back: 0.24 } }, { y: 0.36, baixo: true, corte: 0.4 }); m.helice([0.17, 0.5, -2.32], 0.46, { eixo: 'x', pas: 3, cubo: 0.08, vel: 1.3 }); m.tubo([[0, 0.5, -2.32], [0.16, 0.5, -2.32]], 0.03);
    m.asa({ root: 0.06, span: 0.72, chord: 0.34, taper: 0.7, sweep: { z: -1.52, back: 0.08 }, y: 0.32, fillet: 0.1 }, { corte: 0.55, filete: false }); m.asa({ root: 0.45, span: 1.0, chord: 0.62, taper: 0.62, sweep: { z: 0.22, back: 0.2 }, y: -0.1, dihedral: -0.08, fillet: 0.3 }, { corte: 0.6 });
    for (const s of [-1, 1]) { m.tubo([[s * 0.56, -0.92, -0.95], [s * 0.58, -0.93, -0.2], [s * 0.58, -0.93, 0.8], [s * 0.55, -0.86, 1.2], [s * 0.5, -0.72, 1.36]], 0.042, 'anel', null, 8); for (const z of [-0.35, 0.65]) m.tubo([[s * 0.3, -0.5, z], [s * 0.52, -0.7, z], [s * 0.58, -0.92, z]], 0.034); m.bocal(s * 0.2, 0.62, -1.1, 0.1, { fundo: 0.22, jato: 0.62 }); }
    m.cabine(0.62, topoDe(f)).luz([0, 0.36, -2.46], 0.032, 0xffffff).luz([-1.44, -0.18, 0], [0.035, 0.032, 0.07], 0x34e07a).luz([1.44, -0.18, 0], [0.035, 0.032, 0.07], 0xff3b30).luz([0, -0.42, 1.62], [0.1, 0.06, 0.05], 0xfff0c8); m.rastros = [1.42, -0.18, -0.2]; m.alto = 2.6;
  }],
  ['Óvni', 'Disco voador recém-chegado, piloto a combinar', 300, m => {
    const disco = (tipo, pts, n = 64) => { const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n); m.por(tipo, g); };
    const curva = (a, b, c, d, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [0, 1].map(k => u ** 3 * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t ** 3 * d[k]); });
    disco('corpo', curva([0.02, -0.52], [0.7, -0.52], [1.15, -0.34], [1.72, -0.14], 12)); disco('corpo', curva([1.72, 0.16], [1.2, 0.36], [0.95, 0.58], [0.62, 0.62], 10)); disco('corpo', curva([0.62, 0.62], [0.45, 0.63], [0.2, 0.63], [0.01, 0.63], 5));
    disco('pontas', curva([1.7, -0.14], [2.1, -0.02], [2.24, 0.0], [2.26, 0.02], 8)); disco('pontas', curva([2.26, 0.02], [2.24, 0.05], [2.1, 0.06], [1.7, 0.16], 8)); m.aro('anel', [0, 0.02, 0], 2.25, 0.055, null, [PI / 2, 0, 0]); m.aro('anel', [0, 0.35, 0], 1.32, 0.035, null, [PI / 2, 0, 0]); m.aro('metal', [0, -0.42, 0], 0.95, 0.05, 0x7d8797, [PI / 2, 0, 0]);
    for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * PI * 2; m.luz([Math.sin(a) * 1.6, 0.22, Math.cos(a) * 1.6], [0.085, 0.05, 0.085], [0x8ff2ff, 0xffe08a, 0xff9ad5][i % 3]); m.aro('metal', [Math.sin(a) * 1.6, 0.2, Math.cos(a) * 1.6], 0.1, 0.022, 0x7d8797, [PI / 2, 0, 0]); }
    for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2 + PI; m.bola('metal', [Math.sin(a) * 0.62, -0.5, Math.cos(a) * 0.62], [0.2, 0.13, 0.2], 0x8d97a8); m.luz([Math.sin(a) * 0.62, -0.61, Math.cos(a) * 0.62], [0.1, 0.05, 0.1], 0x9dffb0); }
    m.leme({ root: 0.1, span: 0.55, chord: 0.62, taper: 0.5, sweep: { z: -1.2, back: 0.4 } }, { y: 0.12, corte: 0.55 }); m.cabine(0.05, (x, z) => { const r = Math.hypot(x, z); return r < 0.62 ? 0.63 : 0.62; }); m.bocal(0, 0.0, -2.3, 0.15, { fundo: 0.2 }); m.rastros = [2.2, 0.02, 0]; m.linhas.disco = true;
  }],
  ['Foguetão', 'Foguete de desenho animado, direto para a cortada', 300, m => {
    const f = m.casco('corpo', [[-1.85, 0.34, 0.34, 0], [-1.5, 0.46, 0.46, 0], [-0.8, 0.6, 0.6, 0], [0, 0.66, 0.66, 0], [0.7, 0.6, 0.6, 0], [1.25, 0.47, 0.47, 0], [1.4, 0.42, 0.42, 0]]); m.casco('pontas', [[1.4, 0.425, 0.425, 0], [1.8, 0.29, 0.29, 0], [2.15, 0.15, 0.15, 0], [2.4, 0.06, 0.06, 0], [2.46, 0.012, 0.012, 0]], { nv: 30, nariz: 1.3 });
    m.aro('anel', [0, 0, 1.4], 0.43, 0.05); m.aro('anel', [0, 0, -1.52], 0.46, 0.05); m.bola('metal', [0, 0, 2.5], 0.07, LATAO);
    for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2, g = wingShape({ root: 0.34, span: 1.22, chord: 1.15, taper: 0.55, sweep: { z: -0.75, back: 0.95 }, y: 0, dihedral: 0, thick: 0.1, fillet: 0.4 }), r = [0, 0, a], l = i === 0 || i === 3 ? 1 : -1; for (const [t, s0, s1] of [['corpo', 0, 0.62], ['pontas', 0.62, 1]]) { const w = wingGeo(g, s0, s1, 1); m.por(t, w, { r, topo: m.abrir(w, d => d * l) }); } m.por('filete', wingGeo(g, 0.59, 0.624, 1), { r, e: [1, 1.05, 1] }); }
    m.asa({ root: 0.4, span: 1.3, chord: 0.78, taper: 0.45, sweep: { z: 0.42, back: 0.55 }, y: 0, fillet: 0.3 }, { corte: 0.62 });
    for (const s of [-1, 1]) for (const [z, r] of [[1.02, 0.13], [0.62, 0.1]]) { const [, rx] = f(z); m.aro('anel', [s * (rx - 0.005), 0.02, z], r, 0.03, null, [0, PI / 2, 0]); m.bola('escuro', [s * (rx - 0.015), 0.02, z], [0.03, r * 0.94, r * 0.94], 0x20303f); }
    m.bocal(0, 0, -2.16, 0.3, { fundo: 0.36, jato: 1.35 }); m.cabine(-0.05, topoDe(f)); m.luz([-1.66, 0, -0.35], [0.035, 0.03, 0.08], 0x34e07a).luz([1.66, 0, -0.35], [0.035, 0.03, 0.08], 0xff3b30); m.rastros = [1.4, 0.9, -1.7];
  }],
  ['Órbita', 'Ônibus espacial aposentado, agora no vôlei', 300, m => {
    const perf = [[-1.95, 0.5, 0.44, 0.1], [-1.2, 0.57, 0.53, 0.05], [-0.3, 0.59, 0.57, 0.02], [0.6, 0.59, 0.57, 0.01], [1.2, 0.53, 0.5, -0.02], [1.6, 0.43, 0.4, -0.07], ...bico(1.6, 0.6, 0.43, 0.4, -0.07, -0.08, 1.35)], f = m.casco('corpo', perf, { quad: 0.8, nariz: 1.59 });
    m.casco('escuro', perf, { a0: PI * 0.66, a1: PI * 1.34, cresce: 0.014, quad: 0.8, nv: 18, cor: 0x23272f }); m.por('escuro', new THREE.CircleGeometry(1, 32), { p: [0, 0.1, -1.94], r: [0, PI, 0], e: [0.5, 0.44, 1], cor: 0x23272f });
    m.asa({ root: 0.35, span: 2.0, chord: 2.0, taper: 0.3, sweep: { z: 0.35, back: 1.42 }, y: -0.32, dihedral: 0.12, thick: 0.06, fillet: 0.3 }, { corte: 0.72 }); m.asa({ root: 0.4, span: 0.62, chord: 1.7, taper: 0.2, sweep: { z: 1.15, back: 1.3 }, y: -0.31, thick: 0.05, fillet: 0 }, { corte: 1, linhas: false });
    m.leme({ root: 0.42, span: 1.12, chord: 1.05, taper: 0.5, sweep: { z: -1.1, back: 0.78 } });
    for (const s of [-1, 1]) { m.casco('corpo', [[-2.1, 0.15, 0.15, 0], [-1.7, 0.2, 0.19, 0], [-1.3, 0.19, 0.18, 0], ...bico(-1.3, 0.4, 0.19, 0.18, 0, -0.08)], { x: s * 0.38, y: 0.42, nv: 20, sub: 3 }); m.bocal(s * 0.38, 0.42, -2.2, 0.11, { fundo: 0.14, jato: 0 }); m.bocal(s * 0.25, -0.02, -2.2, 0.18, { fundo: 0.3, jato: 0.95 }); }
    m.bocal(0, 0.3, -2.18, 0.18, { fundo: 0.3, jato: 0.95 }); m.aro('anel', [0, -0.065, 1.58], 1, 0.045, null, [0, 0, 0], [0.44, 0.41, 0.6]); for (const s of [-1, 1]) { m.bola('escuro', [s * 0.17, 0.24, 1.64], [0.12, 0.05, 0.1], 0x20303f); m.tubo([[s * 0.14, 0.565, -1.1], [s * 0.14, 0.585, -0.4]], 0.018, 'anel'); }
    m.cabine(0.55, topoDe(f, 0.8)).navegacao(2.28, -0.21, -1.02);
  }],
  ['Baleia', 'Dirigível fofinho que não tem pressa nenhuma', 300, m => {
    const f = m.casco('corpo', [...cauda(-1.5, 0.92, 0.5, 0.5, 0.12), [-1.5, 0.52, 0.52, 0.12], [-0.8, 0.75, 0.75, 0.08], [0, 0.86, 0.86, 0.05], [0.8, 0.82, 0.82, 0.05], [1.4, 0.66, 0.66, 0.05], ...bico(1.4, 0.86, 0.66, 0.66, 0.05, 0, 1.6)], { nv: 40, nariz: 1.47 }); m.aro('anel', [0, 0.05, 1.5], 0.64, 0.035); m.aro('anel', [0, 0.12, -1.4], 0.555, 0.035); m.bola('anel', [0, 0.05, 2.26], 0.085);
    for (const s of [-1, 1]) { m.asa({ root: 0.3, span: 1.25, chord: 0.95, taper: 0.62, sweep: { z: -1.12, back: 0.5 }, y: 0.12, fillet: 0.3 }, { lados: [s], corte: 0.6, linhas: s > 0 }); m.asa({ root: 0.7, span: 0.95, chord: 0.5, taper: 0.8, sweep: { z: 0.3, back: 0.06 }, y: -0.22, fillet: 0.4 }, { lados: [s], corte: 0.62, linhas: false }); const x = s * 1.42; m.casco('corpo', [[-0.36, 0.02, 0.02, 0], [-0.1, 0.13, 0.13, 0], [0.22, 0.16, 0.16, 0], [0.4, 0.13, 0.13, 0]], { x, y: -0.22, nv: 18, sub: 3 }); m.aro('anel', [x, -0.22, 0.4], 0.125, 0.03); m.helice([x, -0.22, 0.46], 0.44, { cubo: 0.1, vel: s }); }
    m.leme({ root: 0.3, span: 1.2, chord: 0.95, taper: 0.62, sweep: { z: -1.15, back: 0.5 } }, { y: 0.1, corte: 0.55 }).leme({ root: 0.3, span: 0.72, chord: 0.8, taper: 0.62, sweep: { z: -1.2, back: 0.4 } }, { y: 0.1, baixo: true, corte: 0.55 });
    m.casco('metal', [...cauda(-0.4, 0.3, 0.2, 0.16, -0.82), [-0.4, 0.22, 0.17, -0.82], [0.4, 0.24, 0.17, -0.82], ...bico(0.4, 0.34, 0.24, 0.17, -0.82, 0.04)], { nv: 20, quad: 0.8, cor: 0x8f98a8 }); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) m.bola('escuro', [s * 0.225, -0.8, -0.32 + i * 0.24], [0.02, 0.055, 0.08], 0x20303f);
    m.cabine(0.35, topoDe(f)).jato(0, 0.12, -2.42, 0.9); m.luz([-1.66, -0.22, 0.05], [0.03, 0.03, 0.06], 0x34e07a).luz([1.66, -0.22, 0.05], [0.03, 0.03, 0.06], 0xff3b30); m.rastros = [1.5, 0.12, -1.7]; m.alto = 2.6;
  }],
  ['Papel', 'Aviãozinho de papel dobrado na aula de matemática', 300, m => {
    // folha: polígono plano com espessura; as dobras ficam vivas
    const folha = (tipo, pts, esp = 0.035, carta) => { const a = V(...pts[0]), n = V(...pts[1]).sub(a).cross(V(...pts.at(-1)).sub(a)).normalize(), pos = [], nor = [], lado = d => { for (let i = 1; i < pts.length - 1; i++) for (const k of d > 0 ? [0, i, i + 1] : [0, i + 1, i]) { pos.push(...V(...pts[k]).addScaledVector(n, d * esp / 2).toArray()); nor.push(...n.clone().multiplyScalar(d).toArray()); } }; lado(1); lado(-1);
      pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], A = V(...p), B = V(...q), t = B.clone().sub(A).cross(n).normalize(), h = n.clone().multiplyScalar(esp / 2), Q = [A.clone().add(h), A.clone().sub(h), B.clone().sub(h), B.clone().add(h)]; for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(...Q[k].toArray()); nor.push(...t.toArray()); } });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(Array.from({ length: pos.length / 3 }, (_, i) => i)); m.por(tipo, g, { carta }); };
    const N = [0, 0.02, 2.55], h = (x, z) => 0.3 + Math.abs(x) * 0.07 - Math.max(0, z) * 0.11;
    for (const s of [-1, 1]) {
      const p = (x, z, d = 0) => [s * x, h(x, z) + d, z], o = l => (s > 0 ? l : [...l].reverse());
      folha('corpo', o([[s * 0.03, 0.02, 2.55], p(1.5, -1.9), p(0.09, -1.9)])); folha('pontas', o([[s * 0.06, 0.03, 2.4], p(2.15, -1.9), p(1.5, -1.9)]), 0.035, 't'); // asa e ponta
      folha('corpo', o([[s * 0.02, 0.05, 2.5], p(1.0, -1.3, 0.045), p(0.62, -1.86, 0.045), p(0.11, -1.86, 0.045)]), 0.03); // dobra de cima
      folha('corpo', o([[s * 0.025, 0, 2.5], [s * 0.09, 0.28, -1.9], [s * 0.012, -0.62, -1.75]]), 0.03, 'l'); // quilha
      folha('pontas', o([p(2.15, -1.9), p(2.0, -1.45), [s * 2.2, 0.8, -1.82]]), 0.03, 't'); // ponta dobrada para cima
    }
    m.casco('corpo', [[-0.42, 0.3, 0.02, 0.32], [-0.2, 0.46, 0.09, 0.32], [0.24, 0.52, 0.12, 0.31], [0.65, 0.44, 0.09, 0.28], [0.9, 0.26, 0.02, 0.25]], { nv: 30 }); // almofada da cabine
    { const c = [[0.05, -0.1], [0.05, 0.42], [-0.05, 0.42], [-0.05, -0.16], [0.03, -0.16], [0.03, 0.34], [-0.02, 0.34], [-0.02, -0.06]].map(([y, z]) => [0.06, y * 1.7 - 0.14, 1.25 + z]); m.tubo(c, 0.02, 'anel', null, 8); for (const p of [c]) m.tubo(p.map(q => [-q[0], q[1], q[2]]), 0.02, 'anel', null, 8); }
    m.cabine(0.22, (x, z) => 0.31 + 0.12 * Math.sqrt(Math.max(0, 1 - (x / 0.56) ** 2 - ((z - 0.22) / 0.62) ** 2))); m.bocal(0, -0.05, -1.95, 0.13, { fundo: 0.22, jato: 0.95 }); m.rastros = [2.1, 0.42, -1.8]; m.linhas.papel = true;
  }],
  ['Falcão', 'Jato militar de combate, dois motores e mísseis nas asas', 500, m => {
    const f = m.casco('corpo', [[-1.75, 0.5, 0.26, 0.04], [-1.2, 0.58, 0.36, 0.04], [-0.5, 0.6, 0.46, 0.03], [0.2, 0.56, 0.52, 0.02], [0.8, 0.5, 0.48, 0], [1.3, 0.37, 0.36, -0.03], [1.8, 0.23, 0.22, -0.08], [2.2, 0.11, 0.1, -0.12], ...bico(2.2, 0.34, 0.11, 0.1, -0.12, -0.02, 1.2)], { quad: 0.92 }); m.casco('escuro', [[1.98, 0.17, 0.16, -0.1], [2.2, 0.112, 0.102, -0.12], ...bico(2.2, 0.345, 0.112, 0.102, -0.12, -0.02, 1.2)], { cresce: 0.006, cor: 0x3a404c, nv: 24 }); m.tubo([[0, -0.14, 2.5], [0, -0.14, 2.68]], 0.012);
    m.asa({ root: 0.4, span: 2.0, chord: 1.72, taper: 0.28, sweep: { z: 0.55, back: 1.22 }, y: 0.02, dihedral: -0.05, thick: 0.05, fillet: 0.35 }, { corte: 0.72 }); m.asa({ root: 0.3, span: 0.72, chord: 1.5, taper: 0.12, sweep: { z: 1.25, back: 1.35 }, y: 0.05, thick: 0.05, fillet: 0 }, { corte: 1, linhas: false }); // asa e prolongamento até o nariz
    m.asa({ root: 0.59, span: 0.93, chord: 0.74, taper: 0.43, sweep: { z: -1.42, back: 0.5 }, y: -0.01, dihedral: -0.05, thick: 0.05, fillet: 0.2 }, { corte: 0.62, filete: false });
    for (const s of [-1, 1]) {
      m.casco('corpo', [[-1.5, 0.27, 0.27, 0], [-0.8, 0.27, 0.3, 0], [0, 0.24, 0.3, 0], [0.55, 0.19, 0.27, 0]], { x: s * 0.52, y: -0.1, nv: 22, sub: 3, quad: 0.7 }); m.por('escuro', new THREE.PlaneGeometry(0.34, 0.48), { p: [s * 0.52, -0.1, 0.545], cor: ESC }); m.tubo([[s * 0.345, 0.15, 0.56], [s * 0.69, 0.15, 0.56], [s * 0.69, -0.35, 0.56], [s * 0.345, -0.35, 0.56], [s * 0.345, 0.15, 0.56]].flatMap((p, i, l) => (i < l.length - 1 ? [p, p.map((v, k) => (v + l[i + 1][k]) / 2)] : [p])), 0.017, 'anel', null, 8);
      m.bocal(s * 0.33, 0.02, -2.12, 0.24, { fundo: 0.42, cor: QUEIMADO, jato: 1.25 }); m.aro('anel', [s * 0.33, 0.02, -1.74], 0.26, 0.035); m.leme({ root: 0.1, span: 0.98, chord: 0.86, taper: 0.45, sweep: { z: -0.98, back: 0.62 }, thick: 0.06 }, { x: s * 0.56, y: 0.12, tomba: s * 0.42 });
      const missil = (x, y, z, l) => { m.por('metal', new THREE.CylinderGeometry(0.045, 0.045, l, 12), { p: [x, y, z], r: [PI / 2, 0, 0], cor: BRANCO }); m.por('metal', new THREE.ConeGeometry(0.045, 0.16, 12), { p: [x, y, z + l / 2 + 0.08], r: [PI / 2, 0, 0], cor: 0x4a515e }); m.aro('escuro', [x, y, z + l * 0.28], 0.046, 0.007, 0xc9a43c); for (const a of [0, PI / 2]) for (const q of [-0.36, 0.2]) m.por('escuro', new THREE.BoxGeometry(0.2, 0.012, 0.11), { p: [x, y, z + l * q], r: [0, 0, a + PI / 4], cor: 0x4a515e }); };
      missil(s * 2.42, 0.0, -0.42, 0.86); for (const [x, z] of [[1.15, -0.1], [1.68, -0.42]]) { missil(s * x, -0.21, z, 0.8); m.por('escuro', new THREE.BoxGeometry(0.035, 0.17, 0.42), { p: [s * x, -0.1, z - 0.05], cor: 0x4a515e }); }
    }
    m.cabine(0.52, topoDe(f, 0.92)).navegacao(2.36, 0, -0.95);
  }],
];
export const construir = i => { const m = new Modelo(); AVIOES[i][3](m); return m.fechar(); };
