local T, A = {}, "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
for i = 1, 64 do T[A:byte(i)] = i - 1 end
return function(s: string): string
	local n = #s // 4 * 3 - (if s:sub(-2) == "==" then 2 elseif s:sub(-1) == "=" then 1 else 0)
	local b = buffer.create(n + 3)
	for i = 0, #s // 4 - 1 do
		local a, c, d, e = s:byte(i * 4 + 1, i * 4 + 4)
		local v = T[a] * 262144 + T[c] * 4096 + (T[d] or 0) * 64 + (T[e] or 0)
		buffer.writeu8(b, i * 3, v // 65536); buffer.writeu8(b, i * 3 + 1, v // 256 % 256); buffer.writeu8(b, i * 3 + 2, v % 256)
	end
	return buffer.readstring(b, 0, n)
end
