// Kiez-Rumble: alle in einem Ring, jeder gegen jeden, der Letzte gewinnt die Runde. Reine Regeln, ohne Grafik, genauso berechenbar wie fight.js.
// Plätze 0 bis n-1 sind Menschen, dahinter Computer. Sind mehr dabei als in den Ring passen, rückt für jeden ausgeschiedenen Computer der nächste nach.
// s.r: n = Menschen, ring = Plätze, total = Teilnehmer je Runde, left = warten noch draußen, zone = Radius des Rings, t = Schritte in der Runde,
//      board = Punkteliste (je Person eine Zeile), who[platz] = Zeile in board, next = Reihenfolge der Computer
import { createState, newFighter, set, side, FIELD, LOCK } from './fight.js';
import { ELEMENTS } from '../data/elements.js';

export const RING = { total: [4, 6, 8, 12, 20], ring: [4, 6, 8], level: ['weak', 'medium', 'strong', 'boss', 'mix'], rounds: [1, 3, 5], tempo: [0, 1, 2], hp: [50, 100, 150] };
// calm = Schritte, bis der Ring enger wird (je Tempo), shrink = so lange dauert es, final = danach brennt es überall. burn = Verlust je Halbsekunde in Anteilen, heal = Belohnung für einen K.o.
export const RUMBLE = { calm: [900, 1800, 3000], shrink: 2700, final: 1200, wait: 7200, wide: 11.4, small: 2.8, burn: .025, heal: .15, intro: 120, out: 80, over: 200, win: 3, ko: 1 };
const pick = (L, v, d) => L.includes(v) ? v : d;
export const cleanRumble = o => { const total = pick(RING.total, o?.total, 6); return { total, ring: Math.min(total, pick(RING.ring, o?.ring, 6)), level: pick(RING.level, o?.level, 'medium'), rounds: pick(RING.rounds, o?.rounds, 3), tempo: pick(RING.tempo, o?.tempo, 1), hp: pick(RING.hp, o?.hp, 100), arms: pick([0, 1, 2], o?.arms, 1), items: o?.items !== false }; };
// Wer als Computer mitmacht. Bande zuerst gemischt, jeder mit eigener Waffe, falls die Regeln das erlauben
const CAST = [['bobo', 'hammer'], ['nala', 'bogen'], ['mauer', 'hammer'], ['locke', 'stab'], ['kappe', 'schwert'], ['schal', 'stab'], ['riko', 'schwert'], ['amal', 'stab'], ['baron', 'box'], ['endboss', 'hammer'], ['rito', 'box']];
export const EXTRA = 2; // so viele Figuren stehen fertig auf der Bank, damit beim Nachrücken nichts stockt
const seatsFor = (n, q) => Math.max(q.ring, Math.min(8, n));
export const rumbleSeats = (n, o) => { const q = cleanRumble(o); return seatsFor(n, q); };
const r6 = v => Math.round(v * 1e6) / 1e6, around = (k, n) => { const a = k / n * 2 * Math.PI; return [r6(Math.cos(a)), r6(Math.sin(a))]; }; // gerundet: überall gleiche Zahlen
const random = s => { s.rng = s.rng * 48271 % 2147483647; return s.rng / 2147483647; };

