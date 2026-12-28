// Der Fähigkeiten-Baum als Bildschirm (#m-kraft): Techniken, Werte, Waffen und Sensei auf vier Reitern. Daten und Regeln: data/baum.js, die Prüfungen startet main.js.
import { TECHNIK, UEBUNG, MEISTER, FOLGE, stand, zielVon, testText } from '../data/baum.js';
import { WEISHEITEN, GUTES, SENSEI, bekannt } from '../data/weisheit.js';
import { WEAPONS } from '../data/looks.js';
import { wallet, store } from '../data/profile.js';
import { powerOf } from '../data/power.js';
import { icon, werte } from './staerke.js';
const $ = id => document.getElementById(id), el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; };
const bar = v => { const u = el('u'), i = el('i'); i.style.transform = `scaleX(${v.toFixed(3)})`; u.append(i); return u; };
const TABS = { tech: 'Techniken', werte: 'Werte', waffen: 'Waffen', weise: 'Sensei' };

export class Baum {
  constructor(on) { // on.fighter() = gewählter Kämpfer, on.probe(technik) startet die Prüfung
    this.on = on; this.tab = 'tech'; for (const [k, t] of Object.entries(TABS)) { const b = el('button', '', t); b.dataset.tab = k; b.onclick = () => { this.tab = k; this.offen = ''; this.draw(); }; $('ktabs').append(b); }
  }
  // sagt = Worte des Senseis nach einer Prüfung, sonst leer
  draw(sagt) {
    if (sagt !== undefined) { this.sagt = sagt; if (sagt) this.tab = 'tech'; } const f = this.on.fighter(), B = $('kbody'); if (!f.weg && this.tab === 'tech') this.tab = 'werte'; $('ktitle').textContent = `${f.name}: ${f.level ? `Level ${f.level}, ` : ''}Kampfkraft ${powerOf(f)}`; $('kedit').hidden = !f.stats || this.tab !== 'werte';
    $('ktabs').querySelectorAll('button').forEach(b => { b.setAttribute('aria-pressed', b.dataset.tab === this.tab); b.hidden = b.dataset.tab === 'tech' && !f.weg; }); B.replaceChildren(...this[this.tab](f)); $('m-kraft').scrollTop = 0;
  }
  tech(f) {
    const out = [], ziel = zielVon(f), q = ziel && stand(f, ziel); if (this.sagt) out.push(this.rede(this.sagt)); if (!ziel) out.push(this.rede('Ich kann dir nichts mehr beibringen. Jetzt bist du dran, anderen zu helfen.'));
    if (ziel) { // Das eine Ziel ganz groß, mit genau dem, was noch fehlt
      const T = TECHNIK[ziel], c = el('div', 'ziel v-' + T.stat), h = el('b'), L = el('ol'); h.append(icon(T.stat), T.name); c.append(el('small', '', 'Dein Ziel'), h, el('span', '', T.info));
      const vor = (T.nach || []).filter(k => !f.weg.tech.includes(k)), li = (ok, t) => { const e = el('li', ok ? 'got' : '', t); L.append(e); }; li(f.level >= T.level, `Level ${T.level} erreichen${f.level < T.level ? ` (du bist ${f.level})` : ''}`); if (T.nach) li(!vor.length, vor.length ? `Zuerst lernen: ${vor.map(k => TECHNIK[k].name).join(', ')}` : 'Alle Techniken davor gelernt');
      li(q.have >= q.n, `${q.n}-mal ${UEBUNG[T.ueb[0]]}: ${q.have} von ${q.n}`); li(false, `Prüfung beim Sensei: ${testText(T.test)}`); c.append(L, bar(q.part)); if (q.bereit) { const b = el('button', 'big', 'Zur Prüfung'); b.dataset.i = '🧙'; b.onclick = () => { this.sagt = ''; this.on.probe(ziel); }; c.append(b); } out.push(c);
    }
    const W = el('div', 'tree'); for (const [k, T] of Object.entries(TECHNIK)) { const s = stand(f, k), b = el('button', `v-${T.stat} ${s.hat ? 'hat' : s.bereit ? 'bereit' : ''}`), h = el('b'); h.append(icon(T.stat), T.name); b.append(h, el('small', '', s.hat ? '✓ ' + T.info : s.bereit ? 'Bereit für die Prüfung!' : `Ab Level ${T.level} · ${s.have} von ${s.n}`)); if (!s.hat) b.append(bar(s.part)); b.setAttribute('aria-pressed', k === ziel); b.onclick = () => { if (s.hat) return; f.weg.ziel = k; store(); this.sagt = ''; this.draw(); }; W.append(b); }
    out.push(el('p', 'hint', 'Tippe an, was du als Nächstes lernen willst. Üben zählt in jedem Kampf und im Training. Online gegen andere wirken Techniken nicht, dort bleibt es fair.'), W); return out;
  }
  rede(t) { const d = el('div', 'rede'); d.append(el('b', '', SENSEI), el('span', '', t)); return d; }
  werte(f) { return werte(f); }
  waffen() {
    const M = wallet.meister, W = el('div', 'tree'); for (const w in FOLGE) { const n = Math.min(MEISTER, M[w]), ok = n >= MEISTER, b = el('div', ok ? 'hat' : ''), h = el('b', '', WEAPONS[w].name); b.append(h, el('small', '', ok ? `✓ ${FOLGE[w]}: viermal Schlag` : `${n} von ${MEISTER} Treffern`)); if (!ok) b.append(bar(n / MEISTER)); W.append(b); }
    return [el('p', 'hint', `Triffst du ${MEISTER}-mal mit einer Waffe, bekommst du eine neue Folge damit: Schlag, Schlag, Schlag, Schlag. Das gilt für alle deine Kämpfer, nur nicht online gegen andere.`), W];
  }
  weise() { // hier spricht nur der Sensei: der neueste Satz groß, die älteren darunter
    const n = bekannt(wallet.gut), L = el('div', 'sprueche'); for (const t of WEISHEITEN.slice(0, Math.max(0, n - 1)).reverse()) L.append(el('p', '', t));
    return [this.rede(n ? WEISHEITEN[n - 1] : 'Hilf jemandem, dann komm wieder zu mir.'), el('p', 'hint', `Hilf einem Freund auf oder reich nach einem Sieg gegen den Computer die Hand. Dann sagt dir der Sensei etwas Neues. Die ersten ${GUTES.proTag} guten Taten am Tag bringen je ${GUTES.taler} Taler und Erfahrung.`), ...(n > 1 ? [el('p', 'way', 'Das hat er dir schon gesagt'), L] : [])];
  }
}
