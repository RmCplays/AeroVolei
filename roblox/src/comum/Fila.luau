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
	return if n >= size * 2 then math.min(c, agora + 3) else c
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
-- anúncio da fila entre servidores. a e b: vagas de cada time. velho: o que está escrito; devolve o que escrever e para qual servidor ir
export type Anuncio = { j: string, t: number, a: number, b: number }
function F.anuncio(velho: Anuncio?, eu: string, meus: { number }, a: number, b: number, agora: number): (Anuncio?, string?)
	if velho and velho.j ~= eu and agora - velho.t < 12 then
		-- só vai se todos daqui couberem lá
		local quem, na, nb = F.montar(meus, velho.a, velho.b)
		for i = 1, #meus do if not quem[i] then return nil, nil end end
		return { j = velho.j, t = velho.t, a = velho.a - na, b = velho.b - nb }, velho.j
	end
	return { j = eu, t = agora, a = a, b = b }, nil
end
return F
