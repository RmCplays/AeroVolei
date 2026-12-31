--!strict
-- Monta o cenário de cada mapa: peças, água, luz, céu, neve, fumaça, carros e pássaros.
local Lighting = game:GetService("Lighting")
local Malhas = require(script.Parent.Malhas)
local Ceus = require(game:GetService("ReplicatedStorage").Comum.Ceus) :: { [string]: { number } }
local K = Malhas.K
local cor = Malhas.cor
local M = {}
export type Vivo = { pasta: Folder, id: string, arquibancada: boolean, animar: (t: number) -> (), destruir: () -> () }

local function peca(pai: Instance, tam: Vector3, cf: CFrame, c: Color3, mat: Enum.Material?): Part
	local p = Instance.new("Part")
	p.Anchored = true; p.CanCollide = false; p.CanTouch = false; p.CanQuery = false
	p.TopSurface = Enum.SurfaceType.Smooth; p.BottomSurface = Enum.SurfaceType.Smooth
	p.Size = tam; p.CFrame = cf; p.Color = if mat == Enum.Material.Neon then Malhas.neon(c) else c; p.Material = mat or Enum.Material.SmoothPlastic
	p.Parent = pai
	return p
end
M.peca = peca

-- ---------- luz e céu ----------
local ceu: any, atmosfera: any, correcao: any, brilho: any = nil, nil, nil, nil
local function efeitos()
	if atmosfera then return end
	for _, x in Lighting:GetChildren() do x:Destroy() end
	ceu = Instance.new("Sky"); ceu.Parent = Lighting
	atmosfera = Instance.new("Atmosphere"); atmosfera.Parent = Lighting
	correcao = Instance.new("ColorCorrectionEffect"); correcao.Parent = Lighting
	brilho = Instance.new("BloomEffect"); brilho.Intensity = 0.22; brilho.Size = 16; brilho.Threshold = 1.5; brilho.Parent = Lighting
end
-- acha a hora e a latitude em que o sol do Roblox fica na direção pedida. Nos mapas de noite também é o sol, escondido:
-- a lua do Roblox quase não ilumina, e quem escurece é o céu de cada mapa
local horas: { [string]: { number } } = {}
local function apontar(id: string, d: Vector3)
	local h = horas[id]
	if not h then
		local melhor = -2
		h = { 12, 0 }
		for lat = -80, 80, 8 do
			Lighting.GeographicLatitude = lat
			for t = 6.5, 17.5, 0.25 do
				Lighting.ClockTime = t
				local v = Lighting:GetSunDirection():Dot(d)
				if v > melhor then melhor = v; h = { t, lat } end
			end
		end
		horas[id] = h
	end
	Lighting.ClockTime = h[1]; Lighting.GeographicLatitude = h[2]
end
function M.luz(id: string, l: any)
	efeitos()
	local noite = l.estrelas ~= nil
	apontar(id, Vector3.new(l.dir[1], l.dir[2], l.dir[3]).Unit)
	local horizonte, chao = cor(l.horizon), cor(l.chao)
	-- força medida em imagens do jogo de verdade, para dar as cores do navegador
	Lighting.Brightness = math.clamp(l.forca * (l.exposicao or 0.9) * 0.6, 1, 2) * (if id == "cidade" then 0.6 else 1)
	Lighting.OutdoorAmbient = if noite then cor(l.ceu or l.horizon):Lerp(Color3.new(), 0.45) else horizonte:Lerp(chao, 0.45):Lerp(Color3.new(), 0.5)
	Lighting.Ambient = Lighting.OutdoorAmbient:Lerp(Color3.new(), 0.35)
	Lighting.ColorShift_Top = cor(l.sol):Lerp(Color3.new(), 0.75)
	Lighting.EnvironmentDiffuseScale = 0.5
	Lighting.EnvironmentSpecularScale = 0.7
	Lighting.ExposureCompensation = 0
	ceu.Name = id; ceu.StarCount = 0
	local faces = Ceus[id]
	if faces then
		for i, k in { "SkyboxFt", "SkyboxBk", "SkyboxLf", "SkyboxRt", "SkyboxUp", "SkyboxDn" } do ceu[k] = `rbxassetid://{faces[i]}` end
	end
	ceu.CelestialBodiesShown = not noite; ceu.SunAngularSize = 7
	atmosfera.Density = if id == "espaco" then 0 else math.clamp(140 / l.fog[2], 0.2, 0.42)
	atmosfera.Offset = if noite then 0 else 0.1
	atmosfera.Color = if l.nevoa then cor(l.nevoa):Lerp(horizonte, 0.4) else horizonte
	atmosfera.Decay = if l.nevoa then cor(l.nevoa) else horizonte:Lerp(cor(l.top), 0.45)
	atmosfera.Haze = if noite then 0 else 0.3
	atmosfera.Glare = 0
	correcao.Saturation = if noite then 0.02 else 0.04
	correcao.Contrast = 0.06
