-- Roda dentro do Roblox logo depois de publicar: abre os modelos, monta a quadra, os 10 mapas, os aviões, os pilotos, a loja e todas as telas de verdade.
-- Nada daqui fica salvo no jogo. Devolve o número de problemas.
local RS, SSS, SP = game:GetService("ReplicatedStorage"), game:GetService("ServerScriptService"), game:GetService("StarterPlayer")
local problemas = 0
local function prova(nome: string, f: () -> any)
	local t = os.clock()
	local ok, r = xpcall(f, function(e) return tostring(e) .. "\n" .. debug.traceback() end)
	if not ok then problemas += 1 end
	print(`{if ok then "ok  " else "ERRO"} {nome} ({math.round((os.clock() - t) * 10) / 10} s) {if r ~= nil then tostring(r) else ""}`)
end
local C = SP.StarterPlayerScripts.Cliente
local Regras = require(RS.Comum.Regras)
prova("regra de compartilhar", function() return typeof((game:GetService("PolicyService") :: any).GetPolicyInfoForPlayerAsync) end)
prova("módulos do servidor", function() for _, m in SSS.Servidor:GetChildren() do if m:IsA("ModuleScript") then require(m) end end end)
prova("simulação de partida", function()
	local Sim = require(RS.Comum.Sim)
	local g = Sim.makeGame({ size = 3, target = 7, diff = 2, touchRule = true })
	local t = os.clock()
	for _ = 1, 3600 do Sim.step(g, 1 / 60, {}) end
	return `1 minuto de 3 contra 3 custa {math.round((os.clock() - t) * 1000)} ms, placar {g.score[1]} x {g.score[2]}`
end)
local Malhas = require(C.Malhas)
local Pacotes, Pacote = require(SSS.Servidor.Pacotes), require(RS.Comum.Pacote)
local ES, HS = game:GetService("EncodingService"), game:GetService("HttpService")
local guardados = {}
Malhas.fatia = 0.05
Malhas.baixar = function(nome, passo)
	if guardados[nome] then return guardados[nome] end
	local p1, n = Pacotes.parte(nome, 1)
	if not p1 then return nil end
	local tam, l = 0, {}
	for i = 1, n do l[i] = Pacotes.parte(nome, i); tam += buffer.len(l[i]) end
	local z, o = buffer.create(tam), 0
	for _, b in l do buffer.copy(z, o, b); o += buffer.len(b) end
	guardados[nome] = Pacote.abrir(ES:DecompressBuffer(z, Enum.CompressionAlgorithm.Zstd), function(t) return HS:JSONDecode(t) end)
	if passo then passo(1) end
	return guardados[nome]
