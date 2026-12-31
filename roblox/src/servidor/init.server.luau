--!strict
-- Servidor do Aero Vôlei: comanda as partidas online, a fila, as salas, os pontos e os replays.
-- Cada servidor cuida de várias partidas ao mesmo tempo; ninguém tem corpo no mundo, só a câmera do próprio aparelho.
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local HttpService = game:GetService("HttpService")
local TeleportService = game:GetService("TeleportService")
local Comum = game:GetService("ReplicatedStorage").Comum
local Regras = require(Comum.Regras)
local Estado = require(Comum.Estado)
local Gravacao = require(Comum.Gravacao)
local Partida = require(Comum.Partida)
local Fila = require(Comum.Fila)
local Rede = require(Comum.Rede)
local Nuvem = require(script.Nuvem)
local Pacotes = require(script.Pacotes)

Players.CharacterAutoLoads = false
Rede.criar()
local canais = Rede.pegar()

type Sala = { cod: string, dono: any, gente: { any }, times: { [number]: number }, op: Regras.Opcoes, partida: Partida.Partida? }
type Pessoa = {
	player: Player, id: number, nome: string, pontos: Nuvem.Pontos?, prefs: any, prefsLidas: boolean, sujas: boolean,
	fila: number?, indo: number?, sala: Sala?, partida: Partida.Partida?, volta: Nuvem.Volta?,
	gasto: { [string]: { t: number, n: number } }, guardou: number,
}
local pessoas: { [Player]: Pessoa } = {}
local partidas: { [number]: Partida.Partida } = {}
local salas: { [string]: Sala } = {}
local nomesVistos: { [string]: boolean } = { [""] = true }
local ultimaPartida = 0
local relogio = os.clock

local function avisar(s: Pessoa, tipo: string, dados: any?) canais.Avisar:FireClient(s.player, tipo, dados) end
local function porId(id: number): Pessoa?
	local p = Players:GetPlayerByUserId(id)
	return if p then pessoas[p] else nil
end
-- limite de pedidos por segundo de cada jogador
local function pode(s: Pessoa, que: string, porSegundo: number): boolean
	local g = s.gasto[que]
	local agora = relogio()
	if not g then g = { t = agora, n = 0 }; s.gasto[que] = g end
	g.n = math.max(0, g.n - (agora - g.t) * porSegundo); g.t = agora
	if g.n > porSegundo * 2 then return false end
	g.n += 1
	return true
end
local function pintura(s: Pessoa): any
	return Regras.limparPintura(if type(s.prefs) == "table" and type(s.prefs.skins) == "table" then s.prefs.skins[1] else nil)
end
local function mandarPontos(s: Pessoa) if s.pontos then avisar(s, "pontos", s.pontos) end end

-- ---------- partidas ----------
local function placarDe(p: Partida.Partida): { number } return { p.g.score[1], p.g.score[2] } end
local function entrarNaPartida(s: Pessoa, p: Partida.Partida)
	s.partida = p; s.fila = nil; s.indo = nil; s.volta = nil
	avisar(s, "partida", p:ficha(s.id))
end
local function resultado(p: () -> Partida.Partida?, id: number, venceu: boolean)
	task.spawn(function()
		local novo, delta = Nuvem.resultado(id, venceu)
		Nuvem.apagarVolta(id)
		local s = porId(id)
		if not s then return end
		if novo then s.pontos = novo end
		local q = p()
		avisar(s, "fim", { partida = if q then q.id else 0, delta = delta, pontos = s.pontos, venceu = venceu })
	end)
