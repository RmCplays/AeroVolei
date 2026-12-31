--!strict
-- Monta e anima os aviões: pintura, cabine com piloto, hélice, chama do turbo e rastros.
local Comum = game:GetService("ReplicatedStorage").Comum
local Regras = require(Comum.Regras)
local Catalogo = require(Comum.Catalogo)
local Particulas = require(Comum.Particulas) :: { [string]: number }
local Malhas = require(script.Parent.Malhas)
local Mapa = require(script.Parent.Mapa)
local K = Malhas.K
local cor = Malhas.cor
local A = {}
local HY = 0.64 -- altura do centro da cabeça do piloto

-- ---------- moldes ----------
-- o avião clássico e seus pilotos vêm num pacote só; cada avião e piloto da loja tem o seu, baixado quando aparece
local dados: Malhas.Dados? = nil
local moldes: { [string]: { [number]: Malhas.Molde } } = {}
local usados: { string } = {}
local seta: MeshPart? = nil
function A.dados(passo: ((number) -> ())?): Malhas.Dados?
	dados = dados or Malhas.baixar("aviao", passo)
	return dados
end
local function pacote(nome: string): Malhas.Dados?
	local i = table.find(usados, nome)
	if i then table.remove(usados, i) end
	table.insert(usados, nome)
	-- guarda os últimos; os aviões já montados continuam na tela mesmo sem o molde
	if #usados > 16 then
		local velho = table.remove(usados, 1) :: string
		for _, m in moldes[velho] or {} do m.peca:Destroy() end
		moldes[velho] = nil; Malhas.esquecer(velho)
	end
	return Malhas.baixar(nome)
end
local function molde(d: Malhas.Dados, nome: string, i: number): Malhas.Molde?
	local l = moldes[nome]
	if not l then l = {}; moldes[nome] = l end
	if not l[i] then
		local m = Malhas.montar(d, i)
		if m then l[i] = m end
	end
	return l[i]
