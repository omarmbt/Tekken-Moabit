// Computer-Kämpfer im Gym eines Raums. Der Gastgeber rechnet sie, jeder in einer eigenen kleinen Kampflogik, genau wie ein Mitspieler:
// Platz 0 ist der Computer, Platz 1 die Hülle für sein Ziel. Orte und Treffer laufen über dieselben Wege wie bei Freunden.
import { createGym, shell, shove, step } from '../sim/fight.js';
export const BOT = 1000, isBot = id => id > BOT; // Nummern über 1000 sind Computer
const START = [[0, -1.8], [2.4, 1.7], [-2.4, 1.7]], BAG_START = [[4.4, -2.6], [-4.4, -2.6], [4.4, 2.6]];

export class GymBots {
  // crew: [{ id, el, weapon, stats }], pilots: je Computer ein Controller, act: was sie tun sollen
  constructor(crew, pilots, act, seed = 1) {
    this.act = act; this.list = crew.map((me, k) => {
      const st = createGym({ me, mates: true, hurt: false, limit: true, fill: 0, arms: 0, seed: seed + k }), f = st.f[0]; [f.x, f.z] = (act === 'bag' ? BAG_START : START)[k];
      if (act !== 'bag') st.f.length = 2; f.tg = act === 'bag' ? 2 + k : 1; return { id: BOT + 1 + k, st, pilot: pilots[k], at: null }; // ohne Säcke geht er nur auf Menschen los
    });
  }
  // Ein Schritt. people: Menschen im Gym [{ id, x, y, z, fx, fz, state, sf, move }], hit(wen, { move, fx, fz }, von)
  step(people, hit) {
    for (const b of this.list) {
      const st = b.st, f = st.f[0]; let best = null, d = 1e9;
      if (this.act !== 'bag') for (const o of people) { const q = Math.hypot(o.x - f.x, o.z - f.z) - (b.at === o.id ? .8 : 0) + (['airhit', 'down', 'getup', 'cineA'].includes(o.state) ? 3 : 0); if (q < d) { d = q; best = o; } }
      b.at = best?.id ?? null; shell(st, best && { ...best, block: ['block', 'cblock', 'bstun'].includes(best.state) });
      const seen = best ? { ...st, f: [f, { ...st.f[1], state: best.state, sf: best.sf, move: best.move }, ...st.f.slice(2)] } : st; // so sieht er auch Angriffe kommen und kann blocken
      step(st, b.pilot.read(seen, 0)); if (best) for (const e of st.events) if ((e.type === 'hit' || e.type === 'block') && e.who === 0 && e.to === 1) hit(best.id, { move: e.kind ? 'jab' : e.move, fx: f.fx, fz: f.fz }, b.id);
    }
  }
  shove(id, h) { const b = this.list.find(q => q.id === id); return b ? shove(b.st, h) : undefined; }
}
