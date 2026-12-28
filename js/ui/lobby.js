// Bildschirme für Online: Raum öffnen, beitreten, Teilnehmer, Turnierbaum, Sprüche.
import { Room, EMOTES, BOTS, cleanCode } from '../net/room.js';
import { roundName, nextMatch } from '../net/bracket.js';
import { ARENAS } from '../render/arena.js';
import { ELEMENTS } from '../data/elements.js';
import { ARMS, FACE, placeCards } from './menu.js';
import { powerOf } from '../data/power.js';
import { LEVELS } from '../sim/controllers.js';
import { TITEL } from '../data/welt.js';
import { BOSSE } from '../sim/boss.js';
const RIESE = Object.keys(BOSSE);
const $ = id => document.getElementById(id), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; if (t === 'button') e.type = 'button'; return e; };
export const TEAMS = ['Team Rot', 'Team Blau', 'Schaut zu'];
const WHY = { 'peer-unavailable': 'Der Gastgeber antwortet nicht. Stimmt der Code, und hat er das Spiel offen?', network: 'Keine Verbindung ins Internet gefunden. Prüfe WLAN oder mobile Daten und versuch es noch einmal.', };

export class Lobby {
  // o: version, me() -> {name, look, el, stats, level}, show(screen), toast(t), match(info), input, feed, forfeit(w), result(w), closed()
  constructor(o) {
    this.o = o; this.room = null; this.busy = false;
    $('ocreate').onclick = () => this.go(null); $('ojoin').onclick = () => this.go($('ocode').value); $('ocode').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') this.go($('ocode').value); }; $('ocode').oninput = () => { $('ocode').value = cleanCode($('ocode').value); };
    $('lshare').onclick = () => this.share(); $('lready').onclick = () => this.picked ? o.ready() : o.joined(); $('lstart').onclick = () => this.room?.start(); $('lleave').onclick = () => { this.leave(); o.show('online'); };
    this.place = placeCards($('larena'), k => this.room.setOpts({ arena: k })); $('larms').onclick = () => { const q = this.room.opts.rules; this.room.setOpts({ rules: { ...q, arms: (q.arms + 1) % ARMS.length } }); }; $('litems').onclick = () => this.room.setOpts({ items: !this.room.opts.items }); $('lrules').onclick = () => this.room.rumble ? o.setup({ get: () => this.room.opts.rumble, set: r => this.room.setOpts({ rumble: r }) }) : this.room.opts.mode === 'boss' ? this.room.setOpts({ boss: RIESE[(RIESE.indexOf(this.room.opts.boss) + 1) % RIESE.length] }) : o.rules({ get: () => this.room.opts.rules, set: r => this.room.setOpts({ rules: r }) }); $('lmode').onclick = () => this.room.setOpts({ mode: { duell: 'team', team: 'street', street: 'boss', boss: 'welt', welt: 'rumble' }[this.room.opts.mode] || 'duell' }); $('lbots').onclick = () => this.room.setOpts({ bots: BOTS[(BOTS.indexOf(this.room.opts.bots) + 1) % BOTS.length] }); $('lfair').onclick = () => this.room.setOpts({ fair: !this.room.opts.fair });
    for (const box of document.querySelectorAll('.emotes')) EMOTES.forEach((t, k) => { const b = el('button', '', box.closest('#m-lobby') ? t.split(' ')[0] : t); b.title = t; b.setAttribute('aria-label', t); b.onclick = () => this.room?.emote(k); box.append(b); });
  }
  get active() { return !!this.room; }
  wish() { if (this.want && this.room?.isHost && !this.room.live) this.room.setOpts(typeof this.want === 'string' ? { mode: this.want } : this.want); this.want = null; } // aus den Minispielen gekommen
  async go(code) {
    if (this.busy) return; if (code !== null && cleanCode(code).length !== 6) { $('oinfo').textContent = 'Der Code hat 6 Zeichen.'; return; }
    this.busy = true; $('oinfo').textContent = code === null ? 'Raum wird geöffnet …' : 'Verbinde …'; const o = this.o;
    const r = new Room({ status: t => { $('oinfo').textContent = t; }, update: () => this.draw(), world: p => o.world(p), match: i => o.match(i), gym: l => o.gym(l), hit: h => o.hit(h), bot: (id, h) => o.bot(id, h), note: t => o.toast(t), input: (p, m) => o.input(p, m), feed: (f, l) => o.feed(f, l), gun: (no, p, q) => o.gun(no, p, q), adopt: p => o.adopt(p), out: () => o.out(), emote: (n, t) => o.toast(`${n}: ${t}`), result: w => o.result(w), forfeit: w => o.forfeit(w), closed: t => { this.room = null; o.closed(); $('oinfo').textContent = t; o.show('online'); } }, o.version);
    this.room = r; this.picked = false;
    try { if (code === null) { await r.open(o.me()); this.wish(); } else await r.join(code, o.me()); $('oinfo').textContent = ''; if (!r.live) { if (code === null) o.show('lobby'); else o.joined(); } }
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
    $('lcode').textContent = r.code; $('lplayers').replaceChildren(...L.map(p => { const li = el('li', (p.id === r.me ? 'me' : '') + (r.ready.has(p.id) ? ' ok' : '')), c = el('b', '', p.name); c.style.color = ELEMENTS[p.el].light; c.dataset.i = p.id === 0 ? '👑' : ELEMENTS[p.el].icon; const st = r.away(p.id) ? ['💤', 'kurz weg'] : r.ready.has(p.id) ? ['✅', 'im Gym'] : ['⏳', 'wählt noch'], w = el('small', '', st[1]); w.dataset.i = st[0]; li.append(c, el('small', 'lv', p.typ ? `Kraft ${powerOf(p)}` : `Level ${p.level}`), w); if (team) { li.dataset.side = side(p); li.prepend(el('em', '', TEAMS[side(p)])); if (r.isHost && !r.live) { li.tabIndex = 0; li.setAttribute('role', 'button'); li.onclick = () => r.turn(p.id); } } return li; }), ...(team ? [0, 1].flatMap(t => Array.from({ length: 2 - r.players.filter(p => side(p) === t).length }, () => { const li = el('li', 'bot'); li.dataset.side = t; li.append(el('em', '', TEAMS[t]), el('b', '', 'Computer')); li.lastChild.dataset.i = '🤖'; return li; })) : []));
    $('ltree').hidden = !b; if (b) $('ltree').replaceChildren(...b.rounds.map((R, i) => { const d = el('div'); d.append(el('span', '', roundName(b, i))); R.forEach(m => { if (m.b === null && m.w !== null && i === 0) { d.append(el('p', 'done', name(m.a) + ' ist weiter')); return; } const now = nx && nx.a === m.a && nx.b === m.b && m.w === null, p = el('p', now ? 'now' : m.w !== null ? 'done' : ''); for (const [q, id] of [m.a, m.b].entries()) { if (q) p.append(' gegen '); p.append(el(m.w === id && id !== null ? 'b' : 'span', '', name(id))); } d.append(p); }); return d; }));
    const host = r.isHost, q = r.opts.rules, coop = r.coop, melee = r.rumble, Q = r.opts.rumble; $('lnum').textContent = melee ? `${n} von 8` : coop ? `${n} von 4 zusammen` : team ? '2 gegen 2' : `${n} von 8`; $('lwho').textContent = host ? '' : 'stellt der Gastgeber ein'; this.place(r.opts.arena, host && !coop); const welt = r.opts.mode === 'welt', boss = r.opts.mode === 'boss'; if (coop) $('lwho').textContent = welt ? 'die offene Welt hat ihre eigenen' : boss ? 'jeder Riese hat seine eigene' : 'der Straßenkampf hat seine eigenen'; $('lbots').hidden = !team; $('larms').hidden = $('litems').hidden = melee;
    for (const [k, i, t, v] of [['lmode', welt ? '🌀' : boss ? '👹' : melee ? '👑' : coop ? '🏙️' : team ? '🤝' : '🥊', 'Modus', welt ? TITEL : boss ? 'Boss-Kampf' : melee ? 'Kiez-Rumble' : coop ? 'Straßenkampf' : team ? '2 gegen 2' : '1 gegen 1'], ['lbots', FACE[r.opts.bots], 'Computer', LEVELS[r.opts.bots].name], ['larms', ARMS[q.arms][3], 'Waffen', ['Nur Fäuste', 'In der Arena', 'Eigene'][q.arms]], ['litems', '🥤', 'Dosen', r.opts.items ? 'An' : 'Aus'], ['lrules', boss ? '👹' : melee ? '🔧' : '⏱️', boss ? 'Riese' : melee ? 'Rumble einstellen' : 'Siege und Zeit', boss ? BOSSE[r.opts.boss].name : melee ? `${Q.total} dabei, ${Q.rounds} ${Q.rounds === 1 ? 'Runde' : 'Runden'}` : `${q.need} ${q.need === 1 ? 'Sieg' : 'Siege'}, ${q.time ? q.time + ' s' : 'ohne Uhr'}`], ['lfair', '⚖️', 'Stärke', r.opts.fair ? 'Alle gleich' : 'Level zählt']]) { $(k).dataset.i = i; $(k).replaceChildren(el('small', '', t), el('b', '', v)); $(k).disabled = !host || coop && !(welt ? ['lmode'] : boss ? ['lmode', 'lfair', 'lrules'] : ['lmode', 'lfair']).includes(k); }
    $('lstart').hidden = !host; $('lstart').disabled = !r.canStart; $('lfighter').hidden = !this.picked; $('lready').textContent = this.picked ? 'Ab ins Box-Gym' : 'Kämpfer wählen'; $('lready').dataset.i = this.picked ? '🥊' : '🥋';
    $('linfo').textContent = b?.champion !== null && b ? `${name(b.champion)} gewinnt das Turnier!` : `${n < 2 ? 'Schick deinen Freunden den Link. ' : ''}${melee ? `Jeder gegen jeden, der Letzte gewinnt. ${Q.total > n ? `${Q.total - n} Computer füllen auf. ` : ''}` : team ? `${host ? 'Tippe auf einen Namen: Team wechseln. ' : ''}` : coop ? `${welt ? 'Ihr geht zusammen in die offene Welt. Jeder behält sein eigenes Level.' : boss ? `Ihr kämpft zusammen gegen einen Riesen: ${BOSSE[r.opts.boss].name}.` : 'Ihr kämpft zusammen gegen die Bande.'} ${n > 4 ? 'Die ersten vier spielen, die anderen schauen zu. ' : ''}` : n > 2 ? `${n} Spieler: Das wird ein Turnier. ` : ''}${host ? 'Du startest den Kampf, wann du willst.' : 'Der Gastgeber startet den Kampf.'}`; this.o.drawn?.();
  }
}
