// Apoio dos testes: abre o index.html já gerado num navegador sem janela e com um servidor PeerJS local.
import { chromium } from 'playwright';
import { PeerServer } from 'peer';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const OUT = path.join(ROOT, 'tests', 'out');
fs.mkdirSync(OUT, { recursive: true });
export const PAGE = path.join(ROOT, 'index.html');
export const wait = ms => new Promise(r => setTimeout(r, ms));

export async function launch() {
  const start = async () => {
    if (process.platform !== 'linux') return chromium.launch({ channel: 'chrome' }); // Windows/Mac: usa o Chrome instalado
    const c = (await import('@sparticuz/chromium')).default;
    return chromium.launch({ executablePath: await c.executablePath(), headless: true, args: c.args.filter(a => !a.startsWith('--headless') && a !== '--no-zygote' && a !== '--disable-web-security') });
  };
  for (let i = 0; ; i++) try { return await start(); } catch (e) { if (i > 2) throw e; } // às vezes o Chromium cai ao abrir
}
const ligados = new Set();
/** derruba a ligação de todo mundo com o servidor, como uma queda de internet curta */
export const derrubar = () => { for (const c of ligados) c.getSocket()?.terminate(); ligados.clear(); };
export function peerServer(port) { PeerServer({ port, path: '/', host: '127.0.0.1' }).on('connection', c => ligados.add(c)); return '?server=127.0.0.1:' + port; }

/** abre uma "pessoa": contexto próprio, com dados salvos separados */
export async function open(br, { name, query = '', w = 640, h = 360, init, file = PAGE } = {}) {
  const p = await (await br.newContext({ viewport: { width: w, height: h }, acceptDownloads: true })).newPage();
  p.setDefaultTimeout(20000); p.errs = [];
  p.on('pageerror', e => p.errs.push(e.stack.slice(0, 400)));
  if (init) await p.addInitScript(init);
  await p.goto(pathToFileURL(file).href + query); await wait(1200);
  if (name) { await p.fill('#name', name); await p.dispatchEvent('#name', 'change'); }
  return p;
}
export const info = p => p.evaluate(() => { const { game: g, mode } = window.__avolei; return { mode, state: g.state, size: g.cfg.size, score: g.score, humans: g.planes.map(q => q.name || 'bot'), teams: g.planes.map(q => q.team) }; });
export async function until(what, fn, ms = 30000) {
  const t = Date.now();
  while (Date.now() - t < ms) { if (await fn()) return; await wait(250); }
  throw new Error('não aconteceu em ' + ms / 1000 + ' s: ' + what);
}
/** acaba a partida com vitória do azul (só no anfitrião ou em partida local) */
export const finish = p => p.evaluate(() => { const g = window.__avolei.game; g.state = 'play'; g.score = [g.cfg.target - 1, 0]; Object.assign(g.ball, { x: 20, z: 30, y: 2.4, vx: 0, vy: -5, vz: 0 }); });
export const solo = async (p, bots) => { await p.click('#go-private'); await p.click('#go-bot'); if (bots) await p.selectOption('#bdiff', bots); await p.click('#solo'); };
export async function room(host, guests, bots) {
  await host.click('#go-private'); await host.click('#go-online'); if (bots) await host.selectOption('#odiff', bots); await host.click('#host');
  await host.waitForSelector('#lobby:not([hidden])'); const code = await host.textContent('#code');
  for (const g of guests) { await g.click('#go-private'); await g.click('#go-online'); await g.fill('#joincode', code); await g.click('#join'); await g.waitForSelector('#lobby:not([hidden])'); }
  await wait(500);
}
