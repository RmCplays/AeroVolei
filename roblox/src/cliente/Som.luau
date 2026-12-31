--!strict
-- Efeitos, motor e trilha. Enquanto os sons próprios não forem enviados ao Roblox, usa os que já vêm nele.
local SoundService = game:GetService("SoundService")
local ContentProvider = game:GetService("ContentProvider")
local Audio = require(game:GetService("ReplicatedStorage").Comum.Audio)
local Loja = require(script.Parent.Loja)
local S = {}
-- trechos do arquivo de efeitos: começo e fim em segundos (os mesmos de ferramentas/sons.mjs)
local TRECHOS = {
	hit = { 0, 0.2 }, smash = { 0.5, 0.9 }, point = { 1.5, 2.1 }, go = { 2.5, 2.8 }, clique = { 3.0, 3.1 }, passa = { 3.5, 3.56 },
	vitoria = { 4, 4.9 }, derrota = { 5.5, 6.4 }, motor = { 7, 9 },
} :: { [string]: { number } }
local RESERVA = {
	hit = { "electronicpingshort.wav", 0.8, 0.5 }, smash = { "swordslash.wav", 0.7, 0.7 }, point = { "bass.wav", 1.4, 0.8 }, go = { "electronicpingshort.wav", 1.5, 0.4 },
	clique = { "snap.mp3", 1.2, 0.25 }, passa = { "snap.mp3", 2, 0.06 }, vitoria = { "victory.wav", 1, 0.6 }, derrota = { "bass.wav", 0.7, 0.6 },
} :: { [string]: { any } }
local geral = Instance.new("SoundGroup"); geral.Name = "Geral"; geral.Parent = SoundService
local efeitos = Instance.new("SoundGroup"); efeitos.Name = "Efeitos"; efeitos.Parent = geral
local trilha = Instance.new("SoundGroup"); trilha.Name = "Musica"; trilha.Parent = geral
local vozes: { [string]: { Sound } } = {}
local proprio = Audio.efeitos ~= 0
local function voz(nome: string): Sound
	local s = Instance.new("Sound")
	s.SoundGroup = efeitos
	if proprio then
		local t = TRECHOS[nome]
		s.SoundId = "rbxassetid://" .. Audio.efeitos
		s.PlaybackRegionsEnabled = true; s.PlaybackRegion = NumberRange.new(t[1], t[2]); s.Volume = 0.6
	else
		local r = RESERVA[nome]
		s.SoundId = "rbxasset://sounds/" .. r[1]; s.PlaybackSpeed = r[2]; s.Volume = r[3]
	end
	s.Parent = SoundService
	return s
end
function S.tocar(nome: string)
	local l = vozes[nome]
	if not l then l = {}; vozes[nome] = l end
	for _, s in l do if not s.IsPlaying then s:Play(); return end end
	if #l < 4 then local s = voz(nome); table.insert(l, s); s:Play() end
end
-- motor: um laço cujo tom sobe com a velocidade
local motor = Instance.new("Sound")
motor.Looped = true; motor.Volume = 0; motor.SoundGroup = geral
if proprio then
	motor.SoundId = "rbxassetid://" .. Audio.efeitos; motor.PlaybackRegionsEnabled = true
	motor.PlaybackRegion = NumberRange.new(TRECHOS.motor[1], TRECHOS.motor[2]); motor.LoopRegion = NumberRange.new(TRECHOS.motor[1], TRECHOS.motor[2])
else
	motor.SoundId = "rbxasset://sounds/action_falling.mp3"
end
motor.Parent = SoundService
-- velocidade em unidades por segundo; nil cala o motor
function S.motor(v: number?)
	local alvo = if v and Loja.v.engine > 0 then Loja.v.engine / 100 * 0.5 else 0
	motor.Volume += (alvo - motor.Volume) * 0.2
	if v then
		motor.PlaybackSpeed = 0.55 + v / 45
		if not motor.IsPlaying then motor:Play() end
	elseif motor.Volume < 0.01 and motor.IsPlaying then motor:Pause() end
end
function S.volumes()
	local v = Loja.v
	geral.Volume = if v.mudo then 0 else v.master / 100
	efeitos.Volume = v.sfx / 100
	trilha.Volume = v.music / 100
end
-- ---------- trilha: ordem sorteada, sem repetir até tocar todas ----------
local musica = Instance.new("Sound")
musica.SoundGroup = trilha; musica.Volume = 0.7; musica.Parent = SoundService
local fila: { number } = {}
S.agora = nil :: { titulo: string, autor: string }?
local tocando: Audio.Musica? = nil -- cada envio ao Roblox junta várias músicas: aqui fica o trecho da atual
local pediu = 0
local function proxima()
	local n = #Audio.musicas
	if n == 0 then return end
	if #fila == 0 then for i = 1, n do table.insert(fila, math.random(1, #fila + 1), i) end end
	local m = Audio.musicas[table.remove(fila) :: number]
	musica:Stop()
	local id = "rbxassetid://" .. m.id
	if musica.SoundId ~= id then musica.SoundId = id end
	musica.TimePosition = m.de; musica:Play()
	tocando = m; pediu = os.clock()
	S.agora = { titulo = m.titulo, autor = m.autor }
end
S.proxima = proxima
function S.tempo(): (number, number)
	local m = tocando
	if not m then return 0, 0 end
	return math.clamp(musica.TimePosition - m.de, 0, m.ate - m.de), m.ate - m.de
end
function S.iniciar()
	S.volumes()
	proxima()
	task.spawn(function()
		while true do
			task.wait(0.2)
			local m = tocando
			if m then
				local t = musica.TimePosition
				if musica.IsLoaded and pediu > 0 and (t < m.de - 1 or t > m.ate + 1) and os.clock() - pediu < 5 then musica.TimePosition = m.de -- começou antes de carregar: vai para o trecho certo
				elseif t >= m.ate then proxima()
				elseif not musica.IsPlaying and os.clock() - pediu > 20 then proxima() end -- uma faixa que o Roblox recusou não pode calar o jogo inteiro
			end
		end
	end)
	if proprio then local s = voz("hit"); vozes.hit = { s }; pcall(function() ContentProvider:PreloadAsync({ s }) end) end
end
return S
