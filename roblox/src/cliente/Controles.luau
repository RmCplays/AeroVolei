--!strict
-- Teclado, mouse, controle e toque. Tudo vira o mesmo comando de avião.
local UserInputService = game:GetService("UserInputService")
local HapticService = game:GetService("HapticService")
local Comum = game:GetService("ReplicatedStorage").Comum
local Sim = require(Comum.Sim)
local Loja = require(script.Parent.Loja)
local C = {}
C.ACOES = {
	{ "up", "Subir" }, { "down", "Descer" }, { "left", "Virar à esquerda" }, { "right", "Virar à direita" }, { "boost", "Turbo" },
	{ "brake", "Freio" }, { "dash", "Golpe" }, { "cam", "Trocar câmera" }, { "placar", "Ver placar (segurar)" },
}
C.mantidas = {} :: { [string]: boolean }
C.apertadas = {} :: { [string]: boolean }
C.usando = "teclado" -- a última coisa mexida: teclado, controle ou toque
C.usaPad = { false, false } -- por jogador
C.mira = { yaw = 0, pitch = 0 }
C.toque = { x = 0, y = 0, boost = false, brake = false, dash = false }
C.jogando = function(): boolean return false end
C.dois = false
C.aoTecla = function(_codigo: string) end -- tecla ou botão apertado, já com o jogo na frente
C.aoTrocar = function() end -- mudou de teclado para controle ou toque
C.captura = nil :: ((string) -> ())? -- esperando uma tecla nova nas opções

local NOMES = {
	Space = "Espaço", LeftShift = "Shift esq.", RightShift = "Shift dir.", LeftControl = "Ctrl esq.", RightControl = "Ctrl dir.", LeftAlt = "Alt esq.", RightAlt = "Alt dir.",
	Up = "↑", Down = "↓", Left = "←", Right = "→", Return = "Enter", Period = ".", Comma = ",", Slash = "/", Semicolon = ";", Quote = "'",
	LeftBracket = "[", RightBracket = "]", Minus = "-", Equals = "=", CapsLock = "Caps", Backspace = "Apagar", Backquote = "`", BackSlash = "\\",
	One = "1", Two = "2", Three = "3", Four = "4", Five = "5", Six = "6", Seven = "7", Eight = "8", Nine = "9", Zero = "0",
	MouseButton1 = "Clique esq.", MouseButton2 = "Clique dir.", MouseButton3 = "Botão do meio",
} :: { [string]: string }
function C.nome(t: string): string return NOMES[t] or string.gsub(t, "^Keypad", "Num ") end

local function trocou(novo: string)
	if C.usando == novo then return end
	C.usando = novo
	C.aoTrocar()
end
local function ehPad(t: Enum.UserInputType): boolean return string.sub(t.Name, 1, 7) == "Gamepad" and t ~= Enum.UserInputType.None end
-- controles ligados, do mais usado para o menos; com dois jogadores, por número
local ultimoPad: Enum.UserInputType? = nil
local function padDe(i: number): Enum.UserInputType?
	local l = UserInputService:GetConnectedGamepads() :: { Enum.UserInputType }
	table.sort(l, function(a: Enum.UserInputType, b: Enum.UserInputType) return a.Value < b.Value end)
	if not C.dois then return ultimoPad or l[1] end
	local dono = if Loja.v.paddono == 1 then 3 - i else i
	if #l == 1 then return if dono == 1 then l[1] else nil end
	return l[dono]
end
C.padDe = padDe

local function codigo(i: InputObject): string
	return if i.KeyCode.Value ~= 0 then i.KeyCode.Name else i.UserInputType.Name
end
local function usaTecla(i: number, t: string): boolean
	for _, x in Loja.v.binds[i] do if x == t then return true end end
	return false
