--!strict
-- Simulação pura (sem gráficos), igual a src/sim.js. Usada pelo servidor, pelo cliente e pelos testes.
-- Os aviões são numerados a partir de 1. Os times continuam 0 (azul) e 1 (laranja).
export type Comando = { turn: number?, climb: number?, boost: boolean?, brake: boolean?, dash: boolean? }
export type Aviao = {
	id: number, team: number, slot: number, human: any, x: number, y: number, z: number,
	yaw: number, pitch: number, roll: number, speed: number, vx: number, vy: number, vz: number,
	boost: number, boosting: boolean, dashT: number, dashCd: number, hitCd: number,
	ai: any, name: string, st: { number },
	ex: { number }?, -- formato da zona de contato dos aviões da loja: raios para o lado, para cima e para a frente
}
export type Bola = { x: number, y: number, z: number, vx: number, vy: number, vz: number }
export type Evento = { e: string, x: number?, y: number?, z: number?, team: number? }
export type Config = { size: number, target: number, diff: number, touchRule: boolean }
export type Jogo = {
	cfg: Config, planes: { Aviao }, ball: Bola, score: { number }, state: string, timer: number,
	serveTo: number, touches: number, side: number, winner: number, events: { Evento }, msg: string,
	ponto: number, last: number,
}

local Sim = {}
local A = { HW = 26, HL = 36, H = 32, NET = 9, BR = 2.3, PR = 1.7, G = 11 }
Sim.A = A
local PI = math.pi
local sin, cos, atan2, sqrt, abs, max, min, clamp, floor =
	math.sin, math.cos, math.atan2, math.sqrt, math.abs, math.max, math.min, math.clamp, math.floor

local rand: () -> number = function() return math.random() end
function Sim.sorteio(f: () -> number) rand = f end

local function wrap(a: number): number return atan2(sin(a), cos(a)) end
Sim.wrap = wrap
local function sideOf(team: number): number return if team == 0 then 1 else -1 end
Sim.sideOf = sideOf

local function temTime(g: Jogo, team: number): boolean
	for _, p in g.planes do if p.team == team then return true end end
	return false
end

function Sim.resetPositions(g: Jogo)
	local n = g.cfg.size
	for _, p in g.planes do
		local s = sideOf(p.team)
		p.x = (p.slot - (n - 1) / 2) * 13; p.y = 6; p.z = -s * 27
		p.yaw = if s > 0 then 0 else PI
		p.pitch = 0; p.roll = 0; p.speed = 4; p.boost = 100
		p.vx = 0; p.vy = 0; p.vz = 0; p.dashT = 0; p.dashCd = 0; p.hitCd = 0; p.ai = {}
	end
	local s, b = sideOf(g.serveTo), g.ball
	b.x = (rand() - 0.5) * 16; b.y = 23; b.z = -s * 15; b.vx = 0; b.vy = 0; b.vz = 0
	g.touches = 0; g.side = g.serveTo
end

function Sim.makeGame(cfg: { size: number?, target: number?, diff: number?, touchRule: boolean? }?): Jogo
	local c: any = cfg or {}
	local g: Jogo = {
		cfg = { size = c.size or 1, target = c.target or 7, diff = c.diff or 1, touchRule = c.touchRule ~= false },
		planes = {}, ball = { x = 0, y = 20, z = 0, vx = 0, vy = 0, vz = 0 },
		score = { 0, 0 }, state = "countdown", timer = 3, serveTo = if rand() < 0.5 then 0 else 1,
		touches = 0, side = 0, winner = -1, events = {}, msg = "", ponto = -1, last = -1,
	}
	for team = 0, 1 do
		for i = 0, g.cfg.size - 1 do
			table.insert(g.planes, {
				id = #g.planes + 1, team = team, slot = i, human = nil, x = 0, y = 6, z = 0, yaw = 0, pitch = 0, roll = 0,
				speed = 14, vx = 0, vy = 0, vz = 0, boost = 100, boosting = false, dashT = 0, dashCd = 0, hitCd = 0,
				ai = {}, name = "", st = { 0, 0, 0 }, -- toques, cortadas, pontos
			})
		end
	end
	Sim.resetPositions(g)
	return g