end
local Aviao, Arena, Mapa
prova("moldes do avião", function() Aviao = require(C.Aviao); Aviao.preparar(function() end); assert(not Malhas.falhou, Malhas.falhou) end)
prova("quadra", function()
	Arena = require(C.Arena); Arena.montar(function() end); assert(not Malhas.falhou, Malhas.falhou)
	Arena.ajustar(true, true)
	for i = 1, 5 do Arena.animar(1 / 60, i, Vector3.new(48, 20, 10), false) end
	local x = Arena.bola
	return `bola {x.ClassName} {x.Size}, textura {x.TextureContent.SourceType.Name}`
end)
prova("16 pilotos", function()
	local ps, cfs, n = {}, {}, 0
	for i = 0, 15 do
		local pintura = table.clone(Regras.PADRAO); pintura.cockpit = i; pintura.decal = i % 3
		local a = Aviao.novo({ team = i % 2, meu = i == 0, pintura = pintura, rastros = true, luz = true })
		local t = os.clock()
		while not a.pronto and os.clock() - t < 20 do task.wait() end
		assert(a.pronto, "avião não ficou pronto")
		a.mover(CFrame.new(i * 10, 20, 0), i, 1 / 60, true, 1, ps, cfs)
		n += #a.pasta:GetChildren()
	end
	workspace:BulkMoveTo(ps, cfs, Enum.BulkMoveMode.FireCFrameChanged)
	return n .. " peças"
end)
-- loja: cada avião com três pilotos e pinturas diferentes, até passar por todos os pilotos novos
local Catalogo, Itens = require(RS.Comum.Catalogo), require(RS.Comum.Itens)
prova("aviões da loja", function()
	local tri, pior = 0, 0
	for i = 0, 47 do
		local plane = i % #Catalogo.avioes
		local pintura = { plane = plane, cockpit = i, decal = if i % 3 == 0 then 0 else 44 + i, paint = 17 + i % 37, tips = 18 + i * 5 % 36, ring = 18 + i % 36, turbo = 18 + i % 34 }
		local a = Aviao.novo({ team = i % 2, meu = false, pintura = pintura, rastros = true, luz = true })
		local t = os.clock()
		while not a.pronto and os.clock() - t < 20 do task.wait() end
		assert(a.pronto and not Malhas.falhou, `avião {plane} não ficou pronto`)
		pior = math.max(pior, os.clock() - t); tri += #a.pasta:GetChildren()
		a.destruir()
		for k in guardados do if string.sub(k, 1, 7) == "pintura" or string.sub(k, 1, 6) == "piloto" then guardados[k] = nil end end
	end
	return `48 combinações, a mais demorada levou {math.round(pior * 100) / 100} s, {math.round(tri / 48)} peças por avião`
end)
prova("itens à venda", function()
	local Produtos, Particulas = require(RS.Comum.Produtos) :: any, require(RS.Comum.Particulas) :: any
	local n, falta = 0, {}
	for chave in Itens.vendas do if Produtos[chave] then n += 1 else table.insert(falta, chave) end end
	assert(#falta == 0, "sem produto: " .. table.concat(falta, ", "))
	local MS = game:GetService("MarketplaceService")
	for _, chave in { "aviao-16", "aviao-1", "cor-18", "piloto-20", "adesivo-50", "turbo-30" } do
		local d = MS:GetProductInfoAsync(Produtos[chave], Enum.InfoType.Product)
		assert(d.PriceInRobux == Itens.vendas[chave].preco, `{chave}: preço {d.PriceInRobux}`)
	end
	local fx = 0
	for _, t in Catalogo.turbos do if t.fx then assert(Particulas[t.fx], "sem partícula " .. t.fx); fx += 1 end end
	return `{n} itens com preço certo, {fx} turbos com partículas`
end)
Mapa = require(C.Mapa)
local Ceus = require(RS.Comum.Ceus) :: any
for _, id in Regras.MAPAS do
	prova("mapa " .. id, function()
		local m = Mapa.montar(id, 2, function() end, function() return true end)
		assert(m and not Malhas.falhou, tostring(Malhas.falhou))
		m.animar(1)
		local n = #m.pasta:GetDescendants()
		local l = guardados["mapa-" .. id].h.luz
		Mapa.luz(id, l)
		local L = game:GetService("Lighting")
		local sol = L:GetSunDirection():Dot(Vector3.new(l.dir[1], l.dir[2], l.dir[3]).Unit)
		local ceu = L:FindFirstChildOfClass("Sky")
		local foto = "sem céu próprio"
		local certo, r = pcall(function() local e = game:GetService("AssetService"):CreateEditableImageAsync(Content.fromUri(ceu.SkyboxFt)); local v = `{e.Size.X} px`; e:Destroy(); return v end)
		if Ceus[id] then foto = "céu " .. tostring(r); assert(certo, "céu não abriu: " .. tostring(r)) end
		m.destruir(); guardados["mapa-" .. id] = nil
		return `{n} peças, sol {math.round(sol * 100)}% no lugar, {foto}`
	end)
end
prova("tamanho das peças", function()
	assert(#Malhas.tortas == 0, `{#Malhas.tortas} esticadas: ` .. table.concat(Malhas.tortas, "; ", 1, math.min(8, #Malhas.tortas)))
	return `{Malhas.montadas} peças medidas pelo Roblox, todas certas`
end)
local U, Telas, Hud
prova("telas", function()
	U = require(C.UI); Hud = require(C.Hud); Telas = require(C.Telas)
	U.iniciar(game:GetService("StarterGui"))
	U.formas(Malhas.imagem)
	local t = Malhas.baixar("telas")
	U.nomesIcones = t.h.icones; U.icones = Malhas.imagemDe(t, "icones")
	Telas.dados.emblemas = Malhas.imagemDe(t, "emblemas"); Telas.dados.aulas = t.h.aulas
	Telas.dados.aula = function(i) return Malhas.imagemDe(t, "aula" .. i) end
	Telas.dados.folha = function(n) return Malhas.imagemDe(t, n) end
	Hud.montar()
end)
for _, x in { "play", "private", "bot", "online", "party", "replays", "tutorial", "options", "custom" } do prova("tela " .. x, function() Telas.abrir(x); return #U.tela:GetDescendants() .. " peças" end) end
for _, a in { "plane", "paint", "tips", "ring", "turbo", "cockpit", "decal" } do prova("garagem " .. a, function() Telas.aba = a; Telas.abrir("custom") end) end
prova("sala, pausa e fila", function()
	Telas.sala({ cod = "ABCDE", lista = { { nome = "Piloto", team = 0, id = 1 } }, dono = true, jogando = false }); Telas.abrir("lobby"); Telas.sala(nil)
	Telas.abrir("home"); Telas.fila({ size = 1, n = 1, falta = 0 }); Telas.fila(nil)
	Telas.abrir(""); Telas.pausa(true); Telas.pausa(false)
end)
prova("letras", function()
	local TS = game:GetService("TextService")
	local p = Instance.new("GetTextBoundsParams")
	p.Text = "PARTIDA PRIVADA"; p.Font = Font.new("rbxasset://fonts/families/RobotoCondensed.json", Enum.FontWeight.ExtraBold, Enum.FontStyle.Italic); p.Size = 46 * 1.17; p.Width = 9999
	local b = TS:GetTextBoundsAsync(p)
	return `46 px dá {b.X} x {b.Y}; conta do jogo: {math.round(U.largura(p.Text, 46))}`
end)
print("problemas: " .. problemas)
return problemas
