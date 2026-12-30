// Simulação pura (sem gráficos): usada pelo jogo, pelo anfitrião online e pelos testes.
export const A = { HW: 26, HL: 36, H: 32, NET: 9, BR: 2.3, PR: 1.7, G: 11 };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const sideOf = team => (team === 0 ? 1 : -1); // direção do ataque no eixo z

export function makeGame(cfg) {
  const g = {
    cfg: Object.assign({ size: 1, target: 7, diff: 1, touchRule: true }, cfg),
    planes: [], ball: { x: 0, y: 20, z: 0, vx: 0, vy: 0, vz: 0 },
    score: [0, 0], state: 'countdown', timer: 3, serveTo: Math.random() < 0.5 ? 0 : 1,
    touches: 0, side: 0, winner: -1, events: [], msg: ''
  };
  for (let team = 0; team < 2; team++)
    for (let i = 0; i < g.cfg.size; i++)
      g.planes.push({ id: g.planes.length, team, slot: i, human: null, x: 0, y: 6, z: 0, yaw: 0, pitch: 0, roll: 0,
        speed: 14, vx: 0, vy: 0, vz: 0, boost: 100, boosting: false, dashT: 0, dashCd: 0, hitCd: 0, ai: {}, name: '', st: [0, 0, 0] }); // st: toques, cortadas, pontos
  resetPositions(g);
  return g;
}

/** partida sem bots: ficam só os aviões com jogador */
export function removeBots(g) {
  g.planes = g.planes.filter(p => p.human);
  g.planes.forEach((p, i) => p.id = i);
  if (!g.planes.some(p => p.team === g.serveTo)) { g.serveTo = 1 - g.serveTo; resetPositions(g); }
  if (new Set(g.planes.map(p => p.team)).size < 2) g.cfg.target = 99; // treino livre
}

export function resetPositions(g) {
  const n = g.cfg.size;
  for (const p of g.planes) {
    const s = sideOf(p.team);
    p.x = (p.slot - (n - 1) / 2) * 13; p.y = 6; p.z = -s * 27;
    p.yaw = s > 0 ? 0 : Math.PI; p.pitch = 0; p.roll = 0; p.speed = 4; p.boost = 100;
    p.vx = p.vy = p.vz = 0; p.dashT = p.dashCd = p.hitCd = 0; p.ai = {};
  }
  const s = sideOf(g.serveTo);
  Object.assign(g.ball, { x: (Math.random() - 0.5) * 16, y: 23, z: -s * 15, vx: 0, vy: 0, vz: 0 });
  g.touches = 0; g.side = g.serveTo;
}

export function stepBall(b, dt) {
  b.vy -= A.G * dt;
  const drag = 1 - 0.12 * dt;
  b.vx *= drag; b.vz *= drag;
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  const r = A.BR;
  if (b.x > A.HW - r) { b.x = A.HW - r; b.vx = -Math.abs(b.vx) * 0.8; }
  if (b.x < -A.HW + r) { b.x = -A.HW + r; b.vx = Math.abs(b.vx) * 0.8; }
  if (b.z > A.HL - r) { b.z = A.HL - r; b.vz = -Math.abs(b.vz) * 0.8; }
  if (b.z < -A.HL + r) { b.z = -A.HL + r; b.vz = Math.abs(b.vz) * 0.8; }
  if (b.y > A.H - r) { b.y = A.H - r; b.vy = -Math.abs(b.vy) * 0.7; }
  // rede: ponto mais próximo no plano z = 0, até a altura NET
  const dz = b.z, dy = b.y - Math.min(b.y, A.NET), d = Math.hypot(dz, dy);
  if (d < r) {
    const nz = d > 1e-4 ? dz / d : (b.vz > 0 ? -1 : 1), ny = d > 1e-4 ? dy / d : 0;
    b.z += nz * (r - d); b.y += ny * (r - d);
    const vn = b.vz * nz + b.vy * ny;
    if (vn < 0) { b.vz -= 1.6 * vn * nz; b.vy -= 1.6 * vn * ny; }
  }
}

export function predict(ball, seconds = 4) {
  const b = { ...ball }, out = [], dt = 1 / 30;
  for (let t = dt; t <= seconds; t += dt) {
    stepBall(b, dt);
    out.push({ t, x: b.x, y: b.y, z: b.z });
    if (b.y <= A.BR) break;
  }
  return out;
}

export function forward(p) {
  const c = Math.cos(p.pitch);
  return { x: Math.sin(p.yaw) * c, y: Math.sin(p.pitch), z: Math.cos(p.yaw) * c };
}

