// Kämpfer als reine Daten. Neue Figur = neuer Eintrag. Nur Spitznamen, keine vollen Namen (öffentliches Repo).
const BASE = { hp: 1000, walkF: .042, walkB: .032, jumpX: .05 };

export const FIGHTERS = {
  riko: {
    ...BASE, name: 'RIKO',
    look: { skin: '#d99a6c', hair: '#1c1512', beard: '#2a1d17', top: '#d92b34', topDark: '#8f1a2c', stripe: '#fff3dc',
      pants: '#23202f', shoe: '#fff3dc', sole: '#d92b34', glove: '#fff3dc', chain: '#ffc928', head: 'fade' },
  },
  kalle: {
    ...BASE, name: 'KALLE',
    look: { skin: '#f0bd95', hair: '#7a4a22', beard: null, top: '#2f7fd6', topDark: '#1d4c93', stripe: '#ffd21f',
      pants: '#5b6472', shoe: '#20232e', sole: '#fff3dc', glove: '#20232e', chain: null, head: 'cap', cap: '#ffd21f' },
  },
};
