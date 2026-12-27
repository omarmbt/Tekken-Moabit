// Kampflogik. Kennt weder Grafik noch Tasten noch Uhrzeit: step(state, eingabe1, eingabe2) rechnet genau 1/60 s.
// Der ganze Zustand ist ein einfaches Objekt (JSON-fähig) und das Ergebnis hängt nur von den Eingaben ab.
// Darauf kann später der Online-Modus aufbauen. Deshalb hier: kein Math.random, kein Date, kein sin/cos.
import { MOVES, MOVE_FOR, CINES } from '../data/moves.js';
import { FIGHTERS } from '../data/fighters.js';

export const IN = { LEFT: 1, RIGHT: 2, UP: 4, DOWN: 8, PUNCH: 16, KICK: 32, BLOCK: 64, SPECIAL: 128 };
export const STAGE = 6.2;
export const MAX_ENERGY = 100;

const G = .0078, JUMP_V = .15, MIN_DIST = .66, HALF_BODY = .06;
const BUFFER = 9, DASH_WINDOW = 13, DASH_LEN = 16;
const REFILL_DELAY = 75, KO_TIME = 130;
const BUTTONS = [['special', IN.SPECIAL], ['punch', IN.PUNCH], ['kick', IN.KICK]];
const NEUTRAL = new Set(['idle', 'walkF', 'walkB', 'crouch', 'block', 'cblock']);
const HURT = new Set(['hit', 'airhit', 'down', 'ko', 'cineD']);

const newFighter = (id, x, facing) => ({
  id, x, y: 0, vx: 0, vy: 0, facing, hp: FIGHTERS[id].hp, energy: 0,
  state: 'idle', sf: 0, move: null, connected: false, stun: 0, hitLevel: 'high',
  prev: 0, buf: null, bufT: 0, tapDir: 0, tapT: 0, safeT: 0, juggle: 0,
});

export function createState({ p1, p2, training = false }) {
  return {
    frame: 0, stop: 0, training, cine: null,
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
  // Energie gibt es nur für Treffer, und je länger die Kombo, desto mehr.
  if (!m.energy) a.energy = Math.min(MAX_ENERGY, a.energy + 6 + 4 * Math.min(c.hits, 5));
  d.energy = Math.min(MAX_ENERGY, d.energy + 3);
  d.facing = -a.facing; d.hitLevel = m.y[1] < 1.4 ? 'low' : 'high';
  s.stop = m.stop;
  if (m.cine) {
    s.cine = { id: m.cine, who: i, t: 0, ax: a.x, dx: d.x, ay: a.y, dy: d.y, dir: a.facing, scale: Math.max(.5, 1 - .1 * (c.hits - 1)) };
    a.move = null; a.vx = a.vy = d.vx = d.vy = 0; set(a, 'cineA'); set(d, 'cineD');
    s.events.push({ type: 'hit', ...at, dmg, combo: c.hits, ko: false }, { type: 'cine', who: i, id: m.cine });
    return;
  }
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

// Szene nach einem getroffenen Spezialangriff: beide folgen einem festen Ablauf, Eingaben zählen nicht.
const part = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const easeOut = u => 1 - (1 - u) * (1 - u);
function cineStep(s) {
  const c = s.cine, k = CINES[c.id], a = s.f[c.who], d = s.f[1 - c.who], t = ++c.t;
  a.sf = d.sf = t; a.buf = d.buf = null; d.safeT = 0; s.combo[c.who].t = 0;
  const wall = STAGE - .1, up = easeOut(part(t, 10, 52)), fall = part(t, 101, k.slam[0]);
  d.x = Math.max(-wall, Math.min(wall, c.dx + c.dir * (.5 * up + .7 * fall)));
  d.y = t >= k.slam[0] ? 0 : c.dy * (1 - up) + 3.2 * up * (1 - fall * fall);
  const rise = easeOut(part(t, 38, 58)), drop = part(t, 108, 130);
  const goal = Math.max(-wall, Math.min(wall, c.dx + c.dir * .5)) - c.dir * .82;
  a.x = c.ax + (goal - c.ax) * part(t, 20, 58);
  a.y = 3.05 * rise * (1 - drop * drop) + c.ay * (1 - part(t, 0, 12));
  const hurt = (dmg, power, ko, slam) => {
    const n = Math.round(dmg * c.scale), m = s.combo[c.who];
    m.hits++; m.dmg += n; m.last = n; d.hp = Math.max(0, d.hp - n); s.stop = slam ? 10 : 4;
    s.events.push({ type: 'hit', who: c.who, x: d.x - c.dir * .16, y: d.y + (slam ? .2 : 1), move: 'special', power, dmg: n, combo: m.hits, ko: ko && d.hp <= 0, quiet: true, limb: 'handR' });
  };
  for (const [at, dmg] of k.hits) if (t === at) hurt(dmg, 7);
  if (t === k.slam[0]) { hurt(k.slam[1], 16, true, true); s.events.push({ type: 'slam', who: c.who, x: d.x }); if (d.hp <= 0) s.events.push({ type: 'kodown', who: 1 - c.who }); }
  if (t === 130) s.events.push({ type: 'land', who: c.who, hard: false });
  if (t >= k.end) { s.cine = null; a.y = d.y = 0; set(a, 'idle'); set(d, d.hp <= 0 ? 'ko' : 'down'); }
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
  if (s.cine) { cineStep(s); return s; }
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
    }
  }
  return s;
}
