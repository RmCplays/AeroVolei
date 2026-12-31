-- Roblox de mentira para os testes: roda o servidor e vários jogadores de verdade (os mesmos arquivos do jogo),
-- com tempo simulado, rede com atraso e perda, e telas que podem virar imagem. Não substitui testar no Roblox.
local fs, serde, luau = require("@lune/fs"), require("@lune/serde"), require("@lune/luau")
local RB = require("@lune/roblox") :: any
local Enum, Vector2, Vector3, CFrame, UDim2 = RB.Enum, RB.Vector2, RB.Vector3, RB.CFrame, RB.UDim2
local b64 = require("./base64") :: any
local LETRAS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
local function fechar64(s: string): string
	local t = {}
	for i = 1, #s, 3 do
		local a, b, c = string.byte(s, i, i + 2)
		local v = a * 65536 + (b or 0) * 256 + (c or 0)
		for k = 0, 3 do local n = v // 64 ^ (3 - k) % 64 + 1; table.insert(t, if (k == 2 and not b) or (k == 3 and not c) then "=" else string.sub(LETRAS, n, n)) end
	end
	return table.concat(t)
end
local E = {}
E.erros = {} :: { string } -- tudo que o Roblox escreveria em vermelho
E.avisos = {} :: { string }
E.agora = 1000
E.atraso, E.perda = 0, 0 -- rede: segundos de ida e parte dos pacotes rápidos que somem
E.dormindo = false -- aba escondida
local real = os.clock

-- ---------- tarefas ----------
local espera: { { any } } = {} -- { quando, thread, argumentos, começou }
local ordem = 0
local function rodar(th: thread, ...)
	local r = table.pack(coroutine.resume(th, ...))
	if not r[1] then
		local m = tostring(r[2]) .. "\n" .. debug.traceback(th)
		table.insert(E.erros, m); print("ERRO " .. m)
	end
end
local function agendar(t: number, th: thread, ...) ordem += 1; table.insert(espera, { E.agora + t, ordem, th, table.pack(...), E.agora }) end
local tarefas = {
	spawn = function(f: any, ...) local th = if type(f) == "thread" then f else coroutine.create(f); rodar(th, ...); return th end,
	defer = function(f: any, ...) local th = if type(f) == "thread" then f else coroutine.create(f); agendar(0, th, ...); return th end,
	delay = function(t: number, f: any, ...) local th = coroutine.create(f); agendar(t, th, ...); return th end,
	wait = function(t: number?) local de = E.agora; agendar(math.max(t or 0, 1 / 1000), coroutine.running()); coroutine.yield(); return E.agora - de end,
	cancel = function(th: thread) for i, x in espera do if x[3] == th then table.remove(espera, i); break end end end,
}
E.tarefas = tarefas

-- ---------- sinais ----------
local function sinal()
	local l: { any } = {}
	local s = {}
	function s.Connect(_, f) local c = { Connected = true }; function c.Disconnect() c.Connected = false; local i = table.find(l, c); if i then table.remove(l, i) end end; (c :: any).f = f; table.insert(l, c); return c end
	function s.Once(_, f) local c; c = s:Connect(function(...) c:Disconnect(); f(...) end); return c end
	function s.Wait() local th = coroutine.running(); s:Once(function(...) agendar(0, th, ...) end); return coroutine.yield() end
	function s.disparar(...) for _, c in table.clone(l) do if c.Connected then tarefas.spawn((c :: any).f, ...) end end end
	function s.quantos() return #l end
	return s
end

-- ---------- objetos ----------
local D: { [any]: any } = setmetatable({}, { __mode = "k" }) :: any
E.D = D
local META = {}
local molde: { [string]: any } = {}
local function doTipo(classe: string): any
	if not molde[classe] then molde[classe] = RB.Instance.new(classe) end
	return molde[classe]
