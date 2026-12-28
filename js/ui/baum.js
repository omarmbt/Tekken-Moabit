// Der Fähigkeiten-Baum als Bildschirm (#m-kraft): Techniken, Werte, Waffen und Sensei auf vier Reitern. Daten und Regeln: data/baum.js, die Prüfungen startet main.js.
import { TECHNIK, UEBUNG, MEISTER, FOLGE, stand, zielVon, testText } from '../data/baum.js';
import { WEISHEITEN, GUTES, SENSEI, bekannt } from '../data/weisheit.js';
import { cleanLook, WEAPONS } from '../data/looks.js';
import { wallet, store } from '../data/profile.js';
import { TITEL, RIESEN_NAMEN, titelVon, titelName, lieblingswaffe } from '../data/karriere.js';
import { powerOf } from '../data/power.js';
import { icon, werte } from './staerke.js';
const $ = id => document.getElementById(id), el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; };
const bar = v => { const u = el('u'), i = el('i'); i.style.transform = `scaleX(${v.toFixed(3)})`; u.append(i); return u; };
const TABS = { tech: 'Techniken', werte: 'Werte', waffen: 'Waffen', weise: 'Sensei', karriere: 'Karriere' };

export class Baum {
  constructor(on) { // on.fighter() = gewählter Kämpfer, on.probe(technik) startet die Prüfung
    this.on = on; this.tab = 'tech'; for (const [k, t] of Object.entries(TABS)) { const b = el('button', '', t); b.dataset.tab = k; b.onclick = () => { this.tab = k; this.offen = ''; this.draw(); }; $('ktabs').append(b); }
  }
  // sagt = Worte des Senseis nach einer Prüfung, sonst leer
  draw(sagt) {
    if (sagt !== undefined) { this.sagt = sagt; if (sagt) this.tab = 'tech'; } const f = this.on.fighter(), B = $('kbody'); if (!f.weg && ['tech', 'karriere'].includes(this.tab)) this.tab = 'werte'; $('kname').textContent = `${f.name}: ${f.level ? `Level ${f.level}, ` : ''}Kampfkraft ${powerOf(f)}`; $('kedit').hidden = !f.stats || this.tab !== 'werte';
    $('ktabs').querySelectorAll('button').forEach(b => { b.setAttribute('aria-pressed', b.dataset.tab === this.tab); b.hidden = ['tech', 'karriere'].includes(b.dataset.tab) && !f.weg; }); B.replaceChildren(...this[this.tab](f)); $('m-kraft').scrollTop = 0;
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
  // Karriere-Karte: was dieser Kämpfer erlebt hat, dazu Titel zum Tragen
  karriere(f) {
    const K = f.kar, hat = titelVon(f), w = lieblingswaffe(f), Z = el('div', 'big3'), R = el('div', 'tree'), T = el('div', 'tree titel'), b = el('button', '', 'Karte teilen'), row = el('div', 'row'); b.dataset.i = '📤'; row.append(b);
    for (const [n, t] of [[K.s, 'Siege'], [K.k, 'Kämpfe'], [K.best, 'beste Serie'], [K.kombo, 'beste Kombo']]) { const d = el('div'); d.append(el('b', '', n), el('span', '', t)); Z.append(d); }
    for (const [k, n] of Object.entries(RIESEN_NAMEN)) { const d = el('div', K.r[k] ? 'hat' : ''); d.append(el('b', '', n), el('small', '', K.r[k] ? `✓ ${K.r[k]}-mal besiegt` : 'Noch nicht besiegt')); R.append(d); }
    { const d = el('div'); d.append(el('b', '', 'Lieblingswaffe'), el('small', '', w ? `${WEAPONS[w].name}, ${K.w[w].toLocaleString('de-DE')} Treffer` : 'Noch keine Treffer')); R.prepend(d); }
    for (const [k, [n, info]] of Object.entries(TITEL)) { const da = hat.includes(k), an = da && f.look.titel === k, q = el('button', da ? 'hat' : ''); q.append(el('b', '', n), el('small', '', an ? '✓ Wird getragen' : da ? 'Antippen zum Tragen' : info)); q.disabled = !da; q.setAttribute('aria-pressed', an); q.onclick = () => { f.look = cleanLook({ ...f.look, titel: an ? '' : k }); store(); const y = $('m-kraft').scrollTop; this.draw(); $('m-kraft').scrollTop = y; }; T.append(q); }
    b.onclick = async () => { b.disabled = true; try { await this.on.share(await this.karte(f)); } catch { b.textContent = 'Das hat nicht geklappt'; } b.disabled = false; };
    return [Z, R, el('p', 'way', `Titel: ${hat.length} von ${Object.keys(TITEL).length}`), el('p', 'hint', 'Deinen Titel sehen alle beim Einlauf, auch deine Freunde online.'), T, row];
  }
  async karte(f) { // Bild zum Verschicken, gemalt im Browser
    const c = document.createElement('canvas'), x = c.getContext('2d'), K = f.kar, w = lieblingswaffe(f), F = (s, t, px, py, col = '#fff3dc', al = 'left', max = 900) => { x.font = `italic 900 ${s}px "Barlow Condensed", sans-serif`; x.textAlign = al; x.fillStyle = col; x.fillText(t, px, py, max); }; c.width = 1080; c.height = 1350;
    const img = new Image(); img.src = await this.on.portrait(f.look, 720); await img.decode(); x.fillStyle = '#17121f'; x.fillRect(0, 0, 1080, 1350); x.drawImage(img, 0, 0, 720, 600, 0, 0, 1080, 900);
    const g = x.createLinearGradient(0, 420, 0, 900); g.addColorStop(0, 'rgba(23,18,31,0)'); g.addColorStop(.85, '#17121f'); x.fillStyle = g; x.fillRect(0, 420, 1080, 930); x.fillStyle = '#ffd21f'; x.fillRect(0, 0, 1080, 14); x.fillRect(0, 1336, 1080, 14);
    F(44, 'TEKKEN-MOABIT', 60, 80, '#ffd21f'); F(180, f.name, 60, 850); F(54, [titelName(f.look.titel), `Level ${f.level}`, `Kampfkraft ${powerOf(f)}`].filter(Boolean).join(' · '), 64, 920, '#ffd21f', 'left', 960);
    [[K.s, 'Siege'], [K.k, 'Kämpfe'], [K.best, 'beste Serie'], [K.kombo, 'beste Kombo']].forEach(([n, t], i) => { F(104, n, 64 + i * 245, 1060, '#fff3dc', 'left', 225); F(36, t, 66 + i * 245, 1102, '#b9b0c8', 'left', 225); });
    F(44, `Lieblingswaffe: ${w ? WEAPONS[w].name : 'noch keine'}`, 64, 1190); const r = Object.entries(RIESEN_NAMEN).filter(([k]) => K.r[k]).map(q => q[1]); F(44, `Besiegte Riesen: ${r.join(', ') || 'noch keine'}`, 64, 1250); F(44, `Titel: ${titelVon(f).length} von ${Object.keys(TITEL).length}`, 64, 1310);
    return new File([await new Promise(ok => c.toBlob(ok, 'image/jpeg', .9))], `${f.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'kaempfer'}-karte.jpg`, { type: 'image/jpeg' });
  }
}
