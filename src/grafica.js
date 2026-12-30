// Luz, sombras, céu, reflexos e acabamento da imagem (curva de cor e brilho).
// Cada efeito liga e desliga pelas configurações de vídeo (video.js).
import * as THREE from 'three';

const GRADE = /* glsl */`
vec3 avGrade(vec3 c) {
  vec3 a = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722)), t = (l * (2.51 * l + 0.03)) / (l * (2.43 * l + 0.59) + 0.14);
  a = clamp(mix(a, c * (t / max(l, 1e-4)), 0.4), 0.0, 1.0);
  a = mix(a, a * a * (3.0 - 2.0 * a), 0.2);
  a = mix(vec3(dot(a, vec3(0.3, 0.55, 0.15))), a, 0.9);
  a *= mix(vec3(0.95, 0.99, 1.07), vec3(1.025, 1.0, 0.965), smoothstep(0.0, 0.6, dot(a, vec3(0.3333))));
  return clamp(a, 0.0, 1.0);
}`;
// a mesma curva vale com e sem o acabamento, para as cores não mudarem entre os níveis
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment
  .replace('vec3 CustomToneMapping( vec3 color ) { return color; }', GRADE + '\nvec3 CustomToneMapping( vec3 color ) { return avGrade(color * toneMappingExposure); }');

const c3 = h => new THREE.Color(h);
/** ruído contínuo que se repete sem emenda, usado por chão, água e céu */
let noiseTex;
export function ruido() {
  if (noiseTex) return noiseTex;
  const n = 256, data = new Uint8Array(n * n * 4);
  let s = 7; const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const layers = [8, 16, 32, 64].map(k => [k, Float32Array.from({ length: k * k * 2 }, r)]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let ch = 0; ch < 2; ch++) {
    let v = 0, a = 0.5;
    for (const [k, g] of layers) {
      const fx = x / n * k, fy = y / n * k, ix = Math.floor(fx), iy = Math.floor(fy), u = fx - ix, w = fy - iy, su = u * u * (3 - 2 * u), sw = w * w * (3 - 2 * w), at = (i, j) => g[((i % k) + (j % k) * k) * 2 + ch];
      v += a * ((at(ix, iy) * (1 - su) + at(ix + 1, iy) * su) * (1 - sw) + (at(ix, iy + 1) * (1 - su) + at(ix + 1, iy + 1) * su) * sw); a *= 0.5;
    }
    data[(y * n + x) * 4 + ch] = Math.min(255, v / 0.9375 * 255);
  }
  noiseTex = new THREE.DataTexture(data, n, n); noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping;
  noiseTex.magFilter = THREE.LinearFilter; noiseTex.minFilter = THREE.LinearMipmapLinearFilter; noiseTex.generateMipmaps = true; noiseTex.needsUpdate = true;
  return noiseTex;
}

/** leve = "Detalhes do cenário" no mínimo: materiais e formas mais baratos */
export const ajuste = { leve: false };
export const tempo = { value: 0 }; // relógio dos efeitos de vento, água e céu
const skyUniforms = { top: { value: c3(0) }, horizon: { value: c3(0) }, ground: { value: c3(0) }, sunCol: { value: c3(0) }, sunDir: { value: new THREE.Vector3(0, 1, 0) },
  stars: { value: 0 }, nebula: { value: 0 }, wisps: { value: 0 }, below: { value: 0 }, disc: { value: 1 }, noise: { value: null }, time: tempo };
