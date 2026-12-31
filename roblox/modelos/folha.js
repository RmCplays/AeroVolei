import { Vector3 } from 'three';
// Usada por ver.mjs: desenha vários modelos lado a lado numa imagem só.
import { aviao, foto, AVIOES, PILOTOS, cabine } from './cena.js';
import { COCKPITS } from '../../src/skins.js';
const VISTAS = { frente: [[6.2, 4.2, 8.2], [0, 0.25, 0]], tras: [[-5.6, 4.4, -8.6], [0, 0.25, 0]], cima: [[0, 11, 0.01], [0, 0, 0]], lado: [[10.6, 0.6, 0], [0, 0.3, 0]], baixo: [[5, -6, 7], [0, 0, 0]] };
window.folha = (que, de, ate, vista) => {
  const l = que === 'avioes' ? ['Clássico', ...AVIOES.map(a => a[0])] : [...COCKPITS, ...PILOTOS].map(c => c[1]), ids = l.map((_, i) => i).filter(i => i >= de && i <= ate), col = que === 'avioes' ? Math.min(3, ids.length) : 6, w = que === 'avioes' ? 460 : 230, h = que === 'avioes' ? 330 : 230, c = document.createElement('canvas'); c.width = col * w; c.height = Math.ceil(ids.length / col) * h; const k = c.getContext('2d'); k.font = 'bold 18px Arial';
  ids.forEach((i, n) => { const x = n % col * w, y = Math.floor(n / col) * h; let tri = 0, g; if (que === 'avioes') { g = aviao(i, { piloto: i % 16 }); k.drawImage(foto(g, w, h, ...VISTAS[vista], { fundo: 0x9fb4c8, fov: 28 }), x, y); } else { g = cabine(i); k.drawImage(foto(g, w, h, vista === 'lado' ? [2.4, 1.3, 1.2] : [0.7, 1.2, 2.5], [0, 0.82, 0], { fundo: 0x9fb4c8, fov: 28 }), x, y); }
    if (que !== 'avioes') { let m = 0, b = 0; const v = new Vector3(); g.updateMatrixWorld(true); g.traverse(o => { if (o.isMesh) for (let q = o.geometry.attributes.position, n = 0; n < q.count; n++) { v.fromBufferAttribute(q, n).applyMatrix4(o.matrixWorld); v.y -= g.position.y; v.divideScalar(g.scale.x); b = Math.min(b, v.y); v.y -= 0.73; m = Math.max(m, v.length()); } }); if (m > 0.79) console.log(l[i], 'passa da cúpula:', m.toFixed(3)); }
    g.traverse(o => { if (o.isMesh) tri += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; }); k.fillStyle = '#111'; k.fillText(`${i} ${l[i]} (${Math.round(tri)})`, x + 8, y + 22); });
  return c.toDataURL();
};
import { PINTURAS } from './pinturas.js';
import { LIVERIES, liveryThumb } from '../../src/liveries.js';
export const juntarPinturas = () => { if (LIVERIES.length < 60) LIVERIES.push(...PINTURAS); };
const antes = window.folha; window.folha = (que, de, ate, vista) => {
  if (que !== 'pinturas') return antes(que, de, ate, vista); juntarPinturas();
  const ids = LIVERIES.map((_, i) => i).filter(i => i && i >= de && i <= ate), col = 9, w = 150, c = document.createElement('canvas'); c.width = col * w; c.height = Math.ceil(ids.length / col) * (w + 6); const k = c.getContext('2d'); k.fillStyle = '#33404f'; k.fillRect(0, 0, 9999, 9999); k.font = '12px Arial';
  ids.forEach((i, n) => { const x = n % col * w, y = Math.floor(n / col) * (w + 6); k.drawImage(liveryThumb(i), x + 6, y, 138, 138); k.fillStyle = '#fff'; k.fillText(i + ' ' + LIVERIES[i][0], x + 4, y + 148); }); return c.toDataURL();
};
import { CORES, TURBOS, PARTICULAS, particula } from './cores.js';
const antes2 = window.folha; window.folha = (que, ...r) => {
  if (que !== 'particulas') return antes2(que, ...r); const c = document.createElement('canvas'), n = Object.keys(PARTICULAS); c.width = 7 * 132; c.height = 3 * 150; const k = c.getContext('2d'); k.fillStyle = '#33506a'; k.fillRect(0, 0, 9999, 9999); k.fillStyle = '#fff'; k.font = '14px Arial';
  n.forEach((q, i) => { k.drawImage(particula(q), i % 7 * 132, Math.floor(i / 7) * 150); k.fillText(q, i % 7 * 132 + 6, Math.floor(i / 7) * 150 + 144); }); console.log('cores', CORES.length, 'turbos', TURBOS.length, 'partículas', n.length, TURBOS.filter(t => t.fx && !PARTICULAS[t.fx]).map(t => t.n).join()); return c.toDataURL();
};
