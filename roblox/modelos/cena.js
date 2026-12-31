// Monta um avião da loja no three.js, só para miniaturas do menu e para conferir por imagem.
import * as THREE from 'three';
import { surface, COCKPITS, mute, compact, planeMesh } from '../../src/skins.js';
import { AVIOES, construir } from './avioes.js';
import { PILOTOS } from './pilotos.js';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.45, ...o });
/** pá de hélice de raio 1 */
export function pa(larga = 1) {
  return surface(12, 8, (i, j) => { const r = 0.1 + i * 0.9, c = 0.21 * larga * Math.sqrt(Math.max(0, 1 - (2 * i - 1.05) ** 2 * 0.86)), a = j * Math.PI * 2, tw = 0.75 - i * 0.45, x = Math.cos(a) * c / 2, z = Math.sin(a) * 0.02; return [x * Math.cos(tw) - z * Math.sin(tw), r, x * Math.sin(tw) + z * Math.cos(tw)]; });
}
export function cabine(i) {
  const g = new THREE.Group(), aqua = i === 1; g.scale.setScalar(aqua ? 0.85 : 0.64); g.position.y = aqua ? 0.36 : 0.41;
  (COCKPITS[i] ?? PILOTOS[i - COCKPITS.length])[2](g); mute(g); compact(g); return g;
}
export function cubo(r) { const k = Math.abs(r); return new THREE.LatheGeometry(Array.from({ length: 9 }, (_, i) => { const t = i / 8; return new THREE.Vector2(k * Math.sqrt(Math.max(0, 1 - t * t)), t * r * 1.9); }), 20).rotateX(Math.PI / 2); }
export function aviao(n, { corpo = 0x335487, pontas = 0xc06c2e, anel = 0xcba63f, piloto = 0, chama = false } = {}) {
  if (n === 0) { const q = planeMesh(0, false, { paint: 10, tips: 3, ring: 4, turbo: 4, cockpit: piloto, decal: 0 }); q.g.children.at(-1).visible = false; q.flame.visible = chama; q.g.scale.setScalar(1); return q.g; }
  const m = construir(n - 1), g = new THREE.Group(), mats = { corpo: std(corpo), pontas: std(pontas), filete: std(0xf1f3f8, { polygonOffset: true, polygonOffsetFactor: -3 }), anel: std(anel, { metalness: 0.5, roughness: 0.3 }) };
  for (const p of m.partes) { const o = new THREE.Mesh(p.geo, mats[p.tipo] ?? std(p.cor ?? 0xffffff, p.tipo === 'metal' ? { metalness: 0.75, roughness: 0.3 } : { roughness: 0.5 })); o.applyMatrix4(p.m); g.add(o); }
  for (const [p, r, c] of m.luzes) { const o = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 7), new THREE.MeshBasicMaterial({ color: c })), e = typeof r === 'number' ? [r, r, r] : r; o.position.set(...p); o.scale.set(...e); g.add(o); }
  for (const h of m.helices) {
    const q = new THREE.Group(); q.position.set(...h.p); if (h.eixo === 'y') q.rotation.x = -Math.PI / 2; if (h.eixo === 'x') q.rotation.y = Math.PI / 2; q.add(new THREE.Mesh(cubo(h.cubo), mats.anel));
    for (let i = 0; i < h.pas; i++) { const b = new THREE.Mesh(pa(h.larga), std(0x1a1e27, { side: THREE.DoubleSide })); b.scale.set(h.r, h.r, h.r); b.rotation.z = i / h.pas * Math.PI * 2 + 0.3; q.add(b); } g.add(q);
  }
  if (chama) for (const [x, y, z, e] of m.jatos) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.28 * e, 2.2 * e, 16), new THREE.MeshBasicMaterial({ color: 0xffb030, transparent: true, opacity: 0.7 })); c.rotation.x = -Math.PI / 2; c.position.set(x, y, z - 1.1 * e); g.add(c); }
  const c = cabine(piloto); c.position.y += m.cab.dy; c.position.z = m.cab.z; g.add(c);
  if (piloto !== 1) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.52, 24, 16), std(0xcfe6f2, { transparent: true, opacity: 0.2, depthWrite: false, roughness: 0.05 })); d.position.set(0, 0.88 + m.cab.dy, m.cab.z); g.add(d); }
  return g;
}
let r, cena, cam;
export function foto(g, w, h, pos, alvo, { fundo = null, fov = 28 } = {}) {
  if (!r) { r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true }); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1; cena = new THREE.Scene(); cena.add(new THREE.HemisphereLight(0xffffff, 0x8890a0, 2.2)); const s = new THREE.DirectionalLight(0xfff4e4, 3); s.position.set(5, 9, 7); cena.add(s); const t = new THREE.DirectionalLight(0xbcd4ff, 1.2); t.position.set(-6, 2, -5); cena.add(t); cam = new THREE.PerspectiveCamera(); }
  cena.background = fundo === null ? null : new THREE.Color(fundo); r.setSize(w, h); cam.fov = fov; cam.aspect = w / h; cam.near = 0.1; cam.far = 100; cam.position.set(...pos); cam.lookAt(...alvo); cam.updateProjectionMatrix(); cena.add(g); r.render(cena, cam); cena.remove(g); return r.domElement;
}
export { AVIOES, PILOTOS };
