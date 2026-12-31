--!strict
-- Baixa os modelos do servidor e os transforma em peças do Roblox, aos poucos, sem travar a tela.
-- O Roblox limita quanta malha pode estar aberta ao mesmo tempo: aqui é montada uma por vez e, pronta, vira conteúdo fechado.
local AssetService = game:GetService("AssetService")
local EncodingService = game:GetService("EncodingService")
local HttpService = game:GetService("HttpService")
local Comum = game:GetService("ReplicatedStorage").Comum
local Pacote = require(Comum.Pacote)
local Rede = require(Comum.Rede)
local M = {}
M.K = 2 -- tamanho de uma unidade do jogo em studs
M.fatia = 0.008 -- quanto trabalho cabe em cada quadro; a tela de abertura e a cortina aumentam
M.falhou = nil :: string? -- motivo, se o Roblox não deixar criar malhas
M.montadas = 0
M.tortas = {} :: { string } -- peças que o Roblox mediu diferente do que o arquivo diz: sairiam esticadas (os testes e a prova conferem)
export type Dados = Pacote.Pacote
export type Opcoes = { uv: boolean?, dupla: boolean? }

local inicio = os.clock()
-- devolve o controle ao jogo quando a fatia de tempo deste quadro acabou
function M.folga()
	if os.clock() - inicio > M.fatia then task.wait(); inicio = os.clock() end
end
-- um trabalho por vez: malhas abertas ao mesmo tempo estouram o limite de memória
local ocupado = false
local function sozinho<T>(f: () -> T): T
	while ocupado do task.wait() end
	ocupado = true
	local ok, r = pcall(f)
	ocupado = false
	if not ok then error(r, 0) end
	return r
end

-- ---------- download ----------
local canais: any = nil
local pacotes: { [string]: Dados } = {}
local baixando: { [string]: boolean } = {}
local function parte(nome: string, i: number): (buffer?, number)
	canais = canais or Rede.pegar()
	for tentativa = 1, 5 do
		local ok, b, n = pcall(function() return canais.Buscar:InvokeServer("pacote", nome, i) end)
		if ok and b then return b, n end
		task.wait(tentativa * 0.5)
	end
	return nil, 0
end
function M.baixar(nome: string, passo: ((number) -> ())?): Dados?
	while baixando[nome] do task.wait() end
	if pacotes[nome] then return pacotes[nome] end
	baixando[nome] = true
	local p1, n = parte(nome, 1)
	local partes: { [number]: buffer } = {}
	if p1 then
		partes[1] = p1
		local prontos, proxima, vivos = 1, 2, 0
		local perdeu = false
		for _ = 1, 4 do
			vivos += 1
			task.spawn(function()
				while proxima <= n and not perdeu do
					local i = proxima; proxima += 1
					local b = parte(nome, i)
					if not b then perdeu = true; break end
					partes[i] = b; prontos += 1
					if passo then (passo :: any)(prontos / n) end
				end
				vivos -= 1
			end)
		end
		while vivos > 0 do task.wait() end
		if not perdeu then
			local tam = 0
			for i = 1, n do tam += buffer.len(partes[i]) end
			local z, o = buffer.create(tam), 0
			for i = 1, n do buffer.copy(z, o, partes[i]); o += buffer.len(partes[i]) end
			local ok, r = pcall(function()
				return Pacote.abrir(EncodingService:DecompressBuffer(z, Enum.CompressionAlgorithm.Zstd), function(t) return HttpService:JSONDecode(t) end)
			end)
			if ok then pacotes[nome] = r else warn("[Malhas]", nome, r) end
		end
	end
	baixando[nome] = nil
	return pacotes[nome]
end
function M.esquecer(nome: string) pacotes[nome] = nil end

-- ---------- conteúdo fechado ----------
-- guarda a malha ou imagem pronta fora do limite de edição; se o Roblox não deixar, continua usando a original
local function fechar(obj: any): any
	local ok, res, c = pcall(function() return (AssetService :: any):CreateDataModelContentAsync(Content.fromObject(obj)) end)
	if ok and res == Enum.CreateContentResult.Success and c then
		obj:Destroy()
		return c
	end
	return Content.fromObject(obj)
end
local function falha(motivo: any)
	if not M.falhou then M.falhou = tostring(motivo); warn("[Malhas] sem permissão ou memória para criar malhas:", motivo) end
end

