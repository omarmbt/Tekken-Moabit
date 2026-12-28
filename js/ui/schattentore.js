// Schattentore, die offene Welt: Bildschirm im Hauptmenü, Gespräche, kleine Karte, Speichern. Regeln in sim/welt.js, Daten in data/welt.js, Grafik in render/stadt.js.
import { wallet, store } from '../data/profile.js';
import { FIGHTERS } from '../data/fighters.js';
import { ELEMENTS } from '../data/elements.js';
import { TITEL, STADT, HAEUSER, PLAETZE, LAGER, NURI, TORE, STUFEN, KOENNEN, PUNKT_MAX, SCHATTEN, SPAETI, cleanWelt, zusammen, freiePunkte, levelOf, rangOf } from '../data/welt.js';
import { torOffen, torDran, zielOrt, inStadt, wachsen } from '../sim/welt.js';
const $ = id => document.getElementById(id), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; if (t === 'button') e.type = 'button'; return e; };
const ICON = { kraft: '💪', leben: '❤️', tempo: '👟', energie: '🔋' }, LOHN = { neu: 40, alt: 10, level: 5 }; // Taler

export class Schattentore {
  // o: konto, view, sound, hud, toast, state() -> laufender Zustand, me(), online(), start(), friends(), join(), weiter(), name()
  constructor(o) {
    this.o = o; this.live = false; this.reden = []; this.satz = null; this.t = 0; this.n = 0; this.basis = null; this.sent = 0;
    $('wgo').onclick = () => this.live ? o.weiter() : o.start(); $('wfriends').onclick = () => o.friends(); $('wjoin').onclick = () => o.join(); $('wreset').onclick = () => { for (const k in KOENNEN) wallet.welt.pkt[k] = 0; this.punkte(); };
    $('wstory').onclick = () => { const b = $('wbook'); b.hidden = !b.hidden; if (!b.hidden) { this.buch(); b.scrollIntoView({ block: 'nearest' }); } }; $('talk').onclick = () => { if (this.satz) this.satz.t = 1e9; };
    this.map = $('wmap'); this.grund = null;
  }
  // Die gemeinsame Welt: mein Eintrag und die der Freunde
  welt() { return zusammen(wallet.welt, this.o.konto.welten()); }

