--!strict
-- Regras da fila. Quem está em party entra junto e fica no mesmo time. Com gente dos dois lados já há partida;
-- nas duplas e trios espera 15 s por mais gente e completa com bots.
local F = {}
F.PARTY = 6 -- máximo de jogadores numa party
-- a party cabe num time desse tamanho? 2 pessoas: 2v2 e 3v3; 3 pessoas: só 3v3; de 4 a 6: só partida privada
function F.cabe(party: number, size: number): boolean return party <= size end
-- comeca: hora marcada para começar (nil = ainda não). Devolve a hora nova
function F.marcar(n: number, size: number, comeca: number?, agora: number): number?
	if n < 2 then return nil end
	local c = comeca or agora + 15
	return if n >= size * 2 then agora else c -- completou: começa na hora
end
-- grupos: tamanho de cada party (1 = sozinho), por ordem de chegada. Escolhe quem joga e de que lado: enche ao máximo os
-- dois times (va e vb são as vagas de cada um), equilibra e dá preferência a quem chegou antes.
-- Devolve o time de cada grupo (nil = fica esperando) e quantos ficaram de cada lado
function F.montar(grupos: { number }, va: number, vb: number): ({ [number]: number }, number, number)
	local n = math.min(#grupos, 9)
	local melhor, nota, ma, mb = {} :: { [number]: number }, -1, 0, 0
	local atual: { [number]: number } = {}
	local function tenta(i: number, a: number, b: number, atraso: number)
		if i > n then
			local s = (if a > 0 and b > 0 then 1e6 else 0) + (a + b) * 1e4 - math.abs(a - b) * 1e3 - atraso
			if s > nota then nota = s; melhor = table.clone(atual); ma = a; mb = b end
			return
		end
		local g = grupos[i]
		local primeiro = if a <= b then 0 else 1 -- alterna os lados por ordem de chegada
		for k = 0, 1 do
			local t = (primeiro + k) % 2
			if (if t == 0 then a + g <= va else b + g <= vb) then
				atual[i] = t
				tenta(i + 1, a + (if t == 0 then g else 0), b + (if t == 1 then g else 0), atraso)
				atual[i] = nil :: any
			end
		end
		tenta(i + 1, a, b, atraso + (n - i + 1))
	end
	tenta(1, 0, 0, 0)
	return melhor, ma, mb
end
-- ---------- anúncios entre servidores (quem usa é Busca) ----------
-- h: desde quando esse servidor espera. a e b: vagas de cada time. r: quem reservou lugar e está viajando para lá
export type Reserva = { l: number, n: number, t: number }
export type Anuncio = { h: number, a: number, b: number, r: { [string]: Reserva } }
local VIAGEM = 20 -- segundos que a vaga fica guardada para quem está viajando
function F.livres(v: Anuncio): (number, number)
	local a, b = v.a, v.b
	for _, x in v.r do if x.l == 0 then a -= x.n else b -= x.n end end
	return math.max(0, a), math.max(0, b)
end
-- as reservas que ainda valem: quem já chegou ou demorou demais sai da lista
function F.reservas(v: Anuncio?, hoje: number, cheguei: (string) -> boolean): { [string]: Reserva }
	local r = {}
	if v then for id, x in v.r do if hoje - x.t < VIAGEM and not cheguei(id) then r[id] = x end end end
	return r
end
-- reserva n lugares juntos, no time com mais vagas. nil = não cabe
function F.ocupar(v: Anuncio, id: string, n: number, hoje: number): Anuncio?
	local a, b = F.livres(v)
	if math.max(a, b) < n then return nil end
	local r = table.clone(v.r)
	r[id] = { l = if a > b then 0 else 1, n = n, t = hoje }
	return { h = v.h, a = v.a, b = v.b, r = r }
end
-- servidores onde o grupo cabe, na ordem em que vale tentar: primeiro os que estão mais perto de completar.
-- Entre iguais é sorteado, para não irem todos na mesma vaga
function F.escolher(lista: { { key: string, value: Anuncio } }, eu: string, n: number): { string }
	local l: { { k: string, f: number } } = {}
	for _, x in lista do
		local v = x.value
		if x.key ~= eu and type(v) == "table" and type(v.r) == "table" then
			local a, b = F.livres(v)
			if math.max(a, b) >= n then table.insert(l, { k = x.key, f = a + b + math.random() * 0.9 }) end
		end
	end
	table.sort(l, function(x: { k: string, f: number }, y: { k: string, f: number }): boolean return x.f < y.f end)
	local s = {}
	for i, x in l do s[i] = x.k end
	return s
end
return F
