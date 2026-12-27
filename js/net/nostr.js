// Treffpunkt über Nostr: viele unabhängige, freie Weiterleiter im normalen Webseiten-Anschluss (443). Fällt einer aus, tragen die anderen.
// Jede Nachricht braucht eine Unterschrift (Schnorr über secp256k1, BIP 340). Der Schlüssel ist zufällig und gilt nur für diese Sitzung.
const P = 2n ** 256n - 2n ** 32n - 977n, N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n, G = [0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n, 0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n, 1n];
const m = (a, b = P) => { const r = a % b; return r < 0n ? r + b : r; }, enc = new TextEncoder(), hex = b => Array.from(b, v => v.toString(16).padStart(2, '0')).join(''), big = b => BigInt('0x' + hex(b)), bytes = n => { const s = n.toString(16).padStart(64, '0'); return Uint8Array.from({ length: 32 }, (_, i) => parseInt(s.slice(i * 2, i * 2 + 2), 16)); }, sha = async (...p) => { const a = new Uint8Array(p.reduce((n, q) => n + q.length, 0)); let o = 0; for (const q of p) { a.set(q, o); o += q.length; } return new Uint8Array(await crypto.subtle.digest('SHA-256', a)); };
const inv = a => { let [r, s, t, u] = [P, m(a), 0n, 1n]; while (s) { const q = r / s; [r, s] = [s, r - q * s]; [t, u] = [u, t - q * u]; } return m(t); };
function add(A, B) { // Jacobi-Koordinaten
  if (!A) return B; if (!B) return A; const [x1, y1, z1] = A, [x2, y2, z2] = B, a = z1 * z1 % P, b = z2 * z2 % P, u = x1 * b % P, v = x2 * a % P, s = y1 * z2 % P * b % P, t = y2 * z1 % P * a % P; if (u === v) return s === t ? dbl(A) : null;
  const h = m(v - u), r = m(t - s), h2 = h * h % P, h3 = h * h2 % P, w = u * h2 % P, x = m(r * r - h3 - 2n * w); return [x, m(r * (w - x) - s * h3), h * z1 % P * z2 % P];
}
function dbl([x, y, z]) { const a = x * x % P, b = y * y % P, c = b * b % P, d = m(2n * ((x + b) * (x + b) - a - c)), e = 3n * a, f = m(e * e - 2n * d); return [f, m(e * (d - f) - 8n * c), 2n * y * z % P]; }
let table = null; function mulG(k) { if (!table) { table = []; let B = G; for (let i = 0; i < 64; i++) { const T = [null, B]; for (let j = 2; j < 16; j++) T.push(add(T[j - 1], B)); table.push(T); B = add(T[15], B); } } let R = null; for (let i = 0; i < 64; i++, k >>= 4n) R = add(R, table[i][Number(k & 15n)]); const z = inv(R[2]), z2 = z * z % P; return [R[0] * z2 % P, R[1] * z2 % P * z % P]; }
const tagged = async (tag, ...p) => { const t = await sha(enc.encode(tag)); return sha(t, t, ...p); };
export function newKey() { const d0 = big(crypto.getRandomValues(new Uint8Array(32))) % (N - 1n) + 1n, [x, y] = mulG(d0); return { d: y & 1n ? N - d0 : d0, pub: bytes(x) }; }
export async function sign(key, id) { const aux = crypto.getRandomValues(new Uint8Array(32)), k0 = big(await tagged('BIP0340/nonce', aux, bytes(key.d), key.pub, id)) % N, [x, y] = mulG(k0), k = y & 1n ? N - k0 : k0, rx = bytes(x), e = big(await tagged('BIP0340/challenge', rx, key.pub, id)) % N; return hex(rx) + hex(bytes((k + e * key.d) % N)); }

