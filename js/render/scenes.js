// Was man in der Spezial-Szene sieht, je Element. Der Ablauf selbst (Wege, Treffer) steht in js/data/moves.js.
// tick läuft etwa 60-mal pro Sekunde. c: { fx, t, a, d, hand(name), time, rx, rz (Bildrichtung rechts), dir (Angriffsrichtung) }
const R = Math.random, TAU = Math.PI * 2, rr = (a, b) => a + R() * (b - a);

// Feuerzunge oder Wassertropfen, je nach Textur
const tongue = (fx, tex, x, y, z, size, vy = 1.6, life = .42, vx = 0, vz = 0) => fx.spawn(tex, { x, y, z, size: size * rr(.7, 1.3), vx: vx + rr(-.4, .4), vz: vz + rr(-.4, .4), vy: vy * rr(.7, 1.3), grow: -size * 1.5, life: life * rr(.7, 1.3), rot: rr(-.25, .25), aspect: .7, depth: true, order: 3 });
const around = (c, r, f, n = 1) => { for (let i = 0; i < n; i++) { const a = R() * TAU; f(Math.cos(a) * r, Math.sin(a) * r, a); } };

export const SCENE_FX = {
  fire: {
    tick(c) {
      const { fx, t, a, d } = c;
      if (t < 56) { const top = Math.max(.9, d.y + .9); for (let i = 0; i < 3; i++) { const u = R(), q = c.time * 15 + u * 9 + i * 2.1, r = .3 + u * .3; tongue(fx, 'fire', d.x + Math.cos(q) * r, .1 + u * top, d.z + Math.sin(q) * r, Math.sin(q - c.yaw) > .2 ? .34 : .62, 3.2, .36, -Math.sin(q) * 1.4, Math.cos(q) * 1.4); } fx.glow(d.x, .3 + R() * top, d.z, 1.3, '#ff9a3f', .2, 2); }
      else if (t < 111) around(c, .32, (x, z) => tongue(fx, 'fire', d.x + x, d.y + rr(.1, .8), d.z + z, .42, t > 100 ? 7 : 1.8), 2);
      else if (R() < .5) tongue(fx, 'fire', d.x + rr(-1.2, 1.2), .1, d.z + rr(-1, 1), .5);
      if (t < 112) { const p = c.hand('handR'); tongue(fx, 'fire', p.x, p.y, p.z, .32, 1.2, .26); }
    },
    slam(c, x, z) { for (let i = 0; i < 40; i++) { const q = i / 40 * TAU, v = rr(2.5, 6); tongue(c.fx, 'fire', x + Math.cos(q) * .3, .15, z + Math.sin(q) * .3, .72, rr(2, 5), .7, Math.cos(q) * v, Math.sin(q) * v); } },
  },
  water: {
    tick(c) {
      const { fx, t, a, d, dx, dz } = c;
      if (t > 20 && t < 104) { // Welle: Wand aus Tropfen, die unter dem Gegner mitläuft und vorn überschlägt
        const h = Math.max(.6, d.y + .35);
        for (let i = 0; i < 8; i++) { const w = rr(-1.2, 1.2), u = R(), back = -1.15 + u * u * 1.35; tongue(fx, 'water', d.x + dx * back - dz * w, .1 + u * h, d.z + dz * back + dx * w, .85 - u * .2, 1.4, .34, dx * 2.4, dz * 2.4); }
        for (let i = 0; i < 2; i++) { const w = rr(-1.1, 1.1); fx.spawn('puff', { x: d.x + dx * .15 - dz * w, y: h + rr(-.1, .1), z: d.z + dz * .15 + dx * w, size: rr(.2, .36), grow: .3, life: .26, vx: dx * 3, vz: dz * 3, vy: -.6, color: '#e6faff', depth: true, order: 4 }); }
      } else if (t <= 20) { const p = c.hand('handR'); around(c, .3, (x, z) => tongue(fx, 'water', p.x + x, p.y, p.z + z, .3, .6, .25), 2); }
      else if (t < 111) around(c, .3, (x, z) => tongue(fx, 'water', d.x + x, d.y + .4, d.z + z, .4, 6), 2);
      if (t > 50 && t < 108) tongue(fx, 'water', a.x + rr(-.3, .3), a.y - .05, a.z + rr(-.3, .3), .4, -1.5, .3);
    },
    slam(c, x, z) { for (let i = 0; i < 46; i++) { const q = R() * TAU, v = rr(1, 5); c.fx.spawn('water', { x, y: .2, z, vx: Math.cos(q) * v, vz: Math.sin(q) * v, vy: rr(3, 8), g: 15, size: rr(.25, .55), grow: -.2, life: rr(.5, .95), aspect: .75, depth: true, order: 3 }); } c.fx.dust(x, z, 14, '#d8f4ff', 5); },
  },
  earth: {
    tick(c) {
      const { fx, t, d, once } = c;
      if (once(22)) { fx.ring(c.a.x, c.a.z, '#ffd08a', .4, 7, .4); fx.dust(c.a.x, c.a.z, 8, '#c79a6a'); c.shake(.12); }
      if (once(26)) { for (let i = 0; i < 6; i++) { const q = i / 6 * TAU; const r = fx.rock(d.x + Math.cos(q) * .28, -.2 - (i % 2) * .4, d.z + Math.sin(q) * .28, 0, 8.6, 0, 1.15, 1); r.g.rotation.set(0, q, 0); } fx.dust(d.x, d.z, 12, '#c79a6a', 4); c.shake(.16); }
      for (const [at, s] of [[56, 1], [70, -1]]) if (once(at)) for (const q of [-.35, .35]) fx.rock(d.x + c.rx * s * 2.4 + c.dz * q, d.y + .9, d.z + c.rz * s * 2.4 - c.dx * q, -c.rx * s * 23, 1.2, -c.rz * s * 23, .95, .32);
      if (once(62) || once(76)) fx.dust(d.x, d.z, 6, '#c79a6a');
      if (t > 28 && t < 60 && R() < .5) around(c, .5, (x, z) => fx.spawn('puff', { x: d.x + x, y: rr(.1, d.y + .3), z: d.z + z, size: .22, grow: .5, vy: 1, life: .3, color: '#c79a6a', depth: true, order: 3 }));
      if (t > 100 && t < 111) fx.spawn('puff', { x: d.x, y: d.y + .8, z: d.z, size: .4, grow: .4, life: .3, color: '#c79a6a', depth: true, order: 3 });
    },
    slam(c, x, z) { for (let i = 0; i < 12; i++) { const q = i / 12 * TAU, v = rr(2, 4); c.fx.rock(x + Math.cos(q) * .45, .1, z + Math.sin(q) * .45, Math.cos(q) * v, rr(4, 7.5), Math.sin(q) * v, rr(.6, 1.2), 1.1); } c.fx.dust(x, z, 22, '#c79a6a', 6); },
  },
  air: {
    tick(c) {
      const { fx, t, d, a } = c;
      if (t < 102) { const top = Math.max(1.2, d.y + 1.5); for (let i = 0; i < 3; i++) { const u = R(), q = c.time * 18 + u * 12, r = .22 + u * .75; fx.spawn('swirl', { x: d.x * .8 + a.x * .2 + Math.cos(q) * r * .3, y: .1 + u * top, z: d.z * .8 + a.z * .2 + Math.sin(q) * r * .3, size: .7 + u * 1.2, aspect: R() < .5 ? 1 : -1, life: .15, vy: 1.4, alpha: .5, rot: rr(-.15, .15), depth: Math.sin(q - c.yaw) < .1, order: 3 }); if (i === 0) fx.spawn('puff', { x: d.x + Math.cos(q) * (r + .4), y: .1 + u * top, z: d.z + Math.sin(q) * (r + .4), vx: -Math.sin(q) * 5, vz: Math.cos(q) * 5, size: .13, life: .25, color: ['#ffd21f', '#d9792e', '#ffffff'][i + (R() * 3 | 0)], depth: true, order: 4 }); } }
      else if (t < 112) fx.spawn('swirl', { x: d.x, y: d.y + .8, z: d.z, size: 1.2, life: .22, vy: 4, depth: true, order: 3 });
    },
    slam(c, x, z) { for (let i = 0; i < 18; i++) { const q = i / 18 * TAU, v = rr(4, 8); c.fx.spawn('swirl', { x, y: rr(.2, .8), z, vx: Math.cos(q) * v, vz: Math.sin(q) * v, vy: rr(0, 2), size: rr(.7, 1.3), grow: 1, life: rr(.3, .55), aspect: q < 3 ? 1 : -1, order: 4 }); } c.fx.dust(x, z, 18, '#eafffa', 8); },
  },
  bolt: {
    tick(c) {
      const { fx, t, a, d, once } = c, dash = [[18, 28], [35, 45], [51, 61], [67, 78]].some(([p, q]) => t > p && t < q);
      if (dash) for (let i = 0; i < 2; i++) { fx.spawn('bolt', { x: a.x, y: a.y + rr(.4, 1.5), z: a.z, size: rr(.5, .9), rot: rr(1, 2.2), life: .22, depth: true, order: 3 }); fx.glow(a.x, a.y + 1, a.z, 1.5, '#8a6a10', .2, 2); }
      if (t > 22 && t < 111 && R() < .75) around(c, .45, (x, z) => fx.spawn('bolt', { x: d.x + x, y: d.y + rr(.3, 1.5), z: d.z + z, size: rr(.25, .5), rot: R() * 6, life: .1, depth: true, order: 4 }));
      if (t > 84 && t < 106) { const p = c.hand('handR'); fx.glow(p.x, p.y, p.z, rr(.6, 1.1), '#b08a10'); if (R() < .6) fx.spawn('bolt', { x: p.x + rr(-.3, .3), y: p.y + rr(0, .6), z: p.z, size: .4, rot: rr(-1, 1), life: .09, order: 5 }); }
      if (once(104) || once(108) || once(111)) { for (let i = 0; i < 6; i++) fx.spawn('bolt', { x: d.x + c.rx * rr(-.18, .18), y: .45 + i * 1.05, z: d.z + c.rz * rr(-.18, .18), size: 1.5, aspect: R() < .5 ? .8 : -.8, life: .16, order: 6 }); fx.glow(d.x, 1.5, d.z, 7, '#fff6b0', .3); c.shake(.14); }
    },
    slam(c, x, z) { for (let i = 0; i < 20; i++) { const q = i / 20 * TAU, v = rr(4, 9); c.fx.spawn('bolt', { x, y: rr(.2, .9), z, vx: Math.cos(q) * v, vz: Math.sin(q) * v, vy: rr(0, 3), size: rr(.35, .8), rot: R() * 6, spin: 8, life: rr(.25, .5), order: 5 }); } },
  },
  ghost: {
    tick(c) {
      const { fx, t, a, d, once } = c;
      const q = c.time * 5;
      if (t > 16 && t < 108) for (let i = 0; i < 3; i++) { const p = q + i * TAU / 3, r = 1.05 - Math.min(.35, t * .003); if (t % 2 < 1.1) fx.spawn('ghost', { x: d.x + Math.cos(p) * r, y: d.y + .85 + Math.sin(p * 1.7) * .35, z: d.z + Math.sin(p) * r, size: .62, life: .1, alpha: .5, depth: true, order: 3, rot: Math.sin(p) * .3 }); }
      // Geister schießen durch den Gegner hindurch
      for (const [at, s, h] of [[46, 1, .3], [60, -1, 1], [74, 1, .6]]) if (once(at)) fx.spawn('ghost', { x: d.x + c.rx * s * 2.6, y: d.y + h, z: d.z + c.rz * s * 2.6, vx: -c.rx * s * 20, vz: -c.rz * s * 20, size: 1.25, life: .34, alpha: .95, order: 5, aspect: -s });
      if (R() < .7) around(c, .5, (x, z) => fx.spawn('puff', { x: d.x + x, y: d.y + rr(0, 1.2), z: d.z + z, vy: 1.6, size: .12, life: .35, color: '#7dffb8', depth: true, order: 3 }));
      if (t > 18 && t < 106) fx.glow(a.x, a.y + 1, a.z, 2.0, '#0f3d28', .14, 2);
      if (once(100)) fx.spawn('ghost', { x: d.x, y: d.y + 1.2, z: d.z, size: 1, grow: 6, vy: -5, life: .5, alpha: .8, order: 5 });
    },
    slam(c, x, z) { for (let i = 0; i < 14; i++) { const q = i / 14 * TAU; c.fx.spawn('ghost', { x, y: .4, z, vx: Math.cos(q) * 3.4, vz: Math.sin(q) * 3.4, vy: rr(1, 4), size: rr(.4, .9), life: rr(.5, .9), alpha: .85, depth: true, order: 4 }); } c.fx.spawn('ghost', { x, y: 1.2, z, size: 1.2, grow: 2.4, vy: 2, life: .8, alpha: .6, order: 3 }); },
    // Der Angreifer flackert wie ein Geist
    show: t => t < 24 || t > 104 || Math.floor(t / 3) % 3 !== 0,
  },
  dark: {
    tick(c) {
      const { fx, t, a, d, once } = c, h = fx.hole, o = Math.min(1, Math.max(0, (t - 8) / 12)) * Math.min(1, Math.max(0, (62 - t) / 8));
      h.visible = o > 0; if (o > 0) { h.position.set((c.ox + a.x) / 2, .035, (c.oz + a.z) / 2); h.scale.setScalar(3.9 * o); h.material.opacity = 1; h.rotation.z = c.time * 3; }
      if (t > 10 && t < 58) around(c, 1.8, (x, z) => fx.spawn('puff', { x: h.position.x + x, y: .1, z: h.position.z + z, vx: -x * 2.4, vz: -z * 2.4, vy: .4, size: .2, grow: -.3, life: .36, color: '#7b34e0', depth: true, order: 3 }), 2);
      if (t > 44 && t < 60) for (let i = 0; i < 3; i++) fx.spawn('puff', { x: d.x + rr(-.4, .4), y: rr(0, d.y + 1), z: d.z + rr(-.4, .4), size: rr(.25, .5), grow: -.6, vy: 5, life: .35, color: R() < .5 ? '#6a26cc' : '#2a0f55', depth: true, order: 3 });
      for (const at of [59, 64, 69, 74, 79, 84, 89]) if (once(at)) { fx.spawn('slash', { x: d.x, y: d.y + rr(.6, 1.1), z: d.z, size: 2.5, grow: 3, aspect: 1, rot: R() * 3.1, life: .16, order: 6 }); fx.glow(d.x, d.y + .9, d.z, 1.4, '#4a2090', .12); }
      if (t > 84 && t < 111) { const p = c.hand('handR'); fx.glow(p.x, p.y, p.z, 1, '#5a28a0'); fx.spawn('puff', { x: a.x + rr(-.3, .3), y: a.y + rr(.2, 1.4), z: a.z + rr(-.3, .3), vy: 2, size: .24, life: .3, color: '#5a1fb0', depth: true, order: 3 }); }
    },
    slam(c, x, z) { for (let i = 0; i < 30; i++) { const q = i / 30 * TAU, v = rr(2, 6); c.fx.spawn('puff', { x, y: .2, z, vx: Math.cos(q) * v, vz: Math.sin(q) * v, vy: rr(.5, 4), size: rr(.25, .6), grow: -.3, life: rr(.4, .8), color: i % 3 ? '#6a26cc' : '#1a0833', depth: true, order: 3 }); } for (let i = 0; i < 4; i++) c.fx.spawn('slash', { x, y: .7, z, size: 4.4, grow: 5, rot: i * .8, life: .28, order: 6 }); },
    show: t => t < 31 || t > 85, showD: t => t < 33 || t > 44,
  },
};

