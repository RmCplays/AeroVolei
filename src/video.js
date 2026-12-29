// Configurações de vídeo: opções, níveis prontos e ajuste automático. Sem tela: o menu só lê OPCOES e chama mudar()/nivel().
export const NIVEIS = {
  baixo: { resolucao: 0.75, bordas: 0, sombras: 0, brilho: 0, cenario: 0, particulas: 0, plateia: 0 },
  medio: { resolucao: 1, bordas: 1, sombras: 1, brilho: 0, cenario: 1, particulas: 1, plateia: 1 },
  alto: { resolucao: 1, bordas: 1, sombras: 2, brilho: 1, cenario: 2, particulas: 1, plateia: 1 },
  ultra: { resolucao: 1.5, bordas: 1, sombras: 3, brilho: 1, cenario: 2, particulas: 1, plateia: 1 }
};
/** [chave, nome na tela, [[valor, nome], ...]] */
export const OPCOES = [
  ['resolucao', 'Resolução', [[0.5, '50%'], [0.75, '75%'], [1, '100%'], [1.5, '150%'], [2, '200%']]],
  ['sombras', 'Sombras', [[0, 'Desligadas'], [1, 'Médias'], [2, 'Altas'], [3, 'Ultra']]],
  ['brilho', 'Brilho das luzes', [[0, 'Desligado'], [1, 'Ligado']]],
  ['bordas', 'Suavizar bordas', [[0, 'Desligado'], [1, 'Ligado']]],
  ['cenario', 'Detalhes do cenário', [[0, 'Baixo'], [1, 'Médio'], [2, 'Alto']]],
  ['plateia', 'Plateia', [[0, 'Desligada'], [1, 'Ligada']]],
  ['particulas', 'Partículas e rastros', [[0, 'Poucas'], [1, 'Todas']]],
  ['fps', 'Limite de quadros', [[0, 'Sem limite'], [30, '30'], [60, '60'], [120, '120'], [144, '144']]]
];
const ORDEM = ['baixo', 'medio', 'alto'];

/** store: { get(k, padrao), set(k, v) }; inicial: 'baixo' | 'medio' | 'alto'; aoMudar(config) aplica na tela */
export function criarVideo(store, inicial, aoMudar) {
  let salvo = {};
  try { salvo = JSON.parse(store.get('video', '{}')) || {}; } catch { }
  const valida = (k, v) => OPCOES.find(o => o[0] === k)?.[2].some(x => x[0] === v);
  let modo = salvo.modo === 'manual' || NIVEIS[salvo.modo] ? salvo.modo : 'auto', auto = ORDEM.includes(salvo.auto) ? salvo.auto : inicial;
  const cfg = { fps: valida('fps', salvo.fps) ? salvo.fps : 0, ...NIVEIS[NIVEIS[modo] ? modo : auto] };
  if (modo === 'manual') for (const k in NIVEIS.alto) if (valida(k, salvo[k])) cfg[k] = salvo[k];
  let corte = 1; // no automático, a resolução ainda pode cair um pouco dentro do mesmo nível
  const fim = () => { store.set('video', JSON.stringify({ modo, auto, ...cfg })); aoMudar(video.atual); };
  const video = {
    /** 'auto', 'baixo', 'medio', 'alto', 'ultra' ou 'manual' */
    get modo() { return modo; },
    get atual() { return { ...cfg, resolucao: cfg.resolucao * corte }; },
    nivel(n) { modo = n; corte = 1; if (n !== 'manual') Object.assign(cfg, NIVEIS[n === 'auto' ? auto : n]); fim(); },
    mudar(k, v) { if (!valida(k, v)) return; cfg[k] = v; if (k !== 'fps') { modo = 'manual'; corte = 1; } fim(); },
    /** chamado com o tempo médio de quadro a cada 3 s: só o modo automático mexe sozinho, e só para baixo */
    medir(ms) {
      if (modo !== 'auto' || ms <= (cfg.fps && cfg.fps < 60 ? 1300 / cfg.fps : 21)) return;
      const i = ORDEM.indexOf(auto);
      if (i > 0) { auto = ORDEM[i - 1]; Object.assign(cfg, NIVEIS[auto]); fim(); }
      else if (corte > 0.72) { corte *= 0.85; aoMudar(video.atual); }
    }
  };
  return video;
}
