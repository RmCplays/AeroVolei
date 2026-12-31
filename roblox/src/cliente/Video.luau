--!strict
-- Opções de vídeo. Resolução e limite de quadros são do próprio Roblox (menu dele, em Configurações).
local UserInputService = game:GetService("UserInputService")
local Loja = require(script.Parent.Loja)
local V = {}
V.NIVEIS = {
	baixo = { sombras = 0, brilho = 0, cenario = 0, particulas = 0, plateia = 0 },
	medio = { sombras = 0, brilho = 0, cenario = 1, particulas = 1, plateia = 1 },
	alto = { sombras = 1, brilho = 1, cenario = 2, particulas = 1, plateia = 1 },
} :: { [string]: { [string]: number } }
V.NOMES = {
	{ "auto", "Automático", "Escolhe a qualidade e baixa sozinho se o jogo ficar lento." },
	{ "baixo", "Baixo", "O mais leve: para celular e PC sem placa de vídeo." },
	{ "medio", "Médio", "Equilíbrio entre beleza e velocidade." },
	{ "alto", "Alto", "Tudo ligado: sombras, brilho e todos os detalhes." },
	{ "manual", "Personalizado", "Suas escolhas abaixo." },
}
V.OPCOES = {
	{ "sombras", "Sombras", { { 0, "Desligadas" }, { 1, "Ligadas" } }, "Sombras dos aviões e do cenário no chão." },
	{ "brilho", "Brilho das luzes", { { 0, "Desligado" }, { 1, "Ligado" } }, "Luz suave em volta do que brilha, como o turbo." },
	{ "cenario", "Detalhes do cenário", { { 0, "Baixo" }, { 1, "Médio" }, { 2, "Alto" } }, "Quantidade de detalhes em volta da quadra. Remonta o mapa." },
	{ "plateia", "Plateia", { { 0, "Desligada" }, { 1, "Ligada" } }, "Público nas arquibancadas." },
	{ "particulas", "Partículas e rastros", { { 0, "Poucas" }, { 1, "Todas" } }, "Faíscas dos golpes e rastro dos aviões." },
} :: { { any } }
V.atual = table.clone(V.NIVEIS.alto)
V.aoMudar = function() end
local function aplicar()
	local v = Loja.v.video
	if v.modo ~= "manual" and v.modo ~= "auto" and not V.NIVEIS[v.modo] then v.modo = "auto" end
	if not V.NIVEIS[v.auto] then v.auto = "alto" end
	if v.modo == "manual" then
		for _, o in V.OPCOES do
			local vale = false
			for _, x in o[3] do if x[1] == v[o[1]] then vale = true end end
			V.atual[o[1]] = if vale then v[o[1]] else V.NIVEIS.medio[o[1]]
		end
	else
		V.atual = table.clone(V.NIVEIS[if v.modo == "auto" then v.auto else v.modo])
	end
	V.aoMudar()
end
function V.iniciar()
	if Loja.v.video.modo == "auto" and Loja.v.video.auto == "alto" and UserInputService.TouchEnabled and not UserInputService.KeyboardEnabled then Loja.v.video.auto = "medio" end
	aplicar()
end
function V.nivel(n: string)
	if n == "manual" then for k, x in V.atual do Loja.v.video[k] = x end end
	Loja.v.video.modo = n; Loja.mudou(); aplicar()
end
function V.mudar(k: string, x: number)
	for a, b in V.atual do Loja.v.video[a] = b end
	Loja.v.video[k] = x; Loja.v.video.modo = "manual"; Loja.mudou(); aplicar()
end
-- a cada 4 s de jogo: só o automático mexe sozinho, e só para baixo
local soma, n = 0, 0
function V.medir(dt: number)
	if dt > 0.25 then return end
	soma += dt; n += 1
	if soma < 4 then return end
	local ms = soma / n * 1000
	soma, n = 0, 0
	local v = Loja.v.video
	if v.modo == "auto" and ms > 24 and v.auto ~= "baixo" then
		v.auto = if v.auto == "alto" then "medio" else "baixo"
		Loja.mudou(); aplicar()
	end
end
function V.zerar() soma, n = 0, 0 end
return V
