// Kampflogik. Kennt weder Grafik noch Tasten noch Uhrzeit: step(state, eingabe1, eingabe2) rechnet genau 1/60 s.
// Der ganze Zustand ist ein einfaches Objekt (JSON-fähig) und das Ergebnis hängt nur von den Eingaben ab.
// Darauf kann später der Online-Modus aufbauen. Deshalb hier: kein Math.random, kein Date, kein sin/cos im Ablauf.
import { MOVES, SHOTS, moveFor, CINE, sceneFor } from '../data/moves.js';

const HP = 1000;

// Eingabe = Tasten-Bits plus Laufrichtung (0 = keine, sonst 1 bis 32) in Weltkoordinaten
export const IN = { PUNCH: 16, KICK: 32, BLOCK: 64, SPECIAL: 128, JUMP: 256, DUCK: 512, KI: 1024 };
const DIR_SHIFT = 11, NDIR = 32;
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

// Fliegen: Sprung gedrückt halten. Die Flugkraft reicht einige Sekunden und lädt am Boden nach.
export const FLY = { max: 420, hold: 13, up: .05, down: .062, speed: .062, top: 4.1 };

// Gegen Endlos-Kombos: ab dem 4. Treffer wird die Trefferstarre kürzer, der 8. Treffer wirft immer um.
const COMBO_MAX = 8, stunFor = (stun, hits) => Math.round(stun * Math.max(.4, 1 - .16 * Math.max(0, hits - 3)));

const G = .0078, JUMP_V = .15, MIN_DIST = .66;
const WALK = .042, BACK = .034, SIDE = .036, RUN = .072, JUMP_MOVE = .05, RUN_DIST = 2.7;
const BUFFER = 9, DASH_WINDOW = 14, DASH_LEN = 16, REFILL_DELAY = 75, KO_TIME = 130;
const BUTTONS = [['special', IN.SPECIAL], ['ki', IN.KI], ['punch', IN.PUNCH], ['kick', IN.KICK]];
const NEUTRAL = new Set(['idle', 'walk', 'run', 'crouch', 'block', 'cblock']);
const HURT = new Set(['hit', 'airhit', 'down', 'ko', 'cineD']);

// stats: verteilte Punkte des Kämpfers (0 bis 10 je Wert)
const newFighter = ({ id, el, weapon = 'box', stats: q = {} }, x, fx) => ({
  id, el, weapon, maxHp: Math.round(HP * (1 + .025 * (q.leben || 0))), mDmg: 1 + .02 * (q.kraft || 0), mSpeed: 1 + .015 * (q.tempo || 0), mEnergy: 1 + .03 * (q.energie || 0), x, y: 0, z: 0, vx: 0, vy: 0, vz: 0, fx, fz: 0, hp: Math.round(HP * (1 + .025 * (q.leben || 0))), energy: 0, level: 0,
  state: 'idle', sf: 0, move: null, connected: false, stun: 0, hitLevel: 'high',
  prev: 0, buf: null, bufT: 0, bufDir: 0, tapDir: 0, tapT: 0, safeT: 0, juggle: 0, jumps: 0, jumpHit: false, held: 0, guard: MAX_GUARD, guardT: 0, power: 0, fly: FLY.max, flying: false, shot: null, armor: 0, wins: 0,
});

// p1/p2: { id: Figur, el: Element }. refill: Leben füllt sich nach einer Pause von selbst auf.
export function createState({ p1, p2, refill = true, items = false, seed = 1 }) {
  const combo = () => ({ hits: 0, dmg: 0, last: 0, t: 0 });
  return { frame: 0, stop: 0, refill, cine: null, shots: [], shotId: 0, items, item: null, itemT: ITEM.first, rng: seed % 2147483646 + 1, f: [newFighter(p1, -1.1, 1), newFighter(p2, 1.1, -1)], combo: [combo(), combo()], events: [] };
}

export const distance = (a, b) => Math.sqrt((a.x - b.x) ** 2 + (a.z - b.z) ** 2);
function set(f, state) { f.state = state; f.sf = 0; }
function face(f, o) { const dx = o.x - f.x, dz = o.z - f.z, d = Math.sqrt(dx * dx + dz * dz); if (d > .05) { f.fx = dx / d; f.fz = dz / d; } }

