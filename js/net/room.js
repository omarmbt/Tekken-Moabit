// Raum für 2 bis 8 Freunde. Ein Handy ist Gastgeber, alle anderen sprechen nur mit ihm. Den Transport macht link.js.
// Alles, was von anderen kommt, wird geprüft.
import { Link, randomId } from './link.js';
import { cleanLook } from '../data/looks.js';
import { ELEMENTS } from '../data/elements.js';
import { cleanName, cleanStats } from '../data/profile.js';
import { cleanRules, FIELD } from '../sim/fight.js';
import { MOVES } from '../data/moves.js';
import { createBracket, nextMatch, report } from './bracket.js';

export const GYM_STATES = ['idle', 'walk', 'run', 'crouch', 'block', 'cblock', 'dash', 'jump', 'attack', 'hit', 'airhit', 'down', 'getup', 'bstun', 'fly'];
export const MAX_PLAYERS = 8, EMOTES = ['Stark!', 'Haha!', 'Respekt!', 'Ohaaa!', 'Zu einfach!', 'Nochmal!'];
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), v => LETTERS[v % LETTERS.length]).join('');
export const cleanCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
const cleanWho = o => ({ name: cleanName(o?.name) || 'GAST', look: cleanLook(o?.look), el: ELEMENTS[o?.el] ? o.el : 'fire', stats: cleanStats(o?.stats), level: Math.max(1, Math.min(25, Math.floor(o?.level) || 1)) });

// Nur für Tests: eigener Vermittler über ?vermittler=localhost:9001, mit &umweg=1 ohne direkte Verbindung
const local = () => { const q = new URLSearchParams(location.search), m = /^(localhost|127\.0\.0\.1):(\d+)$/.exec(q.get('vermittler') || ''); return { ...(m ? { brokers: [`ws://${m[1]}:${m[2]}`] } : {}), ...(q.has('umweg') ? { rtc: null } : {}) }; };
// Dieselbe Kennung nach dem Neuladen, damit man in den Raum zurückfindet
const myId = () => { try { let i = sessionStorage.getItem('geraet'); if (!/^[a-f0-9]{12}$/.test(i || '')) sessionStorage.setItem('geraet', i = randomId()); return i; } catch { return randomId(); } };

export class Room {
  // on: update(), match(info), input(p, paket), feed(from, a, b), emote(name, text), forfeit(winner), closed(text)
  constructor(on, version) { this.on = on; this.version = version; this.players = []; this.opts = { arena: 'platz', items: true, fair: true, rules: cleanRules(null) }; this.bracket = null; this.live = null; this.ready = new Set(); this.count = 0; this.places = new Map(); this.me = 0; this.conns = new Map(); this.matchNo = 0; }
  get isHost() { return this.host === true; }
  get link() { return location.origin + location.pathname + location.search + '#raum=' + this.code; }

  async open(who) { this.host = true; this.nextId = 1; this.players = [{ id: 0, ...cleanWho(who) }]; this.code = newCode(); await this.connect('gast0'); this.on.update(); }
  async connect(id) {
    const l = this.link_ = new Link({ code: this.code, id, ...local(), on: { msg: (from, m) => this.isHost ? this.accept(from, m) : from === 'gast0' && this.fromHost(m), state: () => this.on.update(), beat: () => this.watch() } }); if (!this.isHost) l.only = 'gast0';
    this.woke = () => { if (!document.hidden) l.wake(); }; document.addEventListener('visibilitychange', this.woke); addEventListener('online', this.woke); await l.start();
  }
  // Beitreten: so lange anklopfen, bis der Gastgeber antwortet. Er darf zwischendurch in einer anderen App sein.
  async join(code, who) {
    this.host = false; this.code = cleanCode(code); await this.connect(myId()); const l = this.link_, t0 = Date.now(); l.send('gast0', { t: 'hi', v: this.version, who });
    await new Promise((ok, no) => { this.joined = ok; this.refused = why => no(Object.assign(new Error(why), { type: 'refused', why })); this.knock = () => { const s = (Date.now() - t0) / 1000; if (s > 5) this.on.status?.('Warte auf den Gastgeber. Er muss das Spiel geöffnet haben …'); if (s > 120) no(Object.assign(new Error('stumm'), { type: 'peer-unavailable' })); }; });
    this.joined = this.knock = null; l.shortcut('gast0');
  }
  leave() { if (this.gone) return; this.gone = true; clearInterval(this.counter); document.removeEventListener('visibilitychange', this.woke); removeEventListener('online', this.woke); const l = this.link_; if (!l) return; if (l.key) { if (this.isHost) this.all({ t: 'bye' }); else l.send('gast0', { t: 'bye' }); } setTimeout(() => l.close(), 900); }
  // Wer lange nichts von sich hören lässt, ist weg
  watch() { if (this.gone) return; if (this.isHost) { for (const [p] of [...this.conns]) if (this.link_.silent(p) > (this.live ? 25000 : 100000)) this.drop(p); } else if (this.knock) this.knock(); else if (this.players.length && this.link_.silent('gast0') > 100000) { this.leave(); this.on.closed('Der Gastgeber ist nicht mehr erreichbar.'); } }
  away(id) { const l = this.link_; if (this.isHost) for (const [p, q] of this.conns) if (q.id === id) return l.silent(p) > 9000; return !this.isHost && id === 0 && l?.silent('gast0') > 9000; }
  get direct() { return this.link_ && (this.isHost ? [...this.conns.keys()].every(p => this.link_.direct(p)) : this.link_.direct('gast0')); }

