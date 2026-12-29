// Spielerkonto ohne Anmeldung: Punkte, Freundesliste, Einladungen.
// Jeder Spieler hat einen Schlüssel auf seinem Gerät. Damit unterschreibt er kleine Einträge, die auf freien Weiterleitern (Nostr) liegen bleiben.
// Öffentlich sichtbar sind Spitzname, Punkte, Siege, Niederlagen und wer mit wem befreundet ist. Einladungen sind verschlüsselt.
// Ohne eigenen Server gilt: Punkte zählt jedes Gerät selbst. Wer am Programm schraubt, kann schummeln.
import { RELAYS, newKey, keyFrom, secretOf, toHex, isKey, verify, shared, eventId, makeEvent } from './nostr.js';
import { cleanName } from '../data/profile.js';
import { powerOf, BASE } from '../data/power.js';
import { cleanSack } from '../sim/sandsack.js';
import { cleanKonter } from '../sim/konterspiel.js';
import { cleanWelt } from '../data/welt.js';
import { cleanLook } from '../data/looks.js';
import { elOf } from '../data/elements.js';
import { cleanWho } from './room.js';
import { DA } from './da.js';

const KIND = 30078, START = 1000, MAX = 4000, FRIENDS = 60, RING = 600; // KIND: Einträge, von denen immer nur der neueste zählt. RING: so lange gilt eine Einladung (Sekunden)
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', enc = new TextEncoder(), dec = new TextDecoder();
const int = (v, a, b) => Math.max(a, Math.min(b, Math.floor(Number(v)) || 0)), now = () => Math.floor(Date.now() / 1000);
const b64 = d => btoa(String.fromCharCode(...d)), raw = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

