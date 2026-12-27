// Anzeige über dem Spiel. Ändert die Seite nur, wenn sich ein Wert geändert hat.
import { ELEMENTS } from '../data/elements.js';
import { FIGHTERS } from '../data/fighters.js';
import { MOVES } from '../data/moves.js';
import { SHOTS } from '../data/moves.js';
import { MAX_ENERGY, MAX_GUARD, LEVEL_ENERGY, levelOf, FLY } from '../sim/fight.js';
const $ = id => document.getElementById(id);

export class Hud {
  constructor(s) {
    this.last = {}; this.koT = 0; this.reset(s);
  }
  set(id, prop, v) { const k = id + prop; if (this.last[k] === v) return false; this.last[k] = v; if (prop === 'text') $(id).textContent = v; else $(id).style[prop] = v; return true; }
  event(e) {
    if (e.type === 'cine' || (e.type === 'power' && e.who === 0)) { const b = $('banner'), el = ELEMENTS[e.id || this.el]; b.textContent = e.id ? el.moves[e.level - 1] : el.name + '-Aura!'; b.style.color = el.light; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
    if (e.type === 'cine' && e.who === 0) this.special = ELEMENTS[e.id].moves[e.level - 1];
    if (e.type === 'hit' && e.who === 0) {
      $('move').textContent = e.move === 'special' ? this.special : (MOVES[e.move] || SHOTS[e.move]).name; $('dmg').textContent = e.dmg; $('last').classList.add('show');
      const c = $('combo'); c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump');
    }
    if (e.type === 'hit') {
      if (e.ko) { $('ko').classList.add('show'); this.koT = 1.5; }
    }
  }
  reset(s) {
    this.ghost = s.f.map(f => f.hp); this.last = {}; this.el = s.f[0].el; this.special = ELEMENTS[this.el].moves[0]; $('mark').hidden = true;
    s.f.forEach((f, i) => { const el = ELEMENTS[f.el]; $('name' + i).textContent = (FIGHTERS[f.id] || FIGHTERS.riko).name; $('el' + i).textContent = el.name; $('el' + i).style.color = el.light; });
    for (const b of ['btnSpecial', 'btnKi']) $(b).style.setProperty('--el', ELEMENTS[s.f[0].el].color);
    $('move').textContent = '–'; $('dmg').textContent = '0'; $('last').classList.remove('show'); $('ko').classList.remove('show'); this.koT = 0; }
  // Zeiger zum Item am Bildrand
  mark(m) {
    if (this.last.mark !== m.on) { this.last.mark = m.on; $('mark').hidden = !m.on; }
    if (m.on) { $('mark').style.transform = `translate(${((m.x + 1) / 2 * innerWidth).toFixed(0)}px, ${((1 - m.y) / 2 * innerHeight).toFixed(0)}px)`; $('markarrow').style.transform = `rotate(${m.a.toFixed(2)}rad) translateX(30px)`; }
  }
  update(s, dt) {
    s.f.forEach((f, i) => {
      const max = f.maxHp;
      this.ghost[i] = f.hp >= this.ghost[i] ? f.hp : s.combo[1 - i].t > 12 || f.hp <= 0 ? Math.max(f.hp, this.ghost[i] - max * dt * .9) : this.ghost[i];
      this.set('hp' + i, 'transform', `scaleX(${(f.hp / max).toFixed(3)})`); this.set('gh' + i, 'transform', `scaleX(${(this.ghost[i] / max).toFixed(3)})`);
      this.set('en' + i, 'transform', `scaleX(${(f.energy / MAX_ENERGY).toFixed(2)})`);
    });
    this.set('wins', 'text', `${s.f[0].wins} : ${s.f[1].wins}`);
    s.f.forEach((f, i) => { this.set('pw' + i, 'text', f.power > 0 ? 'Aura ' + Math.ceil(f.power / 60) : ''); });
    s.f.forEach((f, i) => {
      const g = f.guard / MAX_GUARD, on = g < 1;
      this.set('gd' + i, 'transform', `scaleX(${g.toFixed(2)})`);
      if (this.last['gs' + i] !== on) { this.last['gs' + i] = on; $('gd' + i).closest('.guard').classList.toggle('show', on); }
      const low = g < .35; if (this.last['gl' + i] !== low) { this.last['gl' + i] = low; $('gd' + i).closest('.guard').classList.toggle('low', low); if (!i) $('btnBlock').classList.toggle('low', low); }
    });
    const c = s.combo[0], show = c.hits > 0 && c.t < 75;
    if (show) { this.set('hits', 'text', String(c.hits)); this.set('hitw', 'text', c.hits === 1 ? 'Treffer' : 'Treffer!'); this.set('cdmg', 'text', c.dmg + ' Schaden'); }
    if (this.last.show !== show) { this.last.show = show; $('combo').classList.toggle('show', show); }
    const me = s.f[0], flying = me.fly < FLY.max - 5; if (this.last.fl !== flying) { this.last.fl = flying; $('flybar').classList.toggle('show', flying); } this.set('flyfill', 'transform', `scaleX(${(me.fly / FLY.max).toFixed(2)})`);
    const ammo = Math.floor(me.energy / SHOTS.ki.cost); if (this.last.am !== ammo) { this.last.am = ammo; $('kin').textContent = ammo; $('btnKi').classList.toggle('empty', !ammo); }
    const lv = levelOf(s.f[0]), fill = (lv === 3 ? 360 : s.f[0].energy % LEVEL_ENERGY / LEVEL_ENERGY * 360).toFixed(0) + 'deg';
    if (this.last.fill !== fill) { this.last.fill = fill; $('btnSpecial').style.setProperty('--fill', fill); }
    const cine = !!s.cine; if (this.last.cine !== cine) { this.last.cine = cine; document.body.classList.toggle('cine', cine); }
    if (this.last.lv !== lv) { this.last.lv = lv; $('btnSpecial').dataset.level = lv; $('speclv').textContent = lv ? 'Stufe ' + lv : ''; }
    s.f.forEach((f, i) => { const l = levelOf(f); if (this.last['l' + i] !== l) { this.last['l' + i] = l; $('en' + i).parentNode.dataset.level = l; $('lv' + i).textContent = l || ''; } });
    if (this.koT > 0 && (this.koT -= dt) <= 0) $('ko').classList.remove('show');
  }
}
