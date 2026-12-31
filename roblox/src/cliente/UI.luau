--!strict
-- Peças da interface: placas inclinadas, textos, botões, listas, barras e a navegação por teclado e controle.
-- Tudo é medido em "rem" (24 pixels numa tela 1080p) e cresce junto com a tela.
-- Por dentro um rem vale só 10, e o UIScale amplia: o Roblox não aceita letra maior que 100.
local Players = game:GetService("Players")
local UserInputService = game:GetService("UserInputService")
local U = {}
local R = 10
U.R = R
local LETRA = R * 1.17 -- o tamanho no Roblox conta a altura da linha, não a da letra
U.LETRA = LETRA
U.TINTA, U.TINTA2, U.TINTA3 = Color3.fromRGB(10, 15, 24), Color3.fromRGB(20, 28, 42), Color3.fromRGB(32, 43, 61)
U.PAPEL, U.CINZA, U.SOL = Color3.fromRGB(243, 239, 228), Color3.fromRGB(165, 176, 193), Color3.fromRGB(242, 193, 75)
U.AZUL, U.LARANJA, U.RUIM = Color3.fromRGB(61, 132, 201), Color3.fromRGB(220, 122, 52), Color3.fromRGB(224, 112, 95)
U.BRANCO, U.PRETO = Color3.new(1, 1, 1), Color3.new()
U.TIMES = { [0] = U.AZUL, [1] = U.LARANJA }
U.som = function(_nome: string) end
U.porTeclas = false -- só marca o item escolhido quando a pessoa não está usando o mouse
U.W, U.H = 80, 45
U.raiz = nil :: any
U.tela = nil :: any

local COND, TEXTO = "rbxasset://fonts/families/RobotoCondensed.json", "rbxasset://fonts/families/Roboto.json"
local PESOS = { [500] = Enum.FontWeight.Medium, [600] = Enum.FontWeight.SemiBold, [700] = Enum.FontWeight.Bold, [800] = Enum.FontWeight.ExtraBold, [900] = Enum.FontWeight.Heavy } :: { [number]: Enum.FontWeight }
local MAI = { ["á"] = "Á", ["à"] = "À", ["ã"] = "Ã", ["â"] = "Â", ["é"] = "É", ["ê"] = "Ê", ["í"] = "Í", ["ó"] = "Ó", ["ô"] = "Ô", ["õ"] = "Õ", ["ú"] = "Ú", ["ç"] = "Ç" } :: { [string]: string }
function U.maiusculas(s: string): string return (string.gsub(string.upper(s), "[\xC3][\x80-\xBF]", function(c) return MAI[c] or c end)) end
-- largura aproximada de um texto condensado, em rem
function U.largura(s: string, t: number): number
	local n = 0
	for _, c in utf8.codes(s) do
		n += if c == 32 then 0.24 elseif c == 105 or c == 108 or c == 46 or c == 44 or c == 58 or c == 124 or c == 39 or c == 73 then 0.25
			elseif c == 109 or c == 119 or c == 77 or c == 87 then 0.78 elseif c >= 65 and c <= 90 then 0.57 else 0.5
	end
	return n * t
end

-- ---------- base ----------
function U.quadro(pai: Instance, x: number, y: number, w: number, h: number, cor: Color3?, transp: number?): Frame
	local f = Instance.new("Frame")
	f.BorderSizePixel = 0; f.Position = UDim2.fromOffset(x * R, y * R); f.Size = UDim2.fromOffset(w * R, h * R)
	if cor then f.BackgroundColor3 = cor; f.BackgroundTransparency = transp or 0 else f.BackgroundTransparency = 1 end
	f.Parent = pai
	return f
