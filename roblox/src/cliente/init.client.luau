--!strict
-- Aero Vôlei no Roblox: junta tudo no aparelho do jogador. A partida solo roda inteira aqui;
-- a online é comandada pelo servidor, e aqui o avião do jogador é adiantado para responder na hora.
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local StarterGui = game:GetService("StarterGui")
local GuiService = game:GetService("GuiService")
local UserInputService = game:GetService("UserInputService")
local SocialService = game:GetService("SocialService")
local Comum = game:GetService("ReplicatedStorage"):WaitForChild("Comum")
local Sim = require(Comum.Sim)
local Regras = require(Comum.Regras)
local Estado = require(Comum.Estado)
local Gravacao = require(Comum.Gravacao)
local Rede = require(Comum.Rede)
local Itens = require(Comum.Itens)
local Malhas = require(script.Malhas)
local Mapa = require(script.Mapa)
local Arena = require(script.Arena)
local Aviao = require(script.Aviao)
local Efeitos = require(script.Efeitos)
local Camera = require(script.Camera)
local Controles = require(script.Controles)
local Som = require(script.Som)
local Loja = require(script.Loja)
local Video = require(script.Video)
local U = require(script.UI)
local Hud = require(script.Hud)
local Telas = require(script.Telas)

local K = Malhas.K
local PASSO = Regras.PASSO
local canais = Rede.pegar()
local function pedir(acao: string, x: any?) canais.Pedir:FireServer(acao, x) end
local acoes = Telas.acoes

-- ---------- estado ----------
local modo = "menu" -- menu, solo, online ou replay
local g: Sim.Jogo = Sim.makeGame({ size = 1, target = 99 })
local meus: { number } = {}
local nomes: { string } = {}
local avioes: { Aviao.Aviao } = {}
local lugares: { Vector3 } = {}
local giros: { CFrame } = {}
local erros: { Vector3 } = {} -- diferença entre o que estava na tela e o que o servidor mandou: some aos poucos
local bolaErro, bolaGiro = Vector3.zero, CFrame.identity
local bolaVista = Vector3.zero
local gravador: Gravacao.Gravador? = nil
local tocador: Telas.Tocador? = nil
local ultimoLance = -1
local doisJogando = false
local montando = false -- mapa e aviões ainda sendo montados
local fimEm: number? = nil
local ficha: any = nil -- partida online atual
local resultadoFim: any = nil
local seq, tiqueServidor, ultimoEstado = 0, -1, os.clock()
local pendentes: { { s: number, c: Sim.Comando } } = {}
local parado, foraInfo = false, nil :: any
local wo: string? = nil
local cenaTempo = 0
local montagem = 0 -- cada montagem nova invalida a anterior

local function jogando(): boolean return (modo == "solo" or modo == "online") and not montando and not Telas.pausado() and not Telas.temFim() end
Controles.jogando = jogando

-- ---------- mapa ----------
local mapa: Mapa.Vivo? = nil
local mapaNivel, mapaVez = -1, 0
local function cenario(id: string, passo: (number) -> ()): boolean
	local nivel = Video.atual.cenario
	if mapa and mapa.id == id and mapaNivel == nivel then passo(1); return true end
	mapaVez += 1
	local vez = mapaVez
	local novo = Mapa.montar(id, nivel, passo, function() return vez == mapaVez end)
	if vez ~= mapaVez then if novo then novo.destruir() end; return false end
	if novo then
		if mapa then mapa.destruir() end
		mapa = novo; mapaNivel = nivel
		Arena.ajustar(novo.arquibancada, Video.atual.plateia == 1)
	end
	return true
end
Video.aoMudar = function()
	local v = Video.atual
	Mapa.sombras(v.sombras == 1); Mapa.brilho(v.brilho == 1)
	Efeitos.todas = v.particulas == 1
	if mapa then
		Arena.ajustar(mapa.arquibancada, v.plateia == 1)
		-- mais ou menos detalhes: remonta o mapa sem parar o jogo
		if mapaNivel ~= v.cenario and not montando then task.spawn(cenario, mapa.id, function() end) end
	end
end

-- ---------- garagem ----------
local palco: Folder? = nil
local vitrine: Aviao.Aviao? = nil
local vitrineVez, giroVitrine = 0, 0
local ALTO = 60
local function montarPalco()
	local f = Instance.new("Folder"); f.Name = "Palco"
	local function disco(r: number, y0: number, y1: number, c: Color3, m: Enum.Material?)
		local p = Mapa.peca(f, Vector3.new((y1 - y0) * K, r * 2 * K, r * 2 * K), CFrame.new(0, (y0 + y1) / 2 * K, 0) * CFrame.Angles(0, 0, math.pi / 2), c, m)
		p.Shape = Enum.PartType.Cylinder; p.Reflectance = if m then 0 else 0.08
		return p
	end
	local y = ALTO - 2.1
	disco(4.3, y - 1.15, y - 0.6, Color3.fromRGB(34, 43, 56)); disco(5.2, y - 0.6, y - 0.42, Color3.fromRGB(141, 153, 170)); disco(5.55, y - 0.42, y - 0.02, Color3.fromRGB(34, 43, 56))
	disco(5.45, y - 0.1, y + 0.04, Color3.fromRGB(34, 43, 56)); disco(4.95, y - 0.1, y + 0.06, Color3.fromRGB(255, 226, 160), Enum.Material.Neon); disco(4.75, y - 0.1, y + 0.08, Color3.fromRGB(58, 68, 84))
	-- marcas de pista: metade azul, metade laranja, como a quadra
	for i = 0, 47 do
		local a = (i + 0.5) / 48 * math.pi * 2
		if math.abs(math.sin(a)) > 0.1 then
			local p = Mapa.peca(f, Vector3.new(0.4, 0.04, 1.1), CFrame.new(math.cos(a) * 3.95 * K, (y + 0.09) * K, -math.sin(a) * 3.95 * K) * CFrame.Angles(0, a, 0), if math.sin(a) > 0 then U.AZUL else U.LARANJA, Enum.Material.Neon)
			p.CastShadow = false
		end
	end
	-- luz própria: o avião aparece bem até nos mapas de noite
	for _, l in { { Vector3.new(-8, 9, 10), 1.5 }, { Vector3.new(9, 6, 8), 0.9 } } do
		local p = Mapa.peca(f, Vector3.one, CFrame.new((l[1] :: Vector3) * K + Vector3.new(0, ALTO * K, 0)), Color3.new()); p.Transparency = 1; p.CastShadow = false
		local q = Instance.new("PointLight"); q.Range = 46; q.Brightness = l[2] :: number; q.Color = Color3.fromRGB(255, 246, 232); q.Parent = p
	end
	palco = f