end
function A.preparar(passo: (number) -> ())
	local d = A.dados(function(k) passo(k * 0.5) end)
	if not d then return end
	local p = d.h.pecas
	local l = { p.corpo, p.escuro, p.metal, p.anel, p.cupula, p.cubo, p.pas }
	for _, x in d.h.luzes do table.insert(l, x[1]) end
	for _, x in d.h.chamas do table.insert(l, x) end
	for i, x in l do molde(d, "aviao", x); passo(0.5 + i / #l * 0.5) end
	seta = seta or Malhas.feita({ Vector3.new(0, 0.55, 0), Vector3.new(0.42, 0, 0), Vector3.new(0, 0, 0.42), Vector3.new(-0.42, 0, 0), Vector3.new(0, 0, -0.42), Vector3.new(0, -0.55, 0) },
		{ { 1, 3, 2 }, { 1, 4, 3 }, { 1, 5, 4 }, { 1, 2, 5 }, { 6, 2, 3 }, { 6, 3, 4 }, { 6, 4, 5 }, { 6, 5, 2 } })
end

-- ---------- pintura ----------
-- Tinta: uma cor só, ou várias espalhadas por um desenho (degradê, purpurina, estrelas...)
type Tinta = { id: string, c: { number }, t: string? }
local BRILHO = { liso = 0.04, metal = 0.18, brilho = 0.12, estrelas = 0.08, veios = 0.06, camaleao = 0.2, cromo = 0.45, holo = 0.24, ouro = 0.32 } :: { [string]: number }
local function tinta(i: number, team: number): Tinta
	local x = Catalogo.cores[i + 1]
	if x.c then return { id = "c" .. i, c = x.c, t = x.t } end
	local h = x.h or Regras.TIMES[team]
	return { id = "h" .. h, c = { h } }
end
function A.corDe(i: number, team: number): number return Catalogo.cores[i + 1].h or Regras.TIMES[team] end
-- 64 passos de cor; os desenhos que se repetem voltam à primeira cor no fim
local function rampa(x: Tinta): { number }
	local c = table.clone(x.c)
	if x.t == "camaleao" or x.t == "holo" then table.insert(c, c[1]) end
	local fim = 63
	if x.t == "estrelas" then fim = 47 end
	local ult = if x.t == "estrelas" then #c - 1 else #c
	local o: { number } = {}
	for q = 0, 63 do
		local p = math.min(1, q / fim) * (ult - 1)
		local a = math.min(math.floor(p), math.max(0, ult - 2))
		local k, m, n = p - a, c[a + 1], c[math.min(a + 2, ult)]
		if q > fim then m = c[#c]; n = m end
		local function mix(d: number): number local v, w = m // d % 256, n // d % 256; return math.floor(v + (w - v) * k + 0.5) end
		o[q + 1] = mix(65536) * 65536 + mix(256) * 256 + mix(1)
	end
	return o
end
local ruido = math.noise
-- qual dos 64 passos vale no ponto x, y da imagem (de cima, de lado e fuselagem aberta)
local function ponto(t: string, x: number, y: number): number
	local z = if y < 512 then (0.5 - y / 512) * 5.4 elseif y < 768 then (x / 512 - 0.5) * 5.4 else (0.5 - (y - 768) / 256) * 5.4
	local v = if y < 512 then (x / 512 - 0.5) * 5.4 elseif y < 768 then 1.7 - (y - 512) / 256 * 2.7 else (x / 512 - 0.5) * 3.6
	if t == "degrade" then return math.clamp((z + 2.2) / 4.4 * 63, 0, 63) // 1
	elseif t == "camaleao" then return (z * 0.3 + ruido(z * 0.5, v * 0.4, 3) * 0.12) % 1 * 63 // 1
	elseif t == "holo" then return (z * 0.55 + ruido(z * 0.8, v * 0.8, 5) * 0.35) % 1 * 63 // 1
	elseif t == "ouro" then return math.clamp(26 + ruido(z * 1.1, v * 1.3, 2) * 40, 0, 63) // 1
	elseif t == "veios" then return (1 - math.min(1, math.abs(ruido(z * 1.5, v * 1.5, 7) + ruido(z * 3.4, v * 3.4, 1) * 0.35) * 3.4)) ^ 2.2 * 63 // 1 end
	-- pontinhos: um sorteio fixo por célula
	local cel = if t == "brilho" then 1.5 else 3
	local cx, cy = x // cel, y // cel
	local r = math.sin(cx * 12.9898 + cy * 78.233) * 43758.5453 % 1
	if t == "brilho" then return r ^ 2.4 * 63 // 1 end
	if r > 0.988 then return if (x - cx * cel - 1) ^ 2 + (y - cy * cel - 1) ^ 2 <= 1 then 63 else 47 end
	return math.clamp((ruido(z * 0.45, v * 0.45, 9) + 0.5) * 47, 0, 47) // 1
end

local texturas: { [string]: any } = {}
local ordem: { string } = {}
-- junta cor, pintura especial e painéis numa imagem só. No clássico, a máscara diz onde vão corpo, pontas e filete;
-- nos da loja o corpo e as pontas são peças separadas, e cada uma tem sua imagem (a mesma, se a pintura cobre tudo)
local function textura(d: Malhas.Dados, plane: number, corpo: Tinta, pontas: Tinta, decal: number): any
	local ad = Catalogo.adesivos[decal + 1]
	local classico = plane == 0
	local chave = if ad.opaca then `{plane}/{decal}` elseif classico then `0/{corpo.id}/{pontas.id}/{decal}` else `{plane}/{corpo.id}/{decal}`
	if texturas[chave] ~= nil then return texturas[chave] or nil end
	local pd = if decal > 0 then Malhas.baixar("pintura-" .. decal) else nil
	local D = d.h.imagens.detalhe
	local M = d.h.imagens.mascara
	local n = D.w * D.h
	local b, dp, dpal = d.b, d.base + D.px, d.base + D.pal
	local mp = if M then d.base + M.px else 0
	local lb, lp, lpal = b, 0, 0
	if pd then local L = pd.h.imagens.p; lb = pd.b; lp = pd.base + L.px; lpal = pd.base + L.pal end
	local r8 = buffer.readu8
	-- 1 corpo, 2 pontas, 3 filete
	local zona: { [number]: number } = {}
	if M then for m = 0, M.n - 1 do local o = d.base + M.pal + m * 4; zona[m] = if r8(b, o) > 128 then 1 elseif r8(b, o + 1) > 128 then 2 else 3 end end
	local rampas = { rampa(corpo), rampa(pontas), rampa({ id = "", c = { 0xf0f2f7 } }) }
	local function vario(x: Tinta): string? return if #x.c > 1 and not ad.opaca then x.t else nil end
	local tipos = { vario(corpo) or "", vario(pontas) or "", "" }
	local out = buffer.create(n * 4)
	local cache: { [number]: number } = {}
	for i = 0, n - 1 do
		local m = if M then zona[r8(b, mp + i)] else 1
		local t, l = r8(b, dp + i), if pd then r8(lb, lp + i) else 0
		local q = if tipos[m] ~= "" then ponto(tipos[m], i % 512, i // 512) else 0
		local k = ((q * 4 + m) * 256 + t) * 256 + l
		local v = cache[k]
		if not v then
			local c = rampas[m][q + 1]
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
	local im = Malhas.imagem(out, D.w, D.h)
	texturas[chave] = im or false
	-- guarda só as últimas: cada imagem ocupa 2 MB
	table.insert(ordem, chave)
	if #ordem > 14 then texturas[table.remove(ordem, 1) :: string] = nil end
	return im
end

-- ---------- partículas do turbo ----------
local JEITO = {
	dispara = { vel = { 12, 26 }, abre = 14, vida = { 0.35, 0.75 }, tam = { 1.5, 0.3 }, y = 0, gira = 90, taxa = 34 },
	fumaca = { vel = { 4, 9 }, abre = 12, vida = { 0.7, 1.2 }, tam = { 1.4, 4.2 }, y = 3, gira = 40, taxa = 30 },
	sobe = { vel = { 3, 8 }, abre = 26, vida = { 0.8, 1.3 }, tam = { 1.7, 1 }, y = 9, gira = 35, taxa = 20 },
	cai = { vel = { 3, 9 }, abre = 28, vida = { 0.8, 1.4 }, tam = { 1.6, 1.1 }, y = -11, gira = 170, taxa = 22 },
	arco = { vel = { 10, 20 }, abre = 16, vida = { 0.5, 1 }, tam = { 1.7, 0.4 }, y = 0, gira = 90, taxa = 12 },
} :: { [string]: any }
local BRANCAS = { faisca = true, fumaca = true, nota = true, confete = true, pixel = true, floco = true } :: { [string]: boolean }
local FESTA = { 0xe0566a, 0xf0b84a, 0x5ac08a, 0x5a9ae0, 0xb07ae0 }
local function soltar(pai: Instance, x: any, escala: number): { ParticleEmitter }
	local l: { ParticleEmitter } = {}
	local j = JEITO[x.e or "dispara"]
	local cores = if x.fx == "confete" or x.e == "arco" then FESTA elseif x.fx == "pixel" then { x.c[1], x.c[2] } elseif BRANCAS[x.fx] then { x.c[2] } else { 0xffffff }
	for _, c in cores do
		local e = Instance.new("ParticleEmitter")
		local id = Particulas[x.fx]
		e.Texture = if id then "rbxassetid://" .. string.format("%.0f", id) else "rbxasset://textures/particles/sparkles_main.dds"
		e.Color = ColorSequence.new(cor(c))
		local luz = x.fx == "faisca" or x.fx == "raio" or x.fx == "galaxia" or x.fx == "pixel"
		e.LightEmission = if luz then 0.8 else 0.1; e.LightInfluence = if luz then 0 else 0.4
		e.Size = NumberSequence.new(j.tam[1] * escala * 0.5, j.tam[2] * escala * 0.5)
		e.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, if x.e == "fumaca" then 0.35 else 0), NumberSequenceKeypoint.new(0.6, if x.e == "fumaca" then 0.6 else 0.1), NumberSequenceKeypoint.new(1, 1) })
		e.Lifetime = NumberRange.new(j.vida[1], j.vida[2]); e.Speed = NumberRange.new(j.vel[1], j.vel[2]); e.SpreadAngle = Vector2.new(j.abre, j.abre)
		e.Acceleration = Vector3.new(0, j.y, 0); e.Drag = 1; e.Rotation = NumberRange.new(-j.gira, j.gira); e.RotSpeed = NumberRange.new(-j.gira, j.gira)
		e.Rate = j.taxa * (if #cores > 1 then 0.45 else 1); e.Enabled = false; e.Parent = pai
		table.insert(l, e)
	end
	return l
end

-- ---------- avião ----------
type No = { p: BasePart, cf: CFrame, a: string?, v: number, esc: Vector3?, pos: Vector3?, centro: Vector3?, tam: Vector3 }
export type Aviao = {
	pasta: Folder, vivo: boolean, pronto: boolean, meia: Vector3, -- meia: metade da largura, altura e comprimento
	mover: (cf: CFrame, t: number, dt: number, turbo: boolean, roll: number, ps: { BasePart }, cfs: { CFrame }) -> (),
	mostrar: (on: boolean) -> (), destruir: () -> (),
}
export type Config = { team: number, meu: boolean, pintura: Regras.Pintura, vitrine: boolean?, escala: number?, rastros: boolean?, luz: boolean?, sombra: boolean? } -- rastros: também liga as partículas do turbo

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
	type Helice = { nos: { No }, cf: CFrame, vel: number }
	type Jato = { nos: { No }, cf: CFrame, e: number }
	local fixos: { No }, cabine: { No } = {}, {}
	local helices: { Helice }, jatos: { Jato } = {}, {}
	local particulas: { ParticleEmitter } = {}
	local anelP: BasePart?, anelC: { Color3 }? = nil, nil
	local trilhos: { Trail } = {}
	local luz: PointLight? = nil
	local eu: Aviao
	local vista = true
	local s = c.pintura
	local aqua = s.cockpit == 1
	local plane = s.plane or 0
	local arco = Catalogo.turbos[s.turbo + 1].e == "arco"
	local cabY, cabE, cabZ = 0.41, 0.64, 0.24
	local fase, periodo = math.random() * 20, 3 + math.random() * 2.5
	local ligado = false
	local giro = 0

	local fonte: Malhas.Dados, nomeFonte: string = nil :: any, "aviao" -- de qual pacote saem as peças agora
	local function por(lista: { No }, i: number, tipo: string, tinta: number?, dupla: boolean?): (MeshPart?, No?)
		local m = molde(fonte, nomeFonte, i)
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
		local md = if plane > 0 then pacote("modelo-" .. plane) else d
		local cab: any, cd: Malhas.Dados?, cn = nil, d, "aviao"
		if s.cockpit < #h.cabines then cab = h.cabines[s.cockpit + 1]
		else cn = "piloto-" .. s.cockpit; cd = pacote(cn); if cd then cab = cd.h.cabine end end
		if not md then plane = 0; md = d end -- não baixou: voa com o clássico em vez de sumir
		if not cab then cab = h.cabines[1]; cd = d; cn = "aviao" end
		local mh = (md :: Malhas.Dados).h
		local ad = Catalogo.adesivos[s.decal + 1]
		local tc, tp = tinta(s.paint, c.team), tinta(s.tips, c.team)
		local tex = textura(md :: Malhas.Dados, plane, tc, tp, s.decal)
		local tex2 = if plane > 0 and mh.pecas.pontas and not ad.opaca then textura(md :: Malhas.Dados, plane, tp, tp, s.decal) else tex
		if not eu.vivo then return end
		fonte = md :: Malhas.Dados; nomeFonte = if plane > 0 then "modelo-" .. plane else "aviao"
		local pc: MeshPart? = nil
		local function pintado(l: { number }?, im: any, reserva: number, t: Tinta)
			for _, i in l or {} do
				local p = por(fixos, i, "liso")
				if p then
					p.Reflectance = if ad.opaca then 0.05 else BRILHO[t.t or "liso"] or 0.04
					p.CastShadow = c.sombra ~= false
					if im then p.TextureContent = im else p.Color = cor(reserva) end
					pc = pc or p
				end
			end
		end
		local anel = Catalogo.cores[s.ring + 1]
		local anelH = A.corDe(s.ring, c.team)
		local function aro(i: number)
			local p = por(fixos, i, "metal", anelH)
			if p then
				p.Reflectance = math.max(0.12, BRILHO[anel.t or "liso"] or 0)
				if anel.c and #anel.c > 1 then local l = {}; for _, x in anel.c do table.insert(l, cor(x)) end; anelP = p; anelC = l end
			end
		end
		if plane > 0 then
			pintado(if ad.volta then mh.pecas.corpoVolta else mh.pecas.corpo, tex, corpo, tc)
			pintado(if ad.volta then mh.pecas.pontasVolta else mh.pecas.pontas, tex2, pontas, tp)
			if not ad.opaca then for _, i in mh.pecas.filete or {} do por(fixos, i, "liso", 0xe9ebee) end end
			for _, i in mh.pecas.escuro or {} do por(fixos, i, "fosco", nil, true) end
			for _, i in mh.pecas.metal or {} do por(fixos, i, "metal", nil, true) end
			for _, i in mh.pecas.anel or {} do aro(i) end
		else
			pintado({ if ad.volta then h.pecas.volta else h.pecas.corpo }, tex, corpo, tc)
			por(fixos, h.pecas.escuro, "fosco", nil, true)
			por(fixos, h.pecas.metal, "metal", nil, true)
			aro(h.pecas.anel)
		end
		if not pc then
			if eu.vivo and Malhas.falhou then simples(pasta, fixos, cor(corpo), cor(pontas), S) end
			eu.pronto = true
			return
		end
		for _, x in mh.luzes do por(fixos, x[1], "luz", x[2]) end
		-- hélices: no clássico uma, no nariz; nos outros, onde o modelo mandar
		for _, x in mh.helices or { { p = { 0, 0, 2.02 }, eixo = "z", vel = 1, cubo = h.pecas.cubo, pas = h.pecas.pas } } do
			local l: { No } = {}
			por(l, x.cubo, "metal", anelH); por(l, x.pas, "liso", nil, true)
			table.insert(helices, { nos = l, vel = x.vel, cf = CFrame.new(x.p[1] * S, x.p[2] * S, x.p[3] * S) * (if x.eixo == "y" then CFrame.Angles(-math.pi / 2, 0, 0) elseif x.eixo == "x" then CFrame.Angles(0, math.pi / 2, 0) else CFrame.identity) })
		end
		-- daqui em diante, peças do pacote comum
		fonte = d; nomeFonte = "aviao"
		if plane > 0 then
			local m = mh.meia; eu.meia = Vector3.new(m[1], m[2], m[3])
			cabY = cab.y + mh.cab.dy; cabZ = mh.cab.z
		else cabY = cab.y end
		if not aqua then
			local v, no = por(fixos, h.pecas.cupula, "vidro", 0xcfe6f2)
			if v and no then v.Transparency = 0.8; v.Reflectance = 0.2; no.cf = CFrame.new(0, (cabY - cab.y) * S, (cabZ - 0.24) * S) * no.cf end
		end
		local tb = Catalogo.turbos[s.turbo + 1]
		local fogo = if tb.c then tb.c else { tb.h or 0xcba63f, tb.h or 0xcba63f, 0xffffff }
		for _, j in mh.jatos or { { 0, 0.12, -2.12, 1 } } do
			local l: { No } = {}
			for i, x in h.chamas do
				local f, no = por(l, x, "luz", if i == 3 then fogo[3] elseif i == 2 then fogo[2] else fogo[1], true)
				if f and no then
					f:SetAttribute("t", ({ 0.62, 0.3, if s.turbo == 17 then 0.88 else 0.2 })[i]); f.Transparency = 1
					no.tam *= j[4]; no.cf = CFrame.new(no.cf.Position * j[4]); f.Size = no.tam
				end
			end
			local onde = CFrame.new(j[1] * S, j[2] * S, j[3] * S)
			table.insert(jatos, { nos = l, cf = onde * CFrame.Angles(-math.pi / 2, 0, 0), e = j[4] })
			if tb.fx and (c.rastros or c.vitrine) and (#jatos == 1 or #jatos == 2) then
				local a = Instance.new("Attachment"); a.CFrame = fixos[1].cf:Inverse() * onde * CFrame.new(0, 0, -0.5 * S) * CFrame.Angles(-math.pi / 2, 0, 0); a.Parent = pc
				for _, e in soltar(a, tb, S) do if #(mh.jatos or {}) > 1 then e.Rate *= 0.6 end; table.insert(particulas, e) end
			end
		end
		-- piloto
		cabE = cab.e
		fonte = cd :: Malhas.Dados; nomeFonte = cn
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
			table.insert(fixos, { p = m, cf = CFrame.new(0, (mh.alto or 2.4) * S, 0), v = 0, tam = m.Size })
		end
		if c.rastros and not c.vitrine then
			for _, l in { -1, 1 } do
				local a0, a1 = Instance.new("Attachment"), Instance.new("Attachment")
				local w = mh.rastros or { 2.55, 0.17, 0.1 }
				local meio = Vector3.new(l * w[1], w[2], w[3]) * S - fixos[1].cf.Position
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
			local l = Instance.new("PointLight"); l.Color = cor(fogo[1]); l.Range = 16; l.Brightness = 1.6; l.Enabled = false; l.Parent = a
			luz = l
		end
		eu.pronto = true
	end

	eu = {
		pasta = pasta, vivo = true, pronto = false, meia = Vector3.new(2.6, 1.3, 2.25),
		mover = function(cf: CFrame, t: number, dt: number, turbo: boolean, roll: number, ps: { BasePart }, cfs: { CFrame })
			if not eu.vivo then return end
			for _, n in fixos do table.insert(ps, n.p); table.insert(cfs, cf * n.cf) end
			giro += dt * 40
			for _, h in helices do
				local hc = cf * h.cf * CFrame.Angles(0, 0, giro * h.vel)
				for _, n in h.nos do table.insert(ps, n.p); table.insert(cfs, hc * n.cf) end
			end
			if anelP and anelC then
				local k = t * 0.5 % 1 * #anelC
				local i = math.floor(k)
				anelP.Color = anelC[i % #anelC + 1]:Lerp(anelC[(i + 1) % #anelC + 1], k - i)
			end
			if turbo ~= ligado then
				ligado = turbo
				for _, j in jatos do for _, n in j.nos do n.p.Transparency = if turbo then n.p:GetAttribute("t") :: number else 1 end end
				if luz then luz.Enabled = turbo end
				for _, e in particulas do e.Enabled = turbo end
			end
			if turbo then
				local f = 0.8 + math.random() * 0.5
				for _, j in jatos do
					local base = cf * j.cf
					for i, n in j.nos do
						n.p.Size = n.tam * Vector3.new(1, f, 1)
						if arco and i < 3 then n.p.Color = Malhas.neon(Color3.fromHSV((t * 0.8 + i * 0.2) % 1, 0.75, 1)) end
						table.insert(ps, n.p); table.insert(cfs, base * CFrame.new(n.cf.Position * Vector3.new(1, f, 1)))
					end
				end
			end
			for _, tr in trilhos do local on = turbo or math.abs(roll) > 0.75; if tr.Enabled ~= on then tr.Enabled = on end end
			-- piloto: balanço leve, piscadas, bolhas
			local x = t + fase
			local cc = cf * CFrame.new(0, cabY * S, cabZ * S)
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
