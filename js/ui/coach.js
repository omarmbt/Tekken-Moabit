// Tutorial und Kombo-Training: zeigt Schritt für Schritt, was zu drücken ist, erkennt es am Kampfzustand und kann es vormachen.
import { MOVES, COMBOS, EXTRA_COMBOS, TURNS, warnOf } from '../data/moves.js';
import { IN, distance, dirBits, POWER, MAX_ENERGY, MAX_GUARD, WECHSEL } from '../sim/fight.js';
import { besiegeln, siegelbar } from '../sim/welt.js';
import { fundWaffe } from '../data/fund.js';
const $ = id => document.getElementById(id), baseOf = id => MOVES[id]?.base || id;
const BIT = { punch: IN.PUNCH, kick: IN.KICK, jump: IN.JUMP, special: IN.SPECIAL, ki: IN.KI, block: IN.BLOCK, dodge: IN.DODGE, wechsel: IN.WECHSEL }, PULLED = { auf: IN.RUSH, seit: IN.FAR, ab: IN.QUAKE };
export const KEY = { punch: 'Schlag', kick: 'Kick', jump: 'Sprung', special: 'Spezial', block: 'Block', dodge: 'Ausweichen', ki: 'Ki', wechsel: 'Waffe', siegel: 'Siegel', vor: '', zurueck: '', hoch: '', runter: '', auf: '', ab: '', seit: '', stick: 'Joystick' }; // auf, ab, seit: Daumen auf dem Knopf in diese Richtung ziehen
// Übungen im Tutorial. foe = Verhalten des Gegners (attack schnelle Schläge, red rote, white weiße, mix beide, grab Griffe), cue = passender Knopf leuchtet im richtigen Moment, hint = Hinweis nach einem Fehler, gap = Startabstand, seq = Folge, all = alle davon einmal, count = zählt Ereignisse oder Schritte, waffen = trägt dazu ein Schwert, fund = trägt eine gefundene Waffe und ein Siegel, fin = Finisher ist schon verdient und der Gegner fast besiegt
export const LESSONS = [
  { id: 't1', name: 'Laufen', keys: ['stick'], text: 'Links ist dein Joystick. Lauf zu deinem Gegner hin.', gap: 6, need: 1, tick: s => +(distance(...s.f) < 1.15) },
  { id: 't2', name: 'Schlagen und treten', keys: ['punch', 'kick'], text: 'Triff ihn viermal, egal womit.', need: 4, count: e => +(e.type === 'hit' && e.who === 0) },
  { id: 't3', name: 'Deine erste Folge', ...pick(COMBOS[0]), text: 'Drück den nächsten Knopf, sobald der letzte Schlag trifft.', need: 2 },
  { id: 't4', name: 'Richtung + Knopf', keys: ['hoch+kick', 'runter+kick'], text: 'Joystick hoch und Kick, dann Joystick runter und Kick. Das sind zwei verschiedene Angriffe.', all: ['ukick', 'sweep'], demo: ['hoch+kick'], need: 2 },
  { id: 't5', name: 'Blocken', keys: ['block'], text: 'Er greift an. Halte Block gedrückt und wehre drei Schläge ab. Nicht ewig halten: Dein Arm wird müde.', foe: 'attack', need: 3, count: e => +((e.type === 'block' || e.type === 'parry') && (e.type === 'block' ? e.who === 1 : e.who === 0)) },
  { id: 't10', name: 'Ausweichen', keys: ['dodge'], text: 'Leuchtet sein Fuß rot, hilft Blocken kaum. Drück Ausweichen: Du springst nach hinten. Mit Joystick springst du zur Seite.', foe: 'red', cue: 9, hint: 'Drück Ausweichen, sobald es rot leuchtet.', need: 3, count: e => +(e.type === 'evade' && e.who === 0) },
  { id: 't11', name: 'Rot oder weiß?', keys: ['block', 'dodge'], text: 'Achte auf Hand und Fuß, wenn er ausholt. Weiß heißt blocken, rot heißt ausweichen.', foe: 'mix', cue: 2, hint: 'Weiß heißt blocken, rot heißt ausweichen. Schau auf seinen Fuß.', need: 5, count: (e, c) => +(c.kind === 'red' ? e.type === 'evade' && e.who === 0 : e.type === 'block' && e.who === 1 || e.type === 'parry' && e.who === 0) },
  { id: 't14', name: 'Perfekt ausweichen', keys: ['dodge'], text: 'Warte, bis sein Schlag fast da ist, und weich erst dann aus. Dann bleibt die Zeit fast stehen.', foe: 'red', hint: 'Zu spät. Einen Moment früher drücken.', need: 2, count: (e, c) => { if (e.type !== 'evade' || e.who) return 0; c.early = !e.perfect; return +!!e.perfect; } },
  { id: 't18', name: 'Konter-Kombo', keys: ['dodge', 'punch'], text: 'Weich im letzten Moment aus. Steht die Zeit fast still, tipp Schlag, so schnell du kannst. Triff siebenmal.', foe: 'red', hint: 'Zu spät. Einen Moment früher ausweichen, dann Schlag tippen.', need: 1, kont: true, count: e => +(e.type === 'hit' && e.who === 0 && !!e.konter && e.combo === 7) },
  { id: 't12', name: 'Zurückschlagen', keys: ['punch'], text: 'Wer einen starken Schlag daneben setzt, steht kurz offen. Blocke oder weiche aus, dann schlag sofort zu.', foe: 'mix', hint: 'Erst abwehren, dann schlagen.', need: 2, count: (e, c) => { if (e.type === 'evade' && e.who === 0 || e.type === 'block' && e.who === 1 || e.type === 'parry' && e.who === 0) c.open = 75; if (e.type === 'hit' && e.who === 0 && c.open > 0) { c.open = 0; return 1; } return 0; } },
  { id: 't6', name: 'Griff', keys: ['block', 'punch'], text: 'Er blockt nur noch. Geh ganz nah ran, halte Block und drück Schlag: So packst du ihn.', foe: 'block', gap: .8, need: 1, count: e => +(e.type === 'hit' && e.who === 0 && e.move === 'throw') },
  { id: 't13', name: 'Griff abwehren', keys: ['punch'], text: 'Leuchten beide Hände rot, will er dich packen. Ein schneller Schlag stoppt ihn. Hat er dich schon, drück auch Schlag.', foe: 'grab', cue: 9, hint: 'Ein Griff geht durch jeden Block. Drück sofort Schlag oder weich aus.', need: 2, count: (e, c) => { const ok = (e.type === 'evade' || e.type === 'tech' || e.type === 'hit' && c.open > 0) && e.who === 0; if (ok) c.open = 0; return +ok; } },
  { id: 't7', name: 'Fliegen', keys: ['jump'], text: 'Halte Sprung gedrückt, bis du fliegst. Lass los und flieg mit dem Joystick, wohin du willst.', gap: 2.5, need: 60, tick: s => +(s.f[0].state === 'fly') },
  { id: 't15', name: 'Höhe steuern', keys: ['jump', 'jump+ab'], text: 'Flieg los. Sprung halten: Du steigst. Daumen runterziehen: Du sinkst. Loslassen hält die Höhe, Antippen landet.', pc: 'Flieg los. Leertaste halten: Du steigst. G halten: Du sinkst. Loslassen hält die Höhe, Leertaste antippen landet.', gap: 2.5, need: 2, tick: (s, c) => { const f = s.f[0], k = f.state === 'fly' && f.sf > 20 ? f.hand > 0 && f.vy > .03 ? 'auf' : f.hand < 0 && f.vy < -.03 ? 'ab' : '' : ''; if (!k || c.got.has(k)) return 0; c.got.add(k); return 1; } },
  { id: 't8', name: 'Ki-Bombe', keys: ['ki'], text: 'Triff ihn aus der Ferne mit drei Ki-Bomben. Sie kosten etwas Mana.', gap: 5, need: 3, energy: 300, count: e => +(e.type === 'hit' && e.who === 0 && e.move === 'ki') },
  { id: 't9', name: 'Spezialangriff', keys: ['punch', 'punch', 'special'], seq: ['punch', 'punch', 'special'], moves: ['jab', 'cross', 'special'], demo: ['punch', 'punch', 'special'], text: 'Treffer laden dein Mana. Jetzt ist es voll: Beende eine Folge mit Spezial.', energy: 200, need: 1 },
  { id: 't16', name: 'Drei kleine Attacken', keys: ['special+auf', 'special+seit', 'special+ab'], text: 'Drück Spezial und zieh den Daumen: hoch, zur Seite, runter. Das sind drei verschiedene Attacken.', pc: 'Q ist der Sturmangriff, E der Fernangriff, X die Druckwelle. Probier alle drei.', gap: 1.9, energy: 100, all: ['rush', 'blast', 'quake'], free: true, demo: ['special+auf'], need: 3 },
  { id: 't17', name: 'Waffen-Spezial', keys: ['special'], text: 'Mit Aura leuchtet Spezial golden. Tipp drauf: So kommt der stärkste Angriff deiner Waffe.', aura: true, gap: 1.2, demo: ['special'], need: 1, count: e => +(e.type === 'cine' && e.who === 0 && !!e.art) },
  { id: 't19', name: 'Waffe wechseln', keys: ['punch', 'wechsel', 'punch'], waffen: true, demo: ['punch', 'wechsel', 'punch'], text: 'Du trägst zwei Waffen. Triff ihn, tipp auf das kleine Waffenbild und schlag sofort weiter.', pc: 'Du trägst zwei Waffen. Triff ihn mit J, wechsle mit B und schlag sofort weiter.', need: 2, count: (e, c) => { if (e.type === 'wechsel' && e.who === 0) c.open = 60; if (e.type === 'hit' && e.who === 0 && c.open > 0 && e.combo > 1) { c.open = 0; return 1; } return 0; } },
  { id: 't20', name: 'Finisher', keys: ['special'], fin: true, demo: ['special'], text: 'Dein Gegner ist fast besiegt. Leuchtet Spezial, tipp drauf! Im Kampf verdienst du ihn mit Konter oder langer Kombo.', gap: 1.2, need: 1, count: e => +(e.type === 'fin' && e.who === 0) },
  { id: 't21', name: 'Siegel', keys: [], fund: true, text: 'Gefundene Waffen zerbrechen. Tipp auf den gelben Knopf: Ein Siegel macht sie für immer zu deiner.', pc: 'Gefundene Waffen zerbrechen. Drück N: Ein Siegel macht sie für immer zu deiner.', need: 1, count: e => +(e.type === 'gebunden') },
];
function pick(c) { return { keys: c.steps, seq: c.steps, moves: c.moves, demo: c.steps, energy: c.energy ? 100 : 0 }; }
const drill = c => ({ id: c.id, name: c.name, text: c.info, need: 3, ...pick(c) });
export const DRILLS = [...COMBOS, ...EXTRA_COMBOS, ...TURNS].map(drill);