  // ---- Während man in der Welt ist ----
  begin(s) { this.live = true; this.basis = { ...wallet.welt, zu: { ...wallet.welt.zu } }; this.reden = []; this.satz = null; $('talk').hidden = true; this.n = 0; this.ruhe = 0; this.zuletzt = ''; this.bar = null; this.gaeste = null; document.body.classList.add('welt'); this.war = this.kampf = undefined; this.o.view.stock(['huscher', 'klinge', 'glut', 'brocken'].map(id => ({ id, el: SCHATTEN[id].el, w0: SCHATTEN[id].waffe }))); }
  end() { if (!this.live) return; this.save(true); this.live = false; this.reden = []; this.satz = null; $('talk').hidden = true; document.body.classList.remove('welt', 'draussen'); this.o.view.guests([], 0); }
  // Mein Anteil: Erfahrung ganz, Licht wird in der Gruppe geteilt
  save(jetzt) {
    const s = this.o.state(), q = s?.q, me = this.o.me(), B = this.basis; if (!q?.welt || me < 0 || me >= q.n) return; const w = wallet.welt; w.xp = Math.max(w.xp, q.xp[me]); w.licht = B.licht + Math.floor(q.neu / q.n) + (me < q.neu % q.n ? 1 : 0); w.stufe = Math.max(w.stufe, q.stufe); w.siege = B.siege + q.kills; wallet.welt = cleanWelt(w); store();
    if (jetzt || Date.now() - this.sent > 90000) { this.sent = Date.now(); this.eintragen(); }
  }
  eintragen() { const f = this.o.fighter(); this.o.konto.welt(wallet.welt, f.look, f.el); }
  sag(L) { this.reden.push(...L); if (!this.satz) this.naechster(); }
  naechster() { const r = this.reden.shift(); this.satz = r ? { r, t: 0, dauer: 1.5 + r[1].length * .052 } : null; const T = $('talk'); T.hidden = !r; if (!r) { if (this.ziel) { this.ziel = false; this.zielBanner(); } return; } const wer = r[0]; $('twho').textContent = wer; $('twho').hidden = !wer; T.classList.toggle('boese', !!wer && wer !== 'NURI'); $('tsay').textContent = r[1]; T.classList.remove('neu'); void T.offsetWidth; T.classList.add('neu'); this.o.sound.play({ type: 'ui' }); }
  zielBanner() { const q = this.o.state().q; if (q?.welt) this.o.hud.note('Neues Ziel: ' + STUFEN[q.stufe].ziel, true, true); }
  event(e, s) {
    if (!this.live || !s.q?.welt) return; const q = s.q, me = this.o.me(), h = this.o.hud;
    if (e.type === 'stufe') { const S = STUFEN[e.n]; if (e.erst && e.n) { this.sag([['NURI', e.n === STUFEN.length - 1 ? 'Da bist du ja! Der Kiez ist hell, aber die Tore flackern noch.' : 'Gut, dass du wieder da bist. Weiter geht es!']]); this.ziel = true; } else { this.sag(S.sagt); this.ziel = true; } if (!e.erst) this.save(true); }
    else if (e.type === 'wlevel') { if (e.who === me) { h.banner(`Level ${e.n}!`, '#ffd21f'); wallet.coins += LOHN.level; this.save(); this.o.toast(rangOf(e.n) !== rangOf(e.n - 1) ? `Neuer Rang: ${rangOf(e.n)}!` : 'Ein Punkt zu verteilen: tippe auf Menü'); this.o.sound.play({ type: 'level' }); } else h.note(`${this.name(s, e.who)} ist jetzt Level ${e.n}`, true, true); }
    else if (e.type === 'funke') this.o.sound.play({ type: 'count' });
    else if (e.type === 'herz' && e.who === me) { h.note('Leben zurück!', true); this.o.sound.play({ type: 'coin' }); }
    else if (e.type === 'torauf') { h.banner(TORE[e.n].name, TORE[e.n].farbe); this.o.sound.play({ type: 'show' }); }
    else if (e.type === 'torzu') {
      const T = TORE[e.n]; h.banner(e.neu ? 'Tor geschlossen!' : 'Geschafft!', T.farbe); if (!wallet.welt.zu[T.id] && me >= 0) wallet.welt.zu[T.id] = { at: Math.floor(Date.now() / 1000), von: this.o.name() };
      if (me >= 0) { wallet.coins += e.neu ? LOHN.neu : LOHN.alt; this.o.toast(`+${e.neu ? LOHN.neu : LOHN.alt} Taler`); this.save(true); } this.o.sound.play({ type: 'level' });
    } else if (e.type === 'arrive' && e.boss && torDran(q) === 3 && q.tor === 3) this.sag([['TÜRSTEHER', 'Ich hab gesagt: heute nicht.']]);
    else if (e.type === 'beaten') this.sag([['NURI', 'Ich hab dich zurück ins Licht gezogen. Deine Erfahrung bleibt dir. Verteil deine Punkte und versuch es noch einmal!']]);
  }
  name(s, i) { return (FIGHTERS[s.f[i].id] || FIGHTERS.riko).name; }
  step() { if (++this.n % 600 === 0) this.save(); } // einmal je Schritt

