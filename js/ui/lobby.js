// Bildschirme für Online: Raum öffnen, beitreten, Teilnehmer, Turnierbaum, Sprüche.
import { Room, EMOTES, BOTS, cleanCode } from '../net/room.js';
import { roundName, nextMatch } from '../net/bracket.js';
import { ARENAS } from '../render/arena.js';
import { ELEMENTS } from '../data/elements.js';
import { rulesText } from './menu.js';
import { LEVELS } from '../sim/controllers.js';
const $ = id => document.getElementById(id), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; if (t === 'button') e.type = 'button'; return e; };
export const TEAMS = ['Team Rot', 'Team Blau', 'Schaut zu'];
const WHY = { 'peer-unavailable': 'Der Gastgeber antwortet nicht. Stimmt der Code, und hat er das Spiel offen?', network: 'Keine Verbindung ins Internet gefunden. Prüfe WLAN oder mobile Daten und versuch es noch einmal.', };

export class Lobby {
  // o: version, me() -> {name, look, el, stats, level}, show(screen), toast(t), match(info), input, feed, forfeit(w), result(w), closed()
  constructor(o) {
    this.o = o; this.room = null; this.busy = false;
    $('ocreate').onclick = () => this.go(null); $('ojoin').onclick = () => this.go($('ocode').value); $('ocode').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') this.go($('ocode').value); }; $('ocode').oninput = () => { $('ocode').value = cleanCode($('ocode').value); };
    $('lshare').onclick = () => this.share(); $('lready').onclick = () => this.picked ? o.ready() : o.joined(); $('lstart').onclick = () => this.room?.start(); $('lleave').onclick = () => { this.leave(); o.show('online'); };
    const ids = Object.keys(ARENAS); $('larena').onclick = () => { const p = this.room.opts; this.room.setOpts({ arena: ids[(ids.indexOf(p.arena) + 1) % ids.length] }); }; $('litems').onclick = () => this.room.setOpts({ items: !this.room.opts.items }); $('lrules').onclick = () => o.rules({ get: () => this.room.opts.rules, set: r => this.room.setOpts({ rules: r }) }); $('lmode').onclick = () => this.room.setOpts({ mode: this.room.team ? 'duell' : 'team' }); $('lbots').onclick = () => this.room.setOpts({ bots: BOTS[(BOTS.indexOf(this.room.opts.bots) + 1) % BOTS.length] }); $('lfair').onclick = () => this.room.setOpts({ fair: !this.room.opts.fair });
    for (const box of document.querySelectorAll('.emotes')) EMOTES.forEach((t, k) => { const b = el('button', '', t); b.onclick = () => this.room?.emote(k); box.append(b); });
  }
  get active() { return !!this.room; }
  async go(code) {
    if (this.busy) return; if (code !== null && cleanCode(code).length !== 6) { $('oinfo').textContent = 'Der Code hat 6 Zeichen.'; return; }
    this.busy = true; $('oinfo').textContent = code === null ? 'Raum wird geöffnet …' : 'Verbinde …'; const o = this.o;
    const r = new Room({ status: t => { $('oinfo').textContent = t; }, update: () => this.draw(), match: i => o.match(i), gym: l => o.gym(l), hit: h => o.hit(h), note: t => o.toast(t), count: n => { $('count').hidden = !n; $('count').className = n > 5 ? 'soft' : ''; $('countn').textContent = n; o.drawn(); if (n) { if (n <= 5 || n === 10) o.tick(n); const p = this.room?.players || []; $('counttext').textContent = p.length === 2 && !this.room.team ? p.map(q => q.name).join(' gegen ') : 'Gleich geht es los'; } }, input: (p, m) => o.input(p, m), feed: (f, l) => o.feed(f, l), adopt: p => o.adopt(p), out: () => o.out(), emote: (n, t) => o.toast(`${n}: ${t}`), result: w => o.result(w), forfeit: w => o.forfeit(w), closed: t => { this.room = null; o.closed(); $('oinfo').textContent = t; o.show('online'); } }, o.version);
    this.room = r; this.picked = false;
    try { if (code === null) await r.open(o.me()); else await r.join(code, o.me()); $('oinfo').textContent = ''; if (!r.live) { if (code === null) o.show('lobby'); else o.joined(); } }
    catch (e) { r.leave(); this.room = null; $('oinfo').textContent = e.why || WHY[e.type] || 'Das hat nicht geklappt. Versuch es noch einmal.'; o.show('online'); }
    this.busy = false; this.draw();
  }
  leave() { this.room?.leave(); this.room = null; this.o.closed(); }
  async share() {
    const url = this.room.link, text = 'Tekken-Moabit: Komm in meinen Raum ' + this.room.code; if (navigator.share) { try { await navigator.share({ title: 'Tekken-Moabit', text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(url); $('linfo').textContent = 'Link kopiert.'; } catch { $('linfo').textContent = url; }
  }
  draw() {
    const r = this.room; if (!r || !r.players.length) return; const n = r.players.length, b = r.bracket, name = id => r.players.find(p => p.id === id)?.name ?? (id === null ? 'frei' : 'weg'), nx = b && nextMatch(b);
    const team = r.team, side = p => r.sides[p.id] ?? 2, L = team ? [...r.players].sort((p, q) => side(p) - side(q) || p.id - q.id) : r.players; $('lplayers').classList.toggle('teams', team);
    $('lcode').textContent = r.code; $('lplayers').replaceChildren(...L.map(p => { const li = el('li', (p.id === r.me ? 'me' : '') + (r.ready.has(p.id) ? ' ok' : '')), c = el('b', '', p.name); c.style.color = ELEMENTS[p.el].light; li.append(c, el('small', '', `Level ${p.level}` + (p.id === 0 ? ', Gastgeber' : '') + (r.ready.has(p.id) ? ', bereit' : '') + (r.away(p.id) ? ', kurz weg' : ''))); if (team) { li.dataset.side = side(p); li.prepend(el('em', '', TEAMS[side(p)])); if (r.isHost && !r.live) { li.tabIndex = 0; li.setAttribute('role', 'button'); li.onclick = () => r.turn(p.id); } } return li; }), ...(team ? [0, 1].flatMap(t => Array.from({ length: 2 - r.players.filter(p => side(p) === t).length }, () => { const li = el('li', 'bot'); li.dataset.side = t; li.append(el('em', '', TEAMS[t]), el('b', '', 'Computer')); return li; })) : []));
    $('ltree').hidden = !b; if (b) $('ltree').replaceChildren(...b.rounds.map((R, i) => { const d = el('div'); d.append(el('span', '', roundName(b, i))); R.forEach(m => { if (m.b === null && m.w !== null && i === 0) { d.append(el('p', 'done', name(m.a) + ' ist weiter')); return; } const now = nx && nx.a === m.a && nx.b === m.b && m.w === null, p = el('p', now ? 'now' : m.w !== null ? 'done' : ''); for (const [q, id] of [m.a, m.b].entries()) { if (q) p.append(' gegen '); p.append(el(m.w === id && id !== null ? 'b' : 'span', '', name(id))); } d.append(p); }); return d; }));
    const host = r.isHost; $('lbots').hidden = !team; for (const [k, t] of [['lmode', team ? 'Modus: 2 gegen 2' : 'Modus: 1 gegen 1'], ['lbots', 'Computer: ' + LEVELS[r.opts.bots].name], ['larena', 'Ort: ' + (ARENAS[r.opts.arena] || ARENAS.platz)], ['litems', 'Items: ' + (r.opts.items ? 'an' : 'aus')], ['lrules', rulesText(r.opts.rules)], ['lfair', 'Werte: ' + (r.opts.fair ? 'gleich' : 'Level zählt')]]) { $(k).textContent = t; $(k).disabled = !host; }
    $('lstart').hidden = !host; $('lstart').disabled = team ? !r.players.some(p => side(p) < 2) : n < 2; $('lstart').textContent = 'Sofort starten'; $('lready').textContent = this.picked ? 'Bereit' : 'Weiter: Kämpfer wählen';
    $('linfo').textContent = b?.champion !== null && b ? `${name(b.champion)} gewinnt das Turnier!` : team ? `2 gegen 2: Freie Plätze spielt der Computer. ${host ? 'Tippe auf einen Namen, um das Team zu wechseln. ' : ''}${n < 2 ? 'Schick deinen Freunden den Code oder starte sofort.' : 'Sind alle bereit, geht es von selbst los.'}` : n < 2 ? 'Schick den Link oder den Code an deine Freunde. Wer „Bereit“ drückt, kommt ins Box-Gym.' : `Wer „Bereit“ drückt, kommt ins Box-Gym. Sind alle da, startet der Kampf von selbst.${n > 2 ? ` ${n} Spieler: Turnier.` : ''}`; this.o.drawn?.();
  }
}