end
function M.brilho(on: boolean) efeitos(); brilho.Enabled = on end
function M.sombras(on: boolean) Lighting.GlobalShadows = on end

-- ---------- peças repetidas ----------
-- coloca as peças de um pacote numa pasta. quer: filtro por objeto; cada: chamado com cada peça posta
function M.por(p: Malhas.Dados, pasta: Instance, quer: ((any) -> boolean)?, cada: ((any, BasePart) -> ())?, passo: ((number) -> ())?, vale: (() -> boolean)?)
	local objs = p.h.objetos
	local usos: { [number]: { any } } = {}
	local ordem = {}
	for _, o in objs do
		if not quer or quer(o) then
			if not usos[o.m] then usos[o.m] = {}; table.insert(ordem, o.m) end
			table.insert(usos[o.m], o)
		end
	end
	for n, i in ordem do
		if vale and not vale() then return end
		local md = Malhas.montar(p, i)
		if passo then passo(n / #ordem) end
		if md then
			for _, o in usos[i] do
				local base = md.peca:Clone()
				Malhas.vestir(base, o.k, o.d)
				local acende = base.Material == Enum.Material.Neon
				if o.cor then base.Color = if acende then Malhas.neon(cor(o.cor)) else cor(o.cor) end
				if o.img then (base :: any).TextureContent = Malhas.imagemDe(p, o.img) or (base :: any).TextureContent end
				for _, e in o.em or { { 0, 0, 0, 0, 0, 0, 1, 1, 1, 1 } } do
					local q = base:Clone()
					local esc = Vector3.new(e[8], e[9], e[10])
					q.Size = md.tamanho * esc
					q.CFrame = CFrame.new(e[1] * K, e[2] * K, e[3] * K, e[4], e[5], e[6], e[7]) * CFrame.new(md.centro * esc)
					if e[11] then q.Color = if acende then Malhas.neon(cor(e[11])) else cor(e[11]) end
					q.Parent = pasta
					if cada then cada(o, q) end
					Malhas.folga()
				end
				base:Destroy()
			end
			md.peca:Destroy()
		end
	end
end

-- ---------- detalhes vivos ----------
local function faixa(c: Color3): ColorSequence return ColorSequence.new(c) end
local function pontos(pasta: Instance, o: any)
	local cx, alto, cz = o.caixa[1] * K, o.caixa[2] * K, o.caixa[3] * K
	local cai = o.vy < 0
	local caixa = peca(pasta, Vector3.new(cx, 4, cz), CFrame.new(0, if cai then alto else 2, 0), Color3.new())
	caixa.Transparency = 1; caixa.CastShadow = false
	local vel = math.abs(o.vy) * K
	local vida = math.min(18, alto / vel)
	if vida == 18 then caixa.Size = Vector3.new(cx, alto, cz); caixa.CFrame = CFrame.new(0, alto / 2, 0) end -- lentos demais para cruzar a caixa: nascem em qualquer altura
	local e = Instance.new("ParticleEmitter")
	e.Texture = "rbxasset://textures/particles/sparkles_main.dds"
	if not o.soma then e.Texture = "rbxasset://textures/particles/smoke_main.dds" end
	e.Color = faixa(cor(o.c)); e.LightEmission = if o.soma then 1 else 0.2; e.LightInfluence = if o.soma then 0 else 1
	e.Size = NumberSequence.new(if o.soma then 0.9 else 0.7)
	e.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 1), NumberSequenceKeypoint.new(0.08, 0.15), NumberSequenceKeypoint.new(0.85, 0.15), NumberSequenceKeypoint.new(1, 1) })
	e.Speed = NumberRange.new(vel * 0.7, vel * 1.3); e.Lifetime = NumberRange.new(vida * 0.85, vida)
	e.Rate = o.n / vida; e.EmissionDirection = if cai then Enum.NormalId.Bottom else Enum.NormalId.Top
	e.SpreadAngle = Vector2.new(8, 8); e.Acceleration = Vector3.zero
	e.Shape = Enum.ParticleEmitterShape.Box; e.ShapeStyle = Enum.ParticleEmitterShapeStyle.Volume; e.ShapeInOut = Enum.ParticleEmitterShapeInOut.Outward
	e.Parent = caixa
	e:Emit(math.floor(o.n * 0.3))
