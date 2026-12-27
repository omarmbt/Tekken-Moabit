// Kampflogik. Kennt weder Grafik noch Tasten noch Uhrzeit: step(state, eingabe1, eingabe2) rechnet genau 1/60 s.
// Der ganze Zustand ist ein einfaches Objekt (JSON-fähig) und das Ergebnis hängt nur von den Eingaben ab.
// Darauf kann später der Online-Modus aufbauen. Deshalb hier: kein Math.random, kein Date, kein sin/cos im Ablauf.
import { MOVES, MOVE_FOR, CINE, sceneFor } from '../data/moves.js';
import { FIGHTERS } from '../data/fighters.js';

// Eingabe = Tasten-Bits plus Laufrichtung (0 = keine, sonst 1 bis 32) in Weltkoordinaten
export const IN = { PUNCH: 16, KICK: 32, BLOCK: 64, SPECIAL: 128, JUMP: 256, DUCK: 512 };
const DIR_SHIFT = 10, NDIR = 32;
const round6 = v => Math.round(v * 1e6) / 1e6; // überall gleiche Zahlen, egal welcher Browser
const DIRS = Array.from({ length: NDIR }, (_, i) => [round6(Math.cos(i / NDIR * 2 * Math.PI)), round6(Math.sin(i / NDIR * 2 * Math.PI))]);
export function dirBits(x, z) {
  if (Math.abs(x) + Math.abs(z) < 1e-6) return 0;
  let best = 0, bd = -1e9; DIRS.forEach(([a, b], i) => { const d = a * x + b * z; if (d > bd) { bd = d; best = i; } });
  return (best + 1) << DIR_SHIFT;
}
const dirOf = input => { const i = input >> DIR_SHIFT; return i ? DIRS[i - 1] : null; };

export const FIELD = { x: 6.6, z: 4.7 };
// Energie hat drei Stufen zu je 100. Der Spezialangriff verbraucht alle vollen Stufen und wird mit jeder stärker.
export const LEVEL_ENERGY = 100, MAX_ENERGY = 300;
export const levelOf = f => Math.floor(f.energy / LEVEL_ENERGY);
// Block: jeder geblockte Treffer kostet Schild, je stärker desto mehr. Bei 0 bricht er und man taumelt.
export const MAX_GUARD = 100;
const GUARD_COST = m => m.energy ? 60 : 12 + m.dmg * .15, GUARD_WAIT = 70, GUARD_REFILL = .8, BROKEN_TIME = 80;

// Item: Wer die Dose einsammelt, hat für kurze Zeit die Aura seines Elements und ist in allem besser.
export const POWER = { time: 480, speed: 1.3, dmg: 1.25, energy: 1.6, guard: .5, jump: 1.1 };
const ITEM = { first: 480, wait: [780, 1260], stay: 660, near: .62 };

const G = .0078, JUMP_V = .15, MIN_DIST = .66;
const WALK = .042, BACK = .034, SIDE = .036, RUN = .072, JUMP_MOVE = .05, RUN_DIST = 2.7;
const BUFFER = 9, DASH_WINDOW = 14, DASH_LEN = 16, REFILL_DELAY = 75, KO_TIME = 130;
const BUTTONS = [['special', IN.SPECIAL], ['punch', IN.PUNCH], ['kick', IN.KICK]];
const NEUTRAL = new Set(['idle', 'walk', 'run', 'crouch', 'block', 'cblock']);
const HURT = new Set(['hit', 'airhit', 'down', 'ko', 'cineD']);

const newFighter = ({ id, el }, x, fx) => ({
  id, el, x, y: 0, z: 0, vx: 0, vy: 0, vz: 0, fx, fz: 0, hp: FIGHTERS[id].hp, energy: 0, level: 0,
  state: 'idle', sf: 0, move: null, connected: false, stun: 0, hitLevel: 'high',
  prev: 0, buf: null, bufT: 0, bufDir: 0, tapDir: 0, tapT: 0, safeT: 0, juggle: 0, jumps: 0, jumpHit: false, guard: MAX_GUARD, guardT: 0, power: 0, wins: 0,
});

