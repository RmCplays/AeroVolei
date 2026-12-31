local Partida, Fila, Regras = require("../src/comum/Partida"), require("../src/comum/Fila"), require("../src/comum/Regras")
local function nova(size, nh, mm, extra)
	local r = { res = {}, avisos = {} }
	local hs = {}
	for i = 1, nh do hs[i] = { userId = 100 + i, nome = "J" .. i, pintura = {}, team = (i - 1) % 2 } end
	local c = { id = 1, mapa = "neve", size = size, target = 3, diff = 1, bots = true, touchRule = true, mm = mm, humanos = hs, agora = 0,
		resultado = function(u, v) r.res[u] = (if r.res[u] == nil then "" else "DUAS VEZES ") .. (if v then "V" else "D") end, aviso = function(t) table.insert(r.avisos, t or "-") end }
	for k, v in extra or {} do c[k] = v end
	r.p = Partida.nova(c); return r
end
local function rodar(p, de, ate) for i = de * 60, ate * 60 do p:passo(i / 60) end end
return function(ok)
	local r = nova(1, 2, true); local p = r.p
	rodar(p, 0, 5); ok(p.tique == 0 and p:parado(), "espera todos montarem o mapa")
	for _, v in p.vagas do v.pronto = true end
	rodar(p, 5, 6); ok(p.tique > 50, "começa quando todos estão prontos")
	local q = nova(1, 2, true).p; rodar(q, 0, 21); ok(q.tique > 0, "não espera mais de 20 s por quem não carrega")

	-- comandos
	p:comandos(101, 3, { { turn = 1 }, { turn = 0.5 }, { turn = -1, dash = true } })
	p:comandos(101, 3, { { turn = 1 }, { turn = 1 }, { turn = 1 } })
	ok(#p.vagas[1].fila == 3 and p.vagas[1].novo == 3, "comando repetido não conta duas vezes")
	p:passo(6.02); p:passo(6.04); p:passo(6.06); ok(p.vagas[1].visto == 3 and #p.vagas[1].fila == 0, "um comando por passo")
	local x = p.g.planes[1].x; p:passo(6.08); ok(p.vagas[1].visto == 3, "sem comando novo repete o último")
	p:comandos(999, 5, { { turn = 1 } }); p:comandos(101, 0 / 0, { {} }); p:comandos(101, 1e9, { {} }); ok(p.vagas[1].novo == 3, "comando de quem não joga, ou com número absurdo, é ignorado")
	for i = 4, 300 do p:comandos(101, i, { { turn = 1 } }) end; ok(#p.vagas[1].fila <= 30, "não acumula comandos")
	local t0 = p.tique; for i = 1, 60 do p:passo(7 + i / 60) end; ok(p.tique - t0 == 60, "mandar mais comandos não deixa mais rápido")

	-- 1v1: cai, espera parado, volta
	p:caiu(102, 10); local t = p.tique; rodar(p, 10, 40); ok(p:parado() and p.tique == t and p:podeVoltar(102), "1v1 espera parado quem caiu")
	ok(p:voltou(102) and not p:parado() and p.g.state == "countdown" or p.g.state == "point", "1v1 continua do mesmo lance quando volta")
	p:caiu(102, 50); rodar(p, 50, 50 + Regras.prazo(1) + 1)
	ok(p.acabou and p.g.winner == 0 and r.res[101] == "V" and r.res[102] == "D" and p.wo == "J2 não voltou a tempo.", "1v1 dá a vitória se não voltar a tempo")
	ok(not p:podeVoltar(102) and not p:voltou(102), "não volta a uma partida que acabou")
	-- sair pelo menu
	r = nova(1, 2, true); p = r.p; p.comecou = true; rodar(p, 0, 4); p:saiu(101, nil, 4)
	ok(p.acabou and r.res[101] == "D" and r.res[102] == "V", "sair do 1v1 dá a vitória ao outro na hora")
	-- duplas
	r = nova(2, 3, true); p = r.p; p.comecou = true; rodar(p, 0, 4)
	p:caiu(101, 4); t = p.tique; rodar(p, 4, 6); ok(p.tique > t and p.g.planes[p.vagas[1].pid].human == nil, "2v2 segue com bot no lugar")
	ok(p:voltou(101) and p.g.planes[p.vagas[1].pid].human == 101, "2v2 devolve o avião a quem voltou")
	p:caiu(101, 10); p.g.cfg.target = 99; rodar(p, 10, 10 + Regras.prazo(2) + 1); ok(r.res[101] == "D" and not p.acabou and p:viva(), "2v2 derrota só para quem não voltou")
	p.g.cfg.target = 1; p:caiu(102, 200)
	for i = 200 * 60, 340 * 60 do p:passo(i / 60); if p.acabou then break end end
	ok(p.acabou and r.res[102] == "D" and (r.res[103] == "V") == (p.vagas[3].team == p.g.winner) and r.res[101] == "D", "no fim cada um tem um resultado só, e quem estava fora perde")
	-- sala privada
	r = nova(2, 2, false); p = r.p; p.comecou = true; rodar(p, 0, 4); p:caiu(102, 4); rodar(p, 4, 5)
	ok(not p:podeVoltar(102) and next(r.res) == nil and p.g.planes[p.vagas[2].pid].human == nil, "sala privada: quem sai vira bot e nada vale pontos")
	p = nova(1, 4, false).p; ok(p.g.cfg.size == 2 and #p.vagas == 4, "sala cresce para caber todo mundo")
	p = nova(3, 1, false, { bots = false }).p; ok(#p.g.planes == 1 and p.g.cfg.target == 99 and p.vagas[1].pid == 1, "sala sem bots e sozinho vira treino")

	-- fila
	ok(Fila.marcar(1, 1, nil, 0) == nil and Fila.marcar(2, 1, nil, 0) == 0 and Fila.marcar(2, 2, nil, 0) == 15 and Fila.marcar(3, 2, 15, 5) == 15 and Fila.marcar(4, 2, 15, 5) == 5 and Fila.marcar(1, 2, 15, 5) == nil, "tempos da fila")
	local v = { h = 1, a = 2, b = 3, r = {} }
	local o = Fila.ocupar(v, "7", 3, 100); ok(o and o.r["7"].l == 1 and select(2, Fila.livres(o)) == 0 and next(v.r) == nil, "a party de 3 vai para o lado que tem 3 vagas")
	ok(Fila.ocupar({ h = 1, a = 1, b = 1, r = {} }, "7", 2, 100) == nil, "a party nunca é separada para caber")
	ok(Fila.ocupar(Fila.ocupar({ h = 1, a = 0, b = 1, r = {} }, "7", 1, 100), "8", 1, 100) == nil, "a mesma vaga não é dada a dois")
	ok(next(Fila.reservas(o, 119, function() return false end)) and not next(Fila.reservas(o, 121, function() return false end)) and not next(Fila.reservas(o, 101, function() return true end)), "a reserva acaba quando a pessoa chega ou demora demais")
	local l0 = Fila.escolher({ { key = "A", value = { h = 1, a = 2, b = 3, r = {} } }, { key = "B", value = { h = 2, a = 1, b = 0, r = {} } }, { key = "C", value = { h = 3, a = 0, b = 0, r = {} } }, { key = "eu", value = v } }, "eu", 1)
	ok(#l0 == 2 and l0[1] == "B" and l0[2] == "A", "vai primeiro para onde falta menos gente")

	-- party na fila
	ok(Fila.cabe(1, 1) and not Fila.cabe(2, 1) and Fila.cabe(2, 2) and Fila.cabe(2, 3) and not Fila.cabe(3, 2) and Fila.cabe(3, 3) and not Fila.cabe(4, 3), "tamanho da party limita os modos")
	local function monta(gr, v) local l, x, y = Fila.montar(gr, v, v); return l, x, y end
	local l, x, y = monta({ 2, 1, 1 }, 2); ok(x == 2 and y == 2 and l[2] == l[3] and l[1] ~= l[2], "2v2: a dupla contra dois avulsos")
	l, x, y = monta({ 3, 2, 1 }, 3); ok(x == 3 and y == 3 and l[2] == l[3] and l[1] ~= l[2], "3v3: o trio contra dupla e avulso")
	l, x, y = monta({ 2, 2, 1, 1 }, 3); ok(x == 3 and y == 3 and l[1] ~= l[2], "3v3: duas duplas ficam em times diferentes")
	l, x, y = monta({ 2 }, 2); ok((x == 0) ~= (y == 0), "uma dupla sozinha espera adversário")
	l, x, y = monta({ 2, 2, 2 }, 2); ok(x == 2 and y == 2 and l[1] and l[2] and not l[3], "quem chegou antes joga primeiro")
	l, x, y = monta({ 1, 1 }, 1); ok(x == 1 and y == 1, "1v1 normal")
	-- sorteio grande: ninguém passa do limite e nenhum time fica vazio podendo encher
	local bom = true
	for _ = 1, 400 do
		local v = math.random(1, 3)
		local gr = {}; for i = 1, math.random(1, 7) do gr[i] = math.random(1, v) end
		local q, p0, p1 = monta(gr, v); local c = { [0] = 0, [1] = 0 }
		for i, t in q do c[t] += gr[i] end
		if c[0] ~= p0 or c[1] ~= p1 or p0 > v or p1 > v or (#gr > 1 and (p0 == 0 or p1 == 0)) then bom = false end
	end
	ok(bom, "400 filas sorteadas montadas certo")
end
