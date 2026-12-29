// Raum für 2 bis 8 Freunde. Ein Handy ist Gastgeber, alle anderen sprechen nur mit ihm. Den Transport macht link.js.
// Alles, was von anderen kommt, wird geprüft.
import { Link, randomId } from './link.js';
import { cleanLook } from '../data/looks.js';
import { ELEMENTS, elOf } from '../data/elements.js';
import { cleanName, cleanStats, LEVEL_MAX } from '../data/profile.js';
import { cleanPoints } from './konto.js';
import { cleanRules, cleanGym, FIELD, teamOf } from '../sim/fight.js';
import { SLOTS } from '../sim/mission.js';
import { BOSSE, cleanStufe } from '../sim/boss.js';
import { cleanWelt } from '../data/welt.js';
import { cleanFund } from '../data/fund.js';
import { cleanStand } from '../sim/welt.js';
import { cleanRumble, rumbleSeats } from '../sim/rumble.js';
import { TEMPLATES, FIXED, statsOf } from '../data/fighters.js';
import { cleanHurt } from '../data/rito.js';
import { stilOf } from '../data/rollen.js';
import { cleanKann } from '../data/baum.js';
import { MOVES } from '../data/moves.js';
import { isBot } from './gymbots.js';
import { cleanSalt, cleanProof } from './pistole.js';
import { createBracket, nextMatch, report } from './bracket.js';

export const GYM_STATES = ['idle', 'walk', 'run', 'block', 'dash', 'jump', 'attack', 'hit', 'airhit', 'down', 'getup', 'bstun', 'fly', 'cineA', 'flip'];
export const MAX_PLAYERS = 8;
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), v => LETTERS[v % LETTERS.length]).join('');
export const cleanCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
const levelVon = o => Math.max(1, Math.min(LEVEL_MAX, Math.floor(o?.level) || 1));
export const cleanWho = o => ({ name: cleanName(o?.name) || 'GAST', look: cleanLook(o?.look), el: elOf(o?.el), stil: stilOf(o?.stil, cleanLook(o?.look).weapon), kann: cleanKann(o?.kann), ...(FIXED.includes(o?.typ) ? { typ: o.typ, ...(o.typ === 'rito' ? { hurt: cleanHurt(o?.hurt) } : {}), stats: { ...statsOf({ typ: TEMPLATES[o.typ].typ, hurt: o.typ === 'rito' ? cleanHurt(o?.hurt) : 0 }) } } : { stats: cleanStats(o?.stats, levelVon(o)) }), level: levelVon(o), pts: cleanPoints(o?.pts), ...(o?.welt ? { welt: cleanWelt(o.welt), fund: cleanFund(o.fund), wid: String(o.wid ?? '').replace(/[^A-Z0-9]/g, '').slice(0, 4) } : {}), salt: cleanSalt(o?.salt) });

// Einstellungen des Raums. mode: 'duell' (1 gegen 1, ab drei Spielern Turnier), 'team' (2 gegen 2), 'street' (zusammen gegen die Bande), 'boss' (zusammen gegen einen Riesen, welcher steht in boss), 'welt' oder 'rumble' (jeder gegen jeden). bots = Stärke der Computergegner
export const BOTS = ['weak', 'medium', 'strong', 'boss'];
const cleanOpts = o => ({ arena: String(o?.arena), items: !!o?.items, fair: !!o?.fair, mode: ['team', 'street', 'boss', 'welt', 'rumble'].includes(o?.mode) ? o.mode : 'duell', boss: Object.hasOwn(BOSSE, String(o?.boss)) ? o.boss : 'beton', stufe: cleanStufe(o?.stufe), bots: BOTS.includes(o?.bots) ? o.bots : 'medium', crew: [1, 2, 3].includes(o?.crew) ? o.crew : 0, rules: cleanRules(o?.rules), rumble: cleanRumble(o?.rumble) }); // crew = Computer-Kämpfer im Gym
// Riesen-Training im Raum, Werte wie in cleanGym
export const cleanTrain = o => { const { bact, bmove, hurt, fill, aura, arms, weap } = cleanGym(o); return { boss: Object.hasOwn(BOSSE, String(o?.boss)) ? o.boss : 'beton', bact, bmove, hurt, fill, aura, arms, weap }; };
const cleanSides = o => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).slice(0, MAX_PLAYERS).filter(([k, v]) => /^\d+$/.test(k) && [0, 1, 2].includes(v)));

