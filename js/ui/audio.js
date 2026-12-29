// Alle Geräusche, die Musik und die Rufe werden im Browser erzeugt, es gibt keine Audiodateien. Musikstücke und harte Akkorde: music.js.
import { opt } from './settings.js';
import { Band, stab, STABS } from './music.js';
// Stimmung: [Art der Lieder, Stufe (0 Auftakt, 1 normal, 2 heiß), Lautstärke]
const STIMMUNG = { menu: ['menu', 1, .3], gym: ['gym', 1, .26], welt: ['welt', 1, .33], tor: ['tor', 1, .33], auftakt: ['kampf', 0, .32], fight: ['kampf', 1, .34], hot: ['kampf', 2, .38], riese0: ['riese', 0, .34], riese: ['riese', 1, .36], riese2: ['riese', 2, .4] };
export class Sound {
  constructor() { this.on = true; try { this.on = localStorage.getItem('ton') !== 'aus'; } catch { /* privat */ } }
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      const c = this.ctx = new AC(), G = v => { const g = c.createGain(); g.gain.value = v; return g; }, C = (th, ra, at, re) => { const q = c.createDynamicsCompressor(); q.threshold.value = th; q.ratio.value = ra; q.attack.value = at; q.release.value = re; return q; };
      this.gain = G(this.on ? .8 : 0); this.end = C(-3, 20, .001, .09); this.gain.connect(this.end).connect(c.destination); this.out = C(-18, 5, .004, .14); this.out.connect(G(1.5)).connect(this.gain); // out = Geräusche, end = Schutz vor Übersteuern
      const ws = c.createWaveShaper(), crv = new Float32Array(1025); for (let i = 0; i < 1025; i++) crv[i] = Math.tanh((i / 512 - 1) * 3.4); ws.curve = crv; ws.oversample = '2x'; this.hard = G(1); this.hard.connect(ws).connect(G(.62)).connect(this.out); // hard = angezerrt, für alles, was wehtun soll
      this.music = G(0); this.dip = G(1); this.music.connect(this.dip).connect(this.gain); this.bufs = {}; this.compose();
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
  // Regen: gleichmäßiges Rauschen, k = Stärke 0 bis 1
  regen(k) {
    if (!this.ctx || this.ctx.state !== 'running' || !this.rg && !k || Math.abs((this.rk ?? -1) - k) < .02 && k) return; if (this.rk === 0 && !k) return; this.rk = k; const c = this.ctx;
    if (!this.rg) { const s = c.createBufferSource(), f = c.createBiquadFilter(), h = c.createBiquadFilter(); this.rg = c.createGain(); this.rg.gain.value = 0; s.buffer = this.noiseBuf; s.loop = true; f.type = 'lowpass'; f.frequency.value = 2100; f.Q.value = .2; h.type = 'highpass'; h.frequency.value = 320; s.connect(h).connect(f).connect(this.rg).connect(this.out); s.start(); }
    this.rg.gain.setTargetAtTime(k * .055, c.currentTime, .8);
  }
  // Tonspur für die Aufnahme eines Clips
  stream() { if (!this.ctx?.createMediaStreamDestination) return null; if (!this.rec) { this.rec = this.ctx.createMediaStreamDestination(); this.end.connect(this.rec); } return this.rec.stream; }
  // Die harten Akkorde gleich, Instrumente erst, wenn ein Lied sie braucht (Band.bereit). Ohne Musik wird keines gerechnet.
  async compose() { try { for (const n in STABS) this.bufs[n] = await stab(n); } catch (e) { console.warn('Musik', e); } }
  // Handy gesperrt oder anderes Programm vorn: Der Ton rechnet nichts mehr
  sleep(on) { if (this.ctx) (on ? this.ctx.suspend() : this.ctx.resume()).catch(() => {}); }
  // mood siehe STIMMUNG, '' = aus. Wird bei jedem Bild aufgerufen, die Band wechselt dann von selbst im Takt.
  beat(mood) {
    if (!this.ctx || this.ctx.state !== 'running') return; const c = this.ctx, t = c.currentTime, S = this.on && opt.music && STIMMUNG[mood]; if (!S && !this.band) return;
    this.band ||= new Band(c, this.music, { leicht: opt.eco }); const v = S ? S[2] : 0; if (this.vol !== v) { this.vol = v; this.music.gain.setTargetAtTime(v, t, S ? .3 : .2); }
    this.band.update(S ? S[0] : '', S ? S[1] : 1); if (S && S[0] !== 'kampf' && this.band.nimm && !this.band.busy) this.band.bereit('kampf'); // schon im Menü vorbereiten, damit im Kampf nichts gerechnet wird
  }
  // Musik kurz leiser: so schlagen harte Treffer durch
  duck(k, len) { const g = this.dip.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(1 - k, t, .008); g.setTargetAtTime(1, t + len, .16); }
  stab(n, v = .6) { const b = this.bufs[n]; if (!b) { this.tone(.4, .5, 'sawtooth', 110, 73); return; } const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; g.gain.value = v; s.playbackRate.value = 2 ** ((this.band?.grund || 0) / 12); /* gleiche Tonart wie das Lied */ s.connect(g).connect(this.out); s.start(); this.duck(.6, b.duration * .6); }
  // Ringglocke
  bell(delay = 0) { for (const [f, v, l] of [[830, .2, 1.1], [1660, .14, .8], [2290, .1, .6], [3180, .07, .4]]) this.tone(v, l, 'triangle', f, f * .998, delay); this.noise(.3, .02, 'highpass', 3000, 2000, delay); }
  loud(fn) { this.bus = this.hard; fn(); this.bus = null; } // alles darin läuft durch die Verzerrung
  // Kampfruf: Stimmband-Ton durch zwei Vokalfilter. pitch je Figur
  shout(pitch, kind) {
    const c = this.ctx, t = c.currentTime, long = kind === 'ko' ? .55 : kind === 'big' ? .34 : .13 + Math.random() * .06, o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; const p = pitch * (.94 + Math.random() * .12); o.frequency.setValueAtTime(p * (kind === 'hurt' ? 1.35 : 1.1), t); o.frequency.exponentialRampToValueAtTime(p * (kind === 'big' ? 1.5 : .75), t + long);
    g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(kind === 'big' || kind === 'ko' ? .5 : .32, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + long); for (const [f, q, v] of kind === 'hurt' ? [[520, 6, 1], [1000, 8, .7]] : [[780, 5, 1], [1250, 8, .7], [2600, 8, .25]]) { const b = c.createBiquadFilter(), a = c.createGain(); b.type = 'bandpass'; b.frequency.value = f * (pitch > 170 ? 1.17 : 1); b.Q.value = q; a.gain.value = v * 2.2; o.connect(b).connect(a).connect(g); } g.connect(this.out); o.start(t); o.stop(t + long);
  }
  env(v, t, len) { const g = this.ctx.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + len); g.connect(this.bus || this.out); return g; }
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
      case 'spray': this.tone(.12, .03, 'square', 2100, 1500); this.tone(.1, .03, 'square', 1800, 1300, .06); this.noise(.34, .55, 'highpass', 5200, 3400, .09); this.noise(.16, .5, 'bandpass', 7200, 5200, .1); break; // Kugel klackert, dann zischt die Dose
      case 'whoosh': this.noise(.75, .13, 'bandpass', 520 * r, 2700 * r); this.noise(.4, .09, 'lowpass', 900, 200); break;
      case 'special': this.loud(() => { this.tone(.4, .34, 'sawtooth', 62, 380); this.noise(.35, .36, 'bandpass', 300, 3400); }); break;
      case 'hit': { // Schichten: Knall, Klatschen und Bauch (beide angezerrt), bei harten Treffern ein tiefer Nachschlag, dazu wird die Musik kurz leiser. Tritte klingen dumpfer, Klingen hell.
        const k = Math.min(1, e.power / 14), foot = e.limb === 'footR', W = /^(schwert|hammer|stab)_/.exec(e.move)?.[1]; this.noise(.6 + k * .4, .012 + k * .012, 'highpass', 2900 * r, 1400);
        this.loud(() => { this.noise(.55 + k * .5, .05 + k * .09, 'lowpass', (foot ? 2400 : 4200) * r, 260); this.noise(.4 + k * .4, .035 + k * .04, 'bandpass', (foot ? 620 : 1150) * r, 380); this.tone(.7 + k * .5, .1 + k * .2, 'sine', (foot ? 175 : 235 - k * 50) * r, 38); });
        if (W === 'schwert') { this.tone(.2, .26, 'triangle', 3300 * r, 2200); this.tone(.1, .2, 'square', 4700 * r, 3900); this.loud(() => this.noise(.4, .13, 'highpass', 4600, 2300)); } else if (W) this.loud(() => this.tone(.4, .14, W === 'stab' ? 'triangle' : 'square', (W === 'stab' ? 640 : 210) * r, 70));
        if (k > .6) { this.duck(.4 * k, .1); this.noise(.5, .34, 'lowpass', 1000, 80, .02); this.tone(.8 * k, .45, 'sine', 88, 26, .012); } if (e.ko) { this.duck(.75, .5); this.loud(() => { this.tone(1, .9, 'sine', 70, 21, .03); this.noise(.8, .7, 'lowpass', 1700, 55, .03); }); } break; }
      case 'item': this.loud(() => { this.tone(.2, .3, 'sawtooth', 220, 660); }); this.tone(.12, .3, 'triangle', 1320, 1320, .1); break;
      case 'power': this.duck(.5, .4); this.loud(() => { [73, 110, 147].forEach((f, i) => this.tone(.35, .9, 'sawtooth', f, f * 2, i * .05)); this.noise(.6, .9, 'bandpass', 250, 3200); }); this.tone(.8, .5, 'sine', 95, 28); break;
      case 'rush': this.loud(() => { this.noise(.4, .3, 'bandpass', 500, 3000); this.tone(.3, .28, 'sawtooth', 110, 420); }); break;
      case 'quake': this.tone(.3, .3, 'sawtooth', 70, 240); this.noise(.25, .28, 'bandpass', 300, 1400); break;
      case 'bossda': this.duck(.7, 1); this.loud(() => { this.tone(1, 1.6, 'sawtooth', 44, 92); this.tone(.6, 1.5, 'sawtooth', 58, 130, .05); this.noise(.7, 1.4, 'lowpass', 900, 90); }); break; // Riesen: tief und langsam
      case 'bzug': if (e.move === 'b_roar') break; this.loud(() => { this.tone(.5, .5, 'sawtooth', 52 * r, 118); this.noise(.3, .45, 'bandpass', 180, 900); }); break;
      case 'bkrach': { const k = e.fall ? .5 : 1; if (!e.fall) this.duck(.5, .2); this.loud(() => this.noise(.8 * k, .3 + .4 * k, 'lowpass', 2000 * r, 50)); this.tone(k, .3 + .4 * k, 'sine', 84 * r, 22); break; }
      case 'bwand': this.duck(.6, .3); this.loud(() => { this.noise(1, .6, 'lowpass', 3000, 60); this.tone(1, .6, 'sine', 90, 22); }); [523, 731, 988].forEach((f, i) => this.tone(.14, .4, 'triangle', f * .7, f * .6, i * .03)); break;
      case 'gemeinsam': [392, 523, 784].forEach((f, i) => this.tone(.3, .6, 'sawtooth', f, f * 1.01, i * .05)); break;
      case 'taumel': this.duck(.7, .5); [660, 880, 1320, 1760].forEach((f, i) => this.tone(.18, .5, 'triangle', f, f, i * .06)); this.tone(1, .6, 'sine', 120, 26); this.loud(() => this.noise(.8, .5, 'lowpass', 2400, 80)); break;
      case 'quakehit': this.loud(() => this.noise(.7, .4, 'lowpass', 2200, 60)); this.tone(.9, .5, 'sine', 100, 26); break;
      case 'poor': this.tone(.12, .09, 'square', 180, 120); break;
      case 'surge': this.loud(() => { this.tone(.35, .26, 'sawtooth', 90, 560); this.noise(.3, .24, 'bandpass', 500, 3200); }); break;
      case 'wave': this.duck(.35, .12); this.loud(() => { this.noise(.8, .34, 'lowpass', 3400, 120); this.tone(.8, .3, 'sine', 220, 36); }); break;
      case 'gun': this.duck(.55, .5); this.noise(.4, .4, 'bandpass', 2600, 300); this.tone(.3, .5, 'sawtooth', 300, 60); break;
      case 'gundraw': this.duck(.85, 3.2); for (const [d, f] of [[.05, 2100], [.19, 1500]]) { this.noise(.5, .03, 'highpass', f, f * .7, d); this.tone(.22, .05, 'square', f * .5, f * .3, d); } break;
      case 'guncue': this.tone(.4, .16, 'sine', 2300, 2900); this.noise(.45, .03, 'highpass', 2400, 1500, .02); break;
      case 'gunmiss': this.duck(.8, .8); this.loud(() => { this.noise(.9, .09, 'highpass', 1800, 700); this.noise(.8, .35, 'lowpass', 4200, 90); }); this.noise(.5, .7, 'bandpass', 3600, 700, .1); this.tone(.22, .6, 'sine', 1900, 500, .1); break;
      case 'gunshot': this.duck(.9, .7); this.loud(() => { this.noise(1, .09, 'highpass', 1800, 700); this.noise(1, .5, 'lowpass', 5200, 90); this.tone(1, .3, 'sine', 210, 28); }); this.noise(.35, .9, 'bandpass', 900, 260, .12); break;
      case 'parry': [1568, 2350, 3300].forEach((f, i) => this.tone(.2, .45, 'triangle', f * r, f * .985, i * .012)); this.loud(() => this.noise(.7, .1, 'highpass', 2900, 1500)); this.tone(.6, .2, 'sine', 170, 48); [[208, .34, .75], [331, .24, .6], [519, .16, .45], [787, .1, .35]].forEach(([f, v, l]) => this.tone(v, l, 'triangle', f * r, f * .97, .008)); break; // helles Pling, darunter schweres Klirren
      case 'grab': this.loud(() => { this.noise(.6, .13, 'lowpass', 1500, 250); this.tone(.6, .13, 'sine', 160, 55); }); break;
      case 'free': this.noise(.5, .22, 'bandpass', 500, 2600); this.tone(.3, .2, 'sine', 180, 520); break;
      case 'tech': this.noise(.4, .12, 'bandpass', 1200, 2400); this.tone(.2, .1, 'square', 400, 240); break;
      case 'halbzeit': case 'rage': this.duck(.6, .6); this.loud(() => { this.tone(.8, 1, 'sawtooth', 55, 230); this.tone(.4, 1, 'sawtooth', 82, 346); this.noise(.7, 1, 'bandpass', 220, 2600); }); break;
      case 'duel': this.duck(.4, .8); this.loud(() => { this.noise(.7, 1.2, 'bandpass', 400, 3800); this.tone(.5, 1.1, 'sawtooth', 80, 520); }); break;
      case 'duelend': this.duck(.7, .4); this.loud(() => { this.noise(1, .8, 'lowpass', 3200, 60); this.tone(1, .7, 'sine', 160, 26); }); break;
      case 'round': this.bell(); this.bell(.2); break;
      case 'go': case 'show': case 'street': case 'dieb': case 'spaet': this.stab('go'); this.tone(.9, .6, 'sine', 110, 30); this.loud(() => this.noise(.5, .3, 'lowpass', 2600, 120)); break;
      case 'time': [0, .22, .44].forEach(d => this.bell(d)); break;
      case 'match': this.stab('win', .65); break;
      case 'crate': this.noise(.7, .22, 'lowpass', 2200, 300); this.noise(.4, .12, 'highpass', 1500, 900, .04); this.tone(.4, .14, 'square', 180, 60); break;
      case 'coin': case 'paket': case 'erwischt': [988, 1319].forEach((f, i) => this.tone(.14, .3, 'square', f, f, i * .08)); break;
      case 'break': this.duck(.45, .15); [2100, 1500, 2700].forEach((f, i) => this.tone(.2, .26, 'triangle', f * r, f * .5, i * .03)); this.loud(() => { this.noise(1, .36, 'highpass', 1500, 600); this.tone(.9, .32, 'sine', 180, 34); }); break;
      case 'jump2': this.noise(.2, .16, 'bandpass', 700, 1900); this.tone(.1, .12, 'sine', 380, 720); break;
      case 'fire': if (e.kind === 'arrow') { this.noise(.45, .12, 'highpass', 1800, 700); this.tone(.3, .08, 'triangle', 420, 140); } else this.loud(() => { this.tone(.4, .2, 'sawtooth', 820 * r, 110); this.noise(.3, .18, 'bandpass', 1700, 400); }); break;
      case 'fizzle': if (e.kind !== 'arrow') this.noise(.25, .16, 'lowpass', 900, 200); break;
      case 'fusion': this.tone(.6, .3, 'sawtooth', 300, 900); this.tone(.5, .35, 'sine', 140, 60); break;
      case 'clash': this.loud(() => { this.noise(.8, .32, 'lowpass', 2800, 150); this.tone(.7, .28, 'sine', 320, 45); }); break;
      case 'fly': this.noise(.3, .5, 'bandpass', 300, 1500); this.tone(.12, .4, 'sine', 180, 460); break;
      case 'level': [523, 659, 784, 1047].forEach((f, i) => this.tone(.16, .3, 'triangle', f, f, i * .09)); break;
      case 'fence': [523, 731, 988].forEach((f, i) => this.tone(.12, .3, 'triangle', f * r, f * .96, i * .03)); this.noise(.25, .25, 'bandpass', 2400, 1300); break;
      case 'count': this.tone(.05, .03, 'square', 880, 880); break;
      case 'arm': this.tone(.12, .25, 'triangle', 1400, 500); break;
      case 'armed': [660, 1320].forEach((f, i) => this.tone(.14, .16, 'sawtooth', f, f * .9, i * .05)); break;
      case 'fin': this.duck(.9, 1); this.loud(() => { this.noise(1, .7, 'lowpass', 4200, 60); this.tone(1, .8, 'sine', 150, 20); this.tone(.6, .5, 'sawtooth', 330, 44); }); [1568, 2093, 3136].forEach((f, i) => this.tone(.16, .7, 'triangle', f, f * .98, .02 + i * .02)); break;
      case 'verdient': [523, 784, 1047].forEach((f, i) => this.tone(.16, .22, 'triangle', f, f, i * .06)); break;
      case 'reif': this.duck(.35, .3); [392, 587, 784].forEach((f, i) => this.tone(.2, .3, 'sawtooth', f, f * 1.01, i * .05)); this.tone(.7, .35, 'sine', 110, 40); break;
      case 'wechsel': this.noise(.35, .1, 'highpass', 2600, 5200); this.tone(.14, .1, 'triangle', 900, 1500); break;
      case 'wwarn': [330, 262, 330].forEach((f, i) => this.tone(.2, .09, 'square', f, f * .8, i * .1)); this.noise(.3, .12, 'bandpass', 1800, 700); break;
      case 'gebunden': [523, 659, 784, 1047].forEach((f, i) => this.tone(.2, .5, 'triangle', f, f, i * .08)); break;
      case 'fund': case 'siegel': [784, 1175].forEach((f, i) => this.tone(.16, .3, 'triangle', f, f, i * .08)); break;
      case 'wbreak': [900, 500, 260].forEach((f, i) => this.tone(.16, .1, 'square', f, f * .5, i * .03)); break;
      case 'ui': this.tone(.12, .06, 'square', 520, 640); break;
      case 'cine': this.noise(.7, 1.5, 'lowpass', 300, 1500); this.noise(.3, 1.2, 'bandpass', 500, 2600, .15); this.tone(.4, .9, 'sawtooth', 60, 240);
        ({ bolt: () => [.3, .6, .85, 1.1, 1.8].forEach(d => { this.noise(.6, .12, 'highpass', 2500, 900, d); this.tone(.3, .12, 'square', 1500, 120, d); }),  dark: () => this.tone(.5, 1.4, 'triangle', 150, 32), earth: () => [.35, 1, 1.25].forEach(d => this.noise(.9, .3, 'lowpass', 500, 60, d)), water: () => this.noise(.6, 1.9, 'lowpass', 1400, 400, .3) })[e.id]?.(); break;
      case 'offer': [0, .1].forEach(d => this.tone(.24, .09, 'square', 980, 980, d)); break;
      case 'team': this.stab('win', .5); this.loud(() => { [73, 110, 147, 220].forEach((f, i) => this.tone(.4, .9, 'sawtooth', f, f * 2, i * .04)); this.noise(.9, 1, 'bandpass', 250, 3800); }); break;
      case 'assist': this.tone(.1, .1, 'triangle', 988, 1319); break;
      case 'slam': this.duck(.8, .35 + e.level * .15); this.loud(() => { if (e.level === 3) { this.tone(1, 1.8, 'sine', 74, 19); this.noise(1, 2.2, 'lowpass', 1400, 40, .05); } this.tone(1, .9, 'sine', 110, 24); this.noise(1, 1.1, 'lowpass', 2300, 55); this.noise(.8, .22, 'highpass', 1100, 500); }); break;
      case 'block': this.loud(() => { this.tone(.4, .08, 'square', 260 * r, 120); this.noise(.45, .05, 'bandpass', 1900, 900); }); this.tone(.4, .1, 'sine', 130, 60); break;
      case 'jump': this.noise(.12, .12, 'bandpass', 420, 900); break;
      case 'konter': this.duck(1.3, .12); this.tone(.55, 1.1, 'sine', 110, 34); this.noise(.35, .9, 'lowpass', 2200, 160); [0, .34, .68].forEach(d => this.tone(.45, .12, 'sine', 62, 44, d)); break;
      case 'slip': this.noise(.5, .22, 'bandpass', 700, 4200); this.tone(.3, .2, 'triangle', 220, 880); break;
      case 'flip': this.noise(.24, .16, 'bandpass', 600, 1700); break;
      case 'evade': this.noise(.3, .16, 'highpass', 1400, 4200); if (e.perfect) { this.duck(.5, .15); this.tone(.5, .3, 'sine', 90, 40); } break;
      case 'tell': if (e.warn === 'dodge') { this.tone(.2, .22, 'sawtooth', 180, 330); this.tone(.16, .1, 'triangle', 1040, 1040); } break;
      case 'dash': this.noise(.18, .14, 'bandpass', 900, 380); break;
      case 'land': this.loud(() => { this.tone(e.hard ? .9 : .25, e.hard ? .22 : .09, 'sine', 130, 34); this.noise(e.hard ? .5 : .12, .13, 'lowpass', 900, 130); }); break;
      case 'kodown': if (e.small) { this.loud(() => this.tone(.7, .3, 'sine', 100, 28)); break; } this.stab('ko', .7); break;
      case 'helped': case 'cleared':
      case 'revive': [523, 659, 784].forEach((f, i) => this.tone(.1, .12, 'triangle', f, f, i * .07)); break;
    }
  }
}
