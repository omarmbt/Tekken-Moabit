// Die Band: spielt die Lieder aus data/lieder.js live im Browser, eigene Musik ohne Audiodateien.
// Jedes Instrument wird einmal als einzelne Töne gerechnet (wenige Megabyte), danach setzt die Band Takt für Takt daraus zusammen.
// So gibt es keine Schleife: Muster, Wirbel und Melodie entstehen jedes Mal neu, und die Musik wechselt mitten im Lied zur Situation.
import { LEITER, GITARRE, BASS, SCHLAGZEUG, WIRBEL, LIEDER } from '../data/lieder.js';
export const RATE = 32000;
const D = 73.42, hz = n => D * 2 ** (n / 12), LOW = 22050;
const dice = seed => () => (seed = (seed * 48271) % 2147483647) / 2147483647 * 2 - 1;
// Gezupfte Saite: ein kurzes Rauschen läuft im Kreis und wird dabei immer weicher
export function string(out, f, amp, mute, seed, rate = RATE, hold = 3.2) {
  const r = dice(seed), P = rate / f - .5, N = Math.floor(P), fr = P - N, c = (1 - fr) / (1 + fr), L = new Float32Array(N), keep = Math.pow(.001, 1 / (f * (mute ? .16 : hold))), bright = mute ? .42 : .5; let last = 0, x1 = 0, y1 = 0, p = 0, low = 0;
  for (let i = 0; i < N; i++) { low += (r() - low) * (mute ? .45 : .8); L[i] = low; } const pick = Math.max(1, Math.floor(N * .14)), B = L.slice(); for (let i = 0; i < N; i++) L[i] = B[i] - B[(i + N - pick) % N];
  for (let i = 0; i < out.length; i++) { const v = L[p], a = v * (1 - bright) + last * bright; last = v; const y = c * a + x1 - c * y1; x1 = a; y1 = y; L[p] = y * keep; if (++p === N) p = 0; out[i] += v * amp; }
}
function make(ctx, len, fn) { const b = ctx.createBuffer(1, Math.ceil(len * ctx.sampleRate), ctx.sampleRate); fn(b.getChannelData(0)); return b; }
const curve = k => { const c = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = i / 1024 - 1; c[i] = Math.tanh(x * k + .12) - Math.tanh(.12); } return c; };
const filter = (ctx, type, f, q, g) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q) b.Q.value = q; if (g) b.gain.value = g; return b; }, vol = (ctx, v) => { const g = ctx.createGain(); g.gain.value = v; return g; }, chain = L => L.reduce((a, b) => (a.connect(b), b));
// Verstärker und Box: erst übersteuern, dann alles Kratzige oben weg
function amp(ctx, gain, to, level, top = 4200, pan = 0) {
  const ws = ctx.createWaveShaper(), p = ctx.createStereoPanner(), input = vol(ctx, 1); ws.curve = curve(gain); ws.oversample = '2x'; p.pan.value = pan;
  chain([input, filter(ctx, 'highpass', 110, .7), ws, filter(ctx, 'highpass', 78, .7), filter(ctx, 'peaking', 380, 1, -2), filter(ctx, 'peaking', 850, .8, 2.5), filter(ctx, 'lowpass', top, .7), filter(ctx, 'lowpass', top * 1.15, .6), vol(ctx, level), p, to]); return input;
}
const weich = (ctx, f) => { const a = filter(ctx, 'lowpass', f, .6); a.connect(ctx.destination); return a; };
const rund = ctx => { const a = vol(ctx, 1), ws = ctx.createWaveShaper(); ws.curve = curve(2.2); chain([a, filter(ctx, 'lowpass', 900, .5), ws, filter(ctx, 'highpass', 30, .7), filter(ctx, 'peaking', 160, .8, 3), filter(ctx, 'lowpass', 1100, .5), ctx.destination]); return a; }; // Bass: warm, mit genug Obertönen für kleine Lautsprecher
const pause = () => new Promise(r => setTimeout(r, 0)); // zwischendurch das Bild weiterlaufen lassen
async function render(length, build, ch = 2, rate = RATE) { const O = window.OfflineAudioContext || window.webkitOfflineAudioContext, ctx = new O(ch, Math.ceil(length * rate), rate); await build(ctx); return ctx.startRendering(); }

