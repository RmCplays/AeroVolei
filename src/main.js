import * as THREE from 'three';
import { Peer } from 'peerjs';
import { A, makeGame, removeBots, step, predict, sideOf, forward } from './sim.js';
import { TEAM, COLORS, DECALS, COCKPITS, DEFAULT_SKIN, cleanSkin, decalCanvas, planeMesh, disposeObject, hexCss } from './skins.js';
import { buildBall, criarArena } from './court.js';
import { criarGrafica, nivelInicial, tempo } from './grafica.js';
import { criarEfeitos } from './efeitos.js';
import { MAPS, MAP_IDS, pickMap, setMap, updateMap } from './maps.js';
import { makePlayer } from './musica.js';
import { OPCOES, NIVEIS, criarVideo } from './video.js';
import { criarControles, criarConfiguracao } from './controles.js';
import { icone, simbolo, desenho, nomeBotao } from './botoes.js';

const $ = id => document.getElementById(id);
/** só mexe na página quando o valor muda: reescrever texto igual a cada quadro obriga o navegador a refazer a tela */
const txt = (el, v) => { v = String(v); if (el.__t !== v) { el.__t = v; el.textContent = v; return true; } };
const tag = (name, cls, ...kids) => { const e = document.createElement(name); if (cls) e.className = cls; e.append(...kids); return e; };
const store = { get(k, d) { try { return localStorage.getItem('avolei.' + k) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('avolei.' + k, v); } catch { } } };

/* ---------- cena ---------- */
const cfgVideo = criarVideo(store, nivelInicial(), c => aplicarVideo(c)); // a tela das opções fica no menu
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: !!cfgVideo.atual.bordas, powerPreference: 'high-performance' });
const scene = new THREE.Scene(), gfx = criarGrafica(renderer, scene);

const mat = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o });
const glow = (color, o = {}) => new THREE.MeshBasicMaterial({ color, ...o });
function add(geo, m, x = 0, y = 0, z = 0, parent = scene) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; }
function lines(pts, color, opacity = 1) {
  const geo = new THREE.BufferGeometry().setFromPoints(pts.map(p => new THREE.Vector3(...p)));
  const l = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity }));
  scene.add(l); return l;
}
const arena = criarArena(scene), efeitos = criarEfeitos(scene);
const ballMesh = buildBall(A.BR); scene.add(ballMesh);
/* configurações de vídeo: aqui cada opção vira efeito */
let fpsMax = 0;
function aplicarVideo(c) {
  gfx.usar(c); fpsMax = c.fps;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * c.resolucao); renderer.setSize(innerWidth, innerHeight);
  efeitos.configurar(c.particulas); ballMesh.children[0].receiveShadow = c.sombras > 0;
  if (game) cenario(game.cfg.map);
}
function cenario(id) {
  const c = cfgVideo.atual, m = setMap(scene, id, c.cenario);
  if (m) { gfx.ambiente(m.luz); renderer.shadowMap.needsUpdate = true; }
  arena.ajustar({ arquibancada: (MAPS[id] ?? MAPS.espaco).arquibancada, plateia: c.plateia, leve: !c.cenario });
}
const flat = (geo, color, opacity) => { const m = add(geo, glow(color, { transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; return m; };
const shadow = flat(new THREE.CircleGeometry(A.BR, 28), 0x000000, 0.5);
const landing = flat(new THREE.RingGeometry(2.3, 3.1, 36), 0xffe14a, 0.95);
const drop = lines([[0, 0, 0], [0, 1, 0]], 0xffffff, 0.3);

let meshes = [];
const burst = (x, y, z, color, n) => { efeitos.faiscas(x, y, z, color, n); arena.toque(x, y, z); };

/* ---------- som ---------- */
const audio = { master: +store.get('vmaster', 80), sfx: +store.get('vsfx', 80), music: +store.get('vmusic', 40), engine: +store.get('vengine', 30) };
let actx, gains, engine, muted = store.get('mute', '0') === '1';
const music = makePlayer(store);
function applyVolume() {
  music.volume(muted ? 0 : audio.master / 100 * audio.music / 100);
  if (!actx) return;
  gains.master.gain.value = muted ? 0 : audio.master / 100;
  gains.sfx.gain.value = audio.sfx / 100;
}
applyVolume();
function initAudio() {
  music.start();
  if (actx) { actx.resume(); return; }
  try { actx = new AudioContext(); } catch { return; }
  gains = { master: actx.createGain(), sfx: actx.createGain(), engine: actx.createGain() };
  gains.master.connect(actx.destination);
  for (const k of ['sfx', 'engine']) gains[k].connect(gains.master);
  const o = actx.createOscillator(), f = actx.createBiquadFilter();
  o.type = 'sawtooth'; o.frequency.value = 60; f.type = 'lowpass'; f.frequency.value = 300;
  o.connect(f).connect(gains.engine); o.start(); engine = o;
  gains.engine.gain.value = 0;
  applyVolume();
}
function note(freq, at, dur, type, vol, out, slide = 0) {
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, at);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), at + dur);
  g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.001, at + dur);
  o.connect(g).connect(out); o.start(at); o.stop(at + dur);
}
function beep(freq, dur, type = 'sine', vol = 0.15, slide = 0) { if (actx) note(freq, actx.currentTime, dur, type, vol, gains.sfx, slide); }
function fx(e) {
  if (rec && mode !== 'replay' && mode !== 'menu') rec.events.push([rec.frames.length, EVENTS.indexOf(e.e), r1(e.x || 0), r1(e.y || 0), r1(e.z || 0), e.team ? 1 : 0]);
  if (e.e === 'hit') { beep(420, 0.12, 'triangle', 0.25, -200); burst(e.x, e.y, e.z, TEAM[e.team], 8); }
  if (e.e === 'smash') { beep(220, 0.3, 'sawtooth', 0.2, -160); burst(e.x, e.y, e.z, 0xffffff, 22); }
  if (e.e === 'point') { beep(520, 0.5, 'square', 0.12, 500); burst(e.x, e.y, e.z, TEAM[e.team], 60); arena.festejar(); }
  if (e.e === 'go') beep(880, 0.2, 'square', 0.1);
  if (mode !== 'replay' && mode !== 'menu') tremer(e);
}

/* ---------- controles ---------- */
const ACTIONS = [['up', 'Subir'], ['down', 'Descer'], ['left', 'Virar à esquerda'], ['right', 'Virar à direita'], ['boost', 'Turbo'], ['brake', 'Freio'], ['dash', 'Golpe'], ['cam', 'Trocar câmera'], ['placar', 'Ver placar (segurar)']];
const DEFAULTS = [
  { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', boost: 'Space', brake: 'ShiftLeft', dash: 'KeyE', cam: 'KeyV', placar: 'Tab' },
  { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', boost: 'Enter', brake: 'ShiftRight', dash: 'Period', cam: 'Slash' }
];
function loadBinds() {
  const b = DEFAULTS.map(d => ({ ...d }));
  try { const s = JSON.parse(store.get('binds', '')); s.forEach((o, i) => ACTIONS.forEach(([a]) => { if (typeof o?.[a] === 'string') b[i][a] = o[a]; })); } catch { }
  // teclas salvas antes de existir o placar podem já usar o Tab
  const usadas = b.flatMap(o => ACTIONS.filter(([a]) => a !== 'placar').map(([a]) => o[a]));
  if (usadas.includes(b[0].placar)) b[0].placar = ['Tab', 'KeyT', 'KeyP', 'KeyO', 'KeyI', 'KeyU', 'KeyY', 'KeyR', 'KeyQ', 'KeyZ', 'KeyX', 'KeyC', 'KeyB', 'KeyN', 'KeyF', 'KeyG', 'KeyH'].find(k => !usadas.includes(k));
  return b;
}
let binds = loadBinds(), capture = null, bindPlayer = 0;
const saveBinds = () => store.set('binds', JSON.stringify(binds));
const NAMES = { Space: 'Espaço', ShiftLeft: 'Shift esq.', ShiftRight: 'Shift dir.', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Enter: 'Enter', Period: '.', Comma: ',', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Tab: 'Tab', CapsLock: 'Caps', Backspace: 'Apagar', Mouse0: 'Clique esq.', Mouse1: 'Botão do meio', Mouse2: 'Clique dir.' };
const keyName = c => NAMES[c] || c.replace(/^Key|^Digit/, '').replace('Numpad', 'Num ');
const keys = new Set(), pressed = new Set(), camOn = [store.get('cam', '1') === '1', true];
let invert = store.get('inv', '0') === '1';
/** partida local parada: na pausa e nas opções abertas por ela */
const parada = () => mode === 'local' && (!$('pause').hidden || optionsFromPause);
const playing = () => (mode === 'local' || mode === 'host' || mode === 'client') && $('pause').hidden && $('menu').hidden && $('end').hidden;
function setBind(code) {
  const [p, a] = capture; capture = null;
  if (code !== 'Escape') {
    const old = binds[p][a];
    // tecla já usada: as duas ações trocam de lugar
    binds.forEach(b => ACTIONS.forEach(([x]) => { if (b[x] === code) b[x] = old; }));
    binds[p][a] = code; saveBinds();
  }
  drawBinds();
}

/* controles de qualquer marca: src/controles.js traduz, src/botoes.js desenha */
const pads = criarControles(store), PAD_PADRAO = { boost: [0, 7], brake: [1, 6], dash: [2, 5], cam: [3, 4] };
function loadPadBinds() {
  const b = structuredClone(PAD_PADRAO);
  try {
    const s = JSON.parse(store.get('padbinds', '')), todos = Object.keys(b).flatMap(a => [0, 1].map(k => s[a][k]));
    if (todos.every(n => Number.isInteger(n) && n >= 0 && n < 12 && n !== 9) && new Set(todos).size === 8) for (const a in b) b[a] = [s[a][0], s[a][1]];
  } catch { }
  return b;
}
let padBinds = loadPadBinds(), padCap = null, configura = null, soltarPad = false, padEspera = 0;
let glifos = store.get('glifos', 'auto'), vibra = store.get('vibra', '1') === '1', usandoPad = false; // usandoPad: a última coisa mexida foi um controle
const usaPad = [false, false]; // por jogador
pads.zona = Math.min(40, Math.max(5, +store.get('zona', 15) || 15)) / 100; pads.inverterDono = store.get('paddono', '0') === '1';
const familia = p => glifos !== 'auto' ? glifos : p?.familia || 'xbox';
const padDe = i => usaPad[i] ? pads.jogador(i, mine.length < 2) : null;
function trocouAparelho(pad) {
  if (usandoPad === pad) return;
  usandoPad = pad; drawDicas();
  if (!$('tutorial').hidden) slide(0);
}
/** teclado ou mouse voltou a ser usado pelo jogador 1 */
function largouPad(code) {
  trocouAparelho(false);
  if (usaPad[0] && (!code || mine.length < 2 || Object.values(binds[0]).includes(code))) { usaPad[0] = false; if (mine.length && game) resetAim(); }
}
const temBotao = (p, acao) => padBinds[acao].some(n => p.b[n]);
function lerPad(idx, solo, i) {
  const p = pads.jogador(idx, solo), antes = padPrev[idx]; if (!p) return;
  const [x, y] = pads.andar(p), dash = temBotao(p, 'dash'), cam = temBotao(p, 'cam'), boost = temBotao(p, 'boost'), brake = temBotao(p, 'brake');
  if (x || y || dash || cam || boost || brake) { usaPad[idx] = true; if (!usandoPad && idx === 0) trocouAparelho(true); }
  i.turn = i.turn || x; i.climb = i.climb || -y; i.boost = i.boost || boost; i.brake = i.brake || brake;
  if (dash && !antes.dash) i.dash = true;
  if (cam && !antes.cam && playing()) toggleCam(idx);
  antes.dash = dash; antes.cam = cam;
}
/** vibra só o controle de quem bateu; no ponto, o de todos */
function tremer(e) {
  if (!vibra) return;
  mine.forEach((id, i) => {
    const p = game.planes[id], pad = padDe(i); if (!pad || !p) return;
    if (e.e === 'point') pads.vibrar(pad, 0.55, 260);
    else if ((e.e === 'hit' || e.e === 'smash') && p.team === e.team && Math.hypot(p.x - e.x, p.y - e.y, p.z - e.z) < 6) pads.vibrar(pad, e.e === 'smash' ? 0.9 : 0.4, e.e === 'smash' ? 190 : 90);
  });
}
let avisoFim = 0;
function aviso(texto) { $('aviso').textContent = texto; $('aviso').classList.add('on'); clearTimeout(avisoFim); avisoFim = setTimeout(() => $('aviso').classList.remove('on'), 4200); }
pads.aoMudar = (o, p) => {
  if (o === 'entrou') aviso(`${p.nome} conectado` + (p.origem === 'palpite' ? '. Se algum botão vier trocado: Opções, Controle, Configurar' : ''));
  else {
    aviso(`${p.nome} desconectado`); padCap = null; configura = null;
    const era = mine.length < 2 ? usaPad[0] && !pads.atual : [0, 1].some(i => usaPad[i] && !pads.jogador(i, false));
    if (!pads.lista.length) { usaPad.fill(false); trocouAparelho(false); }
    if (era && playing() && game.state !== 'over') { $('pause').hidden = false; keys.clear(); freeLock(); }
  }
  if (!$('op-controle').hidden) drawPad();
};
function onKey(code) {
  pressed.add(code); keys.add(code);
  binds.forEach((b, i) => { if (b.cam === code) toggleCam(i); });
}
function toggleCam(i) {
  camOn[i] = !camOn[i];
  if (i === 0) { store.set('cam', camOn[0] ? '1' : '0'); $('camsel').value = camOn[0] ? '1' : '0'; }
}
addEventListener('keydown', e => {
  if (padCap || configura) { e.preventDefault(); e.stopPropagation(); if (e.code === 'Escape') { padCap = configura = null; drawPad(); } return; }
  largouPad(e.code);
  if (capture) {
    e.preventDefault(); e.stopPropagation();
    if (!/^(Control|Alt|Meta|OS|F\d)/.test(e.code) && e.code !== 'KeyM') setBind(e.code);
    return;
  }
  if (e.target.tagName === 'INPUT' && e.target.type === 'text') return;
  if (mode === 'replay' && e.code === 'Space') { e.preventDefault(); if (!e.repeat) toggleReplay(); return; }
  if (e.code === 'Escape') { escape(); return; }
  if (e.code === 'KeyM' && !e.repeat) { muted = !muted; store.set('mute', muted ? '1' : '0'); applyVolume(); $('mute').checked = muted; }
  if (!$('tutorial').hidden && !$('menu').hidden && /^Arrow(Left|Right)$/.test(e.code)) slide(e.code === 'ArrowRight' ? 1 : -1);
  if (!playing()) return;
  e.preventDefault();
  if (!e.repeat) onKey(e.code); else keys.add(e.code);
}, true);
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
addEventListener('mousedown', e => {
  largouPad();
  if (capture) { e.preventDefault(); e.stopPropagation(); setBind('Mouse' + e.button); return; }
  if (e.target !== $('c') || !playing()) return;
  if (e.button === 1) e.preventDefault();
  if (!locked() && game.state !== 'over') { lockMouse(); return; } // o primeiro clique só prende o mouse
  if (mouseMode() && e.button === 1 && !Object.values(binds[0]).includes('Mouse1')) toggleCam(0);
  onKey('Mouse' + e.button);
}, true);
addEventListener('mouseup', e => keys.delete('Mouse' + e.button));
addEventListener('contextmenu', e => e.preventDefault());
const down = (...c) => c.some(k => keys.has(k));
const padPrev = [{}, {}];
function readInput(idx, solo) {
  const b = binds[idx], mineKeys = Object.values(b);
  // jogando sozinho, as teclas de direção do jogador 2 também servem, se estiverem livres
  const held = a => down(b[a]) || (solo && /up|down|left|right/.test(a) && !mineKeys.includes(binds[1][a]) && down(binds[1][a]));
  const i = {
    turn: (held('right') ? 1 : 0) - (held('left') ? 1 : 0),
    climb: (held('up') ? 1 : 0) - (held('down') ? 1 : 0),
    boost: down(b.boost), brake: down(b.brake), dash: pressed.has(b.dash)
  };
  lerPad(idx, solo, i);
  if (invert) i.climb = -i.climb;
  if (idx === 0 && mouseMode() && game && playing()) {
    const m = mouseSteer();
    i.turn = i.turn || m.turn; i.climb = i.climb || m.climb; // teclado e controle continuam valendo por cima
    i.boost = i.boost || down('Mouse2'); i.dash = i.dash || pressed.has('Mouse0');
  }
  return i;
}

/* ---------- mouse: move só a mira; a câmera fica na bola ou atrás do avião, nunca gira com o mouse ----------
   Durante a partida o cursor fica preso e invisível (em qualquer modo de controle). */
let ctrl = store.get('ctrl', 'keys'), sens = +store.get('sens', 100), unlockedAt = 0, lockedAt = 0;
const aim = { yaw: 0, pitch: 0 };
const mouseMode = () => ctrl === 'mouse' && !usaPad[0]; // com o controle na mão, a mira do mouse sai de cena
const locked = () => document.pointerLockElement === $('c');
function lockMouse() {
  if (locked()) return;
  try { $('c').requestPointerLock()?.catch?.(() => { }); } catch { } // sem gesto do jogador o navegador recusa: aí é só clicar
}
function freeLock() { if (document.pointerLockElement) document.exitPointerLock(); }
function resetAim() { const p = game.planes[mine[0]]; if (p) { aim.yaw = p.yaw; aim.pitch = 0; } }
document.addEventListener('pointerlockchange', () => {
  if (locked()) lockedAt = performance.now();
  // com o mouse preso, o Esc só solta o mouse: abre o menu de pausa junto
  if (!locked() && playing() && game.state !== 'over') { unlockedAt = performance.now(); $('pause').hidden = false; keys.clear(); }
});
addEventListener('mousemove', e => {
  if (usandoPad && Math.hypot(e.movementX, e.movementY) > 6 && performance.now() - lockedAt > 150) largouPad();
  // ao prender o mouse o navegador às vezes manda um salto falso: ignora os primeiros instantes
  if (!locked() || !playing() || !mouseMode() || performance.now() - lockedAt < 150) return;
  const s = sens / 100 * 0.004;
  aim.yaw -= e.movementX * s;
  aim.pitch = Math.max(-1.15, Math.min(1.15, aim.pitch - e.movementY * s * (invert ? -1 : 1)));
});
const clamp1 = v => Math.max(-1, Math.min(1, v));
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
/** transforma a direção apontada em comandos de curva e subida */
function mouseSteer() {
  const p = game.planes[mine[0]], side = sideOf(p.team), m = A.PR + 0.6;
  // perto de uma parede o avião quica: a mira quica junto, senão ele ficaria raspando nela
  if ((p.x > A.HW - m && Math.sin(aim.yaw) > 0) || (p.x < -A.HW + m && Math.sin(aim.yaw) < 0)) aim.yaw = -aim.yaw;
  const zmin = side > 0 ? -A.HL + m : m + 0.3, zmax = side > 0 ? -m - 0.3 : A.HL - m;
  if ((p.z > zmax && Math.cos(aim.yaw) > 0) || (p.z < zmin && Math.cos(aim.yaw) < 0)) aim.yaw = Math.PI - aim.yaw;
  if ((p.y < m && aim.pitch < 0) || (p.y > A.H - m && aim.pitch > 0)) aim.pitch = 0;
  let err = wrapA(aim.yaw - p.yaw);
  if (Math.abs(err) > 2.2) { err = Math.sign(err) * 2.2; aim.yaw = p.yaw + err; } // a mira não dispara na frente do avião
  // online, quem não é o anfitrião tem atraso: resposta mais suave para não ziguezaguear
  return { turn: clamp1(-err * (mode === 'client' ? 3 : 7)), climb: clamp1(aim.pitch / 1.15) };
}
const marker = new THREE.Vector3();
function drawAim() {
  const inGame = playing() && game.state !== 'over';
  document.body.classList.toggle('playing', inGame);
  const on = inGame && mouseMode();
  if ($('aim').hidden === on) $('aim').hidden = $('nose').hidden = !on;
  if (!on) return;
  const cam = cams[0], w = innerWidth / cams.length, p = game.planes[mine[0]], pos = meshes[mine[0]].g.position;
  const put = (el, dir) => {
    const f = forward(dir);
    marker.set(pos.x + f.x * 24, pos.y + f.y * 24, pos.z + f.z * 24).applyMatrix4(cam.matrixWorldInverse);
    const behind = marker.z > -1;
    marker.applyMatrix4(cam.projectionMatrix);
    let x = marker.x, y = marker.y;
    if (behind) { const k = 1 / Math.max(Math.abs(x), Math.abs(y), 1e-3); x = -x * k; y = -y * k; } // fora da vista: fica na borda
    x = Math.max(-0.94, Math.min(0.94, x)); y = Math.max(-0.9, Math.min(0.9, y));
    el.style.left = (x + 1) / 2 * w + 'px'; el.style.top = (1 - y) / 2 * innerHeight + 'px';
  };
  put($('aim'), aim); put($('nose'), p);
}
addEventListener('beforeunload', e => { if ((mode === 'local' || mode === 'host' || mode === 'client') && game.state !== 'over') { e.preventDefault(); e.returnValue = ''; } });

/* ---------- nomes sobre os aviões (tamanho fixo na tela) ---------- */
let labels = [];
function makeLabel(p) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 48;
  const c = cv.getContext('2d'), text = p.name || 'Bot';
  c.font = '600 32px "Barlow Condensed",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  const w = Math.min(236, c.measureText(text).width + 34), x = 128 - w / 2;
  // placa inclinada com uma barra na cor do time, igual ao placar
  const plate = (a, b, color) => { c.fillStyle = color; c.beginPath(); c.moveTo(a + 7, 5); c.lineTo(b + 7, 5); c.lineTo(b, 43); c.lineTo(a, 43); c.fill(); };
  plate(x - 4, x + w, '#0a0f18c8'); plate(x - 4, x + 3, p.team ? '#dc7a34' : '#3d84c9');
  c.fillStyle = '#f3efe4'; c.fillText(text, 131, 26, 216);
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, sizeAttenuation: false, fog: false, opacity: p.name ? 1 : 0.8 }));
  sp.scale.set(0.165, 0.031, 1); sp.renderOrder = 10; sp.layers.set(1); scene.add(sp);
  return sp;
}