end
local function criarPartida(gente: { { s: Pessoa, team: number } }, mapa: string, size: number, target: number, diff: number, bots: boolean, regra: boolean, mm: boolean): Partida.Partida
	ultimaPartida += 1
	local id = ultimaPartida
	local humanos = {}
	for _, x in gente do table.insert(humanos, { userId = x.s.id, nome = x.s.nome, pintura = pintura(x.s), team = x.team }) end
	local p: Partida.Partida
	p = Partida.nova({
		id = id, mapa = mapa, size = size, target = target, diff = diff, bots = bots, touchRule = regra, mm = mm, humanos = humanos, agora = relogio(),
		resultado = function(uid, venceu) resultado(function() return p end, uid, venceu) end,
		aviso = function(texto)
			for _, v in p.vagas do
				local s = if v.online then porId(v.userId) else nil
				if s then
					local fora = nil
					if mm and size == 1 then for _, o in p.vagas do if o.fora and not o.saiu then fora = { nome = o.nome, resta = Regras.prazo(1) - (relogio() - o.fora) } end end end
					avisar(s, "gente", { partida = id, texto = texto, fora = fora })
				end
			end
		end,
	})
	partidas[id] = p
	for _, x in gente do entrarNaPartida(x.s, p) end
	return p
end
local function soltarPartida(p: Partida.Partida)
	partidas[p.id] = nil
	for _, v in p.vagas do
		local s = porId(v.userId)
		if s and s.partida == p then s.partida = nil end
	end
	for _, sala in salas do if sala.partida == p then sala.partida = nil end end
end
local quadro, sobra = 0, 0
RunService.Heartbeat:Connect(function(dt)
	sobra = math.min(sobra + dt, 0.2)
	while sobra >= Regras.PASSO do
		sobra -= Regras.PASSO
		quadro += 1
		local agora = relogio()
		for id, p in partidas do
			p:passo(agora)
			local lances = p.g.events
			local temLance = #lances > 0
			if temLance or quadro % 2 == 0 then
				local b = if quadro % 2 == 0 or p.acabou then Estado.escrever(p.g, id, p.tique, 0, p:parado()) else nil
				for _, v in p.vagas do
					local s = if v.online then porId(v.userId) else nil
					if s then
						if temLance then canais.Avisar:FireClient(s.player, "lances", { partida = id, l = lances }) end
						if b and v.pronto then
							local meu = buffer.create(buffer.len(b))
							buffer.copy(meu, 0, b)
							buffer.writeu32(meu, 8, v.visto)
							canais.Estado:FireClient(s.player, meu)
						end
					end
				end
			end
			if temLance then p.g.events = {} end
			if p.acabou and p.wo then
				local texto = p.wo; p.wo = nil
				for _, v in p.vagas do local s = if v.online then porId(v.userId) else nil; if s then avisar(s, "wo", { partida = id, texto = texto }) end end
			end
			if (p.acabou and agora - p.acabou > 4) or not p:viva() then soltarPartida(p) end
		end
	end
end)

-- ---------- fila ----------
local comecaEm: { [number]: number } = {}
local anuncia: { [number]: boolean } = {}
local function sairDaFila(s: Pessoa)
	if s.fila then s.fila = nil; s.indo = nil; avisar(s, "fila", nil) end
end
local function esperando(size: number): { Pessoa }
	local l = {}
	for _, s in pessoas do if s.fila == size and not s.indo then table.insert(l, s) end end
	return l
