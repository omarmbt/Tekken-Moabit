// Riesenkäfer aus dem Käferwald. Nur Optik: Für die Kampflogik ist ein Käfer ein normaler Kämpfer (oder ein Riese, f.big).
// Innen läuft das unsichtbare Gelenkgerüst einer normalen Figur mit, deshalb passen Trefferpunkte, Kamera, Klettern und Schatten ohne Sonderfälle.
// Neue Sorte = Eintrag in ARTEN und bei SCHATTEN (data/welt.js, Feld kaefer im Aussehen).
import * as THREE from 'three';
import { MOVES } from '../data/moves.js';
import { toon, blob } from './build.js';
import { FighterView } from './fighter.js';
import { fuse, sheet, tube, mix, noise } from './form.js';

// panzer = [Grundfarbe, Schimmer], dunkel = Beine und Bauch, horn: nas | zange | ruessel, breit = wie gedrungen, kopf = Farbe der Augen
export const ARTEN = {
  bohrer: { panzer: ['#2f8a4a', '#c8ff5a'], dunkel: '#1c2a1e', horn: 'ruessel', auge: '#ffe04a', breit: .92, groesse: .92 },
  knacker: { panzer: ['#8a2414', '#ff8a2a'], dunkel: '#2a1410', horn: 'zange', auge: '#ffffff', breit: 1.06, groesse: 1.08 },
  brummer: { panzer: ['#2a3f9a', '#5af0ff'], dunkel: '#151a34', horn: 'nas', auge: '#ff8a3a', breit: 1.14, groesse: 1.16 },
  koenig: { panzer: ['#2a1650', '#b05aff'], hornfarbe: '#ffc23a', dunkel: '#1a1026', horn: 'krone', auge: '#ff3b2a', breit: 1.16, groesse: 1.12 },
};
const SEITEN = [['l', -1], ['r', 1]], BEIN = [[.25, .32], [-.16, .02], [-.56, -.36]], VOR = .34; // VOR: Die Figur sitzt etwas hinter ihrer Mitte, damit der Kopf niemanden durchbohrt
const ORTE = { grund: [0, .56, 0], leib: [-.2, .56, 0], kopf: [.44, .56, 0], fl: [.02, .98, -.03], fr: [.02, .98, .03], hl: [-.02, .92, -.06], hr: [-.02, .92, .06] }, ELTERN = { leib: 'grund', kopf: 'leib', fl: 'leib', fr: 'leib', hl: 'leib', hr: 'leib' };
for (const [s, k] of SEITEN) BEIN.forEach(([x, w], i) => { ORTE[`o${i}${s}`] = [x, .5, k * .34]; ELTERN[`o${i}${s}`] = i ? 'grund' : 'leib'; ORTE[`u${i}${s}`] = [x + w * .5, .7, k * .72]; ELTERN[`u${i}${s}`] = `o${i}${s}`; });
const NAMEN = Object.keys(ORTE), fertig = {};