end
function C.iniciar()
	UserInputService.InputBegan:Connect(function(i, processado)
		local tipo = i.UserInputType
		if tipo == Enum.UserInputType.Touch then trocou("toque"); return end
		local t = codigo(i)
		if ehPad(tipo) then
			ultimoPad = tipo; trocou("controle")
			if C.captura then return end
		elseif tipo == Enum.UserInputType.Keyboard or string.sub(tipo.Name, 1, 11) == "MouseButton" then
			trocou("teclado")
			if C.usaPad[1] and (not C.dois or usaTecla(1, t)) then C.usaPad[1] = false; C.recentrar() end
			if C.usaPad[2] and usaTecla(2, t) then C.usaPad[2] = false end
			local cap = C.captura
			if cap then C.captura = nil; cap(t); return end
		else return end
		if processado and UserInputService:GetFocusedTextBox() then return end
		C.mantidas[t] = true; C.apertadas[t] = true
		C.aoTecla(t)
	end)
	UserInputService.InputEnded:Connect(function(i) C.mantidas[codigo(i)] = nil end)
	UserInputService.WindowFocusReleased:Connect(function() table.clear(C.mantidas) end)
	UserInputService.GamepadDisconnected:Connect(function(p) if ultimoPad == p then ultimoPad = nil end end)
	if UserInputService.TouchEnabled and not UserInputService.KeyboardEnabled then C.usando = "toque" end
end
function C.limpar() table.clear(C.mantidas); table.clear(C.apertadas); C.toque.dash = false; C.toque.boost = false; C.toque.brake = false; C.toque.x = 0; C.toque.y = 0 end

-- ---------- controle ----------
local ZERO = Vector2.zero
-- botões e alavancas de um controle agora
local function lerPad(p: Enum.UserInputType): ({ [string]: boolean }, Vector2)
	local b: { [string]: boolean }, a = {}, ZERO
	for _, i in UserInputService:GetGamepadState(p) do
		local n = i.KeyCode.Name
		if n == "Thumbstick1" then
			local v = Vector2.new(i.Position.X, i.Position.Y)
			local z = Loja.v.zona / 100
			local m = v.Magnitude
			a = if m <= z then ZERO else v / m * math.min(1, (m - z) / (0.95 - z))
		elseif n == "ButtonL2" or n == "ButtonR2" then b[n] = i.Position.Z > 0.3
		else b[n] = UserInputService:IsGamepadButtonDown(p, i.KeyCode) end
	end
	if b.DPadLeft then a = Vector2.new(-1, a.Y) elseif b.DPadRight then a = Vector2.new(1, a.Y) end
	if b.DPadDown then a = Vector2.new(a.X, -1) elseif b.DPadUp then a = Vector2.new(a.X, 1) end
	return b, a
end
C.lerPad = lerPad
local antes = { {}, {} } :: { { [string]: boolean } }
function C.vibrar(i: number, forca: number, tempo: number)
	local p = if C.usaPad[i] and Loja.v.vibra then padDe(i) else nil
	if not p then return end
	pcall(function()
		if not HapticService:IsVibrationSupported(p) then return end
		HapticService:SetMotor(p, Enum.VibrationMotor.Large, forca)
		task.delay(tempo, function() HapticService:SetMotor(p, Enum.VibrationMotor.Large, 0) end)
	end)
end

-- ---------- mouse: aponta uma direção e o avião vira até ela; a câmera nunca gira com ele ----------
local av: Sim.Aviao? = nil
function C.piloto(p: Sim.Aviao?) av = p end
function C.recentrar() if av then C.mira.yaw = av.yaw; C.mira.pitch = 0 end end
function C.modoMouse(): boolean return Loja.v.ctrl == "mouse" and not C.usaPad[1] and C.usando ~= "toque" and not C.dois end
-- chamado a cada quadro com o quanto o mouse andou
function C.mouse(d: Vector2)
	if d.Magnitude > 6 and C.usando == "controle" then trocou("teclado"); C.usaPad[1] = false; C.recentrar() end
	if not C.modoMouse() then return end
	local s = Loja.v.sens / 100 * 0.004
	C.mira.yaw -= d.X * s
	C.mira.pitch = math.clamp(C.mira.pitch - d.Y * s * (if Loja.v.inv then -1 else 1), -1.15, 1.15)
