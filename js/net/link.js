// Verbindung zwischen den Handys, gebaut für schlechte Netze:
// 1. Alle treffen sich über freie Vermittler im Internet (MQTT). Mehrere gleichzeitig, einer genügt. Das klappt aus jedem Netz.
// 2. Parallel wird eine direkte Verbindung versucht (WebRTC). Klappt sie, läuft der Kampf darüber und ist schneller. Wenn nicht, bleibt es bei 1.
// Alles ist mit dem Raumcode verschlüsselt. Wichtige Nachrichten werden wiederholt, bis sie bestätigt sind.
// Zwei davon laufen über den normalen Webseiten-Anschluss 443, den jedes Netz durchlässt. public:public ist der öffentliche Gastzugang von shiftr.io.
export const BROKERS = ['wss://public:public@public.cloud.shiftr.io:443/', 'wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt', 'peer:wss://0.peerjs.com/peerjs'];
const enc = new TextEncoder(), dec = new TextDecoder(), hex = b => Array.from(new Uint8Array(b), v => v.toString(16).padStart(2, '0')).join('');
export const randomId = () => hex(crypto.getRandomValues(new Uint8Array(6)));

// ---- Kleiner MQTT-Anschluss: verbinden, abonnieren, senden ----
const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
const packet = (type, body) => { const len = []; let n = body.length; do { let d = n % 128; n = Math.floor(n / 128); if (n) d |= 128; len.push(d); } while (n); const out = new Uint8Array(1 + len.length + body.length); out[0] = type; out.set(len, 1); out.set(body, 1 + len.length); return out; };
export class Broker {
  constructor(url, topic, onData, onState) { const m = /^(wss?:\/\/)(\w+):(\w+)@(.*)$/.exec(url); Object.assign(this, { url: m ? m[1] + m[4] : url, login: m && [m[2], m[3]], topic, onData, onState, ready: false, wait: 500 }); this.open(); }
  open() {
    if (this.closed) return; let ws; try { ws = this.ws = new WebSocket(this.url, 'mqtt'); } catch { return; } ws.binaryType = 'arraybuffer'; let buf = new Uint8Array(0); this.rx = Date.now();
    ws.onopen = () => ws.send(packet(0x10, Uint8Array.from([...str('MQTT'), 4, this.login ? 0xC2 : 2, 0, 45, ...str('tm' + randomId()), ...(this.login ? [...str(this.login[0]), ...str(this.login[1])] : [])])));
    ws.onmessage = e => {
      this.rx = Date.now(); const a = new Uint8Array(e.data), b = new Uint8Array(buf.length + a.length); b.set(buf); b.set(a, buf.length); buf = b;
      for (;;) {
        if (buf.length < 2) return; let n = 0, k = 1, m = 1; for (;;) { if (k >= buf.length) return; n += (buf[k] & 127) * m; m *= 128; if (!(buf[k++] & 128)) break; if (k > 5) { ws.close(); return; } } if (buf.length < k + n) return; const type = buf[0] >> 4, body = buf.slice(k, k + n); buf = buf.slice(k + n);
        if (type === 2) { if (body[1] !== 0) { ws.close(); return; } ws.send(packet(0x82, Uint8Array.from([0, 1, ...str(this.topic), 0]))); } else if (type === 9) { this.ready = true; this.wait = 500; this.onState(); } else if (type === 3) { const t = body[0] << 8 | body[1]; this.onData(body.slice(2 + t)); }
      }
    };
    ws.onclose = () => { if (this.ws !== ws) return; this.ready = false; this.onState(); if (!this.closed) setTimeout(() => { if (this.ws === ws) this.open(); }, this.wait = Math.min(8000, this.wait * 1.8)); }; ws.onerror = () => ws.close();
    clearInterval(this.ping); this.ping = setInterval(() => { if (ws.readyState === 1) ws.send(Uint8Array.of(0xC0, 0)); if (Date.now() - this.rx > 50000) this.renew(); }, 18000);
  }
  renew() { const w = this.ws; this.ws = null; this.ready = false; try { w?.close(); } catch { /* egal */ } this.open(); } // nach dem Aufwachen des Handys
  send(topic, data) { if (this.ready && this.ws.readyState === 1 && this.ws.bufferedAmount < 60000) this.ws.send(packet(0x30, Uint8Array.from([...str(topic), ...data]))); }
  close() { this.closed = true; clearInterval(this.ping); try { this.ws?.close(); } catch { /* egal */ } }
}