end
task.spawn(function()
	local volta = 0
	while true do
		task.wait(0.5)
		volta += 1
		local agora = relogio()
		for _, s in pessoas do if s.indo and agora - s.indo > 20 then s.indo = nil end end -- a troca de servidor não aconteceu: espera aqui mesmo
		for size = 1, 3 do
			local l = esperando(size)
			local quando = Fila.marcar(#l, size, comecaEm[size], agora)
			comecaEm[size] = quando :: any
			if quando and agora >= quando then
				comecaEm[size] = nil :: any
				local gente, times = {}, Fila.times(size * 2)
				for i = 1, math.min(#l, size * 2) do gente[i] = { s = l[i], team = times[i] } end
				criarPartida(gente, Regras.sortearMapa("random"), size, 7, 1, true, true, true)
				if anuncia[size] then anuncia[size] = false; task.spawn(Nuvem.retirarFila, size) end
			else
				for _, s in l do avisar(s, "fila", { size = size, n = #l, falta = if quando then math.max(1, math.ceil(quando - agora)) else 0 }) end
				if volta % 6 == 0 then
					if #l > 0 and #l < size * 2 and (#l == 1 or anuncia[size]) then
						anuncia[size] = true
						task.spawn(function()
							local vai = Nuvem.anunciarFila(size, #l, size * 2 - #l)
							if not vai then return end
							anuncia[size] = false
							local quem: { Player } = {}
							for _, s in l do if s.fila == size and not s.partida and s.player.Parent then s.indo = relogio(); table.insert(quem, s.player); avisar(s, "aviso", "Achei gente em outro servidor. Indo para lá…") end end
							if not Nuvem.levar(quem, vai, { fila = size }) then for _, s in l do s.indo = nil end end
						end)
					elseif #l == 0 and anuncia[size] then
						anuncia[size] = false; task.spawn(Nuvem.retirarFila, size)
					end
				end
			end
		end
	end
end)

-- ---------- salas privadas ----------
local function mostrarSala(sala: Sala)
	local lista = {}
	for i, m in sala.gente do lista[i] = { nome = m.nome, team = sala.times[m.id], id = m.id } end
	for _, m in sala.gente do avisar(m, "sala", { cod = sala.cod, lista = lista, dono = sala.dono == m, jogando = sala.partida ~= nil }) end
end
local function naSala(sala: Sala, time: number): number
	local n = 0
	for _, m in sala.gente do if sala.times[m.id] == time then n += 1 end end
	return n
end
local function sairDaSala(s: Pessoa)
	local sala = s.sala
	if not sala then return end
	s.sala = nil
	local i = table.find(sala.gente, s)
	if i then table.remove(sala.gente, i) end
	if #sala.gente == 0 then
		salas[sala.cod] = nil
		task.spawn(Nuvem.retirarSala, sala.cod)
	else
		if sala.dono == s then sala.dono = sala.gente[1] end
		mostrarSala(sala)
	end
end
local function porNaSala(s: Pessoa, sala: Sala)
	if sala.partida then avisar(s, "erro", "A partida já começou. Tente de novo quando ela acabar."); return end
	if #sala.gente >= 6 then avisar(s, "erro", "Sala cheia."); return end
	sala.times[s.id] = if naSala(sala, 1) < naSala(sala, 0) then 1 else 0
	table.insert(sala.gente, s); s.sala = sala
	mostrarSala(sala)
end
local function entrarNaSala(s: Pessoa, cod: string, viagem: boolean?)
	local sala = salas[cod]
	if sala then porNaSala(s, sala); return end
	local onde = Nuvem.acharSala(cod)
	if s.sala or s.partida or not s.player.Parent then return end
	if onde and not viagem and Nuvem.levar({ s.player }, onde, { sala = cod }) then avisar(s, "aviso", "Indo para a sala…"); return end
	avisar(s, "erro", "Sala não encontrada.")
end

-- ---------- volta à partida ----------
local function oferecerVolta(s: Pessoa, direto: boolean)
	local v = Nuvem.lerVolta(s.id)
	if not v or not s.player.Parent then return end
	if v.j == game.JobId then
		local p = partidas[v.p]
		if not p or not p:podeVoltar(s.id) then
			Nuvem.apagarVolta(s.id)
			avisar(s, "volta", { nota = "A partida acabou sem você" })
			return
		end
		if direto and p:voltou(s.id) then entrarNaPartida(s, p); return end
		s.volta = v
		avisar(s, "volta", { size = v.size, placar = placarDe(p), resta = v.ate - os.time() })
	elseif v.ate > os.time() and not direto then
		s.volta = v
		avisar(s, "volta", { size = v.size, resta = v.ate - os.time() })
	else
		Nuvem.apagarVolta(s.id)
		avisar(s, "volta", { nota = "A partida acabou sem você" })
	end
end

-- ---------- pedidos ----------
local function sairDaPartida(s: Pessoa)
	local p = s.partida
	if p then
		s.partida = nil
		p:saiu(s.id, nil, relogio())
	end
end
local function livre(s: Pessoa): boolean return not s.partida and not s.sala and not s.fila and not s.volta end
local pedidos: { [string]: (s: Pessoa, x: any) -> () } = {
	prefs = function(s, x)
		if type(x) ~= "table" then return end
		local ok, j = pcall(function() return HttpService:JSONEncode(x) end)
		if ok and #j < 8000 then s.prefs = x; s.sujas = true end
	end,
	fila = function(s, x)
		if (x == 1 or x == 2 or x == 3) and livre(s) then s.fila = x end
	end,
	cancelar = function(s) sairDaFila(s) end,
	sala_criar = function(s, x)
		if not livre(s) then return end
		local cod = Nuvem.codigo(5)
		while salas[cod] do cod = Nuvem.codigo(5) end
		local sala: Sala = { cod = cod, dono = s, gente = {}, times = {}, op = Regras.limparOpcoes(x), partida = nil }
		salas[cod] = sala
		task.spawn(Nuvem.anunciarSala, cod)
		porNaSala(s, sala)
	end,
	sala_entrar = function(s, x)
		if type(x) == "string" and string.match(x, "^[A-Z2-9]+$") and #x == 5 and livre(s) then entrarNaSala(s, x) else avisar(s, "erro", "Digite o código de 5 letras.") end
	end,
	sala_time = function(s)
		local sala = s.sala
		if sala and not sala.partida and naSala(sala, 1 - sala.times[s.id]) < 3 then sala.times[s.id] = 1 - sala.times[s.id]; mostrarSala(sala) end
	end,
	sala_comecar = function(s)
		local sala = s.sala
		if not sala or sala.dono ~= s or s.partida then return end
		if sala.partida then
			if not sala.partida.acabou then return end
			soltarPartida(sala.partida)
		end
		local gente = {}
		for _, m in sala.gente do table.insert(gente, { s = m, team = sala.times[m.id] }) end
		local o = sala.op
		sala.partida = criarPartida(gente, Regras.sortearMapa(o.map), o.size, o.target, math.max(0, o.diff), o.diff >= 0, o.touchRule, false)
	end,
	sair = function(s) sairDaPartida(s); sairDaSala(s); sairDaFila(s) end,
	pronto = function(s, x)
		local p = s.partida
		local v = if p and p.id == x then p:vaga(s.id) else nil
		if v then v.pronto = true end
	end,
	voltar = function(s)
		local v = s.volta
		if not v or s.partida then return end
		s.volta = nil
		if v.j == game.JobId then oferecerVolta(s, true)
		elseif not Nuvem.levar({ s.player }, v.j, { voltar = true }) then avisar(s, "volta", { nota = "A partida acabou sem você" }) end
	end,
	desistir = function(s)
		local v = s.volta
		s.volta = nil
		if not v then return end
		local p = if v.j == game.JobId then partidas[v.p] else nil
		if p then p:saiu(s.id, "desistiu", relogio()) end -- em outro servidor, o prazo acaba lá e conta a derrota
		Nuvem.apagarVolta(s.id)
	end,
}
canais.Pedir.OnServerEvent:Connect(function(player: Player, acao: any, x: any)
	local s = pessoas[player]
	if not s or type(acao) ~= "string" or not pode(s, "pedir", 8) then return end
	local f = pedidos[acao]
	if f then f(s, x) end
end)
canais.Comando.OnServerEvent:Connect(function(player: Player, b: any)
	local s = pessoas[player]
	if not s or not s.partida or not pode(s, "comando", 90) then return end
	local id, seq, lista = Estado.lerComandos(b)
	if id and s.partida.id == id then s.partida:comandos(s.id, seq, lista) end
end)
canais.Buscar.OnServerInvoke = function(player: Player, tipo: any, a: any, b: any): (any, any)
	local s = pessoas[player]
	if not s then return nil, nil end
	if tipo == "pacote" then
		if not pode(s, "pacote", 60) then return nil, nil end
		return Pacotes.parte(a, b)
	elseif tipo == "replay" then
		if type(a) ~= "string" or #a > 12 or not pode(s, "replay", 0.5) then return nil, "Espere um pouco e tente de novo." end
		local r = Gravacao.conferir(Nuvem.lerReplay(string.upper(a)))
		return r, if r then nil else "Não achei replay com esse código."
	elseif tipo == "guardar" then
		if relogio() - s.guardou < 15 then return nil, "Espere um pouco e tente de novo." end
		s.guardou = relogio()
		local r = Gravacao.conferir(a)
		if not r then return nil, "Esse replay não pode ser salvo." end
		-- o replay será visto por outras pessoas: só valem nomes de quem passou por este servidor
		for _, p in r.pilotos do if not nomesVistos[p.nome] then p.nome = "Piloto" end end
		local cod = Nuvem.guardarReplay(r, s.id)
		return cod, if cod then nil else "O Roblox não deixou salvar agora. Tente de novo daqui a pouco."
	end
	return nil, nil
end

-- ---------- entrada e saída ----------
local function chegou(player: Player)
	if pessoas[player] then return end
	local s: Pessoa = { player = player, id = player.UserId, nome = player.DisplayName, pontos = nil, prefs = nil, prefsLidas = false, sujas = false,
		fila = nil, indo = nil, sala = nil, partida = nil, volta = nil, gasto = {}, guardou = -99 }
	pessoas[player] = s
	nomesVistos[s.nome] = true
	task.spawn(function() s.pontos = Nuvem.lerPontos(s.id); if player.Parent then mandarPontos(s) end end)
	local ok, v = Nuvem.lerPrefs(s.id)
	s.prefsLidas = ok
	if not player.Parent then return end
	if ok and s.prefs == nil then s.prefs = v end
	avisar(s, "prefs", { v = if ok then v else nil })
	local ida: any = nil
	pcall(function() ida = player:GetJoinData().TeleportData end)
	if type(ida) ~= "table" then ida = {} end
	if ida.voltar then oferecerVolta(s, true)
	elseif type(ida.sala) == "string" and livre(s) then entrarNaSala(s, ida.sala, true)
	elseif (ida.fila == 1 or ida.fila == 2 or ida.fila == 3) and livre(s) then s.fila = ida.fila
	else oferecerVolta(s, false) end
end
local function guardarPrefs(s: Pessoa)
	if s.sujas and s.prefsLidas then s.sujas = false; Nuvem.guardarPrefs(s.id, s.prefs) end -- se a leitura falhou, não grava por cima do que estava guardado
end
Players.PlayerAdded:Connect(chegou)
for _, p in Players:GetPlayers() do task.spawn(chegou, p) end
Players.PlayerRemoving:Connect(function(player)
	local s = pessoas[player]
	if not s then return end
	local p = s.partida
	if p then
		p:caiu(s.id, relogio())
		if p:podeVoltar(s.id) then
			local prazo = Regras.prazo(p.size)
			task.spawn(Nuvem.guardarVolta, s.id, { j = game.JobId, p = p.id, size = p.size, ate = os.time() + prazo })
		end
	end
	s.partida = nil
	sairDaSala(s)
	s.fila = nil
	pessoas[player] = nil
	guardarPrefs(s)
end)
TeleportService.TeleportInitFailed:Connect(function(player)
	local s = pessoas[player]
	if s then s.indo = nil; if not s.fila then avisar(s, "aviso", "Não deu para trocar de servidor. Tente de novo.") end end
end)
task.spawn(function()
	while true do
		task.wait(60)
		for _, s in pessoas do task.spawn(guardarPrefs, s) end
		for cod in salas do task.spawn(Nuvem.anunciarSala, cod) end
	end
end)
game:BindToClose(function()
	-- quem abandonou e não voltou perde, mesmo que o servidor feche antes do prazo; quem estava jogando não perde nada
	local falta = 0
	local function fazer(f: (...any) -> ...any, ...) falta += 1; local a = table.pack(...); task.spawn(function() pcall(f, table.unpack(a, 1, a.n)); falta -= 1 end) end
	for _, p in partidas do
		if p.mm and not p.acabou then for _, v in p.vagas do if v.fora and not v.julgado then v.julgado = true; fazer(Nuvem.resultado, v.userId, false); fazer(Nuvem.apagarVolta, v.userId) end end end
	end
	for size = 1, 3 do if anuncia[size] then fazer(Nuvem.retirarFila, size) end end
	for cod in salas do fazer(Nuvem.retirarSala, cod) end
	for _, s in pessoas do fazer(guardarPrefs, s) end
	local t = os.clock()
	while falta > 0 and os.clock() - t < 25 do task.wait(0.1) end
end)
print("Aero Vôlei " .. Regras.VERSAO .. ": servidor pronto")
