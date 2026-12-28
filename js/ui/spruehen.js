// Das Logo sprüht sich beim Öffnen einmal selbst an die Wand (rund eine Sekunde, nur Optik). Bis dahin liegt es als blasse Skizze da (Klasse skizze an #m-start).
// Tippen öffnet sofort das Menü, dann endet es von selbst. Nicht im Akku-Modus, im ruhigen Modus oder wenn das Gerät weniger Bewegung wünscht.
import { opt } from './settings.js';
const LEN = 1050, HOCH = 602, RAND = 110, K = .62, DAUER = 1.05, WEG = .84; // Bildgröße, Platz für die Dose, Auflösung der Leinwand, Sekunden, Anteil fürs Sprühen
const NEBEL = ['#ffd21f', '#ff2f7d', '#00c4f5', '#1673ff'];
// Weg der Düse: obere Zeile nach rechts, untere zurück nach links, dabei auf und ab
export const duese = t => { const u = t < .5 ? t * 2 : 2 - t * 2, z = t < .5 ? 0 : 1; return [60 + u * (LEN - 120), 155 + z * 290 + Math.sin(t * 58) * 85]; };
const leinwand = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w * K); c.height = Math.round(h * K); const q = c.getContext('2d'); q.scale(K, K); return q; };
const tupfer = (r, col) => { const q = leinwand(r * 2, r * 2), g = q.createRadialGradient(r, r, 0, r, r, r); g.addColorStop(0, col); g.addColorStop(.62, col); g.addColorStop(1, col + '00'); q.fillStyle = g; q.fillRect(0, 0, r * 2, r * 2); return q.canvas; };
function dose(q, x, y, wackel) { // Sprühdose rechts unter der Düse
  q.save(); q.translate(x, y); q.rotate(.32 + wackel); q.lineWidth = 7; q.lineJoin = 'round'; q.strokeStyle = '#0b0713';
  const teil = (a, b, w, h, col) => { q.fillStyle = col; q.beginPath(); q.roundRect(a, b, w, h, 7); q.stroke(); q.fill(); };
  teil(-9, -8, 24, 20, '#fff'); teil(-22, 12, 50, 18, '#c9c4d8'); teil(-32, 28, 70, 118, '#ff2f7d'); q.fillStyle = '#ffd21f'; q.fillRect(-32, 66, 70, 34); q.fillStyle = 'rgba(255,255,255,.55)'; q.fillRect(-23, 36, 9, 100); q.restore();
}
export async function spruehen(wo) {
  const bild = wo.querySelector('img'), fertig = () => wo.classList.remove('skizze');
  if (opt.eco || opt.calm || wo.hidden || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return fertig();
  try { await bild.decode(); } catch { return fertig(); }
  const W = LEN + RAND * 2, H = HOCH + RAND * 2, q = leinwand(W, H), maske = leinwand(LEN, HOCH), farbe = leinwand(LEN, HOCH), fleck = tupfer(118, '#000000'), nebel = NEBEL.map(c => tupfer(80, c)), c = q.canvas;
  c.className = 'spray'; c.setAttribute('aria-hidden', 'true'); bild.after(c);
  let t = 0, vor = 0, letzte = performance.now(); const anfang = letzte;
  await new Promise(ende => { const bildchen = jetzt => {
    // Ruckelt das Laden dazwischen, läuft es langsamer weiter statt zu springen, aber nie länger als drei Sekunden
    t += Math.min(.05, (jetzt - letzte) / 1000) / DAUER; letzte = jetzt; if (t >= 1 || wo.hidden || jetzt - anfang > 3000) return ende();
    const s = Math.min(1, t / WEG), p = duese(s);
    for (; vor <= s; vor += .012) { const [x, y] = duese(vor); maske.drawImage(fleck, x - 118, y - 118, 236, 236); }
    farbe.globalCompositeOperation = 'copy'; farbe.drawImage(maske.canvas, 0, 0, LEN, HOCH); farbe.globalCompositeOperation = 'source-in'; farbe.drawImage(bild, 0, 0, LEN, HOCH);
    q.clearRect(0, 0, W, H); q.save(); q.translate(RAND, RAND); q.drawImage(farbe.canvas, 0, 0, LEN, HOCH);
    if (t < WEG) { q.globalAlpha = .5; q.drawImage(nebel[(s < .5 ? 0 : 2) + (s % .5 > .25 ? 1 : 0)], p[0] - 80, p[1] - 80, 160, 160); q.globalAlpha = 1; dose(q, p[0] + 34, p[1] + 14, Math.sin(t * 70) * .06); }
    else { q.globalAlpha = (t - WEG) / (1 - WEG); q.drawImage(bild, 0, 0, LEN, HOCH); } // Rest auffüllen, die Dose ist weg
    q.restore(); requestAnimationFrame(bildchen); }; requestAnimationFrame(bildchen); });
  fertig(); c.remove();
}
