// Alle Geräusche werden im Browser erzeugt, es gibt keine Audiodateien.
export class Sound {
  constructor() { this.on = true; try { this.on = localStorage.getItem('ton') !== 'aus'; } catch { /* privat */ } }
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      this.ctx = new AC(); this.out = this.ctx.createDynamicsCompressor(); this.gain = this.ctx.createGain(); this.gain.gain.value = this.on ? .8 : 0; this.out.connect(this.gain).connect(this.ctx.destination);
      const n = this.ctx.sampleRate, b = this.ctx.createBuffer(1, n, n), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; this.noiseBuf = b;
    }
    if (this.ctx.state !== 'running') this.ctx.resume();
  }
  toggle() { this.on = !this.on; if (this.gain) this.gain.gain.value = this.on ? .8 : 0; try { localStorage.setItem('ton', this.on ? 'an' : 'aus'); } catch { /* privat */ } return this.on; }
  env(v, t, len) { const g = this.ctx.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + len); g.connect(this.out); return g; }
  noise(v, len, type, f0, f1 = f0, delay = 0) {
    const t = this.ctx.currentTime + delay, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter();
    s.buffer = this.noiseBuf; f.type = type; f.Q.value = 1.1; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); s.connect(f).connect(this.env(v, t, len)); s.start(t, Math.random() * .5, len);
  }
  tone(v, len, type, f0, f1, delay = 0) { const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); o.connect(this.env(v, t, len)); o.start(t); o.stop(t + len); }
  play(e) {
    if (!this.ctx || !this.on || this.ctx.state !== 'running') return;
    const r = .92 + Math.random() * .16;
    switch (e.type) {
      case 'whoosh': this.noise(.22, .13, 'bandpass', 700 * r, 2200 * r); break;
      case 'special': this.tone(.22, .32, 'sawtooth', 90, 520); this.noise(.3, .36, 'bandpass', 400, 3200); break;
      case 'hit': { const k = Math.min(1, e.power / 14); this.noise(.5 + k * .4, .07 + k * .07, 'lowpass', 3600 * r, 500); this.tone(.6 + k * .4, .1 + k * .2, 'sine', (210 - k * 70) * r, 42); if (k > .6) this.noise(.45, .32, 'lowpass', 900, 90, .02); break; }
      case 'item': [784, 1047, 1319].forEach((f, i) => this.tone(.12, .18, 'triangle', f, f, i * .08)); break;
      case 'power': [262, 392, 523, 784].forEach((f, i) => this.tone(.2, .35, 'sawtooth', f, f * 1.5, i * .06)); this.noise(.5, .7, 'bandpass', 400, 3000); break;
      case 'break': [2100, 1500, 2700].forEach((f, i) => this.tone(.22, .28, 'triangle', f * r, f * .5, i * .035)); this.noise(.8, .35, 'highpass', 1600, 700); this.tone(.7, .3, 'sine', 170, 40); break;
      case 'jump2': this.noise(.2, .16, 'bandpass', 700, 1900); this.tone(.1, .12, 'sine', 380, 720); break;
      case 'fire': if (e.kind === 'arrow') { this.noise(.35, .12, 'highpass', 1800, 700); this.tone(.2, .08, 'triangle', 420, 160); } else { this.tone(.24, .2, 'sawtooth', 760 * r, 150); this.noise(.22, .18, 'bandpass', 1500, 500); } break;
      case 'fizzle': if (e.kind === 'ki') this.noise(.25, .16, 'lowpass', 900, 200); break;
      case 'clash': this.noise(.6, .3, 'lowpass', 2400, 200); this.tone(.4, .25, 'sine', 300, 60); break;
      case 'fly': this.noise(.3, .5, 'bandpass', 300, 1500); this.tone(.12, .4, 'sine', 180, 460); break;
      case 'level': [523, 659, 784, 1047].forEach((f, i) => this.tone(.16, .3, 'triangle', f, f, i * .09)); break;
      case 'fence': [523, 731, 988].forEach((f, i) => this.tone(.12, .3, 'triangle', f * r, f * .96, i * .03)); this.noise(.25, .25, 'bandpass', 2400, 1300); break;
      case 'ui': this.tone(.12, .06, 'square', 520, 640); break;
      case 'cine': this.noise(.7, 1.5, 'lowpass', 300, 1500); this.noise(.3, 1.2, 'bandpass', 500, 2600, .15); this.tone(.4, .9, 'sawtooth', 60, 240);
        ({ bolt: () => [.3, .6, .85, 1.1, 1.8].forEach(d => { this.noise(.6, .12, 'highpass', 2500, 900, d); this.tone(.3, .12, 'square', 1500, 120, d); }), ghost: () => [0, .5, 1].forEach(d => this.tone(.2, .6, 'sine', 320, 720, d)), dark: () => this.tone(.5, 1.4, 'triangle', 150, 32), earth: () => [.35, 1, 1.25].forEach(d => this.noise(.9, .3, 'lowpass', 500, 60, d)), water: () => this.noise(.6, 1.9, 'lowpass', 1400, 400, .3), air: () => this.noise(.5, 1.8, 'bandpass', 500, 1800, .1) })[e.id]?.(); break;
      case 'slam': if (e.level === 3) { this.tone(1, 1.8, 'sine', 70, 20); this.noise(1, 2.2, 'lowpass', 1200, 40, .05); } this.tone(1, .9, 'sine', 95, 26); this.noise(1, 1.1, 'lowpass', 1800, 60); this.noise(.5, .25, 'highpass', 900, 500); break;
      case 'block': this.tone(.25, .07, 'square', 320 * r, 170); this.noise(.28, .06, 'highpass', 1800, 2400); break;
      case 'jump': this.noise(.12, .12, 'bandpass', 420, 900); break;
      case 'dash': this.noise(.18, .14, 'bandpass', 900, 380); break;
      case 'land': this.tone(e.hard ? .7 : .25, e.hard ? .2 : .09, 'sine', 120, 38); this.noise(e.hard ? .4 : .14, .12, 'lowpass', 800, 160); break;
      case 'kodown': [392, 311, 262].forEach((f, i) => this.tone(.16, .22, 'square', f, f * .98, .1 + i * .13)); break;
      case 'revive': [523, 659, 784].forEach((f, i) => this.tone(.1, .12, 'triangle', f, f, i * .07)); break;
    }
  }
}
