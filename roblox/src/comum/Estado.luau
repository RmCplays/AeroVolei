--!strict
-- Mensagens da partida em formato compacto: estado (servidor para jogador, 30 por segundo) e comandos (jogador para servidor).
local Sim = require("./Sim")
local E = {}
local ESTADOS = { "countdown", "play", "point", "over" }
local AVISOS = { "", "4 TOQUES!", "NO CHÃO!" }
E.ESTADOS = ESTADOS
local CAB, AV = 52, 58

local function comando(b: buffer, o: number, c: Sim.Comando)
	buffer.writei8(b, o, math.round(math.clamp(c.turn or 0, -1, 1) * 127))
	buffer.writei8(b, o + 1, math.round(math.clamp(c.climb or 0, -1, 1) * 127))
	buffer.writeu8(b, o + 2, (if c.boost then 1 else 0) + (if c.brake then 2 else 0) + (if c.dash then 4 else 0))
end
-- o jogador usa o mesmo arredondamento que o servidor vai receber, para os dois calcularem igual
function E.arredondar(c: Sim.Comando): Sim.Comando
	return {
		turn = math.round(math.clamp(c.turn or 0, -1, 1) * 127) / 127, climb = math.round(math.clamp(c.climb or 0, -1, 1) * 127) / 127,
		boost = c.boost == true, brake = c.brake == true, dash = c.dash == true,
	}
end
-- lista: do mais antigo ao mais novo; seq é o número do mais novo. Vão repetidos, porque mensagens podem se perder
function E.escreverComandos(partida: number, seq: number, lista: { Sim.Comando }): buffer
	local b = buffer.create(9 + #lista * 3)
	buffer.writeu32(b, 0, partida); buffer.writeu32(b, 4, seq); buffer.writeu8(b, 8, #lista)
	for i, c in lista do comando(b, 9 + (i - 1) * 3, c) end
	return b
end
-- devolve nil se a mensagem não fizer sentido: ela vem de fora
function E.lerComandos(b: any): (number?, number, { Sim.Comando })
	if type(b) ~= "buffer" then return nil, 0, {} end
	local tam = buffer.len(b)
	if tam < 12 or tam > 9 + 12 * 3 then return nil, 0, {} end
	local n = buffer.readu8(b, 8)
	if tam ~= 9 + n * 3 then return nil, 0, {} end
	local out: { Sim.Comando } = {}
	for i = 0, n - 1 do
		local o = 9 + i * 3
		local f = buffer.readu8(b, o + 2)
		out[i + 1] = {
			turn = math.max(-1, buffer.readi8(b, o) / 127), climb = math.max(-1, buffer.readi8(b, o + 1) / 127),
			boost = f % 2 == 1, brake = f // 2 % 2 == 1, dash = f // 4 % 2 == 1,
		}
	end
	return buffer.readu32(b, 0), buffer.readu32(b, 4), out
end

function E.escrever(g: Sim.Jogo, partida: number, tique: number, visto: number, parado: boolean): buffer
	local b = buffer.create(CAB + #g.planes * AV)
	buffer.writeu32(b, 0, partida); buffer.writeu32(b, 4, tique); buffer.writeu32(b, 8, visto)
	buffer.writeu8(b, 12, (table.find(ESTADOS, g.state) or 1) + (if parado then 16 else 0))
	buffer.writef32(b, 13, g.timer)
	buffer.writeu8(b, 17, g.score[1]); buffer.writeu8(b, 18, g.score[2])
	buffer.writeu8(b, 19, g.touches); buffer.writeu8(b, 20, g.side + g.serveTo * 2)
	buffer.writei8(b, 21, g.winner); buffer.writei8(b, 22, g.ponto)
	buffer.writeu8(b, 23, table.find(AVISOS, g.msg) or 1)
	local q = g.ball
	for i, v in { q.x, q.y, q.z, q.vx, q.vy, q.vz } do buffer.writef32(b, 24 + i * 4, v) end
	for i, p in g.planes do
		local o = CAB + (i - 1) * AV
		for k, v in { p.x, p.y, p.z, p.yaw, p.pitch, p.roll, p.speed, p.boost, p.dashT, p.dashCd, p.hitCd } do buffer.writef32(b, o + (k - 1) * 4, v) end
		buffer.writeu8(b, o + 44, (if p.boosting then 1 else 0) + (if p.human then 2 else 0))
		for k = 1, 3 do buffer.writeu16(b, o + 43 + k * 2, math.min(65535, p.st[k])) end
		buffer.writei16(b, o + 51, math.round(p.vx * 200)); buffer.writei16(b, o + 53, math.round(p.vy * 200)); buffer.writei16(b, o + 55, math.round(p.vz * 200))
	end
	return b
end
export type Info = { partida: number, tique: number, visto: number, parado: boolean }
function E.topo(b: buffer): Info
	return { partida = buffer.readu32(b, 0), tique = buffer.readu32(b, 4), visto = buffer.readu32(b, 8), parado = buffer.readu8(b, 12) >= 16 }
end
-- escreve o estado recebido por cima de g
function E.ler(b: buffer, g: Sim.Jogo)
	g.state = ESTADOS[buffer.readu8(b, 12) % 16] or "play"
	g.timer = buffer.readf32(b, 13)
	g.score[1] = buffer.readu8(b, 17); g.score[2] = buffer.readu8(b, 18)
	g.touches = buffer.readu8(b, 19); local s = buffer.readu8(b, 20); g.side = s % 2; g.serveTo = s // 2
	g.winner = buffer.readi8(b, 21); g.ponto = buffer.readi8(b, 22); g.msg = AVISOS[buffer.readu8(b, 23)] or ""
	local q = g.ball
	q.x, q.y, q.z = buffer.readf32(b, 28), buffer.readf32(b, 32), buffer.readf32(b, 36)
	q.vx, q.vy, q.vz = buffer.readf32(b, 40), buffer.readf32(b, 44), buffer.readf32(b, 48)
	for i, p in g.planes do
		local o = CAB + (i - 1) * AV
		if o + AV > buffer.len(b) then break end
		local function f(k: number): number return buffer.readf32(b, o + k * 4) end
		p.x, p.y, p.z, p.yaw, p.pitch, p.roll = f(0), f(1), f(2), f(3), f(4), f(5)
		p.speed, p.boost, p.dashT, p.dashCd, p.hitCd = f(6), f(7), f(8), f(9), f(10)
		local v = buffer.readu8(b, o + 44)
		p.boosting = v % 2 == 1; p.human = if v >= 2 then p.human or true else nil
		for k = 1, 3 do p.st[k] = buffer.readu16(b, o + 43 + k * 2) end
		p.vx, p.vy, p.vz = buffer.readi16(b, o + 51) / 200, buffer.readi16(b, o + 53) / 200, buffer.readi16(b, o + 55) / 200
	end
end
return E