  // Je Bild: Anzeige oben, Gespräch, Karte, Leute am Lager
  draw(s, dt) {
    const q = s.q, me = Math.max(0, this.o.me()), S = STUFEN[q.stufe], stadt = inStadt(s); this.ruhe = this.o.view.ruhig ? this.ruhe + dt : 0;
    if (this.satz && (this.satz.t += dt) > this.satz.dauer) this.naechster();
    const L = levelOf(q.xp[me]), rest = stadt ? 0 : q.reihe.length + s.f.filter((f, i) => i >= q.n && !f.out && f.hp > 0).length, a = stadt ? S.ziel : TORE[q.tor].name, frei = freiePunkte({ xp: q.xp[me], pkt: this.o.online() ? q.pkt[me] : wallet.welt.pkt });
    const b = stadt ? S.art === 'jagd' ? `${q.zahl} von ${S.n}` : S.art === 'licht' ? `${Math.min(S.n, q.licht)} von ${S.n} Licht` : S.art === 'ende' ? `${q.licht} Licht` : S.art === 'tor' ? `${TORE[S.tor].ort} · ab Level ${TORE[S.tor].lv}` : '' : q.phase === 'sieg' ? 'Tor geschlossen' : rest === 1 ? 'nur noch der Wächter' : `noch ${rest} Schatten${q.n < 2 && q.lives ? ' · ❤️❤️' : ''}`;
    const text = [a, b, L.lv, frei].join('|'); if (this.zuletzt !== text) { this.zuletzt = text; $('mname').textContent = a; $('minfo').textContent = b; $('wlv').textContent = `Level ${L.lv}${frei > 0 ? ` · ${frei} ${frei === 1 ? 'Punkt' : 'Punkte'}` : ''}`; } const u = (L.rest / L.ziel).toFixed(3); if (this.bar !== u) { this.bar = u; $('wxp').style.transform = `scaleX(${u})`; }
    const kampf = stadt && !this.o.view.ruhig; if (this.kampf !== kampf) { this.kampf = kampf; document.body.classList.toggle('wkampf', kampf); } if (this.war !== stadt) { this.war = stadt; document.body.classList.toggle('draussen', stadt); } if (!stadt) { this.o.view.guests([], dt); return; }
    if (this.n - (this.mapN ?? -9) > 5 || this.n < this.mapN) { this.mapN = this.n; this.karte(s, me); } this.leute(s, me, dt);
  }
  // Nuri steht immer am Späti. Freunde, die gerade nicht da sind, stehen als Lichtgestalt daneben: Ihr Eintrag ist ja in derselben Welt.
  leute(s, me, dt) {
    const f = s.f[me], nah = Math.hypot(f.x - LAGER.x, f.z - LAGER.z) < 32, G = !nah ? [] : this.gaeste ||= [{ id: 900, key: 'nuri', name: 'NURI', look: NURI.look, el: NURI.el, x: SPAETI.x + 1.9, z: SPAETI.z + .3 }, ...this.o.konto.welten().filter(w => w.look && !s.f.slice(0, s.q.n).some((_, i) => this.name(s, i) === w.name)).slice(0, 3).map((w, i) => ({ id: 901 + i, key: w.name + w.el, name: `${w.name} · Level ${levelOf(w.xp).lv}`, look: w.look, el: w.el, x: LAGER.x + [-3.4, 3.4, -5][i], z: LAGER.z + [-1.9, -1.9, .6][i], geist: true }))];
    const T = this.steh ||= { state: 'idle', sf: 0, y: 0, vx: 0, vy: 0, vz: 0, hp: 1000, energy: 0, power: 0, rage: 0, jumps: 1, weapon: 'faust', move: null, hitLevel: 'high', stun: 0 };
    this.o.view.guests(G.map(g => { const d = Math.hypot(f.x - g.x, f.z - g.z) || 1, w = d < 9; return { ...g, f: { ...T, x: g.x, z: g.z, fx: w ? (f.x - g.x) / d : 0, fz: w ? (f.z - g.z) / d : 1 } }; }), dt); this.tags = G.map(g => ({ x: g.x, y: 0, z: g.z, text: g.name, cls: g.geist ? 'fern' : 'nuri', top: 124 }));
    if (Math.random() < dt * 6) for (const g of G) if (g.geist) this.o.view.fx.glow(g.x + Math.random() - .5, .3 + Math.random() * 1.5, g.z, .5, ELEMENTS[g.el].light, .5, 3);
  }
  // Kleine Karte. Der Plan der Stadt wird einmal gezeichnet, danach nur noch die Punkte.
  karte(s, me) {
    const c = this.map.getContext('2d'), W = this.map.width, H = this.map.height, X = x => (x + STADT.x) / (2 * STADT.x) * W, Z = z => (z + STADT.z + 5) / (2 * STADT.z + 5) * H, q = s.q, box = (g, r) => g.fillRect(X(r.x0), Z(r.z0), X(r.x1) - X(r.x0), Z(r.z1) - Z(r.z0));
    if (!this.grund) { const o = this.grund = document.createElement('canvas'); o.width = W; o.height = H; const g = o.getContext('2d'); g.fillStyle = '#565470'; g.fillRect(0, 0, W, H); g.fillStyle = '#2f5fa8'; g.fillRect(0, 0, W, Z(-STADT.z)); g.fillStyle = '#1c1930'; HAEUSER.forEach(r => box(g, r)); for (const [k, col] of [['park', '#3f6a4a'], ['hof', '#6e6460'], ['bolzplatz', '#2f6fd0'], ['baustelle', '#8f7650']]) { g.fillStyle = col; box(g, PLAETZE[k]); } }
    c.drawImage(this.grund, 0, 0); const dot = (x, z, r, col, rand) => { c.beginPath(); c.arc(X(x), Z(z), r, 0, 7); c.fillStyle = col; c.fill(); if (rand) { c.lineWidth = 2; c.strokeStyle = rand; c.stroke(); } }, puls = Math.sin(this.o.view.time * 5);
    dot(LAGER.x, LAGER.z, 6, '#ffd21f', '#17121f'); TORE.forEach((t, k) => { if (torOffen(q, k)) { c.globalAlpha = torDran(q) === k ? 1 : .55; dot(t.x, t.z, 6, t.farbe, '#17121f'); c.globalAlpha = 1; } });
    s.f.forEach((f, i) => { if (i >= q.n && !f.out && f.hp > 0) dot(f.x, f.z, f.wach ? 4.5 : 3.5, f.wach ? '#ff3b2f' : '#c07aff'); }); const z = zielOrt(s); if (z) { c.lineWidth = 3; c.strokeStyle = '#ffffff'; c.beginPath(); c.arc(X(z.x), Z(z.z), 10 + puls * 2, 0, 7); c.stroke(); }
    s.f.slice(0, q.n).forEach((f, i) => { if (i !== me) dot(f.x, f.z, 5, '#7dffb0', '#17121f'); }); const f = s.f[me]; c.save(); c.translate(X(f.x), Z(f.z)); c.rotate(Math.atan2(f.fz, f.fx)); c.beginPath(); c.moveTo(10, 0); c.lineTo(-7, 6.5); c.lineTo(-3.5, 0); c.lineTo(-7, -6.5); c.closePath(); c.fillStyle = '#ffffff'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#17121f'; c.stroke(); c.restore();
  }

