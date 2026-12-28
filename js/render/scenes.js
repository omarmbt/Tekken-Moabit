// Was man in der Spezial-Szene sieht, je Element. Der Ablauf selbst (Wege, Treffer) steht in js/data/moves.js.
// tick läuft etwa 60-mal pro Sekunde. c: { fx, t, a, d, hand(name), time, rx, rz (Bildrichtung rechts), dir (Angriffsrichtung) }
import { FINALES } from '../data/moves.js';
const R = Math.random, TAU = Math.PI * 2, rr = (a, b) => a + R() * (b - a);

// Feuerzunge oder Wassertropfen, je nach Textur
const tongue = (fx, tex, x, y, z, size, vy = 1.6, life = .42, vx = 0, vz = 0) => fx.spawn(tex, { x, y, z, size: size * rr(.7, 1.3), vx: vx + rr(-.4, .4), vz: vz + rr(-.4, .4), vy: vy * rr(.7, 1.3), grow: -size * 1.5, life: life * rr(.7, 1.3), rot: rr(-.25, .25), aspect: .7, depth: true, order: 3 });
const P3 = (x, y, z) => ({ x, y, z });
let uid = 0;
// Funken und Tropfen als Beiwerk, die Hauptsache zeichnet energy.js
const LOOK = {
  fire: { tex: 'fire', aspect: .7 }, water: { tex: 'water', aspect: .75 }, earth: { tex: 'puff', color: '#c79a6a' }, air: { tex: 'swirl', big: 1.7 },
  bolt: { tex: 'bolt', spin: 6 }, ghost: { tex: 'ghost', big: 1.5 }, dark: { tex: 'fog', color: '#3a1070', big: 2.2 },
};
function emit(c, x, y, z, vx, vy, vz, size, life = .35) { const L = LOOK[c.id]; c.fx.spawn(L.tex, { x, y, z, vx, vy, vz, size: size * (L.big || 1), grow: -size, life, aspect: L.aspect || (L.tex === 'swirl' && R() < .5 ? -1 : 1), rot: L.spin ? R() * 6 : rr(-.3, .3), spin: L.spin || 0, color: L.color, alpha: L.tex === 'swirl' || L.tex === 'ghost' ? .75 : 1, depth: true, order: 3 }); }
const burst = (c, x, y, z, n, v, size, life, up = 1) => { for (let i = 0; i < n; i++) { const q = i / n * TAU + R() * .3, s = v * rr(.5, 1.1); emit(c, x, y, z, Math.cos(q) * s, rr(0, v * .8) * up, Math.sin(q) * s, size * rr(.6, 1.2), life * rr(.6, 1.1)); } };
const BOLT = { color: '#ffc21f' }, sky = (c, x, z, w = .2, life = .16) => c.fx.en.bolt(P3(x + rr(-.8, .8), 8, z + rr(-.8, .8)), P3(x, .05, z), w, life, { ...BOLT, arms: 3, wild: .7 });
const crackle = (c, p, r = .5, w = .03) => { const q = R() * TAU, h = rr(-.7, .7); c.fx.en.bolt(P3(p.x + Math.cos(q) * r, p.y + .9 + h, p.z + Math.sin(q) * r), P3(p.x - Math.cos(q + rr(-1, 1)) * r, p.y + .9 - h * .6, p.z - Math.sin(q) * r), w, .07, { ...BOLT, arms: 1, wild: 1.6 }); };
const mist = (c, x, y, z, r, n = 1, vy = .3) => { for (let i = 0; i < n; i++) { const q = R() * TAU, k = r * Math.sqrt(R()); c.fx.fog(x + Math.cos(q) * k, y + rr(0, .3), z + Math.sin(q) * k, rr(.9, 1.7), R() < .3 ? '#6a2bc4' : R() < .5 ? '#2a0d52' : '#10051f', { vx: -Math.sin(q) * .9, vz: Math.cos(q) * .9, vy, life: rr(.5, 1) }); } };