// Der Vermittler von PeerJS leitet kleine Nachrichten zwischen zwei Kennungen weiter. Nur als Reserve (lite), nicht für den ganzen Kampf.
const b64 = d => { let s = ''; for (const v of d) s += String.fromCharCode(v); return btoa(s); }, raw = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), flat = t => t.replace(/[^a-zA-Z0-9]/g, '-');
export class PeerBroker {
  constructor(url, topic, onData, onState) { Object.assign(this, { url, id: flat(topic), onData, onState, ready: false, wait: 1000, lite: true }); this.open(); }
  open() {
    if (this.closed) return; let ws; try { ws = this.ws = new WebSocket(`${this.url}?key=peerjs&id=${this.id}&token=${this.id.slice(-12)}&version=1.5.4`); } catch { return; } this.rx = Date.now();
    ws.onmessage = e => { this.rx = Date.now(); let m; try { m = JSON.parse(e.data); } catch { return; } if (m.type === 'OPEN') { this.ready = true; this.wait = 1000; this.onState(); } else if (m.type === 'OFFER' && typeof m.payload?.d === 'string') { try { this.onData(raw(m.payload.d)); } catch { /* kaputt */ } } };
    ws.onclose = () => { if (this.ws !== ws) return; this.ready = false; this.onState(); if (!this.closed) setTimeout(() => { if (this.ws === ws) this.open(); }, this.wait = Math.min(10000, this.wait * 1.8)); }; ws.onerror = () => ws.close(); clearInterval(this.ping); this.ping = setInterval(() => { if (ws.readyState === 1) ws.send('{"type":"HEARTBEAT"}'); }, 5000);
  }
  renew() { const w = this.ws; this.ws = null; this.ready = false; try { w?.close(); } catch { /* egal */ } this.open(); }
  send(topic, data) { if (this.ready && this.ws.readyState === 1) this.ws.send(JSON.stringify({ type: 'OFFER', dst: flat(topic), payload: { d: b64(data) } })); }
  close() { this.closed = true; clearInterval(this.ping); try { this.ws?.close(); } catch { /* egal */ } }
}

