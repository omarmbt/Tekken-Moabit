import { beuteVon } from './beute.js';
// Welche Bauteile (Dateien) eine Figur braucht. Reine Daten, ohne Grafik
// Hose endet bei / Schuh reicht bis (Meter in der Grundhaltung). Klafft eine Lücke, kommen Strümpfe darunter
const SAUM = { pirat: .585, kampfanzug: .3, funken: .2, nachtfalke: .17, sultan: .335 }, SCHAFT = { berserker: .43, jagd: .45, kampfanzug: .275, pirat: .66, funken: .2, nachtfalke: .36, damaskus: .43, sultan: .4 };
const HIDES_TOP = ['cap', 'muetze', 'strohhut', 'federhut'], COVERS = ['hijab', 'niqab', 'turbanhelm', 'federhelm']; // COVERS: gar keine Haare zu sehen
// Welche Teile braucht dieses Aussehen? weapon kann vom Kampf vorgegeben sein
export function partsOf(L, weapon = L.weapon, ohne = false) { // ohne = Waffe kommt einzeln dazu (zwei Waffen, siehe prepare in fighter.js)
  if (L.crew) return [...['kopf' + L.smile, 'hals', 'haende', L.outfit, ...(L.outfit === 'schiri' ? ['arme'] : []), ...(L.extra || [])].map(q => `m/${q}.bin`)]; // Ansager und Schiedsrichter: feste Teile
  const p = ['kopf' + L.smile, 'hals', weapon === 'box' ? 'boxhandschuhe' : 'haende', L.outfit + '_o'], hose = L.hose || L.outfit, schuhe = L.schuhe || L.outfit; p.push(hose + '_h', schuhe + '_s'); if ((SAUM[hose] || .405) > SCHAFT[schuhe] - .015) p.push('struempfe');
  if (['berserker', 'kampfanzug', 'pirat'].includes(L.outfit)) p.push('arme');
  if (L.sex === 'm' && !L.crew) { p.push('torso'); if (!p.includes('arme')) p.push('arme'); } // Männer: Haut unter der Kleidung, falls sie oben aufreißt
  if (!COVERS.includes(L.hat) && L.style !== 'glatze') {
    const top = !HIDES_TOP.includes(L.hat);
    if (L.style === 'locken') { if (top) p.push('locken'); else p.push('fade'); } else p.push(L.style);
    if (top && ['fade', 'wild', 'dutt', 'pferd', 'lang'].includes(L.style)) p.push(L.style + '_oben'); if (['zopf', 'pferd'].includes(L.style)) p.push(L.style + '_hinten');
  }
  if (L.hat) p.push(L.hat); if (L.sex === 'm') { if (L.beard === 'kurz') p.push('bart_kurz'); if (L.beard === 'voll') p.push('bart_voll'); if (L.beard === 'schnurrbart') p.push('schnurrbart'); }
  if (weapon === 'bogen') p.push('koecher');
  const list = p.map(q => `${L.sex}/${q}.bin`); if (!ohne && weapon !== 'box' && weapon !== 'faust' && !beuteVon(L, weapon)) list.push(`w/${weapon}.bin`); return list;
}