// team: Menschen [{ id, el, weapon, stats }], skip: Figuren, die schon ein Mensch spielt, buff: Werte je Computerfigur (Rito, wenn er gewachsen ist)
export function createRumble({ team, seed = 1, skip = [], buff = {}, ...o }) {
  const q = cleanRumble(o), n = Math.min(8, team.length), ring = seatsFor(n, q), total = Math.max(q.total, ring), bots = ring - n, s = createState({ p1: { id: 'riko', el: 'fire' }, p2: { id: 'riko', el: 'fire' }, refill: false, items: q.items, rules: { arms: q.arms }, seed });
  const L = CAST.filter(([id]) => !skip.includes(id)), cast = []; while (cast.length < Math.min(L.length + cast.length, bots + (total > ring ? EXTRA : 0))) cast.push(L.splice(Math.floor(random(s) * L.length), 1)[0]);
  const E = Object.keys(ELEMENTS), shift = Math.floor(random(s) * E.length), lv = k => q.level === 'mix' ? RING.level[k % 4] : q.level, dress = (p, w) => ({ ...p, weapon: q.arms === 2 ? w : 'faust', bulk: q.hp / 100 });
  s.r = { n, ring, total, left: 0, rounds: q.rounds, tempo: q.tempo, zone: RUMBLE.wide, t: 0, who: [], next: [], last: -1, board: [...team.slice(0, n).map(p => ({ ...dress(p, p.weapon), man: true })), ...cast.map(([id, w], k) => ({ ...dress({ id, el: E[(shift + k * 3) % E.length], stats: buff[id] }, w), man: false, lv: lv(k) }))].map(b => ({ ...b, pts: 0, ko: 0, wins: 0, place: 0, took: 0 })) };
  s.f = Array.from({ length: ring }, () => ({})); s.st = s.f.map(() => ({ ...s.st[0] })); s.combo = s.f.map(() => ({ hits: 0, dmg: 0, last: 0, t: 0 })); enter(s); return s;
}
function put(s, i, b, at) { const p = s.r.board[b], f = newFighter(p, 1, 2, at), d = Math.sqrt(at[0] * at[0] + at[1] * at[1]) || 1; if (!p.man && s.r.who[i] !== undefined) { s.r.board[s.r.who[i]].took += s.st[i].took; s.st[i].took = 0; } s.r.who[i] = b; f.fx = r6(-at[0] / d); f.fz = r6(-at[1] / d); f.tg = (i + 1) % s.f.length; s.f[i] = Object.assign(f, { cpu: !p.man, out: false, gone: false, hold: 0 }); }
function enter(s) { // neue Runde: alle im Kreis, jede Runde an einer anderen Stelle
  const r = s.r, m = s.f.length; r.t = 0; r.zone = RUMBLE.wide; r.left = r.total - m; r.last = -1; r.next = r.board.map((_, b) => b).slice(r.n); s.phase = 'intro'; s.pt = 0; s.stop = 0; s.shots = []; s.item = s.arm = null; s.itemT = 420; s.armT = 260; s.cines = []; s.duels = []; s.konter = [];
  for (const b of r.board) b.place = 0; const turn = Math.floor(random(s) * m);
  for (let i = 0; i < m; i++) { const [x, z] = around((i * (m % 3 ? 3 : 5) + turn) % m, m); put(s, i, i < r.n ? i : r.next.shift(), [r6(x * 5.4), r6(z * 4)]); }
}
export const alive = s => s.f.filter(f => f.hp > 0).length;
export const remaining = s => alive(s) + s.r.left; // so viele sind noch dabei
// Schritte, bis der Ring enger wird (0 = er wird schon enger)
export const zoneWait = s => { const r = s.r; return r.left && r.t < RUMBLE.wait ? -1 : Math.max(0, r.calm0 === undefined ? RUMBLE.calm[r.tempo] : r.calm0 + RUMBLE.calm[r.tempo] - r.t); };
export const outside = (s, f) => f.x * f.x + f.z * f.z > s.r.zone * s.r.zone;
// Endstand: Punkte, dann Rundensiege, dann K.o.
export const ranking = s => s.r.board.map((b, i) => ({ ...b, i })).sort((a, b) => b.pts - a.pts || b.wins - a.wins || b.ko - a.ko || a.i - b.i);

