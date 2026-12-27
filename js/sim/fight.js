// Kampflogik. Kennt weder Grafik noch Tasten noch Uhrzeit: step(state, eingabe1, eingabe2) rechnet genau 1/60 s.
// Der ganze Zustand ist ein einfaches Objekt (JSON-fähig) und das Ergebnis hängt nur von den Eingaben ab.
// Darauf kann später der Online-Modus aufbauen. Deshalb hier: kein Math.random, kein Date, kein sin/cos.
import { MOVES, MOVE_FOR } from '../data/moves.js';
import { FIGHTERS } from '../data/fighters.js';

export const IN = { LEFT: 1, RIGHT: 2, UP: 4, DOWN: 8, PUNCH: 16, KICK: 32, BLOCK: 64, SPECIAL: 128 };
export const STAGE = 6.2;
export const MAX_ENERGY = 100;

const G = .0078, JUMP_V = .15, MIN_DIST = .66, HALF_BODY = .06;
const BUFFER = 9, DASH_WINDOW = 13, DASH_LEN = 16;
const REFILL_DELAY = 75, KO_TIME = 130;
const BUTTONS = [['special', IN.SPECIAL], ['punch', IN.PUNCH], ['kick', IN.KICK]];
const NEUTRAL = new Set(['idle', 'walkF', 'walkB', 'crouch', 'block', 'cblock']);
const HURT = new Set(['hit', 'airhit', 'down', 'ko']);

const newFighter = (id, x, facing) => ({
  id, x, y: 0, vx: 0, vy: 0, facing, hp: FIGHTERS[id].hp, energy: MAX_ENERGY,
  state: 'idle', sf: 0, move: null, connected: false, stun: 0, hitLevel: 'high',
  prev: 0, buf: null, bufT: 0, tapDir: 0, tapT: 0, safeT: 0, juggle: 0,
});

export function createState({ p1, p2, training = false }) {
  return {
    frame: 0, stop: 0, training,
    f: [newFighter(p1, -1.1, 1), newFighter(p2, 1.1, -1)],
    combo: [{ hits: 0, dmg: 0, last: 0, t: 0 }, { hits: 0, dmg: 0, last: 0, t: 0 }],
    events: [],
  };
}

function set(f, state) { f.state = state; f.sf = 0; }
function startMove(s, i, id) {
  const f = s.f[i];
  f.move = id; f.connected = false; f.buf = null;
  if (MOVES[id].energy) f.energy -= MOVES[id].energy;
  set(f, 'attack');
  s.events.push({ type: MOVES[id].fx ? 'special' : 'whoosh', who: i });
}

function chooseMove(f, stance) {
  const id = f.buf && MOVE_FOR[stance][f.buf];
  return id && f.energy >= (MOVES[id].energy || 0) ? id : null;
}

function readInput(f, input) {
  const pressed = input & ~f.prev;
  f.prev = input;
  for (const [name, bit] of BUTTONS) if (pressed & bit) { f.buf = name; f.bufT = BUFFER; break; }
  return pressed;
}

