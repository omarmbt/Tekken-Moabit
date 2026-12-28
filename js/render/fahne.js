// Malt eine Kiez-Fahne (Daten in data/fahne.js) auf eine Leinwand: für die Vorschau im Menü und für die Masten an den Toren.
import { FARBEN } from '../data/fahne.js';
const zug = (c, L) => { c.beginPath(); L.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.closePath(); };
const MALEN = [() => {},
  (c, w, h) => c.fillRect(0, h / 3, w, h / 3),
  (c, w, h) => c.fillRect(0, 0, w * .36, h),
  (c, w, h) => { zug(c, [[0, h], [0, h * .45], [w * .62, 0], [w, 0], [w, h * .12], [w * .3, h]]); c.fill(); },
  (c, w, h) => { for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) c.fillRect(i * w / 6, j * h / 4, w / 6 + 1, h / 4 + 1); },
  (c, w, h) => { const r = h * .13; c.fillRect(0, 0, w, r); c.fillRect(0, h - r, w, r); c.fillRect(0, 0, r, h); c.fillRect(w - r, 0, r, h); },
  (c, w, h) => { zug(c, [[0, 0], ...Array.from({ length: 9 }, (_, i) => [w * (i % 2 ? .5 : .3), i * h / 8]), [0, h]]); c.fill(); }];
// Zeichen in einem Feld von -1 bis 1
const BILD = [null,
  c => zug(c, Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? .42 : 1; return [Math.cos(a) * r, Math.sin(a) * r]; })),
  c => zug(c, [[.25, -1], [-.6, .12], [-.08, .12], [-.3, 1], [.62, -.25], [.1, -.25]]),
  c => zug(c, [[-.95, .7], [-1, -.55], [-.45, .05], [0, -.85], [.45, .05], [1, -.55], [.95, .7]]),
  c => { c.beginPath(); c.moveTo(0, -1); c.bezierCurveTo(.15, -.45, .75, -.2, .68, .4); c.bezierCurveTo(.62, .85, .3, 1, 0, 1); c.bezierCurveTo(-.3, 1, -.66, .85, -.68, .35); c.bezierCurveTo(-.7, 0, -.45, -.1, -.38, -.45); c.bezierCurveTo(-.2, -.3, -.15, -.15, -.12, 0); c.bezierCurveTo(.05, -.3, .08, -.6, 0, -1); },
  c => { c.beginPath(); c.moveTo(-1, .75); c.bezierCurveTo(-.9, -.6, .1, -1.1, .75, -.35); c.bezierCurveTo(.3, -.5, .05, -.1, .3, .2); c.bezierCurveTo(.5, .45, .8, .4, 1, .3); c.lineTo(1, .75); c.closePath(); },
  c => zug(c, [[-1, .8], [-.3, -.75], [.02, -.1], [.3, -.45], [1, .8]]),
  c => { c.beginPath(); c.ellipse(0, .4, .55, .45, 0, 0, 7); for (const [x, y, r] of [[-.75, -.12, .2], [-.3, -.6, .24], [.3, -.6, .24], [.75, -.12, .2]]) { c.moveTo(x + r, y); c.ellipse(x, y, r, r * 1.25, 0, 0, 7); } },
  c => zug(c, [[0, -1], [.75, 0], [0, 1], [-.75, 0]]),
  c => { c.beginPath(); c.arc(0, 0, .9, 0, 7); c.moveTo(.5, 0); c.arc(0, 0, .5, 0, -7, true); },
  c => { c.beginPath(); c.arc(0, -.35, .3, 0, 7); c.rect(-.09, -1.05, .18, .5); c.moveTo(-.12, -.1); c.lineTo(.12, -.1); c.lineTo(.22, .95); c.lineTo(-.22, .95); c.closePath(); }];
export function malFahne(c, w, h, f) {
  const A = FARBEN[f.a][1], B = FARBEN[f.b][1]; c.save(); c.beginPath(); c.rect(0, 0, w, h); c.clip(); c.fillStyle = A; c.fillRect(0, 0, w, h); c.fillStyle = B; MALEN[f.m](c, w, h);
  if (BILD[f.z]) { c.translate(w / 2, h / 2); c.scale(h * .3, h * .3); BILD[f.z](c); c.lineJoin = 'round'; c.lineWidth = .32; c.strokeStyle = '#17121f'; c.stroke(); c.fillStyle = f.m || f.a === f.b ? '#fff3dc' : B; c.fill('evenodd'); } c.restore();
}