function startMove(s, i, id) {
  const f = s.f[i];
  face(f, s.f[1 - i]);
  f.move = id; f.connected = false; f.buf = null; f.flying = f.state === 'fly' || (f.flying && f.y > 0);
  if (MOVES[id].energy) { f.level = levelOf(f); f.energy -= f.level * LEVEL_ENERGY; }
  f.armor = MOVES[id].armor || 0;
  set(f, 'attack');
  s.events.push({ type: MOVES[id].fx ? 'special' : 'whoosh', who: i });
}
function chooseMove(f, stance) {
  const id = f.buf && moveFor(f.weapon, stance, f.buf);
  return id && f.energy >= (MOVES[id].energy || 0) ? id : null;
}
// Ki-Bombe oder Pfeil ansetzen. Geht im Stehen, Laufen, Springen und Fliegen.
function startShot(s, i, kind) {
  const f = s.f[i], k = SHOTS[kind]; if (f.energy < k.cost) return false;
  f.energy -= k.cost; f.buf = null; f.flying = f.state === 'fly' || (f.flying && f.y > 0); f.shot = kind; face(f, s.f[1 - i]); set(f, 'shoot'); s.events.push({ type: 'charge', who: i, kind }); return true;
}
const wantShot = (f, dist) => f.buf === 'ki' ? (f.energy >= SHOTS.ki.cost ? 'ki' : null) : f.buf === 'punch' && f.weapon === 'bogen' && dist > 2.1 ? 'arrow' : null;
function fire(s, i) {
  const f = s.f[i], o = s.f[1 - i], k = SHOTS[f.shot], y = f.y + 1.25, x = f.x + f.fx * .5, z = f.z + f.fz * .5, dx = o.x - x, dy = o.y + (o.state === 'crouch' || o.state === 'cblock' ? .6 : 1.05) - y, dz = o.z - z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
  s.shots.push({ id: ++s.shotId, who: i, kind: f.shot, el: f.el, x, y, z, vx: dx / d * k.speed, vy: dy / d * k.speed, vz: dz / d * k.speed, t: 0, boost: (f.power > 0 ? POWER.dmg : 1) * f.mDmg });
  s.events.push({ type: 'fire', who: i, kind: f.shot, x, y, z });
}
function shotStep(s) {
  for (const p of s.shots) {
    const k = SHOTS[p.kind], o = s.f[1 - p.who]; p.t++;
    const low = ['crouch', 'cblock'].includes(o.state) ? .6 : 1.05, dx = o.x - p.x, dy = o.y + low - p.y, dz = o.z - p.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    if (p.t < 45 && dx * p.vx + dz * p.vz > 0) { // leicht nachlenken, seitliches Ausweichen klappt trotzdem
      p.vx += (dx / d * k.speed - p.vx) * k.home; p.vy += (dy / d * k.speed - p.vy) * k.home; p.vz += (dz / d * k.speed - p.vz) * k.home;
    }
    p.x += p.vx; p.y += p.vy; p.z += p.vz;
    const gone = type => { p.dead = true; s.events.push({ type, who: p.who, kind: p.kind, el: p.el, x: p.x, y: p.y, z: p.z }); };
    if (p.t > k.life || Math.abs(p.x) > FIELD.x + .8 || Math.abs(p.z) > FIELD.z + .8 || p.y < .08) { gone('fizzle'); continue; }
    if (['down', 'getup', 'ko'].includes(o.state) || o.hp <= 0) continue;
    const flat = Math.sqrt(dx * dx + dz * dz), [lo, hi] = hurtBox(o); if (flat > k.r || p.y < lo - .12 || p.y > hi + .12) continue;
    p.dead = true; shotHit(s, p, k);
  }
  for (const a of s.shots) for (const b of s.shots) if (!a.dead && !b.dead && a.who === 0 && b.who === 1 && Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.z - b.z) < .55) { a.dead = b.dead = true; s.events.push({ type: 'clash', who: 0, el: a.el, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 }); }
  s.shots = s.shots.filter(p => !p.dead);
}
function shotHit(s, p, k) {
  const a = s.f[p.who], d = s.f[1 - p.who], sp = Math.sqrt(p.vx * p.vx + p.vz * p.vz) || 1, ux = p.vx / sp, uz = p.vz / sp, at = { who: p.who, x: p.x, y: p.y, z: p.z, move: p.kind, kind: p.kind, el: p.el, power: 5, limb: 'handR' };
  if (inBlock(d) && -ux * d.fx - uz * d.fz >= 0) {
    d.guard = Math.max(0, d.guard - k.guard * (d.power > 0 ? POWER.guard : 1)); d.guardT = 0; const broken = d.guard <= 0; if (broken) s.stop = 14;
    d.stun = k.bstun; d.vx = ux * k.push; d.vz = uz * k.push; set(d, broken ? 'broken' : 'bstun'); s.events.push({ type: broken ? 'break' : 'block', ...at }); return;
  }
  const c = s.combo[p.who]; if (!HURT.has(d.state)) { c.hits = 0; c.dmg = 0; }
  const dmg = Math.round(k.dmg * p.boost * Math.max(.4, 1 - .1 * c.hits)); c.hits++; c.dmg += dmg; c.last = dmg; c.t = 0;
  d.hp = Math.max(0, d.hp - dmg); d.safeT = 0; d.move = null; d.buf = null; d.flying = false; s.stop = 2; d.fx = -ux; d.fz = -uz; d.hitLevel = 'high'; if (p.kind === 'arrow') a.energy = Math.min(MAX_ENERGY, a.energy + 6);
  const ko = d.hp <= 0, air = d.y > 0 || d.state === 'airhit'; if (ko) koScore(s, 1 - p.who);
  if (air || ko || c.hits >= COMBO_MAX) { d.juggle = air ? d.juggle + 1 : 1; d.vy = ko ? .088 : Math.max(.03, .07 - .012 * d.juggle); d.vx = ux * .03; d.vz = uz * .03; d.y = Math.max(d.y, .001); set(d, 'airhit'); } else { d.stun = stunFor(k.stun, c.hits); d.vx = ux * k.push; d.vz = uz * k.push; set(d, 'hit'); }
  s.events.push({ type: 'hit', ...at, dmg, combo: c.hits, ko });
}

