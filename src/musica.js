// Trilha do jogo: toca as faixas de musicas/ em ordem aleatória, sem repetir até tocar todas.
import { MUSICAS } from './musicas.js';

const $ = id => document.getElementById(id);
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** store guarda a fila entre visitas, para o jogo não abrir sempre com as mesmas músicas */
export function makePlayer(store) {
  const el = new Audio(); el.preload = 'auto';
  let bag = [], now = null, wanted = false, fails = 0;
  try { bag = JSON.parse(store.get('fila', '[]')).filter(f => MUSICAS.some(m => m[0] === f)); } catch { }
  function shuffle() {
    bag = MUSICAS.map(m => m[0]);
    for (let i = bag.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [bag[i], bag[j]] = [bag[j], bag[i]]; }
    if (bag.length > 1 && bag[0] === now?.[0]) bag.push(bag.shift()); // a última da rodada não abre a seguinte
  }
  function play() { wanted = true; el.play()?.catch(() => { }); } // antes do primeiro clique o navegador recusa; o próximo clique tenta de novo
  function next() {
    if (!bag.length) shuffle();
    now = MUSICAS.find(m => m[0] === bag[0]); bag.shift();
    store.set('fila', JSON.stringify(bag));
    el.src = 'musicas/' + now[0] + '.mp3';
    $('mtitulo').textContent = now[1]; $('mautor').textContent = now[2]; $('tocando').title = `${now[1]} · ${now[2]}`;
    draw();
    if (wanted) play();
  }
  function draw() {
    const d = el.duration || 0;
    $('mbarra').firstElementChild.style.width = (d ? el.currentTime / d * 100 : 0) + '%';
    $('mtempo').textContent = d ? `${clock(el.currentTime)} / ${clock(d)}` : '';
  }
  el.addEventListener('timeupdate', draw);
  el.addEventListener('loadedmetadata', draw);
  el.addEventListener('playing', () => { fails = 0; $('tocando').hidden = false; });
  el.addEventListener('ended', next);
  // faixa que não carrega: tenta a próxima; se várias falham seguidas (sem internet), espera antes de insistir
  el.addEventListener('error', () => { fails++; $('tocando').hidden = true; setTimeout(next, fails < 3 ? 300 : 20000); });
  $('mprox').onclick = () => { $('mprox').blur(); next(); };
  $('mbarra').onclick = e => { const r = $('mbarra').getBoundingClientRect(); if (el.duration) { el.currentTime = (e.clientX - r.left) / r.width * el.duration; draw(); } };
  next(); play();
  return { start() { if (el.paused) play(); }, volume(v) { el.volume = Math.min(1, Math.max(0, v)); }, el, get now() { return now; }, next };
}
