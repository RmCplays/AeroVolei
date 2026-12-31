--!strict
-- A quadra, igual em todos os mapas: piso, rede, grade de energia, placas, arquibancada, torcida e bola.
local Malhas = require(script.Parent.Malhas)
local Mapa = require(script.Parent.Mapa)
local K = Malhas.K
local peca = Mapa.peca
local HW, HL, H, NET = 26, 36, 32, 9
local AZUL, LARANJA = Color3.fromRGB(70, 145, 255), Color3.fromRGB(255, 130, 50)
local A = {}
local pasta: Folder = nil :: any
local arq, gente, fora = Instance.new("Folder"), Instance.new("Folder"), Instance.new("Folder")
local torcida: { { any } } = {}
local textos: { any } = {}
local grade: { BasePart } = {}
local brilho: { { any } } = {} -- malha hexagonal que acende: peça, eixo, lugar da parede, brilho atual e imagens
local festa, onda = 0, { t = 9, p = Vector3.zero }
A.bola = nil :: BasePart?; A.anel = nil :: BasePart?; A.sombra = nil :: BasePart?; A.linha = nil :: BasePart?

local function tira(tam: Vector3, pos: Vector3, c: Color3, t: number)
	local p = peca(pasta, tam, CFrame.new(pos), c, Enum.Material.Neon)
	p.Transparency = t; p.CastShadow = false
	table.insert(grade, p)
end
-- paredes e teto: grade fina, azul de um lado e laranja do outro
local function paredes()
	local g = 0.09
	for _, s in { -1, 1 } do
		local c = if s < 0 then AZUL else LARANJA
		for x = -HW + 6.5, HW - 6.5, 6.5 do
			tira(Vector3.new(g, H * K, g), Vector3.new(x * K, H, s * HL * K), c, 0.72)
			tira(Vector3.new(g, g, HL * K), Vector3.new(x * K, H * K, s * HL), c, 0.8)
		end
		for y = 8, H - 8, 8 do
			tira(Vector3.new(HW * 2 * K, g, g), Vector3.new(0, y * K, s * HL * K), c, 0.72)
			for _, x in { -HW, HW } do tira(Vector3.new(g, g, HL * K), Vector3.new(x * K, y * K, s * HL), c, 0.72) end
		end
		for z = 9, HL - 9, 9 do
			for _, x in { -HW, HW } do tira(Vector3.new(g, H * K, g), Vector3.new(x * K, H, s * z * K), c, 0.72) end
			tira(Vector3.new(HW * 2 * K, g, g), Vector3.new(0, H * K, s * z * K), c, 0.8)
		end
	end
end
local function rede()
	local t, y0, y1 = 0.13, 0.55, NET - 0.2
	local c = Color3.fromRGB(226, 230, 235)
	for x = -HW + 0.9, HW - 0.9, 1.45 do
		local p = peca(pasta, Vector3.new(t, (y1 - y0) * K, t), CFrame.new(x * K, (y0 + y1) / 2 * K, 0), c); p.CastShadow = false; p.Transparency = 0.15
	end
	for y = y0 + 1.3, y1 - 0.8, 1.3 do
		local p = peca(pasta, Vector3.new((HW * 2 - 0.4) * K, t, t), CFrame.new(0, y * K, 0), c); p.CastShadow = false; p.Transparency = 0.15
	end
end
-- painéis de LED com o nome do jogo correndo
local function placas()
	local X, Z = HW + 3, HL + 3
	for _, l in { { 0, -Z, X * 2, 0 }, { 0, Z, X * 2, math.pi }, { -X, 0, Z * 2 - 2, math.pi / 2 }, { X, 0, Z * 2 - 2, -math.pi / 2 } } do
		local w = l[3] * K
		local p = peca(pasta, Vector3.new(w, 2, 0.2), CFrame.new(l[1] * K, 0.66 * K, l[2] * K) * CFrame.Angles(0, l[4], 0), Color3.fromRGB(6, 10, 20))
		p.CastShadow = false
		local g = Instance.new("SurfaceGui")
		g.Face = Enum.NormalId.Back; g.LightInfluence = 0; g.Brightness = 1; g.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud; g.PixelsPerStud = 16; g.ClipsDescendants = true
		local t = Instance.new("TextLabel")
		t.RichText = true; t.BackgroundTransparency = 1; t.TextXAlignment = Enum.TextXAlignment.Left
		t.FontFace = Font.fromEnum(Enum.Font.GothamBlack); t.TextSize = 22; t.TextColor3 = Color3.fromRGB(234, 242, 255)
		local frase = 'AERO VÔLEI   <font color="#58a6ff">◆</font>   <font color="#ff9a4a">3 TOQUES</font>   <font color="#58a6ff">◆</font>   <font color="#ffd45a">CORTADA!</font>   <font color="#58a6ff">◆</font>   '
		t.Size = UDim2.new(0, w * 16 + 1400, 1, 0); local vezes = math.ceil((w * 16 + 1400) / 380); t.Text = string.rep(frase, vezes)
		t.Parent = g; g.Parent = p
		table.insert(textos, { t, 0, vezes })
	end