// ---- Stufe 1 und 3: gleicher Ablauf für alle, Teilchen und Kugel je Element ----
const LOOK = {
  fire: { tex: 'fire', aspect: .7, orb: '#ff6a1f' }, water: { tex: 'water', aspect: .75, orb: '#3aa4ff' }, earth: { tex: 'puff', color: '#c79a6a' }, air: { tex: 'swirl', orb: '#c8f5ea', big: 1.7 },
  bolt: { tex: 'bolt', spin: 6, orb: '#ffe21f' }, ghost: { tex: 'ghost', big: 1.5 }, dark: { tex: 'puff', color: '#7a34e0', orb: '#2a1050' },
};
function emit(c, x, y, z, vx, vy, vz, size, life = .35) { const L = LOOK[c.id]; c.fx.spawn(L.tex, { x, y, z, vx, vy, vz, size: size * (L.big || 1), grow: -size, life, aspect: L.aspect || (L.tex === 'swirl' && R() < .5 ? -1 : 1), rot: L.spin ? R() * 6 : rr(-.3, .3), spin: L.spin || 0, color: L.color, alpha: L.tex === 'swirl' || L.tex === 'ghost' ? .75 : 1, depth: true, order: 3 }); }
const burst = (c, x, y, z, n, v, size, life, up = 1) => { for (let i = 0; i < n; i++) { const q = i / n * TAU + R() * .3, s = v * rr(.5, 1.1); emit(c, x, y, z, Math.cos(q) * s, rr(0, v * .8) * up, Math.sin(q) * s, size * rr(.6, 1.2), life * rr(.6, 1.1)); } };

