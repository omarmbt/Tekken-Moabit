// Treffer-Effekte: Comic-Sterne, Splitter, Staub, Comic-Wörter und das Leuchten beim Spezialangriff.
import * as THREE from 'three';
import { canvasTexture } from './build.js';

const star = (c, W, points, r1, r2, fill, edge) => {
  c.beginPath(); for (let i = 0; i < points * 2; i++) { const r = (i % 2 ? r2 : r1 * (.82 + .18 * ((i * 7) % 5) / 4)) * W, a = i / points * Math.PI; c.lineTo(W / 2 + Math.cos(a) * r, W / 2 + Math.sin(a) * r); } c.closePath();
  if (edge) { c.strokeStyle = edge; c.lineWidth = W * .035; c.lineJoin = 'round'; c.stroke(); } c.fillStyle = fill; c.fill();
};
const word = (t, col) => canvasTexture(384, 192, (c, W, H) => {
  c.translate(W / 2, H / 2); c.rotate(-.1); c.font = 'italic 900 128px "Barlow Condensed"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  c.strokeStyle = '#17121f'; c.lineWidth = 34; c.strokeText(t, 4, 6, W - 50); c.strokeStyle = '#fff3dc'; c.lineWidth = 14; c.strokeText(t, 0, 0, W - 50); c.fillStyle = col; c.fillText(t, 0, 0, W - 50);
});

