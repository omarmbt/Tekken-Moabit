// Sprüche für den Einlauf. Eigene Sätze, kurz und ohne Beleidigungen. Spieler dürfen auch selbst einen schreiben (cleanSpruch prüft ihn).
export const SPRUECHE = ['Moabit, ich bin da!', 'Heute gehe ich als Letzter vom Platz.', 'Ich habe extra gefrühstückt.', 'Erst kämpfen, dann Fladenbrot.', 'Zeig mir, was du kannst!', 'Ich bin nur kurz hier zum Gewinnen.', 'Keine Angst, das geht schnell.', 'Mein Kiez, meine Regeln!', 'Ich habe dafür trainiert.', 'Heute lerne ich oder ich gewinne.', 'Bleib stehen, das wird spannend.', 'Bis zur letzten Sekunde!', 'Fair kämpfen, hart gewinnen.', 'Respekt. Aber heute bin ich dran.', 'Das wird meine Runde!', 'Ich gebe niemals auf!'];
// Ohne eigenen Spruch spricht die Kampfkunst
const ART = { strasse: 'Die Straße war meine Schule.', boxen: 'Hör auf den Gong!', taekwondo: 'Meine Füße sind schneller als du.', karate: 'Ein Schlag, ein Ziel.', judo: 'Wer fällt, steht wieder auf.', capoeira: 'Tanz mit mir!' };
export const cleanSpruch = t => typeof t === 'string' ? t.replace(/[^\p{L}\p{N} .,!?'’:-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 42).trim() : '';
export const spruchVon = L => L?.spruch || ART[L?.art] || ART.strasse;
