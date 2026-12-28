// Zusammen gegen den Computer: Straßenkampf Moabit. Reine Regeln, ohne Grafik, genauso berechenbar wie fight.js.
// Plätze 0 bis n-1 sind die Freunde, dahinter kommen die Gegnerplätze. Ein Platz wird nach einem K.o. neu besetzt, so bleiben es wenige Figuren.
// s.q: n = Freunde, stage = Straße, left = Gegner, die noch kommen, phase = start | fight | clear | fade | won | lost, t = Schritte in der Phase
import { cleanLook } from '../data/looks.js';
import { createState, distance, newFighter, set, FIELD, LOCK } from './fight.js';

export const GANG = {
  kappe: { name: 'KAPPE', el: 'air', look: cleanLook({ sex: 'm', tall: .45, muscle: .35, broad: .35, fat: .15, skin: '#c98d63', style: 'fade', hat: 'cap', beard: 'stoppeln', outfit: 'kampfanzug', main: '#2b2b34', second: '#8e1d24', art: 'strasse', smile: 0 }) },
  locke: { name: 'LOCKE', el: 'bolt', look: cleanLook({ sex: 'f', tall: .5, muscle: .45, broad: .35, fat: .1, skin: '#a8704b', hair: '#6b4226', style: 'locken', outfit: 'jagd', main: '#6b3fc0', second: '#1f1c26', art: 'taekwondo', smile: 0 }) },
  mauer: { name: 'MAUER', el: 'earth', look: cleanLook({ sex: 'm', tall: .85, muscle: .8, broad: .95, fat: .7, skin: '#e5b088', style: 'glatze', beard: 'voll', outfit: 'jagd', main: '#2b2b34', second: '#5a3a26', art: 'judo', smile: 0 }) },
  schal: { name: 'SCHAL', el: 'ghost', look: cleanLook({ sex: 'm', tall: .55, muscle: .45, broad: .4, skin: '#8a5636', style: 'wild', hat: 'maske', outfit: 'funken', main: '#0f5c56', second: '#1f1c26', art: 'capoeira', smile: 0 }) },
  baron: { name: 'KIEZBARON', el: 'dark', look: cleanLook({ sex: 'm', tall: 1, muscle: 1, broad: .9, fat: .3, face: .7, skin: '#cf9a72', hair: '#e9e2d6', style: 'dutt', beard: 'voll', hat: 'brille', outfit: 'berserker', main: '#8e1d24', second: '#d9a441', aura: 'gold', art: 'boxen', smile: 0 }) },
};

// Je Straße: wer auf den Gegnerplätzen steht, wie viele insgesamt kommen, Stärke des Computers, Leben und Schaden
export const STREETS = [
  { arena: 'platz', name: 'Bolzplatz', who: ['kappe', 'locke', 'schal'], count: 4, level: 'weak', hp: .24, dmg: .55 },
  { arena: 'spree', name: 'Spreeufer', who: ['locke', 'kappe', 'mauer'], count: 5, level: 'medium', hp: .28, dmg: .6 },
  { arena: 'dach', name: 'Über den Dächern', who: ['schal', 'mauer', 'locke'], count: 6, level: 'medium', hp: .32, dmg: .7 },
  { arena: 'ubahn', name: 'U-Bahnhof Birkenstraße', who: ['baron', 'kappe', 'schal'], count: 4, level: 'medium', hp: .3, dmg: .7, boss: { hp: 1.15, dmg: .9, level: 'strong' } },
];
export const MISSION = { start: 80, out: 70, fade: 40, arrive: 24, exit: 7.3, wait: 24, near: 1.15, help: 80, back: .4, lift: .35, solo: 2 };
export const SLOTS = [2, 3, 3, 2], SCALE = [1, 1, 1.15, 1.6]; // Gegner gleichzeitig und Leben der Gegner je nach Zahl der Freunde
export const streetOf = s => STREETS[s.q.stage];
export const foesLeft = s => s.q.left + s.f.filter((f, i) => i >= s.q.n && f.hp > 0).length;

