// Controles (gamepads) de qualquer marca. Traduz o que o navegador entrega para uma ordem única, a do padrão da web:
// 0 baixo, 1 direita, 2 esquerda, 3 cima, 4 LB, 5 RB, 6 LT, 7 RT, 8 Select, 9 Start, 10 L3, 11 R3, 12 a 15 direcional (cima, baixo, esquerda, direita).
// Sem página nem jogo aqui dentro: só leitura, para poder ser testado sozinho.
import { MAPAS, MODELOS } from './controles-db.js';

const MARCAS = {
  '045e': 'Xbox', '054c': 'PlayStation', '057e': 'Nintendo', '2dc8': '8BitDo', 3537: 'GameSir', '046d': 'Logitech', 1532: 'Razer', '0f0d': 'Hori', '20d6': 'PowerA', '24c6': 'PowerA',
  '044f': 'Thrustmaster', '146b': 'Nacon', 3285: 'Nacon', '0e6f': 'PDP', 1038: 'SteelSeries', '28de': 'Steam', '18d1': 'Google Stadia', '0738': 'Mad Catz', '1bad': 'Mad Catz', '04b4': 'Flydigi', '0955': 'Nvidia', '2563': 'ShanWan', '0079': 'DragonRise', '0810': 'Twin USB', '2e24': 'Hyperkin', '1949': 'Amazon Luna', '0171': 'Amazon Luna', '10f5': 'Turtle Beach', '2e95': 'SCUF', '0b05': 'ASUS'
};
const NOMES = {
  '054c05c4': 'DualShock 4', '054c09cc': 'DualShock 4', '054c0ba0': 'DualShock 4', '054c0268': 'DualShock 3', '054c0ce6': 'DualSense', '054c0df2': 'DualSense Edge', '054c0e5f': 'PlayStation Access',
  '057e2009': 'Switch Pro Controller', '057e2006': 'Joy-Con (E)', '057e2007': 'Joy-Con (D)', '057e200e': 'Joy-Con (par)', '057e2069': 'Switch 2 Pro Controller', '18d19400': 'Google Stadia'
};
/** formatos mais comuns entre controles que não estão na lista */
const COMUM = '1,2,0,3,4,5,6,7,8,9,10,11,h1,h4,h8,h2,a0,a1,a2,a3', ANDROID = '0,1,3,4,6,7,8,9,10,11,13,14,h1,h4,h8,h2,a0,a1,a2,a3';

let tabela = null;
function lerTabela(so) {
  if (tabela?.so === so) return tabela;
  const mapas = MAPAS.split(';'), modelos = new Map(), porMarca = {};
  for (const linha of (MODELOS[so] || '').split(';')) {
    const [id, familia, ...m] = linha.split(' '); if (!id) continue;
    modelos.set(id, { familia, mapas: m.map(n => mapas[parseInt(n, 36)]) });
    const conta = porMarca[id.slice(0, 4)] ||= {}; for (const n of m) conta[n] = (conta[n] || 0) + 1;
  }
  for (const v in porMarca) porMarca[v] = Object.entries(porMarca[v]).sort((a, b) => b[1] - a[1]).map(([n]) => mapas[parseInt(n, 36)]);
  return tabela = { so, modelos, porMarca };
}
export function sistema() {
  let p = ''; try { p = navigator.userAgentData?.platform || navigator.platform || navigator.userAgent; } catch { }
  return /mac/i.test(p) ? 'mac' : /linux|x11|cros|chrome os/i.test(p) ? 'linux' : 'win';
}
/** "Nome (Vendor: 054c Product: 0ce6)" no Chrome, "054c-0ce6-Nome" no Firefox e no Safari */
export function identificar(texto = '') {
  const c = /vendor:\s*([0-9a-f]{1,4})\s+product:\s*([0-9a-f]{1,4})/i.exec(texto), f = /^([0-9a-f]{1,4})-([0-9a-f]{1,4})-(.*)$/i.exec(texto), m = c || f;
  const id = m ? (m[1].padStart(4, '0') + m[2].padStart(4, '0')).toLowerCase() : '';
  const cru = (f ? f[3] : texto.replace(/\((?:[^()]*(?:vendor:|standard gamepad|xinput)[^()]*)\)/ig, '')).replace(/\s+/g, ' ').trim(), marca = MARCAS[id.slice(0, 4)] || '';
  const generico = !cru || /^(wireless controller|unknown gamepad|gamepad|controller|usb gamepad|xinput)$/i.test(cru);
  let nome = NOMES[id] || (/xinput/i.test(texto) && (generico || /^xbox 360/i.test(cru)) ? 'Controle Xbox ou compatível' : generico ? (marca ? 'Controle ' + marca : 'Controle') : cru);
  if (marca && !NOMES[id] && !generico && !nome.toLowerCase().includes(marca.toLowerCase().split(' ')[0])) nome = marca + ' ' + nome;
  return { id, nome: nome.slice(0, 40), marca };
}
export function familiaDe(texto, id, ficha) {
  if (id.startsWith('054c')) return 'ps';
  if (id.startsWith('057e')) return 'nin';
  if (id.startsWith('045e') || /xinput|xbox/i.test(texto)) return 'xbox';
  if (/dualshock|dualsense|playstation|\bps[345]\b|sony/i.test(texto) || ficha === 'p') return 'ps';
  if (/switch|nintendo|joy-?con/i.test(texto) || ficha === 'n') return 'nin';
  return 'xbox';
}

