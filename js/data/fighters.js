// Riko und Amal sind feste Kämpfer, dazu kommen drei eigene Plätze (profile.js). Bobo und Nala sind Vorlagen im Editor.
// Aussehen siehe looks.js. Nur Spitznamen, keine vollen Namen (öffentliches Repo).
import { cleanLook, DEFAULT_LOOK } from './looks.js';
export const HP = 1000;
export const TEMPLATES = {
  riko: { name: 'RIKO', look: cleanLook({ sex: 'm', tall: .5, muscle: .5, broad: .4, fat: .1, skin: '#c98d63', hair: '#15100f', eye: '#3a2212', smile: 0, style: 'fade', beard: 'kurz', outfit: 'klinge', main: '#b0242c', second: '#1f1c26', weapon: 'schwert' }) },
  bobo: { name: 'BOBO', look: cleanLook({ sex: 'm', tall: 1, muscle: 1, broad: 1, fat: .45, face: .85, skin: '#a8704b', hair: '#15100f', eye: '#7a8794', smile: 0, style: 'glatze', beard: 'voll', outfit: 'berserker', main: '#2f8f4e', second: '#5a3a26', weapon: 'hammer' }) },
  amal: { name: 'AMAL', look: cleanLook({ sex: 'f', tall: .45, muscle: .45, broad: .4, fat: .15, skin: '#cf9a72', hair: '#3a2418', eye: '#6b4423', smile: 0, style: 'glatze', hat: 'hijab', outfit: 'wache', main: '#e07a1f', second: '#26335c', weapon: 'stab' }) },
  nala: { name: 'NALA', look: cleanLook({ sex: 'f', tall: .55, muscle: .55, broad: .45, fat: .1, skin: '#8a5636', hair: '#15100f', eye: '#3a2212', smile: 0, style: 'zopf', outfit: 'jagd', main: '#12857a', second: '#5a3a26', weapon: 'bogen' }) },
};
export const FIXED = ['riko', 'amal'], SLOTS = ['p1', 'p2', 'p3'];
// Alle spielbaren Kämpfer. Die eigenen Plätze trägt profile.js ein, leere Plätze sind null.
export const FIGHTERS = { riko: TEMPLATES.riko, amal: TEMPLATES.amal, p1: null, p2: null, p3: null };
