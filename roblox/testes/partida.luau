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
	ok(Fila.marcar(1, 1, nil, 0) == nil and Fila.marcar(2, 1, nil, 0) == 3 and Fila.marcar(2, 2, nil, 0) == 15 and Fila.marcar(3, 2, 15, 5) == 15 and Fila.marcar(4, 2, 15, 5) == 8 and Fila.marcar(1, 2, 15, 5) == nil, "tempos da fila")
	local a, para = Fila.anuncio(nil, "A", 1, 5, 100); ok(a.j == "A" and not para, "primeiro servidor anuncia a fila")
	local b, vai = Fila.anuncio(a, "B", 1, 5, 105); ok(vai == "A" and b.v == 4 and b.j == "A", "segundo servidor manda o jogador para o primeiro")
	b, vai = Fila.anuncio({ j = "A", t = 100, v = 0 }, "B", 1, 5, 105); ok(b == nil and vai == nil, "não manda para fila sem vaga")
	b, vai = Fila.anuncio({ j = "A", t = 100, v = 3 }, "B", 1, 5, 120); ok(b.j == "B" and vai == nil, "anúncio velho é trocado")
end