/* ---------- fontes: "3" botão 3 · "a1" eixo inteiro · "+a1" e "-a1" meio eixo · "a1~" invertido · "h1 h2 h4 h8" direcional (cima, direita, baixo, esquerda) ---------- */
const fontes = new Map();
function fonte(t) {
  if (fontes.has(t)) return fontes.get(t);
  let f = null, m;
  if (/^\d+$/.test(t)) f = { b: +t };
  else if ((m = /^h([1248])$/.exec(t))) f = { h: +m[1] };
  else if ((m = /^([+-]?)a(\d+)(~?)$/.exec(t))) f = { a: +m[2], lado: m[1] === '+' ? 1 : m[1] === '-' ? -1 : 0, inv: !!m[3] };
  fontes.set(t, f); return f;
}
/** o direcional em um eixo só: 8 posições de -1 a 1 em sentido horário a partir de cima; parado fica fora dessa faixa */
export function direcional(v) {
  if (!(Math.abs(v) <= 1.05)) return 0;
  const n = (v + 1) * 3.5; if (Math.abs(n - Math.round(n)) > 0.12) return 0;
  return [1, 3, 2, 6, 4, 12, 8, 9][Math.round(n)];
}
const apertado = b => !!b && (typeof b === 'number' ? b > 0.5 : b.pressed || b.value > 0.5);

/** lê um controle já com o mapa escolhido; `vistos` guarda quais eixos existem de verdade */
function traduzir(pad, mapa, so, vistos, direto) {
  const eixos = pad.axes || [], botoes = pad.buttons || [];
  eixos.forEach((v, i) => { if (v) vistos.add(i); if (Math.abs(v) > 1.05) vistos.hat = i; });
  const partes = mapa.split(','), linux = so === 'linux';
  // Windows e Mac numeram os eixos com buracos (0, 1, 2, 5...); a lista conta só os que existem
  let ordem = null;
  if (!direto && !linux && eixos.length > 4) {
    let maior = 0; for (const p of partes) { const f = fonte(p); if (f?.a !== undefined) maior = Math.max(maior, f.a); }
    const reais = [...vistos].filter(i => i < 9 && i !== vistos.hat).sort((a, b) => a - b);
    ordem = reais.length > maior ? reais : maior < 4 ? [0, 1, 2, 5] : null;
  }
  let hat = 0;
  if (partes.some(p => p[0] === 'h')) {
    if (linux) { const n = eixos.length, x = eixos[n - 2] || 0, y = eixos[n - 1] || 0; hat = n > 3 ? (y < -.5 ? 1 : 0) | (x > .5 ? 2 : 0) | (y > .5 ? 4 : 0) | (x < -.5 ? 8 : 0) : 0; }
    else { const i = vistos.hat ?? (eixos.length > 9 ? 9 : -1), v = eixos[i]; hat = i < 0 || (v === 0 && !vistos.has(i)) ? 0 : direcional(v); }
  }
  const valor = (t, eixo) => { // eixo: devolve -1 a 1; botão: 0 a 1
    const f = t && fonte(t); if (!f) return 0;
    if (f.b !== undefined) return apertado(botoes[f.b]) ? 1 : 0;
    if (f.h) return hat & f.h ? 1 : 0;
    let v = eixos[ordem ? ordem[f.a] ?? f.a : f.a] || 0; if (f.inv) v = -v;
    if (f.lado) return Math.max(0, v * f.lado);
    // gatilho: vai de -1 (solto) a 1; zero exato é o navegador ainda sem notícia dele
    return eixo ? v : v === 0 ? 0 : (v + 1) / 2;
  };
  const b = []; for (let i = 0; i < 16; i++) b.push(valor(partes[i], false) > (i === 6 || i === 7 ? 0.35 : 0.5));
  return { b, x: [16, 17, 18, 19].map(i => valor(partes[i], true)) };
}

