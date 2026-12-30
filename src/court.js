// Arena: piso, rede, paredes de energia, placas de LED, arquibancada, refletores e a bola.
import * as THREE from 'three';
import { A } from './sim.js';
import { tempo } from './grafica.js';
import { Obra, caixa, cil, cor, juntar, matriz, muitos, semente, rnd, torno, tubo } from './cenario.js';

const { HW, HL, H, NET } = A, AZUL = 0x2f7fe0, LARANJA = 0xf0782a;
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const textura = (c, o = {}) => Object.assign(new THREE.CanvasTexture(c), { colorSpace: THREE.SRGBColorSpace, anisotropy: 8, ...o });

/** bola com gomos em seis faces, três faixas cada; as costuras afundam na luz */
export function buildBall(radius) {
  const W = 1024, Hh = 512, cv = canvas(W, Hh), bv = canvas(W, Hh), ctx = cv.getContext('2d'), bctx = bv.getContext('2d'), img = ctx.createImageData(W, Hh), bmp = bctx.createImageData(W, Hh);
  const colors = [[238, 186, 46], [30, 74, 158], [240, 239, 232]];
  for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) {
    const phi = i / W * Math.PI * 2, th = j / Hh * Math.PI;
    const v = [-Math.cos(phi) * Math.sin(th), Math.cos(th), Math.sin(phi) * Math.sin(th)];
    const m = v.map(Math.abs), face = m[0] >= m[1] && m[0] >= m[2] ? 0 : m[1] >= m[2] ? 1 : 2;
    const a = v[(face + 1) % 3] / m[face], b = v[(face + 2) % 3] / m[face], u = (a + 1) * 1.5, strip = Math.min(2, Math.floor(u));
    const seam = Math.min(Math.abs(u - Math.round(u)) / 1.5, 1 - Math.abs(b), 1 - Math.abs(a));
    const shade = 0.55 + 0.45 * Math.min(1, seam * 22), c = colors[(strip + face) % 3], k = (j * W + i) * 4;
    img.data.set([c[0] * shade, c[1] * shade, c[2] * shade, 255], k);
    const h = 255 * Math.min(1, Math.sqrt(Math.min(1, seam * 14))) * (0.94 + 0.06 * ((((i * 7) ^ (j * 13)) % 5) / 5)); bmp.data.set([h, h, h, 255], k);
  }
  ctx.putImageData(img, 0, 0); bctx.putImageData(bmp, 0, 0);
  const group = new THREE.Group();
  group.add(new THREE.Mesh(new THREE.SphereGeometry(radius, 40, 28), new THREE.MeshPhysicalMaterial({ map: textura(cv), bumpMap: new THREE.CanvasTexture(bv), bumpScale: 3.2, roughness: 0.46, clearcoat: 0.35, clearcoatRoughness: 0.35 })));
  return group;
}