end
function acoes.vitrine()
	vitrineVez += 1
	local vez = vitrineVez
	local novo = Aviao.novo({ team = 0, meu = false, pintura = if Telas.prova then table.clone(Telas.prova) else Loja.pintura(Telas.editando), vitrine = true, escala = 1.6 })
	novo.mostrar(false)
	task.spawn(function()
		while not novo.pronto do task.wait() end
		if vez ~= vitrineVez then novo.destruir(); return end
		if vitrine then vitrine.destruir() end
		vitrine = novo
	end)
end

-- ---------- lances ----------
local function lance(e: any)
	local x, y, z = e.x or 0, e.y or 0, e.z or 0
	local p = Vector3.new(x, y, z) * K
	local cor = if e.team == 1 then Color3.fromRGB(255, 150, 70) else Color3.fromRGB(90, 160, 255)
	if gravador and modo ~= "replay" then Gravacao.evento(gravador, e) end
	if e.e == "hit" then Som.tocar("hit"); Efeitos.faiscas(p, cor, 8); Arena.toque(p)
	elseif e.e == "smash" then Som.tocar("smash"); Efeitos.faiscas(p, Color3.new(1, 1, 1), 22); Arena.toque(p)
	elseif e.e == "point" then Som.tocar("point"); Efeitos.faiscas(p, cor, 60); Arena.toque(p); Arena.festejar()
	elseif e.e == "go" then Som.tocar("go") end
	if modo == "replay" then return end
	-- vibra só o controle de quem bateu; no ponto, o de todos
	for i, id in meus do
		local q = g.planes[id]
		if e.e == "point" then Controles.vibrar(i, 0.55, 0.26)
		elseif (e.e == "hit" or e.e == "smash") and q.team == e.team and (Vector3.new(q.x - x, q.y - y, q.z - z)).Magnitude < 6 then Controles.vibrar(i, if e.e == "smash" then 0.9 else 0.4, if e.e == "smash" then 0.19 else 0.09) end
	end
end

