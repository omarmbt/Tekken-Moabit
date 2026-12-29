// Geheime Pistole, ein Gag nur für den Besitzer: unauffälliger Knopf, Sprechblase der Szene und der versteckte Bildschirm zum Einrichten (fünfmal auf „Einstellungen“ tippen).
// Wer sie ziehen darf, steht in net/pistole.js, was dann passiert, in GAG (fight.js).
import { Pistole, checkProof, matchText, newSalt } from '../net/pistole.js';
import { GAG } from '../sim/fight.js';
import { FIGHTERS } from '../data/fighters.js';
import { opt, buzz } from './settings.js';
const $ = id => document.getElementById(id), B = document.body.classList;
export const SAY = ['Was bringt dir dein Kampfsport, wenn ich ’ne Scharfe ziehe?', 'Auf der Straße ist das anders!', 'Hä?! Wie geht das denn?'];

export class Notfall {
  // o: show(bildschirm), fire() = Taste drücken
  constructor(o) {
    this.o = o; this.p = new Pistole(); this.salt = newSalt(); this.late = []; this.can = false; $('optgun').hidden = !this.p.mine; let n = 0, last = 0;
    $('m-options').querySelector('h2').addEventListener('click', () => { const t = Date.now(); n = t - last < 900 ? n + 1 : 1; last = t; if (n >= 5) { n = 0; this.draw(); o.show('geheim'); } });
    $('hmake').onclick = () => { if (!this.p.create()) { $('hinfo').textContent = 'Dieser Browser speichert nichts. Im privaten Modus geht es nicht.'; return; } this.draw(); };
    $('hcopy').onclick = async () => { try { await navigator.clipboard.writeText(this.p.code); $('hinfo').textContent = 'Code kopiert.'; } catch { $('hinfo').textContent = 'Kopieren geht hier nicht. Halte den Finger auf den Code und kopiere ihn von Hand.'; } };
    $('notfall').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.fire(); }); addEventListener('keydown', e => { if (e.code === 'KeyP' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && B.contains('playing')) this.fire(); });
  }
  fire() { if (this.can && opt.gun) this.o.fire(); }
  draw() {
    const { code, mine } = this.p; $('hmake').hidden = !!code; $('hcopy').hidden = $('hcode').hidden = !code || mine; $('hcode').textContent = code; $('hinfo').textContent = '';
    $('htext').textContent = mine ? 'Dieses Gerät ist freigeschaltet. Den Knopf schaltest du in den Einstellungen an und aus. Im Online-Kampf ist er der kleine blasse Punkt rechts am Rand, am PC die Taste P.' : code ? 'Das ist der Freischalt-Code dieses Geräts. Du darfst ihn verschicken, er verrät nichts. Der geheime Schlüssel dazu bleibt hier auf dem Gerät. Eingetragen wird der Code vom Besitzer des Spiels.' : 'Hier entsteht ein geheimer Schlüssel für dieses Gerät. Freigeschaltet wird nur der Besitzer des Spiels.';
  }
  // Neuer Online-Kampf: wer darf, unterschreibt ihn für die anderen. Nachweise der anderen können schon vorher da sein.
  async match(net, room, info) {
    this.net = net; this.room = room; this.info = info; this.can = false; const late = this.late; this.late = []; for (const [no, p, q] of late) this.proof(no, p, q);
    if (!this.p.mine || net.local < 0 || net.coop || net.melee) return; const q = await this.p.prove(matchText(room.code, info, net.local, room.me, this.salt)); if (this.net !== net) return; net.ses.guns.add(net.local); room.gun(net.local, q); this.can = true;
  }
  async proof(no, p, q) {
    const N = this.net; if (!N || N.no !== no || N.over) { this.late = [...this.late.slice(-7), [no, p, q]]; return; } if (N.coop || N.ses.own.has(p) || N.ses.guns.has(p) || !N.ses.inputs[p]) return;
    const tried = N.tried ||= {}; if ((tried[p] = (tried[p] || 0) + 1) > 3) return; if (await checkProof(q, matchText(this.room.code, this.info, p, this.room.me, this.salt))) N.ses.guns.add(p);
  }
  // Wer gleich getroffen wird, sieht nur noch den Ausweichknopf und einen Satz dazu. Einmal pro Kampf klappt es (duck in fight.js).
  // Alle anderen und der Schütze lesen unten in einem Satz, was gerade passiert.
  dodge(q, me, s) {
    const n = i => (FIGHTERS[s.f[i].id] || FIGHTERS.riko).name, wer = me ? 'dich' : q ? n(q.to) : '', satz = !q ? '' : q.t < 20 ? '' : q.t < GAG.draw ? `${n(q.who)} weicht allen Schlägen aus` : q.t < GAG.say2 ? `${n(q.who)} zieht eine Pistole!` : q.t < GAG.shot ? `${n(q.who)} zielt auf ${wer}!` : q.t < GAG.shot + 40 ? '' : q.miss ? me ? 'Weggeduckt! Nichts passiert' : `${wer} hat sich weggeduckt!` : me ? 'Getroffen! Du hast kaum noch Leben' : `Getroffen! ${wer} hat kaum noch Leben`;
    const on = !!q && me && q.can && q.t >= GAG.say2 && q.t < GAG.shot + 40, E = $('gagtip'), k = !on ? '' : q.miss ? 'gut' : q.at ? 'früh' : q.t >= GAG.shot ? 'spät' : q.t >= GAG.cue ? 'jetzt' : 'warte', key = k || satz; if (this.tip === key) return; this.tip = key;
    B.toggle('gagme', on && !q.at); B.toggle('gagnow', k === 'jetzt'); E.hidden = !key; if (!on) E.textContent = satz; else E.textContent = { gut: 'Weggeduckt!', früh: 'Zu früh!', spät: 'Zu spät!', jetzt: 'Jetzt!', warte: B.contains('keyboard') ? 'Es blitzt? Drück C!' : 'Es blitzt? Weich aus!' }[k]; if (k === 'jetzt') buzz(30);
  }
  // Jedes Bild: Knopf und Sprechblase
  update(s, view, net, playing) {
    const on = playing && this.can && opt.gun && net === this.net && !net?.over && s.phase === 'fight' && !s.gag; if ($('notfall').hidden === on) $('notfall').hidden = !on;
    const q = playing || net ? s.gag : null; if (B.contains('gag') !== !!q) B.toggle('gag', !!q); this.dodge(q, playing && net && q?.to === net.local, s); const n = !q ? -1 : q.miss && q.t > GAG.shot + 40 && q.t < GAG.end - 4 ? 2 : q.t >= GAG.say2 && q.t < GAG.shot - 6 && !q.miss ? 1 : q.t >= GAG.say && q.t < GAG.say2 - 10 ? 0 : -1, E = $('gagsay');
    if (this.said !== n) { this.said = n; E.hidden = n < 0; if (n >= 0) { E.textContent = SAY[n]; E.classList.remove('pop'); void E.offsetWidth; E.classList.add('pop'); } } if (n < 0) return;
    const h = view.views[q.who].nodes.hd.getWorldPosition(view.v), p = h.project(view.cam), W = innerWidth, H = innerHeight, w = E.offsetWidth, x = (p.x + 1) / 2 * W, y = (1 - p.y) / 2 * H, f = s.f[q.who], fwd = f.fx * view.fx.rx + f.fz * view.fx.rz > 0, left = n === 1 ? !fwd : fwd, X = left ? x - w - H * .16 : x + H * .16; // erst hinter seinem Kopf, damit man die Pistole sieht, dann unten neben ihm
    E.dataset.side = left ? 'l' : 'r'; E.style.transform = `translate(${Math.round(Math.max(W * .04, Math.min(W * .96 - w, X)))}px, ${Math.round(Math.max(H * .13, Math.min(H * .7, n === 1 ? H * .68 : y - E.offsetHeight / 2)))}px)`;
  }
}
