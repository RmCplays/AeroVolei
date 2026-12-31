-- lune run testes/rodar   (dentro de roblox/)
local process, fs = require("@lune/process"), require("@lune/fs")
local certos, erros = 0, 0
local function ok(c: boolean, nome: string)
	if c then certos += 1; print("  ok   " .. nome) else erros += 1; print("  ERRO " .. nome) end
end
for _, f in fs.readDir("testes") do
	local n = f:match("^(.+)%.luau$")
	if n and n ~= "rodar" and n ~= "base64" and n ~= "cenas" and (not process.args[1] or n == process.args[1]) then print(n); (require("./" .. n) :: any)(ok) end
end
print(`{certos} certos, {erros} erros`)
process.exit(if erros > 0 then 1 else 0)
