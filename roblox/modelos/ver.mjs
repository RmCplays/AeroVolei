// Folha de conferência dos modelos da loja:  node modelos/ver.mjs avioes|pilotos|pinturas saida.png [de] [ate]
import fs from 'node:fs'; import path from 'node:path'; import { build } from 'esbuild'; import { launch } from '../../tests/lib.mjs';
const [que, saida, de = '0', ate = '99', vista = 'frente'] = process.argv.slice(2), dir = import.meta.dirname;
const js = (await build({ entryPoints: [path.join(dir, 'folha.js')], bundle: true, format: 'iife', write: false })).outputFiles[0].text;
const br = await launch(), p = await (await br.newContext()).newPage(); p.setDefaultTimeout(0); p.on('pageerror', e => console.error(e.stack)); p.on('console', m => /GPU|GL Driver/.test(m.text()) || console.log(m.text()));
await p.setContent('<!doctype html><body></body>'); await p.addScriptTag({ content: js });
fs.writeFileSync(saida, Buffer.from((await p.evaluate(a => window.folha(...a), [que, +de, +ate, vista])).split(',')[1], 'base64')); await br.close();