// Freundescode: die ersten 40 Bit des öffentlichen Schlüssels als 8 Zeichen. So lässt sich ein gefundener Eintrag gegen den Code prüfen.
export const codeOf = pub => { let n = BigInt('0x' + pub.slice(0, 10)), s = ''; for (let i = 0; i < 8; i++, n >>= 5n) s = LETTERS[Number(n & 31n)] + s; return s; };
export const cleanFriendCode = c => String(c ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
export const cleanPoints = v => v === undefined || v === null ? START : int(v, 100, MAX);
// Faire Punkte (Elo): gegen Stärkere gewinnt man viel, gegen Schwächere wenig. Beim Verlieren umgekehrt.
export function delta(mine, other, won) { const expect = 1 / (1 + 10 ** ((other - mine) / 400)); return won ? Math.max(1, Math.round(32 * (1 - expect))) : -Math.max(1, Math.round(32 * expect)); }
// Wie stark war die Gegenseite? Liefert null, wenn dort nur Computer spielten: die zählen nicht für die Rangliste.
// extra = Zuschlag für Kampfkraft (Rito, Level): Wer mit dem stärkeren Kämpfer gewinnt, bekommt weniger Punkte, wer gegen ihn gewinnt, mehr. Probekämpfe Computer gegen
// Computer ergaben rund 3 Punkte je Kampfkraft, bei Menschen zählt Können mehr, darum 2. 0 schaltet es ab. Sind „alle gleich“ eingestellt, gilt es nicht.
export const HANDICAP = 2, extraOf = q => HANDICAP * (powerOf(q) - BASE);
export function foes(p, me, extra = () => 0) { const L = p.filter((_, i) => i % 2 !== me % 2); return L.every(q => q.bot) ? null : Math.round(L.reduce((a, q) => a + (q.bot ? START : cleanPoints(q.pts)) + extra(q), 0) / L.length); }

// Leitung zu den Weiterleitern: abonnieren, veröffentlichen, bei Abbruch neu verbinden
export class Pool {
  constructor(urls, onEvent, onState) { Object.assign(this, { onEvent, onState, subs: new Map(), out: new Map() }); this.nodes = urls.map(url => ({ url, wait: 1000, ok: false, got: new Set(), done: new Set() })); for (const n of this.nodes) this.open(n); }
  get online() { return this.nodes.some(n => n.ok); }
  tell(n, m) { if (n.ok && n.ws.readyState === 1) n.ws.send(JSON.stringify(m)); }
  open(n) {
    if (this.closed) return; let ws; try { ws = n.ws = new WebSocket(n.url); } catch { return; }
    ws.onopen = () => { if (n.ws !== ws) return; n.ok = true; n.wait = 1000; n.done.clear(); for (const [id, f] of this.subs) this.tell(n, ['REQ', id, f]); for (const e of this.out.values()) if (!n.got.has(e.id)) this.tell(n, ['EVENT', e]); this.onState(); };
    ws.onmessage = e => { let d; try { d = JSON.parse(e.data); } catch { return; } if (!Array.isArray(d)) return; if (d[0] === 'EVENT' && this.subs.has(d[1])) this.onEvent(d[2], d[1]); else if (d[0] === 'OK' && d[2]) { n.got.add(d[1]); this.onState(); } else if (d[0] === 'EOSE' || d[0] === 'CLOSED') { n.done.add(d[1]); this.onState(); } };
    ws.onclose = () => { if (n.ws !== ws) return; n.ok = false; this.onState(); if (!this.closed) setTimeout(() => { if (n.ws === ws) this.open(n); }, n.wait = Math.min(60000, n.wait * 2)); }; ws.onerror = () => ws.close();
  }
  sub(id, filter) { const same = JSON.stringify(this.subs.get(id)) === JSON.stringify(filter); if (same) return; this.subs.set(id, filter); for (const n of this.nodes) { n.done.delete(id); this.tell(n, ['REQ', id, filter]); } }
  unsub(id) { if (this.subs.delete(id)) for (const n of this.nodes) this.tell(n, ['CLOSE', id]); }
  finished(id) { const L = this.nodes.filter(n => n.ok); return L.length > 0 && L.every(n => n.done.has(id)); }
  publish(e) { this.out.set(e.pubkey + e.tags.find(t => t[0] === 'd')[1], e); for (const n of this.nodes) this.tell(n, ['EVENT', e]); }
  saved(id) { return this.nodes.some(n => n.got.has(id)); }
  wake() { for (const n of this.nodes) if (!n.ok || n.ws.readyState > 1) { const w = n.ws; n.ws = null; n.ok = false; n.wait = 1000; try { w?.close(); } catch { /* egal */ } this.open(n); } }
  close() { this.closed = true; for (const n of this.nodes) try { n.ws?.close(); } catch { /* egal */ } }
}

// Gespeicherte und fremde Daten immer hierdurch
const cleanRel = o => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, v]) => isKey(k) && ['yes', 'no', 'x'].includes(v?.s)).slice(0, 300).map(([k, v]) => [k, { s: v.s, at: int(v.at, 0, 4e9), name: cleanName(v.name) }]));
export function cleanAccount(o) {
  if (!o || !isKey(o.d)) return null; try { keyFrom(o.d); } catch { return null; }
  return { d: o.d, name: cleanName(o.name) || 'GAST', pts: cleanPoints(o.pts), won: int(o.won, 0, 1e6), lost: int(o.lost, 0, 1e6), sack: cleanSack(o.sack), konter: cleanKonter(o.konter), at: int(o.at, 0, 4e9), rel: cleanRel(o.rel) };
}

