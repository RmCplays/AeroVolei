// Roda dentro do navegador: monta os modelos do jogo com o próprio código dele e devolve as malhas para o Roblox.
// Assim avião, pinturas, mapas e arena continuam tendo uma origem só, em src/.
import * as THREE from 'three';
import { A } from '../../src/sim.js';
import { COLORS, COCKPITS, DECALS, planeMesh } from '../../src/skins.js';
import { LIVERIES, liveryCanvases, liveryThumb } from '../../src/liveries.js';
import { buildBall, criarArena } from '../../src/court.js';
import { MAPS, MAP_IDS, setMap } from '../../src/maps.js';
import { ajuste } from '../../src/grafica.js';

const W = 5.4, lin = c => Math.round(255 * Math.min(1, Math.max(0, c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)));
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const v3 = new THREE.Vector3(), n3 = new THREE.Matrix3();

/* ---------- pacote: cabeçalho em JSON e números compactados num bloco só ---------- */
class Pacote {
  constructor() { this.orig = []; this.partes = []; this.tam = 0; this.h = { malhas: [], objetos: [], imagens: {} }; this.vistos = new Map(); }
  bloco(ta) { const b = new Uint8Array(ta.buffer, ta.byteOffset, ta.byteLength), o = this.tam; this.partes.push([o, b.slice()]); this.tam += b.length; return o; }
  /** g: { p, n, c, a, uv, i } em listas simples */
  malha(g, chave) {
    if (chave && this.vistos.has(chave)) return this.vistos.get(chave);
    const nv = g.p.length / 3, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i < g.p.length; i++) { lo[i % 3] = Math.min(lo[i % 3], g.p[i]); hi[i % 3] = Math.max(hi[i % 3], g.p[i]); }
    const tam = lo.map((v, k) => Math.max(1e-3, hi[k] - v)), pos = new Uint16Array(nv * 3), nor = new Int8Array(nv * 3), cor = new Uint8Array(nv * 3);
    for (let i = 0; i < nv * 3; i++) { pos[i] = Math.round((g.p[i] - lo[i % 3]) / tam[i % 3] * 65535); nor[i] = Math.round(Math.max(-1, Math.min(1, g.n[i])) * 127); cor[i] = g.c ? lin(g.c[i]) : 255; }
    // triângulos sem área ou repetidos fariam o Roblox recusar a malha
    const idx = [], ja = new Set(), q = k => [g.p[k * 3], g.p[k * 3 + 1], g.p[k * 3 + 2]];
    for (let t = 0; t < g.i.length; t += 3) {
      const [a, b, c] = [g.i[t], g.i[t + 1], g.i[t + 2]]; if (a === b || b === c || a === c) continue;
      const A_ = q(a), B = q(b), D = q(c), u = B.map((v, k) => v - A_[k]), w = D.map((v, k) => v - A_[k]);
      if (Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) < 1e-9) continue;
      const k = [a, b, c].sort((x, y) => x - y).join(); if (ja.has(k)) continue; ja.add(k); idx.push(a, b, c);
    }
    if (idx.length > 59000) throw new Error('malha grande demais: ' + idx.length / 3);
    const m = { v: nv, t: idx.length / 3, o: lo, s: tam, p: this.bloco(pos), n: this.bloco(nor), c: g.c ? this.bloco(cor) : undefined, i: this.bloco(new Uint16Array(idx)) };
    if (nv > 60000) throw new Error('vértices demais');
    if (g.uv) m.u = this.bloco(new Float32Array(g.uv));
    this.h.malhas.push(m); const id = this.h.malhas.length - 1; this.orig[id] = g; if (chave) this.vistos.set(chave, id); return id;
  }
  objeto(o) { if (o.k === 'luz' || o.k === 'lava') for (const [m, cor] of this.porCor(o.m, o.k === 'lava' ? 56 : 20)) this.h.objetos.push({ ...o, m, cor }); else this.h.objetos.push(o); }
  /** o material que brilha do Roblox tem uma cor por peça: separa a malha em uma por cor */
  porCor(id, passo) {
    const g = this.orig[id]; if (!g.c) return [[id, 0xffffff]]; this.cores ??= new Map(); const ja = this.cores.get(id); if (ja) return ja;
    const m = new Map(); for (let t = 0; t < g.i.length; t += 3) { const v = g.i[t] * 3, k = [0, 1, 2].map(j => Math.min(255, Math.round(lin(g.c[v + j]) / passo) * passo)).join(); if (!m.has(k)) m.set(k, []); m.get(k).push(t); }
    const out = [...m.values()].map(l => { const o = { p: [], n: [], c: null, i: [] }, at = new Map(), v0 = g.i[l[0]] * 3, [r, h, b] = [0, 1, 2].map(j => lin(g.c[v0 + j]));
      for (const t of l) for (let j = 0; j < 3; j++) { const v = g.i[t + j]; if (!at.has(v)) { at.set(v, o.p.length / 3); for (const k of ['p', 'n']) o[k].push(g[k][v * 3], g[k][v * 3 + 1], g[k][v * 3 + 2]); } o.i.push(at.get(v)); }
      return [this.malha(o), r << 16 | h << 8 | b]; });
    this.cores.set(id, out); return out;
  }
  /** imagem com até 255 cores: um byte por ponto */
  imagem(nome, cv) {
    const { width: w, height: h } = cv, d = cv.getContext('2d').getImageData(0, 0, w, h).data, cont = new Map(), k = new Uint32Array(w * h);
    let passo = 8; const chave = i => { const a = d[i + 3]; if (a < 12) return 0; const f = v => Math.min(255, Math.round(v / passo) * passo); return ((f(d[i]) << 24 | f(d[i + 1]) << 16 | f(d[i + 2]) << 8 | (a > 243 ? 255 : Math.round(a / 32) * 32)) >>> 0); };
    for (let i = 0; i < k.length; i++) { k[i] = chave(i * 4); cont.set(k[i], (cont.get(k[i]) || 0) + 1); }
    const pal = [...cont].sort((a, b) => b[1] - a[1]).slice(0, 255).map(x => x[0]), at = new Map(pal.map((c, i) => [c, i])), px = new Uint8Array(w * h);
    const perto = c => { let m = 1e9, r = 0; pal.forEach((p, i) => { const e = [24, 16, 8, 0].reduce((s, b) => s + ((c >>> b & 255) - (p >>> b & 255)) ** 2 * (b ? 1 : 2), 0); if (e < m) { m = e; r = i; } }); at.set(c, r); return r; };
    for (let i = 0; i < k.length; i++) px[i] = at.get(k[i]) ?? perto(k[i]);
    this.h.imagens[nome] = { w, h, n: pal.length, pal: this.bloco(new Uint8Array(pal.flatMap(c => [c >>> 24, c >>> 16 & 255, c >>> 8 & 255, c & 255]))), px: this.bloco(px) };
  }
  fim() { const out = new Uint8Array(this.tam); for (const [o, b] of this.partes) out.set(b, o); let s = ''; for (let i = 0; i < out.length; i += 32768) s += String.fromCharCode(...out.subarray(i, i + 32768)); return { h: this.h, b: btoa(s) }; }
}

