--!strict
-- Entrega os modelos (avião, pinturas, mapas) em pedaços, só quando o cliente pede.
local ServerStorage = game:GetService("ServerStorage")
local EncodingService = game:GetService("EncodingService")
local P = {}
local PEDACO = 120_000
local cache: { [string]: buffer } = {}
local function inteiro(nome: string): buffer?
	if cache[nome] then return cache[nome] end
	local pasta = ServerStorage.Dados:FindFirstChild(nome)
	if not pasta or not pasta:IsA("Folder") then return nil end
	local t = {}
	for i = 1, #pasta:GetChildren() do t[i] = (require :: any)(pasta:FindFirstChild("p" .. i)) end
	cache[nome] = EncodingService:Base64Decode(buffer.fromstring(table.concat(t)))
	return cache[nome]
end
function P.parte(nome: any, i: any): (buffer?, number?)
	if type(nome) ~= "string" or #nome > 40 or type(i) ~= "number" or i % 1 ~= 0 or i < 1 then return nil, nil end
	local b = inteiro(nome)
	if not b then return nil, nil end
	local n = math.ceil(buffer.len(b) / PEDACO)
	if i > n then return nil, nil end
	local de = (i - 1) * PEDACO
	local tam = math.min(PEDACO, buffer.len(b) - de)
	local out = buffer.create(tam)
	buffer.copy(out, 0, b, de, tam)
	return out, n
end
return P
