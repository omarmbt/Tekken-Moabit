// Tastatur und Touch. Beides ergibt dieselben Eingabe-Bits.
import { IN } from '../sim/fight.js';

const KEYS = {
  KeyA: IN.LEFT, ArrowLeft: IN.LEFT, KeyD: IN.RIGHT, ArrowRight: IN.RIGHT, KeyW: IN.UP, ArrowUp: IN.UP, Space: IN.UP, KeyS: IN.DOWN, ArrowDown: IN.DOWN,
  KeyJ: IN.PUNCH, KeyK: IN.KICK, KeyL: IN.BLOCK, KeyI: IN.SPECIAL,
};
const BTN = { punch: IN.PUNCH, kick: IN.KICK, block: IN.BLOCK, special: IN.SPECIAL };

export class Input {
  constructor(layer) {
    this.keys = new Set(); this.pointers = new Map(); this.latch = 0; this.enabled = false; this.layer = layer;
    this.stick = layer.querySelector('.stick'); this.knob = layer.querySelector('.knob');
    this.buttons = [...layer.querySelectorAll('[data-btn]')].map(el => ({ el, bit: BTN[el.dataset.btn] }));
    addEventListener('keydown', e => {
      if (!this.enabled || !(e.code in KEYS) || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault(); document.body.classList.add('keyboard');
      if (!e.repeat) { this.keys.add(e.code); this.latch |= KEYS[e.code]; }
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
  read() { let b = this.latch; this.latch = 0; for (const k of this.keys) b |= KEYS[k]; for (const p of this.pointers.values()) b |= p.bits; return this.enabled ? b : 0; }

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
      if (d > dead) { const nx = dx / d, ny = dy / d; if (nx > .42) p.bits |= IN.RIGHT; if (nx < -.42) p.bits |= IN.LEFT; if (ny < -.56) p.bits |= IN.UP; if (ny > .56) p.bits |= IN.DOWN; }
      const m = Math.min(d, p.r * .62) / d; p.kx = dx * m; p.ky = dy * m;
    } else {
      let best = null, bd = 1e9;
      for (const b of this.buttons) { const r = b.el.getBoundingClientRect(), d = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) / (r.width / 2); if (d < bd) { bd = d; best = b; } }
      if (best && bd < 1.45) p.bits = best.bit;
      if (first && p.bits && navigator.vibrate) navigator.vibrate(8);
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