function piso() {
  const S = 20, w = (HW * 2 + 8) * S, h = (HL * 2 + 8) * S, cv = canvas(w, h), c = cv.getContext('2d'), X = x => (x + HW + 4) * S, Y = z => (z + HL + 4) * S;
  c.fillStyle = '#2a2f3a'; c.fillRect(0, 0, w, h);
  for (const t of [0, 1]) { // t = 0: azul joga em z negativo
    const y0 = t ? Y(0) : Y(-HL), g = c.createLinearGradient(0, Y(0), 0, t ? Y(HL) : Y(-HL));
    g.addColorStop(0, t ? '#a85a34' : '#2f5f96'); g.addColorStop(1, t ? '#8c4527' : '#234a7c');
    c.fillStyle = g; c.fillRect(X(-HW), y0, HW * 2 * S, HL * S);
    c.fillStyle = t ? 'rgba(255,205,160,0.09)' : 'rgba(170,215,255,0.09)'; c.fillRect(X(-HW), t ? Y(0) : Y(-12), HW * 2 * S, 12 * S); // zona de ataque
  }
  // emborrachado: placas quase invisíveis e um granulado fino
  c.lineWidth = 1.5; c.strokeStyle = 'rgba(0,0,0,0.10)';
  for (let x = -HW; x <= HW; x += 6.5) { c.beginPath(); c.moveTo(X(x), Y(-HL)); c.lineTo(X(x), Y(HL)); c.stroke(); }
  for (let z = -HL; z <= HL; z += 6) { c.beginPath(); c.moveTo(X(-HW), Y(z)); c.lineTo(X(HW), Y(z)); c.stroke(); }
  semente(5); for (let i = 0; i < 16000; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)'; c.fillRect(rnd(0, w), rnd(0, h), 2, 2); }
  for (const t of [0, 1]) {
    c.save(); c.translate(X(0), Y(t ? 22.5 : -22.5)); c.rotate(t ? 0 : Math.PI);
    c.fillStyle = 'rgba(255,255,255,0.16)'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `italic 900 ${7 * S}px "Arial Black",Arial,sans-serif`;
    c.fillText('AERO', 0, -3.6 * S); c.fillText('VÔLEI', 0, 3.8 * S); c.restore();
  }
  c.strokeStyle = '#eef1f4'; c.lineWidth = 0.42 * S; c.strokeRect(X(-HW) + 4, Y(-HL) + 4, HW * 2 * S - 8, HL * 2 * S - 8);
  for (const z of [-12, 0, 12]) { c.beginPath(); c.moveTo(X(-HW), Y(z)); c.lineTo(X(HW), Y(z)); c.stroke(); }
  c.setLineDash([S, S]); c.lineWidth = 0.2 * S; for (const s of [-1, 1]) for (const z of [-12, 12]) { c.beginPath(); c.moveTo(X(s * HW), Y(z)); c.lineTo(X(s * (HW + 3)), Y(z)); c.stroke(); }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2 + 8, HL * 2 + 8), new THREE.MeshStandardMaterial({ map: textura(cv), roughness: 0.82, metalness: 0, envMapIntensity: 0.4 }));
  m.rotation.x = -Math.PI / 2; m.receiveShadow = true; return m;
}

