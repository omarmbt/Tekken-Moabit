// Raum für 2 bis 8 Freunde. Ein Handy ist Gastgeber, alle anderen verbinden sich direkt mit ihm (WebRTC).
// Zum Finden dient der kostenlose Vermittlungsdienst von PeerJS. Alles, was von anderen kommt, wird geprüft.
import { cleanLook } from '../data/looks.js';
import { ELEMENTS } from '../data/elements.js';
import { cleanName, cleanStats } from '../data/profile.js';
import { cleanRules } from '../sim/fight.js';
import { createBracket, nextMatch, report } from './bracket.js';

export const MAX_PLAYERS = 8, EMOTES = ['Stark!', 'Haha!', 'Respekt!', 'Ohaaa!', 'Zu einfach!', 'Nochmal!'];
const PREFIX = 'kiezkampf-moabit-', LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), v => LETTERS[v % LETTERS.length]).join('');
export const cleanCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
const cleanWho = o => ({ name: cleanName(o?.name) || 'GAST', look: cleanLook(o?.look), el: ELEMENTS[o?.el] ? o.el : 'fire', stats: cleanStats(o?.stats), level: Math.max(1, Math.min(25, Math.floor(o?.level) || 1)) });

let lib = null;
const loadPeer = () => lib ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/peerjs/peerjs.min.js'; s.onload = () => ok(window.Peer); s.onerror = () => { lib = null; no(new Error('lib')); }; document.head.append(s); });
// Nur für Tests: anderer Vermittlungsdienst über ?vermittler=localhost:9000
const server = () => { const m = /^(localhost|127\.0\.0\.1):(\d+)$/.exec(new URLSearchParams(location.search).get('vermittler') || ''); return m ? { host: m[1], port: +m[2], path: '/', config: { iceServers: [] } } : {}; };

export class Room {
  // on: update(), match(info), input(p, paket), feed(from, a, b), emote(name, text), forfeit(winner), closed(text)
  constructor(on, version) { this.on = on; this.version = version; this.players = []; this.opts = { arena: 'platz', items: true, fair: true, rules: cleanRules(null) }; this.bracket = null; this.live = null; this.me = 0; this.conns = new Map(); this.matchNo = 0; }
  get isHost() { return this.host === true; }
  get link() { return location.origin + location.pathname + location.search + '#raum=' + this.code; }

  async open(who) {
    const Peer = await loadPeer(); this.host = true; this.nextId = 1; this.players = [{ id: 0, ...cleanWho(who) }];
    for (let tries = 0; ; tries++) { this.code = newCode(); try { await this.connectBroker(Peer, PREFIX + this.code); break; } catch (e) { if (e.type !== 'unavailable-id' || tries > 3) throw e; } }
    this.peer.on('connection', c => this.accept(c)); this.on.update();
  }
  connectBroker(Peer, id) {
    return new Promise((ok, no) => {
      const p = this.peer = id ? new Peer(id, server()) : new Peer(server()), t = setTimeout(() => { p.destroy(); no(Object.assign(new Error('timeout'), { type: 'network' })); }, 15000);
      p.on('open', () => { clearTimeout(t); ok(); }); p.on('error', e => { clearTimeout(t); if (!p.open) p.destroy(); no(e); this.fail?.(e); });
      p.on('disconnected', () => { if (!this.gone && !p.destroyed) setTimeout(() => { if (!this.gone && !p.destroyed && p.disconnected) p.reconnect(); }, 1500); });
    });
  }
  async join(code, who) {
    const Peer = await loadPeer(); this.host = false; this.code = cleanCode(code); await this.connectBroker(Peer);
    await new Promise((ok, no) => {
      const t = setTimeout(() => no(Object.assign(new Error('timeout'), { type: 'peer-unavailable' })), 15000); this.fail = e => { clearTimeout(t); no(e); };
      const c = this.up = this.peer.connect(PREFIX + this.code, { label: 'c', reliable: true, serialization: 'json' });
      c.on('open', () => { this.fast = this.peer.connect(PREFIX + this.code, { label: 'i', reliable: false, serialization: 'json' }); c.send({ t: 'hi', v: this.version, who }); });
      c.on('data', m => { if (m?.t === 'lobby') { clearTimeout(t); ok(); } if (m?.t === 'no') { clearTimeout(t); no(Object.assign(new Error(m.why), { type: 'refused', why: String(m.why).slice(0, 120) })); return; } this.fromHost(m); });
      c.on('close', () => { if (!this.gone) { this.leave(); this.on.closed('Der Gastgeber hat den Raum geschlossen.'); } });
    });
    this.fast.on('data', m => this.fromHost(m));
  }
  leave() { this.gone = true; this.peer?.destroy(); }

