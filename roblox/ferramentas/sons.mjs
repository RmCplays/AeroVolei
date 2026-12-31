// Sons do jogo no Roblox: gera o arquivo de efeitos (os mesmos bipes do navegador), junta as músicas em blocos de até 7 minutos
// (o Roblox só deixa enviar 10 áudios por mês) e envia o que ainda falta. Os números recebidos ficam em sons.json.
//   node ferramentas/sons.mjs ver       mostra o que falta
//   node ferramentas/sons.mjs gerar     só cria os arquivos em build/ para conferir
//   node ferramentas/sons.mjs enviar    envia (precisa de ROBLOX_API_KEY)
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { createHash } from 'node:crypto';
import { MUSICAS } from '../../src/musicas.js';
import { enviar } from './nuvem.mjs';
const RAIZ = path.resolve(import.meta.dirname, '..'), LISTA = `${RAIZ}/sons.json`, OUT = `${RAIZ}/build`, TX = 44100;
const lista = fs.existsSync(LISTA) ? JSON.parse(fs.readFileSync(LISTA)) : { efeitos: null, blocos: [] };
const LIMITE = 418, VAZIO = 0.5; // segundos

function efeitos() {
  const b = new Float32Array(TX * 9.5);
  const onda = { sine: x => Math.sin(2 * Math.PI * x), triangle: x => 1 - 4 * Math.abs(((x + .25) % 1) - .5), square: x => (x % 1 < .5 ? 1 : -1), sawtooth: x => 2 * (x % 1) - 1 };
  const nota = (em, f, dur, tipo, vol, desliza = 0) => {
    const fim = Math.max(40, f + desliza); let fase = 0;
    for (let i = 0; i < dur * TX; i++) { const k = i / (dur * TX); fase += (desliza ? f * (fim / f) ** k : f) / TX; b[Math.round(em * TX) + i] += onda[tipo](fase) * vol * 3 * (.001 / vol) ** k * Math.min(1, i / 60); }
  };
  nota(0, 420, .12, 'triangle', .25, -200); nota(.5, 220, .3, 'sawtooth', .2, -160); nota(1.5, 520, .5, 'square', .12, 500); nota(2.5, 880, .2, 'square', .1);
  nota(3, 660, .07, 'triangle', .12); nota(3.5, 1500, .025, 'sine', .035);
  [523, 659, 784, 1047].forEach((f, i) => { nota(4 + i * .14, f, .3, 'triangle', .2); nota(5.5 + i * .14, 440 - i * 60, .3, 'triangle', .2); });
  // motor: 60 Hz com os agudos cortados; 2 segundos dão um número inteiro de ondas, então a emenda não estala
  let a = 0, c = 0; const q = 1 - Math.exp(-2 * Math.PI * 300 / TX);
  for (let i = -TX; i < 2.4 * TX; i++) { const v = onda.sawtooth(((i + TX) * 60 / TX) % 1); a += (v - a) * q; c += (a - c) * q; if (i >= 0) b[7 * TX + i] = c * .6; }
  const w = Buffer.alloc(44 + b.length * 2); w.write('RIFF', 0); w.writeUInt32LE(36 + b.length * 2, 4); w.write('WAVEfmt ', 8); w.writeUInt32LE(16, 16); w.writeUInt16LE(1, 20); w.writeUInt16LE(1, 22); w.writeUInt32LE(TX, 24); w.writeUInt32LE(TX * 2, 28); w.writeUInt16LE(2, 32); w.writeUInt16LE(16, 34); w.write('data', 36); w.writeUInt32LE(b.length * 2, 40);
  b.forEach((v, i) => w.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32000), 44 + i * 2));
  return w;
}
const mp3 = n => path.resolve(RAIZ, '../musicas', n + '.mp3');
const dura = f => +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString();
// músicas que ainda não estão em nenhum bloco, juntadas para caber o máximo em cada envio
function faltam() {
  const tem = new Set(lista.blocos.flatMap(b => b.faixas.map(f => f.nome))), blocos = [];
  for (const m of MUSICAS.filter(m => !tem.has(m[0])).map(m => ({ nome: m[0], titulo: m[1], autor: m[2], dura: dura(mp3(m[0])) })).sort((a, b) => b.dura - a.dura)) {
    let b = blocos.find(b => b.t + m.dura + VAZIO <= LIMITE); if (!b) blocos.push(b = { t: 0, faixas: [] });
    b.faixas.push({ ...m, de: b.t }); b.t += m.dura + VAZIO;
  }
  return blocos.sort((a, b) => b.faixas.length - a.faixas.length);
}
function juntar(b, saida) {
  const n = b.faixas.length, f = b.faixas.map((x, i) => `[${i}:a]aresample=44100,aformat=channel_layouts=stereo,apad=pad_dur=${VAZIO},atrim=0:${(x.dura + VAZIO).toFixed(4)},asetpts=N/SR/TB[a${i}]`).join(';');
  execFileSync('ffmpeg', ['-y', '-v', 'error', ...b.faixas.flatMap(x => ['-i', mp3(x.nome)]), '-filter_complex', `${f};${b.faixas.map((_, i) => `[a${i}]`).join('')}concat=n=${n}:v=0:a=1[s]`, '-map', '[s]', '-map_metadata', '-1', '-b:a', '160k', saida]);
}
function gravar() {
  const r = v => Math.round(v * 100) / 100, s = v => JSON.stringify(v);
  fs.writeFileSync(LISTA, JSON.stringify(lista, null, 1) + '\n');
  fs.writeFileSync(`${RAIZ}/src/comum/Audio.luau`, `--!strict
-- Números dos sons enviados ao Roblox. Gerado por ferramentas/sons.mjs, não editar à mão.
local A = {}
A.efeitos = ${lista.efeitos?.id ?? 0}
export type Musica = { id: number, titulo: string, autor: string, de: number, ate: number }
A.musicas = {
${lista.blocos.flatMap(b => b.faixas.map(f => `\t{ id = ${b.id}, titulo = ${s(f.titulo)}, autor = ${s(f.autor)}, de = ${r(f.de)}, ate = ${r(f.de + f.dura)} },\n`)).join('')}} :: { Musica }
return A
`);
}
const o = process.argv[2] || 'ver'; fs.mkdirSync(OUT, { recursive: true });
const wav = efeitos(), marca = createHash('sha256').update(wav).digest('hex').slice(0, 16);
const novoEfeito = lista.efeitos?.marca !== marca, blocos = faltam();
console.log(`efeitos: ${novoEfeito ? 'falta enviar' : 'ok'}; músicas: ${lista.blocos.reduce((a, b) => a + b.faixas.length, 0)} prontas, ${blocos.reduce((a, b) => a + b.faixas.length, 0)} faltando em ${blocos.length} blocos`);
if (o === 'gerar') { fs.writeFileSync(`${OUT}/efeitos.wav`, wav); blocos.forEach((b, i) => { if (!process.argv[3] || +process.argv[3] === i) juntar(b, `${OUT}/bloco${i}.mp3`); }); gravar(); }
if (o === 'enviar') {
  try {
    if (novoEfeito) { lista.efeitos = { id: await enviar('Audio', 'Aero Volei efeitos', wav, 'audio/wav'), marca }; gravar(); console.log('efeitos enviados'); }
    for (const b of blocos) {
      const f = `${OUT}/bloco.mp3`; juntar(b, f);
      const id = await enviar('Audio', 'Aero Volei trilha ' + (lista.blocos.length + 1), fs.readFileSync(f), 'audio/mpeg');
      lista.blocos.push({ id, faixas: b.faixas }); gravar(); console.log(`trilha: ${b.faixas.map(x => x.titulo).join(', ')}`);
    }
  } catch (e) { console.log(`::warning::Sons: ${e.message}. O que faltou vai na próxima publicação.`); } // cota do mês ou permissão: o jogo segue com o que já tem
}