// p1/p2: { id: Figur, el: Element }. refill: Leben füllt sich nach einer Pause von selbst auf.
export function createState({ p1, p2, refill = true, items = false, seed = 1 }) {
  const combo = () => ({ hits: 0, dmg: 0, last: 0, t: 0 });
  return { frame: 0, stop: 0, refill, cine: null, items, item: null, itemT: ITEM.first, rng: seed % 2147483646 + 1, f: [newFighter(p1, -1.1, 1), newFighter(p2, 1.1, -1)], combo: [combo(), combo()], events: [] };
}

export const distance = (a, b) => Math.sqrt((a.x - b.x) ** 2 + (a.z - b.z) ** 2);
function set(f, state) { f.state = state; f.sf = 0; }
function face(f, o) { const dx = o.x - f.x, dz = o.z - f.z, d = Math.sqrt(dx * dx + dz * dz); if (d > .05) { f.fx = dx / d; f.fz = dz / d; } }

function startMove(s, i, id) {
  const f = s.f[i];
  face(f, s.f[1 - i]);
  f.move = id; f.connected = false; f.buf = null;
  if (MOVES[id].energy) { f.level = levelOf(f); f.energy -= f.level * LEVEL_ENERGY; }
  set(f, 'attack');
  s.events.push({ type: MOVES[id].fx ? 'special' : 'whoosh', who: i });
}
function chooseMove(f, stance) {
  const id = f.buf && MOVE_FOR[stance][f.buf];
  return id && f.energy >= (MOVES[id].energy || 0) ? id : null;
}
function readInput(f, input) {
  const pressed = input & ~f.prev, tap = !(f.prev >> DIR_SHIFT) && input >> DIR_SHIFT;
  f.prev = input; f.jumpHit = !!(pressed & IN.JUMP) || (f.jumpHit && f.state !== 'jump');
  for (const [name, bit] of BUTTONS) if (pressed & bit) { f.buf = name; f.bufT = BUFFER; f.bufDir = input >> DIR_SHIFT; break; }
  return tap;
}

function random(s) { s.rng = s.rng * 48271 % 2147483647; return s.rng / 2147483647; }
function itemStep(s) {
  if (!s.items) return;
  const [a, b] = s.f;
  if (!s.item) {
    if (--s.itemT > 0) return;
    // Faire Stelle in der Nähe: möglichst gleich weit von beiden entfernt
    let best = null, score = 1e9;
    for (let k = 0; k < 14; k++) {
      const p = { x: clamp((a.x + b.x) / 2 + (random(s) - .5) * 7, FIELD.x - .6), z: clamp((a.z + b.z) / 2 + (random(s) - .5) * 7, FIELD.z - .6) };
      const da = distance(p, a), db = distance(p, b), q = Math.abs(da - db) + (Math.min(da, db) < 1.5 ? 5 : 0); if (q < score) { score = q; best = p; }
    }
    s.item = { ...best, t: 0 }; s.events.push({ type: 'item', ...best });
    return;
  }
  s.item.t++;
  const take = s.f.findIndex(f => f.y < 1.2 && f.hp > 0 && !HURT.has(f.state) && f.state !== 'getup' && f.state !== 'broken' && distance(f, s.item) < ITEM.near);
  if (take >= 0) { const f = s.f[take]; f.power = POWER.time; f.guard = MAX_GUARD; s.events.push({ type: 'power', who: take, x: s.item.x, z: s.item.z }); }
  if (take >= 0 || s.item.t > ITEM.stay) { s.item = null; s.itemT = ITEM.wait[0] + Math.floor(random(s) * (ITEM.wait[1] - ITEM.wait[0])); }
}

