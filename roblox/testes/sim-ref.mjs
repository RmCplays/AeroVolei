// Gera testes/sim-ref.json: partidas do jogo do navegador com sorteio fixo, para o Luau repetir igual.
import fs from 'node:fs';
import { makeGame, step } from '../../src/sim.js';
let s = 1; const lcg = () => { s = (s * 48271) % 2147483647; return s / 2147483647; }; Math.random = lcg;
// seno e raiz arredondam o último dígito de um jeito em cada linguagem, e em 1 minuto de bola isso vira outra partida: compara os primeiros 28 s
Math.hypot = (...v) => Math.sqrt(v.reduce((a, x) => a + x * x, 0));
const casos = [];
for (const [seed, size, diff, humanos] of [[11, 1, 0, []], [22, 1, 2, []], [33, 2, 1, []], [44, 3, 2, []], [55, 1, 1, [0]], [66, 2, 2, [0, 2]], [77, 3, 0, []], [88, 2, 2, []], [99, 1, 1, []], [12, 3, 1, [0, 3]]]) {
  s = seed; const g = makeGame({ size, diff, target: 3 }), q = []; for (const h of humanos) g.planes[h].human = 'x';
  for (let i = 0; i < 60 * 28 && g.state !== 'over'; i++) {
    const inp = {}; for (const h of humanos) inp[h] = { turn: Math.sin(i / 37 + h), climb: Math.sin(i / 23), boost: i % 200 < 60, brake: i % 170 > 150, dash: i % 90 === 0 };
    step(g, 1 / 60, inp);
    if (i % 60 === 0) q.push([g.ball.x, g.ball.y, g.ball.z, ...g.planes.flatMap(p => [p.x, p.y, p.z, p.yaw, p.boost])]);
  }
  casos.push({ seed, size, diff, humanos, q, fim: { score: g.score, state: g.state, winner: g.winner, ev: g.events.length, st: g.planes.map(p => p.st) } });
}
fs.writeFileSync(new URL('./sim-ref.json', import.meta.url), JSON.stringify(casos, (k, v) => typeof v === 'number' ? +v.toFixed(6) : v));
