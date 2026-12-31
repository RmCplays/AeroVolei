// Conversa com a Open Cloud do Roblox. A chave vem de ROBLOX_API_KEY e nunca é impressa.
const API = 'https://apis.roblox.com', chave = process.env.ROBLOX_API_KEY;
const dorme = ms => new Promise(r => setTimeout(r, ms));
export async function pedir(caminho, op = {}) {
  if (!chave) throw Error('falta ROBLOX_API_KEY');
  for (let i = 1; ; i++) {
    let r; try { r = await fetch(API + caminho, { ...op, headers: { 'x-api-key': chave, ...op.headers }, signal: AbortSignal.timeout(120000) }); } catch (e) { if (i < 4 && !op.umaVez) { await dorme(i * 3000); continue; } throw Error('sem resposta do Roblox: ' + e.message); }
    const t = await r.text();
    if (r.ok) return t ? JSON.parse(t) : {};
    if ((r.status >= 500 || r.status === 429) && i < 4 && !op.umaVez) { await dorme(i * 5000); continue; }
    throw Object.assign(Error(`${r.status} ${t.slice(0, 300)}`), { status: r.status });
  }
}
async function esperar(op) {
  for (let i = 0; i < 90; i++) {
    const r = await pedir(`/assets/v1/${op.path}`);
    if (r.done) { if (r.error || r.status?.code) throw Error('Roblox recusou: ' + JSON.stringify(r.error || r.status).slice(0, 300)); return r.response; }
    await dorme(2000);
  }
  throw Error('o Roblox demorou demais para processar');
}
function corpo(pedido, dados, tipo, nome) {
  const f = new FormData(); f.append('request', JSON.stringify(pedido)); f.append('fileContent', new Blob([dados], { type: tipo }), nome); return f;
}
let dono;
/** envia um arquivo novo e devolve o número dele. Não repete sozinho: repetir gastaria a cota do mês. */
export async function enviar(assetType, displayName, dados, tipo) {
  dono ??= (await pedir('/api-keys/v1/introspect', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ apiKey: chave }) })).authorizedUserId;
  const op = await pedir('/assets/v1/assets', { method: 'POST', umaVez: true, body: corpo({ assetType, displayName, description: 'Aero Volei', creationContext: { creator: { userId: String(dono) } } }, dados, tipo, { 'audio/wav': 'som.wav', 'image/png': 'imagem.png' }[tipo] || 'som.mp3') });
  return +(await esperar(op)).assetId;
}
export async function publicar(placeId, dados) {
  return esperar(await pedir(`/assets/v1/assets/${placeId}`, { method: 'PATCH', body: corpo({ assetId: String(placeId), assetType: 'Place', published: true }, dados, 'application/octet-stream', 'jogo.rbxl') }));
}
/** roda um script dentro do Roblox, no lugar já publicado, e devolve { estado, saida, erro, registros } */
export async function rodar(universo, lugar, versao, script) {
  const base = '/cloud/v2/', t = await pedir(`${base}universes/${universo}/places/${lugar}/versions/${versao}/luau-execution-session-tasks`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ script, timeout: '280s' }) });
  let r = t; for (let i = 0; i < 160 && ['QUEUED', 'PROCESSING', undefined].includes(r.state); i++) { await dorme(2000); r = await pedir(base + t.path); }
  let registros = []; try { const l = await pedir(`${base}${t.path}/logs?maxPageSize=10000&view=FLAT`); registros = (l.luauExecutionSessionTaskLogs || []).flatMap(x => x.messages || []); } catch { }
  return { estado: r.state, saida: r.output?.results, erro: r.error, registros };
}
/** quantos jogadores cabem em cada servidor: confere e, se for diferente, muda */
export async function tamanho(universo, lugar, n) {
  const c = `/cloud/v2/universes/${universo}/places/${lugar}`, antes = (await pedir(c)).serverSize;
  if (antes === n) return n;
  const r = await pedir(`${c}?updateMask=serverSize`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ serverSize: n }) });
  return `${r.serverSize} (antes ${antes})`;
}
