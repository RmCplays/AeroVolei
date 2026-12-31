--!strict
-- Câmera: na bola ou atrás do avião, garagem do menu, replay e a visão aberta para dois no mesmo aparelho.
local Sim = require(game:GetService("ReplicatedStorage").Comum.Sim)
local K = require(script.Parent.Malhas).K
local C = {}
local A = Sim.A
local cam = workspace.CurrentCamera
local pos = Vector3.new(0, 14, -40) -- em unidades do jogo
local u = { yaw = 0, pitch = 0, blend = 1 }
local g = { y = 3.6, z = 23, l = 0.35 }
local function ir(p: Vector3, alvo: Vector3, fov: number)
	cam = workspace.CurrentCamera
	if cam.CameraType ~= Enum.CameraType.Scriptable then cam.CameraType = Enum.CameraType.Scriptable end
	if cam.FieldOfView ~= fov then cam.FieldOfView = fov end
	if (p - alvo).Magnitude < 0.01 then return end
	local cf = CFrame.lookAt(p * K, alvo * K)
	cam.CFrame = cf
	cam.Focus = CFrame.new(alvo * K)
end
local function frente(yaw: number, pitch: number): Vector3
	local c = math.cos(pitch)
	return Vector3.new(math.sin(yaw) * c, math.sin(pitch), math.cos(yaw) * c)
end
C.frente = frente
function C.reposicionar(p: Vector3, team: number, yaw: number)
	pos = Vector3.new(p.X, 14, p.Z - Sim.sideOf(team) * 14)
	u.yaw = yaw; u.pitch = 0; u.blend = 1
end
-- atrás do avião: acompanha sem atraso e gira suave em volta dele, inclusive nos quiques
function C.atras(p: Vector3, yaw: number, pitch: number, dt: number)
	u.yaw += Sim.wrap(yaw - u.yaw) * (1 - math.exp(-dt * 5))
	u.pitch += (pitch * 0.5 - u.pitch) * (1 - math.exp(-dt * 4))
	local d = frente(u.yaw, u.pitch)
	local alvo = Vector3.new(p.X - d.X * 13, math.max(2.2, p.Y - d.Y * 13 + 4.6), p.Z - d.Z * 13)
	u.blend = math.min(1, u.blend + dt * 2.5) -- transição curta vindo da câmera na bola
	pos = pos:Lerp(alvo, u.blend)
	ir(pos, Vector3.new(p.X + d.X * 12, p.Y + d.Y * 12 + 1.6, p.Z + d.Z * 12), 68)
end
function C.naBola(p: Vector3, team: number, bola: Vector3, dt: number)
	local o = bola - p + Vector3.new(0, 0, Sim.sideOf(team) * 5) -- evita a câmera girar quando a bola está bem em cima
	local plano = math.max(0.001, math.sqrt(o.X * o.X + o.Z * o.Z))
	local y = p.Y + 5.5
	y = math.max(2.5, y - math.max(0, o.Y) * 0.25)
	pos = pos:Lerp(Vector3.new(p.X - o.X / plano * 13, y, p.Z - o.Z / plano * 13), 1 - math.exp(-dt * 9))
	local d = pos - bola
	if d.Magnitude < 8 and d.Magnitude > 0.01 then pos = bola + d.Unit * 8 end -- a bola não pode tapar a tela
	ir(pos, bola:Lerp(p, 0.4), 68)
	u.yaw = math.atan2(bola.X - p.X, bola.Z - p.Z); u.pitch = 0; u.blend = 0
end
local function largura(): number
	local v = workspace.CurrentCamera.ViewportSize
	return v.X / math.max(1, v.Y)
end
function C.geral()
	local far = math.max(1, 1.75 / largura())
	pos = Vector3.new(54 * far, 40 * far, 0)
	ir(pos, Vector3.new(0, 4, 0), 68)
end
-- dois jogadores no mesmo aparelho: de lado, perto o bastante para ver os dois e a bola
function C.dois(a: Vector3, b: Vector3, bola: Vector3, dt: number)
	local z0, z1 = math.min(a.Z, b.Z, bola.Z), math.max(a.Z, b.Z, bola.Z)
	local meio = (z0 + z1) / 2
	local abre = math.clamp((z1 - z0) * 0.62 / math.min(1.78, largura()) * 1.2, 26, 62)
	local alto = math.max(a.Y, b.Y, bola.Y)
	local alvo = Vector3.new(A.HW * 0.35 + abre, 9 + abre * 0.42, meio * 0.9)
	pos = pos:Lerp(alvo, 1 - math.exp(-dt * 3))
	ir(pos, Vector3.new(-2, 5 + alto * 0.18, pos.Z), 60)
end
-- garagem: câmera baixa, de frente; ao trocar de aba ela desliza até o novo ponto. O avião fica à direita do painel
function C.garagem(aba: string, dt: number)
	local largo = largura() > 1.25
	local y, z, l = 3.6, 23, 0.35
	if aba == "decal" then y, z, l = 17, 17, -0.1 elseif aba == "cockpit" then y, z, l = 5, 15.5, 0.5 elseif aba ~= "" then y, z, l = 7, 23, 0 end
	local k = 1 - math.exp(-dt * 5)
	g.y += (y - g.y) * k; g.z += (z - g.z) * k; g.l += (l - g.l) * k
	local lado = if largo then -g.z * 0.116 * math.min(1.25, largura() / 1.78) else 0
	pos = Vector3.new(lado, 60 + g.y, g.z * (if largo then 1 else 1.5))
	ir(pos, Vector3.new(lado, (if largo then 60 else 57.5) + g.l, 0), 40)
end
return C
