// Loja do Roblox: cria os itens à venda e envia os desenhos das partículas.
//   node ferramentas/loja.mjs enviar    cria o que falta, acerta nome e preço do que mudou (precisa de ROBLOX_API_KEY)
//   node ferramentas/loja.mjs lista     mostra os itens e preços, sem falar com o Roblox
// Os números ficam em produtos.json e particulas.json: não apagar, senão os itens seriam criados de novo.
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto';
import { enviar, pedir } from './nuvem.mjs';
const R = path.resolve(import.meta.dirname, '..'), ler = (a, d) => (fs.existsSync(`${R}/${a}`) ? JSON.parse(fs.readFileSync(`${R}/${a}`)) : d), dorme = ms => new Promise(r => setTimeout(r, ms));
const { universo } = ler('lugar.json'), produtos = ler('produtos.json', {}), imagens = ler('particulas.json', {});
/** lê o catálogo gerado pelo exportador */
function catalogo() {
  const t = fs.readFileSync(`${R}/src/comum/Catalogo.luau`, 'utf8'), out = [];
  for (const [lista, tipo, nome] of [['cores', 'cor', 'Cor'], ['turbos', 'turbo', 'Turbo'], ['pilotos', 'piloto', 'Piloto'], ['adesivos', 'adesivo', 'Adesivo'], ['avioes', 'aviao', 'Avião']]) {
    const b = t.split(`C.${lista} = {\n`)[1].split('\n} ::')[0].split('\n'); b.forEach((l, i) => { const p = l.match(/\bp = (\d+)/), n = l.match(/\bn = "([^"]+)"/); if (p) out.push({ chave: `${tipo}-${i}`, nome: `${nome}: ${n[1]}`, preco: +p[1] }); });
  }
  return out;
}
const itens = catalogo();
for (const i of itens) if (!(i.preco >= 50 && i.preco <= (i.chave.startsWith('aviao') ? 500 : 300))) throw Error('preço fora do combinado: ' + JSON.stringify(i));
function gravar() {
  fs.writeFileSync(`${R}/produtos.json`, JSON.stringify(produtos, null, 1) + '\n'); fs.writeFileSync(`${R}/particulas.json`, JSON.stringify(imagens, null, 1) + '\n');
  fs.writeFileSync(`${R}/src/comum/Produtos.luau`, `--!strict\n-- Número de cada item à venda no Roblox. Gerado por ferramentas/loja.mjs, não editar à mão.\nreturn {\n${itens.filter(i => produtos[i.chave]).map(i => `\t["${i.chave}"] = ${produtos[i.chave].id},\n`).join('')}} :: { [string]: number }\n`);
  fs.writeFileSync(`${R}/src/comum/Particulas.luau`, `--!strict\n-- Imagens das partículas do turbo. Gerado por ferramentas/loja.mjs, não editar à mão.\nreturn {\n${Object.entries(imagens).map(([k, v]) => `\t${k} = ${v.id},\n`).join('')}} :: { [string]: number }\n`);
}
const forma = o => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.append(k, String(v)); return f; };
const [o] = process.argv.slice(2), base = `/developer-products/v2/universes/${universo}/developer-products`;
if (o === 'lista') { for (const i of itens) console.log(String(i.preco).padStart(4), i.chave.padEnd(12), i.nome); console.log(itens.length, 'itens'); }
if (o === 'gravar') gravar();
if (o === 'enviar') {
  try {
    for (const a of fs.readdirSync(`${R}/particulas`).filter(a => a.endsWith('.png'))) {
      const n = a.slice(0, -4), d = fs.readFileSync(`${R}/particulas/${a}`), marca = createHash('sha256').update(d).digest('hex').slice(0, 16);
      if (imagens[n]?.marca !== marca) { imagens[n] = { marca, id: await enviar('Image', `Aero Volei turbo ${n}`, d, 'image/png') }; gravar(); }
    }
    console.log('partículas: ok');
  } catch (e) { console.log(`::warning::Partículas: ${e.message}. O que faltou vai na próxima publicação.`); }
  let novos = 0, mudou = 0;
  try {
    // o que já existe no Roblox: se uma publicação anterior parou no meio, reaproveita pelo nome em vez de duplicar
    const la = new Map(), porId = new Map();
    const ler = async () => { let pagina = ''; do { const r = await pedir(`${base}/creator?pageSize=50${pagina && '&pageToken=' + encodeURIComponent(pagina)}`); for (const p of r.developerProducts || []) { la.set(p.name, p); porId.set(p.productId, p); } pagina = r.nextPageToken || ''; await dorme(150); } while (pagina); };
    await ler();
    for (const i of itens) {
      const meu = produtos[i.chave], la_ = (meu && porId.get(meu.id)) || la.get(i.nome);
      if (!la_) {
        const r = await pedir(base, { method: 'POST', umaVez: true, body: forma({ name: i.nome, description: 'Item de garagem do Aero Vôlei. Só aparência: não muda o desempenho.', isForSale: true, price: i.preco, isManagedPricingEnabled: false }) });
        if (!r.productId) throw Error('resposta sem número: ' + JSON.stringify(r).slice(0, 200));
        produtos[i.chave] = { id: r.productId, preco: i.preco }; novos++; gravar(); await dorme(450);
      } else {
        const preco = la_.priceInformation?.defaultPriceInRobux;
        if (la_.name !== i.nome || preco !== i.preco || la_.isForSale === false) { console.log(`acertando ${i.chave}: "${la_.name}" ${preco} ${la_.isForSale} -> "${i.nome}" ${i.preco}`); await pedir(`${base}/${la_.productId}`, { method: 'PATCH', body: forma({ name: i.nome, isForSale: true, price: i.preco, isManagedPricingEnabled: false }) }); mudou++; await dorme(450); }
        produtos[i.chave] = { id: la_.productId, preco: i.preco };
      }
    }
    // nome que o filtro do Roblox recusa vira ####: a compra funciona, mas quem compra não lê o que é. Trocar o nome em modelos/
    if (novos + mudou) { await dorme(3000); await ler(); }
    for (const i of itens) if (/#{3}/.test(porId.get(produtos[i.chave].id)?.name)) console.log(`::warning::Loja: o Roblox censurou o nome de ${i.chave}, "${i.nome}"`);
    console.log(`loja: ${itens.length} itens, ${novos} criados agora, ${mudou} acertados`);
  } catch (e) { console.log(`::warning::Loja: ${e.message}. Criados agora: ${novos}. O que faltou vai na próxima publicação.`); }
  gravar();
}
