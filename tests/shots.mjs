// Imagens para conferir o visual, em tests/out/:  npm run shots -- menus | mapas | pinturas
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { launch, open, solo, wait, OUT, ROOT } from './lib.mjs';
const what = process.argv[2] || 'menus', br = await launch(), file = n => path.join(OUT, n + '.png');
if (what === 'menus') {
  const p = await open(br, { w: 1280, h: 720, name: 'Piloto' }); await p.mouse.click(1000, 300); await wait(2500); await p.screenshot({ path: file('menu') });
  for (const id of ['play', 'private', 'custom', 'replays', 'tutorial', 'options']) { await p.click('#go-' + id); await wait(500); await p.screenshot({ path: file('menu-' + id) }); if (id === 'options') for (const t of ['audio', 'pilotar']) { await p.click('#ot-' + t); await wait(300); await p.screenshot({ path: file('menu-options-' + t) }); } await p.click(`#${id} .back`); }
} else if (what === 'mapas') {
  const p = await open(br, { w: 1280, h: 720 });
  for (const id of await p.$$eval('#bmap option', o => o.map(x => x.value).filter(v => v !== 'random'))) {
    await p.click('#go-private'); await p.click('#go-bot'); await p.selectOption('#bmap', id); await p.click('#solo'); await wait(3500);
    await p.screenshot({ path: file('mapa-' + id) }); await p.evaluate(() => document.exitPointerLock()); await wait(500); await p.click('#quit');
  }
} else if (what === 'pinturas') { // folha única com todas as pinturas
  await build({ entryPoints: [path.join(ROOT, 'src/studio.js')], bundle: true, format: 'iife', outfile: path.join(OUT, 'studio.js') });
  fs.writeFileSync(path.join(OUT, 'studio.html'), '<!doctype html><body><script src="studio.js"></script>');
  const p = await br.newPage({ viewport: { width: 1600, height: 1300 } }); await p.goto(pathToFileURL(path.join(OUT, 'studio.html')).href);
  const { LIVERIES } = await import('../src/liveries.js'), imgs = [];
  for (let i = 1; i < LIVERIES.length; i++) imgs.push([i + ' ' + LIVERIES[i][0], await p.evaluate(a => window.shot(...a), [{ paint: 10, tips: 10, ring: 17, decal: i }, 400, 320, [-3.2, 8, -4.2], [0, 0, 0]])]);
  await p.setContent('<body style="margin:0;display:grid;grid-template-columns:repeat(8,200px);font:12px sans-serif">' + imgs.map(([n, u]) => `<div><img width=200 src="${u}"><br>${n}</div>`).join(''));
  await p.screenshot({ path: file('pinturas'), fullPage: true });
}
console.log('imagens em', OUT); process.exit(0);
