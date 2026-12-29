import * as THREE from 'three';
import { Peer } from 'peerjs';
import { A, makeGame, step, predict, sideOf, forward } from './sim.js';
import { TEAM, COLORS, DECALS, COCKPITS, DEFAULT_SKIN, cleanSkin, decalCanvas, planeMesh, disposeObject, hexCss } from './skins.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildBall, buildNet } from './court.js';
import { MAPS, MAP_IDS, pickMap, setMap, updateMap } from './maps.js';

const $ = id => document.getElementById(id);
const store = { get(k, d) { try { return localStorage.getItem('avolei.' + k) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('avolei.' + k, v); } catch { } } };

/* ---------- cena ---------- */
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.4;
scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x9a94a8, 1.5));
const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(20, 50, 10); scene.add(sun);
const fill = new THREE.DirectionalLight(0xffffff, 0.7); fill.position.set(-15, 20, -40); scene.add(fill); // para o time do outro lado não ficar escuro

const mat = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o });
const glow = (color, o = {}) => new THREE.MeshBasicMaterial({ color, ...o });
function add(geo, m, x = 0, y = 0, z = 0, parent = scene) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; }
function lines(pts, color, opacity = 1) {
  const geo = new THREE.BufferGeometry().setFromPoints(pts.map(p => new THREE.Vector3(...p)));
  const l = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity }));
  scene.add(l); return l;
}
{ // arena
  const { HW, HL, H, NET } = A;
  for (const t of [0, 1]) {
    const s = sideOf(t);
    add(new THREE.PlaneGeometry(HW * 2, HL), mat(t ? 0x3a2317 : 0x142a4d), 0, 0, -s * HL / 2).rotation.x = -Math.PI / 2;
    const c = TEAM[t], z = -s * HL, p = [];
    for (let x = -HW; x <= HW; x += 6.5) p.push([x, 0, z], [x, H, z]);
    for (let y = 0; y <= H; y += 8) p.push([-HW, y, z], [HW, y, z]);
    for (const x of [-HW, HW]) { for (let y = 0; y <= H; y += 8) p.push([x, y, 0], [x, y, z]); for (let k = 0; k <= 4; k++) p.push([x, 0, z * k / 4], [x, H, z * k / 4]); }
    lines(p, c, 0.6);
    const f = [];
    for (let x = -HW; x <= HW; x += 6.5) f.push([x, 0.03, 0], [x, 0.03, z]);
    for (let k = 1; k <= 6; k++) f.push([-HW, 0.03, z * k / 6], [HW, 0.03, z * k / 6]);
    lines(f, c, 0.45);
  }
  buildNet(scene, HW, NET);
}
const ballMesh = buildBall(A.BR); scene.add(ballMesh);
const flat = (geo, color, opacity) => { const m = add(geo, glow(color, { transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; return m; };
const shadow = flat(new THREE.CircleGeometry(A.BR, 28), 0x000000, 0.5);
const landing = flat(new THREE.RingGeometry(2.3, 3.1, 36), 0xffe14a, 0.95);
const drop = lines([[0, 0, 0], [0, 1, 0]], 0xffffff, 0.3);

let meshes = [];
const sparks = [];
function burst(x, y, z, color, n) {
  for (let i = 0; i < n; i++) {
    const m = add(new THREE.IcosahedronGeometry(0.22, 1), glow(color), x, y, z);
    sparks.push({ m, v: new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(30), t: 0.4 + Math.random() * 0.4 });
  }
}

/* ---------- som ---------- */
const audio = { master: +store.get('vmaster', 80), sfx: +store.get('vsfx', 80), music: +store.get('vmusic', 40), engine: +store.get('vengine', 30) };
let actx, gains, engine, muted = store.get('mute', '0') === '1';
function applyVolume() {
  if (!actx) return;
  gains.master.gain.value = muted ? 0 : audio.master / 100;
  for (const k of ['sfx', 'music']) gains[k].gain.value = audio[k] / 100;
}
function initAudio() {
  if (actx) { actx.resume(); return; }
  try { actx = new AudioContext(); } catch { return; }
  gains = { master: actx.createGain(), sfx: actx.createGain(), music: actx.createGain(), engine: actx.createGain() };
  gains.master.connect(actx.destination);
  for (const k of ['sfx', 'music', 'engine']) gains[k].connect(gains.master);
  const o = actx.createOscillator(), f = actx.createBiquadFilter();
  o.type = 'sawtooth'; o.frequency.value = 60; f.type = 'lowpass'; f.frequency.value = 300;
  o.connect(f).connect(gains.engine); o.start(); engine = o;
  gains.engine.gain.value = 0;
  applyVolume();
  setInterval(music, 100);
}
function note(freq, at, dur, type, vol, out, slide = 0) {
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, at);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), at + dur);
  g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.001, at + dur);
  o.connect(g).connect(out); o.start(at); o.stop(at + dur);
}
function beep(freq, dur, type = 'sine', vol = 0.15, slide = 0) { if (actx) note(freq, actx.currentTime, dur, type, vol, gains.sfx, slide); }
// música: baixo e arpejo sobre quatro acordes
const CHORDS = [[110, 220, 261.6, 329.6], [87.3, 174.6, 220, 261.6], [130.8, 261.6, 329.6, 392], [98, 196, 246.9, 293.7]];
let beat = 0, nextAt = 0;
function music() {
  if (!actx || actx.state !== 'running') return;
  if (nextAt < actx.currentTime) nextAt = actx.currentTime + 0.05;
  while (nextAt < actx.currentTime + 0.3) {
    const c = CHORDS[(beat >> 3) % 4];
    if (beat % 2 === 0) note(c[0], nextAt, 0.28, 'triangle', 0.22, gains.music);
    note(c[1 + [0, 1, 2, 1][beat % 4]] * 2, nextAt, 0.16, 'square', 0.035, gains.music);
    beat++; nextAt += 0.2;
  }
}
function fx(e) {
  if (e.e === 'hit') { beep(420, 0.12, 'triangle', 0.25, -200); burst(e.x, e.y, e.z, TEAM[e.team], 8); }
  if (e.e === 'smash') { beep(220, 0.3, 'sawtooth', 0.2, -160); burst(e.x, e.y, e.z, 0xffffff, 22); }
  if (e.e === 'point') { beep(520, 0.5, 'square', 0.12, 500); burst(e.x, e.y, e.z, TEAM[e.team], 60); }
  if (e.e === 'go') beep(880, 0.2, 'square', 0.1);
}

