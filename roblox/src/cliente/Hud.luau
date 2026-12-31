--!strict
-- O que aparece durante a partida: placar, avisos, turbo, mira, nomes, dicas de teclas e botões de toque.
local TweenService = game:GetService("TweenService")
local GuiService = game:GetService("GuiService")
local Comum = game:GetService("ReplicatedStorage").Comum
local Sim = require(Comum.Sim)
local Regras = require(Comum.Regras)
local U = require(script.Parent.UI)
local Loja = require(script.Parent.Loja)
local Controles = require(script.Parent.Controles)
local R, LETRA = U.R, U.LETRA
local H = {}
local base: Frame, topo: Frame = nil :: any, nil :: any
local solto: Frame -- por cima de tudo: avisos, cortina, abertura
local function anima(o: Instance, t: number, props: any, estilo: Enum.EasingStyle?) TweenService:Create(o, TweenInfo.new(t, estilo or Enum.EasingStyle.Quint, Enum.EasingDirection.Out), props):Play() end

-- ---------- peças ----------
local pontos: { [number]: TextLabel } = {}
local toques: { [number]: { any } } = {}
local meta: TextLabel, metaCaixa: Frame
local grande: TextLabel, pequeno: TextLabel, faixa: any, feito: TextLabel, traco: UIStroke
type Medidor = { f: Frame, n: TextLabel, riscos: { Frame }, v: number }
local medidores: { Medidor } = {}
local mira: Frame, nariz: Frame
local nomes: { { any } } = {}
local dicas: Frame, dicasChave = nil :: any, ""
local quadroPlacar: Frame, placarChave = nil :: any, ""
local queda: Frame, quedaTit: TextLabel, quedaInfo: TextLabel, quedaTempo: TextLabel
local fps: TextLabel
local toque: Frame? = nil

local function placarTopo()
	local x = U.W / 2 - 13.75
	for t = 0, 1 do
		local f = U.quadro(topo, if t == 0 then x else x + 16.3, 1, 11.2, 3.6)
		U.placa(f, 0, 0, 11.2, 3.6, Color3.fromRGB(23, 32, 47), 0.07)
		U.placa(f, if t == 0 then 7 else 0, 0, 4.2, 3.6, U.TIMES[t])
		U.texto(f, if t == 0 then 1.2 else 4.6, 0.35, 5.4, 2, if t == 0 then "Azul" else "Laranja", { t = 1.25, c = true, m = true, a = if t == 0 then "e" else "d" })
		pontos[t] = U.texto(f, if t == 0 then 7 else 0, 0, 4.2, 3.5, "0", { t = 3, c = true, p = 900, i = true, a = "c" })
		local l = {}
		for i = 0, 2 do l[i + 1] = U.placa(f, (if t == 0 then 1.2 else 6) + i * 1.4, 2.65, 1.2, 0.32, U.BRANCO, 1) end
		toques[t] = { l, -9 }
	end
	metaCaixa = U.quadro(topo, x + 11.3, 1, 4.9, 3.6)
	U.placa(metaCaixa, 0, 0, 4.9, 3.6, Color3.fromRGB(23, 32, 47), 0.07)
	meta = U.texto(metaCaixa, 0, 0.4, 4.9, 1.7, "7", { t = 1.6, c = true, p = 800, a = "c" })
	U.texto(metaCaixa, 0, 2, 4.9, 1, "pontos", { t = 0.8, c = true, a = "c", cor = U.CINZA, m = true })
end
local function medidor(esq: boolean): Medidor
	local s = 8.6
	local f = U.quadro(base, if esq then 1.8 else U.W - s - 1.8, U.H - s - 1.6, s, s)
	local fundo = U.quadro(f, 0.35, 0.35, s - 0.7, s - 0.7, U.TINTA, 0.3); U.canto(fundo, UDim.new(0.5, 0))
	local riscos = {}
	-- arco de 270 graus feito de 30 riscos
	for i = 0, 29 do
		local a = math.rad(135 + i / 29 * 270)
		local r = U.quadro(f, 0, 0, 0.95, 0.34, U.BRANCO, 0.82)
		r.AnchorPoint = Vector2.new(0.5, 0.5); r.Position = UDim2.fromOffset((s / 2 + math.cos(a) * 3.65) * R, (s / 2 + math.sin(a) * 3.65) * R); r.Rotation = math.deg(a)
		riscos[i + 1] = r
	end
	local n = U.texto(f, 0, 2.3, s, 3.2, "", { t = 3, c = true, p = 900, i = true, a = "c" })
	U.texto(f, 0, 6, s, 1.1, "Turbo", { t = 0.95, c = true, a = "c", cor = U.CINZA, m = true })
	return { f = f, n = n, riscos = riscos, v = -1 }
