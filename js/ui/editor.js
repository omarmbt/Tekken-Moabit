// Editor für die eigenen Kämpfer: Aussehen, Waffe und Werte. Jede Änderung ist sofort an der Figur zu sehen.
import { OPTIONS, WEAPONS, COLORS, SLIDERS, DEFAULT_LOOK, cleanLook, fitsSex } from '../data/looks.js';
import { TEMPLATES, FIGHTERS } from '../data/fighters.js';
import { EXTRAS } from '../data/extras.js';
import { owns, buy, wallet, STATS, STAT_MAX, LEVEL_MAX, need, points, store, cleanName } from '../data/profile.js';
import { badge, icon } from './staerke.js';
import { cleanWeg } from '../data/baum.js';
import { RATING, TALENTS, TALENT_AT, talentStage } from '../data/power.js';
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; };
const TABS = { koerper: 'Körper', gesicht: 'Gesicht', haare: 'Haare', outfit: 'Outfit', waffe: 'Kampf', sieg: 'Sieg', werte: 'Werte' };

export const newSlot = () => ({ name: 'NEU', look: cleanLook({ ...DEFAULT_LOOK }), level: 1, xp: 0, stats: Object.fromEntries(Object.keys(STATS).map(k => [k, 0])), wins: 0, weg: cleanWeg(null) });

