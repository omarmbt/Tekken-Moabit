// Geräusche der Natur-Arenen, im Browser erzeugt. S = Sound aus audio.js. Bewusst leiser als die Treffer.
const LAST = {};
export function naturTon(S, k) {
  if (!S.ctx || !S.on || S.ctx.state !== 'running') return; const now = S.ctx.currentTime; if (now - (LAST[k] ?? -9) < .4) return; LAST[k] = now; const r = .9 + Math.random() * .2;
  switch (k) {
    case 'donner': S.noise(.34, .12, 'highpass', 2400, 900, .1); S.noise(.5, 1.9, 'lowpass', 520 * r, 60, .16); S.noise(.3, 1.4, 'lowpass', 260, 50, .7); S.tone(.3, 1.3, 'sine', 62, 26, .18); break;
    case 'welle': S.noise(.13, 1.6, 'bandpass', 380, 1500 * r); S.noise(.1, 1.3, 'highpass', 2600, 1200, .7); break;
    case 'ausbruch': S.noise(.5, 2.4, 'lowpass', 700, 70); S.tone(.42, 1.8, 'sine', 70, 24); S.noise(.18, 1.6, 'bandpass', 900, 240, .2); break;
    case 'bombe': S.noise(.36, .5, 'lowpass', 1100, 90); S.tone(.32, .45, 'sine', 95, 32); S.noise(.1, .9, 'highpass', 3000, 1800, .1); break;
    case 'beben': S.noise(.36, 2.3, 'lowpass', 170, 70); S.tone(.24, 2.2, 'triangle', 44, 30); break;
    case 'lava': S.noise(.16, 3, 'lowpass', 240, 620); break;
    case 'trommel': S.tone(.24, .3, 'sine', 118 * r, 52); S.noise(.07, .06, 'lowpass', 900, 200); S.tone(.14, .2, 'sine', 150 * r, 74, .26); break;
    case 'gong': for (const [f, v] of [[98, .3], [147, .16], [236, .12], [391, .07]]) S.tone(v, 3.2, 'sine', f, f * .985); S.noise(.12, .3, 'bandpass', 700, 300); break;
    case 'loewe': { // Brüllen: tiefer, rauer Ton durch zwei Filter, hebt an und fällt ab
      const c = S.ctx, t = now + .15, L = 1.5, g = c.createGain(), o = c.createOscillator(), n = c.createBufferSource(), w = c.createOscillator(), wg = c.createGain(), ng = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(72 * r, t); o.frequency.linearRampToValueAtTime(118 * r, t + .4); o.frequency.exponentialRampToValueAtTime(52 * r, t + L); w.type = 'square'; w.frequency.value = 27; wg.gain.value = 16; w.connect(wg).connect(o.frequency); n.buffer = S.noiseBuf; n.loop = true; ng.gain.value = .5;
      g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(.3, t + .28); g.gain.setValueAtTime(.3, t + .7); g.gain.exponentialRampToValueAtTime(.001, t + L); for (const [f, q, v] of [[260, 1.6, 1.5], [620, 2.4, .9]]) { const b = c.createBiquadFilter(), a = c.createGain(); b.type = 'bandpass'; b.frequency.setValueAtTime(f * .8, t); b.frequency.linearRampToValueAtTime(f * 1.3, t + .4); b.frequency.linearRampToValueAtTime(f * .7, t + L); b.Q.value = q; a.gain.value = v; o.connect(b); n.connect(ng).connect(b); b.connect(a).connect(g); }
      g.connect(S.out); for (const s of [o, w, n]) { s.start(t); s.stop(t + L); } break; }
  }
}