end

local montada = false
function A.montar(passo: (number) -> ())
	if montada then return end
	montada = true
	pasta = Instance.new("Folder"); pasta.Name = "Arena"
	arq.Name = "Arquibancada"; gente.Name = "Torcida"; fora.Name = "Guardado"
	paredes(); rede(); placas()
	local p = Malhas.baixar("arena", function(k) passo(k * 0.3) end)
	-- piso
	local tam = Vector3.new((HW * 2 + 8) * K, 0.2, (HL * 2 + 8) * K)
	local chao = if p then Malhas.placa(tam.X, tam.Z) else nil
	if chao and p then
		chao.CFrame = CFrame.new(0, -0.1, 0); chao.Material = Enum.Material.SmoothPlastic; chao.Reflectance = 0.02; chao.CastShadow = false
		chao.TextureContent = Malhas.imagemDe(p, "piso") or chao.TextureContent
		chao.Parent = pasta
	else -- sem permissão para malhas: quadra simples
		for _, s in { -1, 1 } do
			peca(pasta, Vector3.new(tam.X, 1, tam.Z / 2), CFrame.new(0, -0.5, s * tam.Z / 4), if s < 0 then Color3.fromRGB(43, 92, 140) else Color3.fromRGB(150, 84, 40))
			for _, z in { 0.2, 12, HL } do peca(pasta, Vector3.new(HW * 2 * K, 0.06, 0.8), CFrame.new(0, 0.02, s * z * K), Color3.new(1, 1, 1)) end
		end
		peca(pasta, Vector3.new(HW * 2 * K, 1.2, 0.4), CFrame.new(0, NET * K, 0), Color3.new(1, 1, 1))
		for _, x in { -HW, HW } do peca(pasta, Vector3.new(1, NET * K + 2, 1), CFrame.new(x * K, NET * K / 2, 0), Color3.fromRGB(198, 204, 212)) end
	end
	if p then
		Mapa.por(p, pasta, nil, function(o, q)
			if o.g == "arq" then q.Parent = arq
			elseif o.g == "gente" then q.Parent = gente; q.CastShadow = false; table.insert(torcida, { q, q.CFrame, o.fase }) end
		end, function(k) passo(0.3 + k * 0.65) end)
	end
	-- bola, anel de queda, sombra e linha
	local mb = if p then Malhas.montar(p, p.h.bola) else nil
	local bola: BasePart
	if mb and p then
		bola = mb.peca; bola.Size = mb.tamanho * 2.3
		;(bola :: MeshPart).TextureContent = Malhas.imagemDe(p, "bola") or (bola :: MeshPart).TextureContent
	else
		bola = peca(pasta, Vector3.one * 2.3 * 2 * K, CFrame.new(), Color3.fromRGB(255, 244, 208)); (bola :: Part).Shape = Enum.PartType.Ball
	end
	bola.Name = "Bola"; bola.Parent = pasta; A.bola = bola
	local ma = if p then Malhas.montar(p, p.h.anel) else nil
	local anel: BasePart
	if ma then
		anel = ma.peca
	else
		anel = peca(pasta, Vector3.new(0.1, 6 * K, 6 * K), CFrame.new(), Color3.new()); (anel :: Part).Shape = Enum.PartType.Cylinder
		anel:SetAttribute("deitado", true); anel.Transparency = 0.5
	end
	anel.Color = Malhas.neon(Color3.fromRGB(255, 205, 74)); anel.Material = Enum.Material.Neon; anel.CastShadow = false; anel.Parent = pasta; A.anel = anel
	local sombra = peca(pasta, Vector3.new(0.06, 2.3 * 2 * K, 2.3 * 2 * K), CFrame.new(), Color3.new()); sombra.Shape = Enum.PartType.Cylinder; sombra.Transparency = 0.5; sombra.CastShadow = false; A.sombra = sombra
	local linha = peca(pasta, Vector3.new(0.1, 1, 0.1), CFrame.new(), Color3.new(1, 1, 1), Enum.Material.Neon); linha.Transparency = 0.7; linha.CastShadow = false; A.linha = linha
	-- hexágonos que acendem na parede perto da bola: uma imagem transparente dos dois lados de uma peça invisível
	local desenho = if p then Malhas.imagemDe(p, "hex") else nil
	if desenho then
		local lado = 18 * K
		for _, w in { { "x", -HW }, { "x", HW }, { "z", -HL }, { "z", HL }, { "y", H } } do
			local q = peca(pasta, Vector3.new(lado, lado, 0.05), CFrame.new(0, -500, 0), Color3.new()); q.Transparency = 1; q.CastShadow = false
			local ims = {}
			for i, face in { Enum.NormalId.Front, Enum.NormalId.Back } do
				local sg = Instance.new("SurfaceGui")
				sg.Face = face; sg.LightInfluence = 0; sg.Brightness = 1; sg.SizingMode = Enum.SurfaceGuiSizingMode.FixedSize; sg.CanvasSize = Vector2.new(256, 256)
				local im = Instance.new("ImageLabel")
				im.Size = UDim2.fromScale(1, 1); im.BackgroundTransparency = 1; im.ImageContent = desenho; im.ImageTransparency = 1
				im.Parent = sg; sg.Parent = q
				ims[i] = im
			end
			table.insert(brilho, { q, w[1], (w[2] :: number) * K, 1, ims })
		end
	end
	pasta.Parent = workspace
	passo(1)
