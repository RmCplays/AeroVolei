--!strict
-- Abre os pacotes de modelos feitos por roblox/ferramentas/exportar.mjs, já descomprimidos.
export type Malha = { v: number, t: number, o: { number }, s: { number }, p: number, n: number, c: number?, i: number, u: number? }
export type Imagem = { w: number, h: number, n: number, pal: number, px: number }
export type Pacote = { h: any, b: buffer, base: number }
local P = {}
function P.abrir(b: buffer, json: (string) -> any): Pacote
	local n = buffer.readu32(b, 0)
	return { h = json(buffer.readstring(b, 4, n)), b = b, base = 4 + n }
end
-- cores em RGBA, prontas para uma imagem do Roblox
function P.pixels(p: Pacote, nome: string): (buffer, number, number)
	local m: Imagem = p.h.imagens[nome]
	local n, b = m.w * m.h, p.b
	local out, pal, base, px = buffer.create(n * 4), {}, p.base, p.base + m.px
	for i = 0, m.n - 1 do pal[i] = buffer.readu32(b, base + m.pal + i * 4) end
	for i = 0, n - 1 do buffer.writeu32(out, i * 4, pal[buffer.readu8(b, px + i)]) end
	return out, m.w, m.h
end
return P