  // ---- Gastgeber ----
  accept(peer, m) {
    if (this.gone) return; const q = this.conns.get(peer); if (m?.t === 'bye') { this.drop(peer); return; } if (m?.t !== 'hi') { if (q) this.fromGuest(q, m); return; }
    if (q) { const i = this.players.findIndex(x => x.id === q.id); if (this.live && [this.live.a.id, this.live.b.id].includes(q.id)) this.forfeit(this.live.a.id === q.id ? 1 : 0); if (i >= 0) this.players[i] = { id: q.id, ...cleanWho(m.who) }; this.lobby(); return; } // zurück nach dem Neuladen
    const why = m.v !== this.version ? `Verschiedene Versionen: Der Raum hat ${this.version}, du hast ${String(m.v).slice(0, 8)}. Bitte beide im Menü auf Aktualisieren tippen.` : this.players.length >= MAX_PLAYERS ? 'Der Raum ist voll.' : this.bracket || this.live ? 'Hier läuft gerade ein Kampf. Versuch es gleich noch einmal.' : null;
    if (why) { this.link_.send(peer, { t: 'no', why }); return; }
    const n = { id: this.nextId++ }; this.conns.set(peer, n); this.players.push({ id: n.id, ...cleanWho(m.who) }); this.lobby();
  }
  drop(peer) {
    const q = this.conns.get(peer); if (!q) return; this.conns.delete(peer); setTimeout(() => { if (!this.conns.has(peer)) this.link_.forget(peer); }, 3000); const id = q.id; this.ready.delete(id); this.places.delete(id); this.players = this.players.filter(p => p.id !== id);
    if (this.live && (this.live.a.id === id || this.live.b.id === id)) this.forfeit(this.live.a.id === id ? 1 : 0);
    this.lobby();
  }
  fromGuest(q, m) {
    if (!m || typeof m !== 'object') return; const L = this.live, p = L ? (L.a.id === q.id ? 0 : L.b.id === q.id ? 1 : -1) : -1;
    if (m.t === 'gy') { if (this.ready.has(q.id) && !L) { this.places.set(q.id, [q.id, ...cleanPlace(m.d)]); } return; } if (m.t === 'gh') { this.gymHit(m.to, m, q.id); return; }
    if (m.t === 'ready') { this.setReady(!!m.v, q.id); return; } if (m.t === 'bag') { this.bagScore(m.n, q.id); return; }
    if (m.t === 'in' && p >= 0 && m.m === L.no) { const o = p ? L.a : L.b; this.on.input(p, m); if (o.id !== 0) this.toOne(o.id, m, true); }
    else if (m.t === 'me' && !L && !this.bracket) { const i = this.players.findIndex(x => x.id === q.id); if (i >= 0) { this.players[i] = { id: q.id, ...cleanWho(m.who) }; this.lobby(); } }
    else if (m.t === 'emote') this.emote(m.k, q.id);
    else if (m.t === 'quit' && p >= 0) this.forfeit(1 - p);
  }
  toOne(id, m, fast) { for (const [p, q] of this.conns) if (q.id === id) this.link_.send(p, m, fast); }
  all(m) { for (const [p, q] of this.conns) this.link_.send(p, { ...m, you: q.id }); }
  up(m, fast) { this.link_?.send('gast0', m, fast); }
  lobby() { if (!this.isHost) return; this.all({ t: 'lobby', players: this.players, ready: [...this.ready], opts: this.opts, bracket: this.bracket, code: this.code }); this.on.update(); this.checkReady(); }
  // ---- Warteraum: alle tippen auf Bereit, dann zählt der Gastgeber herunter ----
  setReady(v, id = this.me) { if (!this.isHost) { this.up({ t: 'ready', v }); return; } if (v) this.ready.add(id); else { this.ready.delete(id); this.places.delete(id); } this.lobby(); }
  checkReady() {
    if (!this.isHost) return; const all = !this.live && this.players.length > 1 && this.players.every(p => this.ready.has(p.id)); if (all === !!this.count) return; clearInterval(this.counter); this.count = 0; const say = () => { this.all({ t: 'count', n: this.count }); this.on.count(this.count); };
    if (!all) { say(); return; } this.count = 10; say(); this.counter = setInterval(() => { if (this.gone) { clearInterval(this.counter); return; } if (--this.count > 0) { say(); return; } clearInterval(this.counter); this.count = 0; say(); this.start(); }, 1000);
  }
  // Gym: jeder rechnet seine eigene Figur und meldet, wo sie ist. Der Gastgeber verteilt alles gesammelt.
  gymSend(d) { if (!this.isHost) { this.up({ t: 'gy', d }, true); return; } this.places.set(0, [0, ...d]); const l = [...this.places.values()]; this.on.gym(l); for (const [p, q] of this.conns) if (this.ready.has(q.id)) this.link_.send(p, { t: 'gy', l: l.filter(a => a[0] !== q.id) }, true); }
  // Treffer beim Sparring: der Getroffene taumelt, verliert aber nichts
  gymHit(to, m, from = this.me) { if (!this.isHost) { this.up({ t: 'gh', to, m: m.move, x: m.fx, z: m.fz }); return; } const h = m.move ? m : cleanHit(m); if (to === 0 && from !== 0) this.on.hit(h); else if (this.ready.has(to)) this.toOne(to, { t: 'gh', m: h.move, x: h.fx, z: h.fz }); }
  bagScore(n, id = this.me) { n = Math.max(0, Math.min(99999, Math.floor(n) || 0)); if (!this.isHost) { this.up({ t: 'bag', n }); return; } const p = this.players.find(x => x.id === id), text = `${p?.name}: ${n} Schaden am Boxsack`; this.all({ t: 'note', text }); this.on.note(text); }
  setOpts(o) { Object.assign(this.opts, o); this.lobby(); }
  setMe(who) { if (this.isHost) { this.players[0] = { id: 0, ...cleanWho(who) }; this.lobby(); } else this.up({ t: 'me', who }); }

