--!strict
-- Números e listas usados pelo servidor e pelo cliente.
local Catalogo = require("./Catalogo")
export type Pintura = { paint: number, tips: number, ring: number, turbo: number, cockpit: number, decal: number, plane: number }
local R = {}
R.VERSAO = "0.2.5"
R.PROTOCOLO = 2 -- troque quando o formato das mensagens mudar: servidores com números diferentes não se misturam na fila
R.PASSO = 1 / 60 -- tempo de cada passo da física

R.MAPAS = { "floresta", "deserto", "aeroporto", "base", "oceano", "cidade", "neve", "vulcao", "ilha", "espaco" }
R.NOMES_MAPAS = {
	floresta = "Floresta", deserto = "Deserto", aeroporto = "Aeroporto", base = "Base militar", oceano = "Oceano",
	cidade = "Cidade à noite", neve = "Montanhas nevadas", vulcao = "Vulcão", ilha = "Ilha tropical", espaco = "Espaço",
} :: { [string]: string }

R.TIMES = { [0] = 0x3f74ad, [1] = 0xc9732f }
R.PADRAO = { paint = 0, tips = 0, ring = 0, turbo = 4, cockpit = 0, decal = 0, plane = 0 } :: Pintura
R.LIMITES = { paint = #Catalogo.cores, tips = #Catalogo.cores, ring = #Catalogo.cores, turbo = #Catalogo.turbos, cockpit = #Catalogo.pilotos, decal = #Catalogo.adesivos, plane = #Catalogo.avioes } :: { [string]: number }
function R.limparPintura(s: any): Pintura
	local out: any = table.clone(R.PADRAO)
	if type(s) == "table" then
		for k, n in R.LIMITES do
			local v = s[k]
			if type(v) == "number" and v % 1 == 0 and v >= (if k == "turbo" then 1 else 0) and v < n then out[k] = v end
		end
	end
	return out
end

-- classificação da fila
R.INICIO, R.GANHA, R.PERDE = 1000, 25, -20
R.DIVISOES = {
	{ 0, "Bronze", 0xc98b5a }, { 900, "Prata", 0xc9d3e0 }, { 1100, "Ouro", 0xffd24a },
	{ 1300, "Platina", 0x6fe3d0 }, { 1500, "Diamante", 0x6fb0ff }, { 1700, "Campeão", 0xd08bff },
} :: { { any } }
function R.divisao(mmr: number): number
	local n = 1
	for i, d in R.DIVISOES do if mmr >= d[1] then n = i end end
	return n
end
-- quanto falta para a próxima divisão, de 0 a 1
function R.avanco(mmr: number): number
	local i = R.divisao(mmr)
	local prox = R.DIVISOES[i + 1]
	return if prox then (mmr - R.DIVISOES[i][1]) / (prox[1] - R.DIVISOES[i][1]) else 1
end

-- tempo para voltar à partida da fila, em segundos. No navegador o 1 contra 1 dá 15 s;
-- aqui é 60 porque reabrir o Roblox e entrar de novo leva mais que isso.
function R.prazo(size: number): number return if size == 1 then 60 else 180 end

-- quanto cada um rendeu na partida: ordena o placar e escolhe o MVP
function R.valor(st: { number }): number return st[3] * 100 + st[2] * 30 + st[1] * 10 end

local function escolha(v: any, lista: { any }, padrao: any): any
	return if table.find(lista, v) then v else padrao
end
export type Opcoes = { map: string, size: number, target: number, diff: number, touchRule: boolean }
-- opções de partida que vêm do jogador: só passam valores que existem nos menus
function R.limparOpcoes(o: any): Opcoes
	if type(o) ~= "table" then o = {} end
	return {
		map = if o.map == "random" then "random" else escolha(o.map, R.MAPAS, "random"),
		size = escolha(o.size, { 1, 2, 3 }, 2), target = escolha(o.target, { 5, 7, 15 }, 7),
		diff = escolha(o.diff, { -1, 0, 1, 2 }, 1), touchRule = o.touchRule ~= false,
	}
end
function R.sortearMapa(id: string): string
	return if id == "random" then R.MAPAS[math.random(#R.MAPAS)] else id
end
return R
