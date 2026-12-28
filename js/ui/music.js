// Eigene Rockmusik, komplett im Browser gebaut: Gitarren (gezupfte Saite durch einen übersteuerten Verstärker), Bass, Schlagzeug, Leadgitarre.
// Jedes Stück wird einmal im Hintergrund fertig gerechnet und danach nur noch abgespielt. Das kostet im Kampf keine Rechenzeit.
// Töne sind Halbtöne über dem tiefen D der Gitarre. Ein Takt hat 16 Schritte.
export const RATE = 32000;
const D = 73.42, hz = n => D * 2 ** (n / 12);
// Gitarre: [Schritt, Länge, Ton, 1 = abgedämpft]. Bass und Schlagzeug laufen mit.
const chug = (n, at) => at.map(i => [i, 1, n, 1]), gallop = n => chug(n, [0, 2, 3, 4, 6, 7]), run8 = n => [0, 2, 4, 6, 8, 10, 12, 14].map(i => [i, 2, n, i % 8 ? 1 : 0]), drive = n => [[0, 3, n], [3, 3, n], [6, 2, n], [8, 3, n], [11, 3, n], [14, 2, n]];
const RIFF = [[...gallop(0), [8, 3, 3], [11, 3, 5], [14, 2, 3]], [...gallop(0), [8, 4, 7], [12, 4, 6]], [...gallop(0), [8, 3, 3], [11, 3, 5], [14, 2, 8]], [[0, 3, 10], [3, 3, 8], [6, 2, 7], [8, 3, 5], [11, 3, 3], [14, 2, 1]]];
const BREAK = [[...chug(0, [0, 1, 2, 4, 5, 6, 8, 9, 10]), [12, 2, 1], [14, 2, 3]], [...chug(0, [0, 1, 2, 4, 5, 6, 8, 9, 10]), [12, 2, 6], [14, 2, 5]]];
// Schlagzeug je Takt: k = Bassdrum, s = Snare, h = Becken, x = Crash, t = Toms (Höhe 1 bis 3)
const beat = (k, s, h, x = '') => ({ k, s, h, x }), GALLOP = beat('x.xx..xxx.x...x.', '....x.......x...', 'x.x.x.x.x.x.x.x.'), PUNK = beat('x..x..x.x.x...x.', '....x.......x..x', 'X...X...X...X...'), DOUBLE = beat('xxxxxxxxxxxxxxxx', '....x.......x...', 'X...X...X...X...'), HALF = beat('x..x..x.....x.x.', '........x.......', 'X...X...X...X...'), TOMS = { k: 'x...x...x...x...', s: '............x.xx', h: '', x: '', t: '3.33.32.3.33.2.1' }, FILL = { k: 'x...x...x.x.x.x.', s: 'x.xxx.xx........', h: '', x: '', t: '........33221111' };
const crash = b => ({ ...b, x: 'x' });
// Leadgitarre: [Schritt ab Beginn des Abschnitts, Länge, Ton]
const HOOK = [[0, 6, 27], [6, 2, 24], [8, 4, 27], [12, 4, 29], [16, 6, 29], [22, 2, 26], [24, 4, 29], [28, 4, 31], [32, 10, 31], [42, 2, 36], [44, 2, 34], [46, 2, 31], [48, 6, 34], [54, 6, 31], [60, 4, 27], [64, 6, 36], [70, 2, 34], [72, 4, 32], [76, 4, 31], [80, 6, 34], [86, 2, 32], [88, 4, 31], [92, 4, 29], [96, 8, 31], [104, 4, 35], [108, 4, 38], [112, 14, 38]];
const arp = (at, ...T) => T.flatMap((c, k) => Array.from({ length: 16 }, (_, i) => [at + k * 16 + i, 1, c[[0, 1, 2, 3, 2, 1, 2, 3, 0, 1, 2, 3, 4, 3, 2, 1][i]]]));
export const TRACKS = {
  fight: { bpm: 174, bars: 24, guitar: [...RIFF, ...RIFF, ...[8, 10, 0, 3, 8, 10, 7, 7].map(drive), ...BREAK, ...BREAK, ...[0, 8, 5].map(drive), [[0, 6, 7], [6, 6, 8], [12, 4, 7]]],
    drums: [crash(GALLOP), GALLOP, GALLOP, GALLOP, crash(GALLOP), GALLOP, GALLOP, FILL, crash(PUNK), PUNK, PUNK, PUNK, crash(PUNK), PUNK, PUNK, FILL, crash(HALF), HALF, crash(DOUBLE), DOUBLE, crash(DOUBLE), DOUBLE, DOUBLE, FILL],
    lead: [[4, [[48, 4, 24], [52, 2, 27], [54, 2, 29], [56, 4, 30], [60, 4, 29]]], [8, HOOK], [18, [[0, 2, 36], [2, 2, 35], [4, 2, 36], [6, 2, 31], [8, 2, 32], [10, 2, 31], [12, 2, 29], [14, 2, 27], [16, 3, 29], [19, 3, 30], [22, 2, 31], [24, 8, 36]]], [20, arp(0, [24, 27, 31, 36, 39], [20, 24, 27, 32, 36], [24, 29, 32, 36, 41])], [23, [[0, 6, 38], [6, 6, 37], [12, 4, 35]]]], pad: [[8, [8, 10, 0, 3, 8, 10, 7, 7]], [20, [0, 8, 5, 7]]] },
  // Zweite Hälfte im Boss-Kampf: langsamer, schwerer, mit durchlaufender Bassdrum
  riese: { bpm: 138, bars: 16, guitar: [...[0, 0, 1, 0].map(run8), ...BREAK, ...[0, 1].map(run8), ...[0, 1, 8, 7].map(drive), ...BREAK, drive(1), [[0, 6, 7], [6, 6, 6], [12, 4, 1]]],
    drums: [crash(HALF), HALF, HALF, HALF, crash(DOUBLE), DOUBLE, DOUBLE, FILL, crash(HALF), HALF, HALF, HALF, crash(DOUBLE), DOUBLE, DOUBLE, FILL],
    lead: [[4, [[0, 8, 24], [8, 4, 25], [12, 4, 24], [16, 12, 19], [28, 4, 20], [32, 8, 24], [40, 4, 25], [44, 4, 28], [48, 14, 25]]], [8, [[0, 6, 31], [6, 2, 32], [8, 8, 31], [16, 6, 25], [22, 2, 24], [24, 8, 28], [32, 6, 32], [38, 2, 31], [40, 8, 27], [48, 14, 31]]], [12, arp(0, [24, 25, 31, 36, 37], [20, 24, 25, 32, 36])]], pad: [[8, [0, 1, 8, 7]]] },
  menu: { bpm: 152, bars: 16, guitar: [...[0, 0, 8, 10].map(run8), ...[0, 0, 8].map(run8), [[0, 8, 5], [8, 8, 7]], ...[0, 8, 5, 7, 0, 8, 10].map(drive), [[0, 6, 7], [6, 6, 8], [12, 4, 7]]],
    drums: [crash(TOMS), TOMS, TOMS, TOMS, crash(HALF), HALF, HALF, FILL, crash(PUNK), PUNK, PUNK, PUNK, crash(PUNK), PUNK, PUNK, FILL],
    lead: [[4, [[0, 6, 24], [6, 6, 27], [12, 4, 26], [16, 12, 24], [28, 4, 19], [32, 6, 20], [38, 6, 24], [44, 4, 27], [48, 8, 29], [56, 8, 25]]], [8, [[0, 6, 31], [6, 2, 29], [8, 8, 27], [16, 6, 32], [22, 2, 31], [24, 8, 27], [32, 6, 29], [38, 2, 27], [40, 8, 24], [48, 8, 25], [56, 8, 31], [64, 6, 36], [70, 2, 34], [72, 8, 31], [80, 6, 32], [86, 2, 34], [88, 8, 36], [96, 6, 34], [102, 6, 38], [108, 4, 39], [112, 14, 38]]]], pad: [[8, [0, 8, 5, 7, 0, 8, 10, 7]]] },
};
export const seconds = t => t.bars * 4 * 60 / t.bpm;

