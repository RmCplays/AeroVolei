// Gera roblox/dados/ a partir de src/:  npm run roblox:modelos
// Cada pacote é um cabeçalho em JSON mais números, comprimido (zstd) e guardado como texto em módulos.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { build } from 'esbuild';
import { launch, ROOT } from '../../tests/lib.mjs';
const DIR = path.join(ROOT, 'roblox', 'dados'), so = process.argv[2];
const js = (await build({ entryPoints: [path.join(ROOT, 'roblox/ferramentas/pagina.js')], bundle: true, format: 'iife', write: false, minify: true })).outputFiles[0].text;
const br = await launch(), p = await (await br.newContext()).newPage(); p.setDefaultTimeout(0);
p.on('pageerror', e => { console.error(e.stack); process.exitCode = 1; }); p.on('console', m => { if (m.type() === 'error') console.error(m.text()); });
await p.setContent('<!doctype html><body></body>'); await p.addScriptTag({ content: js });
// os desenhos do menu vêm da própria página do jogo
const icones = [...fs.readFileSync(path.join(ROOT, 'src/page.html'), 'utf8').matchAll(/<symbol id="i-(\w+)"[^>]*>(.*?)<\/symbol>/g)].map(m => [m[1], m[2], /aviao|tocar|pausar|pular/.test(m[1])]);
await p.evaluate(x => { window.icones = x; }, icones);
fs.mkdirSync(DIR, { recursive: true });
let total = 0;
function salvar(nome, { h, b }) {
  const j = Buffer.from(JSON.stringify(h)), dados = Buffer.from(b, 'base64'), topo = Buffer.alloc(4); topo.writeUInt32LE(j.length);
  const cru = Buffer.concat([topo, j, dados]), z = zlib.zstdCompressSync(cru, { params: { [zlib.constants.ZSTD_c_compressionLevel]: 19, [zlib.constants.ZSTD_c_contentSizeFlag]: 1 }, pledgedSrcSize: cru.length }), t = z.toString('base64');
  const dir = path.join(DIR, nome); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  for (let i = 0, n = 1; i < t.length; i += 180000, n++) fs.writeFileSync(path.join(dir, `p${n}.luau`), `return "${t.slice(i, i + 180000)}"\n`);
  const tri = h.malhas.reduce((s, m) => s + m.t, 0), pecas = h.objetos.reduce((s, o) => s + (o.em?.length ?? 1), 0); total += t.length;
  console.log(nome.padEnd(18), `${(t.length / 1024).toFixed(0)} KB`.padStart(8), tri ? `${h.malhas.length} malhas, ${tri} triângulos, ${pecas} peças` : '');
}
const quer = n => !so || n.startsWith(so);
if (quer('catalogo')) {
  const c = await p.evaluate(() => window.exportar.catalogo()), lua = v => (Array.isArray(v) ? `{ ${v.map(lua).join(', ')} }` : v && typeof v === 'object' ? `{ ${Object.entries(v).filter(([, x]) => x !== undefined && x !== null).map(([k, x]) => `${k} = ${k === 'h' ? '0x' + x.toString(16).padStart(6, '0') : k === 'c' ? `{ ${x.map(q => '0x' + q.toString(16).padStart(6, '0')).join(', ')} }` : lua(x)}`).join(', ')} }` : JSON.stringify(v));
  fs.writeFileSync(path.join(ROOT, 'roblox/src/comum/Catalogo.luau'), `--!strict\n-- Tudo que existe na garagem, com preços em Robux. Gerado por roblox/ferramentas/exportar.mjs a partir de src/ e roblox/modelos/: não editar à mão.\n-- n: nome, p: preço (sem preço, é grátis), h: cor, c: cores, t: acabamento, fx/e: partículas do turbo, eixos: zona de contato do avião.\nexport type Item = { n: string, p: number?, h: number?, c: { number }?, t: string?, fx: string?, e: string?, d: string?, volta: boolean?, opaca: boolean?, eixos: { number }? }\nlocal C = {}\n${Object.entries(c).map(([k, l]) => `C.${k} = {\n${l.map(x => '\t' + lua(x) + ',\n').join('')}} :: { Item }\n`).join('')}return C\n`);
  const pasta = path.join(ROOT, 'roblox/particulas'); fs.mkdirSync(pasta, { recursive: true }); for (const n of await p.evaluate(() => window.exportar.particulas)) fs.writeFileSync(path.join(pasta, n + '.png'), Buffer.from((await p.evaluate(n => window.exportar.particula(n), n)).split(',')[1], 'base64'));
  console.log('catálogo', Object.entries(c).map(([k, l]) => `${k} ${l.length}`).join(', '));
}
for (const n of ['aviao', 'arena', 'telas']) if (quer(n)) salvar(n, await p.evaluate(n => window.exportar[n](), n));
for (const id of await p.evaluate(() => window.exportar.mapas)) if (quer('mapa-' + id)) salvar('mapa-' + id, await p.evaluate(id => window.exportar.mapa(id), id));
for (let i = 1, n = await p.evaluate(() => window.exportar.pinturas); i < n; i++) if (quer('pintura-' + i)) salvar('pintura-' + i, await p.evaluate(i => window.exportar.pintura(i), i));
if (so ? /^(modelo|piloto)/.test(so) : true) {
  const [a, b] = await p.evaluate(() => window.exportar.pilotos), n = await p.evaluate(() => window.exportar.modelos);
  for (let i = 1; i <= n; i++) if (quer('modelo-' + i)) salvar('modelo-' + i, await p.evaluate(i => window.exportar.modelo(i), i)); for (let i = a; i < b; i++) if (quer('piloto-' + i)) salvar('piloto-' + i, await p.evaluate(i => window.exportar.piloto(i), i));
}
console.log('total', (total / 1048576).toFixed(1), 'MB'); await br.close();