end
local function guiar(p: Sim.Aviao): (number, number)
	local a, m = Sim.A, C.mira
	local side, r = Sim.sideOf(p.team), a.PR + 0.6
	-- perto de uma parede o avião quica: a mira quica junto, senão ele ficaria raspando nela
	if (p.x > a.HW - r and math.sin(m.yaw) > 0) or (p.x < -a.HW + r and math.sin(m.yaw) < 0) then m.yaw = -m.yaw end
	local zmin = if side > 0 then -a.HL + r else r + 0.3
	local zmax = if side > 0 then -r - 0.3 else a.HL - r
	if (p.z > zmax and math.cos(m.yaw) > 0) or (p.z < zmin and math.cos(m.yaw) < 0) then m.yaw = math.pi - m.yaw end
	if (p.y < r and m.pitch < 0) or (p.y > a.H - r and m.pitch > 0) then m.pitch = 0 end
	local err = Sim.wrap(m.yaw - p.yaw)
	if math.abs(err) > 2.2 then err = math.sign(err) * 2.2; m.yaw = p.yaw + err end -- a mira não dispara na frente do avião
	return math.clamp(-err * 7, -1, 1), math.clamp(m.pitch / 1.15, -1, 1)
end

-- ---------- comando do avião ----------
local function algum(b: { [string]: boolean }, acao: string): boolean
	local l = Loja.v.padbinds[acao]
	return b[l[1]] == true or b[l[2]] == true
end
C.trocarCamera = function(_i: number) end
function C.ler(i: number): Sim.Comando
	local b, sozinho = Loja.v.binds[i], not C.dois
	local outro = Loja.v.binds[3 - i]
	local function tem(a: string): boolean
		if C.mantidas[b[a]] then return true end
		-- jogando sozinho, as setas também servem, se estiverem livres
		return sozinho and (a == "up" or a == "down" or a == "left" or a == "right") and not usaTecla(i, outro[a]) and C.mantidas[outro[a]] == true
	end
	local turn = (if tem("right") then 1 else 0) - (if tem("left") then 1 else 0)
	local climb = (if tem("up") then 1 else 0) - (if tem("down") then 1 else 0)
	local boost, brake, dash = C.mantidas[b.boost] == true, C.mantidas[b.brake] == true, C.apertadas[b.dash] == true
	local p = padDe(i)
	if p then
		local k, a = lerPad(p)
		local d, cam, bo, br = algum(k, "dash"), algum(k, "cam"), algum(k, "boost"), algum(k, "brake")
		if a.Magnitude > 0 or d or cam or bo or br then C.usaPad[i] = true end
		if turn == 0 then turn = a.X end
		if climb == 0 then climb = a.Y end
		boost = boost or bo; brake = brake or br
		if d and not antes[i].dash then dash = true end
		if cam and not antes[i].cam then C.trocarCamera(i) end
		antes[i].dash = d; antes[i].cam = cam
	end
	if i == 1 and C.usando == "toque" then
		local t = C.toque
		if turn == 0 then turn = t.x end
		if climb == 0 then climb = t.y end
		boost = boost or t.boost; brake = brake or t.brake; dash = dash or t.dash
		t.dash = false
	end
	if Loja.v.inv then climb = -climb end
	if i == 1 and av and C.modoMouse() then
		local mt, mc = guiar(av)
		if turn == 0 then turn = mt end
		if climb == 0 then climb = mc end
		boost = boost or C.mantidas.MouseButton2 == true; dash = dash or C.apertadas.MouseButton1 == true
	end
	return { turn = turn, climb = climb, boost = boost, brake = brake, dash = dash }
end
function C.verPlacar(): boolean
	if C.mantidas[Loja.v.binds[1].placar] then return true end
	for _, l in Loja.v.padbinds do if l[1] == "ButtonSelect" or l[2] == "ButtonSelect" then return false end end
	return C.mantidas.ButtonSelect == true
end
return C