  // ---- Bildschirm ----
  show(screen) { this.screen = screen; if (screen === 'title') { const w = wallet.welt, { lv } = levelOf(w.xp); $('weltinfo').textContent = w.xp ? `Level ${lv}, ${rangOf(lv)}` : 'Offene Welt mit Geschichte'; } if (screen === 'welt') { if (this.live) this.save(); $('wbook').hidden = true; this.redraw(); } }
  punkte() { store(); const s = this.o.state(); if (this.live && !this.o.online() && s.q?.welt) { s.q.pkt[0] = { ...wallet.welt.pkt }; wachsen(s.f[0], s.q.xp[0], s.q.pkt[0]); } this.redraw(); }
  redraw() {
    if (this.screen !== 'welt') return; const w = wallet.welt, W = this.welt(), L = levelOf(w.xp), frei = freiePunkte(w), k = this.o.konto, S = STUFEN[W.stufe], zu = STUFEN.filter((q, i) => q.art === 'tor' && i < W.stufe).length;
    $('wtitle').textContent = TITEL; $('wlevel').textContent = `Level ${L.lv} · ${rangOf(L.lv)}`; $('wep').textContent = `${L.rest} von ${L.ziel} Erfahrung`; $('wbar').style.transform = `scaleX(${L.rest / L.ziel})`;
    $('wziel').textContent = w.xp || W.stufe ? `Eure Welt: ${zu} von ${TORE.length} Toren zu, ${W.licht} Licht. Nächstes Ziel: ${S.ziel}.` : 'Moabit, 3 Uhr nachts: Alle Laternen sind aus, auf den Straßen stehen leuchtende Tore. Jeder fängt bei Level 0 an. Die Welt ist für dich und deine Freunde dieselbe, und sie bleibt, wie ihr sie verlasst.';
    $('wpkt').textContent = frei ? `${frei} ${frei === 1 ? 'Punkt' : 'Punkte'} zu verteilen` : 'Deine Punkte'; $('wreset').hidden = !Object.values(w.pkt).some(Boolean); const on = this.live && this.o.online();
    $('wstats').replaceChildren(...Object.entries(KOENNEN).map(([n, [name, text]]) => { const b = el('button'), t = el('b', '', name); t.dataset.i = ICON[n]; b.append(t, el('span', '', String(w.pkt[n])), el('small', '', text)); b.disabled = !frei || w.pkt[n] >= PUNKT_MAX; b.onclick = () => { w.pkt[n]++; this.o.sound.play({ type: 'coin' }); this.punkte(); }; return b; }));
    $('whint').textContent = on ? 'Mit Freunden wirken neue Punkte, sobald ihr die Welt das nächste Mal betretet.' : '';
    const F = k.welten().map(o => ({ name: o.name, xp: o.xp, siege: o.siege })), all = [{ name: this.o.name(), xp: w.xp, siege: w.siege, me: true }, ...F].sort((a, b) => b.xp - a.xp); $('wfolk').replaceChildren(...all.slice(0, 12).map(p => { const li = el('li', p.me ? 'me' : ''), v = levelOf(p.xp).lv; li.append(el('b', '', p.name), el('span', '', rangOf(v)), el('strong', '', `Level ${v}`)); return li; }));
    $('wshared').textContent = !k.active ? 'Diese Welt liegt noch nur auf deinem Gerät. Mach mit, dann ist es mit deinen Freunden dieselbe.' : F.length ? 'Alle hier spielen in derselben Welt. Jeder bringt Licht hinein und schließt Tore für alle. Spitzname, Level und Aussehen sind öffentlich.' : 'Sobald deine Freunde auch mitspielen, erscheinen sie hier und es ist dieselbe Welt.';
    $('wjoin').hidden = k.active; $('wgo').textContent = this.live ? 'Weiterspielen' : 'Welt betreten'; $('wfriends').hidden = $('wfighter').hidden = this.live; $('wback').dataset.back = this.live ? 'pause' : 'title';
  }
  buch() { const W = this.welt(); $('wbook').replaceChildren(...STUFEN.slice(0, W.stufe + 1).flatMap((S, i) => { const t = S.art === 'tor' && i < W.stufe ? W.zu[TORE[S.tor].id] : null; return [...S.sagt.map(([w, x]) => { const p = el('p'); if (w) p.append(el('b', '', w + ': ')); p.append(x); return p; }), ...(t ? [el('p', 'zu', `${TORE[S.tor].name} geschlossen von ${t.von}, ${new Date(t.at * 1000).toLocaleDateString('de-DE')}`)] : [])]; })); }
}
export const FIGUREN = { ...Object.fromEntries(Object.entries(SCHATTEN).map(([k, v]) => [k, { name: v.name, look: v.look }])) };
