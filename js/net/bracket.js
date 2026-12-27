// Turnierbaum im K.o.-System. Reine Rechenlogik, der Gastgeber führt ihn.
export function createBracket(ids, random = Math.random) {
  const p = [...ids]; for (let i = p.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  let size = 2; while (size < p.length) size *= 2;
  // Freilose gerecht verteilen: die ersten bekommen je einen leeren Gegner
  const slots = [], byes = size - p.length; let k = 0; for (let m = 0; m < size / 2; m++) slots.push([p[k++], m < byes ? null : p[k++]]);
  const b = { rounds: [slots.map(([a, c]) => ({ a, b: c, w: c === null ? a : null }))], champion: null }; return fill(b);
}
function fill(b) {
  for (let r = 0; ; r++) { const R = b.rounds[r]; if (R.some(m => m.w === null)) return b; if (R.length === 1) { b.champion = R[0].w; return b; } if (!b.rounds[r + 1]) b.rounds.push(Array.from({ length: R.length / 2 }, (_, i) => ({ a: R[i * 2].w, b: R[i * 2 + 1].w, w: null }))); }
}
export function nextMatch(b) { if (b.champion !== null) return null; const r = b.rounds.length - 1, i = b.rounds[r].findIndex(m => m.w === null); return i < 0 ? null : { round: r, index: i, ...b.rounds[r][i] }; }
export function report(b, winner) { const m = nextMatch(b); if (!m || (winner !== m.a && winner !== m.b)) return b; b.rounds[m.round][m.index].w = winner; return fill(b); }
export const roundName = (b, r) => { const n = b.rounds[r].length; return n === 1 ? 'Finale' : n === 2 ? 'Halbfinale' : n === 4 ? 'Viertelfinale' : 'Runde ' + (r + 1); };
