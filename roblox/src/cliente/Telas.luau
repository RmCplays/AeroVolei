--!strict
-- Menus: início, fila, partida privada, garagem, replays, tutorial, opções, sala, pausa e fim de partida.
local TweenService = game:GetService("TweenService")
local Comum = game:GetService("ReplicatedStorage").Comum
local Sim = require(Comum.Sim)
local Regras = require(Comum.Regras)
local Gravacao = require(Comum.Gravacao)
local Itens = require(Comum.Itens)
local Fila = require(Comum.Fila)
local Particulas = require(Comum.Particulas) :: { [string]: number }
local U = require(script.Parent.UI)
local Loja = require(script.Parent.Loja)
local Video = require(script.Parent.Video)
local Som = require(script.Parent.Som)
local Controles = require(script.Parent.Controles)
local R = U.R
local T = {}
-- o que os botões fazem de verdade; init.client preenche
T.acoes = {} :: { [string]: (...any) -> ...any }
local function faz(n: string, ...): ...any local f = T.acoes[n]; if f then return f(...) end; return nil end
T.dados = { pontos = nil :: any, folha = function(_nome: string): any return nil end, gente = {} :: { any }, emblemas = nil :: any, aulas = nil :: any, aula = function(_i: number): any return nil end }
T.atual = "" -- tela do menu aberta ("" = nenhuma)
T.aba = "plane" -- aba da garagem
T.editando = 1
T.temReplay = function(): boolean return false end
T.dePausa = false

local camada: U.Camada? = nil
local cantos: Frame? = nil
local filaF: Frame? = nil
local conviteF: Frame? = nil
local estadoFila: any = nil
local estadoVolta: any = nil
local estadoSala: any = nil
local estadoFim: any = nil
local erro: TextLabel? = nil
local musica: { any }? = nil

local function sombraLado(pai: Instance)
	-- escurece a esquerda, onde ficam as opções, e deixa o avião limpo à direita
	local f = U.quadro(pai, 0, 0, U.W, U.H, U.TINTA)
	local g = Instance.new("UIGradient")
	g.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 0.03), NumberSequenceKeypoint.new(0.22, 0.08), NumberSequenceKeypoint.new(0.36, 0.28), NumberSequenceKeypoint.new(0.5, 0.65), NumberSequenceKeypoint.new(0.7, 1), NumberSequenceKeypoint.new(1, 1) })
	g.Parent = f
end
local X = 3.4
local function limpar()
	if camada then U.tirar(camada); camada.f:Destroy(); camada = nil end
	cantos = nil; filaF = nil; conviteF = nil; erro = nil; musica = nil
	Controles.captura = nil
end
local function rolar(c: U.Camada, pai: Instance, x: number, y: number, w: number, h: number, dentro: number): ScrollingFrame
	local s = Instance.new("ScrollingFrame")
	s.BackgroundTransparency = 1; s.BorderSizePixel = 0; s.Position = UDim2.fromOffset(x * R, y * R); s.Size = UDim2.fromOffset(w * R, h * R)
	s.CanvasSize = UDim2.fromOffset(0, dentro * R); s.ScrollBarThickness = if dentro > h then 4 else 0; s.ScrollBarImageColor3 = U.CINZA; s.ScrollingDirection = Enum.ScrollingDirection.Y
	s.Selectable = false; s.Parent = pai
	c.rola = s
	return s
end
local function cabeca(c: U.Camada, pai: Instance, y: number, s: string)
	local b = U.botao(c, pai, 0.3, y, 3, 2.8, "", "normal", function() T.voltar() end)
	local pinta = U.icone(b.o, 0.8, 0.7, 1.4, "volta")
	local antes = b.item.realce
	b.item.realce = function(on) antes(on); pinta(if on then U.TINTA else U.PAPEL) end
	b.o.MouseEnter:Connect(function() pinta(U.TINTA) end); b.o.MouseLeave:Connect(function() pinta(U.PAPEL) end)
	b.item.prioridade = -1
	U.texto(pai, 4.4, y, 40, 2.8, s, { t = 2.9, c = true, p = 900, i = true, m = true })
end
local function mostrarErro(s: string) if erro then erro.Text = s end end
T.erro = mostrarErro

