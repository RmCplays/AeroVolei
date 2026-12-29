// Estúdio para renderizar imagens dos modelos (não entra no jogo).
import * as THREE from 'three';
import { criarGrafica } from './grafica.js';
import { MAPS } from './maps.js';
import { planeMesh } from './skins.js';
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
document.body.style.margin = 0; document.body.append(r.domElement);
const scene = new THREE.Scene(), gfx = criarGrafica(r, scene);
gfx.usar({ sombras: 2, brilho: 0, bordas: 1 }); gfx.ambiente(MAPS.floresta.luz); gfx.foco(0, 0, 0, 6);
const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
let cur;
window.shot = (skin, w, h, pos, look, flame = false) => {
  if (cur) scene.remove(cur.g);
  cur = planeMesh(0, false, skin); cur.g.children.at(-1).visible = false; cur.flame.visible = flame; scene.add(cur.g);
  r.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); cam.position.set(...pos); cam.lookAt(...look); r.render(scene, cam);
  return r.domElement.toDataURL('image/png');
};
window.frame = (t, pos, look) => { cur.anim(t); cam.position.set(...pos); cam.lookAt(...look); r.render(scene, cam); return r.domElement.toDataURL('image/png'); };