const dice = seed => () => (seed = (seed * 48271) % 2147483647) / 2147483647 * 2 - 1;
// Gezupfte Saite: ein kurzes Rauschen läuft im Kreis und wird dabei immer weicher
export function string(out, f, amp, mute, seed) {
  const r = dice(seed), P = RATE / f - .5, N = Math.floor(P), fr = P - N, c = (1 - fr) / (1 + fr), L = new Float32Array(N), keep = Math.pow(.001, 1 / (f * (mute ? .16 : 3.2))), bright = mute ? .42 : .5; let last = 0, x1 = 0, y1 = 0, p = 0, low = 0;
  for (let i = 0; i < N; i++) { low += (r() - low) * (mute ? .45 : .8); L[i] = low; } const pick = Math.max(1, Math.floor(N * .14)), B = L.slice(); for (let i = 0; i < N; i++) L[i] = B[i] - B[(i + N - pick) % N];
  for (let i = 0; i < out.length; i++) { const v = L[p], a = v * (1 - bright) + last * bright; last = v; const y = c * a + x1 - c * y1; x1 = a; y1 = y; L[p] = y * keep; if (++p === N) p = 0; out[i] += v * amp; }
}
function make(ctx, len, fn) { const b = ctx.createBuffer(1, Math.ceil(len * RATE), RATE); fn(b.getChannelData(0)); return b; }
const drums = ctx => {
  const r = dice(77), T = (len, fn) => make(ctx, len, d => { for (let i = 0; i < d.length; i++) d[i] = fn(i / RATE, i / d.length); }), env = (t, k) => Math.exp(-t * k); let n1 = 0, n2 = 0, h1 = 0, q1 = 0;
  const hiss = () => { const x = r(); q1 = .82 * (q1 + x - h1); h1 = x; return q1; }, metal = t => [3170, 4210, 5330, 6470, 7390].reduce((a, f) => a + Math.sign(Math.sin(6.283 * f * t)), 0) / 5, sweep = (t, a, b, k) => Math.sin(6.283 * (b * t + (a - b) / k * (1 - Math.exp(-k * t))));
  return { k: T(.26, t => Math.tanh(sweep(t, 210, 47, 38) * env(t, 15) * 2.1) * .95 + (t < .006 ? r() * .8 * (1 - t / .006) : 0)), s: T(.3, t => { const x = r(); n1 += (x - n1) * .75; n2 += (n1 - n2) * .08; return Math.tanh(((n1 - n2) * env(t, 15) * 1.7 + sweep(t, 330, 188, 60) * env(t, 26) * 1.2) * 1.5) * .8; }), h: T(.06, t => (hiss() * .7 + metal(t) * .3) * env(t, 70) * .5), H: T(.5, t => (hiss() * .6 + metal(t) * .35) * env(t, 7) * .4), x: T(1.7, t => (hiss() * .8 + metal(t) * .2) * env(t, 2.6) * .75), t1: T(.3, t => Math.tanh(sweep(t, 300, 165, 22) * env(t, 10) * 1.8) * .8), t2: T(.34, t => Math.tanh(sweep(t, 240, 122, 20) * env(t, 9) * 1.8) * .85), t3: T(.4, t => Math.tanh(sweep(t, 190, 84, 18) * env(t, 8) * 1.8) * .9) };
};
const curve = k => { const c = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = i / 1024 - 1; c[i] = Math.tanh(x * k + .12) - Math.tanh(.12); } return c; };
// Verstärker und Box: erst übersteuern, dann alles Kratzige über 5 kHz weg
function amp(ctx, gain, pan, to, level, top = 4900) {
  const n = (type, f, q, g) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q) b.Q.value = q; if (g) b.gain.value = g; return b; }, G = v => { const g = ctx.createGain(); g.gain.value = v; return g; }, ws = ctx.createWaveShaper(), p = ctx.createStereoPanner(), input = G(1); ws.curve = curve(gain); ws.oversample = '2x'; p.pan.value = pan;
  [input, n('highpass', 120, .7), ws, n('highpass', 78, .7), n('peaking', 380, 1, -2), n('peaking', 850, .8, 3.5), n('peaking', 2400, .8, 2.5), n('lowpass', top, .7), n('lowpass', top * 1.15, .6), G(level), p, to].reduce((a, b) => (a.connect(b), b)); return input;
}
const pause = () => new Promise(r => setTimeout(r, 0)); // zwischendurch das Bild weiterlaufen lassen
async function render(length, build) { const O = window.OfflineAudioContext || window.webkitOfflineAudioContext, ctx = new O(2, Math.ceil(length * RATE), RATE); await build(ctx); return ctx.startRendering(); }
// Fertiges Stück: endlos abspielbar, der Nachklang vom Ende liegt schon über dem Anfang
export async function track(ac, name) {
  const T = TRACKS[name], len = seconds(T), step = len / T.bars / 16, raw = await render(len + 1.6, async ctx => {
    const mix = ctx.createGain(), out = mix; out.connect(ctx.destination); const sub = ctx.createGain(); sub.gain.value = 1; sub.connect(out); const L = amp(ctx, 9, -.75, out, .30), R = amp(ctx, 8, .75, out, .30), LEAD = amp(ctx, 5, .08, sub, .27, 5600), BASS = amp(ctx, 2.4, 0, out, .5, 2600), K = drums(ctx), cache = new Map();
    const hit = (buf, t, v, to, end, rate = 1) => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf; s.playbackRate.value = rate; g.gain.setValueAtTime(v, t); if (end) { g.gain.setValueAtTime(v, Math.max(t, end - .012)); g.gain.linearRampToValueAtTime(0, end); } s.connect(g).connect(to); s.start(t); if (end) s.stop(end + .01); };
    const chord = (n, mute, side) => { const key = n + '/' + mute + '/' + side; if (!cache.has(key)) cache.set(key, make(ctx, mute ? .3 : 1.1, d => { for (const [k, a] of mute ? [[0, 1], [7, .55]] : [[0, 1], [7, .8], [12, .7]]) string(d, hz(n + k) * (1 + side * .0016), a * .42, mute, 11 + n * 31 + k * 7 + side * 101 + mute); })); return cache.get(key); }, low = (n, mute) => { const key = 'b' + n + mute; if (!cache.has(key)) cache.set(key, make(ctx, 1.1, d => string(d, hz(n - 12 < -14 ? n : n - 12), 1, mute, 5 + n))); return cache.get(key); };
    for (let b = 0; b < T.bars; b++) {
      const t0 = b * 16 * step, S = T.drums[b]; for (const [i, l, n, m = 0] of T.guitar[b]) { const t = t0 + i * step, e = t + l * step * (m ? 1 : .97); hit(chord(n, m, 0), t, m ? 1.15 : .95, L, e); hit(chord(n, m, 1), t + .004, m ? 1.15 : .95, R, e); hit(low(n, m), t, .8, BASS, e); }
      for (let i = 0; i < 16; i++) { const t = t0 + i * step, q = i % 4 ? .82 : 1; if (S.k[i] === 'x') hit(K.k, t, .62 * q, out); if (S.s[i] === 'x') hit(K.s, t, i % 4 && i > 12 ? .4 : .62, out); if (S.h[i] === 'x') hit(K.h, t, .3 * q, out); if (S.h[i] === 'X') hit(K.H, t, .3, out); if (S.x[i] === 'x') hit(K.x, t, .42, out); const m = S.t?.[i]; if (m > 0) hit(K['t' + m], t, .55, out); }
      await pause();
    }
    // Leadgitarre: singender Ton, gleitet in die Note, Vibrato erst nach kurzer Zeit, dazu ein leises Echo
    const e1 = ctx.createDelay(1), eg = ctx.createGain(), ef = ctx.createGain(); e1.delayTime.value = step * 3; eg.gain.value = .22; ef.gain.value = .3; sub.connect(e1); e1.connect(eg).connect(out); e1.connect(ef).connect(e1);
    for (const [bar, notes] of T.lead) for (const [i, l, n] of notes) for (const [det, v] of [[-4, .5], [5, .4], [1203, .2]]) {
      const t = (bar * 16 + i) * step, e = t + l * step, o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.detune.value = det; o.frequency.setValueAtTime(hz(n - (l > 3 ? 1 : 0)), t); o.frequency.exponentialRampToValueAtTime(hz(n), t + .05);
      if (l > 3) { const w = ctx.createOscillator(), wg = ctx.createGain(); w.frequency.value = 5.8; wg.gain.setValueAtTime(0, t + .14); wg.gain.linearRampToValueAtTime(26, Math.max(t + .3, e - .05)); w.connect(wg).connect(o.detune); w.start(t); w.stop(e + .05); }
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .008); g.gain.setTargetAtTime(v * .72, t + .02, .12); g.gain.setTargetAtTime(.0001, e - .018, .012); o.connect(g).connect(LEAD); o.start(t); o.stop(e + .06);
    }
    // Dunkle Streicherfläche unter dem Refrain
    const pf = ctx.createBiquadFilter(); pf.type = 'lowpass'; pf.frequency.value = 1500; pf.connect(out); for (const [bar, roots] of T.pad) roots.forEach((n, k) => { const t = (bar + k) * 16 * step, e = t + 16 * step, third = [8, 10, 3].includes(n) || n === 7 ? 4 : 3; for (const q of [12, 19, 12 + third, 24]) for (const det of [-9, 8]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = hz(n + q); o.detune.value = det; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.022, t + .06); g.gain.setValueAtTime(.022, e - .05); g.gain.linearRampToValueAtTime(0, e + .05); o.connect(g).connect(pf); o.start(t); o.stop(e + .06); } });
  });
  await pause(); const n = Math.round(len * RATE), out = ac.createBuffer(2, n, RATE); let peak = 0; for (const c of [0, 1]) { const a = raw.getChannelData(c), d = out.getChannelData(c); d.set(a.subarray(0, n)); for (let i = n; i < a.length; i++) d[i - n] += a[i]; for (let i = 0; i < n; i += 3) peak = Math.max(peak, Math.abs(d[i])); await pause(); }
  const k = 1.55 / peak; for (const c of [0, 1]) { const d = out.getChannelData(c); for (let i = 0; i < n; i++) d[i] = Math.tanh(d[i] * k) * .92; await pause(); } return out;
}
// Einzelne harte Akkorde für „Kampf!“, K.o. und Sieg. Liste: [Zeit, Länge, Ton]
export const STABS = { go: [[0, .1, 0], [.12, .1, 0], [.24, .9, 3]], ko: [[0, .16, 7], [.17, .16, 6], [.34, 1.5, 0]], win: [[0, .15, 0], [.16, .15, 0], [.32, .3, 3], [.64, .3, 5], [.96, 1.5, 0]] };
export async function stab(name) {
  const S = STABS[name], end = S.at(-1)[0] + S.at(-1)[1]; return render(end + .3, async ctx => { const L = amp(ctx, 9, -.7, ctx.destination, .3), R = amp(ctx, 8, .7, ctx.destination, .3); for (const [t, l, n] of S) for (const [side, to] of [[0, L], [1, R]]) { const b = make(ctx, l + .2, d => { for (const [k, a] of [[0, 1], [7, .8], [12, .7]]) string(d, hz(n + k) * (1 + side * .0018), a * .45, 0, 3 + n + k + side * 50); }), s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.setValueAtTime(1, t); g.gain.setValueAtTime(1, t + l * .6); g.gain.linearRampToValueAtTime(0, t + l); s.connect(g).connect(to); s.start(t); } });
}