/* ---------- partida ---------- */
const skins = [null, null]; // vale mesmo se o navegador não guardar dados
let mode = 'menu', game = null, mine = [], cams = [], netInputs = {}, shown = null;
function opts(k) { return { map: pickMap($(k + 'map').value), size: +$(k + 'size').value, target: +$(k + 'target').value, diff: +$(k + 'diff').value, touchRule: $(k + 'rule').checked }; }
function mySkin(i) {
  if (!skins[i]) { let saved = null; try { saved = JSON.parse(store.get('skin' + i, '')); } catch { } skins[i] = cleanSkin(saved ?? { paint: +store.get('color' + i, 0) }); }
  return skins[i];
}
function resize() {
  if (!innerWidth || !innerHeight) return; // janela minimizada
  const nitidez = Math.min(devicePixelRatio, 2) * cfgVideo.atual.resolucao; // muda com o zoom do navegador ou ao trocar de monitor
  if (renderer.getPixelRatio() !== nitidez) renderer.setPixelRatio(nitidez);
  renderer.setSize(innerWidth, innerHeight);
  cams.forEach(c => { c.aspect = innerWidth / innerHeight / cams.length; c.updateProjectionMatrix(); });
}
addEventListener('resize', resize);
function setup(g, myIds) {
  meshes.forEach(m => { scene.remove(m.g); disposeObject(m.g); });
  game = g; mine = myIds; shown = g;
  meshes = g.planes.map(p => { const m = planeMesh(p.team, myIds.includes(p.id), p.skin); scene.add(m.g); return m; });
  labels.forEach(l => { scene.remove(l); l.material.map.dispose(); l.material.dispose(); });
  labels = myIds.length || mode === 'replay' ? g.planes.map(makeLabel) : [];
  cenario(g.cfg.map); efeitos.limpar();
  cams = (myIds.length ? myIds : [null]).map(() => new THREE.PerspectiveCamera(68, 1, 0.5, 900));
  cams.forEach((c, i) => { const p = g.planes[myIds[i] ?? 0]; c.position.set(p.x, 14, p.z - sideOf(p.team) * 14); });
  $('p2name').hidden = $('boost2').hidden = myIds.length < 2; $('boost1').classList.toggle('esq', myIds.length > 1);
  if (myIds.length || mode === 'replay') wipe();
  keys.clear(); pressed.clear();
  resize();
  $('end').hidden = true; endShown = false; overAt = 0;
  if (myIds.length) { resetAim(); lockMouse(); startRec(g); }
}
function show(id) { optionsFromPause = false; for (const s of ['menu', 'lobby']) $(s).hidden = s !== id; $('pause').hidden = true; $('hud').hidden = id !== null; capture = null; }
/** cortina que abre ao entrar na partida; esconde a montagem do mapa */
function wipe() { const c = $('cortina'); c.classList.remove('vai'); c.getBoundingClientRect(); c.classList.add('vai'); }
let lastTwo = false;
function startLocal(two) {
  lastTwo = two;
  const o = opts('b'), bots = o.diff >= 0;
  const g = makeGame({ ...o, diff: Math.max(0, o.diff) });
  Object.assign(g.planes[0], { human: 'p1', name: myName(), skin: mySkin(0) });
  const ids = [0];
  if (two) { // coop: mesmo time se houver vaga; senão, um contra o outro
    const id = $('vs2').value === 'coop' && o.size > 1 ? 1 : o.size;
    Object.assign(g.planes[id], { human: 'p2', name: 'Jogador 2', skin: mySkin(1) }); ids.push(id);
  }
  const me = ids.map(i => g.planes[i]);
  if (!bots) removeBots(g);
  mode = 'local'; show(null); setup(g, me.map(p => p.id));
}
const myName = () => $('name').value.trim() || 'Piloto';

/* ---------- classificação (guardada neste navegador; só conta partidas da fila) ---------- */
const rank = { mmr: +store.get('mmr', 1000), w: +store.get('w', 0), l: +store.get('l', 0) };
const TIERS = [[0, 'Bronze', '#c98b5a'], [900, 'Prata', '#c9d3e0'], [1100, 'Ouro', '#ffd24a'], [1300, 'Platina', '#6fe3d0'], [1500, 'Diamante', '#6fb0ff'], [1700, 'Campeão', '#d08bff']];
const tier = () => TIERS.filter(t => rank.mmr >= t[0]).pop();
function record(win) {
  const delta = win ? 25 : -20;
  rank.mmr = Math.max(0, rank.mmr + delta); rank[win ? 'w' : 'l']++;
  for (const k of ['mmr', 'w', 'l']) store.set(k, rank[k]);
  drawProfile();
  return delta;
}
function drawProfile() {
  const [, name, color] = tier();
  $('tier').textContent = name; $('tier').style.color = color;
  $('rankinfo').textContent = `${rank.mmr} pts · ${rank.w} V · ${rank.l} D`;
  $('rankinfo').title = `${rank.w} vitórias e ${rank.l} derrotas na fila online`;
  $('rankbar').style.transform = `scaleX(${rankStep()})`;
  $('emblema').innerHTML = emblem(TIERS.indexOf(tier()), color);
}
/** quanto falta para a próxima divisão, de 0 a 1 */
function rankStep() {
  const i = TIERS.indexOf(tier()), next = TIERS[i + 1];
  return next ? (rank.mmr - TIERS[i][0]) / (next[0] - TIERS[i][0]) : 1;
}
/** brevê da divisão: escudo com asas, que ganham penas a cada divisão */
function emblem(level, color) {
  let wings = '';
  for (let k = 0; k <= Math.min(level, 4); k++) {
    const y = 36 + k * 8, x = 1 + k * 5;
    wings += `<path d="M34 ${y + 4}L${x} ${y - 7}L${x + 5} ${y + 1}L34 ${y + 10}Z"/>`;
  }
  return `<g fill="${color}">${wings}<g transform="matrix(-1 0 0 1 100 0)">${wings}</g></g><path d="M50 14L70 24V52Q70 72 50 84Q30 72 30 52V24Z" fill="#0a0f18" stroke="${color}" stroke-width="5" stroke-linejoin="round"/><path d="M50 27L55 44H62V50L55 52V60L59 65H41L45 60V52L38 50V44H45Z" fill="${color}"/>${level > 4 ? `<path d="M50 0l3 7 7 .6-5.4 4.8 1.7 7L50 15.6l-6.300 3.800 1.700-7L40 7.600 47 7z" fill="${color}"/>` : ''}`;
}

/* ---------- placar dos jogadores: aparece enquanto o Tab (ou Select, no controle) está apertado ---------- */
/** quanto cada um rendeu na partida: ordena o placar e escolhe o MVP */
const valor = p => p.st[2] * 100 + p.st[1] * 30 + p.st[0] * 10;
const padPlacar = () => !Object.values(padBinds).flat().includes(8); // se o jogador deu outro uso ao Select, vale o dele
let placarKey = '';
function placar(g) {
  const on = playing() && (keys.has(binds[0].placar) || (padPlacar() && pads.lista.some(p => p.b[8])));
  if ($('placar').hidden === on) { $('placar').hidden = !on; $('hud').classList.toggle('vendo', on); }
  if (!on) return;
  const key = JSON.stringify([g.cfg.map, g.cfg.target, g.score, mine, g.planes.map(p => [p.name, p.human, p.st])]);
  if (key === placarKey) return;
  placarKey = key;
  const linha = (cls, ...cels) => tag('div', 'linha ' + cls, ...cels.map(c => tag('span', '', c)));
  const alvo = g.cfg.target > 50 ? 'treino livre' : `até ${g.cfg.target} pontos`;
  $('placar').replaceChildren(linha('titulo', `${MAPS[g.cfg.map]?.name ?? ''} · ${alvo}`, 'Pontos', 'Cortadas', 'Toques'), ...[0, 1].flatMap(t => {
    const time = g.planes.filter(p => p.team === t).sort((a, b) => valor(b) - valor(a));
    return time.length ? [tag('div', 'time t' + t, tag('div', 'total', tag('em', '', t ? 'Laranja' : 'Azul'), tag('b', '', String(g.score[t]))),
      tag('div', 'pilotos', ...time.map(p => linha((mine.includes(p.id) ? 'me' : '') + (p.human ? '' : ' bot'), p.name || 'Bot', ...[2, 1, 0].map(k => String(p.st[k]))))))] : [];
  }));
}

/* ---------- fim de partida ---------- */
function showEnd(g) {
  soltarPad = true; padEspera = performance.now() + 700; // quem ainda segura o turbo não escolhe nada sem querer
  endShown = true;
  if (optionsFromPause) { optionsFromPause = false; capture = padCap = configura = null; $('menu').hidden = true; } // online a partida acaba mesmo com a pausa aberta
  $('pause').hidden = true;
  const two = mine.length > 1, myTeam = g.planes[mine[0]].team, win = two ? true : g.winner === myTeam;
  const el = $('end'); el.hidden = false;
  el.className = 'screen ' + (two ? 'win' : win ? 'win' : 'loss');
  $('endtitle').textContent = two ? `${g.winner ? 'LARANJA' : 'AZUL'} VENCEU!` : win ? 'VITÓRIA!' : 'DERROTA';
  [0, 1].forEach(t => { $('es' + t).textContent = g.score[t]; $('es' + t).classList.toggle('perdeu', g.winner !== t); });
  const mvp = g.planes.reduce((a, p) => valor(p) > valor(a) ? p : a);
  const rows = $('endrows'); rows.textContent = '';
  for (const p of [...g.planes].sort((a, b) => (b.team === g.winner) - (a.team === g.winner) || valor(b) - valor(a))) {
    const tr = document.createElement('tr'); tr.className = 't' + p.team + (mine.includes(p.id) ? ' me' : '');
    for (const text of [p.name || 'Bot', p.st[2], p.st[1], p.st[0]]) tr.append(tag('td', '', String(text)));
    if (p === mvp && valor(p)) tr.firstChild.append(tag('span', 'mvp', 'MVP'));
    rows.append(tr);
  }
  $('endrank').textContent = ''; $('endbar').hidden = !g.cfg.mm;
  if (g.cfg.mm) {
    const bar = $('endbar').firstElementChild; bar.style.transform = `scaleX(${rankStep()})`; bar.getBoundingClientRect();
    const d = record(win); bar.style.transform = `scaleX(${rankStep()})`;
    $('endrank').textContent = `${d > 0 ? '+' : ''}${d} pts · ${tier()[1]} (${rank.mmr})`;
  }
  $('again').hidden = mode === 'client' && !g.cfg.mm;
  $('again').textContent = g.cfg.mm ? 'Procurar nova partida' : mode === 'local' ? 'Jogar de novo' : 'Revanche';
  $('endwait').textContent = mode === 'client' && !g.cfg.mm ? 'O anfitrião pode pedir revanche.' : g.wo || '';
  const confetti = $('confetti'); confetti.textContent = '';
  if (win) for (let i = 0; i < 60; i++) {
    const c = document.createElement('i');
    c.style.cssText = `left:${Math.random() * 100}%;background:${['#f2c14b', '#f3efe4', g.winner ? '#dc7a34' : '#3d84c9'][i % 3]};animation-delay:${Math.random() * 2}s;animation-duration:${2.5 + Math.random() * 2}s`;
    confetti.append(c);
  }
  if (usandoPad) { byKeys = true; focusFirst(); }
  [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(win ? f : 440 - i * 60, 0.3, 'triangle', 0.2), i * 140));
}
function again() {
  if (!endShown) return;
  const size = game.cfg.mm;
  if (size) { leave(); findMatch(size); }
  else if (mode === 'local') startLocal(lastTwo);
  else if (mode === 'host') { mode = 'lobby'; startOnline(); }
}