function finish(s, i) { // Runde vorbei. i = Platz des Siegers oder -1
  s.phase = 'over'; s.pt = 0; s.winner = i; s.shots = []; if (i >= 0) { const b = s.r.board[s.r.who[i]]; b.pts += RUMBLE.win; b.wins++; b.place = 1; } s.events.push({ type: 'rwin', who: i, last: s.round >= s.r.rounds });
}
function zoneStep(s) {
  const r = s.r; if (r.left && r.t < RUMBLE.wait) { r.calm0 = r.t; return; } if (r.t === 1) r.calm0 = 0; const u = r.t - (r.calm0 || 0) - RUMBLE.calm[r.tempo]; if (u < 0) return;
  if (u === 0) s.events.push({ type: 'zone' }); r.zone = u >= RUMBLE.shrink ? RUMBLE.small : r6(RUMBLE.wide + (RUMBLE.small - RUMBLE.wide) * u / RUMBLE.shrink); const all = u >= RUMBLE.shrink + RUMBLE.final; if (u === RUMBLE.shrink + RUMBLE.final) s.events.push({ type: 'zone', final: true });
  if (r.t % 30 === 0) s.f.forEach((f, i) => { // draußen brennt es, nie der letzte Treffer gegen jemanden, der gerade in einer Szene steckt
    if (f.hp <= 0 || !all && !outside(s, f) || ['cineA', 'cineD', 'kontA', 'kontD', 'duel', 'held'].includes(f.state)) return; f.hp = Math.max(0, f.hp - Math.round(f.maxHp * RUMBLE.burn)); s.events.push({ type: 'burn', who: i }); if (f.hp <= 0) { f.move = null; f.buf = null; f.flying = false; f.y = Math.max(f.y, .001); f.vy = .06; set(f, 'airhit'); }
  });
}
export function rumbleStep(s) { // einmal je Schritt, ganz am Ende
  const r = s.r; for (const e of s.events) if (s.stop && Number.isInteger(e.to) && ['hit', 'block', 'break', 'parry', 'grab'].includes(e.type)) for (const i of e.kind ? [e.to] : [e.who, e.to]) s.f[i].hold = Math.ceil(s.stop * .6); // Treffer-Stopp nur für die zwei, alle anderen kämpfen flüssig weiter
  s.stop = 0; s.pt++;
  if (s.phase === 'intro') { if (s.pt === 1) s.events.push({ type: 'round', n: s.round, last: s.round > 1 && s.round === r.rounds }); if (s.pt >= RUMBLE.intro) { s.phase = 'fight'; s.pt = 0; s.events.push({ type: 'go' }); } return; }
  if (s.phase === 'over') { if (s.pt < RUMBLE.over || s.cines.length) return; if (s.round >= r.rounds) { s.phase = 'done'; s.winner = ranking(s)[0].i; s.events.push({ type: 'rdone' }); } else { s.round++; enter(s); } return; }
  if (s.phase !== 'fight') return; r.t++; zoneStep(s);
  s.f.forEach((f, i) => { // frisch ausgeschieden
    if (f.hp > 0 || f.gone) return; f.gone = true; const hit = s.events.find(e => e.type === 'hit' && e.ko && e.to === i), by = hit ? hit.who : -1, b = r.board[r.who[i]], place = remaining(s) + 1; b.place = place; r.last = i;
    if (by >= 0 && by !== i) { const k = s.f[by], p = r.board[r.who[by]]; p.pts += RUMBLE.ko; p.ko++; if (k.hp > 0) k.hp = Math.min(k.maxHp, Math.round(k.hp + k.maxHp * RUMBLE.heal)); } s.events.push({ type: 'out', who: i, by, place });
  });
  const up = s.f.map((f, i) => i).filter(i => s.f[i].hp > 0), men = up.some(i => !s.f[i].cpu), lying = f => f.state === 'ko' && f.sf >= RUMBLE.out;
  if (up.length < 2 && !r.left) { finish(s, up.length ? up[0] : -1); return; }
  // Kein Mensch mehr dabei: niemand soll Computern beim Kämpfen zusehen müssen. Es gewinnt, wer am meisten Leben hat.
  if (r.n && !men && s.f.every((f, i) => i >= r.n || lying(f)) && !s.cines.length && !s.duels.length && !s.konter.length) { finish(s, up.reduce((b, i) => b < 0 || s.f[i].hp / s.f[i].maxHp > s.f[b].hp / s.f[b].maxHp ? i : b, -1)); return; }
  s.f.forEach((f, i) => {
    if (f.out || !lying(f)) return; if (!f.cpu || !r.left) { f.out = true; return; }
    r.next.push(r.who[i]); r.left--; let at = null, best = -1; for (let k = 0; k < 8; k++) { const [x, z] = around(k, 8), p = [r6(x * 7.6), r6(z * 5.4)], d = s.f.reduce((m, o) => o.hp > 0 ? Math.min(m, (o.x - p[0]) * (o.x - p[0]) + (o.z - p[1]) * (o.z - p[1])) : m, 99); if (d > best) { best = d; at = p; } }
    put(s, i, r.next.shift(), at); s.f[i].safe = LOCK.rise; s.combo[i] = { hits: 0, dmg: 0, last: 0, t: 0 }; s.events.push({ type: 'arrive', who: i, boss: false });
  });
}
