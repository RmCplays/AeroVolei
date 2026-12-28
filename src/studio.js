// Estúdio para renderizar imagens dos modelos (não entra no jogo).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { planeMesh } from './skins.js';
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
document.body.style.margin = 0; document.body.append(r.domElement);
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.4;
scene.background = new THREE.Color(0x9cc4e8);
scene.add(new THREE.HemisphereLight(0xdcecff, 0x54607a, 1.1));
const sun = new THREE.DirectionalLight(0xffffff, 1.15); sun.position.set(5, 9, 7); scene.add(sun);
const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
let cur;
window.shot = (skin, w, h, pos, look, flame = false) => {
  if (cur) scene.remove(cur.g);
  cur = planeMesh(0, false, skin); cur.g.children.at(-1).visible = false; cur.flame.visible = flame; scene.add(cur.g);
  r.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); cam.position.set(...pos); cam.lookAt(...look); r.render(scene, cam);
  return r.domElement.toDataURL('image/png');
};
window.frame = (t, pos, look) => { cur.anim(t); cam.position.set(...pos); cam.lookAt(...look); r.render(scene, cam); return r.domElement.toDataURL('image/png'); };
