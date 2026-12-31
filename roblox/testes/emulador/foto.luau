-- Descreve em arquivos o que um jogador está vendo: a cena em 3D e a interface. tests: node testes/fotos.mjs vira imagem.
local fs, serde = require("@lune/fs"), require("@lune/serde")
local E = require("./") :: any
local D = E.D
local F = {}
local SAIDA = "testes/out"
local function hex(c: any): string return "#" .. c:ToHex() end
local imagens: { [any]: number }, listaI: { any } = {}, {}
local malhas: { [any]: number }, listaM: { any } = {}, {}
local function img(c: any): number?
	local o = c and c.obj
	if not o or not o.px then return nil end
	if not imagens[o] then
		table.insert(listaI, o); imagens[o] = #listaI
		fs.writeFile(`{SAIDA}/img{#listaI}.bin`, o.px)
	end
	return imagens[o]
end
local function malha(x: any): number
	local m = x.m
	if malhas[m] then return malhas[m] end
	table.insert(listaM, m); malhas[m] = #listaM
	local n = #m.t
	local b = buffer.create(n * 3 * 36)
	local o = 0
	local cor = #m.c > 0
	for f, t in m.t do
		local a, q, c = m.v[t[1]], m.v[t[2]], m.v[t[3]]
		local fn, fc, fu = m.fn[f], m.fc[f], m.fu[f]
		local plano = if fn then nil else (q - a):Cross(c - a).Unit
		for i = 1, 3 do
			local p = m.v[t[i]]
			local k = if fn then m.n[fn[i]] else plano
			buffer.writef32(b, o, p.X); buffer.writef32(b, o + 4, p.Y); buffer.writef32(b, o + 8, p.Z)
			buffer.writef32(b, o + 12, k.X); buffer.writef32(b, o + 16, k.Y); buffer.writef32(b, o + 20, k.Z)
			local uv = if fu then m.u[fu[i]] else nil
			buffer.writef32(b, o + 24, if uv then uv.X else 0); buffer.writef32(b, o + 28, if uv then uv.Y else 0)
			local cc = if fc then m.c[fc[i]][1] else nil
			buffer.writeu8(b, o + 32, if cc then math.round(cc.R * 255) else 255); buffer.writeu8(b, o + 33, if cc then math.round(cc.G * 255) else 255); buffer.writeu8(b, o + 34, if cc then math.round(cc.B * 255) else 255); buffer.writeu8(b, o + 35, if cor then 1 else 0)
			o += 36
		end
	end
	fs.writeFile(`{SAIDA}/malha{#listaM}.bin`, b)
	return #listaM
end
local function interface(raiz: any): { any }
	local l: { any } = {}
	local function filhos(o: any, corte: any, alfa: number)
		local fs2 = table.clone(D[o].f)
		local pos = {}
		for i, f in fs2 do pos[f] = i end
		table.sort(fs2, function(a, b)
			local za, zb = if a:IsA("GuiObject") then a.ZIndex else 0, if b:IsA("GuiObject") then b.ZIndex else 0
			return if za == zb then pos[a] < pos[b] else za < zb
		end)
		for _, f in fs2 do
			if f:IsA("GuiObject") and f.Visible then
				local x, y, w, h, s = E.medir(f)
				local e: any = { x = x, y = y, w = w, h = h, corte = corte, r = f.Rotation, nome = f.Name }
				if f.BackgroundTransparency < 1 then e.fundo = hex(f.BackgroundColor3); e.fa = 1 - f.BackgroundTransparency end
				for _, c in D[f].f do
					if c.ClassName == "UICorner" then e.canto = c.CornerRadius.Scale * math.min(w, h) + c.CornerRadius.Offset * s end
					if c.ClassName == "UIStroke" then e.traco = { hex(c.Color), c.Thickness * s, 1 - c.Transparency } end
					if c.ClassName == "UIGradient" then local g = { rot = c.Rotation, a = {}, c = {} }
						for _, k in c.Transparency.Keypoints do table.insert(g.a, { k.Time, 1 - k.Value }) end
						for _, k in c.Color.Keypoints do table.insert(g.c, { k.Time, hex(k.Value) }) end
						e.grad = g
					end
				end
				local c = f.ClassName
				if c == "TextLabel" or c == "TextButton" or c == "TextBox" then
					e.letra = true
					local t = f.Text
					local dica = c == "TextBox" and t == ""
					if dica then t = f.PlaceholderText end
					if t ~= "" and f.TextTransparency < 1 then
						e.texto = { t = t, px = math.min(100, f.TextSize) * s / 1.17, cor = hex(if dica then f.PlaceholderColor3 else f.TextColor3), a = 1 - f.TextTransparency, lado = f.TextXAlignment.Name, alto = f.TextYAlignment.Name, quebra = f.TextWrapped, corta = f.TextTruncate.Name ~= "None",
							fam = if string.find(f.FontFace.Family, "Condensed") then "RC" else "R", peso = f.FontFace.Weight.Value, it = f.FontFace.Style.Name == "Italic", rico = f.RichText }
					end
				elseif c == "ImageLabel" and f.ImageTransparency < 1 then
					local n = img(f.ImageContent)
					if n then
						local o2 = listaI[n]
						e.img = { n = n, w = o2.w, h = o2.h, cor = hex(f.ImageColor3), a = 1 - f.ImageTransparency, rx = f.ImageRectOffset.X, ry = f.ImageRectOffset.Y, rw = f.ImageRectSize.X, rh = f.ImageRectSize.Y }
						if f.ScaleType.Name == "Slice" then local r = f.SliceCenter; e.img.fatia = { r.Min.X, r.Min.Y, r.Max.X, r.Max.Y, f.SliceScale * s } end
						if f.ScaleType.Name == "Crop" then e.img.recorta = true end
					elseif f.Image ~= "" then e.pad = f.Image end
				end
				table.insert(l, e)
				local ct = corte
				if f.ClipsDescendants or c == "ScrollingFrame" then
					ct = if corte then { math.max(x, corte[1]), math.max(y, corte[2]), math.min(x + w, corte[3]), math.min(y + h, corte[4]) } else { x, y, x + w, y + h }
				end
				filhos(f, ct, alfa)
			end
		end
	end
	filhos(raiz, nil, 1)
	return l
