// Menü: Titel, Kämpfer wählen, Gegner einstellen, Move-Liste. Die Auswahl bleibt auf dem Gerät gespeichert.
import { FIGHTERS } from '../data/fighters.js';
import { ELEMENTS } from '../data/elements.js';
import { LEVELS } from '../sim/controllers.js';
const $ = id => document.getElementById(id);
const DEFAULT = { p1: { id: 'riko', el: 'fire' }, p2: { id: 'kalle', el: 'water' }, level: 'still', refill: true, items: true };

export function loadSettings() {
  let o = {}; try { o = JSON.parse(localStorage.getItem('auswahl')) || {}; } catch { /* privat */ }
  const who = (a, d) => ({ id: FIGHTERS[a?.id] ? a.id : d.id, el: ELEMENTS[a?.el] ? a.el : d.el });
  return { p1: who(o.p1, DEFAULT.p1), p2: who(o.p2, DEFAULT.p2), level: LEVELS[o.level] ? o.level : DEFAULT.level, refill: o.refill !== false, items: o.items !== false };
}
const save = o => { try { localStorage.setItem('auswahl', JSON.stringify(o)); } catch { /* privat */ } };

const HINT = {
  still: 'Bewegt sich nicht. Gut, um Kombos zu üben.', weak: 'Greift selten an und blockt kaum.', medium: 'Greift an, blockt manchmal und kann kurze Kombos.',
  strong: 'Blockt viel, weicht aus und nutzt den Spezialangriff.', boss: 'Reagiert blitzschnell und bestraft jeden Fehler.',
};

export class Menu {
  // on.change(settings): Auswahl geändert, on.show(screen): Bildschirm gewechselt, on.start(): Kampf beginnt
  constructor(settings, portraits, on) {
    this.s = settings; this.on = on;
    const group = (box, items, get, set) => {
      const buttons = items.map(([key, html, color]) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = html; if (color) b.style.setProperty('--c', color); b.onclick = () => { set(key); mark(); save(this.s); this.on.change(this.s); }; box.append(b); return [key, b]; });
      const mark = () => buttons.forEach(([k, b]) => b.setAttribute('aria-pressed', k === get())); mark(); return mark;
    };
    const cards = Object.entries(FIGHTERS).map(([k, f]) => [k, `<img src="${portraits[k]}" alt=""><span>${f.name}</span>`]), els = Object.entries(ELEMENTS).map(([k, e]) => [k, e.name, e.color]);
    for (const p of ['p1', 'p2']) {
      const move = () => { $(p + 'move').textContent = ELEMENTS[this.s[p].el].moves.map((m, i) => `${i + 1} ${m}`).join(' · '); };
      group($(p + 'fig'), cards, () => this.s[p].id, v => { this.s[p].id = v; });
      group($(p + 'el'), els, () => this.s[p].el, v => { this.s[p].el = v; move(); }); move();
    }
    const hint = () => { $('levelhint').textContent = HINT[this.s.level]; };
    group($('level'), Object.entries(LEVELS).map(([k, l]) => [k, l.name]), () => this.s.level, v => { this.s.level = v; hint(); }); hint();
    const items = () => { $('items').textContent = 'Items: ' + (this.s.items ? 'an' : 'aus'); $('items').setAttribute('aria-pressed', this.s.items); }; items();
    $('items').onclick = () => { this.s.items = !this.s.items; items(); save(this.s); this.on.change(this.s); };
    const life = () => { $('refill').textContent = 'Leben auffüllen: ' + (this.s.refill ? 'an' : 'aus'); $('refill').setAttribute('aria-pressed', this.s.refill); }; life();
    $('refill').onclick = () => { this.s.refill = !this.s.refill; life(); save(this.s); this.on.change(this.s); };
    document.querySelectorAll('[data-go]').forEach(b => { b.onclick = () => this.show(b.dataset.go); });
    // Zurück führt zum pausierten Kampf, solange dort nichts geändert wurde. Sonst einen Schritt zurück.
    document.querySelectorAll('[data-back]').forEach(b => { b.onclick = () => this.show(this.entry === this.screen ? 'pause' : b.dataset.back); });
    $('start').onclick = () => this.on.start();
  }
  // entry = Bildschirm, der direkt aus der Pause geöffnet wurde (null, sobald der alte Kampf weg ist)
  show(screen) {
    if (this.screen === 'pause' && ['fighter', 'npc'].includes(screen)) this.entry = screen; else if (['title', 'pause'].includes(screen)) this.entry = null;
    this.screen = screen; document.querySelectorAll('.screen').forEach(e => { e.hidden = e.id !== 'm-' + screen; }); this.on.show(screen);
  }
}
