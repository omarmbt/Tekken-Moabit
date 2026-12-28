// Wappen für Brust und Rücken: alle Zeichen und Buchstaben auf einem gemeinsamen Bild, gemalt im Browser. Eigene, einfache Zeichen, keine Marken.
import * as THREE from 'three';
import { OPTIONS } from '../data/looks.js';
const LIST = OPTIONS.wappen.map(([k]) => k), N = 8, CELL = 128, TAU = Math.PI * 2;
const stern = (n, a, b, x = 50, y = 50) => { let d = ''; for (let i = 0; i < n * 2; i++) { const r = i % 2 ? b : a, w = i / n * Math.PI - Math.PI / 2; d += `${i ? 'L' : 'M'}${(x + Math.cos(w) * r).toFixed(1)} ${(y + Math.sin(w) * r).toFixed(1)}`; } return d + 'Z'; };
const kreis = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;
// Pfade in einem Feld von 100 mal 100, Löcher über evenodd
const ZEICHEN = {
  stern: stern(5, 44, 18, 50, 53), blitz: 'M60 5L20 56H46L36 95L80 40H53Z', krone: 'M10 80V32L32 52L50 20L68 52L90 32V80ZM18 86H82V93H18Z',
  flamme: 'M52 4C58 24 82 36 82 64C82 84 68 96 50 96C32 96 18 84 18 64C18 50 26 42 32 32C36 42 40 46 44 46C52 38 54 22 52 4ZM51 54C46 64 38 68 38 78C38 86 43 90 50 90C57 90 63 86 63 78C63 68 55 64 51 54Z',
  mond: 'M66 10A42 42 0 1 0 66 90A33 33 0 1 1 66 10Z' + stern(4, 15, 5, 74, 50), schild: 'M50 6L88 18V48C88 72 70 88 50 95C30 88 12 72 12 48V18ZM50 17L22 26V48C22 66 34 78 50 84Z',
  faust: 'M18 30a7 7 0 0 1 14 0V46H18ZM35 24a7 7 0 0 1 14 0V46H35ZM52 24a7 7 0 0 1 14 0V46H52ZM69 30a7 7 0 0 1 14 0V46H69ZM18 50H52a8 8 0 0 1 0 16H34V71H56C66 71 68 58 62 50H83V62C83 74 74 78 73 94H33C32 82 18 76 18 62Z', berg: 'M4 84L36 26L54 56L64 42L96 84ZM36 40L27 57L34 53L40 60L46 57Z',
  welle: 'M6 70C24 70 26 24 56 24C76 24 86 38 86 52C86 62 78 68 70 66C76 60 74 46 60 46C44 46 44 70 94 72V88H6Z', auge: 'M4 50C20 24 36 16 50 16C64 16 80 24 96 50C80 76 64 84 50 84C36 84 20 76 4 50Z' + kreis(50, 50, 22) + kreis(50, 50, 10),
  klingen: 'M12 8L22 10L78 72L88 66L92 74L82 80L92 92L86 96L74 86L68 94L60 88L68 80L14 20ZM88 8L78 10L55 36L62 44L86 20ZM38 54L22 72L12 66L8 74L18 80L8 92L14 96L26 86L32 94L40 88L32 80L46 63Z', rad: stern(12, 46, 30) + kreis(50, 50, 22) + kreis(50, 50, 13),
  tatze: 'M50 48C66 48 78 64 78 76C78 88 66 92 50 86C34 92 22 88 22 76C22 64 34 48 50 48Z' + kreis(18, 46, 10) + kreis(38, 26, 11) + kreis(62, 26, 11) + kreis(82, 46, 10),
};
export function malen(c, id, x, y, size) { // c = Zeichenfläche, Farbe vorher setzen
  c.save(); c.translate(x, y); c.scale(size / 100, size / 100); if (ZEICHEN[id]) c.fill(new Path2D(ZEICHEN[id]), 'evenodd'); else if (/^[A-Z]$/.test(id)) { c.font = 'italic 900 104px "Barlow Condensed", sans-serif'; c.textAlign = 'center'; c.fillText(id, 48, 87); } c.restore();
}
export const wappenNr = id => /^[A-Z]$/.test(id || '') ? id.charCodeAt(0) - 65 + 32 : Math.max(0, LIST.indexOf(id));
export const LEER = new THREE.DataTexture(new Uint8Array(1), 1, 1, THREE.RedFormat); LEER.needsUpdate = true;
let bild = null;
export function wappenBild() { // erst malen, wenn wirklich jemand ein Wappen trägt
  if (bild) return bild; const S = N * CELL, cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d', { willReadFrequently: true }), all = [...LIST, ...Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i))]; c.fillStyle = '#fff';
  for (const id of all) { const n = wappenNr(id); if (n) malen(c, id, n % N * CELL + 10, Math.floor(n / N) * CELL + 10, CELL - 20); }
  const d = c.getImageData(0, 0, S, S).data, a = new Uint8Array(S * S); for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3];
  bild = new THREE.DataTexture(a, S, S, THREE.RedFormat); bild.minFilter = THREE.LinearMipmapLinearFilter; bild.magFilter = THREE.LinearFilter; bild.generateMipmaps = true; bild.needsUpdate = true; return bild;
}