/* ---------- replay: grava posições 20 vezes por segundo; o arquivo abre no próprio jogo ---------- */
const RATE = 20, HEAD = 8, STATES = ['countdown', 'play', 'point', 'over'], EVENTS = ['hit', 'smash', 'point', 'go'];
let rec = null, rp = null, video = null;
const r1 = v => Math.round(v * 100) / 100;
function startRec(g) {
  rec = { app: 'aerovolei', v: 1, date: new Date().toISOString(), map: g.cfg.map, frames: [], events: [], acc: 1 / RATE, tail: 0,
    players: g.planes.map(p => ({ name: p.name || '', team: p.team, skin: p.skin || null })) };
}
function recTick(dt) {
  if (!rec || !(mode === 'local' || mode === 'host' || mode === 'client') || parada()) return;
  rec.acc += dt;
  while (rec.acc >= 1 / RATE) {
    rec.acc -= 1 / RATE;
    if (game.state === 'over' && ++rec.tail > RATE * 2) return;
    if (rec.frames.length >= RATE * 60 * 45) return;
    const b = game.ball, f = [b.x, b.y, b.z, game.score[0], game.score[1], STATES.indexOf(game.state), game.timer, game.serveTo].map(r1);
    for (const p of game.planes) f.push(r1(p.x), r1(p.y), r1(p.z), r1(p.yaw), r1(p.pitch), r1(p.roll), p.boosting ? 1 : 0);
    rec.frames.push(f);
  }
}
function download(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
const replayName = data => 'aero-volei-' + String(data.date).slice(0, 16).replace(/[^0-9]+/g, '-');
function saveReplay(data = rec) {
  if (!data?.frames.length) return;
  const { acc: _a, tail: _t, ...out } = data;
  download(new Blob([JSON.stringify(out)], { type: 'application/json' }), replayName(data) + '.aeroreplay');
}
/** o arquivo pode vir de outra pessoa: confere tudo antes de usar */
function parseReplay(text) {
  const d = JSON.parse(text);
  if (d?.app !== 'aerovolei' || d.v !== 1) throw 0;
  const n = d.players?.length;
  if (!(n >= 1 && n <= 6) || !Array.isArray(d.frames) || !d.frames.length || d.frames.length > 100000) throw 0;
  if (!d.frames.every(f => Array.isArray(f) && f.length === HEAD + 7 * n && f.every(Number.isFinite))) throw 0;
  return {
    app: 'aerovolei', v: 1, date: String(d.date).slice(0, 30), map: MAP_IDS.includes(d.map) ? d.map : MAP_IDS[0], frames: d.frames,
    events: (Array.isArray(d.events) ? d.events : []).filter(e => Array.isArray(e) && EVENTS[e[1]] && [e[0], e[2], e[3], e[4]].every(Number.isFinite) && (e[5] === 0 || e[5] === 1)),
    players: d.players.map(p => ({ name: String(p?.name ?? '').slice(0, 14), team: p?.team ? 1 : 0, skin: p?.skin ? cleanSkin(p.skin) : null }))
  };
}
function startReplay(data) {
  if (!data?.frames.length || P?.menu) return;
  leave();
  const planes = data.players.map((p, i) => ({ id: i, team: p.team, name: p.name, skin: p.skin || undefined, st: [0, 0, 0], x: 0, y: 6, z: 0, yaw: 0, pitch: 0, roll: 0, vx: 0, vy: 0, vz: 0, boost: 0, boosting: 0 }));
  const g = { cfg: { map: data.map, size: 3, touchRule: false, target: 99 }, planes, ball: { x: 0, y: 20, z: 0, vx: 0, vy: 0, vz: 0 }, score: [0, 0], state: 'countdown', timer: 3, serveTo: 0, touches: 0, side: 0, winner: -1, events: [], msg: '' };
  mode = 'replay'; show(null);
  rp = { data, t: 0, playing: true, speed: 1, view: -1, last: -1 };
  applyReplay(0); setup(g, []);
  $('replaybar').hidden = false; $('rseek').max = data.frames.length - 1;
  $('rspeed').value = '1';
  $('rview').textContent = '';
  $('rview').add(new Option('Visão geral', -1));
  planes.forEach((p, i) => $('rview').add(new Option('Seguir ' + (p.name || 'Bot ' + (i + 1)), i)));
}
function applyReplay(dt) {
  if (!rp) return;
  const fr = rp.data.frames, end = fr.length - 1;
  if (rp.playing) rp.t = Math.min(end / RATE, rp.t + dt * rp.speed);
  const i = Math.min(end, Math.floor(rp.t * RATE)), k = Math.min(1, rp.t * RATE - i), a = fr[i], b = fr[Math.min(end, i + 1)];
  const lerp = j => a[j] + (b[j] - a[j]) * k;
  const g = mode === 'replay' && game?.planes.length === rp.data.players.length ? game : null;
  if (!g) return;
  const jump = Math.hypot(b[0] - a[0], b[2] - a[2]) > 6; // bola reposicionada: não interpola
  g.ball.x = jump ? a[0] : lerp(0); g.ball.y = jump ? a[1] : lerp(1); g.ball.z = jump ? a[2] : lerp(2);
  g.ball.vx = jump ? 0 : (b[0] - a[0]) * RATE; g.ball.vy = jump ? 0 : (b[1] - a[1]) * RATE; g.ball.vz = jump ? 0 : (b[2] - a[2]) * RATE;
  g.score = [a[3], a[4]]; g.state = STATES[a[5]] || 'play'; g.timer = a[6]; g.serveTo = a[7];
  g.winner = a[3] > a[4] ? 0 : 1;
  if (g.state === 'point') { let j = i; while (j > 0 && fr[j][3] === a[3] && fr[j][4] === a[4]) j--; g.ponto = a[4] > fr[j][4] ? 1 : 0; } // quem marcou: compara com o placar de antes
  g.planes.forEach((p, n) => {
    const o = HEAD + n * 7, far = Math.hypot(b[o] - a[o], b[o + 2] - a[o + 2]) > 6;
    p.x = far ? a[o] : lerp(o); p.y = far ? a[o + 1] : lerp(o + 1); p.z = far ? a[o + 2] : lerp(o + 2);
    p.yaw = a[o + 3] + wrapA(b[o + 3] - a[o + 3]) * k; p.pitch = lerp(o + 4); p.roll = lerp(o + 5); p.boosting = a[o + 6];
  });
  if (rp.playing && i > rp.last && i - rp.last < 12) for (const e of rp.data.events) if (e[0] > rp.last && e[0] <= i) fx({ e: EVENTS[e[1]], x: e[2], y: e[3], z: e[4], team: e[5] });
  rp.last = i;
  if (i >= end && rp.playing) { rp.playing = false; video?.rec.stop(); }
}
function replayBar() {
  const n = rp.data.frames.length, clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  $('rplay').classList.toggle('parado', !rp.playing);
  if (document.activeElement !== $('rseek')) { $('rseek').value = Math.floor(rp.t * RATE); fillRange($('rseek')); }
  if (!rp.warn) txt($('rtime'), `${clock(rp.t)} / ${clock(n / RATE)}`);
  txt($('rvideo'), video ? 'Parar e salvar vídeo' : 'Baixar vídeo');
}
function toggleReplay() {
  if (!rp) return;
  if (!rp.playing && rp.t >= (rp.data.frames.length - 1) / RATE) { rp.t = 0; rp.last = -1; }
  rp.playing = !rp.playing;
}
function startVideo() {
  if (video) { video.rec.stop(); return; }
  const type = ['video/webm;codecs=vp9', 'video/webm', 'video/mp4'].find(t => window.MediaRecorder?.isTypeSupported(t));
  const cv = document.createElement('canvas');
  if (!type || !cv.captureStream) { rp.warn = true; txt($('rtime'), 'Este navegador não grava vídeo'); return; }
  const src = $('c'), k = Math.min(1, 1280 / src.width);
  cv.width = Math.round(src.width * k / 2) * 2; cv.height = Math.round(src.height * k / 2) * 2;
  const media = new MediaRecorder(cv.captureStream(30), { mimeType: type, videoBitsPerSecond: 6e6 }), chunks = [], data = rp.data;
  video = { rec: media, cv, ctx: cv.getContext('2d') };
  media.ondataavailable = e => chunks.push(e.data);
  media.onstop = () => { video = null; download(new Blob(chunks, { type }), replayName(data) + (type.includes('mp4') ? '.mp4' : '.webm')); };
  rp.t = 0; rp.last = -1; rp.speed = 1; rp.playing = true; $('rspeed').value = '1';
  media.start(1000);
}
function videoFrame(g) {
  const { ctx, cv } = video;
  ctx.drawImage($('c'), 0, 0, cv.width, cv.height);
  const u = cv.width / 1280;
  ctx.font = `italic 800 ${40 * u}px "Barlow Condensed",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  [0, 1].forEach(t => {
    const x = cv.width / 2 + (t ? 3 : -75) * u;
    ctx.fillStyle = t ? '#dc7a34' : '#3d84c9'; ctx.beginPath(); ctx.moveTo(x + 8 * u, 12 * u); ctx.lineTo(x + 80 * u, 12 * u); ctx.lineTo(x + 72 * u, 58 * u); ctx.lineTo(x, 58 * u); ctx.fill();
    ctx.fillStyle = '#f3efe4'; ctx.fillText(g.score[t], x + 40 * u, 37 * u);
  });
}

/* ---------- rede (anfitrião manda o estado; os outros mandam os comandos) ---------- */
let peer = null, conns = [], hostConn = null, lobby = [], netName = '';
const params = new URLSearchParams(location.search);
function peerOpts() { // ?server=host:porta permite usar um servidor PeerJS próprio
  const s = params.get('server');
  if (!s) return {};
  const [host, port] = s.split(':');
  return { host, port: +port, path: '/', secure: false };
}
const PREFIX = 'avolei-v3-'; // muda quando versões antigas não podem jogar com as novas
function netError(text) { leave(); screen('private'); $('err').textContent = text; }
function leave() {
  freeLock();
  // abandonar partida da fila conta como derrota
  if (game?.cfg.mm && !endShown && (mode === 'host' || mode === 'client')) record(game.state === 'over' && mine.length ? game.winner === game.planes[mine[0]].team : false);
  const q = mm; mm = null; q?.beacon?.destroy(); q?.probe?.destroy();
  // quem sai porque quis avisa os outros: não é queda, ninguém precisa esperar a volta
  const adeus = P && !P.fim && !P.procura && mode !== 'menu' ? [hostConn, ...conns].filter(c => c?.open) : [];
  adeus.forEach(c => c.send({ k: 'tchau' }));
  if (P) { P = null; store.set('partida', ''); drawQueda(); }
  document.body.classList.remove('playing'); $('end').hidden = true; $('queue').hidden = true;
  if (video) video.rec.stop();
  rp = null; $('replaybar').hidden = true;
  const p = peer; peer = null; conns = []; hostConn = null; lobby = []; netInputs = {};
  if (adeus.length) setTimeout(() => p?.destroy(), 400); else p?.destroy(); // dá tempo de o aviso sair
  mode = 'menu'; show('menu'); screen('home');
  setup(makeGame({ size: 2, diff: 1, target: 99, map: pickMap('random', false) }), []);
}
function drawLobby(list, code, host) {
  $('code').textContent = code;
  const ul = $('players'); ul.textContent = '';
  list.forEach(x => { const li = document.createElement('li'); li.className = 't' + x.team; li.append(tag('span', '', x.name), tag('small', '', x.team ? 'Laranja' : 'Azul')); ul.append(li); });
  for (const t of [0, 1]) for (let i = list.filter(x => x.team === t).length; i < 3; i++) ul.append(tag('li', `t${t} vaga`, 'Vaga livre'));
  $('start').hidden = !host; $('wait').hidden = host;
}
let code = '';
function roster() { return [{ name: netName + ' (anfitrião)', team: lobby.hostTeam }, ...conns.map(c => ({ name: c.pname, team: c.team }))]; }
const canJoin = team => roster().filter(x => x.team === team).length < 3;
function syncLobby() {
  const list = roster();
  drawLobby(list, code, true);
  conns.forEach((c, i) => c.send({ k: 'lobby', list, you: i + 1 }));
}
function hostRoom() {
  netName = myName(); store.set('name', netName);
  $('err').textContent = mm ? '' : 'Criando sala…';
  code = Array.from({ length: 5 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.random() * 31 | 0]).join('');
  const me = peer = atender(new Peer(PREFIX + code, peerOpts())); let aberta = false, quedas = 0;
  peer.on('open', () => { quedas = 0; if (aberta) return; aberta = true; $('err').textContent = ''; mode = 'lobby'; lobby = []; lobby.hostTeam = 0; if (!mm) show('lobby'); syncLobby(); });
  peer.on('error', e => {
    if (peer !== me || mode === 'host') return; // o servidor só apresenta os jogadores: a partida em andamento é direta e segue sem ele
    if (aberta && ++quedas < 8) { setTimeout(() => { if (peer === me && me.disconnected && !me.destroyed) me.reconnect(); }, 2000); return; } // na sala de espera, volta sozinho para o código continuar valendo
    netError('Falha de conexão (' + e.type + '). Confira a internet e tente de novo.');
  });
}
/** quem liga para este jogador: entrada na sala, comandos da partida e a volta de quem caiu */
function atender(p, sumidos = {}) {
  p.sumidos = sumidos; // quantas vezes o servidor disse que cada jogador não existe mais, desde a última resposta dele
  p.on('error', e => { const id = e.type === 'peer-unavailable' && String(e.message).split(' ').pop(); if (id) p.sumidos[id] = (p.sumidos[id] || 0) + 1; });
  p.on('connection', c => {
    c.mudo = 0; c.ouvi = Date.now();
    c.on('data', d => {
      if (!d || typeof d !== 'object') return;
      c.mudo = Math.min(c.mudo, 0); c.ouvi = Date.now();
      if (d.k === 'como' || d.k === 'volta' || d.k === 'oi') { deVolta(c, d); return; }
      if (d.k === 'hi') {
        if (hostConn || mode !== 'lobby' || conns.length >= (mm ? mm.size * 2 : 6) - 1) { c.send({ k: 'no', why: mode !== 'lobby' ? 'A partida já começou.' : 'Sala cheia.' }); return; }
        c.pname = String(d.name).slice(0, 14); c.skin = cleanSkin(d.skin);
        const n = [0, 1].map(t => roster().filter(x => x.team === t).length);
        c.team = n[1] <= n[0] ? 1 : 0;
        conns.push(c); syncLobby();
      }
      if (!conns.includes(c)) return;
      if (P) { P.ouvi = Date.now(); if (c.fora) { c.fora = false; voltou(c.pid); } }
      if (d.k === 'tchau' && P) { const q = gente(c.pid); tirar(c); if (q) saiuDeVez(q, 'saiu da partida'); return; }
      if (d.k === 'team' && !mm && mode === 'lobby' && canJoin(1 - c.team)) { c.team = 1 - c.team; syncLobby(); }
      if (d.k === 'in' && c.pid !== undefined) {
        const prev = netInputs[c.pid], i = d.i || {};
        netInputs[c.pid] = { turn: +i.turn || 0, climb: +i.climb || 0, boost: !!i.boost, brake: !!i.brake, dash: !!i.dash || !!prev?.dash };
      }
    });
    c.on('close', () => drop_(c));
  });
  return p;
}
function tirar(c) { conns = conns.filter(x => x !== c); c.close(); }
function drop_(c) {
  if (!conns.includes(c)) return;
  tirar(c);
  if (mode === 'lobby') syncLobby();
  else if (P) perdeu(c, true);
  else if (game?.planes[c.pid]) { game.planes[c.pid].human = null; delete netInputs[c.pid]; } // vira bot
}
let mudo = 0; // há quantos segundos o anfitrião não manda nada
function joinRoom(room) {
  netName = myName(); store.set('name', netName);
  code = room || $('joincode').value.trim().toUpperCase();
  if (code.length !== 5) { $('err').textContent = 'Digite o código de 5 caracteres.'; return; }
  $('err').textContent = mm ? '' : 'Conectando…';
  const me = peer = atender(new Peer(peerOpts())); let ligou = false;
  // na fila, qualquer falha só recomeça a busca
  const failed = text => { if (peer !== me) return; if (mm) retry(); else netError(text); };
  const fail = setTimeout(() => { if (peer === me && mode === 'menu') failed('Não consegui conectar. Confira o código; algumas redes bloqueiam conexão direta.'); }, 12000);
  me.on('error', e => { if (hostConn?.open || P) return; // já ligado ao anfitrião: o servidor não faz mais falta
    failed(e.type === 'peer-unavailable' ? 'Sala não encontrada.' : 'Falha de conexão (' + e.type + ').'); });
  me.on('open', () => {
    if (ligou) return; ligou = true;
    const c = me.connect(PREFIX + code, { serialization: 'json' });
    hostConn = c;
    c.on('open', () => c.send({ k: 'hi', name: netName, skin: mySkin(0) }));
    ouvirAnfitriao(me, c, failed);
    c.on('data', d => {
      if (peer !== me) return;
      clearTimeout(fail);
      if (d.k === 'no') failed(d.why);
      if (d.k === 'lobby') { $('err').textContent = ''; mode = 'lobby'; if (!mm) { show('lobby'); drawLobby(d.list, code, false); } }
      if (d.k === 'mm' && mm) { mm.n = d.n; mm.left = d.left; }
    });
  });
}
/** o que o anfitrião manda durante a partida; na fila a ligação pode trocar no meio, se alguém cair */
function ouvirAnfitriao(me, c, failed) {
  const atual = () => peer === me && hostConn === c;
  c.on('close', () => {
    if (!atual()) return;
    if (mode === 'client' && game.state === 'over') { $('again').hidden = !game.cfg.mm; $('endwait').textContent = 'O anfitrião saiu.'; return; }
    if (P) anfitriaoFechou(); else failed('O anfitrião saiu da sala.');
  });
  c.on('data', d => {
    if (!atual() || !d || typeof d !== 'object') return;
    if (d.k === 'start') entrar(c, d);
    if (mode !== 'client') return;
    mudo = Math.min(mudo, 0);
    if (P) { P.ouvi = Date.now(); if (d.k !== 'tchau') P.procura = null; } // a ligação voltou sozinha
    if (d.k === 's') applySnap(d);
    if (d.k === 'gente' && P) { lerFicha(d.sala); if (d.aviso) aviso(String(d.aviso).slice(0, 90)); }
    if (d.k === 'tchau' && P && game.state !== 'over') { const q = gente(P.host); if (q) q.saiu = true; procurar(); }
  });
}
function entrar(c, d) {
  const mesma = P && !P.menu && d.sala?.segredo === P.segredo; // já estava nesta partida: só acerta o que mudou
  const velhas = conns; conns = []; velhas.forEach(x => x.close());
  if (hostConn !== c) { const velha = hostConn; hostConn = c; velha?.close(); }
  mudo = mesma ? -2 : MONTAR;
  mm = null; $('queue').hidden = true; mode = 'client';
  if (d.sala) { P = { eu: d.you }; lerFicha(d.sala, d.g); guardarPartida(); } else P = null;
  largarPainel();
  if (mesma) {
    d.g.planes.forEach((p, i) => Object.assign(game.planes[i], p)); Object.assign(game.ball, d.g.ball);
    for (const k of ['score', 'state', 'timer', 'touches', 'side', 'winner', 'msg', 'ponto']) game[k] = d.g[k];
  } else { show(null); setup(d.g, [d.you]); }
}

/* ---------- fila de partidas ----------
   Não há servidor próprio: quem chega primeiro "segura" um endereço fixo da fila, abre uma sala
   e informa o código dela a quem chegar depois. Ao começar a partida o endereço é liberado. */
let mm = null;
function findMatch(size) {
  if (peer || mm || V?.s) return;
  largarPainel();
  mm = { size, t0: performance.now(), n: 1, left: 0, at: 0 };
  screen('home'); $('queue').hidden = false; drawQueue();
  seek();
}
function retry() {
  const q = mm; if (!q) return;
  q.probe?.destroy(); q.beacon?.destroy(); q.probe = q.beacon = null; q.n = 1; q.at = q.left = 0;
  const p = peer; peer = null; conns = []; hostConn = null; p?.destroy(); mode = 'menu';
  setTimeout(() => { if (mm === q && !peer && !q.probe && !q.beacon) seek(); }, 600 + Math.random() * 1500);
}
function seek() {
  const q = mm, probe = q.probe = new Peer(peerOpts()), id = PREFIX + 'fila-' + q.size;
  const alive = () => mm === q && q.probe === probe;
  const timer = setTimeout(() => { if (alive()) retry(); }, 8000);
  const done = () => { clearTimeout(timer); q.probe = null; probe.destroy(); };
  probe.on('open', () => {
    const c = probe.connect(id, { serialization: 'json' });
    c.on('data', d => { if (alive() && d.k === 'room') { done(); joinRoom(d.code); } });
  });
  probe.on('error', e => {
    if (!alive()) return;
    if (e.type === 'peer-unavailable') { done(); openBeacon(); } // ninguém na fila: eu espero
    else { clearTimeout(timer); netError('Falha na fila (' + e.type + '). Confira a internet.'); }
  });
}
function openBeacon() {
  const q = mm, b = q.beacon = new Peer(PREFIX + 'fila-' + q.size, peerOpts());
  b.on('open', () => { if (mm === q) hostRoom(); });
  b.on('connection', c => c.on('open', () => {
    const send = () => { if (mm !== q || !c.open) return; if (mode === 'lobby') c.send({ k: 'room', code }); else setTimeout(send, 300); };
    send();
  }));
  // endereço já ocupado, ou servidor caiu antes de chegar alguém: procura de novo
  b.on('error', e => { if (mm === q && q.beacon === b && (e.type === 'unavailable-id' || (!conns.length && /^(network|disconnected|server-error|socket)/.test(e.type)))) retry(); });
}
function drawQueue() {
  const sec = Math.floor((performance.now() - mm.t0) / 1000), full = mm.size * 2;
  $('qtitle').textContent = mm.left ? 'Partida encontrada!' : `Procurando partida ${mm.size}v${mm.size}…`;
  $('qinfo').textContent = mm.left ? `${mm.n} de ${full} jogadores · começa em ${mm.left} s${mm.n < full ? ' (bots completam)' : ''}` : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')} na fila`;
}
setInterval(() => {
  if (!mm) return;
  if (mm.beacon && mode === 'lobby') {
    conns.filter(c => !c.open).forEach(drop_);
    const n = conns.length + 1, now = performance.now(), full = mm.size * 2;
    if (n < 2) mm.at = 0;
    else {
      mm.at ||= now + 15000; // com 2 já há partida; espera um pouco por mais gente
      if (n >= full) mm.at = Math.min(mm.at, now + 3000);
    }
    mm.n = n; mm.left = mm.at ? Math.max(1, Math.ceil((mm.at - now) / 1000)) : 0;
    conns.forEach(c => c.send({ k: 'mm', n, left: mm.left }));
    if (mm.at && now >= mm.at) { startOnline(); return; }
  }
  drawQueue();
}, 500);
function startOnline() {
  if (mode !== 'lobby') return;
  conns.filter(c => !c.open).forEach(drop_); // quem caiu na sala de espera não ocupa vaga
  const q = mm, o = q ? { map: pickMap('random'), size: q.size, target: 7, diff: 1, touchRule: true, mm: q.size } : opts('o');
  const bots = o.diff >= 0; o.diff = Math.max(0, o.diff);
  const humans = [{ c: null, team: lobby.hostTeam ? 1 : 0, key: 'host', name: netName, skin: mySkin(0) },
    ...conns.map(c => ({ c, team: c.team ? 1 : 0, key: c.pname || 'Piloto', name: c.pname || 'Piloto', skin: c.skin }))];
  o.size = Math.max(+o.size || 2, ...[0, 1].map(t => humans.filter(h => h.team === t).length));
  const g = makeGame(o);
  for (const h of humans) {
    // nunca fica sem avião: se o time estiver cheio, senta em qualquer vaga livre
    h.p = g.planes.find(p => p.team === h.team && !p.human) || g.planes.find(p => !p.human);
    if (h.p) Object.assign(h.p, { human: h.key, name: h.name, skin: h.skin });
  }
  if (!bots) removeBots(g);
  humans.forEach(h => { if (h.c) h.c.pid = h.p?.id; });
  const eu = humans[0].p.id;
  P = q ? { segredo: Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join(''), size: q.size, eu, era: 0, vez: -1, host: eu, ouvi: Date.now(), procura: null,
    gente: humans.map(h => ({ pid: h.p.id, id: h.c ? h.c.peer : PREFIX + code, fora: 0, saiu: false })) } : null;
  if (q) { mm = null; q.beacon?.destroy(); $('queue').hidden = true; } // libera a fila para os próximos
  netInputs = {}; outEvents = []; mode = 'host'; show(null); setup(g, [humans[0].p.id]);
  conns.forEach(c => { c.mudo = MONTAR; c.send({ k: 'start', g, you: c.pid, sala: P ? ficha() : undefined }); });
  if (P) guardarPartida();
}
const r2 = v => Math.round(v * 100) / 100;
function snapshot() {
  const b = game.ball;
  return {
    k: 's', b: [b.x, b.y, b.z, b.vx, b.vy, b.vz].map(r2),
    p: game.planes.map(p => [p.x, p.y, p.z, p.yaw, p.pitch, p.roll, p.vx, p.vy, p.vz, p.boost, p.boosting ? 1 : 0].map(r2)), ps: game.planes.map(p => p.st),
    sc: game.score, st: game.state, tm: r2(game.timer), tc: game.touches, sd: game.side, w: game.winner, m: game.msg
  };
}
let outEvents = [];
function applySnap(d) {
  const g = game;
  [g.ball.x, g.ball.y, g.ball.z, g.ball.vx, g.ball.vy, g.ball.vz] = d.b;
  d.p.forEach((a, i) => { const p = g.planes[i];[p.x, p.y, p.z, p.yaw, p.pitch, p.roll, p.vx, p.vy, p.vz, p.boost, p.boosting] = a; });
  d.ps?.forEach((a, i) => g.planes[i].st = a);
  if (d.sc[0] !== g.score[0] || d.sc[1] !== g.score[1]) g.ponto = d.sc[1] > g.score[1] ? 1 : 0;
  g.score = d.sc; g.state = d.st; g.timer = d.tm; g.touches = d.tc; g.side = d.sd; g.winner = d.w; g.msg = d.m;
  (d.ev || []).forEach(fx);
}

/* ---------- reconexão nas partidas da fila ----------
   Não há servidor guardando a partida: quem ficou nela é que guarda. Todos sabem o endereço uns dos outros e um segredo
   da partida. Quem perde contato confere a própria internet e liga para os outros: se alguém comanda a partida, volta a ela;
   se ninguém comanda (o anfitrião caiu), assume o primeiro da vez. Quem fechou a página volta pelo painel do menu. */
const PRAZO = size => (size === 1 ? 15 : 180) * 1000, MUDEZ = 4, MONTAR = -8; // segundos de silêncio que valem como queda; ao entrar conta a partir de -8, porque montar o mapa pode travar um PC lento
let P = null; // partida da fila em andamento: segredo, size, eu, host (número dos aviões), era (quantas vezes trocou de anfitrião), gente
let V = null; // painel do menu: { s: partida que ficou para trás } ou { nota: resultado }
const pausa_ = ms => new Promise(ok => setTimeout(ok, ms));
const gente = pid => P.gente.find(x => x.pid === pid);
const nome = pid => game.planes[pid]?.name || 'Jogador';
const vez = pid => pid === P.host ? -1 : pid;
const idade = t => t ? Math.max(0, Date.now() - t) : 0;
/** 1v1 com alguém fora, ou eu mesmo sem contato: a partida espera */
const esperando = () => !!P && !P.fim && (!!P.procura || (P.size === 1 && P.gente.some(x => x.fora && !x.saiu)));
const ficha = () => ({ segredo: P.segredo, size: P.size, era: P.era, vez: P.vez, host: P.host, gente: P.gente.map(({ pid, id, fora, saiu }) => ({ pid, id, ha: idade(fora), fora: !!fora, saiu })) }); // os relógios dos PCs diferem: vai o tempo passado
function lerFicha(s, g = game) {
  const { segredo, size, era, vez, host } = s;
  P = { procura: null, ouvi: Date.now(), ...P, segredo, size, era, vez, host, gente: s.gente.map(x => ({ pid: x.pid, id: x.id, fora: x.fora ? Date.now() - x.ha : 0, saiu: !!x.saiu })) };
  if (g) pilotos(g);
}
/** quem está fora vira bot até voltar; no 1v1 a partida só espera */
function pilotos(g = game) { for (const x of P.gente) { const p = g.planes[x.pid]; if (p) p.human = x.saiu || (x.fora && P.size > 1) ? null : p.name || 'Piloto'; } }
const recado = k => ({ k, segredo: P.segredo, pid: P.eu, era: P.era, vez: P.vez, menu: !!P.menu });
function espalhar(texto) {
  pilotos();
  if (texto) aviso(texto);
  if (mode === 'host') conns.forEach(c => { if (c.open && c.pid !== undefined) c.send({ k: 'gente', sala: ficha(), aviso: texto }); });
}
function guardarPartida(fora = false) { if (P && !P.fim && !P.menu) store.set('partida', JSON.stringify({ ...ficha(), eu: P.eu, visto: P.procura ? P.procura.desde : Date.now(), fora })); }
// ao fechar ou recarregar a página, desliga na hora: os outros ficam sabendo sem esperar o silêncio
addEventListener('pagehide', () => { guardarPartida(true); const p = peer; P = null; peer = hostConn = null; conns = []; p?.destroy(); });
addEventListener('pageshow', e => { if (e.persisted) location.reload(); }); // página guardada pelo navegador volta sem ligação nenhuma

/* -- do lado de quem comanda a partida -- */
function perdeu(c, fechou) {
  const q = P.gente.find(x => x.pid === c.pid);
  if (!q || q.saiu || P.fim) return;
  if (!q.fora) {
    q.fora = c.ouvi; delete netInputs[q.pid];
    espalhar(P.size > 1 ? `${nome(q.pid)} caiu. Um bot joga no lugar até a volta` : '');
  }
  // sem mais ninguém na linha, pode ser a minha internet; se o outro lado fechou na hora, a minha está boa
  if (!conns.some(x => x.pid !== undefined && !x.fora) && !(fechou && idade(P.ouvi) < 1500)) procurar();
}
function voltou(pid, preparo = 3) {
  const q = gente(pid); if (!q) return;
  if (mode === 'host') P.procura = null;
  const caiu = q.fora; q.fora = 0;
  if (P.size === 1 && (game.state === 'play' || game.state === 'countdown')) { game.state = 'countdown'; game.timer = preparo; } // segue do mesmo lance, com tempo para se preparar
  espalhar(caiu ? `${nome(pid)} voltou` : '');
}
function saiuDeVez(q, como) {
  q.saiu = true; q.fora = 0; delete netInputs[q.pid];
  conns.filter(c => c.pid === q.pid).forEach(tirar);
  if (P.size === 1) { game.state = 'over'; game.winner = game.planes[P.eu].team; game.wo = `${nome(q.pid)} ${como}.`; pilotos(); }
  else espalhar(`${nome(q.pid)} ${como}`);
}
/** resposta a quem liga: 'como' só pergunta se a partida existe, 'volta' pede o lugar, 'oi' é de outro que também acha que comanda */
function deVolta(c, d) {
  const q = P && d.segredo === P.segredo && P.gente.find(x => x.pid === d.pid);
  const comando = mode === 'host' && !P?.procura;
  if (!q || P.menu || P.fim || game.state === 'over' || q.saiu || (comando && q.fora && idade(q.fora) > PRAZO(P.size) + 2000)) { c.send({ k: 'fim' }); return; }
  if (d.k === 'oi') {
    if (!comando) return;
    if (d.era > P.era || (d.era === P.era && d.vez < P.vez)) procurar(Date.now()); else c.send({ k: 'host', id: gente(P.eu).id });
  } else if (comando) {
    if (d.k === 'como') { c.send({ k: 'vai', sc: game.score }); return; }
    conns.filter(x => x.pid === d.pid).forEach(tirar);
    c.pid = d.pid; c.mudo = d.menu ? MONTAR : -2; c.fora = false; q.id = c.peer; P.ouvi = Date.now();
    voltou(d.pid, 5); conns.push(c); // entra na lista só depois do aviso geral: a primeira coisa que ele recebe é a partida
    c.send({ k: 'start', g: game, you: d.pid, sala: ficha() });
  } else if (mode === 'client' && !P.procura && mudo < 1.5) c.send(d.k === 'como' ? { k: 'vai', sc: game.score } : { k: 'host', id: gente(P.host)?.id });
  else c.send({ k: 'tambem', pid: P.eu });
}

/* -- do lado de quem perdeu contato -- */
/** liga para vários de uma vez e devolve o que cada um respondeu; quem aceita a volta já põe o jogador na partida */
function chamar(p, ids, msg, ms = 3000) {
  return new Promise(ok => {
    const r = {}, abertas = []; let feito = false;
    const fim = ficou => { if (feito) return; feito = true; clearTimeout(t); abertas.forEach(c => { if (c !== ficou) c.close(); }); ok(r); };
    const t = setTimeout(fim, ms);
    for (const id of new Set(ids)) {
      let c; try { c = p.connect(id, { serialization: 'json' }); } catch { }
      if (!c) continue;
      abertas.push(c);
      c.on('open', () => c.send(msg));
      c.on('data', d => {
        if (feito || !d || typeof d !== 'object') return;
        if (!['start', 'host', 'tambem', 'vai', 'fim'].includes(d.k)) return;
        r[id] = d; p.sumidos[id] = 0;
        if (d.k === 'start') { if (P && d.sala?.segredo === P.segredo) { const velho = peer; peer = p; ouvirAnfitriao(p, c); entrar(c, d); if (velho !== p) velho?.destroy(); fim(c); } }
        else if (abertas.length === Object.keys(r).length) fim();
      });
    }
    if (!abertas.length) fim();
  });
}
/** pega um endereço novo no servidor de apresentação: se abrir, a internet deste jogador está boa. Não serve reabrir o antigo: enquanto o servidor não percebe a queda, ele não responde */
function sonda(sumidos) {
  return new Promise(ok => {
    const p = atender(new Peer(peerOpts()), sumidos), fim = v => { clearTimeout(t); if (!v && !p.open) p.destroy(); ok(v); }, t = setTimeout(() => fim(null), 4000);
    p.on('open', () => fim(p)); p.on('error', () => { if (!p.open) fim(null); });
  });
}
/** a sonda de uma busca, trocada a cada 8 s para a prova não ficar velha */
async function fresca(q) {
  const v = q.sonda;
  if (v?.open && performance.now() - q.feita < 8000) return v;
  q.sonda = await sonda(q.sumidos ??= {}); q.feita = performance.now();
  if (v) setTimeout(() => soltar(v), 7000); // o servidor leva uns 5 s para dizer que alguém sumiu
  return q.sonda;
}
const soltar = p => { if (p && p !== peer) p.destroy(); };
/** volta a atender no endereço que os outros conhecem */
function renovar(p) { try { if (!p.disconnected) p.disconnect(); p.reconnect(); } catch { } }
const sumiram = (q, ids) => ids.length > 0 && ids.every(id => q.sumidos[id] >= 2);
function anfitriaoFechou() {
  const outros = P.gente.some(x => x.pid !== P.eu && x.pid !== P.host && !x.saiu), agora = idade(P.ouvi) < 1500; // fechou na hora: foi ele, a minha internet está boa
  if (!outros && agora && !P.procura) assumir(); else procurar(P.ouvi, agora ? P.host : undefined);
}
async function procurar(desde = P?.ouvi, pula) {
  if (!P || P.fim || P.procura) return;
  const q = P.procura = { desde, caiu: false, caiuJa: false, inicio: performance.now(), dormiu: idade(desde) > 15000 }, vivo = () => P?.procura === q;
  try { while (vivo()) {
    if (idade(q.desde) > PRAZO(P.size) + (q.caiuJa || P.menu || q.dormiu ? 0 : 5000)) { ficouDeFora('Acabou o tempo para reconectar'); return; }
    const antes = q.sonda, p = await fresca(q);
    if (!vivo()) return;
    q.caiu = !p; q.caiuJa ||= !p;
    if (!p) { await pausa_(700); continue; }
    if (p !== antes && !P.menu) renovar(peer);
    const ids = P.gente.filter(x => x.pid !== P.eu && !x.saiu && x.pid !== pula).map(x => x.id);
    let r = Object.values(await chamar(p, ids, recado('volta')));
    if (!vivo()) return;
    const outro = r.find(d => d.k === 'host' && typeof d.id === 'string' && d.id !== gente(pula)?.id);
    if (outro) { r = r.concat(Object.values(await chamar(p, [outro.id], recado('volta')))); if (!vivo()) return; }
    if (r.some(d => d.k === 'fim')) { ficouDeFora('A partida acabou sem você'); return; }
    // ninguém comanda: assume o primeiro da vez. Quem demorou nunca assume (ficou sem internet, ou o PC dormiu), porque a partida pode já ter acabado
    const tambem = r.filter(d => d.k === 'tambem');
    if (!P.menu && !outro && (tambem.length || (!q.dormiu && (P.size === 1 || performance.now() - q.inicio < 9000)) /* no 1v1 o prazo todo é curto: ninguém ganhou ainda */) && tambem.every(d => vez(d.pid) > vez(P.eu))) { assumir(); return; }
    if (!r.length && sumiram(q, ids)) { ficouDeFora('A partida acabou sem você'); return; }
    await pausa_(700);
  } } finally { soltar(q.sonda); }
}
/** passa a comandar a partida (ou segue comandando, se já era o anfitrião e só os outros caíram) */
function assumir() {
  P.procura = null;
  if (mode === 'client') {
    P.era++; P.vez = vez(P.eu);
    const velha = hostConn; hostConn = null; velha?.close();
    conns = []; netInputs = {}; outEvents = []; mode = 'host';
    game.events = []; game.last = -1; game.planes.forEach(p => { p.speed = Math.hypot(p.vx, p.vy, p.vz); });
  }
  P.host = P.eu;
  for (const x of P.gente) if (x.pid !== P.eu && !x.saiu && !conns.some(c => c.pid === x.pid && !c.fora)) { if (!x.fora && P.size > 1) aviso(`${nome(x.pid)} caiu. Um bot joga no lugar até a volta`); x.fora ||= P.ouvi; }
  const foi = P.size === 1 && P.gente.find(x => x.pid !== P.eu && x.saiu);
  if (foi) saiuDeVez(foi, 'saiu da partida'); else espalhar();
}
/** não voltou: conta derrota e diz o motivo no menu */
function ficouDeFora(motivo) {
  const antes = rank.mmr; V = null;
  if (mode === 'menu' || !P) { store.set('partida', ''); record(false); }
  if (P) leave();
  V = { nota: `${motivo} · ${rank.mmr - antes} pts`, ate: Date.now() + 15000 }; drawVolta();
}

/* -- painel do menu, para quem fechou ou recarregou a página -- */
function largarPainel() { V = null; drawVolta(); }
function lerPartida() {
  try {
    const s = JSON.parse(store.get('partida', '')), n = Number.isFinite;
    if (typeof s.segredo === 'string' && [1, 2, 3].includes(s.size) && n(s.eu) && n(s.visto) && Array.isArray(s.gente) && s.gente.every(x => n(x.pid) && typeof x.id === 'string')) return s;
  } catch { }
  return null;
}
function olharPartida() {
  const s = lerPartida(), viva = s && !s.fora && idade(s.visto) < 5000; // viva: está aberta em outra aba
  if (V?.s && (!s || viva || s.segredo !== V.s.segredo)) { largarPainel(); return; }
  if (!V?.s && s && !viva && mode === 'menu' && !mm && !peer) { largarPainel(); V = { s }; sondar(V); if (byKeys) focusFirst(); }
  if (V?.s && idade(V.s.visto) > PRAZO(V.s.size)) ficouDeFora('Acabou o tempo para reconectar');
  if (V?.nota && (Date.now() > V.ate || mm)) largarPainel();
}
/** enquanto o painel está aberto, confere se a partida ainda existe */
async function sondar(v) {
  const ids = v.s.gente.filter(x => x.pid !== v.s.eu && !x.saiu).map(x => x.id), vivo = () => V === v && !P;
  try { while (vivo()) {
    const p = await fresca(v);
    if (p && vivo()) {
      const r = Object.values(await chamar(p, ids, { k: 'como', segredo: v.s.segredo, pid: v.s.eu }));
      if (!vivo()) return;
      const vai = r.find(d => d.k === 'vai'); if (Array.isArray(vai?.sc)) v.placar = vai.sc.map(Number);
      if (r.some(d => d.k === 'fim') || (!r.length && sumiram(v, ids))) { ficouDeFora('A partida acabou sem você'); return; }
    }
    await pausa_(1500);
  } } finally { soltar(v.sonda); }
}
function reconectar() {
  if (!V?.s || P || mode !== 'menu') return;
  const { s } = V;
  hostConn = null; conns = [];
  P = { eu: s.eu, menu: true }; lerFicha(s, null); procurar(s.visto); drawVolta();
}
const relogio = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const TRAVA = ['mm1', 'mm2', 'mm3', 'solo', 'duo', 'host', 'join'];
function drawVolta() {
  const s = V?.s, el = $('volta'); if (el.hidden !== !V) el.hidden = !V;
  for (const id of TRAVA) if ($(id).disabled !== !!s) $(id).disabled = !!s;
  if (!V) return;
  // tentando voltar, o botão só apaga: se sumisse, o Desistir viria parar embaixo do mouse
  if ($('reconectar').hidden !== !s) $('reconectar').hidden = !s;
  if ($('reconectar').disabled !== !!P) $('reconectar').disabled = !!P;
  txt($('reconectar'), P ? 'Reconectando…' : 'Reconectar');
  el.classList.toggle('derrota', !s);
  txt($('vtitulo'), s ? `Partida ${s.size}v${s.size} em andamento` : 'Derrota');
  txt($('vinfo'), s ? `${V.placar ? `Azul ${V.placar[0]} x ${V.placar[1]} Laranja · ` : ''}${relogio(s.visto + PRAZO(s.size) - Date.now())} para voltar` : V.nota);
  txt($('desistir'), s ? 'Desistir' : 'Fechar');
}
/** aviso no meio da partida, com o tempo que falta */
function drawQueda() {
  let t = '', info = '', desde = 0;
  if (P && !P.fim && !P.menu) {
    const fora = P.size === 1 && P.gente.find(x => x.fora && !x.saiu);
    if (P.procura) { desde = P.procura.desde; t = P.procura.caiu ? 'Sua conexão caiu' : 'Conexão perdida'; info = P.procura.caiu ? 'Você volta sozinho assim que a internet voltar' : 'Procurando os outros jogadores…'; }
    else if (fora) { desde = fora.fora; t = `${nome(fora.pid)} caiu`; info = 'A vitória é sua se não voltar a tempo'; }
  }
  if ($('queda').hidden !== !t) { $('queda').hidden = !t; $('hud').classList.toggle('caiu', !!t); }
  if (t) { txt($('qdtitulo'), t); txt($('qdinfo'), info); txt($('qdtempo'), relogio(desde + PRAZO(P.size) - Date.now())); }
}
let vigiaN = 0;
setInterval(() => {
  vigiaN++;
  if (P && !P.menu && !P.fim && game.state === 'over') { P.fim = true; P.procura = null; store.set('partida', ''); }
  if (P && !P.menu && !P.fim) {
    if (vigiaN % 4 === 0) guardarPartida();
    // sem o servidor de apresentação quem caiu não me acha
    if (!P.procura && peer?.disconnected && !peer.destroyed && vigiaN % 12 === 0) try { peer.reconnect(); } catch { }
    if (mode === 'host' && !P.procura) {
      for (const x of P.gente) if (x.fora && !x.saiu && idade(x.fora) > PRAZO(P.size) + 2000) saiuDeVez(x, 'não voltou a tempo'); // 2 s de folga: o relógio de quem caiu acaba antes
      const fora = P.gente.filter(x => x.fora && !x.saiu).map(x => x.id);
      if (fora.length && vigiaN % 12 === 6 && peer && !peer.disconnected) chamar(peer, fora, recado('oi'), 2500).then(r => { if (P && Object.values(r).some(d => d.k === 'host')) procurar(Date.now()); });
    }
  } else if (!P && vigiaN % 2 === 0) olharPartida();
  drawQueda(); if (V) drawVolta();
}, 250);

/* ---------- laço da simulação ----------
   É chamado a cada quadro desenhado. O worker e o timer são reservas para a aba em segundo plano:
   alguns navegadores e visualizadores bloqueiam o worker sem avisar. */
let last = performance.now(), acc = 0, sendAcc = 0, dashLatch = [false, false];
function tick() {
  const now = performance.now();
  const elapsed = Math.min(0.25, (now - last) / 1000);
  acc += elapsed; last = now;
  if (mode === 'replay') { acc = 0; return; }
  recTick(elapsed);
  // queda sem aviso: quem ficar mudo sai da partida. Conta o tempo do jogo, não o do relógio: um engasgo deste PC não é queda dos outros
  if (mode === 'host' && !P?.fim) conns.forEach(c => { c.mudo += elapsed; if (c.pid === undefined) return; if (!P) { if (c.mudo > 8) drop_(c); } else if (c.mudo > MUDEZ && !c.fora) { c.fora = true; perdeu(c); } });
  if (mode === 'client' && game.state !== 'over') { mudo += elapsed; if (P) { if (mudo > MUDEZ) procurar(); } else if (mudo > 6) { netError('Perdi a conexão com o anfitrião.'); return; } }
  const paused = parada();
  while (acc >= 1 / 60) {
    acc -= 1 / 60; sendAcc += 1 / 60;
    const solo = mine.length === 1;
    const mineIn = mine.map((_, i) => readInput(i, solo));
    pressed.clear();
    if (mode === 'client') {
      mineIn.forEach(x => { if (x.dash) dashLatch[0] = true; });
      if (sendAcc >= 1 / 30 && hostConn?.open) { sendAcc = 0; hostConn.send({ k: 'in', i: { ...mineIn[0], dash: dashLatch[0] } }); dashLatch[0] = false; }
      continue;
    }
    if (paused || !game) continue;
    const inputs = { ...netInputs };
    mine.forEach((id, i) => inputs[id] = mineIn[i]);
    if (!esperando()) step(game, 1 / 60, inputs);
    for (const k in netInputs) netInputs[k].dash = false;
    if (mode === 'menu' && game.state === 'over') setup(makeGame({ size: 2, diff: 1, target: 99, map: pickMap('random', false) }), []);
    for (const e of game.events) { if (mode !== 'menu') fx(e); outEvents.push(e); }
    game.events.length = 0;
    if (mode === 'host' && sendAcc >= 1 / 30) {
      sendAcc = 0;
      const s = snapshot(); s.ev = outEvents;
      conns.forEach(c => { if (c.pid !== undefined && c.open) c.send(s); });
      outEvents = [];
    }
    if (mode !== 'host') outEvents.length = 0;
  }
}
setInterval(tick, 50);
try {
  const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),16)'], { type: 'text/javascript' })));
  w.onmessage = tick;
} catch { }

