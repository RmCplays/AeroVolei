--!strict
-- Tudo que sai deste servidor: dados guardados, recados entre servidores e troca de servidor.
-- Nada aqui derruba o jogo: se o Roblox recusar, a função devolve nil e o jogo segue neste servidor.
local DataStoreService = game:GetService("DataStoreService")
local MemoryStoreService = game:GetService("MemoryStoreService")
local TeleportService = game:GetService("TeleportService")
local EncodingService = game:GetService("EncodingService")
local HttpService = game:GetService("HttpService")
local Regras = require(game:GetService("ReplicatedStorage").Comum.Regras)
local Fila = require(game:GetService("ReplicatedStorage").Comum.Fila)
local N = {}

local function tentar<T>(vezes: number, f: () -> T): (boolean, T?)
	for i = 1, vezes do
		local ok, r = pcall(f)
		if ok then return true, r end
		if i == vezes then warn("[Nuvem]", r) else task.wait(i) end
	end
	return false, nil
end
local function loja(nome: string): DataStore?
	local ok, r = pcall(function() return DataStoreService:GetDataStore(nome) end)
	return if ok then r else nil
end
local pontos: any, prefs: any, replays: any = loja("pontos_v1"), loja("prefs_v1"), loja("replays_v1")
local function mapa(nome: string): MemoryStoreHashMap?
	local ok, r = pcall(function() return MemoryStoreService:GetHashMap(nome .. "_" .. Regras.PROTOCOLO) end)
	return if ok then r else nil
end
local filas: any, salas: any, voltas: any, parties: any = mapa("filas"), mapa("salas"), mapa("voltas"), mapa("parties")
N.publico = game.JobId ~= "" and game.PrivateServerId == "" -- servidor comum: entra na fila entre servidores

-- ---------- pontos da fila ----------
export type Pontos = { mmr: number, w: number, l: number }
local function limpar(v: any): Pontos
	local function n(x: any, d: number): number return if type(x) == "number" and x == x then math.clamp(math.floor(x), 0, 1e6) else d end
	if type(v) ~= "table" then v = {} end
	return { mmr = n(v.mmr, Regras.INICIO), w = n(v.w, 0), l = n(v.l, 0) }
end
function N.lerPontos(id: number): Pontos?
	if not pontos then return nil end
	local ok, v = tentar(3, function() return (pontos:GetAsync("u_" .. id)) end)
	return if ok then limpar(v) else nil
end
-- soma direto no que está guardado: dois servidores nunca apagam o resultado um do outro
function N.resultado(id: number, venceu: boolean): (Pontos?, number)
	local antes = 0
	if not pontos then return nil, 0 end
	local ok, v = tentar(4, function()
		return (pontos:UpdateAsync("u_" .. id, function(velho)
			local p = limpar(velho)
			antes = p.mmr
			p.mmr = math.max(0, p.mmr + (if venceu then Regras.GANHA else Regras.PERDE))
			if venceu then p.w += 1 else p.l += 1 end
			return p, { id }
		end))
	end)
	if not ok then return nil, 0 end
	local p = limpar(v)
	return p, p.mmr - antes
end

-- ---------- preferências (controles, avião, vídeo): o cliente manda, só ele lê ----------
function N.lerPrefs(id: number): (boolean, any)
	if not prefs then return false, nil end
	return tentar(3, function() return (prefs:GetAsync("u_" .. id)) end)
end
function N.guardarPrefs(id: number, v: any)
	if prefs then tentar(3, function() prefs:SetAsync("u_" .. id, v, { id }); return true end) end
end