// Nur für Tests: eigener Vermittler über ?vermittler=localhost:9001, mit &umweg=1 ohne direkte Verbindung
const local = () => { const q = new URLSearchParams(location.search), m = /^(localhost|127\.0\.0\.1):(\d+)$/.exec(q.get('vermittler') || ''); return { ...(m ? { brokers: [`ws://${m[1]}:${m[2]}`] } : {}), ...(q.has('umweg') ? { rtc: null } : {}) }; };
// Dieselbe Kennung nach dem Neuladen, damit man in den Raum zurückfindet
const myId = () => { try { let i = sessionStorage.getItem('geraet'); if (!/^[a-f0-9]{12}$/.test(i || '')) sessionStorage.setItem('geraet', i = randomId()); return i; } catch { return randomId(); } };

const seatsOf = L => L.rumble ? rumbleSeats(L.p.length, L.opts.rumble) : L.p.length + (L.coop ? L.opts.mode === 'boss' ? 1 : SLOTS[L.p.length - 1] + (L.opts.mode === 'welt' ? 1 : 0) : 0); // Kämpfer im laufenden Spiel, auch die Gegnerplätze

export class Room {
  // on: update(), match(info), input(p, paket), feed(from, listen), forfeit(winner), adopt(platz, nurKurz), fern(platz, paket) = Lebenszeichen von einem, für den gerade der Computer spielt, heim(nachricht) = dasselbe beim Gast, out(), closed(text)
  constructor(on, version) { this.on = on; this.version = version; this.players = []; this.opts = cleanOpts({ arena: 'platz', items: true, fair: true }); this.sides = {}; this.bracket = null; this.live = null; this.ready = new Set(); this.places = new Map(); this.run = []; /* wer gerade in der offenen Welt ist, man kann dazukommen */ this.kennt = new Set(); this.me = 0; this.conns = new Map(); this.matchNo = 0; }
  get isHost() { return this.host === true; }
  get team() { return this.opts.mode === 'team'; }
  get coop() { return ['street', 'boss', 'welt'].includes(this.opts.mode); } // zusammen gegen den Computer, bis zu vier Freunde
  get rumble() { return this.opts.mode === 'rumble'; } // jeder gegen jeden, alle im Raum spielen mit
  seat(id) { return this.live ? this.live.p.findIndex(q => q.id === id) : -1; } // Platz im laufenden Kampf, -1 = schaut zu
  get dazu() { return this.run.length > 0 && !this.run.includes(this.me); } // die anderen sind schon in der Welt, ich noch nicht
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
  leave() { if (this.gone) return; this.gone = true; document.removeEventListener('visibilitychange', this.woke); removeEventListener('online', this.woke); const l = this.link_; if (!l) return; if (l.key) { if (this.isHost) this.all({ t: 'bye' }); else l.send('gast0', { t: 'bye' }); } setTimeout(() => l.close(), 900); }
  // Wer lange nichts von sich hören lässt, ist weg
  watch() { if (this.gone) return; if (this.isHost) { for (const [p] of [...this.conns]) { const i = this.seat(this.conns.get(p).id); if (this.link_.silent(p) > (this.live && !this.live.p[i]?.weg ? 25000 : 100000)) this.drop(p); } } else if (this.knock) this.knock(); else if (this.players.length && this.link_.silent('gast0') > 100000) { this.leave(); this.on.closed('Der Gastgeber ist nicht mehr erreichbar.'); } }
  away(id) { const l = this.link_; if (this.isHost) for (const [p, q] of this.conns) if (q.id === id) return l.silent(p) > 9000; return !this.isHost && id === 0 && l?.silent('gast0') > 9000; }
  get direct() { return this.link_ && (this.isHost ? [...this.conns.keys()].every(p => this.link_.direct(p)) : this.link_.direct('gast0')); }