/* ---------- desenho ---------- */
const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
let lastState = '', endShown = false, overAt = 0;
let preview = null, editingShown = 0;
let spin = 0; // quanto o jogador girou o avião na garagem
const stage = new THREE.Group(); // plataforma do avião no menu
{
  const metal = (color, roughness, metalness = 0.6) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  // cada faixa do perfil é um anel próprio, para as quinas ficarem vivas
  const band = (r0, y0, r1, y1, m) => { const o = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(r0, y0), new THREE.Vector2(r1, y1)], 96), m); o.receiveShadow = true; stage.add(o); };
  const deck = metal(0x3a4454, 0.5, 0.35), body = metal(0x222b38, 0.45), edge = metal(0x8d99aa, 0.3, 0.8);
  band(4.7, 0, 0, 0, deck); band(4.95, 0, 4.7, 0, glow(0xffe2a0)); band(5.45, 0.08, 4.95, 0.08, body); band(4.95, 0.08, 4.95, 0, body);
  band(5.55, -0.02, 5.45, 0.08, edge); band(5.55, -0.42, 5.55, -0.02, body); band(5.2, -0.6, 5.55, -0.42, edge); band(4.3, -1.15, 5.2, -0.6, body); band(0, -1.15, 4.3, -1.15, body);
  const flat_ = (geo, m, y) => { const o = new THREE.Mesh(geo, m); o.rotation.x = -Math.PI / 2; o.position.y = y; stage.add(o); };
  // marcas de pista: duas metades, azul e laranja, como a quadra
  for (const t of [0, 1]) flat_(new THREE.RingGeometry(3.85, 4.05, 48, 1, t * Math.PI + 0.12, Math.PI - 0.24), glow(t ? 0xdc7a34 : 0x3d84c9), 0.015);
  // sombra macia embaixo do avião, que não depende das sombras de verdade estarem ligadas
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'), gr = x.createRadialGradient(32, 32, 2, 32, 32, 32);
  gr.addColorStop(0, '#000a'); gr.addColorStop(1, '#0000'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  flat_(new THREE.PlaneGeometry(7, 7), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }), 0.03);
  stage.position.set(0, 57.9, 0); scene.add(stage);
}
function showPreview() {
  if (preview) { scene.remove(preview.g); disposeObject(preview.g); }
  preview = planeMesh(0, false, mySkin(editing));
  preview.g.children.at(-1).visible = false; // sem o marcador de time na vitrine
  editingShown = editing;
  preview.g.position.set(0, 60, 0); preview.g.scale.setScalar(1.6); scene.add(preview.g);
}
let foto = null; // só para as imagens de teste: câmera parada [posição, alvo]
let prevT = performance.now();
/* a cada 3 s informa o tempo médio de quadro; no automático a qualidade desce sozinha em PC fraco */
let slowSum = 0, slowN = 0, nextFrame = 0;
function watchQuality(ms) {
  if (document.hidden || ms > 250) return; // aba em segundo plano não conta
  slowSum += ms; slowN++;
  if (slowSum < 3000) return;
  cfgVideo.medir(slowSum / slowN); slowSum = slowN = 0;
}
function frame(now) {
  requestAnimationFrame(frame);
  tick();
  if (fpsMax) { if (now < nextFrame - 1) return; nextFrame = Math.max(now, nextFrame + 1000 / fpsMax); }
  watchQuality(now - prevT);
  const dt = Math.min(0.05, (now - prevT) / 1000);
  if (mode === 'replay') applyReplay(Math.min(0.25, (now - prevT) / 1000));
  prevT = now;
  const g = game;
  if (!g || !innerWidth || !innerHeight) return;
  tempo.value += dt; updateMap(dt, now);
  const b = g.ball, k = mode === 'client' ? Math.min(1, dt * 18) : 1;
  ballMesh.position.lerp(tmp.set(b.x, b.y, b.z), k);
  if (ballMesh.position.distanceTo(tmp) > 10) ballMesh.position.copy(tmp);
  ballMesh.rotation.x += b.vz * dt * 0.3; ballMesh.rotation.z -= b.vx * dt * 0.3;
  g.planes.forEach((p, i) => {
    const m = meshes[i];
    m.g.position.lerp(tmp.set(p.x, p.y, p.z), k);
    if (m.g.position.distanceTo(tmp) > 10) m.g.position.copy(tmp);
    m.g.rotation.set(-p.pitch, p.yaw, p.roll);
    m.prop.rotation.z += dt * 40;
    m.anim(now / 1000);
    m.flame.visible = !!p.boosting; m.flame.scale.y = 0.8 + Math.random() * 0.5;
    if (labels[i]) { labels[i].position.copy(m.g.position); labels[i].position.y += 3.4; }
  });
  const bp = ballMesh.position;
  shadow.position.set(bp.x, 0.05, bp.z);
  drop.position.set(bp.x, 0, bp.z); drop.scale.y = Math.max(0.01, bp.y - A.BR);
  const path = g.state === 'play' || g.state === 'countdown' ? predict(b, 5) : [];
  const end = path[path.length - 1];
  landing.visible = !!end;
  if (end) { landing.position.set(end.x, 0.08, end.z); landing.scale.setScalar(1 + Math.sin(now / 120) * 0.1); }
  efeitos.animar(dt, meshes, g.planes);
  arena.animar(dt, bp, meshes.map(m => m.g.position));
  { const garage = (mode === 'menu' || mode === 'lobby') && $('pause').hidden; if (garage) gfx.foco(0, 60, 0, 9); else gfx.foco(0, 0, 0, 66); }
  gfx.desenhar(cams.length, i => {
    const cam = cams[i];
    const garage = (mode === 'menu' || mode === 'lobby') && $('pause').hidden;
    if (preview) preview.g.visible = stage.visible = garage;
    // no menu, a partida dos bots lá embaixo não é desenhada
    meshes.forEach(m => m.g.visible = !garage); ballMesh.visible = shadow.visible = drop.visible = !garage; if (garage) landing.visible = false;
    if (garage) {
      const custom = !$('custom').hidden && !$('menu').hidden, t = custom ? tab : '';
      preview.g.rotation.y = spin + (t === 'cockpit' ? Math.sin(now / 1300) * 0.6 : t === 'turbo' || t === 'ring' ? Math.PI * 0.72 + Math.sin(now / 1500) * 0.3 : custom ? 0.6 + now / 2600 : -0.62 + Math.sin(now / 2600) * 0.16);
      preview.g.position.y = 60 + Math.sin(now / 1100) * 0.09;
      preview.prop.rotation.z += dt * 30; preview.anim(now / 1000);
      preview.flame.visible = t === 'turbo'; preview.flame.scale.y = 0.8 + Math.random() * 0.4;
      // câmera baixa, de frente; ao trocar de aba ela desliza até o novo ponto. O avião fica à direita do painel.
      const wide = innerWidth > 900, far = wide ? 1 : 1.5;
      const [y, z, look] = t === 'decal' ? [17, 17, -0.1] : t === 'cockpit' ? [5, 15.5, 0.5] : custom ? [7, 23, 0] : [3.6, 23, 0.35];
      const u = cam.userData; u.gy ??= y; u.gz ??= z; u.gl ??= look;
      const k2 = 1 - Math.exp(-dt * 5); u.gy += (y - u.gy) * k2; u.gz += (z - u.gz) * k2; u.gl += (look - u.gl) * k2;
      const side = wide ? -u.gz * 0.116 * Math.min(1.25, cam.aspect / 1.78) : 0;
      if (cam.fov !== 40) { cam.fov = 40; cam.updateProjectionMatrix(); } // lente mais fechada que a da partida: não deforma o avião
      cam.position.set(side, 60 + u.gy, u.gz * far); cam.lookAt(side, (wide ? 60 : 57.5) + u.gl, 0);
    } else if (mode === 'replay') {
      if (rp.view < 0) {
        const far = Math.max(1, 1.75 / cam.aspect);
        cam.position.set(54 * far, 40 * far, 0); cam.lookAt(0, 4, 0);
      } else chaseCam(cam, g.planes[rp.view], meshes[rp.view].g.position, dt);
    } else {
      const p = g.planes[mine[i]], pos = meshes[mine[i]].g.position;
      if (!camOn[i]) chaseCam(cam, p, pos, dt);
      else {
        const look = tmp2.copy(bp).sub(pos);
        look.z += sideOf(p.team) * 5; // evita a câmera girar quando a bola está bem em cima
        const flatLen = Math.hypot(look.x, look.z) || 1;
        tmp.set(pos.x - look.x / flatLen * 13, pos.y + 5.5, pos.z - look.z / flatLen * 13);
        tmp.y = Math.max(2.5, tmp.y - Math.max(0, look.y) * 0.25);
        cam.position.lerp(tmp, 1 - Math.exp(-dt * 9));
        const near = 8 - cam.position.distanceTo(bp); // a bola não pode tapar a tela
        if (near > 0) cam.position.addScaledVector(tmp.copy(cam.position).sub(bp).normalize(), near);
        look.copy(bp).lerp(pos, 0.4);
        cam.lookAt(look);
        cam.userData.yaw = Math.atan2(bp.x - pos.x, bp.z - pos.z); cam.userData.pitch = 0; cam.userData.blend = 0;
      }
    }
    if (foto) { cam.position.set(...foto[0]); cam.lookAt(...foto[1]); }
    return cam;
  }, i => { const garage = (mode === 'menu' || mode === 'lobby') && $('pause').hidden; labels.forEach((l, j) => l.visible = !garage && j !== mine[i]); }); // o próprio nome não aparece
  if (video) videoFrame(g);
  if (rp) replayBar();
  drawAim();
  hud(g);
}
/** câmera atrás do avião: acompanha a posição sem atraso e gira suave em volta dele, inclusive nos quiques */
function chaseCam(cam, p, pos, dt) {
  const u = cam.userData;
  u.yaw ??= p.yaw; u.pitch ??= 0; u.blend ??= 1;
  u.yaw += wrapA(p.yaw - u.yaw) * (1 - Math.exp(-dt * 5));
  u.pitch += (p.pitch * 0.5 - u.pitch) * (1 - Math.exp(-dt * 4));
  const d = forward(u);
  tmp.set(pos.x - d.x * 13, Math.max(2.2, pos.y - d.y * 13 + 4.6), pos.z - d.z * 13);
  u.blend = Math.min(1, u.blend + dt * 2.5); // transição curta vindo da câmera na bola
  cam.position.lerp(tmp, u.blend);
  cam.lookAt(pos.x + d.x * 12, pos.y + d.y * 12 + 1.6, pos.z + d.z * 12);
}
/* dicas de teclas: aparecem antes de cada saque e quando o mouse está solto; no meio da jogada a tela fica limpa */
let hintKey = '', camAt = 0;
function steerHint(g) {
  const el = $('cam'), pad = padDe(0), free = !locked() && !pad, parts = [];
  if (free) parts.push([null, 'Clique na tela para prender o mouse']);
  else if (pad) parts.push([padBinds.cam[0], camOn[0] ? 'Câmera na bola' : 'Câmera para a frente'], [padBinds.dash[0], 'Golpe'], [padBinds.boost[0], 'Turbo'], [padBinds.brake[0], 'Freio'], ...(padPlacar() ? [[8, 'Placar']] : []), [9, 'Pausa']);
  else {
    parts.push([keyName(binds[0].cam), camOn[0] ? 'Câmera na bola' : 'Câmera para a frente']);
    if (mouseMode()) parts.push(['Clique esq.', 'Golpe'], ['Clique dir.', 'Turbo']); else parts.push([keyName(binds[0].dash), 'Golpe'], [keyName(binds[0].boost), 'Turbo']);
    parts.push([keyName(binds[0].placar), 'Placar'], ['Esc', 'Pausa']);
  }
  const key = JSON.stringify(parts) + (pad ? familia(pad) : '');
  if (key !== hintKey) { if (hintKey) camAt = performance.now(); hintKey = key; el.replaceChildren(...parts.map(([k, t]) => tag('span', '', ...(k === null ? [] : [pad ? icone(familia(pad), k) : tag('kbd', '', k)]), t))); }
  const on = g.state !== 'over' && mode !== 'replay' && (free || g.state === 'countdown' || performance.now() - camAt < 1800);
  if (el.__on !== on) { el.__on = on; el.style.opacity = on ? 1 : 0; }
}
const pop = (el, frames, ms) => el.animate?.(frames, { duration: ms, easing: 'cubic-bezier(.2,.9,.3,1)', fill: 'none' });
/** lance do próprio jogador: aparece um instante embaixo do placar */
let stats = null;
function feat(g) {
  const st = mine.length === 1 && g.planes[mine[0]].st;
  if (!st) { stats = null; return; }
  const [a, b, c] = stats?.g === g ? stats.v : st;
  const text = st[2] > c ? 'Ponto seu!' : st[1] > b ? 'Cortada!' : st[0] > a ? 'Toque' : '';
  if (text) { txt($('feito'), text); $('feito').getAnimations?.().forEach(x => x.cancel()); pop($('feito'), [{ opacity: 0, transform: 'translate(-50%,.8rem)' }, { opacity: 1, transform: 'translate(-50%,0)', offset: .15 }, { opacity: 1, transform: 'translate(-50%,0)', offset: .75 }, { opacity: 0, transform: 'translate(-50%,-.5rem)' }], text === 'Toque' ? 700 : 1300); }
  if (!stats || stats.g !== g || text) stats = { g, v: [...st] };
}
let fpsN = 0, fpsAt = performance.now(), showFps = store.get('verfps', '0') === '1';
function countFps() {
  if (!showFps) return;
  fpsN++; const now = performance.now();
  if (now - fpsAt >= 500) { txt($('fps'), Math.round(fpsN * 1000 / (now - fpsAt)) + ' FPS'); fpsN = 0; fpsAt = now; }
}
function hud(g) {
  countFps();
  if (g.state === 'countdown' && lastState !== 'countdown' && mine.length) resetAim();
  if (g.state === 'over' && mode !== 'menu' && mode !== 'lobby' && mode !== 'replay') {
    if (locked()) freeLock();
    overAt ||= performance.now();
    if (!endShown && performance.now() - overAt > 900) showEnd(g);
  }
  lastState = g.state;
  if (engine) {
    const p = mode !== 'menu' && mode !== 'lobby' && g.state !== 'over' && $('pause').hidden && !optionsFromPause && g.planes[mine[0]];
    gains.engine.gain.value = p ? audio.engine / 1500 : 0;
    if (p) engine.frequency.value = 45 + Math.hypot(p.vx, p.vy, p.vz) * 3;
  }
  if (mode === 'menu' || mode === 'lobby') { document.body.classList.remove('playing'); return; }
  for (const t of [0, 1]) {
    if (txt($('s' + t), g.score[t]) && g.score[t]) pop($('s' + t), [{ transform: 'scale(1.9)' }, { transform: 'none' }], 450);
    const n = g.cfg.touchRule && g.state === 'play' && g.side === t ? g.touches : -1, el = $('tq' + t);
    if (el.__n !== n) { el.__n = n; el.className = 'toques' + (n < 0 ? '' : ' vez') + (n >= 3 ? ' cheio' : ''); [...el.children].forEach((x, i) => x.className = i < n ? 'on' : ''); }
  }
  if ($('meta').hidden !== (g.cfg.target > 50)) $('meta').hidden = g.cfg.target > 50; txt($('mnum'), g.cfg.target);
  let big = '', small = '', cls = '';
  if (g.state === 'countdown') { big = String(Math.ceil(g.timer)); small = `${MAPS[g.cfg.map]?.name ?? ''} · Não deixe a bola cair no seu lado`; }
  if (g.state === 'point') { big = 'Ponto ' + (g.ponto ? 'laranja' : 'azul'); small = g.msg; cls = 'faixa t' + (g.ponto ? 1 : 0); }
  if (mode === 'replay') { small = ''; if (g.state === 'over') { big = (g.winner ? 'Laranja' : 'Azul') + ' venceu!'; cls = 'faixa t' + (g.winner ? 1 : 0); } }
  if ($('boost1').hidden !== (mode === 'replay')) $('boost1').hidden = mode === 'replay';
  if (txt($('big'), big) && big) { $('big').className = cls; pop($('big'), cls ? [{ opacity: 0, transform: 'translateX(-14%)' }, { opacity: 1, transform: 'none' }] : [{ opacity: 0, transform: 'scale(1.6)' }, { opacity: 1, transform: 'none' }], 260); }
  txt($('small'), small);
  steerHint(g); feat(g); placar(g);
  mine.forEach((id, i) => {
    const el = $('boost' + (i + 1)), v = Math.round(g.planes[id].boost);
    if (!txt(el.querySelector('b'), v)) return;
    el.querySelector('circle+circle').style.strokeDasharray = `${v * .75} 100`; el.classList.toggle('pouco', v < 20);
  });
}

