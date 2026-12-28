// Ansager und Schiedsrichter. Nur Optik: beide lesen den Kampf, verändern ihn nie, blocken nichts und stehen auf jedem Gerät woanders.
// Der Schiedsrichter bleibt immer hinter dem Kampf (von der Kamera aus) und weicht aus, wenn es eng wird. Der Ansager eröffnet in der Mitte und steht danach am Rand.
import * as THREE from 'three';
import { FighterView } from './fighter.js';
import { cleanLook } from '../data/looks.js';
import { ELEMENTS } from '../data/elements.js';
import { MOVES, heavyOf } from '../data/moves.js';
import { merge, toon, cyl, blob } from './build.js';
import { GROUND } from './crater.js';
import { CAGE } from './arena.js';
import { sceneOf } from '../sim/fight.js';

const HOST = { ...cleanLook({ sex: 'm', tall: .75, muscle: .3, broad: .45, fat: .1, skin: '#a8704b', hair: '#15100f', smile: 2, main: '#5a1fa0', second: '#e2b13c' }), crew: 'ansager', outfit: 'anzug', extra: ['fade', 'fade_oben', 'brille', 'bart_kurz'] };
const REF = { ...cleanLook({ sex: 'm', tall: .4, muscle: .5, broad: .4, fat: .15, skin: '#e5b088', hair: '#3a2418', smile: 0, main: '#15141b', second: '#f4f4f0' }), crew: 'schiri', outfit: 'schiri', extra: ['fade', 'schnurrbart'] };
// Ausweichen: len Schritte, lift Sprunghöhe, way Weg in Metern, side seitlich statt weg. salto nutzt den Rückwärtssalto der Kämpfer
const STUNTS = { matrix: { len: 44, lift: 0, way: 0 }, duckt: { len: 31, lift: 0, way: 0 }, spagat: { len: 28, lift: .5, way: 0 }, rad: { len: 34, lift: .3, way: 1.7, side: true }, dreht: { len: 28, lift: 0, way: .9, side: true }, salto: { len: 27, lift: .3, way: 1.5 } };
const BOX = { x: CAGE.x - 1, z: CAGE.z - .8 }, clamp = (v, m) => Math.max(-m, Math.min(m, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), pick = L => L[Math.floor(Math.random() * L.length)];

class Person {
  constructor(scene, look) { this.v = new FighterView(scene, look, ELEMENTS.fire, 'faust'); this.x = this.z = this.vx = this.vz = 0; this.fx = 0; this.fz = 1; this.act = 'schaut'; this.t = 0; this.stunt = null; this.v.show(false); this.on = false; }
  do(act) { if (this.act !== act) { this.act = act; this.t = 0; } }
  put(x, z) { this.x = x; this.z = z; this.vx = this.vz = 0; this.stunt = null; this.v.first = true; }
  look(x, z, dt, k = 9) { const a = Math.atan2(z - this.z, x - this.x), b = Math.atan2(this.fz, this.fx), n = b + wrap(a - b) * (1 - Math.exp(-dt * k)); this.fx = Math.cos(n); this.fz = Math.sin(n); }
  // Zum Ziel gehen oder laufen und dabei Abstand zu den Kämpfern halten (avoid)
  go(tx, tz, dt, top, avoid) {
    const dx = tx - this.x, dz = tz - this.z, d = Math.hypot(dx, dz), v = d < .12 ? 0 : Math.min(top, d * 2.6); let wx = d > 1e-3 ? dx / d * v : 0, wz = d > 1e-3 ? dz / d * v : 0;
    for (const p of avoid) { const ax = this.x - p.x, az = this.z - p.z, q = Math.hypot(ax, az) || 1e-3; if (q < 1.5) { const k = (1.5 - q) * 4; wx += ax / q * k - az / q * k * .5; wz += az / q * k + ax / q * k * .5; } }
    const e = 1 - Math.exp(-dt * 7); this.vx += (wx - this.vx) * e; this.vz += (wz - this.vz) * e; this.x = clamp(this.x + this.vx * dt, BOX.x); this.z = clamp(this.z + this.vz * dt, BOX.z); return d;
  }
  dodge(name, ax, az) { // ax, az = Richtung, aus der die Gefahr kommt
    const S = STUNTS[name], l = Math.hypot(ax, az) || 1; let wx = -ax / l, wz = -az / l; if (S.side) { const a = [-wz, wx], room = q => BOX.x + BOX.z - Math.abs(this.x + a[0] * q * 2) - Math.abs(this.z + a[1] * q * 2), q = room(1) > room(-1) ? 1 : -1; wx = a[0] * q; wz = a[1] * q; }
    this.stunt = { name, t: 0, wx, wz, ...S }; if (name !== 'spagat') { this.fx = ax / l; this.fz = az / l; } this.stunt.dir = -Math.sign(wx * -this.fz + wz * this.fx) || 1; this.vx = this.vz = 0;
  }
  draw(dt, time, yaw, talk) {
    let S = this.stunt, state = 'crew', move = this.act, sf = this.t += dt * 60, y = 0; const sp = Math.hypot(this.vx, this.vz);
    if (S) { S.t += dt * 60; const u = Math.min(1, S.t / S.len), k = Math.max(0, Math.min(1, (S.t - 3) / (S.len - 9))), w = Math.sin(Math.PI * k) * 1.571 * S.way / ((S.len - 9) / 60) * (k < 1 ? 1 : 0); this.x = clamp(this.x + S.wx * w * dt, BOX.x); this.z = clamp(this.z + S.wz * w * dt, BOX.z); y = Math.sin(Math.PI * k) * S.lift; state = S.name === 'salto' ? 'flip' : 'stunt'; if (['matrix', 'duckt'].includes(S.name)) state = 'crew'; move = S.name; sf = S.t; if (u >= 1) { this.stunt = null; if (S.way || S.name === 'matrix') this.after = S.name; } }
    else if (sp > .35) { state = sp > 2.4 ? 'run' : 'walk'; if (sp > 2.4) { this.fx = this.vx / sp; this.fz = this.vz / sp; } }
    const f = { state, move, sf, fx: this.fx, fz: this.fz, vx: S ? 0 : this.vx / 60, vz: S ? 0 : this.vz / 60, vy: 0, energy: 0, power: 0, weapon: 'faust', stun: 0, jumps: 1, dir: S?.dir, talk };
    this.v.update(f, { x: this.x, y: y - GROUND.at(this.x, this.z) * (1 - Math.min(1, y / .5)), z: this.z }, 0, time, dt, 0, yaw, 'fire');
  }
  show(on) { if (this.on !== on) { this.on = on; this.v.show(on); if (on) this.v.first = true; } }
}

export class Crew {
  constructor(scene) {
    this.host = new Person(scene, HOST); this.ref = new Person(scene, REF); this.people = [this.host, this.ref]; this.cool = 0; this.think = 0; this.luck = []; this.goal = { x: 0, z: -2.4 }; this.live = false; this.ready = Promise.all(this.people.map(p => p.v.ready));
    const m = this.mic = new THREE.Mesh(merge([[cyl(.013, .016, .13, 12), '#16141c', [.03, -.088, 0], [0, 0, -90]], [blob(.031, .031, .031, 1, 10), '#aeb4c4', [.115, -.088, 0]], [cyl(.0185, .0185, .016, 12), '#e2b13c', [.085, -.088, 0], [0, 0, -90]]]), toon({ roughness: .4, metalness: .5 })); this.host.v.nodes.handR.add(m);
  }
  // Gibt es die beiden hier? Nur in echten Kämpfen: nicht im Training, nicht im Straßenkampf, nicht im Menü.
  static fits(s) { return !!s.match && !s.q && !s.free && !s.gym && !s.nocrew; }
  // Kopf des Ansagers im Bild, 0 bis 1 (für die Sprechblase), sonst null
  head(cam) { const H = this.host; if (!H.on || !H.v.nodes?.hd) return null; const p = H.v.nodes.hd.getWorldPosition(this.tmp ||= new THREE.Vector3()); p.y += .2; p.project(cam); return p.z > 1 ? null : { x: (p.x + 1) / 2, y: (1 - p.y) / 2 }; }
  hide() { if (!this.live) return; this.live = false; for (const p of this.people) p.show(false); }
  event(e, s) {
    if (e.type === 'show' || e.type === 'round') this.fresh = true; if (!this.live) return; const R = this.ref, H = this.host, near = (x, z) => Math.hypot(R.x - x, R.z - z);
    if (e.type === 'round') { this.sign = 'trennt'; R.after = null; } if (e.type === 'go') { this.sign = ''; R.do('los'); this.hold = 42; }
    if (e.type === 'gundraw') { H.do('staunt'); this.react = 340; } if ((e.type === 'gunshot' || e.type === 'gunmiss') && !R.stunt) R.dodge('duckt', e.x - R.x, e.z - R.z);
    if (e.type === 'hit' && e.ko) { this.sign = 'aus'; H.do('staunt'); this.react = 90; } if (e.type === 'match') this.sign = 'sieger';
    if (e.type === 'slam' && near(e.x, e.z) < 4.4 && !R.stunt) { R.dodge(pick(['salto', 'rad']), e.x - R.x, e.z - R.z); this.cool = 1.6; }
    if (['cine', 'team', 'rage', 'duel'].includes(e.type) && this.react <= 0) { H.do(e.type === 'rage' ? 'staunt' : 'jubelt'); this.react = 100; }
    if (e.type === 'hit' && !e.ko && e.combo >= 5 && this.react <= 0) { H.do('jubelt'); this.react = 80; }
  }
  // Droht dem Schiedsrichter etwas? Liefert Bewegung und Richtung der Gefahr
  danger(s, pos) {
    const R = this.ref; for (const p of s.shots) { const dx = R.x - p.x, dz = R.z - p.z, v = Math.hypot(p.vx, p.vz) || 1, along = (dx * p.vx + dz * p.vz) / v; if (along > 0 && along < v * 24 && Math.abs(dx * p.vz - dz * p.vx) / v < .7) return [pick(['matrix', 'matrix', 'spagat', 'dreht']), -p.vx, -p.vz]; }
    for (let i = 0; i < s.f.length; i++) {
      const f = s.f[i], dx = R.x - pos[i].x, dz = R.z - pos[i].z, d = Math.hypot(dx, dz) || 1e-3; if (f.out || d > 3.4 || sceneOf(s, i)) continue; const to = (f.vx * dx + f.vz * dz) / d;
      if (f.state === 'airhit' && to > .02 && d < 2.7) return [pick(['rad', 'salto', 'spagat']), -dx, -dz]; if (['run', 'dash', 'flip'].includes(f.state) && to > .03 && d < 1.8) return [pick(['dreht', 'rad']), -dx, -dz];
      if (f.state !== 'attack' || f.sf < 1) this.luck[i] = 0; else { const m = MOVES[f.move], aim = (f.fx * dx + f.fz * dz) / d; if (f.sf < m.start && f.sf > m.start - 12 && (aim > .45 && d < m.reach + 1.5 || heavyOf(m) && d < 2.9 && !this.luck[i])) { this.luck[i] = 1; if (aim > .45 || Math.random() < .5) return [m.level === 'low' ? 'spagat' : pick(m.level === 'high' ? ['matrix', 'duckt'] : ['matrix', 'dreht', 'duckt', 'salto']), -dx, -dz]; } }
    } return null;
  }
  // Bester Platz hinter dem Kampf: frei, nicht vor der Kamera, nicht genau hinter einem Kämpfer
  spot(A, B, pos, yaw, far) {
    const mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2, cx = Math.sin(yaw), cz = Math.cos(yaw), rx = cz, rz = -cx; let best = 1e9, G = this.goal;
    for (const a of [0, .45, -.45, .85, -.85, 1.25, -1.25]) for (const r of far ? [4, 5] : [2.2, 2.9]) {
      const x = mx - (cx * Math.cos(a) + rx * Math.sin(a)) * r, z = mz - (cz * Math.cos(a) + rz * Math.sin(a)) * r, X = clamp(x, BOX.x), Z = clamp(z, BOX.z), back = -((X - mx) * cx + (Z - mz) * cz), sx = (X - mx) * rx + (Z - mz) * rz;
      let c = Math.hypot(X - this.ref.x, Z - this.ref.z) * .22 + Math.max(0, .9 - back) * 5 + Math.abs(a) * .3; for (const p of pos) { const d = Math.hypot(X - p.x, Z - p.z), l = Math.abs(sx - ((p.x - mx) * rx + (p.z - mz) * rz)); c += Math.max(0, 1.9 - d) * 4 + Math.max(0, .5 - l) * .9; } if (c < best) { best = c; G = { x: X, z: Z }; }
    } return G;
  }
  // Platz am Rand, von der Kamera aus hinten. Er läuft am Rand entlang, nie quer durch den Kampf.
  edge(yaw, pos) {
    const H = this.host, ray = a => { const x = Math.cos(a), z = Math.sin(a), k = Math.min(BOX.x / (Math.abs(x) || 1e-6), BOX.z / (Math.abs(z) || 1e-6)); return { x: x * k, z: z * k }; }, mine = Math.atan2(H.z, H.x), base = Math.atan2(-Math.cos(yaw), -Math.sin(yaw)); let best = 1e9, goal = base;
    for (const o of [.42, -.42, .7, -.7]) { const p = ray(base + o); let c = Math.abs(wrap(base + o - mine)) * .6 + Math.abs(o) * .4; for (const q of pos) c += Math.max(0, 3 - Math.hypot(p.x - q.x, p.z - q.z)) * 2; if (c < best) { best = c; goal = base + o; } }
    const inner = Math.hypot(H.x, H.z) < 4, step = wrap(goal - mine); return ray(inner ? goal : mine + Math.max(-.6, Math.min(.6, step)));
  }
  // E = Einlauf (siehe stage in view.js), focus = die beiden Figuren im Bild, lite = schwaches Gerät
  update(s, pos, focus, dt, time, yaw, E, lite, cam) {
    const R = this.ref, H = this.host, fresh = !this.live || this.fresh; this.fresh = false; this.react = (this.react || 0) - dt * 60; this.cool -= dt; this.hold = (this.hold || 0) - dt * 60; const [A, B] = focus, mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2, cx = Math.sin(yaw), cz = Math.cos(yaw);
    if (fresh) { this.live = true; this.sign = s.phase === 'intro' ? 'trennt' : ''; this.react = 0; const e = this.edge(yaw, pos); H.put(...(E ? [0, 0] : [e.x, e.z])); R.put(mx - cx * 2.4, mz - cz * 2.4); R.fx = H.fx = cx; R.fz = H.fz = cz; }
    // ---- Ansager ----
    if (E) {
      if (E.who < 0) { H.vx = H.vz = 0; H.x = H.z = 0; H.look(cam.x, cam.z, dt, 5); H.do(E.t < 150 ? 'redet' : 'gross'); }
      else { if (H.z > -1.5) { H.x = 0; H.z = -1.9; H.vx = H.vz = 0; H.v.first = true; } H.look(pos[E.who].x, pos[E.who].z, dt, 12); H.do(E.t > 122 ? 'jubelt' : 'zeigt'); if (this.who !== E.who) { this.who = E.who; H.t = 0; } }
      H.show(true); R.show(false); R.x = mx - cx * 2.6; R.z = mz - cz * 2.6;
    } else {
      this.who = -1; H.show(!lite || s.f.length < 3); const e = this.edge(yaw, pos), d = H.go(e.x, e.z, dt, 3.6, pos); if (d < .5 || Math.hypot(H.vx, H.vz) < 2.4) H.look(mx, mz, dt); if (this.react <= 0) H.do(this.talk ? 'redet' : 'steht');
      // ---- Schiedsrichter ----
      R.show(true); const over = s.phase === 'over' || s.phase === 'done', won = pos[s.winner], lost = pos.find((p, i) => s.f[i].hp <= 0);
      if (!R.stunt && this.cool <= 0 && !over && !s.gag) { const q = this.danger(s, pos); if (q) { R.dodge(...q); this.cool = 1.5 + Math.random() * 1.6; this.dodged = q[0]; } }
      if (!R.stunt) {
        if ((this.think -= dt) <= 0) { this.think = .35; this.goal = this.sign === 'trennt' ? { x: mx - cx * 1.1, z: mz - cz * 1.1 } : over && this.sign === 'sieger' && won ? { x: won.x - cx * .75, z: won.z - cz * .75 } : over && lost ? { x: lost.x - cx * 1.5, z: lost.z - cz * 1.5 } : this.spot(A, B, pos, yaw, !!sceneOf(s, 0) || s.cines?.length > 0); }
        const calm = over || this.sign === 'trennt', d = R.go(this.goal.x, this.goal.z, dt, over ? 5 : 4.4, calm ? [] : pos), sp = Math.hypot(R.vx, R.vz); if (sp < 2.4) this.sign ? R.look(R.x + cx, R.z + cz, dt) : R.look(mx, mz, dt);
        if (this.sign) R.do(this.sign); else if (this.hold > 0) R.do('los'); else if (R.after && d < 1.2) { if (R.act !== 'staub') { R.do('staub'); this.rest = 44; } if ((this.rest -= dt * 60) <= 0) R.after = null; } else { R.after = null; R.do('schaut'); }
      }
      // Notbremse: steht er doch einmal zwischen Kamera und Kampf, wird er kurz ausgeblendet
      const front = p => { const X = mx - cam.x, Z = mz - cam.z, l = Math.hypot(X, Z) || 1, u = ((p.x - cam.x) * X + (p.z - cam.z) * Z) / l, w = Math.abs((p.x - cam.x) * Z - (p.z - cam.z) * X) / l; return u > -1 && u < l - .35 && w < Math.hypot(A.x - B.x, A.z - B.z) / 2 + .9; }; for (const p of this.people) if (p.on && front(p)) p.show(false);
    }
    for (const p of this.people) if (p.on) { p.v.ink = !lite; p.draw(dt, time + (p === H ? 3 : 0), yaw, p === H && (this.talk || !!E && E.who < 0)); }
  }
}
