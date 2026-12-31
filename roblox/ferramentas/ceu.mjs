// Céu de cada mapa no Roblox: desenha as faces com as mesmas contas do navegador (skyMaterial e avGrade, em src/grafica.js) e envia
// as que faltam. Os números recebidos ficam em ceus.json.
//   node ferramentas/ceu.mjs gerar [mapa]   só cria os PNG em build/ceu para conferir
//   node ferramentas/ceu.mjs enviar         envia (precisa de ROBLOX_API_KEY)
// O Roblox não documenta como cada face é girada, então nuvens e nebulosa somem antes das bordas: assim nenhuma emenda aparece.
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { createHash } from 'node:crypto';
import { enviar } from './nuvem.mjs';
const RAIZ = path.resolve(import.meta.dirname, '..'), LISTA = `${RAIZ}/ceus.json`, OUT = `${RAIZ}/build/ceu`;
const lista = fs.existsSync(LISTA) ? JSON.parse(fs.readFileSync(LISTA)) : {};
const fonte = fs.readFileSync(path.resolve(RAIZ, '../src/maps.js'), 'utf8');
const MAPAS = Object.fromEntries([...fonte.matchAll(/^ {2}(\w+): \{ name: .*?luz: (\{.*?\}), build/gm)].map(m => [m[1], Function(`return ${m[2]}`)()]));
if (Object.keys(MAPAS).length !== 10) throw Error('não achei a luz dos 10 mapas em src/maps.js');

const lin = v => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), srgb = v => (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055);
const cor = h => [h >> 16, h >> 8 & 255, h & 255].map(v => lin(v / 255)), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), passo = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, fract = v => v - Math.floor(v);
const N = 256, ruido = (() => {
  let s = 7; const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646, layers = [8, 16, 32, 64].map(k => [k, Float32Array.from({ length: k * k * 2 }, r)]), d = new Float32Array(N * N * 2);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let ch = 0; ch < 2; ch++) {
    let v = 0, a = .5;
    for (const [k, g] of layers) { const fx = x / N * k, fy = y / N * k, ix = Math.floor(fx), iy = Math.floor(fy), u = fx - ix, w = fy - iy, su = u * u * (3 - 2 * u), sw = w * w * (3 - 2 * w), at = (i, j) => g[((i % k) + (j % k) * k) * 2 + ch]; v += a * ((at(ix, iy) * (1 - su) + at(ix + 1, iy) * su) * (1 - sw) + (at(ix, iy + 1) * (1 - su) + at(ix + 1, iy + 1) * su) * sw); a *= .5; }
    d[(y * N + x) * 2 + ch] = Math.min(1, v / .9375);
  }
  return (u, v, ch) => { const x = fract(u) * N, y = fract(v) * N, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, p = (i, j) => d[((j % N) * N + i % N) * 2 + ch]; return (p(i, j) * (1 - a) + p(i + 1, j) * a) * (1 - b) + (p(i, j + 1) * (1 - a) + p(i + 1, j + 1) * a) * b; };
})();
const sorte = (x, y, z) => { const p = [x, y, z].map(v => fract(v * .3183 + .1) * 17); return fract(p[0] * p[1] * p[2] * (p[0] + p[1] + p[2])); };
const curva = v => (v * (2.51 * v + .03)) / (v * (2.43 * v + .59) + .14);
function acabar(c) {
  const l = c[0] * .2126 + c[1] * .7152 + c[2] * .0722, t = curva(l);
  let a = c.map(v => clamp(curva(v) * .6 + v * (t / Math.max(l, 1e-4)) * .4)); a = a.map(v => v + (v * v * (3 - 2 * v) - v) * .2);
  const g = a[0] * .3 + a[1] * .55 + a[2] * .15; a = a.map(v => g + (v - g) * .9);
  const k = passo(0, .6, (a[0] + a[1] + a[2]) / 3); return [[.95, 1.025], [.99, 1], [1.07, .965]].map(([x, y], i) => clamp(a[i] * (x + (y - x) * k)));
}
function ponto(l, d, borda) {
  const h = clamp(d[1]), top = cor(l.top), horizonte = cor(l.horizon), sol = cor(l.sol); let c = mix(horizonte, top, 1 - (1 - h) ** 2.6);
  if (l.nebulosa) {
    const q = [Math.atan2(d[2], d[0]) / 6.2832, d[1] * .42], a = ruido(q[0] * 2, q[1], 0), b = ruido(q[0] * 3 + .37, q[1] * 2 + .37, 1), alt = (d[1] - .25 + .3 * d[0]) * 2.4, f = l.nebulosa * Math.exp(-alt * alt) * borda, m = passo(.42, .85, a), n = passo(.42, .8, b);
    c = [c[0] + f * (.42 * m + .05 * n), c[1] + f * (.13 * m + .28 * n), c[2] + f * (.55 * m + .5 * n)];
  }
  if (l.veu && borda > 0) { const u = [d[0] / (h + .22), d[2] / (h + .22)], w = ruido(u[0] * .1, u[1] * .045, 0) * ruido(u[0] * .27, u[1] * .12, 1); c = mix(c, [0, 1, 2].map(i => (1 + (sol[i] - 1) * .35) * 1.05), l.veu * passo(.24, .52, w) * passo(.03, .3, h) * .6 * borda); }
  if (!l.nebulosa) c = mix(c, cor(l.chao), passo(-.25, -.7, d[1]) * .8); // embaixo, a cor do chão: ela clareia as peças por baixo
  return acabar(c.map(v => v * (l.exposicao ?? .9)));
}
// direção de cada ponto, de dentro do cubo: frente, trás, esquerda, direita, cima e baixo
const FACES = [(x, y) => [x, y, -1], (x, y) => [-x, y, 1], (x, y) => [-1, y, -x], (x, y) => [1, y, x], (x, y) => [x, 1, y], (x, y) => [x, -1, -y]];
function face(l, f, T) {
  const px = new Float32Array(T * T * 3), noite = l.estrelas;
  for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
    const x = (i + .5) / T * 2 - 1, y = 1 - (j + .5) / T * 2, d = FACES[f](x, y), n = Math.hypot(...d), v = d.map(k => k / n);
    const borda = passo(1, .55, Math.abs(x)) * (f > 3 ? passo(1, .55, Math.abs(y)) : passo(1, .7, y) * passo(-1, -.7, y));
    px.set(ponto(l, v, borda).map(srgb), (j * T + i) * 3);
  }
  if (noite) { // estrelas: pontos macios, com o tamanho e a cor do navegador
    let s = 1000 + f * 77; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, total = Math.round(l.estrelas * 520);
    for (let k = 0; k < total; k++) {
      const x = r() * T, y = r() * T, raio = 1 + r() * r() * 1.6, forca = Math.min(1, (.35 + r() * .9) * Math.min(1, l.estrelas)), t = r(), tom = [.7 + .3 * t, .82 + .06 * t, 1 - .3 * t], alto = f === 5 ? (l.nebulosa ? 1 : 0) : f === 4 ? 1 : l.nebulosa ? 1 : passo(.02, .3, 1 - y / T * 2);
      for (let b = Math.max(0, Math.floor(y - 3)); b < Math.min(T, y + 4); b++) for (let a = Math.max(0, Math.floor(x - 3)); a < Math.min(T, x + 4); a++) { const p = passo(raio, 0, Math.hypot(a + .5 - x, b + .5 - y)) * forca * alto, o = (b * T + a) * 3; for (let c = 0; c < 3; c++) px[o + c] += (1 - px[o + c]) * p * tom[c]; }
    }
  }
  return png(px, T);
}
function png(px, T) {
  let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647 - .5, cru = Buffer.alloc(T * (T * 3 + 1));
  for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) { const g = r(); for (let c = 0; c < 3; c++) cru[j * (T * 3 + 1) + 1 + i * 3 + c] = clamp(Math.round(px[(j * T + i) * 3 + c] * 255 + g), 0, 255); } // o chuvisco de meio tom evita faixas no degradê
  const bloco = (n, d) => { const b = Buffer.concat([Buffer.from(n), d]), o = Buffer.alloc(8 + b.length); o.writeUInt32BE(d.length, 0); b.copy(o, 4); o.writeUInt32BE(zlib.crc32(b), 4 + b.length); return o; }, cab = Buffer.alloc(13);
  cab.writeUInt32BE(T, 0); cab.writeUInt32BE(T, 4); cab.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloco('IHDR', cab), bloco('IDAT', zlib.deflateSync(cru, { level: 9 })), bloco('IEND', Buffer.alloc(0))]);
}
// quais desenhos cada mapa usa: no espaço os quatro lados são diferentes; nos outros o mesmo lado serve para todos
const plano = l => (l.nebulosa ? [0, 1, 2, 3, 4, 5] : [0, 0, 0, 0, 4, 5]);
function gravar() {
  fs.writeFileSync(LISTA, JSON.stringify(lista, null, 1) + '\n');
  const prontos = Object.keys(MAPAS).filter(m => plano(MAPAS[m]).every(f => lista[m]?.faces[f]));
  fs.writeFileSync(`${RAIZ}/src/comum/Ceus.luau`, `--!strict
-- Imagens do céu de cada mapa: frente, trás, esquerda, direita, cima e baixo. Gerado por ferramentas/ceu.mjs, não editar à mão.
return {
${prontos.map(m => `\t${m} = { ${plano(MAPAS[m]).map(f => lista[m].faces[f]).join(', ')} },\n`).join('')}} :: { [string]: { number } }
`);
}
const [o, qual] = process.argv.slice(2);
if (o === 'gerar') { fs.mkdirSync(OUT, { recursive: true }); for (const [m, l] of Object.entries(MAPAS)) if (!qual || qual === m) for (const f of new Set(plano(l))) fs.writeFileSync(`${OUT}/${m}-${f}.png`, face(l, f, l.estrelas ? 1024 : 512)); if (!fs.existsSync(`${RAIZ}/src/comum/Ceus.luau`)) gravar(); }
if (o === 'enviar') {
  const marca = l => createHash('sha256').update(fs.readFileSync(import.meta.filename)).update(JSON.stringify(l)).digest('hex').slice(0, 16);
  try {
    for (const [m, l] of Object.entries(MAPAS)) {
      const k = marca(l); if (lista[m]?.marca !== k) lista[m] = { marca: k, faces: {} };
      for (const f of new Set(plano(l))) if (!lista[m].faces[f]) { lista[m].faces[f] = await enviar('Image', `Aero Volei ceu ${m} ${f}`, face(l, f, l.estrelas ? 1024 : 512), 'image/png'); gravar(); }
      console.log(`céu ${m}: ok`);
    }
  } catch (e) { console.log(`::warning::Céu: ${e.message}. O que faltou vai na próxima publicação.`); }
  gravar();
}
