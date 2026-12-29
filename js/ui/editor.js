// Editor für die eigenen Kämpfer: Aussehen, Waffe und Werte. Jede Änderung ist sofort an der Figur zu sehen.
import { BEUTE, TEILE, waffeVon } from '../data/beute.js';
import { FUNDE } from '../data/fund.js';
import { OPTIONS, WEAPONS, ZWEIT, zweitVon, COLORS, SLIDERS, DEFAULT_LOOK, cleanLook, fitsSex, waren } from '../data/looks.js';
import { rangOf, wirk } from '../data/level.js';
import { TEMPLATES, FIGHTERS } from '../data/fighters.js';
import { EXTRAS } from '../data/extras.js';
import { owns, buy, wallet, STATS, STAT_MAX, LEVEL_MAX, need, points, store, cleanName } from '../data/profile.js';
import { malen } from '../render/wappen.js';
import { SPRUECHE, spruchVon, cleanSpruch } from '../data/auftritt.js';
import { cleanKar } from '../data/karriere.js';
import { badge, icon, wirkung } from './staerke.js';
import { cleanWeg } from '../data/baum.js';
import { RATING, TALENTS, TALENT_AT, talentStage } from '../data/power.js';
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; };
const TABS = { koerper: 'Körper', gesicht: 'Gesicht', haare: 'Haare', outfit: 'Outfit', waffe: 'Kampf', sieg: 'Auftritt', werte: 'Werte' };
const KLEID = { fertig: ['👕', 'Fertig'], oben: ['🎽', 'Oberteil'], hose: ['👖', 'Hose'], schuhe: ['👟', 'Schuhe'], kopf: ['🧢', 'Kopf'], muster: ['🎨', 'Muster'], wappen: ['🛡️', 'Wappen'] }; // Outfit-Baukasten: ein Teil pro Seite
const pick = L => L[Math.floor(Math.random() * L.length)];

export const newSlot = () => ({ name: 'NEU', look: cleanLook({ ...DEFAULT_LOOK }), level: 1, xp: 0, stats: Object.fromEntries(Object.keys(STATS).map(k => [k, 0])), wins: 0, weg: cleanWeg(null), kar: cleanKar(null) });

