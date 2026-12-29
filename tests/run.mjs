// npm test            roda tudo
// npm test -- fila    roda só os testes com "fila" no nome (vários: fila,mouse)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { launch, peerServer, open, info, until, finish, solo, room, wait, OUT, PAGE } from './lib.mjs';
import { makeGame, step } from '../src/sim.js';
import { MUSICAS } from '../src/musicas.js';

const br = await launch(), query = peerServer(9170 + process.pid % 700), tests = [];
const test = (name, fn) => tests.push([name, fn]);
const started = async p => ['play', 'point'].includes((await info(p)).state);
const move = (p, x, y) => p.evaluate(([x, y]) => dispatchEvent(new MouseEvent('mousemove', { movementX: x, movementY: y })), [x, y]);

test('simulação: bots terminam partidas em todos os níveis', async () => {
  for (const diff of [0, 1, 2]) for (const size of [1, 2, 3]) {
    const g = makeGame({ size, diff, target: 5 });
    for (let i = 0; i < 60 * 60 * 30 && g.state !== 'over'; i++) { step(g, 1 / 60, {}); g.events.length = 0; }
    assert.equal(g.state, 'over', `nível ${diff}, ${size}x${size}`);
  }
});
test('solo: começa, esconde o cursor, termina e joga de novo', async () => {
  const p = await open(br, { name: 'Ana' });
  await solo(p); await until('partida começar', () => started(p));
  assert.equal(await p.evaluate(() => getComputedStyle(document.body).cursor), 'none');
  assert.equal(await p.evaluate(() => document.pointerLockElement?.id), 'c');
  await finish(p); await until('tela de vitória', () => p.isVisible('#end'));
  assert.equal(await p.textContent('#endtitle'), 'VITÓRIA!');
  await p.click('#again'); await wait(600);
  assert.equal(await p.isVisible('#end'), false); assert.equal((await info(p)).state, 'countdown');
  return [p];
});
test('solo sem bots: fica só o jogador', async () => {
  const p = await open(br, { name: 'Ana' }); await solo(p, '-1'); await wait(500);
  assert.deepEqual((await info(p)).humans, ['Ana']); return [p];
});
test('partida começa mesmo com o Worker bloqueado ou mudo', async () => {
  const csp = path.join(OUT, 'csp.html');
  fs.writeFileSync(csp, fs.readFileSync(PAGE, 'utf8').replace('<meta charset="utf-8">', () => `<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="worker-src 'none'; script-src 'unsafe-inline'">`));
  // abre uma página de cada vez: sem placa de vídeo, a página que fica atrás de outra acumula quadros até faltar memória
  const pages = [];
  for (const o of [{ file: csp }, { init: () => { window.Worker = class { }; } }]) { const p = await open(br, o); await solo(p); await until('partida começar', () => started(p)); pages.push(p); await p.goto('about:blank'); }
  return pages;
});
test('mouse: o avião vira até a mira e o Esc pausa', async () => {
  const p = await open(br, { w: 1280, h: 720 });
  await p.click('#go-options'); await p.click('#ot-pilotar'); await p.selectOption('#ctrl', 'mouse'); await p.click('#options .back');
  await solo(p); await until('partida começar', () => started(p));
  const pos = id => p.evaluate(id => { const s = document.querySelector(id).style; return [parseFloat(s.left), parseFloat(s.top)]; }, id);
  await move(p, 200, -60);
  await until('nariz alcançar a mira', async () => { const [a, n] = [await pos('#aim'), await pos('#nose')]; return Math.hypot(a[0] - n[0], a[1] - n[1]) < 40; }, 8000);
  await p.evaluate(() => document.exitPointerLock()); await until('menu de pausa', () => p.isVisible('#pause'));
  return [p];
});
test('opções: remapear tecla troca de lugar com a ação que já usava', async () => {
  const p = await open(br); await p.click('#go-options'); await p.click('#ot-pilotar');
  await p.click('#bind-up'); await p.keyboard.press('KeyS');
  assert.equal(await p.textContent('#bind-up'), 'S'); assert.equal(await p.textContent('#bind-down'), 'W'); return [p];
});
test('música: toca, mostra nome e barra, não repete e respeita o volume', async () => {
  const dir = path.join(path.dirname(PAGE), 'musicas');
  assert.deepEqual(fs.readdirSync(dir).filter(f => f.endsWith('.mp3')).sort(), MUSICAS.map(m => m[0] + '.mp3').sort(), 'lista e arquivos iguais');
  const p = await open(br, { w: 1280, h: 720 }), el = k => p.evaluate(k => window.__avolei.music.el[k], k), now = () => p.evaluate(() => window.__avolei.music.now);
  await p.click('#go-private'); await until('tocar', async () => await el('currentTime') > 0.5);
  assert.equal(await p.textContent('#mtitulo'), (await now())[1]); assert.equal(await p.textContent('#mautor'), (await now())[2]);
  await p.click('#mbarra', { position: { x: 100, y: 6 } });
  await until('barra acompanhar', async () => { const w = parseFloat(await p.evaluate(() => document.querySelector('#mbarra i').style.width)); return w > 40 && w < 65; });
  assert.match(await p.textContent('#mtempo'), /^\d+:\d\d \/ \d+:\d\d$/);
  await p.click('#private .back'); await p.click('#go-options'); await p.click('#ot-audio');
  await p.fill('#vmaster', '50'); await p.fill('#vmusic', '50'); assert.equal(await el('volume'), 0.25);
  await p.keyboard.press('KeyM'); assert.equal(await el('volume'), 0); await p.keyboard.press('KeyM');
  const heard = [(await now())[0]]; // no fim de cada faixa entra outra, sem repetir até acabar a lista
  for (let i = 1; i < MUSICAS.length; i++) { await p.evaluate(() => window.__avolei.music.el.dispatchEvent(new Event('ended'))); heard.push((await now())[0]); }
  assert.equal(new Set(heard).size, MUSICAS.length);
  await p.click('#options .back'); await p.click('#mprox'); assert.notEqual((await now())[0], heard.at(-1)); await until('seguir tocando', async () => await el('currentTime') > 0.3);
  await solo(p); await until('partida começar', () => started(p));
  assert.equal(await p.isVisible('#tocando'), false); assert.equal(await el('paused'), false); return [p];
});
test('música: faixa que não carrega não trava o jogo', async () => {
  const lone = path.join(OUT, 'sem-musica.html'); fs.copyFileSync(PAGE, lone); // fora da pasta do jogo não existe musicas/
  const p = await open(br, { file: lone }); await solo(p); await until('partida começar', () => started(p));
  assert.equal(await p.evaluate(() => document.querySelector('#tocando').hidden), true); return [p];
});
test('vídeo: nível pronto, opção avulsa e o que foi escolhido fica salvo', async () => {
  const p = await open(br, { w: 1280, h: 720 }), sel = async id => (await p.locator('#niveis .main').getAttribute('id')) === 'vn-' + id;
  await p.click('#go-options'); assert.ok(await sel('auto'));
  await p.click('#vn-baixo'); assert.ok(await sel('baixo')); assert.equal(await p.inputValue('#vo-sombras'), '0');
  await p.locator('#vopts .opt', { hasText: 'Sombras' }).getByLabel('Próximo').click();
  assert.equal(await p.inputValue('#vo-sombras'), '1'); assert.ok(await sel('manual'));
  await p.selectOption('#vo-fps', '60'); await p.check('#verfps'); await until('contador de quadros', async () => /^\d+ FPS$/.test(await p.textContent('#fps')));
  await p.reload(); await wait(1200); await p.click('#go-options');
  assert.ok(await sel('manual')); assert.equal(await p.inputValue('#vo-sombras'), '1'); assert.equal(await p.inputValue('#vo-fps'), '60'); assert.ok(await p.isVisible('#fps')); return [p];
});
test('menus só com o teclado: do início até a partida, pausa e volta', async () => {
  const p = await open(br, { w: 1280, h: 720 }), key = async (...ks) => { for (const k of ks) { await p.keyboard.press(k); await wait(80); } }, on = () => p.evaluate(() => document.activeElement.id);
  await key('ArrowDown'); assert.equal(await on(), 'go-play'); await key('ArrowDown', 'Enter'); assert.equal(await on(), 'go-bot');
  await key('Enter'); assert.equal(await on(), 'bmap'); await key('ArrowDown', 'ArrowRight'); assert.equal(await p.inputValue('#bsize'), '3');
  await key('ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown'); assert.equal(await on(), 'solo'); await key('Enter');
  await until('partida começar', () => started(p)); assert.equal((await info(p)).size, 3);
  await p.evaluate(() => document.exitPointerLock()); await until('pausa', () => p.isVisible('#pause')); await wait(400);
  await key('ArrowDown', 'ArrowDown', 'Enter'); assert.equal(await on(), 'ot-video'); await key('Escape'); assert.ok(await p.isVisible('#pause'));
  return [p];
});
test('menus com o controle: direcional, A, B e Start', async () => {
  const p = await open(br, { w: 1280, h: 720, init: () => { window.__b = -1; navigator.getGamepads = () => [{ axes: [0, 0], buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: i === window.__b })) }]; } });
  const press = async n => { await p.evaluate(n => window.__b = n, n); await wait(120); await p.evaluate(() => window.__b = -1); await wait(120); }, on = () => p.evaluate(() => document.activeElement.id);
  await press(13); await press(13); assert.equal(await on(), 'go-private'); await press(0); assert.equal(await on(), 'go-bot');
  await press(1); assert.ok(await p.isVisible('#home')); await solo(p); await until('partida começar', () => started(p));
  await press(9); assert.ok(await p.isVisible('#pause')); await press(9); assert.equal(await p.isVisible('#pause'), false); return [p];
});
test('garagem: todas as opções de todas as abas funcionam', async () => {
  const p = await open(br, { w: 1280, h: 720 }); await p.click('#go-custom');
  for (const tab of ['paint', 'tips', 'ring', 'turbo', 'cockpit', 'decal']) { await p.click('#tab-' + tab); const n = await p.locator('#choices button').count(); assert.ok(n > 10); for (let i = 0; i < n; i += tab === 'decal' ? 4 : 3) await p.locator('#choices button').nth(i).click(); }
  return [p];
});
test('replay: salva, abre e recusa arquivo inválido', async () => {
  const p = await open(br, { name: 'Ana' }); await solo(p); await until('partida começar', () => started(p));
  await finish(p); await until('fim', () => p.isVisible('#endsave')); await wait(1000);
  const [d] = await Promise.all([p.waitForEvent('download'), p.click('#endsave')]);
  const file = path.join(OUT, 'teste.aeroreplay'), bad = path.join(OUT, 'ruim.aeroreplay'); await d.saveAs(file);
  await p.click('#endmenu'); await p.click('#go-replays'); await p.setInputFiles('#rfile', file);
  await until('replay abrir', async () => (await info(p)).mode === 'replay'); await p.keyboard.press('Escape');
  fs.writeFileSync(bad, '{"app":"aerovolei","v":1,"players":[{}],"frames":[[1]]}');
  await p.click('#go-replays'); await p.setInputFiles('#rfile', bad); await until('mensagem de erro', async () => (await p.textContent('#rerr')) !== '');
  return [p];
});
test('sala privada: 3 pessoas no mesmo time, revanche', async () => {
  const [a, b, c] = [await open(br, { name: 'Ana', query }), await open(br, { name: 'Bia', query }), await open(br, { name: 'Caio', query })];
  await room(a, [b, c]); await a.click('#swap'); await wait(400);
  for (const [i, g] of [b, c].entries()) { if ((await a.locator('#players li').nth(i + 1).textContent()).includes('Azul')) await g.click('#swap'); await wait(400); }
  await a.click('#start'); for (const p of [a, b, c]) await until('partida começar', () => started(p));
  const s = await info(b); assert.equal(s.size, 3); assert.equal(s.humans.filter((n, i) => n !== 'bot' && s.teams[i] === 1).length, 3);
  await finish(a); await until('fim no convidado', () => b.isVisible('#end')); await a.click('#again');
  await until('revanche no convidado', async () => !(await b.isVisible('#end'))); return [a, b, c];
});
test('sala privada sem bots: só as pessoas', async () => {
  const [a, b] = [await open(br, { name: 'Ana', query }), await open(br, { name: 'Bia', query })];
  await room(a, [b], '-1'); await a.click('#start'); await until('começar', async () => (await info(b)).mode === 'client');
  assert.deepEqual((await info(b)).humans.sort(), ['Ana', 'Bia']); return [a, b];
});
test('gráficos: todos os mapas abrem no baixo e no alto, sem erro, sem acumular memória e dentro do limite de desenho', async () => {
  for (const [modo, maxTri, maxCalls] of [['baixo', 330e3, 260], ['alto', 800e3, 420]]) {
    const p = await open(br, { init: `try { localStorage.setItem('avolei.video', '{"modo":"${modo}"}') } catch {}` }), bad = [];
    p.on('console', m => { if (m.type() === 'error' && /THREE|shader|WebGL/i.test(m.text())) bad.push(m.text().slice(0, 300)); });
    await p.click('#go-private'); await p.click('#go-bot'); let first;
    for (const id of await p.$$eval('#bmap option', o => o.map(x => x.value).filter(v => v !== 'random'))) {
      await p.selectOption('#bmap', id); await p.click('#solo'); await until('desenhar ' + id, () => p.evaluate(() => window.__avolei.info.render.calls > 40));
      await wait(700); const i = await p.evaluate(() => { const { render: r, memory: m } = window.__avolei.info; return { tri: r.triangles, calls: r.calls, geo: m.geometries }; });
      first ??= i.geo; assert.ok(i.tri < maxTri && i.calls < maxCalls, `${modo} ${id}: ${JSON.stringify(i)}`); assert.ok(i.geo < first + 90, `${id} acumulou formas: ${i.geo}`);
      await p.evaluate(() => { document.exitPointerLock(); document.querySelector('#quit').click(); document.querySelector('#go-private').click(); document.querySelector('#go-bot').click(); });
    }
    assert.deepEqual([...bad, ...p.errs], []); await p.context().close();
  }
});
const queue = async (ps, n) => { for (const p of ps) { await p.click('#go-play'); await p.click('#mm' + n); await wait(1500); } await until('fila formar partida', async () => { for (const p of ps) if (!['host', 'client'].includes((await info(p)).mode)) return false; return true; }, 70000); };
test('fila 1v1: acha partida e atualiza os pontos', async () => {
  const ps = [await open(br, { name: 'Ana', query }), await open(br, { name: 'Bia', query })]; await queue(ps, 1);
  const modes = await Promise.all(ps.map(async p => (await info(p)).mode)), host = ps[modes.indexOf('host')];
  await until('começar', () => started(host)); await finish(host);
  for (const p of ps) await until('fim', () => p.isVisible('#end'));
  assert.deepEqual((await Promise.all(ps.map(p => p.textContent('#endrank')))).map(t => t.split(' ')[0]).sort(), ['+25', '-20']); return ps;
});
test('fila 2v2 com 3 pessoas: bot completa; se o anfitrião cai, ninguém trava', async () => {
  const ps = [await open(br, { name: 'Ana', query }), await open(br, { name: 'Bia', query }), await open(br, { name: 'Caio', query })]; await queue(ps, 2);
  assert.equal((await info(ps[0])).humans.filter(n => n === 'bot').length, 1);
  const modes = await Promise.all(ps.map(async p => (await info(p)).mode)), i = modes.indexOf('host'), rest = ps.filter((_, k) => k !== i);
  await ps[i].context().close(); for (const p of rest) await until('voltar ao menu', async () => (await info(p)).mode === 'menu'); return rest;
});

const only = process.argv[2]?.split(','); let failed = 0, ran = 0;
for (const [name, fn] of tests) {
  if (only && !only.some(o => name.includes(o))) continue;
  ran++; const t = Date.now();
  try { const pages = await fn() || []; for (const p of pages) assert.deepEqual(p.errs, [], 'erro na página'); console.log('ok   ', name, `(${((Date.now() - t) / 1000).toFixed(0)} s)`); }
  catch (e) { failed++; console.log('FALHA', name, '\n     ', e.message.split('\n').slice(0, 12).join('\n      ')); }
  for (const c of br.contexts()) await c.close();
}
console.log(`${ran - failed} de ${ran} passaram`);
process.exit(failed || !ran ? 1 : 0);
