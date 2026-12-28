// Einstellungen auf diesem Gerät. "Ton" selbst liegt in audio.js.
export const OPT = {
  show: ['Einlauf vor dem Kampf', true, '🎬'], music: ['Musik', true, '🎵'], voice: ['Kampfrufe', true, '📣'], tips: ['Tipps', true, '💡'], crew: ['Ansager und Schiedsrichter', true, '🎤'], vib: ['Vibration', true, '📳'], shake: ['Kamerawackeln', true, '🎥'], blood: ['Blut', true, '🩸'], eco: ['Grafik sparsam', false, '🔋'], gun: ['Notfallknopf', true, '🤫'], // gun sieht nur der Besitzer, siehe ui/notfall.js
};
export const SIZES = [['.88', 'Klein'], ['1', 'Normal'], ['1.12', 'Groß']];
export const opt = Object.fromEntries(Object.entries(OPT).map(([k, [, d]]) => [k, d])); opt.size = '1';
try { const o = JSON.parse(localStorage.getItem('einstellungen')) || {}; for (const k in OPT) if (typeof o[k] === 'boolean') opt[k] = o[k]; if (SIZES.some(([v]) => v === o.size)) opt.size = o.size; } catch { /* privat */ }
export function setOpt(k, v) { opt[k] = v; try { localStorage.setItem('einstellungen', JSON.stringify(opt)); } catch { /* privat */ } }
export const buzz = ms => { if (opt.vib && navigator.vibrate) navigator.vibrate(ms); };