export class Link {
  // on: msg(von, nachricht), state(). make = Vermittler bauen (für Tests austauschbar)
  constructor({ code, id, on, brokers = BROKERS, make = (url, topic, data, state) => url.startsWith('peer:') ? new PeerBroker(url.slice(5), topic, data, state) : new Broker(url, topic, data, state), rtc = globalThis.RTCPeerConnection }) { Object.assign(this, { code, id, on, make, RTC: rtc, urls: brokers }); this.epoch = Date.now(); this.peers = new Map(); this.list = []; }
  async start(timeout = 14000) {
    const h = await crypto.subtle.digest('SHA-256', enc.encode('tekken-moabit-raum-' + this.code)); this.base = 'tekken-moabit/' + hex(h).slice(0, 20) + '/'; this.key = await crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', enc.encode('schluessel-' + this.code)), 'AES-GCM', false, ['encrypt', 'decrypt']); if (this.gone) return;
    this.list = this.urls.map(u => this.make(u, this.base + this.id, d => this.receive(d), () => { this.on.state?.(); this.waiting?.(); })); this.timer = setInterval(() => this.beat(), 600);
    await new Promise((ok, no) => { const t = setTimeout(() => no(Object.assign(new Error('Vermittler'), { type: 'network' })), timeout); this.waiting = () => { if (this.list.some(b => b.ready)) { clearTimeout(t); ok(); } }; this.waiting(); });
  }
  get online() { return this.list.some(b => b.ready); }
  peer(id) { let p = this.peers.get(id); if (!p) this.peers.set(id, p = { id, out: [], next: 0, want: 0, buf: new Map(), seen: Date.now(), epoch: 0, sent: 0 }); return p; }
  direct(id) { return this.peers.get(id)?.ch?.readyState === 'open'; }
  silent(id) { const p = this.peers.get(id); return p ? Date.now() - p.seen : Infinity; }
  forget(id) { const p = this.peers.get(id); if (p) { p.pc?.close(); this.peers.delete(id); } }
  // fast: darf verloren gehen (Tasten), sonst wird bis zur Bestätigung wiederholt
  send(to, m, fast) { const p = this.peer(to); if (fast) { this.push(p, { u: m }, true); return; } const q = { s: p.next++, m }; p.out.push(q); if (p.out.length > 400) p.out.shift(); this.push(p, { r: [q] }); }
  async push(p, f, fast) {
    const plain = JSON.stringify({ f: this.id, e: this.epoch, a: p.want, ae: p.epoch, ...f }); p.sent = Date.now(); if (p.ch?.readyState === 'open') { try { p.ch.send(plain); if (fast) return; } catch { /* dann eben über den Vermittler */ } }
    const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, enc.encode(plain))), data = new Uint8Array(12 + ct.length); data.set(iv); data.set(ct, 12); if (this.gone) return; const strong = this.list.some(b => b.ready && !b.lite); for (const b of this.list) if (!b.lite || !fast || !strong) b.send(this.base + p.id, data);
  }
  async receive(d) { if (d.length < 30 || d.length > 60000) return; let t; try { t = dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: d.slice(0, 12) }, this.key, d.slice(12))); } catch { return; } this.take(t); }
  take(text) {
    let o; try { o = JSON.parse(text); } catch { return; } if (this.gone || typeof o?.f !== 'string' || !/^[a-z0-9]{1,16}$/.test(o.f) || o.f === this.id || !Number.isFinite(o.e)) return; const known = this.peers.has(o.f); if (!known && (this.peers.size > 40 || this.only && o.f !== this.only)) return;
    const p = this.peer(o.f); if (o.e < p.epoch) return; if (o.e > p.epoch) { if (p.epoch) { p.out = []; p.next = 0; p.pc?.close(); p.pc = p.ch = null; } p.epoch = o.e; p.want = 0; p.buf.clear(); } // die andere Seite hat neu geladen
    p.seen = Date.now(); if (o.ae === this.epoch && Number.isInteger(o.a)) p.out = p.out.filter(q => q.s >= o.a);
    if (Array.isArray(o.r)) { let fresh = false; for (const q of o.r.slice(0, 40)) if (Number.isInteger(q?.s) && q.s >= p.want && q.s < p.want + 500) { p.buf.set(q.s, q.m); fresh = true; } while (p.buf.has(p.want)) { const m = p.buf.get(p.want); p.buf.delete(p.want++); if (m?._rtc) this.signal(p, m._rtc); else this.on.msg(p.id, m); if (this.gone) return; } if (fresh || o.r.length) p.owe = true; clearTimeout(p.ackT); p.ackT = setTimeout(() => { if (p.owe && !this.gone) { p.owe = false; this.push(p, {}); } }, 60); }
    if (o.u !== undefined) this.on.msg(p.id, o.u, true);
  }
  beat() { const now = Date.now(); for (const p of this.peers.values()) { if (p.out.length) this.push(p, { r: p.out.slice(0, 12) }); else if (now - p.sent > 3000 && p.epoch) this.push(p, {}); } this.on.beat?.(); }
  wake() { for (const b of this.list) if (!b.ready || !b.lite && Date.now() - b.rx > 8000 || Date.now() - b.rx > 30000) b.renew?.(); this.beat(); }

  // ---- Direkte Verbindung als Abkürzung ----
  shortcut(id) { if (!this.RTC) return; const p = this.peer(id); this.pc(p); this.wire(p, p.pc.createDataChannel('d', { ordered: false, maxRetransmits: 0 })); p.pc.createOffer().then(o => p.pc.setLocalDescription(o)).then(() => this.send(id, { _rtc: { d: p.pc.localDescription } })).catch(() => {}); }
  pc(p) { const pc = p.pc = new this.RTC({ iceServers: this.ice || [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] }); pc.onicecandidate = e => { if (e.candidate && p.pc === pc) this.send(p.id, { _rtc: { c: e.candidate } }); }; pc.ondatachannel = e => this.wire(p, e.channel); pc.onconnectionstatechange = () => { if (p.pc === pc && pc.connectionState === 'failed') { pc.close(); p.ch = null; } this.on.state?.(); }; p.ice = []; }
  wire(p, ch) { ch.onopen = () => { p.ch = ch; this.on.state?.(); }; ch.onclose = () => { if (p.ch === ch) { p.ch = null; this.on.state?.(); } }; ch.onmessage = e => { if (typeof e.data === 'string' && e.data.length < 60000) this.take(e.data); }; }
  async signal(p, s) {
    if (!this.RTC) return; try {
      if (s.d) { if (s.d.type === 'offer') { p.pc?.close(); this.pc(p); } if (!p.pc) return; const pc = p.pc; await pc.setRemoteDescription(s.d); for (const c of p.ice.splice(0)) await pc.addIceCandidate(c); if (s.d.type === 'offer') { await pc.setLocalDescription(await pc.createAnswer()); this.send(p.id, { _rtc: { d: pc.localDescription } }); } }
      else if (s.c && p.pc) { if (p.pc.remoteDescription) await p.pc.addIceCandidate(s.c); else p.ice.push(s.c); }
    } catch { /* ohne Abkürzung geht es über den Vermittler weiter */ }
  }
  close() { this.gone = true; clearInterval(this.timer); for (const p of this.peers.values()) p.pc?.close(); for (const b of this.list) b.close(); }
}
