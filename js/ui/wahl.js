// Ein Hauptkämpfer statt mehrerer: fragt einmal beim Start, welche Figur bleibt, und tauscht sie später auf Wunsch. Level und Fortschritt bleiben dabei immer gleich (data/profile.js).
import { FIGHTERS, HAUPT } from '../data/fighters.js';
import { rangOf } from '../data/level.js';
import { wallet, tauschen, beantwortet } from '../data/profile.js';
const $ = id => document.getElementById(id), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
export class Wahl {
  constructor(on) { this.on = on; $('wahlok').onclick = () => this.zu(); $('wahl').onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape' && !$('wahlok').hidden) this.zu(); }; } // on.portrait(look), on.done(getauscht)
  // art: 'wahl' = muss entscheiden, 'neu' = nur Bescheid sagen, 'tausch' = freiwillig
  open(art) {
    const f = FIGHTERS[HAUPT]; if (!f || !$('wahl').hidden) return; const stand = `Level ${f.level}, ${rangOf(f.level)}`, L = art === 'neu' ? [] : [[-1, f, wallet.war || f.level], ...wallet.alt.map((a, i) => [i, a, a.level])];
    $('wahltitel').textContent = { wahl: 'Wer ist dein Hauptkämpfer?', neu: 'Ein Kämpfer für alles', tausch: 'Figur tauschen' }[art];
    $('wahltext').textContent = { wahl: `Ab jetzt levelst du nur noch einen Kämpfer. Er gilt überall: in Kämpfen, online und in der offenen Welt. Wer soll bleiben?`, neu: `${f.name} ist jetzt dein Hauptkämpfer: in Kämpfen, online und in der offenen Welt. Das höhere Level zählt: ${stand}.`, tausch: 'Welche Figur soll dein Hauptkämpfer sein?' }[art];
    $('wahlinfo').textContent = art === 'neu' ? 'Taler, Waffen und Fortschritt sind alle noch da. Freie Punkte verteilst du unter „Mein Kämpfer“.' : `Egal wen du nimmst: Er hat ${stand}. Taler, Waffen und Fortschritt bleiben. Die andere Figur heben wir auf, du kannst später tauschen.`;
    $('wahlwer').hidden = !L.length; $('wahlwer').replaceChildren(...L.map(([i, q, lv]) => { const b = el('button'), img = el('img'); b.type = 'button'; img.alt = ''; img.style.visibility = 'hidden'; this.on.portrait(q.look).then(s => { img.src = s; img.style.visibility = ''; }).catch(() => {}); b.append(img, el('b', '', q.name), el('small', '', `war Level ${lv}`)); b.onclick = () => { if (i >= 0) tauschen(i); this.zu(true); }; return b; }));
    $('wahlok').hidden = art === 'wahl'; $('wahlok').textContent = art === 'neu' ? 'Alles klar' : 'Zurück'; $('wahl').hidden = false; ($('wahlok').hidden ? $('wahlwer').firstChild : $('wahlok')).focus();
  }
  zu(neu) { $('wahl').hidden = true; if (wallet.frage) beantwortet(); this.on.done(neu); }
}