/* ---------- menus ---------- */
const SCREENS = ['home', 'replays', 'play', 'private', 'bot', 'online', 'custom', 'tutorial', 'options'];
let optionsFromPause = false;
function screen(id) {
  capture = padCap = configura = null; $('err').textContent = ''; $('rerr').textContent = '';
  for (const s of SCREENS) $(s).hidden = s !== id;
  $('menu').classList.toggle('side', id !== 'tutorial' && id !== 'options'); $('menu').classList.toggle('inicio', id === 'home'); $('menu').scrollTop = 0;
  $('dicavolta').hidden = id === 'home';
  if (id !== 'custom') editing = 0;
  if (id === 'custom') drawCustom();
  if (id === 'replays') $('rlast').disabled = !rec?.frames.length;
  if (!preview || editingShown !== editing || id === 'custom') showPreview();
  if (id === 'tutorial') { page = 0; slide(0); }
  if (id === 'options') optTab(optShown);
  focusFirst();
}
function back() {
  if (optionsFromPause) { optionsFromPause = false; capture = padCap = configura = null; $('menu').hidden = true; $('pause').hidden = false; keys.clear(); focusFirst(); return; }
  screen({ bot: 'private', online: 'private' }[SCREENS.find(x => !$(x).hidden)] || 'home');
}
function escape() {
  if (performance.now() - unlockedAt < 300) return;
  if (mode === 'replay') { leave(); return; }
  if (mode === 'menu') { if (!$('menu').hidden && $('home').hidden) back(); else if (mm) leave(); return; }
  if (mode === 'lobby') return;
  if (game.state === 'over') { if (endShown) leave(); return; }
  if (optionsFromPause) { back(); return; }
  $('pause').hidden = !$('pause').hidden; keys.clear();
  if (!$('pause').hidden) freeLock(); // em tela cheia o Esc chega aqui com o mouse ainda preso
  focusFirst();
}
let editing = 0, tab = 'paint';
const TABS = [['paint', 'Pintura', 'Cor do avião'], ['tips', 'Pontas', 'Cor das pontas das asas'], ['ring', 'Anel', 'Cor do anel traseiro'], ['turbo', 'Turbo', 'Cor do turbo'], ['cockpit', 'Cabine', 'Cabine'], ['decal', 'Adesivos', 'Pintura especial']];
function choose(value) {
  const skin = mySkin(editing); skin[tab] = value;
  store.set('skin' + editing, JSON.stringify(skin));
  drawCustom(); showPreview();
}
function drawCustom() {
  const skin = mySkin(editing), box = $('choices'), scroll = box.scrollTop;
  box.textContent = ''; box.className = tab;
  const option = (value, name) => {
    const btn = document.createElement('button');
    btn.title = name; btn.setAttribute('aria-label', name);
    if (skin[tab] === value) btn.classList.add('on');
    btn.onclick = () => { const n = [...box.children].indexOf(btn), foc = document.activeElement === btn; choose(value); if (foc) box.children[n].focus(); };
    box.append(btn); return btn;
  };
  if (tab === 'cockpit') COCKPITS.forEach(([icon, name], i) => { const b = option(i, name), e = document.createElement('b'); e.textContent = icon; b.append(e, name); });
  else if (tab === 'decal') DECALS.forEach(([name], i) => {
    const b = option(i, name);
    if (i) { const cv = document.createElement('canvas'); cv.width = cv.height = 64; cv.getContext('2d').drawImage(decalCanvas(i), 0, 0, 64, 64); b.append(cv); } else b.textContent = 'Sem';
  });
  else COLORS.forEach(([name, hex], i) => {
    if (tab === 'turbo' && hex === null) return;
    const b = option(i, name); b.classList.add('sw');
    b.style.background = hex === null ? 'linear-gradient(115deg,#3d84c9 50%,#dc7a34 50%)' : hexCss(hex);
  });
  box.scrollTop = scroll;
  const names = { cockpit: COCKPITS[skin.cockpit][1], decal: DECALS[skin.decal][0] };
  $('choicename').textContent = names[tab] ?? COLORS[skin[tab]][0];
  for (const i of [0, 1]) $('cp' + i).classList.toggle('main', editing === i);
  for (const [k] of TABS) $('tab-' + k).classList.toggle('main', tab === k);
}
function drawBinds() {
  const box = $('binds'); box.textContent = '';
  for (const [a, label] of ACTIONS) {
    if (!DEFAULTS[bindPlayer][a]) continue; // o placar é um só, com a tecla do jogador 1
    const btn = document.createElement('button'), waiting = capture && capture[1] === a;
    btn.textContent = waiting ? 'Aperte uma tecla…' : keyName(binds[bindPlayer][a]);
    btn.id = 'bind-' + a; if (waiting) btn.className = 'main';
    btn.onclick = () => { capture = [bindPlayer, a]; drawBinds(); };
    const row = tag('div', 'opt', tag('span', '', label), btn); row.dataset.ajuda = 'Clique e aperte a nova tecla ou botão do mouse. Esc cancela.';
    box.append(row);
  }
  for (const i of [0, 1]) $('kp' + i).classList.toggle('main', bindPlayer === i);
}

