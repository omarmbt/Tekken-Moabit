// Körperhaltungen und Bewegungsabläufe. Winkel in Grad je Gelenk als [x, y, z].
// z hebt Arme und Beine nach vorn, Knie beugen mit negativem z, Oberkörper lehnt mit negativem z nach vorn.
import { MOVES, SHOTS, FINALES, FINISHER, heavyOf } from '../data/moves.js';
import { GAG, FLIP } from '../sim/fight.js';
import { KONTER, kontMove } from '../sim/konter.js';
import { KLETTER, kletterMove } from '../sim/klettern.js';

const JOINTS = ['pel', 'sp', 'ch', 'hd', 'sl', 'el', 'sr', 'er', 'hl', 'kl', 'al', 'hr', 'kr', 'ar', 'wp'];
export const J = Object.fromEntries(JOINTS.map((n, i) => [n, i * 3]));
export const OX = JOINTS.length * 3, RY = OX + 1, SIZE = OX + 2;

const GUARD = {
  pel: [0, -30, 0], sp: [0, -8, -6], ch: [0, -8, -8], hd: [0, 0, 8], sl: [14, 0, 66], el: [0, 0, 82], sr: [-16, 0, 38], er: [0, 0, 112],
  hl: [8, 0, 32], kl: [0, 0, -34], hr: [-8, 0, -20], kr: [0, 0, -30], wp: [0, 0, -40], ox: 0, ry: 0,
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function make(over = {}, base = GUARD) {
  const o = { ...base, ...over }, a = new Float32Array(SIZE);
  for (const n of JOINTS) { const v = o[n]; if (v) for (let k = 0; k < 3; k++) a[J[n] + k] = v[k]; }
  // Arme und Beine zeigen standardmäßig in Kampfrichtung, egal wie der Rumpf gedreht ist.
  const yaw = a[J.pel + 1] + a[J.sp + 1] + a[J.ch + 1];
  a[J.sl + 1] -= yaw; a[J.sr + 1] -= yaw; a[J.hd + 1] -= yaw + 14;
  a[J.hl + 1] -= a[J.pel + 1]; a[J.hr + 1] -= a[J.pel + 1];
  // Füße flach, wenn nichts anderes angegeben ist
  for (const [h, k, f] of [['hl', 'kl', 'al'], ['hr', 'kr', 'ar']]) if (!o[f]) a[J[f] + 2] = clamp(-(a[J.pel + 2] + a[J[h] + 2] + a[J[k] + 2]), -35, 55);
  a[OX] = o.ox; a[RY] = o.ry;
  return a;
}
const from = (base, over) => ({ ...base, ...over });

const CROUCH = from(GUARD, { sp: [0, -8, -16], ch: [0, -6, -12], hd: [0, 0, 22], sl: [14, 0, 82], el: [0, 0, 82], sr: [-14, 0, 62], er: [0, 0, 104], hl: [16, 0, 92], kl: [0, 0, -122], hr: [-16, 0, 26], kr: [0, 0, -112] });
const AIR = from(GUARD, { hl: [6, 0, 74], kl: [0, 0, -100], al: [0, 0, -10], hr: [-6, 0, 22], kr: [0, 0, -78], ar: [0, 0, -20], sl: [30, 0, 60], sr: [-34, 0, 34], er: [0, 0, 90] });
const LYING = { wp: [0, 0, -60], pel: [0, -10, 88], sp: [0, 0, 2], ch: [0, 0, 2], hd: [0, 0, 4], sl: [58, 0, -4], el: [0, 0, 12], sr: [-66, 0, -6], er: [0, 0, 26], hl: [10, 0, 20], kl: [0, 0, -32], al: [0, 0, -10], hr: [-12, 0, 4], kr: [0, 0, -6], ar: [0, 0, -20], ox: 0, ry: 0 };

const P = Object.fromEntries(Object.entries({
  guard: GUARD, crouch: CROUCH, air: AIR, lying: LYING,
  block: from(GUARD, { sp: [0, 0, -4], ch: [0, 6, -12], hd: [0, 0, -4], sl: [-10, 0, 82], el: [0, 0, 98], sr: [8, 0, 84], er: [0, 0, 92], hl: [8, 0, 38], kl: [0, 0, -48], hr: [-8, 0, -14], kr: [0, 0, -44] }),
  // Rückwärtssalto: Schwung holen, Arme hoch, einrollen, zur Landung strecken
  salto0: from(CROUCH, { pel: [0, -14, 4], sp: [0, 0, 0], ch: [0, 0, 2], hd: [0, 0, 4], sl: [14, 0, 10], el: [0, 0, 20], sr: [-14, 0, 10], er: [0, 0, 20], hl: [8, 0, 62], kl: [0, 0, -92], hr: [-8, 0, 40], kr: [0, 0, -92] }),
  salto1: from(AIR, { pel: [0, -6, 0], sp: [0, 0, 14], ch: [0, 0, 16], hd: [0, 0, 26], sl: [12, 0, 170], el: [0, 0, 12], sr: [-12, 0, 170], er: [0, 0, 12], hl: [6, 0, 6], kl: [0, 0, -24], hr: [-6, 0, -8], kr: [0, 0, -20], al: [0, 0, -30], ar: [0, 0, -34] }),
  salto2: from(AIR, { pel: [0, -4, 0], sp: [0, 0, -22], ch: [0, 0, -20], hd: [0, 0, 4], sl: [16, 0, 84], el: [0, 0, 62], sr: [-16, 0, 84], er: [0, 0, 62], hl: [8, 0, 112], kl: [0, 0, -122], hr: [-8, 0, 104], kr: [0, 0, -120], al: [0, 0, -20], ar: [0, 0, -20] }),
  dashF: from(GUARD, { sp: [0, -8, -18], ch: [0, -8, -12], hd: [0, 0, 24], hl: [6, 0, 58], kl: [0, 0, -50], hr: [-6, 0, -42], kr: [0, 0, -22] }),
  dashB: from(GUARD, { sp: [0, -8, 6], hl: [6, 0, 42], kl: [0, 0, -14], hr: [-6, 0, 8], kr: [0, 0, -52] }),

  jab0: from(GUARD, { ch: [0, 6, -4], sl: [20, 0, 40], el: [0, 0, 118], hr: [-8, 0, -10], kr: [0, 0, -44] }),
  jab1: from(GUARD, { pel: [0, -38, 0], sp: [0, -14, -8], ch: [0, -26, -10], sl: [2, 0, 106], el: [0, 0, 3], sr: [-12, 0, 44], er: [0, 0, 122], hl: [8, 0, 40], kl: [0, 0, -38], hr: [-8, 0, -30], kr: [0, 0, -10], ox: .07 }),
  cross0: from(GUARD, { pel: [0, -40, 0], ch: [0, -26, -2], sr: [-30, 0, 4], er: [0, 0, 124] }),
  cross1: from(GUARD, { pel: [0, 8, 0], sp: [0, 14, -10], ch: [0, 30, -12], sr: [-2, 0, 110], er: [0, 0, 3], sl: [12, 0, 52], el: [0, 0, 122], hl: [8, 0, 44], kl: [0, 0, -46], hr: [-8, 0, -38], kr: [0, 0, -10], ox: .1 }),
  hook0: from(GUARD, { pel: [0, 10, 0], sp: [0, 16, -10], ch: [0, 34, -12], sl: [44, 20, 40], el: [0, 0, 84], hl: [8, 0, 44], kl: [0, 0, -56] }),
  hook1: from(GUARD, { pel: [0, -52, 0], sp: [0, -20, -6], ch: [0, -40, -6], sl: [18, 14, 98], el: [-46, 0, 14], sr: [-14, 0, 44], er: [0, 0, 122], hl: [8, 0, 38], kl: [0, 0, -30], hr: [-8, 0, -34], kr: [0, 0, -8], ox: .1 }),
  kick0: from(GUARD, { pel: [0, 4, 6], sp: [0, 6, 2], hr: [-10, 0, 70], kr: [0, 0, -118], ar: [0, 0, -30], hl: [6, 0, 0], kl: [0, 0, -18] }),
  kick1: from(GUARD, { pel: [0, 30, 22], sp: [0, 10, 4], ch: [0, 6, -8], hd: [0, 0, -10], hr: [0, 0, 74], kr: [0, 0, -3], ar: [0, 0, -30], hl: [0, 0, -16], kl: [0, 0, -14], sl: [36, 0, 34], el: [0, 0, 80], sr: [-44, 0, -18], er: [0, 0, 40] }),
  high1: from(GUARD, { pel: [0, 40, 38], sp: [0, 14, 4], ch: [0, 6, -14], hd: [0, 0, -22], hr: [0, 0, 92], kr: [0, 0, -2], ar: [0, 0, -34], hl: [0, 0, -30], kl: [0, 0, -12], sl: [44, 0, 20], el: [0, 0, 70], sr: [-52, 0, -30], er: [0, 0, 26] }),
  spin0: from(GUARD, { pel: [0, 0, 0], sp: [0, -10, -10], ch: [0, -10, -10], hl: [6, 0, 14], kl: [0, 0, -34], hr: [-6, 0, 20], kr: [0, 0, -80], sl: [20, 0, 70], sr: [-20, 0, 60], ry: 190 }),
  spin1: from(GUARD, { pel: [0, 20, 28], sp: [0, 10, 2], ch: [0, 6, -10], hd: [0, 0, -14], hr: [0, 0, 84], kr: [0, 0, -2], ar: [0, 0, 6], hl: [0, 0, -22], kl: [0, 0, -14], sl: [40, 0, 24], el: [0, 0, 70], sr: [-50, 0, -24], er: [0, 0, 30], ry: 360 }),
  spin2: from(GUARD, { ry: 360 }),
  upper0: from(CROUCH, { pel: [0, -46, 0], ch: [0, -26, -18], sr: [-20, 0, -10], er: [0, 0, 96] }),
  upper1: from(GUARD, { pel: [0, 16, 6], sp: [0, 16, 4], ch: [0, 28, 4], hd: [0, 0, 14], sr: [-4, 0, 142], er: [0, 0, 30], sl: [16, 0, 30], el: [0, 0, 110], hl: [6, 0, 18], kl: [0, 0, -8], hr: [-6, 0, -20], kr: [0, 0, -4], ar: [0, 0, -20], ox: .08 }),
  sweep0: from(CROUCH, { hr: [-20, 0, 50], kr: [0, 0, -120], ry: 0 }),
  sweep1: from(CROUCH, { pel: [0, 20, 14], sp: [0, 8, -14], ch: [0, 8, -10], hr: [0, 0, 72], kr: [0, 0, -4], ar: [0, 0, 0], hl: [22, 0, 78], kl: [0, 0, -128], sr: [-50, 0, -30], er: [0, 0, 10], sl: [30, 0, 60] }),
  apunch0: from(AIR, { ch: [0, -30, 4], sr: [-30, 0, 120], er: [0, 0, 80] }),
  apunch1: from(AIR, { pel: [0, 6, -10], sp: [0, 14, -14], ch: [0, 28, -16], sr: [0, 0, 92], er: [0, 0, 4], hd: [0, 0, 6] }),
  akick0: from(AIR, { hr: [-6, 0, 70], kr: [0, 0, -110] }),
  akick1: from(AIR, { pel: [0, 24, 14], sp: [0, 4, -8], hr: [0, 0, 56], kr: [0, 0, -2], ar: [0, 0, -30], hl: [8, 0, 66], kl: [0, 0, -120], sl: [50, 0, 40], sr: [-54, 0, -10] }),
  spec0: from(GUARD, { pel: [0, -58, 4], sp: [0, -20, 4], ch: [0, -30, 4], sr: [-20, 0, -46], er: [0, 0, 100], sl: [6, 0, 84], el: [0, 0, 30], hl: [10, 0, 44], kl: [0, 0, -70], hr: [-10, 0, -6], kr: [0, 0, -72] }),
  spec1: from(GUARD, { pel: [0, 16, -6], sp: [0, 18, -12], ch: [0, 34, -12], hd: [0, 0, 20], sr: [0, 0, 118], er: [0, 0, 0], sl: [20, 0, -40], el: [0, 0, 70], hl: [8, 0, 72], kl: [0, 0, -72], hr: [-8, 0, -48], kr: [0, 0, -6], ox: .16 }),

  hitHigh: from(GUARD, { pel: [0, -36, 8], sp: [0, -10, 12], ch: [0, -14, 14], hd: [0, 24, 26], sl: [30, 0, 40], el: [0, 0, 52], sr: [-40, 0, 6], er: [0, 0, 60], hl: [8, 0, 30], kl: [0, 0, -20], hr: [-8, 0, -20], kr: [0, 0, -46], ox: -.1 }),
  hitLow: from(GUARD, { sp: [0, -6, -28], ch: [0, -6, -26], hd: [0, 0, -8], sl: [6, 0, 54], el: [0, 0, 96], sr: [-6, 0, 50], er: [0, 0, 92], hl: [8, 0, 44], kl: [0, 0, -56], hr: [-8, 0, -4], kr: [0, 0, -52], ox: -.12 }),
  wisch: from(GUARD, { sp: [0, -20, 0], ch: [0, -34, 0], hd: [0, 22, 0], sl: [-14, 0, 46], el: [0, 0, 96], sr: [66, 0, 88], er: [0, 0, 24], hl: [8, 0, 38], kl: [0, 0, -44], hr: [-10, 0, -20], kr: [0, 0, -40] }), // Geschoss weggewischt
  bstun: from(GUARD, { sp: [0, 0, 4], ch: [0, 6, -2], hd: [0, 0, -6], sl: [-10, 0, 74], el: [0, 0, 106], sr: [8, 0, 76], er: [0, 0, 100], hl: [8, 0, 40], kl: [0, 0, -40], hr: [-8, 0, -18], kr: [0, 0, -50], ox: -.08 }),
  fly: from(LYING, { pel: [0, -14, 56], sp: [0, 0, -14], ch: [0, 0, -14], hd: [0, 0, -16], sl: [30, 0, 84], el: [0, 0, 14], sr: [-34, 0, 70], er: [0, 0, 18], hl: [8, 0, 52], kl: [0, 0, -40], hr: [-8, 0, 34], kr: [0, 0, -52] }),
  airL: from(AIR, { pel: [0, -30, -8], sp: [0, -12, -10], ch: [0, -26, -14], sl: [0, 0, 104], el: [0, 0, 4], sr: [-20, 0, 40], er: [0, 0, 112] }),
  ham0: from(AIR, { sp: [0, 0, 12], ch: [0, 0, 14], hd: [0, 0, -16], sl: [-12, 0, 190], el: [0, 0, 34], sr: [12, 0, 190], er: [0, 0, 34], hl: [6, 0, 20], kl: [0, 0, -96], hr: [-6, 0, 0], kr: [0, 0, -90] }),
  ham1: from(AIR, { pel: [0, 0, -14], sp: [0, 0, -26], ch: [0, 0, -28], hd: [0, 0, 20], sl: [-10, 0, 112], el: [0, 0, 4], sr: [10, 0, 112], er: [0, 0, 4] }),
  flyA: from(LYING, { pel: [0, 60, 236], sp: [0, 0, -16], ch: [0, 0, -14], sl: [60, 0, 100], el: [0, 0, 14], sr: [-64, 0, 80], er: [0, 0, 18], hl: [18, 0, 50], kl: [0, 0, -46], hr: [-18, 0, 20], kr: [0, 0, -60] }),
  flyB: from(LYING, { pel: [0, -14, 414], sp: [0, 0, -12], ch: [0, 0, -12], hd: [0, 0, -14], sl: [30, 0, 84], el: [0, 0, 14], sr: [-34, 0, 70], er: [0, 0, 18], hl: [8, 0, 42], kl: [0, 0, -40], hr: [-8, 0, 24], kr: [0, 0, -52] }),
  flyHit: from(LYING, { pel: [0, -14, 392], sp: [0, 0, -34], ch: [0, 0, -30], hd: [0, 0, 24], sl: [30, 0, 120], el: [0, 0, 6], sr: [-34, 0, 108], er: [0, 0, 8], hl: [8, 0, 70], kl: [0, 0, -20], hr: [-8, 0, 58], kr: [0, 0, -26] }),
  lyingB: from(LYING, { pel: [0, -10, 448] }),
  push: from(GUARD, { pel: [0, -10, 0], sp: [0, 0, -8], ch: [0, 0, -10], hd: [0, 0, 6], sl: [6, 0, 108], el: [0, 0, 6], sr: [-6, 0, 108], er: [0, 0, 6], hl: [10, 0, 56], kl: [0, 0, -60], hr: [-10, 0, -40], kr: [0, 0, -10], ox: .1 }),
  raise: from(GUARD, { pel: [0, -10, 0], sp: [0, 0, 6], ch: [0, 0, 8], hd: [0, 0, 14], sl: [40, 0, 150], el: [0, 0, 24], sr: [-40, 0, 150], er: [0, 0, 24], hl: [18, 0, 24], kl: [0, 0, -36], hr: [-18, 0, -12], kr: [0, 0, -30] }),
  spread: from(AIR, { pel: [0, 0, 0], sp: [0, 0, 6], ch: [0, 0, 8], hd: [0, 0, 0], sl: [78, 0, 20], el: [0, 0, 34], sr: [-78, 0, 20], er: [0, 0, 34], hl: [8, 0, 16], kl: [0, 0, -40], hr: [-8, 0, -4], kr: [0, 0, -30], ar: [0, 0, -30], al: [0, 0, -26] }),
  surf: from(GUARD, { pel: [0, -60, 0], sp: [0, 0, -10], ch: [0, 0, -6], sl: [60, 0, 60], el: [0, 0, 20], sr: [-80, 0, 10], er: [0, 0, 14], hl: [26, 0, 50], kl: [0, 0, -72], hr: [-26, 0, 6], kr: [0, 0, -66] }),
  pull: from(GUARD, { sp: [0, 0, 8], ch: [0, 0, 8], sl: [20, 0, 40], el: [0, 0, 120], sr: [-20, 0, 40], er: [0, 0, 120], hl: [12, 0, 44], kl: [0, 0, -66], hr: [-12, 0, -8], kr: [0, 0, -60] }),
  dashAir: from(GUARD, { pel: [0, 0, -30], sp: [0, 0, -16], ch: [0, 14, -14], hd: [0, 0, 44], sr: [0, 0, 150], er: [0, 0, 0], sl: [20, 0, -20], el: [0, 0, 30], hl: [4, 0, 40], kl: [0, 0, -80], hr: [-4, 0, -30], kr: [0, 0, -16], ar: [0, 0, -30] }),
  float: from(LYING, { pel: [0, -10, 20], sp: [0, 0, 8], ch: [0, 0, 10], hd: [0, 0, 18], sl: [66, 0, 10], el: [0, 0, 24], sr: [-66, 0, 6], er: [0, 0, 24], hl: [10, 0, 20], kl: [0, 0, -36], hr: [-10, 0, -4], kr: [0, 0, -30] }),
  zap: from(LYING, { pel: [0, -10, 8], sp: [0, 0, 14], ch: [0, 0, 16], hd: [0, 0, 24], sl: [84, 0, 0], el: [0, 0, 50], sr: [-84, 0, 0], er: [0, 0, 50], hl: [24, 0, 14], kl: [0, 0, -24], hr: [-24, 0, -6], kr: [0, 0, -20] }),
  run1: from(GUARD, { pel: [0, -8, -6], sp: [0, 0, -10], ch: [0, 0, -6], hd: [0, 0, 18], sl: [8, 0, 20], el: [0, 0, 92], sr: [-8, 0, 20], er: [0, 0, 92], hl: [2, 0, 0], kl: [0, 0, 0], hr: [-2, 0, 0], kr: [0, 0, 0] }),
  slamThrow: from(GUARD, { pel: [0, 0, -12], sp: [0, 0, -20], ch: [0, 0, -16], hd: [0, 0, 24], sl: [10, 0, 78], el: [0, 0, 10], sr: [-10, 0, 78], er: [0, 0, 10], hl: [10, 0, 60], kl: [0, 0, -62], hr: [-10, 0, -34], kr: [0, 0, -16] }),
  jubel: from(GUARD, { pel: [0, 0, 4], sp: [0, 0, 4], ch: [0, 0, 6], hd: [0, 14, 10], sl: [148, 0, 0], el: [0, 0, 14], sr: [-148, 0, 0], er: [0, 0, 14], hl: [16, 0, 8], kl: [0, 0, -10], hr: [-16, 0, -4], kr: [0, 0, -8], al: [-14, 0, 2], ar: [14, 0, 12] }),
  jubel2: from(GUARD, { pel: [0, 0, 0], sp: [0, 0, 0], ch: [0, 0, 0], hd: [0, 14, 4], sl: [122, 0, 0], el: [40, 0, 40], sr: [-122, 0, 0], er: [-40, 0, 40], hl: [16, 0, 16], kl: [0, 0, -30], hr: [-16, 0, 4], kr: [0, 0, -26], al: [-14, 0, 14], ar: [14, 0, 22] }),
  muskel1: from(GUARD, { pel: [0, 0, 2], sp: [0, 0, 4], ch: [0, 0, 8], hd: [0, 14, -2], sl: [86, 0, 14], el: [78, 0, 60], sr: [-86, 0, 14], er: [-78, 0, 60], hl: [20, 0, 14], kl: [0, 0, -22], hr: [-20, 0, -2], kr: [0, 0, -18], al: [-18, 0, 8], ar: [18, 0, 20] }),
  muskel2: from(GUARD, { pel: [0, 24, 0], sp: [0, 10, -10], ch: [0, 14, -14], hd: [0, 0, 10], sl: [40, 0, 40], el: [-40, 0, 80], sr: [-40, 0, 40], er: [40, 0, 80], hl: [20, 0, 26], kl: [0, 0, -40], hr: [-20, 0, -4], kr: [0, 0, -34] }),
  bow: from(GUARD, { pel: [0, 0, -26], sp: [0, 0, -22], ch: [0, 0, -18], hd: [0, 14, -8], sl: [10, 0, 40], el: [0, 0, 70], sr: [-10, 0, 40], er: [0, 0, 70], hl: [4, 0, 28], kl: [0, 0, -6], hr: [-4, 0, 26], kr: [0, 0, -6] }),
  tanz1: from(GUARD, { pel: [10, 30, 0], sp: [0, 0, 2], ch: [-10, 0, 4], hd: [0, 14, 0], sl: [60, 0, 120], el: [0, 0, 60], sr: [-30, 0, 10], er: [0, 0, 70], hl: [22, 0, 30], kl: [0, 0, -50], hr: [-10, 0, -6], kr: [0, 0, -14], al: [-20, 0, 18], ar: [10, 0, 18] }),
  tanz2: from(GUARD, { pel: [-10, -30, 0], sp: [0, 0, 2], ch: [10, 0, 4], hd: [0, 14, 0], sl: [30, 0, 10], el: [0, 0, 70], sr: [-60, 0, 120], er: [0, 0, 60], hl: [10, 0, -6], kl: [0, 0, -14], hr: [-22, 0, 30], kr: [0, 0, -50], al: [-10, 0, 18], ar: [20, 0, 18] }),
  hero: from(GUARD, { pel: [0, 0, 2], sp: [0, 0, 1], ch: [0, 0, 3], hd: [0, 14, -4], sl: [30, -14, -8], el: [0, 0, 46], sr: [-30, 14, -8], er: [0, 0, 46], hl: [17, 0, 12], kl: [0, 0, -16], al: [-14, 0, 4], hr: [-17, 0, -2], kr: [0, 0, -12], ar: [14, 0, 10] }),
  getup1: from(CROUCH, { pel: [0, -30, 24], sp: [0, 0, -20], sr: [-40, 0, -30], er: [0, 0, 6] }),
}).map(([k, v]) => [k, make(v)]));

// Richtungsangriffe und Zwischenschritte der Folgen
Object.assign(P, Object.fromEntries(Object.entries({
  elb0: from(GUARD, { pel: [0, -44, 0], ch: [0, -24, -4], sr: [-54, 0, 40], er: [0, 0, 138], hl: [8, 0, 46], kl: [0, 0, -60], hr: [-8, 0, -12], kr: [0, 0, -50] }),
  elb1: from(GUARD, { pel: [0, 22, -4], sp: [0, 18, -12], ch: [0, 34, -12], hd: [0, 0, 14], sr: [-30, 40, 92], er: [0, 0, 142], sl: [12, 0, 48], el: [0, 0, 118], hl: [8, 0, 58], kl: [0, 0, -58], hr: [-8, 0, -44], kr: [0, 0, -6], ox: .14 }),
  oh0: from(GUARD, { pel: [0, -26, 8], sp: [0, -12, 10], ch: [0, -24, 12], hd: [0, 0, -8], sr: [-30, 0, 186], er: [0, 0, 80], sl: [10, 0, 70], el: [0, 0, 60], hl: [8, 0, 30], kl: [0, 0, -40], hr: [-8, 0, -8], kr: [0, 0, -44] }),
  oh1: from(GUARD, { pel: [0, 18, -12], sp: [0, 14, -26], ch: [0, 30, -24], hd: [0, 0, 26], sr: [-6, 0, 84], er: [0, 0, 6], sl: [20, 0, 20], el: [0, 0, 100], hl: [10, 0, 66], kl: [0, 0, -70], hr: [-10, 0, -40], kr: [0, 0, -20], ox: .13 }),
  bf0: from(GUARD, { pel: [0, -20, 0], sp: [0, -10, -6], ch: [0, -24, -6], sr: [20, 0, 84], er: [0, 0, 126], sl: [20, 0, 60], ry: 170 }),
  bf1: from(GUARD, { pel: [0, 6, 0], sp: [0, 8, -4], ch: [0, 12, -4], sr: [-52, 0, 100], er: [0, 0, 6], sl: [18, 0, 44], el: [0, 0, 116], hl: [10, 0, 40], kl: [0, 0, -44], hr: [-10, 0, -30], kr: [0, 0, -16], ry: 360, ox: .08 }),
  fk0: from(GUARD, { pel: [0, -6, 6], sp: [0, 0, 2], hr: [-6, 0, 98], kr: [0, 0, -128], ar: [0, 0, 20], hl: [6, 0, 2], kl: [0, 0, -20] }),
  fk1: from(GUARD, { pel: [0, 6, 20], sp: [0, 4, 2], ch: [0, 4, -8], hd: [0, 0, -8], hr: [0, 0, 78], kr: [0, 0, -2], ar: [0, 0, 24], hl: [0, 0, -18], kl: [0, 0, -14], sl: [30, 0, 40], el: [0, 0, 90], sr: [-34, 0, 10], er: [0, 0, 70], ox: .08 }),
  ax0: from(GUARD, { pel: [0, 14, 30], sp: [0, 4, 2], ch: [0, 0, -12], hd: [0, 0, -16], hr: [0, 0, 122], kr: [0, 0, -6], ar: [0, 0, 6], hl: [0, 0, -22], kl: [0, 0, -10], sl: [44, 0, 30], el: [0, 0, 70], sr: [-50, 0, 0], er: [0, 0, 40] }),
  ax1: from(GUARD, { pel: [0, 14, 2], sp: [0, 4, -14], ch: [0, 4, -18], hd: [0, 0, 14], hr: [0, 0, 58], kr: [0, 0, -2], ar: [0, 0, 20], hl: [0, 0, 6], kl: [0, 0, -34], sl: [30, 0, 60], el: [0, 0, 70], sr: [-40, 0, 20], er: [0, 0, 50], ox: .07 }),
  bk0: from(GUARD, { pel: [0, -30, -6], sp: [0, -10, -10], ch: [0, -10, -10], hr: [-6, 0, 60], kr: [0, 0, -118], hl: [6, 0, 10], kl: [0, 0, -40], ry: 165 }),
  bk1: from(GUARD, { pel: [0, 34, 36], sp: [0, 8, 8], ch: [0, 8, 2], hd: [0, 0, -24], hr: [0, 0, 74], kr: [0, 0, -2], ar: [0, 0, 26], hl: [0, 0, -34], kl: [0, 0, -16], sl: [50, 0, 10], el: [0, 0, 60], sr: [-30, 0, -40], er: [0, 0, 40], ry: 360 }),
  kn0: from(GUARD, { sp: [0, 0, -4], ch: [0, 0, -6], sl: [6, 0, 104], el: [0, 0, 30], sr: [-6, 0, 104], er: [0, 0, 30], hr: [-6, 0, -26], kr: [0, 0, -40] }),
  kn1: from(GUARD, { pel: [0, 16, 14], sp: [0, 6, 0], ch: [0, 4, -8], hd: [0, 0, -4], sl: [10, 0, 58], el: [0, 0, 100], sr: [-10, 0, 52], er: [0, 0, 104], hr: [0, 0, 104], kr: [0, 0, -128], ar: [0, 0, -34], hl: [0, 0, -10], kl: [0, 0, -8], ox: .12 }),
  k20: from(GUARD, { pel: [0, 20, 18], sp: [0, 6, 2], hr: [-6, 0, 76], kr: [0, 0, -96], ar: [0, 0, -30], hl: [0, 0, -12], kl: [0, 0, -16], sl: [36, 0, 34], sr: [-40, 0, 0] }),
  hop: from(AIR, { pel: [0, -20, -6], hl: [6, 0, 88], kl: [0, 0, -112], hr: [-6, 0, 50], kr: [0, 0, -112], sl: [40, 0, 90], el: [0, 0, 70], sr: [-44, 0, 80], er: [0, 0, 70] }),
  tor0: from(AIR, { pel: [0, 0, 6], hl: [10, 0, 30], kl: [0, 0, -96], hr: [-20, 0, 30], kr: [0, 0, -100], ry: 200 }),
  tor1: from(AIR, { pel: [0, 26, 24], sp: [0, 10, 0], ch: [0, 8, -8], hd: [0, 0, -12], hr: [0, 0, 82], kr: [0, 0, -2], ar: [0, 0, -20], hl: [0, 0, 20], kl: [0, 0, -100], sl: [50, 0, 24], el: [0, 0, 60], sr: [-56, 0, -10], er: [0, 0, 30], ry: 360 }),
}).map(([k, v]) => [k, make(v)])));

// Reaktionen auf Treffer: jeder Schlag wirkt anders. Kopf reißt zur Seite, Kinn fliegt hoch, Bauch klappt ein, Schlag von oben drückt nach unten.
Object.assign(P, Object.fromEntries(Object.entries({
  rKopf: from(GUARD, { pel: [0, -34, 6], sp: [0, -8, 9], ch: [0, -10, 12], hd: [0, 8, 34], sl: [26, 0, 48], el: [0, 0, 60], sr: [-30, 0, 20], er: [0, 0, 74], hl: [8, 0, 26], kl: [0, 0, -18], hr: [-8, 0, -22], kr: [0, 0, -44], ox: -.09 }),
  rDreh: from(GUARD, { pel: [0, -30, 4], sp: [0, -8, 2], ch: [0, -8, 0], hd: [0, 0, 6], sl: [44, 0, 22], el: [0, 0, 44], sr: [-48, 0, 8], er: [0, 0, 48], hl: [10, 0, 34], kl: [0, 0, -34], hr: [-12, 0, -22], kr: [0, 0, -48], ox: -.12 }),
  rHoch: from(GUARD, { pel: [0, -30, 14], sp: [0, -6, 18], ch: [0, -6, 20], hd: [0, 0, 44], sl: [48, 0, -6], el: [0, 0, 40], sr: [-52, 0, -14], er: [0, 0, 44], hl: [8, 0, 18], kl: [0, 0, -8], hr: [-8, 0, -20], kr: [0, 0, -30], ar: [0, 0, -30], ox: -.1 }),
  rBauch: from(GUARD, { pel: [0, -20, -14], sp: [0, -4, -34], ch: [0, -4, -34], hd: [0, 0, -14], sl: [2, 0, 40], el: [-10, 0, 98], sr: [-2, 0, 34], er: [10, 0, 104], hl: [12, 0, 58], kl: [0, 0, -60], hr: [-12, 0, 16], kr: [0, 0, -58], ox: -.2 }),
  rRunter: from(GUARD, { pel: [0, -26, -8], sp: [0, -6, -26], ch: [0, -6, -22], hd: [0, 0, -34], sl: [30, 0, 24], el: [0, 0, 50], sr: [-34, 0, 16], er: [0, 0, 56], hl: [12, 0, 66], kl: [0, 0, -88], hr: [-12, 0, 10], kr: [0, 0, -86], ox: -.06 }),
}).map(([k, v]) => [k, make(v)])));
const REACT = { kopf: P.rKopf, dreh: P.rDreh, hoch: P.rHoch, bauch: P.rBauch, runter: P.rRunter };
// Wie stark ist die Reaktion nach t von n Schritten? Schnell hinein, kurz überziehen, dann fangen
const flinch = (t, n) => t < 2.5 ? .6 + .52 * Math.sin(t / 2.5 * Math.PI / 2) : t < n * .4 ? 1.12 - .3 * (t - 2.5) / (n * .4 - 2.5) : .82 * (1 - ease.inout(Math.min(1, (t - n * .4) / (n * .6))));

const spinY = (pose, deg) => { const a = pose.slice(); a[RY] = deg; return a; };
// Vorlauf je Gelenk in Schritten: die Kraft kommt aus Beinen und Hüfte und läuft bis in die Waffe
const LEAD = new Float32Array(SIZE); for (const [n, v] of Object.entries({ pel: 1.7, hl: 1.2, kl: 1.2, al: 1, hr: 1.2, kr: 1.2, ar: 1, sp: 1.1, ch: .6, hd: .9, el: -.5, er: -.5, wp: -.8 })) LEAD.fill(v, J[n], J[n] + 3); LEAD[OX] = 1; LEAD[RY] = .8;
const mix = (a, b, t) => { const o = new Float32Array(SIZE); for (let i = 0; i < SIZE; i++) o[i] = a[i] + (b[i] - a[i]) * t; return o; };
const ease = { out: t => 1 - (1 - t) ** 3, hit: t => t * t * (2.6 - 1.6 * t), inout: t => t * t * (3 - 2 * t), lin: t => t };
const tmp = new Float32Array(SIZE);
function lerp(out, a, b, t) { for (let i = 0; i < SIZE; i++) out[i] = a[i] + (b[i] - a[i]) * t; return out; }
// keys: [zeit, haltung, übergang]
function track(keys, t, lead = 1) {
  const last = keys.length - 1;
  for (let i = 0; i < SIZE; i++) {
    const u = t + LEAD[i] * lead; if (u <= keys[0][0]) { tmp[i] = keys[0][1][i]; continue; } if (u >= keys[last][0]) { tmp[i] = keys[last][1][i]; continue; }
    let k = 1; while (u >= keys[k][0]) k++; const [t0, a] = keys[k - 1], [t1, b, e = 'inout'] = keys[k]; tmp[i] = a[i] + (b[i] - a[i]) * ease[e]((u - t0) / (t1 - t0));
  }
  return tmp;
}

const strike = (wind, hit, { base = P.guard, end = base, hold = 3 } = {}) => m => {
  const s = m.start, a = m.active;
  const end_ = s + a + m.rec, rest = Math.max(4, m.rec - hold); return [[0, base], [s * .52, wind, 'out'], [s * .72, mix(base, wind, 1.16)], [s, hit, 'hit'], [s + 2.5, mix(wind, hit, 1.09), 'out'], [s + a + hold, mix(hit, end, .05)], [s + a + hold + rest * .5, mix(hit, end, .64)], [end_ + 3, end]];
};
// ---- Waffen. wp dreht die Waffe in der Hand: 0 = quer zum Unterarm, -90 = in Verlängerung des Arms ----
const ARMS = {
  schwert: { sr: [-18, 0, 26], er: [0, 0, 84], wp: [0, 0, -46], sl: [16, 0, 48], el: [0, 0, 80] },
  hammer: { sr: [-16, 0, 14], er: [0, 0, 66], wp: [0, 0, 64], sl: [6, 0, 40], el: [0, 0, 60] },
  stab: { sr: [-26, 0, -2], er: [0, 0, 84], wp: [0, 0, -40], sl: [10, 0, 60], el: [0, 0, 40] },
  bogen: { sl: [10, 0, 58], el: [0, 0, 46], wp: [0, 0, -8], sr: [-22, 0, 18], er: [0, 0, 92] },
};
const PG = make(), HOLD = Object.fromEntries(Object.entries(ARMS).map(([w, o]) => { const a = make(o), d = new Float32Array(SIZE); for (const n of ['sl', 'el', 'sr', 'er', 'wp']) for (let k = 0; k < 3; k++) d[J[n] + k] = a[J[n] + k] - PG[J[n] + k]; return [w, d]; }));
const hold = (w, o) => make({ ...ARMS[w], ...o });
const BODY = { // Rumpf und Beine der Schläge, die Arme kommen von der Waffe
  windR: { pel: [0, -46, 2], sp: [0, -14, 2], ch: [0, -26, 2], hl: [8, 0, 40], kl: [0, 0, -52], hr: [-8, 0, -10], kr: [0, 0, -52] },
  hitR: { pel: [0, 10, -2], sp: [0, 14, -12], ch: [0, 26, -14], hd: [0, 0, 12], hl: [8, 0, 50], kl: [0, 0, -52], hr: [-8, 0, -42], kr: [0, 0, -8], ox: .13 },
  windL: { pel: [0, 12, 0], sp: [0, 16, -8], ch: [0, 32, -8], hl: [8, 0, 42], kl: [0, 0, -54], hr: [-8, 0, -20], kr: [0, 0, -36] },
  hitL: { pel: [0, -44, 0], sp: [0, -14, -4], ch: [0, -30, -4], hl: [8, 0, 44], kl: [0, 0, -42], hr: [-8, 0, -34], kr: [0, 0, -8], ox: .12 },
  over: { pel: [0, -10, 6], sp: [0, 0, 12], ch: [0, 0, 12], hd: [0, 0, -4], hl: [8, 0, 26], kl: [0, 0, -30], hr: [-8, 0, -14], kr: [0, 0, -34] },
  slam: { pel: [0, -4, -10], sp: [0, 2, -24], ch: [0, 4, -24], hd: [0, 0, 26], hl: [10, 0, 66], kl: [0, 0, -72], hr: [-10, 0, -36], kr: [0, 0, -28], ox: .15 },
  low: { pel: [0, -40, -4], sp: [0, -10, -18], ch: [0, -20, -16], hd: [0, 0, 22], hl: [16, 0, 84], kl: [0, 0, -116], hr: [-16, 0, 18], kr: [0, 0, -106] },
  rise: { pel: [0, 14, 6], sp: [0, 14, 6], ch: [0, 24, 6], hd: [0, 0, 12], hl: [6, 0, 18], kl: [0, 0, -8], hr: [-6, 0, -22], kr: [0, 0, -4], ar: [0, 0, -20], ox: .1 },
};
const A = (w, body, arms) => hold(w, { ...body, ...arms }), AF = (w, body, arms) => make({ ...AIR, ...ARMS[w], ...body, ...arms });
const WP = { // je Waffe und Schlag: [Ausholen, Treffen]
  schwert: {
    jab: [A('schwert', BODY.windR, { sr: [-34, 0, 138], er: [0, 0, 74], wp: [0, 0, 6] }), A('schwert', BODY.hitR, { sr: [6, 0, 66], er: [0, 0, 6], wp: [0, 0, -62] })],
    cross: [A('schwert', BODY.windL, { sr: [26, 0, 14], er: [0, 0, 26], wp: [0, 0, -92] }), A('schwert', BODY.hitR, { pel: [0, -16, 4], ch: [0, 6, 0], sr: [-26, 0, 122], er: [0, 0, 8], wp: [0, 0, -66] })],
    hook: [A('schwert', BODY.over, { sr: [-6, 0, 186], er: [0, 0, 62], wp: [0, 0, 18], sl: [10, 0, 176], el: [0, 0, 60] }), A('schwert', BODY.slam, { sr: [2, 0, 96], er: [0, 0, 4], wp: [0, 0, -72], sl: [-10, 0, 92], el: [0, 0, 16] })],
    upper: [A('schwert', BODY.low, { sr: [-14, 0, -24], er: [0, 0, 20], wp: [0, 0, -70] }), A('schwert', BODY.rise, { sr: [-6, 0, 158], er: [0, 0, 6], wp: [0, 0, -72] })],
    apunch: [AF('schwert', {}, { sr: [-20, 0, 176], er: [0, 0, 60], wp: [0, 0, 10], ch: [0, -20, 8] }), AF('schwert', {}, { pel: [0, 0, -12], sp: [0, 8, -16], ch: [0, 20, -18], sr: [0, 0, 74], er: [0, 0, 4], wp: [0, 0, -66] })],
  },
  hammer: {
    jab: [A('hammer', BODY.windR, { sr: [-30, 0, -30], er: [0, 0, 96], wp: [0, 0, -66] }), A('hammer', BODY.hitR, { sr: [-4, 0, 66], er: [0, 0, 22], wp: [0, 0, -84] })],
    cross: [A('hammer', BODY.windR, { sr: [-46, 0, -34], er: [0, 0, 30], wp: [0, 0, -96] }), A('hammer', BODY.hitR, { ch: [0, 16, 2], sr: [-10, 0, 112], er: [0, 0, 16], wp: [0, 0, -72] })],
    hook: [A('hammer', BODY.over, { sr: [-10, 0, 172], er: [0, 0, 70], wp: [0, 0, 26] }), A('hammer', BODY.slam, { sr: [0, 0, 84], er: [0, 0, 8], wp: [0, 0, -70] })],
    upper: [A('hammer', BODY.low, { sr: [-24, 0, -30], er: [0, 0, 24], wp: [0, 0, -84] }), A('hammer', BODY.rise, { sr: [-8, 0, 150], er: [0, 0, 14], wp: [0, 0, -66] })],
    apunch: [AF('hammer', {}, { sr: [-10, 0, 172], er: [0, 0, 60], wp: [0, 0, 16] }), AF('hammer', {}, { pel: [0, 0, -14], sp: [0, 0, -22], ch: [0, 6, -22], sr: [0, 0, 72], er: [0, 0, 6], wp: [0, 0, -64] })],
  },
  stab: {
    jab: [A('stab', BODY.windR, { sr: [-24, 0, -34], er: [0, 0, 98], wp: [0, 0, -62] }), A('stab', BODY.hitR, { sr: [-4, 0, 74], er: [0, 0, 8], wp: [0, 0, -78] })],
    cross: [A('stab', BODY.over, { sr: [-14, 0, 150], er: [0, 0, 70], wp: [0, 0, 10] }), A('stab', BODY.hitR, { sr: [0, 0, 72], er: [0, 0, 14], wp: [0, 0, -62] })],
    hook: [spinY(A('stab', BODY.windR, { sr: [-70, 0, 34], er: [0, 0, 20], wp: [0, 0, -70] }), 150), spinY(A('stab', BODY.hitR, { sr: [-10, 0, 92], er: [0, 0, 6], wp: [0, 0, -86] }), 360)],
    upper: [A('stab', BODY.low, { sr: [-20, 0, -30], er: [0, 0, 40], wp: [0, 0, -84] }), A('stab', BODY.rise, { sr: [-6, 0, 132], er: [0, 0, 14], wp: [0, 0, -72] })],
    apunch: [AF('stab', {}, { sr: [-20, 0, 160], er: [0, 0, 50], wp: [0, 0, 0] }), AF('stab', {}, { pel: [0, 0, -12], sp: [0, 8, -16], ch: [0, 20, -16], sr: [0, 0, 70], er: [0, 0, 6], wp: [0, 0, -64] })],
  },
  bogen: {
    jab: [A('bogen', BODY.windL, { sl: [30, 0, 30], el: [0, 0, 112], wp: [0, 0, 20] }), A('bogen', BODY.hitL, { sl: [2, 0, 104], el: [0, 0, 4], wp: [0, 0, 6] })],
    cross: [A('bogen', BODY.windR, { sr: [-30, 0, 4], er: [0, 0, 124] }), A('bogen', BODY.hitR, { sr: [-2, 0, 106], er: [0, 0, 6], sl: [30, 0, 20], el: [0, 0, 70] })],
    hook: [A('bogen', BODY.windR, { pel: [0, -62, 2], ch: [0, -20, 0], sl: [2, 0, 88], el: [0, 0, 4], wp: [0, 0, -2], sr: [-60, 0, 70], er: [0, 0, 128] }), A('bogen', BODY.windR, { pel: [0, -62, 4], ch: [0, -20, 4], sl: [2, 0, 84], el: [0, 0, 2], wp: [0, 0, -2], sr: [-92, 0, 40], er: [0, 0, 70], ox: -.04 })],
    upper: [A('bogen', BODY.low, { sr: [-20, 0, -16], er: [0, 0, 96] }), A('bogen', BODY.rise, { sr: [-4, 0, 146], er: [0, 0, 24], sl: [30, 0, 10], el: [0, 0, 60] })],
    apunch: [AF('bogen', {}, { sr: [-24, 0, 120], er: [0, 0, 84], ch: [0, -20, 4] }), AF('bogen', {}, { pel: [0, 6, -10], sp: [0, 14, -14], ch: [0, 28, -16], sr: [0, 0, 84], er: [0, 0, 6] })],
  },
};
const DRAW = [A('bogen', BODY.windR, { pel: [0, -66, 0], sp: [0, -10, 0], ch: [0, -12, 0], hd: [0, 6, 0], sl: [2, 0, 88], el: [0, 0, 3], wp: [0, 0, -2], sr: [-50, 0, 66], er: [0, 0, 118], hl: [8, 0, 30], kl: [0, 0, -28], hr: [-8, 0, -24], kr: [0, 0, -18] })];
const KI = w => [make({ ...ARMS[w], ...BODY.windL, sl: [16, 0, 20], el: [0, 0, 116] }), make({ ...ARMS[w], ...BODY.hitL, sl: [0, 0, 98], el: [0, 0, 4], sr: [-30, 0, 0], er: [0, 0, 70] })];
const KIS = Object.fromEntries(['box', 'faust', ...Object.keys(ARMS)].map(w => [w, KI(w)]));
const FLYING = make({ ...AIR, pel: [0, -20, -14], sp: [0, -6, -4], ch: [0, -8, 0], hd: [0, 0, 16], hl: [6, 0, 34], kl: [0, 0, -62], al: [0, 0, -36], hr: [-6, 0, -10], kr: [0, 0, -36], ar: [0, 0, -40], sl: [48, 0, 20], el: [0, 0, 44], sr: [-48, 0, 14], er: [0, 0, 50] });
const ATTACK = {
  jab: strike(P.jab0, P.jab1, { hold: 2 }), cross: strike(P.cross0, P.cross1), hook: strike(P.hook0, P.hook1, { hold: 6 }),
  kick: strike(P.kick0, P.kick1), high: strike(P.kick0, P.high1, { hold: 5 }), spin: strike(P.spin0, P.spin1, { hold: 4, end: P.spin2 }),
  upper: strike(P.upper0, P.upper1, { base: P.crouch, end: P.guard, hold: 7 }), sweep: strike(P.sweep0, P.sweep1, { base: P.crouch }),
  apunch: strike(P.apunch0, P.apunch1, { base: P.air, hold: 8 }), akick: strike(P.akick0, P.akick1, { base: P.air, hold: 8 }),
  fpunch: strike(P.elb0, P.elb1), upunch: strike(P.oh0, P.oh1, { hold: 5 }), bpunch: strike(P.bf0, P.bf1, { end: P.spin2 }),
  fkick: strike(P.fk0, P.fk1), ukick: strike(P.ax0, P.ax1, { hold: 5 }), bkick: strike(P.bk0, P.bk1, { hold: 4, end: P.spin2 }), knee: strike(P.kn0, P.kn1), kick2: strike(P.k20, P.high1),
  hop: () => [[0, P.crouch], [5, P.hop, 'out'], [30, P.air]], tornado: m => [[0, P.hop], [4, P.tor0], [m.start + 2, P.tor1, 'hit'], [m.start + m.active, P.tor1], [m.start + m.active + m.rec + 3, spinY(P.air, 360)]],
  special: strike(P.spec0, P.spec1, { hold: 9 }),
  // Riesen im Boss-Kampf: groß ausholen, einschlagen, unten bleiben (dann ist Platz zum Zuschlagen)
  b_smash: m => [[0, P.guard], [5, P.ham0, 'out'], [m.start * .62, P.ham0], [m.start, STOMPED.faust, 'hit'], [m.start + m.rec * .6, STOMPED.faust], [m.start + m.active + m.rec, P.guard]],
  b_sweep: m => [[0, P.guard], [5, spinY(P.hook0, -70), 'out'], [m.start * .62, spinY(P.hook0, -80)], [m.start + 3, spinY(P.hook1, 330), 'hit'], [m.start + 20, spinY(P.guard, 360)], [m.start + m.active + m.rec, spinY(P.guard, 360)]],
  b_stomp: m => [[0, P.guard], [5, P.kn1, 'out'], [m.start * .62, P.kn1], [m.start, P.crouch, 'hit'], [m.start + m.rec * .6, P.crouch], [m.start + m.active + m.rec, P.guard]],
  b_leap: m => [[0, P.guard], [6, P.crouch, 'out'], [13, P.crouch], [18, P.ham0, 'out'], [m.start - 6, P.ham0], [m.start, STOMPED.faust, 'hit'], [m.start + m.rec * .6, STOMPED.faust], [m.start + m.active + m.rec, P.guard]],
  b_charge: m => [[0, P.guard], [3, P.crouch, 'out'], [5, P.crouch], [m.start, LUNGE.faust, 'hit'], [m.start + m.active, LUNGE.faust], [m.start + m.active + 14, P.crouch, 'out'], [m.start + m.active + m.rec, P.guard]],
  b_rain: m => [[0, P.guard], [5, P.crouch, 'out'], [m.start * .62, P.crouch], [m.start, P.ham0, 'out'], [m.start + m.active, P.ham0], [m.start + m.active + m.rec, P.guard]],
  b_ring: m => [[0, P.guard], [5, P.spread, 'out'], [m.start * .62, P.spread], [m.start, P.crouch, 'hit'], [m.start + m.rec * .6, P.crouch], [m.start + m.active + m.rec, P.guard]],
  b_halb: m => [[0, P.guard], [5, P.spread, 'out'], [m.start * .4, P.ham0, 'out'], [m.start * .7, P.ham0], [m.start, STOMPED.faust, 'hit'], [m.start + m.rec * .6, STOMPED.faust], [m.start + m.active + m.rec, P.guard]],
  b_roar: m => [[0, P.guard], [5, P.crouch, 'out'], [m.start * .62, P.crouch], [m.start, P.spread, 'hit'], [m.start + m.active, P.spread], [m.start + m.active + m.rec, P.guard]],
};
const CINE_A = [[0, P.spec1], [20, P.spec1], [32, P.upper0], [40, P.upper1, 'out'], [54, P.upper1], [58, P.apunch0], [62, P.apunch1, 'out'], [66, P.apunch1], [72, P.airL, 'out'], [76, P.airL], [82, P.apunch1, 'out'], [85, P.apunch1], [94, P.ham0], [96, P.ham0], [100, P.ham1, 'out'], [112, P.ham1], [122, P.air], [130, P.crouch], [138, P.crouch], [152, P.guard]];
const CINE_D = [[0, P.hitHigh], [9, P.hitHigh], [30, P.flyA, 'lin'], [52, P.flyB, 'lin'], [61, P.flyB], [63, P.flyHit], [70, P.flyB], [73, P.flyHit], [80, P.flyB], [83, P.flyHit], [92, P.flyB], [99, P.flyB], [101, P.flyHit], [110, P.lyingB]];
// Haltungen je Element: a = Angreifer, d = Getroffener
const HAM = [[94, P.ham0], [96, P.ham0], [100, P.ham1, 'out'], [112, P.ham1], [118, P.air], [126, P.crouch], [136, P.crouch], [152, P.guard]];
const TUMBLE_END = [[100, P.flyB], [102, P.flyHit], [110, P.lyingB]];
const SCENES = {
  fire: { a: CINE_A, d: CINE_D },
  water: { a: [[0, P.spec1], [12, P.spec1], [22, P.pull], [28, P.push, 'out'], [44, P.push], [54, P.surf], [88, P.surf], [94, P.akick0], [98, P.high1, 'out'], [106, P.high1], [116, P.air], [126, P.crouch], [136, P.crouch], [152, P.guard]],
    d: [[0, P.hitHigh], [14, P.hitHigh], [48, P.flyA, 'lin'], [78, P.flyB, 'lin'], ...TUMBLE_END] },
  earth: { a: [[0, P.spec1], [10, P.spec1], [18, P.ham0], [21, P.ham0], [26, P.upper0, 'out'], [40, P.upper0], [52, P.raise], [58, P.raise], [62, P.push, 'out'], [68, P.raise], [72, P.raise], [76, P.push, 'out'], [82, P.crouch], [90, P.air], ...HAM],
    d: [[0, P.hitLow], [26, P.hitLow], [34, P.flyHit], [60, P.flyB], [63, P.flyHit], [72, P.flyB], [77, P.flyHit], [88, P.flyB], ...TUMBLE_END] },
  bolt: { a: [[0, P.spec1], [14, P.pull], [18, P.dashF], [24, P.cross1, 'out'], [30, P.cross1], [35, P.pull], [40, P.high1, 'out'], [46, P.high1], [51, P.pull], [56, P.cross1, 'out'], [62, P.cross1], [67, P.pull], [72, P.kick1, 'out'], [78, P.guard], [88, P.pull], [96, P.raise, 'out'], [106, P.raise], [110, P.ham1, 'out'], [130, P.ham1], [152, P.guard]],
    d: [[0, P.hitHigh], [22, P.hitHigh], [25, P.zap], [36, P.float], [41, P.zap], [52, P.float], [57, P.zap], [68, P.float], [73, P.zap], [84, P.float], [104, P.zap], [110, P.lying]] },
  dark: { a: [[0, P.spec1], [8, P.pull], [40, P.pull], [84, P.ham0], ...HAM],
    d: [[0, P.hitHigh], [14, P.raise], [40, P.raise], [48, P.flyA], [58, P.flyB, 'lin'], [61, P.flyHit], [68, P.flyB], [71, P.flyHit], [78, P.flyB], [81, P.flyHit], [90, P.flyB], ...TUMBLE_END] },
};
// Stufe 1: Ladung in beiden Händen, dann ein Stoß. Stufe 3: aufsteigen, Trommelfeuer, riesige Kugel werfen.
// Griff: packen, hochreißen, werfen
const GRAB = { a: [[0, P.push], [6, P.push], [13, P.raise], [17, P.raise], [22, P.slamThrow, 'out'], [36, P.guard]], d: [[0, P.hitLow], [6, P.hitLow], [13, P.float], [18, P.flyHit]] };
const BEAM = make({ pel: [0, -10, 0], sp: [0, 0, -8], ch: [0, 0, -8], hd: [0, 0, 6], sl: [6, 0, 100], el: [0, 0, 8], sr: [-6, 0, 100], er: [0, 0, 8], hl: [14, 0, 54], kl: [0, 0, -62], hr: [-14, 0, -38], kr: [0, 0, -14] });
// Siegerposen, wiederholen sich
const WIN = {
  jubel: [[0, P.hero], [14, P.jubel, 'out'], [40, P.jubel2], [66, P.jubel], [92, P.jubel2], [120, P.jubel]],
  muskeln: [[0, P.hero], [16, P.muskel1, 'out'], [58, P.muskel1], [72, P.muskel2, 'out'], [116, P.muskel2], [130, P.muskel1]],
  verbeugen: [[0, P.hero], [22, P.bow], [64, P.bow], [90, P.hero], [130, P.hero]],
  boxen: [[0, P.hero], [12, P.jab1, 'out'], [20, P.cross1, 'out'], [30, P.jab1, 'out'], [38, P.cross1, 'out'], [52, P.hook1, 'out'], [70, P.upper1, 'out'], [90, P.jubel, 'out'], [130, P.jubel2]],
  kicks: [[0, P.hero], [14, P.kick0, 'out'], [26, P.high1, 'out'], [44, P.high1], [56, P.kick0, 'out'], [68, spinY(P.spin0, 200), 'lin'], [78, spinY(P.spin1, 360), 'out'], [96, spinY(P.spin1, 360)], [116, spinY(P.muskel1, 360), 'out'], [146, spinY(P.muskel1, 360)]],
  tanz: [[0, P.hero], [12, P.tanz1, 'out'], [26, P.tanz2, 'out'], [40, P.tanz1, 'out'], [54, P.tanz2, 'out'], [70, spinY(P.jubel, 360), 'lin'], [84, spinY(P.tanz1, 360), 'out'], [98, spinY(P.tanz2, 360), 'out'], [120, spinY(P.jubel, 360), 'out']],
};
const QUICK = { a: [[0, P.spec1], [8, P.spec1], [20, P.pull, 'out'], [30, P.pull], [34, P.push, 'out'], [66, P.push], [98, P.guard]],
  d: [[0, P.hitHigh], [14, P.hitHigh], [32, P.zap], [36, P.flyHit], [52, P.flyB], [62, P.lyingB]] };
const STRIKE = (t, l) => [[t - 5, l ? P.spread : P.apunch0], [t, l ? P.airL : P.apunch1, 'out']];
const ULTRA = { a: [[0, P.spec1], [12, P.spec1], [20, P.crouch], [28, P.upper1, 'out'], [48, P.spread], ...STRIKE(54, 0), ...STRIKE(66, 1), ...STRIKE(78, 0), ...STRIKE(90, 1), ...STRIKE(102, 0), [110, P.raise], [124, P.raise], [128, P.ham0], [131, P.ham1, 'out'], [152, P.ham1], [164, P.air], [184, P.crouch], [200, P.guard]],
  d: [[0, P.hitHigh], [12, P.hitHigh], [44, P.float], [53, P.float], [55, P.zap], [64, P.float], [67, P.hitLow], [76, P.float], [79, P.zap], [88, P.float], [91, P.hitLow], [100, P.float], [103, P.zap], [116, P.float], [136, P.float], [139, P.flyHit], [147, P.lyingB]] };
// ---- Waffen-Spezial: Salti, Drehungen und Schläge der eigenen Waffe, passend zu den Wegen in FINALES (moves.js) ----
// tr dreht eine Haltung: roll = Salto (minus = vorwärts), ry = um die Hochachse. Werte zählen weiter, damit die Drehung nicht zurückspringt.
const tr = (p, roll, ry = 0) => { const a = p.slice(); a[J.pel + 2] += roll; a[RY] += ry; return a; }, withArms = (w, p) => { const h = HOLD[w], a = p.slice(); if (h) for (let i = 0; i < SIZE; i++) a[i] += h[i]; return a; };
const DASH = { pel: [0, -8, -28], sp: [0, 8, -14], ch: [0, 20, -12], hd: [0, 0, 42], hl: [4, 0, 66], kl: [0, 0, -84], hr: [-4, 0, -44], kr: [0, 0, -12], ar: [0, 0, -30] };
const GROUNDED = { pel: [0, -10, -20], sp: [0, 0, -28], ch: [0, 6, -26], hd: [0, 0, 34], hl: [16, 0, 96], kl: [0, 0, -112], hr: [-14, 0, 0], kr: [0, 0, -86], ar: [0, 0, -30] };
const LUNGE = { // Sturmangriff: gestreckt nach vorn, die Waffe voraus
  faust: make(from(GUARD, { ...DASH, sr: [0, 0, 146], er: [0, 0, 2], sl: [24, 0, -20], el: [0, 0, 60] })), schwert: A('schwert', DASH, { sr: [0, 0, 128], er: [0, 0, 4], wp: [0, 0, -74], sl: [30, 0, -24], el: [0, 0, 30] }), hammer: A('hammer', DASH, { sr: [-4, 0, 118], er: [0, 0, 18], wp: [0, 0, -80] }), stab: A('stab', DASH, { sr: [-4, 0, 122], er: [0, 0, 8], wp: [0, 0, -80] }), bogen: A('bogen', DASH, { sl: [0, 0, 138], el: [0, 0, 6], wp: [0, 0, 8], sr: [-30, 0, -20], er: [0, 0, 60] }),
}; LUNGE.box = LUNGE.faust;
const STOMPED = { // Faust oder Waffe im Boden
  faust: make(from(GUARD, { ...GROUNDED, sr: [0, 0, 74], er: [0, 0, 4], sl: [40, 0, -30], el: [0, 0, 30] })), schwert: A('schwert', GROUNDED, { sr: [0, 0, 78], er: [0, 0, 6], wp: [0, 0, -70], sl: [30, 0, 20], el: [0, 0, 40] }), hammer: A('hammer', GROUNDED, { sr: [0, 0, 76], er: [0, 0, 8], wp: [0, 0, -66] }), stab: A('stab', GROUNDED, { sr: [0, 0, 74], er: [0, 0, 8], wp: [0, 0, -64] }), bogen: A('bogen', GROUNDED, { sl: [10, 0, 70], el: [0, 0, 10], wp: [0, 0, 10], sr: [-40, 0, -20], er: [0, 0, 40] }),
}; STOMPED.box = STOMPED.faust;
const wpOf = w => WP[w] || { jab: [P.jab0, P.jab1], cross: [P.cross0, P.cross1], hook: [P.hook0, P.hook1], upper: [P.upper0, P.upper1], apunch: [P.apunch0, P.apunch1] }, OVER = w => WP[w] && w !== 'bogen' ? WP[w].hook[0] : withArms(w, P.raise), stand = w => withArms(w, P.guard);
// Enden der Kombos je Waffe (ENDEN in moves.js): high = weiter Stoß, spin = ganze Drehung, beil = von oben in den Boden
for (const [w, dreh, hoch] of [['schwert', 'cross', 'hook'], ['hammer', 'cross', 'hook'], ['stab', 'cross', 'cross'], ['bogen', 'jab', 'upper']]) Object.assign(WP[w], { high: [WP[w].jab[0], LUNGE[w]], spin: [spinY(WP[w][dreh][0], 60), spinY(WP[w][dreh][1], 360)], beil: [w === 'bogen' ? DRAW[0] : WP[w][hoch][0], STOMPED[w]] });
const AIMED = [0, 1].map(k => { const a = (k ? WP.bogen.hook[1] : DRAW[0]).slice(); for (const n of ['hl', 'kl', 'al', 'hr', 'kr', 'ar']) for (let i = 0; i < 3; i++) a[J[n] + i] = FLYING[J[n] + i]; a[J.pel + 2] -= 24; a[J.hd + 2] += 14; return a; }); // Bogen im Flug, schräg nach unten gezielt
const VAULT = A('stab', { ...AIR, pel: [0, 20, 58], sp: [0, 0, -8], ch: [0, 0, -14], hd: [0, 0, -20] }, { sr: [-10, 0, 30], er: [0, 0, 20], wp: [0, 0, -30], hl: [6, 0, 66], kl: [0, 0, -6], hr: [-6, 0, 74], kr: [0, 0, -2], al: [0, 0, 20], ar: [0, 0, 20] });
const FINISH = (w, roll, ry = 0) => { const q = wpOf(w).apunch, up = w === 'faust' ? P.ham0 : q[0], hit = w === 'faust' ? P.ham1 : q[1]; return [[88, tr(up, roll, ry)], [96, tr(up, roll, ry)], [110, tr(hit, roll - 360, ry), 'lin'], [115, tr(STOMPED[w], roll - 360, ry), 'out'], [134, tr(STOMPED[w], roll - 360, ry)], [152, tr(stand(w), roll - 360, ry)]]; };
const FIN_A = {
  faust: [[0, P.spec1], [10, P.spec1], [20, P.pull, 'out'], ...[26, 32, 38, 44, 50, 56].map((t, n) => [t, n % 2 ? P.cross1 : P.jab1, 'out']), [59, P.upper0, 'out'], [63, P.upper1, 'out'], [68, P.upper1], [73, tr(P.salto2, -170)], [79, tr(P.ax0, -360), 'lin'], [83, tr(P.akick1, -360), 'out'], ...FINISH('faust', -360)],
  box: [[0, P.spec1], [12, P.spec1], [23, P.hook0, 'out'], [28, P.hook1, 'out'], [35, P.cross0], [40, P.cross1, 'out'], [48, P.upper0], [54, P.upper1, 'out'], [58, tr(P.salto1, 60)], [64, tr(P.salto2, 200), 'lin'], [72, tr(P.pull, 360), 'lin'], [82, tr(LUNGE.box, 360), 'out'], ...FINISH('box', 360)],
  schwert: (S => [[0, S.cross[1]], [8, S.cross[1]], [20, S.jab[0], 'out'], [28, LUNGE.schwert, 'out'], [36, LUNGE.schwert], [41, S.cross[0], 'out'], [46, S.cross[1], 'hit'], [54, S.upper[0]], [62, S.upper[1], 'hit'], [68, S.upper[1]], [76, tr(S.apunch[0], -200)], [84, tr(S.apunch[1], -360), 'lin'], ...FINISH('schwert', -360)])(WP.schwert),
  hammer: (H => [[0, H.hook[1]], [8, H.hook[1]], [20, H.cross[0], 'out'], [30, tr(H.cross[1], 0, 360), 'lin'], [42, tr(H.cross[1], 0, 720), 'lin'], [50, tr(H.upper[0], 0, 720), 'out'], [56, tr(H.upper[1], 0, 720), 'hit'], [62, tr(withArms('hammer', P.crouch), 0, 720)], [66, tr(H.apunch[0], -40, 720)], [84, tr(H.apunch[1], -720, 720), 'lin'], ...FINISH('hammer', -720, 720)])(WP.hammer),
  stab: (T => [[0, T.cross[1]], [8, T.cross[1]], [18, T.jab[0], 'out'], [24, T.upper[0], 'out'], [33, VAULT, 'out'], [38, VAULT], [47, tr(withArms('stab', P.air), -360), 'lin'], [52, tr(T.hook[1], -360, 0), 'out'], [64, tr(T.hook[1], -360, 360), 'lin'], [76, tr(T.hook[1], -360, 720), 'lin'], [84, tr(T.apunch[0], -360, 1080), 'lin'], [88, tr(T.apunch[1], -360, 1080), 'out'], ...FINISH('stab', -360, 1080)])(WP.stab),
  bogen: [[0, P.fk1], [7, P.fk1], [14, P.salto0, 'out'], [20, tr(P.salto1, 90)], [28, tr(P.salto2, 250), 'lin'], [35, tr(AIMED[0], 360), 'lin'], ...[44, 58, 70, 82, 94].flatMap(t => [[t - 3, tr(AIMED[0], 360)], [t, tr(AIMED[1], 360), 'out'], [t + 5, tr(AIMED[0], 360)]]), [108, tr(AIMED[0], 360)], [111, tr(AIMED[1], 360), 'out'], [118, tr(withArms('bogen', P.air), 360)], [128, tr(withArms('bogen', P.crouch), 360)], [136, tr(withArms('bogen', P.crouch), 360)], [152, tr(stand('bogen'), 360)]],
};
// Der Getroffene zuckt genau bei den Treffern seiner Szene, danach wirbelt er zu Boden
const FIN_D = w => { const h = FINALES[w].hits, up = FINALES[w].d.find(k => k[2] > .5)[0], K = [[0, P.hitHigh]]; h.forEach((t, n) => { const air = t > up - 12; K.push([t - 1, air ? P.float : n % 2 ? P.rDreh : P.hitHigh], [t + 2, air ? n % 2 ? P.zap : P.flyHit : n % 2 ? P.rBauch : P.rKopf, 'out']); }); return [...K, [101, P.float], [106, P.flyA, 'lin'], [111, P.lyingB, 'lin']]; };
const FIN = Object.fromEntries(Object.keys(FIN_A).map(w => [w, { a: FIN_A[w], d: FIN_D(w) }]));
// ---- Finisher (Wege und Takt in FINISHER, moves.js): Treffer, langsam ausholen, ein letzter Schlag bei 96, Siegerpose ----
const KILL_A = {
  faust: [[0, P.spec1], [9, P.dashF, 'out'], [18, P.jab0], [22, P.jab1, 'out'], [30, P.cross0], [34, P.cross1, 'out'], [42, P.hook0], [46, P.hook1, 'out'], [58, P.crouch], [78, P.pull], [92, P.apunch0], [97, P.apunch1, 'out'], [112, P.apunch1], [122, P.crouch], [136, P.hero], [158, P.hero]],
  box: [[0, P.spec1], [9, P.dashF, 'out'], [18, P.jab0], [22, P.jab1, 'out'], [32, P.hook1, 'out'], [42, P.cross1, 'out'], [58, P.upper0], [91, P.upper0], [97, P.upper1, 'out'], [120, P.upper1], [140, P.muskel1], [158, P.muskel1]],
  schwert: (S => [[0, S.cross[1]], [18, S.jab[0], 'out'], [22, S.jab[1], 'hit'], [32, S.cross[0]], [36, S.cross[1], 'hit'], [54, stand('schwert')], [66, S.jab[0]], [88, S.jab[0]], [95, LUNGE.schwert, 'out'], [102, S.cross[1], 'out'], [128, S.cross[1]], [146, stand('schwert')], [158, stand('schwert')]])(WP.schwert),
  hammer: (H => [[0, H.hook[1]], [20, H.jab[0], 'out'], [24, H.jab[1], 'hit'], [35, H.upper[0]], [40, H.upper[1], 'hit'], [54, H.cross[0]], [88, tr(H.cross[0], 0, 230), 'lin'], [97, tr(H.cross[1], 0, 360), 'hit'], [122, tr(H.cross[1], 0, 360)], [142, tr(stand('hammer'), 0, 360)], [158, tr(stand('hammer'), 0, 360)]])(WP.hammer),
  stab: (T => [[0, T.cross[1]], [18, T.jab[0], 'out'], [22, T.jab[1], 'hit'], [30, T.cross[0]], [34, T.cross[1], 'hit'], [40, T.hook[0]], [46, T.hook[1], 'hit'], [62, tr(T.jab[0], 0, 360)], [91, tr(T.jab[0], 0, 360)], [97, tr(LUNGE.stab, 0, 360), 'hit'], [122, tr(LUNGE.stab, 0, 360)], [142, tr(stand('stab'), 0, 360)], [158, tr(stand('stab'), 0, 360)]])(WP.stab),
  bogen: (B => [[0, B.jab[1]], [18, B.jab[0], 'out'], [22, B.jab[1], 'hit'], [30, B.cross[0]], [34, B.cross[1], 'hit'], [42, P.crouch], [50, withArms('bogen', P.air), 'out'], [60, withArms('bogen', P.crouch)], [68, DRAW[0], 'out'], [95, DRAW[0]], [97, B.hook[1], 'out'], [122, B.hook[1]], [142, stand('bogen')], [158, stand('bogen')]])(WP.bogen),
};
const KILL_D = w => { const K = [[0, P.hitHigh]]; FINISHER[w].hits.forEach((t, n) => K.push([t - 1, n ? P.hitLow : P.hitHigh], [t + 2, [P.rKopf, P.rBauch, P.rDreh][n], 'out'])); return [...K, [66, P.hitLow], [94, P.hitHigh], ...(w === 'schwert' ? [[99, P.rDreh, 'out'], [114, P.hitLow], [124, P.rBauch], [134, P.lyingB, 'lin']] : [[99, P.flyHit, 'out'], [118, P.flyB, 'lin'], [134, P.lyingB, 'lin']])]; };
const KILLS = Object.fromEntries(Object.keys(KILL_A).map(w => [w, { a: KILL_A[w], d: KILL_D(w) }]));
const scenePose = L => L.kill ? KILLS[L.kill] : L.fin ? FIN[L.fin] : L.level === 1 ? QUICK : L.level === 3 ? ULTRA : SCENES[L.el];
const KEYS = Object.fromEntries(Object.entries(MOVES).filter(([id, m]) => ATTACK[m.base || id] || ATTACK[m.pose] || WP[m.weapon]?.[m.pose]).map(([id, m]) => {
  const w = m.weapon && WP[m.weapon]?.[m.pose || m.base], p = m.dreh ? (w || wpOf(m.weapon).hook).map((a, i) => tr(a, 0, i ? 360 : 40)) : w || m.base === 'm3' && wpOf(m.weapon).upper; if (!p) return [id, (ATTACK[m.base || id] || ATTACK[m.pose])(m)];
  const base = m.base === 'upper' ? P.crouch : m.air ? P.air : PG, end = m.base === 'upper' ? PG : base, h = HOLD[m.weapon] || HOLD.faust || new Float32Array(SIZE), add = a => { const o = a.slice(); for (let i = 0; i < SIZE; i++) o[i] += h[i]; return o; };
  const e = add(end); if (p[1][RY] > 200) e[RY] = 360; return [id, strike(p[0], p[1], { base: add(base), end: e, hold: (m.pose || m.base) === 'hook' ? 7 : 3 })(m)];
}));
// Sturmangriff, Druckwelle, Fernangriff und der Absprung zum Waffen-Spezial: je Waffe eine eigene Haltung
const SIDES = Object.fromEntries(Object.keys(LUNGE).map(w => { const W = wpOf(w), g = stand(w), r = MOVES.rush, q = MOVES.quake, a = MOVES['art_' + w], e = m => m.start + m.active + m.rec + 3, lead = w === 'bogen' ? P.fk1 : W[w === 'schwert' || w === 'stab' ? 'cross' : 'hook'][1], first = w === 'faust' || w === 'box' ? [P.spec0, P.spec1] : [w === 'bogen' ? P.fk0 : W.hook[0], lead];
  const throwing = { schwert: W.cross, hammer: W.upper, stab: W.hook, bogen: [DRAW[0], WP.bogen.hook[1]] }[w] || [P.pull, P.push], B = SHOTS.blast;
  return [w, { rush: [[0, g], [r.start * .55, w === 'faust' || w === 'box' ? P.pull : W.jab[0], 'out'], [r.start, LUNGE[w], 'out'], [r.start + r.active + 2, LUNGE[w]], [r.start + r.active + 12, W.jab[1]], [e(r), g]],
    quake: [[0, g], [4, withArms(w, P.crouch), 'out'], [q.start * .72, OVER(w), 'out'], [q.start, STOMPED[w], 'hit'], [q.start + 12, STOMPED[w]], [e(q), g]],
    art: [[0, g], [a.start * .6, first[0], 'out'], [a.start, first[1], 'hit'], [a.start + a.active + 6, first[1]], [e(a), g]],
    blast: [[0, g], [2, P.salto0, 'out'], [5, tr(P.salto1, 60)], [9, tr(P.salto2, 190), 'lin'], [14, tr(throwing[0], 360), 'lin'], [B.at - 2, tr(throwing[0], 360)], [B.at + 1, tr(throwing[1], 360), 'out'], [B.at + 9, tr(throwing[1], 360)], [B.end, tr(g, 360)]], blastAir: [[0, throwing[0]], [B.at - 3, throwing[0]], [B.at, throwing[1], 'out'], [B.at + 9, throwing[1]], [B.end, g]] }];
}));
const sideOf = f => SIDES[f.weapon] || SIDES.faust;
KEYS.throw = [[0, P.guard], [MOVES.throw.start * .55, P.pull, 'out'], [MOVES.throw.start, P.push, 'hit'], [MOVES.throw.start + 6, P.push], [MOVES.throw.start + MOVES.throw.active + MOVES.throw.rec, P.guard]]; // Greifen, noch ohne Gegner
// ---- Kampfstile: gleiche Knöpfe und Werte, andere Haltung, andere Schläge und Tritte, eigene Auftrittsfolge ----
const G_ = o => from(GUARD, o), ARTS = {
  strasse: { guard: {}, moves: {} },
  boxen: { guard: { pel: [0, -36, 0], sp: [0, -8, -10], ch: [0, -8, -14], hd: [0, 0, 16], sl: [2, 0, 60], el: [0, 0, 122], sr: [2, 0, 50], er: [0, 0, 132], hl: [9, 0, 24], kl: [0, 0, -40], hr: [-11, 0, -8], kr: [0, 0, -42] }, moves: {
    jab: [G_({ pel: [0, -30, 0], sp: [0, -6, -8], ch: [0, -2, -10], sl: [2, 0, 50], el: [0, 0, 130], sr: [2, 0, 50], er: [0, 0, 132], hl: [9, 0, 24], kl: [0, 0, -44], hr: [-11, 0, -8], kr: [0, 0, -46] }), G_({ pel: [0, -44, 0], sp: [0, -14, -10], ch: [0, -26, -12], hd: [0, 0, 14], sl: [0, 0, 97], el: [0, 0, 3], sr: [2, 0, 48], er: [0, 0, 134], hl: [9, 0, 36], kl: [0, 0, -42], hr: [-11, 0, -22], kr: [0, 0, -20], ox: .09 })],
    hook: [G_({ pel: [0, 12, 0], sp: [0, 14, -12], ch: [0, 26, -14], sl: [61, 64, 68], el: [0, 0, 92], sr: [2, 0, 50], er: [0, 0, 132], hl: [9, 0, 34], kl: [0, 0, -56], hr: [-11, 0, -8], kr: [0, 0, -44] }), G_({ pel: [0, -50, 0], sp: [0, -18, -8], ch: [0, -34, -8], hd: [0, 0, 10], sl: [107, -89, -43], el: [0, 0, 96], sr: [2, 0, 50], er: [0, 0, 132], hl: [9, 0, 30], kl: [0, 0, -36], hr: [-11, 0, -20], kr: [0, 0, -24], ox: .1 })],
    knee: [G_({ sp: [0, 10, -14], ch: [0, 20, -14], sl: [30, 0, 20], el: [0, 0, 110], hl: [8, 0, 46], kl: [0, 0, -64] }), G_({ pel: [0, -30, -2], sp: [0, -12, -16], ch: [0, -26, -14], sl: [6, 0, 66], el: [0, 0, 76], sr: [-8, 0, 64], er: [0, 0, 128], hl: [8, 0, 50], kl: [0, 0, -62], hr: [-8, 0, -30], ox: .12 })] } }, // Körperhaken statt Knie
  taekwondo: { guard: { pel: [0, -50, 2], sp: [0, -6, -2], ch: [0, -4, -2], hd: [0, 0, 6], sl: [18, 0, 34], el: [0, 0, 60], sr: [-20, 0, 24], er: [0, 0, 90], hl: [6, 0, 18], kl: [0, 0, -22], hr: [-8, 0, -14], kr: [0, 0, -26] }, moves: {
    kick: [P.k20, G_({ pel: [0, 46, 40], sp: [0, 12, 8], ch: [0, 6, -10], hd: [0, 0, -26], hr: [0, 0, 78], kr: [0, 0, -2], ar: [0, 0, -34], hl: [0, 0, -36], kl: [0, 0, -8], sl: [30, 0, 10], el: [0, 0, 80], sr: [-40, 0, -30], er: [0, 0, 60] })],
    high: [P.fk0, G_({ pel: [0, 48, 50], sp: [0, 14, 10], ch: [0, 4, -12], hd: [0, 0, -34], hr: [0, 0, 108], kr: [0, 0, -1], ar: [0, 0, -36], hl: [0, 0, -48], kl: [0, 0, -6], sl: [40, 0, 0], el: [0, 0, 70], sr: [-46, 0, -40], er: [0, 0, 40] })],
    fkick: [P.fk0, G_({ pel: [0, 64, 24], sp: [0, 16, 2], ch: [0, 10, -6], hd: [0, 0, -12], hr: [0, 0, 82], kr: [0, 0, -1], ar: [0, 0, 24], hl: [0, 0, -22], kl: [0, 0, -10], sl: [20, 0, 20], el: [0, 0, 96], sr: [-40, 0, -20], er: [0, 0, 60], ox: .1 })] } },
  judo: { guard: { pel: [0, -14, -4], sp: [0, -4, -14], ch: [0, -4, -14], hd: [0, 0, 24], sl: [16, 0, 72], el: [0, 0, 44], sr: [-20, 0, 66], er: [0, 0, 48], hl: [16, 0, 36], kl: [0, 0, -56], hr: [-16, 0, -4], kr: [0, 0, -52] }, moves: {
    jab: [G_({ sl: [30, 0, 40], el: [0, 0, 96] }), G_({ pel: [0, -30, -4], sp: [0, -10, -12], ch: [0, -20, -12], sl: [0, 0, 96], el: [0, 0, 6], sr: [-14, 0, 66], er: [0, 0, 50], hl: [12, 0, 48], kl: [0, 0, -56], ox: .08 })],
    kick: [P.kick0, G_({ pel: [0, 22, 6], sp: [0, 6, -8], ch: [0, 6, -14], hd: [0, 0, 10], hr: [8, 0, 46], kr: [0, 0, -6], ar: [0, 0, 10], hl: [6, 0, 4], kl: [0, 0, -36], sl: [10, 0, 92], el: [0, 0, 30], sr: [-20, 0, 80], er: [0, 0, 40], ox: .1 })],
    hook: [P.push, G_({ pel: [0, 20, -8], sp: [0, 10, -18], ch: [0, 16, -16], hd: [0, 0, 20], sl: [4, 0, 104], el: [0, 0, 6], sr: [-4, 0, 104], er: [0, 0, 6], hl: [10, 0, 66], kl: [0, 0, -66], hr: [-10, 0, -40], kr: [0, 0, -10], ox: .16 })] } },
  capoeira: { guard: { pel: [6, -20, -6], sp: [0, -10, -16], ch: [0, -10, -8], hd: [0, 0, 24], sl: [50, 0, 50], el: [0, 0, 70], sr: [-24, 0, 70], er: [0, 0, 70], hl: [18, 0, 52], kl: [0, 0, -84], hr: [-20, 0, -26], kr: [0, 0, -36] }, moves: {
    kick: [from(CROUCH, { pel: [0, -40, -10], sl: [60, 0, 20], el: [0, 0, 20], ry: 150 }), G_({ pel: [16, 40, 56], sp: [0, 10, 6], ch: [0, 8, -4], hd: [0, 0, -30], sl: [70, 0, -40], el: [0, 0, 10], sr: [-60, 0, 30], er: [0, 0, 30], hr: [0, 0, 70], kr: [0, 0, -2], ar: [0, 0, -20], hl: [0, 0, -52], kl: [0, 0, -30], ry: 360 }), 360],
    high: [from(CROUCH, { pel: [0, -40, -20], sl: [40, 0, 40], el: [0, 0, 10], ry: 120 }), G_({ pel: [10, 40, 78], sp: [0, 10, 10], ch: [0, 8, 0], hd: [0, 0, -40], sl: [50, 0, -70], el: [0, 0, 6], sr: [-70, 0, -40], er: [0, 0, 10], hr: [0, 0, 74], kr: [0, 0, -2], ar: [0, 0, -30], hl: [0, 0, -76], kl: [0, 0, -30], ry: 360 }), 360] } },
  karate: { guard: { pel: [0, -36, 0], sp: [0, -4, 0], ch: [0, -4, 0], hd: [0, 0, 0], sl: [6, 0, 72], el: [0, 0, 34], sr: [-34, 0, -26], er: [0, 0, 108], hl: [10, 0, 46], kl: [0, 0, -56], hr: [-12, 0, -32], kr: [0, 0, -18] }, moves: {
    jab: [G_({ pel: [0, -40, 0], sl: [30, 0, -20], el: [0, 0, 104], sr: [-10, 0, 80], er: [0, 0, 40] }), G_({ pel: [0, -20, 0], sp: [0, -8, -2], ch: [0, -20, -2], sl: [0, 0, 98], el: [0, 0, 1], sr: [-34, 0, -30], er: [0, 0, 112], hl: [10, 0, 56], kl: [0, 0, -58], hr: [-12, 0, -44], kr: [0, 0, -6], ox: .1 })],
    cross: [G_({ pel: [0, -44, 0], sl: [4, 0, 84], el: [0, 0, 20], sr: [-34, 0, -34], er: [0, 0, 112] }), G_({ pel: [0, 0, 0], sp: [0, 10, -2], ch: [0, 24, -2], sr: [0, 0, 98], er: [0, 0, 1], sl: [34, 0, -30], el: [0, 0, 112], hl: [10, 0, 58], kl: [0, 0, -60], hr: [-12, 0, -46], kr: [0, 0, -6], ox: .12 })],
    hook: [G_({ pel: [0, -40, 0], ch: [0, -30, 0], sr: [-60, 0, 120], er: [0, 0, 110], sl: [6, 0, 96], el: [0, 0, 10] }), G_({ pel: [0, 24, -4], sp: [0, 14, -6], ch: [0, 30, -6], sr: [-20, 0, 92], er: [0, 0, 24], sl: [34, 0, -20], el: [0, 0, 110], hl: [10, 0, 62], kl: [0, 0, -64], hr: [-12, 0, -44], kr: [0, 0, -6], ox: .13 })] } },
};
const ART = Object.fromEntries(Object.entries(ARTS).map(([k, a]) => { const g = make({ ...a.guard }), d = new Float32Array(SIZE); for (let i = 0; i < SIZE; i++) d[i] = g[i] - PG[i]; const K = {}; for (const [id, [w, h, spin]] of Object.entries(a.moves)) { const W = w instanceof Float32Array ? w : make(w), H = make(h), end = spin ? spinY(PG, 360) : PG; for (const pre of ['', 'faust_', 'box_']) for (const n of id === 'cross' ? ['cross', 'mitte'] : [id]) { const m = MOVES[pre + n]; if (m && (pre || !m.weapon)) K[pre + n] = strike(W, H, { end, hold: id === 'high' || id === 'hook' ? 5 : 3 })(m); } } return [k, { d, K }]; }));
// Auftritt vor dem Kampf: jeder Stil zeigt seine eigene Folge
const S_ = (list, gap = 13) => { let t = 10; const K = [[0, P.hero]]; for (const [p, d = gap, e = 'out'] of list) { K.push([t, p, e]); t += d; } return K; }, sg = (a, id) => ART[a].K['faust_' + id]?.[3]?.[1] || ART[a].K[id]?.[3]?.[1];
const SIGN = {
  strasse: S_([[P.jab1, 9], [P.cross1, 12], [P.kick0, 9], [P.high1, 22], [P.guard, 14], [P.muskel1, 30], [P.hero, 10, 'inout']]),
  boxen: S_([[P.jab1, 7], [P.cross1, 8], [P.jab1, 7], [P.cross1, 8], [P.hook1, 12], [P.upper1, 18], [P.guard, 12], [P.jubel, 34]]),
  taekwondo: S_([[P.kick0, 9], [sg('taekwondo', 'kick'), 13], [P.fk0, 8], [sg('taekwondo', 'high'), 24], [spinY(P.spin0, 200), 9, 'lin'], [P.spin1, 20], [spinY(P.guard, 360), 14], [spinY(P.bow, 360), 30]]),
  judo: S_([[P.bow, 26], [P.hero, 12, 'inout'], [P.push, 12], [P.raise, 16], [P.slamThrow, 22], [make(ARTS.judo.guard), 24]]),
  capoeira: S_([[spinY(P.crouch, 40), 10], [sg('capoeira', 'kick'), 16, 'lin'], [spinY(P.crouch, 420), 10], [spinY(sg('capoeira', 'high'), 720), 20, 'lin'], [spinY(P.tanz1, 720), 13], [spinY(P.tanz2, 720), 13], [spinY(make(ARTS.capoeira.guard), 720), 20]]),
  karate: S_([[P.bow, 24], [make(ARTS.karate.guard), 14], [sg('karate', 'jab'), 12], [sg('karate', 'cross'), 14], [P.fk0, 8], [P.fk1, 12], [sg('karate', 'hook'), 26], [make(ARTS.karate.guard), 20]]),
};
// Ansager und Schiedsrichter (crew.js). [zeit, haltung, übergang], loop = ab hier von vorn. Nur Optik.
const EASY = from(GUARD, { pel: [0, 0, 0], sp: [0, 0, 1], ch: [0, 0, 2], hd: [0, 0, 2], sl: [13, 0, 4], el: [0, 0, 16], sr: [-13, 0, 4], er: [0, 0, 16], hl: [6, 0, 5], kl: [0, 0, -8], hr: [-6, 0, -4], kr: [0, 0, -6], wp: [0, 0, 0] }), MIC = { sr: [-24, 27, 49], er: [0, 0, 125] } /* Hand vor dem Mund */;
const C_ = o => make(from(EASY, o)), REST = C_({}), READY = C_({ sp: [0, 0, -20], ch: [0, 0, -16], hd: [0, 0, 26], sl: [12, 0, 52], el: [0, 0, 18], sr: [-12, 0, 52], er: [0, 0, 18], hl: [14, 0, 44], kl: [0, 0, -62], hr: [-14, 0, 30], kr: [0, 0, -58] }), TALK = C_(MIC);
export const CREW = {
  steht: { loop: 0, k: [[0, C_({ ...MIC, sl: [22, 0, -14], el: [0, 60, 74] })], [60, C_({ ...MIC, sl: [24, 0, -12], el: [0, 60, 78], hd: [0, 14, -2] })], [120, C_({ ...MIC, sl: [22, 0, -14], el: [0, 60, 74] })]] },
  redet: { loop: 14, k: [[0, TALK], [14, C_({ ...MIC, sl: [62, 0, 36], el: [0, 0, 34], ch: [0, 8, 6] })], [34, C_({ ...MIC, sl: [40, 0, 58], el: [0, 0, 62], ch: [0, -6, 0], hd: [0, 0, -4] })], [52, C_({ ...MIC, sl: [80, 0, 30], el: [0, 0, 16], ch: [0, 10, 8] })], [74, C_({ ...MIC, sl: [62, 0, 36], el: [0, 0, 34], ch: [0, 8, 6] })]] },
  gross: { k: [[0, TALK], [10, C_({ sp: [0, 0, -14], ch: [0, 0, -12], ...MIC, sl: [30, 0, 20], hl: [10, 0, 26], kl: [0, 0, -36], hr: [-10, 0, 14], kr: [0, 0, -34] })], [24, C_({ sp: [0, 0, 10], ch: [0, 0, 14], hd: [0, 0, 14], sl: [104, 0, 24], el: [0, 0, 8], ...MIC, hl: [14, 0, 6], hr: [-14, 0, -6] }), 'out'], [70, C_({ sp: [0, 0, 8], ch: [0, 0, 12], hd: [0, 0, 12], sl: [112, 0, 20], el: [0, 0, 6], ...MIC, hl: [14, 0, 6], hr: [-14, 0, -6] })]] },
  zeigt: { k: [[0, TALK], [9, C_({ ...MIC, sl: [30, 0, 10], el: [0, 0, 90], ch: [0, 14, 0] })], [18, C_({ ...MIC, sl: [4, 0, 96], el: [0, 0, 4], ch: [0, -16, -6], hl: [8, 0, 22], kl: [0, 0, -24], hr: [-8, 0, -16] }), 'out'], [90, C_({ ...MIC, sl: [4, 0, 100], el: [0, 0, 4], ch: [0, -16, -4], hl: [8, 0, 22], kl: [0, 0, -24], hr: [-8, 0, -16] })]] },
  jubelt: { loop: 10, k: [[0, TALK], [10, C_({ ...MIC, sl: [-14, 0, 168], el: [0, 0, 20], sp: [0, 0, 6] }), 'out'], [20, C_({ ...MIC, sl: [-6, 0, 128], el: [0, 0, 64], hl: [8, 0, 20], kl: [0, 0, -30], hr: [-8, 0, 8], kr: [0, 0, -26] })], [30, C_({ ...MIC, sl: [-14, 0, 168], el: [0, 0, 20], sp: [0, 0, 6] }), 'out']] },
  staunt: { k: [[0, TALK], [8, C_({ sl: [40, 0, 118], el: [0, 0, 128], sr: [-40, 0, 118], er: [0, 0, 128], sp: [0, 0, 10], hd: [0, 0, 8] }), 'out'], [60, C_({ sl: [40, 0, 116], el: [0, 0, 130], sr: [-40, 0, 116], er: [0, 0, 130], sp: [0, 0, 8], hd: [0, 0, 4] })]] },
  // Schiedsrichter
  schaut: { loop: 0, k: [[0, READY], [40, C_({ sp: [0, 6, -22], ch: [0, 4, -16], hd: [0, 6, 28], sl: [12, 0, 54], el: [0, 0, 18], sr: [-12, 0, 54], er: [0, 0, 18], hl: [16, 0, 48], kl: [0, 0, -68], hr: [-14, 0, 30], kr: [0, 0, -60] })], [80, READY]] },
  trennt: { k: [[0, REST], [12, C_({ sl: [92, 0, 8], el: [0, 0, 4], sr: [-92, 0, 8], er: [0, 0, 4], hl: [10, 0, 10], hr: [-10, 0, -8] }), 'out'], [200, C_({ sl: [94, 0, 8], el: [0, 0, 4], sr: [-94, 0, 8], er: [0, 0, 4], hl: [10, 0, 10], hr: [-10, 0, -8] })]] },
  los: { k: [[0, C_({ sr: [-10, 0, 172], er: [0, 0, 6], sl: [60, 0, 10], sp: [0, 0, 8], ch: [0, 14, 6] })], [7, C_({ sr: [-4, 0, 58], er: [0, 0, 4], sl: [40, 0, -30], sp: [0, -6, -26], ch: [0, 20, -18], hd: [0, 0, 24], hl: [8, 0, 50], kl: [0, 0, -52], hr: [-8, 0, -22] }), 'hit'], [26, C_({ sr: [-4, 0, 52], er: [0, 0, 4], sl: [40, 0, -30], sp: [0, -6, -24], ch: [0, 20, -16], hd: [0, 0, 22], hl: [8, 0, 50], kl: [0, 0, -52], hr: [-8, 0, -22] })], [40, READY]] },
  aus: { loop: 8, k: [[0, REST], [8, C_({ sl: [-26, 0, 158], el: [0, 0, 26], sr: [26, 0, 158], er: [0, 0, 26] }), 'out'], [18, C_({ sl: [56, 0, 158], el: [0, 0, 8], sr: [-56, 0, 158], er: [0, 0, 8] })], [28, C_({ sl: [-26, 0, 158], el: [0, 0, 26], sr: [26, 0, 158], er: [0, 0, 26] })]] },
  sieger: { k: [[0, REST], [14, C_({ sl: [-34, 0, 150], el: [0, 0, 4], sr: [-20, 0, 6], ch: [6, 0, 6] }), 'out'], [400, C_({ sl: [-32, 0, 152], el: [0, 0, 4], sr: [-20, 0, 6], ch: [6, 0, 6] })]] },
  staub: { k: [[0, REST], [10, C_({ sr: [6, 30, 84], er: [0, 0, 122], hd: [0, 24, -6] }), 'out'], [16, C_({ sr: [10, 40, 70], er: [0, 0, 98], hd: [0, 24, -6] })], [22, C_({ sr: [6, 30, 84], er: [0, 0, 122], hd: [0, 24, -6] })], [28, C_({ sr: [10, 40, 70], er: [0, 0, 98], hd: [0, 20, -4] })], [42, REST]] },
  // Pistole (gagPose): links ziehen, zielen, schießen, Rauch wegpusten. Die rechte Hand hält vielleicht noch eine Waffe
  zieht: { k: [[0, REST], [9, C_({ sl: [26, 0, -52], el: [0, 0, 62], sr: [-16, 0, 10], ch: [0, 22, 0], hd: [0, 0, 4], hl: [10, 0, 16], hr: [-10, 0, -14], wp: [0, 0, -60] }), 'out'], [15, C_({ sl: [26, 0, -52], el: [0, 0, 66], sr: [-16, 0, 10], ch: [0, 24, 0], hl: [10, 0, 16], hr: [-10, 0, -14], wp: [0, 0, -60] })], [25, C_({ sl: [0, 0, 92], el: [0, 0, 2], sr: [-20, 0, 6], er: [0, 0, 20], ch: [0, -26, 2], hd: [0, 0, 0], hl: [10, 0, 18], kl: [0, 0, -14], hr: [-12, 0, -16], kr: [0, 0, -8], wp: [0, 0, -60] }), 'out'], [90, C_({ sl: [0, 0, 91], el: [0, 0, 4], sr: [-20, 0, 6], er: [0, 0, 20], ch: [0, -24, 4], hd: [8, 0, -2], hl: [10, 0, 18], kl: [0, 0, -14], hr: [-12, 0, -16], kr: [0, 0, -8], wp: [0, 0, -60] })]] },
  feuert: { k: [[0, C_({ sl: [0, 0, 92], el: [0, 0, 2], sr: [-20, 0, 6], er: [0, 0, 20], ch: [0, -26, 2], hl: [10, 0, 18], kl: [0, 0, -14], hr: [-12, 0, -16], wp: [0, 0, -60] })], [4, C_({ sl: [0, 0, 112], el: [0, 0, 34], sr: [-22, 0, 2], er: [0, 0, 22], ch: [0, -18, 12], sp: [0, 0, 6], hd: [0, 0, 0], hl: [10, 0, 18], kl: [0, 0, -14], hr: [-12, 0, -16], wp: [0, 0, -60] }), 'hit'], [24, C_({ sl: [0, 0, 94], el: [0, 0, 6], sr: [-20, 0, 6], er: [0, 0, 20], ch: [0, -24, 4], hl: [10, 0, 18], kl: [0, 0, -14], hr: [-12, 0, -16], wp: [0, 0, -60] })], [40, C_({ sl: [-6, 0, 62], el: [0, 0, 100], sr: [-18, 0, 4], ch: [0, -8, 0], hd: [0, 0, -8], hl: [8, 0, 10], hr: [-10, 0, -10], wp: [0, 0, -60] }), 'out'], [80, C_({ sl: [-6, 0, 63], el: [0, 0, 101], sr: [-18, 0, 4], ch: [0, -8, 0], hd: [0, 0, -10], hl: [8, 0, 10], hr: [-10, 0, -10], wp: [0, 0, -60] })]] },
  haende: { loop: 14, k: [[0, READY], [8, C_({ sl: [-40, 0, 146], el: [0, 0, 34], sr: [40, 0, 146], er: [0, 0, 34], sp: [0, 0, 8], ch: [0, 0, 6], hl: [10, 0, 18], kl: [0, 0, -34], hr: [-10, 0, 6], kr: [0, 0, -34], wp: [0, 0, -60] }), 'out'], [14, C_({ sl: [-43, 0, 143], el: [0, 0, 39], sr: [38, 0, 148], er: [0, 0, 31], sp: [0, 0, 8], hl: [10, 0, 20], kl: [0, 0, -40], hr: [-10, 0, 8], kr: [0, 0, -38], wp: [0, 0, -60] })], [17, C_({ sl: [-38, 0, 148], el: [0, 0, 31], sr: [43, 0, 143], er: [0, 0, 39], sp: [0, 0, 8], hl: [10, 0, 18], kl: [0, 0, -36], hr: [-10, 0, 6], kr: [0, 0, -42], wp: [0, 0, -60] })], [20, C_({ sl: [-43, 0, 143], el: [0, 0, 39], sr: [38, 0, 148], er: [0, 0, 31], sp: [0, 0, 8], hl: [10, 0, 20], kl: [0, 0, -40], hr: [-10, 0, 8], kr: [0, 0, -38], wp: [0, 0, -60] })]] },
  // Ausweichen
  matrix: { k: [[0, READY], [9, C_({ pel: [0, 0, 44], sp: [0, 0, 26], ch: [0, 0, 22], hd: [0, 0, -6], sl: [58, 0, -46], el: [0, 0, 8], sr: [-58, 0, -46], er: [0, 0, 8], hl: [16, 0, -4], kl: [0, 0, -92], hr: [-16, 0, -10], kr: [0, 0, -88], ox: .1 }), 'out'], [20, C_({ pel: [0, 0, 50], sp: [0, 0, 28], ch: [0, 0, 24], hd: [0, 0, -10], sl: [104, 0, -20], el: [0, 0, 6], sr: [-72, 0, -70], er: [0, 0, 6], hl: [16, 0, -6], kl: [0, 0, -96], hr: [-16, 0, -12], kr: [0, 0, -92], ox: .12 })], [31, C_({ pel: [0, 0, 46], sp: [0, 0, 26], ch: [0, 0, 22], hd: [0, 0, -8], sl: [70, 0, -64], el: [0, 0, 6], sr: [-106, 0, -14], er: [0, 0, 6], hl: [16, 0, -6], kl: [0, 0, -92], hr: [-16, 0, -12], kr: [0, 0, -88], ox: .1 })], [44, REST]] },
  duckt: { k: [[0, READY], [6, C_({ sp: [0, 0, -38], ch: [0, 0, -26], hd: [0, 0, 6], sl: [24, 0, 128], el: [0, 0, 118], sr: [-24, 0, 128], er: [0, 0, 118], hl: [24, 0, 104], kl: [0, 0, -140], hr: [-24, 0, 70], kr: [0, 0, -138] }), 'out'], [19, C_({ sp: [0, 0, -36], ch: [0, 0, -24], hd: [0, 14, 16], sl: [24, 0, 122], el: [0, 0, 118], sr: [-24, 0, 122], er: [0, 0, 118], hl: [24, 0, 104], kl: [0, 0, -140], hr: [-24, 0, 70], kr: [0, 0, -138] })], [31, READY]] },
  spagat: { k: [[0, READY], [6, C_({ sl: [40, 0, 120], sr: [-40, 0, 120], hl: [20, 0, 40], kl: [0, 0, -60], hr: [-20, 0, 40], kr: [0, 0, -60] }), 'out'], [13, C_({ pel: [0, 0, -14], ch: [0, 0, -8], sl: [70, 0, 70], el: [0, 0, 4], sr: [-70, 0, 70], er: [0, 0, 4], hl: [82, 0, 48], kl: [0, 0, -4], hr: [-82, 0, 48], kr: [0, 0, -4] }), 'out'], [19, C_({ sl: [60, 0, 60], sr: [-60, 0, 60], hl: [40, 0, 34], kl: [0, 0, -40], hr: [-40, 0, 34], kr: [0, 0, -40] })], [28, READY]] },
  rad: { turn: [2, 27], k: [[0, READY], [5, C_({ sl: [-12, 0, 172], el: [0, 0, 4], sr: [12, 0, 172], er: [0, 0, 4], hl: [30, 0, 6], hr: [-30, 0, 6], kl: [0, 0, -4], kr: [0, 0, -4] }), 'out'], [14, C_({ sl: [-16, 0, 176], el: [0, 0, 2], sr: [16, 0, 176], er: [0, 0, 2], hl: [62, 0, 2], hr: [-62, 0, 2], kl: [0, 0, -2], kr: [0, 0, -2] })], [25, C_({ sl: [-20, 0, 150], sr: [20, 0, 150], hl: [26, 0, 10], hr: [-26, 0, 10], kl: [0, 0, -20], kr: [0, 0, -20] })], [34, READY]] },
  dreht: { spin: [0, 22], k: [[0, READY], [6, C_({ sl: [6, 0, 70], el: [0, 0, 100], sr: [-6, 0, 70], er: [0, 0, 100], hl: [4, 0, 10], kl: [0, 0, -16], hr: [-8, 0, 40], kr: [0, 0, -84] }), 'out'], [16, C_({ sl: [40, 0, 40], el: [0, 0, 40], sr: [-40, 0, 40], er: [0, 0, 40], hl: [4, 0, 6], kl: [0, 0, -10], hr: [-6, 0, 20], kr: [0, 0, -50] })], [28, REST]] },
};
// Wählbare Auftritte (look.auftritt), sonst zeigt die Kampfkunst ihre Folge (SIGN)
const ZEIG = C_({ pel: [0, 0, 0], ch: [0, -22, 4], hd: [0, 14, -2], sr: [-4, 0, 94], er: [0, 0, 4], sl: [24, 0, -16], el: [0, 0, 62], hl: [10, 0, 24], kl: [0, 0, -26], hr: [-10, 0, -16], kr: [0, 0, -8] }), WINK = C_({ ch: [0, -20, 2], hd: [0, 12, -4], sr: [-14, 0, 78], er: [0, 0, 78], sl: [24, 0, -16], el: [0, 0, 62], hl: [10, 0, 24], kl: [0, 0, -26], hr: [-10, 0, -16], kr: [0, 0, -8] });
const KNIE = C_({ sp: [0, 0, -26], ch: [0, 10, -20], hd: [0, 0, 18], sl: [46, 0, -30], el: [0, 0, 30], sr: [-10, 0, 30], er: [0, 0, 6], hl: [16, 0, 92], kl: [0, 0, -108], hr: [-10, 0, 6], kr: [0, 0, -104] });
const AUFTRITT = {
  verneigen: [[0, P.hero], [18, P.bow, 'inout'], [62, P.bow], [88, P.guard, 'inout'], [130, P.guard]],
  ruf: [[0, P.hero], [16, P.crouch, 'out'], [40, P.crouch], [48, P.spread, 'out'], [84, P.spread], [98, P.muskel1, 'out'], [130, P.muskel1]],
  ansage: [[0, P.hero], [14, ZEIG, 'out'], [54, ZEIG], [64, WINK, 'out'], [72, ZEIG, 'inout'], [80, WINK, 'inout'], [88, ZEIG, 'inout'], [96, WINK, 'inout'], [114, P.guard, 'out'], [130, P.guard]],
  einschlag: [[0, P.ham0], [9, P.ham0], [16, KNIE, 'hit'], [66, KNIE], [92, P.hero, 'inout'], [106, P.muskel2, 'out'], [130, P.muskel2]],
  wirbel: [[0, P.hero], [10, P.kick0, 'out'], [20, P.high1, 'out'], [30, spinY(P.spin0, 200), 'lin'], [40, spinY(P.spin1, 360), 'out'], [50, spinY(P.kick0, 360), 'out'], [60, spinY(P.high1, 360), 'out'], [72, spinY(P.spin0, 560), 'lin'], [84, spinY(P.spin1, 720), 'out'], [104, spinY(P.guard, 720), 'out'], [130, spinY(P.guard, 720)]],
  lauern: [[0, P.hero], [18, P.crouch, 'inout'], [40, C_({ sp: [0, 26, -30], ch: [0, 20, -18], hd: [0, -20, 34], sl: [40, 0, 40], el: [0, 0, 60], sr: [-40, 0, 40], er: [0, 0, 60], hl: [24, 0, 74], kl: [0, 0, -100], hr: [-24, 0, 50], kr: [0, 0, -96] }), 'inout'], [66, C_({ sp: [0, -26, -30], ch: [0, -20, -18], hd: [0, 24, 34], sl: [40, 0, 40], el: [0, 0, 60], sr: [-40, 0, 40], er: [0, 0, 60], hl: [24, 0, 60], kl: [0, 0, -96], hr: [-24, 0, 62], kr: [0, 0, -98] }), 'inout'], [84, P.crouch, 'inout'], [92, P.spread, 'out'], [130, P.spread]],
  tanz: [[0, P.hero], [12, P.tanz1, 'out'], [26, P.tanz2, 'out'], [40, P.tanz1, 'out'], [54, P.tanz2, 'out'], [70, spinY(P.tanz1, 360), 'lin'], [84, spinY(P.tanz2, 360), 'out'], [104, spinY(P.jubel, 360), 'out'], [130, spinY(P.jubel, 360)]],
};
function crewPose(f, t, time) {
  const c = CREW[f.move] || CREW.schaut, end = c.k.at(-1)[0]; if (c.loop !== undefined && t > end) t = c.loop + (t - c.loop) % (end - c.loop); track(c.k, t, 0); const u = ([a, b]) => { const x = clamp((t - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  if (c.turn) tmp[J.pel] += 360 * u(c.turn) * (f.dir || 1); if (c.spin) tmp[RY] += 360 * u(c.spin) * (f.dir || 1); tmp[J.ch + 2] += Math.sin(time * 2.1) * 1.2; return tmp;
}
export const ART_NAMES = Object.keys(ARTS), SIGN_LEN = 130;
// Pistolen-Szene (GAG in fight.js): was Schütze (me) und Ziel gerade tun. null = so, wie es die Kampflogik sagt
export function gagPose(t, me, q) {
  const crew = (move, at, more) => ({ state: 'crew', move, sf: t - at, stun: 0, ...more }), hit = (move, at, k) => ({ state: 'attack', move, sf: (t - at) * k, connected: false, lag: 0, tell: 0, surge: 0, stun: 0 });
  if (me) return t < 16 ? null : t < 56 ? crew('matrix', 16) : t < 92 ? crew('duckt', 58) : t < 103 ? null : t < 130 ? { state: 'flip', sf: t - 103, stun: 0, jumps: 1 } : t < GAG.shot ? crew('zieht', GAG.draw, { talk: t > GAG.say && t < GAG.say2 - 34 || t > GAG.say2 && t < GAG.shot - 26 }) : q.miss && t > GAG.shot + 34 ? crew('staunt', GAG.shot + 34) : crew('feuert', GAG.shot);
  if (q.miss && t >= q.at) { const u = t - Math.max(q.at, GAG.shot - 14); if (u >= 0) return u < 92 ? { ...crew('matrix', 0), sf: u < 12 ? u : 12 + (u - 12) * .4 } : null; } // weggeduckt, in Zeitlupe
  return t < 16 || t >= GAG.shot ? null : t < 54 ? hit('cross', 16, .55) : t < 92 ? hit('high', 54, .8) : t < 144 ? hit('spin', 92, .8) : crew('haende', 146, { fear: true });
}

const SALTO = [[0, P.guard], [2.5, P.salto0, 'out'], [6, P.salto1, 'out'], [10, P.salto2], [14, P.salto2], [18, P.salto0], [21, P.crouch], [28, P.guard]], HOPS = [[0, P.guard], [2.5, P.salto0, 'out'], [7, P.air, 'out'], [13, P.air], [17, P.salto0], [27, P.guard]];
// In welchen Zuständen wird die Waffe normal gehalten?
const HOLDS = new Set(['idle', 'walk', 'run', 'dash', 'jump', 'block', 'bstun', 'getup', 'fly']);
function withHold(a, w, k = 1) { const h = HOLD[w]; if (h) for (let i = 0; i < SIZE; i++) a[i] += h[i] * k; return a; }
export function poseFor(f, t, time, walk, loc) {
  const kicks = f.state === 'attack' && !MOVES[f.move].weapon && !MOVES[f.move].fx && !MOVES[f.move].cost, a = poseBase(f, t, time, walk, loc), free = f.weapon === 'faust' || f.weapon === 'box';
  if (free && loc.art && (f.state === 'idle' || f.state === 'walk')) { const d = ART[loc.art]?.d; if (d) for (let i = 0; i < SIZE; i++) a[i] += d[i]; if (loc.art === 'capoeira' && f.state === 'idle') { const g = Math.sin(time * 3.1); a[J.pel] += g * 9; a[J.sp] -= g * 6; a[J.hl] += g * 10; a[J.hr] += g * 10; a[J.sl + 2] += g * 26; a[J.sr + 2] -= g * 26; } }
  if (kicks || (HOLDS.has(f.state) && !(f.state === 'jump' && f.jumps === 2 && t < 20))) withHold(a, f.weapon, ['block', 'bstun'].includes(f.state) ? .55 : 1); return a;
}
// Greift die zweite Hand an die Waffe? (0 bis 1)
export const gripFor = f => HOLDS.has(f.state) || f.state === 'shoot' && f.shot === 'arrow' ? 1 : f.state === 'attack' && MOVES[f.move].weapon ? 1 : 0;

// Laufzyklus eines Beins: [Oberschenkel, Knie, Fuß] vom Aufsetzen über Abdruck und Anfersen bis zum hohen Knie
const RUN_LEG = [[36, -16, 6], [22, -36, 12], [2, -34, 24], [-20, -18, 8], [-32, -26, -30], [-20, -78, -34], [10, -112, -22], [44, -102, -8], [58, -62, 0], [50, -24, 6]];
const legOut = [0, 0, 0]; let legAlt = [0, 0, 0];
function cyc(K, u) { const n = K.length, x = ((u % 1) + 1) % 1 * n, i = Math.floor(x), t = x - i, p = j => K[(i + j + n) % n], out = legAlt; legAlt = out === legOut ? [0, 0, 0] : legOut; for (let c = 0; c < 3; c++) { const a = p(-1)[c], b = p(0)[c], d = p(1)[c], e = p(2)[c]; out[c] = .5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t); } return out; }
export const runLift = walk => Math.max(0, Math.sin((walk * .60 * 2 - .52) * Math.PI * 2)) * .055; // kurze Flugphase zwischen zwei Schritten

// Liefert die Zielhaltung für den Zustand eines Kämpfers. t = Schritte im Zustand, time = Sekunden, dist = gelaufener Weg
function poseBase(f, t, time, walk, loc) {
  const s = Math.sin;
  switch (f.state) {
    case 'attack': { // Fehlschlag: er taumelt vornüber und fängt sich erst wieder
      const m = MOVES[f.move], over = t - m.start - m.active - m.rec * .6, len = m.rec * .4 + (f.lag || 0) + (heavyOf(m) ? 14 : 0); track(m.cost || m.art || m.fin ? sideOf(f)[m.art || m.fin ? 'art' : f.move] : ART[loc.art]?.K[f.move] || KEYS[f.move], t); if (f.connected === false && over > 0 && (f.lag || heavyOf(m))) { const k = s(Math.PI * Math.min(1, over / len)) * .85; for (let i = 0; i < SIZE; i++) if (i !== RY) tmp[i] += (P.rRunter[i] - tmp[i]) * k; } return tmp;
    }
    case 'crew': case 'stunt': return crewPose(f, t, time);
    case 'sign': track(AUFTRITT[loc.auf] || SIGN[loc.art] || SIGN.strasse, t); return tmp;
    case 'cineA': return track(scenePose(loc).a, t);
    case 'cineD': return track(scenePose(loc).d, t);
    case 'walk': if (loc.crew) { tmp.set(REST); const w = Math.sin(walk * 5.2); tmp[J.sl + 2] += w * 24; tmp[J.sr + 2] -= w * 24; tmp[J.el + 2] += 14 + w * 8; tmp[J.er + 2] += 14 - w * 8; tmp[J.ch + 1] += w * 5; return tmp; } { // Die Schritte selbst macht motion.js, hier nur Rumpf und Arme
      tmp.set(P.guard); const ph = walk * 6.2; tmp[J.kl + 2] -= 8; tmp[J.kr + 2] -= 8; tmp[J.hl + 2] += 4; tmp[J.hr + 2] += 4;
      tmp[J.sl + 2] += s(ph) * 4; tmp[J.sr + 2] -= s(ph) * 4; tmp[J.sp + 1] += s(ph) * 6; tmp[J.ch + 1] -= s(ph) * 3; tmp[J.pel] += s(ph) * 2.5; tmp[J.el + 2] += s(ph * 2) * 3; tmp[J.er + 2] -= s(ph * 2) * 3; return tmp;
    }
    case 'roller': { // auf dem E-Scooter: ein Fuß vorn, einer hinten, beide Hände am Lenker
      tmp.set(REST); const w = s(time * 9) * Math.min(1, loc.f), k = loc.l * 7; tmp[J.pel] = k; tmp[J.pel + 2] = -6; tmp[J.sp + 2] = -5 + w * .6; tmp[J.hd + 2] = 8; tmp[J.hl + 2] = 24; tmp[J.kl + 2] = -30; tmp[J.al + 2] = 12; tmp[J.hr + 2] = -12; tmp[J.kr + 2] = -3; tmp[J.ar + 2] = 20;
      tmp[J.sl] = 8; tmp[J.sr] = -8; tmp[J.sl + 2] = 24 + w; tmp[J.sr + 2] = 24 - w; tmp[J.el + 2] = 50; tmp[J.er + 2] = 50; return tmp;
    }
    case 'run': {
      tmp.set(P.run1); const u = walk * .60, L = cyc(RUN_LEG, u), R = cyc(RUN_LEG, u + .5), v = loc.v || 0, V = 1 + v * .2, q = Math.PI * 2 * u; // u = Umlauf, das linke Bein setzt bei 0 auf
      tmp[J.hl + 2] = L[0] * V + v * 5; tmp[J.kl + 2] = L[1]; tmp[J.al + 2] = L[2]; tmp[J.hr + 2] = R[0] * V + v * 5; tmp[J.kr + 2] = R[1]; tmp[J.ar + 2] = R[2]; tmp[J.pel] = Math.cos(q * 1) * -3;
      const w = Math.cos(q - .5); tmp[J.pel + 1] = -6 + w * 9; tmp[J.sp + 1] = -w * 8; tmp[J.ch + 1] = -w * 15; tmp[J.hd + 1] = -8 + w * 13; tmp[J.pel + 2] = -9 - v * 7 + Math.cos(q * 2) * 2; tmp[J.sp + 2] = -9; tmp[J.ch + 2] = -6 - Math.cos(q * 2) * 2; tmp[J.hd + 2] = 20 + v * 7;
      const arm = f.weapon === 'box' || f.weapon === 'faust' ? 1 : .38; tmp[J.sl + 2] = 6 - w * 50 * V; tmp[J.sr + 2] = 6 + w * 50 * arm * V; tmp[J.sl] = 12; tmp[J.sr] = -12; tmp[J.el + 2] = 88 - w * 24; tmp[J.er + 2] = 88 + w * 24 * arm; return tmp;
    }
    case 'jump': tmp.set(P.air); if (f.jumps === 2) { const u = Math.min(1, t / 24); tmp[J.pel + 2] -= 360 * u * u * (3 - 2 * u); if (u < 1) { tmp[J.hr + 2] = 84; tmp[J.kr + 2] = -112; tmp[J.hl + 2] = 92; tmp[J.kl + 2] = -116; } } return tmp;
    case 'broken': { const w = s(t * .16); lerp(tmp, P.hitHigh, P.float, .45); tmp[J.sp] += w * 14; tmp[J.sp + 2] += Math.cos(t * .16) * 9; tmp[J.hd] += w * 20; tmp[J.sl + 2] = 14; tmp[J.sr + 2] = 6; return tmp; }
    case 'block': tmp.set(P.block); return tmp;
    case 'flip': { // Ausweichen: Salto nach hinten oder Sprung zur Seite
      if (f.stun) { track(HOPS, t, 0); const w = Math.sin(Math.PI * clamp(t / 20, 0, 1)); tmp[J.pel] += loc.l * 16 * w; tmp[J.hl] -= loc.l * 18 * w; tmp[J.hr] -= loc.l * 18 * w; tmp[J.sp] += loc.l * 10 * w; return tmp; }
      track(SALTO, t, 0); const u = clamp((t - 2) / 16, 0, 1); tmp[J.pel + 2] += 360 * u * u * (3 - 2 * u); return tmp;
    }
    case 'bstun': tmp.set(f.wisch ? t < 10 ? P.wisch : P.block : P.bstun); return tmp;
    case 'dash': tmp.set(loc.f < -.4 ? P.dashB : P.dashF); if (Math.abs(loc.l) > .5) { tmp[J.hl] -= loc.l * 22; tmp[J.hr] -= loc.l * 22; tmp[J.sp] += loc.l * 14; } return tmp;
    case 'fly': tmp.set(FLYING); tmp[J.pel + 2] -= loc.f * 24; tmp[J.sp + 2] -= loc.f * 8; tmp[J.hd + 2] += loc.f * 24; tmp[J.pel] += loc.l * 16; tmp[J.hl + 2] += s(time * 3) * 5 - loc.f * 20; tmp[J.hr + 2] -= s(time * 3) * 5 + loc.f * 16; tmp[J.sl] += s(time * 2.4) * 5; tmp[J.sr] -= s(time * 2.4) * 5; return tmp;
    case 'shoot': {
      const k = SHOTS[f.shot], air = f.flying || f.y > 0; let a;
      if (f.shot === 'blast') a = track(sideOf(f)[air ? 'blastAir' : 'blast'], t, 0); else if (f.shot === 'arrow') a = track([[0, PG], [8, DRAW[0], 'out'], [k.at, DRAW[0]], [k.at + 2, WP.bogen.hook[1], 'out'], [k.end, PG]], t); else { const [w, h] = KIS[f.weapon]; a = track([[0, w], [2, w], [k.at, h, 'out'], [k.next, h], [k.end, PG]], t); }
      if (air) for (const n of ['hl', 'kl', 'al', 'hr', 'kr', 'ar']) for (let i = 0; i < 3; i++) a[J[n] + i] = FLYING[J[n] + i]; return a;
    }
    case 'throwA': return track(GRAB.a, t);
    case 'held': return track(GRAB.d, t);
    case 'duel': { tmp.set(BEAM); const w = s(time * 60) * 1.6; tmp[J.sl + 2] += w; tmp[J.sr + 2] -= w; tmp[J.ch + 2] += w; return tmp; }
    case 'win': { const k = WIN[loc.pose] || WIN.jubel, len = k[k.length - 1][0]; track(k, t < len ? t : 12 + (t - 12) % (len - 12)); tmp[J.wp + 2] = f.weapon === 'bogen' ? 50 : -60; return tmp; }
    case 'hero': tmp.set(P.hero); tmp[J.wp + 2] = { schwert: -96, hammer: -98, stab: 50, bogen: 50 }[f.weapon] ?? 0; tmp[J.ch + 2] += s(time * 2.4) * 1.6; tmp[J.sl + 2] += s(time * 2.4) * 2; tmp[J.sr + 2] += s(time * 2.4) * 2; return tmp;
    case 'hit': { // Art und Drehung kommen vom Schlag (impact.js), sonst entscheidet die Trefferhöhe
      const n = Math.max(8, f.stun), H = loc.hit, h = REACT[H?.kind] || (f.hitLevel === 'high' ? P.hitHigh : P.hitLow), e = flinch(t, n) * (H?.force ?? 1), q = (H?.turn || 0) * e; lerp(tmp, P.guard, h, e);
      tmp[J.hd + 1] += q * 52; tmp[J.hd] += q * 16; tmp[J.ch + 1] += q * 30; tmp[J.sp + 1] += q * 18; tmp[J.sp] += q * 8; tmp[J.pel + 1] += q * 10; tmp[J.sl + 2] += Math.max(0, q) * 30; tmp[J.sr + 2] += Math.max(0, -q) * 30; return tmp;
    }
    case 'airhit': return track([[0, P.hitHigh], [7, P.fly, 'out'], [34, P.lying]], t);
    case 'down': case 'ko': tmp.set(P.lying); return tmp;
    case 'getup': return track([[0, P.lying], [5, mix(P.lying, P.getup1, .2)], [15, P.getup1], [21, mix(P.getup1, P.guard, .5)], [28, P.guard]], t);
    default: {
      tmp.set(P.guard);
      // Federnder Stand: Gewicht wandert zwischen den Beinen, Schultern und Fäuste arbeiten mit, dazu die Atmung
      const b = s(time * 5.4), k = s(time * 2.7), br = s(time * 1.9), dip = (1 - Math.cos(time * 5.4 * 2)) * .5;
      tmp[J.hl + 2] += 3 + dip * 4 + k * 2; tmp[J.kl + 2] -= 5 + dip * 9 + k * 3; tmp[J.hr + 2] += 2 + dip * 4 - k * 2; tmp[J.kr + 2] -= 5 + dip * 9 - k * 3; tmp[J.al + 2] += 2 + dip * 5; tmp[J.ar + 2] += 3 + dip * 5;
      tmp[J.pel] += k * 2.2; tmp[J.sp] -= k * 1.8; tmp[J.pel + 1] += k * 3; tmp[J.sp + 1] -= k * 2; tmp[J.ch + 1] += b * 1.5; tmp[J.ch + 2] += br * 2.2; tmp[J.hd + 2] -= br * 1.4;
      tmp[J.sl + 2] += b * 3.5 + br * 2; tmp[J.sr + 2] += k * 4 - br * 2; tmp[J.sl] += br * 2; tmp[J.sr] -= br * 2; tmp[J.el + 2] -= b * 4; tmp[J.er + 2] += k * 5;
      return tmp;
    }
  }
}
// Ausgeholt wird langsam (tell), zugeschlagen im vollen Tempo
export const poseTime = (f, t) => { if (f.state !== 'attack' || !f.tell) return t; const w = MOVES[f.move].start * .62; return t < w ? Math.max(0, (t + f.tell) / (w + f.tell) * w) : t; };
// Wie hoch springt er beim Ausweichen (nur im Bild, für die Kampflogik bleibt er am Boden)?
export const flipLift = (f, t) => Math.sin(Math.PI * clamp((t - 2) / (f.stun ? 15 : 17), 0, 1)) * (f.kein ? 0 : f.stun ? .36 : .62);
// Dasselbe für die Druckwelle (Anlauf in der Luft) und den Rückwärtssalto vor dem Fernangriff
export const sideLift = (f, t) => f.y > 0 ? 0 : f.state === 'attack' && f.move === 'quake' ? Math.sin(Math.PI * clamp((t - 4) / (MOVES.quake.start - 4), 0, 1)) * .55 : f.state === 'shoot' && f.shot === 'blast' ? Math.sin(Math.PI * clamp((t - 2) / 13, 0, 1)) * .55 : 0;
// Wie schnell wird in einen neuen Zustand übergeblendet (in Schritten)?
export const blendTime = state => ({ cineA: 4, cineD: 3, attack: 4, hit: 3, airhit: 3, bstun: 3, shoot: 4, fly: 12, jump: 8, down: 7, ko: 7, getup: 6, dash: 6, flip: 4, run: 9, broken: 6, stunt: 5, crew: 10 }[state] ?? 12);

// Konter-Moment (sim/konter.js): Die Kampflogik kennt nur Platz und Takt, hier wird daraus eine gewöhnliche Haltung. So kommen Fauststopp, Waffenspur, Mimik und Trefferreaktion von allein mit.
// Im Angebot (wait) laufen Ausweichen, Fehlschlag oder Taumeln in Zeitlupe weiter, danach ein Schlag je Tipper.
const SLOW = .27;
// Schlusshieb je Waffe (SCHLUSS in konter.js): sprung = wie hoch er dabei springt, dreh = Grad um die Hochachse, salto = Grad nach hinten. v = vor dem Treffer, sonst danach. Nur Optik
const SCHLUSSBILD = { faust: { sprung: .75, dreh: 360 }, box: { dreh: -360, v: true }, schwert: { sprung: .3, dreh: 360, v: true }, hammer: { sprung: 1, v: true }, stab: { sprung: .25, dreh: 720, v: true }, bogen: { sprung: .7, salto: 360, v: true } };
const schlussbild = (w, t, at) => { const B = SCHLUSSBILD[w] || SCHLUSSBILD.faust, u = B.v ? clamp(t / (at - 1), 0, 1) : clamp((t - at + 1) / 15, 0, 1), e = u * u * (3 - 2 * u); return { spin: e < 1 ? (B.dreh || 0) * e : 0, salto: e < 1 ? (B.salto || 0) * clamp(e * 1.35, 0, 1) : 0, sprung: (B.sprung || 0) * Math.sin(Math.PI * u) }; };
export function konterPose(q, f, sub, before) {
  const t = q.t + sub, K = KONTER, mine = f.state === 'kontA', as = (state, sf, more) => ({ ...f, state, sf, tell: 0, ...more });
  if (q.riese && mine && q.p !== 'wait') { // am Riesen hoch: tilt kippt die Figur, sodass die Füße an seinem Körper laufen
    const R = KLETTER; if (q.p === 'lauf') { const u = clamp((t - R.an + 3) / 7, 0, 1); return as('run', t, { vx: f.fx * .15, vz: f.fz * .15, tilt: 78 * u }); }
    if (q.p === 'end' && t >= R.wind + 12) { const u = clamp((t - R.wind - 12) / (R.end - R.wind - 14), 0, 1); return as('flip', 4 + u * 14, { stun: 0, kein: true }); }
    if (q.p === 'warte') return as('sign', t, { state: 'idle', tilt: 22 });
    const at = q.p === 'end' ? R.wind : K.blow, move = kletterMove(f.weapon, q.p === 'end' ? 0 : q.n), m = MOVES[move]; return as('attack', t < at ? m.start + 1 - (at - t) / at * m.start * (q.p === 'end' ? .95 : .62) : m.start + 1 + (t - at) * .5, { move, connected: t >= at, lag: 0, tilt: q.p === 'end' ? 22 * (1 - Math.min(1, t / 10)) : 22 });
  }
  if (!mine) { // der Gekonterte
    const last = q.p === 'hit' && q.t >= K.blow ? t - K.blow : q.p === 'end' ? 4 + t : q.p === 'hit' && q.n > 1 ? 3 + t : -1; if (last >= 0) return as('hit', last, { stun: q.p === 'end' ? 40 : 24 });
    const u = q.p === 'wait' ? t * SLOW : 12 + (q.p === 'hit' ? K.slip + t : t) * .6; return q.mv ? as('attack', q.sf + u, { move: q.mv, connected: false, lag: 40 }) : as('hit', 2 + u, { stun: 40 });
  }
  if (q.p === 'wait') return q.kind === 'evade' ? as('flip', Math.min(FLIP.free + 2, q.as + t * SLOW)) : as('block', t);
  if (q.p === 'slip') return as('dash', t, { vx: f.x - before.x, vz: f.z - before.z });
  const at = q.p === 'end' ? K.wind : K.blow, move = kontMove(f.weapon, q.p === 'end' ? 0 : q.n), m = MOVES[move], run = q.p === 'end' ? .95 : .62;
  return as('attack', t < at ? m.start + 1 - (at - t) / at * m.start * run : m.start + 1 + (t - at) * (q.p === 'end' ? .8 : .5), { move, connected: t >= at, lag: 0, ...(q.p === 'end' ? schlussbild(f.weapon, t, at) : null) });
}
