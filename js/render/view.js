// Verbindet Kampfzustand und 3D-Szene: Kamera, Figuren, Effekte, automatische Qualitätsanpassung.
import * as THREE from 'three';
import { FIGHTERS } from '../data/fighters.js';
import { MOVES } from '../data/moves.js';
import { FighterView } from './fighter.js';
import { buildArena } from './arena.js';
import { Effects } from './fx.js';

export class View {
  constructor(canvas, state) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(30, 2, .1, 80);
    this.arena = buildArena(this.scene); this.fx = new Effects(this.scene);
    this.views = state.f.map(f => new FighterView(this.scene, FIGHTERS[f.id]));
    this.cx = 0; this.dist = 8; this.shake = 0; this.zoom = 0; this.lift = 0; this.time = 0; this.quality = Math.min(devicePixelRatio || 1, 2);
    this.slow = 0; this.samples = 0; this.v = new THREE.Vector3(); this.trailT = 0;
    this.resize(); addEventListener('resize', () => this.resize());
  }
  resize() {
    const w = innerWidth, h = innerHeight;
    this.r.setPixelRatio(this.quality); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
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
    const f = s.f[e.who];
    if (e.type === 'hit') { this.fx.hit(e, f.facing); this.views[1 - e.who].hitFlash(e.power); if (e.power >= 9) this.shake = Math.max(this.shake, e.power * .0075); if (e.move === 'special' || e.ko) this.zoom = 1; }
    else if (e.type === 'block') this.fx.block(e);
    else if (e.type === 'land') { this.fx.dust(f.x, e.hard ? 9 : 4); if (e.hard) this.shake = Math.max(this.shake, .05); }
    else if (e.type === 'jump') this.fx.dust(f.x, 3);
    else if (e.type === 'dash') this.fx.dust(f.x, 3, Math.sign(f.vx));
  }
  render(s, prev, alpha, dt, animDt = dt) {
    this.time += animDt;
    const pos = s.f.map((f, i) => ({ x: prev[i].x + (f.x - prev[i].x) * alpha, y: prev[i].y + (f.y - prev[i].y) * alpha }));
    s.f.forEach((f, i) => {
      const hurt = s.stop > 0 && (f.state === 'hit' || f.state === 'airhit' || f.state === 'bstun');
      this.views[i].update(f, pos[i].x, pos[i].y, s.stop > 0 ? 0 : alpha, this.time + i, animDt, hurt ? Math.sin(this.time * 150) * .028 : 0);
      if (f.state === 'attack' && MOVES[f.move].fx && f.sf < MOVES[f.move].start + 8) { this.trailT -= dt; if (this.trailT <= 0) { this.trailT = .016; this.fx.trail(this.views[i].limbPosition('handR', this.v), f.sf > 12); } }
    });
    this.fx.update(dt);

    const tan = Math.tan(this.cam.fov * Math.PI / 360), span = Math.abs(pos[0].x - pos[1].x) + 4.1;
    const top = Math.max(pos[0].y, pos[1].y);
    const want = Math.max((3.0 + Math.max(0, top - .3) * .7) / (2 * tan), span / (2 * tan * this.cam.aspect)), k = 1 - Math.exp(-dt * 6);
    this.dist += (want - this.dist) * k; this.cx += ((pos[0].x + pos[1].x) / 2 - this.cx) * (1 - Math.exp(-dt * 8));
    this.lift += (top * .62 - this.lift) * (1 - Math.exp(-dt * 10));
    this.zoom = Math.max(0, this.zoom - dt * 2.2); this.shake *= Math.exp(-dt * 9);
    const d = this.dist * (1 - .07 * this.zoom), h = 2 * tan * d, t = this.time * 60;
    const sx = Math.sin(t * 1.9) * this.shake, sy = Math.sin(t * 2.7) * this.shake;
    const look = h * .29 + this.lift;
    this.cam.position.set(this.cx + sx, look + .32 + sy, d); this.cam.lookAt(this.cx + sx * .5, look + sy, 0);
    this.arena.update(this.time, this.cx);
    this.r.render(this.scene, this.cam);
  }
}
