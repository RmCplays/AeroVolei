local fs, serde = require("@lune/fs"), require("@lune/serde")
local Sim = require("../src/comum/Sim")
local s = 1
Sim.sorteio(function() s = (s * 48271) % 2147483647; return s / 2147483647 end)
return function(ok: (boolean, string) -> ())
	for n, c in serde.decode("json", fs.readFile("testes/sim-ref.json")) do
		s = c.seed
		local g = Sim.makeGame({ size = c.size, diff = c.diff, target = 3 })
		for _, h in c.humanos do g.planes[h + 1].human = "x" end
		local k, pior = 0, 0
		for i = 0, 60 * 28 - 1 do
			if g.state == "over" then break end
			local inp = {}
			for _, h in c.humanos do
				inp[h + 1] = { turn = math.sin(i / 37 + h), climb = math.sin(i / 23), boost = i % 200 < 60, brake = i % 170 > 150, dash = i % 90 == 0 }
			end
			Sim.step(g, 1 / 60, inp)
			if i % 60 == 0 then
				k += 1
				local v = { g.ball.x, g.ball.y, g.ball.z }
				for _, p in g.planes do for _, w in { p.x, p.y, p.z, p.yaw, p.boost } do table.insert(v, w) end end
				for j, w in v do pior = math.max(pior, math.abs(w - c.q[k][j])) end
			end
		end
		ok(k == #c.q and pior < 0.01, `física igual à do navegador, partida {n} (diferença {string.format("%.5f", pior)})`)
		ok(g.score[1] == c.fim.score[1] and g.score[2] == c.fim.score[2] and g.state == c.fim.state and g.winner == c.fim.winner and #g.events == c.fim.ev, `placar igual, partida {n}`)
		local st = true
		for i, p in g.planes do for j = 1, 3 do st = st and p.st[j] == c.fim.st[i][j] end end
		ok(st, `toques, cortadas e pontos iguais, partida {n}`)
	end
end