-- ---------- replays por código ----------
local LETRAS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
function N.codigo(n: number): string
	local t = table.create(n)
	local r = Random.new()
	for i = 1, n do local k = r:NextInteger(1, #LETRAS); t[i] = string.sub(LETRAS, k, k) end
	return table.concat(t)
end
-- so: só quem guardou pode abrir
function N.guardarReplay(r: any, dono: number, so: boolean): string?
	if not replays then return nil end
	local z = EncodingService:Base64Encode(EncodingService:CompressBuffer(r.quadros, Enum.CompressionAlgorithm.Zstd, 9))
	local v = { mapa = r.mapa, pilotos = r.pilotos, n = r.n, eventos = r.eventos, q = buffer.tostring(z), data = os.time(), dono = dono, so = so }
	if #HttpService:JSONEncode(v) > 4_000_000 then return nil end
	local cod = N.codigo(7)
	local ok = tentar(3, function() replays:SetAsync(cod, v, { dono }); return true end)
	return if ok then cod else nil
end
-- devolve o replay, quem guardou e se é só dessa pessoa
function N.lerReplay(cod: string): (any, number?, boolean)
	if not replays or not string.match(cod, "^[A-Z2-9]+$") or #cod ~= 7 then return nil, nil, false end
	local ok, v: any = tentar(2, function() return (replays:GetAsync(cod)) end)
	if not ok or type(v) ~= "table" then return nil, nil, false end
	local certo, q = pcall(function() return EncodingService:DecompressBuffer(EncodingService:Base64Decode(buffer.fromstring(v.q)), Enum.CompressionAlgorithm.Zstd) end)
	if not certo then return nil, nil, false end
	return { mapa = v.mapa, pilotos = v.pilotos, n = v.n, eventos = v.eventos, quadros = q }, v.dono, v.so == true
end

-- ---------- fila entre servidores ----------
-- devolve para qual servidor os jogadores que esperam aqui devem ir, se já houver outro juntando gente
function N.anunciarFila(size: number, meus: { number }, a: number, b: number): string?
	if not N.publico or not filas then return nil end
	local vai: string? = nil
	pcall(function()
		filas:UpdateAsync("fila-" .. size, function(velho: any)
			local novo, para = Fila.anuncio(velho, game.JobId, meus, a, b, os.time())
			vai = para
			return novo
		end, 45)
	end)
	return vai
end
function N.retirarFila(size: number)
	if not N.publico or not filas then return end
	pcall(function()
		filas:UpdateAsync("fila-" .. size, function(velho: any)
			return if velho and velho.j == game.JobId then { j = game.JobId, t = 0, a = 0, b = 0 } else nil
		end, 45)
	end)
end

-- ---------- salas por código e volta à partida ----------
function N.anunciarSala(cod: string) if salas and game.JobId ~= "" then pcall(function() salas:SetAsync(cod, game.JobId, 7200) end) end end
function N.retirarSala(cod: string) if salas then pcall(function() salas:RemoveAsync(cod) end) end end
function N.acharSala(cod: string): string?
	if not salas then return nil end
	local ok, v = pcall(function() return salas:GetAsync(cod) end)
	return if ok and type(v) == "string" then v else nil
end
-- a party muda de servidor junta: o próximo servidor lê daqui quem faz parte
function N.guardarParty(cod: string, v: any) if parties and game.JobId ~= "" then pcall(function() parties:SetAsync(cod, v, 7200) end) end end
function N.apagarParty(cod: string) if parties then pcall(function() parties:RemoveAsync(cod) end) end end
function N.lerParty(cod: string): any
	if not parties then return nil end
	local ok, v = pcall(function() return parties:GetAsync(cod) end)
	return if ok then v else nil
end
export type Volta = { j: string, p: number, size: number, ate: number }
function N.guardarVolta(id: number, v: Volta) if voltas then pcall(function() voltas:SetAsync("u_" .. id, v, 400) end) end end
function N.apagarVolta(id: number) if voltas then pcall(function() voltas:RemoveAsync("u_" .. id) end) end end
function N.lerVolta(id: number): Volta?
	if not voltas then return nil end
	local ok, v = pcall(function() return voltas:GetAsync("u_" .. id) end)
	return if ok and type(v) == "table" and type(v.j) == "string" and type(v.ate) == "number" then v else nil
end

-- leva jogadores para outro servidor do jogo
function N.levar(jogadores: { Player }, servidor: string, dados: any): boolean
	if servidor == game.JobId or servidor == "" or #jogadores == 0 then return false end
	local o = Instance.new("TeleportOptions")
	o.ServerInstanceId = servidor
	o:SetTeleportData(dados)
	return (pcall(function() TeleportService:TeleportAsync(game.PlaceId, jogadores, o) end))
end
return N