end
local NADA = {}
-- o que a lista do Lune não conhece ou não sabe o valor inicial
local EXTRA: { [string]: { [string]: any } } = {
	TextLabel = { TextBounds = Vector2.zero }, GuiObject = { AbsolutePosition = Vector2.zero, AbsoluteSize = Vector2.zero },
	ImageLabel = { ImageContent = NADA, Image = "" }, MeshPart = { TextureContent = NADA, DoubleSided = false }, BasePart = { LocalTransparencyModifier = 0, Transparency = 0 },
	Sound = { IsPlaying = false, IsLoaded = true, TimePosition = 0, TimeLength = 0, PlaybackRegionsEnabled = false, PlaybackRegion = NADA, LoopRegion = NADA }, Attachment = { WorldPosition = Vector3.zero },
	Camera = { ViewportSize = Vector2.new(1920, 1080) }, ScreenGui = { ScreenInsets = Enum.ScreenInsets.CoreUISafeInsets, AbsoluteSize = Vector2.zero, AbsolutePosition = Vector2.zero }, SurfaceGui = {}, RemoteFunction = { OnServerInvoke = NADA }, TeleportOptions = { ServerInstanceId = "" },
	UserInputService = { MouseBehavior = Enum.MouseBehavior.Default, MouseIconEnabled = true, MouseEnabled = true, KeyboardEnabled = true, TouchEnabled = false, GamepadEnabled = false },
	GuiService = { AutoSelectGuiEnabled = true, GuiNavigationEnabled = true, TouchControlsEnabled = true, MenuIsOpen = false },
	Players = { LocalPlayer = NADA, CharacterAutoLoads = true, MaxPlayers = 100 }, ParticleEmitter = { ShapeInOut = Enum.ParticleEmitterShapeInOut.Outward, Shape = Enum.ParticleEmitterShape.Box, ShapeStyle = Enum.ParticleEmitterShapeStyle.Volume },
	Player = { UserId = 0, DisplayName = "" }, Terrain = { WaterColor = RB.Color3.new(), WaterTransparency = 0, WaterReflectance = 0, WaterWaveSize = 0, WaterWaveSpeed = 0 },
	DataModel = { JobId = "", PrivateServerId = "", PlaceId = 0, PlaceVersion = 0, GameId = 0, CreatorId = 0 }, ExperienceInviteOptions = { LaunchData = "" }, MarketplaceService = { ProcessReceipt = NADA }, Workspace = { CurrentCamera = NADA, Terrain = NADA }, ScrollingFrame = { AbsoluteCanvasSize = Vector2.zero, AbsoluteWindowSize = Vector2.zero }, UIStroke = {}, Lighting = { ClockTime = 14, GeographicLatitude = 41, OutdoorAmbient = RB.Color3.new(0.5, 0.5, 0.5) },
}
local EVENTOS = {}
for _, k in { "MouseEnter", "MouseLeave", "Activated", "InputBegan", "InputChanged", "InputEnded", "FocusLost", "Focused", "Ended", "OnClientEvent", "OnServerEvent", "PlayerAdded", "PlayerRemoving", "Heartbeat", "RenderStepped",
	"MenuOpened", "MenuClosed", "WindowFocusReleased", "WindowFocused", "GamepadConnected", "GamepadDisconnected", "TeleportInitFailed", "Changed", "ChildAdded", "Destroying" } do EVENTOS[k] = true end
local cacheE: { [string]: { [string]: boolean } } = {}
local function eh(classe: string, x: string): boolean
	local t = cacheE[classe]
	if not t then t = {}; cacheE[classe] = t end
	if t[x] == nil then
		local ok, r = pcall(function() return doTipo(classe):IsA(x) end)
		t[x] = (ok and r) or classe == x
	end
	return t[x]
end
local cacheP: { [string]: { [string]: any } } = {}
local function padrao(classe: string, k: string): any -- nil: não existe; NADA: existe e começa vazio
	local t = cacheP[classe]
	if not t then t = {}; cacheP[classe] = t end
	if t[k] ~= nil then return if t[k] == false then nil else t[k].v end
	for c, l in EXTRA do if l[k] ~= nil and eh(classe, c) then t[k] = { v = l[k] }; return l[k] end end
	local ok, v = pcall(function() return doTipo(classe)[k] end)
	if ok then t[k] = { v = if v == nil then NADA else v } elseif string.find(tostring(v), "missing default") then t[k] = { v = NADA } else t[k] = false end
	return if t[k] then t[k].v else nil
end
local M: { [string]: any } = {}
local function novo(classe: string, dono: any?): any
	local o = setmetatable({}, META)
	D[o] = { c = classe, p = {}, f = {}, pai = nil, s = {}, a = {}, nome = classe, dono = dono }
	return o
end
E.novo = novo
local function avisarPai(o: any) local d = D[o]; if d.muda then for _, s in d.muda do s.disparar() end end end
local function porPai(o: any, pai: any)
	local d = D[o]
	if d.morto and pai then error("The Parent property of " .. d.nome .. " is locked", 3) end
	if d.pai == pai then return end
	if d.pai then local l = D[d.pai].f; local i = table.find(l, o); if i then table.remove(l, i) end end
	d.pai = pai
	if pai then table.insert(D[pai].f, o); local s = D[pai].s.ChildAdded; if s then s.disparar(o) end end
end
-- medidas na tela: x, y, largura, altura e escala
local function medir(o: any): (number, number, number, number, number)
	local d = D[o]
	if d.c == "ScreenGui" then local t = d.tela or Vector2.new(1920, 1080); return 0, 0, t.X, t.Y, 1 end
	if not d.pai or not (eh(D[d.pai].c, "GuiObject") or D[d.pai].c == "ScreenGui") then return 0, 0, 0, 0, 1 end
	local x, y, w, h, s = medir(d.pai)
	local s2 = s
	for _, f in d.f do if D[f].c == "UIScale" then s2 *= f.Scale end end
	local P, T, A = o.Position, o.Size, o.AnchorPoint
	local lw, lh = T.X.Scale * w + T.X.Offset * s2, T.Y.Scale * h + T.Y.Offset * s2
	if D[d.pai].c == "ScrollingFrame" then local c = d.pai.CanvasPosition; x -= c.X; y -= c.Y end
	return x + P.X.Scale * w + P.X.Offset * s - A.X * lw, y + P.Y.Scale * h + P.Y.Offset * s - A.Y * lh, lw, lh, s2
