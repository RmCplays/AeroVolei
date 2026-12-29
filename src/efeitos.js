// Faíscas e rastros das asas. Tudo em duas malhas fixas: nada é criado durante a partida.
import * as THREE from 'three';

const N = 260, tmp = new THREE.Vector3(), c = new THREE.Color(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), dir = new THREE.Vector3();
export function criarEfeitos(scene) {
  const geo = new THREE.OctahedronGeometry(0.2, 1); geo.scale(0.8, 0.8, 1.9);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial(), N); mesh.frustumCulled = false; mesh.count = 0; scene.add(mesh);
  const live = Array.from({ length: N }, () => ({ t: 0, d: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), r: 1, g: 1, b: 1 })); let next = 0, todas = true;
  mesh.setColorAt(0, c.set(0xffffff));

  /* rastros: fitas que nascem nas pontas das asas durante o turbo ou em curva forte */
  const SEG = 26, MAX = 12, pos = new Float32Array(MAX * SEG * 2 * 3), col = new Float32Array(MAX * SEG * 2 * 4), idx = [];
  for (let t = 0; t < MAX; t++) for (let i = 0; i < SEG - 1; i++) { const a = (t * SEG + i) * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); tg.setAttribute('color', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage)); tg.setIndex(idx);
  const trail = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })); trail.frustumCulled = false; trail.renderOrder = 8; scene.add(trail);
  let hist = [];

  return {
    configurar(on) { todas = !!on; trail.visible = todas; if (!on) hist = []; },
    limpar() { hist = []; col.fill(0); tg.attributes.color.needsUpdate = true; live.forEach(p => p.t = 0); },
    /** estouro de n faíscas */
    faiscas(x, y, z, color, n) {
      c.set(color); if (!todas) n = Math.ceil(n / 3);
      for (let i = 0; i < n; i++) {
        const p = live[next]; next = (next + 1) % N; const hot = 1.2 + Math.random() * 1.6;
        p.p.set(x, y, z); p.v.set(Math.random() - 0.5, Math.random() - 0.4, Math.random() - 0.5).normalize().multiplyScalar(8 + Math.random() * 16); p.t = p.d = 0.35 + Math.random() * 0.5; p.r = c.r * hot; p.g = c.g * hot; p.b = c.b * hot;
      }
    },
    /** meshes: aviões na tela; planes: estado de cada um */
    animar(dt, meshes, planes) {
      let k = 0;
      for (const p of live) {
        if (p.t <= 0) continue; p.t -= dt; if (p.t <= 0) continue;
        p.v.y -= 20 * dt; p.v.multiplyScalar(1 - dt * 1.5); p.p.addScaledVector(p.v, dt);
        const f = p.t / p.d; mesh.setMatrixAt(k, m4.compose(p.p, q.setFromUnitVectors(Z, dir.copy(p.v).normalize()), s3.setScalar(0.25 + f * 0.9))); mesh.setColorAt(k++, c.setRGB(p.r, p.g, p.b));
      }
      mesh.count = k; mesh.visible = k > 0; if (k) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; }
      if (!todas || dt <= 0) return;
      let t = 0; col.fill(0);
      planes.forEach((p, i) => {
        const g = meshes[i]?.g; if (!g || t >= MAX) return; g.updateMatrixWorld();
        for (const s of [-1, 1]) {
          const h = hist[t] ??= []; tmp.set(s * 2.55, 0.17, 0.1).applyMatrix4(g.matrixWorld); const last = h[0];
          if (last && last.distanceTo(tmp) > 9) h.length = 0; // avião reposicionado
          const forca = Math.min(1, (p.boosting ? 0.75 : 0) + Math.max(0, Math.abs(p.roll || 0) - 0.55) * 0.7), o = h.length >= SEG ? h.pop() : new THREE.Vector3(); o.copy(tmp); o.a = forca; h.unshift(o);
          for (let j = 0; j < SEG; j++) {
            const e = h[Math.min(j, h.length - 1)], b = (t * SEG + j) * 2, w = 0.05 + j / SEG * 0.09, f = j < h.length ? (1 - j / SEG) ** 1.4 * e.a * 0.5 : 0;
            pos.set([e.x, e.y - w, e.z, e.x, e.y + w, e.z], b * 3); col.set([1, 1, 1, f, 1, 1, 1, f], b * 4);
          }
          t++;
        }
      });
      tg.attributes.position.needsUpdate = true; tg.attributes.color.needsUpdate = true;
    }
  };
}
