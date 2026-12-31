--!strict
-- Faíscas dos golpes e dos pontos.
local E = {}
E.todas = true
local base: Part? = nil
local emissores: { [string]: { any } } = {}
local function emissor(c: Color3): { any }
	local k = c:ToHex()
	if emissores[k] then return emissores[k] end
	if not base then
		local b = Instance.new("Part")
		b.Name = "Faiscas"; b.Anchored = true; b.CanCollide = false; b.CanTouch = false; b.CanQuery = false; b.Transparency = 1; b.Size = Vector3.one; b.Parent = workspace
		base = b
	end
	local a = Instance.new("Attachment"); a.Parent = base
	local e = Instance.new("ParticleEmitter")
	e.Texture = "rbxasset://textures/particles/sparkles_main.dds"; e.Color = ColorSequence.new(c:Lerp(Color3.new(1, 1, 1), 0.25))
	e.LightEmission = 1; e.LightInfluence = 0; e.Brightness = 2; e.Enabled = false; e.Rate = 0
	e.Size = NumberSequence.new({ NumberSequenceKeypoint.new(0, 1.3), NumberSequenceKeypoint.new(1, 0.2) })
	e.Lifetime = NumberRange.new(0.35, 0.85); e.Speed = NumberRange.new(16, 48); e.SpreadAngle = Vector2.new(180, 180)
	e.Acceleration = Vector3.new(0, -40, 0); e.Drag = 1.5; e.Rotation = NumberRange.new(0, 360); e.Parent = a
	emissores[k] = { a, e }
	return emissores[k]
end
-- p em studs
function E.faiscas(p: Vector3, c: Color3, n: number)
	local x = emissor(c)
	x[1].WorldPosition = p
	x[2]:Emit(if E.todas then n else math.ceil(n / 3))
end
return E
