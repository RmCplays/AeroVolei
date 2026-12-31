--!strict
-- Party: até 6 amigos que procuram partida juntos, jogam no mesmo time e trocam de servidor juntos.
-- O código da party é o convite: quem tem o código entra. Cada party vive num servidor só; ao mudar de servidor,
-- o próximo a remonta com o que ficou anotado na nuvem.
local MessagingService = game:GetService("MessagingService")
local Comum = game:GetService("ReplicatedStorage").Comum
local Fila = require(Comum.Fila)
local Nuvem = require(script.Parent.Nuvem)
local P = {}
export type Party = {
	cod: string, lider: number, gente: { number }, nomes: { [number]: string },
	fora: { [number]: number }, -- caiu ou está chegando: até quando a vaga fica guardada
	viaja: number?, -- todos estão indo para outro servidor: até lá a liderança não muda
	espera: { size: number, ate: number }?, -- fila que recomeça quando todos chegarem
}
local parties: { [string]: Party } = {}
P.todas = parties
local RESERVA = 180
-- o que o servidor principal empresta: achar pessoa, avisar, tirar da fila
P.porId = function(_id: number): any return nil end
P.avisar = function(_s: any, _tipo: string, _x: any?) end
P.largarFila = function(_p: Party) end
P.comecarFila = function(_p: Party, _size: number) end

function P.de(id: number): Party?
	for _, p in parties do if table.find(p.gente, id) then return p end end
	return nil
end
-- quem está mesmo aqui agora
function P.presentes(p: Party): { any }
	local l = {}
	for _, id in p.gente do if not p.fora[id] then local s = P.porId(id); if s then table.insert(l, s) end end end
	return l
end
function P.mostrar(p: Party)
	local l = {}
	for i, id in p.gente do l[i] = { id = id, nome = p.nomes[id] or "Piloto", fora = p.fora[id] ~= nil } end
	for _, s in P.presentes(p) do P.avisar(s, "party", { cod = p.cod, lider = p.lider, gente = l }) end
end
local function anotar(p: Party) task.spawn(Nuvem.guardarParty, p.cod, { j = game.JobId, l = p.lider, g = table.clone(p.gente) }) end
function P.renovar() for _, p in parties do anotar(p) end end
local function mudou(p: Party) P.mostrar(p); anotar(p) end
function P.nova(s: any): Party
	local p = P.de(s.id)
	if p then return p end
	local cod = Nuvem.codigo(6)
	while parties[cod] do cod = Nuvem.codigo(6) end
	local n: Party = { cod = cod, lider = s.id, gente = { s.id }, nomes = { [s.id] = s.nome }, fora = {}, espera = nil, viaja = nil }
	parties[cod] = n
	mudou(n)
	return n
end
local function tirar(p: Party, id: number)
	local i = table.find(p.gente, id)
	if not i then return end
	table.remove(p.gente, i); p.fora[id] = nil :: any; p.nomes[id] = nil :: any
	if #p.gente == 0 then parties[p.cod] = nil; task.spawn(Nuvem.apagarParty, p.cod); return end
	if p.lider == id then
		local l = P.presentes(p)
		p.lider = if l[1] then l[1].id else p.gente[1]
	end
	mudou(p)
end
function P.sair(s: any, motivo: string?)
	local p = P.de(s.id)
	if not p then return end
	P.largarFila(p)
	local nome = s.nome
	tirar(p, s.id)
	P.avisar(s, "party", nil)
	if motivo then P.avisar(s, "aviso", motivo) end
	for _, x in P.presentes(p) do P.avisar(x, "aviso", nome .. " saiu da party") end
end
-- entra numa party deste servidor. Devolve o motivo, se não der
function P.entrar(s: any, cod: string): string?
	local p = parties[cod]
	if not p then return "Party não encontrada." end
	if table.find(p.gente, s.id) then p.fora[s.id] = nil :: any; p.nomes[s.id] = s.nome; P.mostrar(p); return nil end
	if #p.gente >= Fila.PARTY then return "A party está cheia: o máximo são 6 jogadores." end
	P.sair(s)
	P.largarFila(p)
	for _, x in P.presentes(p) do P.avisar(x, "aviso", s.nome .. " entrou na party") end
	table.insert(p.gente, s.id); p.nomes[s.id] = s.nome
	mudou(p)
	return nil
end
function P.expulsar(s: any, id: any)
	local p = P.de(s.id)
	if not p or p.lider ~= s.id or id == s.id or not table.find(p.gente, id) then return end
	local x = if p.fora[id] then nil else P.porId(id)
	if x then P.sair(x, "Você foi tirado da party") else tirar(p, id) end