/* ---------- controles ---------- */
const ACTIONS = [['up', 'Subir'], ['down', 'Descer'], ['left', 'Virar à esquerda'], ['right', 'Virar à direita'], ['boost', 'Turbo'], ['brake', 'Freio'], ['dash', 'Golpe'], ['cam', 'Trocar câmera']];
const DEFAULTS = [
  { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', boost: 'Space', brake: 'ShiftLeft', dash: 'KeyE', cam: 'KeyV' },
  { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', boost: 'Enter', brake: 'ShiftRight', dash: 'Period', cam: 'Slash' }
];
function loadBinds() {
  const b = DEFAULTS.map(d => ({ ...d }));
  try { const s = JSON.parse(store.get('binds', '')); s.forEach((o, i) => ACTIONS.forEach(([a]) => { if (typeof o?.[a] === 'string') b[i][a] = o[a]; })); } catch { }
  return b;
}
let binds = loadBinds(), capture = null, bindPlayer = 0;
const saveBinds = () => store.set('binds', JSON.stringify(binds));
const NAMES = { Space: 'Espaço', ShiftLeft: 'Shift esq.', ShiftRight: 'Shift dir.', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Enter: 'Enter', Period: '.', Comma: ',', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Tab: 'Tab', CapsLock: 'Caps', Backspace: 'Apagar', Mouse0: 'Clique esq.', Mouse1: 'Botão do meio', Mouse2: 'Clique dir.' };
const keyName = c => NAMES[c] || c.replace(/^Key|^Digit/, '').replace('Numpad', 'Num ');
const keys = new Set(), pressed = new Set(), camOn = [store.get('cam', '1') === '1', true];
let invert = store.get('inv', '0') === '1';
const playing = () => (mode === 'local' || mode === 'host' || mode === 'client') && $('pause').hidden && $('menu').hidden;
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
function onKey(code) {
  pressed.add(code); keys.add(code);
  binds.forEach((b, i) => { if (b.cam === code) toggleCam(i); });
}
function toggleCam(i) {
  camOn[i] = !camOn[i];
  if (i === 0) { store.set('cam', camOn[0] ? '1' : '0'); $('camsel').value = camOn[0] ? '1' : '0'; aim.x = aim.y = 0; }
}
addEventListener('keydown', e => {
  if (capture) {
    e.preventDefault(); e.stopPropagation();
    if (!/^(Control|Alt|Meta|OS|F\d)/.test(e.code) && e.code !== 'KeyM') setBind(e.code);
    return;
  }
  if (e.target.tagName === 'INPUT' && e.target.type === 'text') return;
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
  if (capture) { e.preventDefault(); e.stopPropagation(); setBind('Mouse' + e.button); return; }
  if (e.target !== $('c') || !playing()) return;
  if (mouseMode()) {
    if (e.button === 1) e.preventDefault();
    if (!locked() && game.state !== 'over') { lockMouse(); return; } // o primeiro clique só prende o mouse
    if (e.button === 1 && !Object.values(binds[0]).includes('Mouse1')) toggleCam(0);
  }
  onKey('Mouse' + e.button);
}, true);
addEventListener('mouseup', e => keys.delete('Mouse' + e.button));
addEventListener('contextmenu', e => e.preventDefault());
const down = (...c) => c.some(k => keys.has(k));
const padPrev = [false, false];
function readInput(idx, solo) {
  const b = binds[idx], mineKeys = Object.values(b);
  // jogando sozinho, as teclas de direção do jogador 2 também servem, se estiverem livres
  const held = a => down(b[a]) || (solo && /up|down|left|right/.test(a) && !mineKeys.includes(binds[1][a]) && down(binds[1][a]));
  const i = {
    turn: (held('right') ? 1 : 0) - (held('left') ? 1 : 0),
    climb: (held('up') ? 1 : 0) - (held('down') ? 1 : 0),
    boost: down(b.boost), brake: down(b.brake), dash: pressed.has(b.dash)
  };
  let pad;
  try { pad = [...(navigator.getGamepads?.() || [])].filter(Boolean)[idx]; } catch { } // alguns visualizadores proíbem o controle
  if (pad) {
    const btn = n => pad.buttons[n]?.pressed, ax = n => Math.abs(pad.axes[n] || 0) > 0.18 ? pad.axes[n] : 0;
    i.turn = i.turn || ax(0); i.climb = i.climb || -ax(1);
    i.boost = i.boost || btn(0) || btn(7); i.brake = i.brake || btn(1) || btn(6);
    const d = btn(2) || btn(5); if (d && !padPrev[idx]) i.dash = true; padPrev[idx] = d;
  }
  if (invert) i.climb = -i.climb;
  if (idx === 0 && mouseMode() && game && playing()) {
    const m = mouseSteer();
    i.turn = i.turn || m.turn; i.climb = i.climb || m.climb; // teclado e controle continuam valendo por cima
    i.boost = i.boost || down('Mouse2'); i.dash = i.dash || pressed.has('Mouse0');
  }
  return i;
}

/* ---------- mouse (estilo simulador de combate): o mouse aponta, o avião segue a mira ----------
   Câmera na bola: a mira anda pela tela. Câmera livre: o mouse gira a câmera e o avião vai para onde ela olha. */
let ctrl = store.get('ctrl', 'keys'), sens = +store.get('sens', 100), unlockedAt = 0;
const aim = { x: 0, y: 0, yaw: 0, pitch: 0 };
const mouseMode = () => ctrl === 'mouse';
const locked = () => document.pointerLockElement === $('c');
function lockMouse() {
  if (!mouseMode() || locked()) return;
  try { $('c').requestPointerLock()?.catch?.(() => { }); } catch { } // sem gesto do jogador o navegador recusa: aí é só clicar
}
function freeLock() { if (document.pointerLockElement) document.exitPointerLock(); }
function resetAim(p) { aim.x = aim.y = aim.pitch = 0; aim.yaw = p.yaw; }
document.addEventListener('pointerlockchange', () => {
  // com o mouse preso, o Esc só solta o mouse: abre o menu de pausa junto
  if (!locked() && mouseMode() && playing() && game.state !== 'over') { unlockedAt = performance.now(); $('pause').hidden = false; keys.clear(); }
});
addEventListener('mousemove', e => {
  if (!locked() || !playing()) return;
  const s = sens / 100;
  if (camOn[0]) {
    aim.x = Math.max(-0.95, Math.min(0.95, aim.x + e.movementX * s * 2 * cams.length / innerWidth));
    aim.y = Math.max(-0.95, Math.min(0.95, aim.y - e.movementY * s * 2 / innerHeight * (invert ? -1 : 1)));
  } else {
    aim.yaw -= e.movementX * s * 0.0025;
    aim.pitch = Math.max(-1.15, Math.min(1.15, aim.pitch - e.movementY * s * 0.0025 * (invert ? -1 : 1)));
  }
});
const ray = new THREE.Vector3(), goal = new THREE.Vector3();
/** transforma a mira em comandos de curva e subida para o avião */
function mouseSteer() {
  const p = game.planes[mine[0]], cam = cams[0];
  let yaw = aim.yaw, pitch = aim.pitch;
  if (camOn[0]) {
    ray.set(aim.x, aim.y, 0.5).unproject(cam).sub(cam.position).normalize();
    goal.copy(cam.position).addScaledVector(ray, Math.max(20, cam.position.distanceTo(ballMesh.position)));
    const dx = goal.x - p.x, dy = goal.y - p.y, dz = goal.z - p.z;
    yaw = Math.atan2(dx, dz); pitch = Math.atan2(dy, Math.hypot(dx, dz));
    aim.yaw = yaw; aim.pitch = Math.max(-1.15, Math.min(1.15, pitch)); // ao soltar a câmera, continua de onde estava
  }
  const err = Math.atan2(Math.sin(yaw - p.yaw), Math.cos(yaw - p.yaw));
  return { turn: Math.max(-1, Math.min(1, -err * 3)), climb: Math.max(-1, Math.min(1, pitch / 1.15)) };
}
const marker = new THREE.Vector3();
function drawAim() {
  const on = mouseMode() && playing() && game.state !== 'over';
  $('aim').hidden = $('nose').hidden = !on;
  if (!on) return;
  const cam = cams[0], w = innerWidth / cams.length, p = game.planes[mine[0]], pos = meshes[mine[0]].g.position;
  cam.updateMatrixWorld();
  const place = (el, x, y) => { el.style.left = (x + 1) / 2 * w + 'px'; el.style.top = (1 - y) / 2 * innerHeight + 'px'; };
  const project = (el, f) => { marker.set(pos.x + f.x * 24, pos.y + f.y * 24, pos.z + f.z * 24).project(cam); el.hidden = marker.z > 1; place(el, marker.x, marker.y); };
  project($('nose'), forward(p));
  if (camOn[0]) place($('aim'), aim.x, aim.y); else project($('aim'), forward(aim));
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
  renderer.setSize(innerWidth, innerHeight);
  cams.forEach(c => { c.aspect = innerWidth / innerHeight / cams.length; c.updateProjectionMatrix(); });
}
addEventListener('resize', resize);
function setup(g, myIds) {
  meshes.forEach(m => { scene.remove(m.g); disposeObject(m.g); });
  game = g; mine = myIds; shown = g;
  meshes = g.planes.map(p => { const m = planeMesh(p.team, myIds.includes(p.id), p.skin); scene.add(m.g); return m; });
  setMap(scene, g.cfg.map);
  cams = (myIds.length ? myIds : [null]).map(() => new THREE.PerspectiveCamera(68, 1, 0.5, 400));
  cams.forEach((c, i) => { const p = g.planes[myIds[i] ?? 0]; c.position.set(p.x, 14, p.z - sideOf(p.team) * 14); });
  $('p2name').hidden = $('boost2').hidden = myIds.length < 2;
  keys.clear(); pressed.clear();
  resize();
  if (myIds.length) { resetAim(g.planes[myIds[0]]); lockMouse(); }
}
function show(id) { for (const s of ['menu', 'lobby']) $(s).hidden = s !== id; $('pause').hidden = true; $('hud').hidden = id !== null; capture = null; }
function startLocal(two) {
  const o = opts('b');
  const g = makeGame(o);
  g.planes[0].human = 'p1'; g.planes[0].skin = mySkin(0);
  const ids = [0];
  if (two) { // coop: mesmo time se houver vaga; senão, um contra o outro
    const id = $('vs2').value === 'coop' && o.size > 1 ? 1 : o.size;
    g.planes[id].human = 'p2'; g.planes[id].skin = mySkin(1); ids.push(id);
  }
  mode = 'local'; show(null); setup(g, ids);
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
const PREFIX = 'avolei-v1-';
function netError(text) { leave(); screen('online'); $('err').textContent = text; }
function leave() {
  freeLock();
  const p = peer; peer = null; conns = []; hostConn = null; lobby = []; netInputs = {};
  p?.destroy();
  mode = 'menu'; show('menu'); screen('home');
  setup(makeGame({ size: 2, diff: 1, target: 99, map: pickMap('random', false) }), []);
}
function drawLobby(list, code, host) {
  $('code').textContent = code;
  const ul = $('players'); ul.textContent = '';
  list.forEach(x => { const li = document.createElement('li'); li.className = 't' + x.team; li.textContent = `${x.name} — ${x.team ? 'Laranja' : 'Azul'}`; ul.append(li); });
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
  netName = $('name').value.trim() || 'Piloto'; store.set('name', netName);
  $('err').textContent = 'Criando sala…';
  code = Array.from({ length: 5 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.random() * 31 | 0]).join('');
  peer = new Peer(PREFIX + code, peerOpts());
  peer.on('open', () => { $('err').textContent = ''; mode = 'lobby'; lobby = []; lobby.hostTeam = 0; show('lobby'); syncLobby(); });
  peer.on('error', e => netError('Falha de conexão (' + e.type + '). Confira a internet e tente de novo.'));
  peer.on('connection', c => {
    c.on('data', d => {
      c.seen = performance.now();
      if (!d || typeof d !== 'object') return;
      if (d.k === 'hi') {
        if (mode !== 'lobby' || conns.length >= 5) { c.send({ k: 'no', why: mode !== 'lobby' ? 'A partida já começou.' : 'Sala cheia.' }); return; }
        c.pname = String(d.name).slice(0, 14); c.skin = cleanSkin(d.skin);
        const n = [0, 1].map(t => roster().filter(x => x.team === t).length);
        c.team = n[1] <= n[0] ? 1 : 0;
        conns.push(c); syncLobby();
      }
      if (d.k === 'team' && mode === 'lobby' && canJoin(1 - c.team)) { c.team = 1 - c.team; syncLobby(); }
      if (d.k === 'in' && c.pid !== undefined) {
        const prev = netInputs[c.pid], i = d.i || {};
        netInputs[c.pid] = { turn: +i.turn || 0, climb: +i.climb || 0, boost: !!i.boost, brake: !!i.brake, dash: !!i.dash || !!prev?.dash };
      }
    });
    c.on('close', () => drop_(c));
  });
}
function drop_(c) {
  if (!conns.includes(c)) return;
  conns = conns.filter(x => x !== c);
  if (mode === 'lobby') syncLobby();
  else if (game?.planes[c.pid]) { game.planes[c.pid].human = null; delete netInputs[c.pid]; } // vira bot
  c.close();
}
let lastSnap = 0;
function joinRoom() {
  netName = $('name').value.trim() || 'Piloto'; store.set('name', netName);
  code = $('joincode').value.trim().toUpperCase();
  if (code.length !== 5) { $('err').textContent = 'Digite o código de 5 caracteres.'; return; }
  $('err').textContent = 'Conectando…';
  peer = new Peer(peerOpts());
  const fail = setTimeout(() => { if (mode === 'menu' && peer) netError('Não consegui conectar. Confira o código; algumas redes bloqueiam conexão direta.'); }, 15000);
  peer.on('error', e => netError(e.type === 'peer-unavailable' ? 'Sala não encontrada.' : 'Falha de conexão (' + e.type + ').'));
  peer.on('open', () => {
    const c = peer.connect(PREFIX + code, { serialization: 'json' });
    hostConn = c;
    c.on('open', () => c.send({ k: 'hi', name: netName, skin: mySkin(0) }));
    c.on('close', () => { if (peer) netError('O anfitrião saiu da sala.'); });
    c.on('data', d => {
      clearTimeout(fail);
      if (d.k === 'no') netError(d.why);
      if (d.k === 'lobby') { $('err').textContent = ''; mode = 'lobby'; show('lobby'); drawLobby(d.list, code, false); }
      if (d.k === 'start') { lastSnap = performance.now(); mode = 'client'; show(null); setup(d.g, [d.you]); }
      if (d.k === 's' && mode === 'client') { lastSnap = performance.now(); applySnap(d); }
    });
  });
}
function startOnline() {
  if (mode !== 'lobby') return;
  conns.filter(c => !c.open).forEach(drop_); // quem caiu na sala de espera não ocupa vaga
  const o = opts('o');
  const humans = [{ c: null, team: lobby.hostTeam ? 1 : 0, name: 'host', skin: mySkin(0) },
    ...conns.map(c => ({ c, team: c.team ? 1 : 0, name: c.pname || 'Piloto', skin: c.skin }))];
  o.size = Math.max(+o.size || 2, ...[0, 1].map(t => humans.filter(h => h.team === t).length));
  const g = makeGame(o);
  let myId = 0;
  for (const h of humans) {
    // nunca fica sem avião: se o time estiver cheio, senta em qualquer vaga livre
    const p = g.planes.find(p => p.team === h.team && !p.human) || g.planes.find(p => !p.human);
    if (!p) continue;
    p.human = h.name; p.skin = h.skin;
    if (h.c) h.c.pid = p.id; else myId = p.id;
  }
  netInputs = {}; mode = 'host'; show(null); setup(g, [myId]);
  conns.forEach(c => { c.seen = performance.now(); c.send({ k: 'start', g, you: c.pid }); });
}
const r2 = v => Math.round(v * 100) / 100;
function snapshot() {
  const b = game.ball;
  return {
    k: 's', b: [b.x, b.y, b.z, b.vx, b.vy, b.vz].map(r2),
    p: game.planes.map(p => [p.x, p.y, p.z, p.yaw, p.pitch, p.roll, p.vx, p.vy, p.vz, p.boost, p.boosting ? 1 : 0].map(r2)),
    sc: game.score, st: game.state, tm: r2(game.timer), tc: game.touches, sd: game.side, w: game.winner, m: game.msg
  };
}
let outEvents = [];
function applySnap(d) {
  const g = game;
  [g.ball.x, g.ball.y, g.ball.z, g.ball.vx, g.ball.vy, g.ball.vz] = d.b;
  d.p.forEach((a, i) => { const p = g.planes[i];[p.x, p.y, p.z, p.yaw, p.pitch, p.roll, p.vx, p.vy, p.vz, p.boost, p.boosting] = a; });
  g.score = d.sc; g.state = d.st; g.timer = d.tm; g.touches = d.tc; g.side = d.sd; g.winner = d.w; g.msg = d.m;
  (d.ev || []).forEach(fx);
}

/* ---------- laço da simulação ----------
   É chamado a cada quadro desenhado. O worker e o timer são reservas para a aba em segundo plano:
   alguns navegadores e visualizadores bloqueiam o worker sem avisar. */
let last = performance.now(), acc = 0, sendAcc = 0, dashLatch = [false, false];
function tick() {
  const now = performance.now();
  acc += Math.min(0.25, (now - last) / 1000); last = now;
  // queda sem aviso: quem ficar mudo sai da partida
  if (mode === 'host') conns.forEach(c => { if (c.pid !== undefined && now - (c.seen || 0) > 8000) drop_(c); });
  if (mode === 'client' && now - lastSnap > 6000) { netError('Perdi a conexão com o anfitrião.'); return; }
  const paused = mode === 'local' && !$('pause').hidden;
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
    step(game, 1 / 60, inputs);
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
let lastState = '';
let preview = null;
function showPreview() {
  if (preview) { scene.remove(preview.g); disposeObject(preview.g); }
  preview = planeMesh(0, false, mySkin(editing));
  preview.g.children.at(-1).visible = false; // sem o marcador de time na vitrine
  preview.g.position.set(0, 60, 0); preview.g.scale.setScalar(1.6); scene.add(preview.g);
}
let prevT = performance.now();
/* PC fraco: se o jogo ficar abaixo de ~45 quadros por segundo, reduz a resolução aos poucos */
let slowSum = 0, slowN = 0, quality = Math.min(devicePixelRatio, 1.5);
function watchQuality(ms) {
  if (document.hidden || ms > 250) return; // aba em segundo plano não conta
  slowSum += ms; slowN++;
  if (slowSum < 3000) return;
  if (slowSum / slowN > 22 && quality > 0.7) { quality = Math.max(0.7, quality * 0.8); renderer.setPixelRatio(quality); renderer.setSize(innerWidth, innerHeight); }
  slowSum = slowN = 0;
}
function frame(now) {
  requestAnimationFrame(frame);
  tick();
  watchQuality(now - prevT);
  const dt = Math.min(0.05, (now - prevT) / 1000); prevT = now;
  const g = game;
  if (!g) return;
  updateMap(dt, now);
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
  });
  const bp = ballMesh.position;
  shadow.position.set(bp.x, 0.05, bp.z);
  drop.position.set(bp.x, 0, bp.z); drop.scale.y = Math.max(0.01, bp.y - A.BR);
  const path = g.state === 'play' || g.state === 'countdown' ? predict(b, 5) : [];
  const end = path[path.length - 1];
  landing.visible = !!end;
  if (end) { landing.position.set(end.x, 0.08, end.z); landing.scale.setScalar(1 + Math.sin(now / 120) * 0.1); }
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i]; s.t -= dt; s.v.y -= 20 * dt; s.m.position.addScaledVector(s.v, dt);
    if (s.t <= 0) { scene.remove(s.m); s.m.geometry.dispose(); s.m.material.dispose(); sparks.splice(i, 1); }
  }
  const w = innerWidth / cams.length;
  renderer.setScissorTest(true);
  cams.forEach((cam, i) => {
    const custom = mode === 'menu' && !$('custom').hidden && !$('menu').hidden;
    if (preview) preview.g.visible = custom;
    if (custom) {
      preview.g.rotation.y = tab === 'cockpit' ? Math.sin(now / 1300) * 0.9 : tab === 'turbo' || tab === 'ring' ? Math.PI * 0.68 + Math.sin(now / 1500) * 0.35 : now / 1800;
      preview.prop.rotation.z += dt * 30; preview.anim(now / 1000);
      preview.flame.visible = tab === 'turbo'; preview.flame.scale.y = 0.8 + Math.random() * 0.4;
      const zoom = tab === 'cockpit' ? 0.75 : 1;
      cam.position.set(0, 60 + (tab === 'decal' ? 9 : 4.8) * zoom, (tab === 'decal' ? 8 : 12.5) * zoom);
      // o avião fica na metade livre da tela, ao lado do painel
      cam.lookAt(innerWidth > 900 ? -5.5 : 0, innerWidth > 900 ? 60 : 56, 0);
    } else if (mode === 'menu' || mode === 'lobby') {
      cam.position.set(Math.sin(now / 9000) * 55, 28, Math.cos(now / 9000) * 55);
      cam.lookAt(0, 8, 0);
    } else {
      const p = g.planes[mine[i]], pos = meshes[mine[i]].g.position;
      const look = tmp2;
      const ballCam = camOn[i];
      const freeAim = !ballCam && i === 0 && mouseMode();
      if (ballCam) look.copy(bp).sub(pos); else { const f = forward(freeAim ? aim : p); look.set(f.x, f.y, f.z); }
      look.y = ballCam ? look.y : look.y * 0.5;
      if (ballCam) look.z += sideOf(p.team) * 5; // evita a câmera girar quando a bola está bem em cima
      const flatLen = Math.hypot(look.x, look.z) || 1;
      // câmera atrás do avião, alinhada com a bola (ou com o nariz)
      tmp.set(pos.x - look.x / flatLen * 13, pos.y + 5.5, pos.z - look.z / flatLen * 13);
      tmp.y = Math.max(2.5, tmp.y - (ballCam ? Math.max(0, look.y) * 0.25 : look.y * 5));
      const f = freeAim && forward(aim);
      // câmera livre no mouse: olha exatamente para onde a mira aponta, para ela ficar no centro da tela
      if (f) tmp.set(pos.x - f.x * 13, Math.max(2.5, pos.y - f.y * 13 + 4), pos.z - f.z * 13);
      cam.position.lerp(tmp, 1 - Math.exp(-dt * 9));
      const near = 8 - cam.position.distanceTo(bp); // a bola não pode tapar a tela
      if (near > 0) cam.position.addScaledVector(tmp.copy(cam.position).sub(bp).normalize(), near);
      if (ballCam) look.copy(bp).lerp(pos, 0.4); else look.set(pos.x + look.x * 10, pos.y + look.y * 10 + 1, pos.z + look.z * 10);
      if (f) look.set(cam.position.x + f.x * 40, cam.position.y + f.y * 40 - 1.5, cam.position.z + f.z * 40);
      cam.lookAt(look);
    }
    renderer.setViewport(i * w, 0, w, innerHeight); renderer.setScissor(i * w, 0, w, innerHeight);
    renderer.render(scene, cam);
  });
  drawAim();
  hud(g);
}
function steerHint() {
  if (mouseMode()) return !locked() ? 'Clique na tela para controlar com o mouse' : `${camOn[0] ? 'Câmera na bola' : 'Câmera livre'} (${keyName(binds[0].cam)} ou botão do meio) · Clique: golpe · Botão direito: turbo · Esc menu`;
  return `${camOn[0] ? 'Câmera na bola' : 'Câmera no avião'} (${keyName(binds[0].cam)}) · Esc menu`;
}
function hud(g) {
  if (g.state === 'countdown' && lastState !== 'countdown' && mine.length) resetAim(g.planes[mine[0]]);
  if (g.state === 'over' && locked()) freeLock();
  lastState = g.state;
  if (engine) {
    const p = mode !== 'menu' && mode !== 'lobby' && g.state !== 'over' && $('pause').hidden && g.planes[mine[0]];
    gains.engine.gain.value = p ? audio.engine / 1500 : 0;
    if (p) engine.frequency.value = 45 + Math.hypot(p.vx, p.vy, p.vz) * 3;
  }
  if (mode === 'menu' || mode === 'lobby') return;
  $('s0').textContent = g.score[0]; $('s1').textContent = g.score[1];
  $('touch').textContent = g.cfg.touchRule && g.state === 'play' ? `Toques ${g.side ? 'Laranja' : 'Azul'}: ${g.touches}/3` : '';
  let big = '', small = '';
  if (g.state === 'countdown') { big = String(Math.ceil(g.timer)); small = `${MAPS[g.cfg.map]?.name ?? ''} · Não deixe a bola cair no seu lado`; }
  if (g.state === 'point') { big = 'PONTO ' + (g.serveTo ? 'AZUL' : 'LARANJA'); small = g.msg; }
  if (g.state === 'over') { big = (g.winner ? 'LARANJA' : 'AZUL') + ' VENCEU!'; small = 'Aperte Esc para voltar ao menu'; }
  $('big').textContent = big; $('small').textContent = small;
  $('cam').textContent = steerHint();
  mine.forEach((id, i) => $('boost' + (i + 1)).firstElementChild.style.width = g.planes[id].boost + '%');
}