export class Konto {
  // on: change(), ring({ name, code, pub }), busy() -> true, solange gekämpft wird. app trennt Testdaten vom echten Spiel.
  constructor({ on = {}, urls = RELAYS, app = 'tekken-moabit', box = globalThis.localStorage, version = '' } = {}) { Object.assign(this, { on, urls, app, box, version, me: null, cards: new Map(), theirs: new Map(), rung: new Map(), queue: [], worlds: new Map(), known: new Set(), secrets: new Map(), ghosts: new Map() }); let o = null; try { o = cleanAccount(JSON.parse(box.getItem('konto'))); } catch { /* privat */ } if (o) this.use(o); }
  use(o) { this.me = o; this.key = keyFrom(o.d); this.pub = toHex(this.key.pub); this.code = codeOf(this.pub); this.post = { pub: this.pub, sig: '', to: [] }; try { const q = JSON.parse(this.box.getItem('geistpost')); if (q?.pub === this.pub && Array.isArray(q.to)) this.post = { pub: q.pub, sig: String(q.sig), to: q.to.filter(isKey) }; } catch { /* leer */ } }
  store() { try { this.box.setItem('konto', JSON.stringify(this.me)); } catch { /* privat */ } }
  get active() { return !!this.me; }
  get online() { return !!this.pool?.online; }
  changed() { clearTimeout(this.soon); this.soon = setTimeout(() => this.on.change?.(), 60); }

  // ---- Mitmachen, umziehen, Name ----
  create(name) { if (this.me) return; const k = newKey(); this.use({ d: secretOf(k), name: cleanName(name) || 'GAST', pts: START, won: 0, lost: 0, sack: 0, konter: 0, at: 0, rel: {} }); this.store(); this.connect(); this.card(); }
  rename(name) { name = cleanName(name); if (!this.me || !name || name === this.me.name) return; this.me.name = name; this.card(); for (const [p, r] of Object.entries(this.me.rel)) if (r.s === 'yes') this.relate(p, 'yes', r.name); }
  adopt(o) { o = cleanAccount(o); if (!o) return false; this.close(); this.use(o); this.store(); this.connect(); this.changed(); return true; } // aus dem Sicherungslink
  export() { const m = this.me; return m && { ...m, rel: Object.fromEntries(Object.entries(m.rel).filter(([, r]) => r.s === 'yes')) }; }

  // ---- Leitung ----
  connect() {
    if (!this.me || this.pool) return; const t = this.app; this.pool = new Pool(this.urls, e => this.push(e), () => { this.changed(); this.heal(); }); this.healed = false; this.found = new Set(); this.alt = []; this.buch = new Set(); this.weltLoad();
    this.pool.sub('ich', { kinds: [KIND], authors: [this.pub], limit: 200 }); this.pool.sub('post', { kinds: [KIND], '#p': [this.pub], '#t': [t + '-freund', t + '-ruf', t + '-geist'], limit: 300 }); this.pool.sub('da', { kinds: [DA], '#p': [this.pub], '#t': [t + '-da'], limit: 0 }); this.watchFriends();
  }
  watchFriends() { const L = this.friends().map(f => f.pub).sort(); if (!this.pool) return; if (L.length) this.pool.sub('karten', { kinds: [KIND], authors: L, '#t': [this.app + '-rang'], limit: L.length }); else this.pool.unsub('karten'); if (L.length) this.pool.sub('welten', { kinds: [KIND], authors: L, '#t': [this.app + '-welt'], limit: L.length }); else this.pool.unsub('welten'); }
  close() { this.pool?.close(); this.pool = null; this.cards.clear(); this.worlds.clear(); this.ghosts.clear(); this.theirs.clear(); this.known.clear(); this.queue = []; }
  wake() { this.pool?.wake(); }