function control(s, i, input, tap) {
  const f = s.f[i], fast = s.f[i].power > 0 ? POWER.speed : 1, o = s.f[1 - i], dir = dirOf(input), dist = distance(f, o);

  if (NEUTRAL.has(f.state)) {
    const duck = input & IN.DUCK;
    if (f.buf) {
      face(f, o);
      // Vom Gegner weg + Schlag oder Kick wirkt wie Ducken + Schlag oder Kick.
      const bd = f.bufDir ? DIRS[f.bufDir - 1] : null, away = bd && dist < 2.2 && bd[0] * f.fx + bd[1] * f.fz < -.55;
      const id = chooseMove(f, duck || away ? 'crouch' : 'stand');
      if (id) return startMove(s, i, id);
    }
    if (tap) {
      const diff = Math.abs(tap - f.tapDir), near = Math.min(diff, NDIR - diff) <= 4;
      if (f.tapDir && near && f.tapT > 0 && !duck) {
        f.tapT = 0; f.vx = dir[0] * .115 * fast; f.vz = dir[1] * .115 * fast; face(f, o);
        s.events.push({ type: 'dash', who: i });
        return set(f, 'dash');
      }
      f.tapDir = tap; f.tapT = DASH_WINDOW;
    }
    if (input & IN.JUMP && !duck && !(input & IN.BLOCK)) {
      f.vy = JUMP_V * (fast > 1 ? POWER.jump : 1); f.y = .001; f.jumps = 1; f.jumpHit = false; f.vx = dir ? dir[0] * JUMP_MOVE : 0; f.vz = dir ? dir[1] * JUMP_MOVE : 0;
      if (f.state === 'run') { f.vx *= 1.5; f.vz *= 1.5; }
      s.events.push({ type: 'jump', who: i });
      return set(f, 'jump');
    }
    let next = 'idle'; f.vx = f.vz = 0;
    if (input & IN.BLOCK) next = duck ? 'cblock' : 'block';
    else if (duck) next = 'crouch';
    else if (dir) {
      // Weit weg vom Gegner: frei rennen. Nah dran: Blick auf den Gegner und in jede Richtung umkreisen.
      const free = dist > RUN_DIST || (f.state === 'run' && dist > RUN_DIST - .5);
      if (free) { next = 'run'; f.vx = dir[0] * RUN * fast; f.vz = dir[1] * RUN * fast; f.fx = dir[0]; f.fz = dir[1]; }
      else {
        next = 'walk'; face(f, o); const u = dir[0] * f.fx + dir[1] * f.fz, v = (u > .5 ? WALK : u < -.5 ? BACK : SIDE) * fast;
        f.vx = dir[0] * v; f.vz = dir[1] * v;
      }
    }
    if (next !== 'run') face(f, o);
    if (next !== f.state) set(f, next);
  } else if (f.state === 'dash') {
    f.vx *= .92; f.vz *= .92; face(f, o);
    const id = f.sf > 3 && chooseMove(f, 'stand');
    if (id) return startMove(s, i, id);
    if (f.sf >= DASH_LEN) set(f, 'idle');
  } else if (f.state === 'jump' && f.y > 0) {
    const id = chooseMove(f, 'air');
    if (id) return startMove(s, i, id);
    if (f.jumpHit && f.jumps < 2) { // Doppelsprung: einmal in der Luft, die Richtung lässt sich dabei ändern
      f.jumps = 2; f.vy = JUMP_V * .92; if (dir) { f.vx = dir[0] * JUMP_MOVE * 1.15; f.vz = dir[1] * JUMP_MOVE * 1.15; }
      s.events.push({ type: 'jump2', who: i }); set(f, 'jump');
    }
    f.jumpHit = false;
  } else if (f.state === 'broken') {
    f.vx *= .86; f.vz *= .86;
    if (f.sf >= BROKEN_TIME) { f.guard = MAX_GUARD; set(f, 'idle'); }
  } else if (f.state === 'attack') {
    const m = MOVES[f.move], end = m.start + m.active + m.rec;
    if (!m.air) {
      if (f.sf < m.start * .4) face(f, o); // nur am Anfang nachdrehen, danach kann man ausweichen
      if (f.sf < m.start) { const v = dist > .8 ? m.lunge : 0; f.vx = f.fx * v; f.vz = f.fz * v; } else { f.vx *= .7; f.vz *= .7; }
    }
    if (f.buf && f.sf >= m.start + 2) {
      const next = m.chain && m.chain[f.buf];
      if (next) return startMove(s, i, next);
      // Ein Treffer lässt sich direkt in den Spezialangriff fortsetzen.
      if (f.connected && f.buf === 'special' && !m.energy && !m.air && f.energy >= MOVES.special.energy) return startMove(s, i, 'special');
    }
    if (f.sf >= end) { f.move = null; set(f, m.air && f.y > 0 ? 'jump' : 'idle'); }
  } else if (f.state === 'hit' || f.state === 'bstun') {
    f.vx *= .86; f.vz *= .86;
    if (f.sf >= f.stun) set(f, 'idle');
  } else if (f.state === 'down') {
    f.vx *= .8; f.vz *= .8;
    if (f.sf >= 32) set(f, 'getup');
  } else if (f.state === 'getup') {
    f.vx = f.vz = 0;
    if (f.sf >= 26) set(f, 'idle');
  } else if (f.state === 'ko') {
    f.vx *= .8; f.vz *= .8;
    if (f.sf >= KO_TIME) {
      f.hp = FIGHTERS[f.id].hp; if (!s.refill) o.hp = FIGHTERS[o.id].hp;
      set(f, 'getup'); s.events.push({ type: 'revive', who: i });
    }
  }
}