export const QUICK_FX = {
  tick(c) {
    const { fx, t, d, dx, dz, once } = c, p = c.hand('handR'), hx = p.x, hy = p.y, hz = p.z;
    if (t > 8 && t < 34) { for (let i = 0; i < 2; i++) { const q = R() * TAU, u = rr(-1, 1), r = .75; emit(c, hx + Math.cos(q) * r, hy + u * r, hz + Math.sin(q) * r, -Math.cos(q) * r * 4.5, -u * r * 4.5, -Math.sin(q) * r * 4.5, .26, .18); } fx.glow(hx, hy, hz, .35 + t * .016, c.el.color, .07); }
    if (once(34)) { fx.glow(hx + dx * .3, hy, hz + dz * .3, 2.6, c.el.light, .22); fx.ring(c.a.x, c.a.z, c.el.light, .4, 6, .4); c.shake(.14); burst(c, d.x, d.y + 1, d.z, 12, 4, .4, .4); }
    if (t > 33 && t < 58) for (let i = 0; i < 4; i++) { const w = rr(-.28, .28), h = rr(-.25, .25), u = R(); emit(c, hx + dx * (.3 + u) - dz * w, hy + h, hz + dz * (.3 + u) + dx * w, dx * rr(9, 13), rr(-.4, .6), dz * rr(9, 13), .5, .3); }
    if (t > 36 && t < 66) emit(c, d.x + rr(-.2, .2), d.y + rr(.1, .7), d.z + rr(-.2, .2), 0, 1, 0, .4, .35);
  },
  slam(c, x, z) { burst(c, x, .2, z, 18, 4.5, .45, .5); c.fx.dust(x, z, 10); },
};
export const ULTRA_FX = {
  tick(c) {
    const { fx, t, a, d, dx, dz, once, id } = c, ghost = id === 'ghost', earth = id === 'earth';
    if (once(24)) { fx.ring(a.x, a.z, c.el.light, .4, 11, .6); fx.ring(a.x, a.z, c.el.color, .2, 7, .7); c.shake(.16); burst(c, a.x, .2, a.z, 16, 5, .5, .5); }
    if (t < 50) { for (let i = 0; i < 3; i++) { const q = c.time * 12 + i * 2.1, r = .55; emit(c, a.x + Math.cos(q) * r, a.y + rr(0, 1.6), a.z + Math.sin(q) * r, -Math.sin(q) * 2, 2.5, Math.cos(q) * 2, .42, .32); } if (t > 20) fx.glow(a.x, a.y + .9, a.z, 1.9, c.el.color, .12, 2); }
    // Trommelfeuer: Geschosse vom Angreifer zum Gegner, jeder Treffer platzt auf
    [54, 66, 78, 90, 102].forEach((at, n) => {
      if (once(at - 5)) { const p = c.hand(n % 2 ? 'handL' : 'handR'), k = 11, X = p.x, Y = p.y, Z = p.z; for (let i = 0; i < 9; i++) { const j = k * rr(.7, 1.05); emit(c, X, Y, Z, (d.x - X) * j, (d.y + .9 - Y) * j, (d.z - Z) * j, .55, .11); } }
      if (once(at)) { burst(c, d.x, d.y + .9, d.z, 12, 5, .42, .35); fx.glow(d.x, d.y + .9, d.z, 1.8, c.el.color, .14); c.shake(.08); }
    });
    // Kugel wächst über dem Kopf und fliegt dann auf den Gegner
    const obj = earth ? fx.boulder : fx.orb, on = t > 58 && t < 148; obj.visible = on && !ghost;
    if (on) {
      const g = Math.min(1, (t - 58) / 62), u = t < 131 ? 0 : (t - 131) / 17, q = u * u, size = .3 + g * 2.5, X = a.x + (d.x - a.x) * q, Y = (a.y + 2.75 + g * .55) * (1 - q) + .9 * q, Z = a.z + (d.z - a.z) * q;
      if (earth) { obj.position.set(X, Y, Z); obj.scale.setScalar(size * 1.45); obj.rotation.set(t * .04, t * .05, 0); }
      else if (ghost) fx.spawn('ghost', { x: X, y: Y, z: Z, size: size * 1.35, life: .034, alpha: .95, depth: true, order: 3, rot: Math.sin(t * .15) * .12 });
      else { obj.position.set(X, Y, Z); obj.scale.setScalar(size * (1 + Math.sin(t * .7) * .04)); obj.material.color.set(LOOK[id].orb); obj.material.opacity = id === 'air' ? .65 : 1; }
      fx.glow(X, Y, Z, size * 1.6, id === 'dark' ? '#5a1fb0' : c.el.color, .06, 2);
      for (let i = 0; i < 4; i++) { const e = R() * TAU, h = rr(-1, 1), r = size * .55, k = Math.sqrt(1 - h * h), x = Math.cos(e) * k, z = Math.sin(e) * k; if (u > 0) emit(c, X + x * r, Y + h * r, Z + z * r, -dx * 3, 4, -dz * 3, .75, .35); else emit(c, X + x * (r + 1), Y + h * (r + 1), Z + z * (r + 1), -x * 4.5 - z * 3, -h * 4.5, -z * 4.5 + x * 3, .42, .2); }
      if (t > 112) c.shake(.02);
    }
    if (t > 148 && R() < .8) { const q = R() * TAU, r = rr(0, 2.4); emit(c, d.x + Math.cos(q) * r, .1, d.z + Math.sin(q) * r, 0, rr(1.5, 4), 0, .55, .45); }
  },
  slam(c, x, z) {
    c.fx.orb.visible = c.fx.boulder.visible = false; c.shake(.5);
    for (const [col, s, g, l] of [[c.el.light, .5, 24, .7], [c.el.color, .3, 17, .8], ['#ffffff', .2, 10, .5]]) c.fx.ring(x, z, col, s, g, l);
    c.fx.glow(x, 1, z, 8, c.el.light, .4); burst(c, x, .3, z, 34, 9, .8, .8); burst(c, x, .5, z, 22, 4, .95, 1, 2.2);
    for (let i = 0; i < (c.id === 'earth' ? 14 : 7); i++) { const q = R() * TAU, v = rr(3, 7); c.fx.rock(x + Math.cos(q) * .5, .2, z + Math.sin(q) * .5, Math.cos(q) * v, rr(5, 10), Math.sin(q) * v, rr(.5, 1.3), 1.3); }
    if (c.id === 'bolt') for (let k = 0; k < 7; k++) { const q = k / 7 * TAU, r = k ? 2.2 : 0; for (let i = 0; i < 6; i++) c.fx.spawn('bolt', { x: x + Math.cos(q) * r, y: .45 + i * 1.05, z: z + Math.sin(q) * r, size: 1.5, aspect: R() < .5 ? .8 : -.8, life: rr(.15, .5), order: 5 }); }
    c.fx.dust(x, z, 24, '#c9d6f2', 9);
  },
};
export const sceneFx = (id, level) => level === 1 ? QUICK_FX : level === 3 ? ULTRA_FX : SCENE_FX[id];