function readInput(f, input) {
  const pressed = input & ~f.prev, tap = !(f.prev >> DIR_SHIFT) && input >> DIR_SHIFT;
  f.prev = input; f.held = input & IN.JUMP ? f.held + 1 : 0; f.jumpHit = !!(pressed & IN.JUMP) || (f.jumpHit && f.state !== 'jump');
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
  const f = s.f[i], aura = s.f[i].power > 0, fast = (aura ? POWER.speed : 1) * s.f[i].mSpeed, o = s.f[1 - i], dir = dirOf(input), dist = distance(f, o);

  if (NEUTRAL.has(f.state)) {
    const duck = input & IN.DUCK;
    const shot = wantShot(f, dist); if (shot && startShot(s, i, shot)) return;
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
      f.vy = JUMP_V * (aura ? POWER.jump : 1); f.y = .001; f.jumps = 1; f.jumpHit = false; f.vx = dir ? dir[0] * JUMP_MOVE : 0; f.vz = dir ? dir[1] * JUMP_MOVE : 0;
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
    const shot = wantShot(f, dist); if (shot && f.sf > 3 && startShot(s, i, shot)) return;
    const id = f.sf > 3 && chooseMove(f, 'stand');
    if (id) return startMove(s, i, id);
    if (f.sf >= DASH_LEN) set(f, 'idle');
  } else if (f.state === 'shoot') {
    const k = SHOTS[f.shot]; if (f.y <= 0 || f.flying) { f.vx *= .8; f.vz *= .8; if (f.flying) f.vy = 0; } face(f, o);
    if (f.sf === k.at) fire(s, i);
    const next = f.sf >= k.next && wantShot(f, dist); if (next && startShot(s, i, next)) return;
    if (f.sf >= k.end) set(f, f.y > 0 ? (f.flying ? 'fly' : 'jump') : 'idle');
  } else if (f.state === 'fly') {
    const shot = wantShot(f, dist); if (shot && startShot(s, i, shot)) return;
    const id = chooseMove(f, 'air'); if (id) return startMove(s, i, id);
    const v = FLY.speed * fast; f.vx += ((dir ? dir[0] * v : 0) - f.vx) * .16; f.vz += ((dir ? dir[1] * v : 0) - f.vz) * .16;
    const up = input & IN.JUMP ? FLY.up : input & IN.DUCK ? -FLY.down : 0; f.vy += (up - f.vy) * .18; if (f.y > FLY.top && f.vy > 0) f.vy = 0;
    if (dist > .5) face(f, o);
    if (--f.fly <= 0) { f.jumps = 2; f.flying = false; set(f, 'jump'); s.events.push({ type: 'flyend', who: i }); }
  } else if (f.state === 'jump' && f.y > 0) {
    const shot = wantShot(f, dist); if (shot && startShot(s, i, shot)) return;
    if (f.held >= FLY.hold && f.fly > 30) { f.vy = Math.max(f.vy, .02); f.flying = true; s.events.push({ type: 'fly', who: i }); return set(f, 'fly'); }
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
    if (m.air && f.flying) { const v = f.sf < m.start ? .07 : .02; f.vx = f.fx * v; f.vz = f.fz * v; f.vy = f.sf < m.start && Math.abs(o.y - f.y) < 1.6 ? (o.y - f.y) * .08 : f.vy * .8; }
    if (f.sf >= end) { f.move = null; set(f, m.air && f.y > 0 ? (f.flying ? 'fly' : 'jump') : 'idle'); }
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
      f.hp = f.maxHp; if (!s.refill) o.hp = o.maxHp;
      set(f, 'getup'); s.events.push({ type: 'revive', who: i });
    }
  }
}

