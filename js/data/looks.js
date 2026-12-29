import { beuteVon } from './beute.js';
import { cleanSpruch } from './auftritt.js';
// Der Figuren-Baukasten: was man im Editor wählen kann. Die Teile liegen in assets/figuren (gebaut mit tools/figuren).
const OUTFITS = [['berserker', 'Berserker'], ['jagd', 'Jagdleder'], ['kampfanzug', 'Kampfanzug'], ['pirat', 'Strohhut-Pirat'], ['funken', 'Funken-Ninja'], ['nachtfalke', 'Nachtfalkin'], ['damaskus', 'Löwe von Damaskus'], ['sultan', 'Sultansgarde']];
export const OPTIONS = {
  smile: [[0, 'Ernst'], [1, 'Lächeln'], [2, 'Grinsen']],
  style: [['glatze', 'Glatze'], ['fade', 'Fade'], ['wild', 'Wild'], ['locken', 'Locken'], ['zopf', 'Zöpfe'], ['pferd', 'Pferdeschwanz'], ['dutt', 'Dutt'], ['lang', 'Lang']],
  beard: [['', 'Ohne'], ['stoppeln', 'Stoppeln'], ['schnurrbart', 'Schnurrbart'], ['kurz', 'Kurz'], ['voll', 'Vollbart']],
  hat: [['', 'Ohne'], ['strohhut', 'Strohhut'], ['cap', 'Cap'], ['muetze', 'Mütze'], ['stirnband', 'Stirnband'], ['hijab', 'Hijab'], ['brille', 'Sonnenbrille'], ['maske', 'Kampfmaske'], ['krone', 'Krone'], ['federhut', 'Federhut'], ['funkenband', 'Stahlstirnband'], ['niqab', 'Niqab'], ['turbanhelm', 'Turbanhelm'], ['federhelm', 'Federhelm']],
  outfit: OUTFITS, // zugleich das Oberteil
  hose: [['', 'Passend'], ...OUTFITS], schuhe: [['', 'Passend'], ...OUTFITS], // '' = gehört zum Oberteil (outfit)
  muster: [['', 'Ohne'], ['streifen', 'Streifen'], ['ringel', 'Ringel'], ['karo', 'Karo'], ['zacken', 'Zacken'], ['punkte', 'Punkte'], ['rauten', 'Rauten'], ['tarn', 'Tarnmuster'], ['flammen', 'Flammen'], ['sterne', 'Sternennacht'], ['lava', 'Lava']],
  stoff: [['', 'Normal'], ['seide', 'Seide'], ['chrom', 'Chrom'], ['neon', 'Neonfaden']],
  wappen: [['', 'Ohne'], ['stern', 'Stern'], ['blitz', 'Blitz'], ['krone', 'Krone'], ['flamme', 'Flamme'], ['mond', 'Mond'], ['schild', 'Schild'], ['faust', 'Faust'], ['berg', 'Berg'], ['welle', 'Welle'], ['auge', 'Auge'], ['klingen', 'Klingen'], ['rad', 'Sonnenrad'], ['tatze', 'Tatze']],
  aura: [['element', 'Element'], ['eis', 'Eis'], ['gift', 'Gift'], ['gold', 'Gold'], ['sterne', 'Sterne'], ['regenbogen', 'Regenbogen']],
  art: [['strasse', 'Straßenkampf'], ['boxen', 'Boxen'], ['taekwondo', 'Taekwondo'], ['karate', 'Karate'], ['judo', 'Judo'], ['capoeira', 'Capoeira']],
  pose: [['jubel', 'Jubel'], ['muskeln', 'Muskeln'], ['verbeugen', 'Verbeugung'], ['boxen', 'Schattenboxen'], ['tanz', 'Siegertanz'], ['kicks', 'Kick-Show']],
  auftritt: [['', 'Wie die Kampfkunst'], ['verneigen', 'Verneigung'], ['ruf', 'Kampfruf'], ['ansage', 'Kampfansage'], ['einschlag', 'Einschlag'], ['wirbel', 'Wirbelwind'], ['lauern', 'Raubtier'], ['tanz', 'Tänzchen']], // Pose beim Einlauf
  narbe: [[1, 'Zeigen'], [0, 'Verstecken']], // Narben ab Level 10
  spark: [['normal', 'Normal'], ['gold', 'Gold'], ['neon', 'Neon'], ['sterne', 'Sterne'], ['konfetti', 'Konfetti'], ['blitz', 'Blitz']], // Funken beim Treffen, nur Optik
};
// Teile, die es nur für Frauen gibt
export const WOMEN = { outfit: ['nachtfalke'], hose: ['nachtfalke'], schuhe: ['nachtfalke'], hat: ['hijab', 'niqab'] };
// Welcher Eintrag im Shop schaltet das Teil frei? Hose und Schuhe gehören zum gekauften Outfit
export const waren = (k, v) => (k === 'hose' || k === 'schuhe' ? 'outfit' : k) + ':' + v;
export const STUECKE = { fo: 'Oberteil', fh: 'Hose', fs: 'Schuhe' }; // eigene Farbe je Stück, '' = Original
export const fitsSex = (k, v, sex) => sex === 'f' || !WOMEN[k]?.includes(v);
// Waffen: Schlag-Taste. Alle Figuren können jede Waffe tragen.
export const WEAPONS = {
  faust:   { name: 'Fäuste', info: 'Ohne Waffe, schnell und direkt' },
  schwert: { name: 'Schwert', info: 'Ausgewogen, gute Reichweite' },
  hammer:  { name: 'Kriegshammer', info: 'Langsam, aber sehr hart' },
  stab:    { name: 'Kampfstab', info: 'Größte Reichweite, trifft breit' },
  bogen:   { name: 'Bogen', info: 'Schießt Pfeile auf Abstand' },
  box:     { name: 'Boxhandschuhe', info: 'Schnellste Schläge, kurze Reichweite' },
};
export const COLORS = {
  skin: ['#f3cba8', '#e5b088', '#cf9a72', '#c98d63', '#a8704b', '#8a5636', '#6a3f28', '#4a2b1d'],
  hair: ['#15100f', '#3a2418', '#6b4226', '#a86a32', '#d9a441', '#e9e2d6', '#b3262e', '#3f6fd6', '#8a3ff0'],
  eye: ['#3a2212', '#6b4423', '#4d7a3a', '#3a78b8', '#7a8794', '#c98a1a'],
  main: ['#b0242c', '#e07a1f', '#d9b02c', '#2f8f4e', '#12857a', '#2a62c4', '#6b3fc0', '#2b2b34', '#e6dfd2'],
  dritt: ['#e6dfd2', '#17161f', '#d9a441', '#d8262c', '#3a8bff', '#3fcf6a', '#ff5ab0', '#8a3ff0'], // Muster und Wappen
  second: ['#26335c', '#1f1c26', '#5a3a26', '#8e1d24', '#0f5c56', '#2a62c4', '#d9a441', '#e6dfd2'],
};
export const SLIDERS = [['tall', 'Größe'], ['muscle', 'Muskeln'], ['broad', 'Breite'], ['fat', 'Gewicht'], ['face', 'Gesicht breit'], ['eyes', 'Augen'], ['nose', 'Nase'], ['chin', 'Kinn'], ['lips', 'Lippen']];
export const DEFAULT_LOOK = { sex: 'm', tall: .5, muscle: .5, broad: .4, fat: .15, face: .5, eyes: .5, nose: .5, chin: .5, lips: .5, skin: '#cf9a72', hair: '#15100f', eye: '#3a2212', smile: 1, style: 'wild', beard: '', hat: '', outfit: 'kampfanzug', main: '#e07a1f', second: '#26335c', dritt: '#e6dfd2', fo: '', fh: '', fs: '', hose: '', schuhe: '', muster: '', stoff: '', wappen: '', auftritt: '', spruch: '', titel: '', weapon: 'faust', aura: 'element', pose: 'jubel', spark: 'normal', narbe: 1, art: 'strasse' };