end
E.medir = medir
META.__index = function(o, k)
	local d = D[o]
	if k == "Parent" then return d.pai elseif k == "Name" then return d.nome elseif k == "ClassName" then return d.c end
	local v = d.p[k]
	if v ~= nil then return v end
	if k == "AbsolutePosition" then local x, y = medir(o); return Vector2.new(x, y) elseif k == "AbsoluteSize" then local _, _, w, h = medir(o); return Vector2.new(w, h) end
	if EVENTOS[k] then local s = d.s[k]; if not s then s = sinal(); d.s[k] = s end; return s end
	if d.m and d.m[k] then return d.m[k] end
	if k == "Position" and eh(d.c, "BasePart") then return o.CFrame.Position end
	if M[k] then return M[k] end
	local p = padrao(d.c, k)
	if p ~= nil then return if p == NADA then nil else p end
	for _, f in d.f do if D[f].nome == k then return f end end
	error(`{k} is not a valid member of {d.c} "{d.nome}"`, 2)
end
META.__newindex = function(o, k, v)
	local d = D[o]
	if k == "Parent" then porPai(o, v); return elseif k == "Name" then d.nome = v; return end
	if d.livre then d.p[k] = v; return end
	local p = padrao(d.c, k)
	if p == nil then error(`{k} is not a valid member of {d.c} "{d.nome}"`, 2) end
	if p ~= NADA and v ~= nil and typeof(p) ~= typeof(v) then error(`invalid argument #3 ({typeof(p)} expected, got {typeof(v)}) em {d.c}.{k}`, 2) end
	if type(v) == "number" and v ~= v then error(`NaN em {d.c}.{k}`, 2) end
	if k == "CFrame" and v.X ~= v.X then error(`NaN em {d.c}.CFrame`, 2) end
	if d.p[k] == v and v ~= nil then return end
	d.p[k] = v
	local s = d.muda and d.muda[k]
	if s then s.disparar() end
end
META.__tostring = function(o) return D[o].nome end
E.meta = META
function M.IsA(o, c) return eh(D[o].c, c) end
function M.GetChildren(o) return table.clone(D[o].f) end
function M.GetDescendants(o) local l = {}; local function r(x) for _, f in D[x].f do table.insert(l, f); r(f) end end; r(o); return l end
function M.FindFirstChild(o, n) for _, f in D[o].f do if D[f].nome == n then return f end end; return nil end
function M.WaitForChild(o, n) for _ = 1, 100000 do local f = M.FindFirstChild(o, n); if f then return f end; tarefas.wait() end; error("infinite yield " .. n) end
function M.IsDescendantOf(o, p) local x = D[o].pai; while x do if x == p then return true end; x = D[x].pai end; return false end
function M.Destroy(o)
	porPai(o, nil); D[o].morto = true
	if D[o].s.Destroying then D[o].s.Destroying.disparar() end
	for _, f in table.clone(D[o].f) do M.Destroy(f) end
end
function M.ClearAllChildren(o) for _, f in table.clone(D[o].f) do M.Destroy(f) end end
function M.Clone(o)
	local d = D[o]
	local n = novo(d.c, d.dono)
	local e = D[n]
	e.nome = d.nome; e.p = table.clone(d.p); e.a = table.clone(d.a); e.malha = d.malha
	for _, f in d.f do porPai(M.Clone(f), n) end
	return n
end
function M.SetAttribute(o, k, v) D[o].a[k] = v end
function M.GetAttribute(o, k) return D[o].a[k] end
function M.GetPropertyChangedSignal(o, k) local d = D[o]; if padrao(d.c, k) == nil then error(k .. " não existe") end; d.muda = d.muda or {}; d.muda[k] = d.muda[k] or sinal(); return d.muda[k] end
function M.Emit() end
function M.Play(o) if D[o].c == "Sound" then D[o].p.IsPlaying = true; if not o.Looped then tarefas.delay(0.3, function() D[o].p.IsPlaying = false end) end end end
function M.Stop(o) D[o].p.IsPlaying = false end
M.Pause = M.Stop
function M.SetTeleportData(o, x) D[o].dados = x end
function M.CaptureFocus(o) D[o].foco = true; E.focada = o end
function M.WorldToViewportPoint(o, p)
	local v = o.CFrame:PointToObjectSpace(p)
	local t = o.ViewportSize
	local f = t.Y / 2 / math.tan(math.rad(o.FieldOfView) / 2)
	local z = -v.Z
	local q = if math.abs(z) < 1e-4 then 1e-4 else z
	return Vector3.new(t.X / 2 + v.X / q * f, t.Y / 2 - v.Y / q * f, z)
end

-- ---------- o que atravessa a rede ----------
local function copia(v: any, onde: string): any
	local t = type(v)
	if t == "table" and not D[v] then
		local n, r = #v, {}
		for k in v do
			if type(k) == "number" then if n == 0 or k > n or k % 1 ~= 0 then error(`{onde}: lista com buraco ou número como nome ({k})`) end
			elseif type(k) ~= "string" then error(`{onde}: chave {typeof(k)}`) elseif n > 0 then error(`{onde}: tabela mista, some "{k}"`) end
		end
		for k, x in v do r[k] = copia(x, onde .. "." .. tostring(k)) end
		return r
	elseif t == "buffer" then local b = buffer.create(buffer.len(v)); buffer.copy(b, 0, v); return b
	elseif t == "function" or t == "thread" then error(onde .. ": não atravessa a rede: " .. t) end
	return v
