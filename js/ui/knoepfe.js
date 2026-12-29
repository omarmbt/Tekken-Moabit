// Knöpfe auf dem Handy: welche gerade zu sehen sind, wo sie liegen und wie groß sie sind.
// Einfach (opt.einfach) = höchstens vier: Schlag, Kick, Abwehr (blockt oder weicht aus, entschieden in input.js) und dazu Spezial, sobald er geht, sonst Sprung. Profi = alle Knöpfe. Der Schaden ist in beiden gleich.
import { opt, setOpt, cleanLay } from './settings.js';
import { wallet } from '../data/profile.js';
import { SIDE_COST, artOf } from '../data/moves.js';
const $ = id => document.getElementById(id), NAME = { stick: 'Joystick', punch: 'Schlag', kick: 'Kick', block: 'Block', dodge: 'Ausweichen', jump: 'Sprung', special: 'Spezial', ki: 'Ki', ziel: 'Ziel', wechsel: 'Waffe wechseln' };
export const MEHR = 8; // nach so vielen Kämpfen kommt einmal der Hinweis auf Profi
// Welche Knöpfe fehlen gerade? all = im Tutorial und Training immer alle, ruhig = offene Welt ohne Gegner in der Nähe
export function fehlen(f, { all = false, ruhig = false, einfach = opt.einfach } = {}) {
  const w = f.w2 ? [] : ['wechsel']; if (ruhig) return [...w, 'block', 'kick', 'dodge', 'ki', 'special']; if (!einfach || all) return w;
  const kann = f.fin === 2 || f.energy >= SIDE_COST || !!artOf(f); return [...w, 'dodge', 'ki', kann && !f.flying ? 'jump' : 'special']; // im Flug braucht man den Sprung zum Steigen und Sinken
}
export class Knoepfe {
  // toast(t), show(screen)
  constructor(o) {
    this.o = o; this.box = $('controls'); this.el = Object.fromEntries([['stick', this.box.querySelector('.stick')], ...[...this.box.querySelectorAll('[data-btn]')].map(b => [b.dataset.btn, b])]); this.weg = '-'; this.wahl = 'punch';
    for (const [t, f] of [['pointerdown', this.fass], ['pointermove', this.zieh], ['pointerup', this.los], ['pointercancel', this.los]]) this.box.addEventListener(t, e => { if (!this.an) return; e.stopImmediatePropagation(); f.call(this, e); }, true);
    $('kbkl').onclick = () => this.dicke(-.1); $('kbgr').onclick = () => this.dicke(.1); $('kblinks').onclick = () => { const L = cleanLay(opt.lay); L.links = !L.links; for (const q of Object.values(L.p)) q[0] = -q[0]; this.save(L); };
    $('kbreset').onclick = () => this.save(cleanLay({ links: opt.lay.links })); $('kbok').onclick = () => o.show('options'); addEventListener('resize', () => this.apply()); this.apply();
  }
  // ---- Welche Knöpfe sind zu sehen? ----
  update(f, o) { const w = [...fehlen(f, o), ...(o.viele ? [] : ['ziel'])].join(' '); const E = opt.einfach && !o.all; if (E !== this.E) { this.E = E; document.body.classList.toggle('einfach', E); this.el.block.textContent = E ? 'Abwehr' : 'Block'; } if (w === this.weg) return; this.weg = w; for (const k in this.el) this.el[k].classList.toggle('weg', w.split(' ').includes(k)); }
  neu(o) { if (opt.einfach && !o.all && wallet.fights === MEHR && !document.body.classList.contains('keyboard')) this.o.toast('Bereit für mehr? In den Einstellungen gibt es alle Knöpfe'); } // beim Start eines Kampfs
  // ---- Platz und Größe ----
  apply() {
    const L = opt.lay, B = document.body.classList, u = this.el.dodge.offsetWidth || 60; B.toggle('links', L.links);
    for (const k in this.el) {
      const e = this.el[k], q = L.p[k] || [0, 0, 1], mir = L.links && k !== 'stick' ? (e.offsetParent.offsetWidth - 2 * e.offsetLeft - e.offsetWidth) / u : 0; // gespiegelt wird nur der Platz, nie die Schrift
      e.style.translate = q[0] + mir || q[1] ? `calc(var(--u) * ${(q[0] + mir).toFixed(3)}) calc(var(--u) * ${q[1]})` : ''; e.style.scale = q[2] === 1 ? '' : q[2];
    }
    for (const k in L.p) { const r = this.el[k].getBoundingClientRect(); if (r.width && (r.left < -8 || r.top < -8 || r.right > innerWidth + 8 || r.bottom > innerHeight + 8)) { this.el[k].style.translate = ''; if (L.links && k !== 'stick') { const e = this.el[k]; e.style.translate = `${e.offsetParent.offsetWidth - 2 * e.offsetLeft - e.offsetWidth}px 0`; } } } // anderes Gerät oder kleineres Fenster: lieber der alte Platz als aus dem Bild
    if (this.an) this.draw();
  }
  save(L) { setOpt('lay', cleanLay(L)); this.apply(); }
  edit(an) { this.an = an; document.body.classList.toggle('tasten', an); if (an) { for (const k in this.el) this.el[k].classList.remove('weg'); this.weg = '-'; this.apply(); } else for (const k in this.el) this.el[k].classList.remove('wahl'); }
  draw(t) { for (const k in this.el) this.el[k].classList.toggle('wahl', k === this.wahl); $('kblinks').textContent = `Linkshänder: ${opt.lay.links ? 'an' : 'aus'}`; $('kblinks').setAttribute('aria-pressed', opt.lay.links); $('kbtext').textContent = t || `Zieh einen Knopf an seinen Platz. Gewählt: ${NAME[this.wahl]}`; }
  dicke(d) { const L = cleanLay(opt.lay), q = L.p[this.wahl] || [0, 0, 1]; L.p[this.wahl] = [q[0], q[1], q[2] + d]; this.save(L); }
  fass(e) { let best = null, bd = 1; for (const k in this.el) { const r = this.el[k].getBoundingClientRect(), d = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) / (r.width / 2 + 8); if (d < bd) { bd = d; best = k; } } if (!best) return; this.wahl = best; this.griff = { id: e.pointerId, x: e.clientX, y: e.clientY, alt: cleanLay(opt.lay), q: opt.lay.p[best] || [0, 0, 1] }; try { this.box.setPointerCapture(e.pointerId); } catch { /* egal */ } this.draw(); }
  zieh(e) {
    const g = this.griff; if (!g || g.id !== e.pointerId) return; const u = this.el.dodge.offsetWidth || 60, L = cleanLay(opt.lay), k = this.wahl, E = this.el[k], r = E.getBoundingClientRect(), now = L.p[k] || g.q; let x = g.q[0] + (e.clientX - g.x) / u, y = g.q[1] + (e.clientY - g.y) / u;
    const mitte = k === 'stick' ? (L.links ? [innerWidth * .55, innerWidth] : [0, innerWidth * .45]) : [0, innerWidth], cx = r.left + r.width / 2 + (x - now[0]) * u, cy = r.top + r.height / 2 + (y - now[1]) * u, h = r.width / 2, fx = Math.max(mitte[0] + h, Math.min(mitte[1] - h, cx)), fy = Math.max(h + 66, Math.min(innerHeight - h - 4, cy)); // oben ist Platz für die Lebensbalken
    x += (fx - cx) / u; y += (fy - cy) / u; L.p[k] = [x, y, now[2]]; opt.lay = cleanLay(L); this.apply();
  }
  los(e) {
    const g = this.griff; if (!g || g.id !== e.pointerId) return; this.griff = null; const m = k => { const r = this.el[k].getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width / 2]; }, a = m(this.wahl), nah = Object.keys(this.el).find(k => { if (k === this.wahl) return false; const b = m(k); return Math.hypot(a[0] - b[0], a[1] - b[1]) < (a[2] + b[2]) * .8; });
    if (nah) { this.save(g.alt); this.draw(`Zu nah an ${NAME[nah]}, der Knopf ist zurück an seinem Platz.`); } else this.save(opt.lay);
  }
}
