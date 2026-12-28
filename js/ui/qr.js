// QR-Code ohne fremde Hilfe: Text bis 106 Zeichen (Fehlerstufe L, Größe 1 bis 5). qr(text) liefert ein Feld aus Zeilen mit 0 und 1.
const DATA = [19, 34, 55, 80, 108], ECC = [7, 10, 15, 20, 26], EXP = [], LOG = [];
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x > 255) x ^= 285; }
const mul = (a, b) => a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0;
function rest(data, n) { // Prüfzeichen nach Reed und Solomon
  let g = [1]; for (let i = 0; i < n; i++) { const h = Array(g.length + 1).fill(0); g.forEach((c, k) => { h[k] ^= c; h[k + 1] ^= mul(c, EXP[i]); }); g = h; }
  const r = [...data, ...Array(n).fill(0)]; for (let i = 0; i < data.length; i++) { const f = r[i]; if (f) g.forEach((c, k) => { r[i + k] ^= mul(c, f); }); } return r.slice(data.length);
}
const MASK = [(y, x) => (y + x) % 2, y => y % 2, (y, x) => x % 3, (y, x) => (y + x) % 3, (y, x) => ((y >> 1) + Math.floor(x / 3)) % 2, (y, x) => y * x % 2 + y * x % 3, (y, x) => (y * x % 2 + y * x % 3) % 2, (y, x) => ((y + x) % 2 + y * x % 3) % 2];
function strafe(M) { // je gleichmäßiger das Muster, desto leichter liest es die Kamera
  const N = M.length; let p = 0, dark = 0; const line = f => { let run = 0, old = -1, s = ''; for (let i = 0; i < N; i++) { const v = f(i); s += v; if (v === old) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else { run = 1; old = v; } } for (const q of ['10111010000', '00001011101']) for (let k = s.indexOf(q); k >= 0; k = s.indexOf(q, k + 1)) p += 40; };
  for (let i = 0; i < N; i++) { line(k => M[i][k]); line(k => M[k][i]); } for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { dark += M[y][x]; if (y && x && M[y][x] === M[y - 1][x] && M[y][x] === M[y][x - 1] && M[y][x] === M[y - 1][x - 1]) p += 3; } return p + Math.floor(Math.abs(dark / N / N - .5) * 20) * 10;
}
export function qr(text) {
  const B = [...new TextEncoder().encode(text)], v = DATA.findIndex(n => B.length <= n - 2); if (v < 0) return null; const N = 21 + v * 4, bits = [], put = (x, n) => { while (n--) bits.push(x >> n & 1); };
  put(4, 4); put(B.length, 8); B.forEach(b => put(b, 8)); put(0, 4); while (bits.length % 8) bits.push(0); const D = []; for (let i = 0; i < bits.length; i += 8) D.push(parseInt(bits.slice(i, i + 8).join(''), 2)); for (let k = 0; D.length < DATA[v]; k++) D.push(k % 2 ? 17 : 236);
  const all = [...D, ...rest(D, ECC[v])], M = Array.from({ length: N }, () => Array(N).fill(0)), F = M.map(r => r.map(() => false)), set = (y, x, b) => { if (y >= 0 && x >= 0 && y < N && x < N) { M[y][x] = +b; F[y][x] = true; } };
  for (let i = 0; i < N; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cy, cx] of [[3, 3], [3, N - 4], [N - 4, 3]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(y), Math.abs(x)); set(cy + y, cx + x, d !== 2 && d !== 4); }
  if (v) for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(N - 7 + y, N - 7 + x, Math.max(Math.abs(y), Math.abs(x)) !== 1);
  const info = m => { let r = (8 | m) << 10; const d = r; for (let i = 14; i >= 10; i--) if (r >> i & 1) r ^= 0x537 << i - 10; const f = (d | r) ^ 0x5412, b = i => f >> i & 1; for (let i = 0; i < 6; i++) set(i, 8, b(i)); set(7, 8, b(6)); set(8, 8, b(7)); set(8, 7, b(8)); for (let i = 9; i < 15; i++) set(8, 14 - i, b(i)); for (let i = 0; i < 8; i++) set(8, N - 1 - i, b(i)); for (let i = 8; i < 15; i++) set(N - 15 + i, 8, b(i)); set(N - 8, 8, 1); }; info(0);
  let i = 0; for (let r = N - 1; r >= 1; r -= 2) { if (r === 6) r = 5; for (let k = 0; k < N; k++) for (const x of [r, r - 1]) { const y = (r + 1 & 2) === 0 ? N - 1 - k : k; if (!F[y][x] && i < all.length * 8) { M[y][x] = all[i >> 3] >> 7 - (i & 7) & 1; i++; } } }
  let best = null, low = 1e9; for (let m = 0; m < 8; m++) { info(m); const Q = M.map((r, y) => r.map((b, x) => F[y][x] ? b : b ^ (MASK[m](y, x) === 0 ? 1 : 0))), p = strafe(Q); if (p < low) { low = p; best = Q; } } return best;
}
// Zeichnet den Code mit weißem Rand, gestochen scharf
export function drawQr(canvas, text) { const Q = qr(text); if (!Q) return false; const n = Q.length + 8, k = Math.floor(640 / n), c = canvas.getContext('2d'); canvas.width = canvas.height = n * k; c.fillStyle = '#fff'; c.fillRect(0, 0, n * k, n * k); c.fillStyle = '#000'; Q.forEach((r, y) => r.forEach((b, x) => { if (b) c.fillRect((x + 4) * k, (y + 4) * k, k, k); })); return true; }