end
local function botaoToque(x: number, y: number, t: number, s: string, c: Color3, liga: (boolean) -> ())
	local b = U.alvo(toque :: Frame, x, y, t, t)
	b.BackgroundColor3 = c; b.BackgroundTransparency = 0.45; b.Active = true
	U.canto(b, UDim.new(0.5, 0))
	U.texto(b, 0, 0, t, t, s, { t = t * 0.24, c = true, p = 800, a = "c", m = true, cor = U.BRANCO })
	b.InputBegan:Connect(function(i) if i.UserInputType == Enum.UserInputType.Touch or i.UserInputType == Enum.UserInputType.MouseButton1 then b.BackgroundTransparency = 0.15; liga(true) end end)
	b.InputEnded:Connect(function(i) if i.UserInputType == Enum.UserInputType.Touch or i.UserInputType == Enum.UserInputType.MouseButton1 then b.BackgroundTransparency = 0.45; liga(false) end end)
end
local function telaToque()
	local t = Controles.toque
	local f = U.quadro(base, 0, 0, U.W, U.H)
	f.Visible = false; toque = f
	-- alavanca: nasce onde o dedo encosta, na metade esquerda da tela
	local area = U.alvo(f, 0, U.H * 0.25, U.W * 0.45, U.H * 0.75); area.Active = true
	local aro = U.quadro(f, 5, U.H - 14, 10, 10, U.BRANCO, 0.88); U.canto(aro, UDim.new(0.5, 0))
	local bola = U.quadro(aro, 3, 3, 4, 4, U.PAPEL, 0.4); U.canto(bola, UDim.new(0.5, 0))
	local dedo: InputObject? = nil
	local ini = Vector2.zero
	local function solta() dedo = nil; t.x = 0; t.y = 0; bola.Position = UDim2.fromOffset(3 * R, 3 * R) end
	area.InputBegan:Connect(function(i)
		if dedo or i.UserInputType ~= Enum.UserInputType.Touch then return end
		dedo = i; ini = Vector2.new(i.Position.X, i.Position.Y)
		local o = f.AbsolutePosition
		aro.Position = UDim2.fromOffset(U.px(ini.X - o.X) - 5 * R, U.px(ini.Y - o.Y) - 5 * R)
	end)
	game:GetService("UserInputService").InputChanged:Connect(function(i)
		if i ~= dedo then return end
		local d = Vector2.new(U.px(i.Position.X - ini.X), U.px(i.Position.Y - ini.Y)) / (4 * R)
		if d.Magnitude > 1 then d = d.Unit end
		t.x = if math.abs(d.X) < 0.12 then 0 else d.X; t.y = if math.abs(d.Y) < 0.12 then 0 else -d.Y
		bola.Position = UDim2.fromOffset((3 + d.X * 3) * R, (3 + d.Y * 3) * R)
	end)
	game:GetService("UserInputService").InputEnded:Connect(function(i) if i == dedo then solta() end end)
	botaoToque(U.W - 9.5, U.H - 18.5, 7, "Turbo", U.SOL, function(on) t.boost = on end)
	botaoToque(U.W - 17, U.H - 14, 6, "Golpe", U.LARANJA, function(on) if on then t.dash = true end end)
	botaoToque(U.W - 17.5, U.H - 21.5, 5, "Freio", U.AZUL, function(on) t.brake = on end)
	botaoToque(U.W - 9, U.H - 24.5, 4.4, "Câmera", U.TINTA3, function(on) if on then Controles.trocarCamera(1) end end)
	botaoToque(U.W - 5.2, 5.4, 3.6, "Pausa", U.TINTA3, function(on) if on then H.pausar() end end)
end
H.pausar = function() end

