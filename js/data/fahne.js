// Kiez-Fahne: das eigene Zeichen in der offenen Welt. Nur Zahlen aus festen Listen, nie freier Text: Der Eintrag ist öffentlich.
export const FARBEN = [['Rot', '#e8433a'], ['Orange', '#ff8a3a'], ['Gelb', '#ffd21f'], ['Grün', '#3fbf6a'], ['Türkis', '#35c9c4'], ['Blau', '#3d7dff'], ['Lila', '#a05aff'], ['Pink', '#ff5aa8'], ['Weiß', '#f6f1e6'], ['Schwarz', '#1d1826']];
export const MUSTER = ['Einfarbig', 'Quer', 'Längs', 'Schräg', 'Karo', 'Rand', 'Zacken'], ZEICHEN = ['Ohne', 'Stern', 'Blitz', 'Krone', 'Flamme', 'Welle', 'Berg', 'Tatze', 'Diamant', 'Ring', 'Turm'];
const FELD = { m: MUSTER, a: FARBEN, b: FARBEN, z: ZEICHEN };
export const cleanFahne = o => { if (!o || typeof o !== 'object') return null; const f = { at: Math.max(0, Math.min(4e9, Math.floor(Number(o.at)) || 0)) }; for (const k in FELD) f[k] = Math.max(0, Math.min(FELD[k].length - 1, Math.floor(Number(o[k])) || 0)); return f; };
// Wer noch keine gestaltet hat, bekommt eine aus seinem Namen, auf jedem Gerät dieselbe
export function fahneAus(name) { let h = 7; for (const c of String(name)) h = (h * 31 + c.codePointAt(0)) % 1000003; const a = h % 9, b = (a + 2 + (h >> 4) % 6) % FARBEN.length; return { m: 1 + (h >> 3) % 6, a, b, z: 1 + (h >> 6) % (ZEICHEN.length - 1), at: 0 }; }
export const weiterBei = (f, k) => ({ ...f, [k]: (f[k] + 1) % FELD[k].length });
export const nameBei = (f, k) => { const v = FELD[k][f[k]]; return Array.isArray(v) ? v[0] : v; };
// Wessen Fahne hängt am Tor? Wer es zuletzt geschlossen hat. Wer das zusammen getan hat (höchstens drei Minuten auseinander), hängt nebeneinander.
export const GEMEINSAM = 180;
export function besitzer(tor, leute) {
  const L = leute.filter(p => p.nr?.[tor]).sort((a, b) => b.nr[tor] - a.nr[tor] || (a.name < b.name ? -1 : 1)); return L.filter(p => L[0].nr[tor] - p.nr[tor] <= GEMEINSAM).slice(0, 4).map(p => ({ name: p.name, me: !!p.me, fahne: p.fahne || fahneAus(p.name) }));
}