function move(s, i) {
  const f = s.f[i];
  f.x += f.vx; f.z += f.vz;
  if (f.y > 0 || f.vy > 0) {
    f.vy -= G; f.y += f.vy;
    if (f.y <= 0) {
      f.y = 0; f.vy = 0;
      s.events.push({ type: 'land', who: i, hard: f.state === 'airhit' });
      if (f.state === 'airhit') { set(f, f.hp <= 0 ? 'ko' : 'down'); if (f.hp <= 0) s.events.push({ type: 'kodown', who: i }); }
      else { f.move = null; f.vx = f.vz = 0; set(f, 'idle'); }
    }
  }
}

const inBlock = f => f.state === 'block' || f.state === 'cblock' || f.state === 'bstun';
function hurtBox(f) {
  if (f.state === 'crouch' || f.state === 'cblock' || (f.state === 'attack' && MOVES[f.move].crouch)) return [f.y, f.y + 1.12];
  if (f.state === 'airhit') return [f.y - .15, f.y + 1.35];
  return [f.y, f.y + 1.8];
}
function koScore(s, loser) { s.f[1 - loser].wins++; }

function attack(s, i) {
  const a = s.f[i], d = s.f[1 - i];
  if (a.state !== 'attack' || a.connected) return;
  const m = MOVES[a.move];
  if (a.sf < m.start || a.sf >= m.start + m.active) return;
  if (['down', 'getup', 'ko'].includes(d.state) || d.hp <= 0) return;
  const dx = d.x - a.x, dz = d.z - a.z, ahead = dx * a.fx + dz * a.fz, aside = Math.abs(dx * a.fz - dz * a.fx);
  if (ahead < -.2 || ahead > m.reach + .06 || aside > (m.wide || .42)) return;
  const [lo, hi] = hurtBox(d);
  if (a.y + m.y[1] < lo || a.y + m.y[0] > hi) return;

  a.connected = true;
  const facingIt = -dx * d.fx - dz * d.fz >= 0;
  const crouching = d.state === 'cblock' || (d.state === 'bstun' && d.prev & IN.DUCK);
  const blocked = inBlock(d) && d.y <= 0 && facingIt && !(m.level === 'low' && !crouching);
  const hy = Math.max(.15, Math.min(hi - .12, a.y + (m.y[0] + m.y[1]) / 2));
  const at = { who: i, x: d.x - a.fx * .16, y: hy, z: d.z - a.fz * .16, move: a.move, power: m.stop, limb: m.limb };
  const push = v => { d.vx = a.fx * v; d.vz = a.fz * v; };

  if (blocked) {
    d.guard = Math.max(0, d.guard - GUARD_COST(m) * (d.power > 0 ? POWER.guard : 1) * (a.power > 0 ? POWER.dmg : 1)); d.guardT = 0;
    const broken = d.guard <= 0;
    s.stop = broken ? 14 : 4; d.stun = m.bstun; push(m.push * 1.2); a.vx -= a.fx * .03; a.vz -= a.fz * .03;
    set(d, broken ? 'broken' : 'bstun'); if (broken) d.buf = null;
    a.energy = Math.min(MAX_ENERGY, a.energy + 3);
    s.events.push({ type: broken ? 'break' : 'block', ...at });
    return;
  }

  if (d.state === 'broken') d.guard = MAX_GUARD;
  const c = s.combo[i];
  if (!HURT.has(d.state)) { c.hits = 0; c.dmg = 0; }
  // Lange Kombos: jeder weitere Treffer macht etwas weniger Schaden.
  const boost = a.power > 0 ? POWER.dmg : 1, dmg = Math.round(m.dmg * boost * Math.max(.4, 1 - .1 * c.hits));
  c.hits++; c.dmg += dmg; c.last = dmg; c.t = 0;
  d.hp = Math.max(0, d.hp - dmg); d.safeT = 0; d.move = null; d.buf = null;
  // Energie gibt es nur für Treffer, und je länger die Kombo, desto mehr.
  if (!m.energy) a.energy = Math.min(MAX_ENERGY, a.energy + (6 + 4 * Math.min(c.hits, 5)) * (boost > 1 ? POWER.energy : 1));
  d.energy = Math.min(MAX_ENERGY, d.energy + 3);
  d.fx = -a.fx; d.fz = -a.fz; d.hitLevel = m.y[1] < 1.4 ? 'low' : 'high';
  s.stop = m.stop;
  if (m.cine) {
    // Koordinaten der Szene: "vor" = Richtung des Angriffs, "seitlich" = quer dazu
    s.cine = { id: a.el, level: a.level, who: i, t: 0, ox: d.x, oz: d.z, fx: a.fx, fz: a.fz, sa: -ahead, ss: -(dx * -a.fz + dz * a.fx), ay: a.y, dy: d.y, scale: boost * Math.max(.5, 1 - .1 * (c.hits - 1)) };
    a.move = null; a.vx = a.vy = a.vz = d.vx = d.vy = d.vz = 0; set(a, 'cineA'); set(d, 'cineD');
    s.events.push({ type: 'hit', ...at, dmg, combo: c.hits, ko: false }, { type: 'cine', who: i, id: a.el, level: a.level });
    return;
  }
  const ko = d.hp <= 0, air = d.y > 0 || d.state === 'airhit';
  if (ko) koScore(s, 1 - i);
  if (m.launch || m.knock || air || ko) {
    if (!air) d.juggle = 0;
    d.juggle++;
    d.vy = m.launch ? Math.max(.09, m.launch - .02 * (d.juggle - 1)) : air && !m.knock ? Math.max(.045, .1 - .012 * d.juggle) : a.move === 'sweep' ? .06 : .088;
    push(air && !m.knock ? .022 : m.push * .6);
    d.y = Math.max(d.y, .001);
    set(d, 'airhit');
  } else {
    d.stun = m.stun; push(m.push);
    set(d, 'hit');
  }
  s.events.push({ type: 'hit', ...at, dmg, combo: c.hits, ko });
}

