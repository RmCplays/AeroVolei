// Escultura por campos de distância: formas que se fundem numa única superfície lisa.
import * as THREE from 'three';

/** elipsoide */
export const E = (c, r, color, k = 0.08) => ({ c, r: typeof r === 'number' ? [r, r, r] : r, color, k, type: 0 });
/** cápsula afunilada de a até b */
export const C = (a, b, ra, rb, color, k = 0.08) => ({ a, b, ra, rb, color, k, type: 1 });

function dist(p, x, y, z) {
  if (p.type === 0) {
    const dx = x - p.c[0], dy = y - p.c[1], dz = z - p.c[2], [a, b, c] = p.r;
    const k0 = Math.hypot(dx / a, dy / b, dz / c), k1 = Math.hypot(dx / (a * a), dy / (b * b), dz / (c * c));
    return k1 < 1e-9 ? -Math.min(a, b, c) : k0 * (k0 - 1) / k1;
  }
  const [ax, ay, az] = p.a, bx = p.b[0] - ax, by = p.b[1] - ay, bz = p.b[2] - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * bx + (y - ay) * by + (z - az) * bz) / (bx * bx + by * by + bz * bz || 1)));
  return Math.hypot(x - ax - bx * t, y - ay - by * t, z - az - bz * t) - (p.ra + (p.rb - p.ra) * t);
}
const smin = (a, b, k) => { if (k <= 0) return Math.min(a, b); const h = Math.max(0, Math.min(1, 0.5 + 0.5 * (b - a) / k)); return b + (a - b) * h - k * h * (1 - h); };

/**
 * solids: formas que compõem a peça; paint: regiões que só pintam; cuts: formas retiradas.
 * Devolve uma BufferGeometry com normais lisas e cores por vértice.
 */
export function sculpt(solids, { paint = [], cuts = [], cell = 0.028 } = {}) {
  cell *= 1.7; // cabeças são pequenas na tela: malha mais leve
  const field = (x, y, z) => {
    let d = 1e9;
    for (const p of solids) d = smin(d, dist(p, x, y, z), p.k);
    for (const p of cuts) d = -smin(-d, dist(p, x, y, z), p.k);
    return d;
  };
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const p of solids) {
    const pts = p.type === 0 ? [[p.c, p.r]] : [[p.a, [p.ra, p.ra, p.ra]], [p.b, [p.rb, p.rb, p.rb]]];
    for (const [c, r] of pts) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], c[i] - r[i] - 0.08); hi[i] = Math.max(hi[i], c[i] + r[i] + 0.08); }
  }
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / cell) + 1);
  const [nx, ny, nz] = n, val = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) val[id(i, j, k)] = field(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
  // redes de superfície: um vértice por célula cortada, um quadrado por aresta cortada
  const vert = new Int32Array(nx * ny * nz).fill(-1), pos = [], nor = [], col = [], idx = [];
  const corners = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const tmp = new THREE.Color(), base = new THREE.Color(), v = new Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0;
    for (let c = 0; c < 8; c++) { v[c] = val[id(i + corners[c][0], j + corners[c][1], k + corners[c][2])]; if (v[c] < 0) mask |= 1 << c; }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, m = 0;
    for (const [a, b] of edges) {
      if ((v[a] < 0) === (v[b] < 0)) continue;
      const t = v[a] / (v[a] - v[b]), A = corners[a], B = corners[b];
      sx += A[0] + (B[0] - A[0]) * t; sy += A[1] + (B[1] - A[1]) * t; sz += A[2] + (B[2] - A[2]) * t; m++;
    }
    let x = lo[0] + (i + sx / m) * cell, y = lo[1] + (j + sy / m) * cell, z = lo[2] + (k + sz / m) * cell;
    const e = 0.004;
    const gx = field(x + e, y, z) - field(x - e, y, z), gy = field(x, y + e, z) - field(x, y - e, z), gz = field(x, y, z + e) - field(x, y, z - e);
    const gl = Math.hypot(gx, gy, gz) || 1;
    vert[id(i, j, k)] = pos.length / 3;
    pos.push(x, y, z); nor.push(gx / gl, gy / gl, gz / gl);
    // cor: a da forma mais próxima, com transição curta entre vizinhas
    let near = 1e9, wsum = 0, r = 0, g = 0, b = 0;
    const ds = solids.map(p => { const d = dist(p, x, y, z); near = Math.min(near, d); return d; });
    solids.forEach((p, s) => { const w = Math.exp(-(ds[s] - near) / 0.012); tmp.set(p.color); r += tmp.r * w; g += tmp.g * w; b += tmp.b * w; wsum += w; });
    base.setRGB(r / wsum, g / wsum, b / wsum);
    for (const p of [...paint, ...cuts]) {
      const a = Math.max(0, Math.min(1, 0.5 - dist(p, x, y, z) / 0.022));
      if (a > 0) base.lerp(tmp.set(p.color), a);
    }
    col.push(base.r, base.g, base.b);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); };
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const s = val[id(i, j, k)] < 0;
    if (i < nx - 1 && j > 0 && k > 0 && s !== (val[id(i + 1, j, k)] < 0)) quad(vert[id(i, j - 1, k - 1)], vert[id(i, j, k - 1)], vert[id(i, j - 1, k)], vert[id(i, j, k)], !s);
    if (j < ny - 1 && i > 0 && k > 0 && s !== (val[id(i, j + 1, k)] < 0)) quad(vert[id(i - 1, j, k - 1)], vert[id(i - 1, j, k)], vert[id(i, j, k - 1)], vert[id(i, j, k)], !s);
    if (k < nz - 1 && i > 0 && j > 0 && s !== (val[id(i, j, k + 1)] < 0)) quad(vert[id(i - 1, j - 1, k)], vert[id(i, j - 1, k)], vert[id(i - 1, j, k)], vert[id(i, j, k)], !s);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}