/** paredes e teto: grade fina que acende perto da bola e dos aviões */
function paredes() {
  const wall = (w, h, x, y, z, ry, rx = 0) => { const g = new THREE.PlaneGeometry(w, h); g.applyMatrix4(matriz(x, y, z, 1, 1, 1, ry, rx)); return g; };
  const list = [wall(HW * 2, H, 0, H / 2, -HL, 0), wall(HW * 2, H, 0, H / 2, HL, Math.PI), wall(HL * 2, H, -HW, H / 2, 0, Math.PI / 2), wall(HL * 2, H, HW, H / 2, 0, -Math.PI / 2), wall(HW * 2, HL * 2, 0, H, 0, 0, Math.PI / 2)];
  const u = { bola: { value: new THREE.Vector3(0, 99, 0) }, av: { value: Array.from({ length: 6 }, () => new THREE.Vector3(0, 999, 0)) }, toque: { value: new THREE.Vector4(0, 0, 0, 99) }, tempo };
  const m = new THREE.ShaderMaterial({
    defines: {}, uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, extensions: { derivatives: true },
    vertexShader: 'varying vec3 vW, vN; void main() { vW = position; vN = abs(normal); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform vec3 bola, av[6]; uniform vec4 toque; uniform float tempo; varying vec3 vW, vN;
      float linha(float v, float larg) { float w = clamp(fwidth(v), 1e-4, 9.0); return smoothstep(larg + w, larg, abs(v)) * min(1.0, larg * 2.2 / w + 0.25); }
      float hex(vec2 p) { p *= 0.72; vec2 r = vec2(1.0, 1.732), h = r * 0.5, a = mod(p, r) - h, b = mod(p - h, r) - h, g = dot(a, a) < dot(b, b) ? a : b; g = abs(g); return 0.5 - max(dot(g, normalize(r)), g.x); }
      void main() {
        vec3 passo = vec3(6.5, 8.0, 9.0), q = vW + vec3(${HW}.0, 0.0, 0.0), d = abs(q - passo * floor(q / passo + 0.5)); float g = 0.0;
        if (vN.x < 0.5) g = max(g, linha(d.x, 0.035)); if (vN.y < 0.5) g = max(g, linha(d.y, 0.035)); if (vN.z < 0.5) g = max(g, linha(d.z, 0.035));
        vec3 c = mix(vec3(0.20, 0.52, 1.0), vec3(1.0, 0.46, 0.14), smoothstep(-0.05, 0.05, vW.z)); float some = smoothstep(2.0, 13.0, distance(cameraPosition, vW)); // a parede some quando a câmera encosta nela
        #ifdef LEVE
        float a = (g * (0.3 + 0.5 * exp(-pow(distance(vW, bola) / 7.0, 2.0)))) * some;
        if (a < 0.01) discard; gl_FragColor = vec4(c, a);
        #else
        float perto = exp(-pow(distance(vW, bola) / 7.0, 2.0)) * 1.1; for (int i = 0; i < 6; i++) perto += exp(-pow(distance(vW, av[i]) / 4.5, 2.0)) * 0.7;
        float raio = toque.w * 26.0, longe = (distance(vW, toque.xyz) - raio) / 1.6, onda = exp(-longe * longe) * max(0.0, 1.0 - toque.w * 1.4);
        vec2 h = vN.x > 0.5 ? vW.zy : vN.y > 0.5 ? vW.xz : vW.xy; float e = hex(h), w = clamp(fwidth(e), 1e-4, 9.0), rede = smoothstep(0.05 + w, 0.05, e) * smoothstep(0.35, 0.1, w);
        float brilho = clamp(perto, 0.0, 1.4) + onda, base = exp(-max(vW.y, 0.0) * 0.55) * 0.16 * step(vN.y, 0.5);
        float a = g * (0.26 + brilho * 0.5) + rede * brilho * 0.55 + brilho * 0.07 + base;
        gl_FragColor = vec4(c * (1.0 + brilho * 1.3), min(a, 0.95) * some);
        #endif
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const o = new THREE.Mesh(juntar(list), m); o.renderOrder = 6; o.frustumCulled = false;
  return { o, u };
}

/** painéis de LED em volta da quadra, com o nome do jogo correndo */
function placas() {
  const cv = canvas(2048, 64), c = cv.getContext('2d'); c.fillStyle = '#060a14'; c.fillRect(0, 0, 2048, 64); c.textBaseline = 'middle'; c.font = 'italic 900 44px "Arial Black",Arial,sans-serif';
  const itens = [['AERO VÔLEI', '#eaf2ff'], ['✈', '#58a6ff'], ['3 TOQUES', '#ff9a4a'], ['✈', '#58a6ff'], ['CORTADA!', '#ffd45a'], ['✈', '#58a6ff']]; let x = 20;
  const sum = itens.reduce((a, [t]) => a + c.measureText(t).width, 0), gap = (2048 - sum) / itens.length; for (const [t, k] of itens) { c.fillStyle = k; c.fillText(t, x, 34); x += c.measureText(t).width + gap; }
  c.fillStyle = 'rgba(0,0,0,0.28)'; for (let i = 0; i < 2048; i += 4) c.fillRect(i, 0, 1, 64); for (let i = 0; i < 64; i += 4) c.fillRect(0, i, 2048, 1);
  const map = textura(cv, { wrapS: THREE.RepeatWrapping }), pos = [], uv = [], idx = [], nor = [], X = HW + 3.0, Z = HL + 3.0, y0 = 0.16, y1 = 1.16;
  for (const [ax, az, bx, bz] of [[X, -Z, -X, -Z], [-X, Z, X, Z], [-X, -Z + 1, -X, Z - 1], [X, Z - 1, X, -Z + 1]]) { // a face com a imagem olha para dentro
    const k = pos.length / 3, len = Math.hypot(bx - ax, bz - az) / 32, nx = -(bz - az), nz = bx - ax, l = Math.hypot(nx, nz), tilt = 0;
    const ix = nx / l * tilt, iz = nz / l * tilt; pos.push(ax, y0, az, bx, y0, bz, ax + ix, y1, az + iz, bx + ix, y1, bz + iz); uv.push(len, 0, 0, 0, len, 1, 0, 1); for (let i = 0; i < 4; i++) nor.push(nx / l, 0, nz / l); idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  const m = new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide }); m.color.setScalar(1.25);
  return { o: new THREE.Mesh(g, m), map };
}

function rede(g, o) {
  const cv = canvas(64, 64), c = cv.getContext('2d'); c.clearRect(0, 0, 64, 64); c.strokeStyle = '#fff'; c.lineWidth = 5; c.strokeRect(0, 0, 64, 64); c.fillStyle = '#fff'; for (const x of [0, 64]) for (const y of [0, 64]) { c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); }
  const map = textura(cv); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(HW * 2 / 1.3, (NET - 1.1) / 1.3);
  // a malha cede um pouco no meio, como tecido
  const geo = new THREE.PlaneGeometry(HW * 2 - 0.4, NET - 1.1, 24, 6), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.cos(p.getX(i) / HW * 1.57) * Math.cos(p.getY(i) / NET * 3) * 0.16);
  const net = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, color: 0xd9dee4, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })); net.position.y = 0.55 + (NET - 1.1) / 2; g.add(net);
  const branco = 0xf1f3f5;
  o.por(caixa(HW * 2 - 0.3, 0.62, 0.2, 0.09, 2), branco, 0, NET, 0, 0, 0, 0, { mat: 'liso' }).por(caixa(HW * 2 - 0.3, 0.09, 0.22, 0.04), 0xd0453a, 0, NET - 0.18, 0, 0, 0, 0, { mat: 'liso' });
  o.por(caixa(HW * 2 - 0.3, 0.3, 0.12, 0.05), branco, 0, 0.55, 0, 0, 0, 0, { mat: 'liso' });
  for (const s of [-1, 1]) {
    const x = s * (HW + 0.35), time = [0x2b62a8, 0xb35a2a];
    o.por(torno([[0, 0], [1.5, 0], [1.5, 0.12], [1.25, 0.34], [0.6, 0.42], [0.5, 0.8], [0, 0.8]], 32), 0x343a46, x, 0, 0, 0, 0, 0, { mat: 'metal' });
    o.por(cil(0.24, 0.24, NET + 0.9, 20), 0xc6ccd4, x, (NET + 0.9) / 2, 0, 0, 0, 0, { mat: 'metal' });
    // acolchoado: gomos com costura, metade de cada time
    for (let i = 0; i < 4; i++) o.por(new THREE.CapsuleGeometry(0.62, 1.1, 5, 14), (px, py, pz) => time[pz < 0 ? 0 : 1], x, 1.55 + i * 1.62, 0, 0, 0, 0, { mat: 'liso', sy: 0.95 });
    o.por(torno([[0, 0.62], [0.26, 0.56], [0.42, 0.3], [0.44, 0], [0.24, -0.24]], 24), 0xd8b04a, x, NET + 0.95, 0, 0, 0, 0, { mat: 'metal' });
    o.por(cil(0.17, 0.17, 0.7, 14), 0x9aa3ad, x - s * 0.32, NET - 0.1, 0, 0, 0, Math.PI / 2, { mat: 'metal' });
    for (let i = 0; i < 8; i++) o.por(cil(0.07, 0.07, 0.6, 10), i % 2 ? 0xf2f2f0 : 0xcf3a30, s * (HW - 0.55), NET + 0.5 + i * 0.6, 0, 0, 0, 0, { mat: 'liso' });
    // braço que prende o poste à base da arena
    o.por(tubo([[x + s * 2.4, 0, 0], [x + s * 1.5, 2.2, 0], [x, NET * 0.62, 0]], 0.13, 0.1, 10, 8), 0x7d8794, 0, 0, 0, 0, 0, 0, { mat: 'metal' });
  }
}

