// npm test            roda tudo
// npm test -- fila    roda só os testes com "fila" no nome (vários: fila,mouse)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { launch, peerServer, derrubar, REDE, LEVE, open, info, until, finish, solo, room, wait, OUT, PAGE } from './lib.mjs';
import { makeGame, step } from '../src/sim.js';
import { MUSICAS } from '../src/musicas.js';
import { criarControles, criarConfiguracao, escolherMapa, identificar, PASSOS } from '../src/controles.js';
import { MODELOS } from '../src/controles-db.js';

const br = await launch(), query = peerServer(9170 + process.pid % 700), tests = [];
const test = (name, fn) => tests.push([name, fn]);
const started = async p => ['play', 'point'].includes((await info(p)).state);
// tempo de um aperto no controle: espera voltas do relógio dos menus, porque numa máquina ocupada um tempo fixo falharia
const voltas = p => p.evaluate(() => new Promise(r => { let n = 0; const t = setInterval(() => { if (++n > 3) { clearInterval(t); r(); } }, 40); }));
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
  const press = async n => { await p.evaluate(n => window.__b = n, n); await voltas(p); await p.evaluate(() => window.__b = -1); await voltas(p); }, on = () => p.evaluate(() => document.activeElement.id);
  await press(13); await press(13); assert.equal(await on(), 'go-private'); await press(0); assert.equal(await on(), 'go-bot');
  await press(1); assert.ok(await p.isVisible('#home')); await solo(p); await until('partida começar', () => started(p));
  await press(9); assert.ok(await p.isVisible('#pause')); await press(9); assert.equal(await p.isVisible('#pause'), false); return [p];
});
// controle de mentira: `c` é o que o navegador entregaria
const cru = (id, nb = 16, na = 10, mapping = '') => ({ id, index: 0, connected: true, mapping, axes: Array(na).fill(0), buttons: Array.from({ length: nb }, () => ({ pressed: false, value: 0 })) });
function leitor(pads, so, dados = {}) {
  Object.defineProperty(globalThis.navigator, 'getGamepads', { value: () => pads, configurable: true });
  const c = criarControles({ get: k => dados[k] ?? '', set: (k, v) => dados[k] = v }, so); let t = 0; return { c, dados, ler: () => c.ler(t += 40)[0] };
}
const aperta = (p, n, on = true) => { p.buttons[n] = { pressed: on, value: +on }; };
test('controles: marca, nome e botões de cada fabricante', async () => {
  for (const [id, mapping, nome, fam] of [
    ['Xbox 360 Controller (XInput STANDARD GAMEPAD)', 'standard', 'Controle Xbox ou compatível', 'xbox'], ['Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)', 'standard', 'Xbox Wireless Controller', 'xbox'],
    ['Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)', 'standard', 'DualShock 4', 'ps'], ['054c-0ce6-DualSense Wireless Controller', 'standard', 'DualSense', 'ps'],
    ['Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)', 'standard', 'Switch Pro Controller', 'nin'], ['8BitDo Pro 2 (Vendor: 2dc8 Product: 6003)', '', '8BitDo Pro 2', 'xbox'], ['GameSir-G4 (Vendor: 3537 Product: 1022)', '', 'GameSir-G4', 'xbox'], ['xinput', 'standard', 'Controle Xbox ou compatível', 'xbox']
  ]) { const p = leitor([cru(id, 17, 4, mapping)], 'win').ler(); assert.equal(p.nome, nome, id); assert.equal(p.familia, fam, id); }
  assert.equal(identificar('2dc8-6003-8BitDo Pro 2').id, '2dc86003');
  // Windows, fora do padrão: eixos com buracos (0, 1, 2, 5) e direcional no eixo 9
  const p = cru('8BitDo F30 (Vendor: 2dc8 Product: ab11)'), l = leitor([p], 'win'); p.axes = [.004, .004, .004, 0, 0, .004, 0, 0, 0, 1.2857];
  assert.ok(l.ler().b.every(v => !v), 'nada apertado com o controle parado'); p.axes[9] = -1; assert.equal(l.ler().b[12], true); p.axes[9] = 0.7143; let r = l.ler(); assert.equal(r.b[14], true); assert.equal(r.b[12], false);
  p.axes[9] = 1.2857; p.axes[0] = -1; r = l.ler(); assert.equal(r.x[0], -1); assert.deepEqual(l.c.andar(r), [-1, 0]); p.axes[0] = 0.1; assert.deepEqual(l.c.andar(l.ler()), [0, 0], 'folga no centro');
});
test('controles: os modelos da lista respondem ao botão certo nos três sistemas', async () => {
  for (const so of ['win', 'mac', 'linux']) {
    const linhas = MODELOS[so].split(';'); assert.ok(linhas.length > 200);
    for (const linha of linhas) {
      const id = linha.slice(0, 8), novo = () => { const p = cru(`X (Vendor: ${id.slice(0, 4)} Product: ${id.slice(4)})`, 64, 10); if (so !== 'linux') p.axes[9] = 1.2857; return p; };
      const e = escolherMapa(novo(), so); assert.equal(e.origem, 'lista', linha);
      const fontes = e.mapa.split(',');
      for (let k = 0; k < 16; k++) {
        const f = fontes[k]; if (!f || /a/.test(f)) continue;
        const p = novo(), l = leitor([p], so); assert.ok(l.ler().b.every(v => !v), linha);
        if (f[0] !== 'h') aperta(p, +f); else if (so === 'linux') p.axes[f === 'h1' || f === 'h4' ? 9 : 8] = f === 'h1' || f === 'h8' ? -1 : 1; else p.axes[9] = { h1: -1, h2: -.4286, h4: .1429, h8: .7143 }[f];
        const b = l.ler().b; fontes.forEach((g, n) => { if (n < 16 && !/a/.test(g)) assert.equal(b[n], g === f, `${so} ${linha}: fonte ${f}, botão ${n}`); });
      }
    }
  }
});
test('controles: configurar um modelo desconhecido e guardar', async () => {
  // de propósito tudo trocado: botões de trás para a frente, gatilhos em eixos, direcional em eixo único, alavanca de cabeça para baixo
  const p = cru('Genérico (Vendor: dead Product: beef)', 14, 10), solto = () => { p.buttons.forEach((_, i) => aperta(p, i, false)); p.axes = [.004, .004, -1, -1, 0, 0, 0, 0, 0, 1.2857]; }; solto();
  const { c, ler, dados } = leitor([p], 'win'); assert.equal(ler().origem, 'palpite');
  const conf = criarConfiguracao(p); let t = 0; const espera = () => { for (let i = 0; i < 8; i++) conf.ler(p, t += 40); };
  const agir = { 0: () => aperta(p, 13), 1: () => aperta(p, 12), 2: () => aperta(p, 11), 3: () => aperta(p, 10), 4: () => aperta(p, 9), 5: () => aperta(p, 8), 6: () => { p.axes[2] = 1; }, 7: () => { p.axes[3] = 1; }, 8: () => aperta(p, 13), 9: () => aperta(p, 7), 12: () => { p.axes[9] = -1; }, 13: () => { p.axes[9] = .1429; }, 14: () => { p.axes[9] = .7143; }, 15: () => { p.axes[9] = -.4286; }, 16: () => { p.axes[0] = 1; }, 17: () => { p.axes[1] = -1; } };
  for (const k of PASSOS) { espera(); assert.equal(conf.pede, k); agir[k](); espera(); solto(); }
  assert.ok(conf.fim); assert.equal(conf.mapa.split(',')[8], '', 'botão repetido quer dizer que não existe');
  c.guardar(ler(), conf.mapa); assert.ok(dados.controles);
  for (const k of PASSOS.filter(k => k !== 8 && k < 16)) { solto(); ler(); agir[k](); const b = ler().b; assert.deepEqual(b.flatMap((v, i) => v ? [i] : []), [k]); }
  solto(); agir[17](); assert.equal(ler().x[1], 1);
  const outro = leitor([p], 'win', dados); assert.equal(outro.ler().origem, 'seu', 'lembra na próxima vez');
});
/** página com controles de mentira em window.__pads */
const comControles = (br_, ids, o = {}) => open(br_, { w: 1280, h: 720, ...o, init: `window.__treme=[];window.__pads=${JSON.stringify(ids)}.map((id,index)=>({id,index,connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0})),vibrationActuator:{playEffect:(t,e)=>{window.__treme.push([index,e.duration]);return Promise.resolve()}}}));navigator.getGamepads=()=>window.__pads;` });
const segura = (p, i, n, on) => p.evaluate(([i, n, on]) => { window.__pads[i].buttons[n] = { pressed: on, value: +on }; }, [i, n, on]);
const toca = async (p, n, i = 0) => { await segura(p, i, n, true); await voltas(p); await segura(p, i, n, false); await voltas(p); };
const DS = 'Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', SW = 'Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)';
test('controle na partida: pilota, turbo, câmera, dicas da marca, vibra e pausa se desconectar', async () => {
  const p = await comControles(br, [DS]), aviao = () => p.evaluate(() => { const a = window.__avolei.game.planes[0]; return { yaw: a.yaw, boost: a.boost, y: a.y }; });
  await until('aviso', async () => (await p.textContent('#aviso')) === 'DualSense conectado');
  await toca(p, 13); assert.equal(await p.locator('#dicas .bt').count(), 3, 'dicas do menu com os botões do controle');
  await solo(p); await until('partida começar', () => started(p));
  const a = await aviao(); await p.evaluate(() => { window.__pads[0].axes[0] = 1; }); await until('virar', async () => Math.abs((await aviao()).yaw - a.yaw) > 0.4); await p.evaluate(() => { window.__pads[0].axes[0] = 0; });
  await segura(p, 0, 7, true); await until('gastar turbo', async () => (await aviao()).boost < a.boost - 5); await segura(p, 0, 7, false);
  assert.equal(await p.locator('#cam [aria-label="triângulo"]').count(), 1);
  const cam = await p.inputValue('#camsel'); await toca(p, 3); assert.notEqual(await p.inputValue('#camsel'), cam);
  await finish(p); await until('vibrar no ponto', () => p.evaluate(() => window.__treme.some(t => t[1] === 260)));
  await until('fim', () => p.isVisible('#endwatch')); await wait(900); assert.equal(await p.evaluate(() => document.activeElement.id), 'again'); await toca(p, 0); await until('jogar de novo só com o controle', () => started(p)); await toca(p, 12);
  await p.evaluate(() => { window.__pads[0] = null; }); await until('pausa ao desconectar', () => p.isVisible('#pause')); return [p];
});
test('dois controles na tela dividida: cada jogador com o seu; com um só, dá para escolher de quem é', async () => {
  const p = await comControles(br, [DS, SW]); await p.click('#go-private'); await p.click('#go-bot'); await p.click('#duo'); await until('partida começar', () => started(p));
  const boost = () => p.evaluate(() => window.__avolei.game.planes.filter(a => a.human).map(a => a.boost));
  await toca(p, 12, 1); await toca(p, 12, 0); // o segundo controle mexeu primeiro: é do jogador 1
  await segura(p, 1, 0, true); await until('jogador 1', async () => (await boost())[0] < 25); assert.ok((await boost())[1] > 30); await segura(p, 1, 0, false);
  await p.evaluate(() => { window.__avolei.pads.inverterDono = true; }); const antes = await boost();
  await segura(p, 1, 0, true); await until('jogador 2', async () => (await boost())[1] < antes[1] - 8); await segura(p, 1, 0, false); return [p];
});
test('aba Controle: Nintendo confirma no A, desenho acende, troca de botão fica salva', async () => {
  const p = await comControles(br, [SW]); await toca(p, 13); assert.equal(await p.evaluate(() => document.activeElement.id), 'go-play');
  await toca(p, 13); await toca(p, 1); assert.equal(await p.evaluate(() => document.activeElement.id), 'go-bot'); await toca(p, 0); assert.ok(await p.isVisible('#home'));
  await p.click('#go-options'); await toca(p, 4); assert.ok(await p.isVisible('#op-controle'), 'L volta uma aba'); assert.equal(await p.textContent('#padnome'), 'Switch Pro Controller');
  await segura(p, 0, 6, true); await until('acender', () => p.evaluate(() => document.querySelector('#padarte [data-b="6"]').classList.contains('on'))); await segura(p, 0, 6, false);
  await toca(p, 0); await toca(p, 5); assert.ok(await p.isVisible('#op-controle'), 'testar os botões não sai da aba');
  await p.click('#pb-boost-0'); await wait(100); await toca(p, 2);
  assert.match(await p.getAttribute('#pb-boost-0', 'aria-label'), /: Y$/); assert.match(await p.getAttribute('#pb-dash-0', 'aria-label'), /: B$/); assert.ok(await p.isVisible('#op-controle'));
  await p.selectOption('#glifos', 'ps'); assert.match(await p.getAttribute('#pb-boost-0', 'aria-label'), /quadrado/);
  await p.click('#padconf'); await wait(100); await toca(p, 0); assert.match(await p.textContent('#padnome'), /2 de 16/); await p.keyboard.press('Escape'); assert.equal(await p.textContent('#padnome'), 'Switch Pro Controller');
  await segura(p, 0, 1, true); await until('segurar o botão de voltar sai da aba', () => p.isVisible('#home')); await segura(p, 0, 1, false);
  await p.reload(); await wait(1200); await toca(p, 13); await p.click('#go-options'); await p.click('#ot-controle'); assert.match(await p.getAttribute('#pb-boost-0', 'aria-label'), /quadrado/); return [p];
});
const placar = p => p.evaluate(() => document.querySelector('#placar').hidden ? null : [...document.querySelectorAll('#placar .pilotos .linha')].map(l => [...l.children].map(c => c.textContent)));
test('placar: segurar Tab mostra os jogadores e os pontos ao vivo, soltar esconde', async () => {
  const p = await open(br, { name: 'Ana', w: 1280, h: 720 }); await solo(p); await until('partida começar', () => started(p));
  assert.equal(await placar(p), null); await p.keyboard.down('Tab'); await until('abrir', () => placar(p));
  assert.equal((await placar(p)).length, 4); assert.equal(await p.locator('#placar .me').count(), 1);
  await p.evaluate(() => { const g = window.__avolei.game; g.state = 'point'; g.timer = 60; g.score = [3, 2]; g.planes[0].st = [9, 4, 2]; g.planes[1].st = [30, 5, 3]; });
  await until('atualizar sem soltar', async () => (await placar(p))[1].join() === 'Ana,2,4,9'); assert.deepEqual((await placar(p))[0], ['Bot', '3', '5', '30'], 'quem rendeu mais vem primeiro');
  assert.deepEqual(await p.$$eval('#placar b', e => e.map(x => x.textContent)), ['3', '2']);
  await p.keyboard.up('Tab'); await until('esconder', async () => !await placar(p));
  await p.keyboard.down('Tab'); await until('abrir de novo', () => placar(p)); await p.evaluate(() => document.exitPointerLock()); await until('a pausa fecha o placar', async () => await p.isVisible('#pause') && !await placar(p)); return [p];
});
test('placar: tecla trocável, sem tomar o Tab de quem já usava', async () => {
  const p = await open(br, { w: 1280, h: 720, init: `localStorage.getItem('avolei.binds') || localStorage.setItem('avolei.binds', '[{"dash":"Tab"},{}]')` });
  await p.click('#go-options'); await p.click('#ot-pilotar'); assert.equal(await p.textContent('#bind-dash'), 'Tab'); assert.equal(await p.textContent('#bind-placar'), 'T');
  await p.click('#bind-placar'); await p.keyboard.press('KeyG'); assert.equal(await p.textContent('#bind-placar'), 'G'); await p.click('#kp1'); assert.equal(await p.locator('#bind-placar').count(), 0);
  await p.click('#options .back'); await solo(p); await until('partida começar', () => started(p)); await p.keyboard.down('KeyG'); await until('abrir', () => placar(p)); return [p];
});
test('placar: botão Select do controle, na tela dividida', async () => {
  const p = await comControles(br, [DS, SW]); await p.click('#go-private'); await p.click('#go-bot'); await p.click('#duo'); await until('partida começar', () => started(p));
  for (const i of [0, 1]) { await segura(p, i, 8, true); await until('abrir', () => placar(p)); assert.equal(await p.locator('#placar .me').count(), 2); await segura(p, i, 8, false); await until('esconder', async () => !await placar(p)); } return [p];
});
test('placar online: o convidado vê os mesmos números do anfitrião', async () => {
  const [a, b] = [await open(br, { name: 'Ana', query }), await open(br, { name: 'Bia', query })];
  await room(a, [b]); await a.click('#start'); await until('começar', () => started(a)); await until('começar no convidado', () => started(b));
  await a.evaluate(() => { const g = window.__avolei.game; g.state = 'point'; g.timer = 60; g.planes.forEach((p, i) => p.st = [10 + i, 5 + i, i]); });
  await b.keyboard.down('Tab'); await until('números iguais', async () => { const l = await placar(b); return l && l.some(x => x[0] === 'Ana') && l.some(x => x[0] === 'Bia') && l.map(x => x[3]).sort().join() === '10,11,12,13'; }); return [a, b];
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
test('gráficos: um ponto de cor inválida não vira quadrado preto', async () => {
  // o defeito só aparece em placa de vídeo de verdade; aqui um ponto inválido é posto de propósito na frente da câmera
  const p = await open(br, { init: `try { localStorage.setItem('avolei.video', '{"modo":"alto"}'); localStorage.setItem('avolei.map', 'floresta') } catch {}` }); await solo(p, '-1'); await wait(1500);
  await p.evaluate(() => {
    const { scene } = window.__avolei; let ceu; scene.traverse(o => { if (!ceu && o.material?.isShaderMaterial && o.material.uniforms.nebula) ceu = o; });
    const m = new ceu.constructor(ceu.geometry, new ceu.material.constructor({ vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'void main() { gl_FragColor = vec4(vec3(uintBitsToFloat(0x7fc00000u)), 1.0); }' }));
    m.scale.setScalar(0.12); m.position.set(0, 40, 0); m.frustumCulled = false; scene.add(m); window.__avolei.foto = [[0, 40, -30], [0, 40, 0]];
  });
  await wait(1500); assert.ok((await p.evaluate(() => window.__avolei.gfx.invalidos().length)) > 0, 'o ponto inválido chegou à imagem');
  const cor = await p.evaluate(async src => { const i = new Image(); i.src = src; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return [[-14, 0], [14, 0], [0, 14], [-9, 9]].map(([a, b]) => Math.max(...x.getImageData(i.width / 2 + a, i.height / 2 + b, 1, 1).data.slice(0, 3))); }, 'data:image/png;base64,' + (await p.screenshot()).toString('base64'));
  assert.ok(cor.every(v => v > 60), 'em volta do ponto a imagem continua normal: ' + cor); return [p];
});
test('gráficos: contas que geram cor inválida em placa de vídeo não voltam ao código', async () => {
  for (const f of ['maps', 'cenario', 'court', 'grafica', 'skins']) {
    const s = fs.readFileSync(path.join(path.dirname(PAGE), 'src', f + '.js'), 'utf8');
    assert.doesNotMatch(s, /(?<!Math\.)pow\(1\.0 - (?!clamp|min|h\b)/, f + ': 1.0 - x pode ficar negativo; limitar x a 1');
    assert.doesNotMatch(s, /exp\(-v[A-Z]\w*\./, f + ': posição na borda da peça pode vir absurda; limitar antes do exp');
  }
});
test('gráficos: reflexos voltam se a placa de vídeo reiniciar', async () => {
  const p = await open(br, { init: `try { localStorage.setItem('avolei.video', '{"modo":"alto"}') } catch {}` }), luz = () => p.evaluate(() => window.__avolei.scene.environment.uuid), antes = await luz();
  await p.evaluate(() => { const e = document.querySelector('#c').getContext('webgl2').getExtension('WEBGL_lose_context'); e.loseContext(); setTimeout(() => e.restoreContext(), 300); });
  await until('refazer os reflexos', async () => await luz() !== antes); return [p];
});
test('opções abertas pela pausa: a partida para, e sair dela não deixa a tela presa', async () => {
  const p = await open(br, { w: 1280, h: 720 }); await solo(p); await until('partida começar', () => started(p));
  await p.evaluate(() => document.exitPointerLock()); await until('pausa', () => p.isVisible('#pause')); await p.click('#popt');
  const bola = () => p.evaluate(() => { const g = window.__avolei.game; return JSON.stringify([g.ball, g.timer, g.planes[0].x]); }), a = await bola(); await wait(900); assert.equal(await bola(), a, 'parada nas opções');
  await p.evaluate(() => document.querySelector('#quit').click()); await p.click('#go-options'); await p.click('#options .back');
  assert.ok(await p.isVisible('#home')); assert.equal(await p.isVisible('#pause'), false); return [p];
});
test('faixa de ponto: mostra o time que marcou no treino sem adversário e no convidado online', async () => {
  const cai = (p, z) => p.evaluate(z => { const g = window.__avolei.game; g.state = 'play'; Object.assign(g.ball, { x: 20, z, y: 2.4, vx: 0, vy: -5, vz: 0 }); }, z);
  const t = await open(br); await solo(t, '-1'); await until('partida começar', () => started(t));
  await cai(t, 30); await until('ponto azul', async () => (await t.textContent('#big')) === 'Ponto azul'); await t.context().close();
  const [a, b] = [await open(br, { name: 'Ana', query }), await open(br, { name: 'Bia', query })]; await room(a, [b]); await a.click('#start'); await until('começar', () => started(a));
  for (const [z, texto] of [[30, 'Ponto azul'], [-30, 'Ponto laranja']]) {
    await cai(a, z); for (const p of [a, b]) await until(texto, async () => (await p.textContent('#big')) === texto, 6000);
  }
  return [a, b];
});
test('online: queda curta do servidor não derruba a sala nem a partida', async () => {
  const [a, b, c] = [await open(br, { name: 'Ana', query }), await open(br, { name: 'Bia', query }), await open(br, { name: 'Caio', query })]; await room(a, [b]);
  derrubar(); await wait(4500); assert.ok(await a.isVisible('#lobby') && await b.isVisible('#lobby'), 'sala continua');
  const code = await a.textContent('#code'); await c.click('#go-private'); await c.click('#go-online'); await c.fill('#joincode', code); await c.click('#join'); await c.waitForSelector('#lobby:not([hidden])'); // o código voltou a valer
  await a.click('#start'); await until('começar', () => started(b)); derrubar(); await wait(3000);
  assert.deepEqual((await Promise.all([a, b, c].map(info))).map(i => i.mode), ['host', 'client', 'client']); return [a, b, c];
});
const queue = async (ps, n) => { for (const p of ps) { await p.click('#go-play'); await p.click('#mm' + n); await wait(1500); } await until('fila formar partida', async () => { for (const p of ps) if (!['host', 'client'].includes((await info(p)).mode)) return false; return true; }, 70000); };
test('fila 1v1: acha partida e atualiza os pontos', async () => {
  const ps = [await open(br, { name: 'Ana', query, init: LEVE }), await open(br, { name: 'Bia', query, init: LEVE })]; await queue(ps, 1);
  const modes = await Promise.all(ps.map(async p => (await info(p)).mode)), host = ps[modes.indexOf('host')];
  await until('começar', () => started(host)); await finish(host);
  for (const p of ps) await until('fim', () => p.isVisible('#end'));
  assert.deepEqual((await Promise.all(ps.map(p => p.textContent('#endrank')))).map(t => t.split(' ')[0]).sort(), ['+25', '-20']); return ps;
});
const papeis = async ps => { const m = await Promise.all(ps.map(async p => (await info(p)).mode)), i = m.indexOf('host'); return [ps[i], ...ps.filter((_, k) => k !== i)]; };
const pessoas = async (nomes, n, init = '') => { const ps = []; for (const name of nomes) ps.push(await open(br, { name, query, init: LEVE + init, site: true })); await queue(ps, n); const r = await papeis(ps); for (const p of r) await until('começar', () => started(p)); await wait(6500); return r; }; // nos primeiros 8 s o jogo dá mais tempo, porque montar o mapa demora
const pontos = p => p.evaluate(() => localStorage.getItem('avolei.mmr') ?? '1000'), meu = p => p.inputValue('#name');
/** fecha a página sem avisar e abre outra com os mesmos dados salvos, como quem fechou o navegador */
const fechar = async p => { const c = p.context(), url = p.url(); await p.close(); return async () => { const q = await c.newPage(); await q.addInitScript(LEVE); q.setDefaultTimeout(20000); q.errs = []; q.on('pageerror', e => q.errs.push(e.stack.slice(0, 400))); await q.goto(url); return q; }; };
const segurar = p => p.evaluate(() => { const g = window.__avolei.game; g.state = 'point'; g.timer = 999; g.score = [3, 2]; });
for (const quem of ['convidado', 'anfitrião']) test(`reconexão 1v1: ${quem} fecha a página, a partida espera e ele volta com o placar`, async () => {
  const [h, c] = await pessoas(['Ana', 'Bia'], 1), [cai, fica] = quem === 'anfitrião' ? [h, c] : [c, h];
  await segurar(h); await until('placar chegar', async () => (await info(c)).score.join() === '3,2'); const nome = await meu(cai), abrir = await fechar(cai);
  await until('aviso com o tempo', async () => await fica.isVisible('#queda') && (await fica.textContent('#qdtitulo')) === nome + ' caiu', 8000); assert.match(await fica.textContent('#qdtempo'), /^0:(0\d|1[0-5])$/);
  const q = await abrir(); await until('painel', () => q.isVisible('#reconectar')); assert.match(await q.textContent('#vinfo'), /0:\d\d para voltar/); assert.ok(await q.locator('#mm1').isDisabled());
  await q.click('#reconectar'); await until('voltar', async () => (await info(q)).mode === 'client'); await until('partida seguir', () => fica.isHidden('#queda'));
  const [a, b] = [await info(q), await info(fica)]; assert.deepEqual(a.score, [3, 2]); assert.deepEqual(b.score, [3, 2]); assert.equal(b.mode, 'host'); assert.equal(await pontos(q), '1000');
  await finish(fica); for (const p of [q, fica]) await until('fim', () => p.isVisible('#end')); assert.deepEqual((await Promise.all([q, fica].map(pontos))).sort(), ['1025', '980']);
  await q.reload(); await wait(1500); assert.equal(await q.isVisible('#volta'), false, 'partida acabada não oferece volta'); return [q, fica];
});
test('reconexão 1v1: quem não volta em 15 segundos perde, e a opção some', async () => {
  const [h, c] = await pessoas(['Ana', 'Bia'], 1), abrir = await fechar(c), t = Date.now();
  await until('vitória de quem ficou', () => h.isVisible('#end'), 40000); assert.ok(Date.now() - t > 14000, 'esperou o prazo'); assert.equal(await h.textContent('#endtitle'), 'VITÓRIA!'); assert.equal(await h.textContent('#endwait'), 'Bia não voltou a tempo.'.replace('Bia', (await h.inputValue('#name')) === 'Ana' ? 'Bia' : 'Ana')); assert.equal(await pontos(h), '1025');
  const q = await abrir(); await until('derrota', async () => await q.isVisible('#volta') && (await q.textContent('#vtitulo')) === 'Derrota'); assert.equal(await q.isVisible('#reconectar'), false); assert.equal(await pontos(q), '980');
  await q.reload(); await wait(1500); assert.equal(await pontos(q), '980', 'a derrota conta uma vez só'); assert.equal(await q.isVisible('#volta'), false); return [h, q];
});
for (const quem of ['convidado', 'anfitrião']) test(`reconexão 1v1: ${quem} fica sem internet e volta sozinho`, async () => {
  const [h, c] = await pessoas(['Ana', 'Bia'], 1, REDE), [cai, fica] = quem === 'anfitrião' ? [h, c] : [c, h]; await segurar(h);
  await cai.evaluate(() => { window.__semRede = true; }); await until('quem caiu saber que caiu', async () => (await cai.textContent('#qdtitulo')) === 'Sua conexão caiu', 12000); await until('o outro assumir', async () => (await info(fica)).mode === 'host' && (await fica.textContent('#qdtitulo')).endsWith(' caiu'), 12000);
  await cai.evaluate(() => { window.__semRede = false; }); for (const p of [cai, fica]) await until('voltar', () => p.isHidden('#queda'), 12000);
  assert.deepEqual((await Promise.all([cai, fica].map(info))).map(i => i.mode).sort(), ['client', 'host']); await wait(2500); for (const p of [cai, fica]) assert.equal(await p.isVisible('#queda'), false);
  await finish((await papeis([cai, fica]))[0]); for (const p of [cai, fica]) await until('fim', () => p.isVisible('#end')); return [cai, fica];
});
test('reconexão 1v1: sem internet até o fim do prazo, um ganha e o outro perde', async () => {
  const [h, c] = await pessoas(['Ana', 'Bia'], 1, REDE); await h.evaluate(() => { window.__semRede = true; });
  await until('vitória de quem ficou', () => c.isVisible('#end'), 30000); await until('derrota de quem caiu', () => h.isVisible('#volta'), 5000);
  assert.equal(await pontos(c), '1025'); assert.equal(await pontos(h), '980'); return [h, c];
});
test('reconexão 1v1: sair pelo menu dá a vitória na hora ao outro, dos dois lados', async () => {
  for (const k of [0, 1]) {
    const ps = await pessoas(['Ana', 'Bia'], 1); await ps[k].evaluate(() => { document.exitPointerLock(); document.querySelector('#quit').click(); });
    await until('vitória', () => ps[1 - k].isVisible('#end'), 6000); assert.equal(await pontos(ps[1 - k]), '1025'); assert.equal(await pontos(ps[k]), '980'); assert.equal(await ps[k].isVisible('#volta'), false);
    for (const p of ps) { assert.deepEqual(p.errs, []); await p.context().close(); }
  }
});
test('reconexão 2v2: o anfitrião cai, outro assume com um bot no lugar e ele volta', async () => {
  const [h, a, b] = await pessoas(['Ana', 'Bia', 'Caio'], 2); await segurar(h); await until('placar chegar', async () => (await info(b)).score.join() === '3,2'); const nome = await meu(h), abrir = await fechar(h);
  await until('um assumir e o outro seguir', async () => (await Promise.all([a, b].map(info))).map(i => i.mode).sort().join() === 'client,host' && await a.isHidden('#queda') && await b.isHidden('#queda'), 15000);
  const [novo, outro] = await papeis([a, b]), livre = p => p.evaluate(n => window.__avolei.game.planes.find(x => x.name === n).human, nome); assert.equal(await livre(novo), null); await until('o outro saber', async () => await livre(outro) === null);
  await novo.evaluate(() => { const g = window.__avolei.game; g.timer = 0; }); await until('jogo andar', async () => (await info(outro)).state === 'play');
  await wait(16000); const q = await abrir(); await until('painel depois de 15 s', () => q.isVisible('#reconectar')); assert.match(await q.textContent('#vinfo'), /2:\d\d para voltar/);
  await q.keyboard.press('ArrowDown'); assert.equal(await q.evaluate(() => document.activeElement.id), 'reconectar', 'teclado e controle começam por ele'); await q.keyboard.press('Enter'); await until('voltar', async () => (await info(q)).mode === 'client'); await until('avião de volta', async () => await livre(novo) === nome);
  await finish(novo); for (const p of [q, novo, outro]) await until('fim', () => p.isVisible('#end')); return [q, novo, outro];
});
test('reconexão 2v2: se a partida acaba, a opção de voltar some', async () => {
  const [h, c] = await pessoas(['Ana', 'Bia'], 2), abrir = await fechar(c); await until('bot no lugar', () => h.evaluate(() => window.__avolei.game.planes.filter(p => p.human).length === 1), 10000);
  const q = await abrir(); await until('painel', () => q.isVisible('#reconectar')); await finish(h);
  await until('sumir', async () => await q.isHidden('#reconectar') && (await q.textContent('#vinfo')).startsWith('A partida acabou'), 15000); assert.equal(await pontos(q), '980'); assert.equal(await q.locator('#mm1').isDisabled(), false); return [h, q];
});
test('reconexão: sala privada continua sem a opção', async () => {
  const [a, b] = [await open(br, { name: 'Ana', query, site: true }), await open(br, { name: 'Bia', query, site: true })]; await room(a, [b]); await a.click('#start'); await until('começar', () => started(b));
  await b.reload(); await wait(2500); assert.equal(await b.isVisible('#volta'), false); await until('bot no lugar', () => a.evaluate(() => window.__avolei.game.planes.filter(p => p.human).length === 1), 15000); return [a, b];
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
