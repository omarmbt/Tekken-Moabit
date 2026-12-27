// Bereich „Minispiele“: Auswahl und Sandsack-Rekord mit eigener Rangliste. Die Regeln stehen in sim/sandsack.js.
import { wallet } from '../data/profile.js';
const $ = id => document.getElementById(id), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const hits = n => n === 1 ? '1 Treffer' : n + ' Treffer';

export class Minis {
  // o: konto, start() startet den Sandsack-Rekord, join() führt zum Mitmachen
  constructor(o) {
    this.o = o; this.all = false; this.screen = ''; this.result = null; $('sgo').onclick = () => o.start(); $('sjoin').onclick = () => o.join();
    for (const [id, all] of [['sfriends', false], ['sall', true]]) $(id).onclick = () => { this.all = all; this.draw(); };
  }
  show(screen) { if (screen !== 'sack') this.result = null; this.screen = screen; if (screen === 'sack' && wallet.sack) this.o.konto.sack(wallet.sack); this.draw(); }
  // Ergebnis eines Durchgangs: { n, fresh, coins }
  end(r) { this.result = r; }
  draw() {
    if (this.screen === 'title' || this.screen === 'mini') $('miniinfo').textContent = $('sackinfo').textContent = wallet.sack ? `Sandsack-Rekord: ${wallet.sack}` : '30 Sekunden, die längste Kombo zählt';
    if (this.screen !== 'sack') return; const r = this.result, k = this.o.konto;
    $('stitle').textContent = !r ? 'Sandsack-Rekord' : r.fresh ? `Neuer Rekord: ${r.n}!` : `${hits(r.n)} am Stück`;
    $('stext').textContent = r ? `${r.fresh ? '' : `Dein Rekord: ${wallet.sack}. `}+${r.coins} Taler.` : 'Du hast 30 Sekunden. Triff den Sack so oft du kannst, ohne lange Pause. Wechsle ab: Ein Schlag zählt nur, wenn er nicht unter deinen letzten vier war. Spezial zum Schluss bringt 3 Treffer je Stufe.';
    $('sgo').textContent = r ? 'Noch einmal' : 'Los geht es'; $('sjoin').hidden = k.active; $('stwo').hidden = !k.active; $('sfriends').setAttribute('aria-pressed', !this.all); $('sall').setAttribute('aria-pressed', this.all);
    if (!k.active) { $('slist').replaceChildren(); $('snote').textContent = wallet.sack ? `Dein Rekord: ${wallet.sack}. Mach mit, um dich mit Freunden zu vergleichen.` : 'Mach mit, um dich mit Freunden zu vergleichen.'; return; }
    const L = k.sackRanking(this.all), at = L.findIndex(c => c.me), row = (c, i) => { const li = el('li', c.me ? 'me' : ''); li.append(el('i', c.sack && i < 3 ? 'top' + (i + 1) : '', c.sack ? i + 1 : '–'), el('b', '', c.name), el('strong', '', c.sack || '–')); return li; };
    const top = L.slice(0, 50).map(row); if (at >= 50) top.push(row(L[at], at)); $('slist').replaceChildren(...top); $('snote').textContent = !k.online ? 'Keine Verbindung. Du siehst den letzten Stand.' : L.length < 2 ? this.all ? 'Noch hat sonst niemand einen Rekord.' : 'Von deinen Freunden hat noch niemand einen Rekord.' : '';
  }
}
