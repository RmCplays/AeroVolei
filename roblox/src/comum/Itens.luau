--!strict
-- Regras da loja: que chave cada item tem, quanto custa e o que cada jogador pode usar.
-- Os itens de graça não têm preço e são de todos. Uma cor comprada vale para corpo, pontas e anel.
local Catalogo = require("./Catalogo")
local I = {}
export type Item = Catalogo.Item
I.LISTAS = { paint = Catalogo.cores, tips = Catalogo.cores, ring = Catalogo.cores, turbo = Catalogo.turbos, cockpit = Catalogo.pilotos, decal = Catalogo.adesivos, plane = Catalogo.avioes } :: { [string]: { Item } }
local TIPO = { paint = "cor", tips = "cor", ring = "cor", turbo = "turbo", cockpit = "piloto", decal = "adesivo", plane = "aviao" } :: { [string]: string }
I.NOMES = { cor = "Cor", turbo = "Turbo", piloto = "Piloto", adesivo = "Adesivo", aviao = "Avião" } :: { [string]: string }
function I.de(k: string, v: number): Item return I.LISTAS[k][v + 1] or I.LISTAS[k][1] end
function I.chave(k: string, v: number): string return `{TIPO[k]}-{v}` end
function I.preco(k: string, v: number): number? return I.de(k, v).p end
-- tudo que está à venda: chave -> { nome, preço, aba onde aparece, número }
export type Venda = { nome: string, preco: number, aba: string, v: number }
I.vendas = {} :: { [string]: Venda }
for _, k in { "paint", "turbo", "cockpit", "decal", "plane" } do
	for i, x in I.LISTAS[k] do
		if x.p then I.vendas[I.chave(k, i - 1)] = { nome = `{I.NOMES[TIPO[k]]}: {x.n}`, preco = x.p :: number, aba = k, v = i - 1 } end
	end
end
-- troca pelo padrão tudo que a pessoa não tem
function I.soMeus(s: any, padrao: any, tem: (string) -> boolean): any
	local o = table.clone(s)
	for k in TIPO do if I.preco(k, o[k]) and not tem(I.chave(k, o[k])) then o[k] = padrao[k] end end
	return o
end
-- ordem de exibição: primeiro os de graça, depois do mais barato ao mais caro
local ordens: { [any]: { number } } = {}
function I.ordem(k: string): { number }
	local l = I.LISTAS[k]
	if not ordens[l] then
		local o: { number } = {}
		for i = 0, #l - 1 do table.insert(o, i) end
		table.sort(o, function(a: number, b: number) local x, y = l[a + 1].p or 0, l[b + 1].p or 0; return if x == y then a < b else x < y end)
		ordens[l] = o
	end
	return ordens[l]
end
-- zona de contato do avião: raios para o lado, para cima e para a frente. O clássico é uma bola (nil)
function I.eixos(plane: number): { number }? return I.de("plane", plane).eixos end
return I
