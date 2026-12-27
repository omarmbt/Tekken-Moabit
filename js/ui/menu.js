// Menü: Titel, Kämpfer wählen, Editor, Gegner einstellen, Profil, Move-Liste. Die Auswahl bleibt auf dem Gerät gespeichert.
import { FIGHTERS, FIXED, SLOTS } from '../data/fighters.js';
import { WEAPONS } from '../data/looks.js';
import { ELEMENTS, BEATS, weakTo, effect } from '../data/elements.js';
import { RULES, cleanRules } from '../sim/fight.js';
import { ARENAS } from '../render/arena.js';
import { ARCADE, TASK_REWARD, ALL_REWARD } from '../data/extras.js';
import { OPT, SIZES, opt, setOpt } from './settings.js';
import { wallet, daily, store, points, toCode, fromCode, apply } from '../data/profile.js';
import { LEVELS } from '../sim/controllers.js';
import { Editor, newSlot } from './editor.js';
const $ = id => document.getElementById(id);
const DEFAULT = { p1: { id: 'riko', el: 'fire' }, p2: { id: 'amal', el: 'water' }, level: 'medium', mode: 'match', arena: 'platz', items: true, rules: cleanRules(null) };
const list = ids => ids.map(k => ELEMENTS[k].name).join(' und ');
const PRESETS = { Blitz: { need: 1, time: 30, hp: 50 }, Normal: { need: 2, time: 60, hp: 100 }, Marathon: { need: 3, time: 99, hp: 200 } };
export const rulesText = r => `${r.need === 1 ? '1 Sieg' : r.need + ' Siege'}, ${r.time ? r.time + ' s' : 'ohne Uhr'}, ${r.hp} % Leben`;
const PLAYABLE = id => [...FIXED, ...SLOTS].includes(id) && FIGHTERS[id];

export function loadSettings() {
  let o = {}; try { o = JSON.parse(localStorage.getItem('auswahl')) || {}; } catch { /* privat */ }
  const who = (a, d) => ({ id: PLAYABLE(a?.id) ? a.id : d.id, el: ELEMENTS[a?.el] ? a.el : d.el });
  const mode = ['match', 'training'].includes(o.mode) ? o.mode : 'match'; // ältere Stände kannten nur das Training
  return { p1: who(o.p1, DEFAULT.p1), p2: who(o.p2, DEFAULT.p2), level: LEVELS[o.level] && (o.mode || o.level !== 'still') ? o.level : DEFAULT.level, mode, arena: ARENAS[o.arena] ? o.arena : 'platz', items: o.items !== false, rules: cleanRules(o.rules) };
}
const save = o => { try { localStorage.setItem('auswahl', JSON.stringify(o)); } catch { /* privat */ } };
const HINT = {
  still: 'Bewegt sich nicht. Gut, um Kombos zu üben. Gibt keine Erfahrung.', weak: 'Greift selten an und blockt kaum.', medium: 'Greift an, blockt manchmal und kann kurze Kombos.',
  strong: 'Blockt viel, weicht aus, fliegt dir nach und schießt Ki-Bomben.', boss: 'Reagiert blitzschnell und bestraft jeden Fehler. Meiste Erfahrung.',
};

