--!strict
-- Fila entre servidores. Cada servidor com gente esperando põe um anúncio com as vagas que tem, por ordem de chegada.
-- Quem está sozinho procura um anúncio mais antigo que o seu, reserva a vaga e viaja para lá. Vários servidores fazem isso
-- ao mesmo tempo, sem fila única: a nuvem garante que a mesma vaga nunca é dada a dois.
-- Não fala direto com o Roblox: recebe a nuvem pronta, para os testes simularem centenas de servidores.
local Fila = require("./Fila")
local B = {}
export type Nuvem = {
	-- muda um anúncio de uma vez só; f devolve o novo e a posição na fila, ou nil para desistir. Devolve o que ficou, ou nil
	mudar: (chave: string, f: (Fila.Anuncio?) -> (Fila.Anuncio?, number?), dura: number) -> Fila.Anuncio?,
	-- os n primeiros anúncios antes de "ate"; nil se a nuvem não respondeu
	ler: (n: number, ate: number) -> { { key: string, value: Fila.Anuncio } }?,
	apagar: (chave: string) -> (),
}
export type Busca = { eu: string, nuvem: Nuvem, hora: number?, vindo: number, prox: number, ocupado: boolean, falhas: number }
export type Agora = {
	agora: number, hoje: number, -- relógio do servidor e hora do mundo, em segundos
	a: number, b: number, -- vagas de cada time aqui
	aceita: boolean, -- dá tempo e há lugar para receber gente
	viaja: { id: number, n: number }?, -- grupo sozinho que já pode mudar de servidor
	cheguei: (id: string) -> boolean, -- quem reservou já está aqui?
	quer: () -> boolean, -- o grupo ainda está esperando?
	levar: (servidor: string) -> boolean,
}
local DURA = 10
function B.nova(eu: string, nuvem: Nuvem): Busca return { eu = eu, nuvem = nuvem, hora = nil, vindo = 0, prox = 0, ocupado = false, falhas = 0 } end
local function posicao(v: Fila.Anuncio): number local a, b = Fila.livres(v); return if a + b > 0 then v.h else v.h + 1e9 end -- sem vaga: vai para o fim e não atrapalha a leitura

-- uma rodada: atualiza o anúncio e, se der, viaja. Pode demorar (fala com a nuvem): rodar numa tarefa
function B.cuidar(b: Busca, e: Agora)
	b.ocupado = true
	local hora = b.hora or e.hoje + math.random()
	b.hora = hora
	local v = b.nuvem.mudar(b.eu, function(velho)
		local n: Fila.Anuncio = { h = hora, a = if e.aceita then e.a else 0, b = if e.aceita then e.b else 0, r = Fila.reservas(velho, e.hoje, e.cheguei) }
		return n, posicao(n)
	end, DURA)
	if not v then -- a nuvem recusou: espera cada vez mais
		b.falhas = math.min(b.falhas + 1, 4)
		b.prox = e.agora + 1.5 * 2 ^ b.falhas; b.ocupado = false
		return
	end
	b.falhas = 0
	b.vindo = 0
	for _, x in v.r do b.vindo += x.n end
	b.prox = e.agora + 1.4 + math.random() * 0.4
	local g = e.viaja
	if g and b.vindo == 0 and e.quer() then
		local id = tostring(g.id)
		local l = b.nuvem.ler(12, if e.aceita then hora else e.hoje + 1e6)
		local boas = if l then Fila.escolher(l, b.eu, g.n) else {}
		if #boas > 0 then
			-- tira o próprio anúncio antes: se alguém reservou lugar aqui neste instante, fica e espera
			local saiu = b.nuvem.mudar(b.eu, function(velho)
				if velho and next(Fila.reservas(velho, e.hoje, e.cheguei)) then return nil, nil end
				local n: Fila.Anuncio = { h = hora, a = 0, b = 0, r = {} }
				return n, posicao(n)
			end, DURA)
			if saiu then
				for i = 1, math.min(#boas, 4) do
					if not e.quer() then break end
					local la = boas[i]
					local ok = b.nuvem.mudar(la, function(velho)
						local n = if velho then Fila.ocupar(velho, id, g.n, e.hoje) else nil
						return n, if n then posicao(n) else nil
					end, DURA)
					if ok then
						if e.quer() and e.levar(la) then b.hora = nil; break end
						b.nuvem.mudar(la, function(velho) -- desistiu no meio: devolve a vaga
							if not velho or not velho.r[id] then return nil, nil end
							local n = table.clone(velho); n.r = table.clone(velho.r); n.r[id] = nil
							return n, posicao(n)
						end, DURA)
						break
					end
				end
				if b.hora then b.prox = e.agora end -- não deu: volta a anunciar já
			end
		end
	end
	b.ocupado = false
end
function B.sair(b: Busca)
	if b.hora then b.hora = nil; b.vindo = 0; b.nuvem.apagar(b.eu) end
end
return B
