-- Replay por código: só abre para quem gravou.
local E = require("./emulador") :: any
return function(ok)
	for _, t in E.nuvem do table.clear(t) end
	local S = E.servidor()
	local C = {}
	for i, n in { "Livre", "Outro" } do C[i] = S.entrar(i, n); E.ate(90, function() return next(C[i].passos) ~= nil end); E.passar(1) end
	local Gravacao, Sim = C[1].comum("Gravacao"), C[1].comum("Sim")
	local j = Sim.makeGame({ size = 1, diff = 1, target = 5 })
	local w = Gravacao.novo("neve", { { nome = "Livre", team = 0 }, { nome = "Outro", team = 1 } })
	for _ = 1, 600 do Sim.step(j, 1 / 60, {}); table.clear(j.events); Gravacao.passo(w, j, 1 / 60) end
	local r = Gravacao.aparar(w.r)
	local function chama(i, ...)
		local a, volta = table.pack(...), nil
		E.tarefas.spawn(function() volta = table.pack(C[i].servico("ReplicatedStorage").Rede.Buscar:InvokeServer(table.unpack(a, 1, a.n))) end)
		E.ate(30, function() return volta ~= nil end); E.passar(3)
		return volta[1], volta[2]
	end
	local c1 = chama(1, "guardar", r)
	ok(c1 ~= nil and chama(1, "replay", c1) ~= nil, "quem gravou abre pelo código")
	local a, ma = chama(2, "replay", c1)
	ok(a == nil and string.find(ma, "quem gravou") ~= nil, "outra pessoa não abre, e sabe por quê")
	E.nuvem.replays_v1[c1].dono = nil
	ok(chama(2, "replay", c1) == nil, "replay antigo, sem dono anotado, não abre para estranhos")
	ok(#E.erros == 0 and #E.avisos == 0, "nenhum erro")
end