export class Effects {
  constructor(scene) {
    this.scene = scene; this.live = []; this.free = {};
    const T = (d, s = 256) => canvasTexture(s, s, d);
    this.tex = {
      hit: T((c, W) => { star(c, W, 9, .47, .2, '#ff7a2f', '#17121f'); star(c, W, 9, .35, .15, '#ffd21f'); star(c, W, 8, .2, .1, '#ffffff'); }),
      block: T((c, W) => { star(c, W, 8, .44, .22, '#4fc3ff', '#17121f'); star(c, W, 8, .28, .14, '#ffffff'); }),
      shard: T((c) => { c.fillStyle = '#17121f'; c.beginPath(); c.moveTo(2, 32); c.lineTo(32, 8); c.lineTo(62, 32); c.lineTo(32, 56); c.fill(); c.fillStyle = '#ffe04a'; c.beginPath(); c.moveTo(12, 32); c.lineTo(32, 17); c.lineTo(52, 32); c.lineTo(32, 47); c.fill(); }, 64),
      dust: T((c) => { c.fillStyle = '#17121f'; c.beginPath(); c.arc(64, 64, 52, 0, 7); c.fill(); c.fillStyle = '#d9c3cf'; c.beginPath(); c.arc(64, 64, 45, 0, 7); c.fill(); }, 128),
      glow: T((c) => { const g = c.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(.3, 'rgba(255,220,60,.9)'); g.addColorStop(1, 'rgba(255,90,20,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }, 128),
      flame: T((c) => {
        const f = (k, col, dy) => { c.fillStyle = col; c.beginPath(); c.moveTo(64, 8 + dy); c.bezierCurveTo(64 + 14 * k, 40, 64 + 46 * k, 58, 64 + 40 * k, 90); c.bezierCurveTo(64 + 30 * k, 124, 64 - 30 * k, 124, 64 - 40 * k, 90); c.bezierCurveTo(64 - 44 * k, 66, 64 - 16 * k, 54, 64, 8 + dy); c.fill(); };
        f(1.12, '#8f1a2c', 0); f(.94, '#ff5a1f', 8); f(.62, '#ffb21f', 34); f(.34, '#fff6c4', 60);
      }, 128),
      ring: T((c) => { c.lineWidth = 26; c.strokeStyle = '#ff5a1f'; c.beginPath(); c.arc(128, 128, 108, 0, 7); c.stroke(); c.lineWidth = 11; c.strokeStyle = '#ffe04a'; c.beginPath(); c.arc(128, 128, 108, 0, 7); c.stroke(); }),
      hook: word('BÄM!', '#e5383b'), high: word('ZACK!', '#ffd21f'), spin: word('WUMMS!', '#2f9dff'), special: word('KAWUMM!', '#ff7a2f'), ko: word('PATSCH!', '#e5383b'), slam: word('BOOOM!', '#ffd21f'),
    };
  }
  spawn(tex, o) {
    const add = tex === 'glow', pool = this.free[add] ||= [];
    const s = pool.pop() || new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, fog: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
    s.material.map = this.tex[tex]; s.material.depthTest = !!o.depth; s.position.set(o.x, o.y, o.z ?? .45); s.renderOrder = o.order ?? 5; s.material.rotation = o.rot || 0;
    this.scene.add(s);
    this.live.push({ s, add, t: 0, life: .25, vx: 0, vy: 0, g: 0, size: .5, grow: 0, aspect: 1, spin: 0, ...o });
  }
  hit(e, facing) {
    const k = .36 + e.power * .034, r = Math.random;
    this.spawn('hit', { x: e.x, y: e.y, size: k, grow: 1.6, life: .15, rot: r() * 6 });
    const n = 4 + Math.round(e.power * .6);
    for (let i = 0; i < n; i++) { const a = (r() - .5) * 2.4, v = 2 + r() * 4; this.spawn('shard', { x: e.x, y: e.y, vx: Math.cos(a) * v * facing, vy: Math.sin(a) * v + 1.4, g: 11, size: .09 + r() * .1, life: .3 + r() * .22, rot: r() * 6, spin: 12 }); }
    const w = e.quiet ? null : e.ko ? 'ko' : this.tex[e.move] ? e.move : null;
    if (w) this.spawn(w, { x: e.x + facing * .25, y: Math.min(e.y + .6, 1.95), size: .56, aspect: 2, grow: .35, life: .62, vy: .5, order: 7, pop: true });
  }
  block(e) { this.spawn('block', { x: e.x, y: e.y, size: .46, grow: 1.3, life: .15, rot: Math.random() * 6 }); }
  dust(x, n = 5, dir = 0) { for (let i = 0; i < n; i++) { const a = Math.random() - .5; this.spawn('dust', { x: x + a * .5, y: .07, z: .3 + Math.random() * .3, vx: a * 3 - dir * 1.4, vy: .5 + Math.random() * .5, size: .12 + Math.random() * .12, grow: .5, life: .3 + Math.random() * .15, order: 4 }); } }
  flame(x, y, z, size, vx = 0, vy = 1.6, life = .42) { const r = Math.random; this.spawn('flame', { x, y, z, size: size * (.7 + r() * .6), vx: vx + (r() - .5) * .8, vy: vy * (.7 + r() * .6), grow: -size * 1.5, life: life * (.7 + r() * .6), rot: (r() - .5) * .5, aspect: .7, depth: true, order: 3 }); }
  // Feuerwirbel um eine Achse, von unten bis zur Höhe top
  column(x, top, time) {
    for (let i = 0; i < 3; i++) { const u = Math.random(), a = time * 15 + u * 9 + i * 2.1, r = .28 + u * .3; this.flame(x + Math.cos(a) * r, .1 + u * top, Math.sin(a) * r - .12, Math.sin(a) > .2 ? .34 : .66, -Math.sin(a) * 1.4, 3.2, .36); }
    this.spawn('glow', { x, y: .3 + Math.random() * top, z: -.4, size: 1.3, grow: -1.5, life: .2, order: 2 });
  }
  slam(x) {
    this.spawn('glow', { x, y: .5, size: 5, grow: -4, life: .4, order: 6 });
    this.spawn('ring', { x, y: .1, size: .5, grow: 7, aspect: 3.6, life: .5, order: 4 }); this.spawn('ring', { x, y: .1, size: .2, grow: 4.5, aspect: 3.6, life: .55, order: 4 });
    this.spawn('hit', { x, y: .5, size: 1.1, grow: 3, life: .2, rot: 1 });
    this.spawn('slam', { x, y: 1.75, size: 1.05, aspect: 2, grow: .3, life: 1, vy: .25, order: 8, pop: true });
    for (let i = 0; i < 34; i++) { const u = (i / 33 - .5) * 2; this.flame(x + u * .5, .15, .5 - Math.random(), .8 - Math.abs(u) * .2, u * 5.5, 4.6 * (1.1 - Math.abs(u)), .7); }
    this.dust(x, 12);
  }
  trail(p, big) { this.spawn('glow', { x: p.x, y: p.y, z: p.z, size: big ? .7 : .42, grow: -1.4, life: .16, order: 6 }); }
  update(dt) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i], m = p.s.material; p.t += dt;
      if (p.t >= p.life) { this.scene.remove(p.s); this.free[p.add].push(p.s); this.live.splice(i, 1); continue; }
      p.vy -= p.g * dt; p.s.position.x += p.vx * dt; p.s.position.y = Math.max(.04, p.s.position.y + p.vy * dt); m.rotation += p.spin * dt;
      const k = p.t / p.life, pop = p.pop ? Math.min(1, p.t * 12) * (1 + .35 * Math.max(0, 1 - p.t * 7)) : 1, sz = Math.max(.01, (p.size + p.grow * p.t) * pop);
      p.s.scale.set(sz * p.aspect, sz, 1); m.opacity = k > .6 ? (1 - k) / .4 : 1;
    }
  }
}
