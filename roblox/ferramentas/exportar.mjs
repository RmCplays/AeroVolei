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
for (const n of ['aviao', 'arena', 'telas']) if (quer(n)) salvar(n, await p.evaluate(n => window.exportar[n](), n));
for (const id of await p.evaluate(() => window.exportar.mapas)) if (quer('mapa-' + id)) salvar('mapa-' + id, await p.evaluate(id => window.exportar.mapa(id), id));
if (quer('pintura')) for (let i = 1, n = await p.evaluate(() => window.exportar.pinturas); i < n; i++) salvar('pintura-' + i, await p.evaluate(i => window.exportar.pintura(i), i));
console.log('total', (total / 1048576).toFixed(1), 'MB'); await br.close();