/* ---------- leitura das malhas do three ---------- */
/** copia a geometria já na posição final; tinta multiplica a cor */
function ler(geo, m4, tinta, { uv = false } = {}) {
  const p = geo.attributes.position, n = geo.attributes.normal, c = geo.attributes.color, u = uv && geo.attributes.uv, g = { p: [], n: [], c: [], uv: u ? [] : null, i: [] };
  if (m4) n3.getNormalMatrix(m4);
  for (let i = 0; i < p.count; i++) {
    v3.fromBufferAttribute(p, i); if (m4) v3.applyMatrix4(m4); g.p.push(v3.x, v3.y, v3.z);
    if (n) v3.fromBufferAttribute(n, i); else v3.set(0, 1, 0); if (m4) v3.applyMatrix3(n3); v3.normalize(); g.n.push(v3.x, v3.y, v3.z);
    const k = tinta || { r: 1, g: 1, b: 1 }; g.c.push(k.r * (c ? c.getX(i) : 1), k.g * (c ? c.getY(i) : 1), k.b * (c ? c.getZ(i) : 1));
    if (u) g.uv.push(u.getX(i), 1 - u.getY(i));
  }
  const id = geo.index; if (id) for (let i = 0; i < id.count; i++) g.i.push(id.getX(i)); else for (let i = 0; i < p.count; i++) g.i.push(i);
  return g;
}
function fundir(list) {
  const o = { p: [], n: [], c: [], uv: list.every(g => g.uv) ? [] : null, i: [] };
  for (const g of list) { const b = o.p.length / 3; for (const k of ['p', 'n', 'c']) for (const x of g[k]) o[k].push(x); if (o.uv) for (const x of g.uv) o.uv.push(x); for (const x of g.i) o.i.push(x + b); }
  return o;
}
/** divide em pedaços que o Roblox aceita (até 20 mil triângulos) */
function partir(g, max = 15000) {
  if (g.i.length / 3 <= max && g.p.length / 3 < 50000) return [g];
  const out = [], ntri = g.i.length / 3, cen = Array.from({ length: ntri }, (_, t) => t);
  const ang = t => { const a = g.i[t * 3]; return Math.atan2(g.p[a * 3], g.p[a * 3 + 2]); }; cen.sort((a, b) => ang(a) - ang(b));
  for (let s = 0; s < ntri; s += max) {
    const m = new Map(), o = { p: [], n: [], c: [], uv: g.uv ? [] : null, i: [] };
    for (const t of cen.slice(s, s + max)) for (let j = 0; j < 3; j++) { const v = g.i[t * 3 + j]; if (!m.has(v)) { m.set(v, o.p.length / 3); for (const k of ['p', 'n', 'c']) o[k].push(g[k][v * 3], g[k][v * 3 + 1], g[k][v * 3 + 2]); if (o.uv) o.uv.push(g.uv[v * 2], g.uv[v * 2 + 1]); } o.i.push(m.get(v)); }
    out.push(o);
  }
  return out;
}
function classe(m) {
  if (m.isMeshBasicMaterial) return 'luz';
  if (m.isMeshStandardMaterial) { if (m.emissive && m.emissive.getHex() && m.emissiveIntensity > 0.5) return 'luz'; if (m.metalness > 0.5) return m.roughness < 0.2 ? 'vidro' : 'metal'; return m.roughness < 0.2 ? 'gelo' : 'liso'; }
  return 'fosco';
}
const dupla = m => m.side === THREE.DoubleSide || undefined, r4 = v => Math.round(v * 1e4) / 1e4;
const pos_ = new THREE.Vector3(), qua = new THREE.Quaternion(), esc = new THREE.Vector3();
const lugar = m => { m.decompose(pos_, qua, esc); return [pos_.x, pos_.y, pos_.z, qua.x, qua.y, qua.z, qua.w, esc.x, esc.y, esc.z].map(r4); };
function solta(P, g, mat, extra = {}) { for (const q of partir(g)) P.objeto({ m: P.malha(q), k: mat, ...extra }); }