  // Eingang: erst grob prüfen, dann die Unterschrift. Während eines Kampfs wartet die Prüfung, damit nichts ruckelt.
  push(e) {
    if (e?.kind === DA) { if (isKey(e.id) && !this.known.has(e.id) && isKey(e.pubkey)) { this.known.add(e.id); this.da?.hoer(e); } return; } // Lebenszeichen, siehe da.js
    if (!e || typeof e !== 'object' || !isKey(e.id) || this.known.has(e.id) || !isKey(e.pubkey) || e.kind !== KIND || !/^[0-9a-f]{128}$/.test(e.sig) || !Number.isInteger(e.created_at) || e.created_at > now() + 600 || typeof e.content !== 'string' || e.content.length > 2000 || !Array.isArray(e.tags) || e.tags.length > 12) return;
    this.known.add(e.id); if (this.known.size > 3000) this.known.delete(this.known.values().next().value); if (Array.isArray(e.tags[0]) && e.tags[0][1] === this.app + ':ruf:' + this.pub && this.isFriend(e.pubkey)) { this.take(e).catch(() => {}); return; } /* Einladung vom Freund: Die Verschlüsselung ist schon der Nachweis, sie darf auch mitten im Kampf ankommen */ if (this.queue.length < 600) this.queue.push(e); this.work();
  }
  async work() {
    if (this.working) return; this.working = true;
    try { while (this.queue.length) { if (this.on.busy?.()) { await new Promise(r => setTimeout(r, 1000)); continue; } const e = this.queue.shift(); try { const id = await eventId(e); if (toHex(id) === e.id && await verify(e.pubkey, id, e.sig)) await this.take(e); } catch { /* kaputter Eintrag */ } await new Promise(r => setTimeout(r)); } } finally { this.working = false; } this.heal();
  }
  async take(e) {
    if (!this.me) return; const d = String(e.tags.find(t => t?.[0] === 'd')?.[1] ?? ''), a = this.app + ':', from = e.pubkey, mine = from === this.pub; if (!d.startsWith(a)) return; const [what, to] = d.slice(a.length).split(':');
    if (what === 'karte') {
      const o = JSON.parse(e.content), c = { pub: from, at: e.created_at, name: cleanName(o.n) || 'GAST', pts: cleanPoints(o.p), won: int(o.w, 0, 1e6), lost: int(o.l, 0, 1e6), sack: cleanSack(o.b), konter: cleanKonter(o.k) };
      if (mine) { this.found.add('karte'); if (c.at > this.me.at) { Object.assign(this.me, { name: c.name, pts: c.pts, won: c.won, lost: c.lost, sack: Math.max(c.sack, this.me.sack || 0), konter: Math.max(c.konter, this.me.konter || 0), at: c.at }); this.store(); } } else if (!(this.cards.get(from)?.at >= c.at)) this.cards.set(from, c);
    } else if (what === 'welt') this.weltTake(e, mine);
    else if (what === 'geist') { if (mine) this.found.add('geist:' + to); else if (to === this.pub && !(this.ghosts.get(from)?.at >= e.created_at) && (this.ghosts.has(from) || this.ghosts.size < 200)) this.ghosts.set(from, { ...cleanWho(JSON.parse(await this.open(from, e.content))), at: e.created_at }); }
    else if (what === 'freund') {
      const o = JSON.parse(e.content), s = ['yes', 'no', 'x'].includes(o.s) ? o.s : 'no';
      if (mine) { this.found.add(to); if (isKey(to) && !(this.me.rel[to]?.at >= e.created_at)) { this.me.rel[to] = { s, at: e.created_at, name: cleanName(o.f) }; this.store(); this.watchFriends(); } }
      else if (to === this.pub && !(this.theirs.get(from)?.at >= e.created_at)) { this.theirs.set(from, { s, at: e.created_at, name: cleanName(o.n) || 'GAST' }); const r = this.me.rel[from]; if (s === 'no' && r?.s === 'yes' && e.created_at > r.at) this.relate(from, 'x', r.name); this.watchFriends(); } // der andere hat die Freundschaft beendet
    } else if (what === 'ruf' && to === this.pub && !mine) {
      if (now() - e.created_at > RING || this.rung.get(from) >= e.created_at || !this.isFriend(from)) return; this.rung.set(from, e.created_at); const o = JSON.parse(await this.open(from, e.content)); if (/^[A-Z0-9]{6}$/.test(o.c) && o.v === from.slice(0, 16)) this.on.ring?.({ pub: from, name: this.nameOf(from), code: o.c, until: e.created_at + RING });
    } else return;
    this.changed();
  }