end
local function mandar(rapido: boolean, f: () -> ())
	if rapido and math.random() < E.perda then return end
	if E.atraso == 0 then agendar(0, coroutine.create(f)) else agendar(E.atraso * (if rapido then 0.8 + math.random() * 0.4 else 1), coroutine.create(f)) end
end
E.pacotes = { n = 0, bytes = 0, maior = 0 }
local function pesar(b: any) if type(b) == "buffer" then local n = buffer.len(b); E.pacotes.n += 1; E.pacotes.bytes += n; E.pacotes.maior = math.max(E.pacotes.maior, n); if n > 900 then error("pacote rápido grande demais: " .. n) end end end

-- ---------- guardados na nuvem ----------
local nuvem: { [string]: any } = {}
E.nuvem = nuvem
E.nuvemFora = false
local function guarda(v: any): any if v == nil then return nil end; copia(v, "nuvem"); local j = serde.encode("json", v); return serde.decode("json", j) end
local function loja(nome: string): any
	nuvem[nome] = nuvem[nome] or {}
	local t = nuvem[nome]
	local function rede() tarefas.wait(0.05); if E.nuvemFora then error("502: fora do ar") end end
	return {
		GetAsync = function(_, k) rede(); return guarda(t[k]) end,
		SetAsync = function(_, k, v) rede(); t[k] = guarda(v) end,
		UpdateAsync = function(_, k, f) rede(); local v = f(guarda(t[k])); if v == nil then return nil end; t[k] = guarda(v); return guarda(v) end,
		RemoveAsync = function(_, k) rede(); t[k] = nil end,
	}
end

-- mapa ordenado: vence no prazo e guarda a posição de cada item
local function ordenado(nome: string): any
	nuvem[nome] = nuvem[nome] or {}
	local t = nuvem[nome]
	local function rede() tarefas.wait(0.05); if E.nuvemFora then error("502: fora do ar") end; for k, x in t do if E.agora > x.ate then t[k] = nil end end end
	return {
		UpdateAsync = function(_, k, f, dura) rede(); local x = t[k]; local v, sk = f(x and guarda(x.v), x and x.sk); if v == nil then return nil end; t[k] = { v = guarda(v), sk = sk, ate = E.agora + dura }; return guarda(v), sk end,
		RemoveAsync = function(_, k) rede(); t[k] = nil end,
		GetRangeAsync = function(_, _, n, _, ate)
			rede()
			local l = {}
			for k, x in t do if not ate or x.sk < ate.sortKey then table.insert(l, { key = k, value = guarda(x.v), sortKey = x.sk }) end end
			table.sort(l, function(a, b) return a.sortKey < b.sortKey end)
			while #l > n do table.remove(l) end
			return l
		end,
	}
end

-- ---------- malhas e imagens ----------
E.contas = { malhas = 0, triangulos = 0, imagens = 0, abertas = 0 }
E.semMalhas = false
local function malha(): any
	local m = { v = {}, n = {}, c = {}, u = {}, t = {}, fn = {}, fc = {}, fu = {} } :: any
	E.contas.abertas += 1
	if E.contas.abertas > 6 then error("malhas abertas demais ao mesmo tempo") end
	function m:AddVertex(p) table.insert(m.v, p); return #m.v end
	function m:AddNormal(p) table.insert(m.n, p); return #m.n end
	function m:AddColor(p, a) table.insert(m.c, { p, a }); return #m.c end
	function m:AddUV(p) table.insert(m.u, p); return #m.u end
	function m:AddTriangle(a, b, c)
		if not (m.v[a] and m.v[b] and m.v[c]) or a == b or b == c or a == c then error("triângulo inválido") end
		table.insert(m.t, { a, b, c }); return #m.t
	end
	function m:SetFaceNormals(f, l) for _, i in l do if not m.n[i] then error("normal inválida") end end; m.fn[f] = l end
	function m:SetFaceColors(f, l) for _, i in l do if not m.c[i] then error("cor inválida") end end; m.fc[f] = l end
	function m:SetFaceUVs(f, l) for _, i in l do if not m.u[i] then error("uv inválida") end end; m.fu[f] = l end
	function m:Destroy() if not m.fim then m.fim = true; E.contas.abertas -= 1 end end
	return m
end
local function imagem(o: any): any
	local w, h = o.Size.X, o.Size.Y
	if w > 1024 or h > 1024 then error("imagem maior que 1024") end
	E.contas.imagens += 1
	local im = { w = w, h = h, px = nil } :: any
	function im:WritePixelsBuffer(_, t, b) if buffer.len(b) ~= t.X * t.Y * 4 then error("tamanho errado da imagem") end; im.px = b end
	function im:Destroy() end
	return im
end
local function compactar(t: any) return t end
local Assets = {
	CreateEditableMesh = function() if E.semMalhas then error("The current thread cannot use EditableMesh") end; return malha() end,
	CreateEditableImage = function(_, o) if E.semMalhas then error("sem permissão") end; return imagem(o) end,
	CreateDataModelContentAsync = function(_, c) tarefas.wait(); return Enum.CreateContentResult.Success, { obj = c.obj } end,
	CreateMeshPartAsync = function(_, c)
		tarefas.wait()
		local m = c.obj
		if #m.t > 20000 or #m.v > 60000 then error(`malha grande demais: {#m.t}`) end
		if #m.t == 0 then error("malha vazia") end
		E.contas.malhas += 1; E.contas.triangulos += #m.t
		local a, b = nil, nil -- como no Roblox, ponto que nenhum triângulo usa não conta na medida
		for _, t in m.t do for k = 1, 3 do local p = m.v[t[k]]; a = if a then a:Min(p) else p; b = if b then b:Max(p) else p end end
		local p = novo("MeshPart"); D[p].malha = { m = compactar(m), a = a, b = b }; p.Size = b - a
		return p
	end,
}
local Content = { fromObject = function(o) return { obj = o } end, fromUri = function(u) return { uri = u } end, none = {} }