end

-- partida sem bots: ficam só os aviões com jogador
function Sim.removeBots(g: Jogo)
	local ficam = {}
	for _, p in g.planes do if p.human then table.insert(ficam, p) end end
	g.planes = ficam
	for i, p in ficam do p.id = i end
	if not temTime(g, g.serveTo) then g.serveTo = 1 - g.serveTo; Sim.resetPositions(g) end
	if not (temTime(g, 0) and temTime(g, 1)) then g.cfg.target = 99 end -- treino livre
end

local function stepBall(b: Bola, dt: number)
	b.vy -= A.G * dt
	local drag = 1 - 0.12 * dt
	b.vx *= drag; b.vz *= drag
	b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt
	local r = A.BR
	if b.x > A.HW - r then b.x = A.HW - r; b.vx = -abs(b.vx) * 0.8 end
	if b.x < -A.HW + r then b.x = -A.HW + r; b.vx = abs(b.vx) * 0.8 end
	if b.z > A.HL - r then b.z = A.HL - r; b.vz = -abs(b.vz) * 0.8 end
	if b.z < -A.HL + r then b.z = -A.HL + r; b.vz = abs(b.vz) * 0.8 end
	if b.y > A.H - r then b.y = A.H - r; b.vy = -abs(b.vy) * 0.7 end
	-- rede: ponto mais próximo no plano z = 0, até a altura NET
	local dz, dy = b.z, b.y - min(b.y, A.NET)
	local d = sqrt(dz * dz + dy * dy)
	if d < r then
		local nz = if d > 1e-4 then dz / d elseif b.vz > 0 then -1 else 1
		local ny = if d > 1e-4 then dy / d else 0
		b.z += nz * (r - d); b.y += ny * (r - d)
		local vn = b.vz * nz + b.vy * ny
		if vn < 0 then b.vz -= 1.6 * vn * nz; b.vy -= 1.6 * vn * ny end
	end
end
Sim.stepBall = stepBall

export type Previsto = { t: number, x: number, y: number, z: number }
function Sim.predict(ball: Bola, seconds: number?): { Previsto }
	local b, out: { Previsto }, dt, ate = table.clone(ball), {}, 1 / 30, seconds or 4
	local t = dt
	while t <= ate do
		stepBall(b, dt)
		table.insert(out, { t = t, x = b.x, y = b.y, z = b.z })
		if b.y <= A.BR then break end
		t += dt
	end
	return out
end

local function forward(p: Aviao): (number, number, number)
	local c = cos(p.pitch)
	return sin(p.yaw) * c, sin(p.pitch), cos(p.yaw) * c
end
Sim.forward = forward

local function bound(p: Aviao)
	local r, s = A.PR, sideOf(p.team)
	local zmin = if s > 0 then -A.HL + r else r + 0.3
	local zmax = if s > 0 then -r - 0.3 else A.HL - r
	local fx, _, fz = forward(p)
	if (p.x > A.HW - r and fx > 0) or (p.x < -A.HW + r and fx < 0) then p.yaw = wrap(-p.yaw) end
	if (p.z > zmax and fz > 0) or (p.z < zmin and fz < 0) then p.yaw = wrap(PI - p.yaw) end
	p.x = clamp(p.x, -A.HW + r, A.HW - r)
	p.z = clamp(p.z, zmin, zmax)
	if p.y < r then p.y = r; if p.pitch < 0 then p.pitch = -p.pitch * 0.3 end end
	if p.y > A.H - r then p.y = A.H - r; if p.pitch > 0 then p.pitch = -p.pitch * 0.3 end end
end

