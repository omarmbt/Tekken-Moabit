// Wer steuert einen Kämpfer? Jeder Controller liefert pro Schritt nur eine Zahl mit Eingaben (siehe IN und dirBits).
// Später kommt hier der Online-Spieler dazu, ohne die Kampflogik zu ändern.
import { IN, FLIP, dirBits, distance, levelOf, bodyOf, side as teamSide, sceneOf, duelOf } from './fight.js';
import { KONTER, konterOf } from './konter.js';
import { streetOf, KREIS, PAKET } from './mission.js';
import { aufRoute, punkt } from './route.js';
import { laeuferVon, laeuferOrt } from './welt.js';
import { MOVES, SHOTS, SIDE_COST, artOf, warnOf } from '../data/moves.js';

export const humanController = input => ({ read: () => input.read() });

// rest: Pause zwischen Angriffen | block/dodge: Chance, Angriffe zu blocken oder auszuweichen
// chase: so lange (Schritte) zögert er, bis er einem Fliegenden nachfliegt
// wechsel: Lust, mitten in der Kombo oder passend zum Abstand die Waffe zu wechseln (nur wer zwei trägt)
// combo: Chance, eine Kombo weiterzuführen | special: Chance auf den Spezialangriff bei voller Energie | late: Reaktionszeit
export const LEVELS = {
  still:  { name: 'Steht still' },
  weak:   { name: 'Schwach',    rest: [90, 160], block: .1,  dodge: 0,   item: .2, ki: .12, combo: .15, special: .3, late: 14, chase: 80, smart: 0, parry: 0, grab: .05, mash: .05, wechsel: 0 },
  medium: { name: 'Mittel',     rest: [50, 100], block: .35, dodge: .06, item: .6, ki: .35, combo: .55, special: .6, late: 9,  chase: 40, smart: .35, parry: .04, grab: .12, mash: .085, wechsel: 0 },
  strong: { name: 'Stark',      rest: [24, 60],  block: .6,  dodge: .14, item: .9, ki: .6, combo: .85, special: .9, late: 5,  chase: 18, smart: .7, parry: .12, grab: .22, mash: .11, wechsel: .6 },
  boss:   { name: 'Sehr stark', rest: [6, 20],   block: .82, dodge: .18, item: 1, ki: .8, combo: 1,   special: 1,  late: 2,  chase: 6, smart: 1, parry: .4, grab: .3, mash: .135, wechsel: 1 },
};
// Neue Tricks für stärkere Gegner in der Welt (f.trick, 0 bis 3): 1 packt, wer nur blockt, und weicht aus, 2 schießt Ki und nutzt Lücken, 3 blockt auch perfekt und wechselt die Waffe
const TRICKS = [{}, { grab: .1, dodge: .06 }, { grab: .12, dodge: .1, ki: .15, smart: .15 }, { grab: .15, dodge: .13, ki: .2, smart: .25, parry: .05, combo: .15, wechsel: .5 }];
const mitTricks = (L, n) => { const T = TRICKS[n] || {}, q = { ...L }; for (const k in T) q[k] = Math.max(L[k], Math.min(k === 'combo' ? .9 : LEVELS.strong[k], L[k] + T[k])); return q; };
// Gemeinsam gegen den Computer: Gegner greifen nie alle zugleich an, Helfer richten Gefallene wieder auf.
export function missionController(seed, helper = 'medium') {
  const L = {}, by = (k, n = 0) => L[k + n] ||= npcController(k, seed, n), to = (f, o) => { const x = o.x - f.x, z = o.z - f.z, d = Math.sqrt(x * x + z * z) || 1; return dirBits(x / d, z / d); };
  // Offene Welt: schlafende Schatten bleiben stehen, Helfer ohne Gegner laufen dem Ersten hinterher. -1 = normal kämpfen
  const welt = (s, i) => { const q = s.q, f = s.f[i]; if (i >= q.n) { const o = !f.wach && laeuferVon(s, i); if (!o) return f.wach ? -1 : 0; const p = laeuferOrt(q, o); return distance(f, p) > .5 ? to(f, p) : 0; } if (!s.f[f.tg].out && s.f[f.tg].hp > 0 && distance(f, s.f[f.tg]) < 9) return -1; if (q.tor >= 0) { const g = s.f.find((g, k) => k >= q.n && !g.out && g.hp > 0); if (g) return to(f, g); } /* andere Welt: hin zum nächsten Lager */ const o = s.f.find((g, k) => k < q.n && k !== i && g.hp > 0); return o && distance(f, o) > 2.4 ? to(f, o) : 0; };
  // Straßenkampf unterwegs: Der Dieb läuft die Route entlang, Helfer folgen dem Ersten, der Erste geht voran
  const route = (s, i) => {
    const q = s.q, f = s.f[i], vor = () => to(f, punkt(aufRoute(f.x, f.z).d + 5)); if (i >= q.n) return q.phase === 'jagd' ? vor() : 0;
    if (q.phase === 'jagd' && !s.f[q.n].out && distance(f, s.f[q.n]) < 9) return to(f, s.f[q.n]); if (i) return distance(f, s.f[0]) > 2.2 ? to(f, s.f[0]) : 0; const S = streetOf(s); return distance(f, S) < 3 ? 0 : vor();
  };
  // Straßenkampf im Kreis: Pakete aufheben oder den Platz halten, wenn gerade niemand dicht dran ist
  const aufgabe = (s, i) => {
    const q = s.q, f = s.f[i], S = streetOf(s); if (S.art === 'halten') return s.f.some((g, k) => k < q.n && k !== i && g.hp > 0 && distance(g, S) < KREIS.r - .4) || distance(f, S) < KREIS.r - .8 ? -1 : to(f, S);
    let best = null, d = 99; for (const p of q.pakete) if (p.t < PAKET.t) { const v = distance(f, p); if (v < d) { d = v; best = p; } } return !best ? -1 : d < PAKET.near - .3 ? 0 : to(f, best);
  };
  return {
    read(s, i) {
      const q = s.q, f = s.f[i], quiet = ['idle', 'walk', 'run'].includes(f.state); if (f.out || f.hp <= 0 || !['fight', 'weg', 'jagd'].includes(q.phase)) return 0; if (q.boss && (!q.welt || i < q.n)) return (L.boss ||= bossController(seed, helper)).read(s, i); if (q.welt) { const r = welt(s, i); if (r >= 0) return r; } if (q.phase !== 'fight') return quiet ? route(s, i) : 0;
      if (i < q.n) {
        const hurt = s.f.find((o, k) => k < q.n && k !== i && o.hp <= 0 && o.state === 'ko'), gap = s.f.reduce((m, o, k) => k >= q.n && o.hp > 0 ? Math.min(m, distance(f, o)) : m, 99);
        if (hurt && quiet && gap > 1.7) return distance(f, hurt) > .9 ? to(f, hurt) : 0; if (q.route && quiet && gap > 1.6) { const r = aufgabe(s, i); if (r >= 0) return r; } return by(helper).read(s, i);
      }
      const S = f.ai || s.q.level?.[f.chief ? 1 : 0] || 'medium', o = s.f[f.tg], d = distance(f, o); if (o.hp <= 0) return 0;
      const ahead = s.f.filter((g, k) => k >= q.n && k !== i && g.hp > 0 && g.tg === f.tg && (distance(g, o) < d - .05)).length;
      if (ahead >= ((q.stage || f.wl > 5) && q.n < 2 ? 2 : 1) && quiet && !s.shots.length) { const a = s.frame % 240 < 120 ? 1 : -1, x = (o.x - f.x) / (d || 1), z = (o.z - f.z) / (d || 1); return d < 2.7 ? dirBits(-x, -z) : d > 3.8 ? dirBits(x, z) : dirBits(-z * a, x * a); }
      return by(S, f.trick).read(s, i);
    },
  };
}
// Helfer im Boss-Kampf: raus aus roten Flächen, über Wellen springen, Freunden aufhelfen und zuschlagen, wenn Platz ist. Je schwächer, desto öfter übersieht er etwas.
export function bossController(seed, helper = 'medium') {
  const L = LEVELS[helper], sieht = {}; let r = seed * 7919 % 2147483646 + 1, tapped = false, rest = 20, side = 1, sideT = 0, string = 0;
  const rnd = () => (r = r * 48271 % 2147483647) / 2147483647, press = b => { tapped = true; return b; };
  return {
    read(s, i) {
      const q = s.q, f = s.f[i], b = s.f[q.n]; if (i >= q.n || f.hp <= 0 || q.phase !== 'fight') return 0; if (tapped) { tapped = false; return 0; }
      if (f.state === 'kontA') { const k = konterOf(s, i); return k && !(k.p === 'wait' && k.t < KONTER.deaf + 8) && rnd() < .035 + .17 * L.smart * L.smart ? press(IN.PUNCH) : 0; } // am Riesen hoch
      const free = ['idle', 'walk', 'run', 'block'].includes(f.state), bx = b.x - f.x, bz = b.z - f.z, dist = Math.sqrt(bx * bx + bz * bz) || 1, ux = bx / dist, uz = bz / dist, edge = bodyOf(b) + .95, go = (v, w) => dirBits(ux * v - uz * w, uz * v + ux * w);
      let weg = 0; for (const z of q.zones) {
        sieht[z.id] ??= rnd() < .55 + L.block * .5; const left = z.at - z.t; if (!sieht[z.id] || z.t < L.late * 2) continue;
        const dx = f.x - z.x, dz = f.z - z.z, d = Math.sqrt(dx * dx + dz * dz) || .01;
        if (z.art === 'welle') { if (left <= 0 && d > z.r && d - z.r < z.v * 9 && d < z.max && f.y <= 0 && free) return press(IN.JUMP); continue; }
        if (z.art === 'bahn') { const vor = dx * z.fx + dz * z.fz, quer = dz * z.fx - dx * z.fz; if (vor > -1 && Math.abs(quer) < z.w + .8) { const k = quer >= 0 ? 1 : -1; weg = dirBits(-z.fz * k, z.fx * k); if (z.t >= z.at && dist < 3 && Math.abs(quer) < z.w && free && f.stam > FLIP.cost && !f.tired) return press(IN.DODGE | weg); } continue; }
        const drin = d < z.r + .35 && (!z.r0 || d > z.r0 - .3); if (!drin) continue; const rein = z.r0 && z.r - d > d - z.r0 || z.art === 'ring' && z.r > 9, k = rein ? -1 : 1; weg = d < .1 ? dirBits(-ux, -uz) : dirBits(dx / d * k, dz / d * k);
        if (left > 0 && left < 8 && free && f.stam > FLIP.cost && !f.tired) return press(IN.DODGE | weg);
      }
      if (weg) return weg;
      const hurt = s.f.find((o, k) => k < q.n && k !== i && o.hp <= 0 && o.state === 'ko'); if (hurt && free) { const dx = hurt.x - f.x, dz = hurt.z - f.z, d = Math.sqrt(dx * dx + dz * dz); return d > .8 ? dirBits(dx / d, dz / d) : 0; }
      if (f.state === 'attack') { const m = MOVES[f.move]; if (f.connected && string > 0 && f.sf >= m.start + 2 && rnd() < L.combo) { string--; return press(rnd() < .6 ? IN.PUNCH : IN.KICK); } return 0; }
      if (!free) return 0; if (s.item && rnd() < .9 && distance(f, s.item) < 5) { const dx = s.item.x - f.x, dz = s.item.z - f.z, d = Math.sqrt(dx * dx + dz * dz) || 1; return dirBits(dx / d, dz / d); }
      if (rest > 0) rest--; if (--sideT < 0) { sideT = 50 + rnd() * 90; side = rnd() < .5 ? 1 : -1; } if (dist > edge) return go(1, dist < 4 ? side * .35 : 0); if (b.state === 'broken') rest = 0; if (rest > 0) return go(0, side);
      rest = (L.rest[0] + rnd() * (L.rest[1] - L.rest[0])) * .45; string = 1 + Math.floor(rnd() * 3); if (levelOf(f) > 0 && rnd() < L.special * .5) return press(IN.SPECIAL); return press(rnd() < .65 ? IN.PUNCH : IN.KICK);
    },
  };
}
// Kiez-Rumble: jeder für sich. Computer bleiben im Ring, höchstens zwei greifen denselben an, und Spezialszenen häufen sich nicht.
export function rumbleController(seed) {
  const L = {}, by = k => L[k] ||= npcController(k, seed);
  return {
    read(s, i) {
      const r = s.r, f = s.f[i], quiet = ['idle', 'walk', 'run'].includes(f.state); if (f.hp <= 0 || s.phase !== 'fight') return 0; const c = Math.sqrt(f.x * f.x + f.z * f.z);
      if (quiet && c > Math.max(1.6, r.zone - .5)) return dirBits(-f.x / c, -f.z / c);
      const o = s.f[f.tg], d = distance(f, o), n = s.f.filter((g, k) => k !== i && k !== f.tg && g.hp > 0 && g.tg === f.tg && distance(g, o) < d).length;
      if (n >= 2 && quiet && o.hp > 0) { const a = (s.frame + i * 40) % 240 < 120 ? 1 : -1, x = (o.x - f.x) / (d || 1), z = (o.z - f.z) / (d || 1); return d < 2.2 ? dirBits(-x, -z) : d > 3.2 ? dirBits(x, z) : dirBits(-z * a, x * a); }
      const v = by(r.board[r.who[i]].lv || 'medium').read(s, i); return s.cines.length ? v & ~IN.SPECIAL : v;
    },
  };
}
const STRINGS = [['punch', 'punch', 'punch'], ['punch', 'punch', 'kick'], ['kick', 'kick', 'kick'], ['kick'], ['punch', 'punch'], ['kick', 'punch', 'kick'], ['punch', 'kick', 'punch'], ['punch', 'kick', 'kick'], ['kick', 'kick', 'jump', 'kick']];
const BIT = { jump: IN.JUMP, punch: IN.PUNCH, kick: IN.KICK, special: IN.SPECIAL, ki: IN.KI };