end
export type Estilo = { t: number?, cor: Color3?, c: boolean?, p: number?, i: boolean?, a: string?, v: string?, quebra: boolean?, m: boolean?, corta: boolean?, rico: boolean? }
local LADO = { e = Enum.TextXAlignment.Left, c = Enum.TextXAlignment.Center, d = Enum.TextXAlignment.Right } :: { [string]: Enum.TextXAlignment }
local function vestir(l: any, e: Estilo)
	l.TextSize = (e.t or 1) * LETRA
	l.TextColor3 = e.cor or U.PAPEL
	l.FontFace = Font.new(if e.c then COND else TEXTO, PESOS[e.p or (if e.c then 700 else 500)], if e.i then Enum.FontStyle.Italic else Enum.FontStyle.Normal)
	l.TextXAlignment = LADO[e.a or "e"]
	l.TextYAlignment = if e.v == "t" then Enum.TextYAlignment.Top else Enum.TextYAlignment.Center
	l.TextWrapped = e.quebra == true
	l.TextTruncate = if e.corta then Enum.TextTruncate.AtEnd else Enum.TextTruncate.None
	l.RichText = e.rico == true
end
function U.texto(pai: Instance, x: number, y: number, w: number, h: number, s: string, e: Estilo): TextLabel
	local l = Instance.new("TextLabel")
	l.BackgroundTransparency = 1; l.BorderSizePixel = 0
	l.Position = UDim2.fromOffset(x * R, y * R); l.Size = UDim2.fromOffset(w * R, h * R)
	vestir(l, e)
	l.Text = if e.m then U.maiusculas(s) else s
	l.Parent = pai
	return l
end
-- só escreve se mudou
local escrito: { [any]: any } = setmetatable({}, { __mode = "k" }) :: any
function U.txt(l: any, s: any): boolean
	local v = tostring(s)
	if escrito[l] == v then return false end
	escrito[l] = v; l.Text = v
	return true
end
function U.ver(o: any, on: boolean) if o.Visible ~= on then o.Visible = on end end
function U.sombra(l: GuiObject, t: number?): UIStroke
	local s = Instance.new("UIStroke")
	s.Color = U.PRETO; s.Transparency = t or 0.55; s.Thickness = 0.85; s.Parent = l
	return s
end
function U.canto(o: GuiObject, r: UDim) local c = Instance.new("UICorner"); c.CornerRadius = r; c.Parent = o end

-- ---------- placa inclinada ----------
local PW, PH, PS = 128, 64, 40
local forma: any = nil
function U.formas(imagem: (buffer, number, number) -> any)
	-- paralelogramo branco com borda suave; esticado em 9 partes, mantém a inclinação de 10 graus
	local b = buffer.create(PW * PH * 4)
	for y = 0, PH - 1 do
		local x0 = PS * (1 - (y + 0.5) / PH)
		for x = 0, PW - 1 do
			local a = math.clamp(x + 0.5 - x0 + 0.5, 0, 1) * math.clamp(x0 + PW - PS - (x + 0.5) + 0.5, 0, 1)
			buffer.writeu32(b, (y * PW + x) * 4, 0xffffff + math.floor(a * 255 + 0.5) * 16777216)
		end
	end
	forma = imagem(b, PW, PH)
end
export type Placa = { o: any, cor: (Color3) -> (), some: (number) -> () }
function U.placa(pai: Instance, x: number, y: number, w: number, h: number, cor: Color3, transp: number?): Placa
	local o: any
	if forma then
		o = Instance.new("ImageLabel")
		o.BackgroundTransparency = 1; o.ImageContent = forma; o.ImageColor3 = cor; o.ImageTransparency = transp or 0
		o.ScaleType = Enum.ScaleType.Slice; o.SliceCenter = Rect.new(PS, 1, PW - PS, PH - 1); o.SliceScale = 0.176 * h * R / PS
	else
		o = Instance.new("Frame"); o.BackgroundColor3 = cor; o.BackgroundTransparency = transp or 0
	end
	o.BorderSizePixel = 0
	o.Position = UDim2.fromOffset(x * R, y * R); o.Size = UDim2.fromOffset(w * R, h * R)
	o.Parent = pai
	local com = forma ~= nil
	return { o = o, cor = function(c) if com then o.ImageColor3 = c else o.BackgroundColor3 = c end end, some = function(t) if com then o.ImageTransparency = t else o.BackgroundTransparency = t end end }