export const SCENE_FX = {
  fire: {
    tick(c) { // Feuersäule, dann ein brennender Komet nach unten
      const { fx, t, a, d } = c, E = fx.en, p = c.hand('handR'), hx = p.x, hy = p.y, hz = p.z;
      if (t > 14 && t < 58) { const g = Math.min(1, (t - 14) / 12), top = Math.max(1.6, d.y + 1.9) * g; E.column('saeule', 'fire', d.x, 0, d.z, top, .62, .92, { tear: .42 }); E.column('kern', 'fire', d.x, 0, d.z, top * .8, .42, .5, { tear: .3 }); if (R() < .5) tongue(fx, 'fire', d.x + rr(-.8, .8), rr(.2, top), d.z + rr(-.8, .8), .2, 3); fx.glow(d.x, .6 + top * .4, d.z, 3, '#a03a08', .1, 2); }
      else if (t >= 58 && t < 112) { const f = t > 100 ? 2.6 : 1.1; E.beam('schweif', 'fire', P3(d.x, d.y + .35, d.z), P3(d.x - c.dx * .3, d.y + .5 + f, d.z - c.dz * .3), .55, .12, { open: true, tear: .5 }); }
      if (t < 112) E.ball('faust', 'fire', hx, hy, hz, .15 + Math.min(.12, t * .003)); else if (R() < .3) tongue(fx, 'fire', d.x + rr(-1.2, 1.2), .1, d.z + rr(-1, 1), .3);
    },
    slam(c, x, z) { const E = c.fx.en; E.dome('d1', 'fire', x, z, 3.1, .55); E.column('s0', 'fire', x, 0, z, 3.6, .9, .5, { ttl: .3 }); for (let i = 0; i < 6; i++) { const q = i / 6 * TAU; E.column('s' + (i + 1), 'fire', x + Math.cos(q) * 1.5, 0, z + Math.sin(q) * 1.5, rr(1.1, 1.9), .34, .16, { ttl: rr(.15, .4) }); } burst(c, x, .2, z, 14, 5, .3, .6); },
  },
  water: {
    tick(c) { // eine große Welle rollt unter dem Gegner heran und schlägt über
      const { fx, t, a, d, dx, dz } = c, E = fx.en;
      if (t > 16 && t < 106) { const g = Math.min(1, (t - 16) / 14), h = Math.max(.75, (d.y + .55) / 1.35) * g, bx = d.x + dx * .1, bz = d.z + dz * .1; E.wave('welle', 'water', bx, -.05, bz, dx, dz, h); E.wave('welle2', 'water', bx - dx * .95, -.05, bz - dz * .95, dx, dz, h * .6, 1.25, { alpha: .85 });
        for (let i = 0; i < 2; i++) { const w = rr(-1.4, 1.4); fx.spawn('puff', { x: bx + dx * .7 - dz * w, y: h * 1.5 + rr(-.1, .15), z: bz + dz * .7 + dx * w, size: rr(.1, .2), grow: .3, life: .3, vx: dx * 2.5, vz: dz * 2.5, vy: rr(0, 1.4), g: 7, color: '#e6faff', depth: true, order: 4 }); } }
      if (t <= 24) { const p = c.hand('handR'); E.ball('faust', 'water', p.x, p.y, p.z, .1 + t * .01); }
      if (t > 98 && t < 112) E.column('fontaene', 'water', d.x, 0, d.z, d.y + 1.4, .7, .4);
    },
    slam(c, x, z) { const E = c.fx.en; E.dome('d1', 'water', x, z, 3.2, .6); E.column('s0', 'water', x, 0, z, 3.2, .8, .45, { ttl: .3 }); for (let i = 0; i < 26; i++) { const q = R() * TAU, v = rr(1.5, 5); c.fx.spawn('water', { x, y: .2, z, vx: Math.cos(q) * v, vz: Math.sin(q) * v, vy: rr(3, 8), g: 15, size: rr(.14, .3), grow: -.1, life: rr(.5, .95), aspect: .75, depth: true, order: 3 }); } c.fx.dust(x, z, 14, '#d8f4ff', 6); },
  },
  earth: {
    tick(c) {
      const { fx, t, d, once } = c, E = fx.en;
      if (once(22)) { fx.ring(c.a.x, c.a.z, '#ffd08a', .4, 7, .4); fx.scar(c.a.x, c.a.z, 1); fx.dust(c.a.x, c.a.z, 8, '#c79a6a'); c.shake(.12); }
      if (once(26)) { for (let i = 0; i < 6; i++) { const q = i / 6 * TAU; const r = fx.rock(d.x + Math.cos(q) * .28, -.2 - (i % 2) * .4, d.z + Math.sin(q) * .28, 0, 8.6, 0, 1.3, 1); r.g.rotation.set(0, q, 0); } fx.scar(d.x, d.z, 2); E.dome('auf', 'earth', d.x, d.z, 1.7, .4); fx.dust(d.x, d.z, 12, '#c79a6a', 4); c.shake(.16); }
      if (t > 26 && t < 62) E.column('sand', 'earth', d.x, 0, d.z, Math.max(1.2, d.y + 1), .8, .55, { tear: .72, alpha: .9 });
      for (const [at, s] of [[56, 1], [70, -1]]) if (once(at)) for (const q of [-.35, .35]) fx.rock(d.x + c.rx * s * 2.4 + c.dz * q, d.y + .9, d.z + c.rz * s * 2.4 - c.dx * q, -c.rx * s * 23, 1.2, -c.rz * s * 23, 1.15, .32);
      if (once(62) || once(76)) { E.burst('hieb' + uid++, 'earth', d.x, d.y + .8, d.z, .9, .28); fx.dust(d.x, d.z, 6, '#c79a6a'); }
      if (t > 98 && t < 112) E.beam('schweif', 'earth', P3(d.x, d.y + .3, d.z), P3(d.x, d.y + 2.6, d.z), .5, .1, { open: true });
    },
    slam(c, x, z) { c.fx.en.dome('d1', 'earth', x, z, 3.3, .6); for (let i = 0; i < 12; i++) { const q = i / 12 * TAU, v = rr(2, 4); c.fx.rock(x + Math.cos(q) * .45, .1, z + Math.sin(q) * .45, Math.cos(q) * v, rr(4, 7.5), Math.sin(q) * v, rr(.6, 1.2), 1.1); } c.fx.dust(x, z, 18, '#c79a6a', 6); },
  },
  air: {
    tick(c) { // ein richtiger Wirbelsturm
      const { fx, t, d, a } = c, E = fx.en, x = d.x * .85 + a.x * .15, z = d.z * .85 + a.z * .15;
      if (t > 12 && t < 104) { const g = Math.min(1, (t - 12) / 16), top = Math.max(1.8, d.y + 2.2) * g; E.column('sturm', 'air', x, 0, z, top, .2, 1.25 * g, { tear: .74, alpha: .85 }); E.column('sturm2', 'air', x, 0, z, top * .85, .12, .7 * g, { tear: .6, alpha: .7 }); const u = R(), q = c.time * 18, r = .3 + u; fx.spawn('puff', { x: x + Math.cos(q) * r, y: .1 + u * top, z: z + Math.sin(q) * r, vx: -Math.sin(q) * 6, vz: Math.cos(q) * 6, vy: 1, size: .11, life: .3, color: ['#ffd21f', '#d9792e', '#ffffff'][R() * 3 | 0], depth: true, order: 4 }); if (t % 4 < 1) fx.dust(x, z, 2, '#eafffa', 4); }
      else if (t >= 104 && t < 112) E.beam('schweif', 'air', P3(d.x, d.y + .2, d.z), P3(d.x, d.y + 3, d.z), .5, .15, { open: true });
    },
    slam(c, x, z) { const E = c.fx.en; E.dome('d1', 'air', x, z, 3.9, .55); E.column('s0', 'air', x, 0, z, 3.4, .5, 1.7, { ttl: .35, tear: .7 }); c.fx.dust(x, z, 20, '#eafffa', 9); },
  },
  bolt: {
    tick(c) { // echte, verzweigte Blitze
      const { fx, t, a, d, once } = c, E = fx.en, dash = [[18, 28], [35, 45], [51, 61], [67, 78]].some(([p, q]) => t > p && t < q);
      if (dash) { E.bolt(P3(a.x, a.y + 1, a.z), P3(d.x + rr(-.2, .2), d.y + rr(.5, 1.2), d.z), .085, .09, BOLT); E.ball('koerper', 'bolt', a.x, a.y + .9, a.z, .75, { tear: .95, alpha: .8 }); fx.glow(a.x, a.y + 1, a.z, 2.2, '#8a6a10', .14, 2); }
      if (t > 22 && t < 111 && t % 2 < 1) crackle(c, d, .55, .035); if (t > 8 && t < 104 && t % 3 < 1) crackle(c, a, .5, .028);
      if (t > 84 && t < 108) { const p = c.hand('handR'), x = p.x, y = p.y, z = p.z, r = .12 + (t - 84) * .009; E.ball('faust', 'bolt', x, y, z, r); E.bolt(P3(x, y, z), P3(x + rr(-1, 1), y + rr(.2, 1.3), z + rr(-1, 1)), .04, .06, BOLT); }
      if (once(104) || once(108) || once(111)) { sky(c, d.x, d.z, .3, .2); sky(c, d.x, d.z, .16, .14); E.column('blitzsaeule', 'bolt', d.x, 0, d.z, 8, .3, .5, { ttl: .06, tear: .5 }); fx.glow(d.x, 1.5, d.z, 8, '#fff6b0', .3); c.shake(.16); }
    },
    slam(c, x, z) { const E = c.fx.en; E.dome('d1', 'bolt', x, z, 3.1, .45); for (let i = 0; i < 9; i++) { const q = i / 9 * TAU + rr(-.2, .2), r = rr(1.8, 3.2); E.bolt(P3(x, .3, z), P3(x + Math.cos(q) * r, rr(.05, .9), z + Math.sin(q) * r), .09, rr(.14, .34), { ...BOLT, arms: 1 }); } sky(c, x, z, .34, .28); },
  },
  ghost: {
    tick(c) { // grüner Seelenstrudel, aus dem Geister schießen
      const { fx, t, a, d, once } = c, E = fx.en, q = c.time * 5;
      if (t > 14 && t < 108) { const g = Math.min(1, (t - 14) / 14); E.column('strudel', 'ghost', d.x, Math.max(0, d.y - .5) * .6, d.z, (1.9 + d.y * .4) * g, .85, .55, { tear: .68, alpha: .85 }); if (t % 3 < 1) { const p = q * 1.3; fx.spawn('ghost', { x: d.x + Math.cos(p) * 1.05, y: d.y + .9 + Math.sin(p * 1.7) * .4, z: d.z + Math.sin(p) * 1.05, size: .6, vy: .6, life: .4, alpha: .75, depth: true, order: 4, rot: Math.sin(p) * .3 }); } }
      for (const [at, s, h] of [[46, 1, .3], [60, -1, 1], [74, 1, .6]]) { const u = (t - at) / 18; if (u > 0 && u < 1) { const x = d.x + c.rx * s * (2.6 - u * 5.2), z = d.z + c.rz * s * (2.6 - u * 5.2), y = d.y + h; E.beam('geist' + at, 'ghost', P3(x, y, z), P3(x + c.rx * s * 1.7, y + .1, z + c.rz * s * 1.7), .3, .04, { open: true }); fx.spawn('ghost', { x, y, z, size: 1.05, life: .034, order: 5, aspect: -s }); } if (once(at + 9)) E.burst('hieb' + uid++, 'ghost', d.x, d.y + .8, d.z, .8, .25); }
      if (t > 18 && t < 106) fx.glow(a.x, a.y + 1, a.z, 2.2, '#0f3d28', .14, 2);
      if (once(100)) fx.spawn('ghost', { x: d.x, y: d.y + 1.2, z: d.z, size: 1, grow: 6, vy: -5, life: .5, alpha: .8, order: 5 });
    },
    slam(c, x, z) { const E = c.fx.en; E.dome('d1', 'ghost', x, z, 3.2, .6); E.column('s0', 'ghost', x, 0, z, 3.4, .8, .3, { ttl: .35 }); for (let i = 0; i < 8; i++) { const q = i / 8 * TAU; c.fx.spawn('ghost', { x, y: .4, z, vx: Math.cos(q) * 3.4, vz: Math.sin(q) * 3.4, vy: rr(1, 4), size: rr(.4, .8), life: rr(.5, .9), alpha: .85, depth: true, order: 4 }); } },
    show: t => t < 24 || t > 104 || Math.floor(t / 3) % 3 !== 0, // Der Angreifer flackert wie ein Geist
  },
  dark: {
    tick(c) { // dunkler Nebel verschluckt den Platz
      const { fx, t, a, d, once } = c, E = fx.en, h = fx.hole, o = Math.min(1, Math.max(0, (t - 8) / 12)) * Math.min(1, Math.max(0, (62 - t) / 8));
      h.visible = o > 0; if (o > 0) { h.position.set((c.ox + a.x) / 2, .035, (c.oz + a.z) / 2); h.scale.setScalar(3.9 * o); h.material.opacity = 1; h.rotation.z = c.time * 3; }
      if (t > 6 && t < 112) mist(c, (a.x + d.x) / 2, t < 60 ? .1 : Math.max(.1, d.y - .3), (a.z + d.z) / 2, 1.9, 2);
      if (t > 42 && t < 62) E.column('schlund', 'dark', d.x, 0, d.z, d.y + 1.7, .5, .85);
      for (const at of [59, 64, 69, 74, 79, 84, 89]) if (once(at)) { fx.spawn('slash', { x: d.x, y: d.y + rr(.6, 1.1), z: d.z, size: 2.9, grow: 3, aspect: 1, rot: R() * 3.1, life: .18, order: 6 }); E.burst('hieb' + uid++, 'dark', d.x, d.y + .8, d.z, .75, .24); fx.glow(d.x, d.y + .9, d.z, 1.8, '#4a2090', .12); }
      if (t > 84 && t < 112) { const p = c.hand('handR'); E.ball('faust', 'dark', p.x, p.y, p.z, .2 + (t - 84) * .006); }
    },
    slam(c, x, z) { const E = c.fx.en; E.dome('d1', 'dark', x, z, 3.4, .65); E.column('s0', 'dark', x, 0, z, 3.6, .9, 1.2, { ttl: .35 }); mist(c, x, .1, z, 2.2, 16, .9); for (let i = 0; i < 4; i++) c.fx.spawn('slash', { x, y: .7, z, size: 4.4, grow: 5, rot: i * .8, life: .28, order: 6 }); },
    show: t => t < 31 || t > 85, showD: t => t < 33 || t > 44,
  },
};