function H.montar()
	if base then base:Destroy() end
	if solto then solto:Destroy() end
	table.clear(medidores); table.clear(nomes); dicasChave = ""; placarChave = ""; toque = nil
	base = U.quadro(U.raiz, 0, 0, U.W, U.H); base.Name = "Hud"; base.ZIndex = 1; base.Visible = false
	topo = U.quadro(base, 0, 0, U.W, 5)
	for i = 1, 6 do
		local f = U.quadro(base, 0, 0, 9, 1.7)
		f.Visible = false
		local p = U.placa(f, 0, 0, 9, 1.7, U.TINTA, 0.25)
		local b = U.placa(f, 0, 0, 0.6, 1.7, U.AZUL)
		local l = U.texto(f, 0.6, 0, 8.2, 1.65, "", { t = 1.15, c = true, a = "c", corta = true })
		nomes[i] = { f, p, b, l }
	end
	placarTopo()
	faixa = U.placa(base, U.W * 0.22, U.H * 0.14, U.W * 0.56, 7, U.AZUL); faixa.o.Visible = false
	grande = U.texto(base, 0, U.H * 0.14, U.W, 7, "", { t = 7.6, c = true, p = 900, i = true, a = "c", m = true }); U.sombra(grande)
	pequeno = U.texto(base, 0, U.H * 0.14 + 7.6, U.W, 1.8, "", { t = 1.25, p = 700, a = "c" }); U.sombra(pequeno, 0.4)
	feito = U.texto(base, 0, 5.3, U.W, 2, "", { t = 1.7, c = true, p = 900, i = true, a = "c", cor = U.SOL, m = true }); traco = U.sombra(feito, 0.3); feito.TextTransparency = 1; feito.Visible = false
	medidores[1] = medidor(false); medidores[2] = medidor(true)
	mira = U.quadro(base, 0, 0, 1.8, 1.8); mira.AnchorPoint = Vector2.new(0.5, 0.5); U.canto(mira, UDim.new(0.5, 0))
	local s = Instance.new("UIStroke"); s.Color = U.PAPEL; s.Thickness = 1.25; s.Parent = mira
	nariz = U.quadro(base, 0, 0, 0.5, 0.5, U.SOL); nariz.AnchorPoint = Vector2.new(0.5, 0.5); U.canto(nariz, UDim.new(0.5, 0))
	mira.Visible = false; nariz.Visible = false
	dicas = U.quadro(base, 0, U.H - 4, U.W, 2.4)
	quadroPlacar = U.quadro(base, U.W / 2 - 23, U.H * 0.24, 46, 26); quadroPlacar.Visible = false
	queda = U.quadro(base, U.W / 2 - 16, U.H * 0.24, 32, 5, U.TINTA); U.quadro(queda, 0, 4.8, 32, 0.2, U.SOL)
	quedaTit = U.texto(queda, 1.6, 0.7, 24, 2, "", { t = 1.7, c = true, p = 800, i = true, m = true })
	quedaInfo = U.texto(queda, 1.6, 2.7, 24, 1.4, "", { t = 1, cor = U.CINZA })
	quedaTempo = U.texto(queda, 25, 0.4, 5.6, 4, "", { t = 2.8, c = true, p = 800, i = true, a = "d", cor = U.SOL })
	queda.Visible = false
	telaToque()
	solto = U.quadro(U.raiz, 0, 0, U.W, U.H); solto.ZIndex = 50; solto.Active = false
	fps = U.texto(solto, 0.8, 0.7, 6, 1.6, "", { t = 1, c = true })
end

-- ---------- avisos ----------
local avisoN = 0
function H.aviso(s: string)
	avisoN += 1
	local n = avisoN
	for _, x in solto:GetChildren() do if x.Name == "Aviso" then x:Destroy() end end
	local w = math.min(38, U.largura(s, 1.05) * 1.12 + 2.6)
	local f = U.quadro(solto, U.W / 2 - w / 2, 0.2, w, 2.7, U.TINTA); f.Name = "Aviso"
	U.quadro(f, 0, 0, 0.25, 2.7, U.SOL)
	U.texto(f, 1.1, 0, w - 1.6, 2.7, s, { t = 1.05, p = 700, corta = true })
	anima(f, 0.25, { Position = UDim2.fromOffset((U.W / 2 - w / 2) * R, (if base.Visible then 5.6 else 1.7) * R) })
	task.delay(4.2, function() if n == avisoN and f.Parent then f:Destroy() end end)