-- ---------- um lado do jogo (servidor ou um jogador) ----------
local RAIZ = "src/"
-- ler arquivo no Lune suspende a tarefa: tudo é lido antes de começar
local fontes: { [string]: any }, pastas: { [string]: { string } }, dados: { [string]: { string } } = {}, {}, {}
for _, p in { "comum", "servidor", "cliente" } do
	pastas[RAIZ .. p] = fs.readDir(RAIZ .. p)
	for _, f in pastas[RAIZ .. p] do local a = RAIZ .. p .. "/" .. f; fontes[a] = luau.compile(fs.readFile(a), { optimizationLevel = 1, debugLevel = 1 }) end
end
for _, p in fs.readDir("dados") do
	dados[p] = {}
	for _, f in fs.readDir("dados/" .. p) do local n = tonumber(string.match(f, "^p(%d+)")); if n then dados[p][n] = string.match(fs.readFile("dados/" .. p .. "/" .. f), '^return "(.*)"%s*$') or error("dados " .. p) end end
end
-- troca um arquivo do jogo antes de abrir o servidor
function E.trocar(arquivo: string, texto: string) fontes[RAIZ .. arquivo] = luau.compile(texto) end
local function monta(pai: any, caminho: string, nome: string)
	-- igual ao Rojo: pasta com init vira o próprio script
	local tem = {}
	for _, f in pastas[caminho] do tem[f] = true end
	local ini = if tem["init.server.luau"] then { "Script", "init.server.luau" } elseif tem["init.client.luau"] then { "LocalScript", "init.client.luau" } else { "Folder" }
	local p = novo(ini[1]); p.Name = nome
	if ini[2] then D[p].arquivo = caminho .. "/" .. ini[2] end
	porPai(p, pai)
	for f in tem do
		local n = string.match(f, "^(.+)%.luau$")
		if n and string.sub(f, 1, 5) ~= "init." then local m = novo("ModuleScript"); m.Name = n; D[m].arquivo = caminho .. "/" .. f; porPai(m, p) end
	end
	return p
