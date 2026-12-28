// Bereich „Minispiele“: Auswahl und Sandsack-Rekord mit eigener Rangliste. Die Regeln stehen in sim/sandsack.js.
import { BEUTE, TEILE } from '../data/beute.js';
import { cleanLook } from '../data/looks.js';
import { wallet, store } from '../data/profile.js';
import { FIGHTERS, SLOTS } from '../data/fighters.js';
import { STREETS } from '../sim/mission.js';
import { Streckenkarte } from './streckenkarte.js';
import { BOSSE, STUFE, cleanStufe } from '../sim/boss.js';
import { ELEMENTS } from '../data/elements.js';
import { RING, cleanRumble } from '../sim/rumble.js';
import { LEVELS } from '../sim/controllers.js';
import { ARENAS } from '../render/arena.js';
import { ARMS, FACE } from './menu.js';
const $ = id => document.getElementById(id), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const clock = t => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`, hits = n => n === 1 ? '1 Treffer' : n + ' Treffer';

export class Minis {
  // o: cfg und keep() Einstellungen, fight() Rumble allein, melee() Rumble mit Freunden, konto, start() startet den Sandsack-Rekord, join() führt zum Mitmachen, street() Straßenkampf allein, friends() mit Freunden, room() zurück in den Raum
  constructor(o) {
    this.o = o; this.all = false; this.screen = ''; this.result = this.run = null; $('tgo').onclick = () => { const r = this.run; this.run = null; if (r?.online) o.room(); else o.street(wallet.lauf); }; $('tneu').onclick = () => { this.run = null; o.street(null); }; $('tfriends').onclick = () => o.friends(); $('tback').onclick = () => document.querySelector('[data-go=mini]').click(); $('sgo').onclick = () => this.spiel === 'konter' ? o.konter() : o.start(); $('sjoin').onclick = () => o.join();
    this.spiel = 'sack'; document.querySelectorAll('[data-spiel]').forEach(b => b.addEventListener('click', () => { this.spiel = b.dataset.spiel; }, true)); // welches der beiden Rekord-Spiele der Bildschirm #m-sack zeigt
    this.fall = null; $('bgo').onclick = () => { const r = this.fall; this.fall = null; if (r?.online) o.room(); else o.boss(this.riese); }; $('bfriends').onclick = () => o.crew(this.riese); $('bwechsel').onclick = () => { this.fall = null; this.draw(); }; $('bback').onclick = () => document.querySelector('[data-go=mini]').click();
    this.host = this.score = null; $('kgo').onclick = () => { const h = this.host, r = this.score; if (h) { this.host = null; o.lobby(); return; } this.score = null; if (r?.online) o.room(); else o.fight(); }; $('kfriends').onclick = () => o.melee(); $('kset').onclick = () => { this.score = null; this.draw(); }; $('kback').onclick = () => document.querySelector('[data-go=mini]').click();
    const step = (k, L) => { const q = this.rules, i = L.indexOf(q[k]), v = { ...q, [k]: L[(i + 1) % L.length] }; if (k === 'total' && q.ring === q.total) v.ring = Math.min(8, v.total); const c = cleanRumble(v); if (this.host) this.host.set(c); else { o.cfg.rumble = { ...c, arena: v.arena }; o.keep(); } this.draw(); };
    for (const [k, L] of [['total', RING.total], ['ring', RING.ring], ['level', RING.level], ['rounds', RING.rounds], ['tempo', RING.tempo], ['hp', RING.hp], ['arms', [0, 1, 2]], ['items', [true, false]], ['arena', ['zufall', ...Object.keys(ARENAS)]]]) $('k' + k).onclick = () => step(k, k === 'ring' ? L.filter(v => v <= this.rules.total) : L);
    for (const [id, all] of [['sfriends', false], ['sall', true]]) $(id).onclick = () => { this.all = all; this.draw(); };
  }
  show(screen) { if (screen !== 'sack') this.result = null; if (screen !== 'strasse') this.run = null; if (screen !== 'boss') this.fall = null; if (screen !== 'rumble') this.score = this.host = null; this.screen = screen; if (screen === 'sack') { if (wallet.sack) this.o.konto.sack(wallet.sack); if (wallet.konter) this.o.konto.konter(wallet.konter); } this.draw(); }
  // Ergebnis eines Durchgangs: { n, fresh, coins }
  end(r) { this.result = r; }
  // Ergebnis im Straßenkampf: { won, done, kills, time, coins, fresh, online, watch }
  street(r) { this.run = r; }
  // Ergebnis im Boss-Kampf: { id, won, left (Rest in Prozent), time, dmg, coins, fresh, online, watch }
  boss(r) { this.fall = r; }
  get riese() { return Object.hasOwn(BOSSE, this.o.cfg.boss || '') ? this.o.cfg.boss : 'beton'; }
  drawBoss() {
    const r = this.fall, S = r ? r.stufe : cleanStufe(this.o.cfg.stufe), T = S ? Object.fromEntries(Object.entries(wallet.boss2).map(([k, v]) => [k, v[S - 1]])) : wallet.boss, id = r ? r.id : this.riese, B = BOSSE[id]; $('btitle').textContent = !r ? 'Boss-Kampf' : r.won ? `${B.name} ist besiegt!` : `${B.name} war zu stark`;
    $('bnums').replaceChildren(...(r ? [[clock(r.time), 'Zeit'], r.won ? null : [r.left + ' %', 'Leben übrig'], ...(r.watch ? [] : [[r.dmg.toLocaleString('de-DE'), 'dein Schaden'], [r.coins, 'Taler', 'gold']])].filter(Boolean) : []).map(([v, t, c]) => { const d = el('div', c || ''); d.append(el('b', '', v), el('span', '', t)); return d; }));
    $('bwahl').replaceChildren(...(r ? [] : Object.entries(BOSSE).map(([k, q]) => { const b = el('button'); b.type = 'button'; b.style.setProperty('--c', ELEMENTS[q.el].color); b.setAttribute('aria-pressed', k === id); b.append(el('b', '', q.name), el('span', '', q.titel), el('small', '', T[k] ? `Besiegt in ${clock(T[k])}` : 'Noch nicht besiegt')); b.onclick = () => { this.o.cfg.boss = k; this.o.keep(); this.draw(); }; return b; })));
    $('bstufe').hidden = !!r; $('bstufe').replaceChildren(...STUFE.map((q, k) => { const b = el('button', '', q.name); b.type = 'button'; b.setAttribute('aria-pressed', k === S); b.onclick = () => { this.o.cfg.stufe = k; this.o.keep(); this.draw(); }; return b; }));
    $('btext').textContent = !r && S ? ['', 'Schwer: Er hält mehr aus, trifft härter und holt kürzer aus. Dafür gibt es mehr Taler.', 'Albtraum: Er tobt von Anfang an. Nur für Leute, die ausweichen und kontern können.'][S] : r ? r.fresh ? 'Neue Bestzeit!' : r.won ? `Deine Bestzeit: ${clock(T[id])}` : 'Tipp: ' + B.tipp : `Rot am Boden heißt: gleich kracht es. ${B.tipp} Taumelt er, geh nah ran und tipp Schlag: Dann klettert ihr zusammen hoch. Allein hilft dir ein Computer, liegt einer von euch, stell dich kurz daneben.`;
    this.beute(id, r);
    $('bgo').textContent = r?.online ? 'Zurück zum Raum' : r ? 'Noch einmal' : 'Zum Kampf'; $('bwechsel').hidden = !r || r.online; for (const k of ['bfriends', 'bback']) $(k).hidden = !!r?.online; document.querySelector('[data-fighter=boss]').hidden = !!r;
  }
  // Riesenwaffe: vier Felder für die Teile, neue leuchten auf. Ist sie fertig, kann der eigene Kämpfer sie anlegen
  beute(id, r) {
    const Q = BEUTE[id], hat = wallet.beute[id], neu = r?.won && r.beute ? r.beute.neu.length : 0, box = $('bbeute'), F = FIGHTERS[this.o.cfg.p1.id], eigen = SLOTS.includes(this.o.cfg.p1.id), an = F?.look.beute === id; box.style.setProperty('--c', Q.farbe); box.hidden = !!(r && (!r.won || r.watch)); if (box.hidden) return;
    const t = el('p'), z = el('div', 'teile'); t.append(el('b', '', Q.name), el('span', '', neu ? `Du bekommst: ${r.beute.neu.join(' und ')}` : hat < TEILE ? `Seine Waffe, ${hat} von ${TEILE} Teilen` : r?.beute?.taler ? `Schon fertig, dafür ${r.beute.taler} Taler extra` : an ? 'Du trägst sie. Stärker gegen Riesen und in den Schattentoren' : eigen ? 'Fertig! Stärker gegen Riesen und in den Schattentoren' : 'Fertig! Tragen können sie nur deine eigenen Kämpfer'));
    Q.teile.forEach((n, i) => { const q = el('i', i < hat ? i >= hat - neu ? 'da neu' : 'da' : ''); q.title = n; z.append(q); }); box.replaceChildren(z, t);
    if (hat >= TEILE && eigen) { const b = el('button', '', an ? 'Ablegen' : 'Anlegen'); z.after(t, b); b.type = 'button'; b.onclick = () => { F.look = cleanLook(an ? { ...F.look, beute: '' } : { ...F.look, weapon: Q.art, beute: id }); store(); this.o.waffe?.(); this.draw(); }; }
  }
  // Ergebnis im Rumble: { place, coins, online, list: [{ name, me, man, pts, ko, wins }] }
  rumble(r) { this.score = r; }
  get rules() { return this.host ? this.host.get() : this.o.cfg.rumble; }
  drawRumble() {
    const r = this.score, q = this.rules, host = !!this.host, show = (id, on) => { $(id).hidden = !on; }, tile = (k, i, t, v) => { $('k' + k).dataset.i = i; $('k' + k).replaceChildren(el('small', '', t), el('b', '', v)); };
    $('ktitle').textContent = !r ? 'Kiez-Rumble' : !r.place ? 'Der Rumble ist vorbei' : r.place === 1 ? 'Du bist der König vom Kiez!' : `Du bist auf Platz ${r.place}`;
    show('ksets', !r); show('klist', !!r); show('kset', !!r && !r.online); show('kfriends', !r && !host); show('kback', !host && !r?.online); show('karena', !host); show('kfight', !r && !host);
    $('ktext').textContent = r ? `Punkte: 1 je K.o., 3 für den Sieg in der Runde.${r.place ? ` +${r.coins} Taler.` : ''}${r.rito ? ` Rito hat eingesteckt und hat jetzt Kampfkraft ${r.rito}.` : ''}` : 'Jeder gegen jeden, der Letzte gewinnt die Runde. Ein K.o. bringt 1 Punkt und etwas Leben, der Rundensieg 3 Punkte. Nach einer Weile wird der Ring enger, draußen brennt es.';
    $('kgo').textContent = host ? 'Fertig' : r?.online ? 'Zurück zum Raum' : r ? 'Noch einmal' : 'Los geht es'; $('kgo').dataset.i = host ? '✅' : '▶️';
    if (r) { $('klist').replaceChildren(...r.list.map((b, i) => { const li = el('li', b.me ? 'me' : ''), s = el('small', '', `${b.ko} K.o. · ${b.wins} ${b.wins === 1 ? 'Sieg' : 'Siege'}`); li.append(el('i', i < 3 ? 'top' + (i + 1) : '', i + 1), el('b', '', b.name), s, el('strong', '', b.pts)); return li; })); return; }
    const more = q.total - q.ring, min = Math.max(1, Math.round(q.rounds * (q.total / q.ring > 1 ? q.total * .18 : 1.1 + (q.tempo - 1) * .3)));
    tile('total', '👥', 'Kämpfer', `${q.total} je Runde`); tile('ring', '⭕', 'Zugleich im Ring', q.ring === q.total ? 'Alle' : `${q.ring}, ${more} rücken nach`); tile('level', q.level === 'mix' ? '🎲' : FACE[q.level], 'Computer', q.level === 'mix' ? 'Gemischt' : LEVELS[q.level].name); tile('rounds', '🏆', 'Länge', `${q.rounds} ${q.rounds === 1 ? 'Runde' : 'Runden'}`);
    tile('tempo', '🔥', 'Ring wird enger', ['Nach 15 s', 'Nach 30 s', 'Nach 50 s'][q.tempo]); tile('hp', '❤️', 'Leben', `${q.hp} %`); tile('arms', ARMS[q.arms][3], 'Waffen', ['Nur Fäuste', 'In der Arena', 'Eigene'][q.arms]); tile('items', '🥤', 'Dosen', q.items ? 'An' : 'Aus'); if (!host) tile('arena', '📍', 'Arena', ARENAS[q.arena] || 'Zufall');
    $('kinfo').textContent = `Dauert etwa ${min} ${min === 1 ? 'Minute' : 'Minuten'}.${q.ring === 8 ? ' Acht zugleich brauchen ein flottes Handy.' : ''}`;
  }
  drawStreet() {
    const r = this.run, N = STREETS.length; $('ttitle').textContent = !r ? 'Straßenkampf Moabit' : r.won ? 'Moabit gehört euch!'.replace('euch', r.online ? 'euch' : 'dir') : `Schluss: ${STREETS[r.done].name}`; $('tkarte').hidden = $('tquelle').hidden = !!r; if (!r) Streckenkarte.route($('tkarte'), this.o.plan, wallet.route);
    $('tnums').replaceChildren(...(r ? [[`${r.done}/${N}`, 'Etappen'], [r.kills, 'Gegner besiegt'], [clock(r.time), 'Zeit'], ...(r.watch ? [] : [[r.coins, 'Taler', 'gold']])] : []).map(([v, t, c]) => { const d = el('div', c || ''); d.append(el('b', '', v), el('span', '', t)); return d; }));
    $('ttext').textContent = r ? (r.fresh ? r.won ? 'Neue Bestzeit!' : 'So weit warst du noch nie.' : wallet.routeT ? `Deine Bestzeit: ${clock(wallet.routeT)}` : `Dein Rekord: ${wallet.route} von ${N} Etappen`) : `Von der Markthalle bis zur Spree, durch die echten Straßen von Moabit. Bei jedem Lauf warten andere Aufgaben, am Ende immer der Kiezbaron. Folge dem grünen Licht. Jede Etappe dauert ein bis drei Minuten, danach kannst du aufhören und später weitermachen.${wallet.routeT ? ` Bestzeit: ${clock(wallet.routeT)}.` : ''}`;
    $('tgo').textContent = r?.online ? 'Zurück zum Raum' : wallet.lauf ? `Weiter ab Etappe ${wallet.lauf.stage + 1}` : r ? 'Noch einmal' : 'Allein losziehen'; $('tneu').hidden = !wallet.lauf || !!r?.online; for (const id of ['tfriends', 'tback']) $(id).hidden = !!r?.online; document.querySelector('[data-fighter=strasse]').hidden = !!r?.online;
  }
  draw() {
    if (this.screen === 'kampf' || this.screen === 'mini') { $('miniinfo').textContent = $('sackinfo').textContent = wallet.sack ? `Sandsack-Rekord: ${wallet.sack}` : '30 Sekunden, die längste Kombo zählt'; $('konterinfo').textContent = wallet.konter ? `Dein Rekord: ${wallet.konter} Treffer` : 'Ausweichen, kontern, drei Fehler sind erlaubt'; }
    $('streetinfo').textContent = wallet.routeT ? `Bestzeit ${clock(wallet.routeT)}` : wallet.route ? `Bis Etappe ${wallet.route} geschafft` : 'Durch die echten Straßen, allein oder mit Freunden'; if (this.screen === 'strasse') this.drawStreet(); { const n = Object.values(wallet.boss).filter(Boolean).length; $('bossinfo').textContent = n ? `${n} von ${Object.keys(BOSSE).length} Riesen besiegt` : 'Drei Riesen, allein oder mit Freunden'; } if (this.screen === 'boss') this.drawBoss(); $('rumbleinfo').textContent = wallet.rumble ? `${wallet.rumble}-mal gewonnen` : 'Jeder gegen jeden, bis zu 20 Kämpfer'; if (this.screen === 'rumble') this.drawRumble();
    if (this.screen !== 'sack') return; const r = this.result, k = this.o.konto, kont = this.spiel === 'konter', was = this.spiel, mein = wallet[was];
    $('stitle').textContent = !r ? kont ? 'Wer kontert am längsten?' : 'Sandsack-Rekord' : r.fresh ? `Neuer Rekord: ${r.n}!` : kont ? hits(r.n) : `${hits(r.n)} am Stück`;
    $('stext').textContent = r ? `${r.fresh ? '' : `Dein Rekord: ${mein}. `}+${r.coins} Taler.` : kont ? 'Er holt aus, du weichst im letzten Moment aus. Dann tipp Schlag, so schnell du kannst. Jeder Konter-Treffer zählt. Er wird immer schneller, nach drei Fehlern ist Schluss. Für alle gleich, ohne Waffen und Werte.' : 'Du hast 30 Sekunden. Triff den Sack so oft du kannst, ohne lange Pause. Wechsle ab: Ein Schlag zählt nur, wenn er nicht unter deinen letzten vier war. Spezial zum Schluss bringt 3 Treffer je Stufe.';
    $('sgo').textContent = r ? 'Noch einmal' : 'Los geht es'; $('sjoin').hidden = k.active; $('stwo').hidden = !k.active; $('sfriends').setAttribute('aria-pressed', !this.all); $('sall').setAttribute('aria-pressed', this.all);
    if (!k.active) { $('slist').replaceChildren(); $('snote').textContent = mein ? `Dein Rekord: ${mein}. Mach mit, um dich mit Freunden zu vergleichen.` : 'Mach mit, um dich mit Freunden zu vergleichen.'; return; }
    const L = k.sackRanking(this.all, was), at = L.findIndex(c => c.me), row = (c, i) => { const li = el('li', c.me ? 'me' : ''); li.append(el('i', c[was] && i < 3 ? 'top' + (i + 1) : '', c[was] ? i + 1 : '–'), el('b', '', c.name), el('strong', '', c[was] || '–')); return li; };
    const top = L.slice(0, 50).map(row); if (at >= 50) top.push(row(L[at], at)); $('slist').replaceChildren(...top); $('snote').textContent = !k.online ? 'Keine Verbindung. Du siehst den letzten Stand.' : L.length < 2 ? this.all ? 'Noch hat sonst niemand einen Rekord.' : 'Von deinen Freunden hat noch niemand einen Rekord.' : '';
  }
}