export class Editor {
  constructor(on) { // on.change(): Figur neu zeigen, on.done(slot)
    this.on = on; this.tab = 'koerper'; this.kleid = 'fertig';
    for (const [k, t] of Object.entries(TABS)) { const b = el('button', '', t); b.dataset.tab = k; b.onclick = () => { this.tab = k; this.on.tab?.(k === 'outfit' ? this.kleid : k); this.draw(); $('m-edit').scrollTop = 0; }; $('etabs').append(b); }
    $('ename').oninput = () => { this.f.name = cleanName($('ename').value) || 'NEU'; }; $('ename').onchange = () => { $('ename').value = this.f.name; store(); }; $('ename').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') e.target.blur(); };
    $('edone').onclick = () => { store(); this.on.done(this.slot); };
  }
  open(slot) { this.slot = slot; this.f = FIGHTERS[slot]; $('ename').value = this.f.name; this.tab = points(this.f) > 0 && this.f.level > 1 ? 'werte' : 'koerper'; this.draw(); this.on.tab?.(this.tab); }
  set(k, v, redraw = false) { this.f.look = cleanLook({ ...this.f.look, [k]: v }); store(); this.on.change(k); if (redraw) this.draw(); }
  chips(label, list, k) {
    const w = el('div', 'op'), c = el('div', 'chips'); if (label) w.append(el('span', '', label));
    for (const [v, t] of list) { if (!fitsSex(k, v, this.f.look.sex)) continue; const key = waren(k, v), x = EXTRAS[key], lock = !owns(key), b = el('button', lock ? 'lock' : '', lock ? `${t} (${x.gate ? x.info : x.price + ' Taler'})` : t); b.setAttribute('aria-pressed', this.f.look[k] === v); b.onclick = () => { if (lock) { this.offer(key, k, v); return; } this.set(k, v); c.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); if (['sex', 'weapon', 'outfit', 'hose', 'schuhe', 'muster', 'stoff'].includes(k)) this.draw(); }; c.append(b); } w.append(c); return w;
  }
  // Waffen der Riesen: nur aus dem Boss-Kampf, fertig ab vier Teilen
  riesen(L) {
    const w = el('div', 'op'), c = el('div', 'chips'); w.append(el('span', '', 'Besondere Waffen')); for (const k in BEUTE) { const q = BEUTE[k], n = wallet.beute[k], ok = n >= TEILE, an = L.beute === k, b = el('button', ok ? '' : 'lock', ok ? q.name : `${q.name} (${n} von ${TEILE} Teilen)`); b.setAttribute('aria-pressed', an); b.onclick = () => { if (!ok) { c.nextSibling.textContent = `${q.info}. Die Teile bekommst du im Boss-Kampf, jeder Sieg bringt sicher welche.`; return; } this.f.look = cleanLook({ ...L, weapon: q.art, beute: an ? '' : k }); store(); this.on.change('weapon'); this.draw(); }; c.append(b); }
    for (const k of wallet.fund.eigen) { const q = FUNDE[k], an = L.beute === k, b = el('button', '', q.name); b.setAttribute('aria-pressed', an); b.onclick = () => { this.f.look = cleanLook({ ...L, weapon: q.art, beute: an ? '' : k }); store(); this.on.change('weapon'); this.draw(); }; c.append(b); }
    w.append(c, el('p', 'hint', L.beute ? `${waffeVon(L.beute).info}. Stärker gegen Riesen und in den Schattentoren, gegen Freunde so stark wie jede andere.` : 'Die Teile gibt es im Boss-Kampf. In den Schattentoren findest du weitere Waffen, mit einem Siegel gehören sie dir.')); return w;
  }
  // Gesperrtes Teil: Preis zeigen, Kauf bestätigen lassen. Taler gibt es nur im Spiel, nie für Geld.
  offer(key, k, v) {
    const x = EXTRAS[key], box = el('div', 'offer'); this.f && $('ebody').querySelector('.offer')?.remove();
    if (x.gate) box.append(el('span', '', `${x.name}: ${x.info}`)); else if (wallet.coins < x.price) box.append(el('span', '', `${x.name} kostet ${x.price} Taler, du hast ${wallet.coins}. Taler gibt es für Kämpfe und Tagesaufgaben.`));
    else { const b = el('button', '', 'Freischalten'); b.onclick = () => { if (buy(key)) { if (x.set && k === 'outfit') this.set('hat', x.set); this.set(k, v, true); this.on.bought?.(); } }; box.append(el('span', '', `${x.name} für ${x.price} von deinen ${wallet.coins} Talern?`), b); }
    $('ebody').prepend(box); $('m-edit').scrollTop = 0;
  }
  swatch(label, k, list = COLORS[k]) { const w = el('div', 'sw'); w.append(el('span', '', label)); list.forEach((c, i) => { const b = el('button'); b.style.setProperty('--c', c); b.setAttribute('aria-label', `${label} ${i + 1}`); b.setAttribute('aria-pressed', this.f.look[k] === c); b.onclick = () => { this.set(k, c); w.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); }; w.append(b); }); return w; }
  // Ganzes Outfit auf einmal: Hose und Schuhe passen dann wieder zum Oberteil, alle Farben sind wieder original
  ganz(v) { this.f.look = cleanLook({ ...this.f.look, outfit: v, hose: '', schuhe: '', fo: '', fh: '', fs: '' }); store(); this.on.change('outfit'); this.draw(); }
  zufall() { // mischt nur, was man schon hat
    const L = this.f.look, frei = k => OPTIONS[k].map(([v]) => v).filter(v => fitsSex(k, v, L.sex) && owns(waren(k, v))), farbe = () => pick(['', ...COLORS.main]), r = Math.random;
    this.f.look = cleanLook({ ...L, outfit: pick(frei('outfit')), hose: pick(frei('hose')), schuhe: pick(frei('schuhe')), main: pick(COLORS.main), second: pick(COLORS.second), dritt: pick(COLORS.dritt), fo: farbe(), fh: farbe(), fs: r() < .5 ? '' : pick(COLORS.second), muster: r() < .5 ? pick(frei('muster')) : '', stoff: r() < .3 ? pick(frei('stoff')) : '', wappen: r() < .6 ? pick(frei('wappen')) : '' }); store(); this.on.change('outfit'); this.draw();
  }
  farbe(label, k) { // eigene Farbe für ein Stück, zuerst „Original“
    const w = this.swatch(label, k, COLORS.main), b = el('button', 'orig', 'Original'); b.setAttribute('aria-pressed', !this.f.look[k]); b.onclick = () => this.set(k, '', true); w.querySelector('span').after(b); return w;
  }
  zeichen() { // Wappen als Bilder, dazu der eigene Anfangsbuchstabe
    const w = el('div', 'op'), c = el('div', 'chips wappen'), A = /[A-Z]/.exec(this.f.name)?.[0]; w.append(el('span', '', 'Wappen auf Brust und Rücken'));
    for (const [v, t] of [...OPTIONS.wappen, ...(A ? [[A, 'Buchstabe ' + A]] : [])]) { const b = el('button', '', v ? undefined : t); if (v) { const q = el('canvas'); q.width = q.height = 72; const x = q.getContext('2d'); x.fillStyle = '#fff'; malen(x, v, 2, 2, 68); b.append(q); b.setAttribute('aria-label', t); } b.setAttribute('aria-pressed', this.f.look.wappen === v); b.onclick = () => this.set('wappen', v, true); c.append(b); } w.append(c); return w;
  }
  spruch() { // eigener Satz für den Einlauf, der Würfel schlägt einen vor
    const w = el('div', 'op spruch'), i = el('input'), b = el('button', '', 'Vorschlag'); b.dataset.i = '🎲'; i.maxLength = 42; i.autocomplete = 'off'; i.value = this.f.look.spruch || ''; i.placeholder = spruchVon({ art: this.f.look.art }); i.setAttribute('aria-label', 'Dein Spruch');
    const set = t => { this.f.look.spruch = cleanSpruch(t); store(); this.on.change('spruch'); }; i.oninput = () => { this.f.look.spruch = cleanSpruch(i.value); }; i.onchange = () => { set(i.value); i.value = this.f.look.spruch; }; i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') i.blur(); };
    b.onclick = () => { set(pick(SPRUECHE.filter(t => t !== this.f.look.spruch))); i.value = this.f.look.spruch; }; w.append(el('span', '', 'Dein Spruch beim Einlauf'), i, b); return w;
  }
  outfit(B) {
    const L = this.f.look, n = el('div', 'chips kleid'); for (const [k, [i, t]] of Object.entries(KLEID)) { const b = el('button', '', t); b.dataset.i = i; b.setAttribute('aria-pressed', k === this.kleid); b.onclick = () => { this.kleid = k; this.on.tab?.(k); this.draw(); }; n.append(b); } B.append(n);
    const D = () => this.swatch('Farbe für Muster und Wappen', 'dritt');
    if (this.kleid === 'fertig') {
      const w = this.chips('Fertige Outfits', OPTIONS.outfit, 'outfit'), z = el('button', 'zufall', 'Überrasch mich'); z.dataset.i = '🎲'; z.onclick = () => this.zufall();
      w.querySelectorAll('.chips button').forEach((b, i) => { const v = OPTIONS.outfit.filter(([q]) => fitsSex('outfit', q, L.sex))[i][0]; if (L.hose || L.schuhe) b.setAttribute('aria-pressed', false); if (owns(waren('outfit', v))) b.onclick = () => this.ganz(v); }); B.append(w, this.swatch('Hauptfarbe', 'main'), this.swatch('Zweitfarbe', 'second'), z, el('p', 'hint', 'Oder stell dir oben jedes Teil einzeln zusammen.'));
    } else if (this.kleid === 'oben') B.append(this.chips('Oberteil', OPTIONS.outfit, 'outfit'), this.farbe('Farbe', 'fo'));
    else if (this.kleid === 'hose') B.append(this.chips('Hose', OPTIONS.hose, 'hose'), this.farbe('Farbe', 'fh'));
    else if (this.kleid === 'schuhe') B.append(this.chips('Schuhe', OPTIONS.schuhe, 'schuhe'), this.farbe('Farbe', 'fs'));
    else if (this.kleid === 'kopf') B.append(this.chips('Kopfbedeckung', OPTIONS.hat, 'hat'));
    else if (this.kleid === 'muster') B.append(this.chips('Muster', OPTIONS.muster, 'muster'), D(), this.chips('Stoff', OPTIONS.stoff, 'stoff'), el('p', 'hint', `Muster liegen auf den einfarbigen Stoffen von Oberteil und Hose. Du hast ${wallet.coins} Taler.`));
    else B.append(this.zeichen(), D(), el('p', 'hint', L.outfit === 'berserker' && L.sex === 'm' ? 'Auf nackter Haut hält kein Wappen. Nimm dafür ein anderes Oberteil.' : 'Das große Wappen ist auf dem Rücken. Wische über die Figur, um sie zu drehen.'));
  }
  slider(k, label) { const w = el('label', 'sl'), i = el('input'); i.type = 'range'; i.min = 0; i.max = 100; i.value = Math.round(this.f.look[k] * 100); w.append(el('span', '', label), i); let wait = 0; i.oninput = () => { if (!wait) wait = requestAnimationFrame(() => { wait = 0; this.set(k, i.value / 100); }); }; return w; }
  draw() {
    const B = $('ebody'), S = Object.fromEntries(SLIDERS), L = this.f.look; B.replaceChildren(); $('etabs').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === this.tab));
    const fest = L.figur === 'boxer'; for (const k of ['gesicht', 'haare', 'outfit']) $('etabs').querySelector(`[data-tab=${k}]`).hidden = fest; if (fest && ['gesicht', 'haare', 'outfit'].includes(this.tab)) { this.tab = 'koerper'; this.draw(); return; }
    if (this.tab === 'koerper') {
      if (fest) B.append(el('p', 'hint', 'Der Boxer hat ein festes Aussehen. Kampfkunst, Waffe, Siegerpose und Werte kannst du ändern. Mit einer anderen Vorlage gestaltest du wieder alles selbst.')); else { B.append(this.chips('', [['m', 'Mann'], ['f', 'Frau']], 'sex')); for (const k of ['tall', 'muscle', 'broad', 'fat']) B.append(this.slider(k, S[k])); B.append(this.chips('Training am Körper sehen', [[undefined, 'Muskeln wachsen mit'], [true, 'Schlank bleiben']], 'schlank')); B.append(this.swatch('Haut', 'skin')); }
      const w = el('div', 'op'), c = el('div', 'chips'); w.append(el('span', '', 'Mit einer Vorlage starten')); for (const t of Object.values(TEMPLATES).filter(q => q !== TEMPLATES.endboss && q !== TEMPLATES.sensei)) { const b = el('button', '', t.name); b.onclick = () => { this.f.look = cleanLook(t.look); store(); this.on.change('sex'); this.draw(); }; c.append(b); } w.append(c); B.append(w);
    } else if (this.tab === 'gesicht') { B.append(this.chips('Ausdruck', OPTIONS.smile, 'smile')); if (this.f.level >= 10) B.append(this.chips('Narben', OPTIONS.narbe, 'narbe')); if (L.sex === 'm') B.append(this.chips('Bart', OPTIONS.beard, 'beard')); for (const k of ['face', 'eyes', 'nose', 'chin', 'lips']) B.append(this.slider(k, S[k])); B.append(this.swatch('Augen', 'eye'), this.swatch('Haut', 'skin')); }
    else if (this.tab === 'haare') B.append(this.chips('Frisur', OPTIONS.style, 'style'), this.swatch('Haarfarbe', 'hair'), ...(['hijab', 'niqab', 'turbanhelm', 'federhelm'].includes(L.hat) ? [el('p', 'hint', 'Die Haare sind gerade bedeckt. Kopfbedeckungen findest du unter „Outfit“.')] : []));
    else if (this.tab === 'outfit') this.outfit(B);
    else if (this.tab === 'sieg') B.append(this.chips('Dein Einlauf', OPTIONS.auftritt, 'auftritt'), this.spruch(), this.chips('Siegerpose', OPTIONS.pose, 'pose'), this.chips('Farbe der Item-Aura', OPTIONS.aura, 'aura'), this.chips('Trefferfunken', OPTIONS.spark, 'spark'), el('p', 'hint', `Du hast ${wallet.coins} Taler. Freigeschaltet wird nur Aussehen, nichts davon macht stärker.`));
    else if (this.tab === 'waffe') { B.append(this.chips('Kampfkunst', OPTIONS.art, 'art'), el('p', 'hint', 'Die Kampfkunst ändert Haltung, Schläge, Kicks und deinen Auftritt. Alle sind gleich stark.'), this.chips('Eigene Waffe', Object.entries(WEAPONS).map(([k, w]) => [k, w.name]), 'weapon'), el('p', 'hint', WEAPONS[L.weapon].info + '. Sie zählt nur bei der Regel „Eigene Waffe“.'), this.chips('Zweite Waffe', ZWEIT.filter(k => k !== L.weapon && !(k === 'faust' && L.weapon === 'box')).map(k => [k, WEAPONS[k].name]), 'zweit'), el('p', 'hint', `Im Kampf wechselst du mit einem Tipp zwischen beiden, auch mitten in einer Kombo. Gerade dabei: ${WEAPONS[zweitVon(L)].name}.`), this.riesen(L)); }
    else {
      const free = points(this.f), full = this.f.level >= LEVEL_MAX, bar = el('div', 'xp'), i = el('i'); i.style.transform = `scaleX(${full ? 1 : this.f.xp / need(this.f.level)})`; bar.append(i);
      const kk = el('div', 'kk'); kk.append(badge(this.f)); B.append(kk);
      B.append(el('h3', '', `Level ${this.f.level}, ${rangOf(this.f.level)}` + (full ? ' (Maximum)' : `, noch ${need(this.f.level) - this.f.xp} Erfahrung bis Level ${this.f.level + 1}`)), bar, el('p', 'hint', free ? `${free} ${free === 1 ? 'Punkt' : 'Punkte'} zu vergeben` : 'Erfahrung gibt es in allen Kämpfen und in der offenen Welt. Jedes Level bringt einen Punkt.'));
      for (const [k, [n, t]] of Object.entries(STATS)) { const w = el('div', 'stat'), v = this.f.stats[k], m = el('div'), b = el('button', '', '+'); m.append(el('div', 'pips', `${v} von ${STAT_MAX}`), el('small', '', v < STAT_MAX ? `${wirkung(k, v)}, +${String(Math.round(RATING[k] * (wirk(v + 1) - wirk(v)) * 10) / 10).replace('.', ',')} Kampfkraft` : t), el('small', talentStage(v) ? 'got' : '', (n => `${n ? '✓ ' : ''}${TALENTS[k][0]}: ${TALENTS[k][Math.max(1, n)]}${n < 2 ? ` (${n ? 'stärker ' : ''}ab ${TALENT_AT[n]} Punkten)` : ''}`)(talentStage(v)))); b.disabled = !free || v >= STAT_MAX; b.setAttribute('aria-label', n + ' erhöhen'); b.onclick = () => { this.f.stats[k]++; store(); this.on.change('stats'); this.draw(); }; const nm = el('b', 'v-' + k); nm.append(icon(k), n); w.append(nm, m, b); B.append(w); }
      if (Object.values(this.f.stats).some(Boolean)) { const r = el('div', 'chips'), b = el('button', '', 'Punkte neu verteilen'); b.onclick = () => { for (const k in STATS) this.f.stats[k] = 0; store(); this.on.change('stats'); this.draw(); }; r.append(b); B.append(r); }
    }
  }
}
