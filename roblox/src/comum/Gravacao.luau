--!strict
-- Replay: posições 20 vezes por segundo num bloco compacto, mais os lances (toque, cortada, ponto).
local Sim = require("./Sim")
local Regras = require("./Regras")
local G = {}
G.RITMO = 20
G.VERSAO = 1
local MAXIMO = 2_600_000 -- cabe num registro do Roblox: mais de 20 minutos com 6 aviões
local ESTADOS = { "countdown", "play", "point", "over" }
local EVENTOS = { "hit", "smash", "point", "go" }
local CAB, AV = 12, 13
export type Piloto = { nome: string, team: number, pintura: any, bot: boolean? }
export type Replay = { mapa: string, pilotos: { Piloto }, n: number, quadros: buffer, eventos: { { number } } }
export type Gravador = { r: Replay, acc: number, cauda: number, cheio: boolean }

function G.novo(mapa: string, pilotos: { Piloto }): Gravador
	return { r = { mapa = mapa, pilotos = pilotos, n = 0, quadros = buffer.create(65536), eventos = {} }, acc = 1 / G.RITMO, cauda = 0, cheio = false }
end
local function cm(v: number): number return math.clamp(math.round(v * 100), -32767, 32767) end
function G.quadro(w: Gravador, g: Sim.Jogo)
	local r = w.r
	local tam = CAB + AV * #r.pilotos
	if w.cheio or #g.planes ~= #r.pilotos then return end
	if (r.n + 1) * tam > MAXIMO then w.cheio = true; return end
	local o = r.n * tam
	if o + tam > buffer.len(r.quadros) then
		local maior = buffer.create(buffer.len(r.quadros) * 2)
		buffer.copy(maior, 0, r.quadros); r.quadros = maior
	end
	local b, q = r.quadros, g.ball
	buffer.writei16(b, o, cm(q.x)); buffer.writei16(b, o + 2, cm(q.y)); buffer.writei16(b, o + 4, cm(q.z))
	buffer.writeu8(b, o + 6, g.score[1]); buffer.writeu8(b, o + 7, g.score[2])
	buffer.writeu8(b, o + 8, table.find(ESTADOS, g.state) or 1); buffer.writeu8(b, o + 9, math.clamp(math.round(g.timer * 50), 0, 255))
	buffer.writeu8(b, o + 10, g.serveTo); buffer.writeu8(b, o + 11, g.ponto + 1)
	for i, p in g.planes do
		local k = o + CAB + (i - 1) * AV
		buffer.writei16(b, k, cm(p.x)); buffer.writei16(b, k + 2, cm(p.y)); buffer.writei16(b, k + 4, cm(p.z))
		buffer.writei16(b, k + 6, math.round(Sim.wrap(p.yaw) * 1e4)); buffer.writei16(b, k + 8, math.round(p.pitch * 1e4)); buffer.writei16(b, k + 10, math.round(p.roll * 1e4))
		buffer.writeu8(b, k + 12, if p.boosting then 1 else 0)
	end
	r.n += 1
end
-- chamado a cada quadro do jogo, com o tempo passado
function G.passo(w: Gravador, g: Sim.Jogo, dt: number)
	w.acc += dt
	while w.acc >= 1 / G.RITMO do
		w.acc -= 1 / G.RITMO
		if g.state == "over" then w.cauda += 1; if w.cauda > G.RITMO * 2 then return end end
		G.quadro(w, g)
	end
end
function G.evento(w: Gravador, e: Sim.Evento)
	if #w.r.eventos > 20000 then return end
	table.insert(w.r.eventos, { w.r.n, table.find(EVENTOS, e.e) or 1, math.round((e.x or 0) * 100) / 100, math.round((e.y or 0) * 100) / 100, math.round((e.z or 0) * 100) / 100, e.team or 0 })