  // ---- Gastgeber ----
  accept(c) {
    if (c.label === 'i') { c.on('data', m => { const q = this.conns.get(c.peer); if (q) this.fromGuest(q, m); }); c.on('open', () => { const q = this.conns.get(c.peer); if (q) q.fast = c; else c.early = true; this.early ||= new Map(); this.early.set(c.peer, c); }); return; }
    c.on('data', m => {
      let q = this.conns.get(c.peer);
      if (!q) {
        if (m?.t !== 'hi') return; const why = m.v !== this.version ? 'Verschiedene Spielversionen. Bitte tippt beide im Menü auf Aktualisieren.' : this.players.length >= MAX_PLAYERS ? 'Der Raum ist voll.' : this.bracket || this.live ? 'Hier läuft gerade ein Kampf. Versuch es gleich noch einmal.' : null;
        if (why) { c.send({ t: 'no', why }); setTimeout(() => c.close(), 500); return; }
        q = { c, id: this.nextId++, fast: this.early?.get(c.peer) }; this.conns.set(c.peer, q); this.players.push({ id: q.id, ...cleanWho(m.who) }); this.lobby(); return;
      }
      this.fromGuest(q, m);
    });
    c.on('close', () => this.drop(c.peer)); c.on('error', () => this.drop(c.peer));
  }
  drop(peer) {
    const q = this.conns.get(peer); if (!q) return; this.conns.delete(peer); const id = q.id; this.players = this.players.filter(p => p.id !== id);
    if (this.live && (this.live.a.id === id || this.live.b.id === id)) this.forfeit(this.live.a.id === id ? 1 : 0);
    this.lobby();
  }
  fromGuest(q, m) {
    if (!m || typeof m !== 'object') return; const L = this.live, p = L ? (L.a.id === q.id ? 0 : L.b.id === q.id ? 1 : -1) : -1;
    if (m.t === 'in' && p >= 0 && m.m === L.no) { const o = p ? L.a : L.b; this.on.input(p, m); if (o.id !== 0) this.toOne(o.id, m, true); }
    else if (m.t === 'me' && !L && !this.bracket) { const i = this.players.findIndex(x => x.id === q.id); if (i >= 0) { this.players[i] = { id: q.id, ...cleanWho(m.who) }; this.lobby(); } }
    else if (m.t === 'emote') this.emote(m.k, q.id);
    else if (m.t === 'quit' && p >= 0) this.forfeit(1 - p);
  }
  toOne(id, m, fast) { for (const q of this.conns.values()) if (q.id === id) { const c = fast && q.fast?.open ? q.fast : q.c; if (c.open) c.send(m); } }
  all(m) { for (const q of this.conns.values()) if (q.c.open) q.c.send({ ...m, you: q.id }); }
  lobby() { if (!this.isHost) return; this.all({ t: 'lobby', players: this.players, opts: this.opts, bracket: this.bracket, code: this.code }); this.on.update(); }
  setOpts(o) { Object.assign(this.opts, o); this.lobby(); }
  setMe(who) { if (this.isHost) { this.players[0] = { id: 0, ...cleanWho(who) }; this.lobby(); } else if (this.up?.open) this.up.send({ t: 'me', who }); }

