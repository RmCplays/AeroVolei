-- Compra de itens com Robux e garagem: experimentar, comprar, falhas da nuvem e quem tenta usar sem pagar.
local E = require("./emulador") :: any
local Itens = require("../src/comum/Itens")
local faz = E.tarefas.spawn
local function entrar(S, id, nome, op)
	local C = S.entrar(id, nome, op)
	E.ate(90, function() return next(C.passos) ~= nil end); E.passar(1)
	C.T = C.modulo("Telas"); C.L = C.modulo("Loja")
	return C
end
return function(ok)
	for _, t in E.nuvem do table.clear(t) end -- contas novas: os outros testes usam o mesmo simulador
	local function limpo(nome) ok(#E.erros == 0 and #E.avisos == 0, nome .. ": nenhum erro"); table.clear(E.erros); table.clear(E.avisos) end
	-- números de produto de mentira
	local l, num, n = {}, {}, 0
	for chave in Itens.vendas do n += 1; num[chave] = 1000 + n; table.insert(l, `["{chave}"] = {1000 + n}`) end
	E.trocar("comum/Produtos.luau", "return {" .. table.concat(l, ",") .. "}")
	local S = E.servidor()
	local loja = S.servico("MarketplaceService")
	local function pagar(id, chave, recibo) -- o que o Roblox faz depois que a pessoa paga
		local r
		faz(function() r = loja.ProcessReceipt({ PlayerId = id, ProductId = num[chave] or 1, PurchaseId = recibo, CurrencySpent = 50 }) end); E.ate(20, function() return r end)
		return r and r.Name
	end
	local A = entrar(S, 1, "Rodrigo"); local B = entrar(S, 2, "Bia")
	local function pintura() return A.L.v.skins[1] end
	-- escolhe um item na garagem como quem clica
	local function escolher(C, aba, v)
		C.T.aba = aba; faz(C.T.abrir, "custom"); E.passar(0.2)
		local antes = C.L.tem(aba, v)
		local nome = Itens.de(aba, v).n
		-- acha o cartão pela posição na ordem
		local ordem = table.clone(Itens.ordem(aba)); if aba == "turbo" then table.remove(ordem, table.find(ordem, 0)) end
		local alvo = table.find(ordem, v)
		local lista
		for _, o in C.gui:GetDescendants() do if o.ClassName == "ScrollingFrame" then lista = o end end
		local i = 0
		for _, o in lista:GetChildren() do if o.ClassName == "TextButton" then i += 1; if i == alvo then o.Activated.disparar() end end end
		E.passar(0.2)
		return nome, antes
	end
	for _, aba in { "plane", "paint", "tips", "ring", "turbo", "cockpit", "decal" } do A.T.aba = aba; faz(A.T.abrir, "custom"); E.passar(0.2) end
	limpo("todas as abas abrem")

	-- experimentar não guarda nem vale na partida
	local nome = escolher(A, "plane", 16)
	ok(A.T.prova and A.T.prova.plane == 16 and pintura().plane == 0, "dá para experimentar antes de comprar")
	ok(A.achar("COMPRAR POR 500 ROBUX") ~= nil and A.achar(nome) ~= nil, "mostra o preço e o botão de comprar")
	A.clicar("COMPRAR POR 500 ROBUX"); E.passar(1)
	ok(#E.compras == 1 and E.compras[1].id == num["aviao-16"] and E.compras[1].j.UserId == 1, "o botão abre a compra do Roblox")
	A.clicar("VOLTAR AO MEU"); E.passar(0.3); ok(A.T.prova == nil, "volta ao que era")
	escolher(A, "plane", 16); faz(A.T.abrir, "home"); E.passar(0.3); ok(A.T.prova == nil and pintura().plane == 0, "sair da garagem larga a prova")

	-- compra confirmada: entrega, aplica e guarda
	escolher(A, "plane", 16)
	ok(pagar(1, "aviao-16", "r1") == "PurchaseGranted", "compra gravada e confirmada")
	E.passar(3)
	ok(A.L.itens["aviao-16"] and pintura().plane == 16 and A.T.prova == nil, "o avião comprado já fica no lugar")
	ok(E.nuvem.itens_v1.u_1.i["aviao-16"] == true, "a compra fica guardada na conta")
	ok(pagar(1, "aviao-16", "r1") == "PurchaseGranted" and #E.nuvem.itens_v1.u_1.r == 1, "o mesmo recibo duas vezes não duplica nada")
	E.compras = {}; faz(A.T.acoes.comprar, "aviao-16"); E.passar(1); ok(#E.compras == 0, "não vende duas vezes o mesmo item")
	-- uma cor vale para corpo, pontas e anel
	escolher(A, "paint", 20); escolher(A, "ring", 20); ok(pagar(1, "cor-20", "r2") == "PurchaseGranted", "compra de cor"); E.passar(3)
	ok(pintura().paint == 20 and pintura().ring == 20 and pintura().tips == 0, "a cor comprada entra onde estava sendo experimentada")
	escolher(A, "tips", 20); ok(pintura().tips == 20 and A.T.prova == nil, "e serve nas outras partes sem pagar de novo")
	-- duas coisas experimentadas ao mesmo tempo
	escolher(A, "cockpit", 20); escolher(A, "decal", 60); pagar(1, "adesivo-60", "r3"); E.passar(3)
	ok(pintura().decal == 60 and pintura().cockpit ~= 20 and A.T.prova and A.T.prova.cockpit == 20, "comprar um item não leva o outro de graça")
	A.T.prova = nil
	limpo("compras")

	-- nuvem fora: não entrega sem gravar, e o Roblox repete depois
	E.nuvemFora = true; ok(pagar(1, "piloto-20", "r4") == "NotProcessedYet", "sem gravar, a compra fica pendente"); E.nuvemFora = false; table.clear(E.avisos)
	ok(pagar(1, "piloto-20", "r4") == "PurchaseGranted", "e é entregue na tentativa seguinte"); E.passar(1); ok(A.L.itens["piloto-20"], "o item chega")
	ok(pagar(77, "piloto-21", "r5") == "PurchaseGranted" and E.nuvem.itens_v1.u_77.i["piloto-21"], "quem saiu do jogo no meio recebe quando voltar")
	ok(pagar(1, "não existe", "r6") == "NotProcessedYet", "produto desconhecido não é confirmado")
	table.clear(E.avisos)

	-- trapaça: o aparelho diz que tem tudo
	B.L.v.skins[1] = { paint = 53, tips = 53, ring = 53, turbo = 51, cockpit = 47, decal = 132, plane = 16 }; B.L.mudou(); E.passar(3)
	faz(A.T.abrir, "home"); faz(A.T.acoes.fila, 1); faz(B.T.acoes.fila, 1)
	local visto
	local Av = A.modulo("Aviao"); local novo = Av.novo
	local vistos = {}
	Av.novo = function(c) table.insert(vistos, c); return novo(c) end
	ok(E.ate(60, function() return A.achar("3") and B.achar("3") end), "partida com aviões comprados começa")
	for _, c in vistos do if not c.meu then visto = c.pintura end end
	ok(visto and visto.plane == 0 and visto.decal == 0 and visto.cockpit == 0 and visto.paint == 0 and visto.turbo == 4, "quem não comprou aparece com o padrão para os outros")
	local g = nil
	for _, c in vistos do if c.meu then g = c.pintura end end
	ok(g and g.plane == 16 and g.paint == 20 and g.decal == 60, "e quem comprou aparece com o que é seu")
	E.passar(4); faz(A.T.acoes.sair); faz(B.T.acoes.sair); E.passar(2)
	limpo("partida com itens")

	-- voltar outro dia
	A.sair(); E.passar(1); A = entrar(S, 1, "Rodrigo"); E.passar(2)
	ok(A.L.itens["aviao-16"] and A.L.v.skins[1].plane == 16 and A.L.v.skins[1].decal == 60, "tudo continua lá na próxima vez")
	A.sair(); B.sair(); E.passar(1)
	-- dono do jogo
	S.dm.CreatorId = 9; local D = entrar(S, 9, "Dono"); E.passar(2)
	escolher(D, "plane", 5); ok(D.L.v.skins[1].plane == 0 and D.T.prova and D.T.prova.plane == 5, "o dono do jogo também só experimenta")
	E.compras = {}; D.clicar("COMPRAR POR 300 ROBUX"); E.passar(1); ok(#E.compras == 1 and E.compras[1].id == num["aviao-5"], "e a compra abre para ele")
	D.clicar("USAR TUDO GRÁTIS: NÃO"); E.passar(0.3); ok(D.L.v.livre and D.T.prova == nil, "a opção do dono liga")
	escolher(D, "plane", 5); ok(D.L.v.skins[1].plane == 5 and D.T.prova == nil, "com ela ligada, usa tudo")
	D.clicar("USAR TUDO GRÁTIS: SIM"); E.passar(3)
	ok(D.L.pintura(1).plane == 0 and D.achar("COMPRAR POR 300 ROBUX") == nil, "desligada, o avião volta ao que é dele")
	escolher(D, "plane", 5); ok(D.T.prova and D.T.prova.plane == 5 and D.achar("COMPRAR POR 300 ROBUX") ~= nil, "e o que ficou marcado sem pagar mostra a compra de novo")
	pagar(9, "aviao-5", "r9"); E.passar(3); ok(D.L.pintura(1).plane == 5 and D.T.prova == nil, "comprando, fica com ele")
	-- outra pessoa não consegue ligar a opção do dono
	local G = entrar(S, 13, "Esperto"); faz(G.T.abrir, "custom"); E.passar(0.3); ok(not G.L.dono and G.achar("GARAGEM") ~= nil and G.achar("USAR TUDO GRÁTIS: NÃO") == nil, "só o dono vê a opção")
	G.L.v.livre = true; G.L.v.skins[1].plane = 16; G.L.mudou(); faz(G.T.abrir, "custom"); E.passar(3); ok(G.L.pintura(1).plane == 0, "ligar a opção sem ser dono não libera nada")
	table.clear(vistos); D.L.v.skins[1].plane = 5; faz(D.T.acoes.fila, 1); faz(G.T.acoes.fila, 1)
	local Dv = D.modulo("Aviao"); local dn = Dv.novo; Dv.novo = function(c) table.insert(vistos, c); return dn(c) end
	ok(E.ate(60, function() return D.achar("3") and G.achar("3") end), "partida do dono começa")
	local outro; for _, c in vistos do if not c.meu and not c.vitrine then outro = c.pintura end end
	ok(outro and outro.plane == 0, "e o servidor também não aceita")
	faz(D.T.acoes.sair); faz(G.T.acoes.sair); E.passar(2)
	-- controle: de novo no mesmo item abre a compra; e o menu inteiro anda por teclas
	local F = entrar(S, 12, "Teclas"); F.T.aba = "plane"; faz(F.T.abrir, "custom"); E.passar(0.3)
	for _, k in { "Down", "Down", "Right", "Return" } do F.tocar(k) end
	ok(F.T.prova ~= nil, "teclado experimenta um avião"); E.compras = {}; F.tocar("Return"); E.passar(1); ok(#E.compras == 1, "e de novo abre a compra")
	F.apertar("ButtonR1"); E.passar(0.1); ok(F.T.aba == "paint", "os botões de cima trocam de aba")
	limpo("dono e teclas")
end
