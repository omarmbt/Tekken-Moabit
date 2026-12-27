// Menü: Titel, Kämpfer wählen, Editor, Gegner einstellen, Profil, Move-Liste. Die Auswahl bleibt auf dem Gerät gespeichert.
import { FIGHTERS, FIXED, SLOTS } from '../data/fighters.js';
import { WEAPONS } from '../data/looks.js';
import { ELEMENTS } from '../data/elements.js';
import { store, points, toCode, fromCode, apply } from '../data/profile.js';
import { LEVELS } from '../sim/controllers.js';
import { Editor, newSlot } from './editor.js';
const $ = id => document.getElementById(id);
const DEFAULT = { p1: { id: 'riko', el: 'fire' }, p2: { id: 'amal', el: 'water' }, level: 'still', refill: true, items: true };

export function loadSettings() {
  let o = {}; try { o = JSON.parse(localStorage.getItem('auswahl')) || {}; } catch { /* privat */ }
  const who = (a, d) => ({ id: FIGHTERS[a?.id] ? a.id : d.id, el: ELEMENTS[a?.el] ? a.el : d.el });
  return { p1: who(o.p1, DEFAULT.p1), p2: who(o.p2, DEFAULT.p2), level: LEVELS[o.level] ? o.level : DEFAULT.level, refill: o.refill !== false, items: o.items !== false };
}
const save = o => { try { localStorage.setItem('auswahl', JSON.stringify(o)); } catch { /* privat */ } };
const HINT = {
  still: 'Bewegt sich nicht. Gut, um Kombos zu üben. Gibt keine Erfahrung.', weak: 'Greift selten an und blockt kaum.', medium: 'Greift an, blockt manchmal und kann kurze Kombos.',
  strong: 'Blockt viel, weicht aus, fliegt und schießt Ki-Bomben.', boss: 'Reagiert blitzschnell und bestraft jeden Fehler. Meiste Erfahrung.',
};

export class Menu {
  // on.change(): Auswahl geändert, on.look(teil): eigene Figur verändert, on.show(screen), on.start(), on.portrait(look) -> Bild
  constructor(settings, on) {
    this.s = settings; this.on = on; this.pics = {}; this.marks = [];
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
      for (const [k, t] of [['items', 'Items: '], ['refill', 'Leben auffüllen: ']]) { $(k).textContent = t + (this.s[k] ? 'an' : 'aus'); $(k).setAttribute('aria-pressed', this.s[k]); }
    });
    for (const k of ['items', 'refill']) $(k).onclick = () => { this.s[k] = !this.s[k]; this.mark(); this.changed(); };
    this.editor = new Editor({ change: part => { this.dirty = true; this.entry = null; this.on.look(part); }, done: slot => { this.pics[slot] = null; this.dirty = false; this.changed(); this.cards(); this.mark(); this.show('fighter'); } });
    $('edit').onclick = () => this.edit(this.s.p1.id);
    $('psave').onclick = async () => { const link = location.origin + location.pathname + '#profil=' + toCode(); try { await navigator.clipboard.writeText(link); $('pinfo').textContent = 'Link kopiert. Schick ihn dir selbst, zum Beispiel per Nachricht.'; } catch { $('pcode').value = link; $('pcode').select(); $('pinfo').textContent = 'Kopieren ging nicht automatisch. Der Link steht jetzt im Feld.'; } };
    $('pload').onclick = () => this.restore($('pcode').value); $('pcode').onkeydown = e => e.stopPropagation();
    document.querySelectorAll('[data-go]').forEach(b => { b.onclick = () => this.show(b.dataset.go); });
    // Zurück führt zum pausierten Kampf, solange dort nichts geändert wurde. Sonst einen Schritt zurück.
    document.querySelectorAll('[data-back]').forEach(b => { b.onclick = () => this.show(this.entry === this.screen ? 'pause' : b.dataset.back); });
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
  restore(code) {
    const slots = fromCode(code); if (!slots) { $('pinfo').textContent = 'Das ist kein gültiger Sicherungslink.'; return; }
    const names = slots.filter(Boolean).map(f => `${f.name} (Level ${f.level})`).join(', '), mine = SLOTS.some(k => FIGHTERS[k]);
    if (mine && this.pending !== code) { this.pending = code; $('pcode').value = code; $('pinfo').textContent = `Gefunden: ${names}. Das ersetzt deine jetzigen Kämpfer auf diesem Gerät. Tippe noch einmal auf Laden, um zu bestätigen.`; return; }
    this.pending = null; apply(slots); this.pics = {}; this.cards(); this.mark(); this.changed(); $('pcode').value = ''; $('pinfo').textContent = 'Geladen: ' + names;
  }
  // entry = Bildschirm, der direkt aus der Pause geöffnet wurde (null, sobald der alte Kampf weg ist)
  show(screen) {
    if (this.screen === 'pause' && ['fighter', 'npc'].includes(screen)) this.entry = screen; else if (['title', 'pause'].includes(screen)) this.entry = null;
    if (screen === 'fighter' || screen === 'npc') { this.cards(); this.mark(); }
    this.screen = screen; document.querySelectorAll('.screen').forEach(e => { e.hidden = e.id !== 'm-' + screen; }); this.on.show(screen);
  }
}