/* aba Controle: desenho que acende ao vivo, troca de botões e configuração de modelo desconhecido */
const PAD_ACOES = [['boost', 'Turbo'], ['brake', 'Freio'], ['dash', 'Golpe'], ['cam', 'Trocar câmera']];
let arteFam = '';
const padVivo = () => pads.atual || pads.lista[0] || null;
function drawPad() {
  const p = padVivo(), fam = familia(p), conf = !!configura, ac = document.activeElement?.id;
  if (arteFam !== fam) { arteFam = fam; $('padarte').innerHTML = desenho(fam); }
  $('padarte').classList.toggle('sem', !p);
  txt($('padnome'), conf ? configura.pede > 15 ? `Empurre a alavanca esquerda ${configura.pede === 16 ? 'para a direita' : 'para baixo'}` : `Aperte o botão aceso (${configura.passo + 1} de 16)` : p ? p.nome : 'Nenhum controle encontrado');
  const volta = p ? ` Para sair, segure ${nomeBotao(fam, fam === 'nin' ? 0 : 1)}.` : '';
  txt($('padinfo'), conf ? 'Não tem esse botão? Aperte outro que já usou, ou Pular.' : !p ? 'Conecte por cabo ou Bluetooth e aperte qualquer botão.' : p.origem === 'palpite' ? 'Modelo desconhecido. Aperte os botões: se acender o errado, use Configurar.' + volta : 'Aperte os botões para testar. Se acender o errado, use Configurar.' + volta);
  $('padconf').hidden = conf || !p; $('padesq').hidden = conf || !p || !pads.temSalvo(p); $('padpula').hidden = $('padcancela').hidden = !conf;
  const alvo = conf ? configura.pede : -1;
  $('padarte').querySelectorAll('[data-b]').forEach(g => g.classList.toggle('pede', +g.dataset.b === (alvo > 15 ? 10 : alvo)));
  $('padarte').dataset.vai = alvo === 16 ? 'x' : alvo === 17 ? 'y' : '';
  const box = $('padbinds'); box.textContent = '';
  for (const [a, label] of PAD_ACOES) {
    const par = tag('span', 'par');
    [0, 1].forEach(k => {
      const espera = padCap && padCap[0] === a && padCap[1] === k, b = tag('button', espera ? 'main' : '', espera ? 'Aperte…' : icone(fam, padBinds[a][k]));
      b.id = `pb-${a}-${k}`; b.setAttribute('aria-label', `${label}: ${nomeBotao(fam, padBinds[a][k])}`); b.disabled = !p || conf;
      b.onclick = () => { padCap = [a, k]; soltarPad = true; drawPad(); };
      par.append(b);
    });
    const row = tag('div', 'opt', tag('span', '', label), par); row.dataset.ajuda = 'Escolha e aperte o novo botão do controle. Se ele já tiver uso, os dois trocam de lugar.';
    box.append(row);
  }
  if (ac && document.activeElement?.id !== ac && $('op-controle').contains($(ac))) $(ac).focus();
}
/** acende o desenho; só mexe no que mudou */
function acendePad() {
  const p = padVivo(), svg = $('padarte');
  for (const g of svg.querySelectorAll('[data-b]')) {
    const on = !configura && !!p?.b[g.dataset.b]; if (g.__on !== on) { g.__on = on; g.classList.toggle('on', on); }
    if (g.dataset.s) { const k = g.dataset.s === 'e' ? 0 : 2, v = p && !configura ? `translate(${(p.x[k] * 9).toFixed(1)} ${(p.x[k + 1] * 9).toFixed(1)})` : ''; if (g.__v !== v) { g.__v = v; g.firstElementChild.setAttribute('transform', v); } }
  }
}
function trocaBotao(n) {
  const [a, k] = padCap; padCap = null;
  if (n !== 9 && n < 12) { const velho = padBinds[a][k]; for (const x in padBinds) padBinds[x] = padBinds[x].map(v => v === n ? velho : v); padBinds[a][k] = n; store.set('padbinds', JSON.stringify(padBinds)); }
  soltarPad = true; drawPad();
}
/** cada passo da configuração; devolve true enquanto ela estiver aberta */
function passoConfigura(agora) {
  if (!configura) return false;
  const p = pads.lista.find(x => x.i === configura.i); if (!p) { configura = null; drawPad(); return false; }
  const antes = configura.passo; configura.ler(p.cru, agora);
  if (configura.fim) { const mapa = configura.mapa; configura = null; soltarPad = true; pads.guardar(p, mapa); pads.ler(); aviso('Controle configurado'); drawPad(); $('padconf').focus(); }
  else if (configura.passo !== antes) { beep(1500, 0.05, 'sine', 0.06); drawPad(); }
  return true;
}
function drawDicas() {
  const fam = familia(pads.atual), nin = fam === 'nin', k = (...t) => t.map(x => tag('kbd', '', x));
  const itens = usandoPad ? [[[icone(fam, 'L')], 'Navegar'], [[icone(fam, nin ? 1 : 0)], 'Escolher'], [[icone(fam, nin ? 0 : 1)], 'Voltar']] : [[k('↑', '↓'), 'Navegar'], [k('Enter'), 'Escolher'], [k('Esc'), 'Voltar']];
  $('dicas').replaceChildren(...itens.map(([b, t]) => tag('span', '', ...b, ' ' + t)));
  $('dicas').lastElementChild.id = 'dicavolta'; $('dicavolta').hidden = !$('home').hidden;
}

