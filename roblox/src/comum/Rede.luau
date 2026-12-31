--!strict
-- Nomes dos canais entre jogador e servidor. O servidor cria, o cliente espera.
local R = {}
R.PASTA = "Rede"
R.CANAIS = ({
	Pedir = "RemoteEvent", -- jogador pede algo: fila, sala, sair, voltar...
	Avisar = "RemoteEvent", -- servidor conta algo
	Comando = "UnreliableRemoteEvent", -- comandos do avião
	Estado = "UnreliableRemoteEvent", -- estado da partida
	Buscar = "RemoteFunction", -- modelos e replays
} :: any) :: { [string]: string }
function R.criar()
	local p = Instance.new("Folder")
	p.Name = R.PASTA
	for nome, tipo in R.CANAIS do
		local r = Instance.new(tipo :: any)
		r.Name = nome; r.Parent = p
	end
	p.Parent = game:GetService("ReplicatedStorage")
	return p
end
function R.pegar(): any
	local p = game:GetService("ReplicatedStorage"):WaitForChild(R.PASTA)
	local t = {}
	for nome in R.CANAIS do t[nome] = p:WaitForChild(nome) end
	return t
end
return R
