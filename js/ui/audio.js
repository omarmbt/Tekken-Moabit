// Alle Geräusche, die Musik und die Rufe werden im Browser erzeugt, es gibt keine Audiodateien.
import { opt } from './settings.js';
// Eigener Beat: 16 Schritte je Takt, vier Takte. Zahlen sind Halbtöne über dem Grundton.
const BASS = [[0, , , 0, , , 3, , 0, , , 0, , 5, 3, ,], [-4, , , -4, , , 0, , -4, , , -4, , 0, -2, ,], [-2, , , -2, , , 1, , -2, , , -2, , 3, 1, ,], [0, , , 0, , 7, , 5, 3, , 0, , -2, , -4, -2]];
const CHORD = [[12, 15, 19], [8, 12, 15], [10, 13, 17], [12, 15, 19]], LEAD = [[24, , , 22, , , 19, , , , 22, , 24, , , ,], [20, , , 19, , , 15, , , , , , , , , ,], [22, , , 20, , , 17, , , , 20, , 22, , , ,], [24, , 27, , 24, , 22, , 19, , 22, , 19, , 15, ,]];
export class Sound {
  constructor() { this.on = true; try { this.on = localStorage.getItem('ton') !== 'aus'; } catch { /* privat */ } }
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      this.ctx = new AC(); this.out = this.ctx.createDynamicsCompressor(); this.gain = this.ctx.createGain(); this.gain.gain.value = this.on ? .8 : 0; this.out.connect(this.gain).connect(this.ctx.destination); this.music = this.ctx.createGain(); this.music.gain.value = 0; this.music.connect(this.gain); this.next = 0; this.step = 0; this.mood = 'menu';
      const n = this.ctx.sampleRate, b = this.ctx.createBuffer(1, n, n), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; this.noiseBuf = b;
    }
    if (this.ctx.state !== 'running') this.ctx.resume();
  }
  toggle() { this.on = !this.on; if (this.gain) this.gain.gain.value = this.on ? .8 : 0; try { localStorage.setItem('ton', this.on ? 'an' : 'aus'); } catch { /* privat */ } return this.on; }
  // Publikum: Gemurmel und Jubel, k = Stimmung 0 bis 1
  crowd(k) {
    if (!this.ctx || this.ctx.state !== 'running') return; const c = this.ctx;
    if (!this.cr) { const s = c.createBufferSource(), f = c.createBiquadFilter(), h = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(); s.buffer = this.noiseBuf; s.loop = true; f.type = 'bandpass'; f.frequency.value = 720; f.Q.value = .55; h.type = 'peaking'; h.frequency.value = 1150; h.gain.value = 9; h.Q.value = 1.6; g.gain.value = 0; l.frequency.value = 5.2; lg.gain.value = 160; l.connect(lg).connect(f.frequency); s.connect(f).connect(h).connect(g).connect(this.gain); s.start(); l.start(); this.cr = { f, g }; }
    this.cr.g.gain.setTargetAtTime(k < 0 ? 0 : .012 + k * k * .13, c.currentTime, .22); this.cr.f.frequency.setTargetAtTime(560 + k * 420, c.currentTime, .3);
  }
  // Tonspur für die Aufnahme eines Clips
  stream() { if (!this.ctx?.createMediaStreamDestination) return null; if (!this.rec) { this.rec = this.ctx.createMediaStreamDestination(); this.gain.connect(this.rec); } return this.rec.stream; }
  // mood: 'menu', 'fight', 'hot' (wenig Leben), '' = aus. Wird bei jedem Bild aufgerufen und plant etwas voraus.
  beat(mood) {
    if (!this.ctx || this.ctx.state !== 'running') return; const c = this.ctx, on = this.on && opt.music && mood, want = on ? (mood === 'menu' ? .2 : .3) : 0; if (this.vol !== want) { this.vol = want; this.music.gain.setTargetAtTime(want, c.currentTime, .25); } if (!on) return;
    if (this.next < c.currentTime) this.next = c.currentTime + .05; const len = 60 / (mood === 'hot' ? 132 : mood === 'menu' ? 92 : 108) / 4;
    while (this.next < c.currentTime + .22) { this.note(this.step % 16, (this.step >> 4) % 4, (this.step >> 6) % 2, this.next, len, mood); this.next += len; this.step++; }
  }
  synth(v, t, len, type, f0, f1, cut) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + len); let e = o; if (cut) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(cut, t); f.frequency.exponentialRampToValueAtTime(cut * .3, t + len); o.connect(f); e = f; } e.connect(g).connect(this.music); o.start(t); o.stop(t + len); }
  hat(v, t, len, type, f) { const c = this.ctx, s = c.createBufferSource(), q = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noiseBuf; q.type = type; q.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(q).connect(g).connect(this.music); s.start(t, Math.random() * .5, len); }
  note(i, bar, part, t, len, mood) {
    const hz = n => 55 * 2 ** (n / 12), menu = mood === 'menu', b = BASS[bar][i], l = LEAD[bar][i];
    if ([0, 7, 10].includes(i) || (mood === 'hot' && i % 4 === 0)) this.synth(menu ? .5 : .95, t, .16, 'sine', 135, 42); if (i === 4 || i === 12) { this.hat(menu ? .22 : .5, t, .15, 'bandpass', 1900); if (!menu) this.synth(.25, t, .09, 'triangle', 220, 130); }
    if (i % 2 === 0 || mood === 'hot') this.hat(i % 4 === 2 ? .2 : .1, t, i % 8 === 6 ? .13 : .04, 'highpass', 7500);
    if (b !== undefined) this.synth(.5, t, len * 2.6, 'sawtooth', hz(b), hz(b), 520); if (i === 2 || i === 6 || i === 11) for (const n of CHORD[bar]) this.synth(.085, t, len * 2, 'square', hz(n + 12), hz(n + 12), 1700);
    if (l !== undefined && (part || mood === 'hot')) this.synth(.15, t, len * 3, 'triangle', hz(l + 12), hz(l + 12));
  }
  // Ansager: die eingebaute deutsche Stimme des Geräts, falls es eine gibt
  say(text) {
    const S = window.speechSynthesis; if (!this.on || !opt.voice || !S) return; const v = S.getVoices().find(q => q.lang?.toLowerCase().startsWith('de')); if (!v) return;
    S.cancel(); const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang; u.pitch = .55; u.rate = 1.15; u.volume = .9; S.speak(u);
  }
  announce(e, names) { switch (e.type) { case 'round': this.say(e.last ? 'Letzte Runde' : 'Runde ' + e.n); break; case 'go': this.say('Kampf!'); break; case 'time': this.say('Die Zeit ist um'); break; case 'parry': this.say('Perfekt!'); break; case 'evade': if (e.perfect) this.say('Konter!'); break; case 'duel': this.say('Strahlenduell!'); break; case 'team': this.say('Teamangriff!'); break; case 'hit': if (e.ko) this.say('K.O.!'); break; case 'match': this.say(names[e.winner].toLowerCase() + ' gewinnt!'); break; } }
  // Kampfruf: Stimmband-Ton durch zwei Vokalfilter. pitch je Figur
  shout(pitch, kind) {
    const c = this.ctx, t = c.currentTime, long = kind === 'ko' ? .55 : kind === 'big' ? .34 : .13 + Math.random() * .06, o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; const p = pitch * (.94 + Math.random() * .12); o.frequency.setValueAtTime(p * (kind === 'hurt' ? 1.35 : 1.1), t); o.frequency.exponentialRampToValueAtTime(p * (kind === 'big' ? 1.5 : .75), t + long);
    g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(kind === 'big' || kind === 'ko' ? .5 : .32, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + long); for (const [f, q, v] of kind === 'hurt' ? [[520, 6, 1], [1000, 8, .7]] : [[780, 5, 1], [1250, 8, .7], [2600, 8, .25]]) { const b = c.createBiquadFilter(), a = c.createGain(); b.type = 'bandpass'; b.frequency.value = f * (pitch > 170 ? 1.17 : 1); b.Q.value = q; a.gain.value = v * 2.2; o.connect(b).connect(a).connect(g); } g.connect(this.out); o.start(t); o.stop(t + long);
  }
  env(v, t, len) { const g = this.ctx.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + len); g.connect(this.out); return g; }
  noise(v, len, type, f0, f1 = f0, delay = 0) {
    const t = this.ctx.currentTime + delay, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter();
    s.buffer = this.noiseBuf; f.type = type; f.Q.value = 1.1; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); s.connect(f).connect(this.env(v, t, len)); s.start(t, Math.random() * .5, len);
  }
  tone(v, len, type, f0, f1, delay = 0) { const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); o.connect(this.env(v, t, len)); o.start(t); o.stop(t + len); }
  play(e) {
    if (!this.ctx || !this.on || this.ctx.state !== 'running') return;
    const r = .92 + Math.random() * .16, P = this.pitch || [120, 200], me = P[e.who], ot = P[e.to ?? 1 - e.who];
    if (me && opt.voice) { if (e.type === 'whoosh' && Math.random() < .35) this.shout(me, 'hit'); else if (e.type === 'cine' || e.type === 'rage' || e.type === 'duel') this.shout(me, 'big'); else if (e.type === 'hit' && (e.ko || e.power >= 9 && Math.random() < .6)) this.shout(ot, e.ko ? 'ko' : 'hurt'); }
    switch (e.type) {
      case 'whoosh': this.noise(.22, .13, 'bandpass', 700 * r, 2200 * r); break;
      case 'special': this.tone(.22, .32, 'sawtooth', 90, 520); this.noise(.3, .36, 'bandpass', 400, 3200); break;
      case 'hit': { // vier Schichten: Knall, Klatschen, Bauch, bei harten Treffern ein tiefer Nachhall. Tritte klingen dumpfer, Klingen hell.
        const k = Math.min(1, e.power / 14), foot = e.limb === 'footR', W = /^(schwert|hammer|stab)_/.exec(e.move)?.[1]; this.noise(.35 + k * .35, .018 + k * .012, 'highpass', 2600 * r, 1500); this.noise(.5 + k * .4, .06 + k * .08, 'lowpass', (foot ? 2300 : 3600) * r, 420); this.tone(.6 + k * .4, .1 + k * .2, 'sine', (foot ? 165 : 210 - k * 60) * r, 40);
        if (W === 'schwert') { this.tone(.16, .22, 'triangle', 3100 * r, 2300); this.noise(.3, .12, 'highpass', 4200, 2600); } else if (W) this.tone(.3, .12, W === 'stab' ? 'triangle' : 'square', (W === 'stab' ? 620 : 240) * r, 90);
        if (k > .6) { this.noise(.45, .32, 'lowpass', 900, 90, .02); this.tone(.55 * k, .42, 'sine', 78, 28, .015); } if (e.ko) { this.tone(.9, .9, 'sine', 62, 22, .03); this.noise(.6, .8, 'lowpass', 1400, 60, .03); } break; }
      case 'item': [784, 1047, 1319].forEach((f, i) => this.tone(.12, .18, 'triangle', f, f, i * .08)); break;
      case 'power': [262, 392, 523, 784].forEach((f, i) => this.tone(.2, .35, 'sawtooth', f, f * 1.5, i * .06)); this.noise(.5, .7, 'bandpass', 400, 3000); break;
      case 'surge': this.tone(.2, .24, 'sawtooth', 130, 620); this.noise(.25, .24, 'bandpass', 500, 2800); break;
      case 'wave': this.noise(.7, .3, 'lowpass', 2800, 160); this.tone(.5, .26, 'sine', 210, 48); break;
      case 'parry': [1568, 2093, 3136].forEach((f, i) => this.tone(.2, .4, 'triangle', f, f, i * .025)); this.noise(.5, .12, 'highpass', 2600, 1800); break;
      case 'grab': this.noise(.45, .14, 'lowpass', 1300, 300); this.tone(.4, .12, 'sine', 150, 70); break;
      case 'free': this.noise(.5, .22, 'bandpass', 500, 2600); this.tone(.3, .2, 'sine', 180, 520); break;
      case 'tech': this.noise(.4, .12, 'bandpass', 1200, 2400); this.tone(.2, .1, 'square', 400, 240); break;
      case 'rage': this.tone(.5, .9, 'sawtooth', 70, 300); this.noise(.6, .9, 'bandpass', 250, 2200); break;
      case 'duel': this.noise(.6, 1.2, 'bandpass', 500, 3400); this.tone(.35, 1.1, 'sawtooth', 110, 660); break;
      case 'duelend': this.noise(.9, .7, 'lowpass', 2600, 80); this.tone(.8, .6, 'sine', 150, 30); break;
      case 'round': [196, 294].forEach((f, i) => this.tone(.25, .5, 'triangle', f, f, i * .14)); break;
      case 'go': this.tone(.3, .5, 'square', 392, 392); this.tone(.2, .6, 'triangle', 784, 784); break;
      case 'time': [660, 660, 440].forEach((f, i) => this.tone(.2, .22, 'square', f, f, i * .2)); break;
      case 'match': [392, 523, 659, 784, 1047].forEach((f, i) => this.tone(.2, i === 4 ? .8 : .2, 'triangle', f, f, i * .11)); break;
      case 'crate': this.noise(.7, .22, 'lowpass', 2200, 300); this.noise(.4, .12, 'highpass', 1500, 900, .04); this.tone(.4, .14, 'square', 180, 60); break;
      case 'coin': [988, 1319].forEach((f, i) => this.tone(.14, .3, 'square', f, f, i * .08)); break;
      case 'break': [2100, 1500, 2700].forEach((f, i) => this.tone(.22, .28, 'triangle', f * r, f * .5, i * .035)); this.noise(.8, .35, 'highpass', 1600, 700); this.tone(.7, .3, 'sine', 170, 40); break;
      case 'jump2': this.noise(.2, .16, 'bandpass', 700, 1900); this.tone(.1, .12, 'sine', 380, 720); break;
      case 'fire': if (e.kind === 'arrow') { this.noise(.35, .12, 'highpass', 1800, 700); this.tone(.2, .08, 'triangle', 420, 160); } else { this.tone(.24, .2, 'sawtooth', 760 * r, 150); this.noise(.22, .18, 'bandpass', 1500, 500); } break;
      case 'fizzle': if (e.kind === 'ki') this.noise(.25, .16, 'lowpass', 900, 200); break;
      case 'clash': this.noise(.6, .3, 'lowpass', 2400, 200); this.tone(.4, .25, 'sine', 300, 60); break;
      case 'fly': this.noise(.3, .5, 'bandpass', 300, 1500); this.tone(.12, .4, 'sine', 180, 460); break;
      case 'level': [523, 659, 784, 1047].forEach((f, i) => this.tone(.16, .3, 'triangle', f, f, i * .09)); break;
      case 'fence': [523, 731, 988].forEach((f, i) => this.tone(.12, .3, 'triangle', f * r, f * .96, i * .03)); this.noise(.25, .25, 'bandpass', 2400, 1300); break;
      case 'count': this.tone(.05, .03, 'square', 880, 880); break;
      case 'arm': this.tone(.12, .25, 'triangle', 1400, 500); break;
      case 'armed': [660, 1320].forEach((f, i) => this.tone(.14, .16, 'sawtooth', f, f * .9, i * .05)); break;
      case 'wbreak': [900, 500, 260].forEach((f, i) => this.tone(.16, .1, 'square', f, f * .5, i * .03)); break;
      case 'ui': this.tone(.12, .06, 'square', 520, 640); break;
      case 'cine': this.noise(.7, 1.5, 'lowpass', 300, 1500); this.noise(.3, 1.2, 'bandpass', 500, 2600, .15); this.tone(.4, .9, 'sawtooth', 60, 240);
        ({ bolt: () => [.3, .6, .85, 1.1, 1.8].forEach(d => { this.noise(.6, .12, 'highpass', 2500, 900, d); this.tone(.3, .12, 'square', 1500, 120, d); }), ghost: () => [0, .5, 1].forEach(d => this.tone(.2, .6, 'sine', 320, 720, d)), dark: () => this.tone(.5, 1.4, 'triangle', 150, 32), earth: () => [.35, 1, 1.25].forEach(d => this.noise(.9, .3, 'lowpass', 500, 60, d)), water: () => this.noise(.6, 1.9, 'lowpass', 1400, 400, .3), air: () => this.noise(.5, 1.8, 'bandpass', 500, 1800, .1) })[e.id]?.(); break;
      case 'offer': [880, 1175].forEach((f, i) => this.tone(.2, .16, 'square', f, f, i * .07)); break;
      case 'team': [131, 196, 262, 392].forEach((f, i) => this.tone(.3, .8, 'sawtooth', f, f * 2, i * .05)); this.noise(.8, 1, 'bandpass', 300, 3400); break;
      case 'assist': this.tone(.1, .1, 'triangle', 988, 1319); break;
      case 'slam': if (e.level === 3) { this.tone(1, 1.8, 'sine', 70, 20); this.noise(1, 2.2, 'lowpass', 1200, 40, .05); } this.tone(1, .9, 'sine', 95, 26); this.noise(1, 1.1, 'lowpass', 1800, 60); this.noise(.5, .25, 'highpass', 900, 500); break;
      case 'block': this.tone(.25, .07, 'square', 320 * r, 170); this.noise(.28, .06, 'highpass', 1800, 2400); break;
      case 'jump': this.noise(.12, .12, 'bandpass', 420, 900); break;
      case 'flip': this.noise(.24, .16, 'bandpass', 600, 1700); break;
      case 'evade': this.noise(.2, .14, 'highpass', 1800, 3600); this.tone(.16, .16, 'sine', 740, 1480); break;
      case 'tell': if (e.warn === 'dodge') { this.tone(.2, .22, 'sawtooth', 180, 330); this.tone(.16, .1, 'triangle', 1040, 1040); } break;
      case 'dash': this.noise(.18, .14, 'bandpass', 900, 380); break;
      case 'land': this.tone(e.hard ? .7 : .25, e.hard ? .2 : .09, 'sine', 120, 38); this.noise(e.hard ? .4 : .14, .12, 'lowpass', 800, 160); break;
      case 'kodown': [392, 311, 262].forEach((f, i) => this.tone(.16, .22, 'square', f, f * .98, .1 + i * .13)); break;
      case 'helped': case 'cleared':
      case 'revive': [523, 659, 784].forEach((f, i) => this.tone(.1, .12, 'triangle', f, f, i * .07)); break;
    }
  }
}
