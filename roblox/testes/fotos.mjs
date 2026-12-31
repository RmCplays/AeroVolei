// Transforma em PNG o que testes/emulador/foto.luau descreveu. node testes/fotos.mjs [nome...]   (dentro de roblox/)
// É uma aproximação: luz, céu e letras do Roblox de verdade são um pouco diferentes.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { build } from 'esbuild';
const { chromium } = createRequire(import.meta.url)('playwright');
const S = path.resolve('testes/out'), CEU = path.resolve('build/ceu'); // céu: node ferramentas/ceu.mjs gerar
const nomes = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(S).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5));
const js = (await build({ stdin: { contents: `import * as T from 'three'; window.T=T;`, resolveDir: path.resolve('..') }, bundle: true, write: false, format: 'iife' })).outputFiles[0].text;
const fam = [['R', 'roboto'], ['RC', 'roboto-condensed']];
const FD = process.env.FONTES || '/tmp/w/fnt';
const fontes = fam.flatMap(([f, p]) => [500, 700, 800, 900].flatMap(w => ['normal', 'italic'].map(s => { const a = `${FD}/fontsource-${p}-6.0.1/package/files/${p}-latin-${w}-${s}.woff2`; return fs.existsSync(a) ? `@font-face{font-family:${f};font-weight:${w};font-style:${s};src:url(data:font/woff2;base64,${fs.readFileSync(a, 'base64')})}` : ''; }))).join('');
const pagina = `<!doctype html><style>${fontes}*{box-sizing:border-box}body{margin:0;overflow:hidden;background:#000}#ui{position:absolute;inset:0}#ui>div{position:absolute}canvas{position:absolute;left:0;top:0}</style><div id=ui></div><script>${js}</script>`;
const nav = await chromium.launch({ executablePath: fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await nav.newPage();
pg.on('console', m => /GPU stall/.test(m.text()) || console.log('  ', m.text())); pg.on('pageerror', e => console.log('ERRO', e.message));
await pg.route('http://x/**', r => { const f = decodeURIComponent(new URL(r.request().url()).pathname.slice(1)); if (!f) return r.fulfill({ contentType: 'text/html', body: pagina }); const a = path.join(f.startsWith('ceu/') ? CEU : S, path.basename(f)); r.fulfill(fs.existsSync(a) ? { body: fs.readFileSync(a), contentType: f.endsWith('.png') ? 'image/png' : undefined } : { status: 404, body: '' }); });
await pg.goto('http://x/');
await pg.evaluate(() => {
  const bin = async f => (await fetch('/' + f)).arrayBuffer(), imgs = {}, geos = {};
  const imagem = async (n, t) => imgs[n] ??= (async () => { const c = document.createElement('canvas'); [c.width, c.height] = t; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(await bin(`img${n}.bin`)), ...t), 0, 0); return c; })();
  const geo = async n => geos[n] ??= (async () => {
    const b = await bin(`malha${n}.bin`), i = new T.InterleavedBuffer(new Float32Array(b), 9), u = new T.InterleavedBuffer(new Uint8Array(b), 36), g = new T.BufferGeometry();
    g.setAttribute('position', new T.InterleavedBufferAttribute(i, 3, 0)); g.setAttribute('normal', new T.InterleavedBufferAttribute(i, 3, 3)); g.setAttribute('uv', new T.InterleavedBufferAttribute(i, 2, 6));
    const c = new Float32Array(b.byteLength / 36 * 3), k = new T.Color(), a = new Uint8Array(b); for (let j = 0; j < c.length / 3; j++) { k.setRGB(a[j * 36 + 32] / 255, a[j * 36 + 33] / 255, a[j * 36 + 34] / 255, T.SRGBColorSpace); k.toArray(c, j * 3); }
    g.setAttribute('color', new T.BufferAttribute(c, 3)); return g;
  })();
  const M = c => new T.Matrix4().set(c[3], c[4], c[5], c[0], c[6], c[7], c[8], c[1], c[9], c[10], c[11], c[2], 0, 0, 0, 1);
  const R = new T.WebGLRenderer({ antialias: true }); document.body.prepend(R.domElement); R.shadowMap.enabled = true; R.toneMapping = T.ACESFilmicToneMapping;
  const tex = {}, textura = async (n, t) => tex[n] ??= (async () => { const x = new T.CanvasTexture(await imagem(n, t)); x.colorSpace = T.SRGBColorSpace; x.flipY = false; x.anisotropy = 4; x.wrapS = x.wrapT = T.RepeatWrapping; return x; })();
  window.fazer = async nome => {
    const d = await (await fetch(`/${nome}.json`)).json(), ui = document.getElementById('ui'); ui.innerHTML = '';
    R.setPixelRatio(1); R.setSize(...d.tela);
    if (!d.so) {
      const s = new T.Scene(), L = d.luz, ceu = L.ceu || ['#88aacc', '#88aacc', .3, 1];
      s.background = new T.Color(ceu[0]).lerp(new T.Color('#4f86c6'), .35);
      const esp = d.mapa === 'espaco', caras = (esp ? [3, 2, 4, 5, 1, 0] : [0, 0, 4, 5, 0, 0]).map(f => `/ceu/${d.mapa}-${f}.png`);
      try { const c = await new T.CubeTextureLoader().loadAsync(caras); c.colorSpace = T.SRGBColorSpace; s.background = c; } catch { console.log('sem céu para ' + d.mapa); }
      if (ceu[2] > 0) s.fog = new T.FogExp2(new T.Color(ceu[0]), ceu[2] * .0028);
      R.toneMappingExposure = .75 * 2 ** (L.exp || 0);
      s.add(new T.AmbientLight(L.amb, 2.6)); s.add(new T.HemisphereLight('#ffffff', L.amb, .8));
      const sol = new T.DirectionalLight('#fff6e8', L.forca); sol.position.fromArray(L.sol).multiplyScalar(200); s.add(sol);
      if (L.sombras) { sol.castShadow = true; Object.assign(sol.shadow.camera, { left: -110, right: 110, top: 110, bottom: -110, near: 1, far: 600 }); sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -.001; }
      const FORMA = { Block: new T.BoxGeometry(1, 1, 1), Ball: new T.SphereGeometry(.5, 24, 16), Cylinder: new T.CylinderGeometry(.5, .5, 1, 32).rotateZ(Math.PI / 2) };
      for (const p of d.pecas) {
        const m4 = M(p.cf);
        if (p.a > .01) {
          const o = { color: p.cor, vertexColors: !!p.m, side: p.dupla ? T.DoubleSide : T.FrontSide, transparent: p.a < 1, opacity: p.a, depthWrite: p.a > .9 };
          if (p.img) { o.map = await textura(p.img, d.imgs[p.img - 1]); o.color = '#fff'; }
          const mat = p.mat === 'Neon' ? new T.MeshBasicMaterial({ ...o, color: new T.Color(p.cor).multiplyScalar(4) }) : new T.MeshStandardMaterial({ ...o, roughness: p.mat === 'Plastic' ? .9 : .55 });
          const x = new T.Mesh(p.m ? await geo(p.m) : FORMA[p.forma] || FORMA.Block, mat), q = new T.Matrix4();
          if (p.m) q.makeScale(...p.t.map((v, i) => v / Math.max(p.b[i], 1e-4))).multiply(new T.Matrix4().makeTranslation(...p.c.map(v => -v))); else q.makeScale(...p.t);
          x.matrixAutoUpdate = false; x.matrix.copy(m4).multiply(q); x.frustumCulled = false; x.castShadow = p.sombra && p.a > .5; x.receiveShadow = true; s.add(x);
        }
        for (const g of p.guis || []) {
          let map, op = 1;
          if (g.img) { map = await textura(g.img, d.imgs[g.img - 1]); op = g.a; }
          else { const c = document.createElement('canvas'), t = g.texto.replace(/<[^>]+>/g, ''); c.width = 2048; c.height = Math.round(2048 * p.t[1] / p.t[0]) || 32; const k = c.getContext('2d'); k.fillStyle = g.cor; k.font = `900 ${c.height * .65}px R`; k.textBaseline = 'middle'; k.textAlign = t.length > 30 ? 'left' : 'center'; k.fillText(t, t.length > 30 ? 0 : 1024, c.height / 2); map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; }
          const x = new T.Mesh(new T.PlaneGeometry(p.t[0], p.t[1]), new T.MeshBasicMaterial({ map, transparent: true, opacity: op, depthWrite: false })), z = g.face === 'Back' ? 1 : -1;
          if (g.img) { map.flipY = false; x.geometry.attributes.uv.array.forEach((v, i, a) => { if (i % 2) a[i] = 1 - v; }); }
          x.matrixAutoUpdate = false; x.matrix.copy(m4).multiply(new T.Matrix4().makeTranslation(0, 0, z * (p.t[2] / 2 + .02))).multiply(new T.Matrix4().makeRotationY(z > 0 ? 0 : Math.PI)); s.add(x);
        }
      }
      if (d.agua) { const a = new T.Mesh(new T.PlaneGeometry(1700, 1700).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: d.agua[1], roughness: .15, transparent: true, opacity: Math.max(.5, d.agua[2]) })); a.position.y = d.agua[0]; s.add(a); }
      const cam = new T.PerspectiveCamera(d.cam.fov, d.tela[0] / d.tela[1], .5, 3000); cam.matrixAutoUpdate = false; cam.matrix.copy(M(d.cam.cf)); cam.updateMatrixWorld(true);
      R.shadowMap.needsUpdate = true; R.render(s, cam);
    } else { R.setClearColor('#334'); R.clear(); }
    for (const e of d.ui) {
      const o = document.createElement('div'), S = o.style; S.left = e.x + 'px'; S.top = e.y + 'px'; S.width = e.w + 'px'; S.height = e.h + 'px';
      if (e.fundo) S.background = e.fundo + Math.round(e.fa * 255).toString(16).padStart(2, '0');
      if (e.fundo && e.grad) { const g = e.grad, pt = [...new Set([...g.a, ...g.c].map(v => v[0]))].sort((a, b) => a - b), em = (l, t) => { let k = l.findIndex(v => v[0] >= t); if (k <= 0) return l[Math.max(0, k)][1]; const [a, x] = l[k - 1], [b, y] = l[k]; return typeof x === 'number' ? x + (y - x) * (t - a) / (b - a) : y; }; S.background = `linear-gradient(${90 + g.rot}deg, ${pt.map(t => (g.c.length > 1 && g.c[0][1] !== '#ffffff' ? em(g.c, t) : e.fundo) + Math.round(em(g.a, t) * e.fa * 255).toString(16).padStart(2, '0') + ' ' + t * 100 + '%').join(',')})`; }
      if (e.canto) S.borderRadius = e.canto + 'px'; if (e.r) S.transform = `rotate(${e.r}deg)`;
      if (e.corte) { const [a, b, c, f] = e.corte; S.clipPath = `inset(${Math.max(0, b - e.y)}px ${Math.max(0, e.x + e.w - c)}px ${Math.max(0, e.y + e.h - f)}px ${Math.max(0, a - e.x)}px)`; if (e.x > c || e.y > f || e.x + e.w < a || e.y + e.h < b) continue; }
      if (e.traco && !e.letra) S.boxShadow = `0 0 0 ${e.traco[1]}px ${e.traco[0]}`;
      if (e.img) {
        const g = e.img, f = await imagem(g.n, [g.w, g.h]), c = document.createElement('canvas'), rw = g.rw || g.w, rh = g.rh || g.h; c.width = rw; c.height = rh; const k = c.getContext('2d');
        k.drawImage(f, g.rx, g.ry, rw, rh, 0, 0, rw, rh); k.globalCompositeOperation = 'multiply'; k.fillStyle = g.cor; k.fillRect(0, 0, rw, rh); k.globalCompositeOperation = 'destination-in'; k.drawImage(f, g.rx, g.ry, rw, rh, 0, 0, rw, rh);
        S.opacity = g.a;
        if (g.fatia) { const [a, b, x, y, q] = g.fatia, w = [b, rw - x, rh - y, a]; S.borderStyle = 'solid'; S.borderWidth = 0; S.borderImage = `url(${c.toDataURL()}) ${w.join(' ')} fill / ${w.map(v => v * q + 'px').join(' ')} stretch`; }
        else { S.backgroundImage = `url(${c.toDataURL()})`; S.backgroundSize = g.recorta ? 'cover' : '100% 100%'; S.backgroundPosition = 'center'; }
      }
      if (e.pad?.startsWith('rbxthumb')) { S.background = `hsl(${+e.pad.match(/id=(\d+)/)[1] * 67} 30% 45%)`; S.color = '#fff'; S.font = '700 11px R'; S.textAlign = 'center'; S.lineHeight = e.h + 'px'; o.textContent = 'foto'; } // a foto da conta só existe no Roblox
      else if (e.pad) { S.border = '2px solid #fff'; S.borderRadius = '50%'; S.color = '#fff'; S.font = '10px R'; S.textAlign = 'center'; S.lineHeight = e.h + 'px'; o.textContent = e.pad.slice(4).replace('Button', ''); }
      if (e.texto) {
        e.texto.t = e.texto.t.replaceAll('\uE002', 'R$'); // a moeda do Roblox é uma letra especial da fonte dele
        const t = e.texto, i = document.createElement('div'); S.display = 'flex'; S.alignItems = t.alto === 'Top' ? 'flex-start' : 'center'; S.justifyContent = { Left: 'flex-start', Right: 'flex-end', Center: 'center' }[t.lado];
        i.style.cssText = `font:${t.it ? 'italic ' : ''}${t.peso} ${t.px}px/1.0 ${t.fam},R;color:${t.cor};opacity:${t.a};text-align:${t.lado.toLowerCase()};white-space:${t.quebra ? 'pre-wrap' : 'pre'};${t.quebra ? 'width:100%;line-height:1.15;' : ''}${t.corta ? 'max-width:100%;overflow:hidden;text-overflow:ellipsis;padding:.1em 0;' : ''}${e.traco ? `text-shadow:0 0 3px ${e.traco[0]}, 0 1px 2px ${e.traco[0]}` : ''}`;
        if (t.rico) i.innerHTML = t.t; else i.textContent = t.t; o.append(i);
        window.medidos.push([o, i, t.t, nome]);
      }
      ui.append(o);
    }
    await document.fonts.ready; await new Promise(r => setTimeout(r, 60));
    // texto que não cabe no lugar dele
    for (const [o, i, t] of window.medidos) if (i.scrollWidth > o.clientWidth + 2 && o.isConnected && !i.style.overflow) console.log(`${nome}: texto passa ${Math.round(i.scrollWidth - o.clientWidth)}px: ${t.slice(0, 50)}`);
    window.medidos = [];
    return d.tela;
  };
  window.medidos = [];
});
for (const n of nomes) {
  const d = JSON.parse(fs.readFileSync(`${S}/${n}.json`)); await pg.setViewportSize({ width: d.tela[0], height: d.tela[1] });
  await pg.evaluate(n => fazer(n), n); await pg.screenshot({ path: `${S}/${n}.png` }); console.log(n);
}
await nav.close();
