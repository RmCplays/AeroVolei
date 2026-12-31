-- Prepara as cenas para testes/fotos.mjs.  lune run testes/cenas [parte do nome]
local process, fs = require("@lune/process"), require("@lune/fs")
local RB = require("@lune/roblox") :: any
local E, F = require("./emulador") :: any, require("./emulador/foto") :: any
local so = process.args[1]
local function quer(n: string): boolean return not so or string.find(n, so) ~= nil end
for _, f in fs.readDir("testes/out") do fs.removeFile("testes/out/" .. f) end
local faz = E.tarefas.spawn
local S = E.servidor()
local function abrir(id: number, nome: string, op: any?): any
	local C = S.entrar(id, nome, op)
	E.ate(60, function() return next(C.passos) ~= nil end); E.passar(1.5)
	return C
end
local A
do
	A = S.entrar(1, "Rodrigo"); E.passar(0.05)
	if quer("abertura") then F.tirar(A, "abertura", true) end
	E.ate(60, function() return next(A.passos) ~= nil end); E.passar(1.5)
end
local T, L = A.modulo("Telas"), A.modulo("Loja")
if quer("inicio") then F.tirar(A, "inicio") end
local function tela(id: string, nome: string, soTela: boolean?) if quer(nome) then faz(T.abrir, id); E.passar(1.2); F.tirar(A, nome, soTela) end end
tela("play", "jogar"); tela("private", "privada", true); tela("bot", "solo", true); tela("online", "amigos", true); tela("replays", "replays", true); tela("tutorial", "tutorial", true)
for _, a in { "paint", "cockpit", "decal", "turbo" } do T.aba = a; tela("custom", "garagem-" .. a, a == "paint") end
if quer("opcoes") then
	faz(T.abrir, "options"); E.passar(1)
	for i, n in { "video", "audio", "teclas", "controle" } do F.tirar(A, "opcoes-" .. n, true); A.clicar(({ "ÁUDIO", "TECLADO E MOUSE", "CONTROLE", "VÍDEO" })[i]); E.passar(0.5) end
end
-- partidas
local mapas = A.comum("Regras").MAPAS
local s = L.v.solo
for i, m in mapas do
	if quer("mapa-" .. m) then
		s.map = m; s.size = 3; s.target = 7; L.v.cam = i % 2 == 1
		faz(T.acoes.solo, false)
		E.ate(60, function() return A.achar("3") or A.achar("2") end); E.passar(5.5)
		F.tirar(A, "mapa-" .. m)
		faz(T.acoes.sair); E.passar(1)
	end
end
if quer("partida") then
	s.map = "floresta"; s.size = 2; L.v.cam = true
	faz(T.acoes.solo, false); E.ate(60, function() return A.achar("3") or A.achar("2") end); E.passar(0.5)
	F.tirar(A, "partida-contagem"); E.passar(4)
	A.apertar("Tab"); E.passar(0.3); F.tirar(A, "partida-placar", true); A.soltar("Tab")
	A.tocar("P"); E.passar(0.3); F.tirar(A, "partida-pausa", true); A.tocar("P")
	E.ate(60, function() return A.achar("PONTO AZUL") or A.achar("PONTO LARANJA") end); E.passar(0.4); F.tirar(A, "partida-ponto")
	faz(T.acoes.sair); E.passar(1)
	s.target = 1; s.size = 2; faz(T.acoes.solo, true); E.ate(60, function() return A.achar("3") or A.achar("2") end); E.passar(4); F.tirar(A, "partida-dois")
	E.ate(120, function() return T.temFim() end); E.passar(0.8); F.tirar(A, "partida-fim")
	faz(T.acoes.ver); E.ate(30, function() return A.achar("SAIR") end); E.passar(3); F.tirar(A, "partida-replay")
	faz(T.acoes.sair_replay); E.passar(1)
	L.v.ctrl = "mouse"; s.target = 7; faz(T.acoes.solo, false); E.ate(60, function() return A.achar("3") or A.achar("2") end); E.passar(3.5); A.entrada.delta = RB.Vector2.new(300, -60); E.passar(0.15); F.tirar(A, "partida-mouse"); L.v.ctrl = "keys"
	faz(T.acoes.sair); E.passar(1)
end
if quer("sala") or quer("fila") then
	local B = abrir(2, "Amigo de nome comprido")
	faz(T.acoes.fila, 1); E.passar(1.2); if quer("fila") then F.tirar(A, "fila", true) end
	faz(T.acoes.cancelar); E.passar(1)
	faz(T.acoes.sala_criar); E.passar(1)
	local cod = T.naSala().cod
	faz(B.modulo("Telas").acoes.sala_entrar, cod); E.passar(1); if quer("sala") then F.tirar(A, "sala", true); F.tirar(B, "sala-convidado", true) end
	faz(T.acoes.sala_sair); B.sair(); E.passar(1)
end
if quer("celular") then
	local C = abrir(3, "Dedo", { tela = RB.Vector2.new(844, 390), toque = true })
	F.tirar(C, "celular-inicio")
	local t = C.modulo("Telas")
	for _, x in { "play", "bot", "custom", "options", "tutorial", "online" } do faz(t.abrir, x); E.passar(1); F.tirar(C, "celular-" .. x, true) end
	C.modulo("Loja").v.solo.map = "praia"; faz(t.acoes.solo, false); E.ate(60, function() return C.achar("3") or C.achar("2") end); E.passar(4); F.tirar(C, "celular-partida")
	C.sair()
	local Q = abrir(4, "Quadrado", { tela = RB.Vector2.new(1024, 768) })
	F.tirar(Q, "celular-quadrado")
end
if #E.erros + #E.avisos > 0 then process.exit(1) end
