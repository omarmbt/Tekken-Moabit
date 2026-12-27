// Verbindet Kampfzustand und 3D-Szene: Kamera, Figuren, Effekte, automatische Qualitätsanpassung.
import * as THREE from 'three';
import { FIGHTERS } from '../data/fighters.js';
import { ELEMENTS } from '../data/elements.js';
import { MOVES } from '../data/moves.js';
import { FighterView } from './fighter.js';
import { buildArena } from './arena.js';
import { Effects } from './fx.js';
import { SCENE_FX } from './scenes.js';

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export class View {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(34, 2, .1, 120);
    this.arena = buildArena(this.scene); this.fx = new Effects(this.scene);
    // Verdunkelt bei Spezialangriffen alles hinter den Kämpfern, dazu Licht in der Farbe des Elements
    this.dim = new THREE.Mesh(new THREE.PlaneGeometry(120, 80), new THREE.MeshBasicMaterial({ color: '#0d0820', transparent: true, opacity: 0, depthWrite: false, fog: false })); this.dim.renderOrder = 1; this.dim.visible = false; this.scene.add(this.dim);
    this.lamp = new THREE.PointLight('#ff7a2f', 0, 9, 1.4); this.scene.add(this.lamp);
    this.views = [null, null]; this.ids = ['', '']; this.time = 0; this.quality = Math.min(devicePixelRatio || 1, 2); this.slow = this.samples = 0; this.v = new THREE.Vector3(); this.menu = null;
    this.home(); this.resize(); addEventListener('resize', () => this.resize());
  }
  home() { this.yaw = 0; this.cx = this.cz = 0; this.dist = 6; this.shake = this.zoom = this.lift = this.cine = 0; this.cam2 = { yaw: 0, d: 5, x: 0, y: 1, z: 0 }; this.fxT = this.auraT = this.lastT = 0; this.lamp.intensity = 0; this.fx.clear(); }
  // Figuren passend zum Zustand aufbauen, nur wenn sich etwas geändert hat
  cast(s) {
    s.f.forEach((f, i) => { const id = f.id + f.el; if (this.ids[i] === id) return; this.views[i]?.dispose(); this.views[i] = new FighterView(this.scene, FIGHTERS[f.id], ELEMENTS[f.el]); this.ids[i] = id; });
  }
  resize() {
    const w = innerWidth, h = innerHeight;
    this.r.setPixelRatio(this.quality); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
  }
  // Kleine Porträts für die Auswahl
  portraits(size = 128) {
    const out = {}, bg = this.scene, sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, .1, 20), r = this.r;
    sc.add(new THREE.HemisphereLight('#ffffff', '#8a7aa8', 2)); const l = new THREE.DirectionalLight('#fff0d8', 2.2); l.position.set(2, 3, 3); sc.add(l);
    r.setPixelRatio(1); r.setSize(size, size, false); r.setClearColor(0, 0);
    const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
    for (const [id, data] of Object.entries(FIGHTERS)) {
      const v = new FighterView(sc, data, ELEMENTS.fire); v.update({ state: 'hero', sf: 0, fx: .5, fz: .866, vx: 0, vy: 0, vz: 0 }, { x: 0, y: 0, z: 0 }, 0, 0, 1, 0, 0, 'fire');
      const h = v.nodes.hd.getWorldPosition(this.v); cam.position.set(h.x, h.y + .05, h.z + 2.1); cam.lookAt(h.x, h.y - .04, h.z);
      r.setClearColor(data.look.topDark, 1); r.render(sc, cam); g.drawImage(r.domElement, 0, 0, size, size); out[id] = c.toDataURL('image/jpeg', .9); v.dispose();
    }
    r.setClearColor(0, 1); this.resize(); void bg; return out;
  }
  // Läuft es zu langsam, wird die Auflösung schrittweise gesenkt, zuletzt der Schatten abgeschaltet.
  watch(dt) {
    if (dt > .2) return;
    this.slow += dt; if (++this.samples < 90) return;
    const avg = this.slow / this.samples; this.slow = this.samples = 0;
    if (avg < .0205) return;
    if (this.quality > 1) { this.quality = Math.max(1, this.quality - .35); this.resize(); }
    else if (this.r.shadowMap.enabled) { this.arena.sun.castShadow = false; this.r.shadowMap.enabled = false; }
  }
  event(e, s) {
    const f = s.f[e.who], el = ELEMENTS[f.el];
    if (e.type === 'hit') { this.fx.hit(e, f, el); this.views[1 - e.who].hitFlash(e.power); if (e.power >= 9) this.shake = Math.max(this.shake, e.power * .006); if (e.move === 'special' || e.ko) this.zoom = 1; }
    else if (e.type === 'slam') {
      this.fx.glow(e.x, .6, e.z, 5, el.light, .4); this.fx.ring(e.x, e.z, el.light, .5, 9, .5); this.fx.ring(e.x, e.z, el.color, .2, 6, .6);
      SCENE_FX[e.id].slam(this.ctx, e.x, e.z); this.shake = .3;
      this.fx.spawn('word_' + e.id, { x: e.x, y: 1.75, z: e.z, size: 1, aspect: 2, grow: .3, life: 1, vy: .25, order: 8, pop: true });
    }
    else if (e.type === 'block') this.fx.block(e);
    else if (e.type === 'fence') { this.arena.rattle(e.x, e.z); this.shake = Math.max(this.shake, .05); }
    else if (e.type === 'land') { this.fx.dust(f.x, f.z, e.hard ? 9 : 4); if (e.hard) this.shake = Math.max(this.shake, .05); }
    else if (e.type === 'jump' || e.type === 'dash') this.fx.dust(f.x, f.z, 3);
  }
  aura(i, f, amount = 1) { const p = this.views[i].limbPosition('handR', this.v), el = ELEMENTS[f.el], tex = { fire: 'fire', water: 'water', bolt: 'bolt', ghost: 'puff', dark: 'puff', earth: 'puff', air: 'swirl' }[f.el]; this.fx.spawn(tex, { x: p.x, y: p.y + .04, z: p.z, vy: .8, size: .22 * amount, grow: -.3, life: .3, aspect: tex === 'fire' || tex === 'water' ? .7 : 1, rot: tex === 'bolt' ? Math.random() * 6 : 0, color: tex === 'puff' ? el.color : undefined, order: 5 }); }

  cinema(s, pos, dt, alpha) {
    const on = !!s.cine, c = this.cam2;
    this.cine = on ? Math.min(1, this.cine + dt * 5) : Math.max(0, this.cine - dt * 2);
    this.dim.visible = this.cine > 0; this.lamp.intensity *= Math.exp(-dt * 6);
    this.auraT -= dt;
    if (this.auraT <= 0) { this.auraT = .06; s.f.forEach((f, i) => { if (f.energy >= MOVES.special.energy && !on && f.state !== 'ko') this.aura(i, f); }); }
    if (!on) { this.lastT = 0; this.fx.hole.visible = false; if (this.wasOn) { this.wasOn = false; this.views.forEach(v => { v.root.visible = true; }); } return; }
    this.wasOn = true;
    const q = s.cine, w = q.who, a = pos[w], d = pos[1 - w], t = q.t + (s.stop ? 0 : alpha), el = ELEMENTS[q.id], S = SCENE_FX[q.id];
    const right = q.fx * Math.cos(this.yaw) - q.fz * Math.sin(this.yaw) >= 0 ? 1 : -1;
    // Einstellungen: nah am Einschlag, Aufstieg von unten, Luftkampf, Totale beim Aufprall
    const shot = t < 24 ? [.5, 3.7, 1.2] : t < 58 ? [-.3, 5.0, .95] : t < 99 ? [.45 - (t - 58) * .014, 4.6, .95] : [.12, 6.8, 1.1], bolt = ['bolt', 'dark', 'earth'].includes(q.id);
    const mix = bolt ? .82 : .6, dy = Math.max(0, d.y), ay = Math.max(0, a.y);
    const goal = { yaw: shot[0] * right, d: shot[1] + (bolt && t > 24 && t < 99 ? .9 : 0), x: a.x * (1 - mix) + d.x * mix, z: a.z * (1 - mix) + d.z * mix, y: (t < 38 ? dy * .72 : t < 99 ? ay * (1 - mix) + dy * mix : dy * .7 + ay * .1) + shot[2] };
    const k = this.cine < .25 ? 1 : 1 - Math.exp(-dt * (t > 99 ? 14 : 9)); for (const n in goal) c[n] += (goal[n] - c[n]) * k;
    this.lamp.color.set(el.color); this.lamp.position.set(d.x + Math.sin(this.yaw) * 1.2, dy + .8, d.z + Math.cos(this.yaw) * 1.2); this.lamp.intensity = 9 + Math.sin(this.time * 41) * 2.5;
    this.views[w].root.visible = !S.show || S.show(t); this.views[1 - w].root.visible = !S.showD || S.showD(t);
    const last = this.lastT; this.lastT = t;
    this.ctx = { fx: this.fx, t, a, d, time: this.time, yaw: this.yaw, rx: this.fx.rx, rz: this.fx.rz, dx: q.fx, dz: q.fz, ox: q.ox, oz: q.oz, hand: n => this.views[w].limbPosition(n, this.v), once: at => last < at && t >= at, shake: v => { this.shake = Math.max(this.shake, v); } };
    this.fxT += dt; let n = 0;
    if (s.stop > 0) this.fxT = 0;
    while (this.fxT > 0 && n++ < 3) { this.fxT -= 1 / 60; S.tick(this.ctx); this.ctx.once = () => false; }
  }

  render(s, prev, alpha, dt, animDt = dt) {
    this.time += animDt; this.cast(s);
    const pos = s.f.map((f, i) => ({ x: prev[i].x + (f.x - prev[i].x) * alpha, y: prev[i].y + (f.y - prev[i].y) * alpha, z: prev[i].z + (f.z - prev[i].z) * alpha })), [A, B] = pos;
    // Die Kamera dreht sich sanft mit, sodass man den Kampf immer von der Seite sieht
    const dx = B.x - A.x, dz = B.z - A.z, sep = Math.hypot(dx, dz), slow = s.cine ? 0 : 1;
    if (sep > .3 && slow) {
      let want = Math.atan2(-dz, dx); if (Math.cos(want - this.yaw) < 0) want += Math.PI;
      const diff = wrap(want - this.yaw); this.yaw = wrap(this.yaw + diff * (1 - Math.exp(-dt * 3.2)));
    }
    if (!s.cine) this.views.forEach((v, i) => { v.root.visible = !this.menu || this.menu.mode === 'title' || this.menu.mode === 'p' + (i + 1); });
    this.fx.rx = Math.cos(this.yaw); this.fx.rz = -Math.sin(this.yaw);
    s.f.forEach((f, i) => {
      const hurt = s.stop > 0 && ['hit', 'airhit', 'bstun', 'cineD'].includes(f.state);
      this.views[i].update(this.menu && this.menu.mode !== 'title' ? { ...f, state: 'hero' } : f, pos[i], s.stop > 0 ? 0 : alpha, this.time + i, animDt, hurt ? Math.sin(this.time * 150) * .028 : 0, this.yaw, s.cine ? s.cine.id : f.el);
      if (f.state === 'attack' && MOVES[f.move].fx && f.sf < MOVES[f.move].start + 8) { const p = this.views[i].limbPosition('handR', this.v), el = ELEMENTS[f.el]; this.fx.glow(p.x, p.y, p.z, f.sf > 12 ? .8 : .5, el.color); this.aura(i, f, 1.8); }
    });
    this.cinema(s, pos, dt, alpha); this.fx.update(dt);

    const tan = Math.tan(this.cam.fov * Math.PI / 360), top = Math.max(A.y, B.y, 0);
    const want = Math.min(12, Math.max((2.95 + Math.max(0, top - .3) * .7) / (2 * tan), (sep + 4.5) / (2 * tan * this.cam.aspect))), k = 1 - Math.exp(-dt * 6), ck = 1 - Math.exp(-dt * 8);
    this.dist += (want - this.dist) * k; this.cx += ((A.x + B.x) / 2 - this.cx) * ck; this.cz += ((A.z + B.z) / 2 - this.cz) * ck;
    this.lift += (top * .62 - this.lift) * (1 - Math.exp(-dt * 10)); this.zoom = Math.max(0, this.zoom - dt * 2.2); this.shake *= Math.exp(-dt * 9);
    const d = this.dist * (1 - .07 * this.zoom), h = 2 * tan * d, t = this.time * 60, sx = Math.sin(t * 1.9) * this.shake, sy = Math.sin(t * 2.7) * this.shake;
    const look = h * .275 + this.lift, P = this.cam.position, T = this.target ||= new THREE.Vector3(), up = .9 + d * .1;
    const sn = Math.sin(this.yaw), cs = Math.cos(this.yaw);
    P.set(this.cx + sn * d + cs * sx, look + up + sy, this.cz + cs * d - sn * sx); T.set(this.cx + cs * sx * .5, look + sy, this.cz - sn * sx * .5);
    let dimYaw = this.yaw;
    if (this.cine > .001) { // Kamerafahrt der Szene einblenden
      const c = this.cam2, e = this.cine * this.cine * (3 - 2 * this.cine), y = this.yaw + c.yaw; dimYaw = this.yaw + c.yaw * e;
      P.lerp(this.v.set(c.x + Math.sin(y) * c.d + cs * sx, c.y + .25 + sy, c.z + Math.cos(y) * c.d - sn * sx), e); T.lerp(this.v.set(c.x + cs * sx * .5, c.y + sy, c.z - sn * sx * .5), e);
    }
    if (this.menu) { // Menü: Kamera zeigt die gewählte Figur von vorn oder kreist um den Platz
      const m = this.menu; m.k = Math.min(1, (m.k || 0) + dt * 3);
      if (m.mode === 'title') { const y = this.time * .07 + .5; P.set(Math.sin(y) * 6.3, 2.5, Math.cos(y) * 4.9); T.set(-Math.sin(y) * 2, 1.4, -Math.cos(y) * 2); }
      else { const i = m.mode === 'p2' ? 1 : 0, f = s.f[i], y = Math.atan2(f.fx, f.fz) + (i ? -.42 : .42), off = m.off || 0; P.set(pos[i].x + Math.sin(y) * 4.1, 1.35, pos[i].z + Math.cos(y) * 4.1); T.set(pos[i].x, .98, pos[i].z); const ox = Math.cos(y) * off, oz = -Math.sin(y) * off; P.x += ox; P.z += oz; T.x += ox; T.z += oz; }
    }
    // Kamera bleibt vor den Häuserfronten
    P.x = Math.max(-16.6, Math.min(16.6, P.x)); P.z = Math.max(-15.2, Math.min(15.2, P.z)); this.cam.lookAt(T);
    if (this.dim.visible) { this.dim.material.opacity = this.cine * (s.cine?.id === 'dark' ? .82 : .62); this.dim.rotation.y = dimYaw; this.dim.position.set(T.x - Math.sin(dimYaw) * 2.6, 12, T.z - Math.cos(dimYaw) * 2.6); }
    this.arena.update(this.time, animDt, this.cx, this.cz, this.yaw, P, s.f.map((f, i) => ({ ...pos[i], speed: Math.hypot(f.vx, f.vz) + (f.state === 'attack' ? .05 : 0) })));
    this.r.render(this.scene, this.cam);
  }
}