/* ---------- menus ---------- */
const SCREENS = ['home', 'bot', 'online', 'custom', 'tutorial', 'options'];
let optionsFromPause = false;
function screen(id) {
  capture = null; $('err').textContent = '';
  for (const s of SCREENS) $(s).hidden = s !== id;
  $('menu').classList.toggle('side', id === 'custom');
  if (id === 'custom') { drawCustom(); showPreview(); }
  if (id === 'tutorial') { page = 0; slide(0); }
  if (id === 'options') drawBinds();
}
function back() {
  if (optionsFromPause) { optionsFromPause = false; capture = null; $('menu').hidden = true; $('pause').hidden = false; keys.clear(); return; }
  screen('home');
}
function escape() {
  if (performance.now() - unlockedAt < 300) return;
  if (mode === 'menu') { if (!$('menu').hidden && $('home').hidden) back(); return; }
  if (mode === 'lobby') return;
  if (optionsFromPause) { back(); return; }
  $('pause').hidden = !$('pause').hidden; keys.clear();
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
    btn.onclick = () => choose(value);
    box.append(btn); return btn;
  };
  if (tab === 'cockpit') COCKPITS.forEach(([icon, name], i) => { const b = option(i, name), e = document.createElement('b'); e.textContent = icon; b.append(e, name); });
  else if (tab === 'decal') DECALS.forEach(([name], i) => {
    const b = option(i, name);
    if (i) { const cv = document.createElement('canvas'); cv.width = cv.height = 64; cv.getContext('2d').drawImage(decalCanvas(i), 0, 0, 64, 64); b.append(cv); } else b.textContent = '✕';
  });
  else COLORS.forEach(([name, hex], i) => {
    if (tab === 'turbo' && hex === null) return;
    const b = option(i, name); b.classList.add('sw');
    b.style.background = hex === null ? 'linear-gradient(135deg,#2f8bff 50%,#ff7a1a 50%)' : hexCss(hex);
  });
  box.scrollTop = scroll;
  const names = { cockpit: COCKPITS[skin.cockpit][1], decal: DECALS[skin.decal][0] };
  $('choicename').textContent = `${TABS.find(t => t[0] === tab)[2]}: ${names[tab] ?? COLORS[skin[tab]][0]}`;
  for (const i of [0, 1]) $('cp' + i).classList.toggle('main', editing === i);
  for (const [k] of TABS) $('tab-' + k).classList.toggle('main', tab === k);
}
function drawBinds() {
  const box = $('binds'); box.textContent = '';
  for (const [a, label] of ACTIONS) {
    const name = document.createElement('span'); name.textContent = label;
    const btn = document.createElement('button'), waiting = capture && capture[1] === a;
    btn.textContent = waiting ? 'Aperte uma tecla…' : keyName(binds[bindPlayer][a]);
    btn.id = 'bind-' + a; if (waiting) btn.className = 'main';
    btn.onclick = () => { capture = [bindPlayer, a]; drawBinds(); };
    box.append(name, btn);
  }
  for (const i of [0, 1]) $('kp' + i).classList.toggle('main', bindPlayer === i);
}