// ---- Instrumente: from bis to in Halbtönen, alle drei Halbtöne ein echter Ton (dazwischen wird leicht verstimmt), len in Sekunden ----
const saw = (ctx, n, det, v, t, len, to, type = 'sawtooth') => { const o = ctx.createOscillator(), g = vol(ctx, v); o.type = type; o.frequency.value = hz(n); o.detune.value = det; o.connect(g).connect(to); o.start(t); o.stop(t + len); return o; };
const wobble = (ctx, os, t, len, from, depth, f = 5.2) => { const w = ctx.createOscillator(), g = ctx.createGain(); w.frequency.value = f; g.gain.setValueAtTime(0, t + from); g.gain.linearRampToValueAtTime(depth, t + from + .5); w.connect(g); for (const o of os) g.connect(o.detune); w.start(t); w.stop(t + len); };
const strum = (ctx, n, mute, side, len) => make(ctx, len, d => { for (const [k, a] of mute ? [[0, 1], [7, .5]] : [[0, 1], [7, .75], [12, .6]]) string(d, hz(n + k) * (1 + side * .0016), a * .4, mute, 11 + n * 31 + k * 7 + side * 101 + mute, ctx.sampleRate); });
const play = (ctx, buf, t, to) => { const s = ctx.createBufferSource(); s.buffer = buf; s.connect(to); s.start(t); };
const TOENE = {
  gitL: { from: -2, to: 10, len: 2.3, make: (c, n, t, l) => play(c, strum(c, n, 0, 0, l), t, c.amp ||= amp(c, 4.5, c.destination, .42)) }, gitR: { from: -2, to: 10, len: 2.3, make: (c, n, t, l) => play(c, strum(c, n, 0, 1, l), t, c.amp ||= amp(c, 4, c.destination, .42)) },
  dampL: { from: -2, to: 10, len: .32, make: (c, n, t, l) => play(c, strum(c, n, 1, 0, l), t, c.amp ||= amp(c, 5, c.destination, .5, 3400)) }, dampR: { from: -2, to: 10, len: .32, make: (c, n, t, l) => play(c, strum(c, n, 1, 1, l), t, c.amp ||= amp(c, 4.5, c.destination, .5, 3400)) },
  bass: { from: -14, to: 13, len: 1.9, rate: LOW, make: (c, n, t, l) => play(c, make(c, l, d => string(d, hz(n), 1, 0, 5 + n + 40, LOW, 2.4)), t, c.amp ||= rund(c)) },
  klar: { from: 9, to: 42, len: 1.7, rate: LOW, make: (c, n, t, l) => play(c, make(c, l, d => { string(d, hz(n), .6, 0, 71 + n, LOW, 1.7); string(d, hz(n) * 1.003, .4, 0, 171 + n, LOW, 1.7); }), t, c.amp ||= weich(c, 3000)) },
  klavier: { from: 12, to: 45, len: 2.1, rate: LOW, make: (c, n, t, l) => play(c, make(c, l, d => { const f = hz(n), R = 6.2832 / LOW; for (let k = 1; k <= 7 && f * k < 6000; k++) { const v = .42 / k ** 1.5, w = f * k * (1 + k * k * .0004) * R, q = (1.5 + k * .9 + f / 700) / LOW; for (let i = 0; i < d.length; i++) d[i] += (Math.sin(w * i) + .6 * Math.sin(w * 1.0011 * i + k)) * v * Math.exp(-q * i) * Math.min(1, i / 60); } }), t, c.destination) },
  git: { from: 19, to: 46, len: 2.6, make(c, n, t, l) { const pre = vol(c, 1); c.amp ||= amp(c, 2.4, c.destination, .5, 2900); pre.connect(filter(c, 'lowpass', 2100, .7)).connect(c.amp); pre.gain.setValueAtTime(0, t); pre.gain.linearRampToValueAtTime(.55, t + .012); pre.gain.setTargetAtTime(.38, t + .05, .3); pre.gain.setTargetAtTime(0, t + l - .25, .06); const os = [saw(c, n, -5, .5, t, l, pre), saw(c, n, 5, .4, t, l, pre), saw(c, n, 0, .5, t, l, pre, 'triangle')]; for (const o of os) { o.frequency.setValueAtTime(hz(n) * .965, t); o.frequency.exponentialRampToValueAtTime(hz(n), t + .05); } wobble(c, os, t, l, .3, 15); } },
  geige: { from: 7, to: 46, len: 3.1, rate: LOW, make(c, n, t, l) { const pre = vol(c, 0), lp = filter(c, 'lowpass', Math.min(3200, 900 + hz(n) * 2.2), .5); pre.connect(lp).connect(c.destination); pre.gain.setValueAtTime(0, t); pre.gain.linearRampToValueAtTime(.2, t + .13); pre.gain.setValueAtTime(.2, t + l - .4); pre.gain.linearRampToValueAtTime(0, t + l - .02); wobble(c, [-9, -3, 4, 10].map(d => saw(c, n, d, .5, t, l, pre)), t, l, .15, 6, 4.9); } },
  chor: { from: 7, to: 40, len: 3.1, rate: LOW, make(c, n, t, l) { const pre = vol(c, 0); for (const [f, q, v] of [[620, 4, 1], [1040, 6, .55], [2500, 8, .12]]) { const g = vol(c, v); pre.connect(filter(c, 'bandpass', f, q)).connect(g).connect(c.destination); } const low = vol(c, .25); pre.connect(filter(c, 'lowpass', 420, .5)).connect(low).connect(c.destination); pre.gain.setValueAtTime(0, t); pre.gain.linearRampToValueAtTime(.5, t + .22); pre.gain.setValueAtTime(.5, t + l - .5); pre.gain.linearRampToValueAtTime(0, t + l - .02); wobble(c, [-11, -4, 3, 9].map(d => saw(c, n, d, .4, t, l, pre)), t, l, .1, 12, 4.4); } },
};
const TROMMELN = () => {
  const r = dice(77), env = (t, k) => Math.exp(-t * k); let n1 = 0, n2 = 0, h1 = 0, q1 = 0, l1 = 0; const soft = x => (l1 += (x - l1) * .74), hiss = () => { const x = r(); q1 = .82 * (q1 + x - h1); h1 = x; return q1; }, metal = t => [3170, 4210, 5330, 6470, 7390].reduce((a, f) => a + Math.sin(6.283 * f * t), 0) / 5, sweep = (t, a, b, k) => Math.sin(6.283 * (b * t + (a - b) / k * (1 - Math.exp(-k * t))));
  return { k: [.3, t => Math.tanh(sweep(t, 170, 46, 34) * env(t, 13) * 1.8) * .95 + (t < .004 ? r() * .3 * (1 - t / .004) : 0)], s: [.32, t => { const x = r(); n1 += (x - n1) * .55; n2 += (n1 - n2) * .07; return Math.tanh(((n1 - n2) * env(t, 14) * 1.5 + sweep(t, 290, 180, 55) * env(t, 22) * 1.1) * 1.2) * .75; }], h: [.07, t => soft(hiss() * .7 + metal(t) * .2) * env(t, 60) * .6], r: [.55, t => soft(hiss() * .4 + metal(t) * .45) * env(t, 8) * .45], x: [2, t => soft(hiss() * .8 + metal(t) * .15) * env(t, 2.4) * .8], c: [.08, t => (Math.sin(6.283 * 820 * t) * .5 + Math.sin(6.283 * 1230 * t) * .25) * env(t, 70)],
    t1: [.36, t => Math.tanh(sweep(t, 260, 150, 18) * env(t, 9) * 1.4) * .8], t2: [.4, t => Math.tanh(sweep(t, 210, 112, 16) * env(t, 8) * 1.4) * .85], t3: [.5, t => Math.tanh(sweep(t, 165, 78, 14) * env(t, 7) * 1.4) * .9], b: [.9, t => Math.tanh(sweep(t, 120, 48, 12) * env(t, 4.6) * 1.6) * .9 + r() * .12 * env(t, 45)] };
};
const VOL = { git: .3, geige: .34, klavier: .5, chor: .42 };
// Welche Instrumente braucht ein Lied?
export const besetzung = L => { const S = new Set(['schlag', 'bass']), Ts = Object.values(L.teile); if (Ts.some(T => T.g)) for (const k of ['gitL', 'gitR', 'dampL', 'dampR']) S.add(k); for (const T of Ts) { if (T.f) S.add(T.f); if (T.z) S.add(T.z); for (const l of T.l || []) S.add(l); } return [...S]; };

