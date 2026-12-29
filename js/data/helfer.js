// Der kleine Helfer in den Schattentoren: im Wurzeltor aus einem Käfig gerettet, hilft von selbst (kein Knopf) und wächst mit. Reine Daten, Regeln in sim/helfer.js, Bild in render/helfer.js.
export const HELFER = {
  katze: { name: 'Krümel', art: 'Katze', kann: 'Kratzt am stärksten', farbe: '#ffb14a' },
  falke: { name: 'Pfeil', art: 'Falke', kann: 'Holt dir Energie', farbe: '#7fd0ff' },
  licht: { name: 'Funkel', art: 'Lichtwesen', kann: 'Heilt dich ein bisschen', farbe: '#fff0a0' },
};
export const HELFER_AB = 3; // Stufe der Geschichte: Das Wurzeltor ist zu, der Käfig offen
export const HELFER_MAX = 10, HELFER_XP = 5000;
export const helferBraucht = lv => 8 + lv * 7; // besiegte Schatten bis zum nächsten Level
export function helferLevel(xp) { let lv = 1, rest = xp | 0; while (lv < HELFER_MAX && rest >= helferBraucht(lv)) rest -= helferBraucht(lv++); return { lv, rest: lv < HELFER_MAX ? rest : 1, ziel: lv < HELFER_MAX ? helferBraucht(lv) : 1 }; }
export const cleanHelfer = o => ({ art: Object.hasOwn(HELFER, o?.art) ? o.art : 'katze', xp: Math.max(0, Math.min(HELFER_XP, Math.floor(Number(o?.xp)) || 0)) });

// Fragen mit fertigen Antworten. w = { ziel, weg (Meter oder 0), lv, frei, tor (nächstes Tor oder null), kleinster (Wert mit den wenigsten Punkten), hlv, name, offen (offenes Nebentor) }
export const FRAGEN = [
  ['Wo müssen wir hin?', w => `${w.ziel}.${w.weg > 20 ? ` Das sind noch etwa ${w.weg} Meter.` : ''} Lauf mir einfach nach, ich fliege vor.`],
  ['Schaffen wir das nächste Tor?', w => !w.tor ? 'Gerade ist kein Tor dran. Zeit zum Stärkerwerden!' : w.lv >= w.tor.lv + 2 ? `Das ${w.tor.name}? Locker. Du bist Level ${w.lv}, Level ${w.tor.lv} würde reichen.` : w.lv >= w.tor.lv ? `Ja, das passt. Das ${w.tor.name} ist ab Level ${w.tor.lv}, du bist Level ${w.lv}.` : `Warte lieber noch. Für das ${w.tor.name} wäre Level ${w.tor.lv} gut, du bist Level ${w.lv}. Vertreib vorher ein paar Schatten.`],
  ['Was mache ich mit meinen Punkten?', w => w.frei ? `Du hast ${w.frei} frei. Bei „${w.kleinster}“ hast du am wenigsten, damit wirst du ausgeglichener.` : 'Gerade ist keiner frei. Mit jedem neuen Level bekommst du einen.'],
  ['Wie besiege ich starke Gegner?', () => 'Warte, bis er ausholt. Rotes Zeichen: ausweichen. Weißes Zeichen: blocken. Klappt das genau im richtigen Moment, darfst du kontern.'],
  ['Was kannst du eigentlich?', w => `Ich springe von selbst dazu, wenn du kämpfst. Triffst du oft genug, leuchte ich: Dann greifen wir beim nächsten Treffer zusammen an. Ich bin Level ${w.hlv} und wachse mit jedem besiegten Schatten.`],
  ['Gibt es hier noch mehr zu sehen?', w => w.offen ? `Ja! Das ${w.offen.name} ist offen. Dahinter liegt eine ganz eigene Welt.` : 'Halt die Augen offen nach leuchtenden Kreisen. Und die großen Läufer sieht man schon von weitem.'],
];
