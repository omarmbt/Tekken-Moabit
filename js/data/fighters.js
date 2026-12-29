// Riko, Amal und Rito (der Boxer, eigenes Netz statt Baukasten) sind feste Kämpfer, dazu kommt der eigene Hauptkämpfer auf Platz p1 (profile.js). Bobo und Nala sind Vorlagen im Editor.
// Aussehen siehe looks.js. Nur Spitznamen, keine vollen Namen (öffentliches Repo).
import { cleanLook } from './looks.js';
import { growth } from './rito.js';
import { wirksam } from './level.js';
export const HP = 1000;
export const TEMPLATES = {
  riko: { name: 'RIKO', look: cleanLook({ sex: 'm', tall: .5, muscle: .5, broad: .4, fat: .1, skin: '#c98d63', hair: '#15100f', eye: '#3a2212', art: 'karate', auftritt: 'ansage', spruch: 'Mein Schwert, mein Kiez!', smile: 0, style: 'fade', beard: 'kurz', outfit: 'kampfanzug', main: '#b0242c', second: '#1f1c26', weapon: 'schwert' }) },
  bobo: { name: 'BOBO', look: cleanLook({ sex: 'm', tall: 1, muscle: 1, broad: 1, fat: .45, face: .85, skin: '#a8704b', hair: '#15100f', eye: '#7a8794', art: 'judo', auftritt: 'ruf', spruch: 'Wer will umarmt werden?', smile: 0, style: 'glatze', beard: 'voll', outfit: 'berserker', main: '#2f8f4e', second: '#5a3a26', weapon: 'hammer' }) },
  amal: { name: 'AMAL', look: cleanLook({ sex: 'f', tall: .45, muscle: .45, broad: .4, fat: .15, skin: '#cf9a72', hair: '#3a2418', eye: '#6b4423', art: 'taekwondo', spruch: 'Blinzel lieber nicht.', smile: 0, style: 'glatze', hat: 'hijab', outfit: 'jagd', main: '#e07a1f', second: '#26335c', weapon: 'stab' }) },
  nala: { name: 'NALA', look: cleanLook({ sex: 'f', tall: .55, muscle: .55, broad: .45, fat: .1, skin: '#8a5636', hair: '#15100f', eye: '#3a2212', art: 'capoeira', auftritt: 'tanz', spruch: 'Hörst du die Trommeln?', smile: 0, style: 'zopf', outfit: 'jagd', main: '#12857a', second: '#5a3a26', weapon: 'bogen' }) },
};
TEMPLATES.rito = { name: 'RITO', look: cleanLook({ figur: 'boxer', sex: 'm', tall: .5, muscle: .5, skin: '#a8704b', hair: '#15100f', art: 'boxen', auftritt: 'einschlag', spruch: 'Schlag zu, ich werde nur stärker!', smile: 0, beard: 'voll', style: 'locken', main: '#2a62c4', second: '#1f1c26', weapon: 'box', pose: 'muskeln' }) };
TEMPLATES.endboss = { name: 'FÜRST', look: cleanLook({ sex: 'm', tall: 1, muscle: 1, broad: 1, fat: .2, face: .7, skin: '#e5b088', hair: '#e9e2d6', eye: '#c98a1a', art: 'boxen', auftritt: 'lauern', spruch: 'Die Krone bleibt bei mir.', smile: 0, style: 'lang', beard: 'voll', hat: 'krone', outfit: 'berserker', main: '#6b3fc0', second: '#1f1c26', weapon: 'hammer', aura: 'gold', pose: 'muskeln' }) };
// Der Sensei nimmt die Prüfungen ab (baum.js, weisheit.js). Frei erfunden, niemand Echtes ist gemeint.
TEMPLATES.sensei = { name: 'IDRAN', look: cleanLook({ sex: 'm', tall: .42, muscle: .35, broad: .3, fat: .1, face: .4, skin: '#a8704b', hair: '#e9e2d6', eye: '#6b4423', art: 'karate', auftritt: 'verneigen', spruch: 'Zeig mir, was du gelernt hast.', smile: 1, style: 'glatze', beard: 'voll', outfit: 'kampfanzug', main: '#e6dfd2', second: '#0f5c56', weapon: 'faust', aura: 'gold', pose: 'verbeugen' }) };
// Stärken und Schwächen der festen Kämpfer, in Punkten wie bei eigenen Kämpfern. Jeder bleibt bei Kampfkraft 100 (ein Test prüft das).
// Probekämpfe Computer gegen Computer: jeder gegen jeden zwischen 46 und 54 % Siege. Nach Änderungen neu messen.
TEMPLATES.riko.typ = { kraft: -2, leben: 2, tempo: -1, energie: 0 }; TEMPLATES.amal.typ = { kraft: -2, leben: -1, tempo: 6, energie: 2 }; TEMPLATES.rito.typ = { kraft: 4, leben: -2, tempo: -4, energie: 0 };
export const TYPES = { riko: 'zäh, steckt viel ein', amal: 'schnell und wendig', rito: 'schlägt hart zu' };
// Kampfkraft je Punkt, gemessen in Probekämpfen (siehe power.js)
export const RATING = { kraft: 5, leben: 6, tempo: 2, ausdauer: 2, energie: 2 };
// hurt trägt profile.js nur bei Rito ein: eingesteckter Schaden, der ihn stärker macht
// Eigene Punkte zählen ab dem elften je Wert nur noch zum Teil (wirksam). typ dabei = fester Kämpfer eines Freundes, der ist schon fertig gerechnet
export const statsOf = f => f?.stats ? f.typ ? f.stats : wirksam(f.stats) : (f?.hurt ? growth(f.typ, f.hurt, RATING) : f?.typ);
export const FIXED = ['riko', 'amal', 'rito'], HAUPT = 'p1', SLOTS = [HAUPT]; // genau ein eigener Kämpfer
// Alle spielbaren Kämpfer. Den Hauptkämpfer trägt profile.js ein, ohne ihn steht dort null.
export const FIGHTERS = { riko: TEMPLATES.riko, amal: TEMPLATES.amal, rito: TEMPLATES.rito, p1: null, bobo: TEMPLATES.bobo, nala: TEMPLATES.nala, endboss: TEMPLATES.endboss, sensei: TEMPLATES.sensei };
