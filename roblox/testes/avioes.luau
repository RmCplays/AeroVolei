-- Todos os aviões com pilotos, pinturas, cores e turbos: monta, anima e confere se nada atravessa o corpo ou as paredes.
local E = require("./emulador") :: any
local C0 = require("../src/comum/Catalogo")
return function(ok)
	local S = E.servidor()
	local A = S.entrar(1, "Rodrigo"); E.ate(90, function() return next(A.passos) ~= nil end); E.passar(1)
	local Av = A.modulo("Aviao")
	local CF = A.env.CFrame
	local ruins = 0
	local function montar(pint, nome)
		local a = Av.novo({ team = pint.paint % 2, meu = false, pintura = pint, rastros = true, luz = true, vitrine = pint.plane % 2 == 0 })
		local foi = E.ate(20, function() return a.pronto end)
		local ps, cfs = {}, {}
		for i = 1, 3 do a.mover(CF.new(0, 60, 0) * CF.Angles(0.3, i, 0.2), i, 0.05, i > 1, 0.2, ps, cfs); E.passar(0.03) end
		local certo = foi and #ps == #cfs and #ps > 3 and a.meia.X > 1 and a.meia.X < 4 and a.meia.Y > 0.4 and a.meia.Z > 1.4 and a.meia.Z < 4
		if not certo then ruins += 1; print("   ruim: " .. nome, foi, #ps, a.meia) end
		a.destruir()
	end
	-- cada avião com um pouco de tudo; juntos passam por todos os pilotos, pinturas, cores e turbos
	local n = 0
	for v = 0, #C0.adesivos - 1 do
		n += 1
		montar({ plane = v % #C0.avioes, cockpit = v % #C0.pilotos, decal = v, paint = v % #C0.cores, tips = (v * 7 + 3) % #C0.cores, ring = (v * 5 + 1) % #C0.cores, turbo = 1 + v % (#C0.turbos - 1) }, "avião " .. v % #C0.avioes .. " pintura " .. v)
	end
	ok(ruins == 0, `{n} combinações de avião, piloto, pintura, cor e turbo montadas`)
	ok(#E.erros == 0 and #E.avisos == 0, "nenhum erro ao montar")
end