export class Menu {
  // on.change(): Auswahl geändert, on.look(teil): eigene Figur verändert, on.show(screen), on.start(), on.portrait(look) -> Bild
  constructor(settings, on) {
    this.s = settings; this.on = on; this.ctx = 'npc'; this.pics = {}; this.marks = [];
    const chips = (box, items, get, set) => {
      const list = items.map(([key, text, color]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; if (color) b.style.setProperty('--c', color); b.onclick = () => { set(key); this.mark(); this.changed(); }; box.append(b); return [key, b]; });
      this.marks.push(() => list.forEach(([k, b]) => b.setAttribute('aria-pressed', k === get())));
    };
    for (const p of ['p1', 'p2']) {
      chips($(p + 'el'), Object.entries(ELEMENTS).map(([k, e]) => [k, e.name, e.color]), () => this.s[p].el, v => { this.s[p].el = v; });
      this.marks.push(() => { $(p + 'move').textContent = ELEMENTS[this.s[p].el].moves.map((m, i) => `${i + 1} ${m}`).join(' · '); });
    }
    chips($('level'), Object.entries(LEVELS).map(([k, l]) => [k, l.name]), () => this.s.level, v => { this.s.level = v; });
    this.marks.push(() => {
      $('levelhint').textContent = HINT[this.s.level]; const id = this.s.p1.id, f = FIGHTERS[id], own = SLOTS.includes(id); $('edit').hidden = !own;
      $('p1info').textContent = WEAPONS[f.look.weapon].name + (own ? `, Level ${f.level}` + (points(f) ? `, ${points(f)} Punkte frei` : '') : ', fester Kämpfer. Eigene Kämpfer steigen im Level auf.');
      $('items').textContent = 'Items: ' + (this.s.items ? 'an' : 'aus'); $('mode').textContent = this.s.mode === 'match' ? 'Regeln' : 'Training'; $('p1beat').textContent = `Stark gegen ${list(BEATS[this.s.p1.el])}, schwach gegen ${list(weakTo(this.s.p1.el))}.`; const e = effect(this.s.p1.el, this.s.p2.el); $('p2beat').textContent = e > 0 ? `Dein Element ist hier stark.` : e < 0 ? `Vorsicht: Dein Element ist hier schwach.` : ''; $('qinfo').textContent = `${f.name} gegen ${FIGHTERS[this.s.p2.id].name}, ${LEVELS[this.s.level].name}`; $('kindmatch').setAttribute('aria-pressed', this.s.mode === 'match'); $('kindtraining').setAttribute('aria-pressed', this.s.mode !== 'match'); $('arena').textContent = 'Ort: ' + ARENAS[this.s.arena];
    });
    const next = (list, v) => list[(list.indexOf(v) + 1) % list.length];
    $('items').onclick = () => { this.s.items = !this.s.items; this.mark(); this.changed(); }; $('mode').onclick = () => this.rules(null, 'npc'); for (const k of ['match', 'training']) $('kind' + k).onclick = () => { this.s.mode = k; this.mark(); this.drawRules(); this.changed(); };
    const setR = o => { const r = cleanRules({ ...this.rule(), ...o }); if (this.ruleSet) this.ruleSet(r); else { this.s.rules = r; this.changed(); } this.drawRules(r); };
    for (const [n, p] of Object.entries(PRESETS)) { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.dataset.preset = n; b.onclick = () => setR(p); $('rpreset').append(b); }
    for (const [k, name] of [['need', v => v === 1 ? '1 Sieg' : v + ' Siege'], ['time', v => v ? v + ' s' : 'Ohne Uhr'], ['hp', v => v + ' %']]) for (const v of RULES[k]) { const b = document.createElement('button'); b.type = 'button'; b.textContent = name(v); b.dataset.v = v; b.onclick = () => setR({ [k]: v }); $('r' + k).append(b); }
    $('rulesback').onclick = () => this.show(this.ruleBack); $('quick').onclick = () => this.on.start(); $('arena').onclick = () => { this.s.arena = next(Object.keys(ARENAS), this.s.arena); this.mark(); this.changed(); };
    // Einstellungen
    const O = $('opts'); for (const [k, [name]] of Object.entries(OPT)) { const b = document.createElement('button'); b.type = 'button'; const draw = () => { b.textContent = `${name}: ${opt[k] ? 'an' : 'aus'}`; b.setAttribute('aria-pressed', opt[k]); }; b.onclick = () => { setOpt(k, !opt[k]); draw(); this.on.option(k); }; draw(); O.append(b); }
    const sz = $('sizes'); for (const [v, t] of SIZES) { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.setAttribute('aria-pressed', opt.size === v); b.onclick = () => { setOpt('size', v); sz.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); this.on.option('size'); }; sz.append(b); }
    this.editor = new Editor({ change: part => { this.dirty = true; this.entry = null; this.on.look(part); }, tab: k => this.on.zoom({ gesicht: 'gesicht', haare: 'gesicht', outfit: 'koerper' }[k] || 'ganz'), done: slot => { this.pics[slot] = null; this.dirty = false; this.changed(); this.cards(); this.mark(); this.show('fighter'); } });
    $('edit').onclick = () => this.edit(this.s.p1.id); $('fnext').onclick = () => this.show(this.ctx === 'npc' ? 'npc' : this.ctx);
    document.querySelectorAll('[data-fighter]').forEach(b => { b.onclick = () => { this.ctx = b.dataset.fighter; this.show('fighter'); }; });
    $('psave').onclick = async () => { const link = location.origin + location.pathname + '#profil=' + toCode(); try { await navigator.clipboard.writeText(link); $('pinfo').textContent = 'Link kopiert. Schick ihn dir selbst, zum Beispiel per Nachricht.'; } catch { $('pcode').value = link; $('pcode').select(); $('pinfo').textContent = 'Kopieren ging nicht automatisch. Der Link steht jetzt im Feld.'; } };
    $('pload').onclick = () => this.restore($('pcode').value); $('pcode').onkeydown = e => e.stopPropagation();
    document.querySelectorAll('[data-go]').forEach(b => { b.onclick = () => this.show(b.dataset.go); });
    // Zurück führt zum pausierten Kampf, solange dort nichts geändert wurde. Sonst einen Schritt zurück.
    document.querySelectorAll('[data-back]').forEach(b => { b.onclick = () => this.show(this.entry === this.screen ? 'pause' : this.screen === 'fighter' && this.ctx !== 'npc' ? this.ctx : b.dataset.back); });
    $('start').onclick = () => this.on.start(); this.cards(); this.mark();
  }
  mark() { this.marks.forEach(m => m()); }
  changed() { this.entry = null; save(this.s); this.on.change(this.s); }
  edit(slot) { if (!FIGHTERS[slot]) { FIGHTERS[slot] = newSlot(); store(); } this.s.p1.id = slot; this.changed(); this.editor.open(slot); this.show('edit'); }
  // Karten: feste Kämpfer, eigene Plätze, freie Plätze (nur bei dir selbst)
  cards() {
    for (const p of ['p1', 'p2']) {
      if (!FIGHTERS[this.s[p].id]) this.s[p].id = DEFAULT[p].id;
      $(p + 'fig').replaceChildren(...[...FIXED, ...SLOTS].filter(id => FIGHTERS[id] || p === 'p1').map(id => {
        const f = FIGHTERS[id], b = document.createElement('button'); b.type = 'button';
        if (!f) { b.className = 'free'; b.textContent = '+'; b.setAttribute('aria-label', 'Neuen Kämpfer erstellen'); const s = document.createElement('span'); s.textContent = 'NEU'; b.append(s); b.onclick = () => this.edit(id); return b; }
        const img = document.createElement('img'), n = document.createElement('span'); img.alt = ''; n.textContent = f.name; b.append(img, n); if (f.level) { const l = document.createElement('em'); l.textContent = f.level; b.append(l); }
        if (this.pics[id]) img.src = this.pics[id]; else { img.style.visibility = 'hidden'; this.on.portrait(f.look).then(src => { if (FIGHTERS[id] === f) this.pics[id] = src; img.src = src; img.style.visibility = ''; }).catch(() => {}); }
        b.setAttribute('aria-pressed', this.s[p].id === id); b.onclick = () => { this.s[p].id = id; $(p + 'fig').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); this.mark(); this.changed(); }; return b;
      }));
    }
  }
  // Regeln: für den eigenen Kampf (host = null) oder für den Online-Raum
  rule() { return this.ruleGet ? this.ruleGet() : this.s.rules; }
  rules(host, back) { this.ruleGet = host?.get; this.ruleSet = host?.set; this.ruleBack = back; $('rkind').hidden = !!host; this.drawRules(); this.show('rules'); }
  drawRules(r = this.rule()) { for (const k of ['need', 'time', 'hp']) $('r' + k).querySelectorAll('button').forEach(b => { b.setAttribute('aria-pressed', +b.dataset.v === r[k]); }); $('rpreset').querySelectorAll('button').forEach(b => { const p = PRESETS[b.dataset.preset]; b.setAttribute('aria-pressed', p.need === r.need && p.time === r.time && p.hp === r.hp); }); $('rdetail').hidden = !this.ruleSet && this.s.mode !== 'match'; $('rhint').textContent = !this.ruleSet && this.s.mode !== 'match' ? 'Training ohne Ende: Leben füllt sich von selbst auf. Halbe Erfahrung, keine Taler.' : 'Leben gilt für beide Kämpfer gleich.'; }
  // Arcade: acht Gegner in einer Reihe, geschafft sind die ersten wallet.arcade
  arcade() {
    $('acards').replaceChildren(...ARCADE.map((a, i) => {
      const f = FIGHTERS[a.id], b = document.createElement('button'), img = document.createElement('img'), n = document.createElement('span'), open = i <= wallet.arcade, boss = i === ARCADE.length - 1; b.type = 'button'; img.alt = ''; n.textContent = open || !boss ? f.name : 'ENDBOSS'; b.append(img, n); b.disabled = !open; if (i < wallet.arcade) { const e = document.createElement('em'); e.textContent = '✓'; b.append(e); }
      const pic = this.pics[a.id]; if (pic) img.src = pic; else { img.style.visibility = 'hidden'; this.on.portrait(f.look).then(src => { this.pics[a.id] = src; img.src = src; img.style.visibility = ''; }).catch(() => {}); }
      b.setAttribute('aria-pressed', i === Math.min(wallet.arcade, ARCADE.length - 1)); b.onclick = () => this.on.arcade(i); return b;
    }));
    const n = Math.min(wallet.arcade, ARCADE.length - 1); $('ainfo').textContent = wallet.arcade >= ARCADE.length ? 'Geschafft! Du kannst jeden Gegner noch einmal fordern.' : wallet.arcade ? `${wallet.arcade} von 8 geschafft. Als Nächstes: Kampf ${n + 1}, ${LEVELS[ARCADE[n].level].name}.` : 'Acht Gegner, jeder stärker als der letzte. Am Ende wartet der Endboss mit einer Krone als Belohnung.';
    $('astart').textContent = `Kampf ${n + 1} starten`; $('astart').onclick = () => this.on.arcade(n); $('afighter').textContent = 'Kämpfer: ' + FIGHTERS[this.s.p1.id].name;
  }
  tasks() {
    $('tlist').replaceChildren(...daily().map(t => { const li = document.createElement('li'), b = document.createElement('span'), u = document.createElement('u'), i = document.createElement('i'), n = document.createElement('b'); b.textContent = t.text; i.style.transform = `scaleX(${t.have / t.goal})`; u.append(i); n.textContent = t.have >= t.goal ? 'Geschafft' : `${Math.floor(t.have)} / ${t.goal}`; li.append(b, u, n); return li; }));
    $('tcoins').textContent = wallet.coins + ' Taler'; $('tinfo').textContent = `Jede Aufgabe bringt ${TASK_REWARD} Taler, alle drei zusammen noch einmal ${ALL_REWARD}. Morgen gibt es neue. Mit Talern schaltest du im Editor Outfits, Auren und Siegerposen frei: Kämpfen, eigenen Kämpfer wählen, Anpassen.`;
  }
  restore(code) {
    const slots = fromCode(code); if (!slots) { $('pinfo').textContent = 'Das ist kein gültiger Sicherungslink.'; return; }
    const names = slots.filter(Boolean).map(f => `${f.name} (Level ${f.level})`).join(', '), mine = SLOTS.some(k => FIGHTERS[k]);
    if (mine && this.pending !== code) { this.pending = code; $('pcode').value = code; $('pinfo').textContent = `Gefunden: ${names}. Das ersetzt deine jetzigen Kämpfer auf diesem Gerät. Tippe noch einmal auf Laden, um zu bestätigen.`; return; }
    this.pending = null; apply(slots); this.pics = {}; this.cards(); this.mark(); this.changed(); $('pcode').value = ''; $('pinfo').textContent = 'Geladen: ' + names;
  }
  // entry = Bildschirm, der direkt aus der Pause geöffnet wurde (null, sobald der alte Kampf weg ist)
  show(screen) {
    if (this.screen === 'pause' && ['fighter', 'npc'].includes(screen)) this.entry = screen; else if (['title', 'pause'].includes(screen)) this.entry = null;
    if (screen === 'title') this.ctx = 'npc'; if (screen === 'fighter' || screen === 'npc') { this.cards(); this.mark(); $('fnext').textContent = this.ctx === 'npc' ? 'Weiter zum Gegner' : 'Fertig'; }
    if (screen === 'arcade') this.arcade(); if (screen === 'tasks') this.tasks();
    this.screen = screen; document.querySelectorAll('.screen').forEach(e => { e.hidden = e.id !== 'm-' + screen; }); this.on.show(screen);
  }
}