end
function F.tirar(C: any, nome: string, soTela: boolean?)
	local pecas = {}
	if not soTela then
		local ws = C.servico("Workspace")
		for _, p in ws:GetDescendants() do
			if p:IsA("BasePart") and p.ClassName ~= "Terrain" then
				local tr = 1 - (1 - p.Transparency) * (1 - p.LocalTransparencyModifier)
				local x = D[p].malha
				local guis = nil
				for _, g in D[p].f do
					if g.ClassName == "SurfaceGui" then
						local im = g:GetChildren()[1]
						if im.ClassName == "ImageLabel" and im.ImageTransparency < 0.98 then guis = guis or {}; table.insert(guis, { face = g.Face.Name, img = img(im.ImageContent), a = 1 - im.ImageTransparency }) end
						if im.ClassName == "TextLabel" then guis = guis or {}; table.insert(guis, { face = g.Face.Name, cor = hex(im.TextColor3), texto = im.Text }) end
					end
				end
				if tr < 0.99 or guis then
					local e: any = { cf = { p.CFrame:GetComponents() }, t = { p.Size.X, p.Size.Y, p.Size.Z }, cor = hex(p.Color), a = 1 - tr, mat = p.Material.Name, ref = p.Reflectance, sombra = p.CastShadow, guis = guis }
					if x then e.m = malha(x); local b = x.b - x.a; e.b = { b.X, b.Y, b.Z }; local c = (x.a + x.b) / 2; e.c = { c.X, c.Y, c.Z }; e.dupla = p.DoubleSided; e.img = img(p.TextureContent) else e.forma = p.Shape.Name end
					table.insert(pecas, e)
				end
			end
		end
	end
	local L = C.servico("Lighting")
	local cam = C.servico("Workspace").CurrentCamera
	local at = nil
	for _, x in L:GetChildren() do if x.ClassName == "Atmosphere" then at = { hex(x.Color), hex(x.Decay), x.Density, x.Haze } end end
	local sol = L:GetSunDirection()
	local mapa = nil
	for _, x in L:GetChildren() do if x.ClassName == "Sky" then mapa = x.Name end end
	local ter = C.servico("Workspace").Terrain
	fs.writeFile(`{SAIDA}/{nome}.json`, serde.encode("json", {
		tela = { C.tela.X, C.tela.Y }, ui = interface(C.gui), pecas = pecas, malhas = #listaM, so = soTela == true,
		cam = { cf = { cam.CFrame:GetComponents() }, fov = cam.FieldOfView }, mapa = mapa,
		luz = { sol = { sol.X, sol.Y, sol.Z }, amb = hex(L.OutdoorAmbient), forca = L.Brightness, amb2 = L.EnvironmentDiffuseScale, topo = hex(L.ColorShift_Top), exp = L.ExposureCompensation, sombras = L.GlobalShadows, ceu = at },
		agua = if C.agua then { C.agua[1].Position.Y + C.agua[2].Y / 2, hex(ter.WaterColor), 1 - ter.WaterTransparency } else nil,
		imgs = (function() local t = {}; for i, o in listaI do t[i] = { o.w, o.h } end; return t end)(),
	}))
end
fs.writeDir(SAIDA)
return F