/* ---------- tutorial: desenhos com pouco texto ---------- */
const T = (x, y, t, size = 18, color = '#fff', anchor = 'middle') => `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" font-weight="700" text-anchor="${anchor}">${t}</text>`;
const cap = (x, y, code) => { const t = keyName(code), w = Math.max(44, t.length * 11 + 20); return `<rect x="${x - w / 2}" y="${y - 22}" width="${w}" height="44" rx="8" fill="#eef2ff" stroke="#8fa0d8" stroke-width="4"/>` + T(x, y + 6, t, 18, '#14204a'); };
const jet = (x, y, color, angle = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${s})"><path d="M38 0 Q30 -9 10 -9 L-34 -6 L-44 -22 L-52 -22 L-50 6 L12 10 Q32 8 38 0Z" fill="${color}"/><path d="M-6 2 L14 2 L-12 26 L-24 26Z" fill="#dbe4ff"/><ellipse cx="6" cy="-9" rx="11" ry="7" fill="#222838"/><rect x="39" y="-17" width="4" height="34" fill="#c9d4f5"/></g>`;
const ball = (x, y, r = 20) => `<g><circle cx="${x}" cy="${y}" r="${r}" fill="#fff4d0"/><path d="M${x - r} ${y}Q${x} ${y - r * .7} ${x + r} ${y}M${x} ${y - r}Q${x + r * .7} ${y} ${x} ${y + r}" stroke="#2455c9" stroke-width="4" fill="none"/></g>`;
const arrow = (d, color = '#ffe14a', dash = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${dash}" marker-end="url(#tip)"/>`;
const court = `<rect y="270" width="300" height="50" fill="#1b3f73"/><rect x="300" y="270" width="300" height="50" fill="#6b3a1c"/><path d="M300 270V150" stroke="#fff" stroke-width="7"/><path d="M286 160h28M286 185h28M286 210h28M286 235h28" stroke="#fff" stroke-width="2"/>`;
const ring = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="46" ry="13" fill="none" stroke="#ffe14a" stroke-width="7"/>`;
const SLIDES = [
  ['Derrube a bola no lado adversário', () => court + jet(110, 190, '#2f8bff', -20) + ball(185, 145) + arrow('M205 125Q330 0 455 245', '#fff', '4 12') + ball(465, 248) + T(465, 305, 'PONTO!', 26, '#ffe14a') + jet(520, 130, '#ff7a1a', 180)],
  ['Pilote o avião', b => jet(300, 160, '#2f8bff', 0, 1.7) + arrow('M300 100V55') + arrow('M300 215V262') + arrow('M205 160H150') + arrow('M395 160H450') + cap(300, 28, b.up) + cap(300, 292, b.down) + cap(95, 160, b.left) + cap(505, 160, b.right)],
  ['Turbo acelera · Freio fecha a curva', b => jet(190, 80, '#2f8bff', 0, 1.3) + `<path d="M118 80L40 62L75 80L30 92Z" fill="#ffd23a"/>` + arrow('M260 80H370') + cap(470, 80, b.boost) + jet(140, 235, '#2f8bff', 0, 1.1) + arrow('M200 235C330 240 330 150 215 160') + cap(470, 215, b.brake) + T(470, 265, 'FREIO', 16) + T(470, 130, 'TURBO', 16)],
  ['Golpe: no alto, vira cortada', b => court + jet(195, 80, '#2f8bff', 22, 1.2) + ball(268, 108, 24) + `<path d="M250 62l10 18 6-22 4 24 18-14-10 22" stroke="#ffe14a" stroke-width="5" fill="none"/>` + arrow('M292 122L435 252') + cap(90, 195, b.dash) + T(90, 245, 'GOLPE', 16)],
  ['O anel mostra onde a bola vai cair', () => court + ball(205, 50) + arrow('M205 85V225', '#fff', '4 12') + ring(205, 280) + jet(85, 225, '#2f8bff', -28) + arrow('M125 208L170 185') + T(85, 305, 'fique atrás', 18, '#ffe14a')],
  ['Até 3 toques por lado', b => court + jet(70, 215, '#2f8bff', -25, .8) + ball(120, 170, 15) + jet(170, 140, '#2f8bff', -35, .8) + ball(215, 90, 15) + arrow('M235 80Q330 30 420 150', '#fff', '4 12') + ball(432, 165, 15) + T(75, 165, '1', 34, '#ffe14a') + T(165, 90, '2', 34, '#ffe14a') + T(255, 55, '3', 34, '#ffe14a') + cap(480, 60, b.cam) + T(480, 110, 'CÂMERA', 16)]
];
let page = 0;
function slide(step_) {
  page = (page + step_ + SLIDES.length) % SLIDES.length;
  const [title, art] = SLIDES[page];
  $('slidetitle').textContent = title;
  $('art').innerHTML = `<svg viewBox="0 0 600 320" role="img" aria-label="${title}"><defs><marker id="tip" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="3.4" markerHeight="3.4" orient="auto"><path d="M0 0L10 5L0 10Z" fill="context-stroke"/></marker></defs>${art(binds[0])}</svg>`;
  $('dots').textContent = SLIDES.map((_, i) => (i === page ? '●' : '○')).join(' ');
}

const click = (id, fn) => $(id).onclick = () => { $(id).blur(); fn(); };
addEventListener('pointerdown', initAudio, true);
addEventListener('click', e => { if (e.target.tagName === 'BUTTON') beep(660, 0.07, 'triangle', 0.12); });
for (const id of ['bot', 'online', 'custom', 'tutorial', 'options']) click('go-' + id, () => screen(id));
document.querySelectorAll('.back').forEach(b => b.onclick = back);
click('solo', () => startLocal(false));
click('duo', () => startLocal(true));
click('host', () => { if (!peer) hostRoom(); });
click('join', () => { if (!peer) joinRoom(); });
click('start', startOnline);
click('swap', () => { if (hostConn) hostConn.send({ k: 'team' }); else if (canJoin(1 - lobby.hostTeam)) { lobby.hostTeam = 1 - lobby.hostTeam; syncLobby(); } });
click('quit', leave);
click('leave', () => { leave(); screen('online'); });
click('resume', () => { $('pause').hidden = true; lockMouse(); });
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
  sel.onchange = () => { store.set('map', sel.value); $(k === 'b' ? 'omap' : 'bmap').value = sel.value; };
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

// na página publicada a conexão direta entre jogadores é bloqueada: esconde o online
if (window.claude) { $('netbox').hidden = true; $('noonline').hidden = false; }
leave();
window.__avolei = { get game() { return game; }, get mode() { return mode; } };
requestAnimationFrame(frame);