  // ---- Senden ----
  async send(tags, content, at) { const e = await makeEvent(this.key, KIND, tags, content, at); this.pool?.publish(e); return e.id; }
  card() { const m = this.me; m.at = Math.max(now(), m.at + 1); this.store(); this.changed(); return this.send([['d', this.app + ':karte'], ['t', this.app + '-rang'], ['t', this.app + '-' + this.code]], JSON.stringify({ n: m.name, p: m.pts, w: m.won, l: m.lost, b: m.sack || 0, k: m.konter || 0 }), m.at); }
  relate(pub, s, name = '') { const r = this.me.rel[pub] = { s, at: Math.max(now(), (this.me.rel[pub]?.at || 0) + 1, (this.theirs.get(pub)?.at || 0) + 1), name: cleanName(name) || this.nameOf(pub) }; this.store(); this.watchFriends(); this.changed(); return this.send([['d', this.app + ':freund:' + pub], ['p', pub], ['t', this.app + '-freund']], JSON.stringify({ s, n: this.me.name, f: r.name }), r.at); }
  // Weiterleiter dürfen alte Einträge vergessen. Was beim Start dort fehlt, wird einmal neu geschickt.
  heal() { if (this.healed) { this.geistPost(); return; } if (!this.me || !this.pool?.finished('ich') || this.queue.length || this.working) return; this.healed = true; if (!this.found.has('karte')) this.card(); if (!this.found.has('welt')) this.on.welt?.(null); for (const w of this.worlds.values()) if (this.alt.includes(w.roh.id) && this.weltFreund(w.pub)) this.pool.publish(w.roh); for (const [p, r] of Object.entries(this.me.rel)) if (r.s === 'yes' && !this.found.has(p)) this.relate(p, 'yes', r.name); this.post.to = this.post.to.filter(p => this.found.has('geist:' + p)); this.geistPost(); }

  // ---- Schattentore: das gemeinsame Buch der Welt. Jeder schreibt nur seinen eigenen Eintrag, daraus rechnet jedes Gerät dieselbe Welt aus (zusammen in data/welt.js). ----
  // Die unterschriebenen Einträge der Freunde merkt sich das Gerät und reicht sie nach, falls die Weiterleiter sie vergessen haben. So hält jeder die Welt der anderen mit am Leben.
  welt(w, look, el) { if (!this.me) return null; this.weltAt = Math.max(now(), (this.weltAt || 0) + 1); return this.send([['d', this.app + ':welt'], ['t', this.app + '-welt']], JSON.stringify({ n: this.me.name, x: w.xp, l: w.licht, s: w.stufe, z: w.zu, p: w.pkt, k: w.siege, r: w.nr, f: w.fahne, a: look, e: el }), this.weltAt); }
  weltTake(e, mine) {
    const o = JSON.parse(e.content), w = cleanWelt({ xp: o.x, licht: o.l, stufe: o.s, zu: o.z, pkt: o.p, siege: o.k, nr: o.r, fahne: o.f }); if (mine) { this.found.add('welt'); this.weltAt = Math.max(this.weltAt || 0, e.created_at); this.on.welt?.(w); return; } // von meinem anderen Gerät
    if (this.worlds.get(e.pubkey)?.at >= e.created_at) return; this.worlds.set(e.pubkey, { ...w, at: e.created_at, pub: e.pubkey, name: cleanName(o.n) || 'GAST', look: cleanLook(o.a), el: elOf(o.e), roh: e }); clearTimeout(this.weltT); this.weltT = setTimeout(() => this.weltKeep(), 1500);
  }
  weltKeep() { try { this.box.setItem('weltbuch', JSON.stringify(this.welten().slice(0, FRIENDS).map(w => w.roh))); } catch { /* voll oder privat */ } }
  weltLoad() { try { for (const e of JSON.parse(this.box.getItem('weltbuch')) || []) if (isKey(e?.pubkey) && this.me.rel[e.pubkey]?.s === 'yes') { this.alt.push(e.id); this.buch.add(e.pubkey); this.push(e); } } catch { /* leer */ } }
  // Aus dem eigenen Buch zählt ein Freund auch dann, wenn gerade keine Verbindung besteht
  weltFreund(pub) { return this.isFriend(pub) || this.buch.has(pub) && this.me.rel[pub]?.s === 'yes' && !this.theirs.has(pub); }
  welten() { return this.me ? [...this.worlds.values()].filter(w => this.weltFreund(w.pub)).sort((a, b) => b.xp - a.xp || (a.pub < b.pub ? -1 : 1)) : []; }