end
-- cortina que abre ao entrar na partida; esconde a montagem do mapa
local cortina: Frame? = nil
local barra: Frame? = nil
function H.fechar(titulo: string)
	if cortina then return end
	local f = U.quadro(solto, 0, 0, U.W, U.H, U.TINTA); f.ZIndex = 5; f.Active = true
	U.texto(f, 0, U.H / 2 - 4, U.W, 5, titulo, { t = 4.4, c = true, p = 900, i = true, a = "c", m = true })
	U.quadro(f, U.W / 2 - 11, U.H / 2 + 2.2, 22, 0.35, U.TINTA3)
	barra = U.quadro(f, U.W / 2 - 11, U.H / 2 + 2.2, 0.01, 0.35, U.SOL)
	cortina = f
end
function H.progresso(k: number) if barra then barra.Size = UDim2.fromOffset(22 * math.clamp(k, 0, 1) * R, 0.35 * R) end end
function H.abrir()
	local f = cortina
	if not f then return end
	cortina = nil; barra = nil
	anima(f, 0.55, { Position = UDim2.fromOffset(-U.W * 1.02 * R, 0) })
	task.delay(0.6, function() f:Destroy() end)
end
-- abertura do jogo, com o nome e uma barra. Devolve quem anda a barra e quem a fecha
function H.abertura(): ((number, string?) -> (), () -> ())
	local f = U.quadro(solto, 0, 0, U.W, U.H, U.TINTA); f.ZIndex = 9; f.Active = true
	local x, y = U.W / 2 - 8, U.H / 2 - 6
	U.texto(f, x, y, 20, 4.6, "Aero", { t = 5.2, c = true, p = 900, i = true, m = true })
	U.texto(f, x + 1.6, y + 4.3, 20, 4.6, "Vôlei", { t = 5.2, c = true, p = 900, i = true, m = true, cor = U.SOL })
	U.placa(f, x, y + 9.6, 7.5, 0.34, U.TINTA3); U.placa(f, x + 7.8, y + 9.6, 7.5, 0.34, U.TINTA3)
	local a, b = U.placa(f, x, y + 9.6, 0.01, 0.34, U.AZUL), U.placa(f, x + 7.8, y + 9.6, 0.01, 0.34, U.LARANJA)
	local l = U.texto(f, x, y + 10.6, 24, 1.4, "Carregando", { t = 0.95, cor = U.CINZA })
	return function(k, s)
		a.o.Size = UDim2.fromOffset(math.max(0.01, math.min(1, k * 2) * 7.5) * R, 0.34 * R)
		b.o.Size = UDim2.fromOffset(math.max(0.01, math.clamp(k * 2 - 1, 0, 1) * 7.5) * R, 0.34 * R)
		if s then U.txt(l, s) end
	end, function()
		for _, d in f:GetDescendants() do
			if d:IsA("TextLabel") then anima(d, 0.4, { TextTransparency = 1 }) elseif d:IsA("ImageLabel") then anima(d, 0.4, { ImageTransparency = 1 }) elseif d:IsA("Frame") then anima(d, 0.4, { BackgroundTransparency = 1 }) end
		end
		anima(f, 0.45, { BackgroundTransparency = 1 })
		task.delay(0.5, function() f:Destroy() end)
	end
end

-- ---------- partida ----------
export type Cena = {
	g: Sim.Jogo, meus: { number }, replay: boolean, mapa: string, camera: { boolean }, menu: boolean,
	lugares: { Vector3 }, -- onde cada avião está desenhado, em studs
	queda: { titulo: string, info: string, tempo: string }?, nomes: { string },
}
function H.mostrar(on: boolean) U.ver(base, on) end
function H.limpar()
	feito.TextTransparency = 1; feito.Visible = false; dicasChave = ""; placarChave = ""
	for t = 0, 1 do toques[t][2] = -9 end
