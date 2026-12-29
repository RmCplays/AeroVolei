// Gera src/controles-db.js a partir da lista aberta SDL_GameControllerDB (https://github.com/mdqinc/SDL_GameControllerDB).
// Para atualizar: baixe o gamecontrollerdb.txt e rode  node ferramentas/controles-db.mjs caminho/gamecontrollerdb.txt
import fs from 'node:fs';
const CAMPOS = ['a', 'b', 'x', 'y', 'leftshoulder', 'rightshoulder', 'lefttrigger', 'righttrigger', 'back', 'start', 'leftstick', 'rightstick', 'dpup', 'dpdown', 'dpleft', 'dpright', 'leftx', 'lefty', 'rightx', 'righty'];
const SISTEMAS = { Windows: 'win', 'Mac OS X': 'mac', Linux: 'linux' };
const mapas = new Map(), db = { win: new Map(), mac: new Map(), linux: new Map() };
for (const linha of fs.readFileSync(process.argv[2], 'utf8').split(/\r?\n/)) {
  if (!linha || linha[0] === '#') continue;
  const [guid, nome, ...resto] = linha.split(','), m = Object.fromEntries(resto.filter(Boolean).map(r => r.split(/:(.*)/)));
  const so = SISTEMAS[m.platform];
  // só entradas identificadas por fabricante e produto; as outras o navegador não tem como reconhecer
  if (!so || guid.slice(12, 16) !== '0000' || guid.slice(20, 24) !== '0000') continue;
  const id = guid.slice(10, 12) + guid.slice(8, 10) + guid.slice(18, 20) + guid.slice(16, 18);
  if (id.startsWith('0000')) continue;
  const familia = /switch|nintendo|joy-?con|wii|snes|nes\b|n64|gamecube/i.test(nome) ? 'n' : /ps[1-5]|playstation|dualshock|dualsense|sony/i.test(nome) ? 'p' : '';
  // nos controles no estilo Nintendo a lista às vezes usa a letra, às vezes a posição: aqui é sempre a posição (0 = botão de baixo)
  if (familia === 'n' && /^b\d+$/.test(m.a) && /^b\d+$/.test(m.b) && +m.a.slice(1) > +m.b.slice(1)) { [m.a, m.b] = [m.b, m.a]; [m.x, m.y] = [m.y, m.x]; }
  const mapa = CAMPOS.map(c => (m[c] || '').replace(/^b/, '').replace(/^h0\./, 'h')).join(',').replace(/,+$/, '');
  if (!/[a\d]/.test(mapa)) continue;
  if (!mapas.has(mapa)) mapas.set(mapa, mapas.size);
  const lista = db[so].get(id) || db[so].set(id, { f: familia, m: [] }).get(id), n = mapas.get(mapa).toString(36);
  if (!lista.m.includes(n)) lista.m.push(n);
}
const texto = so => [...db[so]].map(([id, e]) => [id, e.f, ...e.m].join(' ')).join(';');
fs.writeFileSync(new URL('../src/controles-db.js', import.meta.url), `/*! Botões de controles: dados convertidos da SDL_GameControllerDB, Copyright (C) 1997-2025 Sam Lantinga, licença zlib.
 * Versão alterada (altered version): só o necessário para o jogo. Original: https://github.com/mdqinc/SDL_GameControllerDB
 *
 * This software is provided 'as-is', without any express or implied
 * warranty.  In no event will the authors be held liable for any damages
 * arising from the use of this software.
 *
 * Permission is granted to anyone to use this software for any purpose,
 * including commercial applications, and to alter it and redistribute it
 * freely, subject to the following restrictions:
 *
 * 1. The origin of this software must not be misrepresented; you must not
 * claim that you wrote the original software. If you use this software
 * in a product, an acknowledgment in the product documentation would be
 * appreciated but is not required.
 * 2. Altered source versions must be plainly marked as such, and must not be
 * misrepresented as being the original software.
 * 3. This notice may not be removed or altered from any source distribution. */
// Arquivo gerado por ferramentas/controles-db.mjs: não editar à mão.
export const MAPAS = ${JSON.stringify([...mapas.keys()].join(';'))};
export const MODELOS = {
${Object.keys(db).map(so => `  ${so}: ${JSON.stringify(texto(so))}`).join(',\n')}
};
`);
console.log(Object.keys(db).map(so => `${so}: ${db[so].size} modelos`).join(', '), `· ${mapas.size} mapas`);