end
G.EVENTOS = EVENTOS
function G.aparar(r: Replay): Replay -- tira a sobra do bloco antes de enviar
	local tam = r.n * (CAB + AV * #r.pilotos)
	local b = buffer.create(tam)
	buffer.copy(b, 0, r.quadros, 0, tam)
	return { mapa = r.mapa, pilotos = r.pilotos, n = r.n, quadros = b, eventos = r.eventos }
end
local function num(v: any, a: number, b: number): boolean return type(v) == "number" and v == v and v >= a and v <= b end
-- o replay vem do aparelho de um jogador: confere tudo antes de guardar ou tocar
function G.conferir(d: any): Replay?
	if type(d) ~= "table" or type(d.pilotos) ~= "table" or type(d.quadros) ~= "buffer" or type(d.eventos) ~= "table" then return nil end
	local n = #d.pilotos
	if n < 1 or n > 6 or not num(d.n, 1, 1e6) or d.n % 1 ~= 0 then return nil end
	if buffer.len(d.quadros) ~= d.n * (CAB + AV * n) or buffer.len(d.quadros) > MAXIMO then return nil end
	local pilotos: { Piloto } = {}
	for i, p in d.pilotos do
		if type(i) ~= "number" or type(p) ~= "table" then return nil end
		pilotos[i] = { nome = if type(p.nome) == "string" then string.sub(p.nome, 1, 60) else "", team = if p.team == 1 then 1 else 0, pintura = if p.pintura then Regras.limparPintura(p.pintura) else nil, bot = p.bot == true }
	end
	local eventos: { { number } } = {}
	if #d.eventos > 20001 then return nil end
	for _, e in d.eventos do
		if type(e) == "table" and num(e[1], 0, 1e6) and num(e[2], 1, 4) and e[2] % 1 == 0 and num(e[3], -200, 200) and num(e[4], -200, 200) and num(e[5], -200, 200) and (e[6] == 0 or e[6] == 1) then
			table.insert(eventos, { e[1], e[2], e[3], e[4], e[5], e[6] })
		end
	end
	return { mapa = if table.find(Regras.MAPAS, d.mapa) then d.mapa else Regras.MAPAS[1], pilotos = pilotos, n = d.n, quadros = d.quadros, eventos = eventos }
end

-- põe em g a posição do replay no tempo t (em quadros, pode ser quebrado)
function G.mostrar(r: Replay, t: number, g: Sim.Jogo): number
	local n = #r.pilotos
	local tam, ult = CAB + AV * n, r.n - 1
	local i = math.clamp(math.floor(t), 0, ult)
	local k, b = math.clamp(t - i, 0, 1), r.quadros
	local a, z = i * tam, math.min(ult, i + 1) * tam
	local function s(o: number, d: number): number return buffer.readi16(b, o + d) / 100 end
	local function mix(d: number, salto: boolean): number local v = s(a, d); return if salto then v else v + (s(z, d) - v) * k end
	local function longe(d: number): boolean return math.abs(s(z, d) - s(a, d)) + math.abs(s(z, d + 4) - s(a, d + 4)) > 6 end -- reposicionado: não desliza
	local sb, q = longe(0), g.ball
	q.x, q.y, q.z = mix(0, sb), mix(2, sb), mix(4, sb)
	q.vx = if sb then 0 else (s(z, 0) - s(a, 0)) * G.RITMO; q.vy = if sb then 0 else (s(z, 2) - s(a, 2)) * G.RITMO; q.vz = if sb then 0 else (s(z, 4) - s(a, 4)) * G.RITMO
	g.score[1] = buffer.readu8(b, a + 6); g.score[2] = buffer.readu8(b, a + 7)
	g.state = ESTADOS[buffer.readu8(b, a + 8)] or "play"; g.timer = buffer.readu8(b, a + 9) / 50
	g.serveTo = buffer.readu8(b, a + 10) % 2; g.ponto = math.clamp(buffer.readu8(b, a + 11), 0, 2) - 1
	g.winner = if g.score[1] > g.score[2] then 0 else 1
	for j, p in g.planes do
		local o = CAB + (j - 1) * AV
		local sp = longe(o)
		p.x, p.y, p.z = mix(o, sp), mix(o + 2, sp), mix(o + 4, sp)
		local ya = buffer.readi16(b, a + o + 6) / 1e4
		p.yaw = ya + Sim.wrap(buffer.readi16(b, z + o + 6) / 1e4 - ya) * k
		p.pitch = mix(o + 8, sp) / 100; p.roll = mix(o + 10, sp) / 100
		p.boosting = buffer.readu8(b, a + o + 12) == 1
	end
	return i
end
return G
