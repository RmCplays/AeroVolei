import * as THREE from 'three';
import { Peer } from 'peerjs';
import { A, makeGame, step, predict, sideOf, forward } from './sim.js';

const $ = id => document.getElementById(id);
const store = { get(k, d) { try { return localStorage.getItem('avolei.' + k) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('avolei.' + k, v); } catch { } } };
const TEAM = [0x2f8bff, 0xff7a1a];

/* ---------- cena ---------- */
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b1430);
scene.fog = new THREE.Fog(0x0b1430, 90, 230);
scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x1a2040, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(20, 50, 10); scene.add(sun);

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
    lines(p, c, 0.35);
    const f = [];
    for (let x = -HW; x <= HW; x += 6.5) f.push([x, 0.03, 0], [x, 0.03, z]);
    for (let k = 1; k <= 6; k++) f.push([-HW, 0.03, z * k / 6], [HW, 0.03, z * k / 6]);
    lines(f, c, 0.45);
  }
  const n = [];
  for (let x = -HW; x <= HW; x += 2) n.push([x, 0, 0], [x, NET, 0]);
  for (let y = 0; y <= NET; y += 1.5) n.push([-HW, y, 0], [HW, y, 0]);
  lines(n, 0xffffff, 0.55);
  add(new THREE.BoxGeometry(HW * 2, 0.5, 0.5), glow(0xffffff), 0, NET, 0);
  for (const x of [-HW, HW]) add(new THREE.CylinderGeometry(0.5, 0.5, NET + 1, 10), glow(0xffd84a), x, (NET + 1) / 2, 0);
  const stars = [];
  for (let i = 0; i < 500; i++) { const a = Math.random() * 6.283, r = 130 + Math.random() * 60; stars.push(new THREE.Vector3(Math.cos(a) * r, Math.random() * 100 - 10, Math.sin(a) * r)); }
  scene.add(new THREE.Points(new THREE.BufferGeometry().setFromPoints(stars), new THREE.PointsMaterial({ color: 0x9db4ff, size: 0.8, fog: false })));
}
const ballMesh = new THREE.Group(); scene.add(ballMesh);
add(new THREE.IcosahedronGeometry(A.BR, 2), mat(0xfff4d0, { emissive: 0x443a20, flatShading: true }), 0, 0, 0, ballMesh);
for (const r of [[0, 0, 0], [Math.PI / 2, 0, 0], [0, Math.PI / 2, 0]]) add(new THREE.TorusGeometry(A.BR * 1.01, 0.12, 6, 40), glow(0x2455c9), 0, 0, 0, ballMesh).rotation.set(...r);
const flat = (geo, color, opacity) => { const m = add(geo, glow(color, { transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; return m; };
const shadow = flat(new THREE.CircleGeometry(A.BR, 28), 0x000000, 0.5);
const landing = flat(new THREE.RingGeometry(2.3, 3.1, 36), 0xffe14a, 0.95);
const drop = lines([[0, 0, 0], [0, 1, 0]], 0xffffff, 0.3);

function planeMesh(team, mine) {
  const g = new THREE.Group(), body = mat(TEAM[team]), white = mat(0xe8eefc), dark = mat(0x222838);
  add(new THREE.CylinderGeometry(0.55, 0.3, 3, 10), body, 0, 0, -0.1, g).rotation.x = Math.PI / 2;
  add(new THREE.ConeGeometry(0.55, 0.9, 10), white, 0, 0, 1.85, g).rotation.x = Math.PI / 2;
  add(new THREE.BoxGeometry(4.6, 0.16, 1.1), body, 0, 0, 0.25, g);
  for (const x of [-2.25, 2.25]) add(new THREE.BoxGeometry(0.3, 0.2, 1.15), white, x, 0, 0.25, g);
  add(new THREE.BoxGeometry(1.8, 0.12, 0.6), white, 0, 0, -1.45, g);
  add(new THREE.BoxGeometry(0.14, 0.9, 0.7), body, 0, 0.5, -1.45, g);
  add(new THREE.SphereGeometry(0.42, 10, 8), dark, 0, 0.42, 0.5, g);
  const prop = add(new THREE.BoxGeometry(2, 0.14, 0.06), dark, 0, 0, 2.35, g);
  const flame = add(new THREE.ConeGeometry(0.42, 2.6, 10), glow(0xffd23a, { transparent: true, opacity: 0.9 }), 0, 0, -2.9, g);
  flame.rotation.x = -Math.PI / 2;
  if (mine) add(new THREE.ConeGeometry(0.45, 0.8, 4), glow(0x6dff9a), 0, 2.3, 0, g).rotation.x = Math.PI;
  g.scale.setScalar(1.05); g.rotation.order = 'YXZ'; scene.add(g);
  return { g, prop, flame };
}
let meshes = [];
const sparks = [];
function burst(x, y, z, color, n) {
  for (let i = 0; i < n; i++) {
    const m = add(new THREE.BoxGeometry(0.35, 0.35, 0.35), glow(color), x, y, z);
    sparks.push({ m, v: new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(30), t: 0.4 + Math.random() * 0.4 });
  }
}

/* ---------- som ---------- */
let actx, muted = store.get('mute', '0') === '1';
function beep(freq, dur, type = 'sine', vol = 0.15, slide = 0) {
  if (muted || !actx) return;
  const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(actx.destination); o.start(); o.stop(t + dur);
}
function fx(e) {
  if (e.e === 'hit') { beep(420, 0.12, 'triangle', 0.25, -200); burst(e.x, e.y, e.z, TEAM[e.team], 8); }
  if (e.e === 'smash') { beep(220, 0.3, 'sawtooth', 0.2, -160); burst(e.x, e.y, e.z, 0xffffff, 22); }
  if (e.e === 'point') { beep(520, 0.5, 'square', 0.12, 500); burst(e.x, e.y, e.z, TEAM[e.team], 60); }
  if (e.e === 'go') beep(880, 0.2, 'square', 0.1);
}

/* ---------- controles ---------- */
const keys = new Set(), pressed = new Set();
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  if (mode !== 'menu' && /^(Arrow|Space|Enter|Numpad|Period)/.test(e.code)) e.preventDefault();
  if (!e.repeat) pressed.add(e.code);
  keys.add(e.code);
  if (e.code === 'KeyV') ballCam = !ballCam;
  if (e.code === 'KeyM') { muted = !muted; store.set('mute', muted ? '1' : '0'); }
  if (e.code === 'Escape' && mode !== 'menu') $('pause').hidden = !$('pause').hidden;
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
$('c').addEventListener('mousedown', e => { if (e.button === 0) pressed.add('Mouse'); });
let ballCam = true, invert = store.get('inv', '0') === '1';
const down = (...c) => c.some(k => keys.has(k)), tap = (...c) => c.some(k => pressed.has(k));
function readInput(idx, solo) {
  const L = idx === 0, K = (a, b) => down(a) || (solo && down(b));
  const i = L ? {
    turn: (K('KeyD', 'ArrowRight') ? 1 : 0) - (K('KeyA', 'ArrowLeft') ? 1 : 0),
    climb: (K('KeyW', 'ArrowUp') ? 1 : 0) - (K('KeyS', 'ArrowDown') ? 1 : 0),
    boost: down('Space'), brake: down('ShiftLeft') || (solo && down('ShiftRight')), dash: tap('KeyE', 'Mouse')
  } : {
    turn: (down('ArrowRight') ? 1 : 0) - (down('ArrowLeft') ? 1 : 0),
    climb: (down('ArrowUp') ? 1 : 0) - (down('ArrowDown') ? 1 : 0),
    boost: down('Enter', 'NumpadEnter'), brake: down('ShiftRight'), dash: tap('Period', 'Numpad0')
  };
  let pad;
  try { pad = [...(navigator.getGamepads?.() || [])].filter(Boolean)[idx]; } catch { } // alguns visualizadores proíbem o controle
  if (pad) {
    const b = n => pad.buttons[n]?.pressed, ax = n => Math.abs(pad.axes[n] || 0) > 0.18 ? pad.axes[n] : 0;
    i.turn = i.turn || ax(0); i.climb = i.climb || -ax(1);
    i.boost = i.boost || b(0) || b(7); i.brake = i.brake || b(1) || b(6);
    const d = b(2) || b(5); if (d && !padPrev[idx]) i.dash = true; padPrev[idx] = d;
  }
  if (invert) i.climb = -i.climb;
  return i;
}
const padPrev = [false, false];

/* ---------- partida ---------- */
let mode = 'menu', game = null, mine = [], cams = [], netInputs = {}, shown = null;
function opts() { return { size: +$('size').value, target: +$('target').value, diff: +$('diff').value, touchRule: $('rule').checked }; }
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  cams.forEach(c => { c.aspect = innerWidth / innerHeight / cams.length; c.updateProjectionMatrix(); });
}
addEventListener('resize', resize);
function setup(g, myIds) {
  meshes.forEach(m => scene.remove(m.g));
  game = g; mine = myIds; shown = g;
  meshes = g.planes.map(p => planeMesh(p.team, myIds.includes(p.id)));
  cams = (myIds.length ? myIds : [null]).map(() => new THREE.PerspectiveCamera(68, 1, 0.5, 400));
  cams.forEach((c, i) => { const p = g.planes[myIds[i] ?? 0]; c.position.set(p.x, 14, p.z - sideOf(p.team) * 14); });
  $('p2name').hidden = $('boost2').hidden = myIds.length < 2;
  resize();
}
function show(id) { for (const s of ['menu', 'lobby']) $(s).hidden = s !== id; $('pause').hidden = true; $('hud').hidden = id !== null; }
function startLocal(two) {
  const o = opts();
  const g = makeGame(o);
  g.planes[0].human = 'p1';
  const ids = [0];
  if (two) { // coop: mesmo time se houver vaga; senão, um contra o outro
    const id = $('vs2').value === 'coop' && o.size > 1 ? 1 : o.size;
    g.planes[id].human = 'p2'; ids.push(id);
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
function netError(text) { leave(); $('err').textContent = text; }
function leave() {
  const p = peer; peer = null; conns = []; hostConn = null; lobby = []; netInputs = {};
  p?.destroy();
  mode = 'menu'; show('menu');
  setup(makeGame({ size: 2, diff: 1, target: 99 }), []);
}
function drawLobby(list, code, host) {
  $('code').textContent = code;
  const ul = $('players'); ul.textContent = '';
  list.forEach(x => { const li = document.createElement('li'); li.className = 't' + x.team; li.textContent = `${x.name} — ${x.team ? 'Laranja' : 'Azul'}`; ul.append(li); });
  $('start').hidden = !host; $('wait').hidden = host;
}
let code = '';
function roster() { return [{ name: netName + ' (anfitrião)', team: lobby.hostTeam }, ...conns.map(c => ({ name: c.pname, team: c.team }))]; }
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
        c.pname = String(d.name).slice(0, 14);
        const n = [0, 1].map(t => roster().filter(x => x.team === t).length);
        c.team = n[1] <= n[0] ? 1 : 0;
        conns.push(c); syncLobby();
      }
      if (d.k === 'team' && mode === 'lobby') { c.team = c.team ? 0 : 1; syncLobby(); }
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
  else if (game && c.pid !== undefined) { game.planes[c.pid].human = null; delete netInputs[c.pid]; } // vira bot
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
    c.on('open', () => c.send({ k: 'hi', name: netName }));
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
  const o = opts(), list = roster();
  o.size = Math.max(o.size, ...[0, 1].map(t => list.filter(x => x.team === t).length));
  const g = makeGame(o), used = [0, 0];
  const seat = team => g.planes.find(p => p.team === team && p.slot === used[team]++);
  const me = seat(lobby.hostTeam); me.human = 'host';
  conns.forEach(c => { const p = seat(c.team); p.human = c.pname; c.pid = p.id; });
  netInputs = {}; mode = 'host'; show(null); setup(g, [me.id]);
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
    if (mode === 'menu' && game.state === 'over') setup(makeGame({ size: 2, diff: 1, target: 99 }), []);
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
let prevT = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  tick();
  const dt = Math.min(0.05, (now - prevT) / 1000); prevT = now;
  const g = game;
  if (!g) return;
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
    if (mode === 'menu' || mode === 'lobby') {
      cam.position.set(Math.sin(now / 9000) * 55, 28, Math.cos(now / 9000) * 55);
      cam.lookAt(0, 8, 0);
    } else {
      const p = g.planes[mine[i]], pos = meshes[mine[i]].g.position;
      const look = tmp2;
      if (ballCam) look.copy(bp).sub(pos); else { const f = forward(p); look.set(f.x, f.y, f.z); }
      look.y = ballCam ? look.y : look.y * 0.5;
      if (ballCam) look.z += sideOf(p.team) * 5; // evita a câmera girar quando a bola está bem em cima
      const flatLen = Math.hypot(look.x, look.z) || 1;
      // câmera atrás do avião, alinhada com a bola (ou com o nariz)
      tmp.set(pos.x - look.x / flatLen * 13, pos.y + 5.5, pos.z - look.z / flatLen * 13);
      tmp.y = Math.max(2.5, tmp.y - (ballCam ? Math.max(0, look.y) * 0.25 : look.y * 5));
      cam.position.lerp(tmp, 1 - Math.exp(-dt * 9));
      const near = 8 - cam.position.distanceTo(bp); // a bola não pode tapar a tela
      if (near > 0) cam.position.addScaledVector(tmp.copy(cam.position).sub(bp).normalize(), near);
      if (ballCam) look.copy(bp).lerp(pos, 0.4); else look.set(pos.x + look.x * 10, pos.y + look.y * 10 + 1, pos.z + look.z * 10);
      cam.lookAt(look);
    }
    renderer.setViewport(i * w, 0, w, innerHeight); renderer.setScissor(i * w, 0, w, innerHeight);
    renderer.render(scene, cam);
  });
  hud(g);
}
function steerHint() { return ballCam ? 'Câmera na bola (V)' : 'Câmera no avião (V)'; }
function hud(g) {
  if (mode === 'menu' || mode === 'lobby') return;
  $('s0').textContent = g.score[0]; $('s1').textContent = g.score[1];
  $('touch').textContent = g.cfg.touchRule && g.state === 'play' ? `Toques ${g.side ? 'Laranja' : 'Azul'}: ${g.touches}/3` : '';
  let big = '', small = '';
  if (g.state === 'countdown') { big = String(Math.ceil(g.timer)); small = 'Não deixe a bola cair no seu lado'; }
  if (g.state === 'point') { big = 'PONTO ' + (g.serveTo ? 'AZUL' : 'LARANJA'); small = g.msg; }
  if (g.state === 'over') { big = (g.winner ? 'LARANJA' : 'AZUL') + ' VENCEU!'; small = 'Aperte Esc para voltar ao menu'; }
  $('big').textContent = big; $('small').textContent = small;
  $('cam').textContent = steerHint();
  mine.forEach((id, i) => $('boost' + (i + 1)).firstElementChild.style.width = g.planes[id].boost + '%');
}

/* ---------- menu ---------- */
$('name').value = store.get('name', '');
$('inv').checked = invert;
$('inv').onchange = () => { invert = $('inv').checked; store.set('inv', invert ? '1' : '0'); };
const click = (id, fn) => $(id).onclick = () => { actx ||= new AudioContext(); actx.resume(); $(id).blur(); fn(); };
click('solo', () => startLocal(false));
click('duo', () => startLocal(true));
click('host', () => { if (!peer) hostRoom(); });
click('join', () => { if (!peer) joinRoom(); });
click('start', startOnline);
click('swap', () => { if (hostConn) hostConn.send({ k: 'team' }); else { lobby.hostTeam = lobby.hostTeam ? 0 : 1; syncLobby(); } });
click('quit', leave);
click('back', leave);
click('resume', () => $('pause').hidden = true);
// na página publicada a conexão direta entre jogadores é bloqueada: esconde o online
if (window.claude) { $('online').hidden = true; $('noonline').hidden = false; }
leave();
window.__avolei = { get game() { return game; }, get mode() { return mode; } };
requestAnimationFrame(frame);