end
-- recorte de uma folha de imagens: célula n (a partir de 0)
function U.recorte(pai: Instance, x: number, y: number, w: number, h: number, imagem: any, lado: number, colunas: number, n: number, cor: Color3?): ImageLabel
	local o = Instance.new("ImageLabel")
	o.BackgroundTransparency = 1; o.BorderSizePixel = 0; o.Position = UDim2.fromOffset(x * R, y * R); o.Size = UDim2.fromOffset(w * R, h * R)
	if imagem then
		(o :: any).ImageContent = imagem
		o.ImageRectSize = Vector2.new(lado, lado); o.ImageRectOffset = Vector2.new(n % colunas * lado, n // colunas * lado)
	end
	if cor then o.ImageColor3 = cor end
	o.Parent = pai
	return o
end
U.icones = nil :: any
U.nomesIcones = {} :: { [string]: number }
local SEM = { volta = "<", vai = ">", tocar = ">", pausar = "II", pular = ">|" } :: { [string]: string }
function U.icone(pai: Instance, x: number, y: number, t: number, nome: string, cor: Color3?): (Color3) -> ()
	if not U.icones then
		local l = U.texto(pai, x, y, t, t, SEM[nome] or "", { t = t * 0.8, c = true, p = 800, a = "c", cor = cor })
		return function(c) l.TextColor3 = c end
	end
	local o = U.recorte(pai, x, y, t, t, U.icones, 64, 32, U.nomesIcones[nome] or 0, cor or U.PAPEL)
	return function(c) o.ImageColor3 = c end
end

-- ---------- camadas e foco ----------
export type Item = { o: GuiObject, acao: (() -> ())?, lado: ((number) -> ())?, realce: (boolean) -> (), prioridade: number? }
export type Camada = { f: Frame, itens: { Item }, rola: ScrollingFrame?, abas: ((number) -> ())? }
U.camadas = {} :: { Camada } -- de baixo para cima
local foco: Item? = nil
function U.camada(f: Frame): Camada
	local c: Camada = { f = f, itens = {}, rola = nil, abas = nil }
	table.insert(U.camadas, c)
	return c
end
function U.tirar(c: Camada)
	local i = table.find(U.camadas, c)
	if i then table.remove(U.camadas, i) end
	if foco and table.find(c.itens, foco) then foco = nil end
end
local function aparece(o: Instance): boolean
	local x: Instance? = o
	while x and x ~= U.tela do
		if x:IsA("GuiObject") and not x.Visible then return false end
		x = x.Parent
	end
	return x == U.tela
end
function U.topo(): Camada?
	for i = #U.camadas, 1, -1 do
		local c = U.camadas[i]
		if #c.itens > 0 and aparece(c.f) then return c end
	end
	return nil
end
function U.focar(i: Item?, calado: boolean?)
	if foco == i then return end
	if foco then foco.realce(false) end
	foco = i
	if i then
		i.realce(true)
		if not calado then U.som("passa") end
		-- rola a lista até o item aparecer
		local c = U.topo()
		local r = c and c.rola
		if r and i.o:IsDescendantOf(r) then
			local topo = i.o.AbsolutePosition.Y - r.AbsolutePosition.Y
			local base = topo + i.o.AbsoluteSize.Y - r.AbsoluteSize.Y
			if topo < 0 then r.CanvasPosition += Vector2.new(0, topo - 10) elseif base > 0 then r.CanvasPosition += Vector2.new(0, base + 10) end
		end
	end
end
function U.primeiro()
	if not U.porTeclas then return end
	local c = U.topo()
	if not c then return end
	local melhor: Item? = nil
	for _, i in c.itens do
		if aparece(i.o) and (not melhor or (i.prioridade or 0) > (melhor.prioridade or 0)) then melhor = i end
	end
	U.focar(melhor, true)
end
-- vai para o item mais próximo naquela direção
function U.andar(dx: number, dy: number)
	local c = U.topo()
	if not c then return end
	U.porTeclas = true
	local cur = foco
	if not cur or not table.find(c.itens, cur) or not aparece(cur.o) then U.focar(nil); U.primeiro(); return end
	if dx ~= 0 and cur.lado then cur.lado(dx); U.som("passa"); return end
	local a, as = cur.o.AbsolutePosition, cur.o.AbsoluteSize
	local melhor: Item?, menos = nil, math.huge
	for _, e in c.itens do
		if e ~= cur and aparece(e.o) then
			local b, bs = e.o.AbsolutePosition, e.o.AbsoluteSize
			local x, y = b.X + bs.X / 2 - a.X - as.X / 2, b.Y + bs.Y / 2 - a.Y - as.Y / 2
			local frente = if dx ~= 0 then x * dx else y * dy
			if frente >= 4 then
				local fora = if dx ~= 0 then math.max(0, math.abs(y) - (as.Y + bs.Y) / 2) else math.max(0, math.abs(x) - (as.X + bs.X) / 2)
				local d = frente + fora * (if dx ~= 0 then 3 else 1.2) + math.abs(if dx ~= 0 then y else x) * 0.05
				if d < menos then menos = d; melhor = e end
			end
		end
	end
	if melhor then U.focar(melhor) end
end
function U.escolher()
	local c = U.topo()
	if not c then return end
	if foco and table.find(c.itens, foco) and aparece(foco.o) then
		if foco.acao then U.som("clique"); foco.acao() elseif foco.lado then foco.lado(1); U.som("passa") end
	else U.porTeclas = true; U.primeiro() end
end
local function item(c: Camada, o: GuiButton, realce: (boolean) -> (), acao: (() -> ())?, lado: ((number) -> ())?): Item
	local i: Item = { o = o, acao = acao, lado = lado, realce = realce }
	table.insert(c.itens, i)
	o.MouseEnter:Connect(function() if UserInputService.MouseEnabled then if foco and foco ~= i then foco.realce(false) end; foco = i; realce(true) end end)
	o.MouseLeave:Connect(function() if foco == i then foco = nil end; realce(false) end)
	if acao then o.Activated:Connect(function() U.porTeclas = false; U.som("clique"); acao() end) end
	return i
end
U.item = item
local function alvo(pai: Instance, x: number, y: number, w: number, h: number): TextButton
	local b = Instance.new("TextButton")
	b.BackgroundTransparency = 1; b.BorderSizePixel = 0; b.Text = ""; b.AutoButtonColor = false; b.Selectable = false
	b.Position = UDim2.fromOffset(x * R, y * R); b.Size = UDim2.fromOffset(w * R, h * R); b.Parent = pai
	return b
end
U.alvo = alvo

-- ---------- botões ----------
export type Botao = { o: TextButton, item: Item, texto: TextLabel, marcar: (boolean) -> (), ligar: (boolean) -> () }
-- tipo: normal, principal (amarelo), aba, lista (some até ser escolhido), placa (cartão grande)
function U.botao(c: Camada, pai: Instance, x: number, y: number, w: number, h: number, s: string, tipo: string, acao: () -> (), o: { nota: string?, icone: string?, t: number?, antes: string? }?): Botao
	local op: any = o or {}
	local b = alvo(pai, x, y, w, h)
	local fundo = if tipo == "principal" then U.SOL elseif tipo == "lista" then U.PAPEL else U.TINTA3
	local frente = if tipo == "principal" then U.TINTA else U.PAPEL
	local p = U.placa(b, 0, 0, w, h, fundo, if tipo == "lista" then 1 else 0)
	local grande = tipo == "lista" or tipo == "placa"
	local t = op.t or (if grande then 1.95 elseif tipo == "aba" then 1.05 else 1.15)
	local ini = if grande then 1.3 elseif op.antes then 1.2 + t * 1.5 else 0.3
	local topo = h / 2 - (t * 1.12 + 1.1) / 2 -- título e nota juntos, no meio da placa
	local l = U.texto(b, ini, if op.nota then topo else 0, w - ini - 0.3, if op.nota then t * 1.05 else h, s, { t = t, c = true, p = if grande then 800 else 700, i = grande, a = if grande or op.antes then "e" else "c", cor = frente, m = true })
	local nota = if op.nota then U.texto(b, ini, topo + t * 1.12, w - ini - 1, 1.1, op.nota, { t = 0.9, cor = frente }) else nil
	if nota then nota.TextTransparency = 0.25 end
	local ic = if op.icone then U.icone(b, w - 2.9, h / 2 - 0.85, 1.7, op.icone, frente) else nil
	local ia = if op.antes then U.icone(b, 0.95, h / 2 - t * 0.6, t * 1.2, op.antes, frente) else nil
	local marcado, dentro, desligado = false, false, false
	local function pintar()
		local claro = dentro or (marcado and tipo == "aba")
		local cf = if claro then U.PAPEL elseif marcado then U.SOL else fundo
		local ct = if claro or marcado then U.TINTA else frente
		if tipo == "lista" then p.some(if dentro then 0 else 1) end
		p.cor(cf); l.TextColor3 = ct
		if nota then nota.TextColor3 = ct end
		if ic then ic(ct) end
		if ia then ia(ct) end
		l.TextTransparency = if desligado then 0.6 else 0
		if grande then b.Position = UDim2.fromOffset((x + (if dentro then (if tipo == "lista" then 1.3 else 0.5) else 0)) * R, y * R) end
	end
	local it = item(c, b, function(on) dentro = on and not desligado; pintar() end, function() if not desligado then acao() end end)
	return { o = b, item = it, texto = l, marcar = function(on) marcado = on; pintar() end, ligar = function(on) desligado = not on; pintar() end }
end

-- ---------- linhas de opção ----------
local ajudar: (string) -> () = function() end
function U.ajuda(f: (string) -> ()) ajudar = f end
local function linha(pai: Instance, x: number, y: number, w: number, nome: string): (TextButton, Frame)
	local b = alvo(pai, x, y, w, 3)
	local fundo = U.quadro(b, 0, 0, w, 3, U.BRANCO, 1)
	U.quadro(b, 0, 2.96, w, 0.04, U.BRANCO, 0.89)
	U.texto(b, 0.9, 0, w - 1, 3, nome, { t = 1.02 })
	return b, fundo
end
-- escolha entre valores, com setas dos lados
function U.escolha(c: Camada, pai: Instance, x: number, y: number, w: number, nome: string, valores: { { any } }, atual: any, muda: (any) -> (), ajuda: string?)
	local b, fundo = linha(pai, x, y, w, nome)
	local n = 1
	for i, v in valores do if v[1] == atual then n = i end end
	local lw = math.min(16, w * 0.52)
	local l = U.texto(b, w - lw + 1.6, 0, lw - 3.2, 3, "", { t = 1.2, c = true, a = "c", corta = true })
	local function por() l.Text = valores[n][2] end
	local function vai(d: number) n = (n - 1 + d) % #valores + 1; por(); muda(valores[n][1]) end
	por()
	for _, d in { -1, 1 } do
		local s = alvo(b, if d < 0 then w - lw else w - 1.7, 0.4, 1.7, 2.2)
		U.icone(s, 0.25, 0.5, 1.2, if d < 0 then "volta" else "vai")
		s.ZIndex = 2
		s.Activated:Connect(function() U.som("clique"); vai(d) end)
	end
	item(c, b, function(on) fundo.BackgroundTransparency = if on then 0.9 else 1; l.TextColor3 = if on then U.SOL else U.PAPEL; if on then ajudar(ajuda or "") end end, function() vai(1) end, vai)
end
function U.chave(c: Camada, pai: Instance, x: number, y: number, w: number, nome: string, atual: boolean, muda: (boolean) -> (), ajuda: string?)
	local b, fundo = linha(pai, x, y, w, nome)
	local on = atual
	local p = U.placa(b, w - 4, 0.72, 3.1, 1.55, U.TINTA3)
	local q = U.placa(b, 0, 0.94, 1.35, 1.11, U.CINZA)
	local function por()
		p.cor(if on then U.SOL else U.TINTA3); q.cor(if on then U.TINTA else U.CINZA)
		q.o.Position = UDim2.fromOffset((w - 4 + (if on then 1.5 else 0.25)) * R, 0.94 * R)
	end
	por()
	item(c, b, function(v) fundo.BackgroundTransparency = if v then 0.9 else 1; if v then ajudar(ajuda or "") end end, function() on = not on; por(); muda(on) end)
end
function U.barra(c: Camada, pai: Instance, x: number, y: number, w: number, nome: string, min: number, max: number, atual: number, muda: (number) -> (), ajuda: string?)
	local b, fundo = linha(pai, x, y, w, nome)
	local v = atual
	local lw = math.min(13.4, w * 0.42)
	local bx = w - lw - 3.6
	local trilho = alvo(b, bx, 0.7, lw, 1.6)
	trilho.ZIndex = 2
	U.placa(trilho, 0, 0.59, lw, 0.42, U.TINTA3)
	local cheio = U.placa(trilho, 0, 0.59, lw, 0.42, U.SOL)
	local pino = U.quadro(trilho, 0, 0.1, 0.7, 1.4, U.PAPEL)
	local l = U.texto(b, w - 3.4, 0, 2.6, 3, "", { t = 1.2, c = true, a = "d" })
	local function por()
		local k = (v - min) / (max - min)
		cheio.o.Size = UDim2.fromOffset(math.max(0.01, k * lw) * R, 0.42 * R)
		pino.Position = UDim2.fromOffset((k * lw - 0.35) * R, 0.1 * R)
		l.Text = tostring(v)
	end
	local function vai(n: number) n = math.clamp(math.round(n), min, max); if n ~= v then v = n; por(); muda(v) end end
	por()
	local solta: { RBXScriptConnection } = {}
	local function ler(px: number) vai(min + (px - trilho.AbsolutePosition.X) / math.max(1, trilho.AbsoluteSize.X) * (max - min)) end
	trilho.InputBegan:Connect(function(i)
		if i.UserInputType ~= Enum.UserInputType.MouseButton1 and i.UserInputType ~= Enum.UserInputType.Touch then return end
		ler(i.Position.X)
		for _, s in solta do s:Disconnect() end
		table.clear(solta)
		table.insert(solta, UserInputService.InputChanged:Connect(function(m)
			if m == i or m.UserInputType == Enum.UserInputType.MouseMovement then ler(m.Position.X) end
		end))
		table.insert(solta, UserInputService.InputEnded:Connect(function(m)
			if m == i or m.UserInputType == i.UserInputType then for _, s in solta do s:Disconnect() end; table.clear(solta) end
		end))
	end)
	item(c, b, function(on) fundo.BackgroundTransparency = if on then 0.9 else 1; if on then ajudar(ajuda or "") end end, nil, function(d) vai(v + d * (max - min) / 20) end)
end
function U.campo(c: Camada, pai: Instance, x: number, y: number, w: number, dica: string, max: number, pronto: (string) -> ()): TextBox
	local f = U.quadro(pai, x, y, w, 2.9, U.BRANCO, 0.93)
	local risco = U.quadro(f, 0, 2.78, w, 0.12, U.BRANCO, 0.7)
	local t = Instance.new("TextBox")
	t.BackgroundTransparency = 1; t.BorderSizePixel = 0; t.Position = UDim2.fromOffset(0.8 * R, 0); t.Size = UDim2.fromOffset((w - 1.6) * R, 2.8 * R)
	vestir(t, { t = 1.4, c = true }); t.PlaceholderText = dica; t.PlaceholderColor3 = U.CINZA; t.Text = ""; t.ClearTextOnFocus = false; t.Parent = f
	t:GetPropertyChangedSignal("Text"):Connect(function()
		local s = string.sub(string.gsub(string.upper(t.Text), "[^A-Z0-9]", ""), 1, max)
		if s ~= t.Text then t.Text = s end
	end)
	t.FocusLost:Connect(function(enter) if enter then pronto(t.Text) end end)
	table.insert(c.itens, { o = f, acao = function() t:CaptureFocus() end, realce = function(on) risco.BackgroundColor3 = if on then U.SOL else U.BRANCO; risco.BackgroundTransparency = if on then 0 else 0.7 end })
	return t
end
function U.titulo(pai: Instance, x: number, y: number, w: number, s: string): TextLabel
	return U.texto(pai, x, y, w, 1.1, s, { t = 1.05, c = true, cor = U.SOL, m = true })
end
function U.nota(pai: Instance, x: number, y: number, w: number, h: number, s: string): TextLabel
	return U.texto(pai, x, y, w, h, s, { t = 0.9, cor = U.CINZA, quebra = true, v = "t" })
end
-- tecla desenhada como um quadradinho claro. Devolve a largura
function U.tecla(pai: Instance, x: number, y: number, s: string, t: number): number
	local w = math.max(t * 1.6, U.largura(s, t) + t * 0.9)
	local f = U.quadro(pai, x, y, w, t * 1.5, U.PAPEL)
	U.canto(f, UDim.new(0, 2))
	U.texto(f, 0, 0, w, t * 1.45, s, { t = t, c = true, cor = U.TINTA, a = "c" })
	return w
end
-- botão do controle, com o desenho da marca que o Roblox reconhece
function U.botaoPad(pai: Instance, x: number, y: number, nome: string, t: number): number
	local o = Instance.new("ImageLabel")
	o.BackgroundTransparency = 1; o.Position = UDim2.fromOffset(x * R, y * R); o.Size = UDim2.fromOffset(t * R, t * R)
	local ok, img = pcall(function() return UserInputService:GetImageForKeyCode((Enum.KeyCode :: any)[nome]) end)
	if ok then o.Image = img end
	o.Parent = pai
	return t
end

-- ---------- tela ----------
U.aoMudar = {} :: { () -> () }
local escala: UIScale
-- pixels da tela para a medida interna
function U.px(v: number): number return v / escala.Scale end
local function medir()
	local v = U.tela.AbsoluteSize
	if v.X < 2 or v.Y < 2 then return end
	local rem = math.clamp(math.min(v.X * 0.0125, v.Y * 0.02222), 10, 40)
	local w, h = v.X / rem, v.Y / rem
	if math.abs(w - U.W) < 0.01 and math.abs(h - U.H) < 0.01 and escala.Scale == rem / R then return end
	U.W, U.H = w, h
	escala.Scale = rem / R
	U.raiz.Size = UDim2.fromOffset(w * R, h * R)
	for _, f in U.aoMudar do f() end
end
-- pai: só para a prova dentro do Roblox, onde não há jogador
function U.iniciar(pai: Instance?)
	local g = Instance.new("ScreenGui")
	g.Name = "AeroVolei"; g.IgnoreGuiInset = true; g.ResetOnSpawn = false; g.ZIndexBehavior = Enum.ZIndexBehavior.Sibling; g.DisplayOrder = 5
	pcall(function() (g :: any).ScreenInsets = Enum.ScreenInsets.DeviceSafeInsets end)
	g.Parent = pai or Players.LocalPlayer:WaitForChild("PlayerGui")
	U.tela = g
	local r = Instance.new("Frame")
	r.BackgroundTransparency = 1; r.BorderSizePixel = 0; r.Parent = g
	escala = Instance.new("UIScale"); escala.Parent = r
	U.raiz = r
	medir()
	g:GetPropertyChangedSignal("AbsoluteSize"):Connect(medir)
end
return U