end
local anteriores: { number }? = nil
local feitoN = 0
local jogoAnterior: Sim.Jogo? = nil
-- lance do próprio jogador: aparece um instante embaixo do placar
local function lance(c: Cena)
	local p = if #c.meus == 1 then c.g.planes[c.meus[1]] else nil
	if not p then anteriores = nil; return end
	local a = anteriores
	if a and jogoAnterior == c.g then
		local s = if p.st[3] > a[3] then "Ponto seu!" elseif p.st[2] > a[2] then "Cortada!" elseif p.st[1] > a[1] then "Toque" else nil
		if s then
			feito.Text = U.maiusculas(s); feito.TextTransparency = 0; feito.Visible = true; feito.Position = UDim2.fromOffset(0, 6 * R)
			anima(feito, 0.2, { Position = UDim2.fromOffset(0, 5.3 * R) })
			local dura = if s == "Toque" then 0.5 else 1
			TweenService:Create(feito, TweenInfo.new(0.3, Enum.EasingStyle.Linear, Enum.EasingDirection.Out, 0, false, dura), { TextTransparency = 1 }):Play()
			-- o contorno não some junto com a letra: some no meio do caminho, e depois o texto sai da tela
			traco.Transparency = 0.3
			TweenService:Create(traco, TweenInfo.new(0.2, Enum.EasingStyle.Linear, Enum.EasingDirection.Out, 0, false, dura), { Transparency = 1 }):Play()
			feitoN += 1
			local n = feitoN
			task.delay(dura + 0.35, function() if n == feitoN then feito.Visible = false end end)
		end
	end
	anteriores = { p.st[1], p.st[2], p.st[3] }; jogoAnterior = c.g
end
local dicasAte = 0
local function dica(c: Cena)
	local B, usa = Loja.v.binds[1], Controles.usando
	local l: { { any } } = {}
	local cam = if c.camera[1] then "Câmera na bola" else "Câmera para a frente"
	if #c.meus > 1 then cam = "" end
	if usa == "toque" then l = {}
	elseif Controles.usaPad[1] and usa == "controle" then
		local P = Loja.v.padbinds
		if cam ~= "" then table.insert(l, { P.cam[1], cam }) end
		for _, x in { { P.dash[1], "Golpe" }, { P.boost[1], "Turbo" }, { P.brake[1], "Freio" }, { "ButtonSelect", "Placar" }, { "ButtonR3", "Menu" } } do table.insert(l, x) end
	else
		if cam ~= "" then table.insert(l, { Controles.nome(B.cam), cam }) end
		if Controles.modoMouse() then
			table.insert(l, { "Clique esq.", "Golpe" }); table.insert(l, { "Clique dir.", "Turbo" })
		else table.insert(l, { Controles.nome(B.dash), "Golpe" }); table.insert(l, { Controles.nome(B.boost), "Turbo" }) end
		table.insert(l, { Controles.nome(B.placar), "Placar" }); table.insert(l, { "P", "Menu" })
	end
	local pad = Controles.usaPad[1] and usa == "controle"
	local k = tostring(pad)
	for _, x in l do k ..= x[1] .. x[2] end
	if k ~= dicasChave then
		if dicasChave ~= "" then dicasAte = os.clock() + 1.8 end
		dicasChave = k
		dicas:ClearAllChildren()
		local total = -1.3
		local larg = {}
		for i, x in l do larg[i] = (if pad then 1.9 else math.max(1.6, U.largura(x[1], 1) + 0.9)) + 0.45 + U.largura(x[2], 1) * 1.1; total += larg[i] + 1.3 end
		local fundo = U.quadro(dicas, U.W / 2 - total / 2 - 1, 0, total + 2, 2.4, U.TINTA, 0.28)
		if #l == 0 then fundo.Visible = false end
		local px = 1
		for i, x in l do
			local w = if pad then U.botaoPad(fundo, px, 0.25, x[1], 1.9) else U.tecla(fundo, px, 0.45, x[1], 1)
			U.texto(fundo, px + w + 0.45, 0, 14, 2.4, x[2], { t = 0.98, p = 700 })
			px += larg[i] + 1.3
		end
	end
	U.ver(dicas, not c.replay and c.g.state ~= "over" and (c.g.state == "countdown" or os.clock() < dicasAte))