end
local function lado(ehServidor: boolean, jogador: any?): any
	local L = { modulos = {}, servicos = {}, passos = {} } :: any
	local dm = novo("DataModel"); L.dm = dm
	local function servico(nome: string): any
		if L.servicos[nome] then return L.servicos[nome] end
		local s = novo(if nome == "Workspace" then "Workspace" else nome); s.Name = nome; porPai(s, dm); L.servicos[nome] = s
		return s
	end
	D[dm].m = {
		GetService = function(_, n) return servico(n) end,
		BindToClose = function(_, f) L.fechar = f end,
	}
	local ws = servico("Workspace")
	local cam = novo("Camera"); porPai(cam, ws); ws.CurrentCamera = cam
	local ter = novo("Terrain"); porPai(ter, ws); ws.Terrain = ter
	D[ter].m = { FillBlock = function(_, cf, t) L.agua = { cf, t } end, Clear = function() L.agua = nil end }
	D[ws].m = { BulkMoveTo = function(_, ps, cfs)
		if #ps ~= #cfs then error(`BulkMoveTo: {#ps} peças e {#cfs} lugares`) end
		for i, p in ps do local c = cfs[i]; if c.X ~= c.X then error("NaN em BulkMoveTo: " .. p.Name) end; D[p].p.CFrame = c end
	end }
	D[servico("Lighting")].m = { GetSunDirection = function(l) local a = (l.ClockTime - 6) / 12 * math.pi; local b = math.rad(l.GeographicLatitude); return Vector3.new(math.cos(a), math.sin(a) * math.cos(b), math.sin(a) * math.sin(b)) end }
	D[servico("Lighting")].m.GetMoonDirection = function(l) return -D[l].m.GetSunDirection(l) end
	D[servico("RunService")].m = {
		BindToRenderStep = function(_, n, _, f) L.passos[n] = f end, UnbindFromRenderStep = function(_, n) L.passos[n] = nil end,
		IsServer = function() return ehServidor end, IsClient = function() return not ehServidor end, IsStudio = function() return false end,
	}
	D[servico("HttpService")].m = { JSONEncode = function(_, v) return serde.encode("json", v) end, JSONDecode = function(_, s) return serde.decode("json", s) end }
		D[servico("EncodingService")].m = {
		Base64Decode = function(_, b) return buffer.fromstring(b64(buffer.tostring(b))) end, Base64Encode = function(_, b) return buffer.fromstring(fechar64(buffer.tostring(b))) end,
		CompressBuffer = function(_, b) return buffer.fromstring(serde.compress("zstd" :: any, buffer.tostring(b))) end,
		DecompressBuffer = function(_, b) return buffer.fromstring(serde.decompress("zstd" :: any, buffer.tostring(b))) end,
	}
	D[servico("DataStoreService")].m = { GetDataStore = function(_, n) return loja(n) end }
	D[servico("MemoryStoreService")].m = { GetHashMap = function(_, n) return loja("mem_" .. n) end, GetSortedMap = function(_, n) return ordenado("ord_" .. n) end }
	D[servico("AssetService")].m = Assets
	D[servico("ContentProvider")].m = { PreloadAsync = function() end }
	D[servico("HapticService")].m = { IsVibrationSupported = function() return true end, SetMotor = function(_, _, _, v) L.motor = v end }
	D[servico("StarterGui")].m = { SetCoreGuiEnabled = function() end, SetCore = function() end }
	D[servico("ReplicatedFirst")].m = { RemoveDefaultLoadingScreen = function() end }
	D[servico("TweenService")].m = { Create = function(_, o, info, props)
		return { Play = function()
			for k in props do if padrao(D[o].c, k) == nil then error(`animação: {D[o].c} não tem {k}`) end end
			tarefas.delay(info.espera + info.t, function() if not D[o].morto then for k, v in props do o[k] = v end end end)
		end }
	end }
	D[servico("TeleportService")].m = { TeleportAsync = function(_, id, l, op) table.insert(E.viagens, { id = id, quem = l, servidor = op.ServerInstanceId, dados = D[op].dados }) end }
	-- recados entre servidores: chegam a todos
	D[servico("MessagingService")].m = {
		PublishAsync = function(_, t, v) tarefas.wait(0.05); for _, o in E.ouvintes do if o[1] == t then local d = guarda(v); tarefas.delay(0.1, function() o[2]({ Data = d, Sent = E.agora }) end) end end end,
		SubscribeAsync = function(_, t, f) tarefas.wait(0.05); table.insert(E.ouvintes, { t, f }); return { Disconnect = function() end } end,
	}
	-- loja: E.compras guarda as janelas de compra abertas
	D[servico("MarketplaceService")].m = { PromptProductPurchase = function(_, j, id) table.insert(E.compras, { j = j, id = id, L = L }) end }
	D[servico("SocialService")].m = { CanSendGameInviteAsync = function() tarefas.wait(); return true end, PromptGameInvite = function(_, _, o) L.convite = o.LaunchData end }
	D[servico("GuiService")].m = { GetGuiInset = function() return Vector2.new(0, 0), Vector2.zero end }
	L.entrada = { pads = {}, estado = {}, delta = Vector2.zero, botoes = {} }
	D[servico("UserInputService")].m = {
		GetConnectedGamepads = function() return table.clone(L.entrada.pads) end, GetGamepadState = function(_, p) return L.entrada.estado[p] or {} end,
		IsGamepadButtonDown = function(_, _, k) return L.entrada.botoes[k.Name] == true end, GetFocusedTextBox = function() return nil end,
		GetMouseDelta = function() local d = L.entrada.delta; L.entrada.delta = Vector2.zero; return d end, IsMouseButtonPressed = function() return false end,
		GetImageForKeyCode = function(_, k) return "pad:" .. k.Name end,
	}
	local jogadores = servico("Players")
	if jogador then jogadores.LocalPlayer = jogador; porPai(jogador, jogadores) end
	D[jogadores].m = {
		GetPlayers = function() local l = {}; for _, f in D[jogadores].f do table.insert(l, f) end; return l end,
		GetPlayerByUserId = function(_, id) for _, f in D[jogadores].f do if f.UserId == id then return f end end; return nil end,
	}
	monta(servico("ReplicatedStorage"), RAIZ .. "comum", "Comum")

	-- ---------- carregar os arquivos ----------
	local env: any = {}
	local function exigir(quem: any, x: any): any
		local alvo = x
		if type(x) == "string" then
			local n = string.match(x, "^%./(%w+)$")
			alvo = n and M.FindFirstChild(D[quem].pai, n)
		end
		if not alvo or D[alvo].c ~= "ModuleScript" then error("require inválido: " .. tostring(x)) end
		if L.modulos[alvo] == nil then
			L.modulos[alvo] = false
			local r = L.rodar(alvo)
			if r == nil then error(D[alvo].nome .. " não devolveu nada") end
			L.modulos[alvo] = { r }
		elseif L.modulos[alvo] == false then error("require em círculo: " .. D[alvo].nome) end
		return L.modulos[alvo][1]
	end
	function L.rodar(s: any): any
		local arq = D[s].arquivo
		if D[s].valor then return D[s].valor end
		local e = table.clone(env); e.script = s; e.require = function(x) return exigir(s, x) end
		return luau.load(fontes[arq], { debugName = arq, environment = e, codegenEnabled = true, injectGlobals = false } :: any)()
	end
	for k, v in { game = dm, workspace = ws, Enum = Enum, Vector2 = Vector2, Vector3 = Vector3, CFrame = CFrame, UDim2 = UDim2, UDim = RB.UDim, Color3 = RB.Color3, Rect = RB.Rect, NumberRange = RB.NumberRange, Font = RB.Font, Content = Content,
		NumberSequence = RB.NumberSequence, NumberSequenceKeypoint = RB.NumberSequenceKeypoint, ColorSequence = RB.ColorSequence, ColorSequenceKeypoint = RB.ColorSequenceKeypoint,
		math = math, string = string, table = table, buffer = buffer, coroutine = coroutine, debug = debug, utf8 = utf8, bit32 = bit32, task = tarefas, setmetatable = setmetatable, getmetatable = getmetatable,
		pairs = pairs, ipairs = ipairs, next = next, select = select, type = type, tostring = tostring, tonumber = tonumber, error = error, assert = assert, pcall = pcall, xpcall = xpcall, unpack = unpack, rawget = rawget, rawequal = rawequal,
		typeof = function(x) return if D[x] then "Instance" else typeof(x) end,
		print = function(...) if E.falar then print(...) end end,
		warn = function(...) local t = table.pack(...); for i = 1, t.n do t[i] = tostring(t[i]) end; local m = table.concat(t, " "); table.insert(E.avisos, m); print("AVISO " .. m) end,
		os = { clock = function() return E.agora end, time = function() return math.floor(E.agora) + 1_700_000_000 end, date = os.date },
		Instance = { new = function(c, pai) local o = novo(c); if pai then porPai(o, pai) end; return o end },
		TweenInfo = { new = function(t, _, _, _, _, espera) return { t = t or 1, espera = espera or 0 } end },
		Random = { new = function(s) local r = (RB.Random or { new = function() return nil end }).new(s); if r then return r end
			local x = s or math.random(1, 1e6)
			local function n() x = (x * 16807) % 2147483647; return x / 2147483647 end
			return { NextNumber = function(_, a, b) return (a or 0) + n() * ((b or 1) - (a or 0)) end, NextInteger = function(_, a, b) return a + math.floor(n() * (b - a + 1)) end }
		end },
	} do env[k] = v end
	L.env = env
	L.servico = servico
	return L
