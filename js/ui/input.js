// Tastatur und Touch. Beides ergibt dieselben Eingabe-Bits. yaw = Blickrichtung der Kamera, damit "hoch" immer ins Bild hinein führt.
import { IN, dirBits } from '../sim/fight.js';

const KEYS = { KeyJ: IN.PUNCH, KeyK: IN.KICK, KeyL: IN.BLOCK, KeyI: IN.SPECIAL, KeyU: IN.KI, Space: IN.JUMP, KeyC: IN.DODGE, ShiftLeft: IN.DODGE, KeyQ: IN.RUSH, KeyE: IN.FAR, KeyX: IN.QUAKE, KeyT: IN.RISE, KeyG: IN.SINK, KeyF: IN.ROLL, KeyR: 0, Comma: 0, Period: 0, KeyV: IN.ZIEL, KeyB: IN.WECHSEL, KeyN: IN.SIEGEL };
const MOVE = { KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0], KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1] };
const BTN = { punch: IN.PUNCH, kick: IN.KICK, block: IN.BLOCK, special: IN.SPECIAL, jump: IN.JUMP, dodge: IN.DODGE, ki: IN.KI, ziel: IN.ZIEL, wechsel: IN.WECHSEL };

// Ein Daumen genügt: Spezial antippen = großer Angriff (zählt beim Loslassen oder nach HOLD Schritten), drücken und ziehen = Nebenfähigkeit.
// Im Flug stellt der Daumen auf Sprung die Höhe: halten steigt, runterziehen sinkt, loslassen bleibt auf dieser Höhe. flying setzt main.js.
// Ausweichen springt sofort. Wer dabei auf dem Knopf zur Seite wischt (flick), springt dorthin, auch ohne Joystick.
// Offene Welt (frei): Wischen auf freier Fläche dreht die Kamera (dreh, neig), das Auge schaut nur kurz um sich (blick), das Schloss über dem Joystick lässt die Figur allein weiterlaufen (auto = Laufrichtung).
const HOLD = 14, PULL = .34, RAND = 14 /* ganz oben gehört dem Handy */, KAMPF = IN.PUNCH | IN.KICK | IN.BLOCK | IN.SPECIAL | IN.DODGE | IN.KI | IN.RUSH | IN.FAR | IN.QUAKE;
import { buzz, opt } from './settings.js';
export class Input {
  constructor(layer) {
    this.keys = new Set(); this.pointers = new Map(); this.latch = 0; this.enabled = false; this.flying = false; this.yaw = 0; this.layer = layer; this.frei = this.ruhig = false; this.auto = null; this.dreh = this.neig = 0; this.blick = { x: 0, y: 0 }; this.auge = layer.querySelector('#auge'); this.schloss = layer.querySelector('#schloss');
    this.stick = layer.querySelector('.stick'); this.knob = layer.querySelector('.knob');
    this.buttons = [...layer.querySelectorAll('[data-btn]')].map(el => ({ el, bit: BTN[el.dataset.btn] }));
    addEventListener('keydown', e => {
      if (!this.enabled || !(e.code in KEYS || e.code in MOVE) || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault(); document.body.classList.add('keyboard');
      if (e.code in MOVE) this.auto = null; if (!e.repeat && e.code === 'KeyR' && this.frei && this.ruhig) this.auto = this.auto === null ? this.yaw : null; if (!e.repeat) { this.keys.add(e.code); this.latch |= KEYS[e.code] || 0; }
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => this.clear());
    document.addEventListener('visibilitychange', () => this.clear());
    layer.addEventListener('pointerdown', e => this.down(e));
    layer.addEventListener('pointermove', e => this.move(e));
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) layer.addEventListener(t, e => this.up(e));
    for (const t of ['touchstart', 'touchmove', 'contextmenu']) layer.addEventListener(t, e => e.preventDefault(), { passive: false });
  }
  clear() { this.keys.clear(); this.pointers.clear(); this.latch = 0; this.auto = null; this.blick.x = this.blick.y = 0; this.heim(); this.draw(); }
  gun() { if (this.enabled) this.latch |= IN.GUN; } // Notfallknopf, siehe notfall.js
  roller() { if (this.enabled) this.latch |= IN.ROLL; } // Scooter-Knopf in der offenen Welt, siehe schattentore.js
  siegel() { if (this.enabled) this.latch |= IN.SIEGEL; } // Siegel-Knopf, siehe schattentore.js
  // Einfache Steuerung: ein Knopf für die Abwehr. Rote Warnung oder gehaltener Joystick = ausweichen (in diese Richtung), sonst Block. warnung setzt main.js aus der Anzeige (jetzt in hud.js)
  abwehr() { return this.warnung === 'dodge' || this.warnung !== 'block' && [...this.pointers.values()].some(p => p.side === 'stick' && (p.dx || p.dy)) ? IN.DODGE : IN.BLOCK; }
  // Ein kurzer Tipper zwischen zwei Schritten geht nicht verloren.
  read() {
    for (const p of this.pointers.values()) {
      if (p.pull && !p.pull.done && ++p.pull.n > HOLD) { p.pull.done = true; this.latch |= IN.SPECIAL; }
      if (p.lift) { if (!this.flying && p.lift.y !== null) { p.lift.y = null; p.bits = IN.JUMP; this.draw(); } else if (this.flying && p.lift.y === null) p.lift.y = p.y; } // Nullpunkt ist da, wo der Daumen beim Abheben liegt
    }
    let b = this.latch, x = 0, y = 0; this.latch = 0;
    for (const k of this.keys) { b |= KEYS[k] || 0; if (MOVE[k]) { x += MOVE[k][0]; y += MOVE[k][1]; } }
    for (const p of this.pointers.values()) { b |= p.bits; if (p.dx || p.dy) { x = p.dx; y = p.dy; } }
    for (const p of this.pointers.values()) if (p.flick && p.flick.n > 0) { p.flick.n--; if (p.flick.on) { x = p.flick.dx; y = p.flick.dy; } }
    if (!this.enabled) return 0; if (this.frei) this.dreh += ((this.keys.has('Comma') ? 1 : 0) - (this.keys.has('Period') ? 1 : 0)) * .04;
    for (const p of this.pointers.values()) if (p.side === 'stick' && !p.fest) { p.vor = p.dy < -.86 ? (p.vor || 0) + 1 : 0; if (this.zu !== (this.zu = this.kann(p))) this.draw(); }
    if (this.auto !== null) { if (x || y || b & KAMPF || !this.ruhig) { this.auto = null; this.draw(); } else return b | dirBits(-Math.sin(this.auto), -Math.cos(this.auto)); }
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    if (Math.abs(y) > Math.abs(x) * 1.25 && y) b |= y < 0 ? IN.UP : IN.DOWN; // hoch/runter im Bild, für Richtungsangriffe
    return b | dirBits(x * c + y * s, -x * s + y * c);
  }

  stopp() { this.auto = null; this.weg = null; this.draw(); }
  kann(p) { return this.frei && this.ruhig && p?.vor > 14; } // lange genug nach vorn gehalten: das Schloss erscheint
  down(e) {
    if (e.pointerType === 'touch') document.body.classList.remove('keyboard');
    try { this.layer.setPointerCapture(e.pointerId); } catch { /* egal */ }
    const r0 = this.stick.getBoundingClientRect(), links = r0.left + r0.width / 2 > innerWidth / 2, half = links ? e.clientX > innerWidth * .55 : e.clientX < innerWidth * .45, p = { side: e.button === 2 && this.frei || e.target.closest?.('#auge') ? 'auge' : this.frei && e.clientY > RAND && !(this.nah(e).bd < 1.45) && (!half || e.clientY < innerHeight * .42) ? 'cam' : half && !(this.nah(e).bd < 1) ? 'stick' : 'btn', bits: 0 }; // Linkshänder haben den Joystick rechts. Ein Knopf, der auf dieser Seite liegt, geht vor
    if (p.side === 'stick') { this.heim(); const r = this.stick.getBoundingClientRect(); p.cx = r.left + r.width / 2; p.cy = r.top + r.height / 2; p.r = r.width / 2; if (!opt.lay.p.stick) this.hol(p, e); }
    p.x0 = p.x = e.clientX; p.y0 = p.y = e.clientY; if (p.side === 'stick') this.auto = null; this.pointers.set(e.pointerId, p); this.track(p, e, true);
  }
  // Der Joystick kommt dorthin, wo der Daumen liegt. Wer ihn in „Knöpfe verschieben“ selbst platziert hat, behält seinen festen Platz
  hol(p, e) { const g = (v, a, b) => Math.max(a, Math.min(b, v)), R = p.r + 4, x = g(e.clientX, R, innerWidth - R), y = g(e.clientY, R, innerHeight - R); this.stick.style.translate = `${(x - p.cx).toFixed(0)}px ${(y - p.cy).toFixed(0)}px`; p.frei = true; p.cx = x; p.cy = y; }
  heim() { if (!opt.lay.p.stick) this.stick.style.translate = ''; }
  nah(e) { let best = null, bd = 1e9; for (const b of this.buttons) { const r = b.el.getBoundingClientRect(), d = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) / (r.width / 2); if (d < bd) { bd = d; best = b; } } return { best: best?.el.classList.contains('weg') ? null : best, bd: best?.el.classList.contains('weg') ? 9 : bd }; } // ausgeblendete Knöpfe tun nichts, auch nicht der Nachbar
  move(e) { const p = this.pointers.get(e.pointerId); if (p) this.track(p, e, false); }
  up(e) { const p = this.pointers.get(e.pointerId); if (!p) return; if (p.pull && !p.pull.done && e.type === 'pointerup') this.latch |= IN.SPECIAL; if (p.side === 'auge') this.blick.x = this.blick.y = 0; this.pointers.delete(e.pointerId); if (p.frei && ![...this.pointers.values()].some(q => q.frei)) this.heim(); this.draw(); }
  track(p, e, first) {
    const old = p.bits; p.bits = 0;
    if (p.side === 'cam') { this.dreh -= (e.clientX - p.x) * .0078; this.neig += (e.clientY - p.y) * .0045; p.x = e.clientX; p.y = e.clientY; return; }
    if (p.side === 'auge') { const g = (v, m) => Math.max(-m, Math.min(m, v)); this.blick.x = -g((e.clientX - p.x0) / 75, 1) * 2.7; this.blick.y = g((e.clientY - p.y0) / 75, 1) * .8; p.kx = g(e.clientX - p.x0, 22); p.ky = g(e.clientY - p.y0, 22); this.draw(); return; }
    if (p.fest) return; if (p.side === 'stick' && this.kann(p) && e.clientY < p.cy - p.r * 1.5) { this.auto = this.yaw; p.fest = true; p.dx = p.dy = p.kx = p.ky = 0; buzz(20); this.draw(); return; }
    if (p.side === 'stick') {
      const dx = e.clientX - p.cx, dy = e.clientY - p.cy, d = Math.hypot(dx, dy) || 1, dead = p.r * .24;
      p.dx = d > dead ? dx / d : 0; p.dy = d > dead ? dy / d : 0;
      const m = Math.min(d, p.r * .62) / d; p.kx = dx * m; p.ky = dy * m;
    } else if (p.pull) {
      const q = p.pull, dx = e.clientX - q.x, dy = e.clientY - q.y; if (!q.done && Math.hypot(dx, dy) > q.r) { q.done = true; q.to = Math.abs(dy) > Math.abs(dx) ? dy < 0 ? 'u' : 'd' : 's'; this.latch |= { u: IN.RUSH, s: IN.FAR, d: IN.QUAKE }[q.to]; buzz(14); }
    } else if (p.flick) {
      const q = p.flick, dx = e.clientX - q.x, dy = e.clientY - q.y, d = Math.hypot(dx, dy); p.bits = IN.DODGE; if (!q.on && q.n > 0 && d > q.r) { q.on = true; q.dx = dx / d; q.dy = dy / d; q.n = 5; }
    } else if (p.lift && this.flying && p.lift.y !== null) {
      p.y = e.clientY; const q = p.lift, dy = e.clientY - q.y; if (Math.abs(dy) > q.r * 3) q.y = e.clientY - Math.sign(dy) * q.r * 3; p.bits = IN.JUMP | (dy < -q.r ? IN.RISE : dy > q.r ? IN.SINK : 0); // Nullpunkt wandert mit, damit man sofort umkehren kann
    } else {
      const { best, bd } = this.nah(e);
      if (best && bd < 1.45) p.bits = best.bit; if (this.einfach && p.bits === IN.BLOCK) p.bits = p.ab ||= this.abwehr(); else p.ab = 0;
      if (first && p.bits) buzz(8); const w = best?.el.offsetWidth || 60; p.y = e.clientY;
      if (first && p.bits === IN.SPECIAL) { p.pull = { x: e.clientX, y: e.clientY, r: Math.max(16, w * PULL), n: 0, done: false, to: '' }; p.bits = 0; } if (first && p.bits === IN.DODGE) p.flick = { x: e.clientX, y: e.clientY, r: Math.max(8, w * .14), n: 12, on: false, dx: 0, dy: 0 }; p.lift = p.bits === IN.JUMP ? p.lift || { y: null, r: Math.max(9, w * .18) } : null;
    }
    this.latch |= p.bits & ~old; this.draw();
  }
  draw() {
    let bits = 0, k = null, a = null, pull = null; for (const p of this.pointers.values()) { bits |= p.bits; if (p.pull) { bits |= IN.SPECIAL; pull = p.pull; } if (p.side === 'stick') k = p; if (p.side === 'auge') a = p; }
    this.auge.classList.toggle('on', !!a); this.auge.firstElementChild.style.transform = a ? `translate(${a.kx}px,${a.ky}px)` : ''; this.schloss.className = this.auto !== null ? 'zu' : this.zu && k ? 'da' : '';
    this.knob.style.transform = k ? `translate(${k.kx}px,${k.ky}px)` : '';
    this.stick.classList.toggle('on', !!k);
    this.layer.dataset.pull = pull ? pull.to || 'x' : ''; this.layer.dataset.lift = bits & IN.RISE ? 'u' : bits & IN.SINK ? 'd' : '';
    for (const b of this.buttons) b.el.classList.toggle('on', !!(bits & b.bit || this.einfach && b.bit === IN.BLOCK && bits & IN.DODGE));
  }
}