// ---- Für das Spielerkonto (konto.js): Schlüssel merken, fremde Unterschriften prüfen, gemeinsames Geheimnis zweier Spieler ----
export const keyFrom = d16 => { const d0 = BigInt('0x' + d16); if (d0 <= 0n || d0 >= N) throw new Error('Schlüssel'); const [x, y] = mulG(d0); return { d: y & 1n ? N - d0 : d0, pub: bytes(x) }; };
export const secretOf = key => hex(bytes(key.d)), toHex = hex, isKey = s => typeof s === 'string' && /^[0-9a-f]{64}$/.test(s);
function lift(pub16) { const x = BigInt('0x' + pub16); if (x >= P) return null; const c = m(x * x % P * x + 7n); let y = 1n, b = c; for (let e = (P + 1n) / 4n; e; e >>= 1n) { if (e & 1n) y = y * b % P; b = b * b % P; } return y * y % P !== c ? null : [x, y & 1n ? P - y : y, 1n]; }
function mul(Q, k) { let R = null; for (const c of k.toString(2)) { if (R) R = dbl(R); if (c === '1') R = add(R, Q); } return R; }
const flat = R => { const z = inv(R[2]), z2 = z * z % P; return [R[0] * z2 % P, R[1] * z2 % P * z % P]; };
export async function verify(pub16, id, sig16) { const r = BigInt('0x' + sig16.slice(0, 64)), s = BigInt('0x' + sig16.slice(64)), Q = lift(pub16); if (!Q || r >= P || s <= 0n || s >= N) return false; const e = big(await tagged('BIP0340/challenge', bytes(r), bytes(Q[0]), id)) % N, R = add([...mulG(s), 1n], e ? mul(Q, N - e) : null); if (!R || !R[2]) return false; const [x, y] = flat(R); return !(y & 1n) && x === r; }
export async function shared(key, pub16) { const Q = lift(pub16); if (!Q) throw new Error('Schlüssel'); return crypto.subtle.importKey('raw', await sha(enc.encode('tekken-moabit-zu-zweit'), bytes(flat(mul(Q, key.d))[0])), 'AES-GCM', false, ['encrypt', 'decrypt']); }
export const eventId = e => sha(enc.encode(JSON.stringify([0, e.pubkey, e.created_at, e.kind, e.tags, e.content])));
export async function makeEvent(key, kind, tags, content, at) { const e = { pubkey: hex(key.pub), created_at: at, kind, tags, content }, id = await eventId(e); return { ...e, id: hex(id), sig: await sign(key, id) }; }

export const RELAYS = ['wss://relay.primal.net', 'wss://relay.snort.social', 'wss://offchain.pub', 'wss://nostr.oxtr.dev', 'wss://nos.lol', 'wss://relay.damus.io'], KIND = 21753;
const b64 = d => { let s = ''; for (const v of d) s += String.fromCharCode(v); return btoa(s); }, raw = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export class Nostr {
  constructor(topic, onData, onState, urls = RELAYS) { Object.assign(this, { topic, onData, onState, lite: true, seen: new Set(), key: newKey(), rx: Date.now(), last: 0 }); this.nodes = urls.map(url => ({ url, wait: 1000, ok: false })); for (const n of this.nodes) this.open(n); }
  get ready() { return this.nodes.some(n => n.ok); }
  open(n) {
    if (this.closed) return; let ws; try { ws = n.ws = new WebSocket(n.url); } catch { return; }
    ws.onopen = () => ws.send(JSON.stringify(['REQ', 'r', { kinds: [KIND], '#t': [this.topic], limit: 0 }]));
    ws.onmessage = e => { let d; try { d = JSON.parse(e.data); } catch { return; } this.rx = n.rx = Date.now(); if (d[0] === 'EOSE') { n.ok = true; n.wait = 1000; this.onState(); } else if (d[0] === 'CLOSED') { n.ok = false; n.wait = 30000; ws.close(); } else if (d[0] === 'EVENT' && typeof d[2]?.id === 'string' && typeof d[2].content === 'string') { const id = d[2].id; if (this.seen.has(id)) return; this.seen.add(id); if (this.seen.size > 800) this.seen.delete(this.seen.values().next().value); try { this.onData(raw(d[2].content)); } catch { /* kaputt */ } } };
    ws.onclose = () => { if (n.ws !== ws) return; n.ok = false; this.onState(); if (!this.closed) setTimeout(() => { if (n.ws === ws) this.open(n); }, n.wait = Math.min(30000, n.wait * 2)); }; ws.onerror = () => ws.close();
  }
  async send(topic, data) {
    const at = Math.floor(Date.now() / 1000), pubkey = hex(this.key.pub), tags = [['t', topic]], content = b64(data), id = await sha(enc.encode(JSON.stringify([0, pubkey, at, KIND, tags, content]))), msg = JSON.stringify(['EVENT', { id: hex(id), pubkey, created_at: at, kind: KIND, tags, content, sig: await sign(this.key, id) }]);
    for (const n of this.nodes) if (n.ok && n.ws.readyState === 1) n.ws.send(msg);
  }
  renew() { for (const n of this.nodes) if (!n.ok || Date.now() - (n.rx || 0) > 20000) { const w = n.ws; n.ws = null; n.ok = false; n.wait = 1000; try { w?.close(); } catch { /* egal */ } this.open(n); } }
  close() { this.closed = true; for (const n of this.nodes) try { n.ws?.close(); } catch { /* egal */ } }
}
