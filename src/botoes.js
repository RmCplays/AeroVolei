// Desenho dos botões de cada marca (dicas, tutorial, opções) e do controle inteiro.
const TEXTOS = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'LS', 'RS'],
  ps: ['cruz', 'circulo', 'quadrado', 'triangulo', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3'],
  nin: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+', 'LS', 'RS']
};
const CORES = { xbox: ['#8fc27a', '#e07d6c', '#7fb0e0', '#ecca62'], ps: ['#9db9e8', '#e58a8a', '#dba3cf', '#86cdb4'], nin: ['#f3efe4', '#f3efe4', '#f3efe4', '#f3efe4'] };
const FALADO = { cruz: 'xis', circulo: 'círculo', quadrado: 'quadrado', triangulo: 'triângulo' };
const FORMAS = { cruz: 'M-7-7L7 7M7-7L-7 7', circulo: 'M0-8.5A8.5 8.5 0 1 1 0 8.5A8.5 8.5 0 1 1 0-8.5', quadrado: 'M-7.5-7.5H7.5V7.5H-7.5Z', triangulo: 'M0-9L9 6.5H-9Z' };
const SETAS = [0, 180, 270, 90];
export const nomeBotao = (fam, n) => n > 11 ? 'direcional ' + ['para cima', 'para baixo', 'para a esquerda', 'para a direita'][n - 12] : FALADO[TEXTOS[fam][n]] || TEXTOS[fam][n];
const largura = (fam, n) => n < 4 || n > 9 ? 40 : Math.max(44, TEXTOS[fam][n].length * 11 + 18);

/** miolo SVG do botão, centrado em 0,0. n: 0 a 15, ou 'L' + direção ('L0' a 'L3') para a alavanca */
export function simbolo(fam, n) {
  const t = (s, tam, cor) => `<text y="${tam * .35}" font-size="${tam}" font-weight="600" text-anchor="middle" fill="${cor}">${s}</text>`;
  if (typeof n === 'string') return `<circle r="19" fill="#202b3d" stroke="#a5b0c1" stroke-width="2.5"/><circle r="10.500" fill="#f3efe4"/>` + (n[1] ? `<path d="M-6-13L0-21L6-13Z" transform="rotate(${SETAS[n[1]]})" fill="#f2c14b"/>` : '');
  if (n > 11) return `<path d="M-6-18H6V-6H18V6H6V18H-6V6H-18V-6H-6Z" fill="#202b3d" stroke="#a5b0c1" stroke-width="2.5" stroke-linejoin="round"/><path d="M-6-6V-18H6V-6Z" transform="rotate(${SETAS[n - 12]})" fill="#f3efe4"/>`;
  const s = TEXTOS[fam][n];
  if (n < 4) return `<circle r="19" fill="#141c2a" stroke="${CORES[fam][n]}" stroke-width="2.5"/>` + (FORMAS[s] ? `<path d="${FORMAS[s]}" fill="none" stroke="${CORES[fam][n]}" stroke-width="3.200" stroke-linecap="round" stroke-linejoin="round"/>` : t(s, 25, CORES[fam][n]));
  if (n > 9) return `<circle r="19" fill="#202b3d" stroke="#a5b0c1" stroke-width="2.5"/>` + t(s, 18, '#f3efe4');
  const w = largura(fam, n); return `<rect x="${-w / 2}" y="-16" width="${w}" height="32" rx="7" fill="#f3efe4"/>` + t(s, 21, '#0a0f18');
}
/** o botão pronto para entrar no meio de um texto */
export function icone(fam, n) {
  const w = (typeof n === 'string' ? 40 : largura(fam, n)) + 4, s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', `${-w / 2} -22 ${w} 44`); s.setAttribute('class', 'bt'); s.style.width = w / 44 * 1.9 + 'em';
  s.setAttribute('role', 'img'); s.setAttribute('aria-label', typeof n === 'string' ? 'alavanca' : nomeBotao(fam, n)); s.innerHTML = simbolo(fam, n); return s;
}

/** o controle inteiro; cada botão fica num <g data-b="n"> para acender */
export function desenho(fam) {
  const ps = fam === 'ps', alav = ps ? [150, 150] : [106, 104], dir = ps ? [98, 102] : [150, 152], alavD = [250, ps ? 150 : 152], face = [302, 102], R = 21;
  const g = (n, x, y, miolo) => `<g data-b="${n}" transform="translate(${x} ${y})">${miolo}</g>`;
  const corpo = 'M104 50C126 42 148 46 160 50H240C252 46 274 42 296 50C338 58 352 96 366 152C379 206 374 238 348 240C326 241 310 218 292 196C284 187 276 184 262 184H138C124 184 116 187 108 196C90 218 74 241 52 240C26 238 21 206 34 152C48 96 62 58 104 50Z';
  const rosto = [[0, 1], [1, 0], [-1, 0], [0, -1]].map(([x, y], i) => { const s = TEXTOS[fam][i], c = CORES[fam][i]; return g(i, face[0] + x * R, face[1] + y * R, `<circle r="11.500"/>` + (FORMAS[s] ? `<path class="tr" d="${FORMAS[s]}" transform="scale(.6)" stroke="${c}"/>` : `<text y="5" font-size="14.500" fill="${c}">${s}</text>`)); }).join('');
  const seta = [[0, -1], [0, 1], [-1, 0], [1, 0]].map(([x, y], i) => g(12 + i, dir[0] + x * 13, dir[1] + y * 13, `<path d="M-6.500-7H6.500V3L0 9.500L-6.500 3Z" transform="rotate(${SETAS[i]})"/>`)).join('');
  const ombro = (n, x, y, w, h, t) => g(n, x, y, `<path d="M${-w / 2 + 7}${-h / 2}H${w / 2 - 7}Q${w / 2} ${-h / 2} ${w / 2} ${-h / 2 + 7}V${h / 2}H${-w / 2}V${-h / 2 + 7}Q${-w / 2} ${-h / 2} ${-w / 2 + 7} ${-h / 2}Z"/><text y="4.500" font-size="12.500">${t}</text>`);
  const alavanca = (n, [x, y], id) => `<circle class="poco" cx="${x}" cy="${y}" r="25"/><g data-b="${n}" data-s="${id}" transform="translate(${x} ${y})"><g><circle r="17"/><circle class="anel" r="11.500"/></g></g>`;
  const meio = (n, x) => g(n, x, 84, TEXTOS[fam][n].length < 2 ? `<circle r="8"/><text y="5" font-size="14">${TEXTOS[fam][n]}</text>` : '<rect x="-9" y="-4.500" width="18" height="9" rx="4.500"/>');
  return `<svg viewBox="16 -8 368 256" class="desenho" role="img" aria-label="Desenho do controle">${ombro(6, 104, 5, 58, 22, TEXTOS[fam][6])}${ombro(7, 296, 5, 58, 22, TEXTOS[fam][7])}${ombro(4, 104, 31, 74, 20, TEXTOS[fam][4])}${ombro(5, 296, 31, 74, 20, TEXTOS[fam][5])}<path class="corpo" d="${corpo}"/>${ps ? '<rect class="poco" x="162" y="60" width="76" height="46" rx="7"/>' : ''}${meio(8, ps ? 146 : 172)}${meio(9, ps ? 254 : 228)}${alavanca(10, alav, 'e')}${alavanca(11, alavD, 'd')}<circle class="poco" cx="${dir[0]}" cy="${dir[1]}" r="27"/>${seta}${rosto}</svg>`;
}