export class Band {
  // leicht = schwaches Gerät: ohne Hall. zufall nur für Tests austauschbar
  constructor(ctx, out, { leicht = false, zufall = Math.random } = {}) {
    this.c = ctx; this.r = zufall; this.toene = {}; this.laedt = {}; this.nimm = null; this.lauf = {}; this.zuletzt = []; this.grund = 0;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 2.5; comp.attack.value = .02; comp.release.value = .25; this.ein = vol(ctx, 1); chain([this.ein, filter(ctx, 'highpass', 38, .7), filter(ctx, 'highshelf', 2600, 0, 1.5), comp, vol(ctx, 1.15), out]);
    // Echo und Raum: macht alles weicher
    const e = ctx.createDelay(1), back = vol(ctx, .3); this.echo = vol(ctx, .3); this.echoZeit = e.delayTime; e.delayTime.value = .36; chain([this.echo, filter(ctx, 'lowpass', 2200, .5), e, this.ein]); e.connect(back).connect(e);
    this.raum = vol(ctx, .5); if (!leicht) { const v = ctx.createConvolver(), n = Math.floor(ctx.sampleRate * 1.3), b = ctx.createBuffer(2, n, ctx.sampleRate); for (const s of [0, 1]) { const d = b.getChannelData(s), r = dice(9 + s * 50); let l = 0; for (let i = 0; i < n; i++) { const u = i / n; l += (r() - l) * (.5 - u * .38); d[i] = l * Math.exp(-u * 5.5) * Math.min(1, i / 300); } } v.buffer = b; chain([this.raum, v, this.ein]); }
  }
  wahl(L) { return L[Math.floor(this.r() * L.length) % L.length]; }
  // Ein Instrument rechnen, immer nur eines zugleich
  async lade(k) {
    if (this.toene[k]) return; const S = this.toene[k] = {}; if (k === 'schlag') { for (const [n, [len, fn]] of Object.entries(TROMMELN())) { const b = this.c.createBuffer(1, Math.ceil(len * RATE), RATE), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = fn(i / RATE) * Math.min(1, (d.length - i) / 200); S[n] = b; await pause(); } S.fertig = true; return; }
    const T = TOENE[k], rate = T.rate || RATE, L = []; for (let n = T.from; n <= T.to; n += 3) L.push(n); const slot = T.len + .06, raw = (await render(L.length * slot, async c => { for (const [i, n] of L.entries()) { T.make(c, n, i * slot, T.len); await pause(); } }, 1, rate)).getChannelData(0), N = Math.floor(T.len * rate);
    for (const [i, n] of L.entries()) { const at = Math.round(i * slot * rate), b = this.c.createBuffer(1, N, rate), d = b.getChannelData(0); d.set(raw.subarray(at, at + N)); let q = 0; for (let j = 0; j < N * .3; j++) q += d[j] * d[j]; const m = .16 / Math.max(.02, Math.sqrt(q / (N * .3))); for (let j = 0; j < N; j++) d[j] *= m * Math.min(1, (N - j) / 300); S[n] = b; await pause(); } S.fertig = true;
  }
  // Im Kampf genügen fürs Erste Schlagzeug, Bass und Gitarren, Flächen und Melodien kommen dazu, sobald sie gerechnet sind
  da(L) { const kern = ['kampf', 'riese'].includes(L.art) ? ['schlag', 'bass', 'gitL', 'gitR', 'dampL', 'dampR'] : besetzung(L); return kern.every(k => this.toene[k]?.fertig); }
  // Instrumente für die nächste Art holen. Fertig, sobald ein Lied der Art spielbar ist
  bereit(art) {
    const P = this.plan ||= {}, q = P[art] ||= { L: Object.entries(LIEDER).filter(([, l]) => l.art === art), offen: null, da: [] }; q.offen ||= [...new Set(['schlag', 'bass', ...q.L.flatMap(([, l]) => besetzung(l))])]; if (!q.offen.length) return q.da;
    q.offen = q.offen.filter(k => !this.toene[k]?.fertig); q.da = q.L.filter(([, l]) => this.da(l)).map(([n]) => n); const k = q.offen[0]; if (k && !this.busy) { this.busy = true; this.lade(k).catch(e => { this.toene[k].fertig = true; console.warn('Musik', e); }).finally(() => { this.busy = false; }); } return q.da;
  }
  // Jeden Bildtakt: art = welche Lieder, stufe: 0 Auftakt, 1 normal, 2 heiß. art '' = Stille
  update(art, stufe = 1, now = this.c.currentTime, voraus = .7) {
    const X = this.nimm; if (!art) { if (X) { this.weg(X, now + .02, .5); this.nimm = null; } return; } const da = this.bereit(art);
    if (X?.art !== art) { if (!da.length) { if (X) this.spiel(now, voraus, X.stufe); return; } const t = X ? this.schlag(X, now + .06) : now + .1; if (X) { this.merke(X, now); this.weg(X, t, .22); } this.neu(art, da, t, stufe, now); }
    this.spiel(now, voraus, stufe);
  }
  // nächster Schlag im alten Takt, damit der Wechsel im Rhythmus bleibt
  schlag(X, t) { const b = 60 / X.L.bpm; return X.t0 + Math.ceil((t - X.t0) / b) * b; }
  merke(X, now) { this.lauf[X.art] = { name: X.name, i: X.i, t: now }; }
  weg(X, t, len) { X.g.gain.cancelScheduledValues(t); X.g.gain.setValueAtTime(1, t); X.g.gain.linearRampToValueAtTime(0, t + len); X.aus = true; if (!this.c.startRendering) setTimeout(() => { for (const n of X.alle) n.disconnect(); }, (t - this.c.currentTime + len + 2.5) * 1000); }
  // Neues Lied, oder das vorige dieser Art geht weiter, wenn es erst kurz weg war (kleine Kämpfe in der Stadt)
  neu(art, da, t, stufe, now) {
    const M = this.lauf[art], weiter = M && now - M.t < 100 && da.includes(M.name), mein = Object.keys(LIEDER).filter(n => LIEDER[n].art === art), alt = mein.length > 1 ? this.zuletzt.filter(n => mein.includes(n)).slice(1 - mein.length) : [], frei = da.filter(n => !alt.includes(n)), name = weiter ? M.name : this.wahl(frei.length ? frei : da), L = LIEDER[name], c = this.c;
    if (!weiter) { this.zuletzt = this.zuletzt.filter(n => n !== name); this.zuletzt.push(name); } const g = vol(c, 1), alle = [g], bus = (v, pan = 0, raum = 0, echo = 0, hell = 0) => { const b = vol(c, v), p = c.createStereoPanner(); p.pan.value = pan; alle.push(b, p); if (hell) { const f = filter(c, 'lowpass', hell, .5); b.filter = f.frequency; b.connect(f).connect(p); alle.push(f); } else b.connect(p); p.connect(g); if (raum) { const s = vol(c, raum); p.connect(s).connect(this.raum); alle.push(s); } if (echo) { const s = vol(c, echo); p.connect(s).connect(this.echo); alle.push(s); } return b; };
    g.connect(this.ein); this.echoZeit.setValueAtTime(Math.min(.9, 45 / L.bpm), t); this.grund = L.grund;
    this.nimm = { art, name, L, g, alle, t0: t, t, stufe, i: weiter ? M.i : 0, takt: 0, T: null, n: 0, ton: null, B: { gL: bus(.46, -.62, .1, 0, 3000), gR: bus(.46, .62, .1, 0, 3000), bass: bus(.42), schlag: bus(.38, 0, .1), becken: bus(1.1, .15, .12), z: bus(.4, -.25, .3, .5), f: bus(.2, 0, .45), l: bus(1.75, .08, .35, .4) } };
  }
  // Reihenfolge der Teile: heiß und Auftakt haben eigene
  teil(X) {
    const L = X.L, heiss = X.stufe > 1 && L.heiss; X.heiss = !!heiss; if (X.stufe === 0 && L.auftakt) { X.T = L.teile[L.auftakt]; X.key = L.auftakt; X.vor = true; } else {
      X.vor = false; const A = heiss || L.ablauf; if (heiss ? (X.h ?? 0) >= A.length * 2 : X.i >= A.length) return false; X.key = heiss ? A[(X.h = (X.h ?? 0) + 1) % A.length - 1] ?? A.at(-1) : A[X.i++]; X.T = L.teile[X.key]; }
    X.n = 0; X.mal = (X.mal || 0) + 1; X.gm = null; const T = X.T; const li = (T.l || []).filter(l => this.toene[l]?.fertig); X.mel = li.length && this.r() < T.w ? this.melodie(L, T) : null; X.li = X.mel && this.wahl(li.length > 1 ? li.filter(l => l !== X.li) : li); X.bogen = this.wahl([[0, 1, 2, 3, 2, 1, 2, 1], [0, 2, 1, 2, 3, 2, 1, 2], [0, 1, 2, 1, 3, 1, 2, 1], [0, 2, 3, 2, 4, 2, 3, 1]]); X.luft = this.r() < .4; return true;
  }
  spiel(now, voraus, stufe) {
    const X = this.nimm; if (!X) return; if (X.t < now - .05) X.t = this.t0neu(X, now); X.stufe = stufe; const len = 240 / X.L.bpm;
    while (X.t < now + voraus) {
      const kippt = X.T && ((stufe > 1) && !X.heiss && !X.vor && X.L.heiss && X.n % 2 === 0 || X.vor && stufe > 0); // eng oder „Kampf!“: nicht erst am Ende des Teils wechseln
      if (!X.T || X.n >= X.T.a.length || kippt) if (!this.teil(X)) { // Lied vorbei: kurze Stille, dann ein anderes
        const pauseLen = { menu: 4, welt: 6, tor: 5 }[X.art] || .4, art = X.art, t = X.t; this.ende(X, t); this.lauf[art] = null; this.weg(X, t + len, 1.6); this.neu(art, this.bereit(art), t + len + pauseLen, stufe, now); return; }
      this.takt(X, X.t, len); X.t += len; X.n++; X.takt++;
    }
  }
  t0neu(X, now) { X.t0 = now + .06; return X.t0; } // nach einem Hänger sauber neu ansetzen
  ton(k, n, t, v, len, to, cut = .05) {
    const S = this.toene[k], T = TOENE[k]; if (!S?.fertig || !T) return; while (n < T.from - 1) n += 12; while (n > T.to + 1) n -= 12; const key = Math.max(T.from, Math.min(T.from + Math.floor((T.to - T.from) / 3) * 3, T.from + Math.round((n - T.from) / 3) * 3)), b = S[key]; if (!b) return;
    const s = this.c.createBufferSource(), g = this.c.createGain(), e = t + len; s.buffer = b; s.playbackRate.value = 2 ** ((n - key) / 12); g.gain.setValueAtTime(v, t); g.gain.setValueAtTime(v, Math.max(t, e - .01)); g.gain.linearRampToValueAtTime(0, e + cut); s.connect(g).connect(to); s.start(t); s.stop(e + cut + .01); this.zahl = (this.zahl || 0) + 1;
  }
  haue(n, t, v, to) { const b = this.toene.schlag?.[n]; if (!b) return; const s = this.c.createBufferSource(), g = vol(this.c, v * (.9 + this.r() * .2)); s.buffer = b; s.playbackRate.value = .985 + this.r() * .03; s.connect(g).connect(to); s.start(Math.max(0, t + (this.r() - .5) * .006)); }
  // Akkord einer Stufe: { r = Grundton, T = drei Töne, S = Tonleiter } in Halbtönen über dem Grundton des Liedes
  akkord(L, a) { const V = a === 'V', S = LEITER[L.leiter].slice(), d = V ? 4 : a; if (V) S[6] = 11; const at = k => S[(d + k) % 7] + 12 * Math.floor((d + k) / 7); return { V, S, r: at(0), T: [at(0), at(2), at(4)] }; }
  // Melodie: zwei Motive wechseln sich ab, wandern, atmen und enden auf einem Akkordton. Lange Töne liegen immer im Akkord, darum klingt jede Fassung sauber.
  melodie(L, T) {
    const M = L.motive, [a, b = T.m[0]] = T.m, plan = this.wahl(T.a.length > 4 ? [[a, a, b, 'e'], [a, b, a, 'e'], [a, 'p', b, 'e'], [a, a, 'p', b], [b, a, b, 'e'], [a, b, 'p', 'e']] : [[a, 'e'], [a, b], ['p', a]]), out = []; let last = 4;
    plan.forEach((m, k) => {
      if (m === 'p') return; const end = m === 'e', shift = k && plan[k - 1] === m ? this.wahl([0, 1, -1, 2]) : 0, N = end ? M[a].filter(q => q[0] < 8) : M[m]; for (const [s, l, d] of N) this.setz(L, T, out, k * 32 + s, l, d + shift); if (end) { this.setz(L, T, out, k * 32 + 8, 6, last); this.setz(L, T, out, k * 32 + 16, 14, last > 4 ? 4 : 0); } last = N.at(-1)?.[2] ?? last;
    }); return out;
  }
  setz(L, T, out, s, l, d) {
    const bar = Math.floor(s / 16) % T.a.length, A = this.akkord(L, T.a[bar]), at = (S, k) => S[((k % 7) + 7) % 7] + 12 * Math.floor(k / 7); let n = at(A.S, d);
    if (l >= 3 || s % 8 === 0) { let best = 99; for (const t of A.T) for (const o of [-24, -12, 0, 12, 24]) if (Math.abs(t + o - n) < Math.abs(best - n)) best = t + o; n = best; }
    const vor = out.at(-1); if (vor && l >= 6 && this.r() < .25) { out.push([s, l - 4, n]); const m = [...A.T, ...A.T.map(t => t + 12)].filter(t => Math.abs(t - n) > 1 && Math.abs(t - n) < 6); out.push([s + l - 4, 4, m.length ? this.wahl(m) : n]); return; } out.push([s, l, n]);
  }
  takt(X, t0, len) {
    const { L, T, B, n } = X, G = L.grund, st = len / 16, A = this.akkord(L, T.a[n]), next = this.akkord(L, T.a[(n + 1) % T.a.length]), letzter = n === T.a.length - 1, neu = n % 2 === 0 || !X.gm; if (neu) X.gm = { g: T.g && this.wahl(GITARRE[T.g]), b: T.b && this.wahl(BASS[T.b]) };
    const tief = r => { let k = G + r; while (k > 9) k -= 12; while (k < -2) k += 12; return k; }, r = tief(A.r), h = T.h ?? .5;
    if (T.g) { for (const b of [B.gL, B.gR]) b.filter.setTargetAtTime(1300 + h * 3000, t0, .1); for (const [s, l, m] of X.gm.g) { const v = (s % 4 ? .85 : 1) * (.93 + this.r() * .1) * (m ? .8 : .95), t = t0 + s * st; if (m) { this.ton('dampL', r, t, v, l * st, B.gL, .03); this.ton('dampR', r, t + .006, v, l * st, B.gR, .03); } else { const e = Math.min(2.2, l * st * .97); this.ton('gitL', r, t, v, e, B.gL); this.ton('gitR', r, t + .009, v, e, B.gR); } } }
    if (T.b) for (const [s, l, w] of X.gm.b) { const b = r - 12 < -14 ? r : r - 12, q = { g: 0, q: 7, o: 12 }[w] ?? (() => { let k = tief(next.r) - 12; if (k < -14) k += 12; const d = k - b; return d > 0 ? d - (A.S.includes((((A.r + d - 1) % 12) + 12) % 12) ? 1 : 2) : d < 0 ? d + (A.S.includes((((A.r + d + 1) % 12) + 12) % 12) ? 1 : 2) : 0; })(); this.ton('bass', b + q, t0 + s * st, (s ? .82 : 1) * (.95 + this.r() * .08), Math.min(1.8, l * st * .95), B.bass); }
    if (T.f) { let o = X.lage || [19, 22, 26]; const N = A.T.map(x => (((G + x) % 12) + 12) % 12), V = o.map((p, i) => { let b = 99; for (const pc of N) for (const k of [12, 24]) if (Math.abs(pc + k - p) < Math.abs(b - p) && !o.slice(0, i).includes(pc + k)) b = pc + k; o = o.slice(); o[i] = b; return b; }); if (new Set(V.map(v => v % 12)).size < 3) N.forEach((pc, i) => { V[i] = pc + (pc < 7 ? 24 : 12); }); X.lage = V; for (const v of V) this.ton(T.f, v, t0, 1, Math.min(2.9, len), B.f, .22); this.ton(T.f, V[0] - 12 < 7 ? V[0] : V[0] - 12, t0, .7, Math.min(2.9, len), B.f, .22); }
    if (T.z) { const N = [...A.T, A.T[0] + 12, A.T[1] + 12].map(x => { let k = G + x + 12; return k > 24 ? k - 12 : k; }).sort((a, b) => a - b); X.bogen.forEach((k, i) => { if (X.luft && (i === 3 || i === 5) || T.z === 'klavier' && i % 2 && X.luft) return; this.ton(T.z, N[k] + (T.z === 'klavier' ? 12 : 0), t0 + i * 2 * st + this.r() * .006, (i % 4 ? .5 : .75) * (.9 + this.r() * .2) * (T.z === 'klavier' ? .7 : 1), Math.min(1.6, st * (T.z === 'klavier' ? 8 : 6)), B.z, .15); }); }
    // Schlagzeug: letzter Takt mit Wirbel, auf den ersten Schlag eines neuen Teils ein Becken
    if (T.d) { const D = this.wahl(SCHLAGZEUG[T.d]), laut = !['still', 'puls', 'leise'].includes(T.d), W = letzter && laut ? this.wahl(WIRBEL) : null; if (!n && laut && X.takt) this.haue('x', t0, .55, B.becken); for (let i = 0; i < 16; i++) { const t = t0 + i * st, q = s => s === 'x' ? 1 : s === 'o' ? .4 : 0, F = W && i >= 8 ? W : D; for (const [k, v, to] of [['k', .85, B.schlag], ['s', .95, B.schlag], ['b', .85, B.schlag], ['c', .4, B.schlag], ['h', .42, B.becken], ['r', .5, B.becken]]) { const z = q(F[k]?.[i]); if (z) this.haue(k, t, v * z * (i % 4 ? .85 : 1), to); } const m = +F.t?.[i]; if (m) this.haue('t' + m, t, .7 * (i % 4 ? .75 : 1), B.schlag); } }
    if (X.mel) for (const [s, l, k] of X.mel) if (Math.floor(s / 16) === n) { let v = G + k + 24; const inst = X.li; this.ton(inst, v, t0 + (s % 16) * st + this.r() * .008, VOL[inst] * (.92 + this.r() * .12), Math.min(TOENE[inst].len - .2, l * st * .96), B.l, inst === 'klavier' ? .5 : .12); }
  }
  // Schlussakkord eines Liedes
  ende(X, t) { const L = X.L, A = this.akkord(L, 0), hart = L.heiss; for (const n of A.T) this.ton(X.L.teile[L.ablauf[0]].f || 'geige', L.grund + n + 12, t, .8, 2, X.B.f, .8); this.ton('bass', Math.max(-14, L.grund - 12), t, .8, 1.6, X.B.bass, .3); if (hart) { this.haue('x', t, .5, X.B.becken); this.haue('k', t, .8, X.B.schlag); } }
}
// Einzelne harte Akkorde für „Kampf!“, K.o. und Sieg. Liste: [Zeit, Länge, Ton]
export const STABS = { go: [[0, .1, 0], [.12, .1, 0], [.24, .9, 3]], ko: [[0, .16, 7], [.17, .16, 6], [.34, 1.5, 0]], win: [[0, .15, 0], [.16, .15, 0], [.32, .3, 3], [.64, .3, 5], [.96, 1.5, 0]] };
export async function stab(name) {
  const S = STABS[name], end = S.at(-1)[0] + S.at(-1)[1]; return render(end + .3, async ctx => { const L = amp(ctx, 6, ctx.destination, .3, 4000, -.7), R = amp(ctx, 5.5, ctx.destination, .3, 4000, .7); for (const [t, l, n] of S) for (const [side, to] of [[0, L], [1, R]]) { const b = strum(ctx, n, 0, side, l + .2), s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.setValueAtTime(1, t); g.gain.setValueAtTime(1, t + l * .6); g.gain.linearRampToValueAtTime(0, t + l); s.connect(g).connect(to); s.start(t); } });
}