  // Zwei Spieler: ein Kampf. Ab drei: Turnier im K.o.-System, alle anderen schauen zu.
  start() {
    if (!this.isHost || this.live || this.players.length < 2) return; clearInterval(this.counter); this.count = 0; this.ready.clear(); this.places.clear(); if (this.bracket?.champion !== null && this.bracket) this.bracket = null;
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
  feed(from, a, b) { for (const [p, q] of this.conns) if (this.live && q.id !== this.live.a.id && q.id !== this.live.b.id) this.link_.send(p, { t: 'feed', no: this.live.no, f: from, a, b }); }

  // ---- alle ----
  send(p) { const L = this.live; if (!L) return; const m = { t: 'in', m: L.no, ...p }; if (this.isHost) { const o = L.a.id === 0 ? L.b : L.a; this.toOne(o.id, m, true); } else this.up(m, true); }
  quit() { if (this.isHost) { const L = this.live; if (L) this.forfeit(L.a.id === 0 ? 1 : 0); } else this.up({ t: 'quit' }); }
  emote(k, from = 0) {
    k = Math.floor(k); if (!(k >= 0 && k < EMOTES.length)) return; if (!this.isHost) { this.up({ t: 'emote', k }); return; }
    const p = this.players.find(x => x.id === from), now = Date.now(); this.lastEmote ||= {}; if (!p || now - (this.lastEmote[from] || 0) < 900) return; this.lastEmote[from] = now; this.all({ t: 'emote', k, name: p.name }); this.on.emote(p.name, EMOTES[k]);
  }
  fromHost(m) {
    if (!m || typeof m !== 'object' || this.gone) return; if (Number.isInteger(m.you)) this.me = m.you;
    if (m.t === 'no') { this.refused?.(String(m.why).slice(0, 140)); return; } if (m.t === 'bye') { this.leave(); this.on.closed('Der Gastgeber hat den Raum geschlossen.'); return; }
    const who = p => ({ id: Number(p?.id) || 0, ...cleanWho(p) }), L = this.live;
    if (m.bracket !== undefined) this.bracket = cleanBracket(m.bracket);
    if (m.t === 'count') { this.count = Math.max(0, Math.min(9, Math.floor(m.n) || 0)); this.on.count(this.count); return; } if (m.t === 'note') { this.on.note(String(m.text).slice(0, 60)); return; }
    if (m.t === 'gy') { if (Array.isArray(m.l)) this.on.gym(m.l.slice(0, 8).map(a => [Number(a?.[0]) || 0, ...cleanPlace(a?.slice?.(1))])); return; } if (m.t === 'gh') { this.on.hit(cleanHit(m)); return; }
    if (m.t === 'lobby' && Array.isArray(m.players)) { this.ready = new Set((Array.isArray(m.ready) ? m.ready : []).filter(Number.isInteger).slice(0, 8)); this.players = m.players.slice(0, MAX_PLAYERS).map(who); this.opts = { arena: String(m.opts?.arena), items: !!m.opts?.items, fair: !!m.opts?.fair, rules: cleanRules(m.opts?.rules) }; this.joined?.(); this.on.update(); }
    else if (m.t === 'match' && m.info) { const i = m.info; this.live = { no: Number(i.no), a: who(i.a), b: who(i.b), seed: Math.floor(Number(i.seed)) || 1, opts: { arena: String(i.opts?.arena), items: !!i.opts?.items, fair: !!i.opts?.fair, rules: cleanRules(i.opts?.rules) } }; this.on.match(this.live); }
    else if (m.t === 'in' && L && m.m === L.no) this.on.input(L.a.id === this.me ? 1 : 0, m);
    else if (m.t === 'feed' && L && m.no === L.no) this.on.feed(m.f, m.a, m.b);
    else if (m.t === 'result') { this.live = null; this.on.update(); this.on.result(m.winner ? 1 : 0); }
    else if (m.t === 'forfeit') this.on.forfeit(m.winner ? 1 : 0);
    else if (m.t === 'emote' && EMOTES[m.k]) this.on.emote(cleanName(m.name), EMOTES[m.k]);
  }
}
// Gym: Ort und Bewegung eines Spielers als kurze Liste [x, y, z, blickX, blickZ, zustand, schritt, schlag, stun]
const MV = Object.keys(MOVES), num = (v, a, b) => Math.max(a, Math.min(b, Number(v) || 0)), cleanPlace = a => { a = Array.isArray(a) ? a : []; return [num(a[0], -FIELD.x, FIELD.x), num(a[1], 0, 6), num(a[2], -FIELD.z, FIELD.z), num(a[3], -1, 1), num(a[4], -1, 1), GYM_STATES[a[5] | 0] ? a[5] | 0 : 0, num(a[6], 0, 9999), MV[a[7] | 0] ? a[7] | 0 : 0, num(a[8], 0, 90)]; };
const cleanHit = m => ({ move: MV.includes(m.m) ? m.m : 'faust_jab', fx: num(m.x, -1, 1), fz: num(m.z, -1, 1) });
export const moveNo = id => Math.max(0, MV.indexOf(id)), moveOf = n => MV[n];
const cleanBracket = b => { if (!b || !Array.isArray(b.rounds)) return null; const n = v => Number.isInteger(v) ? v : null; return { rounds: b.rounds.slice(0, 3).map(r => (Array.isArray(r) ? r : []).slice(0, 4).map(m => ({ a: n(m?.a), b: n(m?.b), w: n(m?.w) }))), champion: n(b.champion) }; };