export function escolherMapa(pad, so) {
  const { id } = identificar(pad.id), t = lerTabela(so), ficha = t.modelos.get(id), nb = pad.buttons?.length || 0;
  const cabe = m => m && m.split(',').every(p => !/^\d+$/.test(p) || +p < nb);
  const mapa = ficha?.mapas.find(cabe) || ficha?.mapas[0];
  if (mapa) return { mapa, origem: 'lista', ficha: ficha.familia };
  const marca = t.porMarca[id.slice(0, 4)]?.find(cabe);
  if (marca) return { mapa: marca, origem: 'marca', ficha: '' };
  return { mapa: nb >= 15 ? ANDROID : COMUM, origem: 'palpite', ficha: '' };
}

/** store: { get, set }. Devolve o leitor usado pelo jogo inteiro. */
export function criarControles(store, so = sistema()) {
  const fichas = new Map(), donos = [null, null]; // donos: qual controle é de cada jogador na tela dividida
  let atual = null, lista = [], quando = -1, ouvinte = () => { };
  const chave = pad => identificar(pad.id).id || String(pad.id || '').slice(0, 60);
  const salvos = () => { try { const s = JSON.parse(store.get('controles', '')); return s && typeof s === 'object' ? s : {}; } catch { return {}; } };
  const salvo = pad => { const m = salvos()[chave(pad)]; return typeof m === 'string' && /^[\w+~,-]*$/.test(m) ? m : null; };
  function preparar(pad, i) {
    const { id, nome, marca } = identificar(pad.id), meu = salvo(pad), padrao = pad.mapping === 'standard' || pad.mapping === undefined;
    const e = meu ? { mapa: meu, origem: 'seu', ficha: lerTabela(so).modelos.get(id)?.familia } : padrao ? { mapa: null, origem: 'navegador' } : escolherMapa(pad, so);
    return { i, texto: pad.id, id, nome, marca, familia: familiaDe(pad.id || '', id, e.ficha), mapa: e.mapa, origem: e.origem, vistos: new Set(), b: Array(16).fill(false), x: [0, 0, 0, 0], ativo: 0 };
  }
  const api = {
    zona: 0.15, inverterDono: false,
    get lista() { return lista; }, get atual() { return atual; }, set aoMudar(f) { ouvinte = f; },
    /** atualiza tudo; chamadas no mesmo instante reaproveitam a leitura */
    ler(agora = performance.now()) {
      if (agora - quando < 3 && agora >= quando) return lista;
      quando = agora;
      let pads = []; try { pads = [...(navigator.getGamepads?.() || [])]; } catch { } // alguns visualizadores proíbem o controle
      const nova = [];
      pads.forEach((pad, n) => {
        if (!pad || pad.connected === false || !(pad.buttons?.length)) return;
        const i = pad.index ?? n; let p = fichas.get(i);
        if (!p || p.texto !== pad.id) { p = preparar(pad, i); fichas.set(i, p); p.novo = true; }
        p.cru = pad; const antes = p.b;
        const l = p.mapa ? traduzir(pad, p.mapa, so, p.vistos, p.origem === 'seu') : { b: Array.from({ length: 16 }, (_, k) => apertado(pad.buttons[k]) || (k > 5 && k < 8 && pad.buttons[k]?.value > 0.35)), x: [0, 1, 2, 3].map(k => pad.axes?.[k] || 0) };
        p.b = l.b; p.x = l.x;
        if (l.b.some((v, k) => v && !antes[k]) || Math.hypot(l.x[0], l.x[1]) > 0.55) {
          p.ativo = agora; atual = p;
          if (!donos.includes(p)) { const livre = donos.indexOf(null); if (livre >= 0) donos[livre] = p; }
        }
        nova.push(p);
      });
      const saiu = lista.filter(p => !nova.includes(p)); lista = nova;
      for (const p of saiu) { if (fichas.get(p.i) === p) fichas.delete(p.i); donos.forEach((d, k) => { if (d === p) donos[k] = null; }); if (atual === p) atual = null; ouvinte('saiu', p); }
      for (const p of nova) if (p.novo) { p.novo = false; ouvinte('entrou', p); }
      return lista;
    },
    /** controle do jogador: sozinho vale o último usado; com dois, cada um fica com o seu */
    jogador(n, sozinho) { api.ler(); return sozinho ? atual : donos[api.inverterDono ? 1 - n : n]; },
    /** alavanca e direcional somados, com folga no centro e chegando a 1 antes do fim do curso */
    andar(p) {
      const eixo = v => { const a = Math.abs(v); return a <= api.zona ? 0 : Math.sign(v) * Math.min(1, (a - api.zona) / (0.93 - api.zona)); };
      return [(p.b[15] ? 1 : 0) - (p.b[14] ? 1 : 0) || eixo(p.x[0]), (p.b[13] ? 1 : 0) - (p.b[12] ? 1 : 0) || eixo(p.x[1])];
    },
    vibrar(p, forca, ms) {
      try {
        const v = p?.cru?.vibrationActuator;
        if (v?.playEffect) v.playEffect('dual-rumble', { duration: ms, strongMagnitude: forca, weakMagnitude: Math.min(1, forca * 1.2) })?.catch?.(() => { });
        else (v || p?.cru?.hapticActuators?.[0])?.pulse?.(forca, ms)?.catch?.(() => { });
      } catch { }
    },
    guardar(p, mapa) { const s = salvos(); if (mapa) s[chave(p.cru)] = mapa; else delete s[chave(p.cru)]; store.set('controles', JSON.stringify(s)); fichas.delete(p.i); donos.forEach((d, k) => { if (d === p) donos[k] = null; }); if (atual === p) atual = null; lista = lista.filter(x => x !== p); const n = preparar(p.cru, p.i); fichas.set(p.i, n); quando = -1; },
    temSalvo: p => !!salvo(p.cru)
  };
  return api;
}

