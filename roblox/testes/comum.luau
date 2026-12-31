local fs, serde = require("@lune/fs"), require("@lune/serde")
local Sim, Estado, Gravacao, Regras, Pacote = require("../src/comum/Sim"), require("../src/comum/Estado"), require("../src/comum/Gravacao"), require("../src/comum/Regras"), require("../src/comum/Pacote")
local Itens, Catalogo = require("../src/comum/Itens"), require("../src/comum/Catalogo")
local function perto(a, b, e) return math.abs(a - b) <= (e or 1e-3) end
return function(ok)
	local g = Sim.makeGame({ size = 3, diff = 2 })
	g.planes[1].human = "x"
	for i = 1, 900 do Sim.step(g, 1 / 60, { { turn = math.sin(i / 30), boost = true } }) end
	local b = Estado.escrever(g, 7, 123, 45, true)
	ok(buffer.len(b) < 900, `estado de 6 aviões cabe numa mensagem ({buffer.len(b)} bytes)`)
	local h, t = Sim.makeGame({ size = 3 }), Estado.topo(b)
	Estado.ler(b, h)
	local igual = t.partida == 7 and t.tique == 123 and t.visto == 45 and t.parado and h.state == g.state and h.side == g.side and h.serveTo == g.serveTo and h.msg == g.msg and h.ponto == g.ponto
	for i, p in g.planes do
		local q = h.planes[i]
		for _, k in { "x", "y", "z", "yaw", "pitch", "roll", "speed", "boost", "dashT", "dashCd", "hitCd" } do igual = igual and perto(p[k], q[k]) end
		igual = igual and perto(p.vx, q.vx, 0.01) and p.st[1] == q.st[1] and p.st[3] == q.st[3] and p.boosting == q.boosting and (p.human ~= nil) == (q.human ~= nil)
	end
	ok(igual and perto(h.ball.vz, g.ball.vz) and perto(h.ball.x, g.ball.x), "estado chega igual do outro lado")

	local l = { { turn = 0.5, climb = -1, boost = true }, { turn = -1, dash = true, brake = true } }
	local id, seq, r = Estado.lerComandos(Estado.escreverComandos(9, 77, l))
	ok(id == 9 and seq == 77 and #r == 2 and perto(r[1].turn, 0.5, 0.01) and r[1].climb == -1 and r[1].boost and not r[1].dash and r[2].dash and r[2].brake, "comandos chegam iguais")
	ok(Estado.lerComandos("oi") == nil and Estado.lerComandos(buffer.create(3)) == nil and Estado.lerComandos(buffer.create(5000)) == nil and Estado.lerComandos(buffer.create(12)) == nil, "comando estragado é recusado")

	-- quem prevê com os mesmos comandos chega ao mesmo lugar que o servidor
	local s = Sim.makeGame({ size = 1 }); s.planes[1].human = "a"; s.planes[2].human = "b"
	for _ = 1, 181 do Sim.step(s, 1 / 60, {}) end
	local c = Sim.makeGame({ size = 1 }); Estado.ler(Estado.escrever(s, 1, 1, 1, false), c)
	for i = 1, 40 do local cmd = Estado.arredondar({ turn = math.sin(i / 9), boost = i > 10, dash = i == 20 }); Sim.step(s, 1 / 60, { cmd }); Sim.prever(c, 1 / 60, 1, cmd) end
	ok(perto(s.planes[1].x, c.planes[1].x, 0.01) and perto(s.planes[1].z, c.planes[1].z, 0.01) and perto(s.ball.y, c.ball.y, 0.01), "previsão do jogador bate com o servidor")
	local placar = c.score[1] + c.score[2]
	for i = 1, 600 do Sim.prever(c, 1 / 60, 1, {}) end
	ok(c.score[1] + c.score[2] == placar and c.ball.y >= Sim.A.BR - 0.01, "previsão nunca marca ponto")

	-- replay
	local j = Sim.makeGame({ size = 2, diff = 2, target = 5 })
	local w = Gravacao.novo("neve", { { nome = "A", team = 0 }, { nome = "B", team = 0 }, { nome = "C", team = 1 }, { nome = "D", team = 1 } })
	local pos = {}
	for i = 1, 60 * 120 do
		Sim.step(j, 1 / 60, {})
		for _, e in j.events do Gravacao.evento(w, e) end; table.clear(j.events)
		local n = w.r.n; Gravacao.passo(w, j, 1 / 60)
		if w.r.n > n then pos[n] = { j.planes[3].x, j.ball.y, j.score[1] } end
		if j.state == "over" then break end
	end
	local rp = Gravacao.conferir(Gravacao.aparar(w.r))
	ok(rp ~= nil and rp.n > 200 and #rp.eventos > 0, `replay gravado ({w.r.n} quadros, {#w.r.eventos} lances)`)
	local v, certo = Sim.makeGame({ size = 2 }), true
	for n, p in pos do Gravacao.mostrar(rp, n, v); certo = certo and perto(v.planes[3].x, p[1], 0.006) and perto(v.ball.y, p[2], 0.006) and v.score[1] == p[3] end
	ok(certo, "replay mostra as mesmas posições")
	Gravacao.mostrar(rp, 1e9, v)
	local x = Gravacao.aparar(w.r); x.n += 1
	ok(Gravacao.conferir(x) == nil and Gravacao.conferir({}) == nil and Gravacao.conferir(nil) == nil, "replay estragado é recusado")

	local o = Regras.limparOpcoes({ size = 99, target = "x", map = "../", diff = 0 / 0 })
	ok(o.size == 2 and o.target == 7 and o.map == "random" and o.diff == 1 and o.touchRule, "opções inventadas viram o padrão")
	ok(Regras.limparPintura({ paint = 3, decal = 999, turbo = 0 }).paint == 3 and Regras.limparPintura({ decal = 999 }).decal == 0 and Regras.limparPintura({ plane = 17 }).plane == 0 and Regras.limparPintura({}).plane == 0 and Regras.limparPintura({ turbo = 0 }).turbo == 4, "pintura inventada vira o padrão")
	ok(Regras.divisao(1000) == 2 and Regras.divisao(1700) == 6 and Regras.avanco(1000) == 0.5, "divisões")

	-- loja: quantidades, preços e o que cada um pode usar
	local C = Catalogo
	ok(#C.cores == 54 and #C.adesivos == 133 and #C.pilotos == 48 and #C.avioes == 17 and #C.turbos >= 52, `três vezes mais opções: {#C.cores} cores, {#C.adesivos - 1} adesivos, {#C.pilotos} pilotos, {#C.turbos - 1} turbos, {#C.avioes - 1} aviões novos`)
	local bons, nomes, qtd, jatos = true, {}, 0, 0
	for chave, v in Itens.vendas do
		qtd += 1
		if nomes[v.nome] then bons = false; print("nome repetido", v.nome) end; nomes[v.nome] = true
		if v.preco < 50 or v.preco > (if v.aba == "plane" then 500 else 300) or v.preco % 1 ~= 0 or #v.nome > 50 then bons = false; print("preço ou nome", chave, v.preco) end
		if v.aba == "plane" then if v.preco == 500 then jatos += 1 elseif v.preco ~= 300 then bons = false end end
	end
	ok(bons and jatos == 1, `{qtd} itens à venda, preços de 50 a 300, aviões a 300 e o jato a 500`)
	local tudo = { paint = 20, tips = 1, ring = 21, turbo = 20, cockpit = 20, decal = 50, plane = 16 }
	local meu = Itens.soMeus(tudo, Regras.PADRAO, function(k) return k == "cor-20" or k == "aviao-16" end)
	ok(meu.paint == 20 and meu.tips == 1 and meu.ring == 0 and meu.turbo == 4 and meu.cockpit == 0 and meu.decal == 0 and meu.plane == 16 and tudo.ring == 21, "o que não foi comprado volta ao padrão")
	-- hitbox: cada avião tem a sua forma, e o tamanho total é igual para todos
	local vol, varia = true, 0
	for i = 1, 16 do
		local e = Itens.eixos(i)
		local m = (e[1] * e[2] * e[3]) ^ (1 / 3)
		if math.abs(m - 1.7) > 0.01 then vol = false; print(i, m) end
		for k = 1, 3 do varia = math.max(varia, math.abs(e[k] / 1.7 - 1)) end
	end
	ok(vol and varia > 0.05 and varia < 0.16 and Itens.eixos(0) == nil, string.format("hitbox com a forma de cada avião e o mesmo tamanho total (varia até %.0f%%)", varia * 100))
	local av = { yaw = 0, pitch = 0, roll = 0, ex = { 1.5, 1.6, 2 } }
	ok(perto(Sim.alcance(av, 0, 0, 1), 2) and perto(Sim.alcance(av, 1, 0, 0), 1.5) and perto(Sim.alcance(av, 0, 1, 0), 1.6), "a hitbox acompanha o avião parado")
	av.yaw = math.pi / 2; ok(perto(Sim.alcance(av, 1, 0, 0), 2) and perto(Sim.alcance(av, 0, 0, 1), 1.5), "e vira junto com ele")
	av.yaw = 0; av.roll = math.pi / 2; ok(perto(Sim.alcance(av, 0, 1, 0), 1.5) and perto(Sim.alcance(av, 1, 0, 0), 1.6), "e inclina junto com ele")

	-- todos os pacotes abrem e respeitam os limites do Roblox
	local certos, total = true, 0
	for _, nome in fs.readDir("dados") do
		local t, n = {}, 1
		while fs.isFile(`dados/{nome}/p{n}.luau`) do table.insert(t, (fs.readFile(`dados/{nome}/p{n}.luau`):match('"(.*)"'))); n += 1 end
		local cru = buffer.fromstring(serde.decompress("zstd", require("./base64")(table.concat(t))))
		local p = Pacote.abrir(cru, function(s) return serde.decode("json", s) end); total += 1
		for _, m in p.h.malhas do
			if m.t > 20000 or m.v > 60000 or m.t < 1 then certos = false; print(nome, m.t, m.v) end
			local maior = 0
			for i = 0, m.t * 3 - 1, 7 do maior = math.max(maior, buffer.readu16(p.b, p.base + m.i + i * 2)) end
			if maior >= m.v then certos = false; print(nome, "índice fora") end
		end
		for k, im in p.h.imagens do if im.w > 1024 or im.h > 1024 then certos = false; print(nome, k, im.w, im.h) end end
		if nome == "pintura-1" then local px, a, b = Pacote.pixels(p, "p"); ok(a == 512 and b == 1024 and buffer.len(px) == 512 * 1024 * 4, "imagem abre") end
	end
	ok(certos and total >= 57 + 88 + 32 + 16, `{total} pacotes de modelos dentro dos limites`)
end