  // ---- Freunde ----
  nameOf(pub) { return this.cards.get(pub)?.name || this.theirs.get(pub)?.name || this.me.rel[pub]?.name || 'GAST'; }
  isFriend(pub) { return this.me?.rel[pub]?.s === 'yes' && this.theirs.get(pub)?.s === 'yes'; }
  state(pub) { if (pub === this.pub) return 'ich'; const a = this.me?.rel[pub]?.s, b = this.theirs.get(pub)?.s; return a === 'yes' ? b === 'yes' ? 'freund' : 'gesendet' : b === 'yes' && a !== 'no' ? 'anfrage' : ''; }
  list(state) { if (!this.me) return []; const all = new Set([...Object.keys(this.me.rel), ...this.theirs.keys()]); return [...all].filter(p => this.state(p) === state).map(pub => ({ pub, name: this.nameOf(pub), ...(this.cards.get(pub) || {}) })).sort((a, b) => a.name.localeCompare(b.name)); }
  friends() { return this.list('freund'); }
  get full() { return Object.values(this.me.rel).filter(r => r.s === 'yes').length >= FRIENDS; }
  // Anfrage senden oder annehmen ist dasselbe: Sagen beide ja, sind sie Freunde.
  ask(pub, name) { if (!this.me || !isKey(pub) || pub === this.pub || this.me.rel[pub]?.s === 'yes') return false; if (this.full) return false; this.relate(pub, 'yes', name); return true; }
  drop(pub) { this.relate(pub, 'no', this.nameOf(pub)); }
  async find(code, ms = 8000) { // Spieler zu einem Freundescode, null = nicht gefunden
    code = cleanFriendCode(code); if (code.length !== 8 || !this.pool) return null; const hit = () => [...this.cards.values()].find(c => codeOf(c.pub) === code), t0 = Date.now(); this.pool.sub('suche', { kinds: [KIND], '#t': [this.app + '-' + code], limit: 5 });
    for (;;) { const c = hit(); if (c || Date.now() - t0 > ms || this.pool?.finished('suche') && !this.queue.length && !this.working && Date.now() - t0 > 1500) { this.pool?.unsub('suche'); return c || null; } await new Promise(r => setTimeout(r, 100)); }
  }

  // ---- Freundes-Geist: der eigene Kämpfer liegt für jeden Freund verschlüsselt bereit, damit der auch dann gegen ihn kämpfen kann, wenn man selbst nicht da ist ----
  // o = Kämpfer wie für den Raum (cleanWho), sig = woran man eine echte Änderung erkennt. Verschickt wird nur, was der Freund noch nicht hat.
  geist(o, sig = JSON.stringify(o)) { this.mein = { o, sig }; this.geistPost(); }
  async geistPost() {
    if (!this.me || !this.mein || !this.healed || !this.online) return; const { o, sig } = this.mein; if (this.post.sig !== sig) this.post = { pub: this.pub, sig, to: [] }; const P = this.post, L = this.friends().filter(f => !P.to.includes(f.pub)); if (!L.length) return; P.to.push(...L.map(f => f.pub));
    for (const f of L) try { this.geistAt = Math.max(now(), (this.geistAt || 0) + 1); await this.send([['d', this.app + ':geist:' + f.pub], ['p', f.pub], ['t', this.app + '-geist']], await this.seal(f.pub, o), this.geistAt); } catch { P.to = P.to.filter(p => p !== f.pub); }
    try { if (this.post === P) this.box.setItem('geistpost', JSON.stringify(P)); } catch { /* voll oder privat */ }
  }
  // Freunde, deren Kämpfer da ist. Wer noch keinen Geist geschickt hat, aber in Schattentore spielt, tritt mit seiner Figur von dort an, ohne Werte.
  geister() { return this.friends().map(f => { const w = this.worlds.get(f.pub), g = this.ghosts.get(f.pub) || w && cleanWho({ look: w.look, el: w.el }); return { pub: f.pub, name: f.name, who: g ? { ...g, name: f.name } : null }; }); }