function control(s, i, input, pressed) {
  const f = s.f[i], o = s.f[1 - i], c = FIGHTERS[f.id];
  const grounded = f.y <= 0;

  if (NEUTRAL.has(f.state)) {
    if (Math.abs(o.x - f.x) > .05) f.facing = o.x > f.x ? 1 : -1;
    const fwd = f.facing > 0 ? IN.RIGHT : IN.LEFT, back = f.facing > 0 ? IN.LEFT : IN.RIGHT;
    const down = input & IN.DOWN;
    const id = chooseMove(f, down ? 'crouch' : 'stand');
    if (id) return startMove(s, i, id);

    const dir = pressed & fwd ? 1 : pressed & back ? -1 : 0;
    if (dir) {
      if (f.tapDir === dir && f.tapT > 0 && !down) {
        f.tapT = 0; f.vx = dir * f.facing * .115;
        s.events.push({ type: 'dash', who: i });
        return set(f, dir > 0 ? 'dashF' : 'dashB');
      }
      f.tapDir = dir; f.tapT = DASH_WINDOW;
    }
    if (input & IN.UP && !down && !(input & IN.BLOCK)) {
      f.vy = JUMP_V;
      f.vx = input & IN.RIGHT ? c.jumpX : input & IN.LEFT ? -c.jumpX : 0;
      f.y = .001;
      s.events.push({ type: 'jump', who: i });
      return set(f, 'jump');
    }
    let next = 'idle';
    f.vx = 0;
    if (input & IN.BLOCK) next = down ? 'cblock' : 'block';
    else if (down) next = 'crouch';
    else if (input & fwd) { next = 'walkF'; f.vx = c.walkF * f.facing; }
    else if (input & back) { next = 'walkB'; f.vx = -c.walkB * f.facing; }
    if (next !== f.state) set(f, next);
  } else if (f.state === 'dashF' || f.state === 'dashB') {
    f.vx *= .92;
    const id = f.sf > 3 && chooseMove(f, 'stand');
    if (id) return startMove(s, i, id);
    if (f.sf >= DASH_LEN) set(f, 'idle');
  } else if (f.state === 'jump' && !grounded) {
    const id = chooseMove(f, 'air');
    if (id) startMove(s, i, id);
  } else if (f.state === 'attack') {
    const m = MOVES[f.move], end = m.start + m.active + m.rec;
    if (!m.air) f.vx = f.sf < m.start ? m.lunge * f.facing : f.vx * .7;
    if (f.buf && f.sf >= m.start + 2) {
      const next = m.chain && m.chain[f.buf];
      if (next) return startMove(s, i, next);
      // Ein Treffer lässt sich direkt in den Spezialangriff fortsetzen.
      if (f.connected && f.buf === 'special' && !m.energy && !m.air && f.energy >= MOVES.special.energy) return startMove(s, i, 'special');
    }
    if (f.sf >= end) { f.move = null; set(f, m.air && !grounded ? 'jump' : 'idle'); }
  } else if (f.state === 'hit' || f.state === 'bstun') {
    f.vx *= .86;
    if (f.sf >= f.stun) set(f, 'idle');
  } else if (f.state === 'down') {
    f.vx *= .8;
    if (f.sf >= 32) set(f, 'getup');
  } else if (f.state === 'getup') {
    f.vx = 0;
    if (f.sf >= 26) set(f, 'idle');
  } else if (f.state === 'ko') {
    f.vx *= .8;
    if (s.training && f.sf >= KO_TIME) { f.hp = FIGHTERS[f.id].hp; set(f, 'getup'); s.events.push({ type: 'revive', who: i }); }
  }
}

function move(s, i) {
  const f = s.f[i];
  f.x += f.vx;
  if (f.y > 0 || f.vy > 0) {
    f.vy -= G; f.y += f.vy;
    if (f.y <= 0) {
      f.y = 0; f.vy = 0;
      s.events.push({ type: 'land', who: i, hard: f.state === 'airhit' });
      if (f.state === 'airhit') { set(f, f.hp <= 0 ? 'ko' : 'down'); if (f.hp <= 0) s.events.push({ type: 'kodown', who: i }); }
      else { f.move = null; f.vx = 0; set(f, 'idle'); }
    }
  }
}

const inBlock = f => f.state === 'block' || f.state === 'cblock' || f.state === 'bstun';

function hurtBox(f) {
  if (f.state === 'crouch' || f.state === 'cblock' || (f.state === 'attack' && MOVES[f.move].crouch)) return [f.y, f.y + 1.12];
  if (f.state === 'airhit') return [f.y - .15, f.y + 1.35];
  return [f.y, f.y + 1.8];
}