function stepPlane(p, inp, dt) {
  const turn = clamp(inp.turn || 0, -1, 1), climb = clamp(inp.climb || 0, -1, 1);
  p.yaw = wrap(p.yaw - turn * (inp.brake ? 3.4 : 2.5) * dt);
  p.pitch += clamp(climb * 1.15 - p.pitch, -3.2 * dt, 3.2 * dt);
  p.roll += (turn * 0.8 - p.roll) * Math.min(1, 8 * dt);
  p.boosting = !!inp.boost && p.boost > 0;
  p.boost = clamp(p.boost + (p.boosting ? -32 : 20) * dt, 0, 100);
  const target = p.boosting ? 29 : inp.brake ? 3.5 : 15;
  p.speed += clamp(target - p.speed, -38 * dt, 34 * dt);
  p.dashCd = Math.max(0, p.dashCd - dt); p.hitCd = Math.max(0, p.hitCd - dt); p.dashT = Math.max(0, p.dashT - dt);
  if (inp.dash && p.dashCd <= 0) { p.dashT = 0.28; p.dashCd = 1.4; }
  const f = forward(p), v = p.speed + (p.dashT > 0 ? 20 : 0);
  p.vx = f.x * v; p.vy = f.y * v; p.vz = f.z * v;
  p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
  bound(p, dt);
}

function bound(p) {
  const r = A.PR, s = sideOf(p.team);
  const zmin = s > 0 ? -A.HL + r : r + 0.3, zmax = s > 0 ? -r - 0.3 : A.HL - r;
  const f = forward(p);
  if ((p.x > A.HW - r && f.x > 0) || (p.x < -A.HW + r && f.x < 0)) p.yaw = wrap(-p.yaw);
  if ((p.z > zmax && f.z > 0) || (p.z < zmin && f.z < 0)) p.yaw = wrap(Math.PI - p.yaw);
  p.x = clamp(p.x, -A.HW + r, A.HW - r);
  p.z = clamp(p.z, zmin, zmax);
  if (p.y < r) { p.y = r; if (p.pitch < 0) p.pitch = -p.pitch * 0.3; }
  if (p.y > A.H - r) { p.y = A.H - r; if (p.pitch > 0) p.pitch = -p.pitch * 0.3; }
}

function hit(g, p) {
  const b = g.ball, dx = b.x - p.x, dy = b.y - p.y, dz = b.z - p.z;
  const d = Math.hypot(dx, dy, dz) || 0.001, reach = A.BR + A.PR + (p.dashT > 0 ? 0.9 : 0);
  if (d >= reach) return;
  const nx = dx / d, ny = dy / d, nz = dz / d;
  b.x = p.x + nx * reach; b.y = Math.max(A.BR, p.y + ny * reach); b.z = p.z + nz * reach;
  if (p.hitCd > 0) return;
  p.hitCd = 0.4;
  const vn = (b.vx - p.vx) * nx + (b.vy - p.vy) * ny + (b.vz - p.vz) * nz;
  const smash = p.dashT > 0, s = sideOf(p.team);
  const pow = Math.max(-vn, 0) * 0.22 + 6 + (smash ? 9 : 0);
  b.vx = p.vx * 0.4 + nx * pow;
  b.vy = p.vy * 0.4 + ny * pow;
  b.vz = p.vz * 0.4 + nz * pow + s * (smash ? 9 : 5 + (g.side === p.team ? g.touches * 4 : 0));
  const spike = smash && b.y > A.NET + 4;
  b.vy = spike ? Math.min(b.vy, 2) : Math.max(b.vy + 6, 11);
  const sp = Math.hypot(b.vx, b.vy, b.vz), max = 40;
  if (sp > max) { b.vx *= max / sp; b.vy *= max / sp; b.vz *= max / sp; }
  // ajuda de mira: se vai para o adversário, garante que passe por cima da rede
  if (b.vz * s > 2 && b.z * s < 0) {
    const t = -b.z / b.vz, need = A.NET + A.BR + 1.2;
    if (b.y + b.vy * t - 0.5 * A.G * t * t < need) b.vy = (need - b.y + 0.5 * A.G * t * t) / t;
  }
  if (g.side !== p.team) { g.side = p.team; g.touches = 0; }
  g.touches++;
  g.last = p.id; p.st[0]++; if (smash) p.st[1]++;
  g.events.push({ e: smash ? 'smash' : 'hit', x: b.x, y: b.y, z: b.z, team: p.team });
  if (g.cfg.touchRule && g.touches > 3) point(g, 1 - p.team, '4 TOQUES!');
}

function point(g, team, why) {
  g.score[team]++; g.ponto = team; // ponto: quem marcou o último
  const scorer = g.planes[g.last];
  if (scorer?.team === team) scorer.st[2]++;
  g.last = -1;
  g.serveTo = 1 - team;
  if (!g.planes.some(p => p.team === g.serveTo)) g.serveTo = team; // treino sem adversário
  g.msg = why;
  const [a, b] = g.score;
  if (Math.max(a, b) >= g.cfg.target && Math.abs(a - b) >= 2) {
    g.state = 'over'; g.winner = a > b ? 0 : 1;
  } else { g.state = 'point'; g.timer = 2.2; }
  g.events.push({ e: 'point', team, x: g.ball.x, y: g.ball.y, z: g.ball.z });
}