end
function P.promover(s: any, id: any)
	local p = P.de(s.id)
	if not p or p.lider ~= s.id or p.fora[id] or not table.find(p.gente, id) then return end
	p.lider = id
	mudou(p)
end
-- chegou de outro servidor junto com a party, ou voltou depois de cair
function P.chegou(s: any, cod: string?, fila: number?)
	local p = if cod then parties[cod] else P.de(s.id)
	if not p and cod then
		local d = Nuvem.lerParty(cod)
		if not s.player.Parent then return end
		p = parties[cod] -- outro pode ter remontado enquanto a nuvem respondia
		if not p and type(d) == "table" and type(d.g) == "table" and table.find(d.g, s.id) then
			local n: Party = { cod = cod, lider = if type(d.l) == "number" then d.l else s.id, gente = {}, nomes = {}, fora = {}, espera = nil, viaja = nil }
			for _, id in d.g do if type(id) == "number" and #n.gente < Fila.PARTY then table.insert(n.gente, id); n.fora[id] = os.clock() + 45 end end
			parties[cod] = n; p = n
		end
	end
	if not p then return end
	if not table.find(p.gente, s.id) then
		if cod then local e = P.entrar(s, cod); if e then P.avisar(s, "aviso", e) end end
		return
	end
	p.fora[s.id] = nil :: any; p.nomes[s.id] = s.nome
	if fila and not p.espera and s.id == p.lider then p.espera = { size = fila, ate = os.clock() + 20 } end
	mudou(p)
end
-- saiu do servidor: a vaga fica guardada um tempo, para quem caiu poder voltar
function P.caiu(s: any)
	local p = P.de(s.id)
	if not p then return end
	P.largarFila(p)
	p.fora[s.id] = os.clock() + RESERVA
	local l = P.presentes(p)
	if #l == 0 then parties[p.cod] = nil; return end -- foram todos: se mudaram de servidor, a nuvem sabe
	if p.viaja and os.clock() < p.viaja then return end
	if p.lider == s.id then p.lider = l[1].id end
	mudou(p)
end
-- uma vez por segundo: vagas vencidas e fila que esperava a turma chegar
function P.passo()
	local agora = os.clock()
	for _, p in table.clone(parties) do
		for id, ate in table.clone(p.fora) do if agora > ate then tirar(p, id) end end
		if p.viaja and agora > p.viaja then -- alguém ficou para trás
			p.viaja = nil
			local l = P.presentes(p)
			if parties[p.cod] and l[1] then if p.fora[p.lider] then p.lider = l[1].id end; mudou(p) end
		end
		local e = p.espera
		if e and parties[p.cod] and (next(p.fora) == nil or agora > e.ate) then
			p.espera = nil
			for id in table.clone(p.fora) do tirar(p, id) end
			P.comecarFila(p, e.size)
		end
	end
end

-- ---------- convites ----------
local function entregar(alvo: number, de: string, cod: string): boolean
	local s = P.porId(alvo)
	if not s then return false end
	P.avisar(s, "convite", { nome = de, cod = cod })
	return true
end
function P.convidar(s: any, alvo: any): string?
	if type(alvo) ~= "number" or alvo % 1 ~= 0 or alvo == s.id then return nil end
	local p = P.nova(s)
	if #p.gente >= Fila.PARTY then return "A party está cheia: o máximo são 6 jogadores." end
	if table.find(p.gente, alvo) then return "Essa pessoa já está na party." end
	if not entregar(alvo, s.nome, p.cod) then
		-- está em outro servidor: só vale para amigos. O recado vai para todos, e só o servidor da pessoa entrega
		local ok, amigo = pcall(function() return s.player:IsFriendsWithAsync(alvo) end)
		if not ok or not amigo then return "Essa pessoa não está mais neste servidor." end
		if not pcall(function() MessagingService:PublishAsync("convites", { p = alvo, n = s.nome, c = p.cod }) end) then return "O Roblox não entregou o convite. Tente de novo." end
	end
	return nil
end
function P.ouvir()
	task.spawn(function()
		for i = 1, 5 do
			if pcall(function()
				MessagingService:SubscribeAsync("convites", function(m)
					local d: any = m.Data
					if type(d) == "table" and type(d.p) == "number" and type(d.n) == "string" and type(d.c) == "string" then entregar(d.p, d.n, d.c) end
				end)
			end) then break end
			task.wait(i * 5)
		end
	end)
end
return P
