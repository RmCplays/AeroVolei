--!strict
-- Uma partida online: quem comanda é o servidor. Sem nada do Roblox aqui dentro, para poder ser testada fora dele.
local Sim = require("./Sim")
local Regras = require("./Regras")
local Itens = require("./Itens")

export type Humano = { userId: number, nome: string, pintura: any, team: number }
export type Vaga = {
	userId: number, pid: number, nome: string, team: number,
	fila: { Sim.Comando }, visto: number, novo: number, ultimo: Sim.Comando,
	online: boolean, pronto: boolean, fora: number?, saiu: boolean, julgado: boolean,
}
export type Config = {
	id: number, mapa: string, size: number, target: number, diff: number, bots: boolean, touchRule: boolean, mm: boolean,
	humanos: { Humano }, agora: number,
	resultado: (userId: number, venceu: boolean) -> (), -- só na fila
	aviso: (texto: string?) -> (), -- alguém caiu, voltou ou saiu
}
local P = {}
P.__index = P
local CARREGAR = 20 -- segundos que a partida espera quem ainda está montando o mapa

function P.nova(c: Config)
	local maior = c.size
	for t = 0, 1 do
		local n = 0
		for _, h in c.humanos do if h.team == t then n += 1 end end
		maior = math.max(maior, n)
	end
	local g = Sim.makeGame({ size = maior, target = c.target, diff = c.diff, touchRule = c.touchRule })
	local vagas: { Vaga } = {}
	local pinturas: { [Sim.Aviao]: any } = {}
	local donos: { [Sim.Aviao]: Vaga } = {}
	for _, h in c.humanos do
		-- nunca fica sem avião: se o time estiver cheio, senta em qualquer vaga livre
		local av: Sim.Aviao? = nil
		for _, p in g.planes do if p.team == h.team and not p.human then av = p; break end end
		if not av then for _, p in g.planes do if not p.human then av = p; break end end end
		if av then
			av.human = h.userId; av.name = h.nome; pinturas[av] = h.pintura
			av.ex = if h.pintura and h.pintura.plane then Itens.eixos(h.pintura.plane) else nil
			local v: Vaga = { userId = h.userId, pid = 0, nome = h.nome, team = av.team, fila = {}, visto = 0, novo = 0, ultimo = {}, online = true, pronto = false, fora = nil, saiu = false, julgado = false }
			donos[av] = v; table.insert(vagas, v)
		end
	end
	if not c.bots then Sim.removeBots(g) end
	local pilotos = {}
	for i, p in g.planes do
		pilotos[i] = { nome = p.name, team = p.team, pintura = pinturas[p], bot = p.human == nil }
		if donos[p] then donos[p].pid = p.id end
	end
	return setmetatable({
		id = c.id, mapa = c.mapa, g = g, mm = c.mm, size = c.size, vagas = vagas, pilotos = pilotos, tique = 0,
		criada = c.agora, comecou = false, acabou = nil :: number?, wo = nil :: string?, cfg = c,
	}, P)
end
export type Partida = typeof(P.nova(nil :: any))

function P.vaga(self: Partida, userId: number): Vaga?
	for _, v in self.vagas do if v.userId == userId then return v end end
	return nil
end
-- o que o jogador precisa saber para montar a partida na tela
function P.ficha(self: Partida, userId: number): any
	local v = self:vaga(userId)
	return {
		id = self.id, mapa = self.mapa, size = self.g.cfg.size, target = self.g.cfg.target, touchRule = self.g.cfg.touchRule,
		mm = self.mm, fila = self.size, pilotos = self.pilotos, eu = if v then v.pid else 0,
	}
end
function P.parado(self: Partida): boolean
	if not self.comecou then return true end
	if self.mm and self.size == 1 and self.g.state ~= "over" then
		for _, v in self.vagas do if v.fora and not v.saiu then return true end end
	end
	return false
end
-- comandos novos de um jogador. Repetidos e atrasados são descartados; não dá para guardar mais de meio segundo
function P.comandos(self: Partida, userId: number, seq: number, lista: { Sim.Comando })
	local v = self:vaga(userId)
	if not v or not v.online or seq <= v.novo or seq > v.novo + 100000 then return end
	local n = #lista
	for i = 1, n do
		local s = seq - n + i
		if s > v.novo then
			table.insert(v.fila, lista[i])
			v.novo = s
		end
	end
	while #v.fila > 30 do table.remove(v.fila, 1) end