-- ---------- malhas ----------
local function molde(em: any): MeshPart?
	local ok, p = pcall(function()
		return AssetService:CreateMeshPartAsync(fechar(em), { CollisionFidelity = Enum.CollisionFidelity.Box, RenderFidelity = Enum.RenderFidelity.Precise } :: any)
	end)
	if not ok then falha(p); return nil end
	local m = p :: MeshPart
	m.Anchored = true; m.CanCollide = false; m.CanTouch = false; m.CanQuery = false; m.Massless = true
	m.Material = Enum.Material.SmoothPlastic; m.Color = Color3.new(1, 1, 1)
	return m
end
local function nova(): any
	local ok, em = pcall(function() return AssetService:CreateEditableMesh() end)
	if not ok or not em then falha(if ok then "sem memória" else em); return nil end
	return em
end
export type Molde = { peca: MeshPart, centro: Vector3, tamanho: Vector3 }
-- malha i (a partir de 0) do pacote. O centro da peça é o centro da caixa dela
function M.montar(p: Dados, i: number): Molde?
	if M.falhou then return nil end
	return sozinho(function(): Molde?
		local m, b, base = p.h.malhas[i + 1], p.b, p.base
		local em = nova()
		if not em then return nil end
		local K = M.K
		local sx, sy, sz = m.s[1] * K, m.s[2] * K, m.s[3] * K
		local vs, ns, cs, us = table.create(m.v), table.create(m.v), nil :: any, nil :: any
		local nu: { [number]: number }, cu: { [number]: number } = {}, {}
		local ps, no = base + m.p, base + m.n
		for v = 0, m.v - 1 do
			local o = ps + v * 6
			vs[v + 1] = em:AddVertex(Vector3.new((buffer.readu16(b, o) / 65535 - 0.5) * sx, (buffer.readu16(b, o + 2) / 65535 - 0.5) * sy, (buffer.readu16(b, o + 4) / 65535 - 0.5) * sz))
			o = no + v * 3
			local x, y, z = buffer.readi8(b, o), buffer.readi8(b, o + 1), buffer.readi8(b, o + 2)
			local k = (x + 128) * 65536 + (y + 128) * 256 + z + 128
			local id = nu[k]
			if not id then id = em:AddNormal(Vector3.new(x / 127, y / 127, z / 127)); nu[k] = id end
			ns[v + 1] = id
			if v % 256 == 0 then M.folga() end
		end
		if m.c then
			cs = table.create(m.v)
			local co = base + m.c
			for v = 0, m.v - 1 do
				local o = co + v * 3
				local x, y, z = buffer.readu8(b, o), buffer.readu8(b, o + 1), buffer.readu8(b, o + 2)
				local k = x * 65536 + y * 256 + z
				local id = cu[k]
				if not id then id = em:AddColor(Color3.fromRGB(x, y, z), 1); cu[k] = id end
				cs[v + 1] = id
				if v % 512 == 0 then M.folga() end
			end
		end
		if m.u then
			us = table.create(m.v)
			local uo = base + m.u
			for v = 0, m.v - 1 do
				us[v + 1] = em:AddUV(Vector2.new(buffer.readf32(b, uo + v * 8), buffer.readf32(b, uo + v * 8 + 4)))
				if v % 512 == 0 then M.folga() end
			end
		end
		local io = base + m.i
		for t = 0, m.t - 1 do
			local o = io + t * 6
			local x, y, z = buffer.readu16(b, o) + 1, buffer.readu16(b, o + 2) + 1, buffer.readu16(b, o + 4) + 1
			if x ~= y and y ~= z and x ~= z then
				local f = em:AddTriangle(vs[x], vs[y], vs[z])
				if f then
					em:SetFaceNormals(f, { ns[x], ns[y], ns[z] })
					if cs then em:SetFaceColors(f, { cs[x], cs[y], cs[z] }) end
					if us then em:SetFaceUVs(f, { us[x], us[y], us[z] }) end
				end
			end
			if t % 128 == 0 then M.folga() end
		end
		local peca = molde(em)
		if not peca then return nil end
		M.montadas += 1
		local dif = peca.Size - Vector3.new(sx, sy, sz)
		if math.max(math.abs(dif.X), math.abs(dif.Y), math.abs(dif.Z)) > 0.06 then table.insert(M.tortas, `malha {i}: {peca.Size} em vez de {Vector3.new(sx, sy, sz)}`) end
		return { peca = peca, centro = Vector3.new(m.o[1] + m.s[1] / 2, m.o[2] + m.s[2] / 2, m.o[3] + m.s[3] / 2) * K, tamanho = Vector3.new(sx, sy, sz) }
	end)