  // ---- Gastgeber ----
  accept(peer, m) {
    if (this.gone) return; const q = this.conns.get(peer); if (m?.t === 'bye') { this.drop(peer); return; } if (m?.t !== 'hi') { if (q) this.fromGuest(q, m); return; }
    if (q) { const i = this.players.findIndex(x => x.id === q.id); this.lost(this.seat(q.id)); if (i >= 0) this.players[i] = { id: q.id, ...cleanWho(m.who) }; this.lobby(); return; } // zurück nach dem Neuladen
    const why = m.v !== this.version ? `Verschiedene Versionen: Der Raum hat ${this.version}, du hast ${String(m.v).slice(0, 8)}. Bitte beide im Menü auf Aktualisieren tippen.` : this.players.length >= MAX_PLAYERS ? 'Der Raum ist voll.' : null; // läuft gerade ein Kampf, wartet er im Gym und ist beim nächsten dabei
    if (why) { this.link_.send(peer, { t: 'no', why }); return; }
    const n = { id: this.nextId++ }; this.conns.set(peer, n); this.players.push({ id: n.id, ...cleanWho(m.who) }); this.lobby();
  }
  drop(peer) {
    const q = this.conns.get(peer); if (!q) return; this.conns.delete(peer); setTimeout(() => { if (!this.conns.has(peer)) this.link_.forget(peer); }, 3000); const id = q.id; this.ready.delete(id); this.places.delete(id); this.players = this.players.filter(p => p.id !== id);
    this.lost(this.seat(id)); this.lobby();
  }
  // Lange nichts gehört (nicht bei 1 gegen 1): Der Computer springt ein, der Platz bleibt aber frei, siehe rueckkehr.js
  weg(p) { const q = this.live?.p[p]; if (!q || q.bot) return; this.live.p[p] = { ...q, bot: true, weg: true }; this.on.adopt(p, true); this.note(`${q.name} ist weg, der Computer springt ein`); this.lobby(); }
  zurueck(p) { const q = this.live?.p[p]; if (!q?.weg) return; const { bot, weg, ...rest } = q; this.live.p[p] = rest; this.note(`${q.name} ist zurück`); this.lobby(); }
  note(text) { this.all({ t: 'note', text }); this.on.note(text); }
  // Ein Kämpfer ist weg. 1 gegen 1: der andere gewinnt. 2 gegen 2: der Computer spielt für ihn weiter.
  lost(p) {
    const L = this.live; if (!L || p < 0) return; if (!L.team && !L.coop && !L.rumble) { this.forfeit(1 - p); return; }
    const q = L.p[p]; if (q.bot && !q.weg) return; L.p[p] = { ...q, id: -1 - p, bot: true, weg: false }; if (!q.weg) this.on.adopt(p); this.toOne(q.id, { t: 'out' }); if (!q.weg) this.note(`${q.name} ist weg, der Computer übernimmt`);
  }
  fromGuest(q, m) {
    if (!m || typeof m !== 'object') return; const L = this.live, p = this.seat(q.id);
    if (m.t === 'gy') { if (this.ready.has(q.id) && !L) { this.places.set(q.id, [q.id, ...cleanPlace(m.d)]); } return; } if (m.t === 'gh') { if (this.ready.has(q.id)) this.gymHit(m.to, m, q.id); return; }
    if (m.t === 'ready') { this.setReady(!!m.v, q.id); return; } if (m.t === 'bag') { this.bagScore(m.n, q.id); return; }
    if (m.t === 'in' && p >= 0 && m.m === L.no) { if (m.p !== p) return; if (L.p[p].weg) { this.on.fern(p, m); return; } this.on.input(p, m); if (L.rumble) { this.box.set(p, m); return; } for (const o of L.p) if (o.id > 0 && o.id !== q.id) this.toOne(o.id, m, true); }
    else if (m.t === 'me' && (!L || L.train || L.opts.mode === 'welt' && p < 0) && !this.bracket) { const i = this.players.findIndex(x => x.id === q.id); if (i >= 0) { this.players[i] = { id: q.id, ...cleanWho(m.who) }; this.lobby(); } }
    else if (m.t === 'gun' && p >= 0 && m.m === L.no) this.gun(p, m, q.id);
    else if (m.t === 'quit' && p >= 0) { if (L.train) this.ready.delete(q.id); this.lost(p); if (L.train) this.lobby(); }
  }
  toOne(id, m, fast) { for (const [p, q] of this.conns) if (q.id === id) this.link_.send(p, m, fast); }
  all(m) { for (const [p, q] of this.conns) this.link_.send(p, { ...m, you: q.id }); }
  up(m, fast) { this.link_?.send('gast0', m, fast); }
  // Teams: jeder neue Spieler füllt den nächsten freien Platz, die ersten beiden sind zusammen. 0 = Rot, 1 = Blau, 2 = schaut zu
  count2(t) { return this.players.filter(p => this.sides[p.id] === t).length; }
  sort() { this.sides = Object.fromEntries(this.players.filter(p => p.id in this.sides).map(p => [p.id, this.sides[p.id]])); for (const p of this.players) if (!(p.id in this.sides)) this.sides[p.id] = this.count2(0) < 2 ? 0 : this.count2(1) < 2 ? 1 : 2; }
  turn(id) { if (!this.isHost || this.live || !this.team) return; let t = this.sides[id]; do t = (t + 1) % 3; while (t < 2 && this.count2(t) >= 2); this.sides[id] = t; this.lobby(); }
  lobby() { if (!this.isHost) return; this.sort(); this.run = this.live?.opts.mode === 'welt' ? this.live.p.filter(p => !p.bot).map(p => p.id) : []; this.all({ t: 'lobby', sides: this.sides, players: this.players, ready: [...this.ready], opts: this.opts, bracket: this.bracket, code: this.code, run: this.run, kampf: !!this.live && !this.live.train && !this.run.length, ...(this.run.length ? { ort: this.on.ort?.() } : {}) }); this.on.update(); }
  // ---- Warteraum: wer auf Bereit tippt, kommt ins Gym. Den Kampf startet nur der Gastgeber selbst, nie eine Uhr. ----
  setReady(v, id = this.me) { if (!this.isHost) { this.up({ t: 'ready', v }); return; } if (v) this.ready.add(id); else { this.ready.delete(id); this.places.delete(id); } this.lobby(); const L = this.live; if (v && L?.train && this.seat(id) < 0 && this.ready.size <= 4) this.train(L.train); } // wer später dazukommt, ist gleich mit beim Riesen
  get canStart() { return this.isHost && !this.live && (this.team ? this.count2(0) + this.count2(1) > 0 : this.players.length > 1); }
  get missing() { return this.players.filter(p => !this.ready.has(p.id)); } // noch nicht im Gym
  // Gym: jeder rechnet seine eigene Figur und meldet, wo sie ist. Der Gastgeber verteilt alles gesammelt.
  gymSend(d) { if (!this.isHost) { this.up({ t: 'gy', d }, true); return; } this.places.set(0, [0, ...d]); const l = [...this.places.values()]; this.on.gym(l); for (const [p, q] of this.conns) if (this.ready.has(q.id)) this.link_.send(p, { t: 'gy', l: l.filter(a => a[0] !== q.id) }, true); }
  botPlaces(L) { for (const id of [...this.places.keys()]) if (isBot(id)) this.places.delete(id); for (const [id, d] of L) this.places.set(id, [id, ...d]); } // nur Gastgeber
  // Treffer beim Sparring: der Getroffene taumelt, verliert aber nichts
  gymHit(to, m, from = this.me) { if (!this.isHost) { this.up({ t: 'gh', to, m: m.move, x: m.fx, z: m.fz }); return; } const h = m.move ? m : cleanHit(m); if (isBot(to)) this.on.bot(to, h); else if (to === 0 && from !== 0) this.on.hit(h); else if (this.ready.has(to)) this.toOne(to, { t: 'gh', m: h.move, x: h.fx, z: h.fz }); }
  bagScore(n, id = this.me) { n = Math.max(0, Math.min(99999, Math.floor(n) || 0)); if (!this.isHost) { this.up({ t: 'bag', n }); return; } const p = this.players.find(x => x.id === id), text = `${p?.name}: ${n} Schaden am Boxsack`; this.all({ t: 'note', text }); this.on.note(text); }
  setOpts(o) { if (o.mode && !this.live) this.bracket = null; Object.assign(this.opts, o); this.lobby(); }
  setMe(who) { if (this.isHost) { this.players[0] = { id: 0, ...cleanWho(who) }; this.lobby(); } else this.up({ t: 'me', who }); }