  // ---- Einladung in den Raum: nur für den Freund lesbar, sonst könnte jeder den Raumcode sehen ----
  async secret(pub) { let k = this.secrets.get(this.pub + pub); if (!k) this.secrets.set(this.pub + pub, k = await shared(this.key, pub)); return k; }
  async open(pub, text) { const d = raw(text); return dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: d.slice(0, 12) }, await this.secret(pub), d.slice(12))); }
  async seal(pub, o) { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await this.secret(pub), enc.encode(JSON.stringify(o)))), d = new Uint8Array(12 + c.length); d.set(iv); d.set(c, 12); return b64(d); }
  async invite(pub, room) { const text = await this.seal(pub, { c: room, v: this.pub.slice(0, 16) }); this.ringAt = Math.max(now(), (this.ringAt || 0) + 1); return this.send([['d', this.app + ':ruf:' + pub], ['p', pub], ['t', this.app + '-ruf'], ['expiration', String(this.ringAt + RING)]], text, this.ringAt); }

  // ---- Rangliste ----
  watchAll(on) { if (!this.pool) return; if (on) this.pool.sub('alle', { kinds: [KIND], '#t': [this.app + '-rang'], limit: 200 }); else this.pool.unsub('alle'); }
  ranking(all) { if (!this.me) return []; const m = this.me, L = [...this.cards.values()].filter(c => all || this.isFriend(c.pub)); return [...L, { pub: this.pub, name: m.name, pts: m.pts, won: m.won, lost: m.lost, me: true }].filter(c => c.me || !all || c.won + c.lost > 0).sort((a, b) => b.pts - a.pts || b.won - a.won || a.name.localeCompare(b.name)); }
  // Rekorde der Minispiele (sack, konter): stehen mit auf der Karte, zählen aber in eigenen Ranglisten
  sack(n) { n = cleanSack(n); if (!this.me || n <= (this.me.sack || 0)) return false; this.me.sack = n; this.card(); return true; }
  konter(n) { n = cleanKonter(n); if (!this.me || n <= (this.me.konter || 0)) return false; this.me.konter = n; this.card(); return true; }
  sackRanking(all, was = 'sack') { if (!this.me) return []; const m = this.me; return [...[...this.cards.values()].filter(c => c[was] > 0 && (all || this.isFriend(c.pub))), { pub: this.pub, name: m.name, [was]: m[was] || 0, me: true }].sort((a, b) => b[was] - a[was] || a.name.localeCompare(b.name)); }
  // Ergebnis eines Online-Kampfs. p = Kämpfer, me = eigener Platz. Liefert { d, pts } oder null.
  fight(p, me, won, extra = () => 0) { if (!this.me || me < 0) return null; const other = foes(p, me, extra), team = p.filter((_, i) => i % 2 === me % 2), mine = team.reduce((a, q) => a + extra(q), 0) / team.length; if (other === null) return null; const m = this.me, old = m.pts; m.pts = int(old + delta(old + mine, other, won), 100, MAX); m[won ? 'won' : 'lost']++; this.card(); return { d: m.pts - old, pts: m.pts }; }
}