export function createMission({ team, seed = 1 }) {
  const n = Math.max(1, Math.min(4, team.length)), m = SLOTS[n - 1], dress = p => ({ ...p, weapon: 'faust' }), s = createState({ p1: dress(team[0]), p2: { id: 'riko', el: 'fire' }, refill: false, items: true, limit: false, rules: { arms: 1 }, seed });
  s.f = team.slice(0, n).map(p => newFighter(dress(p), 0, 2, [0, 0])); for (let k = 0; k < m; k++) s.f.push(newFighter({ id: 'riko', el: 'fire', weapon: 'faust' }, 1, 2, [0, 0]));
  s.st = s.f.map(() => ({ ...s.st[0] })); s.combo = s.f.map(() => ({ hits: 0, dmg: 0, last: 0, t: 0 }));
  s.q = { n, stage: 0, left: 0, phase: 'start', t: 0, kills: 0, lives: n === 1 ? MISSION.solo : 0, time: 0 }; for (const f of s.f) f.help = 0; enter(s); return s;
}
// Neue Straße: die Freunde kommen von links, rechts warten die Gegner
function enter(s) {
  const q = s.q, S = streetOf(s); q.level = [S.level, S.boss?.level || S.level]; s.shots = []; s.item = s.arm = null; s.cines = []; s.duels = []; s.stop = 0;
  s.f.forEach((f, i) => {
    f.vx = f.vy = f.vz = f.y = 0; f.move = null; f.buf = null; f.flying = false; f.fx = i < q.n ? 1 : -1; f.fz = 0; f.help = 0;
    if (i < q.n) { f.x = -7.2 - (i > 1 ? 1.1 : 0); f.z = q.n < 2 ? 0 : (i % 2 ? 1 : -1) * 1.2; f.tg = q.n; set(f, 'idle'); f.raged = false; if (q.stage) f.hp = Math.min(f.maxHp, Math.round((f.hp > 0 ? f.hp : f.maxHp * .15) + f.maxHp * MISSION.lift)); } else { gone(f); f.id = S.who[i - q.n]; f.el = GANG[f.id].el; f.w0 = 'faust'; f.chief = !!S.boss && i === q.n; } // Aussehen schon jetzt, dann kann die Grafik es vorbereiten
  });
  q.left = S.count + Math.max(0, q.n - 1) * 2;
}
function gone(f) { f.out = true; f.hp = 0; f.x = FIELD.x; f.y = 0; f.z = 0; f.vx = f.vy = f.vz = 0; f.energy = 0; f.power = f.rage = 0; f.move = null; set(f, 'ko'); }
function spawn(s, i) {
  const q = s.q, S = streetOf(s), k = i - q.n, id = S.who[k], B = k === 0 && S.boss, p = B || S, far = q.t < 2 ? 0 : 1; q.left--;
  const alone = q.n > 1 && B ? 1 + (q.n - 1) * .55 : SCALE[q.n - 1], g = newFighter({ id, el: GANG[id].el, weapon: 'faust', bulk: p.hp * alone }, 1, 2, [far ? FIELD.x - .4 : 3.4 + k * 1.2, [0, -2.4, 2.4][k]]);
  Object.assign(s.f[i], g, { mDmg: p.dmg, raged: !B, out: false, chief: !!B, tg: 0, help: 0, safe: LOCK.rise }); s.events.push({ type: 'arrive', who: i, boss: !!B });
}
const go = (q, phase) => { q.phase = phase; q.t = 0; };

export function missionStep(s) { // einmal je Schritt, nach dem Kampf
  const q = s.q, team = s.f.slice(0, q.n), foes = s.f.slice(q.n); q.t++; if (q.phase !== 'won' && q.phase !== 'lost') q.time++;
  if (q.phase === 'start') { if (q.t === 1) s.events.push({ type: 'street', n: q.stage }); if (q.t >= MISSION.start) { go(q, 'fight'); foes.forEach((_, k) => { if (q.left > 0) spawn(s, q.n + k); }); s.events.push({ type: 'go' }); } }
  else if (q.phase === 'fight') {
    foes.forEach((f, k) => { if (f.out) return; if (f.hp <= 0 && f.state === 'ko' && f.sf >= MISSION.out) { const B = f.chief; q.kills++; gone(f); if (q.left > 0 && !B) spawn(s, q.n + k); } });
    if (!q.left && foes.every(f => f.out)) { if (q.stage === STREETS.length - 1) { go(q, 'won'); s.events.push({ type: 'cleared', last: true }); } else { go(q, 'clear'); q.wait = 0; s.events.push({ type: 'cleared', last: false }); } }
  } else if (q.phase === 'clear') { // Weg frei: wer am Ausgang steht, nimmt alle mit
    q.wait = team.some(f => f.hp > 0 && f.x > MISSION.exit) ? q.wait + 1 : 0; if (q.wait >= MISSION.wait) go(q, 'fade');
  } else if (q.phase === 'fade') { if (q.t >= MISSION.fade) { q.stage++; enter(s); go(q, 'start'); } }
  else if (q.t >= 110) { s.phase = 'done'; s.winner = q.phase === 'won' ? 0 : 1; }
  if (['fight', 'clear'].includes(q.phase) && !aufhelfen(s) && !q.lives) { go(q, 'lost'); s.events.push({ type: 'beaten' }); }
}
// Aufhelfen: ein Freund bleibt kurz neben dem Liegenden stehen. Allein steht man einmal von selbst wieder auf. Gilt auch im Boss-Kampf. false = alle liegen
export function aufhelfen(s) {
  const q = s.q, team = s.f.slice(0, q.n); let up = 0; team.forEach((f, i) => {
    if (f.hp > 0) { up++; return; } if (f.state !== 'ko') { up += f.state === 'cineD'; return; }
    const near = team.some((o, k) => k !== i && o.hp > 0 && o.y <= 0 && ['idle', 'walk', 'block', 'crouch'].includes(o.state) && distance(o, f) < MISSION.near); f.help = near ? f.help + 1 : Math.max(0, f.help - 1);
    const self = q.lives > 0 && f.sf >= 100 && (!q.solo || !i); if (self) q.lives--; else if (f.help < MISSION.help) return;
    f.hp = Math.round(f.maxHp * (self ? .6 : MISSION.back)); f.help = 0; f.raged = false; f.guard = 100; set(f, 'getup'); f.safe = LOCK.safe; up++; s.events.push({ type: 'helped', who: i });
  });
  return up > 0 || !team.every(f => f.state === 'ko' && f.sf >= 60);
}