/* ---------- mapas ---------- */
function exportarMapa(id) {
  const P = new Pacote(), scene = new THREE.Scene(); ajuste.leve = false;
  setMap(scene, 'espaco', 1); setMap(scene, 'floresta', 1); const M = setMap(scene, id, 2) ?? MAPS[id], g = scene.children.at(-1); g.updateMatrixWorld(true);
  P.h.nome = M.name; P.h.luz = M.luz; P.h.arquibancada = M.arquibancada !== false; P.h.id = id;
  const avulsas = new Map(), uid = new Map(); let nimg = 0; const chaveGeo = geo => { if (!uid.has(geo)) uid.set(geo, 'g' + uid.size); return uid.get(geo); };
  const junta = (k, dup, q, x = {}) => { const c = k + (dup ? 'd' : '') + (x.anda || ''); if (!avulsas.has(c)) avulsas.set(c, [k, dup, [], x]); avulsas.get(c)[2].push(q); };
  g.traverse(o => {
    let pai = o.parent; const mat = o.material;
    if (!o.geometry || !mat) return;
    if (o.isPoints) { const u = mat.uniforms, vy = +mat.vertexShader.match(/tempo \* (-?[\d.]+)/)[1] * u.b.value.y; P.h.pontos = { c: u.c.value.clone().multiplyScalar(1 / Math.max(1, u.c.value.r, u.c.value.g, u.c.value.b)).getHex(), n: o.geometry.attributes.position.count, vy, caixa: u.b.value.toArray(), soma: mat.blending === THREE.AdditiveBlending }; return; }
    if (mat.isShaderMaterial) {
      const u = mat.uniforms;
      if (u.raso) { P.h.agua = { y: o.position.y, raso: u.raso.value.getHex(), fundo: u.deep.value.getHex(), espuma: u.esp.value }; return; }
      if (u.sc && o.isInstancedMesh) { // nuvens
        const cor = u.a.value, m = P.malha({ ...ler(o.geometry), c: null }, chaveGeo(o.geometry)), l = []; const t = new THREE.Matrix4(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, t); l.push(lugar(t)); } P.objeto({ m, k: 'nuvem', em: l, cor: cor.getHex() }); return;
      }
      if (o.geometry.attributes.borda) { // lava
        const q = ler(o.geometry), b = o.geometry.attributes.borda, a = new THREE.Color(0xff5a12), z = new THREE.Color(0xffb52e); q.c = []; for (let i = 0; i < b.count; i++) { const c = a.clone().lerp(z, b.getX(i)); q.c.push(c.r, c.g, c.b); } junta('lava', true, q); return;
      }
      if (u.map && mat.map) { // planetas
        const cv = canvas(512, 256), x = cv.getContext('2d'), im = x.createImageData(512, 256), s = mat.map.image.data; for (let j = 0; j < 256; j++) for (let i = 0; i < 512; i++) { const a = (j * 512 + i) * 4, d = ((255 - j) * 512 + i) * 4; for (let k = 0; k < 3; k++) im.data[d + k] = lin(s[a + k] / 255); im.data[d + 3] = 255; } x.putImageData(im, 0, 0);
        const n = 'img' + nimg++; P.imagem(n, cv); const q = ler(o.geometry, null, null, { uv: true }); q.c = null; P.objeto({ m: P.malha(q), k: 'planeta', img: n, em: [lugar(o.matrixWorld)] });
      }
      return; // brilho em volta dos planetas: fica de fora
    }
    if (mat.map) { // letreiros
      P.h.letreiros ??= []; const nomes = ['HOTEL', 'AERO BAR', 'CINEMA', 'VÔLEI', 'RÁDIO 80'], cores = [0xff5fa2, 0x4fe0ff, 0xffc04a, 0x7dff9a, 0xff7a4a], i = P.h.letreiros.length; P.h.letreiros.push({ t: nomes[i], c: cores[i], w: o.geometry.parameters.width, em: lugar(o.matrixWorld) }); return;
    }
    if (o.isInstancedMesh) {
      const t = new THREE.Matrix4(), c = new THREE.Color(), vento = /^vento0\.09/.test(mat.customProgramCacheKey?.() ?? '');
      if (id === 'cidade' && o.geometry.type === 'BoxGeometry' && mat.onBeforeCompile.toString().includes('vBn')) { predios(P, o); return; }
      if (o.frustumCulled === false && !o.computeBoundingSphere) return;
      const lista = []; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, t); const it = [t.clone(), o.instanceColor ? (o.getColorAt(i, c), c.clone()) : null]; if (Math.abs(t.determinant()) > 1e-9) lista.push(it); }
      if (!lista.length) { if (id === 'cidade' && o.count > 50) { const m = P.malha(ler(o.geometry)); P.h.carros = { m, n: 60 }; } else if (id !== 'cidade' && mat.color) (P.h.fumaca ??= []).push(o.uuid) && P.h.fumaca.pop(); return; }
      if (vento) { (exportarMapa.capim ??= []).push([o.geometry, lista]); return; }
      const tris = (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
      if (mat.transparent) { for (const [m] of lista) junta('poca', false, ler(o.geometry, m)); return; }
      if (tris < 60) { const q = lista.map(([m, k]) => ler(o.geometry, m, k)); junta(classe(mat), dupla(mat), fundir(q)); return; }
      const m = P.malha(ler(o.geometry), chaveGeo(o.geometry)); P.objeto({ m, k: classe(mat), d: dupla(mat), em: lista.map(([a, k]) => [...lugar(a), ...(k ? [k.getHex()] : [])]) });
      return;
    }
    if (mat.transparent && o.geometry.attributes.color?.itemSize === 4) { junta('anel', true, ler(o.geometry, o.matrixWorld)); return; }
    // peças que se mexem continuam separadas
    let anda = ''; while (pai && pai !== g) { if (pai.isGroup) anda = id === 'base' ? 'antena' : id === 'oceano' ? 'navio' : id === 'ilha' ? 'barcos' : ''; pai = pai.parent; }
    const q = ler(o.geometry, o.matrixWorld, mat.vertexColors ? null : mat.color); junta(classe(mat), dupla(mat), q, anda ? { anda } : {});
  });
  // capim: moitas grandes repetidas, em vez de milhares de tufos soltos
  for (const [geo, lista] of exportarMapa.capim ?? []) (P.capim ??= new Map()).set(geo.attributes.position.count, [geo, ...((P.capim.get(geo.attributes.position.count) ?? []).slice(1)), ...lista]);
  exportarMapa.capim = [];
  for (const [, [geo, ...l]] of P.capim ?? []) { const perto = l.filter(([m]) => Math.hypot(m.elements[12], m.elements[14]) < 92), k = Math.max(1, Math.ceil(perto.length * (geo.index.count / 3) / 42000)); junta('capim', true, fundir(perto.filter((_, i) => i % k === 0).map(([m, c]) => ler(geo, m, c)))); }
  for (const [k, dup, l, x] of avulsas.values()) solta(P, fundir(l), k, { d: dup, ...x });
  // fumaça e pássaros são refeitos com as partículas do Roblox
  P.h.fumaca = { base: [[-170, 14, -120, 0x5d5a55, 6, 60]], vulcao: [[0, 92, 205, 0x57423f, 17, 95]], neve: [[-62, 7, -56, 0xdfe5ee, 1.3, 13], [69, 7, -57, 0xdfe5ee, 1.3, 13]] }[id];
  P.h.passaros = { floresta: 15, deserto: 5, aeroporto: 5, oceano: 20, ilha: 15 }[id];
  return P.fim();
}
/** prédios da cidade: caixas com janelas numa imagem que se repete, e algumas janelas acesas de verdade perto da arena */
function predios(P, o) {
  if (!P.h.imagens.janelas) {
    const cv = canvas(256, 512), c = cv.getContext('2d'); let s = 9; const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; c.fillStyle = '#34374f'; c.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 16; j++) { const on = r() < 0.36, k = 0.55 + 0.45 * r(); c.fillStyle = on ? (r() < 0.8 ? `rgb(${255 * k},${205 * k},${130 * k})` : `rgb(${165 * k},${215 * k},${255 * k})`) : '#10131f'; c.fillRect(i * 32 + 6, j * 32 + 7, 20, 18); }
    P.imagem('janelas', cv);
  }
  const t = new THREE.Matrix4(), q = { p: [], n: [], c: null, uv: [], i: [] }, luz = { p: [], n: [], c: [], uv: null, i: [] }; let s = 77; const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  for (let k = 0; k < o.count; k++) {
    o.getMatrixAt(k, t); t.decompose(pos_, qua, esc); const [x, y, z] = pos_.toArray(), [w, h, d] = esc.toArray(), ou = Math.floor(r() * 8) / 8, ov = Math.floor(r() * 16) / 16, perto = Math.hypot(x, z) < 125;
    for (const [nx, nz, L, D] of [[0, 1, w, d], [0, -1, w, d], [1, 0, d, w], [-1, 0, d, w]]) {
      const ax = nz, az = -nx, b = q.p.length / 3, cols = Math.max(1, Math.round(L / 1.55)), lin_ = Math.max(1, Math.round(h / 2.3));
      for (const [a, e] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { q.p.push(x + nx * D / 2 + ax * a * L / 2, y + e * h / 2, z + nz * D / 2 + az * a * L / 2); q.n.push(nx, 0, nz); q.uv.push(ou + (a + 1) / 2 * cols / 8, ov + (1 - e) / 2 * lin_ / 16); }
      q.i.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
      if (perto) for (let n = 0; n < cols * lin_ * 0.06; n++) { const cx = (Math.floor(r() * cols) + 0.5) / cols - 0.5, cy = (Math.floor(r() * lin_) + 0.5) / lin_ - 0.5, f = luz.p.length / 3, col = new THREE.Color(r() < 0.8 ? 0xffc46e : 0x9fd4ff); for (const [a, e] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { luz.p.push(x + nx * (D / 2 + 0.04) + ax * (cx * L + a * 0.5), y + cy * h + e * 0.65, z + nz * (D / 2 + 0.04) + az * (cx * L + a * 0.5)); luz.n.push(nx, 0, nz); luz.c.push(col.r, col.g, col.b); } luz.i.push(f, f + 1, f + 2, f + 2, f + 1, f + 3); }
    }
  }
  solta(P, q, 'predio', { img: 'janelas' }); solta(P, luz, 'luz');
}

/* ---------- arena e bola ---------- */
function exportarArena() {
  const P = new Pacote(), scene = new THREE.Scene(), a = criarArena(scene); scene.updateMatrixWorld(true);
  const [stands, lamps] = a.g.children; let gente = 0;
  const bins = new Map(), junta = (c, q, k, d, x) => { if (!bins.has(c)) bins.set(c, [k, d, x, []]); bins.get(c)[3].push(q); };
  a.g.traverse(o => {
    if (!o.geometry || o.material.isShaderMaterial) return; const mat = o.material; let grupo = ''; for (let p = o.parent; p; p = p.parent) if (p === stands || p === lamps) grupo = 'arq';
    if (mat.map) { const w = mat.map.image; if (w.width === 1200) { const cv = canvas(768, 1024); cv.getContext('2d').drawImage(w, 0, 0, 768, 1024); P.imagem('piso', cv); } return; } // rede e placas são refeitas no Roblox
    if (o.isInstancedMesh) {
      const torcida = (o.geometry.index?.count ?? 0) / 3 > 40, t = new THREE.Matrix4(), c = new THREE.Color();
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, t); o.getColorAt(i, c); const q = ler(o.geometry, t, c); if (torcida) { if (gente++ % 5 === 4) continue; const lado = t.elements[12] > 0 ? 'd' : 'e'; junta('gente' + lado + gente % 3, q, 'fosco', false, { g: 'gente', fase: gente % 3 }); } else junta('cadeiras', q, 'fosco', false, { g: 'arq' }); }
      return;
    }
    junta(grupo + classe(mat) + (dupla(mat) ? 'd' : ''), ler(o.geometry, o.matrixWorld), classe(mat), dupla(mat), grupo ? { g: grupo } : {});
  });
  for (const [k, d, x, l] of bins.values()) solta(P, fundir(l), k, { d, ...x });
  const b = buildBall(1).children[0], q = ler(b.geometry, null, null, { uv: true }), cv = canvas(512, 256); q.c = null; cv.getContext('2d').drawImage(b.material.map.image, 0, 0, 512, 256); P.imagem('bola', cv); P.h.bola = P.malha(q);
  const sem = g => ({ ...ler(g), c: null }); P.h.anel = P.malha(sem(new THREE.TorusGeometry(2.7, 0.16, 6, 40).rotateX(Math.PI / 2))); P.h.esfera = P.malha(sem(new THREE.SphereGeometry(1, 20, 14)));
  const oct = new THREE.OctahedronGeometry(1); P.h.losango = P.malha(sem(oct));
  // malha hexagonal que acende na parede perto da bola
  const hx = canvas(256, 256), c = hx.getContext('2d'); c.strokeStyle = '#fff'; const R = 13; for (let i = -1; i < 14; i++) for (let j = -1; j < 13; j++) { const x = i * R * 1.5, y = j * R * 1.732 + (i & 1 ? R * 0.866 : 0), f = Math.max(0, 1 - Math.hypot(x - 128, y - 128) / 126) ** 1.3; if (f <= 0) continue; c.globalAlpha = f; c.lineWidth = 1.8; c.beginPath(); for (let k = 0; k <= 6; k++) c.lineTo(x + Math.cos(k * Math.PI / 3) * R * 0.96, y + Math.sin(k * Math.PI / 3) * R * 0.96); c.stroke(); } P.imagem('hex', hx);
  const nt = canvas(64, 64), d = nt.getContext('2d'); d.strokeStyle = '#fff'; d.lineWidth = 6; d.strokeRect(0, 0, 64, 64); P.imagem('rede', nt);
  P.h.arena = A; return P.fim();
}

