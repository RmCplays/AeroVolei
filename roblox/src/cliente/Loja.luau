--!strict
-- Preferências do jogador: avião, controles, som e vídeo. Ficam na conta dele, pelo servidor.
local Comum = game:GetService("ReplicatedStorage").Comum
local Regras = require(Comum.Regras)
local Itens = require(Comum.Itens)
local L = {}
L.TECLAS = {
	{ up = "W", down = "S", left = "A", right = "D", boost = "Space", brake = "LeftShift", dash = "E", cam = "V", placar = "Tab" },
	{ up = "Up", down = "Down", left = "Left", right = "Right", boost = "Return", brake = "RightShift", dash = "Period", cam = "Slash" },
} :: { { [string]: string } }
L.BOTOES = { boost = { "ButtonA", "ButtonR2" }, brake = { "ButtonB", "ButtonL2" }, dash = { "ButtonX", "ButtonR1" }, cam = { "ButtonY", "ButtonL1" } } :: { [string]: { string } }
local function copia(t: any): any
	if type(t) ~= "table" then return t end
	local o = {}
	for k, v in t do o[k] = copia(v) end
	return o
end
L.copia = copia
L.v = {
	skins = { table.clone(Regras.PADRAO), table.clone(Regras.PADRAO) },
	binds = copia(L.TECLAS), padbinds = copia(L.BOTOES),
	ctrl = "keys", cam = true, sens = 100, inv = false, vibra = true, zona = 15, paddono = 0,
	master = 80, sfx = 80, music = 40, engine = 30, mudo = false,
	video = { modo = "auto", auto = "alto" } :: { [string]: any },
	verfps = false, viu = false, livre = false,
	solo = { map = "random", size = 2, diff = 1, target = 7, touchRule = true, vs = "vs" },
}
-- itens comprados. O servidor confere tudo de novo: isto aqui só decide o que a garagem mostra
L.itens = {} :: { [string]: boolean }
L.dono = false -- o dono do jogo vê a loja como todos; só usa tudo de graça se ligar a opção `livre` na garagem
local function possui(chave: string): boolean return (L.dono and L.v.livre) or L.itens[chave] == true end
function L.tem(k: string, v: number): boolean return Itens.preco(k, v) == nil or possui(Itens.chave(k, v)) end
-- a pintura do jogador sem nada que ele não tenha
function L.pintura(i: number): Regras.Pintura return Itens.soMeus(L.v.skins[i], Regras.PADRAO, possui) end
local enviar: (any) -> () = function() end
local marcado = false
function L.mudou()
	if marcado then return end
	marcado = true
	task.delay(2, function() marcado = false; enviar(L.v) end)
end
function L.ligar(f: (any) -> ()) enviar = f end
-- junta o que estava guardado; qualquer coisa estranha fica com o padrão
function L.carregar(s: any)
	if type(s) ~= "table" then return end
	local v: any = L.v
	for k, d in v do
		if type(d) ~= "table" and type(s[k]) == type(d) then v[k] = s[k] end
	end
	if type(s.skins) == "table" then for i = 1, 2 do v.skins[i] = Regras.limparPintura(s.skins[i]) end end
	if type(s.binds) == "table" then
		for i = 1, 2 do for a in L.TECLAS[i] do
			local t = type(s.binds[i]) == "table" and s.binds[i][a]
			if type(t) == "string" and #t < 24 then v.binds[i][a] = t end
		end end
	end
	if type(s.padbinds) == "table" then
		for a in L.BOTOES do
			local t = s.padbinds[a]
			if type(t) == "table" and type(t[1]) == "string" and type(t[2]) == "string" then v.padbinds[a] = { t[1], t[2] } end
		end
	end
	if type(s.video) == "table" then v.video = copia(s.video) end
	if type(s.solo) == "table" then
		local o = Regras.limparOpcoes(s.solo)
		for k, x in o :: any do v.solo[k] = x end
		if s.solo.vs == "coop" then v.solo.vs = "coop" end
	end
	for k, lim in { sens = { 30, 250 }, zona = { 5, 40 }, master = { 0, 100 }, sfx = { 0, 100 }, music = { 0, 100 }, engine = { 0, 100 } } :: { [string]: { number } } do v[k] = math.clamp(v[k], lim[1], lim[2]) end
	if v.ctrl ~= "mouse" then v.ctrl = "keys" end
end
return L
