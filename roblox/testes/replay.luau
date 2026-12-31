-- Replay por código: quem o Roblox não deixa trocar conteúdo só guarda e abre os próprios.
local E = require("./emulador") :: any
return function(ok)
	for _, t in E.nuvem do table.clear(t) end
	E.semPartilha = { [2] = true, [3] = "erro" }
	local S = E.servidor()
	local C = {}
	for i, n in { "Livre", "Restrito", "Sem resposta", "Outro" } do C[i] = S.entrar(i, n); E.ate(90, function() return next(C[i].passos) ~= nil end); E.passar(1) end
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
	local c1, m1 = chama(1, "guardar", r)
	local c2, m2 = chama(2, "guardar", r)
	local c3, m3 = chama(3, "guardar", r)
	ok(c1 and not m1 and c2 and m2 and c3 and m3, "todos guardam; quem não pode compartilhar é avisado de que o código é só dele")
	ok(chama(4, "replay", c1) ~= nil and chama(1, "replay", c1) ~= nil, "quem pode compartilhar abre o replay dos outros")
	ok(chama(2, "replay", c2) ~= nil and chama(3, "replay", c3) ~= nil, "quem não pode ainda abre o próprio")
	local a, ma = chama(2, "replay", c1)
	local b = chama(3, "replay", c1)
	ok(a == nil and b == nil and string.find(ma, "não deixa") ~= nil, "mas não abre o dos outros, nem quando o Roblox não responde")
	ok(chama(1, "replay", c2) == nil and chama(4, "replay", c3) == nil, "e ninguém abre o dele")
	ok(#E.erros == 0 and #E.avisos == 0, "nenhum erro")
	E.semPartilha = {}
end