/* ---------- avião ----------
   Uma imagem de 512 x 1024 por avião: vista de cima (512 x 512), de lado (512 x 256) e a fuselagem aberta (512 x 256),
   usada só pelas pinturas contínuas. Uma máscara diz onde vai a cor do corpo, das pontas e do filete branco. */
const TX = 512, TY = 1024, volta = i => !!i && LIVERIES[i][1].top === LIVERIES[i][1].side;
const uvTopo = (x, z) => [x / W + 0.5, (0.5 - z / W) * 0.5], uvLado = (z, y) => [z / W + 0.5, 0.5 + (1 - (y + 1) / 2.7) * 0.25], uvTubo = (a, z) => [a / 6.28319 + 0.5, 0.75 + (0.5 - z / W) * 0.25];
function pintadas(decal) {
  const m = planeMesh(0, false, { paint: 1, tips: 7, ring: 2, turbo: 4, cockpit: 0, decal }), out = { p: [], n: [], c: null, uv: [], i: [] }, regiao = [], cor = { [COLORS[1][1]]: 1, [COLORS[7][1]]: 2, [0xf1f3f8]: 3 };
  for (const o of m.g.children) {
    const r = o.isMesh && cor[o.material.color.getHex()], L = o.geometry?.attributes.livPos, N = o.geometry?.attributes.livNor; if (!r || !L || r === 3) continue;
    const p = o.geometry.attributes.position, n = o.geometry.attributes.normal, id = o.geometry.index, mapa = new Map();
    const vert = (k, carta) => { const c = k + carta; if (!mapa.has(c)) { mapa.set(c, out.p.length / 3); const x = p.getX(k), y = p.getY(k), z = p.getZ(k); out.p.push(x, y, z); out.n.push(n.getX(k), n.getY(k), n.getZ(k)); out.uv.push(...(carta === 't' ? uvTopo(x, z) : carta === 'l' ? uvLado(z, y) : uvTubo(L.getX(k) / 0.58, z))); } return mapa.get(c); };
    for (let t = 0; t < id.count; t += 3) {
      const k = [0, 1, 2].map(j => id.getX(t + j)), tubo = volta(decal) && k.every(q => N.getY(q) === 1 && N.getX(q) === 0 && Math.abs(L.getX(q) - p.getX(q)) + Math.abs(L.getX(q)) > 1e-5 && Math.abs(p.getX(q)) < 0.75 && Math.abs(Math.hypot(p.getX(q), p.getY(q))) > 0.05 && !(Math.abs(L.getX(q) - p.getX(q)) < 1e-6));
      const ax = k.reduce((s, q) => s + Math.abs(n.getX(q)), 0), ay = k.reduce((s, q) => s + Math.abs(n.getY(q)), 0), carta = tubo ? 'b' : ax > ay ? 'l' : 't';
      out.i.push(...k.map(q => vert(q, carta))); regiao.push(r);
    }
  }
  return { out, regiao };
}
function exportarAviao() {
  const P = new Pacote(), mask = canvas(TX, TY), c = mask.getContext('2d'); P.h.pecas = {};
  // máscara das cores: R = corpo, G = pontas, B = filete
  c.fillStyle = '#f00'; c.fillRect(0, 0, TX, TY);
  const X = x => (x / W + 0.5) * TX, Z = z => (0.5 - z / W) * 512, faixa = (cor, x0, x1, z0, z1) => { c.fillStyle = cor; for (const s of [-1, 1]) c.fillRect(Math.min(X(s * x0), X(s * x1)), Z(z1), (x1 - x0) / W * TX, (z1 - z0) / W * 512); };
  faixa('#0f0', 0.3 + 2.3 * 0.74, 2.7, -1.2, 1.4); faixa('#00f', 0.3 + 2.3 * 0.715, 0.3 + 2.3 * 0.745, -1.2, 1.4); faixa('#0f0', 0.15 + 0.98 * 0.66, 1.4, -2.7, -1.25);
  c.fillStyle = '#0f0'; const yl = y => 512 + (1 - (y + 1) / 2.7) * 256; c.fillRect(X(-2.7), 512, X(-1) - X(-2.7), yl(0.22 + 1.06 * 0.7) - 512); // ponta do leme
  // nas asas vistas de lado também vale a cor da ponta: a carta de lado só tem fuselagem e leme
  P.imagem('mascara', mask);
  P.imagem('detalhe', detalhe());
  for (const [nome, d] of [['normal', 6], ['liso', 1]]) { const q = pintadas(d === 6 ? 5 : 1).out; P.h.pecas[nome === 'normal' ? 'volta' : 'corpo'] = P.malha(q); }
  // peças sem pintura
  const m = planeMesh(0, false, { paint: 1, tips: 7, ring: 2, turbo: 4, cockpit: 0, decal: 0 }), ringHex = COLORS[2][1], fixas = {}; m.g.scale.setScalar(1); m.g.updateMatrixWorld(true);
  const cabine = m.g.children.find(o => o.isGroup && Math.abs(o.position.z - 0.24) < 1e-6), flame = m.flame; let cupula = null; const luzes = [];
  for (const o of [...m.g.children]) {
    if (!o.isMesh || o.geometry.attributes.livPos) continue; const h = o.material.color.getHex(), mat = o.material;
    if (o.geometry.type === 'OctahedronGeometry' && !mat.isMeshStandardMaterial) continue;
    if (mat.transparent && mat.opacity < 0.5) { cupula = { m: P.malha({ ...ler(o.geometry, o.matrix), c: null }) }; continue; }
    if (mat.emissive?.getHex()) { luzes.push(ler(o.geometry, o.matrix, new THREE.Color(h === 0xffffff || mat.transparent ? 0xfff0d0 : h))); continue; }
    const k = h === ringHex ? 'anel' : mat.metalness > 0.5 ? 'metal' : 'escuro'; (fixas[k] ??= []).push(k === 'anel' ? { ...ler(o.geometry, o.matrix) } : ler(o.geometry, o.matrix, mat.color));
  }
  for (const k in fixas) { const q = fundir(fixas[k]); if (k === 'anel') q.c = null; P.h.pecas[k] = P.malha(q); }
  // escapamentos ficam só nas pinturas sem boca de tubarão: vão à parte
  P.h.luzes = P.porCor(P.malha(fundir(luzes)), 20); P.h.pecas.cupula = cupula.m;
  const hel = { cubo: [], pas: [] }; for (const o of m.prop.children) if (!o.material.transparent) (o.material.vertexColors ? hel.pas : hel.cubo).push(ler(o.geometry, (o.updateMatrix(), o.matrix)));
  P.h.pecas.cubo = P.malha({ ...fundir(hel.cubo), c: null }); P.h.pecas.pas = P.malha(fundir(hel.pas));
  P.h.chamas = flame.children.map(o => P.malha({ ...ler(o.geometry), c: null }));
  // cabines
  P.h.cabines = COCKPITS.map((_, i) => {
    const q = planeMesh(0, false, { ...{ paint: 1, tips: 7, ring: 2, turbo: 4, decal: 0 }, cockpit: i }).g, aqua = i === 1, cab = q.children.find(o => o.isGroup && Math.abs(o.position.z - 0.24) < 1e-6), inv = new THREE.Matrix4(); cab.updateMatrixWorld(true); inv.copy(cab.matrixWorld).invert();
    const nos = new Map(), vivo = o => { for (let p = o; p && p !== cab; p = p.parent) for (const k of ['blink', 'swim', 'bubble', 'pant']) if (p.userData[k] !== undefined) return [k, p]; return ['', cab]; };
    cab.traverse(o => {
      if (!o.isMesh) return; const [tipo, dono] = vivo(o), base = tipo ? new THREE.Matrix4().multiplyMatrices(inv, dono.matrixWorld) : new THREE.Matrix4(), rel = tipo ? dono.matrixWorld.clone().invert().multiply(o.matrixWorld) : inv.clone().multiply(o.matrixWorld), mat = o.material;
      const k = mat.transparent ? 'vidro' + mat.opacity : classe(mat) === 'gelo' ? 'liso' : classe(mat), ch = dono.uuid + '|' + k + '|' + (dupla(mat) ? 1 : 0); let tinta = mat.vertexColors ? null : mat.color; if (mat.emissive?.getHex()) tinta = mat.emissive;
      if (!nos.has(ch)) nos.set(ch, { tipo, base, k, d: dupla(mat), v: tipo === 'bubble' ? dono.userData.bubble : undefined, l: [] }); nos.get(ch).l.push(ler(o.geometry, rel, tinta));
    });
    return { y: cab.position.y, e: cab.scale.x, aqua, nos: [...nos.values()].flatMap(n => (n.k === 'luz' ? P.porCor(P.malha(fundir(n.l)), 20) : [[P.malha(fundir(n.l))]]).map(([m, cor]) => ({ m, cor, k: n.k.replace(/[\d.]+$/, ''), t: n.k.startsWith('vidro') ? r4(1 - +n.k.slice(5)) : undefined, d: n.d, a: n.tipo || undefined, v: n.v, em: n.tipo ? lugar(n.base) : undefined }))) };
  });
  P.h.nomes = { cores: COLORS, adesivos: DECALS.map(d => d[0]), cabines: COCKPITS.map(d => [d[0], d[1]]) }; P.h.volta = LIVERIES.map((_, i) => volta(i));
  return P.fim();
}
/** painéis, rebites e fuligem em cinza: multiplica a pintura */
function detalhe() {
  const cv = canvas(TX, TY), c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, TX, TY);
  const T = (l, w = 1.2, o = 0.4) => { c.strokeStyle = `rgba(20,24,34,${o})`; c.lineWidth = w; c.beginPath(); l.forEach(([x, z]) => { const [u, v] = uvTopo(x, z); c.lineTo(u * TX, v * TY); }); c.stroke(); }, S = (l, w = 1.2, o = 0.35, f = uvLado) => { c.strokeStyle = `rgba(20,24,34,${o})`; c.lineWidth = w; c.beginPath(); l.forEach(([a, b]) => { const [u, v] = f(a, b); c.lineTo(u * TX, v * TY); }); c.stroke(); };
  for (const s of [-1, 1]) {
    T([[s * 1.35, -0.28], [s * 1.35, 0], [s * 2.3, -0.08], [s * 2.33, -0.3]], 1.7, 0.55); T([[s * 0.66, -0.2], [s * 0.66, 0.02], [s * 1.28, 0], [s * 1.28, -0.3]], 1.4, 0.45); T([[s * 0.62, 0.52], [s * 2.35, 0.38]], 1, 0.28); T([[s * 0.24, -1.92], [s * 1, -1.96]], 1.6, 0.5); for (const x of [0.95, 1.65, 2]) T([[s * x, 0.75], [s * x, 0.02]], 1, 0.3);
    const [u, v] = uvTopo(s * 0.72, 0.2), g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, 'rgba(18,16,18,.3)'); g.addColorStop(1, 'rgba(18,16,18,0)'); c.save(); c.translate(u * TX, v * TY); c.scale(0.3 / W * TX, 1 / W * 512); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore();
  }
  for (const z of [1.02, 0.42, -0.3, -1.42]) { S([[z, -0.62], [z, 0.62]]); S([[-3.1, z], [3.1, z]], 1.1, 0.33, uvTubo); T([[-0.45, z], [0.45, z]], 1.1, 0.33); }
  S([[1, 0.26], [-1.9, 0.2]], 1, 0.22); S([[1, -0.33], [-1.5, -0.12]], 1, 0.22); S([[-1.92, 0.26], [-2, 1.12]], 1.6, 0.5); S([[0.42, 0.18], [0.14, 0.18], [0.14, -0.08], [0.42, -0.08], [0.42, 0.18]], 1.2, 0.38);
  const sombra = (y0, y1) => { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.17)'); c.fillStyle = g; c.fillRect(0, y0, TX, y1 - y0); }; sombra(512 + (1 - 1.35 / 2.7) * 256, 512 + (1 - 0.5 / 2.7) * 256);
  return cv;
}
function exportarPintura(i) {
  const P = new Pacote(), cv = canvas(TX, TY), c = cv.getContext('2d'), s = liveryCanvases(i); c.imageSmoothingQuality = 'high';
  c.drawImage(s.top, 0, 0, 512, 512); c.drawImage(s.side, 0, 512, 512, 256);
  if (volta(i)) { const w = 3.1416 * 0.58 / W * 1024; c.drawImage(s.top, 512 - w, 0, w * 2, 1024, 0, 768, 512, 256); }
  P.imagem('p', cv); return P.fim();
}

