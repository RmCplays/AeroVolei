--!strict
-- Regras de tempo da fila: com 2 pessoas já há partida; nas duplas e trios espera 15 s por mais gente e completa com bots.
local F = {}
-- comeca: hora marcada para começar (nil = ainda não). Devolve a hora nova
function F.marcar(n: number, size: number, comeca: number?, agora: number): number?
	if n < 2 then return nil end
	local c = comeca or agora + 15
	return if n >= size * 2 then math.min(c, agora + 3) else c
end
-- divide quem está na fila em dois times equilibrados, por ordem de chegada
function F.times(n: number): { number }
	local t = {}
	for i = 1, n do t[i] = (i - 1) % 2 end
	return t
end
-- anúncio da fila entre servidores. velho: o que está escrito; devolve o que escrever e para qual servidor ir
export type Anuncio = { j: string, t: number, v: number }
function F.anuncio(velho: Anuncio?, eu: string, meus: number, vagas: number, agora: number): (Anuncio?, string?)
	if velho and velho.j ~= eu and agora - velho.t < 12 then
		if velho.v >= meus then return { j = velho.j, t = velho.t, v = velho.v - meus }, velho.j end
		return nil, nil
	end
	return { j = eu, t = agora, v = vagas }, nil
end
return F