const ARROW = { vor: 0, zurueck: 180, hoch: -90, runter: 90, auf: -90, ab: 90, seit: 0 };
export function keyChips(steps, flip = false) { // Tasten als kleine Schilder
  return steps.map(k => { const w = document.createElement('span'); w.className = 'key'; for (const q of k.split('+')) { const e = document.createElement('i'); e.className = 'k-' + q; if (q in ARROW) { const a = flip && ARROW[q] % 180 === 0 ? 180 - ARROW[q] : ARROW[q]; e.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20"><path d="${q === 'seit' ? 'M4 12h16M9 7l-5 5 5 5M15 7l5 5-5 5' : 'M3 12h15M12 5l7 7-7 7'}" fill="none" stroke="currentColor" stroke-width="4" transform="rotate(${a} 12 12)"/></svg>`; e.setAttribute('aria-label', q); } else e.textContent = KEY[q]; w.append(e); } return w; });
}

export class Coach {
  // on: done(übung), next(), win() | list = Übungen, at = Start, auto = von selbst weiter
  constructor(list, at, auto, on) { Object.assign(this, { list, at, auto, on, ref: null }); this.begin(); }
  get g() { return this.list[this.at]; }
  begin() { this.have = 0; this.p = 0; this.got = new Set(); this.state = 'do'; this.wait = 0; this.demo = null; this.t = 0; this.fresh = true; this.rest = 70; this.act = 0; this.kind = null; this.open = 0; this.miss = this.early = false; this.draw(); }
  place(s, gap) { const d = (gap || this.g.gap || .95) / 2; s.f.forEach((f, i) => { Object.assign(f, { x: i ? d : -d, z: 0, y: 0, vx: 0, vy: 0, vz: 0, fx: i ? -1 : 1, fz: 0, state: 'idle', sf: 0, move: null, buf: null, hp: f.maxHp, flying: false, guard: MAX_GUARD }); }); s.cine = s.duel = null; s.konter = []; s.shots = []; s.stop = 0; s.combo.forEach(c => { c.hits = 0; }); }
  // Waffen passend zur Übung: sonst Fäuste ohne zweite Waffe
  ruest(s) { const g = this.g, f = s.f[0], faust = { weapon: 'faust', uses: -1, beute: '', plus: 1 }; Object.assign(f, faust, { slot: 0, w2: null, wt: 0, tausch: 0, siegel: 0, fin: 0 }); if (g.waffen) f.w2 = { ...faust, weapon: 'schwert' }; if (g.fund) Object.assign(f, fundWaffe('rost', WECHSEL.warn), { slot: 1, w2: faust, siegel: 1 }); }
  knopf(s) { const an = !!this.g.fund && siegelbar(s.f[0]), b = $('wsiegel'); if (an === this.gelb) return; this.gelb = an; b.hidden = !an; b.textContent = an ? 'Rostklinge für immer behalten' + (document.body.classList.contains('keyboard') ? ' (N)' : '') : ''; }
  me(s, input) { // eigene Eingabe, beim Vormachen kommt sie vom Trainer
    const D = this.demo; if (!D) return this.state === 'done' ? input & ~(IN.PUNCH | IN.KICK | IN.SPECIAL) : input; const f = s.f[0], m = f.move && MOVES[f.move]; D.t++;
    if (D.t < 40) return 0; if (!D.up) { D.up = true; return 0; }
    if (D.at < D.steps.length && (D.at === 0 ? true : m && f.state === 'attack' && (f.connected || m.hop) && f.sf >= m.start + 4)) { const [a, b] = D.steps[D.at++].split('+'), pull = PULLED[b], k = pull ? a : b || a; D.up = false; if (pull) { this.draw(D.at); return pull; } const ux = f.fx, uz = f.fz, dir = !b ? 0 : a === 'vor' ? dirBits(ux, uz) : a === 'zurueck' ? dirBits(-ux, -uz) : dirBits(uz, -ux) | (a === 'hoch' ? IN.UP : IN.DOWN); this.draw(D.at); return BIT[k] | dir; }
    if (D.at >= D.steps.length && !s.cine && f.state === 'idle' && ++D.end > 50) { this.demo = null; this.place(s); this.draw(); }
    return 0;
  }
  foe(s) {
    const f = s.f[1], o = s.f[0], k = this.g.foe, d = distance(f, o); if (k === 'block') return IN.BLOCK | IN.SOFT; if (!k || this.state === 'done') return 0;
    if (k !== 'attack') return this.lesson(f, o, k, d);
    if (d > 1.05) return dirBits(o.x - f.x, o.z - f.z); return this.t % 95 < 3 ? IN.PUNCH : 0;
  }
  // Übungsgegner: kommt heran, wartet kurz, holt dann gut sichtbar aus. Reihenfolge gemischt, aber fest.
  lesson(f, o, k, d) {
    if (this.act > 0) { this.act--; return k === 'grab' ? IN.BLOCK | IN.SOFT | (this.act < 2 ? IN.PUNCH : 0) : this.bits; }
    if (f.state !== 'idle' && f.state !== 'walk' || ['down', 'getup', 'airhit', 'ko', 'flip', 'held'].includes(o.state)) return 0;
    if (--this.rest > 0 || d > 1.05) return d > .95 ? dirBits(o.x - f.x, o.z - f.z) : 0;
    const n = this.turn = (this.turn || 0) + 1; this.kind = k === 'mix' ? [1, 0, 1, 1, 0, 0, 1, 0][n % 8] ? 'white' : 'red' : k === 'grab' ? 'red' : k; this.rest = 62 + n * 37 % 40; this.act = k === 'grab' ? 4 : 2;
    this.bits = this.kind === 'red' ? IN.UP | IN.KICK | dirBits(f.fx, f.fz) : n % 2 ? IN.DOWN | IN.KICK | dirBits(f.fx, f.fz) : IN.KICK | dirBits(-f.fx, -f.fz); return k === 'grab' ? IN.BLOCK | IN.SOFT : this.bits;
  }
  // Der richtige Knopf leuchtet, solange der Gegner ausholt (cue = bei so vielen Erfolgen hört die Hilfe auf)
  cue(s) {
    const g = this.g; if (!g.cue) return; const f = s.f[1], m = f.state === 'attack' && MOVES[f.move], w = this.state !== 'done' && this.have < g.cue && m && f.sf < m.start ? m.grab ? 'punch' : warnOf(m) : s.f[0].state === 'held' ? 'punch' : ''; if (w === this.lit) return; this.lit = w;
    document.querySelectorAll('#controls [data-btn]').forEach(b => b.classList.toggle('want', b.dataset.btn === w));
  }
  after(s, ev) { // nach jedem Schritt
    const g = this.g; this.t++; if (this.fresh) { this.fresh = false; this.place(s); this.ruest(s); }
    if (g.fund) { besiegeln(s, [s.f[0]]); if (this.state !== 'done') { if (s.f[0].uses > 0) s.f[0].uses = WECHSEL.warn; } } this.knopf(s);
    if (g.fin && !s.cine && this.state !== 'done') { s.f[0].fin ||= 1; if (s.f[1].state !== 'ko') s.f[1].hp = s.f[1].maxHp * .2; }
    if (g.aura && !s.cine && this.state !== 'done' && !['attack', 'cineA'].includes(s.f[0].state)) s.f[0].power = POWER.time;
    if (g.energy && !s.cine) s.f[0].energy = Math.max(s.f[0].energy, Math.min(MAX_ENERGY, g.energy)); if (g.foe === 'block') s.f[1].guard = MAX_GUARD; if (g.foe && g.foe !== 'block') s.f[0].guard = Math.max(40, s.f[0].guard);
    if (g.kont && !s.konter.length) s.f[0].kont = 0;
    this.cue(s); if (this.open > 0) this.open--; if (s.f[1].move === 'throw' && s.f[1].state === 'attack') this.open = 6; if (this.early && ev.some(e => e.type === 'tell')) { this.early = false; this.draw(); }
    if (g.hint && this.state !== 'done') for (const e of ev) { const bad = e.type === 'hit' && e.who === 1 || g.cue && this.kind === 'red' && e.type === 'block' && e.who === 1; if (bad !== this.miss && (bad || e.type === 'evade' || e.type === 'block' || e.type === 'tech')) { this.miss = !!bad; this.draw(); } }
    if (this.state === 'done') { if (--this.wait === 0 && this.auto) this.next(); return; } if (this.demo) return;
    if (g.seq) {
      const f = s.f[0]; for (const e of ev) if (e.type === 'hit' && e.who === 0 && !e.quiet) { const b = baseOf(e.move), M = g.moves; this.p = b === M[this.p] && (this.p === 0 || e.combo > 1) ? this.p + 1 : b === M[0] ? 1 : 0; if (this.p === M.length) { this.p = 0; this.have++; this.late = false; this.draw(g.seq.length); this.hold = 40; } else this.draw(this.p); }
      if (f.move === 'hop' && f.sf === 1) this.draw(this.p + 1); if (this.hold > 0 && --this.hold === 0) this.draw(0);
      if (this.p > 0 && f.state === 'idle' && s.f[1].state === 'idle') { this.p = 0; this.late = true; this.draw(0); }
    } else if (g.free) { const f = s.f[0], b = f.state === 'attack' ? baseOf(f.move) : f.state === 'shoot' ? f.shot : ''; if (g.all.includes(b) && !this.got.has(b)) { this.got.add(b); this.have++; this.draw(); } } // zählt auch, wenn der Gegner gerade zu weit weg ist
    else if (g.all) { for (const e of ev) if (e.type === 'hit' && e.who === 0) { const b = e.kind === 'blast' ? 'blast' : baseOf(e.move); if (g.all.includes(b) && !this.got.has(b)) { this.got.add(b); this.have++; this.draw(); } } }
    else { const was = this.have; if (g.count) for (const e of ev) this.have += g.count(e, this); if (g.tick) this.have += g.tick(s, this); if (this.have !== was && (g.need < 20 || this.have % 6 === 0)) this.draw(); }
    if (this.have >= g.need) { this.state = 'done'; this.wait = 110; this.draw(g.keys.length); this.on.done(g); }
  }
  show(s) { this.demo = { steps: this.g.demo, at: 0, t: 0, up: true, end: 0 }; this.p = 0; this.place(s, .95); this.ruest(s); this.draw(0); }
  next() { if (this.at + 1 >= this.list.length) { this.on.win(); return; } this.at++; this.begin(); }
  draw(lit = 0) {
    const g = this.g, done = this.state === 'done', n = Math.min(this.have, g.need); $('coach').className = done ? 'done' : this.demo ? 'demo' : ''; $('cname').textContent = done ? 'Geschafft!' : this.demo ? 'So geht es' : g.name;
    $('cprog').textContent = g.need > 20 ? Math.round(n / g.need * 100) + ' %' : g.need > 1 ? `${n} von ${g.need}` : ''; $('ctext').textContent = this.late && !done && !this.demo ? 'Zu langsam. Drück den nächsten Knopf direkt nach dem Treffer.' : this.early && !done ? 'Zu früh. Warte, bis der Schlag fast da ist.' : this.miss && !done ? g.hint : g.pc && document.body.classList.contains('keyboard') ? g.pc : g.text;
    const c = keyChips(g.keys); $('ckeys').replaceChildren(...c); c.forEach((e, i) => { if (g.all ? this.got.has(g.all[i]) : i < lit) e.classList.add('lit'); });
    $('cdemo').hidden = !g.demo || done || !!this.demo; $('cnext').hidden = !done || this.auto; const nx = !done && !this.demo && (g.all ? g.keys.find((_, i) => !this.got.has(g.all[i])) : g.cue ? '' : g.keys[Math.min(lit, g.keys.length - 1)]); this.lit = '';
    const want = nx ? nx.split('+').pop() : ''; document.querySelectorAll('#controls [data-btn]').forEach(b => b.classList.toggle('want', b.dataset.btn === want)); document.querySelector('#controls .stick').classList.toggle('want', want === 'stick' || !!nx && nx.includes('+'));
  }
  end() { $('wsiegel').hidden = true; document.querySelectorAll('#controls .want').forEach(b => b.classList.remove('want')); }
}