// ---- Stufe 1: ein Strahl aus der Hand. Stufe 3: Aura, fünf Strahlen, dann eine riesige Kugel ----
export const QUICK_FX = {
  tick(c) {
    const { fx, t, d, dx, dz, once, id } = c, E = fx.en, p = c.hand('handR'), hx = p.x, hy = p.y, hz = p.z, L = Math.hypot(d.x - hx, d.z - hz) + 1.5;
    if (t > 8 && t < 36) { E.ball('ladung', id, hx, hy, hz, .07 + (t - 8) * .0085); if (t % 2 < 1) { const q = R() * TAU, u = rr(-1, 1), r = .8; emit(c, hx + Math.cos(q) * r, hy + u * r, hz + Math.sin(q) * r, -Math.cos(q) * r * 4.5, -u * r * 4.5, -Math.sin(q) * r * 4.5, .16, .18); } fx.glow(hx, hy, hz, .5 + t * .02, c.el.color, .07); if (id === 'bolt' && t % 3 < 1) E.bolt(P3(hx, hy, hz), P3(hx + rr(-.6, .6), hy + rr(-.5, .6), hz + rr(-.6, .6)), .03, .06, BOLT); }
    if (once(34)) { fx.ring(c.a.x, c.a.z, c.el.light, .4, 6, .4); c.shake(.16); E.burst('muendung', id, hx + dx * .2, hy, hz + dz * .2, .75, .22); }
    if (t > 33 && t < 64) {
      const g = Math.min(1, (t - 33) / 5), w = Math.max(.12, Math.min(1, (64 - t) / 8)) * (1 + Math.sin(t * 1.9) * .06), end = P3(hx + dx * L * g, hy - .04 * g, hz + dz * L * g), h = P3(hx - dx * .05, hy, hz - dz * .05);
      E.beam('strahl', id, h, end, .15 * w, .36 * w); E.ball('griff', id, hx, hy, hz, .24 * w); for (const u of [.25, .5, .75, 1]) fx.glow(hx + dx * L * g * u, hy, hz + dz * L * g * u, 1.5 * w, c.el.color, .05, 2);
      if (id === 'bolt') { E.bolt(h, P3(end.x, end.y + rr(-.3, .3), end.z), .07, .07, { ...BOLT, arms: 2 }); if (t % 2 < 1) crackle(c, d); } else if (id === 'dark') mist(c, hx + dx * L * R(), hy - .4, hz + dz * L * R(), .3, 1); else if (id === 'earth' && t % 4 < 1) fx.rock(hx + dx * .4, hy, hz + dz * .4, dx * 12, 1.5, dz * 12, .4, .4);
      else if (id === 'ghost' && t % 6 < 1) fx.spawn('ghost', { x: hx + dx * .4, y: hy, z: hz + dz * .4, vx: dx * 9, vz: dz * 9, size: .55, life: .3, order: 5, aspect: c.rx * dx + c.rz * dz > 0 ? 1 : -1 }); else if (R() < .6) emit(c, d.x + rr(-.3, .3), d.y + rr(.4, 1.4), d.z + rr(-.3, .3), dx * 4, rr(0, 3), dz * 4, .22, .3);
      if (t > 37 && t % 6 < 1) E.burst('auf' + uid++, id, d.x, hy, d.z, .7 * w + .2, .24);
    }
  },
  slam(c, x, z) { c.fx.en.dome('d1', c.id, x, z, 1.9, .4); burst(c, x, .2, z, 8, 4, .26, .45); if (c.id === 'bolt') sky(c, x, z, .16); c.fx.dust(x, z, 10); },
};
export const ULTRA_FX = {
  tick(c) {
    const { fx, t, a, d, dx, dz, once, id } = c, E = fx.en, earth = id === 'earth';
    if (once(24)) { fx.ring(a.x, a.z, c.el.light, .4, 11, .6); fx.ring(a.x, a.z, c.el.color, .2, 7, .7); E.dome('auf', id, a.x, a.z, 2.6, .5); fx.scar(a.x, a.z, 1); c.shake(.18); }
    if (t > 6 && t < 52) { const g = Math.min(1, (t - 6) / 18); E.column('aura', id, a.x, Math.max(0, a.y - .15), a.z, 2.5 * g + (t > 24 ? .5 : 0), .62, .34, { tear: .72, alpha: .8 }); fx.glow(a.x, a.y + .9, a.z, 2.6, c.el.color, .12, 2); if (id === 'bolt' && t % 2 < 1) crackle(c, a, .8, .04); if (id === 'dark') mist(c, a.x, a.y, a.z, .9, 1, 1.2); }
    // Fünf kurze Strahlen aus der Luft
    [54, 66, 78, 90, 102].forEach((at, n) => {
      if (t > at - 6 && t < at + 4) { const p = c.hand(n % 2 ? 'handL' : 'handR'), h = P3(p.x, p.y, p.z), g = Math.min(1, (t - at + 6) / 5), w = t > at ? (at + 4 - t) / 4 : 1, e = P3(h.x + (d.x - h.x) * g, h.y + (d.y + .9 - h.y) * g, h.z + (d.z - h.z) * g); E.beam('salve' + n, id, h, e, .1 * w, .24 * w); E.ball('salvenhand' + n, id, h.x, h.y, h.z, .2 * w); if (id === 'bolt') E.bolt(h, e, .07, .06, BOLT); }
      if (once(at)) { E.burst('auf' + uid++, id, d.x, d.y + .9, d.z, 1.15, .3); burst(c, d.x, d.y + .9, d.z, 5, 5, .24, .35); fx.glow(d.x, d.y + .9, d.z, 2.2, c.el.color, .14); c.shake(.09); }
    });
    // Kugel wächst über dem Kopf und fliegt dann auf den Gegner
    const on = t > 58 && t < 148; fx.orb.visible = false; fx.boulder.visible = on && earth;
    if (on) {
      const g = Math.min(1, (t - 58) / 62), u = t < 131 ? 0 : (t - 131) / 17, q = u * u, size = .3 + g * 2.5, X = a.x + (d.x - a.x) * q, Y = (a.y + 2.75 + g * .55) * (1 - q) + .9 * q, Z = a.z + (d.z - a.z) * q, r = size * .5 * (1 + Math.sin(t * .7) * .03);
      if (earth) { fx.boulder.position.set(X, Y, Z); fx.boulder.scale.setScalar(size * 1.35); fx.boulder.rotation.set(t * .04, t * .05, 0); E.ball('kugel', id, X, Y, Z, r * 1.25, { tear: 1.15, alpha: .8 }); } else { E.ball('kugel', id, X, Y, Z, r); E.ball('huelle', id, X, Y, Z, r * 1.28, { tear: 1.25, alpha: .55, order: 4 }); }
      if (id === 'ghost') fx.spawn('ghost', { x: X, y: Y, z: Z, size: size * .8, life: .034, alpha: .9, order: 5 }); if (id === 'bolt' && t % 2 < 1) { const e = R() * TAU, k = R() * TAU; E.bolt(P3(X + Math.cos(e) * r, Y + Math.sin(k) * r, Z + Math.sin(e) * r), P3(X - Math.cos(e + 1) * r * 1.5, Y + Math.cos(k) * r * 1.5, Z - Math.sin(e) * r * 1.5), .06, .07, { ...BOLT, wild: 1.6 }); }
      if (u > 0) E.beam('schweif', id, P3(X, Y, Z), P3(X + (a.x - d.x) * .45, Y + 1.9, Z + (a.z - d.z) * .45), r * .85, r * .15, { open: true });
      fx.glow(X, Y, Z, size * 2, id === 'dark' ? '#5a1fb0' : c.el.color, .06, 2); if (u === 0 && t % 2 < 1) { const e = R() * TAU, h = rr(-1, 1), k = Math.sqrt(1 - h * h), x = Math.cos(e) * k, z = Math.sin(e) * k, R1 = r + 1.1; emit(c, X + x * R1, Y + h * R1, Z + z * R1, -x * 5 - z * 3, -h * 5, -z * 5 + x * 3, .22, .2); }
      if (t > 112) c.shake(.02);
    }
    if (t > 148 && R() < .5) { const q = R() * TAU, r = rr(0, 2.4); emit(c, d.x + Math.cos(q) * r, .1, d.z + Math.sin(q) * r, 0, rr(1.5, 4), 0, .3, .45); }
  },
  slam(c, x, z) {
    const E = c.fx.en; c.fx.boulder.visible = false; c.shake(.5); for (const [col, s, g, l] of [[c.el.light, .5, 24, .7], [c.el.color, .3, 17, .8], ['#ffffff', .2, 10, .5]]) c.fx.ring(x, z, col, s, g, l);
    c.fx.glow(x, 1, z, 9, c.el.light, .4); E.dome('d1', c.id, x, z, 6.2, .8); E.dome('d2', c.id, x, z, 3.6, .55, { order: 4 }); E.column('s0', c.id, x, 0, z, 9, 1.7, 1.1, { ttl: .55 }); for (let i = 0; i < 7; i++) { const q = i / 7 * TAU; E.column('s' + (i + 1), c.id, x + Math.cos(q) * 2.5, 0, z + Math.sin(q) * 2.5, rr(1.8, 3.4), .5, .25, { ttl: rr(.2, .7) }); }
    burst(c, x, .4, z, 16, 8, .4, .8); for (let i = 0; i < (c.id === 'earth' ? 14 : 8); i++) { const q = R() * TAU, v = rr(3, 7); c.fx.rock(x + Math.cos(q) * .5, .2, z + Math.sin(q) * .5, Math.cos(q) * v, rr(5, 10), Math.sin(q) * v, rr(.5, 1.3), 1.3); }
    if (c.id === 'bolt') for (let k = 0; k < 6; k++) { const q = k / 6 * TAU; sky(c, x + Math.cos(q) * 2.2, z + Math.sin(q) * 2.2, .22, rr(.15, .45)); } if (c.id === 'dark') mist(c, x, .1, z, 3.5, 24, .8); c.fx.dust(x, z, 24, '#c9d6f2', 9);
  },
};
// ---- Waffen-Spezial: das Element färbt Klinge, Sprungspur und Einschläge. c.art = Waffe, c.blade = beide Enden der Waffe (Fäuste: beide Hände) ----
const cut = (c, p, size, rot, life = .2) => { const o = { x: p.x, y: p.y, z: p.z, grow: 4, rot, life }; c.fx.spawn('schnitt', { ...o, size, color: c.el.color, order: 6 }); c.fx.spawn('schnitt', { ...o, size: size * .7, color: '#ffffff', order: 7 }); };
const ART_FX = {
  tick(c) {
    const { fx, t, a, d, dx, dz, once, id, art, el } = c, E = fx.en, hits = FINALES[art].hits, B = c.blade, fists = art === 'faust' || art === 'box', body = P3(d.x, d.y + .9, d.z), trail = (key, sx, sz, len, w) => { const m = P3(a.x - sx * .45, a.y + .9, a.z - sz * .45), o = { open: true, tear: .72, alpha: .75 }; E.beam(key + 'v', id, m, P3(a.x + sx * .25, a.y + .95, a.z + sz * .25), w * .6, .02, o); E.beam(key, id, m, P3(a.x - sx * len, a.y + .8, a.z - sz * len), w * .6, .02, o); };
    if (B && t < 116) { if (fists) B.forEach((p, n) => E.ball('finh' + n, id, p.x, p.y, p.z, .17 + (t > 90 ? .1 : 0), { tear: .95 })); else { const w = { stab: .075, bogen: .06, hammer: .2 }[art] || .1; E.beam('finw', id, B[0], B[1], w, w * .8, { tear: .9, alpha: .85 }); } fx.glow(B[1].x, B[1].y, B[1].z, .9, el.color, .05, 2); }
    if (once(16)) { fx.ring(a.x, a.z, el.light, .3, 9, .4); fx.dust(a.x, a.z, 6); }
    hits.forEach((h, n) => { if (!once(h)) return; const s = n % 2 ? -1 : 1, far = Math.hypot(d.x - a.x, d.z - a.z) || 1, ux = (d.x - a.x) / far, uz = (d.z - a.z) / far, big = n === hits.length - 1; E.burst('fin' + uid++, id, body.x, body.y, body.z, big ? 1.15 : .7, .26); burst(c, body.x, body.y, body.z, big ? 9 : 4, big ? 6 : 4, .22, .35); fx.glow(body.x, body.y, body.z, big ? 3 : 2, el.light, .13); c.shake(big ? .13 : .07);
      if (art === 'schwert') { cut(c, body, 3.2, s * .7); cut(c, body, 2.2, s * -.5); } else if (art === 'stab' || art === 'hammer') cut(c, body, 2.4, rr(-.3, .3)); if (art !== 'faust' && art !== 'bogen' || big) waveFx(fx, id, el, d.x - ux * 1.2, d.y, d.z - uz * 1.2, ux, uz); });
    if (art === 'schwert') { if (t > 20 && t < 36) trail('spur', dx, dz, 2.6, .34); else if (t > 38 && t < 52) trail('spur', -dx, -dz, 2.6, .34); else if (t > 54 && t < 68) trail('spur', dx, dz, 2.6, .34); }
    else if (art === 'hammer') { if (t > 20 && t < 52) { E.column('kreis', id, a.x, .05, a.z, 1.0, 1.15, 1.6, { tear: .9, alpha: .6 }); if (R() < .5) fx.dust(a.x + rr(-1.2, 1.2), a.z + rr(-1.2, 1.2), 1); } if (t > 55 && t < 84) E.column('hoch', id, d.x, 0, d.z, d.y + .9, .5, .7, { tear: .6 }); }
    else if (art === 'stab') { if (t > 28 && t < 40) trail('spur', dx, dz, 1.8, .3); if (t > 46 && t < 96) E.column('rad', id, d.x, Math.max(0, d.y - .35), d.z, .75, 1, 1.5, { tear: .85, alpha: .7 }); }
    else if (art === 'box') { if (t > 53 && t < 70) E.column('hoch', id, d.x, 0, d.z, d.y + 1.3, .42, .6, { tear: .6 }); if (t > 72 && t < 90) trail('spur', dx, dz, 2.4, .32); }
    else if (art === 'faust') { if (t > 24 && t < 60) for (let i = 0; i < 2; i++) { const y = rr(.7, 1.5), s = rr(-.35, .35); E.beam('hieb' + (Math.floor(t) + i) % 4, id, P3(a.x + dx * .3 - dz * s, y, a.z + dz * .3 + dx * s), P3(d.x - dz * s, y, d.z + dx * s), .1, .16, { ttl: .06, open: true }); } if (t > 62 && t < 84) E.column('hoch', id, d.x, 0, d.z, d.y + 1, .45, .6, { tear: .6 }); }
    else if (art === 'bogen') { const p = B ? P3((B[0].x + B[1].x) / 2, (B[0].y + B[1].y) / 2, (B[0].z + B[1].z) / 2) : c.hand('handL'); for (const h of hits) if (t >= h - 7 && t < h) { const g = (t - h + 7) / 7; E.ball('spitze', id, p.x, p.y, p.z, .1 + g * .13); } else if (t >= h && t < h + 7) E.beam('pfeil' + h, id, P3(p.x + (body.x - p.x) * (t - h) / 9, p.y + (body.y - p.y) * (t - h) / 9, p.z + (body.z - p.z) * (t - h) / 9), body, .06, .17);
      if (t > 98 && t < 112) { if (Math.floor(t) % 2 === 0) { const q = R() * TAU, r = rr(.4, 1.9), x = d.x + Math.cos(q) * r, z = d.z + Math.sin(q) * r; E.beam('regen' + Math.floor(t) % 8, id, P3(x + .5, 5, z), P3(x, .1, z), .03, .09, { ttl: .14 }); } } if (t > 103 && t < 112) { const g = (t - 103) / 8; E.beam('riese', id, P3(d.x, 8 - g * 5.6, d.z), P3(d.x, Math.max(d.y + .8, 6.5 - g * 6), d.z), .16, .46); } }
    if (t > 100 && t < 112 && art !== 'bogen') { const m = P3(a.x - dx * .15, a.y + 1.5, a.z - dz * .15), o = { open: true, tear: .72, alpha: .75 }; E.beam('schweif', id, m, P3(a.x - dx * .5, a.y + 3.4, a.z - dz * .5), .34, .03, o); E.beam('schweifv', id, m, P3(a.x, a.y + .5, a.z), .34, .06, o); }
    if (id === 'bolt' && t > 20 && t < 111 && t % 4 < 1) crackle(c, d, .55, .035); if (id === 'dark' && t > 16 && t < 112 && t % 2 < 1) mist(c, d.x, Math.max(.1, d.y), d.z, .9, 1);
  },
  slam(c, x, z) { SCENE_FX[c.id].slam(c, x, z); for (let i = 0; i < (c.art === 'schwert' ? 4 : 2); i++) cut(c, P3(x, .8, z), 4.6, i * .8 + .4, .28); c.fx.ring(x, z, '#ffffff', .4, 12, .45); },
};
export const sceneFx = (id, level, art) => art ? ART_FX : level === 1 ? QUICK_FX : level === 3 ? ULTRA_FX : SCENE_FX[id];

