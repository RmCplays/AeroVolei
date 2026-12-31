// Mostra os aviões com os adesivos, direto dos pacotes de dados/, com as mesmas peças, imagens e faces de um lado só do Roblox.
//   node testes/avioes.mjs saida.png aviões adesivos [vistas]     ex.: node testes/avioes.mjs /tmp/a.png 5 129,60 tras,cima
//   node testes/avioes.mjs conferir      procura buracos: lugares em que se vê o avesso de uma peça
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { build } from 'esbuild'; import { launch } from '../../tests/lib.mjs';
const R = path.resolve(import.meta.dirname, '..'), [saida, avs = '1-16', ads = '0', vis = 'frente,tras'] = process.argv.slice(2);
const lista = s => s.split(',').flatMap(x => { const [a, b] = x.split('-').map(Number); return Array.from({ length: (b ?? a) - a + 1 }, (_, i) => a + i); });
export function abrir(nome) {
  const d = path.join(R, 'dados', nome), t = fs.readdirSync(d).sort((a, b) => a.slice(1, -5) - b.slice(1, -5)).map(f => fs.readFileSync(path.join(d, f), 'utf8').match(/"(.*)"/s)[1]).join('');
  const b = zlib.zstdDecompressSync(Buffer.from(t, 'base64')), n = b.readUInt32LE(0); return { h: JSON.parse(b.toString('utf8', 4, 4 + n)), b: b.subarray(4 + n).toString('base64') };
}
const cat = fs.readFileSync(path.join(R, 'src/comum/Catalogo.luau'), 'utf8'), bloco = cat.slice(cat.search(/\badesivos\b[^\n]*\{/)), ades = bloco.split('\n').slice(1).filter(l => /^\t\{ n = /.test(l)).map(l => ({ n: l.match(/n = "([^"]*)"/)[1], volta: /volta = true/.test(l), opaca: /opaca = true/.test(l) }));
const js = (await build({ stdin: { contents: `import * as T from 'three'; window.T=T;`, resolveDir: path.resolve(R, '..') }, bundle: true, write: false, format: 'iife' })).outputFiles[0].text;
const br = await launch(), p = await (await br.newContext()).newPage(); p.setDefaultTimeout(0); p.on('pageerror', e => console.error(e.stack)); await p.setContent('<!doctype html><body></body>'); await p.addScriptTag({ content: js });
await p.evaluate(() => {
  const pac = {}; window.guardar = (n, d) => { const s = atob(d.b), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); pac[n] = { h: d.h, b: b.buffer }; };
  const malha = (P, i) => { P.g ??= []; if (P.g[i]) return P.g[i]; const m = P.h.malhas[i], g = new T.BufferGeometry(), q = new Uint16Array(P.b.slice(m.p, m.p + m.v * 6)), n = new Int8Array(P.b, m.n, m.v * 3), pos = new Float32Array(m.v * 3), nor = new Float32Array(m.v * 3);
    for (let k = 0; k < m.v * 3; k++) { pos[k] = q[k] / 65535 * m.s[k % 3] + m.o[k % 3]; nor[k] = n[k] / 127; } g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); if (m.u !== undefined) g.setAttribute('uv', new T.BufferAttribute(new Float32Array(P.b.slice(m.u, m.u + m.v * 8)), 2));
    const c = new Float32Array(m.v * 3).fill(1), k = new T.Color(); if (m.c !== undefined) { const a = new Uint8Array(P.b, m.c, m.v * 3); for (let j = 0; j < m.v; j++) { k.setRGB(a[j * 3] / 255, a[j * 3 + 1] / 255, a[j * 3 + 2] / 255, T.SRGBColorSpace); k.toArray(c, j * 3); } } g.setAttribute('color', new T.BufferAttribute(c, 3));
    g.setIndex(new T.BufferAttribute(new Uint16Array(P.b.slice(m.i, m.i + m.t * 6)), 1)); return P.g[i] = g; };
  const img = (P, n) => { const m = P.h.imagens[n], pal = new Uint8Array(P.b, m.pal, m.n * 4), px = new Uint8Array(P.b, m.px, m.w * m.h), o = new Uint8ClampedArray(m.w * m.h * 4); for (let i = 0; i < px.length; i++) for (let k = 0; k < 4; k++) o[i * 4 + k] = pal[px[i] * 4 + k]; return { o, w: m.w, h: m.h }; };
  const pintar = (M, L, cor) => { const d = img(M, 'detalhe'), l = L && img(L, 'p'), o = new Uint8ClampedArray(d.o.length), c = [cor >> 16, cor >> 8 & 255, cor & 255]; for (let i = 0; i < o.length; i += 4) { const a = l ? l.o[i + 3] / 255 : 0; for (let k = 0; k < 3; k++) o[i + k] = (c[k] * (1 - a) + (l ? l.o[i + k] * a : 0)) * d.o[i + k] / 255; o[i + 3] = 255; }
    const cv = document.createElement('canvas'); cv.width = d.w; cv.height = d.h; cv.getContext('2d').putImageData(new ImageData(o, d.w, d.h), 0, 0); const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
  const Q = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); Q.toneMapping = T.ACESFilmicToneMapping;
  const DE = { frente: [4.5, 2.6, 6], tras: [0, 3.2, -7], lado: [7.5, 0.6, 0], cima: [0.01, 8, 0], baixo: [2.5, -6.5, 2.5], costas: [4.5, 2.2, -6], quina: [-5, 4, -4] };
  window.cena = (i, ad, { corpo = 0x335487, pontas = 0xc06c2e } = {}, avesso) => {
    const M = pac['modelo-' + i], pe = M.h.pecas, s = new T.Scene(), std = o => new T.MeshStandardMaterial({ roughness: 0.5, ...o }), L = ad.i ? pac['pintura-' + ad.i] : null, mats = []; s.background = new T.Color(0x9fb6d0); s.add(new T.HemisphereLight(0xffffff, 0x8890a0, 2.2)); const sol = new T.DirectionalLight(0xffffff, 2.2); sol.position.set(4, 7, 3); s.add(sol);
    const por = (l, o) => { for (const k of l || []) { const g = malha(M, k); mats.push(o); s.add(new T.Mesh(g, o)); if (avesso && o.side !== T.DoubleSide) s.add(new T.Mesh(g, avesso)); } };
    por(ad.volta ? pe.corpoVolta : pe.corpo, std({ map: avesso ? null : pintar(M, L, corpo) })); por(ad.volta ? pe.pontasVolta : pe.pontas, std({ map: avesso ? null : pintar(M, L, pontas) })); if (!ad.opaca) por(pe.filete, std({ color: 0xe9ebee }));
    por(pe.anel, std({ color: 0xcba63f })); for (const k of ['metal', 'escuro']) por(pe[k], std({ vertexColors: true, side: T.DoubleSide }));
    const cab = pac.cab; s.userData.fim = () => mats.forEach(m => { m.map?.dispose(); m.dispose(); }); return s; };
  const cam = new T.PerspectiveCamera(36, 1, 0.1, 60);
  window.tirar = (s, v, w, h) => { Q.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); cam.position.set(...(DE[v] || v)); cam.lookAt(0, 0.2, 0); Q.render(s, cam); return Q.domElement; };
  window.folha = (av, ad, vs, w, h) => { const cv = document.createElement('canvas'); cv.width = w * ad.length * vs.length; cv.height = h * av.length; const c = cv.getContext('2d'); c.font = '13px sans-serif';
    av.forEach((i, y) => ad.forEach((d, x) => { const s = cena(i, d); vs.forEach((v, k) => { const X = (x * vs.length + k) * w; c.drawImage(tirar(s, v, w, h), X, y * h); c.fillStyle = '#000'; c.fillText(`${i} · ${d.i} ${d.n}`, X + 5, y * h + 15); }); s.userData.fim(); })); return cv.toDataURL(); };
  // quantos pontos da imagem mostram o avesso, visto de 26 lados
  window.buracos = i => { const av = new T.MeshBasicMaterial({ color: 0xff00ff, side: T.BackSide, toneMapped: false }), s = cena(i, { i: 0 }, {}, av), W = 420, H = 300, b = new Uint8Array(W * H * 4), gl = Q.getContext(), r = []; s.background = new T.Color(0); Q.setPixelRatio(1);
    for (const y of [-0.8, -0.3, 0.05, 0.4, 0.85]) for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2 + 0.1, q = Math.sqrt(1 - y * y), v = [Math.sin(a) * q * 8, y * 8, Math.cos(a) * q * 8]; tirar(s, v, W, H); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b); let n = 0; for (let j = 0; j < b.length; j += 4) if (b[j] > 240 && b[j + 1] < 15 && b[j + 2] > 240) n++; r.push([n, v.map(x => +x.toFixed(1))]); } s.userData.fim(); return r.sort((a, b) => b[0] - a[0]); };
});
const so = saida === 'conferir', A = lista(so ? '1-16' : avs), D = lista(so ? '0' : ads);
for (const i of A) await p.evaluate(([n, d]) => guardar(n, d), ['modelo-' + i, abrir('modelo-' + i)]); for (const i of D) if (i) await p.evaluate(([n, d]) => guardar(n, d), ['pintura-' + i, abrir('pintura-' + i)]);
if (so) { for (const i of A) { const r = await p.evaluate(i => buracos(i), i); console.log(String(i).padStart(3), r.slice(0, 3).map(([n, v]) => `${n} em ${v}`).join('   ')); } }
else { const v = vis.split(','), w = +(process.env.L || 420); fs.writeFileSync(saida, Buffer.from((await p.evaluate(a => folha(...a), [A, D.map(i => ({ i, ...ades[i] })), v, w, Math.round(w * 0.68)])).split(',')[1], 'base64')); }
await br.close();
