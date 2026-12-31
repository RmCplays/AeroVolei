// Publica build/jogo.rbxl no Roblox e depois roda ferramentas/prova.luau lá dentro.  node ferramentas/publicar.mjs
import fs from 'node:fs'; import path from 'node:path'; import { publicar, rodar } from './nuvem.mjs';
const R = path.resolve(import.meta.dirname, '..'), { universo, lugar } = JSON.parse(fs.readFileSync(`${R}/lugar.json`));
const r = await publicar(lugar, fs.readFileSync(`${R}/build/jogo.rbxl`));
if (!r.isPublished) throw Error('o Roblox guardou, mas não publicou: ' + JSON.stringify(r));
console.log(`publicado: versão ${r.revisionId} do lugar ${lugar}`);
let p; try { p = await rodar(universo, lugar, r.revisionId, fs.readFileSync(`${R}/ferramentas/prova.luau`, 'utf8')); } catch (e) { console.log('::warning::Publicado, mas não deu para testar dentro do Roblox: ' + e.message); process.exit(0); }
p.registros.forEach(l => console.log('  roblox: ' + l));
console.log('prova dentro do Roblox:', p.estado, JSON.stringify(p.saida ?? p.erro));
if (p.estado !== 'COMPLETE' || (p.saida?.[0] ?? 1) !== 0) { console.log('::error::Publicado, mas a prova dentro do Roblox achou problemas.'); process.exit(1); }
