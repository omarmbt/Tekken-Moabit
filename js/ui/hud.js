// Anzeige über dem Spiel. Ändert die Seite nur, wenn sich ein Wert geändert hat.
import { ELEMENTS } from '../data/elements.js';
import { FIGHTERS } from '../data/fighters.js';
import { MOVES } from '../data/moves.js';
import { SHOTS } from '../data/moves.js';
import { DUEL, MAX_ENERGY, MAX_GUARD, LEVEL_ENERGY, levelOf, FLY, STAM } from '../sim/fight.js';
const $ = id => document.getElementById(id);

export class Hud {
  constructor(s) {
    this.last = {}; this.koT = 0; this.me = 0; this.reset(s);
  }
  set(id, prop, v) { const k = id + prop; if (this.last[k] === v) return false; this.last[k] = v; if (prop === 'text') $(id).textContent = v; else $(id).style[prop] = v; return true; }
  banner(text, color = '') { const b = $('banner'); b.textContent = text; b.style.color = color; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
  event(e) {
    const me = this.me; if (e.type === 'cine' || (e.type === 'power' && e.who === me)) { const el = ELEMENTS[e.id || this.el]; this.banner(e.id ? el.moves[e.level - 1] : el.name + '-Aura!', el.light); }
    if (e.type === 'round') this.banner(e.last ? 'Letzte Runde' : 'Runde ' + e.n); if (e.type === 'go') { this.banner('Kampf!', '#ff6a4a'); $('ko').classList.remove('show'); this.koT = 0; } if (e.type === 'time') this.banner(e.who < 0 ? 'Unentschieden' : 'Zeit um!');
    if (e.type === 'rage') this.banner(e.who === me ? 'Wut! Jetzt bist du stärker' : 'Gegner in Wut!', '#ff6a4a'); if (e.type === 'tech') this.banner('Griff gelöst'); if (e.type === 'duel') this.banner('Strahlenduell!', '#ffffff');
    if (e.type === 'cine' && e.who === me) this.special = ELEMENTS[e.id].moves[e.level - 1];
    if (e.type === 'hit' && e.who === me) {
      $('move').textContent = e.move === 'special' ? this.special : (MOVES[e.move] || SHOTS[e.move]).name; $('dmg').textContent = e.dmg; $('last').classList.add('show');
      const c = $('combo'); c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump');
    }
    if (e.type === 'hit' && e.eff) { const x = $('eff'); x.textContent = e.eff > 0 ? 'Volle Wirkung!' : 'Kaum Wirkung …'; x.className = e.eff > 0 ? 'show good' : 'show'; clearTimeout(this.effT); this.effT = setTimeout(() => { x.className = ''; }, 1300); }
    if (e.type === 'hit') {
      if (e.ko) { $('ko').classList.add('show'); this.koT = 1.5; }
    }
  }
  reset(s) {
    this.ghost = s.f.map(f => f.hp); this.last = {}; this.el = s.f[this.me].el; document.body.classList.toggle('match', s.match); $('banner').classList.remove('show'); $('duel').hidden = true; this.special = ELEMENTS[this.el].moves[0]; $('mark').hidden = true;
    s.f.forEach((f, i) => { const el = ELEMENTS[f.el]; $('name' + i).textContent = (FIGHTERS[f.id] || FIGHTERS.riko).name; $('el' + i).textContent = el.name; $('el' + i).style.color = el.light; });
    for (const b of ['btnSpecial', 'btnKi']) $(b).style.setProperty('--el', ELEMENTS[this.el].color);
    $('move').textContent = '–'; $('dmg').textContent = '0'; $('last').classList.remove('show'); $('ko').classList.remove('show'); this.koT = 0; }
  // Zeiger zum Item am Bildrand
  mark(m) {
    if (this.last.mark !== m.on) { this.last.mark = m.on; $('mark').hidden = !m.on; }
    if (m.on && this.last.mtext !== !!m.arm) { this.last.mtext = !!m.arm; $('mark').querySelector('span').textContent = m.arm ? 'Waffe' : 'Item'; }
    if (m.on) { $('mark').style.transform = `translate(${((m.x + 1) / 2 * innerWidth).toFixed(0)}px, ${((1 - m.y) / 2 * innerHeight).toFixed(0)}px)`; $('markarrow').style.transform = `rotate(${m.a.toFixed(2)}rad) translateX(30px)`; }
  }
  update(s, dt) {
    s.f.forEach((f, i) => {
      const max = f.maxHp;
      this.ghost[i] = f.hp >= this.ghost[i] ? f.hp : s.combo[1 - i].t > 12 || f.hp <= 0 ? Math.max(f.hp, this.ghost[i] - max * dt * .9) : this.ghost[i];
      this.set('hp' + i, 'transform', `scaleX(${(f.hp / max).toFixed(3)})`); this.set('gh' + i, 'transform', `scaleX(${(this.ghost[i] / max).toFixed(3)})`);
      this.set('en' + i, 'transform', `scaleX(${(f.energy / MAX_ENERGY).toFixed(2)})`);
    });
    if (s.match) { const c = Math.ceil(s.clock / 60), h = !!s.time && c <= 10; this.set('clock', 'text', s.time ? String(c) : '∞'); if (this.last.hurry !== h) { this.last.hurry = h; $('clock').classList.toggle('low', h); } }
    const du = !!s.duel; if (this.last.duel !== du) { this.last.duel = du; $('duel').hidden = !du; } if (du) this.set('duelbar', 'transform', `scaleX(${Math.max(.04, Math.min(.96, .5 + (s.duel.n[0] - s.duel.n[1]) / DUEL.lead / 2)).toFixed(3)})`);
    this.set('wins', 'text', `${s.f[0].wins} : ${s.f[1].wins}`);
    s.f.forEach((f, i) => { this.set('pw' + i, 'text', f.power > 0 ? 'Aura ' + Math.ceil(f.power / 60) : ''); });
    s.f.forEach((f, i) => {
      const g = f.guard / MAX_GUARD, on = g < 1;
      this.set('gd' + i, 'transform', `scaleX(${g.toFixed(2)})`);
      if (this.last['gs' + i] !== on) { this.last['gs' + i] = on; $('gd' + i).closest('.guard').classList.toggle('show', on); }
      const low = g < .35; if (this.last['gl' + i] !== low) { this.last['gl' + i] = low; $('gd' + i).closest('.guard').classList.toggle('low', low); if (i === this.me) $('btnBlock').classList.toggle('low', low); }
    });
    const c = s.combo[this.me], show = c.hits > 0 && c.t < 75;
    if (show) { this.set('hits', 'text', String(c.hits)); this.set('hitw', 'text', c.hits === 1 ? 'Treffer' : 'Treffer!'); this.set('cdmg', 'text', c.dmg + ' Schaden'); }
    if (this.last.show !== show) { this.last.show = show; $('combo').classList.toggle('show', show); }
    const me = s.f[this.me], flying = me.fly < FLY.max - 5, run = !flying && me.stam < STAM.max - 8, bar = flying ? 'Flug' : run ? me.tired ? 'Puste weg' : 'Ausdauer' : ''; if (this.last.fl !== bar) { this.last.fl = bar; $('flybar').classList.toggle('show', !!bar); $('flybar').classList.toggle('low', me.tired); if (bar) $('flylabel').textContent = bar; } this.set('flyfill', 'transform', `scaleX(${(flying ? me.fly / FLY.max : me.stam / STAM.max).toFixed(2)})`);
    const ammo = Math.floor(me.energy / SHOTS.ki.cost); if (this.last.am !== ammo) { this.last.am = ammo; $('kin').textContent = ammo; $('btnKi').classList.toggle('empty', !ammo); }
    const lv = levelOf(me), fill = (lv === 3 ? 360 : me.energy % LEVEL_ENERGY / LEVEL_ENERGY * 360).toFixed(0) + 'deg';
    if (this.last.fill !== fill) { this.last.fill = fill; $('btnSpecial').style.setProperty('--fill', fill); }
    const cine = !!s.cine; if (this.last.cine !== cine) { this.last.cine = cine; document.body.classList.toggle('cine', cine); }
    if (this.last.lv !== lv) { this.last.lv = lv; $('btnSpecial').dataset.level = lv; $('speclv').textContent = lv ? 'Stufe ' + lv : ''; }
    s.f.forEach((f, i) => { const l = levelOf(f); if (this.last['l' + i] !== l) { this.last['l' + i] = l; $('en' + i).parentNode.dataset.level = l; $('lv' + i).textContent = l || ''; } });
    if (this.koT > 0 && (this.koT -= dt) <= 0) $('ko').classList.remove('show');
  }
}