  // 2 gegen 2: Plätze 0 und 2 gegen 1 und 3. Freie Plätze spielt der Computer, gerechnet beim Gastgeber.
  seats() { const T = [0, 1].map(t => this.players.filter(p => this.sides[p.id] === t)), R = crypto.getRandomValues(new Uint8Array(4)), E = Object.keys(ELEMENTS); return [T[0][0], T[1][0], T[0][1], T[1][1]].map((p, i) => { const k = ['riko', 'bobo', 'amal', 'nala'][i], b = TEMPLATES[k]; return p || { ...cleanWho({ typ: k, name: b.name, look: b.look, el: E[R[i] % E.length] }), id: -1 - i, bot: true }; }); }
  // 1 gegen 1: Zwei Spieler: ein Kampf. Ab drei: Turnier im K.o.-System, alle anderen schauen zu.
  start() {
    if (!this.canStart) return; this.ready.clear(); this.places.clear(); if (this.bracket?.champion !== null && this.bracket) this.bracket = null;
    const team = this.team; this.box = new Map(); if (team || this.coop || this.rumble) this.bracket = null; else if (this.players.length > 2 && !this.bracket) this.bracket = createBracket(this.players.map(p => p.id));
    let a, b; if (team || this.coop || this.rumble) { /* siehe seats */ } else if (this.bracket) { this.settle(); const m = nextMatch(this.bracket); if (!m) { this.lobby(); return; } a = m.a; b = m.b; } else [a, b] = this.players.map(p => p.id);
    const info = { no: ++this.matchNo, team, coop: this.coop, rumble: this.rumble, p: this.rumble ? this.players.slice() : this.coop ? this.players.slice(0, 4) : team ? this.seats() : [a, b].map(id => this.players.find(p => p.id === id)), seed: 1 + crypto.getRandomValues(new Uint32Array(1))[0] % 1e9, opts: { ...this.opts } }; if (this.opts.mode === 'welt') info.welt = cleanWelt(this.on.world?.(info.p)); // Stand der gemeinsamen Welt, für alle gleich
    this.live = info; this.all({ t: 'match', info, bracket: this.bracket }); this.on.match(info); if (info.welt) { this.kennt = new Set(info.p.map(p => this.peerOf(p.id))); this.lobby(); }
  }
  peerOf(id) { for (const [p, q] of this.conns) if (q.id === id) return p; return id === 0 ? 'gast0' : null; }
  // Offene Welt: Freunde kommen dazu, während die anderen schon spielen. Wer im Raum bereit ist, wartet hier, bis es passt. Der Computer macht für ihn Platz.
  get wartet() { const L = this.live; if (!this.isHost || L?.opts.mode !== 'welt') return []; return this.players.filter(p => this.ready.has(p.id) && this.seat(p.id) < 0).slice(0, 4 - L.p.filter(q => !q.bot).length); }
  // Aus dem Alleinspiel heraus: Die Welt läuft weiter, wo sie ist, nur können ab jetzt Freunde dazukommen
  weltAuf(stand) {
    if (!this.isHost || this.live) return; this.bracket = null; this.ready.clear(); this.places.clear(); this.box = new Map(); this.opts.mode = 'welt'; const p = [this.players[0]], w = this.on.world(p);
    const info = this.live = { no: ++this.matchNo, team: false, coop: true, rumble: false, p, seed: 1 + crypto.getRandomValues(new Uint32Array(1))[0] % 1e9, opts: { ...this.opts }, welt: cleanWelt({ ...w, stufe: stand.stufe, licht: stand.licht }), stand }; this.kennt = new Set([this.peerOf(0)]); this.on.match(info); this.lobby();
  }
  // stand(plätze) liefert den Stand der Welt, licht(neue) was die Neuen an Licht mitbringen. Wer vorhin schon da war, dessen Licht ist schon mitgezählt.
  einlass(stand, licht) {
    const L = this.live, neu = this.wartet; if (!neu.length) return; L.p.forEach((q, i) => { if (q.weg) this.lost(i); }); const alt = [...L.p.keys()].filter(i => !L.p[i].bot), S = stand([...alt, ...neu.map(() => -1)]); S.licht += licht(neu.filter(p => !this.kennt.has(this.peerOf(p.id)))); S.stufe = Math.max(S.stufe, ...neu.map(p => p.welt?.stufe || 0));
    for (const p of neu) { this.ready.delete(p.id); this.kennt.add(this.peerOf(p.id)); } const info = { ...L, no: ++this.matchNo, p: [...alt.map(i => L.p[i]), ...neu], seed: 1 + crypto.getRandomValues(new Uint32Array(1))[0] % 1e9, welt: cleanWelt({ ...L.welt, stufe: S.stufe, licht: S.licht }), stand: S };
    this.live = info; this.all({ t: 'match', info, bracket: null }); this.on.match(info); this.lobby();
  }
  // ---- Riesen-Training: alle aus dem Gym zusammen, endet erst, wenn der Gastgeber alle zurückholt. Noch einmal aufrufen = neu aufbauen (andere Einstellung, jemand kommt dazu, alles zurücksetzen). ----
  get canTrain() { return this.isHost && (!this.live || !!this.live.train) && !(this.bracket && this.bracket.champion === null); }
  train(t) {
    if (!this.canTrain) return; t = cleanTrain(t); this.ready.add(0); this.places.clear(); this.box = new Map();
    const info = { no: ++this.matchNo, team: false, coop: true, rumble: false, train: t, p: this.players.filter(p => this.ready.has(p.id)).slice(0, 4), seed: 1 + crypto.getRandomValues(new Uint32Array(1))[0] % 1e9, opts: { ...this.opts, mode: 'boss', boss: t.boss } };
    this.live = info; for (const [p, q] of this.conns) if (this.ready.has(q.id)) this.link_.send(p, { t: 'match', info, bracket: this.bracket, you: q.id }); this.on.match(info);
  }
  endTrain() { if (this.isHost && this.live?.train) this.finish(0); }
  settle() { for (let m; (m = nextMatch(this.bracket)); ) { const A = this.players.some(p => p.id === m.a), B = this.players.some(p => p.id === m.b); if (A && B) return; report(this.bracket, A || !B ? m.a : m.b); } } // wer weg ist, verliert
  finish(winner) { // winner 0 oder 1
    const L = this.live; if (!this.isHost || !L) return; this.live = null; this.run = []; const id = L.p[winner]?.id; if (this.bracket) { report(this.bracket, id); this.settle(); }
    this.all({ t: 'result', no: L.no, winner, bracket: this.bracket }); if (L.welt) { this.ready.clear(); this.lobby(); } this.on.update(); this.on.result(winner);
  }
  forfeit(winner) { const L = this.live; if (!L) return; this.all({ t: 'forfeit', no: L.no, winner }); this.on.forfeit(winner); this.finish(winner); }
  feed(from, l) { for (const [p, q] of this.conns) if (this.live && this.seat(q.id) < 0 && (!this.live.train || this.ready.has(q.id))) this.link_.send(p, { t: 'feed', no: this.live.no, f: from, l }); }