end
-- placar dos jogadores: aparece enquanto a tecla está apertada
local function placar(c: Cena, on: boolean)
	U.ver(quadroPlacar, on)
	if not on then return end
	local g = c.g
	local k = `{c.mapa}{g.score[1]}-{g.score[2]}`
	for i, p in g.planes do k ..= `{c.nomes[i]}{p.st[1]},{p.st[2]},{p.st[3]}{p.human ~= nil}` end
	if k == placarChave then return end
	placarChave = k
	quadroPlacar:ClearAllChildren()
	local alvo = if g.cfg.target > 50 then "treino livre" else `até {g.cfg.target} pontos`
	U.placa(quadroPlacar, 0, 0, 46, 2.1, U.TINTA, 0.1)
	U.texto(quadroPlacar, 1.4, 0, 26, 2.1, `{c.mapa} · {alvo}`, { t = 0.95, c = true, cor = U.CINZA, m = true })
	for i, s in { "Pontos", "Cortadas", "Toques" } do U.texto(quadroPlacar, 28.8 + (i - 1) * 5.6, 0, 5.6, 2.1, s, { t = 0.95, c = true, a = "c", cor = U.CINZA, m = true }) end
	local y = 2.5
	for t = 0, 1 do
		local time: { { p: Sim.Aviao, nome: string, eu: boolean } } = {}
		for i, p in g.planes do if p.team == t then table.insert(time, { p = p, nome = c.nomes[i], eu = table.find(c.meus, i) ~= nil }) end end
		table.sort(time, function(a: any, b: any) return Regras.valor(a.p.st) > Regras.valor(b.p.st) end)
		if #time > 0 then
			local h = math.max(4.2, #time * 2.75)
			U.placa(quadroPlacar, 0, y, 7, h, U.TIMES[t])
			U.texto(quadroPlacar, 0, y + h / 2 - 1.9, 7, 1.2, if t == 0 then "Azul" else "Laranja", { t = 0.95, c = true, a = "c", m = true })
			U.texto(quadroPlacar, 0, y + h / 2 - 0.8, 7, 2.6, tostring(g.score[t + 1]), { t = 2.5, c = true, p = 900, i = true, a = "c" })
			for i, x in time do
				local ly, lh = y + (i - 1) * h / #time, h / #time - 0.15
				U.placa(quadroPlacar, 7.3, ly, 38.7, lh, if x.eu then Color3.fromRGB(51, 65, 90) else U.TINTA2, 0.07)
				if x.eu then U.placa(quadroPlacar, 7.3, ly, 0.8, lh, U.SOL) end
				U.texto(quadroPlacar, 9, ly, 19, lh, x.nome, { t = 1.3, c = true, corta = true, cor = if x.p.human then U.PAPEL else U.CINZA })
				for j, n in { 3, 2, 1 } do U.texto(quadroPlacar, 28.8 + (j - 1) * 5.6, ly, 5.6, lh, tostring(x.p.st[n]), { t = 1.45, c = true, a = "c" }) end
			end
			y += h + 0.4
		end
	end
end
local function naTela(p: Vector3): (Vector2, boolean)
	local cam = workspace.CurrentCamera
	local v = cam:WorldToViewportPoint(p)
	local o = U.raiz.AbsolutePosition + (GuiService:GetGuiInset()) -- as medidas da interface contam a partir da barra do Roblox
	return Vector2.new(U.px(v.X - o.X), U.px(v.Y - o.Y)), v.Z > 0
end
local quadros, desde = 0, os.clock()
function H.quadro(c: Cena)
	local g = c.g
	if Loja.v.verfps then
		quadros += 1
		local a = os.clock()
		if a - desde > 0.5 then U.txt(fps, math.round(quadros / (a - desde)) .. " FPS"); quadros = 0; desde = a end
	else U.txt(fps, "") end
	if c.menu then U.ver(base, false); return end
	U.ver(base, true)
	for t = 0, 1 do
		if U.txt(pontos[t], g.score[t + 1]) and g.score[t + 1] > 0 then pontos[t].TextSize = 5 * LETRA; anima(pontos[t], 0.45, { TextSize = 3 * LETRA }) end
		local n = if g.cfg.touchRule and g.state == "play" and g.side == t then g.touches else -1
		if toques[t][2] ~= n then
			toques[t][2] = n
			for i, p in toques[t][1] do p.some(if n < 0 then 1 elseif i <= n or n >= 3 then 0 else 0.8); p.cor(if n >= 3 then U.SOL else U.BRANCO) end
		end
	end
	U.ver(metaCaixa, g.cfg.target < 50); U.txt(meta, g.cfg.target)
	local b, s, f = "", "", nil :: number?
	if g.state == "countdown" then b = tostring(math.max(1, math.ceil(g.timer))); s = `{c.mapa} · Não deixe a bola cair no seu lado` end
	if g.state == "point" then b = if g.ponto == 1 then "PONTO LARANJA" else "PONTO AZUL"; s = g.msg; f = if g.ponto == 1 then 1 else 0 end
	if c.replay then
		s = ""
		if g.state == "over" then b = if g.winner == 1 then "LARANJA VENCEU!" else "AZUL VENCEU!"; f = if g.winner == 1 then 1 else 0 end
	end
	local vendo = not c.replay and #c.meus > 0 and Controles.verPlacar()
	if vendo or c.queda then b = ""; s = ""; f = nil end
	if U.txt(grande, b) and b ~= "" then
		grande.TextSize = (if f then 6.4 else 8.5) * LETRA
		if not f then anima(grande, 0.26, { TextSize = 7.6 * LETRA }) else anima(grande, 0.2, { TextSize = 5.2 * LETRA }) end
	end
	U.ver(faixa.o, f ~= nil)
	if f then faixa.cor(U.TIMES[f]) end
	U.txt(pequeno, s)
	lance(c); dica(c); placar(c, vendo)
	for i, m in medidores do
		local id = c.meus[i]
		U.ver(m.f, id ~= nil and (Controles.usando ~= "toque" or #c.meus > 1))
		if id then
			m.f.Position = UDim2.fromOffset((if #c.meus > 1 and i == 1 then 1.8 else U.W - 10.4) * R, (U.H - 10.2) * R)
			local v = math.round(g.planes[id].boost)
			if v ~= m.v then
				m.v = v; m.n.Text = tostring(v)
				local cheio = math.round(v / 100 * 30)
				for k, r in m.riscos do
					local on = k <= cheio
					r.BackgroundColor3 = if not on then U.BRANCO elseif v < 20 then U.RUIM else U.SOL
					r.BackgroundTransparency = if on then 0 else 0.82
				end
			end
		end
	end
	if toque then U.ver(toque, Controles.usando == "toque" and #c.meus > 0 and g.state ~= "over") end
	-- nomes sobre os aviões; o próprio não aparece
	for i, n in nomes do
		local p = c.lugares[i]
		local mostra = p ~= nil and not (#c.meus == 1 and c.meus[1] == i) and (#c.meus > 0 or c.replay)
		if mostra then
			local v, frente = naTela(p + Vector3.new(0, 7.2, 0))
			mostra = frente
			if frente then
				if U.txt(n[4], c.nomes[i]) then
					local w = math.min(11, U.largura(c.nomes[i], 1.15) + 2)
					n[1].Size = UDim2.fromOffset(w * R, 1.7 * R); n[2].o.Size = n[1].Size; n[4].Size = UDim2.fromOffset((w - 0.8) * R, 1.65 * R)
				end
				n[3].cor(U.TIMES[g.planes[i].team])
				n[1].Position = UDim2.fromOffset(v.X - n[1].Size.X.Offset / 2, v.Y - 1.7 * R)
			end
		end
		U.ver(n[1], mostra)
	end
	-- mira do mouse
	local eu = if #c.meus == 1 then g.planes[c.meus[1]] else nil
	local on = eu ~= nil and Controles.modoMouse() and g.state ~= "over" and not vendo and not c.replay
	U.ver(mira, on); U.ver(nariz, on)
	if on and eu then
		local lugar = c.lugares[c.meus[1]]
		for _, x in { { mira, Controles.mira.yaw, Controles.mira.pitch }, { nariz, eu.yaw, eu.pitch } } do
			local cp = math.cos(x[3] :: number)
			local d = Vector3.new(math.sin(x[2] :: number) * cp, math.sin(x[3] :: number), math.cos(x[2] :: number) * cp)
			local v, frente = naTela(lugar + d * 48)
			local w, h = U.W * R, U.H * R
			local px, py = v.X / w * 2 - 1, v.Y / h * 2 - 1
			if not frente then local k = 1 / math.max(math.abs(px), math.abs(py), 1e-3); px = -px * k; py = -py * k end -- fora da vista: fica na borda
			;(x[1] :: Frame).Position = UDim2.fromOffset((math.clamp(px, -0.94, 0.94) + 1) / 2 * w, (math.clamp(py, -0.9, 0.9) + 1) / 2 * h)
		end
	end
	U.ver(queda, c.queda ~= nil)
	if c.queda then U.txt(quedaTit, U.maiusculas(c.queda.titulo)); U.txt(quedaInfo, c.queda.info); U.txt(quedaTempo, c.queda.tempo) end
end
return H