/* ---------- tutorial: desenhos com pouco texto ---------- */
const T = (x, y, t, size = 18, color = '#fff', anchor = 'middle') => `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" font-weight="700" text-anchor="${anchor}">${t}</text>`;
const cap = (x, y, code) => { if (typeof code !== 'string' || /^L\d$/.test(code)) return `<g transform="translate(${x} ${y}) scale(1.15)">${simbolo(familia(pads.atual), code)}</g>`; const t = keyName(code), w = Math.max(44, t.length * 11 + 20); return `<rect x="${x - w / 2}" y="${y - 22}" width="${w}" height="44" rx="8" fill="#eef2ff" stroke="#8fa0d8" stroke-width="4"/>` + T(x, y + 6, t, 18, '#14204a'); };
const jet = (x, y, color, angle = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${s})"><path d="M38 0 Q30 -9 10 -9 L-34 -6 L-44 -22 L-52 -22 L-50 6 L12 10 Q32 8 38 0Z" fill="${color}"/><path d="M-6 2 L14 2 L-12 26 L-24 26Z" fill="#dbe4ff"/><ellipse cx="6" cy="-9" rx="11" ry="7" fill="#222838"/><rect x="39" y="-17" width="4" height="34" fill="#c9d4f5"/></g>`;
const ball = (x, y, r = 20) => `<g><circle cx="${x}" cy="${y}" r="${r}" fill="#fff4d0"/><path d="M${x - r} ${y}Q${x} ${y - r * .7} ${x + r} ${y}M${x} ${y - r}Q${x + r * .7} ${y} ${x} ${y + r}" stroke="#2455c9" stroke-width="4" fill="none"/></g>`;
const arrow = (d, color = '#f2c14b', dash = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${dash}" marker-end="url(#tip)"/>`;
const court = `<rect y="270" width="300" height="50" fill="#2d5f92"/><rect x="300" y="270" width="300" height="50" fill="#9a5626"/><path d="M300 270V150" stroke="#fff" stroke-width="7"/><path d="M286 160h28M286 185h28M286 210h28M286 235h28" stroke="#fff" stroke-width="2"/>`;
const ring = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="46" ry="13" fill="none" stroke="#f2c14b" stroke-width="7"/>`;
const SLIDES = [
  ['Derrube a bola no lado adversário', () => court + jet(110, 190, '#4a90d2', -20) + ball(185, 145) + arrow('M205 125Q330 0 455 245', '#fff', '4 12') + ball(465, 248) + T(465, 305, 'PONTO!', 26, '#f2c14b') + jet(520, 130, '#dc7a34', 180)],
  ['Pilote o avião', b => jet(300, 160, '#4a90d2', 0, 1.7) + arrow('M300 100V55') + arrow('M300 215V262') + arrow('M205 160H150') + arrow('M395 160H450') + cap(300, 28, b.up) + cap(300, 292, b.down) + cap(95, 160, b.left) + cap(505, 160, b.right)],
  ['Turbo acelera · Freio fecha a curva', b => jet(190, 80, '#4a90d2', 0, 1.3) + `<path d="M118 80L40 62L75 80L30 92Z" fill="#ffd23a"/>` + arrow('M260 80H370') + cap(470, 80, b.boost) + jet(140, 235, '#4a90d2', 0, 1.1) + arrow('M200 235C330 240 330 150 215 160') + cap(470, 215, b.brake) + T(470, 265, 'FREIO', 16) + T(470, 130, 'TURBO', 16)],
  ['Golpe: no alto, vira cortada', b => court + jet(195, 80, '#4a90d2', 22, 1.2) + ball(268, 108, 24) + `<path d="M250 62l10 18 6-22 4 24 18-14-10 22" stroke="#f2c14b" stroke-width="5" fill="none"/>` + arrow('M292 122L435 252') + cap(90, 195, b.dash) + T(90, 245, 'GOLPE', 16)],
  ['O anel mostra onde a bola vai cair', () => court + ball(205, 50) + arrow('M205 85V225', '#fff', '4 12') + ring(205, 280) + jet(85, 225, '#4a90d2', -28) + arrow('M125 208L170 185') + T(85, 305, 'fique atrás', 18, '#f2c14b')],
  ['Até 3 toques por lado', b => court + jet(70, 215, '#4a90d2', -25, .8) + ball(120, 170, 15) + jet(170, 140, '#4a90d2', -35, .8) + ball(215, 90, 15) + arrow('M235 80Q330 30 420 150', '#fff', '4 12') + ball(432, 165, 15) + T(75, 165, '1', 34, '#f2c14b') + T(165, 90, '2', 34, '#f2c14b') + T(255, 55, '3', 34, '#f2c14b') + cap(480, 60, b.cam) + T(480, 110, 'CÂMERA', 16)]
];
let page = 0;
function slide(step_) {
  page = (page + step_ + SLIDES.length) % SLIDES.length;
  const [title, art] = SLIDES[page];
  $('slidetitle').textContent = title;
  $('art').innerHTML = `<svg viewBox="0 0 600 320" role="img" aria-label="${title}"><defs><marker id="tip" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="3.4" markerHeight="3.4" orient="auto"><path d="M0 0L10 5L0 10Z" fill="context-stroke"/></marker></defs>${art(usandoPad ? { up: 'L0', down: 'L1', left: 'L2', right: 'L3', boost: padBinds.boost[0], brake: padBinds.brake[0], dash: padBinds.dash[0], cam: padBinds.cam[0] } : binds[0])}</svg>`;
  $('dots').replaceChildren(...SLIDES.map((_, i) => tag('i', i === page ? 'on' : '')));
}

const click = (id, fn) => $(id).onclick = () => { $(id).blur(); fn(); };
for (const e of ['pointerdown', 'keydown']) addEventListener(e, initAudio, true);
addEventListener('click', e => { if (e.target.closest?.('button')) beep(660, 0.07, 'triangle', 0.12); });
let hovered = null;
addEventListener('pointerover', e => { const b = e.target.closest?.('button,.opt'); if (b && b !== hovered) beep(1500, 0.025, 'sine', 0.035); hovered = b; });
for (const id of ['replays', 'play', 'private', 'bot', 'online', 'custom', 'tutorial', 'options']) click('go-' + id, () => screen(id));
for (const n of [1, 2, 3]) click('mm' + n, () => findMatch(n));
click('qcancel', leave);
click('reconectar', reconectar);
click('desistir', () => { if (V?.s) ficouDeFora('Você desistiu da partida'); else largarPainel(); });
click('again', again);
click('endsave', () => saveReplay());
click('endwatch', () => startReplay(rec));
click('psave', () => saveReplay());
click('rlast', () => startReplay(rec));
click('ropen', () => $('rfile').click());
$('rfile').onchange = async () => {
  const file = $('rfile').files[0]; $('rfile').value = '';
  if (!file) return;
  try { if (file.size > 30e6) throw 0; startReplay(parseReplay(await file.text())); }
  catch { $('rerr').textContent = 'Esse arquivo não é um replay válido do Aero Vôlei.'; }
};
click('rplay', toggleReplay);
click('rexit', leave);
click('rsave', () => saveReplay(rp?.data));
click('rvideo', startVideo);
$('rseek').oninput = () => { if (rp) { rp.t = $('rseek').value / RATE; rp.last = +$('rseek').value; } };
$('rseek').onchange = () => $('rseek').blur();
$('rspeed').onchange = () => { if (rp) rp.speed = +$('rspeed').value; $('rspeed').blur(); };
$('rview').onchange = () => { if (rp) { rp.view = +$('rview').value; cams[0].userData = {}; } $('rview').blur(); };
click('endmenu', leave);
$('name').value = store.get('name', ''); $('name').onchange = () => store.set('name', $('name').value.trim());
document.querySelectorAll('.back').forEach(b => b.onclick = back);
click('solo', () => { if (V?.s) return; if (mm) leave(); startLocal(false); });
click('duo', () => { if (V?.s) return; if (mm) leave(); startLocal(true); });
click('host', () => { if (!peer && !mm && !V?.s) hostRoom(); });
click('join', () => { if (!peer && !mm && !V?.s) joinRoom(); });
click('start', startOnline);
click('swap', () => { if (hostConn) hostConn.send({ k: 'team' }); else if (canJoin(1 - lobby.hostTeam)) { lobby.hostTeam = 1 - lobby.hostTeam; syncLobby(); } });
click('quit', leave);
click('leave', () => { leave(); screen('private'); });
click('resume', () => { $('pause').hidden = true; lockMouse(); });
$('copiar').onclick = async () => {
  const label = $('copiar').lastElementChild;
  try { await navigator.clipboard.writeText(code); label.textContent = 'Copiado'; } catch { getSelection().selectAllChildren($('code')); label.textContent = 'Use Ctrl+C'; }
  setTimeout(() => label.textContent = 'Copiar', 1800);
};
$('ctrl').value = ctrl; $('camsel').value = camOn[0] ? '1' : '0'; $('sens').value = sens;
$('ctrl').onchange = () => { ctrl = $('ctrl').value; store.set('ctrl', ctrl); $('ctrl').blur(); };
$('camsel').onchange = () => { camOn[0] = $('camsel').value === '1'; store.set('cam', $('camsel').value); $('camsel').blur(); };
$('sens').oninput = () => { sens = +$('sens').value; store.set('sens', sens); };
click('popt', () => { optionsFromPause = true; $('pause').hidden = true; $('menu').hidden = false; screen('options'); });
click('prev', () => slide(-1));
click('next', () => slide(1));
for (const i of [0, 1]) { click('cp' + i, () => { editing = i; drawCustom(); showPreview(); }); click('kp' + i, () => { bindPlayer = i; capture = null; drawBinds(); }); }
for (const [k, label] of TABS) {
  const b = document.createElement('button'); b.id = 'tab-' + k; b.textContent = label; $('tabs').append(b);
  click('tab-' + k, () => { tab = k; $('choices').scrollTop = 0; drawCustom(); });
}
click('rnd', () => {
  const skin = mySkin(editing), n = { paint: COLORS.length, tips: COLORS.length, ring: COLORS.length, cockpit: COCKPITS.length, decal: DECALS.length };
  for (const k in n) skin[k] = Math.random() * n[k] | 0;
  skin.turbo = 1 + (Math.random() * (COLORS.length - 1) | 0);
  store.set('skin' + editing, JSON.stringify(skin)); drawCustom(); showPreview();
});
click('std', () => { skins[editing] = { ...DEFAULT_SKIN }; store.set('skin' + editing, JSON.stringify(skins[editing])); drawCustom(); showPreview(); });
for (const k of ['b', 'o']) {
  const sel = $(k + 'map');
  for (const id of MAP_IDS) sel.add(new Option(MAPS[id].name, id));
  sel.value = store.get('map', 'random'); if (!sel.value) sel.value = 'random';
  sel.onchange = () => { store.set('map', sel.value); $(k === 'b' ? 'omap' : 'bmap').value = sel.value;
    // o mapa escolhido aparece na hora atrás do menu
    if (sel.value !== 'random' && mode === 'menu') setup(makeGame({ size: 2, diff: 1, target: 99, map: sel.value }), []);
  };
}
click('reset', () => { binds = DEFAULTS.map(d => ({ ...d })); saveBinds(); drawBinds(); });
for (const k of ['master', 'sfx', 'music', 'engine']) {
  $('v' + k).value = audio[k];
  $('v' + k).oninput = () => { audio[k] = +$('v' + k).value; store.set('v' + k, audio[k]); applyVolume(); };
}
$('vsfx').onchange = () => beep(440, 0.2, 'triangle', 0.25);
$('mute').checked = muted;
$('mute').onchange = () => { muted = $('mute').checked; store.set('mute', muted ? '1' : '0'); applyVolume(); };
$('inv').checked = invert;
$('inv').onchange = () => { invert = $('inv').checked; store.set('inv', invert ? '1' : '0'); };
$('name').value = store.get('name', '');

/* ---------- opções: abas, vídeo e tela ---------- */
let optShown = 'video';
function optTab(id) {
  optShown = id; capture = padCap = configura = null; txt($('ajuda'), '');
  for (const t of ['video', 'audio', 'pilotar', 'controle']) { $('op-' + t).hidden = t !== id; $('ot-' + t).classList.toggle('main', t === id); }
  if (id === 'video') drawVideo(); if (id === 'pilotar') drawBinds(); if (id === 'controle') drawPad();
  document.querySelectorAll('#options input[type=range]').forEach(fillRange);
}
for (const t of ['video', 'audio', 'pilotar', 'controle']) $('ot-' + t).onclick = () => optTab(t);
$('padconf').onclick = () => { const p = padVivo(); if (!p) return; configura = criarConfiguracao(p.cru); configura.i = p.i; padCap = null; drawPad(); };
$('padpula').onclick = () => { configura?.pular(); passoConfigura(performance.now()); if (configura) drawPad(); };
$('padcancela').onclick = () => { configura = null; soltarPad = true; drawPad(); };
$('padesq').onclick = () => { const p = padVivo(); if (p) { pads.guardar(p, null); pads.ler(); drawPad(); $('padconf').focus(); } };
$('padreset').onclick = () => { padBinds = structuredClone(PAD_PADRAO); store.set('padbinds', JSON.stringify(padBinds)); padCap = null; drawPad(); };
$('glifos').value = glifos; if (!$('glifos').value) $('glifos').value = glifos = 'auto';
$('glifos').onchange = () => { glifos = $('glifos').value; store.set('glifos', glifos); drawPad(); drawDicas(); };
$('vibra').checked = vibra; $('vibra').onchange = () => { vibra = $('vibra').checked; store.set('vibra', vibra ? '1' : '0'); if (vibra) pads.vibrar(padVivo(), 0.7, 200); };
$('zona').value = Math.round(pads.zona * 100); $('zona').oninput = () => { pads.zona = $('zona').value / 100; store.set('zona', $('zona').value); };
$('paddono').value = pads.inverterDono ? '1' : '0'; $('paddono').onchange = () => { pads.inverterDono = $('paddono').value === '1'; store.set('paddono', $('paddono').value); };
const LEVELS = { auto: ['Automático', 'Escolhe a qualidade pelo seu PC e baixa sozinho se o jogo ficar lento.'], baixo: ['Baixo', 'O mais leve: para PC sem placa de vídeo.'], medio: ['Médio', 'Equilíbrio entre beleza e velocidade.'], alto: ['Alto', 'Sombras e brilho das luzes, para PC com placa de vídeo.'], ultra: ['Ultra', 'Tudo no máximo, com imagem mais nítida. Pede uma placa de vídeo boa.'], manual: ['Personalizado', 'Suas escolhas abaixo.'] };
const VHELP = {
  resolucao: 'Nitidez da imagem. É o que mais pesa: se o jogo travar, baixe esta primeiro.', sombras: 'Sombras dos aviões e do cenário no chão.', brilho: 'Luz suave em volta do que brilha, como o turbo.',
  bordas: 'Tira o serrilhado das bordas.', cenario: 'Quantidade de detalhes em volta da quadra.', plateia: 'Público nas arquibancadas.', particulas: 'Faíscas dos golpes e rastro dos aviões.', fps: 'Limitar deixa o PC mais frio e silencioso.'
};
for (const k of ['auto', ...Object.keys(NIVEIS), 'manual']) {
  const b = tag('button', '', LEVELS[k][0]); b.id = 'vn-' + k; b.dataset.ajuda = LEVELS[k][1]; $('niveis').append(b);
  b.onclick = () => { cfgVideo.nivel(k); drawVideo(); };
}
for (const [k, label, values] of OPCOES) {
  const sel = tag('select', ''), name = tag('label', '', label), row = tag('div', 'opt', name, tag('span', 'sel', sel));
  sel.id = name.htmlFor = 'vo-' + k; row.dataset.ajuda = VHELP[k] || '';
  values.forEach(([v, text]) => sel.add(new Option(text, v)));
  sel.onchange = () => { cfgVideo.mudar(k, +sel.value); drawVideo(); };
  $('vopts').append(row);
}
function drawVideo() {
  for (const k in LEVELS) $('vn-' + k).classList.toggle('main', cfgVideo.modo === k);
  $('vn-manual').hidden = cfgVideo.modo !== 'manual';
  const now = cfgVideo.atual;
  // no automático a resolução pode estar entre dois valores da lista: mostra o mais próximo
  for (const [k, , values] of OPCOES) $('vo-' + k).value = values.reduce((a, b) => Math.abs(b[0] - now[k]) < Math.abs(a[0] - now[k]) ? b : a)[0];
}
for (const ev of ['pointerover', 'focusin']) $('options').addEventListener(ev, e => { const h = e.target.closest('[data-ajuda]'); txt($('ajuda'), h ? h.dataset.ajuda : ''); });
$('cheia').onchange = async () => {
  try {
    if ($('cheia').checked) { await document.documentElement.requestFullscreen(); await navigator.keyboard?.lock?.(['Escape']); } // assim o Esc abre a pausa em vez de sair da tela cheia
    else await document.exitFullscreen();
  } catch { }
  $('cheia').checked = !!document.fullscreenElement;
};
document.addEventListener('fullscreenchange', () => { $('cheia').checked = !!document.fullscreenElement; });
$('verfps').checked = showFps; $('fps').hidden = !showFps;
$('verfps').onchange = () => { showFps = $('verfps').checked; store.set('verfps', showFps ? '1' : '0'); $('fps').hidden = !showFps; fpsN = 0; fpsAt = performance.now(); };

/* ---------- controles visuais: setas nas listas e preenchimento das barras ---------- */
function fillRange(el) {
  const v = (el.value - el.min) / (el.max - el.min || 1) * 100 + '%';
  if (el.__v === v) return;
  el.__v = v; el.style.setProperty('--v', v);
  const out = el.nextElementSibling; if (out?.tagName === 'OUTPUT') out.textContent = el.value;
}
addEventListener('input', e => { if (e.target.type === 'range') fillRange(e.target); });
function cycle(sel, dir) {
  sel.selectedIndex = (sel.selectedIndex + dir + sel.length) % sel.length;
  sel.dispatchEvent(new Event('change', { bubbles: true }));
}
document.querySelectorAll('.sel').forEach(box => {
  const sel = box.firstElementChild, arrow_ = (dir, icon, name) => {
    const b = tag('button', ''); b.innerHTML = `<svg class="i"><use href="#i-${icon}"/></svg>`; b.tabIndex = -1; b.setAttribute('aria-label', name);
    b.onclick = () => { b.blur(); cycle(sel, dir); }; return b;
  };
  sel.before(arrow_(-1, 'volta', 'Anterior')); sel.after(arrow_(1, 'vai', 'Próximo'));
});

/* ---------- menus pelo teclado e pelo controle ---------- */
let byKeys = false; // só marca o item escolhido quando a pessoa não está usando o mouse
addEventListener('pointerdown', () => { byKeys = false; }, true);
const topScreen = () => ['end', 'pause', 'lobby', 'menu'].map($).find(e => !e.hidden);
const options_ = root => [...root.querySelectorAll('button,select,input,#replaybar *')].filter(e => !e.disabled && e.tabIndex >= 0 && e.offsetParent !== null && e.id !== 'name');
function focusFirst() {
  if (!byKeys) return;
  const root = topScreen(); if (!root || playing()) return;
  const all = options_(root); (all.find(e => e.id === 'reconectar') || all.find(e => e.matches('.abas .main')) || all.find(e => !e.closest('.head') && !e.closest('#tocando') && !e.closest('#queue') && !e.closest('#volta')) || all[0])?.focus();
}
/** vai para o item mais próximo naquela direção */
function moveFocus(dx, dy) {
  const root = topScreen(); if (!root) return;
  byKeys = true;
  const cur = document.activeElement, all = options_(root);
  if (!root.contains(cur) || cur === document.body) { focusFirst(); return; }
  if (dx && cur.tagName === 'SELECT') { cycle(cur, dx); return; }
  if (dx && cur.type === 'range') { cur.value = +cur.value + dx * (cur.max - cur.min) / 20; for (const t of ['input', 'change']) cur.dispatchEvent(new Event(t, { bubbles: true })); return; }
  const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
  const col = cur.closest('.duas>div'); // para cima e para baixo não pula de coluna
  let best = null, score = Infinity;
  for (const e of all) {
    if (e === cur) continue;
    const b = e.getBoundingClientRect(), x = b.left + b.width / 2 - ax, y = b.top + b.height / 2 - ay, ahead = dx ? x * dx : y * dy;
    // distância de lado conta só o que falta para os dois se alinharem
    const off = dx ? Math.max(0, Math.abs(y) - (a.height + b.height) / 2) : Math.max(0, Math.abs(x) - (a.width + b.width) / 2);
    if (ahead < 4) continue;
    const d = ahead + off * (dx ? 3 : 0.15) + Math.abs(dx ? y : x) * 0.05 + (dy && e.closest('.duas>div') !== col ? 400 : 0);
    if (d < score) { score = d; best = e; }
  }
  if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); beep(1500, 0.025, 'sine', 0.035); }
}
addEventListener('keydown', e => {
  if (capture || playing() || mode === 'replay' || e.defaultPrevented) return;
  const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.code];
  if (e.code === 'Enter') byKeys = true;
  if (!d || (d[0] && (e.target.type === 'text' || !$('tutorial').hidden))) return; // no tutorial as setas dos lados trocam de página
  e.preventDefault(); moveFocus(...d);
});
let padHeld = '', padAt = 0;
/** LB e RB passam as abas da tela aberta (ou as páginas do tutorial) */
function mudaAba(dir) {
  if (!$('tutorial').hidden && !$('menu').hidden) { slide(dir); return; }
  const abas = [...(topScreen()?.querySelectorAll('.abas') || [])].find(e => e.offsetParent !== null), bs = abas && [...abas.children].filter(e => e.offsetParent !== null), n = bs?.findIndex(e => e.classList.contains('main')) ?? -1;
  if (n >= 0) { const b = bs[(n + dir + bs.length) % bs.length]; b.click(); b.focus(); }
}
function replayPad(act) {
  if (act === 'a') toggleReplay(); else if (act === 'b' || act === 'start') leave();
  else if (act === 'left' || act === 'right') { const fim = (rp.data.frames.length - 1) / RATE; rp.t = Math.max(0, Math.min(fim, rp.t + (act === 'left' ? -3 : 3))); rp.last = Math.floor(rp.t * RATE); }
  else if (act === 'l' || act === 'r') cycle($('rview'), act === 'l' ? -1 : 1);
}
setInterval(() => { // controle nos menus: direcional ou alavanca anda, A escolhe, B volta (no Nintendo, invertidos como no console), LB/RB trocam de aba, Start pausa
  if (document.hidden) return;
  const now = performance.now(), lista = pads.ler(now);
  if (!$('op-controle').hidden && !$('menu').hidden && !$('options').hidden) acendePad();
  if (!lista.length) { padHeld = ''; return; }
  if (passoConfigura(now)) return;
  if (now < padEspera) return;
  if (soltarPad) { if (lista.some(p => p.b.some(Boolean))) return; soltarPad = false; }
  if (padCap) { for (const p of lista) { const n = p.b.indexOf(true); if (n >= 0) { trocaBotao(n); break; } } return; }
  const jogando = playing();
  let act = '';
  for (const p of lista) {
    const b = p.b, [x, y] = [p.x[0], p.x[1]], nin = familia(p) === 'nin';
    act = b[9] ? 'start' : jogando ? '' : b[nin ? 1 : 0] ? 'a' : b[nin ? 0 : 1] ? 'b' : b[4] ? 'l' : b[5] ? 'r' : b[12] || y < -0.6 ? 'up' : b[13] || y > 0.6 ? 'down' : b[14] || x < -0.6 ? 'left' : b[15] || x > 0.6 ? 'right' : '';
    if (act) break;
  }
  // na aba Controle a pessoa aperta tudo para testar: LB/RB não trocam de aba e só segurar o B volta
  if (/^(b|l|r)$/.test(act) && !$('op-controle').hidden && topScreen() === $('menu') && !$('options').hidden) {
    if (padHeld !== act) { padHeld = act; padAt = now + 700; trocouAparelho(true); }
    else if (act === 'b' && now > padAt) { soltarPad = true; padHeld = ''; escape(); }
    return;
  }
  const again_ = act === padHeld;
  if (!act || (again_ && (now < padAt || /^(a|b|l|r|start)$/.test(act)))) { padHeld = act; return; }
  padHeld = act; padAt = now + (again_ ? 130 : 380); byKeys = true;
  trocouAparelho(true); if (!again_) initAudio();
  if (mode === 'replay') { replayPad(act); return; }
  if (act === 'start') { if (mode !== 'menu' && mode !== 'lobby') { usaPad[0] ||= mine.length < 2; soltarPad = true; escape(); } }
  else if (act === 'a') { const el = document.activeElement; if (topScreen()?.contains(el)) { if (el.tagName === 'SELECT') cycle(el, 1); else el.click(); } else focusFirst(); }
  else if (act === 'b') escape();
  else if (act === 'l' || act === 'r') mudaAba(act === 'l' ? -1 : 1);
  else moveFocus(...{ up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[act]);
}, 40);
drawDicas();

/* ---------- garagem: arrastar gira o avião ---------- */
$('menu').addEventListener('pointerdown', e => {
  if (e.target !== $('menu') || $('custom').hidden) return;
  const move = m => { spin += m.movementX * 0.01; }, stop = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', stop); };
  addEventListener('pointermove', move); addEventListener('pointerup', stop);
});

// na página publicada a conexão direta entre jogadores é bloqueada: esconde o online
if (window.claude) { $('netbox').hidden = true; $('noonline').hidden = false; $('go-play').hidden = true; }
drawProfile();
aplicarVideo(cfgVideo.atual);
leave();
window.__avolei = { get game() { return game; }, get mode() { return mode; }, get rede() { return { P, V, mudo, peer, conns }; }, music, pads, video: cfgVideo, info: renderer.info, scene, gfx, set foto(f) { foto = f; } };
requestAnimationFrame(frame);
// a abertura sai quando as letras e o primeiro quadro estão prontos
Promise.race([Promise.all(['italic 800', '600'].map(f => document.fonts.load(f + ' 20px "Barlow Condensed"'))), new Promise(r => setTimeout(r, 1500))]).catch(() => { }).then(() => requestAnimationFrame(() => requestAnimationFrame(() => {
  $('abertura').classList.add('fim'); setTimeout(() => $('abertura').remove(), 600);
})));