end
-- malha solta feita de listas: pontos em studs, já centrados. faces: índices a partir de 1
function M.feita(pontos: { Vector3 }, faces: { { number } }, uvs: { Vector2 }?, cores: { { any } }?): MeshPart?
	if M.falhou then return nil end
	return sozinho(function(): MeshPart?
		local em = nova()
		if not em then return nil end
		local vs, us = {}, {}
		for i, p in pontos do vs[i] = em:AddVertex(p) end
		if uvs then for i, u in uvs do us[i] = em:AddUV(u) end end
		local cs = {}
		if cores then for i, c in cores do cs[i] = em:AddColor(c[1], c[2]) end end
		for _, f in faces do
			local id = em:AddTriangle(vs[f[1]], vs[f[2]], vs[f[3]])
			if uvs then em:SetFaceUVs(id, { us[f[1]], us[f[2]], us[f[3]] }) end
			if cores then em:SetFaceColors(id, { cs[f[1]], cs[f[2]], cs[f[3]] }) end
		end
		return molde(em)
	end)
end
-- placa deitada com imagem: canto -x,-z é o começo da imagem. Um ponto escondido embaixo dá espessura à peça
function M.placa(w: number, h: number): MeshPart?
	local x, z = w / 2, h / 2
	return M.feita({ Vector3.new(-x, 0.1, -z), Vector3.new(x, 0.1, -z), Vector3.new(x, 0.1, z), Vector3.new(-x, 0.1, z), Vector3.new(0, -0.1, 0) },
		{ { 1, 4, 3 }, { 1, 3, 2 }, { 1, 2, 5 } }, { Vector2.new(0, 0), Vector2.new(1, 0), Vector2.new(1, 1), Vector2.new(0, 1), Vector2.new(0.5, 0.5) })
end

-- ---------- imagens ----------
function M.imagem(px: buffer, w: number, h: number): any
	if M.falhou then return nil end
	return sozinho(function(): any
		local ok, im = pcall(function() return AssetService:CreateEditableImage({ Size = Vector2.new(w, h) }) end)
		if not ok or not im then falha(if ok then "sem memória para imagens" else im); return nil end
		im:WritePixelsBuffer(Vector2.zero, Vector2.new(w, h), px)
		return fechar(im)
	end)
end
local prontas: { [Dados]: { [string]: any } } = {}
function M.imagemDe(p: Dados, nome: string): any
	local t = prontas[p]
	if not t then t = {}; prontas[p] = t end
	if t[nome] == nil then
		local px, w, h = Pacote.pixels(p, nome)
		t[nome] = M.imagem(px, w, h) or false
	end
	return t[nome] or nil
end

-- ---------- aparência ----------
function M.cor(n: number): Color3 return Color3.fromRGB(n // 65536 % 256, n // 256 % 256, n % 256) end
-- o material que brilha (Neon) multiplica a cor por uns 4: laranja vira amarelo e azul vira ciano (visto no jogo de verdade).
-- Escurecendo antes, a cor final sai igual à do navegador. Quem não tem cor, como as lâmpadas, continua forte
function M.neon(c: Color3): Color3
	local function lin(v: number): number return v ^ 2.2 end
	local r, g, b = lin(c.R), lin(c.G), lin(c.B)
	local alto, baixo = math.max(r, g, b), math.min(r, g, b)
	local forca = 0.6 - 0.33 * (if alto > 0 then (alto - baixo) / alto else 0)
	local cinza = (r + g + b) / 3 * 0.12
	local function sai(v: number): number return math.clamp((v * 0.88 + cinza) * forca, 0, 1) ^ (1 / 2.2) end
	return Color3.new(sai(r), sai(g), sai(b))
end
-- traduz o tipo de superfície do jogo do navegador para o Roblox
function M.vestir(p: MeshPart, tipo: string, dupla: boolean?)
	p.DoubleSided = dupla == true
	if tipo == "fosco" or tipo == "capim" or tipo == "predio" then p.Material = Enum.Material.Plastic
	elseif tipo == "metal" then p.Reflectance = 0.12
	elseif tipo == "vidro" then p.Transparency = 0.45; p.Reflectance = 0.15; p.CastShadow = false
	elseif tipo == "gelo" then p.Reflectance = 0.1
	elseif tipo == "luz" or tipo == "lava" then p.Material = Enum.Material.Neon; p.CastShadow = false
	elseif tipo == "nuvem" then p.CastShadow = false
	elseif tipo == "poca" then p.Transparency = 0.7; p.Reflectance = 0.25; p.CastShadow = false
	elseif tipo == "anel" then p.Transparency = 0.35; p.CastShadow = false; p.DoubleSided = true
	elseif tipo == "planeta" then p.CastShadow = false end
	if tipo == "capim" then p.CastShadow = false end
end
return M