local function stepPlane(p: Aviao, inp: Comando, dt: number)
	local turn, climb = clamp(inp.turn or 0, -1, 1), clamp(inp.climb or 0, -1, 1)
	p.yaw = wrap(p.yaw - turn * (if inp.brake then 3.4 else 2.5) * dt)
	p.pitch += clamp(climb * 1.15 - p.pitch, -3.2 * dt, 3.2 * dt)
	p.roll += (turn * 0.8 - p.roll) * min(1, 8 * dt)
	p.boosting = inp.boost == true and p.boost > 0
	p.boost = clamp(p.boost + (if p.boosting then -32 else 20) * dt, 0, 100)
	local target = if p.boosting then 29 elseif inp.brake then 3.5 else 15
	p.speed += clamp(target - p.speed, -38 * dt, 34 * dt)
	p.dashCd = max(0, p.dashCd - dt); p.hitCd = max(0, p.hitCd - dt); p.dashT = max(0, p.dashT - dt)
	if inp.dash and p.dashCd <= 0 then p.dashT = 0.28; p.dashCd = 1.4 end
	local fx, fy, fz = forward(p)
	local v = p.speed + (if p.dashT > 0 then 20 else 0)
	p.vx = fx * v; p.vy = fy * v; p.vz = fz * v
	p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt
	bound(p)
end
Sim.stepPlane = stepPlane

local function point(g: Jogo, team: number, why: string)
	g.score[team + 1] += 1; g.ponto = team -- ponto: quem marcou o último
	local scorer = g.planes[g.last]
	if scorer and scorer.team == team then scorer.st[3] += 1 end
	g.last = -1
	g.serveTo = 1 - team
	if not temTime(g, g.serveTo) then g.serveTo = team end -- treino sem adversário
	g.msg = why
	local a, b = g.score[1], g.score[2]
	if max(a, b) >= g.cfg.target and abs(a - b) >= 2 then
		g.state = "over"; g.winner = if a > b then 0 else 1
	else
		g.state = "point"; g.timer = 2.2
	end
	table.insert(g.events, { e = "point", team = team, x = g.ball.x, y = g.ball.y, z = g.ball.z })
end

-- até onde vai o avião numa direção. O clássico é uma bola de raio PR; os da loja são esticados, com o mesmo volume
local function alcance(p: Aviao, nx: number, ny: number, nz: number): number
	local e = p.ex
	if not e then return A.PR end
	local sy, cy, sp, cp, sr, cr = sin(p.yaw), cos(p.yaw), sin(p.pitch), cos(p.pitch), sin(p.roll), cos(p.roll)
	local f = nx * sy * cp + ny * sp + nz * cy * cp -- quanto da direção é para a frente, para o lado e para cima do avião
	local l0, c0 = nx * cy - nz * sy, -nx * sy * sp + ny * cp - nz * cy * sp
	local l, c = l0 * cr + c0 * sr, c0 * cr - l0 * sr
	local a, b, d = l / e[1], c / e[2], f / e[3]
	return 1 / sqrt(a * a + b * b + d * d)
end
Sim.alcance = alcance