function form(art) {
  if (fertig[art]) return fertig[art]; const A = ARTEN[art], T = Object.fromEntries(NAMEN.map(n => [n, []])), B = A.breit, D = A.dunkel, [P1, P2] = A.panzer;
  const schale = (rille = 0) => (x, y, z, a, b, d) => { const k = Math.max(0, b) * .62 + noise(x * 1.3, y * 1.6, z * 1.3) * .3, w = Math.abs(Math.atan2(z, y - .5)), r = rille ? Math.max(0, Math.cos(w * 17) - .45) * 1.2 : 0; return mix(mix(P1, P2, Math.max(0, k * 1.25 - .28) + Math.max(0, a) * .12).getStyle(), '#08060c', Math.max(r * .6, rille && w < .045 ? .9 : 0, b < -.3 ? .4 : 0)); };
  const horn = (x, y) => mix(D, A.hornfarbe || P2, Math.max(0, (Math.hypot(x - .5, y - .5) - .3) * 1.15)), r = (a, b) => u => a + (b - a) * u, add = (n, g, c, ...o) => T[n].push([g, c, ...o]);
  add('leib', blob(1.34, .56, .92 * B, .95, 18), (x, y, z) => mix(D, P1, Math.max(0, Math.sin(x * 17)) * .35), [-.48, .5, 0]);
  add('leib', blob(.62, .82, .98 * B, .85, 20), schale(), [.2, .64, 0]); add('leib', blob(.12, .14, .3, .9, 8), schale(), [-.03, 1.03, 0]); // Halsschild und Schildchen
  for (const [s, k] of SEITEN) {
    const huelle = (dick, y0) => (u, v) => { const q = Math.sin(Math.PI * Math.min(.985, u * .93 + .05)) ** .62, f = v * Math.PI * .6; return [-.48 + .8 * Math.cos(Math.PI * (u * .93 + .05)), y0 + dick * q * Math.cos(f), k * (.012 + .57 * B * q * Math.sin(f))]; };
    add('f' + s, sheet(16, 20, huelle(.58, .5), { twice: true, flip: k > 0 }), schale(1));
    if (art === 'bohrer') for (const [x, f] of [[-.3, .5], [-.72, .42], [-.5, .95]]) add('f' + s, blob(.2, .07, .2, .9, 9), '#f4ffe0', [x, .5 + .58 * Math.cos(f) * .95, k * .57 * B * Math.sin(f) * .97], [k * f * 57, 0, 0]);
    add('h' + s, sheet(3, 8, (u, v) => { const w = Math.sin(Math.min(1, v * .9 + .1) * Math.PI) ** .6 * .42; return [-.02 - v * 1.35, .92 + Math.sin(v * 3) * .03, k * (.06 + v * .12 + (u - .5) * w + w * .4)]; }, { twice: true }), (x, y, z) => mix('#e8dcb4', '#a8824a', Math.max(0, Math.sin(x * 22) * Math.sin(z * 26)) * .8));
    BEIN.forEach(([x, w], i) => { const kn = ORTE[`u${i}${s}`], fu = [x + w, .02, k * .92 * B]; add(`o${i}${s}`, tube([[x, .48, k * .28], [x + w * .25, .66, k * .52], kn], r(.13, .1), 6, 7), D); add(`o${i}${s}`, blob(.23, .23, .23, .95, 9), D, kn); add(`u${i}${s}`, tube([kn, [x + w * .8, .38, k * .9 * B], fu], r(.1, .04), 6, 7), D); for (const [u, l] of [[.35, .13], [.62, .1]]) add(`u${i}${s}`, new THREE.ConeGeometry(.034, l, 5), P2, [kn[0] + (fu[0] - kn[0]) * u, kn[1] + (fu[1] - kn[1]) * u, kn[2] + (fu[2] - kn[2]) * u + k * .08], [k * 75, 0, 0]); add(`u${i}${s}`, tube([fu, [fu[0] + .09, .015, fu[2] + k * .05]], .02, 2, 5), P2); });
    add('kopf', blob(.15, .17, .13, .95, 10), A.auge, [.72, .64, k * .2]); add('kopf', blob(.05, .1, .05, .95, 6), '#120a10', [.785, .64, k * .225]); add('kopf', tube([[.74, .6, k * .16], [.92, .82, k * .34], [1.08, .8, k * .5]], r(.022, .014), 6, 5), D); add('kopf', blob(.09, .07, .09, .9, 7), P2, [1.1, .8, k * .52]);
    if (A.horn === 'zange') { add('kopf', tube([[.74, .48, k * .13], [1.0, .5, k * .42], [1.28, .53, k * .36], [1.46, .55, k * .06]], r(.095, .03), 12, 8), horn); add('kopf', tube([[1.1, .51, k * .42], [1.16, .52, k * .24]], r(.05, .012), 3, 6), horn); }
    if (A.horn === 'krone') { add('leib', tube([[.3, .92, k * .26], [.5, 1.12, k * .46], [.66, 1.36, k * .4], [.7, 1.5, k * .3]], r(.085, .02), 9, 8), horn); add('leib', new THREE.ConeGeometry(.07, .24, 7), P2, [-.02, 1.04, k * .24], [k * 22, 0, 12]); }
    add('kopf', tube([[.8, .4, k * .05], [.93, .36, k * .1], [.96, .32, k * .03]], r(.04, .015), 4, 6), P2); // Kiefer
  }
  add('kopf', blob(.46, .42, .56 * B, .9, 14), (x, y, z, a, b) => mix(D, P1, Math.max(0, b) * .7), [.62, .54, 0]);
  if (A.horn === 'ruessel') add('kopf', tube([[.76, .54, 0], [1.02, .56, 0], [1.2, .44, 0], [1.28, .28, 0]], r(.12, .05), 10, 8), horn);
  if (A.horn === 'nas' || A.horn === 'krone') { add('kopf', tube([[.74, .62, 0], [1.0, .84, 0], [1.1, 1.18, 0], [.98, 1.46, 0]], r(.12, .02), 12, 9), horn); for (const k of [-1, 1]) add('kopf', tube([[1.08, 1.12, 0], [1.14, 1.3, k * .12]], r(.05, .012), 3, 6), horn); }
  if (A.horn === 'nas') add('leib', tube([[.24, 1.0, 0], [.48, 1.24, 0], [.74, 1.24, 0]], r(.1, .025), 8, 8), horn);
  const L = NAMEN.map((n, i) => { const g = T[n].length ? fuse(T[n]) : null; return g && [g, i]; }).filter(Boolean), N = L.reduce((n, [g]) => n + g.attributes.position.count, 0), g = new THREE.BufferGeometry(), ix = new Uint8Array(N * 4), wt = new Uint8Array(N * 4);
  for (const k of ['position', 'normal', 'color']) { const a = new Float32Array(N * 3); let o = 0; for (const [q] of L) { a.set(q.attributes[k].array, o); o += q.attributes[k].array.length; } g.setAttribute(k, new THREE.BufferAttribute(a, 3)); }
  let o = 0; for (const [q, i] of L) for (let n = q.attributes.position.count; n--; o += 4) { ix[o] = i; wt[o] = 255; } g.setAttribute('skinIndex', new THREE.BufferAttribute(ix, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(wt, 4, true)); return fertig[art] = g;
}

const RUHE = { nick: 0, roll: 0, hoch: 0, vor: 0, kopf: 0, auf: 0, dreh: 0, ein: 0 }, glatt = (a, b, v) => { const u = Math.max(0, Math.min(1, (v - a) / (b - a))); return u * u * (3 - 2 * u); };
export class KaeferView extends FighterView {
  constructor(scene, look, el) {
    super(scene, look, el, 'faust'); const art = ARTEN[look.kaefer] ? look.kaefer : 'bohrer', b = this.kn = {}, L = NAMEN.map(n => { const q = b[n] = new THREE.Bone(), p = ORTE[n], e = ELTERN[n] ? ORTE[ELTERN[n]] : [0, 0, 0]; q.position.set(p[0] - e[0], p[1] - e[1], p[2] - e[2]); if (ELTERN[n]) b[ELTERN[n]].add(q); return q; });
    this.kmat = toon({ roughness: .34, metalness: .3, envMapIntensity: 1 }); this.kaefer = new THREE.SkinnedMesh(form(art), this.kmat); this.kaefer.add(b.grund); this.kaefer.bind(new THREE.Skeleton(L)); this.kaefer.castShadow = true; this.kaefer.receiveShadow = true; this.kaefer.frustumCulled = false; this.kaefer.visible = false; scene.add(this.kaefer);
    this.gr = ARTEN[art].groesse * (look.big || 1); this.h = { ...RUHE }; this.lauf = 0; this.neu = true;
  }
  show(on) { super.show(on); if (this.kaefer) this.kaefer.visible = on && !this.neu; }
  dispose() { super.dispose(); this.scene.remove(this.kaefer); this.kaefer.skeleton.dispose(); this.kmat.dispose(); } // die Form bleibt für den nächsten Käfer
  update(f, p, sub, time, dt, shake, camYaw, ...rest) {
    super.update(f, p, sub, time, dt, shake, camYaw, ...rest); for (const m of this.meshes) m.visible = false; if (this.mirror) this.mirror.visible = false; this.trailMesh.visible = false;
    this.neu = false; this.kaefer.visible = this.root.visible; const z = this.ziel(f, f.sf + sub, time), h = this.h, k = dt > .3 ? 1 : 1 - Math.exp(-dt * (f.state === 'attack' ? 26 : 13)); for (const n in RUHE) h[n] += (z[n] - h[n]) * k; if (z.dreh === 0 && Math.abs(h.dreh) > 6) h.dreh = 0;
    const b = this.kn, S = this.gr, m = this.kaefer, w = this.yaw, laut = f.state === 'ko' ? 0 : 1, v = Math.hypot(f.vx, f.vz); this.lauf += (f.move === 'b_charge' ? .3 : v * 2.6 / S) * Math.min(3, dt * 60); m.scale.setScalar(S); m.rotation.set(0, w + h.dreh, 0);
    m.position.set(p.x + Math.cos(camYaw) * shake + f.fx * (h.vor - VOR) * S, p.y + h.hoch * S, p.z - Math.sin(camYaw) * shake + f.fz * (h.vor - VOR) * S);
    b.grund.rotation.set(h.roll, 0, 0); b.grund.position.y = ORTE.grund[1] + .2 * Math.abs(Math.sin(h.roll / 2)); b.leib.rotation.set(Math.sin(time * 1.7) * .015, 0, h.nick + Math.sin(time * 2.1) * .018 * laut); b.kopf.rotation.set(0, Math.sin(time * 1.3) * .08 * laut, h.kopf + Math.sin(time * 2.6) * .03 * laut);
    const summ = h.auf > .3 ? Math.sin(time * 95) * .5 : 0; for (const [s, q] of SEITEN) { b['f' + s].rotation.set(-q * h.auf * .75, -q * h.auf * .95, -h.auf * .5); const H = b['h' + s], g = Math.max(.001, glatt(.15, .7, h.auf)); H.scale.set(.6 + .4 * g, 1, g); H.visible = g > .01; H.rotation.set(-q * summ * g, -q * h.auf * 1.15, -h.auf * .15); }
    const zappel = f.state === 'down' || f.state === 'airhit' || f.state === 'held' ? 1 : 0, gang = Math.min(1, v * 40 + (f.move === 'b_charge' ? 1 : 0)) * (p.y > .2 ? 0 : 1);
    for (const [s, q] of SEITEN) for (let i = 0; i < 3; i++) { const a = this.lauf * Math.PI * 2 + ((i + (q > 0)) % 2 ? Math.PI : 0), O = b[`o${i}${s}`], U = b[`u${i}${s}`], hebt = Math.max(0, Math.sin(a)) * gang, z = zappel * Math.sin(time * 17 + i * 2 + q) * .4, e = Math.max(h.ein, h.auf * .55); O.rotation.set(-q * (hebt * .42 + e * .3 + z), -q * (Math.cos(a) * .42 * gang + z * .6 - (i === 0 ? -e * .3 : e * .3)), 0); U.rotation.set(q * (hebt * .2 + e * 1.15 - z), 0, 0); }
    this.kmat.emissive.setScalar(Math.min(.55, this.flash * .6));
  }
  // Wohin will der Körper? nick = Bug hoch (+), vor = Stoß nach vorn, auf = Flügel, ein = Beine angezogen, roll = π liegt auf dem Rücken
  ziel(f, t, time) {
    const z = { ...RUHE }, S = f.state, m = MOVES[f.move]; if (f.wach === false && f.hp > 0 && S === 'idle') return { ...z, hoch: -.2, kopf: -.35, ein: .5, nick: -.04 }; // schläft
    if (S === 'attack' && m) {
      const an = m.start, zu = an + (m.active || 4), tief = m.level === 'low' || /kick|feger|trip/.test(f.move), los = glatt(an - 5, an, t), hin = 1 - glatt(zu, zu + 14, t), wind = glatt(-Math.max(8, f.tell || 0), Math.max(1, an - 5), t) * (1 - los);
      if (f.move === 'b_sweep') return { ...z, dreh: t < an - 6 ? -.7 * wind : Math.PI * 2 * glatt(an - 6, zu + 12, t), kopf: .1, hoch: .04 };
      if (f.move === 'b_charge') return t < an ? { ...z, nick: -.1, kopf: -.35, vor: -.18 * wind, hoch: Math.sin(time * 40) * .015 } : { ...z, nick: -.06, kopf: -.25, vor: .1 };
      if (f.move === 'b_leap') return { ...z, auf: t < zu ? 1 : 0, ein: t > 0 && t < an ? .8 : 0, nick: t < 0 ? .1 : -.12 };
      if (f.move === 'b_rain' || f.move === 'b_roar' || f.move === 'b_halb') return { ...z, nick: .5 * (1 - glatt(zu, zu + 16, t)), auf: .75, kopf: .35, hoch: .12 };
      if (f.move === 'b_smash' || f.move === 'b_stomp' || f.move === 'b_ring') return { ...z, nick: .72 * wind - .2 * los * hin, hoch: .2 * wind - .08 * los * hin, kopf: .35 * wind - .5 * los * hin, auf: .35 * wind, vor: -.12 * wind + .1 * los * hin };
      return tief ? { ...z, hoch: -.12 * hin, kopf: -.45 * wind + .15 * los * hin, vor: -.16 * wind + .42 * los * hin, dreh: .5 * wind - .35 * los * hin } : { ...z, nick: .3 * wind + .12 * los * hin, kopf: -.5 * wind + .6 * los * hin, vor: -.2 * wind + .4 * los * hin, hoch: .05 * wind };
    }
    if (S === 'throwA' || S === 'dash' || S === 'rush') return { ...z, vor: .3, kopf: .45, nick: .1 }; if (S === 'shoot') return { ...z, nick: .3, kopf: .2, vor: -.1 };
    if (S === 'block' || S === 'bstun') return { ...z, hoch: -.16, nick: -.16, kopf: -.55, vor: S === 'bstun' ? -.14 : -.03 };
    if (S === 'hit') { const k = Math.max(0, 1 - t / 16); return { ...z, nick: .3 * k, kopf: .45 * k, vor: -.22 * k, roll: Math.sin(t * .7) * .14 * k }; }
    if (S === 'broken') return { ...z, hoch: -.1, kopf: -.4, roll: Math.sin(time * 4) * .16, nick: Math.sin(time * 2.7) * .06, auf: .16 }; if (S === 'kontD') return { ...z, hoch: -.14, kopf: -.3, roll: Math.sin(time * 5) * .07, nick: .08 };
    if (S === 'airhit') return { ...z, roll: Math.min(Math.PI, t * .28), ein: .3, hoch: .1 }; if (S === 'down') return { ...z, roll: Math.PI, hoch: -.12, ein: .2 }; if (S === 'ko') return { ...z, roll: Math.PI, hoch: -.12, ein: 1 };
    if (S === 'getup') return { ...z, roll: Math.PI * (1 - glatt(2, 18, t)), auf: t < 16 ? .5 : 0, hoch: .1 }; if (S === 'held' || S === 'cineD' || S === 'throwD') return { ...z, roll: .5 + Math.sin(time * 9) * .2, nick: .4, hoch: .25 };
    if (S === 'flip') return { ...z, auf: 1, ein: .7, hoch: Math.sin(Math.min(1, t / 26) * Math.PI) * .7 }; if (f.y > .2 || S === 'fly' || S === 'jump') return { ...z, auf: 1, ein: .7, nick: .12 }; if (S === 'cineA' || S === 'duel' || S === 'win') return { ...z, nick: .45, auf: .7, kopf: .3 };
    return z;
  }
}
// Die passende Ansicht zu einem Aussehen
export const figur = (scene, look, el, weapon, zweit) => look.figur === 'kaefer' ? new KaeferView(scene, look, el) : new FighterView(scene, look, el, weapon, zweit);
