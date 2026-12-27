// Anzeige über dem Spiel. Ändert die Seite nur, wenn sich ein Wert geändert hat.
import { FIGHTERS } from '../data/fighters.js';
import { MOVES } from '../data/moves.js';
import { MAX_ENERGY } from '../sim/fight.js';
const $ = id => document.getElementById(id);

export class Hud {
  constructor(s) {
    this.last = {}; this.ghost = s.f.map(f => f.hp); this.koT = 0;
    s.f.forEach((f, i) => { $('name' + i).textContent = FIGHTERS[f.id].name; });
  }
  set(id, prop, v) { const k = id + prop; if (this.last[k] === v) return false; this.last[k] = v; if (prop === 'text') $(id).textContent = v; else $(id).style[prop] = v; return true; }
  event(e) {
    if (e.type === 'cine') { const b = $('banner'); b.textContent = MOVES.special.name; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
    if (e.type === 'hit' && e.who === 0) {
      $('move').textContent = MOVES[e.move].name; $('dmg').textContent = e.dmg;
      const c = $('combo'); c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump');
      if (e.ko) { $('ko').classList.add('show'); this.koT = 1.5; }
    }
  }
  reset(s) { this.ghost = s.f.map(f => f.hp); $('move').textContent = '–'; $('dmg').textContent = '0'; $('ko').classList.remove('show'); this.koT = 0; }
  update(s, dt) {
    s.f.forEach((f, i) => {
      const max = FIGHTERS[f.id].hp;
      this.ghost[i] = f.hp >= this.ghost[i] ? f.hp : s.combo[1 - i].t > 12 || f.hp <= 0 ? Math.max(f.hp, this.ghost[i] - max * dt * .9) : this.ghost[i];
      this.set('hp' + i, 'transform', `scaleX(${(f.hp / max).toFixed(3)})`); this.set('gh' + i, 'transform', `scaleX(${(this.ghost[i] / max).toFixed(3)})`);
      this.set('en' + i, 'transform', `scaleX(${(f.energy / MAX_ENERGY).toFixed(2)})`);
    });
    const c = s.combo[0], show = c.hits > 0 && c.t < 75;
    if (show) { this.set('hits', 'text', String(c.hits)); this.set('hitw', 'text', c.hits === 1 ? 'Treffer' : 'Treffer!'); this.set('cdmg', 'text', c.dmg + ' Schaden'); }
    if (this.last.show !== show) { this.last.show = show; $('combo').classList.toggle('show', show); }
    const fill = (s.f[0].energy / MAX_ENERGY * 360).toFixed(0) + 'deg'; if (this.last.fill !== fill) { this.last.fill = fill; $('btnSpecial').style.setProperty('--fill', fill); }
    const cine = !!s.cine; if (this.last.cine !== cine) { this.last.cine = cine; document.body.classList.toggle('cine', cine); }
    const ready = s.f[0].energy >= MOVES.special.energy;
    if (this.last.ready !== ready) { this.last.ready = ready; $('btnSpecial').classList.toggle('empty', !ready); $('en0').parentNode.classList.toggle('full', ready); }
    if (this.koT > 0 && (this.koT -= dt) <= 0) $('ko').classList.remove('show');
  }
}