-- previsao: o cliente adianta o toque na bola sem contar toques nem pontos
local function hit(g: Jogo, p: Aviao, previsao: boolean?)
	local b = g.ball
	local dx, dy, dz = b.x - p.x, b.y - p.y, b.z - p.z
	local d = sqrt(dx * dx + dy * dy + dz * dz)
	if d == 0 then d = 0.001 end
	local nx, ny, nz = dx / d, dy / d, dz / d
	local reach = A.BR + alcance(p, nx, ny, nz) + (if p.dashT > 0 then 0.9 else 0)
	if d >= reach then return end
	b.x = p.x + nx * reach; b.y = max(A.BR, p.y + ny * reach); b.z = p.z + nz * reach
	if p.hitCd > 0 then return end
	p.hitCd = 0.4
	local vn = (b.vx - p.vx) * nx + (b.vy - p.vy) * ny + (b.vz - p.vz) * nz
	local smash, s = p.dashT > 0, sideOf(p.team)
	local pow = max(-vn, 0) * 0.22 + 6 + (if smash then 9 else 0)
	b.vx = p.vx * 0.4 + nx * pow
	b.vy = p.vy * 0.4 + ny * pow
	b.vz = p.vz * 0.4 + nz * pow + s * (if smash then 9 else 5 + (if g.side == p.team then g.touches * 4 else 0))
	local spike = smash and b.y > A.NET + 4
	b.vy = if spike then min(b.vy, 2) else max(b.vy + 6, 11)
	local sp = sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz)
	if sp > 40 then b.vx *= 40 / sp; b.vy *= 40 / sp; b.vz *= 40 / sp end
	-- ajuda de mira: se vai para o adversário, garante que passe por cima da rede
	if b.vz * s > 2 and b.z * s < 0 then
		local t, need = -b.z / b.vz, A.NET + A.BR + 1.2
		if b.y + b.vy * t - 0.5 * A.G * t * t < need then b.vy = (need - b.y + 0.5 * A.G * t * t) / t end
	end
	if g.side ~= p.team then g.side = p.team; g.touches = 0 end
	g.touches += 1
	table.insert(g.events, { e = if smash then "smash" else "hit", x = b.x, y = b.y, z = b.z, team = p.team })
	if previsao then return end
	g.last = p.id; p.st[1] += 1
	if smash then p.st[2] += 1 end
	if g.cfg.touchRule and g.touches > 3 then point(g, 1 - p.team, "4 TOQUES!") end
end

local LEVEL = {
	{ think = 0.45, err = 3.2, boost = false, dash = 0.25 },
	{ think = 0.2, err = 1.4, boost = true, dash = 0.6 },
	{ think = 0.06, err = 0.3, boost = true, dash = 1 },
}

local function dist3(x: number, y: number, z: number): number return sqrt(x * x + y * y + z * z) end