/* ---------- configurar um controle desconhecido: pede um botão por vez e anota de onde ele vem ---------- */
export const PASSOS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 12, 13, 14, 15, 16, 17];
export function criarConfiguracao(pad) {
  const eixos = p => [...(p.axes || [])], base = eixos(pad), mapa = Array(20).fill('');
  let passo = 0, espera = true, suspeito = null, desde = 0;
  const solto = p => !p.buttons.some(apertado) && eixos(p).every((v, i) => Math.abs(v - base[i]) < 0.35 || base[i] === 0 && v < -0.6 || Math.abs(base[i]) > 1.05 && Math.abs(v) > 1.05);
  function anotar(t) {
    const k = PASSOS[passo], ja = t && mapa.includes(t);
    if (!ja) mapa[k] = t; // repetir um botão já usado quer dizer "este eu não tenho"
    passo++; espera = true; suspeito = null;
  }
  return {
    get passo() { return passo; }, get pede() { return PASSOS[passo]; }, get fim() { return passo >= PASSOS.length; }, get mapa() { return mapa.join(','); }, pular: () => { if (passo < PASSOS.length) anotar(''); },
    ler(p, agora) {
      if (passo >= PASSOS.length) return;
      if (espera) { if (solto(p)) { espera = false; eixos(p).forEach((v, i) => { base[i] = v; }); } return; }
      const k = PASSOS[passo], b = p.buttons.findIndex(apertado);
      if (b >= 0) { if (k < 16 || mapa.includes(String(b))) anotar(String(b)); return; }
      const i = eixos(p).findIndex((v, n) => Math.abs(v - base[n]) > 0.5);
      if (i < 0) { suspeito = null; return; }
      if (k >= 16) { if (Math.abs(base[i]) < 0.5 && Math.abs(p.axes[i]) > 0.6 && Math.abs(p.axes[i]) <= 1.05) anotar('a' + i + (p.axes[i] < 0 ? '~' : '')); return; } // pede direita e baixo, os lados positivos
      // muitos gatilhos mexem um eixo e logo depois apertam um botão: espera um instante para preferir o botão
      if (suspeito !== i) { suspeito = i; desde = agora; return; }
      if (agora - desde < 140) return;
      const v = p.axes[i];
      if (k >= 12 && Math.abs(base[i]) > 1.05) { const d = direcional(v); if (d) anotar('h' + { 12: 1, 13: 4, 14: 8, 15: 2 }[k]); return; }
      anotar(base[i] < -0.7 ? 'a' + i : base[i] > 0.7 && base[i] <= 1.05 ? 'a' + i + '~' : (v > base[i] ? '+a' : '-a') + i);
    }
  };
}
