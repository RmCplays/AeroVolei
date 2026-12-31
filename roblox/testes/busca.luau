-- Milhares de jogadores em muitos servidores: ninguém fica preso, nenhuma vaga é dada a dois e a nuvem aguenta.
-- Simula o relógio, a demora da nuvem e a da viagem; a lógica é a do jogo (Busca e Fila).
local Busca, Fila = require("../src/comum/Busca"), require("../src/comum/Fila")
local VIAGEM = 9
-- servidores, tamanho da fila, pedidos por segundo no jogo todo, quantos já estão online, segundos simulados
local function simular(op: any)
	local agora, espera = 0, {}
	local function agendar(t, f) local k = math.ceil((agora + t) * 20); espera[k] = espera[k] or {}; table.insert(espera[k], f) end
	local function dormir(t) local th = coroutine.running(); agendar(t, function() assert(coroutine.resume(th)) end); coroutine.yield() end
	local nuvem, pedidos, erros = {}, 0, 0
	local minuto, pior = 0, 0
	local function conta(n) pedidos += n; minuto += n end
	local S, esperas, viagens, dobradas, local_ = {}, {}, 0, 0, 0
	local function porta(): any
		return {
			mudar = function(k, f, dura)
				dormir(0.05 + math.random() * 0.1); conta(1)
				if op.falha and math.random() < op.falha then erros += 1; return nil end
				local x = nuvem[k]; if x and x.ate < agora then x = nil end
				local v, sk = f(x and x.v); if v == nil then return nil end
				local a, b = 0, 0
				for _, r in v.r do if r.l == 0 then a += r.n else b += r.n end end
				if a > v.a or b > v.b then if x and next(x.v.r) and k ~= "" and a + b > op.size * 2 then dobradas += 1 end end
				nuvem[k] = { v = v, sk = sk, ate = agora + dura }; return v
			end,
			ler = function(n, ate)
				dormir(0.05 + math.random() * 0.1)
				local l = {}
				for k, x in nuvem do if x.ate < agora then nuvem[k] = nil elseif x.sk < ate then table.insert(l, { key = k, value = x.v, sk = x.sk }) end end
				table.sort(l, function(a, b) return a.sk < b.sk end)
				while #l > n do table.remove(l) end
				conta(math.max(1, #l)); return l
			end,
			apagar = function(k) dormir(0.05); conta(1); nuvem[k] = nil end,
		}
	end
	for i = 1, op.servidores do local k = "s" .. i; S[k] = { k = k, fila = {}, aqui = {}, b = Busca.nova(k, porta()), comeca = nil } end
	local function entra(s, g) table.insert(s.fila, g) end
	local id = 0
	local function passo(s)
		local q, na, nb
		while true do
			local gr = {}
			for i, g in s.fila do gr[i] = g.n end
			local lado
			lado, na, nb = Fila.montar(gr, op.size, op.size)
			q = Fila.marcar(if na > 0 and nb > 0 then na + nb else 0, op.size, s.comeca, agora); s.comeca = q
			if not q or agora < q or (na + nb < op.size * 2 and s.b.vindo > 0 and agora < q + 8) then break end
			s.comeca = nil
			for i = #s.fila, 1, -1 do if lado[i] then local g = table.remove(s.fila, i); g.saiu = true; s.aqui[g.id] = nil; for _ = 1, g.n do table.insert(esperas, agora - g.t) end; if not g.viajou then local_ += g.n end end end
		end
		if s.b.ocupado then return end
		if #s.fila == 0 then if s.b.hora then coroutine.wrap(Busca.sair)(s.b) end; return end
		if agora < s.b.prox then return end
		local g = s.fila[1]
		coroutine.wrap(Busca.cuidar)(s.b, {
			agora = agora, hoje = agora, a = op.size - na, b = op.size - nb, aceita = q == nil or q - agora > 8,
			viaja = if #s.fila == 1 and agora >= g.viajaEm then { id = g.id, n = g.n } else nil,
			cheguei = function(x) return s.aqui[tonumber(x)] ~= nil end,
			quer = function() return not g.saiu end,
			levar = function(la)
				viagens += 1; g.saiu = true; table.remove(s.fila, table.find(s.fila, g)); s.aqui[g.id] = nil
				agendar(VIAGEM, function() g.saiu = false; g.viajou = true; g.viajaEm = agora + op.paciencia; local d = S[la]; d.aqui[g.id] = true; entra(d, g) end)
				return true
			end,
		})
	end
	local resto = 0
	for tique = 1, op.dura * 20 do
		agora = tique / 20
		local l = espera[tique]; espera[tique] = nil
		if l then for _, f in l do f() end end
		if tique % 1200 == 0 then pior = math.max(pior, minuto); minuto = 0 end
		if agora < op.dura - 60 then
			resto += op.ritmo / 20
			while resto >= 1 do
				resto -= 1; id += 1
				local s = S["s" .. math.random(op.servidores)]
				local n = if math.random() < 0.25 then math.random(1, op.size) else 1
				s.aqui[id] = true
				entra(s, { id = id, n = n, t = agora, viajaEm = agora + op.paciencia })
			end
		end
		if tique % 5 == 0 then for _, s in S do passo(s) end end
	end
	local presos = 0
	for _, s in S do for _, g in s.fila do presos += g.n end end
	table.sort(esperas)
	local function p(x) return esperas[math.max(1, math.floor(#esperas * x))] or 0 end
	return { n = #esperas, meio = p(0.5), p90 = p(0.9), max = p(1), presos = presos, porMinuto = math.max(pior, minuto), viagens = viagens, dobradas = dobradas, daqui = local_ / math.max(1, #esperas) }
end
return function(ok)
	math.randomseed(7)
	local function conta(nome, op, meio, p90)
		local r = simular(op)
		print(string.format("   %s: %d jogadores, metade em %.1f s, 90%% em %.1f s, o pior %.1f s; %d%% sem trocar de servidor; %d pedidos por minuto à nuvem; %d esperando no fim", nome, r.n, r.meio, r.p90, r.max, r.daqui * 100, r.porMinuto, r.presos))
		ok(r.n > 0 and r.meio <= meio and r.p90 <= p90 and r.presos <= op.size * 2 and r.dobradas == 0 and r.porMinuto < 25000, nome)
	end
	-- cada pessoa procura partida mais ou menos a cada 5 minutos, dividida entre os 3 modos
	conta("5 mil jogadores, 1v1, servidores de 100", { servidores = 50, size = 1, ritmo = 5000 / 300 / 3, paciencia = 6, dura = 240 }, 6, 20)
	conta("5 mil jogadores, 3v3, servidores de 100", { servidores = 50, size = 3, ritmo = 5000 / 300 / 3, paciencia = 6, dura = 240 }, 30, 45)
	conta("20 mil jogadores, 1v1, servidores de 100", { servidores = 200, size = 1, ritmo = 20000 / 300 / 3, paciencia = 6, dura = 180 }, 6, 20)
	conta("400 servidores com pouca gente, 1v1", { servidores = 400, size = 1, ritmo = 20, paciencia = 1, dura = 180 }, 15, 20)
	conta("400 servidores com pouca gente, 2v2", { servidores = 400, size = 2, ritmo = 20, paciencia = 1, dura = 180 }, 30, 45)
	conta("nuvem falhando 1 em cada 5 vezes", { servidores = 60, size = 1, ritmo = 6, paciencia = 2, dura = 180, falha = 0.2 }, 15, 40)
	conta("quase ninguém online", { servidores = 3, size = 1, ritmo = 0.1, paciencia = 1, dura = 600 }, 25, 60)
end
