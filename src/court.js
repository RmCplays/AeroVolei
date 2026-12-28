// Bola de vôlei e rede.
import * as THREE from 'three';

/** bola com gomos em seis faces, três faixas cada, como numa bola de vôlei de verdade */
export function buildBall(radius) {
  const W = 1024, H = 512, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(W, H);
  const colors = [[255, 205, 30], [24, 82, 200], [247, 247, 242]];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const phi = i / W * Math.PI * 2, th = j / H * Math.PI;
    const v = [-Math.cos(phi) * Math.sin(th), Math.cos(th), Math.sin(phi) * Math.sin(th)];
    const m = v.map(Math.abs), face = m[0] >= m[1] && m[0] >= m[2] ? 0 : m[1] >= m[2] ? 1 : 2;
    const a = v[(face + 1) % 3] / m[face], b = v[(face + 2) % 3] / m[face];
    const u = (a + 1) * 1.5, strip = Math.min(2, Math.floor(u));
    const seam = Math.min(Math.abs(u - Math.round(u)) / 1.5, 1 - Math.abs(b), 1 - Math.abs(a));
    const shade = Math.min(1, 0.45 + seam * 26), c = colors[(strip + face) % 3], grain = 1 - (((i * 7) ^ (j * 13)) % 5) * 0.012;
    img.data.set([c[0] * shade * grain, c[1] * shade * grain, c[2] * shade * grain, 255], (j * W + i) * 4);
  }
  ctx.putImageData(img, 0, 0);
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const group = new THREE.Group();
  group.add(new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 48), new THREE.MeshPhysicalMaterial({ map, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.25 })));
  return group;
}

export function buildNet(scene, hw, height) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const c = cv.getContext('2d'); c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 5; c.strokeRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(hw * 2 / 1.5, height / 1.5); map.anisotropy = 8;
  const add = (geo, mat, x, y, z = 0, rz = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.z = rz; scene.add(o); return o; };
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.45, ...o });
  add(new THREE.PlaneGeometry(hw * 2, height), new THREE.MeshBasicMaterial({ map, transparent: true, side: THREE.DoubleSide, depthWrite: false }), 0, height / 2);
  // fita superior, cabo e postes acolchoados com antenas listradas
  add(new THREE.CapsuleGeometry(0.3, hw * 2 - 0.6, 6, 16), std(0xfafafa), 0, height, 0, Math.PI / 2);
  add(new THREE.CylinderGeometry(0.1, 0.1, hw * 2, 10), std(0xe8e8e8), 0, 0.12, 0, Math.PI / 2);
  for (const s of [-1, 1]) {
    const x = s * hw;
    add(new THREE.CylinderGeometry(0.3, 0.3, height + 0.8, 24), std(0xc9d1de, { metalness: 0.85, roughness: 0.25 }), x, (height + 0.8) / 2);
    add(new THREE.CapsuleGeometry(0.62, height * 0.55, 8, 24), std(0xffc61a), x, height * 0.4);
    add(new THREE.SphereGeometry(0.42, 24, 16), std(0xffc61a), x, height + 0.9);
    for (let i = 0; i < 6; i++) add(new THREE.CylinderGeometry(0.09, 0.09, 0.8, 10), std(i % 2 ? 0xffffff : 0xe0342b), x - s * 0.7, height + 0.4 + i * 0.8);
    add(new THREE.CylinderGeometry(1.1, 1.3, 0.35, 32), std(0x2a3142), x, 0.18);
  }
}
