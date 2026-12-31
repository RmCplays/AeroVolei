-- Party: convites, liderança, fila limitada pelo tamanho, mesmo time, sala privada e troca de servidor.
local E = require("./emulador") :: any
local faz = E.tarefas.spawn
local function entrar(S, id, nome, op)
	local C = S.entrar(id, nome, op)
	E.ate(90, function() return next(C.passos) ~= nil end); E.passar(1)
	C.T = C.modulo("Telas"); C.L = C.modulo("Loja"); C.nome = nome; C.id = id
	return C
end
local function tamanho(C) local p = C.T.naParty(); return if p then #p.gente else 0 end
return function(ok)
	for _, t in E.nuvem do table.clear(t) end -- contas novas: os outros testes usam o mesmo simulador
	local function limpo(nome) ok(#E.erros == 0 and #E.avisos == 0, nome .. ": nenhum erro"); table.clear(E.erros); table.clear(E.avisos) end
	local S = E.servidor("servidor-1")
	local C = {}
	for i, n in { "Rodrigo", "Bia", "Caio" } do C[i] = entrar(S, i, n) end
	local A, B, D = C[1], C[2], C[3]
	faz(A.T.abrir, "party"); E.passar(0.5)
	ok(A.achar("Bia") ~= nil and A.achar("Neste servidor") ~= nil, "a tela da party mostra quem dá para chamar")
	A.clicar("CONVIDAR"); E.passar(1)
	ok(A.T.naParty() ~= nil and A.T.naParty().lider == 1, "convidar cria a party, com você de líder")
	local quem = if B.achar("CONVITE PARA PARTY") then B else D
	ok(quem.achar("CONVITE PARA PARTY") ~= nil, "o convite aparece no menu do amigo"); quem.clicar("ACEITAR"); E.passar(1)
	if quem == D then B, D = D, B end
	ok(tamanho(A) == 2 and tamanho(B) == 2 and tamanho(D) == 0, "aceitou, entrou")
	-- fila pelo tamanho
	faz(A.T.abrir, "play"); E.passar(0.3); ok(A.achar("Não cabe: a party tem 2") ~= nil, "2 na party: o 1v1 fica fechado")
	A.clicar("1 V 1"); E.passar(0.6); ok(not A.T.naFila(), "clicar no 1v1 não faz nada")
	faz(A.T.acoes.fila, 1); E.passar(1.2); ok(not A.T.naFila() and not B.T.naFila(), "e o servidor também recusa")
	faz(B.T.abrir, "play"); E.passar(0.3); faz(B.T.acoes.fila, 2); E.passar(1.2); ok(not B.T.naFila(), "só o líder procura partida")
	faz(A.T.acoes.fila, 2); E.passar(1.2); ok(A.T.naFila() and B.T.naFila(), "o líder procura e a party toda entra na fila")
	faz(B.T.acoes.cancelar); E.passar(1.2); ok(not A.T.naFila() and not B.T.naFila(), "qualquer um cancela para todos")
	limpo("fila da party")

	-- mesmo time contra um avulso
	faz(A.T.acoes.fila, 2); E.passar(1); faz(D.T.acoes.fila, 2)
	local fichas = {}
	for _, c in { A, B, D } do local f = c.comum("Rede"); local q = f.pegar().Avisar; q.OnClientEvent:Connect(function(t, x) if t == "partida" then fichas[c.id] = x end end) end
	ok(E.ate(60, function() return fichas[1] and fichas[2] and fichas[3] end), "a partida começa para os três")
	local function time(i) return fichas[i].pilotos[fichas[i].eu].team end
	ok(time(A.id) == time(B.id) and time(D.id) ~= time(A.id) and #fichas[1].pilotos == 4, "a party joga no mesmo time, e um bot completa o outro")
	E.passar(8)
	-- cai e volta para a party
	local pb = B.id; B.sair(); E.passar(2); ok(A.T.naParty() and A.T.naParty().gente[2].fora == true, "quem cai fica com a vaga guardada")
	B = entrar(S, pb, B.nome); E.passar(1); ok(tamanho(B) == 2 and not A.T.naParty().gente[2].fora, "volta e continua na party")
	B.clicar("RECONECTAR"); ok(E.ate(30, function() return B.T.atual == "" end), "e volta para a partida")
	E.passar(4); limpo("queda na party")
	faz(D.T.acoes.sair)
	ok(E.ate(600, function() return A.T.temFim() and B.T.temFim() end), "a partida termina")
	ok(A.achar("PROCURAR NOVA PARTIDA") ~= nil and B.achar("PROCURAR NOVA PARTIDA") == nil, "no fim só o líder procura outra")
	E.passar(1); faz(A.T.acoes.denovo); E.passar(3)
	ok(A.T.naFila() and B.T.naFila() and B.T.atual == "home", "o líder procura de novo e puxa os outros da tela de fim")
	faz(A.T.acoes.cancelar); E.passar(1)
	-- alguém jogando sozinho segura a fila
	B.L.v.solo.size = 1; faz(B.T.acoes.solo, false); E.passar(6); faz(A.T.acoes.fila, 2); E.passar(1.2); ok(not A.T.naFila(), "não procura enquanto alguém está em partida solo")
	faz(B.T.acoes.sair); E.passar(1); faz(A.T.acoes.fila, 2); E.passar(1.2); ok(A.T.naFila(), "acabou o solo, procura"); faz(A.T.acoes.cancelar); E.passar(1)

	-- sala privada com a party
	A.L.v.solo.size = 2; faz(A.T.acoes.sala_criar); E.passar(1.5)
	ok(A.T.naSala() and #A.T.naSala().lista == 2 and B.T.atual == "lobby", "a sala do líder já recebe a party")
	faz(A.T.acoes.sala_sair); E.passar(1); faz(A.T.acoes.fila, 3); E.passar(1.5); ok(A.T.naFila() and B.T.naFila() and B.T.naSala() == nil, "o líder muda de ideia e leva todos para a fila")
	faz(A.T.acoes.cancelar); E.passar(1); limpo("sala da party")

	-- 6 no máximo, liderança, tirar e sair
	local cod = A.T.naParty().cod
	local G = { D }
	for i = 4, 7 do table.insert(G, entrar(S, i, "Piloto" .. i)) end
	for i, c in G do faz(c.T.acoes.party_entrar, cod); E.passar(1) end
	ok(tamanho(A) == 6 and tamanho(G[5]) == 0, "cabem 6, o sétimo fica de fora")
	faz(A.T.abrir, "play"); E.passar(0.3); ok(A.achar("Não cabe: a party tem 6") ~= nil, "com 6 não há fila")
	faz(A.T.acoes.fila, 3); E.passar(1); ok(not A.T.naFila(), "nem forçando"); faz(A.T.acoes.sala_criar); E.passar(2); ok(A.T.naSala() and #A.T.naSala().lista == 6, "mas os 6 jogam a privada")
	faz(A.T.acoes.sala_comecar); ok(E.ate(90, function() return A.achar("3") and G[4].achar("3") end), "3 contra 3 só com a party"); E.passar(4)
	for _, c in { A, B, G[1], G[2], G[3], G[4] } do faz(c.T.acoes.sair) end; E.passar(2)
	faz(B.T.acoes.party_expulsar, G[1].id); E.passar(1); ok(tamanho(A) == 6, "só o líder tira alguém")
	faz(A.T.acoes.party_expulsar, G[1].id); E.passar(1); ok(tamanho(A) == 5 and tamanho(G[1]) == 0, "o líder tira")
	faz(A.T.acoes.party_lider, B.id); E.passar(1); ok(A.T.naParty().lider == B.id, "passa a liderança")
	faz(B.T.acoes.party_sair); E.passar(1); ok(tamanho(A) == 4 and tamanho(B) == 0 and A.T.naParty().lider == A.id, "o líder sai e o próximo assume")
	faz(A.T.abrir, "party"); E.passar(0.3); for _, k in { "Down", "Right", "Down", "Down", "Left", "Up" } do A.tocar(k) end
	limpo("liderança")
	for _, c in G do c.sair() end; E.passar(1)
	E.passar(185); ok(tamanho(A) == 1, "quem não volta em 3 minutos perde a vaga")

	-- convite do Roblox e amigo em outro servidor
	faz(A.T.acoes.party_amigos); E.passar(2); cod = A.T.naParty().cod; ok(A.convite == "party:" .. cod, "o convite do Roblox leva o código")
	local S2 = E.servidor("servidor-2")
	local X = entrar(S2, 20, "Lia"); E.viagens = {}
	faz(A.T.acoes.party_convidar, 20); E.passar(1.5); ok(X.achar("CONVITE PARA PARTY") == nil, "estranho de outro servidor não recebe")
	E.amigos["1-20"] = true; faz(A.T.acoes.party_convidar, 20); E.passar(1.5); ok(X.achar("CONVITE PARA PARTY") ~= nil, "amigo em outro servidor recebe")
	X.clicar("ACEITAR"); E.passar(1.5)
	local v = E.viagens[1]; ok(v and v.servidor == "servidor-1" and v.dados.party == cod, "aceitar leva ao servidor da party")
	X.sair(); X = entrar(S, 20, "Lia", { ida = v and v.dados }); E.passar(1); ok(tamanho(A) == 2 and tamanho(X) == 2, "chega e já está na party")
	local Y = entrar(S, 21, "Nina", { convite = "party:" .. cod }); E.passar(1.5); ok(tamanho(Y) == 3, "quem abre o jogo pelo convite entra direto")
	limpo("outro servidor")

	-- a party inteira muda de servidor pela fila
	E.viagens = {}
	local Z = entrar(S2, 30, "Zeca"); faz(Z.T.acoes.fila, 3); E.passar(5)
	faz(A.T.acoes.fila, 3); ok(E.ate(20, function() return #E.viagens > 0 end), "a fila acha gente em outro servidor")
	v = E.viagens[1]; ok(v and #v.quem == 3 and v.dados.party == cod and v.dados.fila == 3, "a party viaja num grupo só")
	A.sair(); X.sair(); Y.sair(); E.passar(1)
	A = entrar(S2, 1, "Rodrigo", { ida = v.dados }); ok(not A.T.naFila(), "o primeiro espera os outros chegarem")
	X = entrar(S2, 20, "Lia", { ida = v.dados }); Y = entrar(S2, 21, "Nina", { ida = v.dados })
	E.passar(3); ok(tamanho(A) == 3 and A.T.naParty().lider == 1, "a party se refaz do outro lado, com o mesmo líder")
	ok(E.ate(40, function() return A.achar("3") and Z.achar("3") end), "e a partida começa")
	E.passar(3); limpo("viagem da party")
end
