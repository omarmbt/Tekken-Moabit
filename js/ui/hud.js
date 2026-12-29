// Anzeige über dem Spiel. Ändert die Seite nur, wenn sich ein Wert geändert hat.
import { NACHT_BIS } from '../sim/wetter.js';
import { ELEMENTS, FREUND, mixName } from '../data/elements.js';
import { FIGHTERS } from '../data/fighters.js';
import { MOVES, SIDE_COST, SHOTS, ART_NAMES, FIN_NAMES, comboVon, artOf, warnOf } from '../data/moves.js';
import { waffeVon } from '../data/beute.js';
import { buzz } from './settings.js';
import { FORM, typName } from '../data/rollen.js';
import { STREETS, GANG, KREIS, DIEB, streetOf, zeitDa, paketeDa, foesLeft } from '../sim/mission.js';
import { aufRoute } from '../sim/route.js';
import { bossOf } from '../sim/boss.js';
import { KONTER, konterOf, schlussOf } from '../sim/konter.js';
import { KLETTER } from '../sim/klettern.js';
import { remaining, zoneWait, outside, RUMBLE } from '../sim/rumble.js';
import { DUEL, TEAM, MAX_ENERGY, MAX_GUARD, LEVEL_ENERGY, WECHSEL, levelOf, side, mateOf, sceneOf, duelOf, eyeOf, FLY, STAM, kiCost } from '../sim/fight.js';
const $ = id => document.getElementById(id), WAFFE = { faust: '👊', box: '🥊', schwert: '🗡️', hammer: '🔨', stab: '🦯', bogen: '🏹' };
// Name eines Spezialangriffs: Stufe des Elements oder Waffen-Spezial
export const cineName = e => e.fin ? FIN_NAMES[e.fin] : e.art ? `${ELEMENTS[e.id].name}-${ART_NAMES[e.art]}` : ELEMENTS[e.id].moves[e.level - 1];