const has = (list, v) => list.some(([k]) => k === v), hex = v => /^#[0-9a-f]{6}$/i.test(v);
// Zweite Waffe, zwischen beiden wechselt man im Kampf (WECHSEL in fight.js). Ohne Wahl: Schwert für alle, die mit den Fäusten kämpfen, sonst die Fäuste
export const ZWEIT = ['faust', 'schwert', 'hammer', 'stab'], zweitVon = (L, weapon = L?.weapon) => ZWEIT.includes(L?.zweit) && L.zweit !== weapon && !(weapon === 'box' && L.zweit === 'faust') ? L.zweit : weapon === 'faust' || weapon === 'box' ? 'schwert' : 'faust';
// Gespeicherte oder fremde Daten prüfen: alles Unbekannte wird durch den Standard ersetzt.
export function cleanLook(o) {
  const d = DEFAULT_LOOK, r = { ...d }; if (!o || typeof o !== 'object') return r;
  if (o.outfit === 'wache') r.outfit = 'jagd'; // Den Schuppenpanzer gibt es nicht mehr. Andere entfernte Kleidung wird zum Kampfanzug
  r.sex = o.sex === 'f' ? 'f' : 'm';
  for (const [k] of SLIDERS) if (Number.isFinite(o[k])) r[k] = Math.max(0, Math.min(1, o[k]));
  for (const k in OPTIONS) if (has(OPTIONS[k], o[k])) r[k] = o[k];
  for (const k in COLORS) if (hex(o[k])) r[k] = o[k];
  for (const k in STUECKE) if (hex(o[k])) r[k] = o[k]; if (/^[A-Z]$/.test(o.wappen)) r.wappen = o.wappen; // Wappen: auch ein Buchstabe
  r.spruch = cleanSpruch(o.spruch); if (/^[a-z]{2,10}$/.test(o.titel)) r.titel = o.titel; // Titel aus karriere.js, Unbekanntes wird nicht angezeigt
  for (const k of ['hose', 'schuhe']) if (r[k] === r.outfit) r[k] = '';
  if (o.schlank === true) r.schlank = true; if (o.fit > 0 && o.fit <= 1) r.fit = Math.round(o.fit * 20) / 20; // Training sieht man am Körper (level.js), schlank = nicht zeigen
  if (o.figur === 'boxer') r.figur = 'boxer';
  if (WEAPONS[o.weapon]) r.weapon = o.weapon; if (ZWEIT.includes(o.zweit) && o.zweit !== r.weapon) r.zweit = o.zweit; const riese = beuteVon({ beute: o.beute, weapon: r.weapon }); if (riese) r.beute = riese; /* Riesenwaffe, data/beute.js */ if (r.sex === 'f') r.beard = ''; for (const k in WOMEN) if (!fitsSex(k, r[k], r.sex)) r[k] = d[k];
  return r;
}