function attack(s, i) {
  const a = s.f[i], d = s.f[1 - i];
  if (a.state !== 'attack' || a.connected) return;
  const m = MOVES[a.move];
  if (a.sf < m.start || a.sf >= m.start + m.active) return;
  if (['down', 'getup', 'ko'].includes(d.state) || d.hp <= 0) return;
  const dist = (d.x - a.x) * a.facing;
  if (dist < -.2 || dist > m.reach + HALF_BODY) return;
  const [lo, hi] = hurtBox(d);
  if (a.y + m.y[1] < lo || a.y + m.y[0] > hi) return;

  a.connected = true;
  const facingIt = (a.x - d.x) * d.facing >= 0;
  const crouching = d.state === 'cblock' || (d.state === 'bstun' && d.prev & IN.DOWN);
  const blocked = inBlock(d) && d.y <= 0 && facingIt && !(m.level === 'low' && !crouching);
  const hy = Math.max(.15, Math.min(hi - .12, a.y + (m.y[0] + m.y[1]) / 2));
  const at = { who: i, x: d.x - a.facing * .16, y: hy, move: a.move, power: m.stop, limb: m.limb };

  if (blocked) {
    s.stop = 4; d.stun = m.bstun; d.vx = a.facing * m.push * 1.2; a.vx -= a.facing * .03;
    set(d, 'bstun');
    a.energy = Math.min(MAX_ENERGY, a.energy + 3);
    s.events.push({ type: 'block', ...at });
    return;
  }

  const c = s.combo[i];
  if (!HURT.has(d.state)) { c.hits = 0; c.dmg = 0; }
  // Lange Kombos: jeder weitere Treffer macht etwas weniger Schaden.
  const dmg = Math.round(m.dmg * Math.max(.4, 1 - .1 * c.hits));
  c.hits++; c.dmg += dmg; c.last = dmg; c.t = 0;
  d.hp = Math.max(0, d.hp - dmg); d.safeT = 0; d.move = null; d.buf = null;
  a.energy = Math.min(MAX_ENERGY, a.energy + 8);
  d.facing = -a.facing; d.hitLevel = m.y[1] < 1.4 ? 'low' : 'high';
  s.stop = m.stop;
  const ko = d.hp <= 0, air = d.y > 0 || d.state === 'airhit';
  if (m.launch || m.knock || air || ko) {
    if (!air) d.juggle = 0;
    d.juggle++;
    d.vy = m.launch ? Math.max(.09, m.launch - .02 * (d.juggle - 1)) : air && !m.knock ? Math.max(.045, .1 - .012 * d.juggle) : a.move === 'sweep' ? .06 : .088;
    d.vx = a.facing * (air && !m.knock ? .022 : m.push * .6);
    d.y = Math.max(d.y, .001);
    set(d, 'airhit');
  } else {
    d.stun = m.stun; d.vx = a.facing * m.push;
    set(d, 'hit');
  }
  s.events.push({ type: 'hit', ...at, dmg, combo: c.hits, ko });
}

function separate(s) {
  const [a, b] = s.f;
  const lying = f => f.state === 'down' || f.state === 'ko';
  if (Math.abs(a.y - b.y) < 1.1 && !lying(a) && !lying(b)) {
    const d = b.x - a.x, gap = MIN_DIST - Math.abs(d);
    if (gap > 0) { const dir = d === 0 ? a.facing : d > 0 ? 1 : -1; a.x -= dir * gap / 2; b.x += dir * gap / 2; }
  }
  for (let i = 0; i < 2; i++) {
    const f = s.f[i], o = s.f[1 - i], over = Math.abs(f.x) - STAGE;
    if (over > 0) {
      const side = f.x > 0 ? 1 : -1;
      f.x = side * STAGE;
      // An der Wand schiebt der Rückstoß den Angreifer weg.
      if (!lying(f) && Math.abs(o.x - f.x) < MIN_DIST && Math.abs(a.y - b.y) < 1.1) o.x = f.x - side * MIN_DIST;
    }
  }
}

export function step(s, in1, in2) {
  s.events = [];
  const inputs = [in1, in2];
  const pressed = s.f.map((f, i) => readInput(f, inputs[i]));
  if (s.stop > 0) { s.stop--; return s; }
  s.frame++;
  for (let i = 0; i < 2; i++) { s.f[i].sf++; control(s, i, inputs[i], pressed[i]); }
  for (let i = 0; i < 2; i++) move(s, i);
  separate(s);
  attack(s, 0); attack(s, 1);
  for (let i = 0; i < 2; i++) {
    const f = s.f[i];
    if (f.bufT > 0 && --f.bufT === 0) f.buf = null;
    if (f.tapT > 0) f.tapT--;
    if (HURT.has(s.f[1 - i].state)) s.combo[i].t = 0; else s.combo[i].t++;
    if (s.training) {
      if (HURT.has(f.state) || f.hp <= 0) f.safeT = 0;
      else if (++f.safeT > REFILL_DELAY) f.hp = Math.min(FIGHTERS[f.id].hp, f.hp + 12);
      if (f.state !== 'attack') f.energy = Math.min(MAX_ENERGY, f.energy + .4);
    }
  }
  return s;
}