// ---- Szene nach einem getroffenen Spezialangriff: beide folgen festen Wegen, Eingaben zählen nicht ----
const EASE = { l: u => u, o: u => 1 - (1 - u) * (1 - u), i: u => u * u, s: () => 1 };
const clamp = (v, m) => Math.max(-m, Math.min(m, v));
function path(keys, t, start) {
  const at = k => k[1] === 'S' ? [start[0], k[2] || 0, start[2]] : [k[1], k[2], k[3]];
  let p = start, t0 = 0;
  for (const k of keys) {
    const q = at(k);
    if (t < k[0]) { const u = EASE[k[4] || 'l']((t - t0) / (k[0] - t0)); return p.map((v, i) => v + (q[i] - v) * u); }
    p = q; t0 = k[0];
  }
  return p;
}
function cineStep(s) {
  const c = s.cine, k = sceneFor(c.id, c.level), C = CINE[c.level], a = s.f[c.who], d = s.f[1 - c.who], t = ++c.t, m = s.combo[c.who];
  a.sf = d.sf = t; a.buf = d.buf = null; d.safeT = 0; m.t = 0;
  const place = (f, [u, y, v]) => { f.x = clamp(c.ox + c.fx * u - c.fz * v, FIELD.x); f.z = clamp(c.oz + c.fz * u + c.fx * v, FIELD.z); f.y = y; };
  place(d, path(k.d, t, [0, c.dy, 0])); place(a, path(k.a, t, [c.sa, c.ay, c.ss]));
  const ax = d.x - a.x, az = d.z - a.z, gap = Math.sqrt(ax * ax + az * az);
  if (gap > .45) { a.fx = ax / gap; a.fz = az / gap; }
  const hurt = (dmg, power, slam) => {
    const n = Math.round(dmg * c.scale), alive = d.hp > 0;
    m.hits++; m.dmg += n; m.last = n; d.hp = Math.max(slam ? 0 : 1, d.hp - n); s.stop = slam ? 10 : 4;
    const ko = alive && d.hp <= 0; if (ko) koScore(s, 1 - c.who);
    s.events.push({ type: 'hit', who: c.who, x: d.x - c.fx * .16, y: d.y + (slam ? .2 : 1), z: d.z - c.fz * .16, move: 'special', power, dmg: n, combo: m.hits, ko, quiet: true });
  };
  if (k.hits.includes(t)) hurt(C.hitDmg, 7);
  if (t === C.slam) { d.y = 0; hurt(C.slamDmg, 16, true); s.events.push({ type: 'slam', who: c.who, x: d.x, z: d.z, id: c.id, level: c.level }); if (d.hp <= 0) s.events.push({ type: 'kodown', who: 1 - c.who }); }
  if (t >= C.end) { s.cine = null; a.y = d.y = 0; set(a, 'idle'); set(d, d.hp <= 0 ? 'ko' : 'down'); }
}