function torcedor() {
  const body = new THREE.CapsuleGeometry(0.3, 0.42, 1, 6), head = new THREE.SphereGeometry(0.21, 6, 5), hair = new THREE.SphereGeometry(0.225, 6, 3, 0, 6.3, 0, 1.5);
  body.applyMatrix4(matriz(0, 0.45, 0, 1, 1, 0.75)); head.translate(0, 1.13, 0); hair.applyMatrix4(matriz(0, 1.17, 0, 1, 1, 1, 0, -0.3));
  const arms = [-1, 1].map(s => tubo([[s * 0.3, 0.72, 0], [s * 0.42, 0.45, 0.15], [s * 0.2, 0.3, 0.34]], 0.09, 0.07, 2, 4));
  return juntar([cor(body, 0xffffff), ...arms.map(a => cor(a, 0xffffff)), cor(head, 0xd9a27e), cor(hair, 0x3a2a20)], ['color']);
}

export function criarArena(scene) {
  const g = new THREE.Group(), stands = new THREE.Group(), lamps = new THREE.Group(); scene.add(g); g.add(stands, lamps);
  const o = new Obra(g), X = HW + 4, Z = HL + 4;
  const chao = piso(), polido = chao.material, simples = new THREE.MeshLambertMaterial({ map: polido.map }); g.add(chao);
  // base com quina chanfrada, friso e fita de luz na cor de cada lado
  o.por(caixa(X * 2 + 1, 1.2, Z * 2 + 1, 0.3, 2), 0x3b424f, 0, -0.62, 0, 0, 0, 0, { mat: 'liso' });
  for (const s of [-1, 1]) {
    const k = s < 0 ? AZUL : LARANJA;
    o.por(caixa(X * 2, 0.09, 0.12, 0.03), k, 0, -0.02, s * (Z + 0.2), 0, 0, 0, { mat: 'luz', k: 2.2 });
    for (const t of [-1, 1]) o.por(caixa(0.12, 0.09, Z, 0.03), k, t * (X + 0.2), -0.02, s * Z / 2, 0, 0, 0, { mat: 'luz', k: 2.2 });
    // suporte das placas
    o.por(caixa(X * 2 - 1, 0.14, 0.5, 0.05), 0x20252f, 0, 0.1, s * (HL + 3.35), 0, 0, 0, { mat: 'metal' }).por(caixa(X * 2 - 1.2, 1.05, 0.12, 0.04), 0x20252f, 0, 0.66, s * (HL + 3.32), 0, 0, 0, { mat: 'metal' });
    o.por(caixa(0.5, 0.14, Z * 2 - 1, 0.05), 0x20252f, s * (HW + 3.35), 0.1, 0, 0, 0, 0, { mat: 'metal' }).por(caixa(0.12, 1.05, Z * 2 - 2.6, 0.04), 0x20252f, s * (HW + 3.32), 0.66, 0, 0, 0, 0, { mat: 'metal' });
  }
  // colunas e vigas finas que seguram as paredes de energia
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const k = sz < 0 ? AZUL : LARANJA, x = sx * (HW + 0.25), z = sz * (HL + 0.25);
    o.por(torno([[0, 0], [1.15, 0], [1.1, 0.35], [0.62, 0.9], [0.5, 2.4], [0.3, 3], [0.3, H], [0, H]], 20), 0x8b94a3, x, 0, z, 0, 0, 0, { mat: 'liso' });
    for (let i = 0; i < 3; i++) o.por(new THREE.TorusGeometry(0.42, 0.06, 6, 20), k, x, 3.6 + i * 0.5, z, 0, Math.PI / 2, 0, { mat: 'luz', k: 2.4 });
    o.por(torno([[0, 0.7], [0.5, 0.5], [0.62, 0], [0.5, -0.5], [0.3, -0.7]], 20), 0x2e3440, x, H, z, 0, 0, 0, { mat: 'metal' }).por(new THREE.SphereGeometry(0.3, 14, 10), k, x, H + 0.75, z, 0, 0, 0, { mat: 'luz', k: 3 });
    o.por(cil(0.09, 0.09, HL, 8), k, x, H, sz * HL / 2, 0, Math.PI / 2, 0, { mat: 'luz', k: 1.3 });
  }
  for (const s of [-1, 1]) o.por(cil(0.09, 0.09, HW * 2, 8), s < 0 ? AZUL : LARANJA, 0, H, s * (HL + 0.1), 0, 0, Math.PI / 2, { mat: 'luz', k: 1.3 });
  rede(g, o); o.fim();

  /* arquibancadas dos dois lados, com cobertura */
  const s = new Obra(stands), seats = [], people = []; semente(77);
  const cores = [0xc9543f, 0x3f6fae, 0xe2e4e6, 0xd9a441, 0x4b8c6a, 0x8a5a9e, 0x39424e, 0xd97f3d];
  for (const k of [-1, 1]) {
    for (let r = 0; r < 6; r++) {
      const x = k * (40.6 + r * 1.75), y = 0.5 + r * 0.95;
      s.por(caixa(1.8, y + 0.6, 66, 0.08), r % 2 ? 0x79818d : 0x868e9a, x, (y - 0.6) / 2, 0, 0, 0, 0, { ao: 0.3 });
      for (let i = 0; i < 52; i++) {
        const z = -31.9 + i * 1.25; if (i === 17 || i === 34) continue; // corredores
        seats.push([x + k * 0.2, y, z, 1, k > 0 ? -Math.PI / 2 : Math.PI / 2, z < 0 ? 0x2d5c96 : 0xb3602f]);
        if (rnd() < 0.8) people.push([x, y + 0.2, z, rnd(0.9, 1.08), (k > 0 ? -Math.PI / 2 : Math.PI / 2) + rnd(-0.3, 0.3), rnd() < 0.55 ? (z < 0 ? 0x3f78c4 : 0xdd7a35) : cores[Math.floor(rnd(0, cores.length))]]);
      }
    }
    s.por(caixa(0.12, 0.9, 66, 0.05), 0x39414e, k * 39.6, 0.75, 0, 0, 0, 0, { mat: 'metal' }).por(caixa(0.16, 0.1, 66.2, 0.05), 0xd5dae0, k * 39.6, 1.25, 0, 0, 0, 0, { mat: 'metal' });
    s.por(caixa(0.5, 9, 67, 0.15), 0x565e6b, k * 51.4, 3.6, 0, 0, 0, 0, { ao: 0.3 });
    // cobertura curva em balanço
    for (let i = 0; i < 6; i++) { const z = -32 + i * 12.8; s.por(tubo([[k * 51.4, 0, z], [k * 51.6, 8, z], [k * 49.6, 11.6, z], [k * 41.5, 12.6, z]], 0.34, 0.14, 14, 8), 0xe4e7ea, 0, 0, 0, 0, 0, 0, { mat: 'liso' }); }
    const roof = new THREE.PlaneGeometry(1, 68, 8, 1), p = roof.attributes.position;
    for (let i = 0; i < p.count; i++) { const t = p.getX(i) + 0.5; p.setXYZ(i, k * (52 - t * 11.5), 11.4 + Math.sin(t * 2.2) * 1.5, p.getY(i)); }
    if (k < 0) roof.index.array.reverse(); roof.computeVertexNormals();
    s.por(roof, (x, y, z) => Math.floor((z + 34) / 6.8) % 2 ? 0xdfe4ea : z < 0 ? 0x4a78ad : 0xc27a49, 0, 0, 0, 0, 0, 0, { mat: 'duplo' });
  }
  s.fim();
  const seat = juntar([new THREE.BoxGeometry(0.95, 0.12, 0.7), new THREE.BoxGeometry(0.95, 0.75, 0.12).applyMatrix4(matriz(0, 0.36, -0.36, 1, 1, 1, 0, -0.18))].map(x => cor(x, 0xffffff)), ['color']);
  muitos(stands, seat, new THREE.MeshLambertMaterial({ vertexColors: true }), seats, { sombra: false, setores: 4 });
  // a torcida pula mais quando sai ponto
  const festa = { value: 0 }, fm = new THREE.MeshLambertMaterial({ vertexColors: true });
  fm.onBeforeCompile = sh => { sh.uniforms.tempo = tempo; sh.uniforms.festa = festa; sh.vertexShader = 'uniform float tempo, festa;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ph = instanceMatrix[3].z * 2.7 + instanceMatrix[3].x; transformed.y += abs(sin(tempo * (2.0 + festa * 5.0) + ph)) * (0.035 + festa * 0.45); transformed.x += sin(tempo * 1.3 + ph) * 0.03 * position.y;'); };
  const crowd = muitos(stands, torcedor(), fm, people, { sombra: false, setores: 4 });

  /* refletores nos quatro cantos */
  const l = new Obra(lamps);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) l.em(sx * 41, 0, sz * 45, Math.atan2(-sx * 41, -sz * 45), 1, q => {
    q.por(torno([[0, -0.6], [1.4, -0.6], [1.4, 0.3], [0.7, 0.8], [0.45, 2], [0.28, 24], [0, 24]], 16), 0x8b939e, 0, 0, 0, 0, 0, 0, { mat: 'metal' });
    q.por(caixa(6.4, 3.4, 0.5, 0.2, 2), 0x2f3642, 0, 25.4, 0.1, 0, 0.32, 0, { mat: 'metal' });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const y = 24.65 + j * 1.5; q.por(torno([[0.62, 0.18], [0.66, 0], [0.5, -0.1]], 16), 0x9aa3ad, -2.25 + i * 1.5, y, 0.5 - (j ? 0.24 : -0.24), 0, 0.32 + Math.PI / 2, 0, { mat: 'metal' }); q.por(new THREE.SphereGeometry(0.55, 14, 8), 0xfff3da, -2.25 + i * 1.5, y, 0.42 - (j ? 0.24 : -0.24), 0, 0.32, 0, { mat: 'luz', k: 2.6, sz: 0.35 }); }
  });
  l.fim();

  const walls = paredes(), led = placas(); g.add(walls.o, led.o);
  return {
    g,
    /** cada mapa escolhe se tem arquibancada; as configurações podem esconder a plateia */
    ajustar({ arquibancada = true, plateia = true, leve = false }) {
      chao.material = leve ? simples : polido;
      const m = walls.o.material; if (!!m.defines.LEVE !== leve) { if (leve) m.defines.LEVE = 1; else delete m.defines.LEVE; m.needsUpdate = true; } stands.visible = lamps.visible = arquibancada; crowd.forEach(m => m.visible = !!plateia); },
    toque(x, y, z) { walls.u.toque.value.set(x, y, z, 0); },
    festejar() { festa.value = 1; },
    animar(dt, bola, planes) {
      walls.u.bola.value.copy(bola); walls.u.toque.value.w += dt; planes.forEach((p, i) => { if (i < 6) walls.u.av.value[i].copy(p); }); for (let i = planes.length; i < 6; i++) walls.u.av.value[i].y = 999;
      festa.value = Math.max(0, festa.value - dt * 0.35); led.map.offset.x = (led.map.offset.x + dt * 0.03) % 1;
    }
  };
}
