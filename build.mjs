import { build } from 'esbuild'; import fs from 'fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false, legalComments: 'inline' });
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
// letras do jogo (src/fontes, licença OFL) vão dentro do próprio index.html: não dependem de outro site
const fontes = [['Barlow Condensed', 800, 'italic'], ['Barlow Condensed', 600, 'normal'], ['Barlow', 500, 'normal'], ['Barlow', 600, 'normal']].map(([nome, peso, estilo]) =>
  `@font-face{font-family:"${nome}";font-weight:${peso};font-style:${estilo};font-display:block;src:url(data:font/woff2;base64,${fs.readFileSync(`src/fontes/${nome.toLowerCase().replace(' ', '-')}-${peso}-${estilo}.woff2`, 'base64')}) format("woff2")}`).join('\n');
fs.writeFileSync('index.html', fs.readFileSync('src/page.html', 'utf8').replace('<!doctype html>', '<!DOCTYPE html>').replace('/*FONTES*/', () => fontes).replace('/*JS*/', () => js));
