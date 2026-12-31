--!strict
-- Monta e anima os aviões: pintura, cabine com piloto, hélice, chama do turbo e rastros.
local Comum = game:GetService("ReplicatedStorage").Comum
local Regras = require(Comum.Regras)
local Malhas = require(script.Parent.Malhas)
local Mapa = require(script.Parent.Mapa)
local K = Malhas.K
local cor = Malhas.cor
local A = {}
local HY = 0.64 -- altura do centro da cabeça do piloto

-- ---------- moldes ----------
local dados: Malhas.Dados? = nil
local moldes: { [number]: Malhas.Molde } = {}
local seta: MeshPart? = nil
function A.dados(passo: ((number) -> ())?): Malhas.Dados?
	dados = dados or Malhas.baixar("aviao", passo)
	return dados
end
local function molde(i: number): Malhas.Molde?
	local d = dados
	if not d then return nil end
	if not moldes[i] then
		local m = Malhas.montar(d, i)
		if m then moldes[i] = m end
	end
	return moldes[i]
end
function A.preparar(passo: (number) -> ())
	local d = A.dados(function(k) passo(k * 0.5) end)
	if not d then return end
	local p = d.h.pecas
	local l = { p.corpo, p.escuro, p.metal, p.anel, p.cupula, p.cubo, p.pas }
	for _, x in d.h.luzes do table.insert(l, x[1]) end
	for _, x in d.h.chamas do table.insert(l, x) end
	for i, x in l do molde(x); passo(0.5 + i / #l * 0.5) end
	seta = seta or Malhas.feita({ Vector3.new(0, 0.55, 0), Vector3.new(0.42, 0, 0), Vector3.new(0, 0, 0.42), Vector3.new(-0.42, 0, 0), Vector3.new(0, 0, -0.42), Vector3.new(0, -0.55, 0) },
		{ { 1, 3, 2 }, { 1, 4, 3 }, { 1, 5, 4 }, { 1, 2, 5 }, { 6, 2, 3 }, { 6, 3, 4 }, { 6, 4, 5 }, { 6, 5, 2 } })
end

-- ---------- pintura ----------
local texturas: { [string]: any } = {}
local ordem: { string } = {}
function A.corDe(i: number, team: number): number
	local c = if dados then dados.h.nomes.cores[i + 1][2] else nil
	return c or Regras.TIMES[team]
end
-- junta máscara (corpo, pontas, filete), pintura especial e painéis numa imagem só
local function textura(corpo: number, pontas: number, decal: number): any
	local chave = `{corpo}/{pontas}/{decal}`
	if texturas[chave] ~= nil then return texturas[chave] or nil end
	local d = dados :: Malhas.Dados
	local pd = if decal > 0 then Malhas.baixar("pintura-" .. decal) else nil
	local M, D = d.h.imagens.mascara, d.h.imagens.detalhe
	local n = M.w * M.h
	local b, mp, dp = d.b, d.base + M.px, d.base + D.px
	local mpal, dpal = d.base + M.pal, d.base + D.pal
	local lb, lp, lpal = b, 0, 0
	if pd then local L = pd.h.imagens.p; lb = pd.b; lp = pd.base + L.px; lpal = pd.base + L.pal end
	local out = buffer.create(n * 4)
	local cache: { [number]: number } = {}
	local r8 = buffer.readu8
	for i = 0, n - 1 do
		local m, t, l = r8(b, mp + i), r8(b, dp + i), if pd then r8(lb, lp + i) else 0
		local k = (m * 256 + t) * 256 + l
		local v = cache[k]
		if not v then
			local mo = mpal + m * 4
			local c = if r8(b, mo) > 128 then corpo elseif r8(b, mo + 1) > 128 then pontas else 0xf0f2f7
			local cr, cg, cb = c // 65536 % 256, c // 256 % 256, c % 256
			if pd then
				local o = lpal + l * 4
				local a = r8(lb, o + 3) / 255
				cr = cr * (1 - a) + r8(lb, o) * a; cg = cg * (1 - a) + r8(lb, o + 1) * a; cb = cb * (1 - a) + r8(lb, o + 2) * a
			end
			local o = dpal + t * 4
			v = math.floor(cr * r8(b, o) / 255 + 0.5) + math.floor(cg * r8(b, o + 1) / 255 + 0.5) * 256 + math.floor(cb * r8(b, o + 2) / 255 + 0.5) * 65536 + 0xff000000
			cache[k] = v
		end
		buffer.writeu32(out, i * 4, v)
		if i % 4096 == 0 then Malhas.folga() end
	end
	if decal > 0 then Malhas.esquecer("pintura-" .. decal) end
	local im = Malhas.imagem(out, M.w, M.h)
	texturas[chave] = im or false
	-- guarda só as últimas: cada imagem ocupa 2 MB
	table.insert(ordem, chave)
	if #ordem > 14 then texturas[table.remove(ordem, 1) :: string] = nil end
	return im
end

-- ---------- avião ----------
type No = { p: BasePart, cf: CFrame, a: string?, v: number, esc: Vector3?, pos: Vector3?, centro: Vector3?, tam: Vector3 }
export type Aviao = {
	pasta: Folder, vivo: boolean, pronto: boolean,
	mover: (cf: CFrame, t: number, dt: number, turbo: boolean, roll: number, ps: { BasePart }, cfs: { CFrame }) -> (),
	mostrar: (on: boolean) -> (), destruir: () -> (),
}
export type Config = { team: number, meu: boolean, pintura: Regras.Pintura, vitrine: boolean?, escala: number?, rastros: boolean?, luz: boolean?, sombra: boolean? }

-- sem permissão para malhas: avião de peças simples, para o jogo continuar jogável
local function simples(pasta: Folder, nos: { No }, corpo: Color3, pontas: Color3, S: number)
	local function por(tam: Vector3, pos: Vector3, c: Color3, giro: CFrame?)
		local p = Mapa.peca(pasta, tam * S, CFrame.new(), c)
		table.insert(nos, { p = p, cf = CFrame.new(pos * S) * (giro or CFrame.identity), v = 0, tam = p.Size })
		return p
	end
	por(Vector3.new(1.1, 1.1, 3.9), Vector3.new(0, 0, -0.1), corpo)
	por(Vector3.new(5, 0.14, 1.1), Vector3.new(0, 0, 0.4), corpo)
	for _, s in { -1, 1 } do por(Vector3.new(0.5, 0.16, 0.9), Vector3.new(s * 2.5, 0, 0.3), pontas) end
	por(Vector3.new(2, 0.1, 0.6), Vector3.new(0, 0.2, -1.8), corpo)
	por(Vector3.new(0.1, 1, 0.7), Vector3.new(0, 0.7, -1.8), pontas)
	local c = por(Vector3.new(0.8, 0.8, 0.8), Vector3.new(0, 0.7, 0.3), Color3.fromRGB(190, 220, 235)); c.Shape = Enum.PartType.Ball; c.Transparency = 0.4
end

function A.novo(c: Config): Aviao
	local pasta = Instance.new("Folder")
	pasta.Name = "Aviao"
	local S = K * (c.escala or 1.05)
	local fixos: { No }, helice: { No }, chama: { No }, cabine: { No } = {}, {}, {}, {}
	local trilhos: { Trail } = {}
	local luz: PointLight? = nil
	local eu: Aviao
	local vista = true
	local s = c.pintura
	local aqua = s.cockpit == 1
	local cabY, cabE = 0.41, 0.64
	local fase, periodo = math.random() * 20, 3 + math.random() * 2.5
	local ligado = false
	local giro = 0

	local function por(lista: { No }, i: number, tipo: string, tinta: number?, dupla: boolean?): (MeshPart?, No?)
		local m = molde(i)
		if not m or not eu.vivo then return nil, nil end
		local p = m.peca:Clone()
		Malhas.vestir(p, tipo, dupla)
		p.Size = m.tamanho / K * S
		p.CastShadow = false
		if tinta then p.Color = if tipo == "luz" then Malhas.neon(cor(tinta)) else cor(tinta) end
		local no: No = { p = p, cf = CFrame.new(m.centro / K * S), v = 0, tam = p.Size, centro = m.centro / K }
		table.insert(lista, no)
		p.Parent = pasta
		return p, no
	end
	local function montar()
		local d = A.dados()
		local corpo, pontas = A.corDe(s.paint, c.team), A.corDe(s.tips, c.team)
		if not d or Malhas.falhou then simples(pasta, fixos, cor(corpo), cor(pontas), S); eu.pronto = true; return end
		local h = d.h
		local tex = textura(corpo, pontas, s.decal)
		if not eu.vivo then return end
		local pc = por(fixos, if h.volta[s.decal + 1] then h.pecas.volta else h.pecas.corpo, "liso")
		if not pc then
			if eu.vivo and Malhas.falhou then simples(pasta, fixos, cor(corpo), cor(pontas), S) end
			eu.pronto = true
			return
		end
		pc.Reflectance = 0.04; pc.CastShadow = c.sombra ~= false
		if tex then pc.TextureContent = tex else pc.Color = cor(corpo) end
		por(fixos, h.pecas.escuro, "fosco", nil, true)
		por(fixos, h.pecas.metal, "metal", nil, true)
		local anel = A.corDe(s.ring, c.team)
		por(fixos, h.pecas.anel, "metal", anel)
		for _, x in h.luzes do por(fixos, x[1], "luz", x[2]) end
		if not aqua then local v = por(fixos, h.pecas.cupula, "vidro", 0xcfe6f2); if v then v.Transparency = 0.8; v.Reflectance = 0.2 end end
		por(helice, h.pecas.cubo, "metal", anel)
		por(helice, h.pecas.pas, "liso", nil, true)
		local tc = h.nomes.cores[s.turbo + 1][2] or 0xcba63f
		for i, x in h.chamas do
			local f = por(chama, x, "luz", if i == 3 then 0xffffff else tc, true)
			if f then f:SetAttribute("t", ({ 0.62, 0.3, if s.turbo == 17 then 0.88 else 0.2 })[i]); f.Transparency = 1 end
		end
		-- piloto
		local cab = h.cabines[s.cockpit + 1]
		cabY = cab.y; cabE = cab.e
		for _, n in cab.nos do
			local q, no = por(cabine, n.m, n.k, n.cor, n.d)
			if q and no then
				if n.t then q.Transparency = n.t; q.CastShadow = false end
				q.Size = q.Size * cabE
				no.tam = q.Size; no.a = n.a; no.v = n.v or 0
				local e = n.em
				if e then
					local esc = Vector3.new(e[8], e[9], e[10]); no.esc = esc; no.pos = Vector3.new(e[1], e[2], e[3]); no.cf = CFrame.new(0, 0, 0, e[4], e[5], e[6], e[7])
					q.Size = no.tam * esc
				end
			end
		end
		if not c.vitrine and seta and eu.vivo then
			local m = seta:Clone()
			m.Material = Enum.Material.Neon; m.CastShadow = false
			m.Color = Malhas.neon(if c.meu then Color3.fromRGB(109, 255, 154) else cor(Regras.TIMES[c.team]))
			if c.meu then m.Size = m.Size * Vector3.new(0.9, 1.4, 0.9) end
			m.Parent = pasta
			table.insert(fixos, { p = m, cf = CFrame.new(0, 2.4 * S, 0), v = 0, tam = m.Size })
		end
		if c.rastros and not c.vitrine then
			for _, l in { -1, 1 } do
				local a0, a1 = Instance.new("Attachment"), Instance.new("Attachment")
				local meio = Vector3.new(l * 2.55, 0.17, 0.1) * S - fixos[1].cf.Position
				a0.Position = meio + Vector3.new(0, 0.12, 0); a1.Position = meio - Vector3.new(0, 0.12, 0)
				a0.Parent = pc; a1.Parent = pc
				local t = Instance.new("Trail")
				t.Attachment0 = a0; t.Attachment1 = a1; t.Lifetime = 0.45; t.LightEmission = 0.4; t.LightInfluence = 0; t.FaceCamera = false
				t.Color = ColorSequence.new(Color3.new(1, 1, 1)); t.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 0.6), NumberSequenceKeypoint.new(1, 1) })
				t.WidthScale = NumberSequence.new(1, 2.2); t.Enabled = false; t.Parent = pc
				table.insert(trilhos, t)
			end
		end
		if c.luz then
			local a = Instance.new("Attachment"); a.Position = Vector3.new(0, 0.1, -3) * S - fixos[1].cf.Position; a.Parent = pc
			local l = Instance.new("PointLight"); l.Color = cor(tc); l.Range = 16; l.Brightness = 1.6; l.Enabled = false; l.Parent = a
			luz = l
		end
		eu.pronto = true
	end

	eu = {
		pasta = pasta, vivo = true, pronto = false,
		mover = function(cf: CFrame, t: number, dt: number, turbo: boolean, roll: number, ps: { BasePart }, cfs: { CFrame })
			if not eu.vivo then return end
			for _, n in fixos do table.insert(ps, n.p); table.insert(cfs, cf * n.cf) end
			giro += dt * 40
			local hc = cf * CFrame.new(0, 0, 2.02 * S) * CFrame.Angles(0, 0, giro)
			for _, n in helice do table.insert(ps, n.p); table.insert(cfs, hc * n.cf) end
			if turbo ~= ligado then
				ligado = turbo
				for _, n in chama do n.p.Transparency = if turbo then n.p:GetAttribute("t") :: number else 1 end
				if luz then luz.Enabled = turbo end
			end
			if turbo then
				local f = 0.8 + math.random() * 0.5
				local base = cf * CFrame.new(0, 0.12 * S, -2.12 * S) * CFrame.Angles(-math.pi / 2, 0, 0)
				for _, n in chama do
					n.p.Size = n.tam * Vector3.new(1, f, 1)
					table.insert(ps, n.p); table.insert(cfs, base * CFrame.new(n.cf.Position * Vector3.new(1, f, 1)))
				end
			end
			for _, tr in trilhos do local on = turbo or math.abs(roll) > 0.75; if tr.Enabled ~= on then tr.Enabled = on end end
			-- piloto: balanço leve, piscadas, bolhas
			local x = t + fase
			local cc = cf * CFrame.new(0, cabY * S, 0.24 * S)
			local e = cabE * S
			if not aqua then
				local pivo = CFrame.new(0, HY * e, 0)
				cc = cc * CFrame.new(0, math.sin(x * 3.1) * 0.008 * S, 0) * pivo * CFrame.fromEulerAnglesXYZ(math.sin(x * 2.3) * 0.03, math.sin(x * 0.8) * 0.13, math.sin(x * 1.7) * 0.05) * pivo:Inverse()
			end
			local p = x % periodo
			local fecha = if p < 0.16 then math.max(0.08, math.abs(p - 0.08) / 0.08) else 1
			for _, n in cabine do
				local q = n.p
				local centro = (n.centro :: Vector3) * e
				if n.esc and n.pos then
					local pos, esc, rot = n.pos, n.esc, n.cf
					if n.a == "blink" then
						local novo = n.tam * (esc * Vector3.new(1, fecha, 1))
						if math.abs(q.Size.Y - novo.Y) > 0.001 then q.Size = novo end
						esc *= Vector3.new(1, fecha, 1)
					elseif n.a == "bubble" then
						local k = (x * 0.35 + n.v) % 1
						pos = Vector3.new(pos.X + math.sin(x * 4 + n.v * 9) * 0.015, 0.22 + k * 0.45, pos.Z)
					elseif n.a == "swim" then
						pos += Vector3.new(math.sin(x * 0.9) * 0.07, math.sin(x * 1.9) * 0.025, 0)
						rot = CFrame.Angles(0, math.sin(x * 0.9 + 1.4) * 0.45 + math.sin(x * 7) * 0.07, 0) * rot
					elseif n.a == "pant" then
						pos += Vector3.new(0, math.max(0, math.sin(x * 0.7)) * math.sin(x * 9) * 0.012, 0)
					end
					table.insert(ps, q); table.insert(cfs, cc * CFrame.new(pos * e) * rot * CFrame.new(centro * esc))
				else
					table.insert(ps, q); table.insert(cfs, cc * CFrame.new(centro))
				end
			end
		end,
		mostrar = function(on: boolean)
			if on == vista then return end
			vista = on
			pasta.Parent = if on then workspace else nil
		end,
		destruir = function() eu.vivo = false; pasta:Destroy() end,
	}
	pasta.Parent = workspace
	task.spawn(function()
		local ok, erro = pcall(montar)
		if not ok then warn("[Aviao]", erro); eu.pronto = true end
	end)
	return eu
end
return A