end
local function fumaca(pasta: Instance, f: { number })
	local p = peca(pasta, Vector3.new(f[5], 1, f[5]), CFrame.new(f[1] * K, f[2] * K, f[3] * K), Color3.new())
	p.Transparency = 1; p.CastShadow = false
	local e = Instance.new("ParticleEmitter")
	e.Texture = "rbxasset://textures/particles/smoke_main.dds"
	e.Color = faixa(cor(f[4])); e.LightEmission = 0; e.LightInfluence = 1
	local tam = f[5] * K
	e.Size = NumberSequence.new({ NumberSequenceKeypoint.new(0, math.min(10, tam * 0.7)), NumberSequenceKeypoint.new(1, math.min(10, tam * 1.9)) })
	e.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 0.6), NumberSequenceKeypoint.new(0.7, 0.75), NumberSequenceKeypoint.new(1, 1) })
	e.Lifetime = NumberRange.new(9, 12); e.Speed = NumberRange.new(f[6] * K / 11); e.Rate = math.clamp(tam / 3, 2, 9)
	e.SpreadAngle = Vector2.new(9, 9); e.Rotation = NumberRange.new(0, 360); e.RotSpeed = NumberRange.new(-12, 12); e.Acceleration = Vector3.new(0.5, 0, 0)
	e.Parent = p
end
local function letreiro(pasta: Instance, l: any)
	local e = l.em
	local w, h = l.w * K, l.w * K * 0.24
	-- as letras olham para a frente do cartaz (+z no jogo do navegador)
	local cf = CFrame.new(e[1] * K, e[2] * K, e[3] * K, e[4], e[5], e[6], e[7])
	local p = peca(pasta, Vector3.new(w, h, 0.3), cf, Color3.fromRGB(12, 14, 22))
	p.Transparency = 0.25; p.CastShadow = false
	local g = Instance.new("SurfaceGui")
	g.Face = Enum.NormalId.Back; g.LightInfluence = 0; g.Brightness = 1.3; g.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud; g.PixelsPerStud = 20
	local t = Instance.new("TextLabel")
	t.Size = UDim2.fromScale(1, 1); t.BackgroundTransparency = 1; t.Text = l.t; t.TextScaled = true; t.TextColor3 = cor(l.c)
	t.FontFace = Font.fromEnum(Enum.Font.GothamBlack)
	t.Parent = g; g.Parent = p