/** inputs: {idDoAvião: {turn, climb, boost, brake, dash}} — aviões sem humano são bots */
export function step(g, dt, inputs) {
  if (g.state === 'over') return;
  if (g.state === 'countdown') {
    g.timer -= dt;
    if (g.timer <= 0) { g.state = 'play'; g.msg = ''; g.events.push({ e: 'go' }); }
    return;
  }
  if (g.state === 'point') {
    g.timer -= dt;
    if (g.timer <= 0) { resetPositions(g); g.state = 'countdown'; g.timer = 2; g.msg = ''; return; }
  }
  const plan = g.state === 'play' ? predict(g.ball) : [];
  for (const p of g.planes) stepPlane(p, p.human ? (inputs[p.id] || {}) : bot(g, p, plan, dt), dt);
  for (let i = 0; i < g.planes.length; i++)
    for (let j = i + 1; j < g.planes.length; j++) {
      const a = g.planes[i], b = g.planes[j], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
      const d = Math.hypot(dx, dy, dz), m = A.PR * 2;
      if (d < m && d > 1e-4) {
        const k = (m - d) / d / 2;
        a.x -= dx * k; a.y -= dy * k; a.z -= dz * k; b.x += dx * k; b.y += dy * k; b.z += dz * k;
      }
    }
  if (g.state !== 'play') return;
  stepBall(g.ball, dt);
  const now = g.ball.z < 0 ? 0 : 1;
  if (now !== g.side) { g.side = now; g.touches = 0; }
  for (const p of g.planes) { hit(g, p); if (g.state !== 'play') return; }
  if (g.ball.y <= A.BR) { g.ball.y = A.BR; point(g, g.ball.z < 0 ? 1 : 0, 'NO CHÃO!'); }
}

const LEVEL = [
  { think: 0.45, err: 3.2, boost: false, dash: 0.25 },
  { think: 0.2, err: 1.4, boost: true, dash: 0.6 },
  { think: 0.06, err: 0.3, boost: true, dash: 1 }
];

export function bot(g, p, plan, dt) {
  const L = LEVEL[g.cfg.diff], s = sideOf(p.team), ai = p.ai;
  ai.t = (ai.t || 0) - dt;
  if (ai.t <= 0 || !ai.goal) {
    ai.t = L.think;
    let goal = null;
    const mine = plan.filter(q => q.z * s < -1 && q.y < 17);
    if (mine.length) {
      // só o companheiro mais próximo ataca; os outros dão cobertura
      const ref = mine[Math.floor(mine.length / 2)];
      const dist = q => Math.hypot(q.x - ref.x, q.y - ref.y, q.z - ref.z);
      const best = g.planes.filter(o => o.team === p.team).sort((a, b) => dist(a) - dist(b))[0];
      if (best === p) {
        const q = mine.find(q => Math.hypot(q.x - p.x, q.y - p.y, q.z - s * 1.8 - p.z) / (L.boost && p.boost > 15 ? 24 : 15) <= q.t) || mine[mine.length - 1];
        goal = { x: q.x + (Math.random() - 0.5) * L.err * 2, y: q.y - 1.3, z: q.z - s * 1.8 + (Math.random() - 0.5) * L.err, t: q.t, ball: true };
      }
    }
    if (!goal) goal = { x: (p.slot - (g.cfg.size - 1) / 2) * 14 + g.ball.x * 0.3, y: 9, z: -s * 19, t: 9, ball: false };
    ai.goal = goal; ai.age = 0;
  }
  const q = ai.goal;
  ai.age += dt;
  const b = g.ball;
  const bd = Math.hypot(b.x - p.x, b.y - p.y, b.z - p.z);
  let tx = q.x, ty = q.y, tz = q.z;
  if (q.ball && bd < 7) { tx = b.x; ty = b.y - 0.8; tz = b.z - s * 0.8; } // investida final
  const dx = tx - p.x, dy = ty - p.y, dz = tz - p.z, h = Math.hypot(dx, dz), d = Math.hypot(h, dy);
  const err = wrap(Math.atan2(dx, dz) - p.yaw);
  const inp = { turn: clamp(-err * 2.5, -1, 1), climb: clamp(Math.atan2(dy, Math.max(h, 1)) / 1.15, -1, 1) };
  const left = q.t - ai.age;
  if (q.ball) {
    if ((Math.abs(err) > 0.9 && d < 14) || (bd >= 7 && d < 9 && left > 0.7)) inp.brake = true;
    else if (L.boost && d / Math.max(left, 0.1) > 15 && Math.abs(err) < 0.7) inp.boost = true;
    const f = forward(p);
    const facing = ((b.x - p.x) * f.x + (b.y - p.y) * f.y + (b.z - p.z) * f.z) / (bd || 1);
    if (bd < 7.5 && facing > 0.8 && p.dashCd <= 0 && Math.random() < L.dash * dt * 12) inp.dash = true;
  } else if (d < 9 || (Math.abs(err) > 1 && d < 16)) {
    inp.brake = true;
    if (d < 4) { inp.turn = clamp(-wrap((s > 0 ? 0 : Math.PI) - p.yaw) * 2, -1, 1); inp.climb = clamp((9 - p.y) / 5, -1, 1); }
  }
  return inp;
}