// ---- Geschosse und Fliegen ----
export function shotFx(fx, p, x, y, z, el, time) {
  const c = { id: p.el, fx, el }; if (p.kind === 'arrow') { fx.glow(x, y, z, .34, el.color, .05, 4); if (R() < .6) emit(c, x, y, z, 0, .3, 0, .13, .18); return; }
  fx.glow(x, y, z, .95 + Math.sin(time * 40) * .12, el.color, .045, 4); fx.glow(x, y, z, .5, '#ffffff', .045, 5);
  for (let i = 0; i < 2; i++) emit(c, x + rr(-.1, .1), y + rr(-.1, .1), z + rr(-.1, .1), -p.vx * 14 + rr(-.6, .6), rr(-.4, .8), -p.vz * 14 + rr(-.6, .6), .3, .22);
}
export function shotBurst(fx, id, el, x, y, z, big = 1) { const c = { id, fx, el }; fx.glow(x, y, z, 1.7 * big, el.light, .16); for (let i = 0; i < 9 * big; i++) { const q = R() * TAU, h = rr(-1, 1), k = Math.sqrt(1 - h * h), v = rr(1.5, 4) * big; emit(c, x, y, z, Math.cos(q) * k * v, h * v + .6, Math.sin(q) * k * v, .3 * big, .32); } }
export function flyFx(fx, id, el, x, y, z) { const c = { id, fx, el }; for (let i = 0; i < 2; i++) emit(c, x + rr(-.16, .16), y + rr(-.05, .15), z + rr(-.16, .16), 0, -1.8, 0, .26, .26); fx.glow(x, y, z, .75, el.color, .08, 2); }