  // Zwei Spieler: ein Kampf. Ab drei: Turnier im K.o.-System, alle anderen schauen zu.
  start() {
    if (!this.isHost || this.live || this.players.length < 2) return; if (this.bracket?.champion !== null && this.bracket) this.bracket = null;
    if (this.players.length > 2 && !this.bracket) this.bracket = createBracket(this.players.map(p => p.id));
    let a, b; if (this.bracket) { this.settle(); const m = nextMatch(this.bracket); if (!m) { this.lobby(); return; } a = m.a; b = m.b; } else [a, b] = this.players.map(p => p.id);
    const info = { no: ++this.matchNo, a: this.players.find(p => p.id === a), b: this.players.find(p => p.id === b), seed: 1 + crypto.getRandomValues(new Uint32Array(1))[0] % 1e9, opts: { ...this.opts } };
    this.live = info; this.all({ t: 'match', info, bracket: this.bracket }); this.on.match(info);
  }
  settle() { for (let m; (m = nextMatch(this.bracket)); ) { const A = this.players.some(p => p.id === m.a), B = this.players.some(p => p.id === m.b); if (A && B) return; report(this.bracket, A || !B ? m.a : m.b); } } // wer weg ist, verliert
  finish(winner) { // winner 0 oder 1
    const L = this.live; if (!this.isHost || !L) return; this.live = null; const id = winner ? L.b.id : L.a.id; if (this.bracket) { report(this.bracket, id); this.settle(); }
    this.all({ t: 'result', no: L.no, winner, bracket: this.bracket }); this.on.update(); this.on.result(winner);
  }
  forfeit(winner) { const L = this.live; if (!L) return; this.all({ t: 'forfeit', no: L.no, winner }); this.on.forfeit(winner); this.finish(winner); }
  feed(from, a, b) { for (const q of this.conns.values()) if (this.live && q.id !== this.live.a.id && q.id !== this.live.b.id && q.c.open) q.c.send({ t: 'feed', no: this.live.no, f: from, a, b }); }

  // ---- alle ----
  send(p) { const L = this.live; if (!L) return; const m = { t: 'in', m: L.no, ...p }; if (this.isHost) { const o = L.a.id === 0 ? L.b : L.a; this.toOne(o.id, m, true); } else { const c = this.fast?.open ? this.fast : this.up; if (c?.open) c.send(m); } }
  quit() { if (this.isHost) { const L = this.live; if (L) this.forfeit(L.a.id === 0 ? 1 : 0); } else if (this.up?.open) this.up.send({ t: 'quit' }); }
  emote(k, from = 0) {
    k = Math.floor(k); if (!(k >= 0 && k < EMOTES.length)) return; if (!this.isHost) { if (this.up?.open) this.up.send({ t: 'emote', k }); return; }
    const p = this.players.find(x => x.id === from), now = Date.now(); this.lastEmote ||= {}; if (!p || now - (this.lastEmote[from] || 0) < 900) return; this.lastEmote[from] = now; this.all({ t: 'emote', k, name: p.name }); this.on.emote(p.name, EMOTES[k]);
  }
  fromHost(m) {
    if (!m || typeof m !== 'object') return; if (Number.isInteger(m.you)) this.me = m.you;
    const who = p => ({ id: Number(p?.id) || 0, ...cleanWho(p) }), L = this.live;
    if (m.bracket !== undefined) this.bracket = cleanBracket(m.bracket);
    if (m.t === 'lobby' && Array.isArray(m.players)) { this.players = m.players.slice(0, MAX_PLAYERS).map(who); this.opts = { arena: String(m.opts?.arena), items: !!m.opts?.items, fair: !!m.opts?.fair, rules: cleanRules(m.opts?.rules) }; this.on.update(); }
    else if (m.t === 'match' && m.info) { const i = m.info; this.live = { no: Number(i.no), a: who(i.a), b: who(i.b), seed: Math.floor(Number(i.seed)) || 1, opts: { arena: String(i.opts?.arena), items: !!i.opts?.items, fair: !!i.opts?.fair, rules: cleanRules(i.opts?.rules) } }; this.on.match(this.live); }
    else if (m.t === 'in' && L && m.m === L.no) this.on.input(L.a.id === this.me ? 1 : 0, m);
    else if (m.t === 'feed' && L && m.no === L.no) this.on.feed(m.f, m.a, m.b);
    else if (m.t === 'result') { this.live = null; this.on.update(); this.on.result(m.winner ? 1 : 0); }
    else if (m.t === 'forfeit') this.on.forfeit(m.winner ? 1 : 0);
    else if (m.t === 'emote' && EMOTES[m.k]) this.on.emote(cleanName(m.name), EMOTES[m.k]);
  }
}
const cleanBracket = b => { if (!b || !Array.isArray(b.rounds)) return null; const n = v => Number.isInteger(v) ? v : null; return { rounds: b.rounds.slice(0, 3).map(r => (Array.isArray(r) ? r : []).slice(0, 4).map(m => ({ a: n(m?.a), b: n(m?.b), w: n(m?.w) }))), champion: n(b.champion) }; };