  // ---- alle ----
  send(p) { const L = this.live; if (!L) return; const m = { t: 'in', m: L.no, ...p }; if (this.isHost) { for (const o of L.p) if (o.id > 0) this.toOne(o.id, m, true); } else this.up(m, true); }
  // Rumble: viele Kämpfer, darum bündelt der Gastgeber alle Tasten in einem Paket je Mitspieler. Sonst gingen über tausend Nachrichten je Sekunde raus.
  sendAll(list) { const L = this.live; if (!L) return; if (!this.isHost) { for (const p of list) this.send(p); return; } for (const p of list) this.box.set(p.p, p); for (const [i, o] of L.p.entries()) if (o.id > 0) { const b = [...this.box.values()].filter(p => p.p !== i || o.weg).map(({ p, f, i, c, l, a }) => ({ p, f, i, c, l, a })); if (b.length) this.toOne(o.id, { t: 'ins', m: L.no, b }, true); } this.box.clear(); }
  // Nachweis für die Pistole (pistole.js): an alle weitergeben, prüfen muss ihn jeder selbst
  gun(p, o, from = this.me) { const L = this.live, q = cleanProof(o); if (!L || !q) return; const m = { t: 'gun', m: L.no, p, ...q }; if (!this.isHost) { this.up(m); return; } for (const [peer, c] of this.conns) if (c.id !== from) this.link_.send(peer, m); if (from !== this.me) this.on.gun(L.no, p, q); }
  quit() { if (this.isHost) { const p = this.seat(0); if (p >= 0) this.forfeit(this.live.coop || this.live.rumble ? 1 : 1 - teamOf(p)); } else this.up({ t: 'quit' }); }
  fromHost(m) {
    if (!m || typeof m !== 'object' || this.gone) return; if (Number.isInteger(m.you)) this.me = m.you;
    if (m.t === 'no') { this.refused?.(String(m.why).slice(0, 140)); return; } if (m.t === 'bye') { this.leave(); this.on.closed('Der Gastgeber hat den Raum geschlossen.'); return; }
    const who = p => ({ id: Number(p?.id) || 0, bot: !!p?.bot, ...cleanWho(p) }), L = this.live;
    if (m.bracket !== undefined) this.bracket = cleanBracket(m.bracket);
    if (m.t === 'note') { this.on.note(String(m.text).slice(0, 60)); return; }
    if (m.t === 'gy') { if (Array.isArray(m.l)) this.on.gym(m.l.slice(0, MAX_PLAYERS + 3).map(a => [Number(a?.[0]) || 0, ...cleanPlace(a?.slice?.(1))])); return; } if (m.t === 'gh') { this.on.hit(cleanHit(m)); return; }
    if (m.t === 'lobby' && Array.isArray(m.players)) { this.ready = new Set((Array.isArray(m.ready) ? m.ready : []).filter(Number.isInteger).slice(0, 8)); this.players = m.players.slice(0, MAX_PLAYERS).map(who); this.ort = Array.isArray(m.ort) && m.ort.every(Number.isFinite) ? { x: num(m.ort[0], -5000, 5000), z: num(m.ort[1], -5000, 5000) } : null; this.kampf = !!m.kampf; this.run = (Array.isArray(m.run) ? m.run : []).filter(Number.isInteger).slice(0, 4); this.opts = cleanOpts(m.opts); this.sides = cleanSides(m.sides); this.joined?.(); this.on.update(); }
    else if (m.t === 'match' && Array.isArray(m.info?.p) && (m.info.rumble ? m.info.p.length > 0 && m.info.p.length <= MAX_PLAYERS : m.info.coop ? m.info.p.length > 0 && m.info.p.length < 5 : m.info.p.length === (m.info.team ? 4 : 2))) { const i = m.info; this.live = { no: Number(i.no), team: !!i.team, coop: !!i.coop, rumble: !!i.rumble, p: i.p.map(who), seed: Math.floor(Number(i.seed)) || 1, opts: cleanOpts(i.opts), ...(i.train ? { train: cleanTrain(i.train) } : {}), ...(i.opts?.mode === 'welt' ? { welt: cleanWelt(i.welt), ...(i.stand ? { stand: cleanStand(i.stand, i.p.length) } : {}) } : {}) }; this.on.match(this.live); }
    else if (m.t === 'in' && L && m.m === L.no) { if (Number.isInteger(m.p) && m.p >= 0 && m.p < seatsOf(L)) this.on.input(m.p, m); }
    else if (m.t === 'ins' && L && m.m === L.no && Array.isArray(m.b)) { for (const q of m.b.slice(0, MAX_PLAYERS)) if (Number.isInteger(q?.p) && q.p >= 0 && q.p < seatsOf(L)) this.on.input(q.p, q); }
    else if ((m.t === 'rueck' || m.t === 'nach') && L && m.m === L.no) this.on.heim(m);
    else if (m.t === 'gun') { const q = cleanProof(m); if (q && Number.isInteger(m.p)) this.on.gun(Number(m.m), m.p, q); }
    else if (m.t === 'out') this.on.out();
    else if (m.t === 'feed' && L && m.no === L.no) { if (Array.isArray(m.l) && m.l.length === seatsOf(L)) this.on.feed(m.f, m.l); }
    else if (m.t === 'result') { this.live = null; this.run = []; this.kampf = false; this.on.update(); this.on.result(m.winner ? 1 : 0); }
    else if (m.t === 'forfeit' && L) this.on.forfeit(m.winner ? 1 : 0);
  }
}
// Gym: Ort und Bewegung eines Spielers als kurze Liste [x, y, z, blickX, blickZ, zustand, schritt, schlag, stun]
const MV = Object.keys(MOVES), num = (v, a, b) => Math.max(a, Math.min(b, Number(v) || 0)), cleanPlace = a => { a = Array.isArray(a) ? a : []; return [num(a[0], -FIELD.x, FIELD.x), num(a[1], 0, 6), num(a[2], -FIELD.z, FIELD.z), num(a[3], -1, 1), num(a[4], -1, 1), GYM_STATES[a[5] | 0] ? a[5] | 0 : 0, num(a[6], 0, 9999), MV[a[7] | 0] ? a[7] | 0 : 0, num(a[8], 0, 90)]; };
const cleanHit = m => ({ move: MV.includes(m.m) ? m.m : 'faust_jab', fx: num(m.x, -1, 1), fz: num(m.z, -1, 1) });
export const placeOf = (f, level) => { const r = v => Math.round(v * 1000) / 1000; return [r(f.x), r(f.y), r(f.z), r(f.fx), r(f.fz), Math.max(0, GYM_STATES.indexOf(f.state)), f.sf, f.move ? moveNo(f.move) : 0, f.state === 'cineA' ? level || 2 : f.stun | 0]; };
export const moveNo = id => Math.max(0, MV.indexOf(id)), moveOf = n => MV[n];
const cleanBracket = b => { if (!b || !Array.isArray(b.rounds)) return null; const n = v => Number.isInteger(v) ? v : null; return { rounds: b.rounds.slice(0, 3).map(r => (Array.isArray(r) ? r : []).slice(0, 4).map(m => ({ a: n(m?.a), b: n(m?.b), w: n(m?.w) }))), champion: n(b.champion) }; };