function separate(s) {
  const [a, b] = s.f, lying = f => f.state === 'down' || f.state === 'ko';
  const solid = Math.abs(a.y - b.y) < 1.1 && !lying(a) && !lying(b);
  const apart = (wa, wb) => {
    let dx = b.x - a.x, dz = b.z - a.z, d = Math.sqrt(dx * dx + dz * dz); if (d >= MIN_DIST) return;
    if (d < .001) { dx = a.fx; dz = a.fz; d = 1; if (dx * dx + dz * dz < .5) dx = 1; }
    const gap = MIN_DIST - Math.min(d, Math.sqrt((b.x - a.x) ** 2 + (b.z - a.z) ** 2)), ux = dx / d, uz = dz / d;
    a.x -= ux * gap * wa; a.z -= uz * gap * wa; b.x += ux * gap * wb; b.z += uz * gap * wb;
  };
  const wall = i => {
    const f = s.f[i]; let hit = false;
    for (const [p, v] of [['x', 'vx'], ['z', 'vz']]) if (Math.abs(f[p]) > FIELD[p]) { f[p] = clamp(f[p], FIELD[p]); if (Math.abs(f[v]) > .03) hit = true; if (f.state === 'airhit') f[v] *= -.35; hit && (hit = p); }
    if (hit && f.state === 'airhit') s.events.push({ type: 'fence', who: i, x: f.x, y: f.y + .8, z: f.z });
    return hit;
  };
  if (solid) apart(.5, .5);
  wall(0); wall(1);
  // Wer am Zaun steht, wird nicht hineingeschoben: der andere weicht zurück.
  if (solid) { const edge = f => Math.abs(f.x) >= FIELD.x || Math.abs(f.z) >= FIELD.z; if (edge(b)) apart(1, 0); else if (edge(a)) apart(0, 1); }
  for (const f of s.f) { f.x = clamp(f.x, FIELD.x); f.z = clamp(f.z, FIELD.z); }
}

export function step(s, in1, in2) {
  s.events = [];
  const inputs = [in1, in2], taps = s.f.map((f, i) => readInput(f, inputs[i]));
  if (s.stop > 0) { s.stop--; return s; }
  s.frame++;
  if (s.cine) { cineStep(s); return s; }
  for (let i = 0; i < 2; i++) { s.f[i].sf++; if (s.f[i].power > 0) { s.f[i].power--; if (s.f[i].state === 'attack' && s.frame % 4 === 0) s.f[i].sf++; } control(s, i, inputs[i], taps[i]); }
  for (let i = 0; i < 2; i++) move(s, i);
  separate(s);
  itemStep(s);
  attack(s, 0); if (!s.cine) attack(s, 1);
  for (let i = 0; i < 2; i++) {
    const f = s.f[i];
    if (f.bufT > 0 && --f.bufT === 0) f.buf = null;
    if (f.tapT > 0) f.tapT--;
    if (f.state !== 'broken' && ++f.guardT > GUARD_WAIT) f.guard = Math.min(MAX_GUARD, f.guard + GUARD_REFILL);
    if (HURT.has(s.f[1 - i].state)) s.combo[i].t = 0; else s.combo[i].t++;
    if (s.refill) {
      if (HURT.has(f.state) || f.hp <= 0) f.safeT = 0;
      else if (++f.safeT > REFILL_DELAY) f.hp = Math.min(FIGHTERS[f.id].hp, f.hp + 12);
    }
  }
  return s;
}