// ---- Geschosse, Fliegen und Schläge mit Aura ----
export function shotFx(fx, p, x, y, z, el, time) {
  if (p.kind === 'arrow') { fx.glow(x, y, z, .34, el.color, .05, 4); fx.en.beam('pf' + p.id, p.el, P3(x, y, z), P3(x - p.vx * 3.2, y - p.vy * 3.2, z - p.vz * 3.2), .05, .01, { open: true }); return; }
  if (p.kind === 'blast') { // Fernangriff: große Kugel, beim Schwert ein fliegender Schnitt, beim Bogen ein Energiepfeil
    const c = { fx, id: p.el, el }, v = Math.hypot(p.vx, p.vz) || 1, ux = p.vx / v, uz = p.vz / v, k = 'bl' + p.id; fx.glow(x, y, z, 2.1, el.color, .05, 2); if (R() < .5) emit(c, x, y + rr(-.2, .2), z, -ux * 2, rr(0, 1), -uz * 2, .22, .3);
    if (p.w === 'schwert') { E3(fx, k, p.el, x, y, z, ux, uz); if (R() < .4) cut(c, P3(x, y, z), 1.6, Math.PI / 2 + rr(-.2, .2)); } else if (p.w === 'bogen') { fx.en.beam(k, p.el, P3(x - ux * 1.5, y - p.vy * 9, z - uz * 1.5), P3(x + ux * .3, y, z + uz * .3), .05, .22); } else { fx.en.ball(k, p.el, x, y, z, .33 + Math.sin(time * 30) * .02); fx.en.ball(k + 'h', p.el, x, y, z, .46, { tear: 1.2, alpha: .5, order: 4 }); }
    fx.en.beam(k + 's', p.el, P3(x, y, z), P3(x - ux * 1.3, y - p.vy * 8, z - uz * 1.3), p.w === 'schwert' ? .12 : .28, .03, { open: true }); if (p.el === 'bolt' && R() < .5) crackle(c, P3(x, y - .9, z), .5, .03); return;
  }
  fx.glow(x, y, z, 1.15 + Math.sin(time * 40) * .12, el.color, .045, 2); fx.en.ball('ki' + p.id, p.el, x, y, z, .2); fx.en.beam('kis' + p.id, p.el, P3(x, y, z), P3(x - p.vx * 5, y - p.vy * 5, z - p.vz * 5), .17, .02, { open: true });
  if (p.el === 'bolt') fx.en.bolt(P3(x, y, z), P3(x + rr(-.45, .45), y + rr(-.45, .45), z + rr(-.45, .45)), .025, .05, { ...BOLT, arms: 0 });
}
// Halbmond aus Energie: zwei gebogene Hälften, die senkrecht zur Flugrichtung stehen
const E3 = (fx, k, id, x, y, z, ux, uz) => { for (const s of [1, -1]) { fx.en.beam(k + 'a' + s, id, P3(x + ux * .16, y, z + uz * .16), P3(x - ux * .22, y + s * .72, z - uz * .22), .15, .03, { open: true }); } };
// Sturmangriff: Schweif hinter dem Körper, am Boden bleibt kurz eine Spur des Elements
export function rushFx(fx, id, el, x, y, z, dx, dz, key) { const c = { fx, id, el }; const m = P3(x - dx * .3, y + .95, z - dz * .3), o = { open: true, tear: .72, alpha: .8 }; fx.en.beam('sturm' + key, id, m, P3(x - dx * 1.8, y + .8, z - dz * 1.8), .32, .03, o); fx.en.beam('sturmv' + key, id, m, P3(x + dx * .45, y + 1, z + dz * .45), .32, .04, o); fx.glow(x, y + 1, z, 1.8, el.color, .06, 2); emit(c, x - dx * .4 + rr(-.15, .15), y + .12, z - dz * .4 + rr(-.15, .15), 0, rr(.5, 1.3), 0, .32, .7); }
// Druckwelle: Kuppel und Ringe bis zum Rand der Reichweite, dazu Säulen im Kreis
export function quakeFx(fx, id, el, x, z, r) { const c = { fx, id, el }, k = 'beben' + uid++; fx.en.dome(k, id, x, z, r, .42); fx.ring(x, z, el.light, .3, r * 4, .4); fx.ring(x, z, el.color, .2, r * 3, .5); fx.glow(x, .5, z, 3, el.light, .2); for (let i = 0; i < 5; i++) { const q = i / 5 * TAU + .4; fx.en.column(k + i, id, x + Math.cos(q) * r * .66, 0, z + Math.sin(q) * r * .66, rr(.8, 1.3), .22, .1, { ttl: rr(.12, .26) }); } burst(c, x, .15, z, 9, 5, .24, .45); fx.dust(x, z, 8); if (id === 'bolt') sky(c, x, z, .16, .16); if (id === 'earth') for (let i = 0; i < 5; i++) { const q = i / 5 * TAU; fx.rock(x + Math.cos(q), .1, z + Math.sin(q), Math.cos(q) * 2, rr(3, 5), Math.sin(q) * 2, rr(.5, .8), .8); } }
export function shotBurst(fx, id, el, x, y, z, big = 1) { const c = { id, fx, el }; fx.glow(x, y, z, 1.7 * big, el.light, .16); fx.en.burst('sb' + uid++, id, x, y, z, .62 * big, .26); for (let i = 0; i < 4 * big; i++) { const q = R() * TAU, h = rr(-1, 1), k = Math.sqrt(1 - h * h), v = rr(1.5, 4) * big; emit(c, x, y, z, Math.cos(q) * k * v, h * v + .6, Math.sin(q) * k * v, .18 * big, .32); } if (id === 'bolt') for (let i = 0; i < 3; i++) fx.en.bolt(P3(x, y, z), P3(x + rr(-.8, .8) * big, y + rr(-.6, .8) * big, z + rr(-.8, .8) * big), .04 * big, .1, { ...BOLT, arms: 0 }); }
export function flyFx(fx, id, el, x, y, z, key) { fx.en.beam('flug' + key, id, P3(x, y + .04, z), P3(x, y - .55, z), .085, .02, { open: true }); fx.glow(x, y, z, .75, el.color, .08, 2); }
// Aura an Händen und Waffe, solange die Dose wirkt. big = gerade im Schlag
export function auraFx(fx, id, el, key, hands, blade, big, surge) {
  if (surge && blade) { fx.en.beam(key + 's', id, blade[0], blade[1], .2, .17, { tear: 1.05, alpha: .7, order: 4 }); fx.glow(blade[1].x, blade[1].y, blade[1].z, .7, el.color, .05, 2); }
  hands.forEach((p, n) => { fx.en.ball(key + 'h' + n, id, p.x, p.y, p.z, big ? .19 : .125, { tear: .95 }); if (big) fx.glow(p.x, p.y, p.z, .9, el.color, .05, 2); }); if (blade) fx.en.beam(key + 'w', id, blade[0], blade[1], big ? .12 : .075, big ? .09 : .04, { tear: .85, alpha: .85 });
  if (id === 'bolt' && (big || R() < .3)) { const p = hands[1], q = blade ? blade[1] : hands[0]; fx.en.bolt(p, P3(q.x + rr(-.35, .35), q.y + rr(-.35, .35), q.z + rr(-.35, .35)), big ? .05 : .03, .06, { ...BOLT, arms: 1, wild: 1.5 }); } if (id === 'dark' && R() < .35) fx.fog(hands[1].x, hands[1].y, hands[1].z, .5, '#2a0d52', { life: .4, vy: .5 });
}
// Aura + Waffe: der große Schlag schickt sein Element ein Stück nach vorn, je Element anders. Sparsam für Handys: höchstens vier Formen und eine Handvoll Teilchen.
export function waveFx(fx, id, el, x, y, z, dx, dz) {
  const E = fx.en, c = { id, fx, el }, k = 'hieb' + uid++, at = (v, s = 0, h = 0) => P3(x + dx * v - dz * s, y + h, z + dz * v + dx * s), p = at(1.25, 0, .9);
  if (id === 'fire') { for (const s of [-1, 0, 1]) E.beam(k + s, id, at(.45, s * .15, .85), at(1.95, s * .75, 1 + (s ? 0 : .25)), .12, .3, { ttl: .16, open: true }); burst(c, p.x, p.y, p.z, 7, 4, .26, .4); }
  else if (id === 'water') { const w = at(1.7); E.wave(k, id, w.x, y, w.z, dx, dz, .95, .6, { ttl: .22 }); burst(c, p.x, p.y, p.z, 8, 4, .2, .45); }
  else if (id === 'earth') { for (const [v, s] of [[.9, 0], [1.35, .3], [1.75, -.25]]) { const q = at(v, s); fx.rock(q.x, -.1, q.z, dx * 1.2, rr(4, 6), dz * 1.2, rr(.6, 1), .8); } const q = at(1.3); E.dome(k, id, q.x, q.z, 1.3, .35); fx.dust(q.x, q.z, 7, '#c79a6a', 4); }
  else if (id === 'air') { for (const [v, s] of [[1, .35], [1.6, -.3]]) { const q = at(v, s); E.column(k + s, id, q.x, y, q.z, 2.1, .16, .55, { ttl: .24 }); } burst(c, p.x, p.y, p.z, 5, 4, .22, .4); }
  else if (id === 'bolt') { const q = at(1.4); sky(c, q.x, q.z, .15, .16); for (const s of [-.5, .5]) E.bolt(at(.5, 0, 1), at(2, s, .7), .07, .14, { ...BOLT, arms: 1 }); fx.ring(q.x, q.z, el.light, .2, 6, .3); }
  else if (id === 'ghost') { E.ball(k, id, p.x, p.y, p.z, .45, { ttl: .2, tear: 1.1 }); for (const s of [-.4, 0, .4]) { const q = at(.8, s, .9 + s * .3); fx.spawn('ghost', { x: q.x, y: q.y, z: q.z, vx: dx * 4.5 - dz * s * 3, vy: .5, vz: dz * 4.5 + dx * s * 3, size: .55, grow: .4, life: .42, alpha: .85, depth: true, order: 4 }); } }
  else { const q = at(1.3); E.dome(k, id, q.x, q.z, 1.25, .4); E.beam(k + 'k', id, at(.45, 0, .9), at(2, 0, .9), .1, .34, { ttl: .16, open: true }); for (let i = 0; i < 3; i++) fx.fog(q.x + rr(-.4, .4), .3 + i * .3, q.z + rr(-.4, .4), .7, '#2a0d52', { life: .45, vy: .5 }); }
  fx.glow(p.x, p.y, p.z, 1.3, el.color, .1);
}
export function strikeFx(fx, id, el, x, y, z, dx, dz, power) { // Treffer mit Aura: das Element schlägt mit ein
  const k = .7 + power * .05; shotBurst(fx, id, el, x, y, z, k); fx.en.beam('stoss' + uid++, id, P3(x - dx * .1, y, z - dz * .1), P3(x + dx * 1.1 * k, y + .1, z + dz * 1.1 * k), .1, .34 * k, { ttl: .09, open: true }); if (id === 'bolt') sky({ fx }, x, z, .1, .1);
}
