// Pinturas que cobrem o avião inteiro. Cada uma é desenhada em duas vistas (de cima e de lado)
// e projetada sobre fuselagem, asas e cauda. Onde fica transparente aparece a cor escolhida.
// Coordenadas em unidades do avião: nariz em z = +2, cauda em z = -2.15, pontas das asas em x = ±2.6.
export const W = 5.4, YMIN = -1, YH = 2.7, TAU = Math.PI * 2;
export const rnd = seed => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

// pincel: em "top" as coordenadas são (x, z); em "side" são (z, y)
export const poly = (c, col, p) => { c.fillStyle = col; c.beginPath(); p.forEach(([a, b]) => c.lineTo(a, b)); c.closePath(); c.fill(); };
export const rect = (c, col, a, b, w, h) => { c.fillStyle = col; c.fillRect(a, b, w, h); };
export const dot = (c, col, a, b, r, ry = r, rot = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(a, b, r, ry, rot, 0, TAU); c.fill(); };
export const line = (c, col, w, p, smooth = true) => {
  c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(...p[0]);
  if (smooth) for (let i = 1; i < p.length - 1; i++) c.quadraticCurveTo(...p[i], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
  else for (let i = 1; i < p.length - 1; i++) c.lineTo(...p[i]);
  c.lineTo(...p[p.length - 1]); c.stroke();
};
export const star = (c, col, a, b, r, n = 5, k = 0.45, rot = Math.PI / 2) => poly(c, col, Array.from({ length: n * 2 }, (_, i) => { const t = rot + i * Math.PI / n, d = i % 2 ? r * k : r; return [a + Math.cos(t) * d, b + Math.sin(t) * d]; }));
export const fill = (c, col) => rect(c, col, -3, -3, 6, 6);
export const mirror = (c, f) => { f(c, 1); c.save(); c.scale(-1, 1); f(c, -1); c.restore(); };

export function blobs(c, cols, seed, n, size) {
  const r = rnd(seed);
  for (let i = 0; i < n; i++) {
    const a = r() * 6 - 3, b = r() * 6 - 3, s = size * (0.6 + r() * 0.8), pts = [];
    for (let k = 0; k <= 10; k++) { const t = k / 10 * TAU, d = s * (0.5 + r() * 0.8); pts.push([a + Math.cos(t) * d * 1.3, b + Math.sin(t) * d * 0.8]); }
    c.fillStyle = cols[i % cols.length]; c.beginPath(); c.moveTo(...pts[0]);
    for (let k = 1; k < 10; k++) c.quadraticCurveTo(...pts[k], (pts[k][0] + pts[k + 1][0]) / 2, (pts[k][1] + pts[k + 1][1]) / 2);
    c.fill();
  }
}
export function shards(c, cols, seed, n, size) {
  const r = rnd(seed);
  for (let i = 0; i < n; i++) { const a = r() * 6 - 3, b = r() * 6 - 3; poly(c, cols[i % cols.length], Array.from({ length: 3 }, (_, k) => [a + Math.cos(k * 2.1 + r()) * size * (0.6 + r()), b + Math.sin(k * 2.1 + r()) * size * (0.6 + r())])); }
}
export function pixels(c, cols, seed, n, s) {
  const r = rnd(seed);
  for (let i = 0; i < n; i++) { let a = Math.round((r() * 6 - 3) / s) * s, b = Math.round((r() * 6 - 3) / s) * s; const col = cols[i % cols.length]; for (let k = 0; k < 9; k++) { rect(c, col, a, b, s * 1.04, s * 1.04); if (r() < 0.5) a += r() < 0.5 ? s : -s; else b += r() < 0.5 ? s : -s; } }
}
const camo = (base, cols, seed) => (c) => { fill(c, base); blobs(c, cols, seed, 70, 0.34); };
export const both = f => ({ top: f, side: f });

function sharkMouth(c, mouth, gum) {
  poly(c, gum, [[2.05, 0.12], [1.55, 0.2], [1.0, 0.1], [0.45, -0.2], [1.0, -0.42], [1.6, -0.46], [2.05, -0.3]]);
  poly(c, mouth, [[2.05, 0.05], [1.55, 0.11], [1.05, 0.02], [0.65, -0.19], [1.05, -0.33], [1.6, -0.36], [2.05, -0.23]]);
  for (let i = 0; i < 9; i++) {
    const z = 0.82 + i * 0.14, hi = z < 1.05 ? -0.08 + (z - 0.82) * 0.4 : 0.03 + Math.min(0.07, (z - 1.05) * 0.18), lo = z < 1.05 ? -0.26 - (z - 0.82) * 0.3 : -0.34;
    poly(c, '#e8e6de', [[z, hi], [z + 0.13, hi + 0.01], [z + 0.07, hi - 0.15]]);
    poly(c, '#e8e6de', [[z + 0.06, lo], [z + 0.19, lo], [z + 0.12, lo + 0.14]]);
  }
  dot(c, '#e8e6de', 1.25, 0.36, 0.17, 0.12, 0.2); dot(c, gum, 1.3, 0.35, 0.085); dot(c, '#111', 1.32, 0.35, 0.045);
}
export const bands = (c, list) => list.forEach(([col, z, w]) => rect(c, col, -3, z, 6, w));
export const wingBands = (c, list) => mirror(c, () => list.forEach(([col, x, w]) => rect(c, col, x, -0.6, w, 1.9)));
export function flames(c, z0, y0, h, cols) {
  cols.forEach((col, k) => {
    const s = 1 - k * 0.24, pts = [[z0, y0 + h * s]];
    for (let i = 0; i < 4; i++) { const y = y0 + h * s * (1 - (i + 0.5) / 2); pts.push([z0 - (1.5 + (i % 2) * 0.8) * s, y + 0.06], [z0 - 0.45 * s, y - h * s * 0.2]); }
    pts.push([z0, y0 - h * s]); poly(c, col, pts);
  });
}
function stripesAcross(c, col, seed, n, w) {
  const r = rnd(seed);
  for (let i = 0; i < n; i++) {
    const b = -2.4 + i * 4.6 / n + r() * 0.12, a = r() * 0.6;
    for (const s of [-1, 1]) { const x0 = s * (0.05 + a), len = 0.7 + r() * 1.3; poly(c, col, [[x0, b], [x0 + s * len * 0.5, b + w * (0.5 + r())], [x0 + s * len, b + r() * 0.3], [x0 + s * len * 0.45, b + w * 0.1]]); }
  }
}
function spots(c, seed, outer, inner) {
  const r = rnd(seed);
  for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) {
    const a = i * 0.34 + r() * 0.18, b = j * 0.34 + r() * 0.18, s = 0.09 + r() * 0.05;
    dot(c, inner, a, b, s * 0.8);
    c.strokeStyle = outer; c.lineWidth = s * 0.55;
    for (const t of [r() * 2, 2.4 + r(), 4.5 + r()]) { c.beginPath(); c.arc(a, b, s, t, t + 1.2); c.stroke(); }
  }
}
export function scales(c, a1, a2) {
  for (let j = 14; j >= -14; j--) for (let i = -12; i <= 12; i++) { const x = i * 0.26 + (j & 1 ? 0.13 : 0), y = j * 0.16; dot(c, a1, x, y, 0.15); dot(c, a2, x, y + 0.035, 0.115); }
}
export function hex(c, seed) {
  const r = rnd(seed), s = 0.19;
  for (let i = -12; i <= 12; i++) for (let j = -10; j <= 10; j++) {
    const a = i * s * 1.5, b = j * s * 1.732 + (i & 1 ? s * 0.866 : 0), v = r();
    const p = Array.from({ length: 6 }, (_, k) => [a + Math.cos(k * TAU / 6) * s * 0.9, b + Math.sin(k * TAU / 6) * s * 0.9]);
    if (v < 0.3) poly(c, v < 0.1 ? '#d8a33a' : '#2b2d33', p); else line(c, '#2b2d33', 0.025, [...p, p[0]], false);
  }
}
function circuit(c, seed) {
  fill(c, '#10241f'); const r = rnd(seed);
  for (let i = 0; i < 110; i++) {
    let a = Math.round((r() * 6 - 3) * 6) / 6, b = Math.round((r() * 6 - 3) * 6) / 6; const p = [[a, b]];
    for (let k = 0; k < 3; k++) { const d = 0.17 + r() * 0.4; if (k % 2) b += d; else a += d * (r() < 0.5 ? -1 : 1); p.push([a, b]); }
    line(c, i % 4 ? '#3f9c7d' : '#c9a44c', 0.028, p, false); dot(c, '#c9a44c', a, b, 0.045);
  }
}
function splash(c, seed) {
  const r = rnd(seed), cols = ['#b8486f', '#3d8fa6', '#d2a53c', '#6b9a4a', '#7a589c'];
  for (let i = 0; i < 26; i++) { const a = r() * 5.6 - 2.8, b = r() * 5 - 2.5, s = 0.12 + r() * 0.22, col = cols[i % 5]; blobs1(c, col, a, b, s, r); for (let k = 0; k < 9; k++) { const t = r() * TAU, d = s * (1.3 + r()); dot(c, col, a + Math.cos(t) * d, b + Math.sin(t) * d, s * 0.14 * r() + 0.015); } }
}
function blobs1(c, col, a, b, s, r) { poly(c, col, Array.from({ length: 18 }, (_, k) => { const t = k / 18 * TAU, d = s * (k % 3 === 0 ? 1.45 : 0.75 + r() * 0.3); return [a + Math.cos(t) * d, b + Math.sin(t) * d]; })); }
export function galaxy(c, seed) {
  fill(c, '#151233'); const r = rnd(seed);
  for (let i = 0; i < 22; i++) { const a = r() * 6 - 3, b = r() * 6 - 3, g = c.createRadialGradient(a, b, 0, a, b, 0.9); const col = ['116,60,150', '40,100,160', '160,60,110'][i % 3]; g.addColorStop(0, `rgba(${col},.55)`); g.addColorStop(1, `rgba(${col},0)`); rect(c, g, a - 0.9, b - 0.9, 1.8, 1.8); }
  for (let i = 0; i < 700; i++) dot(c, '#e9e6ff', r() * 6 - 3, r() * 6 - 3, 0.008 + r() ** 5 * 0.03);
  for (let i = 0; i < 16; i++) star(c, '#fff6d8', r() * 5 - 2.5, r() * 4 - 2, 0.09, 4, 0.18);
}
export function lava(c, seed, bg, crack, hot) {
  fill(c, bg); const r = rnd(seed);
  for (let i = 0; i < 70; i++) { let a = r() * 6 - 3, b = r() * 6 - 3; const p = [[a, b]]; for (let k = 0; k < 4; k++) { a += r() * 0.7 - 0.35; b += r() * 0.7 - 0.35; p.push([a, b]); } line(c, crack, 0.07, p, false); line(c, hot, 0.025, p, false); }
}
export const grad = (c, x0, y0, x1, y1, stops) => { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
export function flag(c, a, b, w, h) {
  poly(c, '#d9ad3c', [[a - w, b], [a, b + h], [a + w, b], [a, b - h]]);
  const r = h * 0.56; dot(c, '#2b4c82', a, b, r);
  line(c, '#e4e2da', r * 0.2, [[a - r * 0.93, b + r * 0.22], [a, b + r * 0.34], [a + r * 0.88, b - r * 0.3]]);
}
const WHITE = '#e4e2da', BLACK = '#1d1f23', RED = '#a93a34', YEL = '#d9ad3c', BLUE = '#2b4c82', GRN = '#2f6b48', ORG = '#cc6f2e';

// [nome, { top, side }, vista da miniatura]
export const LIVERIES = [
  ['Nenhuma', null],
  ['Tigre Voador (boca de tubarão)', { side: c => sharkMouth(c, '#2a1214', RED), top: c => mirror(c, () => { dot(c, BLUE, 1.75, 0.45, 0.27); star(c, WHITE, 1.75, 0.45, 0.24); dot(c, RED, 1.75, 0.45, 0.08); }) }, 'side'],
  ['Javali (A-10)', { side: c => { fill(c, '#7d848a'); rect(c, '#646b72', -3, 0.28, 6, 2); sharkMouth(c, BLACK, RED); }, top: c => { fill(c, '#646b72'); blobs(c, ['#737a80'], 4, 22, 0.5); mirror(c, () => rect(c, YEL, 2.2, -1, 0.14, 3)); } }, 'side'],
  ['Listras do Dia D', { top: c => { wingBands(c, [[WHITE, 1.05, 0.2], [BLACK, 1.25, 0.2], [WHITE, 1.45, 0.2], [BLACK, 1.65, 0.2], [WHITE, 1.85, 0.2]]); [WHITE, BLACK, WHITE, BLACK, WHITE].forEach((col, i) => rect(c, col, -0.6, -1.33 + i * 0.16, 1.2, 0.162)); }, side: c => [WHITE, BLACK, WHITE, BLACK, WHITE].forEach((col, i) => rect(c, col, -1.33 + i * 0.16, -1, 0.162, 1.75)) }],
  ['Barão Vermelho', { top: c => { fill(c, '#8f2a27'); bands(c, [[WHITE, -2.4, 0.95]]); mirror(c, () => rect(c, WHITE, 2.1, -1, 0.12, 3)); }, side: c => { fill(c, '#8f2a27'); rect(c, WHITE, -3, -1, 1.55, 3); rect(c, BLACK, 1.25, -1, 0.14, 3); } }],
  ['Camuflagem selva', both(camo('#5a6b42', ['#39482e', '#7a6a47', '#2c3325'], 11))],
  ['Camuflagem deserto', both(camo('#c2a878', ['#9c7f55', '#d8c8a0', '#7d684a'], 23))],
  ['Camuflagem neve', both(camo('#d9dde0', ['#aab3ba', '#7c8891', '#eef0f0'], 37))],
  ['Camuflagem digital', both(c => { fill(c, '#7b8288'); pixels(c, ['#5b6268', '#a2a8ac', '#40464c'], 41, 170, 0.085); })],
  ['Estilhaço (Viggen)', both(c => { fill(c, '#5d6b45'); shards(c, ['#33442f', '#8d8a62', '#4a3f30', '#2a3526'], 55, 85, 0.55); })],
  ['Furtivo (F-22)', { top: c => { fill(c, '#767d86'); poly(c, '#565d66', [[0, 2.2], [0.8, 0.9], [0.4, 0.5], [2.1, 0.2], [1.2, -0.3], [1.7, -0.7], [0.3, -0.9], [0.9, -2], [0, -1.6], [-0.9, -2], [-0.3, -0.9], [-1.7, -0.7], [-1.2, -0.3], [-2.1, 0.2], [-0.4, 0.5], [-0.8, 0.9]]); }, side: c => { fill(c, '#767d86'); poly(c, '#565d66', [[2.2, 0.15], [1.1, 0.55], [0.6, 0.2], [-0.3, 0.45], [-1.0, 0.05], [-1.5, 1.4], [-2.4, 1.4], [-2.4, 0.2], [-1.2, -0.25], [0, -0.05], [0.9, -0.3]]); } }],
  ['Agressor azul', both(camo('#7e9bb3', ['#4d6d8c', '#2f4560', '#a8bccb'], 67))],
  ['Spitfire', { top: camo('#76664a', ['#4f5c38', '#4f5c38'], 71), side: c => { camo('#76664a', ['#4f5c38'], 72)(c); poly(c, '#a9bcc4', [[-3, -0.08], [-1, -0.14], [0.6, -0.02], [3, -0.1], [3, -1.2], [-3, -1.2]]); rect(c, YEL, -1.15, -1, 0.14, 3); } }],
  ['Nariz amarelo', { top: c => { bands(c, [[YEL, 1.25, 2]]); mirror(c, () => rect(c, YEL, 2.0, -1, 1, 3)); }, side: c => { rect(c, YEL, 1.25, -1, 2, 3); rect(c, YEL, -3, 0.85, 1.6, 1); } }, 'side'],
  ['Cauda xadrez (Mustang)', { top: c => { for (let i = -8; i < 8; i++) for (let j = 0; j < 6; j++) rect(c, (i + j) & 1 ? RED : WHITE, i * 0.2, -2.4 + j * 0.18, 0.2, 0.18); bands(c, [[RED, 1.5, 0.6]]); }, side: c => { for (let i = 0; i < 6; i++) for (let j = 0; j < 8; j++) rect(c, (i + j) & 1 ? RED : WHITE, -2.4 + i * 0.18, 0.38 + j * 0.18, 0.18, 0.18); rect(c, RED, 1.5, -1, 0.7, 3); } }, 'side'],
  ['Fumaça verde e amarela', { top: c => mirror(c, () => { poly(c, GRN, [[0, 1.3], [2.8, -0.35], [2.8, -0.75], [0, 0.55]]); poly(c, YEL, [[0, 0.55], [2.8, -0.75], [2.8, -1], [0, 0.15]]); poly(c, BLUE, [[0, -1.5], [1.4, -2.1], [1.4, -2.4], [0, -2]]); }), side: c => { poly(c, GRN, [[2.3, 0.18], [0.2, 0.22], [-2.4, 0.85], [-2.4, 0.4], [0.1, -0.08], [2.3, -0.12]]); poly(c, YEL, [[2.3, -0.12], [0.1, -0.08], [-2.4, 0.4], [-2.4, 0.15], [0, -0.28], [2.3, -0.3]]); rect(c, BLUE, -2.4, 1.05, 1.2, 0.3); } }],
  ['Acrobacia azul e dourado', { top: c => { fill(c, '#1f3156'); mirror(c, () => { poly(c, YEL, [[0, 1.2], [2.8, -0.2], [2.8, -0.36], [0, 0.95]]); poly(c, YEL, [[0, -1.35], [1.3, -1.85], [1.3, -1.98], [0, -1.55]]); }); }, side: c => { fill(c, '#1f3156'); line(c, YEL, 0.11, [[2.3, -0.1], [0.4, 0.06], [-1.2, 0.05], [-2.4, 0.7]]); rect(c, YEL, -2.4, 0.95, 1.4, 0.09); } }],
  ['Trovão tricolor', { top: c => { fill(c, WHITE); mirror(c, () => { poly(c, RED, [[0, 2.3], [2.8, -0.2], [2.8, -0.55], [0, 1.2]]); poly(c, BLUE, [[0, 1.2], [2.8, -0.55], [2.8, -1], [0, 0.45]]); poly(c, RED, [[0, -0.9], [1.4, -2], [1.4, -2.4], [0, -1.5]]); }); }, side: c => { fill(c, WHITE); poly(c, RED, [[2.3, 0.3], [-2.4, -0.05], [-2.4, -0.4], [2.3, -0.1]]); poly(c, BLUE, [[2.3, -0.1], [-2.4, -0.4], [-2.4, -1], [2.3, -1]]); for (let i = 0; i < 4; i++) star(c, BLUE, -1.95 + i * 0.22, 0.62 + i * 0.1, 0.09); } }],
  ['Flecha vermelha', { top: c => { fill(c, '#9e2f30'); poly(c, WHITE, [[0, 1.9], [2.6, -0.55], [2.0, -0.55], [0, 1.15], [-2.0, -0.55], [-2.6, -0.55]]); poly(c, WHITE, [[0, -1.25], [1.2, -2.1], [0.75, -2.1], [0, -1.65], [-0.75, -2.1], [-1.2, -2.1]]); }, side: c => { fill(c, '#9e2f30'); poly(c, WHITE, [[2.3, 0], [0.8, 0.2], [-2.4, 0.08], [-2.4, -0.12], [0.8, -0.08]]); poly(c, WHITE, [[-1.2, 0.4], [-1.75, 1.35], [-2.05, 1.35], [-1.55, 0.4]]); } }],
  ['Tiger Meet', { top: c => { fill(c, '#c4752f'); stripesAcross(c, BLACK, 5, 15, 0.22); }, side: c => { fill(c, '#c4752f'); poly(c, WHITE, [[3, -0.22], [-3, -0.22], [-3, -1.2], [3, -1.2]]); for (let i = 0; i < 14; i++) { const z = -2.3 + i * 0.3; poly(c, BLACK, [[z, 1.5], [z + 0.16, 1.5], [z - 0.05, 0.25], [z + 0.02, -0.3]]); } } }],
  // um sol só, que dá a volta na fuselagem
  ['Sol', both(c => { for (let i = 0; i < 16; i++) { const a = i * TAU / 16, len = i % 2 ? 1.9 : 2.5; poly(c, i % 2 ? ORG : YEL, [[Math.cos(a - 0.11) * 0.72, Math.sin(a - 0.11) * 0.72 - 0.05], [Math.cos(a) * len, Math.sin(a) * len - 0.05], [Math.cos(a + 0.11) * 0.72, Math.sin(a + 0.11) * 0.72 - 0.05]]); } dot(c, ORG, 0, -0.05, 0.72); dot(c, YEL, 0, -0.05, 0.56); })],
  ['Pôr do sol retrô', both(c => { fill(c, grad(c, 0, 1.6, 0, -1.6, ['#3b2b57', '#9a4568', '#d0704a', '#e0ac55'])); for (let i = 0; i < 5; i++) rect(c, '#2c2344', -3, -0.75 + i * 0.17, 6, 0.02 + (4 - i) * 0.017); })],
  ['Chamas clássicas', { side: c => flames(c, 2.2, -0.02, 0.62, ['#a33022', '#cf6a28', '#dfae3e']), top: c => { c.save(); c.rotate(Math.PI / 2); flames(c, 2.2, 0, 0.62, ['#a33022', '#cf6a28', '#dfae3e']); c.restore(); mirror(c, () => { c.save(); c.translate(1.45, 0); c.rotate(Math.PI / 2); flames(c, 0.98, 0, 0.5, ['#a33022', '#cf6a28', '#dfae3e']); c.restore(); }); } }, 'side'],
  ['Relâmpago', { top: c => mirror(c, () => { poly(c, YEL, [[0.1, 1.6], [1.15, 0.15], [0.9, 0.2], [2.7, -0.5], [1.2, -0.12], [1.45, -0.15], [0.35, 0.55], [0.6, 0.5]]); }), side: c => { poly(c, BLACK, [[2.3, 0.42], [0.45, 0.18], [0.75, 0.0], [-2.4, 0.8], [-0.55, -0.05], [-0.8, 0.12], [0.7, -0.45], [0.35, -0.2], [2.3, -0.02]]); poly(c, YEL, [[2.3, 0.33], [0.62, 0.13], [0.95, -0.02], [-1.9, 0.57], [-0.35, -0.04], [-0.55, 0.08], [0.9, -0.36], [0.55, -0.13], [2.3, 0.07]]); } }, 'side'],
  ['Faixas de corrida', { top: c => { for (const x of [-0.3, 0.08]) rect(c, WHITE, x, -3, 0.22, 6); for (const x of [-0.4, 0.36]) rect(c, WHITE, x, -3, 0.04, 6); }, side: c => { rect(c, WHITE, -3, -0.06, 6, 0.2); rect(c, WHITE, -3, -0.17, 6, 0.05); } }],
  ['Velocidade', { top: c => mirror(c, () => { for (let i = 0; i < 4; i++) poly(c, i % 2 ? WHITE : BLACK, [[0.3 + i * 0.42, 1.4], [0.55 + i * 0.42, 1.4], [1.35 + i * 0.42, -0.8], [1.1 + i * 0.42, -0.8]]); }), side: c => { for (let i = 0; i < 6; i++) poly(c, i % 2 ? WHITE : BLACK, [[1.3 - i * 0.34, 0.75], [1.5 - i * 0.34, 0.75], [0.6 - i * 0.34, -0.75], [0.4 - i * 0.34, -0.75]]); } }, 'side'],
  ['Quadriculado de chegada', both(c => { for (let i = -15; i < 15; i++) for (let j = -15; j < 15; j++) rect(c, (i + j) & 1 ? BLACK : WHITE, i * 0.2, j * 0.2, 0.201, 0.201); })],
  ['Ondas', both(c => { [['#2c6a86', -0.1], ['#4b93a8', -0.42], ['#d8e4e2', -0.66]].forEach(([col, y]) => { const p = [[-3, -3]]; for (let a = -3; a <= 3.01; a += 0.05) p.push([a, y + Math.sin(a * 4) * 0.14 + Math.sin(a * 9) * 0.04]); p.push([3, -3]); poly(c, col, p); }); })],
  ['Galáxia', both(c => galaxy(c, 8))],
  ['Lava', both(c => lava(c, 9, '#26201f', '#a8361f', '#e0a03a'))],
  ['Gelo', both(c => lava(c, 19, '#8fb4c4', '#c9e0e6', '#f4fbfc'))],
  ['Neon', both(c => { fill(c, '#17182a'); for (let i = -12; i <= 12; i++) { rect(c, '#2f9fb0', i * 0.34, -3, 0.022, 6); rect(c, '#b04f95', -3, i * 0.34, 6, 0.022); } })],
  ['Tigre', both(c => stripesAcross(c, BLACK, 21, 19, 0.2))],
  ['Zebra', both(c => { fill(c, WHITE); const r = rnd(31); for (let i = -11; i <= 11; i++) { const p = []; for (let b = -3; b <= 3; b += 0.5) p.push([i * 0.3 + Math.sin(b * 2.3 + i) * 0.13 + r() * 0.08, b]); line(c, BLACK, 0.07 + r() * 0.09, p); } })],
  ['Onça', both(c => spots(c, 33, BLACK, '#a3742f'))],
  ['Vaca', both(c => { fill(c, WHITE); blobs(c, [BLACK], 43, 45, 0.33); })],
  ['Dragão', both(c => scales(c, '#1f3b2c', '#3d6e4a'))],
  ['Respingos de tinta', both(c => splash(c, 47))],
  ['Arco-íris', both(c => { const cols = ['#a93f3f', '#cc7b35', '#d6b443', '#4f8a53', '#3f6fa3', '#6e5193']; c.save(); c.rotate(-0.7); cols.forEach((col, i) => rect(c, col, -0.95 + i * 0.3, -5, 0.301, 10)); c.restore(); })],
  ['Favo hexagonal', both(c => hex(c, 51))],
  ['Circuito', both(c => circuit(c, 61))],
  // bandeira inteira em cada asa e no leme, sobre o avião verde
  ['Brasil', { top: c => { fill(c, '#2f7048'); for (const x of [-1.5, 1.5]) flag(c, x, 0.16, 0.7, 0.47); }, side: c => { fill(c, '#2f7048'); flag(c, -1.73, 0.66, 0.36, 0.27); } }],
  ['Folhas tropicais', both(c => { fill(c, '#1f4038'); const r = rnd(73); for (let i = 0; i < 130; i++) { const a = r() * 6 - 3, b = r() * 6 - 3, t = r() * TAU; dot(c, ['#3f7a4c', '#6b9a52', '#2f5d48'][i % 3], a, b, 0.36, 0.1, t); line(c, '#1f4038', 0.016, [[a - Math.cos(t) * 0.32, b - Math.sin(t) * 0.32], [a + Math.cos(t) * 0.32, b + Math.sin(t) * 0.32]]); if (i % 9 === 0) star(c, '#c96a5a', a, b, 0.13, 5, 0.6); } })],
  ['Chuva de estrelas', { top: c => { const r = rnd(81); for (let i = 0; i < 70; i++) { const z = r() * 4.6 - 2.3; star(c, i % 3 ? WHITE : YEL, r() * 5.4 - 2.7, z, 0.05 + (z + 2.3) * 0.028); } }, side: c => { const r = rnd(82); for (let i = 0; i < 45; i++) { const z = r() * 4.6 - 2.3; star(c, i % 3 ? WHITE : YEL, z, r() * 2.2 - 0.6, 0.04 + (z + 2.3) * 0.028); } } }],
  ['Meio a meio', { top: c => rect(c, BLACK, -3, -3, 3, 6), side: c => poly(c, BLACK, [[3, -0.02], [-3, -0.02], [-3, -2], [3, -2]]) }],
];

export function canvas(w, h) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; }
const cache = new Map();
export function liveryCanvases(i) {
  if (!cache.has(i)) {
    const d = LIVERIES[i][1], top = canvas(1024, 1024), side = canvas(1024, 512);
    let c = top.getContext('2d'); c.setTransform(1024 / W, 0, 0, -1024 / W, 512, 512); d.top?.(c);
    c = side.getContext('2d'); c.setTransform(1024 / W, 0, 0, -512 / YH, 512, 512 * (1 + YMIN / YH)); d.side?.(c);
    cache.set(i, { top, side });
  }
  return cache.get(i);
}
/** miniatura para o menu: a silhueta do avião com a pintura aplicada */
export function liveryThumb(i) {
  const cv = canvas(128, 128), c = cv.getContext('2d'), side = LIVERIES[i][2] === 'side', s = 128 / 5.4;
  const shape = () => {
    c.setTransform(s, 0, 0, -s, 64, side ? 74 : 64);
    if (side) { poly(c, '#7894b0', [[2.05, 0.2], [1.7, 0.5], [0.6, 0.62], [-0.6, 0.55], [-1.35, 0.4], [-1.75, 1.25], [-2.2, 1.25], [-2.15, 0], [-1.2, -0.33], [0.2, -0.6], [1.5, -0.55], [2.05, -0.3]]); }
    else { poly(c, '#7894b0', [[0, 2.15], [0.45, 1.9], [0.6, 0.95], [2.45, 0.5], [2.62, 0.15], [2.4, -0.3], [0.55, -0.5], [0.25, -1.4], [1.1, -1.7], [1.1, -2.05], [0, -2.15], [-1.1, -2.05], [-1.1, -1.7], [-0.25, -1.4], [-0.55, -0.5], [-2.4, -0.3], [-2.62, 0.15], [-2.45, 0.5], [-0.6, 0.95], [-0.45, 1.9]]); }
  };
  shape();
  c.globalCompositeOperation = 'source-atop'; c.setTransform(1, 0, 0, 1, 0, 0);
  const src = liveryCanvases(i)[side ? 'side' : 'top'];
  if (side) c.drawImage(src, 0, 74 - (YH + YMIN) * s, 128, YH * s); else c.drawImage(src, 0, 0, 128, 128);
  return cv;
}
