// Einstellungen auf diesem Gerät. "Ton" selbst liegt in audio.js. Letzter Wert = Gruppe auf dem Bildschirm (#opts-<gruppe>).
export const OPT = {
  eco: ['Akku-Modus', false, '🔋', 'akku'], calm: ['Ruhiger Modus', false, '🌙', 'akku'], auto: ['Automatische Grafik', true, '✨', 'akku'],
  einfach: ['Einfache Steuerung', true, '👌', 'tasten'], // höchstens vier große Knöpfe, aus = Profi mit allen Knöpfen. Gleicher Schaden in beiden
  music: ['Musik', true, '🎵', 'ton'], voice: ['Kampfrufe', true, '📣', 'ton'], vib: ['Vibration', true, '📳', 'ton'],
  show: ['Einlauf vor dem Kampf', true, '🎬', 'bild'], tips: ['Tipps', true, '💡', 'bild'], crew: ['Ansager und Schiedsrichter', true, '🎤', 'bild'], shake: ['Kamerawackeln', true, '🎥', 'bild'], blood: ['Blut', true, '🩸', 'bild'], gun: ['Notfallknopf', true, '🤫', 'bild'], // gun sieht nur der Besitzer, siehe ui/notfall.js
};
export const SIZES = [['.88', 'Klein'], ['1', 'Normal'], ['1.12', 'Groß']];
export const TASTEN = ['stick', 'punch', 'kick', 'block', 'dodge', 'jump', 'special', 'ki', 'ziel', 'wechsel'];
// Eigene Anordnung der Knöpfe: links = für Linkshänder gespiegelt, p = je Knopf [nach rechts, nach unten, Größe], gemessen in Knopfbreiten ab dem gewohnten Platz
export function cleanLay(o) {
  const r = { links: o?.links === true, p: {} }, z = (v, a, b) => Math.max(a, Math.min(b, Math.round(v * 100) / 100));
  for (const k of TASTEN) { const q = o?.p?.[k]; if (Array.isArray(q) && q.length === 3 && q.every(Number.isFinite)) r.p[k] = [z(q[0], -16, 16), z(q[1], -7, 7), z(q[2], .7, 1.5)]; } return r;
}
export const opt = Object.fromEntries(Object.entries(OPT).map(([k, [, d]]) => [k, d])); opt.size = '1'; opt.lay = cleanLay(null);
try { const o = JSON.parse(localStorage.getItem('einstellungen')) || {}; for (const k in OPT) if (typeof o[k] === 'boolean') opt[k] = o[k]; if (SIZES.some(([v]) => v === o.size)) opt.size = o.size; opt.lay = cleanLay(o.lay); } catch { /* privat */ }
export function setOpt(k, v) { opt[k] = v; try { localStorage.setItem('einstellungen', JSON.stringify(opt)); } catch { /* privat */ } }
export const wieFrueher = fights => { try { const o = JSON.parse(localStorage.getItem('einstellungen')); if (typeof o?.einfach !== 'boolean' && (fights >= 4 || o?.few === false)) setOpt('einfach', false); } catch { /* privat */ } }; // Wer schon länger spielt, behält beim Umstieg auf 5.72 alle Knöpfe
export const buzz = ms => { if (opt.vib && navigator.vibrate) navigator.vibrate(opt.calm ? Math.ceil(ms / 2) : ms); };