function Sim.bot(g: Jogo, p: Aviao, plan: { Previsto }, dt: number): Comando
	local L, s, ai = LEVEL[g.cfg.diff + 1], sideOf(p.team), p.ai
	ai.t = (ai.t or 0) - dt
	if ai.t <= 0 or not ai.goal then
		ai.t = L.think
		local goal: any = nil
		local mine: { Previsto } = {}
		for _, q in plan do if q.z * s < -1 and q.y < 17 then table.insert(mine, q) end end
		if #mine > 0 then
			-- só o companheiro mais próximo ataca; os outros dão cobertura
			local ref = mine[floor(#mine / 2) + 1]
			local best: Aviao?, bd = nil, math.huge
			for _, o in g.planes do
				if o.team == p.team then
					local d = dist3(o.x - ref.x, o.y - ref.y, o.z - ref.z)
					if d < bd then best = o; bd = d end
				end
			end
			if best == p then
				local vel = if L.boost and p.boost > 15 then 24 else 15
				local q = mine[#mine]
				for _, m in mine do
					if dist3(m.x - p.x, m.y - p.y, m.z - s * 1.8 - p.z) / vel <= m.t then q = m; break end
				end
				goal = { x = q.x + (rand() - 0.5) * L.err * 2, y = q.y - 1.3, z = q.z - s * 1.8 + (rand() - 0.5) * L.err, t = q.t, ball = true }
			end
		end
		if not goal then
			goal = { x = (p.slot - (g.cfg.size - 1) / 2) * 14 + g.ball.x * 0.3, y = 9, z = -s * 19, t = 9, ball = false }
		end
		ai.goal = goal; ai.age = 0
	end
	local q = ai.goal
	ai.age += dt
	local b = g.ball
	local bd = dist3(b.x - p.x, b.y - p.y, b.z - p.z)
	local tx, ty, tz = q.x, q.y, q.z
	if q.ball and bd < 7 then tx = b.x; ty = b.y - 0.8; tz = b.z - s * 0.8 end -- investida final
	local dx, dy, dz = tx - p.x, ty - p.y, tz - p.z
	local h = sqrt(dx * dx + dz * dz)
	local d = sqrt(h * h + dy * dy)
	local err = wrap(atan2(dx, dz) - p.yaw)
	local inp: Comando = { turn = clamp(-err * 2.5, -1, 1), climb = clamp(atan2(dy, max(h, 1)) / 1.15, -1, 1) }
	local left = q.t - ai.age
	if q.ball then
		if (abs(err) > 0.9 and d < 14) or (bd >= 7 and d < 9 and left > 0.7) then inp.brake = true
		elseif L.boost and d / max(left, 0.1) > 15 and abs(err) < 0.7 then inp.boost = true end
		local fx, fy, fz = forward(p)
		local facing = ((b.x - p.x) * fx + (b.y - p.y) * fy + (b.z - p.z) * fz) / (if bd == 0 then 1 else bd)
		if bd < 7.5 and facing > 0.8 and p.dashCd <= 0 and rand() < L.dash * dt * 12 then inp.dash = true end
	elseif d < 9 or (abs(err) > 1 and d < 16) then
		inp.brake = true
		if d < 4 then
			inp.turn = clamp(-wrap((if s > 0 then 0 else PI) - p.yaw) * 2, -1, 1)
			inp.climb = clamp((9 - p.y) / 5, -1, 1)
		end
	end
	return inp
end

local function afastar(g: Jogo)
	local ps = g.planes
	for i = 1, #ps do
		for j = i + 1, #ps do
			local a, b = ps[i], ps[j]
			local dx, dy, dz = b.x - a.x, b.y - a.y, b.z - a.z
			local d = dist3(dx, dy, dz)
			local m = if d > 1e-4 and d < A.PR * 2.4 then alcance(a, dx / d, dy / d, dz / d) + alcance(b, dx / d, dy / d, dz / d) else 0
			if d < m then
				local k = (m - d) / d / 2
				a.x -= dx * k; a.y -= dy * k; a.z -= dz * k; b.x += dx * k; b.y += dy * k; b.z += dz * k
			end
		end
	end
end

local NADA: Comando = {}
-- inputs: { [idDoAvião] = comando }; aviões sem humano são bots
function Sim.step(g: Jogo, dt: number, inputs: { [number]: Comando })
	if g.state == "over" then return end
	if g.state == "countdown" then
		g.timer -= dt
		if g.timer <= 0 then g.state = "play"; g.msg = ""; table.insert(g.events, { e = "go" }) end
		return
	end
	if g.state == "point" then
		g.timer -= dt
		if g.timer <= 0 then Sim.resetPositions(g); g.state = "countdown"; g.timer = 2; g.msg = ""; return end
	end
	local plan: { Previsto } = if g.state == "play" then Sim.predict(g.ball) else {}
	for _, p in g.planes do
		stepPlane(p, if p.human then inputs[p.id] or NADA else Sim.bot(g, p, plan, dt), dt)
	end
	afastar(g)
	if g.state ~= "play" then return end
	stepBall(g.ball, dt)
	local now = if g.ball.z < 0 then 0 else 1
	if now ~= g.side then g.side = now; g.touches = 0 end
	for _, p in g.planes do hit(g, p); if g.state ~= "play" then return end end
	if g.ball.y <= A.BR then g.ball.y = A.BR; point(g, if g.ball.z < 0 then 1 else 0, "NO CHÃO!") end
end

-- Um passo adiantado no aparelho do jogador, até o servidor confirmar: move o avião dele e a bola,
-- mantém os outros aviões no rumo em que estão, e nunca marca ponto.
function Sim.prever(g: Jogo, dt: number, eu: number, cmd: Comando)
	if g.state ~= "play" and g.state ~= "point" then return end
	for _, p in g.planes do
		if p.id == eu then stepPlane(p, cmd, dt)
		else
			p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt
			p.hitCd = max(0, p.hitCd - dt); p.dashT = max(0, p.dashT - dt)
			bound(p)
		end
	end
	if g.state ~= "play" then return end
	afastar(g)
	if g.ball.y > A.BR then stepBall(g.ball, dt) end
	local now = if g.ball.z < 0 then 0 else 1
	if now ~= g.side then g.side = now; g.touches = 0 end
	for _, p in g.planes do hit(g, p, true) end
	if g.ball.y < A.BR then g.ball.y = A.BR end
end

return Sim
