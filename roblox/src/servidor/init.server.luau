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
local Busca = require(Comum.Busca)
local Rede = require(Comum.Rede)
local Nuvem = require(script.Nuvem)
local Pacotes = require(script.Pacotes)
local Itens = require(Comum.Itens)
local Vendas = require(script.Vendas)
local Party = require(script.Party)

Players.CharacterAutoLoads = false
Rede.criar()
local canais = Rede.pegar()

type Sala = { cod: string, dono: any, gente: { any }, times: { [number]: number }, op: Regras.Opcoes, partida: Partida.Partida? }
type Pessoa = {
	player: Player, id: number, nome: string, pontos: Nuvem.Pontos?, prefs: any, prefsLidas: boolean, sujas: boolean,
	fila: number?, indo: number?, sala: Sala?, partida: Partida.Partida?, volta: Nuvem.Volta?,
	gasto: { [string]: { t: number, n: number } }, guardou: number,
	naFila: number, viajaEm: number, -- quando entrou na fila e a partir de quando vale procurar em outros servidores
	itens: Vendas.Meus?, dono: boolean, solo: boolean, -- itens comprados (nil = ainda não lidos); dono do jogo pode ligar o uso grátis; solo: jogando sozinho no aparelho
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
	local p = Regras.limparPintura(if type(s.prefs) == "table" and type(s.prefs.skins) == "table" then s.prefs.skins[1] else nil)
	-- o que a pessoa não comprou não aparece para os outros, mesmo que o aparelho dela diga que sim
	local livre = s.dono and type(s.prefs) == "table" and s.prefs.livre == true
	return Itens.soMeus(p, Regras.PADRAO, function(chave) return livre or (s.itens ~= nil and s.itens[chave] == true) end)
end
local function mandarItens(s: Pessoa, novo: string?) avisar(s, "itens", { i = s.itens, dono = s.dono, novo = novo }) end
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
local buscas: { [number]: Busca.Busca } = {}
for size = 1, 3 do local n = Nuvem.fila(size); if n then buscas[size] = Busca.nova(game.JobId, n) end end
local function sairDaFila(s: Pessoa)
	if s.fila then s.fila = nil; s.indo = nil; avisar(s, "fila", nil) end
end
-- a party inteira sai da fila junta
local function sairDaFilaJuntos(s: Pessoa)
	local p = Party.de(s.id)
	if not p then sairDaFila(s); return end
	for _, x in Party.presentes(p) do sairDaFila(x) end
	p.espera = nil
end
Party.porId = porId
Party.avisar = avisar :: any
Party.largarFila = function(p: Party.Party) for _, x in Party.presentes(p) do sairDaFila(x) end; p.espera = nil end
-- quem espera neste servidor, em grupos: cada party é um grupo
local function esperando(size: number): ({ { Pessoa } }, number)
	local l: { { Pessoa } }, dono: { [any]: { Pessoa } }, n = {}, {}, 0
	local todos: { Pessoa } = {}
	for _, s in pessoas do if s.fila == size and not s.indo then table.insert(todos, s) end end
	table.sort(todos, function(a: Pessoa, b: Pessoa): boolean return if a.naFila == b.naFila then a.id < b.id else a.naFila < b.naFila end)
	for _, s in todos do
		local p = Party.de(s.id)
		n += 1
		if p and dono[p] then table.insert(dono[p], s)
		else local g = { s }; table.insert(l, g); if p then dono[p] = g end end
	end
	return l, n
end
-- procura em outros servidores para quem não achou ninguém aqui, e recebe quem vem de lá
local function buscar(b: Busca.Busca, size: number, l: { { Pessoa } }, na: number, nb: number, quando: number?, agora: number)
	local gr = l[1]
	local function quer(): boolean
		for _, s in gr do if s.fila ~= size or s.partida or s.indo or not s.player.Parent then return false end end
		return true
	end
	Busca.cuidar(b, {
		agora = agora, hoje = os.time(), a = size - na, b = size - nb,
		aceita = #Players:GetPlayers() + b.vindo < Players.MaxPlayers - 3 and (quando == nil or quando - agora > 8),
		viaja = if #l == 1 and agora >= gr[1].viajaEm then { id = gr[1].id, n = #gr } else nil, -- com dois grupos já há partida aqui
		cheguei = function(id) return Players:GetPlayerByUserId(tonumber(id) or 0) ~= nil end,
		quer = quer,
		levar = function(la)
			-- a party viaja num grupo só, com o código dela junto
			local quem: { Player } = {}
			local p = Party.de(gr[1].id)
			for _, s in gr do s.indo = relogio(); table.insert(quem, s.player); avisar(s, "aviso", "Achei gente em outro servidor. Indo para lá…") end
			local foi = Nuvem.levar(quem, la, { fila = size, party = if p then p.cod else nil })
			if not foi then for _, s in gr do s.indo = nil; s.viajaEm = relogio() + 5 end elseif p then p.viaja = relogio() + 20 end
			return foi
		end,
	})
end
task.spawn(function()
	local volta = 0
	while true do
		task.wait(0.25)
		volta += 1
		local agora = relogio()
		for _, s in pessoas do if s.indo and agora - s.indo > 20 then s.indo = nil end end -- a troca de servidor não aconteceu: espera aqui mesmo
		for size = 1, 3 do
			local b = buscas[size]
			local l, n, na, nb, quando = {} :: { { Pessoa } }, 0, 0, 0, nil :: number?
			for _ = 1, 40 do -- com muita gente começam várias partidas na mesma volta
				l, n = esperando(size)
				local grupos = {}
				for i, gr in l do grupos[i] = #gr end
				local lado
				lado, na, nb = Fila.montar(grupos, size, size)
				quando = Fila.marcar(if na > 0 and nb > 0 then na + nb else 0, size, comecaEm[size], agora)
				comecaEm[size] = quando :: any
				-- espera um pouco mais por quem já está vindo de outro servidor
				if not quando or agora < quando or (na + nb < size * 2 and b and b.vindo > 0 and agora < quando + 8) then break end
				comecaEm[size] = nil :: any
				local gente = {}
				for i, gr in l do if lado[i] then for _, s in gr do table.insert(gente, { s = s, team = lado[i] }) end end end
				criarPartida(gente, Regras.sortearMapa("random"), size, 7, 1, true, true, true)
			end
			if volta % 2 == 0 then for _, gr in l do for _, s in gr do avisar(s, "fila", { size = size, n = n, falta = if quando then math.max(1, math.ceil(quando - agora)) else 0 }) end end end
			if b and not b.ocupado then
				if n == 0 then if b.hora then task.spawn(Busca.sair, b) end
				elseif agora >= b.prox then task.spawn(function()
						local ok, e = pcall(buscar, b, size, l, na, nb, quando, agora)
						if not ok then warn("[Fila]", e); b.ocupado = false; b.prox = relogio() + 5 end
					end) end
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
local function livre(s: Pessoa): boolean return not s.partida and not s.sala and not s.fila and not s.volta end
-- numa party, quem manda é o líder: devolve todos os que vão junto, ou nil e avisa o motivo
local function turma(s: Pessoa): { Pessoa }?
	local p = Party.de(s.id)
	if not p then return if livre(s) then { s } else nil end
	if p.lider ~= s.id then avisar(s, "erro", "Só o líder da party escolhe a partida."); return nil end
	local l: { Pessoa } = Party.presentes(p)
	for _, x in l do
		-- já viu o resultado: volta ao menu junto com o líder
		if x.partida and x.partida.acabou then x.partida:saiu(x.id, nil, relogio()); x.partida = nil; if x ~= s then avisar(x, "menu", nil) end end
		if x.partida or x.solo then avisar(s, "erro", x.nome .. " ainda está jogando."); return nil end
		if x ~= s and x.sala then sairDaSala(x); avisar(x, "menu", nil) end -- ficou para trás na sala antiga: vai com o líder
		if x.volta then avisar(s, "erro", x.nome .. " tem uma partida em andamento."); return nil end
		if not livre(x) then avisar(s, "erro", x.nome .. " está ocupado."); return nil end
	end
	return l
end
local function entrarNaSala(s: Pessoa, cod: string, viagem: boolean?)
	local sala = salas[cod]
	local l = if viagem then { s } else turma(s)
	if not l then return end
	if sala then
		if #sala.gente + #l > 6 then avisar(s, "erro", "A sala não tem lugar para todos da party."); return end
		for _, x in l do porNaSala(x, sala) end
		return
	end
	local onde = Nuvem.acharSala(cod)
	if s.sala or s.partida or not s.player.Parent then return end
	local p = Party.de(s.id)
	local quem: { Player } = {}
	for _, x in l do if x.player.Parent then table.insert(quem, x.player) end end
	if onde and not viagem and Nuvem.levar(quem, onde, { sala = cod, party = if p then p.cod else nil }) then if p then p.viaja = relogio() + 20 end; for _, x in l do avisar(x, "aviso", "Indo para a sala…") end; return end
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
local function procurar(s: Pessoa, size: number, veio: boolean?)
	local l = turma(s)
	if not l then avisar(s, "fila", nil); return end
	if not Fila.cabe(#l, size) then avisar(s, "fila", nil); avisar(s, "erro", `A party tem {#l} jogadores e não cabe no {size}v{size}.`); return end
	local agora = relogio()
	-- mudar de servidor leva uns segundos: num servidor cheio compensa esperar mais um pouco por alguém daqui
	local paciencia = math.clamp(#Players:GetPlayers() / 12, 1, 6)
	for _, x in l do x.fila = size; x.naFila = if veio then agora - 30 else agora; x.viajaEm = agora + paciencia; if x ~= s then avisar(x, "fila", { size = size, n = #l, falta = 0 }) end end
end
Party.comecarFila = function(p, size) local s = porId(p.lider); if s then procurar(s, size) end end
Party.ouvir()
task.spawn(function() while true do task.wait(1); Party.passo() end end)
Vendas.ligar(function(id, chave, meus)
	local s = porId(id)
	if s then s.itens = meus; mandarItens(s, chave) end
end)
local pedidos: { [string]: (s: Pessoa, x: any) -> () } = {
	prefs = function(s, x)
		if type(x) ~= "table" then return end
		local ok, j = pcall(function() return HttpService:JSONEncode(x) end)
		if ok and #j < 8000 then s.prefs = x; s.sujas = true end
	end,
	fila = function(s, x)
		if x == 1 or x == 2 or x == 3 then procurar(s, x) end
	end,
	cancelar = function(s) sairDaFilaJuntos(s) end,
	solo = function(s, x) s.solo = x == true end,
	comprar = function(s, x)
		if type(x) ~= "string" or not pode(s, "comprar", 1) then return end
		local e = Vendas.pedir(s.player, x, s.itens)
		if e then avisar(s, "aviso", e) end
	end,
	party_criar = function(s) Party.nova(s) end,
	party_convidar = function(s, x)
		if not pode(s, "convite", 1) then return end
		local e = Party.convidar(s, x)
		avisar(s, "aviso", e or "Convite enviado")
	end,
	party_entrar = function(s, x)
		if type(x) ~= "string" or not string.match(x, "^[A-Z2-9]+$") or #x ~= 6 then avisar(s, "erro", "O código da party tem 6 letras."); return end
		if s.partida or s.sala or s.fila then avisar(s, "erro", "Termine a partida antes de entrar na party."); return end
		if Party.todas[x] then local e = Party.entrar(s, x); if e then avisar(s, "erro", e) end; return end
		local d = Nuvem.lerParty(x)
		if type(d) == "table" and type(d.j) == "string" and d.j ~= game.JobId and s.player.Parent and Nuvem.levar({ s.player }, d.j, { party = x }) then avisar(s, "aviso", "Indo para a party…"); return end
		avisar(s, "erro", "Party não encontrada.")
	end,
	party_sair = function(s) Party.sair(s) end,
	party_expulsar = function(s, x) Party.expulsar(s, x) end,
	party_lider = function(s, x) Party.promover(s, x) end,
	sala_criar = function(s, x)
		local l = turma(s)
		if not l then return end
		local cod = Nuvem.codigo(5)
		while salas[cod] do cod = Nuvem.codigo(5) end
		local sala: Sala = { cod = cod, dono = s, gente = {}, times = {}, op = Regras.limparOpcoes(x), partida = nil }
		salas[cod] = sala
		task.spawn(Nuvem.anunciarSala, cod)
		for _, m in l do porNaSala(m, sala) end
	end,
	sala_entrar = function(s, x)
		if type(x) == "string" and string.match(x, "^[A-Z2-9]+$") and #x == 5 then entrarNaSala(s, x) else avisar(s, "erro", "Digite o código de 5 letras.") end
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
	sair = function(s) sairDaPartida(s); sairDaSala(s); sairDaFilaJuntos(s) end,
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
		-- só quem gravou abre: replay aberto por outros vira "compartilhar conteúdo" e limita o jogo a maiores de 16
		local bruto, autor = Nuvem.lerReplay(string.upper(a))
		if bruto and autor ~= s.id then return nil, "Esse código só abre para quem gravou." end
		local r = Gravacao.conferir(bruto)
		return r, if r then nil else "Não achei replay com esse código."
	elseif tipo == "guardar" then
		if relogio() - s.guardou < 15 then return nil, "Espere um pouco e tente de novo." end
		s.guardou = relogio()
		local r = Gravacao.conferir(a)
		if not r then return nil, "Esse replay não pode ser salvo." end
		-- só valem nomes de quem passou por este servidor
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
		fila = nil, indo = nil, sala = nil, partida = nil, volta = nil, gasto = {}, guardou = -99,
		itens = nil, dono = player.UserId == game.CreatorId, solo = false, naFila = 0, viajaEm = 0 }
	pessoas[player] = s
	nomesVistos[s.nome] = true
	task.spawn(function() s.pontos = Nuvem.lerPontos(s.id); if player.Parent then mandarPontos(s) end end)
	task.spawn(function()
		repeat s.itens = Vendas.ler(s.id); if not s.itens then task.wait(20) end until s.itens or not player.Parent
		if player.Parent then mandarItens(s) end
	end)
	local ok, v = Nuvem.lerPrefs(s.id)
	s.prefsLidas = ok
	if not player.Parent then return end
	if ok and s.prefs == nil then s.prefs = v end
	avisar(s, "prefs", { v = if ok then v else nil })
	local ida: any, convite = nil, nil :: string?
	pcall(function()
		local d = player:GetJoinData()
		ida = d.TeleportData
		if type(d.LaunchData) == "string" then convite = string.match(d.LaunchData, "^party:([A-Z2-9]+)$") end -- veio pelo convite do Roblox
	end)
	if type(ida) ~= "table" then ida = {} end
	local fila = if ida.fila == 1 or ida.fila == 2 or ida.fila == 3 then ida.fila else nil
	local cod = if type(ida.party) == "string" and #ida.party == 6 then ida.party else nil
	Party.chegou(s, cod, fila)
	if not player.Parent then return end
	if convite and not cod and not ida.voltar and livre(s) then task.spawn(pedidos.party_entrar, s, convite) end
	if ida.voltar then oferecerVolta(s, true)
	elseif type(ida.sala) == "string" and livre(s) then entrarNaSala(s, ida.sala, true)
	elseif fila and livre(s) then if not Party.de(s.id) then procurar(s, fila, true) end -- a party recomeça a fila quando todos chegarem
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
	pessoas[player] = nil
	Party.caiu(s)
	s.fila = nil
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
		Party.renovar()
	end
end)
game:BindToClose(function()
	-- quem abandonou e não voltou perde, mesmo que o servidor feche antes do prazo; quem estava jogando não perde nada
	local falta = 0
	local function fazer(f: (...any) -> ...any, ...) falta += 1; local a = table.pack(...); task.spawn(function() pcall(f, table.unpack(a, 1, a.n)); falta -= 1 end) end
	for _, p in partidas do
		if p.mm and not p.acabou then for _, v in p.vagas do if v.fora and not v.julgado then v.julgado = true; fazer(Nuvem.resultado, v.userId, false); fazer(Nuvem.apagarVolta, v.userId) end end end
	end
	for _, b in buscas do fazer(Busca.sair, b) end
	for cod in salas do fazer(Nuvem.retirarSala, cod) end
	for _, s in pessoas do fazer(guardarPrefs, s) end
	local t = os.clock()
	while falta > 0 and os.clock() - t < 25 do task.wait(0.1) end
end)
print("Aero Vôlei " .. Regras.VERSAO .. ": servidor pronto")