-- ---------- cantos do menu: perfil, música, versão, dicas, fila e volta ----------
function T.nome(): string local p = game:GetService("Players").LocalPlayer; return if p then p.DisplayName else "Piloto" end
local function perfil()
	local c = cantos
	if not c then return end
	local velho = c:FindFirstChild("Perfil"); if velho then velho:Destroy() end
	local f = U.quadro(c, U.W - 25.5, 1.7, 23.5, 6.2, U.TINTA, 0.15); f.Name = "Perfil"
	local p = T.dados.pontos
	local mmr = if p then p.mmr else Regras.INICIO
	local d = Regras.divisao(mmr)
	local cor = (function() local n = Regras.DIVISOES[d][3]; return Color3.fromRGB(n // 65536, n // 256 % 256, n % 256) end)()
	if T.dados.emblemas then U.recorte(f, 0.9, 0.8, 4.6, 4.6, T.dados.emblemas, 96, 6, d - 1) end
	U.texto(f, 6.5, 0.6, 16, 1.9, T.nome(), { t = 1.4, c = true, corta = true })
	U.texto(f, 6.5, 2.7, 8, 1.6, Regras.DIVISOES[d][2], { t = 1.35, c = true, p = 900, i = true, cor = cor, m = true })
	U.texto(f, 12, 2.8, 10.4, 1.5, if p then `{p.mmr} pts · {p.w} V · {p.l} D` else "pontos indisponíveis", { t = 0.88, cor = U.CINZA, a = "d" })
	U.placa(f, 6.5, 4.8, 15.9, 0.36, U.TINTA3); U.placa(f, 6.5, 4.8, math.max(0.02, 15.9 * Regras.avanco(mmr)), 0.36, U.SOL)
end
T.perfil = perfil
-- ---------- party no canto do menu ----------
local estadoParty: any = nil
local convites: { { nome: string, cod: string, ate: number } } = {}
local desenharConvite: () -> ()
local function euId(): number local p = game:GetService("Players").LocalPlayer; return if p then p.UserId else 0 end
function T.naParty(): any return estadoParty end
local function lidero(): boolean return estadoParty == nil or estadoParty.lider == euId() end
-- quantos vão junto: quem caiu não conta
local function quantos(): number
	if not estadoParty then return 1 end
	local n = 0
	for _, m in estadoParty.gente do if not m.fora then n += 1 end end
	return n
end
local function foto(pai: Instance, x: number, y: number, t: number, id: number): ImageLabel
	local o = Instance.new("ImageLabel")
	o.BackgroundColor3 = U.TINTA3; o.BorderSizePixel = 0; o.Position = UDim2.fromOffset(x * R, y * R); o.Size = UDim2.fromOffset(t * R, t * R)
	if id > 0 then o.Image = `rbxthumb://type=AvatarHeadShot&id={id}&w=150&h=150` end
	o.Parent = pai
	return o
end
local function soltar(f: Frame?)
	local c = camada
	if not f then return end
	if c then for i = #c.itens, 1, -1 do if c.itens[i].o:IsDescendantOf(f) then table.remove(c.itens, i) end end end
	f:Destroy()
end
-- faixa com as 6 vagas, embaixo do perfil: clicar abre a tela da party
local function faixa()
	local pai, c = cantos, camada
	if not pai or not c then return end
	soltar(pai:FindFirstChild("Party") :: Frame?)
	local f = U.quadro(pai, U.W - 25.5, 8.4, 23.5, 4.4, U.TINTA, 0.15); f.Name = "Party"
	local b = U.alvo(f, 0, 0, 23.5, 4.4)
	local risco = U.quadro(b, 0, 4.2, 23.5, 0.2, U.SOL)
	local gente = if estadoParty then estadoParty.gente else { { id = euId(), nome = T.nome(), fora = false } }
	for i = 1, Fila.PARTY do
		local x = 0.65 + (i - 1) * 3.75
		local m = gente[i]
		if m then
			local o = foto(b, x, 0.45, 3.3, m.id)
			if m.fora then o.ImageTransparency = 0.65 end
			if estadoParty and m.id == estadoParty.lider then U.placa(b, x, 3.45, 3.3, 0.4, U.SOL) end
		else
			local q = U.quadro(b, x, 0.45, 3.3, 3.3, U.BRANCO, 0.93)
			U.texto(q, 0, 0, 3.3, 3.2, "+", { t = 1.9, c = true, a = "c", cor = U.CINZA })
		end
	end
	local it = U.item(c, b, function(on) f.BackgroundColor3 = if on then U.TINTA3 else U.TINTA; risco.BackgroundTransparency = if on then 0 else 1 end, function() T.abrir("party") end)
	it.realce(false); it.prioridade = -4
end
function T.party(p: any)
	estadoParty = p
	if T.atual == "party" or T.atual == "play" then T.abrir(T.atual) else faixa() end
end
desenharConvite = function()
	local pai, c = cantos, camada
	soltar(conviteF); conviteF = nil
	local v = convites[1]
	if not pai or not c or not v then return end
	local y = 13.3
	if filaF then y += filaF.Size.Y.Offset / R + 0.6 end
	local f = U.quadro(pai, U.W - 35, y, 33, 6.4, U.TINTA); f.ZIndex = 3
	U.quadro(f, 0, 6.2, 33, 0.2, U.SOL)
	U.texto(f, 1.3, 0.5, 30.4, 1.7, "Convite para party", { t = 1.4, c = true, p = 900, i = true, m = true })
	U.texto(f, 1.3, 2.1, 30.4, 1.3, v.nome .. " chamou você para jogar junto", { t = 0.95, cor = U.CINZA, corta = true })
	U.botao(c, f, 1.3, 3.6, 10, 2.2, "Aceitar", "principal", function() table.remove(convites, 1); desenharConvite(); faz("party_entrar", v.cod) end).item.prioridade = 4
	U.botao(c, f, 11.8, 3.6, 10, 2.2, "Recusar", "normal", function() table.remove(convites, 1); desenharConvite() end)
	conviteF = f
end
function T.convite(nome: string, cod: string)
	if estadoParty and estadoParty.cod == cod then return end
	for i, v in convites do if v.cod == cod then table.remove(convites, i); break end end
	table.insert(convites, 1, { nome = nome, cod = cod, ate = os.clock() + 60 })
	if #convites > 5 then table.remove(convites) end
	desenharConvite()
end
local function desenharFila()
	local pai, c = cantos, camada
	if not pai or not c then return end
	if filaF then
		-- só os textos mudam a cada segundo
		local tem = if estadoFila then "fila" elseif estadoVolta then "volta" else ""
		if filaF:GetAttribute("tipo") == tem then
			if estadoFila then
				U.txt(filaF:FindFirstChild("info"), if estadoFila.falta > 0 then `{estadoFila.n} jogadores. Começa em {estadoFila.falta} s` else "Procurando adversário no mundo todo…")
				return
			elseif estadoVolta and not estadoVolta.nota then
				U.txt(filaF:FindFirstChild("info"), T.textoVolta())
				return
			end
		end
		for i = #c.itens, 1, -1 do if c.itens[i].o:IsDescendantOf(filaF) then table.remove(c.itens, i) end end
		filaF:Destroy(); filaF = nil
	end
	if estadoFila then
		local f = U.quadro(pai, U.W - 36, 13.3, 34, 4.6, U.TINTA); f:SetAttribute("tipo", "fila"); f.ZIndex = 3
		U.quadro(f, 0, 4.4, 34, 0.2, U.SOL)
		U.texto(f, 1.4, 0.55, 20, 1.8, `Procurando {estadoFila.size}v{estadoFila.size}`, { t = 1.5, c = true, p = 900, i = true, m = true })
		U.texto(f, 1.4, 2.4, 24, 1.3, "Entrando na fila…", { t = 0.95, cor = U.CINZA }).Name = "info"
		U.botao(c, f, 25, 0.9, 7.8, 2.6, "Cancelar", "normal", function() faz("cancelar") end)
		filaF = f
		desenharFila()
	elseif estadoVolta then
		local v = estadoVolta
		local f = U.quadro(pai, U.W - 35, 13.3, 33, if v.nota then 3.6 else 6.6, U.TINTA); f:SetAttribute("tipo", if v.nota then "nota" else "volta"); f.ZIndex = 3
		U.quadro(f, 0, (if v.nota then 3.4 else 6.4), 33, 0.2, if v.nota then U.LARANJA else U.SOL)
		if v.nota then
			U.texto(f, 1.3, 0, 26, 3.4, v.nota, { t = 1.1, p = 700 })
			U.botao(c, f, 27.4, 0.5, 4.4, 2.4, "Ok", "normal", function() estadoVolta = nil; desenharFila() end)
		else
			U.texto(f, 1.3, 0.5, 30, 1.7, "Partida em andamento", { t = 1.4, c = true, p = 900, i = true, m = true })
			U.texto(f, 1.3, 2.1, 30, 1.3, T.textoVolta(), { t = 0.95, cor = U.CINZA }).Name = "info"
			local b = U.botao(c, f, 1.3, 3.6, 11.5, 2.4, "Reconectar", "principal", function() faz("voltar") end)
			b.item.prioridade = 5
			U.botao(c, f, 13.4, 3.6, 9, 2.4, "Desistir", "normal", function() estadoVolta = nil; faz("desistir"); desenharFila() end)
		end
		filaF = f
	end
	desenharConvite()
end
function T.textoVolta(): string
	local v = estadoVolta
	if not v then return "" end
	local resta = math.max(0, math.ceil(v.ate - os.clock()))
	local s = `{v.size}v{v.size}`
	if v.placar then s ..= ` · Azul {v.placar[1]} x {v.placar[2]} Laranja` end
	return `{s} · volte em até {resta // 60}:{string.format("%02d", resta % 60)}`
end
function T.fila(e: any) estadoFila = e; desenharFila() end
function T.naFila(): boolean return estadoFila ~= nil end
function T.volta(e: any) if e and e.resta then e.ate = os.clock() + e.resta end; estadoVolta = e; desenharFila() end
function T.ocupado(): boolean return estadoFila ~= nil or (estadoVolta ~= nil and not estadoVolta.nota) end
-- uma vez por segundo
function T.segundo()
	local n = #convites
	for i = n, 1, -1 do if os.clock() > convites[i].ate then table.remove(convites, i) end end
	if #convites ~= n then desenharConvite() end
	if estadoVolta and not estadoVolta.nota then
		if os.clock() > estadoVolta.ate then T.volta({ nota = "A partida acabou sem você" }) else desenharFila() end
	end
	local m = musica
	if m and Som.agora then
		m[1].Visible = true
		U.txt(m[2], Som.agora.titulo); U.txt(m[3], Som.agora.autor)
		local a, b = Som.tempo()
		m[4].o.Size = UDim2.fromOffset(math.max(0.02, if b > 0 then a / b else 0) * 14.4 * R, 0.2 * R)
	end
end
local function dicas(pai: Instance)
	local f = U.quadro(pai, X, U.H - 2.4, 40, 1.6)
	local x = 0
	local pad = Controles.usando == "controle"
	if Controles.usando == "toque" then return end
	local l = if pad then { { "Thumbstick1", "Navegar" }, { "ButtonA", "Escolher" }, { "ButtonB", "Voltar" } } else { { "↑ ↓", "Navegar" }, { "Enter", "Escolher" }, { "Apagar", "Voltar" } }
	if T.atual == "home" then table.remove(l) end
	for _, d in l do
		x += if pad then U.botaoPad(f, x, 0, d[1], 1.6) else U.tecla(f, x, 0.15, d[1], 0.88)
		U.texto(f, x + 0.45, 0, 8, 1.6, d[2], { t = 0.88, cor = U.CINZA })
		x += U.largura(d[2], 0.88) * 1.1 + 1.9
	end
end

-- ---------- telas do menu ----------
local telas: { [string]: (U.Camada, Frame) -> () } = {}
local function lista(c: U.Camada, pai: Instance, y: number, l: { { any } })
	for i, x in l do U.botao(c, pai, 0, y + (i - 1) * 3.3, 24, 3.15, x[1], "lista", x[2]).item.prioridade = -i * 0.01 end
end
function telas.home(c, pai)
	local y = math.max(1, (U.H - 43) / 2)
	U.texto(pai, 0, y, 24, 4.9, "Aero", { t = 5.4, c = true, p = 900, i = true, m = true })
	U.texto(pai, 1.6, y + 4.6, 24, 4.9, "Vôlei", { t = 5.4, c = true, p = 900, i = true, m = true, cor = U.SOL })
	U.placa(pai, 0.2, y + 10.1, 7.5, 0.34, U.AZUL); U.placa(pai, 8.05, y + 10.1, 7.5, 0.34, U.LARANJA)
	y += 12.2
	local j = U.botao(c, pai, 0, y, 24.5, 6, "Jogar", "principal", function() T.abrir("play") end, { t = 3, nota = "Fila online 1v1, 2v2 e 3v3", icone = "vai" })
	j.item.prioridade = 1
	j.texto.TextXAlignment = Enum.TextXAlignment.Left; j.texto.Position += UDim2.fromOffset(1.2 * R, 0); j.texto.FontFace = Font.new("rbxasset://fonts/families/RobotoCondensed.json", Enum.FontWeight.Heavy, Enum.FontStyle.Italic)
	for _, x in j.o:GetChildren() do if x:IsA("TextLabel") and x ~= j.texto then x.Position += UDim2.fromOffset(1.2 * R, 0) end end
	lista(c, pai, y + 6.7, {
		{ "Partida privada", function() T.abrir("private") end }, { "Party", function() T.abrir("party") end }, { "Garagem", function() T.abrir("custom") end }, { "Replays", function() T.abrir("replays") end },
		{ "Tutorial", function() T.abrir("tutorial") end }, { "Opções", function() T.abrir("options") end },
	})
	U.texto(pai, 1.3, y + 26.7, 10, 1.2, "By RmC", { t = 0.8, cor = U.PAPEL }).TextTransparency = 0.6
end
local function frota(b: TextButton, n: number)
	local x = 24.5 - 1.6 - n * 2 * 1.6 - 0.8
	for t = 0, 1 do for i = 0, n - 1 do
		U.icone(b, x + (t * n + i) * 1.6 + t * 0.8, 1.55, 1.5, "aviao", U.TIMES[t])
	end end
end
function telas.play(c, pai)
	local y = math.max(3, U.H / 2 - 14)
	cabeca(c, pai, y, "Fila online")
	local gente, manda = quantos(), lidero()
	for n, s in { "Duelo", "Duplas", "Trios" } do
		local cabe = Fila.cabe(gente, n)
		if not cabe then s = `Não cabe: a party tem {gente}` elseif not manda then s = "Só o líder da party procura" end
		local b = U.botao(c, pai, 0, y + 4.6 + (n - 1) * 5.2, 24.5, 4.6, `{n} v {n}`, "placa", function() if not T.ocupado() then faz("fila", n) end end, { nota = s })
		b.item.prioridade = if cabe and manda then 2 - n * 0.1 else -n
		b.ligar(cabe and manda)
		frota(b.o, n)
	end
	U.nota(pai, 0.3, y + 20.6, 26, 8, (if gente > 3 then "Com 4 a 6 na party, jogue em Partida privada. " else "") .. "Partida até 7 pontos, máximo de 3 toques. Com pelo menos 2 jogadores ela começa; bots completam as vagas que sobrarem. Se a sua conexão cair, dá para voltar: em até 1 minuto no 1v1 e em até 3 minutos nas duplas e trios.")
end
function telas.private(c, pai)
	local y = math.max(3, U.H / 2 - 11)
	cabeca(c, pai, y, "Partida privada")
	U.botao(c, pai, 0, y + 4.6, 24.5, 4.8, "Solo", "placa", function() T.abrir("bot") end, { nota = "Neste aparelho, com ou sem bots", icone = "pc" }).item.prioridade = 2
	U.botao(c, pai, 0, y + 10, 24.5, 4.8, "Com amigos", "placa", function() T.abrir("online") end, { nota = "Sala online por código", icone = "gente" }).item.prioridade = 1
end
local BOTS = { { -1, "Sem bots" }, { 0, "Fáceis" }, { 1, "Médios" }, { 2, "Difíceis" } }
local function opcoesPartida(c: U.Camada, pai: Instance, y: number): number
	local o = Loja.v.solo
	local mapas: { { any } } = { { "random", "Aleatório" } }
	for _, id in Regras.MAPAS do table.insert(mapas, { id, Regras.NOMES_MAPAS[id] }) end
	local w = 28
	U.escolha(c, pai, 0, y, w, "Mapa", mapas, o.map, function(v) o.map = v; Loja.mudou() end)
	U.escolha(c, pai, 0, y + 3, w, "Times", { { 1, "1 x 1" }, { 2, "2 x 2" }, { 3, "3 x 3" } }, o.size, function(v) o.size = v; Loja.mudou() end)
	U.escolha(c, pai, 0, y + 6, w, "Bots", BOTS, o.diff, function(v) o.diff = v; Loja.mudou() end)
	U.escolha(c, pai, 0, y + 9, w, "Pontos para vencer", { { 5, "5" }, { 7, "7" }, { 15, "15" } }, o.target, function(v) o.target = v; Loja.mudou() end)
	U.chave(c, pai, 0, y + 12, w, "Máximo de 3 toques", o.touchRule, function(v) o.touchRule = v; Loja.mudou() end)
	return y + 15
end
function telas.bot(c, pai)
	local y = math.max(1.5, U.H / 2 - 17)
	cabeca(c, pai, y, "Privada solo")
	y = opcoesPartida(c, pai, y + 4)
	U.botao(c, pai, 0.3, y + 1, 11, 3.3, "Jogar", "principal", function() if not T.ocupado() then faz("solo", false) end end, { t = 1.5 }).item.prioridade = 3
	if Controles.usando ~= "toque" then
		U.titulo(pai, 0, y + 5.7, 26, "Dois jogadores neste aparelho")
		U.escolha(c, pai, 0, y + 7, 28, "Times da dupla", { { "vs", "Um contra o outro" }, { "coop", "Mesmo time" } }, Loja.v.solo.vs, function(v) Loja.v.solo.vs = v; Loja.mudou() end)
		U.botao(c, pai, 0.3, y + 10.8, 13, 2.8, "Jogar em dupla", "normal", function() if not T.ocupado() then faz("solo", true) end end)
	end
end
function telas.online(c, pai)
	local y = math.max(1.5, U.H / 2 - 17)
	cabeca(c, pai, y, "Com amigos")
	U.titulo(pai, 0, y + 4.2, 26, "Entrar numa sala")
	local campo: TextBox
	local function entra() if not T.ocupado() then mostrarErro(""); faz("sala_entrar", campo.Text) end end
	campo = U.campo(c, pai, 0.3, y + 5.8, 11, "Código", 5, entra)
	U.botao(c, pai, 12, y + 5.8, 8, 2.9, "Entrar", "normal", entra)
	U.titulo(pai, 0, y + 10.2, 28, "Criar uma sala, até 6 jogadores")
	y = opcoesPartida(c, pai, y + 11.6)
	U.botao(c, pai, 0.3, y + 1, 13, 3.3, "Criar sala", "principal", function() if not T.ocupado() then mostrarErro(""); faz("sala_criar") end end, { t = 1.5 }).item.prioridade = 3
	erro = U.texto(pai, 0.3, y + 4.7, 30, 1.5, "", { t = 1, cor = Color3.fromRGB(255, 185, 159) })
end

local ABAS = { { "plane", "Avião", 4.3 }, { "paint", "Pintura", 4.9 }, { "tips", "Pontas", 4.6 }, { "ring", "Anel", 3.6 }, { "turbo", "Turbo", 4.2 }, { "cockpit", "Piloto", 4.3 }, { "decal", "Adesivos", 5.6 } }
local ROBUX = utf8.char(0xE002) -- o Roblox desenha esta letra como a moeda dele
-- formato dos cartões de cada aba: colunas e altura
local GRADE = { plane = { 3, 8.6 }, cockpit = { 4, 6.4 }, decal = { 5, 5.6 }, turbo = { 6, 4.4 } } :: { [string]: { number } }
-- experimentando algo que ainda não comprou: aparece só na garagem, nunca é guardado nem vai para a partida
T.prova = nil :: Regras.Pintura?
local ABRANGE = { "paint", "tips", "ring", "turbo", "cockpit", "decal", "plane" }
local function hex(n: number): Color3 return Color3.fromRGB(n // 65536, n // 256 % 256, n % 256) end
local function degrade(o: GuiObject, l: { number }, giro: number)
	o.BackgroundColor3 = U.BRANCO
	local g = Instance.new("UIGradient"); g.Rotation = giro
	local k = {}
	for i, c in l do table.insert(k, ColorSequenceKeypoint.new((i - 1) / (#l - 1), hex(c))) end
	g.Color = ColorSequence.new(k); g.Parent = o
end
local function pedaco(pai: Instance, x: number, y: number, w: number, h: number, folha: string, px: number, py: number, pw: number, ph: number)
	local im = T.dados.folha(folha)
	if not im then return end
	local o = U.recorte(pai, x, y, w, h, nil, 1, 1, 0);
	(o :: any).ImageContent = im; o.ImageRectOffset = Vector2.new(px, py); o.ImageRectSize = Vector2.new(pw, ph)
end
local function cartao(b: TextButton, aba: string, v: number, w: number, h: number)
	local it = Itens.de(aba, v)
	if aba == "plane" then
		b.BackgroundColor3 = Color3.fromRGB(44, 56, 76)
		pedaco(b, 0.2, 0, w - 0.4, (w - 0.4) * 140 / 192, "avioes", v % 4 * 192, v // 4 * 140, 192, 140)
		U.texto(b, 0.2, h - 1.75, w - 0.4, 1.6, it.n, { t = 1, c = true, a = "c", corta = true })
	elseif aba == "cockpit" then
		b.BackgroundColor3 = Color3.fromRGB(44, 56, 76)
		local n = v % 16
		pedaco(b, (w - 5.6) / 2, -0.45, 5.6, 5.6, "pilotos" .. v // 16 + 1, n % 8 * 64, n // 8 * 128 + 32, 64, 64)
		U.texto(b, 0.1, h - 1.75, w - 0.2, 1.6, it.n, { t = 0.88, a = "c", corta = true })
	elseif aba == "decal" then
		b.BackgroundColor3 = Color3.fromRGB(58, 71, 92)
		if v == 0 then U.texto(b, 0, 0, w, h, "Sem", { t = 1.1, c = true, a = "c" })
		else
			local n = if v < 45 then v else (v - 45) % 32
			pedaco(b, (w - 4.4) / 2, 0.2, 4.4, 4.4, if v < 45 then "pinturas" else "loja" .. (v - 45) // 32 + 1, n % 8 * 64, n // 8 * 64, 64, 64)
		end
	elseif aba == "turbo" and it.c and #it.c > 1 then
		degrade(b, it.c, 90)
		local id = it.fx and Particulas[it.fx]
		if id then
			local o = U.recorte(b, w / 2 - 1.3, h - 2.7, 2.6, 2.6, nil, 1, 1, 0)
			o.Image = "rbxassetid://" .. string.format("%.0f", id)
		end
	elseif it.c and #it.c > 1 then degrade(b, it.c, if it.t == "camaleao" or it.t == "holo" then 35 else 0)
	elseif it.h then b.BackgroundColor3 = hex(it.h)
	else
		b.BackgroundColor3 = U.BRANCO
		local g = Instance.new("UIGradient"); g.Rotation = 20
		g.Color = ColorSequence.new({ ColorSequenceKeypoint.new(0, U.AZUL), ColorSequenceKeypoint.new(0.5, U.AZUL), ColorSequenceKeypoint.new(0.501, U.LARANJA), ColorSequenceKeypoint.new(1, U.LARANJA) }); g.Parent = b
	end
end
function telas.custom(c, pai)
	local y = math.max(1, U.H / 2 - 20)
	local w = 33
	cabeca(c, pai, y, "Garagem")
	local s: any = Loja.v.skins[T.editando]
	local aba = T.aba
	for i = 1, 2 do
		local b = U.botao(c, pai, 0.3 + (i - 1) * 8, y + 3.6, 7.6, 2.2, "Jogador " .. i, "aba", function() T.editando = i; T.prova = nil; faz("vitrine"); T.abrir("custom") end)
		b.marcar(T.editando == i)
	end
	if Loja.dono then
		local b = U.botao(c, pai, 17, y + 3.6, w - 17.3, 2.2, "Usar tudo grátis: " .. (if Loja.v.livre then "sim" else "não"), "aba", function()
			Loja.v.livre = not Loja.v.livre; T.prova = nil; Loja.mudou(); faz("vitrine"); T.abrir("custom")
		end, { t = 1 })
		b.marcar(Loja.v.livre)
	end
	local x: number = 0.3
	for _, a in ABAS do
		local lw = a[3] :: number
		local b = U.botao(c, pai, x, y + 6.3, lw, 2.3, a[2] :: string, "aba", function() T.aba = a[1] :: string; T.abrir("custom") end, { t = 1 })
		b.marcar(aba == a[1]); if aba == a[1] then b.item.prioridade = 2 end
		x += lw + 0.2
	end
	c.abas = function(d: number)
		local n = 1
		for i, a in ABAS do if a[1] == aba then n = i end end
		T.aba = ABAS[(n - 1 + d) % #ABAS + 1][1] :: string; U.som("clique"); T.abrir("custom")
	end
	local function posto(): number return ((T.prova or Loja.pintura(T.editando)) :: any)[aba] end -- o que está no avião agora
	local nome = U.texto(pai, 0.3, y + 9, w - 10, 2, "", { t = 1.6, c = true, p = 900, i = true, corta = true })
	local preco = U.texto(pai, w - 10, y + 9, 9.7, 2, "", { t = 1.3, c = true, p = 800, a = "d", cor = U.SOL })
	local info = U.texto(pai, 0.3, y + 10.9, w - 0.6, 1.3, "", { t = 0.9, cor = U.CINZA, corta = true })
	local alturaLista = math.min(19.5, U.H - y - 21.3)
	local by = y + 13 + alturaLista + 0.8
	local fs, fc = U.quadro(pai, 0, by, w, 2.9), U.quadro(pai, 0, by, w, 2.9)
	local comprar: U.Botao
	local nota = U.nota(pai, 0.3, by + 3.4, w, 2.6, "")
	local function dizer()
		local v = posto()
		local it = Itens.de(aba, v)
		local tem = Loja.tem(aba, v)
		nome.Text = it.n
		preco.Text = if not it.p then "Grátis" elseif Loja.itens[Itens.chave(aba, v)] then "Seu" else `{ROBUX} {it.p}`
		info.Text = if it.d then it.d elseif not it.p then "" elseif aba == "paint" or aba == "tips" or aba == "ring" then "Uma compra só vale para pintura, pontas e anel." elseif aba == "decal" and it.opaca then "Pintura completa, com cores próprias." else "Serve em todos os aviões."
		U.ver(fs, tem); U.ver(fc, not tem)
		nota.Text = if not tem then "Você está só experimentando: o item vai para a partida depois da compra. É só visual, ninguém joga melhor por comprar."
			elseif Loja.dono then "Só você, dono do jogo, vê o botão \"Usar tudo grátis\". Desligado, a loja funciona como para qualquer jogador."
			else "Arraste o avião para girar. Tudo serve em todos os aviões e é só visual: ninguém joga melhor por comprar."
		if not tem then comprar.texto.Text = U.maiusculas(`Comprar por {it.p} Robux`) end
	end
	-- embaixo da lista: comprar o que está experimentando, ou os atalhos
	comprar = U.botao(c, fc, 0.3, 0, 19.5, 2.9, "", "principal", function() faz("comprar", Itens.chave(aba, posto())) end, { t = 1.25 })
	U.botao(c, fc, 20.3, 0, 12, 2.9, "Voltar ao meu", "normal", function() T.prova = nil; faz("vitrine"); T.abrir("custom") end)
	U.botao(c, fs, 0.3, 0, 13.5, 2.9, "Surpreenda-me", "normal", function()
		T.prova = nil
		for _, k in ABRANGE do
			local l = {}
			for i in Itens.LISTAS[k] do if Loja.tem(k, i - 1) and not (k == "turbo" and i == 1) then table.insert(l, i - 1) end end
			s[k] = l[math.random(#l)]
		end
		Loja.mudou(); faz("vitrine"); T.abrir("custom")
	end, { antes = "dado" })
	U.botao(c, fs, 14.3, 0, 8, 2.9, "Padrão", "normal", function()
		T.prova = nil; Loja.v.skins[T.editando] = table.clone(Regras.PADRAO); Loja.mudou(); faz("vitrine"); T.abrir("custom")
	end)
	dizer()
	local ordem = Itens.ordem(aba)
	if aba == "turbo" then ordem = table.clone(ordem); table.remove(ordem, table.find(ordem, 0)) end -- o turbo 0 é "sem turbo", que não existe na garagem
	local gr = GRADE[aba] or { 6, 4 }
	local col, alt = gr[1], gr[2]
	local cel = (w - 1) / col
	local r = rolar(c, pai, 0, y + 12.6, w + 0.4, alturaLista, math.ceil(#ordem / col) * alt + 0.6)
	local rg = T.rolagem
	if rg and rg[1] == aba then r.CanvasPosition = Vector2.new(0, rg[2]) end
	local bordas: { [number]: () -> () } = {}
	for i, v in ordem do
		local n = i - 1
		local cw, ch = cel - 0.5, alt - 0.5
		local b = U.alvo(r, 0.4 + n % col * cel, 0.4 + n // col * alt, cw, ch)
		b.BackgroundTransparency = 0; b.ClipsDescendants = true
		U.canto(b, UDim.new(0, 2))
		local st = Instance.new("UIStroke"); st.ApplyStrokeMode = Enum.ApplyStrokeMode.Border; st.Parent = b
		cartao(b, aba, v, cw, ch)
		local p = Itens.preco(aba, v)
		if p and not Loja.itens[Itens.chave(aba, v)] then
			-- etiqueta do preço, no canto
			local txt = `{ROBUX}{p}`
			local e = U.quadro(b, cw - 3.1, 0, 3.1, 1.15, U.TINTA, 0.2); e.ZIndex = 3
			U.texto(e, 0, 0, 2.95, 1.12, txt, { t = 0.86, c = true, p = 800, a = "d", cor = U.SOL })
		end
		local dentro = false
		local function borda()
			local on = posto() == v
			st.Color = if dentro then U.PAPEL elseif on then U.SOL else U.BRANCO
			st.Thickness = if on then 2.1 elseif dentro then 1.7 else 0.45; st.Transparency = if on or dentro then 0 else 0.85
		end
		bordas[v] = borda
		borda()
		local it = U.item(c, b, function(on) dentro = on; borda() end, function()
			local velho = posto()
			local tem = Loja.tem(aba, v)
			-- no controle e no teclado, escolher de novo o que já está no avião abre a compra
			if velho == v and not tem then if U.porTeclas then faz("comprar", Itens.chave(aba, v)) end; return end
			if tem then s[aba] = v; Loja.mudou() elseif not T.prova then T.prova = table.clone(Loja.pintura(T.editando)) end
			local pr: any = T.prova
			if pr then
				pr[aba] = v
				local falta = false
				for _, k in ABRANGE do if not Loja.tem(k, pr[k]) then falta = true end end
				if not falta then T.prova = nil end
			end
			dizer(); borda()
			local o = bordas[velho]; if o then o() end
			T.rolagem = { aba, r.CanvasPosition.Y }
			faz("vitrine")
		end)
		if posto() == v then it.prioridade = 1 end
	end
end
-- comprou: o que estava sendo experimentado passa a ser do avião e fica guardado
function T.comprou(chave: string)
	local pr: any, s: any = T.prova, Loja.v.skins[T.editando]
	if pr then
		local falta = false
		for _, k in ABRANGE do
			if Itens.preco(k, pr[k]) and Itens.chave(k, pr[k]) == chave then s[k] = pr[k] end
			if not Loja.tem(k, pr[k]) then falta = true end
		end
		if not falta then T.prova = nil end
		Loja.mudou()
	end
	if T.atual == "custom" then faz("vitrine"); T.abrir("custom") end
end
T.rolagem = nil :: { any }?
function telas.replays(c, pai)
	local y = math.max(2, U.H / 2 - 15)
	cabeca(c, pai, y, "Replays")
	local tem = T.temReplay()
	local b = U.botao(c, pai, 0, y + 4.6, 24.5, 4.8, "Última partida", "placa", function() faz("ver") end, { nota = "Assistir com visão geral", icone = "tocar" })
	b.ligar(tem); if tem then b.item.prioridade = 1 end
	local g = U.botao(c, pai, 0, y + 10, 24.5, 4.8, "Guardar", "placa", function() faz("guardar") end, { nota = "Cria um código para você rever", icone = "baixar" })
	g.ligar(tem)
	U.titulo(pai, 0, y + 16.4, 26, "Abrir por código")
	local campo: TextBox
	local function abre() mostrarErro("Procurando…"); faz("abrir_replay", campo.Text) end
	campo = U.campo(c, pai, 0.3, y + 18, 13, "Código", 7, abre)
	U.botao(c, pai, 14, y + 18, 8, 2.9, "Abrir", "normal", abre)
	erro = U.texto(pai, 0.3, y + 21.4, 34, 1.6, "", { t = 1.1, cor = Color3.fromRGB(255, 185, 159) })
	U.nota(pai, 0.3, y + 23.6, 27, 5, "O código só abre para você, e também pode ser criado no fim da partida ou na pausa. Para mostrar a alguém, abra o replay e grave com a captura do Roblox.")
end
local pagina = 1
function telas.tutorial(c, pai)
	local aulas = T.dados.aulas
	local w = 40
	local x, y = (U.W - w) / 2 - X, math.max(1, U.H / 2 - 17)
	cabeca(c, pai, y, "Tutorial")
	if not aulas then return end
	local a = aulas[pagina]
	U.texto(pai, x, y + 4.4, w, 2, a[1], { t = 1.7, c = true, p = 900, i = true, a = "c", m = true })
	local q = U.quadro(pai, x, y + 7, w, w * 320 / 600, Color3.fromRGB(23, 34, 53))
	local im = T.dados.aula(pagina)
	if im then
		local o = Instance.new("ImageLabel"); o.BackgroundTransparency = 1; o.Size = UDim2.fromScale(1, 1); (o :: any).ImageContent = im; o.Parent = q
	end
	-- as teclas entram por cima, com as que o jogador escolheu
	local k = w / 600
	for _, l in a[2] do
		local t = 1.25
		if Controles.usando == "controle" then
			local dir = { up = "DPadUp", down = "DPadDown", left = "DPadLeft", right = "DPadRight" } :: { [string]: string }
			U.botaoPad(q, l[1] * k - 1.5, l[2] * k - 1.5, dir[l[3]] or Loja.v.padbinds[l[3]][1], 3)
		else
			local s = if Controles.usando == "toque" then (({ up = "↑", down = "↓", left = "←", right = "→", boost = "Turbo", brake = "Freio", dash = "Golpe", cam = "Câmera" } :: { [string]: string })[l[3]]) else Controles.nome(Loja.v.binds[1][l[3]])
			local lw = math.max(t * 1.6, U.largura(s, t) + t * 0.9)
			U.tecla(q, l[1] * k - lw / 2, l[2] * k - t * 0.75, s, t)
		end
	end
	local by = y + 7 + w * 320 / 600 + 1.2
	local function vai(d: number) pagina = (pagina - 1 + d) % #aulas + 1; T.abrir("tutorial") end
	c.abas = vai
	U.botao(c, pai, x, by, 9, 2.8, "Anterior", "normal", function() vai(-1) end)
	U.botao(c, pai, x + w - 9, by, 9, 2.8, "Próximo", "principal", function() vai(1) end).item.prioridade = 3
	for i = 1, #aulas do U.placa(pai, x + w / 2 - #aulas * 0.9 + (i - 1) * 1.8, by + 1.2, 1.4, 0.4, if i == pagina then U.SOL else U.TINTA3) end
end

-- ---------- party ----------
function telas.party(c, pai)
	local w = math.min(66, U.W - 6)
	local x, y = (U.W - w) / 2 - X, math.max(1, U.H / 2 - 18.5)
	local m = w / 2 - 1.2
	cabeca(c, pai, y, "Party")
	local p = estadoParty
	local eu, manda = euId(), lidero()
	local gente = if p then p.gente else { { id = eu, nome = T.nome(), fora = false } }
	U.titulo(pai, x, y + 4.4, m, `Jogadores · {#gente} de {Fila.PARTY}`)
	for i = 1, Fila.PARTY do
		local ly = y + 6 + (i - 1) * 3.7
		local g = gente[i]
		local q = U.quadro(pai, x, ly, m, 3.4, U.BRANCO, if g then 0.92 else 0.96)
		if g then
			local o = foto(q, 0.3, 0.3, 2.8, g.id); if g.fora then o.ImageTransparency = 0.65 end
			local lider = p ~= nil and g.id == p.lider
			local botoes = p ~= nil and manda and g.id ~= eu
			if lider then U.quadro(q, 0, 0, 0.2, 3.4, U.SOL) end
			U.texto(q, 3.9, 0.35, m - 4.4 - (if botoes then 13 else 0), 1.6, g.nome .. (if g.id == eu then " (você)" else ""), { t = 1.1, p = 700, corta = true })
			U.texto(q, 3.9, 1.85, m - 5, 1.1, if g.fora then "Caiu, a vaga está guardada" elseif lider then "Líder: escolhe a partida" elseif p then "Na party" else "Convide amigos para começar", { t = 0.86, cor = if lider then U.SOL else U.CINZA })
			if botoes then
				U.botao(c, q, m - 12.9, 0.6, 7, 2.2, "Promover", "aba", function() faz("party_lider", g.id) end).ligar(not g.fora)
				U.botao(c, q, m - 5.7, 0.6, 5.3, 2.2, "Tirar", "aba", function() faz("party_expulsar", g.id) end)
			end
		else U.texto(q, 1, 0, m - 2, 3.4, "Vaga livre", { t = 1, cor = U.CINZA }) end
	end
	local by = y + 28.6
	if p then U.botao(c, pai, x + 0.3, by, 11, 2.7, "Sair da party", "normal", function() faz("party_sair") end) end
	U.nota(pai, x + (if p then 12.4 else 0.3), by + 0.1, m - (if p then 12.6 else 0.6), 4, "Com 2 jogadores: duplas e trios. Com 3: só trios. De 4 a 6: partida privada.")
	-- direita: convidar e entrar
	local d = x + w / 2 + 1.2
	U.titulo(pai, d, y + 4.4, m, "Convidar")
	U.botao(c, pai, d + 0.3, y + 6, 17, 2.8, "Chamar amigos", "principal", function() faz("party_amigos") end).item.prioridade = 3
	if p then
		U.texto(pai, d + 18.2, y + 5.7, m - 18.2, 1.2, "Código da party", { t = 0.86, cor = U.CINZA })
		U.texto(pai, d + 18.2, y + 6.8, m - 18.2, 2.2, p.cod, { t = 1.9, c = true, p = 800, cor = U.SOL })
	end
	U.titulo(pai, d, y + 10, m, "Jogando agora")
	local l = T.dados.gente
	local na = {}
	for _, g in gente do na[g.id] = true end
	local r = rolar(c, pai, d, y + 11.6, m + 0.3, 11.4, math.max(1, #l) * 3)
	if #l == 0 then U.nota(r, 0.3, 0.5, m - 1, 3, "Nenhum amigo no Aero Vôlei agora. Use Chamar amigos para mandar o convite pelo Roblox.") end
	for i, g in l do
		local q = U.quadro(r, 0, (i - 1) * 3, m - 0.4, 2.8, U.BRANCO, 0.94)
		foto(q, 0.25, 0.2, 2.4, g.id)
		U.texto(q, 3.3, 0.2, m - 13.6, 1.4, g.nome, { t = 1, p = 700, corta = true })
		U.texto(q, 3.3, 1.45, m - 13.6, 1.1, if g.perto then "Neste servidor" else "Amigo, em outro servidor", { t = 0.8, cor = U.CINZA })
		local b = U.botao(c, q, m - 9.6, 0.3, 8.8, 2.2, if na[g.id] then "Na party" else "Convidar", "aba", function() faz("party_convidar", g.id) end)
		b.ligar(not na[g.id] and #gente < Fila.PARTY)
	end
	U.titulo(pai, d, y + 24.2, m, "Entrar numa party")
	local campo: TextBox
	local function entra() mostrarErro(""); faz("party_entrar", campo.Text) end
	campo = U.campo(c, pai, d + 0.3, y + 25.7, 12, "Código", 6, entra)
	U.botao(c, pai, d + 13, y + 25.7, 8, 2.9, "Entrar", "normal", entra)
	erro = U.texto(pai, d + 0.3, y + 29, m, 1.6, "", { t = 1, cor = Color3.fromRGB(255, 185, 159) })
end

-- ---------- opções ----------
local abaOp, jogadorTecla = "video", 1
local capPad: { any }? = nil
local function trocarBotao(novo: string)
	local cp = capPad
	capPad = nil
	if not cp then return end
	local P = Loja.v.padbinds
	local velho = P[cp[1]][cp[2]]
	for _, l in P do for i = 1, 2 do if l[i] == novo then l[i] = velho end end end -- já tem uso: os dois trocam de lugar
	P[cp[1]][cp[2]] = novo
	Loja.mudou()
end
T.capturandoPad = function(): boolean return capPad ~= nil end
function T.botaoPad(nome: string)
	if string.sub(nome, 1, 6) == "Button" and nome ~= "ButtonStart" and nome ~= "ButtonSelect" then trocarBotao(nome) else capPad = nil end
	T.abrir("options")
end
function telas.options(c, pai)
	local w = math.min(56, U.W - 8)
	local x, y = (U.W - w) / 2 - X, math.max(1, U.H / 2 - 20)
	cabeca(c, pai, y, "Opções")
	local abas = { { "video", "Vídeo", 6 }, { "audio", "Áudio", 6 }, { "pilotar", "Teclado e mouse", 11.5 }, { "controle", "Controle", 7.5 } }
	if Controles.usando == "toque" then table.remove(abas, 4); table.remove(abas, 3); table.insert(abas, 3, { "pilotar", "Pilotagem", 8 }) end
	local ax: number = x + 0.3
	for _, a in abas do
		local b = U.botao(c, pai, ax, y + 4.2, a[3] :: number, 2.4, a[2] :: string, "aba", function() abaOp = a[1] :: string; T.abrir("options") end)
		b.marcar(abaOp == a[1]); if abaOp == a[1] then b.item.prioridade = 2 end
		ax = ax + (a[3] :: number) + 0.3
	end
	c.abas = function(d: number)
		local n = 1
		for i, a in abas do if a[1] == abaOp then n = i end end
		abaOp = abas[(n - 1 + d) % #abas + 1][1] :: string; U.som("clique"); T.abrir("options")
	end
	local ajuda = U.texto(pai, x + 0.3, U.H - 5.4, w, 1.8, "", { t = 1, cor = U.CINZA })
	U.ajuda(function(s) if ajuda.Parent then ajuda.Text = s end end)
	local h = U.H - 6 - (y + 7.4)
	local v = Loja.v
	local function area(alto: number): ScrollingFrame return rolar(c, pai, x, y + 7.4, w + 0.5, h, alto) end
	if abaOp == "video" then
		local r = area(31)
		U.titulo(r, 0, 0.4, w, "Qualidade")
		local bx: number = 0.3
		for _, n in Video.NOMES do
			if n[1] ~= "manual" or v.video.modo == "manual" then
				local lw = U.largura(n[2], 1.05) * 1.15 + 2.4
				local b = U.botao(c, r, bx, 2, lw, 2.4, n[2], "aba", function() Video.nivel(n[1]); T.rolagem = { "video", r.CanvasPosition.Y }; T.abrir("options") end)
				local re = b.item.realce
				b.item.realce = function(on) re(on); if on then ajuda.Text = n[3] end end
				b.marcar(v.video.modo == n[1]); bx += lw + 0.3
			end
		end
		for i, o in Video.OPCOES do U.escolha(c, r, 0, 5.2 + (i - 1) * 3, w, o[2], o[3], Video.atual[o[1]], function(k) Video.mudar(o[1], k); if v.video.modo ~= "manual" then T.abrir("options") end end, o[4]) end
		U.chave(c, r, 0, 20.2, w, "Mostrar quadros por segundo", v.verfps, function(on) v.verfps = on; Loja.mudou() end, "Mostra num canto quantos quadros por segundo o jogo está fazendo.")
		U.nota(r, 0.3, 24, w - 1, 4, "Resolução, limite de quadros e tela cheia ficam no menu do Roblox (Esc, Configurações).")
	elseif abaOp == "audio" then
		local r = area(19)
		for i, o in { { "master", "Volume geral" }, { "sfx", "Efeitos" }, { "music", "Música" }, { "engine", "Motor do avião" } } do
			U.barra(c, r, 0, (i - 1) * 3, w, o[2], 0, 100, (v :: any)[o[1]], function(n) (v :: any)[o[1]] = n; Som.volumes(); Loja.mudou(); if o[1] == "sfx" then Som.tocar("hit") end end)
		end
		U.chave(c, r, 0, 12, w, "Silenciar tudo", v.mudo, function(on) v.mudo = on; Som.volumes(); Loja.mudou() end)
	elseif abaOp == "pilotar" then
		local so = Controles.usando == "toque"
		local m = if so then w else w / 2 - 1
		local r = area(if so then 14 else 33)
		U.titulo(r, 0, 0.4, m, "Pilotagem")
		local py = 2
		if not so then
			U.escolha(c, r, 0, py, m, "Pilotar com", { { "keys", "Teclado" }, { "mouse", "Mouse" } }, v.ctrl, function(k) v.ctrl = k; Loja.mudou() end, "No modo mouse, ele aponta uma direção e o avião vira até ela."); py += 3
		end
		U.escolha(c, r, 0, py, m, "Câmera", { { true, "Travada na bola" }, { false, "Para a frente" } }, v.cam, function(k) v.cam = k; Loja.mudou() end); py += 3
		if not so then U.barra(c, r, 0, py, m, "Sensibilidade", 30, 250, v.sens, function(k) v.sens = k; Loja.mudou() end); py += 3 end
		U.chave(c, r, 0, py, m, "Inverter subir e descer", v.inv, function(k) v.inv = k; Loja.mudou() end); py += 3
		if so then return end
		U.nota(r, 0.3, py + 1, m - 1, 6, "O mouse move só a mira, a câmera não gira com ele. Clique esquerdo: golpe. Direito: turbo. Meio: troca a câmera.")
		local tx = w / 2 + 1
		U.titulo(r, tx, 0.4, m, "Teclas")
		for i = 1, 2 do
			local b = U.botao(c, r, tx + 0.3 + (i - 1) * 7.6, 2, 7.2, 2.3, "Jogador " .. i, "aba", function() jogadorTecla = i; T.abrir("options") end)
			b.marcar(jogadorTecla == i)
		end
		U.botao(c, r, tx + 15.5, 2, m - 15.8, 2.3, "Restaurar", "aba", function() v.binds = Loja.copia(Loja.TECLAS); Loja.mudou(); T.abrir("options") end)
		local n = 0
		for _, a in Controles.ACOES do
			local at = v.binds[jogadorTecla][a[1]]
			if at then
				local ly = 5 + n * 3
				n += 1
				U.texto(r, tx + 0.9, ly, m, 2.9, a[2], { t = 1.02 }); U.quadro(r, tx, ly + 2.96, m, 0.04, U.BRANCO, 0.89)
				local b: U.Botao
				b = U.botao(c, r, tx + m - 9.4, ly + 0.35, 9, 2.3, Controles.nome(at), "normal", function()
					b.texto.Text = "APERTE…"
					local jog = jogadorTecla
					-- espera soltar o Enter ou clique que escolheu esta linha
					task.delay(0.15, function()
						if not b.o.Parent then return end
						Controles.captura = function(t)
							T.engolir()
							if t ~= "Escape" and t ~= "Backspace" then
								local velho = v.binds[jog][a[1]]
								for _, l in v.binds do for q, k in l do if k == t then l[q] = velho end end end -- já usada: as duas ações trocam de lugar
								v.binds[jog][a[1]] = t; Loja.mudou()
							end
							T.rolagem = { "options", r.CanvasPosition.Y }
							T.abrir("options")
						end
					end)
				end)
			end
		end
		local rg = T.rolagem
		if rg and rg[1] == "options" then r.CanvasPosition = Vector2.new(0, rg[2]); T.rolagem = nil end
	else
		local r = area(27)
		local m = w
		local tem = Controles.padDe(1) ~= nil
		U.titulo(r, 0, 0.4, m, if tem then "Botões" else "Nenhum controle encontrado")
		U.nota(r, if tem then 5 else 15.5, 0.55, m - 25, 1.4, if tem then "Escolha e aperte o novo botão." else "Conecte por cabo ou Bluetooth e aperte qualquer botão.")
		U.botao(c, r, m - 9, 0, 8.7, 2.3, "Restaurar", "aba", function() v.padbinds = Loja.copia(Loja.BOTOES); Loja.mudou(); T.abrir("options") end)
		for i, a in { { "boost", "Turbo" }, { "brake", "Freio" }, { "dash", "Golpe" }, { "cam", "Trocar câmera" } } do
			local ly = 2.6 + (i - 1) * 3
			U.texto(r, 0.9, ly, m, 2.9, a[2], { t = 1.02 }); U.quadro(r, 0, ly + 2.96, m, 0.04, U.BRANCO, 0.89)
			for k = 1, 2 do
				local cp = capPad
				local esp = cp ~= nil and cp[1] == a[1] and cp[2] == k
				local b = U.botao(c, r, m - 13 + (k - 1) * 6.4, ly + 0.3, 6, 2.4, if esp then "Aperte…" else "", "normal", function()
					if not tem then return end
					capPad = { a[1], k }; T.engolir(); T.abrir("options")
				end)
				b.marcar(esp)
				if not esp then U.botaoPad(b.o, 2, 0.2, v.padbinds[a[1]][k], 2) end
			end
		end
		U.escolha(c, r, 0, 15, m, "Primeiro controle (2 jogadores)", { { 0, "Jogador 1" }, { 1, "Jogador 2" } }, v.paddono, function(k) v.paddono = k; Loja.mudou() end, "Com um controle só, escolhe quem joga com ele: o outro fica no teclado.")
		U.barra(c, r, 0, 18, m, "Folga da alavanca", 5, 40, v.zona, function(k) v.zona = k; Loja.mudou() end, "Aumente se o avião virar sozinho com a alavanca solta.")
		U.chave(c, r, 0, 21, m, "Vibração", v.vibra, function(k) v.vibra = k; Loja.mudou(); if k then Controles.usaPad[1] = true; Controles.vibrar(1, 0.7, 0.2) end end, "Treme nos toques, cortadas e pontos.")
	end
end
-- o botão que acabou de escolher algo não pode valer também na tela nova
T.engolir = function() end

-- ---------- sala ----------
function telas.lobby(c, pai)
	local s = estadoSala
	if not s then return end
	local y = math.max(2, U.H / 2 - 15)
	local w = 30
	U.texto(pai, 0.3, y, 40, 2.8, "Sala privada", { t = 2.9, c = true, p = 900, i = true, m = true })
	local f = U.quadro(pai, 0, y + 3.8, w, 5.6, U.BRANCO, 0.93); U.quadro(f, 0, 0, 0.25, 5.6, U.SOL)
	U.texto(f, 1.2, 0.5, 24, 1.3, "Envie este código aos amigos", { t = 0.9, cor = U.CINZA })
	U.texto(f, 1.2, 1.8, 26, 3.4, string.gsub(s.cod, "(.)", "%1 "), { t = 3.3, c = true, p = 800, cor = U.SOL })
	local ly = { [0] = y + 10.4, [1] = y + 10.4 }
	local jogador = game:GetService("Players").LocalPlayer
	local eu = if jogador then jogador.UserId else 0
	for _, p in s.lista do
		local x = p.team * (w / 2 + 0.2)
		local q = U.quadro(pai, x, ly[p.team], w / 2 - 0.2, 3, U.TIMES[p.team], 0.68); U.quadro(q, 0, 0, 0.25, 3, U.TIMES[p.team])
		U.texto(q, 1, 0, w / 2 - 1.6, 3, p.nome .. (if p.id == eu then " (você)" else ""), { t = 1.05, p = 700, corta = true })
		ly[p.team] += 3.4
	end
	for t = 0, 1 do
		while ly[t] < y + 20 do
			local q = U.quadro(pai, t * (w / 2 + 0.2), ly[t], w / 2 - 0.2, 3, U.BRANCO, 0.95); U.quadro(q, 0, 0, 0.25, 3, U.TIMES[t])
			U.texto(q, 1, 0, 12, 3, "Vaga livre", { t = 1, cor = U.CINZA })
			ly[t] += 3.4
		end
	end
	local by, bx = y + 21.4, 0.3
	if s.dono then U.botao(c, pai, bx, by, 12.4, 2.9, "Começar partida", "principal", function() faz("sala_comecar") end).item.prioridade = 2; bx += 12.8 end
	U.botao(c, pai, bx, by, 10.4, 2.9, "Trocar de time", "normal", function() faz("sala_time") end); bx += 10.8
	U.botao(c, pai, bx, by, 5.4, 2.9, "Sair", "normal", function() faz("sala_sair") end)
	U.nota(pai, 0.3, by + 4, w, 4, (if s.dono then "" else "Esperando o dono da sala começar. ") .. "Vagas sem jogador são preenchidas por bots, se eles estiverem ligados.")
end
function T.sala(s: any) estadoSala = s; if s then if T.atual ~= "" then T.abrir("lobby") end elseif T.atual == "lobby" then T.abrir("online") end end
function T.naSala(): any return estadoSala end

-- ---------- abrir e voltar ----------
function T.abrir(id: string)
	local de = T.atual
	limpar()
	T.atual = id
	if id ~= "custom" and T.prova then T.prova = nil; faz("vitrine") end
	if id == "party" and de ~= id then faz("party_lista") end
	if id == "" then return end
	local f = U.quadro(U.raiz, 0, 0, U.W, U.H); f.ZIndex = 10
	local c = U.camada(f)
	camada = c
	if id == "tutorial" or id == "options" or id == "party" then U.quadro(f, 0, 0, U.W, U.H, Color3.fromRGB(7, 11, 18), 0.12) else sombraLado(f) end
	local ch = U.quadro(f, 0, 0, U.W, U.H); cantos = ch
	local pai = U.quadro(f, X, 0, U.W - X, U.H)
	telas[id](c, pai)
	if id ~= "tutorial" and id ~= "options" and id ~= "party" then
		perfil(); faixa()
		if Som.agora and U.W > 60 then
			local m = U.quadro(ch, U.W - 19, U.H - 6.2, 17, 3.6, U.TINTA, 0.15)
			local a = U.texto(m, 0.9, 0.35, 12.5, 1.3, "", { t = 0.95, p = 700, corta = true })
			local b = U.texto(m, 0.9, 1.6, 12.5, 1.1, "", { t = 0.8, cor = U.CINZA, corta = true })
			U.placa(m, 0.9, 3.05, 14.4, 0.2, U.TINTA3)
			local p = U.placa(m, 0.9, 3.05, 0.02, 0.2, U.SOL)
			local n = U.botao(c, m, 13.9, 0.5, 2.6, 2.2, "", "normal", function() Som.proxima(); T.segundo() end)
			U.icone(n.o, 0.65, 0.45, 1.3, "pular"); n.item.prioridade = -5
			musica = { m, a, b, p }
			T.segundo()
		end
	end
	U.texto(ch, U.W - 12, U.H - 2.1, 10, 1.3, "v" .. Regras.VERSAO, { t = 0.82, a = "d" }).TextTransparency = 0.3
	dicas(ch)
	desenharFila()
	if de ~= id then
		pai.Position = UDim2.fromOffset((X - 1.4) * R, 0)
		TweenService:Create(pai, TweenInfo.new(0.22, Enum.EasingStyle.Quint, Enum.EasingDirection.Out), { Position = UDim2.fromOffset(X * R, 0) }):Play()
	end
	U.primeiro()
end
function T.voltar()
	if T.capturandoPad() then capPad = nil; T.abrir("options"); return end
	if T.dePausa then T.dePausa = false; T.abrir(""); T.pausa(true); return end
	if T.atual == "home" or T.atual == "" then return end
	if T.atual == "lobby" then faz("sala_sair"); return end
	T.abrir(if T.atual == "bot" or T.atual == "online" then "private" else "home")
end

-- ---------- pausa ----------
local cPausa: U.Camada? = nil
T.robloxAberto = false -- o menu do Roblox (Esc) está por cima: a partida espera, sem abrir o menu do jogo junto
function T.pausado(): boolean return cPausa ~= nil or T.dePausa or T.robloxAberto end
function T.pausa(on: boolean)
	if cPausa then U.tirar(cPausa); cPausa.f:Destroy(); cPausa = nil end
	if not on then
		if T.dePausa then T.dePausa = false; T.abrir("") end
		return
	end
	local f = U.quadro(U.raiz, 0, 0, U.W, U.H, Color3.fromRGB(7, 11, 18), 0.23); f.ZIndex = 20; f.Active = true
	local c = U.camada(f)
	cPausa = c
	local w = 30
	local b = U.quadro(f, U.W / 2 - w / 2, U.H / 2 - 11.5, w, 23, U.TINTA); U.quadro(b, 0, 0, w, 0.25, U.SOL)
	U.texto(b, 2.4, 1.8, 14, 3, "Pausa", { t = 3, c = true, p = 900, i = true, m = true })
	if Controles.usando == "teclado" then U.tecla(b, w - 12.6, 2.6, "P", 1); U.texto(b, w - 10.6, 2.1, 9, 2.4, "abre e fecha", { t = 0.98, cor = U.CINZA }) end
	local q = U.quadro(b, 1.6, 6, w - 3, 16)
	lista(c, q, 0, {
		{ "Continuar", function() T.pausa(false); faz("continuar") end },
		{ "Opções", function() T.pausa(false); T.dePausa = true; T.abrir("options") end },
		{ "Guardar replay", function() faz("guardar") end },
		{ "Sair da partida", function() T.pausa(false); faz("sair") end },
	})
	U.primeiro()
end

-- ---------- fim de partida ----------
local cFim: U.Camada? = nil
function T.temFim(): boolean return cFim ~= nil end
function T.fecharFim() if cFim then U.tirar(cFim); cFim.f:Destroy(); cFim = nil end; estadoFim = nil end
-- e: { g, meus, nomes, mm, wo, tipo = "solo" | "fila" | "sala", dono, pontos?, delta? }
function T.fim(e: any)
	T.fecharFim(); T.pausa(false)
	estadoFim = e
	local g: Sim.Jogo = e.g
	local dois = #e.meus > 1
	local ganhou = dois or g.planes[e.meus[1]].team == g.winner
	local f = U.quadro(U.raiz, 0, 0, U.W, U.H, U.TINTA, 0.22); f.ZIndex = 20; f.Active = true
	local c = U.camada(f)
	cFim = c
	if ganhou then
		local cores = { U.SOL, U.PAPEL, U.TIMES[g.winner] or U.AZUL }
		for i = 1, 40 do
			local p = U.quadro(f, math.random() * U.W, -2, 0.6, 1, cores[i % 3 + 1])
			p.Rotation = math.random(0, 180)
			TweenService:Create(p, TweenInfo.new(2.5 + math.random() * 2, Enum.EasingStyle.Linear, Enum.EasingDirection.Out, -1, false, 0), { Position = UDim2.fromOffset(p.Position.X.Offset + math.random(-60, 60), (U.H + 2) * R), Rotation = p.Rotation + 540 }):Play()
		end
	end
	local w = math.min(50, U.W - 4)
	local n = #g.planes
	local x, y = U.W / 2 - w / 2, math.max(0.5, U.H / 2 - (17 + n * 1.4))
	local tit = if dois then (if g.winner == 1 then "Laranja venceu!" else "Azul venceu!") elseif ganhou then "Vitória!" else "Derrota"
	U.texto(f, 0, y, U.W, 7, tit, { t = 7, c = true, p = 900, i = true, a = "c", m = true, cor = if ganhou then U.SOL else U.PAPEL })
	y += 7.6
	for t = 0, 1 do
		U.placa(f, U.W / 2 - 8.6 + t * 8.8, y, 8.4, 4.6, U.TIMES[t], if g.winner == t then 0 else 0.45)
		U.texto(f, U.W / 2 - 8.6 + t * 8.8, y, 8.4, 4.5, tostring(g.score[t + 1]), { t = 3.8, c = true, p = 900, a = "c" })
	end
	y += 5.6
	U.texto(f, x + 1, y, 20, 1.6, "Piloto", { t = 0.92, c = true, cor = U.CINZA, m = true })
	for i, s in { "Pontos", "Cortadas", "Toques" } do U.texto(f, x + w - 24 + (i - 1) * 8, y, 8, 1.6, s, { t = 0.92, c = true, a = "c", cor = U.CINZA, m = true }) end
	y += 1.7
	local ordem: { { p: Sim.Aviao, i: number } } = {}
	for i, p in g.planes do table.insert(ordem, { p = p, i = i }) end
	table.sort(ordem, function(a: any, b: any)
		local va, vb = (if a.p.team == g.winner then 1e6 else 0) + Regras.valor(a.p.st), (if b.p.team == g.winner then 1e6 else 0) + Regras.valor(b.p.st)
		return if va == vb then a.i < b.i else va > vb
	end)
	local mvp, melhor = 0, 0
	for i, p in g.planes do if Regras.valor(p.st) > melhor then melhor = Regras.valor(p.st); mvp = i end end
	for _, o in ordem do
		local eu = table.find(e.meus, o.i) ~= nil
		local l = U.quadro(f, x, y, w, 2.5, if eu then Color3.fromRGB(51, 65, 90) else U.TINTA2, 0.1); U.quadro(l, 0, 0, 0.3, 2.5, U.TIMES[o.p.team])
		local nome = e.nomes[o.i]
		U.texto(l, 1.1, 0, w - 27, 2.5, nome, { t = 1.05, p = 700, corta = true })
		if o.i == mvp then
			local mx = math.min(w - 29, 1.8 + U.largura(nome, 1.05) * 1.15)
			U.placa(l, mx, 0.55, 3.4, 1.4, U.SOL); U.texto(l, mx, 0.55, 3.4, 1.4, "MVP", { t = 0.95, c = true, p = 800, a = "c", cor = U.TINTA })
		end
		for i, k in { 3, 2, 1 } do U.texto(l, w - 24 + (i - 1) * 8, 0, 8, 2.5, tostring(o.p.st[k]), { t = 1.05, p = 700, a = "c" }) end
		y += 2.8
	end
	if e.mm then
		local pts = U.texto(f, 0, y + 0.5, U.W, 1.8, "Contando os pontos…", { t = 1.4, c = true, a = "c" }); pts.Name = "Pontos"
		U.placa(f, U.W / 2 - 11, y + 2.7, 22, 0.36, U.TINTA3)
		local b = U.placa(f, U.W / 2 - 11, y + 2.7, 0.02, 0.36, U.SOL); b.o.Name = "Barra"
		y += 3.6
		if e.pontos then T.pontosFim(e) end
	end
	y += 1
	local bs: { { any } } = {}
	local so = e.mm and not lidero() -- quem procura partida é o líder da party
	if (e.tipo ~= "sala" or e.dono) and not so then table.insert(bs, { if e.mm then "Procurar nova partida" elseif e.tipo == "sala" then "Revanche" else "Jogar de novo", if e.mm then 16.5 else 11.5, "principal", function() faz("denovo") end }) end
	table.insert(bs, { if e.tipo == "sala" then "Voltar à sala" else "Menu principal", 12, "normal", function() faz("sair_fim") end })
	table.insert(bs, { "Ver replay", 9.5, "normal", function() faz("ver") end })
	table.insert(bs, { "Guardar replay", 12, "normal", function() faz("guardar") end })
	local total: number = -0.8
	for _, b in bs do total = total + (b[2] :: number) + 0.8 end
	local bx: number = U.W / 2 - total / 2
	for i, b in bs do U.botao(c, f, bx, y, b[2], 2.9, b[1], b[3], b[4]).item.prioridade = -i; bx = bx + (b[2] :: number) + 0.8 end
	local nota = if e.tipo == "sala" and not e.dono then "O dono da sala pode pedir revanche." elseif so then "O líder da party procura a próxima partida." else e.wo or ""
	U.texto(f, 0, y + 3.5, U.W, 1.5, nota, { t = 0.95, a = "c", cor = U.CINZA })
	U.primeiro()
	Som.tocar(if ganhou then "vitoria" else "derrota")
end
-- chegou o resultado da classificação
function T.pontosFim(e: any)
	local c = cFim
	if not c then return end
	local t, b = c.f:FindFirstChild("Pontos"), c.f:FindFirstChild("Barra")
	if t and t:IsA("TextLabel") then
		if e.pontos then
			local d = Regras.divisao(e.pontos.mmr)
			t.Text = `{if e.delta > 0 then "+" else ""}{e.delta} pts · {Regras.DIVISOES[d][2]} ({e.pontos.mmr})`
			if b then
				local antes = Regras.avanco(math.max(0, e.pontos.mmr - e.delta));
				(b :: GuiObject).Size = UDim2.fromOffset(math.max(0.02, 22 * antes) * R, 0.36 * R)
				TweenService:Create(b, TweenInfo.new(0.9, Enum.EasingStyle.Quint), { Size = UDim2.fromOffset(math.max(0.02, 22 * Regras.avanco(e.pontos.mmr)) * R, 0.36 * R) }):Play()
			end
		else t.Text = "O Roblox não confirmou os pontos agora" end
	end
end

-- ---------- barra do replay ----------
local cBarra: U.Camada? = nil
local pecas: any = nil
export type Tocador = { r: Gravacao.Replay, t: number, tocando: boolean, vel: number, vista: number }
local function relogio(s: number): string return `{math.floor(s / 60)}:{string.format("%02d", math.floor(s % 60))}` end
function T.barraReplay(p: Tocador?)
	if cBarra then U.tirar(cBarra); cBarra.f:Destroy(); cBarra = nil; pecas = nil end
	if not p then return end
	local w = math.min(66, U.W - 2)
	local f = U.quadro(U.raiz, U.W / 2 - w / 2, U.H - 5.2, w, 4.2, U.TINTA, 0.06); f.ZIndex = 15; f.Active = true
	U.quadro(f, 0, 0, w, 0.2, U.SOL)
	local c = U.camada(f)
	cBarra = c
	local tocar = U.botao(c, f, 1, 0.8, 3.4, 2.7, "", "principal", function() faz("tocar") end)
	local ic1, ic2 = U.quadro(tocar.o, 0, 0, 3.4, 2.7), U.quadro(tocar.o, 0, 0, 3.4, 2.7)
	U.icone(ic1, 1, 0.65, 1.4, "pausar", U.TINTA); U.icone(ic2, 1, 0.65, 1.4, "tocar", U.TINTA)
	local lw = w - 47
	local tr = U.alvo(f, 5.2, 0.8, lw, 2.7)
	U.placa(tr, 0, 1.1, lw, 0.45, U.TINTA3)
	local cheio = U.placa(tr, 0, 1.1, 0.02, 0.45, U.SOL)
	local segurando = false
	local UIS = game:GetService("UserInputService")
	local function pular(px: number) p.t = math.clamp((px - tr.AbsolutePosition.X) / math.max(1, tr.AbsoluteSize.X), 0, 1) * (p.r.n - 1) / Gravacao.RITMO end
	tr.InputBegan:Connect(function(i) if i.UserInputType == Enum.UserInputType.MouseButton1 or i.UserInputType == Enum.UserInputType.Touch then segurando = true; pular(i.Position.X) end end)
	local a = UIS.InputChanged:Connect(function(i) if segurando and (i.UserInputType == Enum.UserInputType.MouseMovement or i.UserInputType == Enum.UserInputType.Touch) then pular(i.Position.X) end end)
	local b = UIS.InputEnded:Connect(function(i) if i.UserInputType == Enum.UserInputType.MouseButton1 or i.UserInputType == Enum.UserInputType.Touch then segurando = false end end)
	f.Destroying:Connect(function() a:Disconnect(); b:Disconnect() end)
	local x = 5.2 + lw + 0.8
	local tempo = U.texto(f, x, 0.8, 7, 2.7, "", { t = 1.1, c = true, a = "c" }); x += 7.2
	local vel: U.Botao
	local function dizVel(): string return (string.gsub(tostring(p.vel), "%.", ",")) .. "x" end
	vel = U.botao(c, f, x, 0.8, 4.4, 2.7, dizVel(), "normal", function() local l = { 0.5, 1, 2, 4 }; p.vel = l[(table.find(l, p.vel) or 1) % 4 + 1]; vel.texto.Text = U.maiusculas(dizVel()) end); x += 4.8
	local vista: U.Botao
	local function dizVista(): string return if p.vista == 0 then "Visão geral" else p.r.pilotos[p.vista].nome end
	vista = U.botao(c, f, x, 0.8, 13, 2.7, dizVista(), "normal", function() T.trocarVista(1) end); vista.texto.TextTruncate = Enum.TextTruncate.AtEnd; x += 13.4
	U.botao(c, f, x, 0.8, 8, 2.7, "Guardar", "normal", function() faz("guardar") end); x += 8.4
	U.botao(c, f, x, 0.8, 5, 2.7, "Sair", "normal", function() faz("sair_replay") end)
	T.trocarVista = function(d: number) p.vista = (p.vista + d) % (#p.r.pilotos + 1); vista.texto.Text = U.maiusculas(dizVista()); faz("vista") end
	pecas = { p = p, ic1 = ic1, ic2 = ic2, cheio = cheio, tempo = tempo, lw = lw }
end
T.trocarVista = function(_d: number) end
function T.andarBarra()
	if not pecas then return end
	local p: Tocador = pecas.p
	local fim = (p.r.n - 1) / Gravacao.RITMO
	U.ver(pecas.ic1, p.tocando); U.ver(pecas.ic2, not p.tocando)
	pecas.cheio.o.Size = UDim2.fromOffset(math.max(0.02, (if fim > 0 then p.t / fim else 0) * pecas.lw) * R, 0.45 * R)
	U.txt(pecas.tempo, `{relogio(p.t)} / {relogio(fim)}`)
end

-- a janela mudou de tamanho: refaz o que está aberto
function T.refazer()
	local p = cPausa ~= nil
	if T.atual ~= "" then T.abrir(T.atual) end
	if p then T.pausa(true) end
	if estadoFim then T.fim(estadoFim) end
	if pecas then T.barraReplay(pecas.p) end
end
return T