end
type Movel = { p: { BasePart }, f: (t: number, out: { CFrame }) -> () }
local function carros(pasta: Instance, n: number): Movel
	local ruas = { -180, -140, -100, -60, 60, 100, 140, 180 }
	local r = Random.new(9)
	local lista, ps = {}, {}
	for _ = 1, n do
		table.insert(lista, { k = ruas[r:NextInteger(1, 8)], eixo = r:NextNumber() < 0.5, p0 = r:NextNumber(-200, 200), v = r:NextNumber(9, 17), s = if r:NextNumber() < 0.5 then 1 else -1 })
		local tinta = Color3.fromRGB(58, 64, 82)
		for _, x in { { Vector3.new(1.9, 0.8, 4.2), tinta }, { Vector3.new(1.6, 0.7, 2.1), Color3.fromRGB(18, 22, 31) }, { Vector3.new(1.7, 0.25, 0.15), Color3.fromRGB(255, 242, 208) }, { Vector3.new(1.7, 0.22, 0.15), Color3.fromRGB(255, 42, 24) } } do
			local p = peca(pasta, (x[1] :: Vector3) * K, CFrame.new(0, -500, 0), x[2] :: Color3)
			p.CastShadow = false
			table.insert(ps, p)
		end
		for i = #ps - 1, #ps do ps[i].Material = Enum.Material.Neon; ps[i].Color = Malhas.neon(ps[i].Color) end
	end
	local dentro = { CFrame.new(0, 0, 0), CFrame.new(0, 0.65 * K, -0.2 * K), CFrame.new(0, 0.05 * K, 2.1 * K), CFrame.new(0, 0.05 * K, -2.1 * K) }
	return { p = ps, f = function(t, out)
		for _, c in lista do
			local p = (c.p0 + t * c.v * c.s + 200) % 400 - 200
			local lado = c.k + c.s * 2.6 * (if c.eixo then 1 else -1)
			local cf = if c.eixo then CFrame.new(lado * K, -0.55 * K, p * K) * CFrame.Angles(0, if c.s > 0 then 0 else math.pi, 0)
				else CFrame.new(p * K, -0.55 * K, lado * K) * CFrame.Angles(0, c.s * math.pi / 2, 0)
			for i = 1, 4 do table.insert(out, cf * dentro[i]) end
		end
	end }
end
local function passaros(pasta: Instance, n: number, c: Color3): Movel?
	local asa = Malhas.feita({ Vector3.new(-1.3, -0.1, 0.65), Vector3.new(-1.3, -0.1, -0.65), Vector3.new(1.3, 0.1, -0.35) }, { { 1, 3, 2 } })
	if not asa then return nil end
	asa.DoubleSided = true; asa.CastShadow = false; asa.Color = c; asa.Material = Enum.Material.Plastic
	local r = Random.new(4)
	local ps, lista = {}, {}
	for i = 1, n do
		lista[i] = { cx = r:NextNumber(-90, 90), cz = r:NextNumber(-90, 90), raio = r:NextNumber(60, 130), y = r:NextNumber(76, 105), v = r:NextNumber(0.05, 0.12) * (if i % 2 == 0 then 1 else -1), f = r:NextNumber(0, 6.28) }
		for _ = 1, 2 do local a = asa:Clone(); a.Parent = pasta; table.insert(ps, a) end
	end
	asa:Destroy()
	return { p = ps, f = function(t, out)
		for _, b in lista do
			local a = b.f + t * b.v
			local pos = Vector3.new(b.cx + math.cos(a) * b.raio, b.y + math.sin(a * 3) * 3, b.cz + math.sin(a) * b.raio) * K
			local frente = Vector3.new(-math.sin(a), 0, math.cos(a)) * (if b.v > 0 then 1 else -1)
			local cf = CFrame.lookAlong(pos, frente)
			local bate = math.sin(t * 7 + b.f * 5) * 0.6
			table.insert(out, cf * CFrame.Angles(0, 0, bate) * CFrame.new(1.3, 0, 0) * CFrame.Angles(0, math.pi, 0))
			table.insert(out, cf * CFrame.Angles(0, 0, -bate) * CFrame.new(-1.3, 0, 0))
		end
	end }
end
local function agua(a: any, fundo: boolean)
	local t = workspace.Terrain
	t.WaterColor = cor(a.raso):Lerp(cor(a.fundo), if fundo then 0.35 else 0.7)
	t.WaterTransparency = if fundo then 0.55 else 0.05
	t.WaterReflectance = 0.6; t.WaterWaveSize = 0.18; t.WaterWaveSpeed = 9
	local topo = a.y * K
	for x = -3, 3, 2 do for z = -3, 3, 2 do
		t:FillBlock(CFrame.new(x * 212, topo - 6, z * 212), Vector3.new(424, 12, 424), Enum.Material.Water)
		Malhas.folga()
	end end
