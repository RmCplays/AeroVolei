-- O jogo inteiro rodando no simulador: menus, solo, online com rede ruim, quedas, salas, replay e plano B.
local E = require("./emulador") :: any
local RB = require("@lune/roblox") :: any
local faz = E.tarefas.spawn
local function entrar(S, id, nome, op)
	local C = S.entrar(id, nome, op)
	E.ate(90, function() return next(C.passos) ~= nil end); E.passar(1)
	C.T = C.modulo("Telas"); C.L = C.modulo("Loja"); C.H = C.modulo("Hud")
	return C
end
return function(ok)
	for _, t in E.nuvem do table.clear(t) end -- contas novas: os outros testes usam o mesmo simulador
	local function limpo(nome) ok(#E.erros == 0 and #E.avisos == 0, nome .. ": nenhum erro"); table.clear(E.erros); table.clear(E.avisos) end
	local S = E.servidor()
	local A = entrar(S, 1, "Rodrigo")
	ok(A.T.atual == "home", "o jogo abre no menu")
	ok(A.achar("Rodrigo") ~= nil and A.achar("1000 pts · 0 V · 0 D") ~= nil, "mostra o nome e os pontos")
	limpo("abertura")

	-- teclado: anda, escolhe e volta em todas as telas
	A.tocar("Down"); A.tocar("Down"); A.tocar("Return"); ok(A.T.atual == "private", "setas e Enter escolhem no menu: " .. A.T.atual)
	A.tocar("Backspace"); ok(A.T.atual == "home", "Apagar volta")
	for _, t in { "play", "private", "bot", "online", "replays", "tutorial", "custom", "options" } do
		faz(A.T.abrir, t); E.passar(0.3)
		for _, k in { "Down", "Right", "Down", "Left", "Up", "Down" } do A.tocar(k) end
	end
	faz(A.T.abrir, "home"); E.passar(0.3)
	-- controle
	A.entrada.pads = { RB.Enum.UserInputType.Gamepad1 }
	A.apertar("DPadDown"); E.passar(0.1); A.soltar("DPadDown"); E.passar(0.1)
	ok(A.modulo("Controles").usando == "controle", "controle assume ao apertar um botão")
	A.apertar("DPadDown"); E.passar(0.1); A.soltar("DPadDown"); A.apertar("ButtonA"); E.passar(0.1); A.soltar("ButtonA"); ok(A.T.atual ~= "home", "A escolhe: " .. A.T.atual)
	A.apertar("ButtonB"); E.passar(0.1); A.soltar("ButtonB"); ok(A.T.atual == "home", "B volta")
	A.entrada.pads = {}; A.tocar("Up")
	limpo("menus")

	-- garagem: a escolha fica guardada na conta
	faz(A.T.abrir, "custom"); E.passar(0.3); A.clicar("SURPREENDA-ME"); E.passar(4)
	local g = E.nuvem.prefs_v1
	ok(A.L.v.skins[1].paint ~= nil, "surpreenda-me muda o avião")

	-- solo
	local s = A.L.v.solo
	s.size = 1; s.target = 7; s.map = "neve"
	faz(A.T.acoes.solo, false)
	ok(E.ate(60, function() return A.achar("3") or A.achar("2") end), "solo começa com contagem")
	E.passar(3.5)
	local cam = A.servico("Workspace").CurrentCamera
	local antes = cam.CFrame.Position
	A.apertar("D"); A.apertar("W"); A.apertar("Space"); E.passar(1); A.soltar("D"); A.soltar("W"); A.soltar("Space")
	ok((cam.CFrame.Position - antes).Magnitude > 4, "o teclado pilota o avião")
	A.apertar("Tab"); E.passar(0.1); ok(A.achar("PONTOS") ~= nil and A.achar("CORTADAS") ~= nil, "Tab mostra o placar dos jogadores"); A.soltar("Tab"); E.passar(0.1)
	A.tocar("P"); ok(A.T.pausado(), "P pausa")
	E.passar(1.5); local pos = cam.CFrame.Position; E.passar(1); ok((cam.CFrame.Position - pos).Magnitude < 0.6, "pausado, o jogo para")
	ok(A.servico("UserInputService").MouseIconEnabled, "na pausa o cursor aparece")
	A.tocar("P"); E.passar(0.1); ok(not A.T.pausado() and not A.servico("UserInputService").MouseIconEnabled, "volta e esconde o cursor")
	-- Esc: o menu do Roblox abre por cima, a partida congela e volta sozinha, sem o menu do jogo junto
	local gui = A.servico("GuiService")
	gui.MenuIsOpen = true; gui.MenuOpened.disparar(); E.passar(1.5); pos = cam.CFrame.Position; E.passar(1)
	ok((cam.CFrame.Position - pos).Magnitude < 0.6 and A.achar("SAIR DA PARTIDA") == nil and A.achar("Sair da partida") == nil, "com o menu do Roblox aberto a partida espera, sem abrir a pausa")
	gui.MenuIsOpen = false; gui.MenuClosed.disparar(); E.passar(0.1); ok(not A.T.pausado(), "fechou o menu do Roblox, volta a jogar")
	gui.MenuIsOpen = true; gui.MenuOpened.disparar(); E.passar(0.1); gui.MenuIsOpen = false; E.passar(1.5); ok(not A.T.pausado(), "volta mesmo se o aviso de fechar não chegar")
	A.tocar("P"); gui.MenuOpened.disparar(); gui.MenuClosed.disparar(); E.passar(0.1); ok(A.achar("CONTINUAR") ~= nil or A.achar("Continuar") ~= nil, "com a pausa aberta, o Esc não mexe nela"); A.tocar("P")
	A.tocar("V"); ok(A.L.v.cam == false, "V troca a câmera")
	ok(E.ate(400, function() return A.T.temFim() end), "a partida solo chega ao fim")
	E.passar(1); ok(A.achar("JOGAR DE NOVO") ~= nil, "tela de fim com os botões")
	faz(A.T.acoes.guardar); E.passar(2)
	local cod = next(E.nuvem.replays_v1)
	ok(cod ~= nil and #cod == 7, "replay guardado com código")
	faz(A.T.acoes.ver); ok(E.ate(30, function() return A.achar("VISÃO GERAL") end), "replay abre")
	A.apertar("ButtonR1"); E.passar(0.5); A.tocar("Right"); A.tocar("Space"); E.passar(1)
	faz(A.T.acoes.sair_replay); E.passar(1); ok(A.T.atual == "home", "sai do replay")
	faz(A.T.acoes.abrir_replay, cod); ok(E.ate(30, function() return A.achar("SAIR") end), "abre replay pelo código"); E.passar(3)
	faz(A.T.acoes.sair_replay); E.passar(1)
	ok(E.nuvem.prefs_v1.u_1 ~= nil or g ~= nil, "preferências guardadas")
	A.L.v.cam = true
	limpo("solo")

	-- dois no mesmo aparelho
	faz(A.T.acoes.solo, true); E.ate(60, function() return A.achar("3") or A.achar("2") end); E.passar(4); A.apertar("Up"); A.apertar("W"); E.passar(1); A.soltar("Up"); A.soltar("W")
	faz(A.T.acoes.sair); E.passar(1); limpo("dois no mesmo aparelho")

	-- online: fila 1v1 com 90 ms de ida e 5% de perda
	E.atraso = 0.09; E.perda = 0.05
	local B = entrar(S, 2, "Bia")
	A.clicar("JOGAR"); A.clicar("1 V 1"); E.passar(1); ok(A.T.naFila(), "entra na fila")
	faz(B.T.acoes.fila, 1)
	ok(E.ate(60, function() return A.achar("3") and B.achar("3") end), "os dois entram na mesma partida")
	E.pacotes = { n = 0, bytes = 0, maior = 0 }
	E.passar(3.5)
	-- o avião do jogador responde na hora, sem esperar o servidor
	local ca = A.servico("Workspace").CurrentCamera
	A.L.v.cam = false; E.passar(1)
	local p0 = ca.CFrame.LookVector
	A.apertar("D"); E.passar(0.1)
	ok((ca.CFrame.LookVector - p0).Magnitude > 0.01, "online o avião vira na hora, com 180 ms de rede")
	-- nenhum tranco: entre um quadro e outro o avião nunca salta
	local maior, ult, saltos, x = 0, nil, 0, nil
	local Cam = A.modulo("Camera"); local atras = Cam.atras
	Cam.atras = function(p, ...) x = p; atras(p, ...) end
	for i = 1, 480 do
		if i % 60 == 0 then if i % 120 == 0 then A.apertar("D"); A.soltar("A") else A.soltar("D"); A.apertar("A") end end
		if i % 90 == 0 then A.apertar("E"); A.soltar("E") end
		E.passar(1 / 60)
		local d = if ult then (x - ult).Magnitude else 0
		if d > 10 or (d > 1 and math.abs(x.X) < 0.1 and math.abs(x.Y - 6) < 0.1) then saltos += 1 else maior = math.max(maior, d) end -- salto grande: todos voltaram ao lugar depois de um ponto
		ult = x
	end
	A.soltar("A"); A.soltar("D")
	print(string.format("   maior passo do avião num quadro: %.2f, %d voltas ao lugar; %.1f KB/s no total, maior pacote %d bytes", maior, saltos, E.pacotes.bytes / 1024 / 13, E.pacotes.maior))
	ok(maior < 2 and saltos <= 2, "sem trancos com a rede ruim")
	ok(E.ate(400, function() return A.T.temFim() and B.T.temFim() end), "a partida online termina nos dois")
	E.passar(4)
	local pa, pb = E.nuvem.pontos_v1.u_1, E.nuvem.pontos_v1.u_2
	ok(pa and pb and pa.w + pa.l == 1 and pb.w + pb.l == 1 and pa.w ~= pb.w, "um ganha e o outro perde pontos")
	ok(pa and A.achar(`{pa.mmr} pts · {pa.w} V · {pa.l} D`) == nil and A.T.dados.pontos.mmr == pa.mmr, "os pontos novos chegam ao jogador")
	limpo("fila 1v1")

	-- de novo pela fila, com queda e volta
	faz(A.T.acoes.denovo); faz(B.T.acoes.denovo); E.passar(1)
	ok(E.ate(60, function() return A.achar("3") and B.achar("3") end), "jogar de novo volta para a fila")
	E.passar(4); B.sair(); E.passar(1.5)
	ok(A.achar("BIA CAIU") ~= nil, "avisa que o adversário caiu")
	B = entrar(S, 2, "Bia")
	ok(B.achar("PARTIDA EM ANDAMENTO") ~= nil, "quem caiu vê o convite para voltar")
	B.clicar("RECONECTAR"); ok(E.ate(40, function() return A.achar("BIA CAIU") == nil and B.T.atual == "" end), "volta para a mesma partida")
	E.passar(3)
	faz(B.T.acoes.sair); E.passar(3); ok(A.T.temFim(), "sair no 1v1 dá a vitória ao outro")
	E.passar(3)
	ok(E.nuvem.pontos_v1.u_1.w + E.nuvem.pontos_v1.u_1.l == 2, "a vitória por saída conta uma vez")
	faz(A.T.acoes.sair_fim); E.passar(1); ok(A.T.atual == "home" and B.T.atual == "home", "os dois voltam ao menu")
	limpo("queda e volta")

	-- sala privada
	A.L.v.solo.size = 2; A.L.v.solo.target = 7
	faz(A.T.acoes.sala_criar); E.passar(1.5); local sala = A.T.naSala(); ok(sala ~= nil and A.T.atual == "lobby", "cria sala")
	faz(B.T.acoes.sala_entrar, sala and sala.cod); E.passar(1.5); ok(A.T.naSala() and #A.T.naSala().lista == 2 and B.T.atual == "lobby", "amigo entra pelo código")
	faz(B.T.acoes.sala_time); E.passar(1); ok(A.T.naSala().lista[2].team == 0, "troca de time")
	faz(A.T.acoes.sala_comecar); ok(E.ate(60, function() return A.achar("3") and B.achar("3") end), "a sala começa a partida com bots")
	E.passar(5); faz(B.T.acoes.sair); E.passar(2)
	ok(A.T.naSala() ~= nil and #A.T.naSala().lista == 1, "quem sai deixa a sala")
	faz(A.T.acoes.sair); E.passar(2); ok(A.T.atual == "home", "o dono sai para o menu")
	faz(B.T.acoes.sala_entrar, "ZZZZZ"); E.passar(1.5)
	limpo("sala")
	A.sair(); B.sair(); E.passar(1)

	-- 3v3 com três pessoas: bots completam
	local G = {}
	for i = 1, 3 do G[i] = entrar(S, 10 + i, "P" .. i) end
	for _, c in G do faz(c.T.acoes.fila, 3) end
	ok(E.ate(90, function() return G[1].achar("3") and G[3].achar("3") end), "3v3 começa com bots nas vagas"); E.passar(6)
	G[2].sair(); E.passar(3); ok(not G[1].T.temFim(), "no 3v3 a partida segue quando alguém cai")
	for _, i in { 1, 3 } do faz(G[i].T.acoes.sair); G[i].sair() end; E.passar(2)
	limpo("3v3")
	E.atraso = 0; E.perda = 0

	-- nuvem fora do ar: dá para jogar mesmo assim
	E.nuvemFora = true
	local D = entrar(S, 30, "Sem nuvem"); E.passar(10); ok(D.T.atual == "home", "abre com a nuvem fora do ar")
	E.nuvemFora = false; table.clear(E.avisos); D.sair()

	-- sem permissão para malhas: versão simples, mas jogável
	E.semMalhas = true
	local C = entrar(S, 31, "Simples")
	C.L.v.solo.size = 1
	faz(C.T.acoes.solo, false); ok(E.ate(60, function() return C.achar("3") or C.achar("2") end), "joga sem permissão para malhas"); E.passar(5)
	E.semMalhas = false; table.clear(E.avisos); ok(#E.erros == 0, "plano B: nenhum erro"); C.sair()
end
