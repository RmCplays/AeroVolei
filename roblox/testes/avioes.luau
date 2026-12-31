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
	-- nada do avião entra na cúpula do piloto, com as hélices girando (nem o rotor do helicóptero)
	local D, V3 = E.D, A.env.Vector3
	local entrou = 0
	for pl = 0, #C0.avioes - 1 do
		local a = Av.novo({ team = 0, meu = false, vitrine = true, pintura = { paint = 1, tips = 2, ring = 3, turbo = 4, cockpit = 0, decal = 0, plane = pl } })
		E.ate(20, function() return a.pronto end)
		for k = 1, 12 do
			local ps, cfs = {}, {}
			a.mover(CF.new(), k, 0.013, false, 0, ps, cfs); for i, p in ps do p.CFrame = cfs[i] end
			local l, dome = {}, 0
			for _, p in a.pasta:GetChildren() do if p.ClassName == "MeshPart" then table.insert(l, p); if dome == 0 and math.abs(p.Transparency - 0.8) < 0.01 then dome = #l end end end
			local r = l[dome].Size.X / 2
			local cen = l[dome].CFrame.Position + V3.new(0, l[dome].Size.Y / 2 - r, 0)
			for i = 1, dome - 1 do
				local x = D[l[i]].malha
				local meio, q, cf = (x.a + x.b) / 2, l[i].Size / (x.b - x.a), l[i].CFrame
				if k == 1 or i > 4 then for j = 1, #x.m.v, 2 do local v = cf * ((x.m.v[j] - meio) * q); if (v - cen).Magnitude < r * 0.96 and v.Y > cen.Y - r * 0.35 then entrou += 1 end end end
			end
		end
		a.destruir()
	end
	ok(entrou == 0, "nada atravessa a cúpula do piloto em nenhum avião")
	local Mal = A.modulo("Malhas")
	for i = 1, math.min(5, #Mal.tortas) do print("   " .. Mal.tortas[i]) end
	ok(#Mal.tortas == 0 and Mal.montadas > 100, `{Mal.montadas} peças do tamanho certo, nenhuma sai esticada`)
	ok(ruins == 0, `{n} combinações de avião, piloto, pintura, cor e turbo montadas`)
	ok(#E.erros == 0 and #E.avisos == 0, "nenhum erro ao montar")
end