// Eine Reihe für alle Meldungen in der Bildmitte: nie zwei zugleich. Kampfmeldungen gehen vor, Hinweise (toast) warten, Gespräche und Tipps treten so lange zurück (Klasse sagt).
export const bahn = {
  art: '', bis: 0, neben: false, text: '', Q: [], t: 0,
  zeig(q) { const now = performance.now(), n = q.art === 'note', x = $('eff'), y = $('toast'); this.art = q.art; this.neben = !!q.side; this.text = q.text; this.q = q; this.bis = now + q.ms; x.className = n ? 'show' + (q.good ? ' good' : '') + (q.side ? ' side' : '') : ''; if (n) x.textContent = q.text; else y.textContent = q.text; y.classList.toggle('show', !n); document.body.classList.add('sagt'); clearTimeout(this.t); this.t = setTimeout(() => this.ende(), q.ms); },
  ende() { this.art = ''; const now = performance.now(); let q; while (q = this.Q.shift()) if (now < q.alt) return this.zeig(q); $('eff').className = ''; $('toast').classList.remove('show'); document.body.classList.remove('sagt'); },
  warte(q, halt) { if (q.text === this.text && this.art || this.Q.some(o => o.text === q.text)) return; q.alt = performance.now() + halt; this.Q.push(q); if (this.Q.length > 3) this.Q.shift(); },
  note(text, good, side) {
    const q = { art: 'note', text, good, side, ms: 1300 + Math.max(0, text.length - 22) * 32 }, rest = this.bis - performance.now(); if (this.art === 'note' && side && !this.neben && rest > 300) return this.warte(q, 2500);
    if (this.art === 'toast' && rest > 700) { const o = this.q; o.alt = performance.now() + 15000; o.ms = Math.max(1500, rest); this.Q.unshift(o); } this.zeig(q);
  },
  toast(text) { const q = { art: 'toast', text, ms: 2600 }; if (this.art) this.warte(q, 15000); else this.zeig(q); },
};
export class Hud {
  constructor(s) {
    this.last = {}; this.koT = 0; this.me = 0; this.reset(s);
  }
  set(id, prop, v) { const k = id + prop; if (this.last[k] === v) return false; this.last[k] = v; if (prop === 'text') $(id).textContent = v; else $(id).style[prop] = v; return true; }
  // Pfeil, Mitmachen und Warnung: Was soll ich jetzt drücken?
  jetzt(s, busy) {
    const a = s.f[this.me]; let w = ''; if (!this.watch && !busy && a.hp > 0 && !document.body.classList.contains('coached')) s.f.forEach((f, i) => { const m = f.state === 'attack' && MOVES[f.move]; if (!m || f.tg !== this.me || side(s, i) === side(s, this.me) || f.sf >= m.start || Math.hypot(f.x - a.x, f.z - a.z) > (m.reach || 1) + 1.4) return; const k = warnOf(m); if (k && w !== 'dodge') w = k; });
    if (this.last.jetzt !== w) { this.last.jetzt = w; document.querySelector('.btn.dodge').classList.toggle('jetzt', w === 'dodge'); $('btnBlock').classList.toggle('jetzt', w === 'block'); $('btnBlock').classList.toggle('rot', w === 'dodge'); } // rot nur in der einfachen Steuerung zu sehen, dort weicht derselbe Knopf aus
  }
  banner(text, color = '') { const b = $('banner'); b.textContent = text; b.style.color = color; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
  note(text, good, side) { bahn.note(text, good, side); }
  event(e, s) {
    // Zu viert: Spezialangriffe der anderen nur als kleine Zeile, das große Banner gehört den Beteiligten
    const me = this.me, out = this.n > 2 && ['cine', 'team', 'duel'].includes(e.type) && ![e.who, e.to, e.mate].includes(this.watch ? -1 : eyeOf(s, me));
    if (out) { const n = i => (FIGHTERS[s.f[i].id] || FIGHTERS.riko).name; this.note(e.type === 'duel' ? `Strahlenduell: ${n(e.who)} gegen ${n(e.to)}` : `${n(e.who)}: ${e.type === 'team' ? mixName(e.id, e.id2) : cineName(e)}`, side(s, e.who) === side(s, me), true); return; }
    if (s.r) this.rumble(e, s); if (s.q?.boss && this.boss(e, s)) return;
    if (e.type === 'arrive' && s.q?.welt && !e.boss) return; if (e.type === 'street') { const S = streetOf(s); this.banner(S.name + '!', '#ffd21f'); this.note(S.art === 'chef' ? `Besieg ${GANG[S.who[0]].name}, dann hauen alle ab` : S.tipp, true); } if (e.type === 'spaet') this.banner('Zeit um! Verstärkung kommt', '#ff6a4a'); if (e.type === 'cleared' && !e.last) { this.banner('Geschafft!', '#7dffb0'); this.note('Weiter zum grünen Licht', true); }
    if (e.type === 'dieb') { this.banner('Haltet den Dieb!', '#ff8a3a'); this.note('Lauf durch und bleib dran', true); } if (e.type === 'erwischt') { this.banner('Erwischt!', '#7dffb0'); this.note(`${DIEB.lohn} Gegner weniger an der nächsten Ecke`, true); } if (e.type === 'entkommen') this.banner('Entwischt! Er holt Verstärkung', '#ff6a4a'); if (e.type === 'paket') this.note(e.left ? e.left === 1 ? 'Gesichert! Noch 1 Paket' : `Gesichert! Noch ${e.left} Pakete` : 'Alle Pakete gesichert!', true); if (e.type === 'cleared' && e.last) this.banner('Moabit gehört euch!', '#7dffb0'); if (e.type === 'arrive' && e.boss) this.banner(FIGHTERS[s.f[e.who].id].name + '!', '#ff6a4a');
    if (e.type === 'helped') this.note(e.by === me && !this.watch ? 'Stark! Du bekommst Mana' : e.who === me ? 'Weiter geht es!' : `${(FIGHTERS[s.f[e.who].id] || FIGHTERS.riko).name} steht wieder`, true); if (e.type === 'beaten') this.banner('Geschlagen!', '#ff6a4a');
    if (e.type === 'cine' || (e.type === 'power' && e.who === me)) { const el = ELEMENTS[e.id || this.el]; this.banner(e.id ? cineName(e) : e.form ? 'Verwandlung!' : el.name + '-Aura!', el.light); }
    if (!this.watch) { if (e.type === 'power' && e.form && s.f[me].tg === e.who && e.who !== me) this.note('Er verwandelt sich!'); if (e.type === 'glut' && e.who === me) this.note('Du brennst kurz!'); if (e.type === 'lenk' && e.who === me) this.note('Umgelenkt!', true); }
    if (e.type === 'round') this.banner(e.last ? 'Letzte Runde' : 'Runde ' + e.n); if (e.type === 'go') { this.banner('Kampf!', '#ff6a4a'); $('ko').classList.remove('show'); this.koT = 0; } if (e.type === 'time') this.banner(e.who < 0 ? 'Unentschieden' : 'Zeit um!');
    if (e.type === 'rage' && !(s.r && e.who !== me && s.f[me].tg !== e.who)) this.banner(e.who === me ? e.heal ? `Wut! +${e.heal} Leben` : 'Wut! Jetzt bist du stärker' : side(s, e.who) === side(s, me) && !s.free ? 'Partner in Wut!' : 'Gegner in Wut!', '#ff6a4a'); if (e.type === 'tech' && !(s.r && ![e.who, s.f[e.who].tg].includes(me))) this.banner('Griff gelöst'); if (e.type === 'free' && e.who === me && !this.watch) this.note('Befreit!', true); if (e.type === 'evade' && e.who === me && !this.watch && !e.konter) this.note(e.perfect ? 'Perfekt! Jetzt kontern' : 'Ausgewichen!', true); if (e.type === 'konter' && e.to === me && !this.watch) this.note('Er weicht aus und kontert!'); if (e.type === 'duel' && !(s.r && ![e.who, e.to].includes(me))) this.banner('Strahlenduell!', '#ffffff');
    if (e.type === 'cine' && e.who === me) this.special = cineName(e); if (e.type === 'poor' && e.who === me && !this.watch) this.note(`Zu wenig Mana, du brauchst ${SIDE_COST}`);
    // Finisher und Waffen: kurz sagen, was los ist und was man tun kann
    if (e.type === 'verdient' && e.who === me && !this.watch) this.note('Finisher verdient! Er wartet, bis dein Gegner fast besiegt ist', true, true);
    if (e.type === 'reif' && !this.watch) { if (e.who === me) this.note(document.body.classList.contains('keyboard') ? 'Finisher bereit: Taste I!' : 'Finisher bereit: Spezial!', true); else if (s.f[e.who].tg === me && side(s, e.who) !== side(s, me)) this.note('Achtung, er hat einen Finisher! Weich aus'); }
    if (e.type === 'wbreak' && e.who === me && !this.watch) this.note(`${waffeVon(e.beute)?.name || 'Deine Waffe'} ist zerbrochen!`);
    if (e.type === 'wwarn' && e.who === me && !this.watch) this.note(`${waffeVon(e.beute)?.name || 'Deine Waffe'} geht gleich kaputt! Noch ${WECHSEL.warn} Treffer`);
    if (e.type === 'hit' && e.strafe && e.who === me && !this.watch) this.note('Bestraft! Extra Schaden', true);
    if (e.type === 'hit' && e.schluss && e.who === me && !this.watch) this.note(e.riese ? 'Gipfelschlag!' : schlussOf(s.f[me].weapon).name + '!', true);
    if (e.type === 'hit' && e.who === me) {
      $('move').textContent = e.move === 'special' ? this.special : (e.surge ? ELEMENTS[this.el].name + ' + ' : '') + (MOVES[e.move] || SHOTS[e.move]).name; $('last').classList.add('show');
      if (e.combo === 1) this.folge = []; const M = MOVES[e.move]; this.folge.push(M?.base || e.move); const K = comboVon(this.folge.slice(-3)); this.kname = K && !e.kind ? K.name + '!' : ''; if (this.kname) $('kname').classList.remove('da'), void $('kname').offsetWidth, $('kname').classList.add('da');
      const c = $('combo'); c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); c.dataset.heat = e.combo >= 6 ? 2 : e.combo >= 3 ? 1 : 0;
    }
    if (e.type === 'hit' && e.to === me && !this.watch && e.dmg >= 120 && !e.ko) this.note(`Schwer getroffen: ${e.move === 'special' ? 'Spezialangriff' : (MOVES[e.move] || SHOTS[e.move])?.name || 'Treffer'}${s.f[e.who].power > 0 ? ' mit Aura' : ''}${s.f[e.who].rage > 0 ? ' in Wut' : ''}`); // große Treffer erklären sich: warum ist so viel Leben weg?
    if (e.type === 'block' && e.durch && !this.watch) { if (e.to === me) this.note('Halb geblockt! Perfekt geblockt stoppt ihn ganz', false, true); else if (e.who === me) this.note('Halb durch den Block!', true, true); }
    if (e.type === 'block' && e.ab && e.to === me && !this.watch) this.note('Abgelenkt!', true, true); if (e.type === 'paar' && !this.watch && [e.who, e.mate].includes(me) && performance.now() - (this.paarT || -9e3) > 5000) { this.paarT = performance.now(); this.note(e.luft ? 'Zuspiel! Mehr Schaden' : 'Zusammen! Mehr Schaden', true, true); } if (e.type === 'fusion') this.note(`Doppel-Ki: ${mixName(e.el, e.el2)}!`, true, side(s, e.who) !== side(s, me)); if (e.type === 'zusammen') this.note('Zusammen besiegt: mehr Erfahrung', true, true);
    if (e.type === 'ziel' && e.who === me && !this.watch) buzz(8);
    if (e.type === 'offer' && e.who === me && !this.watch) buzz(40);
    if (e.type === 'team') { const n = mixName(e.id, e.id2); this.banner(n + '!', ELEMENTS[e.id2].light); this.note('Teamangriff!', true); if (e.who === me || e.mate === me) this.special = n; }
    if (e.type === 'assist' && (e.who === me || e.mate === me)) this.assist = 1.2;
    if (e.type === 'hit' && e.eff && (this.n < 3 || e.who === me || e.to === me)) this.note(e.eff > 0 ? 'Volle Wirkung!' : 'Kaum Wirkung …', e.eff > 0);
    if (e.type === 'hit') {
      // Der Balken des Getroffenen zuckt, je härter desto mehr
      const b = $('hp' + this.slot?.indexOf(e.to ?? 1 - e.who))?.parentNode; if (b) { b.classList.remove('ouch', 'hard'); void b.offsetWidth; b.classList.add(e.power >= 9 ? 'hard' : 'ouch'); }
      if (e.ko && s.q) { if (e.to === me && !this.watch) this.banner(s.q.lives ? 'Gleich stehst du wieder' : s.q.n > 1 ? 'Ein Freund kann dir aufhelfen' : 'K.O.'); else if (e.to < s.q.n) this.note('Hilf auf: stell dich daneben!', true, true); }
      else if (e.ko && s.r) { if (e.who === me && !this.watch) { $('ko').classList.add('show'); this.koT = 1; } }
      else if (e.ko) { $('ko').classList.add('show'); this.koT = 1.5; if (e.to === me && !this.watch && s.f[mateOf(s, me)]?.hp > 0) this.banner('Dein Partner kämpft weiter'); }
    }
  }
  // Konter-Moment: Aufforderung mit Balken. Der Balken zeigt, wie viel Zeit bis zum nächsten Tipper bleibt
  konter(s, eye) {
    const c = this.watch ? null : s.cines.find(c => c.wait > 0 && c.ally === this.me); if (c) { if (this.last.kont !== -2) { this.last.kont = -2; $('kontt').textContent = 'Team-Angriff!'; $('konts').textContent = document.body.classList.contains('keyboard') ? 'Drück jetzt I' : 'Tippe jetzt auf Spezial'; $('kont').hidden = false; } this.set('kontb', 'transform', `scaleX(${Math.max(0, c.wait / TEAM.wait).toFixed(2)})`); return; }
    const q = this.watch ? null : konterOf(s, eye), on = !!q && q.who === eye && eye === this.me && q.p !== 'end', n = on ? q.p === 'wait' ? 0 : q.p === 'lauf' ? .5 : q.p === 'warte' ? .7 : Math.max(1, q.n) : -1; if (this.last.kont !== n) { this.last.kont = n; /* neu */ $('kont').hidden = !on; document.body.classList.toggle('kontern', on); if (on) { $('kontt').textContent = n === .5 ? 'Hoch da!' : n === .7 ? 'Gleich zusammen!' : n ? n >= 20 ? 'Wahnsinn!' : n >= 12 ? 'Unglaublich!' : 'Schneller tippen!' : q.riese ? 'Klettern!' : 'Jetzt angreifen!'; $('konts').textContent = n === .5 ? 'Oben weiter tippen' : n === .7 ? 'Warte auf deine Freunde' : n ? `${n} Treffer, Schlag oder Kick` : q.riese ? 'Schlag antippen: am Riesen hoch!' : 'Schlag antippen, so schnell du kannst'; } }
    if (on) this.set('kontb', 'transform', `scaleX(${Math.max(0, q.p === 'wait' ? 1 - q.t / KONTER.wait : q.p !== 'hit' ? 1 : 1 - q.z / (q.riese ? KLETTER : KONTER).zeit).toFixed(2)})`);
  }
  // Boss-Kampf: Ansagen zum Riesen. Bei den ersten Malen steht dabei, wie man dem Angriff entkommt
  boss(e, s) {
    const B = bossOf(s), i = s.q.n;
    if (e.type === 'halbzeit') { this.banner(s.f[i].wut < 2 ? 'Jetzt wird es ernst!' : B.name + ' tobt!', ELEMENTS[B.el].light); return true; } if (e.type === 'gemeinsam') { this.banner('Zusammen!', '#ffd21f'); return true; } if (e.type === 'taumel' && s.f[this.me]?.hp > 0 && !this.watch) this.note('Geh nah ran und tipp Schlag', true, true);
    if (e.type === 'bossda') { this.banner(B.name + '!', ELEMENTS[B.el].light); this.rat = {}; } else if (e.type === 'taumel') this.banner((s.q.n > 1 ? 'Er taumelt! Alle hoch!' : 'Er taumelt! Hoch da!').replace('Er', B.look.sex === 'f' ? 'Sie' : 'Er'), '#ffd21f'); else if (e.type === 'rage' && e.who === i) s.f[i].wut > 1 && this.banner(s.f[i].wut > 1 ? 'Jetzt gibt es keine Gnade!' : B.name + ' tobt!', '#ff6a4a'); else if (e.type === 'cleared') this.banner('Riesig! Besiegt!', '#7dffb0'); else if (e.type === 'wieder') this.banner('Noch einmal!', '#ffd21f');
    else if (e.type === 'bzug') { const t = { b_smash: 'Raus aus dem roten Kreis!', b_sweep: 'Weg vom Riesen!', b_stomp: 'Spring über die Welle!', b_leap: 'Raus aus dem roten Kreis!', b_charge: 'Zur Seite!', b_rain: 'Bleib in Bewegung!', b_ring: 'Lauf ins Grüne, dicht zum Riesen!', b_halb: { beton: 'Zwischen die Risse!', glut: 'Zwischen die Flammen!', nacht: 'Erst weg, dann schnell zu ihm!' }[s.q.boss] }[e.move], n = (this.rat ||= {})[e.move] = (this.rat[e.move] || 0) + 1; if (t && n < 4) this.note(t, true, true); return true; }
    else return false; return true;
  }
  // Kiez-Rumble: nur melden, was mich angeht oder die Runde verändert
  rumble(e, s) {
    const me = this.watch ? -1 : this.me, n = i => (FIGHTERS[s.f[i].id] || FIGHTERS.riko).name;
    if (e.type === 'out') { if (e.who === me) this.banner(`Raus! Platz ${e.place}`, '#ff6a4a'); else if (e.by === me && me >= 0) this.note(`${n(e.who)} ist raus: +1 Punkt, etwas Leben zurück`, true); else this.note(`${n(e.who)} ist raus${e.by >= 0 ? `, von ${n(e.by)}` : ''}`, false, true); }
    else if (e.type === 'zone') this.banner(e.final ? 'Jetzt brennt es überall!' : 'Der Ring wird enger!', '#ff8a3a'); else if (e.type === 'rwin') this.banner(e.who < 0 ? 'Unentschieden' : e.who === me ? 'Du gewinnst die Runde!' : `${n(e.who)} gewinnt die Runde`, e.who === me ? '#7dffb0' : '#ffd21f');
    else if (e.type === 'burn' && e.who === me && outside(s, s.f[me])) this.note('Zurück in den Ring!'); else if (e.type === 'arrive') this.note(`${n(e.who)} rückt nach`, false, true);
  }
  // Beim Laden einmal jeden Zustand der Anzeige unsichtbar blass zeigen. Der Browser baut Farbverläufe, Leuchten und Schrift erst beim ersten Zeigen, das stockt sonst mitten im Kampf.
  warm(state) {
    const B = document.body.classList, btn = $('btnSpecial'), all = q => [...document.querySelectorAll(q)], bars = all('#hud .bar'), guards = all('#hud .guard'), keys = all('#controls .btn'), cls = (L, c, on) => L.forEach(e => e.classList.toggle(c, on)), level = (n, fill) => { btn.dataset.level = n; btn.style.setProperty('--fill', fill); }, size = k => { for (const id of ['hp0', 'hp1', 'gh0', 'gh1', 'en0', 'en1', 'gd0', 'gd1', 'flyfill']) $(id).style.transform = `scaleX(${k})`; };
    const steps = [
      () => { level(0, '0deg'); size(1); cls(guards, 'show', true); cls([$('combo'), $('last'), $('flybar')], 'show', true); $('hits').textContent = '1234567890'; this.banner('Runde 1'); },
      () => { level(1, '120deg'); size(.6); cls(bars, 'hard', true); cls([$('combo')], 'bump', true); cls(keys, 'on', true); btn.classList.add('art', 'side'); B.add('flying'); $('controls').dataset.pull = 'x'; $('gh0').style.transform = $('gh1').style.transform = 'scaleX(.8)'; },
      () => { level(2, '240deg'); size(.2); cls(bars, 'hard', false); cls(bars, 'ouch', true); cls(guards, 'low', true); cls(keys, 'on', false); btn.classList.remove('art', 'side'); B.remove('flying'); $('controls').dataset.pull = ''; $('duel').hidden = $('mark').hidden = $('kont').hidden = false; $('eff').className = 'show good'; },
      () => { level(3, '360deg'); size(.01); cls(bars, 'ouch', false); $('ko').classList.add('show'); this.banner('Kampf!', '#ff6a4a'); },
      () => { size(0); level(0, '40deg'); },
    ];
    let n = 0; B.add('warm'); const step = () => {
      const on = B.contains('playing'); if (!on && n < steps.length * 10) { if (n % 10 === 0) steps[n / 10](); n++; requestAnimationFrame(step); return; }
      B.remove('warm'); $('kont').hidden = true; cls([...bars, ...guards, ...keys, $('combo'), $('flybar'), $('eff')], 'show', false); for (const c of ['hard', 'ouch', 'low', 'good', 'bump']) cls([...bars, ...guards, $('eff'), $('combo')], c, false); $('hits').textContent = '0'; $('eff').className = '';
      if (on) { this.last = {}; $('last').classList.remove('show'); } else this.reset(state()); // hat der Kampf schon begonnen, setzt update() alles neu
    }; requestAnimationFrame(step);
  }
  // Welche Kämpfer stehen links und rechts oben? Zu viert: ich und mein Ziel groß, die beiden Partner klein darunter
  slots(s) { if (s.f.length < 3) return [0, 1]; if (s.r) { const i = eyeOf(s, this.me); return [i, s.f[i].tg]; } const t = s.f[this.me].tg; return side(s, this.me) && !s.free ? [t, this.me] : [this.me, t]; }
  label(s) { this.slot.forEach((n, i) => { const f = s.f[n], el = ELEMENTS[f.el], m = s.f[mateOf(s, n)]; $('name' + i).textContent = f.bag ? 'Boxsack' : (FIGHTERS[f.id] || FIGHTERS.riko).name; $('el' + i).textContent = f.bag ? '' : typName(f.el, f.stil); $('el' + i).style.color = el.light; if (m) $('mn' + i).textContent = (FIGHTERS[m.id] || FIGHTERS.riko).name; }); }
  reset(s) {
    this.ghost = s.f.map(f => f.hp); this.last = {}; this.n = s.f.length; this.assist = 0; this.el = s.f[this.me].el; const B = document.body.classList; B.toggle('match', s.match); B.toggle('mission', !!s.q || !!s.r); B.toggle('rumble', !!s.r); B.toggle('riese', !!s.q?.boss); B.toggle('strecke', !!s.q?.route); $('mates').replaceChildren(...(s.q && s.q.n > 1 ? s.f.slice(0, s.q.n).map((f, i) => { const d = document.createElement('div'), n = document.createElement('span'), u = document.createElement('u'), b = document.createElement('i'); d.hidden = i === this.me && !this.watch; n.style.color = i === this.me ? '' : FREUND[i]; n.textContent = (FIGHTERS[f.id] || FIGHTERS.riko).name; u.append(b); d.append(n, u); return d; }) : [])); B.toggle('team', this.n > 2 && !s.free); B.remove('joinin'); $('banner').classList.remove('show'); $('duel').hidden = true; this.special = ELEMENTS[this.el].moves[0]; $('mark').hidden = true;
    this.slot = this.slots(s); this.label(s);
    for (const b of ['btnSpecial', 'btnKi']) { $(b).style.setProperty('--el', ELEMENTS[this.el].color); $(b).firstElementChild.dataset.i = ELEMENTS[this.el].icon; }
    $('move').textContent = '–'; this.folge = []; this.kname = ''; $('last').classList.remove('show'); $('ko').classList.remove('show'); this.koT = 0; }
  // Straßenkampf: was gerade zu tun ist
  etappe(s) {
    const q = s.q, S = streetOf(s), f = s.f[this.me], left = foesLeft(s), wo = `${q.stage + 1} von ${STREETS.length}`; if (q.phase === 'jagd') { const d = s.f[q.n]; return d.out ? 'Hinterher!' : `Hinterher! Noch ${Math.max(1, Math.round(Math.hypot(d.x - f.x, d.z - f.z)))} m`; }
    if (q.phase !== 'fight') return ['won', 'lost'].includes(q.phase) ? `Etappe ${wo}` : q.wait > 0 && q.n > 1 ? 'Warte auf deine Freunde' : `Etappe ${wo} · ${Math.max(5, Math.round(Math.abs(S.d - aufRoute(f.x, f.z).d) / 5) * 5)} m`;
    return S.art === 'pakete' ? `Noch ${paketeDa(s)} ${paketeDa(s) === 1 ? 'Paket' : 'Pakete'}` : S.art === 'halten' ? `Halte den Kreis: noch ${Math.max(0, Math.ceil((KREIS.t - q.halt) / 60))} s` : S.art === 'chef' ? `Besieg ${GANG[S.who[0]].name}, den Boss der Bande` : S.art === 'eile' && !q.spaet ? `Noch ${Math.max(0, Math.ceil(zeitDa(s) / 60))} s · ${left === 1 ? 'noch 1 Gegner' : `noch ${left} Gegner`}` : S.art === 'eile' ? `Verstärkung ist da · ${left === 1 ? 'noch 1 Gegner' : `noch ${left} Gegner`}` : `${S.ziel} · ${left === 1 ? 'noch 1 Gegner' : `noch ${left} Gegner`}`;
  }
  // Zeiger zum Item am Bildrand
  mark(m) {
    if (this.last.mark !== m.on) { this.last.mark = m.on; $('mark').hidden = !m.on; }
    const t = m.hilf ? 'Hilf auf' : m.ziel ? 'Ziel' : m.dieb ? 'Dieb' : m.way ? 'Weiter' : m.paket ? 'Paket' : m.arm ? 'Waffe' : 'Item'; if (m.on && this.last.mtext !== t) { this.last.mtext = t; $('mark').querySelector('span').textContent = t; }
    if (m.on) { $('mark').style.transform = `translate(${((m.x + 1) / 2 * innerWidth).toFixed(0)}px, ${((1 - m.y) / 2 * innerHeight).toFixed(0)}px)`; $('markarrow').style.transform = `rotate(${m.a.toFixed(2)}rad) translateX(30px)`; }
  }
  update(s, dt) {
    const S = this.slots(s); const who = s.f[S[1]].id; if (S[0] !== this.slot[0] || S[1] !== this.slot[1] || this.last.who !== who) { this.last.who = who; this.slot = S; this.label(s); }
    s.f.forEach((f, i) => { const c = s.combo[s.f.length > 2 ? f.by < 0 ? f.tg : f.by : 1 - i]; this.ghost[i] = f.hp >= this.ghost[i] ? f.hp : c.t > 12 || f.hp <= 0 ? Math.max(f.hp, this.ghost[i] - f.maxHp * dt * .9) : this.ghost[i]; });
    S.forEach((n, i) => {
      const f = s.f[n], max = f.maxHp, m = s.f[mateOf(s, n)];
      this.set('hp' + i, 'transform', `scaleX(${(f.hp / max).toFixed(3)})`); this.set('gh' + i, 'transform', `scaleX(${(this.ghost[n] / max).toFixed(3)})`);
      this.set('en' + i, 'transform', `scaleX(${(f.energy / MAX_ENERGY).toFixed(2)})`);
      this.set('fo' + i, 'transform', `scaleX(${(f.form > 0 ? Math.min(1, f.form / FORM.time) : f.voll / FORM.full).toFixed(2)})`); if (this.last['fv' + i] !== f.form > 0) { this.last['fv' + i] = f.form > 0; $('fo' + i).parentNode.classList.toggle('on', f.form > 0); }
      if (m) { this.set('mh' + i, 'transform', `scaleX(${(m.hp / m.maxHp).toFixed(3)})`); this.set('ml' + i, 'text', m.hp <= 0 ? 'K.o.' : levelOf(m) ? String(levelOf(m)) : ''); const out = m.hp <= 0; if (this.last['mo' + i] !== out) { this.last['mo' + i] = out; $('mini' + i).classList.toggle('out', out); } }
    });
    if (s.q?.welt && this.last.riese !== !!s.q.boss) { this.last.riese = !!s.q.boss; document.body.classList.toggle('riese', this.last.riese); }
    if (s.q) { const q = s.q, welt = !!q.welt, left = q.left + s.f.filter((f, i) => i >= q.n && f.hp > 0).length, T = s.f[s.f[this.me].tg], none = !T || T.out || welt && !T.wach; if (q.boss) { const b = s.f[q.n], out = b.state === 'broken', g = out ? 1 - b.sf / 230 : b.guard / 100; this.set('bname', 'text', bossOf(s).name); this.set('blives', 'text', q.lives && !q.train ? '❤️'.repeat(q.lives) + ' Rettung' : ''); this.set('bhp', 'transform', `scaleX(${(b.hp / b.maxHp).toFixed(3)})`); this.set('bgh', 'transform', `scaleX(${(this.ghost[q.n] / b.maxHp).toFixed(3)})`); this.set('bgd', 'transform', `scaleX(${Math.max(0, g).toFixed(2)})`); if (this.last.taumelt !== out) { this.last.taumelt = out; $('boss').classList.toggle('taumelt', out); $('bgt').textContent = out ? 'Taumelt! Mehr Schaden' : 'Standkraft'; } } else if (!welt) this.set('mname', 'text', STREETS[q.stage].name); if (q.route) this.set('minfo', 'text', this.etappe(s) + (q.n < 2 ? ` · ${'❤️'.repeat(q.lives + 1)}` : '')); if (this.last.none !== none) { this.last.none = none; document.body.classList.toggle('nofoe', none); } [...$('mates').children].forEach((d, i) => { const f = s.f[i], v = (f.hp > 0 ? f.hp / f.maxHp : f.help / 80).toFixed(2), k = 'mt' + i; if (this.last[k] === v + (f.hp > 0)) return; this.last[k] = v + (f.hp > 0); d.classList.toggle('out', f.hp <= 0); d.lastChild.firstChild.style.transform = `scaleX(${v})`; }); }
    if (s.r) { // oben in der Mitte: wer noch dabei ist und was der Ring macht
      const r = s.r, w = zoneWait(s), b = r.board[r.who[this.me]], sec = Math.ceil(w / 60), none = !!s.f[S[1]].out; this.set('mname', 'text', `Noch ${remaining(s)} von ${r.total}`); if (this.last.none !== none) { this.last.none = none; document.body.classList.toggle('nofoe', none); }
      this.set('minfo', 'text', `Runde ${s.round} von ${r.rounds}${this.watch ? '' : ` · ${b.pts} ${b.pts === 1 ? 'Punkt' : 'Punkte'}`}${s.phase !== 'fight' || w < 0 ? '' : w > 0 ? sec <= 15 ? ` · Ring enger in ${sec} s` : '' : r.zone > RUMBLE.small ? ' · Ring wird enger' : ' · Endspurt'}`); const hot = !this.watch && s.f[this.me].hp > 0 && s.phase === 'fight' && outside(s, s.f[this.me]); if (this.last.hot !== hot) { this.last.hot = hot; document.body.classList.toggle('burning', hot); }
    }
    const offer = !this.watch && s.cines.some(c => c.wait > 0 && c.ally === this.me), eye = this.watch ? -1 : eyeOf(s, this.me), D = duelOf(s, eye); if (this.last.offer !== offer) { this.last.offer = offer; document.body.classList.toggle('joinin', offer); }
    if (s.match) { const c = Math.ceil(s.clock / 60), h = !!s.time && c <= 10; this.set('clock', 'text', s.time ? String(c) : '∞'); if (this.last.hurry !== h) { this.last.hurry = h; $('clock').classList.toggle('low', h); } }
    const du = !!D; if (this.last.duel !== du) { this.last.duel = du; $('duel').hidden = !du; } if (du) this.set('duelbar', 'transform', `scaleX(${Math.max(.04, Math.min(.96, .5 + (D.n[0] - D.n[1]) / DUEL.lead / 2)).toFixed(3)})`);
    this.set('wins', 'text', `${s.f[0].wins} : ${s.f[1].wins}`);
    S.forEach((n, i) => { const f = s.f[n]; this.set('pw' + i, 'text', f.power > 0 ? 'Aura ' + Math.ceil(f.power / 60) : ''); });
    S.forEach((n, i) => {
      const f = s.f[n], g = f.guard / MAX_GUARD, on = g < 1;
      this.set('gd' + i, 'transform', `scaleX(${g.toFixed(2)})`);
      if (this.last['gs' + i] !== on) { this.last['gs' + i] = on; $('gd' + i).closest('.guard').classList.toggle('show', on); }
      const low = g < .35; if (this.last['gl' + i] !== low) { this.last['gl' + i] = low; $('gd' + i).closest('.guard').classList.toggle('low', low); if (n === this.me) $('btnBlock').classList.toggle('low', low); }
    });
    const c = s.combo[this.me], show = c.hits > 0 && c.t < 75;
    if (show) { this.set('hits', 'text', String(c.hits)); this.assist = Math.max(0, this.assist - dt); this.set('hitw', 'text', this.assist > 0 ? 'Team-Kombo!' : c.hits === 1 ? 'Treffer' : 'Treffer!'); this.set('kname', 'text', this.kname); }
    if (this.last.show !== show) { this.last.show = show; $('combo').classList.toggle('show', show); }
    const me = s.f[this.me], flying = me.fly < FLY.max - 5 && !(s.q?.welt && s.q.stufe < NACHT_BIS) /* in der Welt lernt man es erst */, run = !flying && me.stam < STAM.max - 8, bar = flying ? 'Flug' : run ? me.tired ? 'Puste weg' : 'Ausdauer' : ''; if (this.last.fl !== bar) { this.last.fl = bar; $('flybar').classList.toggle('show', !!bar); $('flybar').classList.toggle('low', me.tired); if (bar) $('flylabel').textContent = bar; } this.set('flyfill', 'transform', `scaleX(${(flying ? me.fly / FLY.max : me.stam / STAM.max).toFixed(2)})`);
    // Finisher am Spezial-Knopf: 1 = verdient (goldener Rand), 2 = bereit (leuchtet). Dazu die zweite Waffe
    if (this.last.fin !== me.fin) { this.last.fin = me.fin; this.last.lv = -1; const B = $('btnSpecial').classList; B.toggle('verdient', me.fin === 1); B.toggle('fin', me.fin === 2); }
    const w2 = me.w2, wx = w2 ? `${w2.weapon}|${w2.beute}|${me.uses}` : ''; if (this.last.wx !== wx) { this.last.wx = wx; if (w2) { $('wneu').textContent = WAFFE[w2.weapon]; const wenig = me.uses > 0 && me.uses <= WECHSEL.warn; $('wuses').textContent = me.uses > 0 ? me.uses : ''; $('btnWechsel').classList.toggle('low', wenig); $('btnWechsel').style.borderColor = waffeVon(w2.beute)?.farbe || ''; } }
    const ammo = Math.floor(me.energy / kiCost(me)); if (this.last.am !== ammo) { this.last.am = ammo; $('kin').textContent = ammo; $('btnKi').classList.toggle('empty', !ammo); }
    const lv = levelOf(me), fill = (lv === 3 ? 360 : me.energy % LEVEL_ENERGY / LEVEL_ENERGY * 360).toFixed(0) + 'deg';
    if (this.last.fill !== fill) { this.last.fill = fill; $('btnSpecial').style.setProperty('--fill', fill); }
    const art = !!artOf(me), side = me.energy >= SIDE_COST, up = !!me.flying; if (this.last.art !== art) { this.last.art = art; $('btnSpecial').classList.toggle('art', art); this.last.lv = -1; } if (this.last.side !== side) { this.last.side = side; $('btnSpecial').classList.toggle('side', side); } if (this.last.up !== up) { this.last.up = up; document.body.classList.toggle('flying', up); }
    this.konter(s, eye); const cine = !!sceneOf(s, eye); this.jetzt(s, cine || !!D || document.body.classList.contains('kontern')); if (this.last.cine !== cine) { this.last.cine = cine; document.body.classList.toggle('cine', cine); }
    if (this.last.lv !== lv) { this.last.lv = lv; $('btnSpecial').dataset.level = lv; $('speclv').textContent = me.fin === 2 ? 'Finisher!' : art ? 'Waffe!' : lv ? 'Stufe ' + lv : ''; }
    S.forEach((n, i) => { const l = levelOf(s.f[n]); if (this.last['l' + i] !== l) { this.last['l' + i] = l; $('en' + i).parentNode.dataset.level = l; $('lv' + i).textContent = l || ''; } });
    if (this.koT > 0 && (this.koT -= dt) <= 0) $('ko').classList.remove('show');
  }
}