end

-- monta o mapa inteiro. detalhe: 0, 1 ou 2. Devolve nil se foi cancelado
function M.montar(id: string, detalhe: number, passo: (number) -> (), vale: () -> boolean): Vivo?
	local p = Malhas.baixar("mapa-" .. id, function(k) passo(k * 0.3) end)
	if not p or not vale() then return nil end
	local h = p.h
	local pasta = Instance.new("Folder")
	pasta.Name = "Mapa"
	local moveis: { Movel } = {}
	local antena: { { any } }, barco: { { any } } = {}, {}
	local nuvens = 0
	M.por(p, pasta, function(o)
		if detalhe == 0 and o.k == "capim" then return false end
		return true
	end, function(o, q)
		if o.k == "nuvem" then nuvens += 1; if detalhe == 0 and nuvens % 2 == 0 then q:Destroy(); return end end
		if o.anda == "antena" then table.insert(antena, { q, q.CFrame })
		elseif o.anda then table.insert(barco, { q, q.CFrame, o.anda }) end
		if detalhe < 2 and q.Size.Magnitude < 6 then q.CastShadow = false end
	end, function(k) passo(0.3 + k * 0.7) end, vale)
	if not vale() then pasta:Destroy(); return nil end
	if h.pontos then
		local o = h.pontos
		if detalhe == 0 then o = table.clone(o); o.n = o.n * 0.35 end
		pontos(pasta, o)
	end
	for _, f in h.fumaca or {} do fumaca(pasta, f) end
	for _, l in h.letreiros or {} do letreiro(pasta, l) end
	if id == "cidade" then table.insert(moveis, carros(pasta, ({ [0] = 20, 45, 80 })[detalhe])) end
	if h.passaros and detalhe > 0 then
		local b = passaros(pasta, h.passaros, if id == "oceano" or id == "ilha" then Color3.fromRGB(235, 239, 242) else Color3.fromRGB(44, 51, 61))
		if b then table.insert(moveis, b) end
	end
	if h.luz.estrelas and h.arquibancada or id == "espaco" then
		-- à noite os refletores iluminam mesmo a quadra
		for _, x in { -30, 30 } do for _, z in { -45, 0, 45 } do
			local l = peca(pasta, Vector3.one, CFrame.new(x, 46, z), Color3.new()); l.Transparency = 1; l.CastShadow = false
			local pl = Instance.new("PointLight"); pl.Range = 60; pl.Brightness = 1.6; pl.Color = Color3.fromRGB(255, 243, 222); pl.Shadows = false; pl.Parent = l
		end end
	end
	workspace.Terrain:Clear()
	pasta.Parent = workspace
	if h.agua then agua(h.agua, id == "ilha") end
	M.luz(id, h.luz)
	local ps: { BasePart } = {}
	for _, x in antena do table.insert(ps, x[1]) end
	for _, x in barco do table.insert(ps, x[1]) end
	for _, m in moveis do table.move(m.p, 1, #m.p, #ps + 1, ps) end
	local vivo = true
	return {
		pasta = pasta, id = id, arquibancada = h.arquibancada == true,
		animar = function(t: number)
			if #ps == 0 or not vivo then return end
			local out = table.create(#ps) :: { CFrame }
			if #antena > 0 then
				local eixo = CFrame.new(0, 0, -104 * K)
				local g = eixo * CFrame.Angles(0, t * 0.7, 0) * eixo:Inverse()
				for _, x in antena do table.insert(out, g * x[2]) end
			end
			for _, x in barco do
				local g = if x[3] == "navio" then CFrame.new(0, math.sin(t / 1.9) * 0.35 * K, 0) * CFrame.Angles(0, 0, math.sin(t / 2.6) * 0.006) else CFrame.new(0, math.sin(t / 0.9) * 0.2 * K, 0)
				table.insert(out, g * x[2])
			end
			for _, m in moveis do m.f(t, out) end
			workspace:BulkMoveTo(ps :: any, out, Enum.BulkMoveMode.FireCFrameChanged)
		end,
		destruir = function() vivo = false; pasta:Destroy() end,
	}
end
return M