/* ---------- desenhos do menu ---------- */
const TIERS = ['#c98b5a', '#c9d3e0', '#ffd24a', '#6fe3d0', '#6fb0ff', '#d08bff'];
function emblem(level, color) {
  let wings = ''; for (let k = 0; k <= Math.min(level, 4); k++) { const y = 36 + k * 8, x = 1 + k * 5; wings += `<path d="M34 ${y + 4}L${x} ${y - 7}L${x + 5} ${y + 1}L34 ${y + 10}Z"/>`; }
  return `<g fill="${color}">${wings}<g transform="matrix(-1 0 0 1 100 0)">${wings}</g></g><path d="M50 14L70 24V52Q70 72 50 84Q30 72 30 52V24Z" fill="#0a0f18" stroke="${color}" stroke-width="5" stroke-linejoin="round"/><path d="M50 27L55 44H62V50L55 52V60L59 65H41L45 60V52L38 50V44H45Z" fill="${color}"/>${level > 4 ? `<path d="M50 0l3 7 7 .6-5.4 4.8 1.7 7L50 15.6l-6.3 3.8 1.7-7L40 7.6 47 7z" fill="${color}"/>` : ''}`;
}
const T = (x, y, t, size = 18, color = '#fff') => `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" font-weight="700" font-family="Barlow,Arial" text-anchor="middle">${t}</text>`;
const jet = (x, y, color, angle = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${s})"><path d="M38 0 Q30 -9 10 -9 L-34 -6 L-44 -22 L-52 -22 L-50 6 L12 10 Q32 8 38 0Z" fill="${color}"/><path d="M-6 2 L14 2 L-12 26 L-24 26Z" fill="#dbe4ff"/><ellipse cx="6" cy="-9" rx="11" ry="7" fill="#222838"/><rect x="39" y="-17" width="4" height="34" fill="#c9d4f5"/></g>`;
const ball = (x, y, r = 20) => `<g><circle cx="${x}" cy="${y}" r="${r}" fill="#fff4d0"/><path d="M${x - r} ${y}Q${x} ${y - r * .7} ${x + r} ${y}M${x} ${y - r}Q${x + r * .7} ${y} ${x} ${y + r}" stroke="#2455c9" stroke-width="4" fill="none"/></g>`;
const arrow = (d, color = '#f2c14b', dash = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${dash}" marker-end="url(#tip)"/>`;
const court = `<rect y="270" width="300" height="50" fill="#2d5f92"/><rect x="300" y="270" width="300" height="50" fill="#9a5626"/><path d="M300 270V150" stroke="#fff" stroke-width="7"/><path d="M286 160h28M286 185h28M286 210h28M286 235h28" stroke="#fff" stroke-width="2"/>`;
const ring = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="46" ry="13" fill="none" stroke="#f2c14b" stroke-width="7"/>`;
/** [título, desenho, teclas: [x, y, ação]] */
const SLIDES = [
  ['Derrube a bola no lado adversário', court + jet(110, 190, '#4a90d2', -20) + ball(185, 145) + arrow('M205 125Q330 0 455 245', '#fff', '4 12') + ball(465, 248) + T(465, 305, 'PONTO!', 26, '#f2c14b') + jet(520, 130, '#dc7a34', 180), []],
  ['Pilote o avião', jet(300, 160, '#4a90d2', 0, 1.7) + arrow('M300 100V55') + arrow('M300 215V262') + arrow('M205 160H150') + arrow('M395 160H450'), [[300, 28, 'up'], [300, 292, 'down'], [95, 160, 'left'], [505, 160, 'right']]],
  ['Turbo acelera · Freio fecha a curva', jet(190, 80, '#4a90d2', 0, 1.3) + '<path d="M118 80L40 62L75 80L30 92Z" fill="#ffd23a"/>' + arrow('M260 80H370') + jet(140, 235, '#4a90d2', 0, 1.1) + arrow('M200 235C330 240 330 150 215 160') + T(470, 265, 'FREIO', 16) + T(470, 130, 'TURBO', 16), [[470, 80, 'boost'], [470, 215, 'brake']]],
  ['Golpe: no alto, vira cortada', court + jet(195, 80, '#4a90d2', 22, 1.2) + ball(268, 108, 24) + '<path d="M250 62l10 18 6-22 4 24 18-14-10 22" stroke="#f2c14b" stroke-width="5" fill="none"/>' + arrow('M292 122L435 252') + T(90, 245, 'GOLPE', 16), [[90, 195, 'dash']]],
  ['O anel mostra onde a bola vai cair', court + ball(205, 50) + arrow('M205 85V225', '#fff', '4 12') + ring(205, 280) + jet(85, 225, '#4a90d2', -28) + arrow('M125 208L170 185') + T(85, 305, 'fique atrás', 18, '#f2c14b'), []],
  ['Até 3 toques por lado', court + jet(70, 215, '#4a90d2', -25, .8) + ball(120, 170, 15) + jet(170, 140, '#4a90d2', -35, .8) + ball(215, 90, 15) + arrow('M235 80Q330 30 420 150', '#fff', '4 12') + ball(432, 165, 15) + T(75, 165, '1', 34, '#f2c14b') + T(165, 90, '2', 34, '#f2c14b') + T(255, 55, '3', 34, '#f2c14b') + T(480, 110, 'CÂMERA', 16), [[480, 60, 'cam']]]
];
const svg = async (dentro, vb, w, h) => { const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${w}" height="${h}"><defs><marker id="tip" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="3.4" markerHeight="3.4" orient="auto"><path d="M0 0L10 5L0 10Z" fill="context-stroke"/></marker></defs>${dentro}</svg>`); await im.decode(); return im; };
async function exportarTelas() {
  const P = new Pacote(), th = canvas(512, 512), c = th.getContext('2d'); // miniaturas das pinturas: 8 por linha, 64 cada
  for (let i = 1; i < LIVERIES.length; i++) c.drawImage(liveryThumb(i), (i % 8) * 64, Math.floor(i / 8) * 64, 64, 64); P.imagem('pinturas', th);
  const em = canvas(576, 96), e = em.getContext('2d'); for (let i = 0; i < 6; i++) e.drawImage(await svg(emblem(i, TIERS[i]), '0 0 100 100', 96, 96), i * 96, 0); P.imagem('emblemas', em);
  for (let i = 0; i < SLIDES.length; i++) { const s = canvas(600, 320); s.getContext('2d').drawImage(await svg(SLIDES[i][1], '0 0 600 320', 600, 320), 0, 0); P.imagem('aula' + (i + 1), s); }
  // ícones do menu, brancos, 64 cada, na ordem de window.icones
  const ic = canvas(64 * window.icones.length, 64), k = ic.getContext('2d'); P.h.icones = {};
  for (const [i, [nome, d, cheio]] of window.icones.entries()) { P.h.icones[nome] = i; k.drawImage(await svg(`<g ${cheio ? 'fill="#fff"' : 'fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"'}>${d}</g>`, '0 0 24 24', 64, 64), i * 64, 0); } P.imagem('icones', ic);
  P.h.aulas = SLIDES.map(s => [s[0], s[2]]); return P.fim();
}
window.exportar = { mapas: MAP_IDS, pinturas: LIVERIES.length, mapa: exportarMapa, arena: exportarArena, aviao: exportarAviao, pintura: exportarPintura, telas: exportarTelas };
