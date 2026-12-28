// Bereich „Minispiele“: Auswahl und Sandsack-Rekord mit eigener Rangliste. Die Regeln stehen in sim/sandsack.js.
import { wallet } from '../data/profile.js';
import { STREETS } from '../sim/mission.js';
const $ = id => document.getElementById(id), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const clock = t => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`, hits = n => n === 1 ? '1 Treffer' : n + ' Treffer';

export class Minis {
  // o: konto, start() startet den Sandsack-Rekord, join() führt zum Mitmachen, street() Straßenkampf allein, friends() mit Freunden, room() zurück in den Raum
  constructor(o) {
    this.o = o; this.all = false; this.screen = ''; this.result = this.run = null; $('tgo').onclick = () => { const r = this.run; this.run = null; if (r?.online) o.room(); else o.street(); }; $('tfriends').onclick = () => o.friends(); $('tback').onclick = () => document.querySelector('[data-go=mini]').click(); $('sgo').onclick = () => o.start(); $('sjoin').onclick = () => o.join();
    for (const [id, all] of [['sfriends', false], ['sall', true]]) $(id).onclick = () => { this.all = all; this.draw(); };
  }
  show(screen) { if (screen !== 'sack') this.result = null; if (screen !== 'strasse') this.run = null; this.screen = screen; if (screen === 'sack' && wallet.sack) this.o.konto.sack(wallet.sack); this.draw(); }
  // Ergebnis eines Durchgangs: { n, fresh, coins }
  end(r) { this.result = r; }
  // Ergebnis im Straßenkampf: { won, done, kills, time, coins, fresh, online, watch }
  street(r) { this.run = r; }
  drawStreet() {
    const r = this.run, N = STREETS.length; $('ttitle').textContent = !r ? 'Straßenkampf Moabit' : r.won ? 'Moabit gehört euch!'.replace('euch', r.online ? 'euch' : 'dir') : `Auf Straße ${r.done + 1} war Schluss`;
    $('tnums').replaceChildren(...(r ? [[`${r.done}/${N}`, 'Straßen'], [r.kills, 'Gegner besiegt'], [clock(r.time), 'Zeit'], ...(r.watch ? [] : [[r.coins, 'Taler', 'gold']])] : []).map(([v, t, c]) => { const d = el('div', c || ''); d.append(el('b', '', v), el('span', '', t)); return d; }));
    $('ttext').textContent = r ? (r.fresh ? r.won ? 'Neue Bestzeit!' : 'So weit warst du noch nie.' : wallet.streetT ? `Deine Bestzeit: ${clock(wallet.streetT)}` : `Dein Rekord: ${wallet.street} von ${N} Straßen`) : `Vier Straßen, auf jeder eine Bande, am Ende wartet der ${'Kiezbaron'}. Ist die Straße frei, lauf nach rechts zum grünen Licht. Allein stehst du zweimal wieder auf. Zusammen hilft ihr einander auf: kurz neben den Freund stellen.`;
    $('tgo').textContent = r?.online ? 'Zurück zum Raum' : r ? 'Noch einmal' : 'Allein losziehen'; for (const id of ['tfriends', 'tback']) $(id).hidden = !!r?.online; document.querySelector('[data-fighter=strasse]').hidden = !!r?.online;
  }
  draw() {
    if (this.screen === 'title' || this.screen === 'mini') $('miniinfo').textContent = $('sackinfo').textContent = wallet.sack ? `Sandsack-Rekord: ${wallet.sack}` : '30 Sekunden, die längste Kombo zählt';
    $('streetinfo').textContent = wallet.streetT ? `Bestzeit ${clock(wallet.streetT)}` : wallet.street ? `Bis Straße ${wallet.street} geschafft` : 'Allein oder mit Freunden gegen die Bande'; if (this.screen === 'strasse') this.drawStreet();
    if (this.screen !== 'sack') return; const r = this.result, k = this.o.konto;
    $('stitle').textContent = !r ? 'Sandsack-Rekord' : r.fresh ? `Neuer Rekord: ${r.n}!` : `${hits(r.n)} am Stück`;
    $('stext').textContent = r ? `${r.fresh ? '' : `Dein Rekord: ${wallet.sack}. `}+${r.coins} Taler.` : 'Du hast 30 Sekunden. Triff den Sack so oft du kannst, ohne lange Pause. Wechsle ab: Ein Schlag zählt nur, wenn er nicht unter deinen letzten vier war. Spezial zum Schluss bringt 3 Treffer je Stufe.';
    $('sgo').textContent = r ? 'Noch einmal' : 'Los geht es'; $('sjoin').hidden = k.active; $('stwo').hidden = !k.active; $('sfriends').setAttribute('aria-pressed', !this.all); $('sall').setAttribute('aria-pressed', this.all);
    if (!k.active) { $('slist').replaceChildren(); $('snote').textContent = wallet.sack ? `Dein Rekord: ${wallet.sack}. Mach mit, um dich mit Freunden zu vergleichen.` : 'Mach mit, um dich mit Freunden zu vergleichen.'; return; }
    const L = k.sackRanking(this.all), at = L.findIndex(c => c.me), row = (c, i) => { const li = el('li', c.me ? 'me' : ''); li.append(el('i', c.sack && i < 3 ? 'top' + (i + 1) : '', c.sack ? i + 1 : '–'), el('b', '', c.name), el('strong', '', c.sack || '–')); return li; };
    const top = L.slice(0, 50).map(row); if (at >= 50) top.push(row(L[at], at)); $('slist').replaceChildren(...top); $('snote').textContent = !k.online ? 'Keine Verbindung. Du siehst den letzten Stand.' : L.length < 2 ? this.all ? 'Noch hat sonst niemand einen Rekord.' : 'Von deinen Freunden hat noch niemand einen Rekord.' : '';
  }
}
