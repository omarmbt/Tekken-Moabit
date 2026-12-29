// Karriere eines eigenen Kämpfers: was er erlebt hat, dazu Titel zum Tragen. Reine Anzeige, nichts davon macht stärker.
import { WEAPONS } from './looks.js';
import { GEHEIM } from './geheim.js';
const int = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v)) || 0));
export const RIESEN_NAMEN = { beton: 'Beton-Bruno', glut: 'Glut-Greta', nacht: 'Nachtwächter' };
// k Kämpfe, s Siege, serie jetzt, best längste Serie, kombo längste Kombo, r besiegte Riesen, tor geschlossene Schattentore, str geschaffte Straßenkämpfe, ring Siege im Kiez-Rumble, geh gefundene geheime Orte, w Treffer je Waffe
export function cleanKar(o, wins = 0) {
  const s = Math.max(int(o?.s, 99999), int(wins, 99999)); // alte Stände kennen nur die Siege
  return { k: Math.max(s, int(o?.k, 99999)), s, serie: int(o?.serie, 9999), best: int(o?.best, 9999), kombo: int(o?.kombo, 99), r: Object.fromEntries(Object.keys(RIESEN_NAMEN).map(k => [k, int(o?.r?.[k], 9999)])), tor: int(o?.tor, 9999), str: int(o?.str, 9999), ring: int(o?.ring, 9999), geh: int(o?.geh, 99), w: Object.fromEntries(Object.keys(WEAPONS).map(k => [k, int(o?.w?.[k], 999999)])) };
}
// Titel: Name, wofür es ihn gibt, geschafft? f = eigener Kämpfer. Die Schlüssel stehen in gespeicherten Aussehen, nie umbenennen. Namen für alle Geschlechter.
export const TITEL = {
  kiezkind: ['Kiezkind', '1 Sieg', f => f.kar.s >= 1],
  aufstieg: ['Aufsteigender Stern', '10 Siege', f => f.kar.s >= 10],
  groesse:  ['Kiezgröße', '50 Siege', f => f.kar.s >= 50],
  legende:  ['Legende von Moabit', '150 Siege', f => f.kar.s >= 150],
  lauf:     ['Unaufhaltsam', '5 Siege in Folge', f => f.kar.best >= 5],
  kombo:    ['Kombo-Ass', 'Kombo mit 10 Treffern', f => f.kar.kombo >= 10],
  hand:     ['Meisterhand', '150 Treffer mit einer Waffe', f => Object.values(f.kar.w).some(n => n >= 150)],
  strasse:  ['Straßenprofi', 'Straßenkampf schaffen', f => f.kar.str >= 1],
  ring:     ['Ringlegende', 'Kiez-Rumble gewinnen', f => f.kar.ring >= 1],
  tor:      ['Torwache', 'Ein Schattentor schließen', f => f.kar.tor >= 1],
  riese:    ['Riesenschreck', 'Einen Riesen besiegen', f => Object.values(f.kar.r).some(Boolean)],
  riesen:   ['Riesen-Albtraum', 'Alle drei Riesen besiegen', f => Object.values(f.kar.r).every(Boolean)],
  schule:   ['Lernt beim Sensei', 'Eine Prüfung bestehen', f => f.weg.tech.length >= 1],
  lehre:    ['Lehrt den Sensei', 'Alle Prüfungen bestehen', f => f.weg.tech.includes('lehrer')],
  kenner:   ['Kiez-Kenner', 'Alle geheimen Orte finden', f => f.kar.geh >= GEHEIM.length],
  voll:     ['Vollendet', 'Level 25', f => f.level >= 25],
  rangs:    ['Rang S', 'Level 81', f => f.level >= 81],
};
export const titelVon = f => f?.kar ? Object.keys(TITEL).filter(k => TITEL[k][2](f)) : [];
export const titelName = k => Object.hasOwn(TITEL, String(k)) ? TITEL[k][0] : '';
export const lieblingswaffe = f => { const [k, n] = Object.entries(f.kar.w).sort((a, b) => b[1] - a[1])[0]; return n ? k : ''; };
// Ein Ergebnis eintragen. art: '' normaler Kampf, 'strasse', 'riese' (was = welcher), 'ring', 'tor'. Liefert die Namen neuer Titel.
export function buchen(f, { art = '', won = false, kombo = 0, was = '' }) {
  if (!f?.kar) return []; const K = f.kar, war = titelVon(f), plus = (o, k, max = 9999) => { o[k] = Math.min(max, o[k] + 1); };
  if (art !== 'tor') { plus(K, 'k', 99999); if (won) { plus(K, 's', 99999); plus(K, 'serie'); K.best = Math.max(K.best, K.serie); } else K.serie = 0; } K.kombo = Math.max(K.kombo, int(kombo, 99));
  if (won && art === 'strasse') plus(K, 'str'); if (won && art === 'ring') plus(K, 'ring'); if (won && art === 'tor') plus(K, 'tor'); if (won && art === 'riese' && was in K.r) plus(K.r, was);
  return titelVon(f).filter(k => !war.includes(k)).map(titelName);
}