end
local function proximo(v: Vaga): Sim.Comando
	-- fila comprida quer dizer que a internet dele engasgou: alcança aos poucos
	if #v.fila > 6 then
		local pulado = table.remove(v.fila, 1) :: Sim.Comando
		if pulado.dash then v.fila[1].dash = true end
	end
	local c = table.remove(v.fila, 1)
	if c then
		v.visto = v.novo - #v.fila
		v.ultimo = c
		return c
	end
	local u = v.ultimo -- nada chegou a tempo: continua o que estava fazendo, sem repetir o golpe
	return { turn = u.turn, climb = u.climb, boost = u.boost, brake = u.brake }
end

local function julgar(self: Partida, v: Vaga, venceu: boolean)
	if v.julgado then return end
	v.julgado = true
	if self.mm then self.cfg.resultado(v.userId, venceu) end
end
local function terminar(self: Partida, agora: number)
	self.acabou = agora
	for _, v in self.vagas do julgar(self, v, v.online and not v.saiu and v.team == self.g.winner) end
end
local function wo(self: Partida, quem: Vaga, como: string, agora: number)
	self.g.state = "over"; self.g.winner = 1 - quem.team; self.wo = `{quem.nome} {como}.`
	terminar(self, agora)
end

function P.passo(self: Partida, agora: number)
	if self.acabou then return end
	if not self.comecou then
		local todos = true
		for _, v in self.vagas do if v.online and not v.pronto then todos = false end end
		if todos or agora - self.criada > CARREGAR then self.comecou = true end
		return
	end
	self:prazos(agora)
	if self.acabou or self:parado() then
		for _, v in self.vagas do table.clear(v.fila); v.visto = v.novo end
		return
	end
	local inputs: { [number]: Sim.Comando } = {}
	for _, v in self.vagas do if v.online then inputs[v.pid] = proximo(v) end end
	Sim.step(self.g, Regras.PASSO, inputs)
	self.tique += 1
	if self.g.state == "over" then terminar(self, agora) end
end

-- quem ainda pode estar jogando ou voltar; sem ninguém, a partida pode ser apagada
function P.viva(self: Partida): boolean
	for _, v in self.vagas do if not v.saiu then return true end end
	return false
end
local function botNoLugar(self: Partida, v: Vaga)
	local p = self.g.planes[v.pid]
	if p then p.human = nil; p.ai = {} end
	table.clear(v.fila); v.ultimo = {}
end
function P.prazos(self: Partida, agora: number)
	for _, v in self.vagas do
		if v.fora and not v.saiu and agora - v.fora > Regras.prazo(self.size) then self:saiu(v.userId, "não voltou a tempo", agora) end
	end
end
function P.caiu(self: Partida, userId: number, agora: number)
	local v = self:vaga(userId)
	if not v or v.saiu or not v.online then return end
	v.online = false
	if self.acabou then v.saiu = true; return end
	if not self.mm then v.saiu = true; botNoLugar(self, v); self.cfg.aviso(`{v.nome} saiu`); return end -- sala privada: vira bot
	v.fora = agora
	if self.size > 1 then
		botNoLugar(self, v)
		self.cfg.aviso(`{v.nome} caiu. Um bot joga no lugar até a volta`)
	else
		self.cfg.aviso(nil)
	end
end
function P.podeVoltar(self: Partida, userId: number): boolean
	local v = self:vaga(userId)
	return v ~= nil and self.mm and not self.acabou and not v.saiu and not v.online
end
function P.voltou(self: Partida, userId: number): boolean
	if not self:podeVoltar(userId) then return false end
	local v = self:vaga(userId) :: Vaga
	v.online = true; v.pronto = false; v.fora = nil
	v.novo = 0; v.visto = 0; table.clear(v.fila); v.ultimo = {}
	local p = self.g.planes[v.pid]
	p.human = userId
	if self.size == 1 and (self.g.state == "play" or self.g.state == "countdown") then self.g.state = "countdown"; self.g.timer = 6 end -- segue do mesmo lance, com tempo para se preparar
	self.cfg.aviso(`{v.nome} voltou`)
	return true
end
-- sair porque quis, desistir ou estourar o prazo: na fila é derrota na hora
function P.saiu(self: Partida, userId: number, como: string?, agora: number)
	local v = self:vaga(userId)
	if not v or v.saiu then return end
	v.saiu = true; v.online = false; v.fora = nil
	if self.acabou then return end
	julgar(self, v, false)
	botNoLugar(self, v)
	local texto = como or "saiu da partida"
	if self.mm and self.size == 1 then wo(self, v, texto, agora) else self.cfg.aviso(`{v.nome} {texto}`) end
end
return P