end

-- ---------- o mundo: um servidor e vários jogadores ----------
E.viagens = {}
E.amigos = {} :: { [string]: boolean } -- "1-2" = true
E.ouvintes = {} :: { any }
E.compras = {} :: { any }
export type Mundo = any
function E.servidor(jobId: string?): Mundo
	local S = lado(true)
	S.clientes = {}
	S.dm.JobId = jobId or "servidor-1"; S.dm.PlaceId = 1
	monta(S.servico("ServerScriptService"), RAIZ .. "servidor", "Servidor")
	local pd = novo("Folder"); pd.Name = "Dados"; porPai(pd, S.servico("ServerStorage"))
	local feitos: { [string]: any } = {}
	D[pd].m = { FindFirstChild = function(_, n)
		if feitos[n] or not dados[n] then return feitos[n] end
		local p = novo("Folder"); p.Name = n
		for i, x in dados[n] do local m = novo("ModuleScript"); m.Name = "p" .. i; D[m].valor = x; porPai(m, p) end
		feitos[n] = p
		return p
	end }
	local s = M.FindFirstChild(S.servico("ServerScriptService"), "Servidor")
	tarefas.spawn(function() S.rodar(s) end)
	local rede = M.FindFirstChild(S.servico("ReplicatedStorage"), "Rede")
	for _, r in D[rede].f do
		local rapido = D[r].c == "UnreliableRemoteEvent"
		D[r].livre = true
		D[r].m = { FireClient = function(_, j, ...)
			local a = table.pack(...)
			for i = 1, a.n do a[i] = copia(a[i], D[r].nome) end
			if rapido then pesar(a[1]) end
			local C = S.clientes[j]
			if C then mandar(rapido, function() if C.vivo then local q = M.FindFirstChild(M.FindFirstChild(C.servico("ReplicatedStorage"), "Rede"), D[r].nome); q.OnClientEvent.disparar(table.unpack(a, 1, a.n)) end end) end
		end }
	end
	table.insert(E.lados, S)

	function S.entrar(id: number, nome: string, op: any?): any
		op = op or {}
		local jS = novo("Player"); jS.Name = nome; jS.UserId = id; jS.DisplayName = nome
		D[jS].m = { GetJoinData = function() return { TeleportData = op.ida, LaunchData = op.convite } end, IsFriendsWithAsync = function(_, o) tarefas.wait(); return E.amigos[id .. "-" .. o] == true end }
		local jC = novo("Player"); jC.Name = nome; jC.UserId = id; jC.DisplayName = nome
		D[jC].m = { GetFriendsOnlineAsync = function() tarefas.wait(0.1); return op.amigos or {} end }
		local C = lado(false, jC)
		local pg = novo("PlayerGui"); pg.Name = "PlayerGui"; porPai(pg, jC)
		D[C.servico("Players")].m.GetPlayers = function() return S.servico("Players"):GetPlayers() end
		C.vivo = true; C.jogador = jS; C.tela = op.tela or Vector2.new(1920, 1080); S.clientes[jS] = C
		C.dm.Workspace.CurrentCamera.ViewportSize = C.tela
		C.servico("Workspace").ChildAdded:Connect(function() end)
		pg.ChildAdded:Connect(function(g) D[g].tela = C.tela; C.gui = g end)
		if op.toque then local u = C.servico("UserInputService"); u.TouchEnabled = true; u.KeyboardEnabled = false; u.MouseEnabled = false end
		local pasta = novo("Folder"); pasta.Name = "Rede"; porPai(pasta, C.servico("ReplicatedStorage"))
		for _, r in D[rede].f do
			local q = novo(D[r].c); q.Name = D[r].nome; porPai(q, pasta)
			local rapido = D[r].c == "UnreliableRemoteEvent"
			D[q].m = {
				FireServer = function(_, ...)
					local a = table.pack(...)
					for i = 1, a.n do a[i] = copia(a[i], D[q].nome) end
					if rapido then pesar(a[1]) end
					mandar(rapido, function() if C.vivo then r.OnServerEvent.disparar(jS, table.unpack(a, 1, a.n)) end end)
				end,
				InvokeServer = function(_, ...)
					local a = table.pack(...)
					for i = 1, a.n do a[i] = copia(a[i], D[q].nome) end
					local th = coroutine.running()
					mandar(false, function()
						local v = table.pack(pcall(D[r].p.OnServerInvoke, jS, table.unpack(a, 1, a.n)))
						if not v[1] then table.insert(E.erros, tostring(v[2])); print("ERRO", v[2]) end
						for i = 2, v.n do v[i] = copia(v[i], "resposta") end
						mandar(false, function() rodar(th, table.unpack(v, 2, v.n)) end)
					end)
					return coroutine.yield()
				end,
			}
		end
		porPai(jS, S.servico("Players"))
		S.servico("Players").PlayerAdded.disparar(jS)
		monta(C.dm, RAIZ .. "cliente", "Cliente")
		local cs = M.FindFirstChild(C.dm, "Cliente")
		C.script = cs
		tarefas.spawn(function() C.rodar(cs) end)
		table.insert(E.lados, C)
		-- mãos do jogador
		local u = C.servico("UserInputService")
		local function ent(t: any, k: any?, pos: any?) return { UserInputType = t, KeyCode = k or Enum.KeyCode.Unknown, Position = pos or Vector3.zero, Delta = Vector3.zero } end
		function C.apertar(t: string) if string.sub(t, 1, 5) == "Mouse" then u.InputBegan.disparar(ent(Enum.UserInputType[t]), false) else u.InputBegan.disparar(ent(if string.sub(t, 1, 6) == "Button" or string.sub(t, 1, 4) == "DPad" then Enum.UserInputType.Gamepad1 else Enum.UserInputType.Keyboard, Enum.KeyCode[t]), false) end end
		function C.soltar(t: string) if string.sub(t, 1, 5) == "Mouse" then u.InputEnded.disparar(ent(Enum.UserInputType[t]), false) else u.InputEnded.disparar(ent(Enum.UserInputType.Keyboard, Enum.KeyCode[t]), false) end end
		function C.tocar(t: string) C.apertar(t); E.passar(0.03); C.soltar(t); E.passar(0.03) end
		function C.modulo(n: string) return C.modulos[M.FindFirstChild(cs, n)][1] end
		function C.comum(n: string) return C.modulos[C.servico("ReplicatedStorage").Comum[n]][1] end
		-- acha um botão visível pelo texto e clica
		function C.achar(texto: string, botao: boolean?): any
			for _, o in M.GetDescendants(C.gui) do
				if D[o].c == "TextLabel" and o.Text == texto then
					local x, vis = o, true
					while x and D[x].c ~= "ScreenGui" do if eh(D[x].c, "GuiObject") and not x.Visible then vis = false end; x = D[x].pai end
					x = o
					while botao and x and D[x].c ~= "TextButton" do x = D[x].pai end
					if vis and x then return o end
				end
			end
			return nil
		end
		function C.clicar(texto: string)
			local o = C.achar(texto, true)
			if not o then error(`não achei "{texto}" na tela de {nome}`, 2) end
			local b = o
			while b and D[b].c ~= "TextButton" do b = D[b].pai end
			b.MouseEnter.disparar(); b.Activated.disparar(); E.passar(0.1)
		end
		function C.sair()
			C.vivo = false; local i = table.find(E.lados, C); if i then table.remove(E.lados, i) end
			S.servico("Players").PlayerRemoving.disparar(jS); porPai(jS, nil)
		end
		return C
	end
	return S
end
E.lados = {}

-- anda o relógio, em quadros de 1/60 (ou do tamanho pedido)
function E.passar(t: number, dt: number?)
	local d = dt or 1 / 60
	local fim = E.agora + t
	while E.agora < fim - 1e-9 do
		E.agora += d
		for _ = 1, 20 do -- quem acorda pode pôr mais trabalho para este mesmo instante
			local l = {}
			for i = #espera, 1, -1 do if espera[i][1] <= E.agora then table.insert(l, table.remove(espera, i)) end end
			if #l == 0 then break end
			table.sort(l, function(a, b) return if a[1] == b[1] then a[2] < b[2] else a[1] < b[1] end)
			for _, x in l do rodar(x[3], table.unpack(x[4], 1, x[4].n)) end
		end
		for _, L in E.lados do
			for _, f in L.passos do tarefas.spawn(f, d) end
			local s = D[L.servico("RunService")].s.Heartbeat
			if s then s.disparar(d) end
		end
	end
end
-- espera até uma condição, com limite
function E.ate(limite: number, f: () -> any): boolean
	local fim = E.agora + limite
	while E.agora < fim do if f() then return true end; E.passar(0.1) end
	return f() and true or false
end
E.relogioReal = real
return E