function skyMaterial(env) {
  return new THREE.ShaderMaterial({
    uniforms: { ...skyUniforms, below: { value: env ? 1 : 0 }, disc: { value: env ? 0 : 1 } }, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */`
      uniform vec3 top, horizon, ground, sunCol, sunDir; uniform float stars, nebula, wisps, below, disc, time; uniform sampler2D noise; varying vec3 vD;
      float hash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main() {
        vec3 d = normalize(vD); float h = clamp(d.y, 0.0, 1.0), s = max(dot(d, sunDir), 0.0);
        vec3 c = mix(horizon, top, 1.0 - pow(1.0 - h, 2.6));
        c += sunCol * (pow(s, 5.0) * 0.10 + pow(s, 40.0) * 0.22) * (1.0 - h * 0.4);
        if (nebula > 0.0) {
          vec2 q = vec2(atan(d.z, d.x) / 6.2832, d.y * 0.42);
          float a = texture2D(noise, q * vec2(2.0, 1.0)).r, b = texture2D(noise, q * vec2(3.0, 2.0) + 0.37).g, alt = (d.y - 0.25 + 0.3 * d.x) * 2.4, band = exp(-alt * alt);
          c += nebula * band * (vec3(0.42, 0.13, 0.55) * smoothstep(0.42, 0.85, a) + vec3(0.05, 0.28, 0.5) * smoothstep(0.42, 0.8, b));
        }
        if (stars > 0.0) {
          vec3 g = d * 190.0, id = floor(g); float r = hash(id), tw = 0.75 + 0.25 * sin(time * 2.0 + r * 90.0);
          float p = smoothstep(0.42, 0.0, length(fract(g) - 0.5)) * step(0.9965, r) * tw;
          c += stars * p * mix(vec3(0.7, 0.82, 1.0), vec3(1.0, 0.88, 0.7), fract(r * 733.0)) * smoothstep(-0.02, 0.2, d.y + nebula) * 2.4;
        }
        if (wisps > 0.0) {
          vec2 u = d.xz / (h + 0.22); float w = texture2D(noise, u * vec2(0.10, 0.045) + time * 0.0006).r * texture2D(noise, u * vec2(0.27, 0.12) - time * 0.0004).g;
          c = mix(c, mix(vec3(1.0), sunCol, 0.35) * 1.05, wisps * smoothstep(0.24, 0.52, w) * smoothstep(0.03, 0.3, h) * 0.6);
        }
        c += disc * sunCol * smoothstep(0.99925, 0.9996, s) * 9.0 + (1.0 - disc) * sunCol * smoothstep(0.93, 0.985, s) * 5.0;
        c = mix(c, ground, below * smoothstep(0.0, -0.08, d.y));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}

// Um único ponto inválido (NaN ou infinito) vira um quadrado preto depois de passar pelo brilho. Os materiais não devem criar nenhum
// (cuidado com pow de número negativo e exp de posição na borda da peça); esta é a segunda barreira. Olha os bits porque a placa pode "otimizar" isnan().
const RUIM = 'bool ruim(vec3 c) { return any(equal(floatBitsToUint(c) & 0x7f800000u, uvec3(0x7f800000u))); }';
const FULL = `varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const pass = (fragmentShader, uniforms, o = {}) => new THREE.ShaderMaterial({ vertexShader: FULL, fragmentShader: 'varying vec2 vUv;\n' + fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...o });

export function criarGrafica(renderer, scene) {
  const sun = new THREE.DirectionalLight(0xffffff, 3), hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1), rim = new THREE.DirectionalLight(0xffffff, 0.5);
  scene.add(sun, sun.target, hemi, rim, rim.target);
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; sun.shadow.camera.near = 1; sun.shadow.camera.far = 260;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.CustomToneMapping;
  skyUniforms.noise.value = ruido();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), skyMaterial(false)); dome.frustumCulled = false; dome.renderOrder = 5; scene.add(dome);
  const envScene = new THREE.Scene(), envDome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), skyMaterial(true)); envDome.frustumCulled = false; envScene.add(envDome);
  let pmrem = new THREE.PMREMGenerator(renderer), env = null, luz = null;
  const dir = new THREE.Vector3(0.4, 0.8, 0.3);

  /* acabamento do nível alto: cena em alta faixa de luz, brilho em volta do que é muito claro, cor e vinheta */
  const canHdr = renderer.capabilities.isWebGL2 && (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'));
  const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)));
  quad.frustumCulled = false;
  const flat = new THREE.Camera(), LEVELS = 5; let main = null, mips = [], cfg = { sombras: 2, brilho: 1, bordas: 1 };
  const down = pass(`uniform sampler2D t; uniform vec2 px; uniform float cut; ${RUIM}
    void main() {
      vec3 a = texture2D(t, vUv + px * vec2(-1.0, -1.0)).rgb, b = texture2D(t, vUv + px * vec2(1.0, -1.0)).rgb, c = texture2D(t, vUv + px * vec2(-1.0, 1.0)).rgb, d = texture2D(t, vUv + px).rgb, e = texture2D(t, vUv).rgb;
      if (cut > 0.0) { // média que ignora pontos isolados muito claros, para o brilho não cintilar
        vec3 w = vec3(0.0); float s = 0.0;
        vec3 v[5]; v[0] = a; v[1] = b; v[2] = c; v[3] = d; v[4] = e;
        for (int i = 0; i < 5; i++) { if (ruim(v[i])) continue; float l = max(max(v[i].r, v[i].g), v[i].b), k = 1.0 / (1.0 + l); w += min(v[i], vec3(12.0)) * k; s += k; }
        w /= max(s, 1e-4); float l = max(max(w.r, w.g), w.b), soft = clamp(l - cut + 0.4, 0.0, 0.8);
        gl_FragColor = vec4(w * max(soft * soft / 1.6, l - cut) / max(l, 1e-4), 1.0);
      } else gl_FragColor = vec4(e * 0.36 + (a + b + c + d) * 0.16, 1.0);
    }`, { t: { value: null }, px: { value: new THREE.Vector2() }, cut: { value: 0 } });
  const up = pass(`uniform sampler2D t; uniform vec2 px; uniform float k;
    void main() {
      vec3 s = texture2D(t, vUv).rgb * 4.0;
      s += (texture2D(t, vUv + vec2(px.x, 0.0)).rgb + texture2D(t, vUv - vec2(px.x, 0.0)).rgb + texture2D(t, vUv + vec2(0.0, px.y)).rgb + texture2D(t, vUv - vec2(0.0, px.y)).rgb) * 2.0;
      s += texture2D(t, vUv + px).rgb + texture2D(t, vUv - px).rgb + texture2D(t, vUv + vec2(px.x, -px.y)).rgb + texture2D(t, vUv + vec2(-px.x, px.y)).rgb;
      gl_FragColor = vec4(s / 16.0 * k, 1.0);
    }`, { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 0.8 } }, { blending: THREE.AdditiveBlending, transparent: true });
  const final = pass(`uniform sampler2D t, b; uniform float exposure, bloom, views; ${GRADE} ${RUIM}
    void main() {
      vec3 c = texture2D(t, vUv).rgb;
      if (ruim(c)) { // ponto inválido: usa a média dos vizinhos bons
        ivec2 p = ivec2(gl_FragCoord.xy), fim = textureSize(t, 0) - 1; vec3 m = vec3(0.0); float n = 0.0;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec3 v = texelFetch(t, clamp(p + ivec2(x, y), ivec2(0), fim), 0).rgb; if (!ruim(v)) { m += v; n += 1.0; } }
        c = m / max(n, 1.0);
      }
      c += texture2D(b, vUv).rgb * bloom;
      vec2 q = vec2(fract(vUv.x * views), vUv.y) - 0.5; c *= 1.0 - dot(q, q) * 0.42;
      c = avGrade(c * exposure);
      c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
      c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0; // evita faixas no degradê do céu
      gl_FragColor = vec4(c, 1.0);
    }`, { t: { value: null }, b: { value: null }, exposure: { value: 1 }, bloom: { value: 0.16 }, views: { value: 1 } });
  const size = new THREE.Vector2();
  function targets() {
    renderer.getDrawingBufferSize(size);
    const samples = cfg.bordas ? 4 : 0;
    if (main && main.width === size.x && main.height === size.y && main.samples === samples) return;
    drop();
    main = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples });
    for (let i = 0, w = size.x, h = size.y; i < LEVELS; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); mips.push(new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false })); }
  }
  function drop() { main?.dispose(); mips.forEach(m => m.dispose()); main = null; mips = []; }
  const draw = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(quad, flat); };

  // sem brilho, a passagem extra só é usada se a tela foi criada com o outro tipo de borda
  const aa = renderer.getContext().getContextAttributes()?.antialias ? 1 : 0, usaPost = () => canHdr && (cfg.brilho || cfg.bordas !== aa);
  let quadro = 0;
  const gfx = {
    sun,
    /** para os testes: pontos da última imagem com valor inválido (NaN ou infinito), que o brilho espalharia em quadrados pretos */
    invalidos() {
      if (!main) return null;
      const w = main.width, h = main.height, px = new Uint16Array(w * h * 4), out = [];
      renderer.readRenderTargetPixels(main, 0, 0, w, h, px);
      for (let i = 0; i < px.length; i++) if (i % 4 < 3 && (px[i] & 0x7c00) === 0x7c00) { out.push([(i >> 2) % w, Math.floor((i >> 2) / w), px[i]]); i |= 3; }
      return out;
    },
    /** aplica as configurações sem reiniciar o jogo */
    usar(c) {
      cfg = c; ajuste.leve = !c.cenario; sun.castShadow = c.sombras > 0;
      const s = [512, 1024, 2048, 4096][c.sombras];
      if (sun.shadow.mapSize.x !== s) { sun.shadow.mapSize.set(s, s); sun.shadow.map?.dispose(); sun.shadow.map = null; }
      if (!usaPost()) drop();
      final.uniforms.bloom.value = c.brilho ? 0.16 : 0;
    },
    /** luz do mapa: cores do céu, sol e reflexos nos aviões */
    ambiente(l) {
      luz = l;
      dir.set(...l.dir).normalize();
      const u = skyUniforms;
      u.top.value.set(l.top); u.horizon.value.set(l.horizon); u.ground.value.set(l.chao); u.sunCol.value.set(l.sol).multiplyScalar(l.brilho ?? 1); u.sunDir.value.copy(dir);
      u.stars.value = l.estrelas ?? 0; u.nebula.value = l.nebulosa ?? 0; u.wisps.value = ajuste.leve ? 0 : l.veu ?? 0;
      sun.color.set(l.sol); sun.intensity = l.forca ?? 3.2;
      hemi.color.set(l.ceu ?? l.horizon); hemi.groundColor.set(l.chao).lerp(c3(0xffffff), 0.22); hemi.intensity = l.sombra ?? 1.4;
      rim.color.set(l.horizon); rim.intensity = l.contra ?? 0.7; rim.position.set(-dir.x * 50, 22, -dir.z * 50 - 20);
      renderer.toneMappingExposure = l.exposicao ?? 0.9;
      env?.dispose(); env = pmrem.fromScene(envScene, 0.015); scene.environment = env.texture; scene.environmentIntensity = l.reflexo ?? 0.55;
      scene.background = null; scene.fog = new THREE.Fog(l.nevoa ?? l.horizon, ...l.fog);
    },
    /** região que recebe sombra: a arena na partida, só o avião na garagem */
    foco(x, y, z, raio) {
      const c = sun.shadow.camera;
      sun.target.position.set(x, y, z); sun.position.copy(dir).multiplyScalar(130).add(sun.target.position);
      if (c.right !== raio) { c.left = c.bottom = -raio; c.right = c.top = raio; c.updateProjectionMatrix(); }
    },
    /** desenha as vistas (uma ou duas); f(i) prepara a câmera i e a devolve; nomes(i) escolhe os nomes visíveis nela */
    desenhar(n, f, nomes) {
      const w = innerWidth / n, post = usaPost();
      renderer.info.autoReset = false; renderer.info.reset();
      const cams = [], par = quadro++ % 2;
      renderer.shadowMap.autoUpdate = cfg.sombras > 1 || par === 0; // sombras médias: atualizadas em quadros alternados
      if (post) targets();
      for (let i = 0; i < n; i++) {
        const cam = cams[i] = f(i); cam.layers.set(0);
        if (post) { const pw = Math.floor(size.x / n); main.viewport.set(i * pw, 0, pw, size.y); main.scissor.set(i * pw, 0, pw, size.y); main.scissorTest = true; renderer.setRenderTarget(main); }
        else { renderer.setRenderTarget(null); renderer.setScissorTest(true); renderer.setViewport(i * w, 0, w, innerHeight); renderer.setScissor(i * w, 0, w, innerHeight); }
        if (i) renderer.shadowMap.autoUpdate = false; // a sombra é a mesma para as duas vistas
        renderer.render(scene, cam);
      }
      renderer.shadowMap.autoUpdate = true;
      if (post) {
        renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
        const tone = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = false;
        let src = main;
        if (cfg.brilho) mips.forEach((m, i) => { down.uniforms.t.value = src.texture; down.uniforms.px.value.set(1 / src.width, 1 / src.height); down.uniforms.cut.value = i ? 0 : 1.15; draw(down, m); src = m; });
        if (cfg.brilho) for (let i = LEVELS - 1; i > 0; i--) { up.uniforms.t.value = mips[i].texture; up.uniforms.px.value.set(1 / mips[i].width, 1 / mips[i].height); draw(up, mips[i - 1]); }
        final.uniforms.t.value = main.texture; final.uniforms.b.value = mips[0].texture; final.uniforms.exposure.value = renderer.toneMappingExposure; final.uniforms.views.value = n;
        draw(final, null); renderer.toneMapping = tone;
      }
      // nomes e mira por cima de tudo, sem passar pela curva de cor
      renderer.setRenderTarget(null); renderer.setScissorTest(true); renderer.autoClear = false;
      cams.forEach((cam, i) => { renderer.setViewport(i * w, 0, w, innerHeight); renderer.setScissor(i * w, 0, w, innerHeight); nomes?.(i); cam.layers.set(1); renderer.render(scene, cam); cam.layers.set(0); });
      renderer.autoClear = true;
    }
  };
  // a placa de vídeo pode reiniciar no meio do jogo (driver, suspensão): o three refaz quase tudo, menos os reflexos, que são gerados aqui
  renderer.domElement.addEventListener('webglcontextrestored', () => { pmrem = new THREE.PMREMGenerator(renderer); env = null; main = null; mips = []; if (luz) gfx.ambiente(luz); });
  return gfx;
}

/** nível inicial: placas fracas ou sem aceleração começam mais leves; quem decide de verdade é a medição durante o jogo */
export function nivelInicial() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2'), ext = gl.getExtension('WEBGL_debug_renderer_info'), name = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    if (/swiftshader|llvmpipe|software|basic render/i.test(name)) return 'baixo';
    if (/intel.*(hd|uhd)|mali|adreno|powervr/i.test(name)) return 'medio';
  } catch { }
  return 'alto';
}