export class Editor {
  constructor(on) { // on.change(): Figur neu zeigen, on.done(slot)
    this.on = on; this.tab = 'koerper';
    for (const [k, t] of Object.entries(TABS)) { const b = el('button', '', t); b.dataset.tab = k; b.onclick = () => { this.tab = k; this.on.tab?.(k); this.draw(); $('m-edit').scrollTop = 0; }; $('etabs').append(b); }
    $('ename').oninput = () => { this.f.name = cleanName($('ename').value) || 'NEU'; }; $('ename').onchange = () => { $('ename').value = this.f.name; store(); }; $('ename').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') e.target.blur(); };
    $('edone').onclick = () => { store(); this.on.done(this.slot); };
  }
  open(slot) { this.slot = slot; this.f = FIGHTERS[slot]; $('ename').value = this.f.name; this.tab = points(this.f) > 0 ? 'werte' : 'koerper'; this.draw(); this.on.tab?.(this.tab); }
  set(k, v, redraw = false) { this.f.look = cleanLook({ ...this.f.look, [k]: v }); store(); this.on.change(k); if (redraw) this.draw(); }
  chips(label, list, k) {
    const w = el('div', 'op'), c = el('div', 'chips'); if (label) w.append(el('span', '', label));
    for (const [v, t] of list) { if (!fitsSex(k, v, this.f.look.sex)) continue; const key = k + ':' + v, x = EXTRAS[key], lock = !owns(key), b = el('button', lock ? 'lock' : '', lock ? `${t} (${x.gate ? x.info : x.price + ' Taler'})` : t); b.setAttribute('aria-pressed', this.f.look[k] === v); b.onclick = () => { if (lock) { this.offer(key, k, v); return; } this.set(k, v); c.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); if (k === 'sex' || k === 'weapon') this.draw(); }; c.append(b); } w.append(c); return w;
  }
  // Gesperrtes Teil: Preis zeigen, Kauf bestätigen lassen. Taler gibt es nur im Spiel, nie für Geld.
  offer(key, k, v) {
    const x = EXTRAS[key], box = el('div', 'offer'); this.f && $('ebody').querySelector('.offer')?.remove();
    if (x.gate) box.append(el('span', '', `${x.name}: ${x.info}`)); else if (wallet.coins < x.price) box.append(el('span', '', `${x.name} kostet ${x.price} Taler, du hast ${wallet.coins}. Taler gibt es für Kämpfe und Tagesaufgaben.`));
    else { const b = el('button', '', 'Freischalten'); b.onclick = () => { if (buy(key)) { if (x.set) this.set('hat', x.set); this.set(k, v, true); this.on.bought?.(); } }; box.append(el('span', '', `${x.name} für ${x.price} von deinen ${wallet.coins} Talern?`), b); }
    $('ebody').prepend(box); $('m-edit').scrollTop = 0;
  }
  swatch(label, k) { const w = el('div', 'sw'); w.append(el('span', '', label)); COLORS[k].forEach((c, i) => { const b = el('button'); b.style.setProperty('--c', c); b.setAttribute('aria-label', `${label} ${i + 1}`); b.setAttribute('aria-pressed', this.f.look[k] === c); b.onclick = () => { this.set(k, c); w.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); }; w.append(b); }); return w; }
  slider(k, label) { const w = el('label', 'sl'), i = el('input'); i.type = 'range'; i.min = 0; i.max = 100; i.value = Math.round(this.f.look[k] * 100); w.append(el('span', '', label), i); let wait = 0; i.oninput = () => { if (!wait) wait = requestAnimationFrame(() => { wait = 0; this.set(k, i.value / 100); }); }; return w; }
  draw() {
    const B = $('ebody'), S = Object.fromEntries(SLIDERS), L = this.f.look; B.replaceChildren(); $('etabs').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === this.tab));
    const fest = L.figur === 'boxer'; for (const k of ['gesicht', 'haare', 'outfit']) $('etabs').querySelector(`[data-tab=${k}]`).hidden = fest; if (fest && ['gesicht', 'haare', 'outfit'].includes(this.tab)) { this.tab = 'koerper'; this.draw(); return; }
    if (this.tab === 'koerper') {
      if (fest) B.append(el('p', 'hint', 'Der Boxer hat ein festes Aussehen. Kampfkunst, Waffe, Siegerpose und Werte kannst du ändern. Mit einer anderen Vorlage gestaltest du wieder alles selbst.')); else { B.append(this.chips('', [['m', 'Mann'], ['f', 'Frau']], 'sex')); for (const k of ['tall', 'muscle', 'broad', 'fat']) B.append(this.slider(k, S[k])); B.append(this.swatch('Haut', 'skin')); }
      const w = el('div', 'op'), c = el('div', 'chips'); w.append(el('span', '', 'Mit einer Vorlage starten')); for (const t of Object.values(TEMPLATES).filter(q => q !== TEMPLATES.endboss && q !== TEMPLATES.sensei)) { const b = el('button', '', t.name); b.onclick = () => { this.f.look = cleanLook(t.look); store(); this.on.change('sex'); this.draw(); }; c.append(b); } w.append(c); B.append(w);
    } else if (this.tab === 'gesicht') { B.append(this.chips('Ausdruck', OPTIONS.smile, 'smile')); if (this.f.level >= 10) B.append(this.chips('Narben', OPTIONS.narbe, 'narbe')); if (L.sex === 'm') B.append(this.chips('Bart', OPTIONS.beard, 'beard')); for (const k of ['face', 'eyes', 'nose', 'chin', 'lips']) B.append(this.slider(k, S[k])); B.append(this.swatch('Augen', 'eye'), this.swatch('Haut', 'skin')); }
    else if (this.tab === 'haare') B.append(this.chips('Frisur', OPTIONS.style, 'style'), this.swatch('Haarfarbe', 'hair'), this.chips('Kopfbedeckung', OPTIONS.hat, 'hat'));
    else if (this.tab === 'outfit') B.append(this.chips('Kampfkleidung', OPTIONS.outfit, 'outfit'), this.swatch('Hauptfarbe', 'main'), this.swatch('Zweitfarbe', 'second'));
    else if (this.tab === 'sieg') B.append(this.chips('Siegerpose', OPTIONS.pose, 'pose'), this.chips('Farbe der Item-Aura', OPTIONS.aura, 'aura'), this.chips('Trefferfunken', OPTIONS.spark, 'spark'), el('p', 'hint', `Du hast ${wallet.coins} Taler. Freigeschaltet wird nur Aussehen, nichts davon macht stärker.`));
    else if (this.tab === 'waffe') { B.append(this.chips('Kampfkunst', OPTIONS.art, 'art'), el('p', 'hint', 'Die Kampfkunst ändert Haltung, Schläge, Kicks und deinen Auftritt. Alle sind gleich stark.'), this.chips('Eigene Waffe', Object.entries(WEAPONS).map(([k, w]) => [k, w.name]), 'weapon'), el('p', 'hint', WEAPONS[L.weapon].info + '. Sie zählt nur bei der Regel „Eigene Waffe“.')); }
    else {
      const free = points(this.f), full = this.f.level >= LEVEL_MAX, bar = el('div', 'xp'), i = el('i'); i.style.transform = `scaleX(${full ? 1 : this.f.xp / need(this.f.level)})`; bar.append(i);
      const kk = el('div', 'kk'); kk.append(badge(this.f)); B.append(kk);
      B.append(el('h3', '', `Level ${this.f.level}` + (full ? ' (Maximum)' : `, noch ${need(this.f.level) - this.f.xp} Erfahrung bis Level ${this.f.level + 1}`)), bar, el('p', 'hint', free ? `${free} ${free === 1 ? 'Punkt' : 'Punkte'} zu vergeben` : 'Erfahrung gibt es für Kämpfe gegen angreifende Gegner. Jedes Level bringt einen Punkt.'));
      for (const [k, [n, t]] of Object.entries(STATS)) { const w = el('div', 'stat'), v = this.f.stats[k], m = el('div'), b = el('button', '', '+'); m.append(el('div', 'pips', '●'.repeat(v) + '○'.repeat(STAT_MAX - v)), el('small', '', `${t}, +${RATING[k]} Kampfkraft`), el('small', talentStage(v) ? 'got' : '', (n => `${n ? '✓ ' : ''}${TALENTS[k][0]}: ${TALENTS[k][Math.max(1, n)]}${n < 2 ? ` (${n ? 'stärker ' : ''}ab ${TALENT_AT[n]} Punkten)` : ''}`)(talentStage(v)))); b.disabled = !free || v >= STAT_MAX; b.setAttribute('aria-label', n + ' erhöhen'); b.onclick = () => { this.f.stats[k]++; store(); this.on.change('stats'); this.draw(); }; const nm = el('b', 'v-' + k); nm.append(icon(k), n); w.append(nm, m, b); B.append(w); }
      if (Object.values(this.f.stats).some(Boolean)) { const r = el('div', 'chips'), b = el('button', '', 'Punkte neu verteilen'); b.onclick = () => { for (const k in STATS) this.f.stats[k] = 0; store(); this.on.change('stats'); this.draw(); }; r.append(b); B.append(r); }
    }
  }
}