// Wehrt sich nur: Solange ihn jemand angreift (f.mad, siehe fight.js), kämpft er zurück, sonst macht er, was base sagt.
export const calmController = (base, fight) => ({ read: (s, i) => (s.f[i].mad > 0 ? fight : base).read(s, i) });

export function npcController(level, seed = 7, trick = 0) {
  const L = trick ? mitTricks(LEVELS[level], trick) : LEVELS[level];
  if (!L.rest) return { read: () => 0 };
  let r = seed * 7919 % 2147483646 + 1;
  const rnd = () => (r = r * 48271 % 2147483647) / 2147483647, between = ([a, b]) => a + rnd() * (b - a);
  let rest = 60, string = null, at = 0, tapped = false, guard = 0, seen = -1, dodge = 0, side = 1, sideT = 0, air = 0, want = false, had = false, aim = 1, volley = 0, volleyT = 60, shotSeen = 0, sharp = false, heldAt = -1, grab = 0, mashed = false, climb = 0, above = 0, tausch = -1;
  const press0 = b => { tapped = true; return b; };
  return {
    read(s, i) {
      const f = s.f[i], o = s.f[f.tg], dist = distance(f, o);
      if (s.cines.some(c => c.wait > 0 && c.ally === i) && rnd() < L.special * .03) return IN.SPECIAL; // Teamangriff: beim Partner einsteigen
      if (s.gag || sceneOf(s, i) || s.phase !== 'fight') return 0;
      if (duelOf(s, i)) { if (mashed) { mashed = false; return 0; } if (rnd() < L.mash * 1.15) { mashed = true; return IN.PUNCH; } return 0; }
      if (f.state === 'kontA' || f.state === 'kontD') { // Konter-Moment: tippt so schnell, wie es seine Stufe hergibt
        const q = konterOf(s, i); if (f.state === 'kontD' || !q) return 0; if (mashed) { mashed = false; return 0; } if (q.p === 'wait' && q.t < KONTER.deaf + 8 + 16 * (1 - L.smart)) return 0; if (rnd() < .035 + .17 * L.smart * L.smart) { mashed = true; return IN.PUNCH; } return 0;
      }
      if (f.state === 'held') { const id = s.frame - f.sf; if (heldAt !== id && f.sf > 5) { heldAt = id; if (rnd() < L.block * .6) return IN.PUNCH; } return 0; }
      const wall = () => IN.BLOCK | (sharp ? 0 : IN.SOFT);
      if (grab > 0) { grab--; if (dist > 1.2) grab = 0; else return grab ? IN.BLOCK | IN.SOFT : press0(IN.BLOCK | IN.SOFT | IN.PUNCH); }
      // Starke Gegner sparen manchmal auf eine höhere Stufe
      if (f.state === 'attack' && f.move === 'special' && f.sf === 1) aim = 1 + Math.floor(rnd() * (1 + 2 * L.smart));
      const ready = f.fin === 2 && L.smart > .3 || levelOf(f) >= aim || (levelOf(f) > 0 && f.hp < 250);
      const ux = (o.x - f.x) / (dist || 1), uz = (o.z - f.z) / (dist || 1);
      const go = (fwd, lat) => dirBits(ux * fwd - uz * lat, uz * fwd + ux * lat);
      if (tapped) { tapped = false; return 0; } // Taste kurz loslassen, damit der nächste Druck zählt
      const press = b => { tapped = true; return b; };

      if (['hit', 'airhit', 'down', 'ko'].includes(f.state)) { string = null; rest = Math.min(rest, between(L.rest) * .5); return L.smart > rnd() && f.state === 'hit' ? IN.BLOCK | IN.SOFT : 0; }
      if (['ko', 'getup', 'down', 'cineA', 'cineD', 'kontA', 'kontD', 'duel'].includes(o.state) || o.hp <= 0 || o.safe > 10 && o.state !== 'attack') { string = null; rest = Math.max(rest, 14); return dist < 1.7 ? go(-1, .3) : 0; }

      if (f.state === 'broken') return 0;
      // Geschosse: rechtzeitig blocken oder ausweichen
      const inc = s.shots.find(p => (s.free ? p.to === i : teamSide(s, p.who) !== teamSide(s, i)) && p.id !== shotSeen && Math.hypot(p.x - f.x, p.z - f.z) < 1.5 + L.smart);
      if (inc && f.y <= 0) { shotSeen = inc.id; const q = rnd(); if (q < L.block) { guard = Math.max(guard, 12); sharp = rnd() < L.parry / L.block; } else if (q < L.block + L.dodge) dodge = 1; }
      // Ki-Bomben und Pfeile auf Abstand oder gegen Fliegende
      if (volley > 0 && ['idle', 'walk', 'run', 'shoot', 'fly', 'jump'].includes(f.state)) { if (f.state === 'shoot' && f.sf < SHOTS[f.shot].next - 2) return 0; volley--; return press(f.weapon === 'bogen' && dist > 2.2 ? IN.PUNCH : IN.KI); }
      // Ist der Gegner in der Luft? Dann nachfliegen oder schießen, nie unter ihm in die Luft schlagen.
      const dy = o.y - f.y, flier = o.y > .9 && !['airhit', 'cineD', 'kontD'].includes(o.state); above = flier ? above + 1 : 0;
      if (--volleyT < 0 && guard <= 0) { volleyT = 40 + rnd() * 130 * (1.4 - L.smart); const can = f.weapon === 'bogen' ? dist > 2.2 : f.energy >= SHOTS.ki.cost * (flier ? 1 : 3); if (can && (dist > 2.6 || flier) && rnd() < L.ki + (flier ? .35 : 0)) { volley = 1 + Math.floor(rnd() * (1 + 4 * L.smart)); return 0; } }
      if (climb > 0) { // abheben: Sprung gedrückt halten, bis er fliegt
        climb--; if (f.state === 'fly' || (f.y <= 0 && climb < 40)) climb = 0; else return IN.JUMP | (dist > .9 ? go(1, 0) : 0);
      }
      if (f.state === 'fly') {
        if (!flier) return f.y > .9 ? IN.SINK | (dist > 1.2 ? go(1, 0) : 0) : (f.sf & 7) < 2 ? IN.JUMP : 0; // unten geht es weiter: antippen landet
        if (rest > 0) rest -= 1;
        const near = dist < 1.2 && Math.abs(dy) < .75; if (near && rest <= 0) { rest = between(L.rest) * .7; return press(rnd() < .55 ? IN.PUNCH : IN.KICK); }
        // auf gleiche Höhe steuern und dranbleiben, sonst leicht umkreisen
        return (near ? go(.15, side) : go(1, dist < 2 ? side * .3 : 0)) | (dy > .3 ? IN.RISE : dy < -.3 ? IN.SINK : 0);
      }
      if (flier && f.y <= 0 && ['idle', 'walk', 'run', 'block'].includes(f.state) && guard <= 0 && above > L.chase) {
        if (f.fly > 160 && (dy > 1.3 || o.state === 'fly')) { climb = 60; return 0; }
        if (dy < 1.9 && dist < 1.6 && rest <= 0) { rest = between(L.rest) * .6; climb = 44; return 0; } // kurzer Sprung an ihn heran
      }
      if (f.state === 'jump' && f.y > 0 && dist < 1.3 && Math.abs(dy) < .8 && rest <= 0) { rest = between(L.rest); return press(rnd() < .5 ? IN.PUNCH : IN.KICK); }
      if (flier && f.y <= 0) { // Flugkraft leer oder noch am Zögern: in Bewegung bleiben, unter ihm wegziehen
        rest--; string = null; if (['idle', 'walk', 'run'].includes(f.state)) return go(dist < 1.6 ? -.8 : dist > 3 ? 1 : 0, side || 1);
      }
      if (o.state === 'broken') rest = 0; // Block gebrochen: Chance nutzen
      if (o.state === 'attack' && !o.connected && !MOVES[o.move].air && o.sf >= MOVES[o.move].start + MOVES[o.move].active && dist < 1.9) rest = Math.min(rest, 22 * (1 - L.smart)); // Schlag ging daneben: er ist offen

      // Laufende Kombo
      if (f.state === 'attack') {
        const m = MOVES[f.move];
        // Waffe wechseln, einmal je Treffer überlegt: Der nächste Schlag der Folge kommt dann mit der anderen
        if (L.wechsel && f.connected && f.w2 && f.w2.weapon !== 'faust' && !f.wt && !m.cine && tausch !== s.frame - f.sf && f.sf > m.start) { tausch = s.frame - f.sf; if (rnd() < L.wechsel * .16) return press(IN.WECHSEL); }
        if (f.connected && (ready || artOf(f)) && !m.cine && !m.cost && rnd() < L.special * .3) return press(IN.SPECIAL);
        if (string && at < string.length && (f.connected || m.hop) && f.sf >= m.start + 2) { if (rnd() < L.combo) return press(BIT[string[at++]]); string = null; }
        return 0;
      }
      // Gegner in der Luft weiter treffen
      if (o.state === 'airhit' && o.y > .3 && o.vy < .03 && rnd() < L.smart && air < 3 && dist < 1.3 && dy < 1.2) { air++; string = ['punch', 'punch', 'kick']; at = 1; return press(IN.PUNCH); }
      if (o.state !== 'airhit') air = 0;

      // Verteidigung: einmal pro Angriff entscheiden
      if (o.state === 'attack' && Math.abs(dy) < 1.6 && dist < (MOVES[o.move].range || MOVES[o.move].reach) + .7) {
        const id = s.frame - o.sf;
        if (seen !== id && o.sf >= Math.min(L.late, MOVES[o.move].start - 2)) {
          // Rot leuchtende Angriffe zerren am Block oder packen zu: denen weichen gute Gegner lieber aus
          seen = id; const q = rnd(), leap = warnOf(MOVES[o.move]) === 'dodge' ? L.dodge * 2 : 0;
          if (MOVES[o.move].grab && q < L.smart * .55 && dist < 1.2) { rest = 0; string = null; return press(IN.PUNCH); } // schneller Schlag stoppt den Griff
          if (q < leap) dodge = rnd() < L.smart * .8 ? Math.max(1, MOVES[o.move].start - o.sf - 5) : 1; // gute Gegner warten auf den letzten Moment
          else if (q < leap + L.block && !(f.guard < 30 && rnd() < L.smart)) { guard = 16; sharp = rnd() < L.parry / L.block; }
          else if (q < leap + L.block + L.dodge) dodge = 1;
        }
      }
      if (dodge > 1) { dodge--; return 0; }
      if (dodge > 0) { dodge = 0; if (f.stam >= FLIP.cost && !f.tired) return press(IN.DODGE | (rnd() < .45 ? go(0, rnd() < .5 ? 1 : -1) : 0)); guard = 14; sharp = false; }
      if (f.state === 'flip') { if (f.evade && L.smart > .3) rest = Math.min(rest, 4); return 0; } // Angriff ging ins Leere: gleich antworten
      if (guard > 0) { guard--; if (guard === 0 && L.smart > rnd()) rest = 0; return wall(); }

      // Item holen, wenn der Gegner nicht gerade direkt davor steht
      if (s.item && !had) want = rnd() < L.item; had = !!s.item;
      if (s.item && want && (dist > 1.5 || o.state !== 'attack')) { const dx = s.item.x - f.x, dz = s.item.z - f.z, k = Math.sqrt(dx * dx + dz * dz) || 1; if (k < distance(o, s.item) + 1.2) return dirBits(dx / k, dz / k); }
      if (s.arm && f.uses < 0 && s.arm.t > 10 && L.item > .15 && (dist > 1.4 || o.state !== 'attack')) { const dx = s.arm.x - f.x, dz = s.arm.z - f.z, k = Math.sqrt(dx * dx + dz * dz) || 1; if (k < distance(o, s.arm) + .8 + L.smart) return dirBits(dx / k, dz / k); }
      if (rest > 0) rest -= (f.power > 0 ? 2 : 1) + (f.hast || 0);
      if (--sideT < 0) { sideT = 40 + rnd() * 80; side = rnd() < .5 ? 1 : -1; if (rnd() < .4) side = 0; }
      // Nebenfähigkeiten: Sturm über mittlere Strecke, Fernangriff von weit weg, Druckwelle wenn es eng wird. Wer kurz vor einer Stufe steht, spart lieber.
      if (rest <= 0 && f.energy >= SIDE_COST && f.energy % 100 < 100 - 25 * L.smart && o.state !== 'flip') {
        const near = s.f.filter((q, k) => k !== i && q.hp > 0 && !q.bag && !q.out && teamSide(s, k) !== teamSide(s, i) && distance(f, q) < 2.1).length, q = rnd();
        if (dist > 1.7 && dist < 3 && q < L.ki * .02) { rest = between(L.rest); return press(IN.RUSH); } if (dist > 3.4 && q < L.ki * .015) { rest = between(L.rest) * .5; return press(IN.FAR); }
        if (dist < 1.9 && q < L.ki * (near > 1 ? .12 : .02)) { rest = between(L.rest); return press(IN.QUAKE); }
      }
      // Der Bogen ist gut auf Abstand und schlecht im Nahkampf
      if (L.wechsel && f.w2 && !f.wt && f.w2.weapon !== 'faust' && (f.weapon === 'bogen' ? dist < 1.7 && rnd() < .03 * L.wechsel : f.w2.weapon === 'bogen' && dist > 3.4 && rnd() < .03 * L.wechsel)) return press(IN.WECHSEL);
      if (rest <= 0) {
        if (artOf(f) && dist < 1.9 && rnd() < L.special * .3) { rest = between(L.rest); return press(IN.SPECIAL); }
        if (ready && dist < 1.9 && rnd() < L.special * .15) { rest = between(L.rest); return press(IN.SPECIAL); }
        if (dist > 1.15) { if (dist > 1.9 && dist < 2.6 && rnd() < .004) return IN.JUMP | go(1, 0); return go(1, side * .25); }
        if (dy > 1.2) return go(.3, side || 1); // noch zu hoch, abwarten
        rest = between(L.rest);
        if (rnd() < (['block', 'bstun'].includes(o.state) ? L.grab * 2.2 : L.grab * .5)) { grab = 2; return IN.BLOCK | IN.SOFT; }
        // Angriffe, bei denen man weit ausholt, vor allem wenn der andere blockt oder gerade offen ist, sonst schlägt er zuerst zu
        const open = ['block', 'bstun', 'broken', 'shoot', 'getup'].includes(o.state) || o.state === 'attack' && o.sf > MOVES[o.move].start, slow = open ? 1.4 : 1 - .7 * L.smart;
        if (rnd() < .3 * L.smart + .06) { string = ['punch', 'punch', 'kick']; at = 1; return press(IN.DOWN | go(0, side || 1) | (rnd() > .35 * slow ? IN.PUNCH : IN.KICK)); }
        string = STRINGS[Math.floor(rnd() * STRINGS.length)]; at = 1;
        const q = rnd(), turn = q < .16 ? go(1, 0) : q < .16 + .14 * L.smart * slow ? IN.UP | go(0, 1) : q > 1 - .1 * L.smart * slow && string[0] === 'kick' ? go(-1, 0) : 0; if (turn) string = string.slice(0, turn & IN.UP ? 1 : 3);
        return press(BIT[string[0]] | turn);
      }
      // Abstand halten und umkreisen
      if (dist > 2.3) return go(1, side * .4);
      if (dist < 1.35 && rnd() < .5 + L.smart * .5) return go(-1, side * .6);
      return side ? go(0, side) : 0;
    },
  };
}
