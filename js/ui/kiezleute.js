// Geheime Orte finden und Leuten im Kiez helfen (offene Welt). Läuft nur auf dem eigenen Gerät und ändert nie den Kampf, deshalb findet jeder für sich. Daten: data/geheim.js
import { wallet, store } from '../data/profile.js';
import { FIGHTERS, HAUPT } from '../data/fighters.js';
import { GEHEIM, LEUTE, LOHN_GEHEIM, GESCHENK_JE, WETTERSATZ, anzahl, passtZeit, cleanGeheim } from '../data/geheim.js';
import { ELEMENTS } from '../data/elements.js';
import { titelVon, titelName } from '../data/karriere.js';
import { NACHT_BIS } from '../sim/wetter.js';

const LOHN_BITTE = 25, pick = a => a[Math.floor(Math.random() * a.length)], nr = id => GEHEIM.findIndex(G => G.id === id);
export class Kiezleute {
  constructor(o) { this.o = o; this.ruhe = {}; this.funkel = 0; } // o wie in schattentore.js, dazu sag(Liste), frei() = gerade kein Gespräch
  da(q, w) { return q.stufe < NACHT_BIS ? [] : LEUTE.filter(p => q.offen >> p.kiez & 1 && (p.kiez === 0 || q.stufe >= 12) && (!p.wann || passtZeit(p.wann, w))); }
  // Figuren in der Nähe, höchstens zwei. f = eigene Figur
  figuren(q, f, w) { return this.da(q, w).filter(p => Math.hypot(p.x - f.x, p.z - f.z) < 38).slice(0, 2).map(p => ({ id: 950 + LEUTE.indexOf(p), key: p.id, name: p.name, look: p.look, el: p.el, x: p.x, z: p.z, mensch: true })); }
  // Offene Bitten: Ort für Karte und Glitzern
  orte(q) { const b = wallet.geheim.b; return LEUTE.flatMap(p => !p.bitte || !(q.offen >> p.kiez & 1) ? [] : b[p.id] === 1 ? [{ x: p.bitte.x, z: p.bitte.z, text: p.bitte.art === 'hol' ? p.bitte.was : 'Hierher bringen', p }] : b[p.id] === 2 ? [{ x: p.x, z: p.z, text: p.name, p, zurueck: true }] : []); }
  taler(n) { wallet.coins += n; this.o.toast(`+${n} Taler`); this.o.sound.play({ type: 'coin' }); }
  step(q, f, w, ruhig, dt) { // je Bild, nur in der Stadt
    const G = wallet.geheim, fx = this.o.view.fx, d2 = p => Math.hypot(p.x - f.x, p.z - f.z); for (const k in this.ruhe) this.ruhe[k] -= dt; this.funkel -= dt; const glitzer = this.funkel <= 0; if (glitzer) this.funkel = .16;
    GEHEIM.forEach((S, i) => {
      if (G.o >> i & 1 || !(q.offen >> S.kiez & 1) || !passtZeit(S.nur, w)) return; const d = d2(S), y = S.y || 0; if (d > 30) return;
      if (glitzer) { const a = Math.random() * 6.3, r = Math.random() * .7; fx.glow(S.x + Math.cos(a) * r, y + .2 + Math.random() * 1.1, S.z + Math.sin(a) * r, .22 + Math.random() * .3, '#ffe9a8', .7, 3); if (y) fx.glow(S.x, y + .6, S.z, 1.5, '#ffb45a', .3, 3); }
      if (!ruhig || f.hp <= 0 || f.fahrt || d > (y ? 2.6 : 1.9) || Math.abs(f.y - y) > (y ? 2.4 : 1.2)) return; this.gefunden(i);
    });
    for (const o of this.orte(q)) { const d = d2(o); if (glitzer && !o.zurueck && d < 40) fx.glow(o.x + Math.random() * .8 - .4, .2 + Math.random() * .9, o.z + Math.random() * .8 - .4, .5, '#8fd4ff', .6, 3); if (!o.zurueck && ruhig && f.hp > 0 && !f.fahrt && f.y < 1.5 && d < 2.2) { const B = o.p.bitte, hol = B.art === 'hol'; G.b[o.p.id] = hol ? 2 : 3; store(); this.o.hud.note(hol ? `${B.was} gefunden! Zurück zu ${o.p.name}` : `${B.was} abgegeben`, true, true); this.o.sag([['', B.da]]); if (!hol) this.taler(LOHN_BITTE); } }
    if (ruhig && f.hp > 0 && !f.fahrt && f.y < 1 && this.o.frei()) for (const p of this.da(q, w)) if (d2(p) < 3.2 && !(this.ruhe[p.id] > 0)) { this.reden(p, w); break; }
  }
  gefunden(i) {
    const S = GEHEIM[i], G = wallet.geheim; G.o |= 1 << i; const n = anzahl(G), f = FIGHTERS[HAUPT], war = titelVon(f); if (f?.kar) f.kar.geh = Math.max(f.kar.geh, n); this.o.hud.banner(S.name, '#ffd98a'); this.o.sound.play({ type: 'level' }); this.taler(LOHN_GEHEIM); if (n % GESCHENK_JE === 0) { wallet.gifts = Math.min(99, wallet.gifts + 1); }
    this.o.sag([['', S.text], ['', n === GEHEIM.length ? 'Du hast alle geheimen Orte gefunden. Den Kiez kennt niemand besser als du.' : `Geheimer Ort ${n} von ${GEHEIM.length}.${n % GESCHENK_JE === 0 ? ' Im Shop liegt ein Geschenk für dich.' : ''}`]]); for (const k of titelVon(f)) if (!war.includes(k)) this.o.toast(`Neuer Titel: ${titelName(k)}`); store();
  }
  reden(p, w) {
    const G = wallet.geheim, b = G.b[p.id] || 0, B = p.bitte, sag = (...L) => this.o.sag(L.map(t => [p.name, t])); this.ruhe[p.id] = 45;
    if (B && b === 2) { G.b[p.id] = 3; store(); sag(B.dank); this.taler(LOHN_BITTE); this.ruhe[p.id] = 6; return; }
    if (B && b === 0) { G.b[p.id] = 1; store(); sag(B.sagt); this.o.hud.note('Kleine Bitte: Der blaue Punkt auf der Karte zeigt den Ort', true, true); return; }
    if (B && b === 1) { sag(B.art === 'hol' ? `Und? Hast du ${B.was}? Der blaue Punkt auf deiner Karte, da war es.` : 'Du hast es noch dabei, oder? Schau auf den blauen Punkt auf deiner Karte.'); return; }
    const T = p.tipps.map(nr).filter(i => !(G.o >> i & 1)), neu = T.filter(i => !(G.t >> i & 1))[0] ?? T[0]; if (neu !== undefined && !(this.letzter === p.id && Math.random() < .5)) { G.t |= 1 << neu; this.letzter = p.id; store(); sag(GEHEIM[neu].tipp); return; }
    this.letzter = ''; sag(Math.random() < .4 ? p.danach : pick(WETTERSATZ[w.sturm > .5 ? 'sturm' : w.regen > .4 ? 'regen' : w.tag < .35 ? 'nacht' : 'tag']));
  }
  // Fürs Buch im Menü: Gefundenes mit Text, sonst nur, was man schon gehört hat
  buch() { const G = wallet.geheim = cleanGeheim(wallet.geheim); return [`Geheime Orte: ${anzahl(G)} von ${GEHEIM.length}`, GEHEIM.flatMap((S, i) => G.o >> i & 1 ? [[S.name, S.text]] : G.t >> i & 1 ? [['Noch nicht gefunden', S.tipp]] : [])]; }
}
