// Beute der Riesen (Wunsch des Besitzers): Jeder Riese hat eine Waffe, die es nur bei ihm gibt. Man sammelt sie in Teilen, jeder Sieg bringt sicher welche.
// Jeder bucht nur für sich selbst (wallet.beute), im Team bekommt also jeder seine eigene.
// art = Waffe, deren Schläge sie benutzt. Stärker ist sie nur gegen Riesen und in den Schattentoren (PLUS, gesetzt in createBoss und createWelt), sonst genauso stark wie eine normale: Die Rangliste bleibt fair.
import { FUNDE } from './fund.js';
export const BEUTE = {
  beton: { name: 'Bruchmeister', art: 'hammer', farbe: '#ffb02e', info: 'Ein Betonklotz am Stahlträger, innen glüht er noch', teile: ['Griff', 'Stahlträger', 'Betonklotz', 'Glutkern'] },
  glut: { name: 'Glutzunge', art: 'schwert', farbe: '#ff7a2e', info: 'Eine gezackte Klinge, die nie ganz abkühlt', teile: ['Griff', 'Parierstange', 'Klinge', 'Glutschneide'] },
  nacht: { name: 'Nachtlaterne', art: 'stab', farbe: '#a86bff', info: 'Der Stab des Nachtwächters mit seinem violetten Licht', teile: ['Stab', 'Sichel', 'Laterne', 'Violettes Licht'] },
};
export const TEILE = 4, JE_SIEG = [1, 2, 4], DOPPELT = 10, PLUS = 1.12; // Teile je Sieg auf Normal, Schwer, Albtraum | Taler je Teil, das man schon hat
const ist = k => typeof k === 'string' && Object.hasOwn(BEUTE, k);
export const cleanBeute = o => Object.fromEntries(Object.keys(BEUTE).map(k => [k, Math.max(0, Math.min(TEILE, Math.floor(Number(o?.[k]) || 0)))]));
// Welche Riesenwaffe trägt dieses Aussehen? Nur, wenn sie zur Waffe in der Hand passt
export const waffeVon = id => ist(id) ? BEUTE[id] : typeof id === 'string' && Object.hasOwn(FUNDE, id) ? FUNDE[id] : null; // Riesenwaffe oder gefundene Waffe (fund.js)
export const plusVon = id => id ? waffeVon(id)?.plus || PLUS : 1;
export const beuteVon = (look, weapon = look?.weapon) => waffeVon(look?.beute)?.art === weapon ? look.beute : '';
// Sieg: Teile gutschreiben. Zurück kommt, was neu ist: { neu: [Namen], hat, fertig, taler }
export function erbeuten(stand, id, stufe) {
  const B = BEUTE[id], vor = stand[id], n = Math.min(TEILE - vor, JE_SIEG[stufe] || 1), zuviel = (JE_SIEG[stufe] || 1) - n; stand[id] = vor + n;
  return { neu: B.teile.slice(vor, vor + n), hat: vor + n, fertig: n > 0 && vor + n === TEILE, taler: zuviel * DOPPELT };
}
