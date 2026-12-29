// Sprüche des Ansagers als kleine Sprechblase. Selten, kurz, nie über den Kämpfern, den Knöpfen oder anderen Meldungen.
import { LINES } from '../data/sprueche.js';
import { ELEMENTS, mixName } from '../data/elements.js';
import { ART_NAMES, FIN_NAMES } from '../data/moves.js';
import { FIGHTERS } from '../data/fighters.js';
import { teamOf } from '../sim/fight.js';
const $ = id => document.getElementById(id), GAP = 5.5, SHOW = 2.3, B = document.body.classList;
export class Kommentar {
  constructor() { this.last = {}; this.reset(); }
  reset() { this.next = null; this.left = 0; this.rest = 0; this.told = []; $('speech').hidden = true; }
  pick(k) { const L = LINES[k]; let i = Math.floor(Math.random() * L.length); if (i === this.last[k]) i = (i + 1) % L.length; this.last[k] = i; return L[i]; }
  // w = Wichtigkeit: Wichtiges ersetzt Wartendes, 9 kommt sofort. wait = Sekunden bis zum Spruch
  say(k, w, { a = '', b = '', s = '', n = '' } = {}, wait = .25) { if (this.next && this.next.w > w || w < 9 && this.rest > 0 && w < 5) return; this.next = { w, wait, text: this.pick(k).replaceAll('{a}', a).replaceAll('{b}', b).replaceAll('{s}', s).replaceAll('{n}', n), old: 3.5 }; }
  event(e, s) {
    const f = s.f[e.who], T = s.f[e.to ?? 1 - e.who], name = q => q && FIGHTERS[q.id]?.name || '', N = { a: name(f), b: name(T) };
    if (e.type === 'show') { this.reset(); this.say('welcome', 9, {}, 1.1); } else if (e.type === 'entry') { this.left = 0; this.say('entry', 9, { a: N.a }, .3); }
    else if (e.type === 'round') { this.next = null; this.left = 0; this.told = []; }
    else if (e.type === 'fin') this.say('fin', 9, { ...N, s: FIN_NAMES[e.w] }, 1.2);
    else if (e.type === 'cine' && e.fin) { this.next = null; } // der Satz kommt nach dem letzten Schlag
    else if (e.type === 'cine') { this.say((e.level === 3 || e.art) && Math.random() < .5 ? 'level3' : e.id, 4 + e.level, { ...N, s: e.art ? ART_NAMES[e.art] : ELEMENTS[e.id].moves[e.level - 1] }, .1); } // die Blase wartet, bis die Szene vorbei ist
    else if (e.type === 'team') this.say('team', 8, { ...N, s: mixName(e.id, e.id2) }, .1);
    else if (e.type === 'hit') { if (e.ko) { if (s.f.length < 3 || s.f.every((q, i) => teamOf(i) !== teamOf(e.to ?? 1 - e.who) || q.hp <= 0)) this.say('ko', 8, N, 1.5); } else if (e.combo === 5 || e.combo === 7) this.say('combo', 4, { ...N, n: e.combo }); else if (T && T.hp > 0 && T.hp < T.maxHp * .2 && !this.told[e.to ?? 1 - e.who]) { this.told[e.to ?? 1 - e.who] = true; this.say('low', 4, N); } }
    else if (e.type === 'evade') { if (e.perfect) this.say('evade', 3, N); } else if (e.type === 'parry') this.say('parry', 3, N); else if (e.type === 'break') this.say('break', 3, N); else if (e.type === 'rage') this.say('rage', 5, N);
    else if (e.type === 'duel') this.say('duel', 6, N, .1); else if (e.type === 'wbreak') this.say('wbreak', 3, N); else if (e.type === 'grab') this.say('grab', 1, N); else if (e.type === 'power') this.say('power', 3, N); else if (e.type === 'time') this.say('time', 7, N, .8);
    else if (e.type === 'match') this.say('win', 9, { a: s.f.length > 2 ? ['Team Rot', 'Team Blau'][e.winner] : name(s.f[e.winner]) }, .3);
  }
  nature(k) { if (LINES[k] && Math.random() < .3) this.say(k, 2, {}, .8); } // Ereignisse der Natur-Arenen, unwichtiger als der Kampf
  // crew aus view.js: der Ansager trägt die Blase, wenn man ihn sieht, sonst steht sie oben im Hintergrund
  update(dt, s, view, on) {
    const E = $('speech'), C = view.crew; if (!on || !C?.live) { if (!E.hidden || this.next) this.reset(); if (C) C.talk = false; return; }
    if (C.dodged) { C.dodged = ''; if (Math.random() < .5) this.say('ref', 2, {}, .5); }
    this.rest -= dt; this.left -= dt; const q = this.next, quiet = B.contains('gag') || B.contains('cine') || B.contains('replay') || $('eff').classList.contains('show') || $('ko').classList.contains('show');
    if (q && (q.wait -= dt) <= 0 && !quiet && (this.rest <= 0 || q.w >= 9)) { this.next = null; E.textContent = q.text; E.hidden = false; E.classList.remove('pop'); void E.offsetWidth; E.classList.add('pop'); this.left = SHOW + q.text.length * .02; this.rest = GAP; this.x = null; }
    else if (q && q.wait < 0 && !B.contains('cine') && (q.old -= dt) < 0) this.next = null;
    if (this.left <= 0 && !E.hidden) E.hidden = true; C.talk = !E.hidden; if (E.hidden) return; E.classList.toggle('off', B.contains('gag') || B.contains('cine') || B.contains('replay'));
    // Neben dem Kopf des Ansagers, möglichst nach außen, weg von den Kämpfern. Ist er nicht im Bild: oben in der Mitte
    const W = innerWidth, H = innerHeight, p = C.head(view.cam), w = E.offsetWidth, h = E.offsetHeight, wide = B.contains('intro'), stage = wide && C.host.act !== 'zeigt' && C.host.act !== 'jubelt', seen = p && p.x > .02 && p.x < .98 && p.y > .02 && p.y < .6 && (stage || !wide), lo = W * (wide ? .03 : .27), hi = W * .96, top = wide ? 14 : 62, gap = H * (stage ? .13 : .06);
    const px = seen ? p.x * W : W / 2, left = px - gap - w, right = px + gap, side = !seen ? '' : stage || (px < W / 2 || right + w > hi) && left > lo ? 'l' : right + w <= hi ? 'r' : '', x = side === 'l' ? Math.max(lo, left) : side ? Math.max(lo, right) : Math.max(lo, Math.min(hi - w, px - w / 2)), y = side ? Math.max(top, Math.min(H * (stage ? .5 : .28), p.y * H + H * (stage ? .1 : .05) - h / 2)) : top;
    const k = this.x == null || side !== this.side ? 1 : 1 - Math.exp(-dt * 10); this.side = side; this.x = k === 1 ? x : this.x + (x - this.x) * k; this.y = k === 1 ? y : this.y + (y - this.y) * k; E.dataset.side = side; E.style.transform = `translate(${Math.round(this.x)}px, ${Math.round(this.y)}px)`;
  }
}
