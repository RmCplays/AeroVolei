--!strict
-- Compras com Robux. O item só é entregue depois de gravado na conta de quem comprou; se a gravação falhar,
-- o Roblox avisa de novo mais tarde e a entrega é refeita sem cobrar outra vez.
local DataStoreService = game:GetService("DataStoreService")
local MarketplaceService = game:GetService("MarketplaceService")
local Comum = game:GetService("ReplicatedStorage").Comum
local Itens = require(Comum.Itens)
local Produtos = require(Comum.Produtos) :: { [string]: number }
local V = {}
export type Meus = { [string]: boolean }
local loja: any = nil
do local ok, r = pcall(function() return DataStoreService:GetDataStore("itens_v1") end); if ok then loja = r end end
local chaveDe: { [number]: string } = {}
for chave, id in Produtos do chaveDe[id] = chave end

local function limpar(v: any): { i: { [string]: boolean }, r: { string } }
	local o = { i = {} :: { [string]: boolean }, r = {} :: { string } }
	if type(v) ~= "table" then return o end
	if type(v.i) == "table" then for k in v.i do if type(k) == "string" then o.i[k] = true end end end
	if type(v.r) == "table" then for _, k in v.r do if type(k) == "string" then table.insert(o.r, k) end end end
	return o
end
-- nil = não deu para ler agora
function V.ler(id: number): Meus?
	if not loja then return nil end
	for i = 1, 4 do
		local ok, v = pcall(function() return (loja:GetAsync("u_" .. id)) end)
		if ok then return limpar(v).i end
		if i == 4 then warn("[Vendas]", v) else task.wait(i * 1.5) end
	end
	return nil
end
-- abre a janela de compra do Roblox. Devolve o motivo, se não der
function V.pedir(player: Player, chave: string, meus: Meus?): string?
	if not Itens.vendas[chave] then return "Esse item não existe." end
	if not meus then return "Não consegui ler os seus itens agora. Tente de novo em instantes." end
	if meus[chave] then return "Você já tem esse item." end
	local id = Produtos[chave]
	if not id then return "Esse item ainda não está à venda." end
	local ok = pcall(function() MarketplaceService:PromptProductPurchase(player, id) end)
	return if ok then nil else "O Roblox não abriu a compra. Tente de novo."
end
-- entregue: chamado quando uma compra foi gravada
function V.ligar(entregue: (id: number, chave: string, meus: Meus) -> ())
	MarketplaceService.ProcessReceipt = function(rec: any): Enum.ProductPurchaseDecision
		local chave = chaveDe[rec.ProductId]
		if not chave or not loja then return Enum.ProductPurchaseDecision.NotProcessedYet end
		local recibo = tostring(rec.PurchaseId)
		local ok, v = pcall(function()
			return (loja:UpdateAsync("u_" .. rec.PlayerId, function(velho)
				local d = limpar(velho)
				if not table.find(d.r, recibo) then
					table.insert(d.r, recibo)
					while #d.r > 300 do table.remove(d.r, 1) end
				end
				d.i[chave] = true
				return d, { rec.PlayerId }
			end))
		end)
		if not ok or not v then warn("[Vendas]", v); return Enum.ProductPurchaseDecision.NotProcessedYet end
		task.spawn(entregue, rec.PlayerId, chave, limpar(v).i)
		return Enum.ProductPurchaseDecision.PurchaseGranted
	end
end
return V
