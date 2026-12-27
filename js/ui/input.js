// Tastatur und Touch. Beides ergibt dieselben Eingabe-Bits. yaw = Blickrichtung der Kamera, damit "hoch" immer ins Bild hinein führt.
import { IN, dirBits } from '../sim/fight.js';

const KEYS = { KeyJ: IN.PUNCH, KeyK: IN.KICK, KeyL: IN.BLOCK, KeyI: IN.SPECIAL, KeyU: IN.KI, Space: IN.JUMP, KeyC: IN.DODGE, ShiftLeft: IN.DODGE };
const MOVE = { KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0], KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1] };
const BTN = { punch: IN.PUNCH, kick: IN.KICK, block: IN.BLOCK, special: IN.SPECIAL, jump: IN.JUMP, dodge: IN.DODGE, ki: IN.KI };

import { buzz } from './settings.js';
export class Input {
  constructor(layer) {
    this.keys = new Set(); this.pointers = new Map(); this.latch = 0; this.enabled = false; this.yaw = 0; this.layer = layer;
    this.stick = layer.querySelector('.stick'); this.knob = layer.querySelector('.knob');
    this.buttons = [...layer.querySelectorAll('[data-btn]')].map(el => ({ el, bit: BTN[el.dataset.btn] }));
    addEventListener('keydown', e => {
      if (!this.enabled || !(e.code in KEYS || e.code in MOVE) || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault(); document.body.classList.add('keyboard');
      if (!e.repeat) { this.keys.add(e.code); this.latch |= KEYS[e.code] || 0; }
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => this.clear());
    document.addEventListener('visibilitychange', () => this.clear());
    layer.addEventListener('pointerdown', e => this.down(e));
    layer.addEventListener('pointermove', e => this.move(e));
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) layer.addEventListener(t, e => this.up(e));
    for (const t of ['touchstart', 'touchmove', 'contextmenu']) layer.addEventListener(t, e => e.preventDefault(), { passive: false });
  }
  clear() { this.keys.clear(); this.pointers.clear(); this.latch = 0; this.draw(); }
  // Ein kurzer Tipper zwischen zwei Schritten geht nicht verloren.
  read() {
    let b = this.latch, x = 0, y = 0; this.latch = 0;
    for (const k of this.keys) { b |= KEYS[k] || 0; if (MOVE[k]) { x += MOVE[k][0]; y += MOVE[k][1]; } }
    for (const p of this.pointers.values()) { b |= p.bits; if (p.dx || p.dy) { x = p.dx; y = p.dy; } }
    if (!this.enabled) return 0;
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    if (Math.abs(y) > Math.abs(x) * 1.25 && y) b |= y < 0 ? IN.UP : IN.DOWN; // hoch/runter im Bild, für Richtungsangriffe
    return b | dirBits(x * c + y * s, -x * s + y * c);
  }

  down(e) {
    if (e.pointerType === 'touch') document.body.classList.remove('keyboard');
    try { this.layer.setPointerCapture(e.pointerId); } catch { /* egal */ }
    const p = { side: e.clientX < innerWidth * .45 ? 'stick' : 'btn', bits: 0 };
    if (p.side === 'stick') { const r = this.stick.getBoundingClientRect(); p.cx = r.left + r.width / 2; p.cy = r.top + r.height / 2; p.r = r.width / 2; }
    this.pointers.set(e.pointerId, p); this.track(p, e, true);
  }
  move(e) { const p = this.pointers.get(e.pointerId); if (p) this.track(p, e, false); }
  up(e) { if (this.pointers.delete(e.pointerId)) this.draw(); }
  track(p, e, first) {
    const old = p.bits; p.bits = 0;
    if (p.side === 'stick') {
      const dx = e.clientX - p.cx, dy = e.clientY - p.cy, d = Math.hypot(dx, dy) || 1, dead = p.r * .24;
      p.dx = d > dead ? dx / d : 0; p.dy = d > dead ? dy / d : 0;
      const m = Math.min(d, p.r * .62) / d; p.kx = dx * m; p.ky = dy * m;
    } else {
      let best = null, bd = 1e9;
      for (const b of this.buttons) { const r = b.el.getBoundingClientRect(), d = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) / (r.width / 2); if (d < bd) { bd = d; best = b; } }
      if (best && bd < 1.45) p.bits = best.bit;
      if (first && p.bits) buzz(8);
    }
    this.latch |= p.bits & ~old; this.draw();
  }
  draw() {
    let bits = 0, k = null; for (const p of this.pointers.values()) { bits |= p.bits; if (p.side === 'stick') k = p; }
    this.knob.style.transform = k ? `translate(${k.kx}px,${k.ky}px)` : '';
    this.stick.classList.toggle('on', !!k);
    for (const b of this.buttons) b.el.classList.toggle('on', !!(bits & b.bit));
  }
}