end
function A.ajustar(arquibancada: boolean, plateia: boolean)
	arq.Parent = if arquibancada then workspace else fora
	gente.Parent = if arquibancada and plateia then workspace else fora
end
function A.toque(p: Vector3) onda.t = 0; onda.p = p end
function A.festejar() festa = 1 end
function A.mostrar(on: boolean)
	-- na garagem a quadra some: o avião fica sozinho na plataforma
	for _, p in { A.bola, A.sombra, A.linha, A.anel } do if p then p.LocalTransparencyModifier = if on then 0 else 1 end end
end
local PX, PZ = 18 * K / 256 * 39, 18 * K / 256 * 22.516 -- de quanto em quanto o desenho dos hexágonos se repete
-- bola: posição em studs
function A.animar(dt: number, t: number, bola: Vector3, leve: boolean)
	festa = math.max(0, festa - dt * 0.35)
	onda.t += dt
	for _, x in textos do
		-- a frase se repete: anda até uma repetição e volta, sem dar para notar
		local passo = x[1].TextBounds.X / x[3]
		x[2] = (x[2] + dt * 60) % (if passo > 300 and passo < 700 then passo else 460)
		x[1].Position = UDim2.fromOffset(-x[2], 0)
	end
	if gente.Parent == workspace then
		local ps, cf = table.create(#torcida) :: { BasePart }, table.create(#torcida) :: { CFrame }
		for i, x in torcida do
			ps[i] = x[1]
			cf[i] = x[2] + Vector3.new(0, math.abs(math.sin(t * (2 + festa * 5) + x[3] * 2.1)) * (0.035 + festa * 0.45) * K, 0)
		end
		workspace:BulkMoveTo(ps :: any, cf, Enum.BulkMoveMode.FireCFrameChanged)
	end
	local batida = math.max(0, 1 - onda.t * 1.4)
	for _, x in brilho do
		local q: BasePart, eixo: string, lugar: number = x[1], x[2], x[3]
		local v = if eixo == "x" then bola.X elseif eixo == "y" then bola.Y else bola.Z
		local d = math.abs(v - lugar) / K
		local forca = math.exp(-(d / 8) ^ 2) * 0.75 + (if d < 10 then batida * 0.5 else 0)
		if leve then forca = 0 end
		local tr = 1 - math.clamp(forca, 0, 0.9)
		if tr < 0.98 then
			local function passo(a: number, p: number): number return math.round(a / p) * p end -- anda de hexágono em hexágono: o desenho fica parado na parede
			local bx, by, bz = bola.X, bola.Y, bola.Z
			q.CFrame = if eixo == "x" then CFrame.new(lugar, passo(by, PZ), passo(bz, PX)) * CFrame.Angles(0, math.pi / 2, 0)
				elseif eixo == "z" then CFrame.new(passo(bx, PX), passo(by, PZ), lugar)
				else CFrame.new(passo(bx, PX), lugar, passo(bz, PZ)) * CFrame.Angles(math.pi / 2, 0, 0)
		end
		if math.abs(tr - x[4]) > 0.01 then for _, im in x[5] do im.ImageTransparency = tr end; x[4] = tr end
	end
end
return A
