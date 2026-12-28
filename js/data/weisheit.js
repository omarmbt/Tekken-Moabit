// Der Sensei: ein alter Gelehrter, frei erfunden, ohne echtes Vorbild. Alle Sätze sind selbst geschrieben und handeln von allgemeinen guten Werten.
// Nur er sagt sie (Reiter „Sensei“ in ui/baum.js), nie andere Figuren oder das Menü. Einen neuen Satz gibt es für Taten: einem Freund aufhelfen oder nach dem Sieg gegen den Computer die Hand reichen.
export const SENSEI = 'MEISTER IDRAN';
export const WEISHEITEN = [
  'Wer aufhilft, steht danach selbst fester.', 'Ein Sieg ohne Güte ist nur die halbe Arbeit.', 'Übe das Einfache, bis es dir leicht fällt.', 'Dein Gegner von heute ist dein Lehrer von gestern.', 'Geduld gewinnt Kämpfe, die Eile verliert.', 'Die offene Hand reicht weiter als die Faust.',
  'Wut macht laut, Übung macht leise.', 'Zähle nicht deine Siege, zähle die, denen du geholfen hast.', 'Ein ruhiger Atem findet jede Lücke.', 'Ein Meister ist ein Schüler, der geblieben ist.', 'Auch der Berg wird Schritt für Schritt bestiegen.', 'Hör erst zu, dann schlag zu, meistens reicht das Zuhören.',
  'Wer fällt und lacht, ist schon halb wieder auf den Beinen.', 'Nimm den Rat an, auch wenn dir der Ratgeber nicht gefällt.', 'Kraft leiht man sich, Haltung gehört einem.', 'Ein guter Freund stellt sich neben dich, nicht vor dich.', 'Der kürzeste Weg führt oft um den Streit herum.', 'Was du heute übst, schenkt dir morgen Ruhe.',
  'Lobe laut und tadle leise.', 'Frag nach, bevor du urteilst.', 'Hochmut schaut nach oben und stolpert.', 'Dankbarkeit ist die Pause, in der man Kraft holt.', 'Halte dein Wort, auch wenn niemand zusieht.', 'Der letzte Schlag ist der, den du nicht mehr brauchst.',
];
export const GUTES = { taler: 10, xp: 15, proTag: 5 }; // Belohnung je guter Tat, höchstens so oft am Tag
const int = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v)) || 0));
export const cleanGut = o => ({ n: int(o?.n, 99999), day: String(o?.day ?? '').slice(0, 10), heute: int(o?.heute, 99) });
export const bekannt = g => Math.min(WEISHEITEN.length, g.n); // so viele Sätze hat man schon gesammelt
// Gute Tat buchen. neu = der Sensei hat dazu einen neuen Satz, lohn = es gibt noch eine Belohnung
export function guteTat(g, day) { if (g.day !== day) { g.day = day; g.heute = 0; } const neu = g.n < WEISHEITEN.length, lohn = g.heute < GUTES.proTag; g.n++; g.heute++; return { neu, lohn }; }
// Kurzer Satz nach einer Niederlage (Ergebnis-Bildschirm): macht Mut oder gibt einen Rat, den man sofort ausprobieren kann
export const TROST = [
  'Verloren heißt: Du weißt jetzt mehr als vorher.', 'Warte auf seinen Schlag. Weich erst aus, wenn er fast da ist.', 'Einmal fallen ist kein Fehler. Liegen bleiben wäre einer.', 'Du warst schnell. Sei beim nächsten Mal ruhig.', 'Leuchtet seine Hand weiß, dann halte den Block bereit.', 'Auch ich habe öfter verloren als gewonnen.',
  'Atme durch. Der nächste Kampf fängt bei null an.', 'Drück weniger und schau mehr hin.', 'Ein starker Gegner zeigt dir, woran du üben kannst.', 'Nimm dir eine Sache vor, nicht alle auf einmal.', 'Leuchtet es rot, spring zur Seite. Dann bist du dran.', 'Gib deinem Gegner Anerkennung, dann lernst du von ihm.',
];
export const trost = n => TROST[n % TROST.length];
// Was der Sensei zur Prüfung sagt
export const SPRUCH = { start: 'Zeig mir, was du geübt hast.', ja: 'Gut gemacht. Diese Technik gehört jetzt dir.', nein: 'Noch nicht. Atme durch und versuch es noch einmal.' };
