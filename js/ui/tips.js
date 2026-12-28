// Tipps zwischendurch: im Box-Gym als Zeile im Kasten oben (kommt und geht), im Raum als feste Zeile unter dem Code.
import { TIPS } from '../data/tips.js';
import { keyChips } from './coach.js';
import { opt } from './settings.js';
const $ = id => document.getElementById(id), ON = 8, OFF = 7;
export class Tips {
  constructor() { this.bag = []; this.t = 0; this.where = ''; this.last = null; }
  pull() { if (!this.bag.length) { this.bag = [...TIPS]; for (let i = this.bag.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [this.bag[i], this.bag[k]] = [this.bag[k], this.bag[i]]; } if (this.bag.at(-1) === this.last) this.bag.reverse(); } return this.last = this.bag.pop(); }
  fill(e) { const q = this.pull(), k = document.createElement('span'), t = document.createElement('span'); k.className = 'tk'; k.append(...keyChips(q.k)); t.textContent = q.t; e.replaceChildren(k, t); }
  // where: 'gym', 'raum' oder '' (kein Tipp). dt in Sekunden
  update(dt, where) {
    if (!opt.tips) where = ''; if (where !== this.where) { this.where = where; this.t = where === 'gym' ? OFF - 3 : 99; $('gtip').hidden = true; $('ltip').hidden = where !== 'raum'; } if (!where) return; this.t += dt;
    if (where === 'raum') { if (this.t > ON + 2) { this.t = 0; this.fill($('ltip')); } return; }
    const e = $('gtip'); if (e.hidden ? this.t > OFF : this.t > ON) { this.t = 0; if (e.hidden) this.fill(e); e.hidden = !e.hidden; }
  }
}
