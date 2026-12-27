// Kämpfer als reine Daten. Neue Figur = neuer Eintrag. Nur Spitznamen, keine vollen Namen (öffentliches Repo).
// build: m (sportlich), big (kräftig), f (sportlich) | hair: fade, cap, bald, pony, braid, scarf | outfit: track, tee, hoodie
const BASE = { hp: 1000 };

export const FIGHTERS = {
  riko:  { ...BASE, name: 'RIKO',  build: 'm',   look: { skin: '#d99a6c', hair: '#1c1512', beard: '#2a1d17', style: 'fade', outfit: 'track', top: '#d92b34', topDark: '#8f1a2c', stripe: '#fff3dc', pants: '#23202f', shoe: '#fff3dc', sole: '#d92b34', chain: '#ffc928' } },
  nala:  { ...BASE, name: 'NALA',  build: 'f',   look: { skin: '#8a5636', hair: '#17110f', style: 'braid', outfit: 'track', top: '#12a08e', topDark: '#0b5f5c', stripe: '#ffd21f', pants: '#1f2438', shoe: '#ffd21f', sole: '#fff3dc' } },
  bobo:  { ...BASE, name: 'BOBO',  build: 'big', look: { skin: '#b97a52', hair: '#1c1512', beard: '#1c1512', style: 'bald', outfit: 'tee', top: '#2f8f4e', topDark: '#1c5a34', stripe: '#fff3dc', pants: '#3a3340', shoe: '#20232e', sole: '#fff3dc' } },
  mila:  { ...BASE, name: 'MILA',  build: 'f',   look: { skin: '#f0bd95', hair: '#d9a441', style: 'pony', outfit: 'tee', top: '#7b46d6', topDark: '#4a2590', stripe: '#fff3dc', pants: '#20232e', shoe: '#fff3dc', sole: '#7b46d6' } },
  kalle: { ...BASE, name: 'KALLE', build: 'm',   look: { skin: '#f0bd95', hair: '#7a4a22', style: 'cap', cap: '#ffd21f', outfit: 'hoodie', top: '#2f7fd6', topDark: '#1d4c93', stripe: '#ffd21f', pants: '#5b6472', shoe: '#20232e', sole: '#fff3dc' } },
  amal:  { ...BASE, name: 'AMAL',  build: 'f',   look: { skin: '#dba27a', hair: '#2a1d17', style: 'scarf', scarf: '#2b3350', outfit: 'hoodie', top: '#e8743b', topDark: '#a3431f', stripe: '#fff3dc', pants: '#2b3350', shoe: '#fff3dc', sole: '#e8743b' } },
};