function move(s, i) {
  const f = s.f[i];
  f.x += f.vx; f.z += f.vz;
  const hover = f.flying && ['fly', 'attack', 'shoot'].includes(f.state);
  if (f.y > 0 || f.vy > 0) {
    if (!hover) f.vy -= G; f.y += f.vy;
    if (f.y <= 0) {
      f.y = 0; f.vy = 0; f.flying = false;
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
  const keep = { move: d.move, sf: d.sf, connected: d.connected }; if (d.state !== 'attack') d.armor = 0;
  const c = s.combo[i];
  if (!HURT.has(d.state)) { c.hits = 0; c.dmg = 0; }
  // Lange Kombos: jeder weitere Treffer macht etwas weniger Schaden.
  const boost = (a.power > 0 ? POWER.dmg : 1) * a.mDmg, dmg = Math.round(m.dmg * boost * Math.max(.4, 1 - .1 * c.hits));
  c.hits++; c.dmg += dmg; c.last = dmg; c.t = 0;
  d.hp = Math.max(0, d.hp - dmg); d.safeT = 0; d.move = null; d.buf = null; d.flying = false;
  // Energie gibt es nur für Treffer, und je länger die Kombo, desto mehr.
  if (!m.energy) a.energy = Math.min(MAX_ENERGY, a.energy + (6 + 4 * Math.min(c.hits, 5)) * (a.power > 0 ? POWER.energy : 1) * a.mEnergy);
  d.energy = Math.min(MAX_ENERGY, d.energy + 3);
  d.fx = -a.fx; d.fz = -a.fz; d.hitLevel = m.y[1] < 1.4 ? 'low' : 'high';
  s.stop = m.stop;
  if (m.cine) {
    // Koordinaten der Szene: "vor" = Richtung des Angriffs, "seitlich" = quer dazu
    s.cine = { id: a.el, level: a.level, who: i, t: 0, ox: d.x, oz: d.z, fx: a.fx, fz: a.fz, sa: -ahead, ss: -(dx * -a.fz + dz * a.fx), ay: a.y, dy: d.y, scale: boost * Math.max(.5, 1 - .1 * (c.hits - 1)) };
    s.shots = []; a.flying = false;
    a.move = null; a.vx = a.vy = a.vz = d.vx = d.vy = d.vz = 0; set(a, 'cineA'); set(d, 'cineD');
    s.events.push({ type: 'hit', ...at, dmg, combo: c.hits, ko: false }, { type: 'cine', who: i, id: a.el, level: a.level });
    return;
  }
  const ko = d.hp <= 0, air = d.y > 0 || d.state === 'airhit';
  if (ko) koScore(s, 1 - i);
  // Schwere Waffe: leichte Treffer unterbrechen einen Hammerschlag nicht, machen aber Schaden.
  if (!ko && !air && d.armor > 0 && !m.launch && !m.knock && m.stop < 10) { d.armor--; d.state = 'attack'; d.move = keep.move; d.sf = keep.sf; d.connected = keep.connected; s.stop = 3; s.events.push({ type: 'hit', ...at, dmg, combo: c.hits, ko, armor: true }); return; }
  if (m.launch || m.knock || air || ko || c.hits >= COMBO_MAX) {
    if (!air) d.juggle = 0;
    d.juggle++;
    d.vy = m.launch ? Math.max(.09, m.launch - .02 * (d.juggle - 1)) : air && !m.knock ? Math.max(.045, .1 - .012 * d.juggle) : a.move === 'sweep' ? .06 : .088;
    push(air && !m.knock ? .022 : m.push * .6);
    d.y = Math.max(d.y, .001);
    set(d, 'airhit');
  } else {
    d.stun = stunFor(m.stun, c.hits); push(m.push);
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
  itemStep(s); shotStep(s);
  attack(s, 0); if (!s.cine) attack(s, 1);
  for (let i = 0; i < 2; i++) {
    const f = s.f[i];
    if (f.bufT > 0 && --f.bufT === 0) f.buf = null;
    if (f.y <= 0) f.fly = Math.min(FLY.max, f.fly + 2.5);
    if (f.tapT > 0) f.tapT--;
    if (f.state !== 'broken' && ++f.guardT > GUARD_WAIT) f.guard = Math.min(MAX_GUARD, f.guard + GUARD_REFILL);
    if (HURT.has(s.f[1 - i].state)) s.combo[i].t = 0; else s.combo[i].t++;
    if (s.refill) {
      if (HURT.has(f.state) || f.hp <= 0) f.safeT = 0;
      else if (++f.safeT > REFILL_DELAY) f.hp = Math.min(f.maxHp, f.hp + 12);
    }
  }
  return s;
}
