// Imagens para conferir o visual, em tests/out/:  npm run shots -- menus | mapas | pinturas
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { launch, open, solo, wait, OUT, ROOT } from './lib.mjs';
const what = process.argv[2] || 'menus', br = await launch(), file = n => path.join(OUT, n + '.png');
if (what === 'menus') {
  const p = await open(br, { w: 1280, h: 720, name: 'Piloto', init: `try { localStorage.setItem('avolei.video', '{"modo":"alto"}') } catch {}` }); await p.mouse.click(1000, 300); await wait(2500); await p.screenshot({ path: file('menu') });
  for (const id of ['play', 'private', 'custom', 'replays', 'tutorial', 'options']) { await p.click('#go-' + id); await wait(500); await p.screenshot({ path: file('menu-' + id) }); if (id === 'options') for (const t of ['audio', 'pilotar']) { await p.click('#ot-' + t); await wait(300); await p.screenshot({ path: file('menu-options-' + t) }); } await p.click(`#${id} .back`); }
} else if (what === 'mapas') { // npm run shots -- mapas floresta,neve alto  (nível de vídeo opcional)
  const nivel = process.argv[4] || 'alto', ids = process.argv[3] ? process.argv[3].split(',') : null;
  const p = await open(br, { w: 1280, h: 720, init: `try { localStorage.setItem('avolei.video', '{"modo":"${nivel}"}') } catch {}` });
  p.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader|fallback/i.test(m.text())) console.log(m.text().slice(0, 1500)); });
  for (const id of await p.$$eval('#bmap option', o => o.map(x => x.value).filter(v => v !== 'random'))) {
    if (ids && !ids.includes(id)) continue;
    await p.click('#go-private'); await p.click('#go-bot'); await p.selectOption('#bmap', id); await p.click('#solo'); await wait(5000);
    await p.screenshot({ path: file('mapa-' + id), timeout: 60000 });
    for (const [k, pos, look] of [['geral', [58, 30, -78], [-8, 6, 20]], ['lado', [-20, 7, -30], [30, 9, 30]]]) { await p.evaluate(f => { window.__avolei.foto = f; }, [pos, look]); await wait(1500); await p.screenshot({ path: file('mapa-' + id + '-' + k), timeout: 60000 }); }
    console.log(id, await p.evaluate(() => { window.__avolei.foto = null; document.exitPointerLock(); const r = window.__avolei.info.render; return `${r.calls} chamadas, ${r.triangles} triângulos`; })); console.log(p.errs.join('\n')); await wait(700); await p.click('#quit');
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