-- ---------- montar uma partida na tela ----------
type Piloto = { nome: string, team: number, pintura: any, bot: boolean? }
local function preparar(novo: Sim.Jogo, ids: { number }, pilotos: { Piloto }, mapaId: string, titulo: string, pronto: () -> ())
	montagem += 1
	local vez = montagem
	montando = true
	g = novo; meus = ids; fimEm = nil; wo = nil
	table.clear(nomes); table.clear(lugares); table.clear(giros); table.clear(erros)
	for i, p in pilotos do nomes[i] = if p.nome ~= "" then p.nome else "Bot" end
	Telas.fecharFim(); Telas.pausa(false); Telas.abrir("")
	Hud.limpar(); Hud.fechar(titulo); Controles.limpar()
	Malhas.fatia = 0.022 -- com a cortina fechada dá para trabalhar mais por quadro
	for _, a in avioes do a.destruir() end
	table.clear(avioes)
	for i, p in pilotos do
		avioes[i] = Aviao.novo({
			team = p.team, meu = table.find(ids, i) ~= nil, pintura = if p.pintura then Regras.limparPintura(p.pintura) else table.clone(Regras.PADRAO),
			rastros = Video.atual.particulas == 1, luz = Video.atual.brilho == 1,
		})
		erros[i] = Vector3.zero
	end
	task.spawn(function()
		local feito = cenario(mapaId, function(k) if vez == montagem then Hud.progresso(k * 0.85) end end)
		local desde = os.clock()
		while feito and vez == montagem and os.clock() - desde < 25 do
			local n = 0
			for _, a in avioes do if a.pronto then n += 1 end end
			Hud.progresso(0.85 + 0.15 * n / math.max(1, #avioes))
			if n == #avioes then break end
			task.wait()
		end
		if vez ~= montagem then return end
		Malhas.fatia = 0.006
		montando = false
		Hud.abrir()
		local p = g.planes[ids[1] or 1]
		Controles.dois = #ids > 1; Controles.piloto(if ids[1] then p else nil); Controles.recentrar()
		Camera.reposicionar(Vector3.new(p.x, p.y, p.z), p.team, p.yaw)
		bolaErro = Vector3.zero
		Video.zerar()
		pronto()
	end)
end
local function pilotosDe(j: Sim.Jogo, pinturas: { [number]: any }): { Piloto }
	local l: { Piloto } = {}
	for i, p in j.planes do l[i] = { nome = p.name or "Bot", team = p.team, pintura = pinturas[i], bot = p.human == nil } end
	return l
end

-- volta ao menu, largando o que estiver acontecendo
local function largar(tela: string)
	montagem += 1; montando = false
	Hud.abrir()
	if modo == "solo" then pedir("solo", false) end
	modo = "menu"; meus = {}; ficha = nil; tocador = nil; foraInfo = nil; resultadoFim = nil
	for _, a in avioes do a.destruir() end
	table.clear(avioes)
	Controles.dois = false; Controles.piloto(nil); Controles.limpar()
	Telas.barraReplay(nil); Telas.fecharFim(); Telas.pausa(false)
	Som.motor(nil)
	Malhas.fatia = 0.008
	Telas.abrir(tela)
end

-- ---------- solo e dois no mesmo aparelho ----------
function acoes.solo(dois: boolean)
	doisJogando = dois
	local o = Regras.limparOpcoes(Loja.v.solo)
	local j = Sim.makeGame({ size = o.size, target = o.target, diff = math.max(0, o.diff), touchRule = o.touchRule })
	local eu = j.planes[1]
	eu.human = "p1"; eu.name = Players.LocalPlayer.DisplayName
	local humanos = { eu }
	local pint: { [Sim.Aviao]: any } = { [eu] = Loja.pintura(1) }
	if dois then -- mesmo time se houver vaga; senão, um contra o outro
		local q = j.planes[if Loja.v.solo.vs == "coop" and o.size > 1 then 2 else o.size + 1]
		q.human = "p2"; q.name = "Jogador 2"; pint[q] = Loja.pintura(2); table.insert(humanos, q)
	end
	if o.diff < 0 then Sim.removeBots(j) end
	local ids, pinturas = {}, {}
	for _, p in humanos do table.insert(ids, p.id); pinturas[p.id] = pint[p]; p.ex = Itens.eixos(pint[p].plane) end
	local id = Regras.sortearMapa(o.map)
	local pil = pilotosDe(j, pinturas)
	modo = "solo"; ficha = nil; pedir("solo", true)
	gravador = Gravacao.novo(id, pil :: any)
	preparar(j, ids, pil, id, Regras.NOMES_MAPAS[id], function() end)
end

-- ---------- online ----------
local function entrarOnline(f: any)
	tocador = nil; Telas.barraReplay(nil)
	ficha = f
	modo = "online"
	Telas.fila(nil); Telas.volta(nil)
	local j = Sim.makeGame({ size = f.size, target = f.target, touchRule = f.touchRule })
	-- a lista de aviões vem do servidor: pode ter menos que o time cheio quando não há bots
	while #j.planes > #f.pilotos do table.remove(j.planes) end
	for i, p in j.planes do
		local q = f.pilotos[i]
		p.id = i; p.team = q.team; p.name = q.nome; p.human = if q.bot then nil else i
		p.ex = Itens.eixos(Regras.limparPintura(q.pintura).plane)
	end
	seq = 0; tiqueServidor = -1; table.clear(pendentes); parado = true; foraInfo = nil; resultadoFim = nil; ultimoEstado = os.clock()
	gravador = Gravacao.novo(f.mapa, f.pilotos)
	preparar(j, { f.eu }, f.pilotos, f.mapa, Regras.NOMES_MAPAS[f.mapa], function() ultimoEstado = os.clock(); pedir("pronto", f.id) end)
end
canais.Estado.OnClientEvent:Connect(function(b: buffer)
	if modo ~= "online" or not ficha then return end
	local t = Estado.topo(b)
	if t.partida ~= ficha.id or t.tique < tiqueServidor then return end
	tiqueServidor = t.tique; ultimoEstado = os.clock(); parado = t.parado
	local antes: { Vector3 } = {}
	for i, p in g.planes do antes[i] = Vector3.new(p.x, p.y, p.z) end
	local ba = Vector3.new(g.ball.x, g.ball.y, g.ball.z)
	Estado.ler(b, g)
	while pendentes[1] and pendentes[1].s <= t.visto do table.remove(pendentes, 1) end
	if parado then table.clear(pendentes) end
	for _, x in pendentes do Sim.prever(g, PASSO, ficha.eu, x.c) end
	table.clear(g.events)
	for i, p in g.planes do
		local e = (erros[i] or Vector3.zero) + antes[i] - Vector3.new(p.x, p.y, p.z)
		erros[i] = if e.Magnitude > 10 then Vector3.zero else e
	end
	local e = bolaErro + ba - Vector3.new(g.ball.x, g.ball.y, g.ball.z)
	bolaErro = if e.Magnitude > 10 then Vector3.zero else e
end)
local avisos: { [string]: (any) -> () } = {
	prefs = function(x)
		if x.v then
			Loja.carregar(x.v)
			Som.volumes(); Video.iniciar()
			if Telas.atual ~= "" then acoes.vitrine(); Telas.abrir(Telas.atual) end
		end
		Loja.ligar(function(v) pedir("prefs", v) end)
	end,
	pontos = function(p) Telas.dados.pontos = p; Telas.perfil() end,
	fila = function(x)
		if x and modo == "online" and Telas.temFim() then largar("home") end -- o líder da party já procura outra
		if x and modo == "menu" then
			Telas.fila(x)
		elseif not x then Telas.fila(nil) end
	end,
	sala = function(s)
		if s and not Telas.naSala() and (modo == "replay" or (modo == "online" and Telas.temFim())) then largar("home") end
		Telas.sala(s)
	end,
	partida = entrarOnline,
	lances = function(x) if modo == "online" and ficha and x.partida == ficha.id and not montando then for _, e in x.l do lance(e) end end end,
	fim = function(x)
		if x.pontos then Telas.dados.pontos = x.pontos end
		if ficha and x.partida == ficha.id then resultadoFim = x; if Telas.temFim() then Telas.pontosFim(x) end else Telas.perfil() end
	end,
	gente = function(x)
		if not ficha or x.partida ~= ficha.id then return end
		if x.texto then Hud.aviso(x.texto) end
		foraInfo = if x.fora then { nome = x.fora.nome, ate = os.clock() + x.fora.resta } else nil
	end,
	wo = function(x) if ficha and x.partida == ficha.id then wo = x.texto; Hud.aviso(x.texto) end end,
	volta = function(x) if modo == "menu" then Telas.volta(x) end end,
	itens = function(x)
		Loja.itens = x.i or {}; Loja.dono = x.dono == true
		if x.novo then
			local v = Itens.vendas[x.novo]
			Som.tocar("vitoria"); Hud.aviso(if v then `Comprado! {v.nome}` else "Comprado!")
			Telas.comprou(x.novo)
		elseif Telas.atual ~= "" then acoes.vitrine(); if Telas.atual == "custom" then Telas.abrir("custom") end end
	end,
	party = function(p) Telas.party(p) end,
	convite = function(x) Som.tocar("go"); if modo ~= "menu" then Hud.aviso(x.nome .. " chamou você para a party. O convite está no menu.") end; Telas.convite(x.nome, x.cod) end,
	menu = function() if modo ~= "menu" then largar("home") end; Telas.sala(nil); if Telas.atual == "lobby" or Telas.atual == "online" then Telas.abrir("home") end end,
	erro = function(s) Telas.erro(s); Hud.aviso(s) end,
	aviso = function(s) Hud.aviso(s) end,
}
local guardados: { { any } }? = {} -- recados que chegaram antes de a tela existir
local function receber(tipo: string, x: any)
	if guardados then table.insert(guardados, { tipo, x }); return end
	local f = avisos[tipo]
	if f then f(x) end
end
canais.Avisar.OnClientEvent:Connect(receber)

function acoes.comprar(chave: string) pedir("comprar", chave) end
-- ---------- party ----------
function acoes.party_entrar(c: string) if #c == 6 then pedir("party_entrar", c) else Telas.erro("O código da party tem 6 letras.") end end
function acoes.party_sair() pedir("party_sair") end
function acoes.party_convidar(id: number) pedir("party_convidar", id) end
function acoes.party_expulsar(id: number) pedir("party_expulsar", id) end
function acoes.party_lider(id: number) pedir("party_lider", id) end
-- quem dá para chamar: gente deste servidor e amigos com o jogo aberto em outro
function acoes.party_lista()
	local eu = Players.LocalPlayer
	local l, ja = {}, { [eu.UserId] = true }
	for _, p in Players:GetPlayers() do if not ja[p.UserId] then ja[p.UserId] = true; table.insert(l, { id = p.UserId, nome = p.DisplayName, perto = true }) end end
	Telas.dados.gente = l
	task.spawn(function()
		local ok, on = pcall(function() return eu:GetFriendsOnlineAsync(100) end)
		if not ok or type(on) ~= "table" then return end
		local mais = false
		for _, a: any in on do
			if a.PlaceId == game.PlaceId and not ja[a.VisitorId] then ja[a.VisitorId] = true; mais = true; table.insert(l, { id = a.VisitorId, nome = a.DisplayName or a.UserName, perto = false }) end
		end
		if mais and Telas.dados.gente == l and Telas.atual == "party" then Telas.abrir("party") end
	end)
end
-- janela de convite do próprio Roblox: chega como notificação para o amigo, já com o código da party
function acoes.party_amigos()
	task.spawn(function()
		if not Telas.naParty() then pedir("party_criar"); local t = os.clock(); while not Telas.naParty() and os.clock() - t < 5 do task.wait(0.1) end end
		local p = Telas.naParty()
		if not p then return end
		local ok = pcall(function()
			if not SocialService:CanSendGameInviteAsync(Players.LocalPlayer) then error("sem convite") end
			local o = Instance.new("ExperienceInviteOptions")
			o.LaunchData = "party:" .. p.cod
			SocialService:PromptGameInvite(Players.LocalPlayer, o)
		end)
		if not ok then Hud.aviso("O Roblox não deixou convidar por aqui. Passe o código da party ao seu amigo: " .. p.cod) end
	end)
end
function acoes.fila(n: number) Telas.fila({ size = n, n = 1, falta = 0 }); pedir("fila", n) end
function acoes.cancelar() Telas.fila(nil); pedir("cancelar") end
function acoes.sala_criar() pedir("sala_criar", Loja.v.solo) end
function acoes.sala_entrar(c: string) if #c == 5 then pedir("sala_entrar", c) else Telas.erro("O código tem 5 letras.") end end
function acoes.sala_time() pedir("sala_time") end
function acoes.sala_comecar() pedir("sala_comecar") end
function acoes.sala_sair() pedir("sair"); Telas.sala(nil); Telas.abrir("online") end
function acoes.voltar() pedir("voltar") end
function acoes.desistir() pedir("desistir") end
function acoes.continuar() Controles.limpar() end
function acoes.sair()
	if modo == "online" then pedir("sair"); Telas.sala(nil) end
	largar("home")
end
function acoes.sair_fim()
	if modo == "online" and ficha and not ficha.mm and Telas.naSala() then largar("lobby"); return end
	acoes.sair()
end
function acoes.denovo()
	if modo == "solo" then acoes.solo(doisJogando); return end
	if not ficha then return end
	if ficha.mm then
		local n = ficha.fila
		pedir("sair"); largar("play")
		task.delay(0.2, function() if not Telas.ocupado() then acoes.fila(n) end end)
	else pedir("sala_comecar") end
end

-- ---------- replay ----------
local ultimo: Gravacao.Replay? = nil -- última partida gravada
local codigoDe: { [any]: string } = {}
Telas.temReplay = function() return ultimo ~= nil and ultimo.n > 20 end
local function guardarUltimo() if gravador and gravador.r.n > 20 then ultimo = Gravacao.aparar(gravador.r) end end
local function assistir(r: Gravacao.Replay)
	if modo == "online" then
		-- sai da partida sem sair da sala
		if ficha and ficha.mm then pedir("sair") end
	end
	largar("")
	modo = "replay"
	local j = Sim.makeGame({ size = 3, target = 99, touchRule = false })
	while #j.planes > #r.pilotos do table.remove(j.planes) end
	for i, p in j.planes do p.id = i; p.team = r.pilotos[i].team; p.name = r.pilotos[i].nome end
	Gravacao.mostrar(r, 0, j)
	local t: Telas.Tocador = { r = r, t = 0, tocando = true, vel = 1, vista = 0 }
	ultimoLance = -1
	preparar(j, {}, r.pilotos, r.mapa, "Replay", function() tocador = t; Telas.barraReplay(t) end)
end
function acoes.ver() if not ultimo then guardarUltimo() end; if ultimo then assistir(ultimo) end end
function acoes.sair_replay() local s = Telas.naSala(); largar(if s then "lobby" else "home") end
function acoes.tocar()
	local t = tocador
	if not t then return end
	if not t.tocando and t.t >= (t.r.n - 1) / Gravacao.RITMO then t.t = 0; ultimoLance = -1 end
	t.tocando = not t.tocando
end
function acoes.vista() local t = tocador; if t and t.vista > 0 then local p = g.planes[t.vista]; Camera.reposicionar(Vector3.new(p.x, p.y, p.z), p.team, p.yaw) end end
local guardando = false
function acoes.guardar()
	if guardando then return end
	if modo == "solo" or modo == "online" then guardarUltimo() end
	local r = if tocador then tocador.r else ultimo
	if not r then Hud.aviso("Ainda não há replay para guardar."); return end
	if codigoDe[r] then Hud.aviso("Código do replay: " .. codigoDe[r]); return end
	guardando = true
	Hud.aviso("Guardando…")
	task.spawn(function()
		local ok, cod, motivo = pcall(function() return canais.Buscar:InvokeServer("guardar", r) end)
		guardando = false
		if ok and cod then local t = "Código do replay: " .. cod .. (if motivo then ` ({motivo})` else ""); codigoDe[r] = cod; Hud.aviso(t); Telas.erro(t)
		else Hud.aviso(if ok and motivo then motivo else "Não deu para guardar agora.") end
	end)
end
function acoes.abrir_replay(c: string)
	if #c ~= 7 then Telas.erro("O código do replay tem 7 letras."); return end
	task.spawn(function()
		local ok, d, motivo = pcall(function() return canais.Buscar:InvokeServer("replay", c) end)
		local r = if ok then Gravacao.conferir(d) else nil
		if modo ~= "menu" then return end
		if r then assistir(r) else Telas.erro(if ok and motivo then motivo else "Não achei replay com esse código.") end
	end)
end

-- ---------- teclas do jogo e dos menus ----------
local engole = 0
local soltos: { [string]: number } = {}
Telas.engolir = function() engole = os.clock() + 0.25 end
local function trocarCamera(i: number)
	if i ~= 1 or #meus ~= 1 then return end
	Loja.v.cam = not Loja.v.cam; Loja.mudou()
end
Controles.trocarCamera = function(i) if jogando() then trocarCamera(i) end end
local function pausar()
	if (modo ~= "solo" and modo ~= "online") or montando or Telas.temFim() then return end
	if Telas.dePausa then Telas.voltar() elseif Telas.pausado() then Telas.pausa(false); Controles.limpar() else Telas.pausa(true); Controles.limpar() end
end
Hud.pausar = pausar
local DIR = {
	Up = { 0, -1 }, Down = { 0, 1 }, Left = { -1, 0 }, Right = { 1, 0 }, DPadUp = { 0, -1 }, DPadDown = { 0, 1 }, DPadLeft = { -1, 0 }, DPadRight = { 1, 0 },
} :: { [string]: { number } }
local function menu(t: string)
	if modo == "replay" and tocador then
		if t == "Space" or t == "ButtonA" then acoes.tocar(); return end
		if t == "ButtonB" or t == "Backspace" then acoes.sair_replay(); return end
		if t == "Left" or t == "Right" or t == "DPadLeft" or t == "DPadRight" then
			tocador.t = math.clamp(tocador.t + (if t == "Left" or t == "DPadLeft" then -3 else 3), 0, (tocador.r.n - 1) / Gravacao.RITMO)
			ultimoLance = math.floor(tocador.t * Gravacao.RITMO); return
		end
		if t == "ButtonL1" then Telas.trocarVista(-1) elseif t == "ButtonR1" then Telas.trocarVista(1) end
		return
	end
	local d = DIR[t]
	local c = U.topo()
	if d then
		if d[1] ~= 0 and Telas.atual == "tutorial" and c and c.abas then c.abas(d[1]); return end
		U.andar(d[1], d[2])
	elseif t == "Return" or t == "KeypadEnter" or t == "ButtonA" then U.escolher()
	elseif t == "Backspace" or t == "ButtonB" then
		if Telas.temFim() then acoes.sair_fim() elseif Telas.pausado() and not Telas.dePausa then pausar() elseif Telas.naFila() and Telas.atual == "home" then acoes.cancelar() else Telas.voltar() end
	elseif (t == "ButtonL1" or t == "ButtonR1") and c and c.abas then c.abas(if t == "ButtonL1" then -1 else 1) end
end
Controles.aoTecla = function(t)
	if os.clock() < engole then return end
	if Telas.capturandoPad() then Telas.engolir(); if t == "Backspace" or string.sub(t, 1, 6) == "Button" then Telas.botaoPad(t) end; return end
	local usada = false
	for _, l in { Loja.v.binds, { Loja.v.padbinds } } :: { any } do for _, b in l do for _, k in b do if k == t then usada = true end end end end
	if (t == "P" or t == "ButtonR3") and not (usada and jogando()) then pausar(); return end
	if t == "M" and not (usada and jogando()) then Loja.v.mudo = not Loja.v.mudo; Som.volumes(); Loja.mudou(); Hud.aviso(if Loja.v.mudo then "Som desligado" else "Som ligado"); return end
	if jogando() then
		if t == Loja.v.binds[1].cam or (Controles.modoMouse() and t == "MouseButton3") then trocarCamera(1) end
		return
	end
	if string.sub(t, 1, 5) == "Mouse" then return end
	menu(t)
	soltos[t] = os.clock() + 0.38
end
-- direção segurada repete, no teclado, no direcional e na alavanca
local alavanca, repeteEm = "", 0
local function repetir()
	if jogando() or Controles.captura or os.clock() < engole then return end
	for t, quando in soltos do
		if not Controles.mantidas[t] then soltos[t] = nil
		elseif DIR[t] and os.clock() > quando then soltos[t] = os.clock() + 0.13; menu(t) end
	end
	local p = Controles.padDe(1)
	if not p then return end
	local _, a = Controles.lerPad(p)
	local d = if a.Y > 0.6 then "DPadUp" elseif a.Y < -0.6 then "DPadDown" elseif a.X < -0.6 then "DPadLeft" elseif a.X > 0.6 then "DPadRight" else ""
	if d ~= alavanca then
		alavanca = d
		if d ~= "" and not Controles.mantidas[d] then menu(d); end
		repeteEm = os.clock() + 0.38
	elseif d ~= "" and os.clock() > repeteEm and not Controles.mantidas[d] then repeteEm = os.clock() + 0.13; menu(d) end
end
Controles.aoTrocar = function() if Telas.atual ~= "" and not Controles.captura and Controles.usando ~= "teclado" then U.porTeclas = Controles.usando == "controle"; Telas.abrir(Telas.atual) end end
-- Esc e Start sempre abrem o menu do Roblox, e nenhum jogo pode mudar isso. A partida só congela por baixo e volta sozinha quando
-- ele fecha; o menu do jogo fica na tecla P ou no clique da alavanca direita
local robloxDesde, avisouMenu = 0, false
local function fecharRoblox()
	if not Telas.robloxAberto then return end
	Telas.robloxAberto = false; Controles.limpar()
	if not avisouMenu and jogando() then avisouMenu = true; Hud.aviso(if Controles.usando == "controle" then "Menu do jogo: aperte a alavanca direita" else "Menu do jogo: tecla P") end
end
GuiService.MenuOpened:Connect(function() Controles.limpar(); if jogando() then Telas.robloxAberto = true; robloxDesde = os.clock() end end)
GuiService.MenuClosed:Connect(fecharRoblox)
UserInputService.WindowFocusReleased:Connect(function() if modo == "solo" and jogando() then Telas.pausa(true) end end)
UserInputService.GamepadDisconnected:Connect(function()
	Hud.aviso("Controle desconectado")
	if jogando() and (Controles.usaPad[1] or Controles.usaPad[2]) then Controles.usaPad = { false, false }; Telas.pausa(true) end
end)
UserInputService.GamepadConnected:Connect(function() Hud.aviso("Controle conectado") end)
-- na garagem, arrastar gira o avião
UserInputService.InputChanged:Connect(function(i, processado)
	if modo ~= "menu" or Telas.atual ~= "custom" or processado then return end
	if i.UserInputType == Enum.UserInputType.Touch or (i.UserInputType == Enum.UserInputType.MouseMovement and UserInputService:IsMouseButtonPressed(Enum.UserInputType.MouseButton1)) then giroVitrine += i.Delta.X * 0.01 end
end)

-- ---------- laço ----------
local sobra, envio = 0, 0
local desdeSegundo = 0
local previsto: Vector3? = nil
local function passoLocal()
	local ins: { [number]: Sim.Comando } = {}
	for i, id in meus do ins[id] = Controles.ler(i) end
	table.clear(Controles.apertadas)
	Sim.step(g, PASSO, ins)
	for _, e in g.events do lance(e) end
	table.clear(g.events)
end
local function passoOnline()
	local c = Estado.arredondar(if jogando() then Controles.ler(1) else {})
	table.clear(Controles.apertadas)
	if parado or g.state == "over" then return end
	seq += 1
	table.insert(pendentes, { s = seq, c = c })
	while #pendentes > 60 do table.remove(pendentes, 1) end
	Sim.prever(g, PASSO, ficha.eu, c)
	table.clear(g.events)
	envio += 1
	if envio % 2 == 0 then
		local l = {}
		for i = math.max(1, #pendentes - 5), #pendentes do table.insert(l, pendentes[i].c) end
		canais.Comando:FireServer(Estado.escreverComandos(ficha.id, seq, l))
	end
end
local function mostrarFim()
	guardarUltimo()
	Controles.limpar()
	local e: any = { g = g, meus = meus, nomes = nomes, tipo = if modo == "solo" then "solo" elseif ficha.mm then "fila" else "sala", mm = modo == "online" and ficha.mm, wo = wo }
	local s = Telas.naSala()
	e.dono = s ~= nil and s.dono
	if resultadoFim then e.pontos = resultadoFim.pontos; e.delta = resultadoFim.delta end
	Telas.fim(e)
end
-- a física trata o avião como uma forma compacta; o desenho tem asas. Perto de parede, chão, teto e rede o desenho chega
-- um pouco para dentro, para nenhuma asa atravessar. Só muda o que se vê, nunca a física
local function caber(p: Vector3, giro: CFrame, m: Vector3): Vector3
	local a, b, c = giro.RightVector * m.X, giro.UpVector * m.Y, giro.LookVector * m.Z
	local function vai(x: number, y: number, z: number): number return (math.abs(x) ^ 1.4 + math.abs(y) ^ 1.4 + math.abs(z) ^ 1.4) ^ (1 / 1.4) end
	local A = Sim.A
	local ex, ey, ez = vai(a.X, b.X, c.X), vai(a.Y, b.Y, c.Y), vai(a.Z, b.Z, c.Z)
	local x, y, z = math.clamp(p.X, ex - A.HW, A.HW - ex), math.clamp(p.Y, ey, A.H - ey), math.clamp(p.Z, ez - A.HL, A.HL - ez)
	local rede = math.clamp(A.NET + ey - y, 0, 1) -- some aos poucos quando o avião passa por cima da rede
	if rede > 0 and math.abs(z) < ez then z += ((if z >= 0 then ez else -ez) - z) * rede end
	return Vector3.new(x, y, z)
end
local function desenhar(dt: number, t: number)
	local garagem = modo == "menu"
	local ps, cfs = {} :: { BasePart }, {} :: { CFrame }
	-- entre um passo da física e outro, adianta um tiquinho: movimento liso em telas rápidas
	local a = if modo ~= "replay" and jogando() and not parado and g.state ~= "countdown" then sobra else 0
	local some = math.exp(-dt * 12)
	for i, p in g.planes do
		local av = avioes[i]
		if av then
			erros[i] = (erros[i] or Vector3.zero) * some
			local pos = Vector3.new(p.x + p.vx * a, p.y + p.vy * a, p.z + p.vz * a) + erros[i]
			local giro = CFrame.fromEulerAnglesYXZ(-p.pitch, p.yaw, p.roll)
			if modo == "online" then
				local antes = giros[i]
				if antes and i ~= ficha.eu then giro = antes:Lerp(giro, 1 - math.exp(-dt * 20)) end
				giros[i] = giro
			end
			lugares[i] = pos * K
			av.mover(CFrame.new(caber(pos, giro, av.meia * 1.05) * K) * giro, t, dt, p.boosting == true, p.roll, ps, cfs)
		end
	end
	if vitrine then
		vitrine.mostrar(garagem)
		if garagem then
			local aba = if Telas.atual == "custom" then Telas.aba else ""
			local y = giroVitrine + (if aba == "cockpit" then math.sin(t / 1.3) * 0.6 elseif aba == "turbo" or aba == "ring" then math.pi * 0.72 + math.sin(t / 1.5) * 0.3 elseif aba ~= "" then 0.6 + t / 2.6 else -0.62 + math.sin(t / 2.6) * 0.16)
			vitrine.mover(CFrame.new(0, (ALTO + math.sin(t / 1.1) * 0.09) * K, 0) * CFrame.Angles(0, y, 0), t, dt, aba == "turbo", 0, ps, cfs)
		end
	end
	if palco then palco.Parent = if garagem then workspace else nil end
	-- bola, sombra, linha e anel de queda
	local b = g.ball
	bolaErro *= some
	bolaVista = Vector3.new(b.x + b.vx * a, math.max(Sim.A.BR, b.y + b.vy * a), b.z + b.vz * a) + bolaErro
	bolaGiro = CFrame.Angles(b.vz * dt * 0.3, 0, -b.vx * dt * 0.3) * bolaGiro
	local bola, sombra, linha, anel = Arena.bola, Arena.sombra, Arena.linha, Arena.anel
	if bola and sombra and linha and anel then
		Arena.mostrar(not garagem)
		if not garagem then
			local alto = math.max(0.01, bolaVista.Y - Sim.A.BR)
			linha.Size = Vector3.new(0.1, alto * K, 0.1)
			local mostra = g.state == "play" or g.state == "countdown"
			if mostra then local l = Sim.predict(b, 5); local q = l[#l]; previsto = if q then Vector3.new(q.x, 0.12, q.z) else nil else previsto = nil end
			anel.LocalTransparencyModifier = if previsto then 0 else 1
			table.insert(ps, bola); table.insert(cfs, CFrame.new(bolaVista * K) * bolaGiro)
			table.insert(ps, sombra); table.insert(cfs, CFrame.new(bolaVista.X * K, 0.08, bolaVista.Z * K) * CFrame.Angles(0, 0, math.pi / 2))
			table.insert(ps, linha); table.insert(cfs, CFrame.new(bolaVista.X * K, alto / 2 * K, bolaVista.Z * K))
			if previsto then table.insert(ps, anel); table.insert(cfs, CFrame.new(previsto * K) * (if anel:GetAttribute("deitado") then CFrame.Angles(0, 0, math.pi / 2) else CFrame.identity)) end
		end
	end
	if #ps > 0 then workspace:BulkMoveTo(ps :: any, cfs, Enum.BulkMoveMode.FireCFrameChanged) end
	-- câmera
	if garagem then Camera.garagem(if Telas.atual == "custom" then Telas.aba else "", dt)
	elseif modo == "replay" then
		local v = if tocador then tocador.vista else 0
		local p = g.planes[v]
		if p then Camera.atras(Vector3.new(p.x, p.y, p.z), p.yaw, p.pitch, dt) else Camera.geral() end
	elseif #meus > 1 then
		local p, q = lugares[meus[1]], lugares[meus[2]]
		if p and q then Camera.dois(p / K, q / K, bolaVista, dt) end
	else
		local p = g.planes[meus[1]]
		local l = p and lugares[meus[1]]
		if p and l then
			if Loja.v.cam then Camera.naBola(l / K, p.team, bolaVista, dt) else Camera.atras(l / K, p.yaw, p.pitch, dt) end
		end
	end
	Arena.animar(dt, t, bolaVista * K, Video.atual.brilho == 0 or garagem)
	if mapa then mapa.animar(t) end
end
local estadoAntes = ""
local function quadro(dtReal: number)
	local dt = math.min(0.05, dtReal)
	cenaTempo += dt
	local prende = jogando() and g.state ~= "over" and Controles.usando ~= "toque"
	-- durante a partida o cursor fica preso e escondido, para não clicar fora do jogo sem querer
	local quer = if prende then Enum.MouseBehavior.LockCenter else Enum.MouseBehavior.Default
	if UserInputService.MouseBehavior ~= quer then UserInputService.MouseBehavior = quer end
	if UserInputService.MouseIconEnabled == prende then UserInputService.MouseIconEnabled = not prende end
	if prende then Controles.mouse(UserInputService:GetMouseDelta()) end
	repetir()
	sobra = math.min(sobra + dtReal, 0.25)
	if (modo == "solo" or modo == "online") and not montando then
		while sobra >= PASSO do
			sobra -= PASSO
			if modo == "online" then passoOnline() elseif not Telas.pausado() then passoLocal() end
		end
		if gravador and not (modo == "solo" and Telas.pausado()) and not (modo == "online" and parado) then Gravacao.passo(gravador, g, dt) end
		if g.state == "countdown" and estadoAntes ~= "countdown" then Controles.recentrar() end
		if g.state == "over" then
			fimEm = fimEm or os.clock() + 0.9
			if os.clock() > (fimEm :: number) and not Telas.temFim() then mostrarFim() end
		end
		estadoAntes = g.state
	else sobra = 0 end
	local t = tocador
	if modo == "replay" and t then
		local fim = (t.r.n - 1) / Gravacao.RITMO
		if t.tocando then t.t = math.min(fim, t.t + dt * t.vel) end
		local i = Gravacao.mostrar(t.r, t.t * Gravacao.RITMO, g)
		if t.tocando and i > ultimoLance and i - ultimoLance < 12 then
			for _, e in t.r.eventos do if e[1] > ultimoLance and e[1] <= i then lance({ e = Gravacao.EVENTOS[e[2]], x = e[3], y = e[4], z = e[5], team = e[6] }) end end
		end
		ultimoLance = i
		if t.t >= fim then t.tocando = false end
		Telas.andarBarra()
	end
	desenhar(dt, cenaTempo)
	-- som do motor
	local eu = g.planes[meus[1] or 0]
	Som.motor(if eu and jogando() and g.state ~= "over" then math.sqrt(eu.vx * eu.vx + eu.vy * eu.vy + eu.vz * eu.vz) else nil)
	-- queda de alguém ou do servidor
	local queda: any = nil
	if modo == "online" and not montando and g.state ~= "over" and not Telas.temFim() then
		if foraInfo then
			local r = math.max(0, math.ceil(foraInfo.ate - os.clock()))
			queda = { titulo = foraInfo.nome .. " caiu", info = "A partida espera a volta. Se o tempo acabar, a vitória é sua.", tempo = `{r // 60}:{string.format("%02d", r % 60)}` }
		elseif os.clock() - ultimoEstado > 3 then queda = { titulo = "Sem resposta", info = "Tentando falar com o servidor…", tempo = "" }
		elseif parado and tiqueServidor <= 0 then queda = { titulo = "Quase lá", info = "Esperando os outros jogadores entrarem.", tempo = "" } end
	end
	Hud.quadro({ g = g, meus = meus, replay = modo == "replay", mapa = if mapa then Regras.NOMES_MAPAS[mapa.id] else "", camera = { Loja.v.cam }, menu = modo == "menu" or Telas.temFim() or Telas.pausado() or montando, lugares = lugares, queda = queda, nomes = nomes })
	if jogando() then Video.medir(dtReal) end
	-- se o aviso de fechar não chegar, confere direto
	if Telas.robloxAberto and os.clock() - robloxDesde > 1 and not GuiService.MenuIsOpen then fecharRoblox() end
	desdeSegundo += dt
	if desdeSegundo > 0.5 then desdeSegundo = 0; Telas.segundo() end
end

-- ---------- começo ----------
local function semPadrao()
	for _, x in { Enum.CoreGuiType.PlayerList, Enum.CoreGuiType.Backpack, Enum.CoreGuiType.Health, Enum.CoreGuiType.EmotesMenu, Enum.CoreGuiType.Chat } do
		pcall(function() StarterGui:SetCoreGuiEnabled(x, false) end)
	end
	pcall(function() GuiService.AutoSelectGuiEnabled = false; GuiService.GuiNavigationEnabled = false end)
	pcall(function() GuiService.TouchControlsEnabled = false end)
end
local function comecar()
	semPadrao()
	U.iniciar(); Hud.montar()
	U.som = Som.tocar
	local anda, fecha = Hud.abertura()
	workspace.CurrentCamera.CameraType = Enum.CameraType.Scriptable
	pcall(function() game:GetService("ReplicatedFirst"):RemoveDefaultLoadingScreen() end)
	Malhas.fatia = 0.025
	anda(0.02, "Baixando o menu")
	local telas = Malhas.baixar("telas", function(k) anda(0.1 * k) end)
	if telas then
		U.formas(Malhas.imagem)
		U.nomesIcones = telas.h.icones
		U.icones = Malhas.imagemDe(telas, "icones")
		Telas.dados.folha = function(n: string): any return Malhas.imagemDe(telas, n) end
		Telas.dados.emblemas = Malhas.imagemDe(telas, "emblemas")
		Telas.dados.aulas = telas.h.aulas
		Telas.dados.aula = function(i: number): any return Malhas.imagemDe(telas, "aula" .. i) end
	end
	anda(0.12, "Montando os aviões")
	Aviao.preparar(function(k) anda(0.12 + k * 0.28) end)
	anda(0.4, "Montando a arena")
	Arena.montar(function(k) anda(0.4 + k * 0.28) end)
	anda(0.68, "Montando o mapa")
	Video.iniciar()
	montarPalco()
	acoes.vitrine()
	cenario(Regras.sortearMapa(Loja.v.solo.map), function(k) anda(0.68 + k * 0.32) end)
	Controles.iniciar()
	Hud.montar() -- agora com as placas inclinadas
	table.insert(U.aoMudar, function() Hud.montar(); Telas.refazer() end)
	Telas.abrir("home")
	RunService:BindToRenderStep("AeroVolei", Enum.RenderPriority.Camera.Value, quadro)
	fecha()
	Malhas.fatia = 0.008
	Som.iniciar()
	local l = guardados :: { { any } }
	guardados = nil
	for _, x in l do receber(x[1], x[2]) end
	if Malhas.falhou then Hud.aviso("Versão simples: ligue Permitir malha / Imagem de APIs nas configurações do jogo.") end
end
xpcall(comecar, function(e) warn("[AeroVolei]", debug.traceback(tostring(e))) end)
