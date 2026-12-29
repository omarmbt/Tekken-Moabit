// Schattentore, die offene Welt: Bildschirm im Hauptmenü, Gespräche, kleine Karte, Speichern. Regeln in sim/welt.js, Daten in data/welt.js, Grafik in render/stadt.js.
import { wallet, store, erreicht } from '../data/profile.js';
import { FIGHTERS, HAUPT } from '../data/fighters.js';
import { ELEMENTS, FREUND } from '../data/elements.js';
import { TITEL, KIEZE, LAGER, LICHTER, BAHN, kiezVon, offenBei, NURI, TORE, STUFEN, KOENNEN, PUNKT_MAX, SCHATTEN, SPAETI, cleanWelt, zusammen, freiePunkte, levelOf, rangOf } from '../data/welt.js';
import { FARBEN, besitzer, fahneAus, weiterBei, nameBei } from '../data/fahne.js';
import { malFahne } from '../render/fahne.js';
import { bezirkVon } from '../data/berlin.js';
import { KARTEN, STRASSEN, kiezBei, nachbar, strasseBei, wegfeld, weg, voraus } from '../sim/karte.js';
import { BILD } from '../render/stadt.js';
import { FUNDE, cleanFund } from '../data/fund.js';
import { tragVon, siegelbar, torOffen, torDran, torBei, torBereit, torGrund, torZeit, zielOrt, inStadt, gefahr, GEFAHR, laeuferVon, WELT, wachsen, darfRollen, bahnhofBei } from '../sim/welt.js';
import { Kiezleute } from './kiezleute.js';
import { LEUTE } from '../data/geheim.js';
import { wetterVon } from '../sim/wetter.js';
import { fieldOf } from '../sim/fight.js';
const $ = id => document.getElementById(id), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; if (t === 'button') e.type = 'button'; return e; };
const ICON = { kraft: '💪', leben: '❤️', tempo: '👟', ausdauer: '🫁', energie: '🔋' }, LOHN = { neu: 40, alt: 10, laeufer: 25 }, NIEDERLAGE = { anteil: .05, hoechstens: 50 }; // Taler

const liste = L => L.length > 1 ? L.slice(0, -1).join(', ') + ' und ' + L.at(-1) : L[0] || '';
const wo = K => K.name === K.teil ? K.name : `${K.name} in ${K.teil}`;

export const NACHTS = ['huscher', 'klinge', 'glut', 'brocken'].map(id => ({ id, el: SCHATTEN[id].el, w0: SCHATTEN[id].waffe, z0: SCHATTEN[id].zweit })); // stehen als fertige Figuren bereit

const merk = (k, v) => { try { if (v) localStorage.setItem('merk_' + k, v); return localStorage.getItem('merk_' + k); } catch { return 1; } }; // einmalige Hinweise
export class Schattentore {
  // o: konto, view, sound, hud, toast, state() -> laufender Zustand, me(), online(), start(), friends(), join(), weiter(), name()
  constructor(o) {
    this.o = o; this.live = false; this.reden = []; this.satz = null; this.t = 0; this.n = 0; this.basis = null; this.sent = 0;
    this.kiezleute = new Kiezleute({ ...o, sag: L => this.sag(L), frei: () => !this.satz });
    $('wgo').onclick = () => this.live ? o.weiter() : o.start(); $('wfriends').onclick = () => o.friends(); $('wjoin').onclick = () => o.join(); $('wreset').onclick = () => { for (const k in KOENNEN) (FIGHTERS[HAUPT]?.stats || wallet.welt.pkt)[k] = 0; this.punkte(); };
    $('wflag').onclick = () => { $('wbook').hidden = true; const b = $('wfahne'); b.hidden = !b.hidden; if (!b.hidden) { this.fahneMalen(); b.scrollIntoView({ block: 'nearest' }); } };
    $('wstory').onclick = () => { $('wfahne').hidden = true; const b = $('wbook'); b.hidden = !b.hidden; if (!b.hidden) { this.buch(); b.scrollIntoView({ block: 'nearest' }); } }; $('talk').onclick = () => { if (this.satz) this.satz.t = 1e9; };
    for (const b of [$('wtor')]) b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.o.roller(); }); $('wsiegel').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.o.siegel(); }); this.map = $('wmap'); this.grund = {}; $('wroll').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.o.roller(); }); this.map.onclick = () => { this.gross = !this.gross; document.body.classList.toggle('grosskarte', this.gross); this.map.width = this.gross ? 720 : 280; this.map.height = this.gross ? 640 : 184; this.mapN = -9; };
  }
  // Die gemeinsame Welt: mein Eintrag und die der Freunde
  welt() { return zusammen(wallet.welt, this.o.konto.welten()); }
  // Kiez-Fahnen: Wer ein Tor zuletzt geschlossen hat, dessen Fahne hängt dort bei allen Freunden
  fahne() { return wallet.welt.fahne || fahneAus(this.o.name()); }
  halter(t) { return besitzer(TORE[t].id, [{ name: this.o.name(), me: true, nr: wallet.welt.nr, fahne: this.fahne() }, ...this.o.konto.welten()]); }
  hissen() { this.masten = TORE.map((_, t) => this.halter(t)); const A = this.o.view.arena; if (A.fahnen) this.masten.forEach((L, t) => A.fahnen(t, L.map(p => p.fahne))); }
  haltNamen(t) { const L = this.masten?.[t] || []; return liste(L.map(p => p.me ? 'dir' : p.name)); }
  fahneMalen() {
    const f = this.fahne(), c = $('wfbild'); malFahne(c.getContext('2d'), c.width, c.height, f); const setz = n => { wallet.welt.fahne = { ...n, at: Math.floor(Date.now() / 1000) }; store(); this.o.sound.play({ type: 'ui' }); this.fahneMalen(); this.hissen(); clearTimeout(this.fahneT); this.fahneT = setTimeout(() => this.eintragen(), 2500); };
    $('wfwahl').replaceChildren(...[['m', 'Muster'], ['a', 'Farbe'], ['b', 'Zweite Farbe'], ['z', 'Zeichen']].map(([k, n]) => { const b = el('button'); b.append(el('small', '', n), el('b', '', nameBei(f, k))); if (k === 'a' || k === 'b') b.style.borderColor = FARBEN[f[k]][1]; b.onclick = () => setz(weiterBei(f, k)); return b; }));
    const meine = TORE.filter((_, t) => this.halter(t).some(p => p.me)).map(T => T.name); $('wftext').textContent = meine.length ? `Hängt gerade am: ${meine.join(', ')}.` : 'Schließ ein Tor, dann hängt sie dort und alle deine Freunde sehen sie.';
  }

  // ---- Während man in der Welt ist ----
  begin(s) { this.live = true; this.neueSteuerung = !merk('steuerung'); wegfeld(LAGER.x, LAGER.z, s.q.offen); this.basis = { ...wallet.welt, zu: { ...wallet.welt.zu } }; this.reden = []; this.satz = null; $('talk').hidden = true; this.sbar = null; this.n = 0; this.ruhe = 0; this.zuletzt = ''; this.bar = null; this.gaeste = null; document.body.classList.add('welt'); this.war = this.kampf = undefined; this.o.view.stock(NACHTS); this.hissen(); const weg = TORE.findIndex((T, t) => wallet.welt.nr[T.id] && !this.masten[t].some(p => p.me)); if (weg >= 0) this.o.hud.note(`Am ${TORE[weg].name} hängt jetzt die Fahne von ${this.haltNamen(weg)}. Hol es dir zurück!`, true, true); }
  // Ein Freund kommt dazu: erst abrechnen, was bis hierher gesammelt ist (der Stand des Gastgebers gilt), dann ohne Unterbrechung weiter
  abrechnen(o) { const q = this.o.state().q, me = this.o.me(); q.neu = o.neu; q.kills = o.kills; q.stufe = Math.max(q.stufe, o.stufe); if (o.xp) q.xp[me] = o.xp; this.save(true); }
  weiter() { this.basis = { ...wallet.welt, zu: { ...wallet.welt.zu } }; this.gaeste = null; this.zuletzt = ''; this.wf = null; this.o.view.wegpunkt = null; }
  end() { if (!this.live) return; this.save(true); this.live = false; this.o.sound.regen(0); this.reden = []; this.satz = null; $('talk').hidden = true; document.body.classList.remove('welt', 'draussen', 'amtor'); this.route = this.o.view.wegpunkt = null; this.blick = false; this.o.view.guests([], 0); }
  // Mein Anteil: Erfahrung ganz, Licht wird in der Gruppe geteilt
  save(jetzt) {
    const s = this.o.state(), q = s?.q, me = this.o.me(), B = this.basis; if (!q?.welt || me < 0 || me >= q.n) return; const w = wallet.welt; erreicht(q.xp[me]); w.xp = Math.max(w.xp, q.xp[me]); w.licht = B.licht + Math.floor(q.neu / q.n) + (me < q.neu % q.n ? 1 : 0); w.stufe = Math.max(w.stufe, q.stufe); w.siege = B.siege + q.kills; wallet.welt = cleanWelt(w); const f = s.f[me]; wallet.fund = cleanFund({ ...wallet.fund, siegel: f.siegel, trag: tragVon(f) }); store();
    if (jetzt || Date.now() - this.sent > 90000) { this.sent = Date.now(); this.eintragen(); }
  }
  eintragen() { const f = this.o.fighter(); this.o.konto.welt(wallet.welt, f.look, f.el); }
  sag(L) { this.reden.push(...L); if (!this.satz) this.naechster(); }
  naechster() { const r = this.reden.shift(); this.satz = r ? { r, t: 0, dauer: 1.5 + r[1].length * .052 } : null; const T = $('talk'); T.hidden = !r; if (!r) { if (this.ziel) { this.ziel = false; this.zielBanner(); } return; } const wer = r[0]; $('twho').textContent = wer; $('twho').hidden = !wer; T.classList.toggle('boese', !!wer && wer !== 'NURI' && !LEUTE.some(p => p.name === wer)); $('tsay').textContent = r[1]; T.classList.remove('neu'); void T.offsetWidth; T.classList.add('neu'); this.o.sound.play({ type: 'ui' }); }
  zielBanner() { const q = this.o.state().q; if (q?.welt && this.o.view.ruhig) this.o.hud.note('Neues Ziel: ' + STUFEN[q.stufe].ziel, true, true); }
  event(e, s) {
    if (!this.live || !s.q?.welt) return; const q = s.q, me = this.o.me(), h = this.o.hud;
    if (e.type === 'stufe') { const S = STUFEN[e.n]; if (e.erst && e.n) { this.sag([['NURI', e.n === STUFEN.length - 1 ? 'Da bist du ja! Beide Kieze sind hell, aber die Tore flackern noch.' : 'Gut, dass du wieder da bist. Weiter geht es!'], ...TORE.filter(T => T.ab && e.n >= T.ab && !wallet.welt.zu[T.id]).slice(0, 1).map(T => ['NURI', T.lockt])]); this.ziel = true; } else { this.sag(S.sagt); this.ziel = true; } if (!e.erst) this.save(true); }
    else if (e.type === 'wlevel') { if (e.who === me) { h.banner(`Level ${e.n}!`, '#ffd21f'); this.save(); this.o.toast(rangOf(e.n) !== rangOf(e.n - 1) ? `Neuer ${rangOf(e.n)}! Dazu ein Punkt und ein Geschenk im Shop` : 'Ein Punkt zu verteilen: tippe auf Menü. Im Shop liegt ein Geschenk'); this.o.sound.play({ type: 'level' }); } else h.note(`${this.name(s, e.who)} ist jetzt Level ${e.n}`, true, true); }
    else if (e.type === 'laeufer') { const g = gefahr(s, Math.max(0, me), e.who), wer = this.name(s, e.who); h.note(g > 1 ? `${wer} läuft hier herum: ${GEFAHR[g][0]}! Halt Abstand.` : `${wer} läuft hier herum: ${GEFAHR[g][0]}.`, true, true); }
    else if (e.type === 'wach' && e.stark) { const g = gefahr(s, Math.max(0, me), e.who); h.note(`${this.name(s, e.who)} hat euch gesehen!${g > 2 ? ' Lauf weg!' : ''}`.replace('euch', q.n > 1 ? 'euch' : 'dich'), true, true); this.o.sound.play({ type: 'show' }); }
    else if (e.type === 'wetter') { if (q.tor < 0) h.note(['Der Himmel wird klar.', 'Wolken ziehen auf.', 'Es fängt an zu regnen.', 'Ein Sturm zieht auf! Fliegen kostet mehr Kraft.'][e.n], true, true); }
    else if (e.type === 'morgen') { h.banner('Die Sonne geht auf!', '#ffb45a'); this.o.sound.play({ type: 'level' }); }
    else if (e.type === 'verloren') h.note(`${this.name(s, e.who)} hat ${q.n > 1 ? 'euch' : 'dich'} verloren.`, true, true);
    else if (e.type === 'funke' && e.n > 1 && q.tor < 0) { h.banner(`${this.name(s, e.who)} besiegt!`, '#ffd21f'); if (me >= 0) { wallet.coins += LOHN.laeufer; this.o.toast(`+${LOHN.laeufer} Taler`); this.save(true); } this.o.sound.play({ type: 'level' }); }
    else if (e.type === 'funke') this.o.sound.play({ type: 'count' });
    else if (e.type === 'herz' && e.who === me) { h.note('Leben zurück!', true); this.o.sound.play({ type: 'coin' }); }
    else if (e.type === 'fund') { const W = FUNDE[e.w]; if (e.who === me) { h.note(`${W.name} gefunden! ${W.stark ? 'Sehr stark, hält' : 'Hält'} ${W.uses} Treffer`, true, true); if (!merk('fund')) { merk('fund', 1); this.sag([['NURI', 'Gefundene Waffen sind stark, aber alt. Irgendwann zerbrechen sie. Deine eigene Waffe bleibt dir immer.'], ['NURI', 'Mit einem Siegel gehört dir eine gefundene Waffe für immer. Die Wächter der Tore bewachen die besten.']]); } this.save(); } else h.note(`${this.name(s, e.who)} hat ${W.name} gefunden`, true, true); }
    else if (e.type === 'siegel') { h.note('Ein Siegel! Es macht eine gefundene Waffe zu deiner eigenen', true, true); this.save(); if (!merk('siegel')) { merk('siegel', 1); this.sag([['NURI', 'Heb es gut auf! Gleich kommt der Wächter, und seine Waffe ist viel stärker als alles hier draußen.']]); } }
    else if (e.type === 'gebunden') { const W = FUNDE[e.beute]; if (e.who === me) { wallet.fund = cleanFund({ ...wallet.fund, eigen: [...wallet.fund.eigen, e.beute] }); h.banner(`${W.name} gehört dir!`, W.farbe); this.o.toast('Unter Mein Kämpfer, Waffe kannst du sie immer tragen'); this.save(true); } else h.note(`${W.name} gehört jetzt ${this.name(s, e.who)}`, true, true); }
    else if (e.type === 'toran') { this.o.sound.play({ type: 'show' }); if (e.weit) h.note(e.who === me ? 'Deine Freunde sind weiter weg. Gleich kommen alle mit.' : `${this.name(s, e.who)} öffnet das ${TORE[e.n].name}. Gleich gehen alle mit hinein!`, true, true); }
    else if (e.type === 'torauf') { this.reden = []; h.banner(TORE[e.n].name, TORE[e.n].farbe); this.o.sound.play({ type: 'show' }); if (TORE[e.n].sagt) { if (wallet.welt.zu[TORE[e.n].id]) this.sag(TORE[e.n].sagt.slice(0, 1)); else this.sag(TORE[e.n].sagt); } if (TORE[e.n].gruppen) this.o.view.stock([...new Set([...TORE[e.n].gruppen.flatMap(G => G.wer), TORE[e.n].chef])].map(id => ({ id, el: SCHATTEN[id].el, w0: SCHATTEN[id].waffe, z0: SCHATTEN[id].zweit }))); } // Käfer im Dunkeln bauen, nicht im Kampf
    else if (e.type === 'bossda') { this.reden = []; if (TORE[q.tor]?.vorher) this.sag(TORE[q.tor].vorher); }
    else if (e.type === 'torzu') {
      const T = TORE[e.n]; if (T.ab && me >= 0) e = { ...e, neu: !wallet.welt.zu[T.id] }; if (T.nachher) this.sag(T.nachher); const vor = this.halter(e.n).filter(p => !p.me).map(p => p.name); if (me >= 0) { wallet.welt.nr[T.id] = Math.floor(Date.now() / 1000); this.hissen(); h.note(vor.length && !e.neu ? `Deine Fahne hängt jetzt am ${T.name} statt der von ${liste(vor)}!` : `Deine Kiez-Fahne hängt jetzt am ${T.name}!`, true, true); } h.banner(e.neu ? 'Tor geschlossen!' : 'Geschafft!', T.farbe); if (!wallet.welt.zu[T.id] && me >= 0) wallet.welt.zu[T.id] = { at: Math.floor(Date.now() / 1000), von: this.o.name() };
      if (me >= 0) { wallet.coins += e.neu ? LOHN.neu : LOHN.alt; this.o.toast(`+${e.neu ? LOHN.neu : LOHN.alt} Taler`); this.save(true); } this.o.sound.play({ type: 'level' });
    } else if (e.type === 'arrive' && e.boss && torDran(q) === 3 && q.tor === 3) this.sag([['TÜRSTEHER', 'Ich hab gesagt: heute nicht.']]);
    else if (e.type === 'roller') { if (e.who === me && e.an) this.o.sound.play({ type: 'ui' }); }
    else if (e.type === 'einsteigen') { if (e.who === me) { this.o.sound.play({ type: 'ui' }); h.note(`Nächster Halt: ${BAHN[e.n].name}`, true, true); } else h.note(`${this.name(s, e.who)} fährt zur ${BAHN[e.n].name}`, true, true); }
    else if (e.type === 'bahn') { if (e.who === me) { h.banner(BAHN[e.n].name, '#8fc4ff'); this.route = null; this.hier = null; this.o.sound.play({ type: 'show' }); } }
    else if (e.type === 'beaten') { const weg = me >= 0 ? Math.min(NIEDERLAGE.hoechstens, Math.floor(wallet.coins * NIEDERLAGE.anteil)) : 0; if (weg) { wallet.coins -= weg; this.save(true); this.o.toast(`${weg} Taler verloren. Waffen und Kleidung behältst du immer`); } this.sag([['NURI', 'Ich hab dich zurück ins Licht gezogen. Deine Erfahrung bleibt dir. Verteil deine Punkte und versuch es noch einmal!']]); }
  }
  name(s, i) { return (FIGHTERS[s.f[i].id] || FIGHTERS.riko).name; }
  step() { if (++this.n % 600 === 0) this.save(); if (this.n % 300 === 0) this.hissen(); } // einmal je Schritt

  // Je Bild: Anzeige oben, Gespräch, Karte, Leute am Lager
  draw(s, dt) {
    const q = s.q, me = Math.max(0, this.o.me()), S = STUFEN[q.stufe], stadt = inStadt(s); this.ruhe = this.o.view.ruhig ? this.ruhe + dt : 0;
    const amTor = stadt && this.tor(s, me); if (this.am !== amTor) { this.am = amTor; document.body.classList.toggle('amtor', amTor); } if (this.satz && !(stadt && !this.o.view.ruhig) && (this.satz.t += dt) > this.satz.dauer) this.naechster();
    if (this.neueSteuerung && this.n > 240 && this.o.view.ruhig && !this.satz) { this.neueSteuerung = false; merk('steuerung', 1); this.sag([['', document.body.classList.contains('keyboard') ? 'Kamera drehen: Tasten Komma und Punkt, oder mit der Maus ziehen. Taste R: allein weiterlaufen.' : 'Neu: Wisch über eine freie Stelle, dann dreht sich die Kamera.'], ...(document.body.classList.contains('keyboard') ? [] : [['', 'Halt den Joystick nach vorn und schieb ihn auf das Schloss: Du läufst allein weiter. Am Auge oben rechts kannst du dich dabei umsehen.']])]); }
    const F = s.f[me], bar = siegelbar(F) ? `${FUNDE[F.beute].name} für immer behalten` : ''; if (this.sbar !== bar) { this.sbar = bar; $('wsiegel').hidden = !bar; $('wsiegel').textContent = bar + (bar && document.body.classList.contains('keyboard') ? ' (N)' : ''); }
    const L = levelOf(q.xp[me]), rest = stadt ? 0 : q.reihe.length + s.f.filter((f, i) => i >= q.n && !f.out && f.hp > 0).length, a = stadt ? S.ziel : TORE[q.tor].name, frei = freiePunkte({ xp: q.xp[me], pkt: this.o.online() ? q.pkt[me] : wallet.welt.pkt });
    const b = stadt ? S.art === 'jagd' ? `${q.zahl} von ${S.n}` : S.art === 'licht' ? `${Math.min(S.n, q.licht)} von ${S.n} Licht` : S.art === 'ende' ? `${q.licht} Licht` : S.art === 'tor' ? `${TORE[S.tor].ort} · ab Level ${TORE[S.tor].lv}` : '' : q.phase === 'sieg' ? 'Tor geschlossen' : TORE[q.tor].gruppen ? q.boss ? SCHATTEN[TORE[q.tor].chef].name : `Lager ${Math.min(q.lager + 1, TORE[q.tor].gruppen.length)} von ${TORE[q.tor].gruppen.length}${q.n < 2 && q.lives ? ' · ' + '❤️'.repeat(q.lives + 1) : ''}` : rest === 1 ? 'nur noch der Wächter' : `noch ${rest} Schatten${q.n < 2 && q.lives ? ' · ❤️❤️' : ''}`;
    const zo = stadt && zielOrt(s, me), fern = zo ? Math.round((this.route?.meter ?? Math.hypot(zo.x - s.f[me].x, zo.z - s.f[me].z)) / 10) * 10 : 0, bw = [b, fern > 10 ? `${fern} m` : ''].filter(Boolean).join(' · '), text = [a, bw, L.lv, frei].join('|'); if (this.zuletzt !== text) { this.zuletzt = text; $('mname').textContent = a; $('minfo').textContent = bw; $('wlv').textContent = `Level ${L.lv}${frei > 0 ? ` · ${frei} ${frei === 1 ? 'Punkt' : 'Punkte'}` : ''}`; } const u = (L.rest / L.ziel).toFixed(3); if (this.bar !== u) { this.bar = u; $('wxp').style.transform = `scaleX(${u})`; }
    this.wetter = wetterVon(q); this.o.sound.regen(stadt ? this.wetter.regen * (.7 + .3 * this.wetter.sturm) : 0); const kampf = !this.o.view.ruhig; if (this.kampf !== kampf) { this.kampf = kampf; document.body.classList.toggle('wkampf', kampf); } if (this.war !== stadt) { this.war = stadt; document.body.classList.toggle('draussen', stadt); } if (!stadt) { this.o.view.guests([], dt); if (this.n - (this.mapN ?? -9) > 5 || this.n < this.mapN) { this.mapN = this.n; this.radar(s, me); } return; }
    if (this.n - (this.mapN ?? -9) > 5 || this.n < this.mapN) { this.mapN = this.n; this.fuehren(s, me); this.karte(s, me); this.knopf(s, me); } this.leute(s, me, dt); if (me === this.o.me()) this.kiezleute.step(q, s.f[me], this.wetter, this.o.view.ruhig && q.phase === 'fight', dt);
  }
  // Am Tor: ein großer Knopf sagt, ob es offen ist und wie man hineinkommt, oder warum es noch zu ist
  tor(s, me) {
    const q = s.q, f = s.f[me], t = q.auf >= 0 ? q.auf : torBei(f), T = TORE[t]; if (!T || !(q.offen >> T.kiez & 1) || q.phase !== 'fight' || f.hp <= 0 || f.fahrt) return false;
    const auf = q.auf >= 0, offen = torOffen(q, t), kann = torBereit(s, me) === t, lv = levelOf(q.xp[me]).lv, alle = q.n > 1 ? 'Ihr geht alle zusammen hinein' : '', pc = document.body.classList.contains('keyboard') ? 'Taste F. ' : '', B = $('wtor');
    const [a, b, c] = auf ? [`${T.name} geht auf: ${Math.ceil((torZeit(s) - q.steht) / 60)}`, q.wer === me ? q.knopf ? 'Noch einmal tippen: abbrechen' : 'Aus dem Kreis gehen: abbrechen' : `${this.name(s, q.wer)} nimmt euch alle mit`, 'an'] : !offen ? [`${T.name} ist noch zu`, torGrund(q, t), 'zu'] : !kann ? [`${T.name} ist offen`, 'Besiege erst die Schatten in deiner Nähe', 'zu'] : [torDran(q) === t || T.ab && !wallet.welt.zu[T.id] ? 'Tor betreten' : 'Noch einmal hinein', pc + (lv < T.lv ? `Schwer: empfohlen ab Level ${T.lv}, du bist ${lv}` : torDran(q) !== t ? this.masten?.[t].some(p => p.me) ? 'Hier hängt deine Fahne' : this.haltNamen(t) ? `Fahne von ${this.haltNamen(t)}. Hol dir das Tor!` : 'Schließ es, dann hängt deine Fahne hier' : alle || `${T.name}, ab Level ${T.lv}`), lv < T.lv ? 'hart' : ''];
    const x = [a, b, c].join('|'); if (this.torText !== x) { this.torText = x; B.className = c; B.firstElementChild.textContent = a; B.lastElementChild.textContent = b; } return true;
  }
  torSchilder(s, me) { // von weitem: Zustand über dem Tor
    const q = s.q, f = s.f[me]; return TORE.flatMap((T, t) => { const d = Math.hypot(T.x - f.x, T.z - f.z); if (d < (torOffen(q, t) && torDran(q) !== t ? 14 : WELT.torNah) || d > 70 || !(q.offen >> T.kiez & 1)) return []; const offen = torOffen(q, t), dran = torDran(q) === t; return [{ x: T.x, y: 2.9, z: T.z - .9, top: 146, cls: offen ? dran ? 'torauf' : 'tornoch' : 'torzu', text: offen ? `${T.name}: ${dran || T.ab && !wallet.welt.zu[T.id] && !this.haltNamen(t) ? `${T.ab ? 'andere Welt' : 'offen'}, ab Level ${T.lv}` : this.haltNamen(t) ? `gehört ${this.haltNamen(t)}` : 'geschafft'} · ${Math.round(d / 5) * 5} m` : `${T.name}: noch zu` }]; });
  }
  // Scooter-Knopf und Hinweis am Bahnhof
  knopf(s, me) {
    const f = s.f[me], roll = torBereit(s, me) >= 0 ? '' : !f.roll && !darfRollen(s, me) || f.fahrt ? '' : f.roll ? 'Absteigen' : 'Scooter', b = $('wroll'); if (b.textContent !== roll) { b.textContent = roll; b.hidden = !roll; }
    const n = f.fahrt ? -1 : bahnhofBei(f), mehr = BAHN.filter(o => s.q.offen >> o.kiez & 1).length > 1; if (n >= 0 && n !== this.halt && f.bahn >= 0) this.o.hud.note(mehr ? 'U-Bahn: Bleib kurz stehen, dann fährst du los.' : 'Hier fährt noch nichts. Erst muss der Kiez wieder hell werden.', true, true); this.halt = n;
  }
  // Nuri steht immer am Späti. Freunde, die gerade nicht da sind, stehen als Lichtgestalt daneben: Ihr Eintrag ist ja in derselben Welt.
  leute(s, me, dt) {
    const f = s.f[me], nah = Math.hypot(f.x - LAGER.x, f.z - LAGER.z) < 32, W = this.wetter, G = !nah ? this.kiezleute.figuren(s.q, f, W) : this.gaeste ||= [{ id: 900, key: 'nuri', name: 'NURI', look: NURI.look, el: NURI.el, x: SPAETI.x + 1.9, z: SPAETI.z + .3 }, ...this.o.konto.welten().filter(w => w.look && !s.f.slice(0, s.q.n).some((_, i) => this.name(s, i) === w.name)).slice(0, 3).map((w, i) => ({ id: 901 + i, key: w.name + w.el, name: `${w.name} · Level ${levelOf(w.xp).lv}`, look: w.look, el: w.el, x: LAGER.x + [-3.4, 3.4, -5][i], z: LAGER.z + [-1.9, -1.9, .6][i], geist: true }))];
    const T = this.steh ||= { state: 'idle', sf: 0, y: 0, vx: 0, vy: 0, vz: 0, hp: 1000, energy: 0, power: 0, rage: 0, jumps: 1, weapon: 'faust', move: null, hitLevel: 'high', stun: 0 };
    this.o.view.guests(G.map(g => { const d = Math.hypot(f.x - g.x, f.z - g.z) || 1, w = d < 9; return { ...g, f: { ...T, x: g.x, z: g.z, fx: w ? (f.x - g.x) / d : 0, fz: w ? (f.z - g.z) / d : 1 } }; }), dt); this.tags = G.map(g => ({ x: g.x, y: 0, z: g.z, text: g.name, cls: g.mensch ? 'mensch' : g.geist ? 'fern' : 'nuri', top: 124 })).concat(this.torSchilder(s, me));
    if (Math.random() < dt * 6) for (const g of G) if (g.geist) this.o.view.fx.glow(g.x + Math.random() - .5, .3 + Math.random() * 1.5, g.z, .5, ELEMENTS[g.el].light, .5, 3);
  }
  // Der Weg zum Ziel führt um die Häuser herum: gestrichelt auf der Karte, der gelbe Pfeil zeigt zur nächsten Ecke
  fuehren(s, me) {
    const z = zielOrt(s, me), f = s.f[me], v = this.o.view; if (!z || !v.ruhig) { this.route = z ? this.route : null; v.wegpunkt = null; return; } if (this.wf?.x !== z.x || this.wf.z !== z.z || this.wf.offen !== s.q.offen) this.wf = wegfeld(z.x, z.z, s.q.offen); if (this.route && this.n % 12 >= 6) return;
    this.route = weg(this.wf, f.x, f.z); v.wegpunkt = this.route ? voraus(this.route.p, 40, s.q.offen) : null;
    if (!this.blick && v.wegpunkt) { this.blick = true; const w = v.wegpunkt; if (Math.hypot(w.x - f.x, w.z - f.z) > 2) v.yaw = Math.atan2(f.x - w.x, f.z - w.z); } // Am Anfang schaut man gleich in die richtige Richtung
  }
  // Karte: klein = die Straßen rund um die Figur, angetippt = der ganze Kiez mit Straßennamen. Der Plan wird je Kiez einmal gezeichnet, danach nur noch die Punkte.
  plan(n) {
    const da = KARTEN.map((_, i) => BILD[i]?.daten), z = da.filter(Boolean).length; if (this.grund[n]?.z === z) return this.grund[n]; if (!da[n]) return null; const K = KARTEN[n], M = 1.5, R = 40, o = document.createElement('canvas'), g = o.getContext('2d'), w = o.width = (K.x1 - K.x0 + 2 * R) * M, h = o.height = (K.z1 - K.z0 + 2 * R) * M, F = { asphalt: '#8a88a6', gehweg: '#565470', park: '#3f6a4a', weg: '#7d7860', platz: '#77687a', spiel: '#8f7650', sport: '#2f6fd0' }, zug = L => { for (let i = 0; i < L.length; i += 2) g[i ? 'lineTo' : 'moveTo']((L[i] / 10 - K.x0 + R) * M, (L[i + 1] / 10 - K.z0 + R) * M); g.closePath(); };
    g.fillStyle = '#26233a'; g.fillRect(0, 0, w, h); for (const D of da) if (D) for (const [k, , , ...L] of D.boden) { g.fillStyle = g.strokeStyle = F[k]; g.lineWidth = 1; g.beginPath(); L.forEach(zug); g.fill('evenodd'); g.stroke(); } g.fillStyle = '#2f5fa8'; for (const D of da) if (D) for (const p of D.wasser) { g.beginPath(); zug(p); g.fill(); } g.fillStyle = '#1c1930'; for (const { block } of KARTEN) for (const p of block) { g.beginPath(); zug(p); g.fill(); }
    return this.grund[n] = Object.assign(o, { M, R, z }); // an der Grenze gehören die Straßen mal dem einen, mal dem anderen Kiez
  }
  // Hinter Toren gibt es keine Straßen, nur Punkte: ich in der Mitte, Freunde in ihrer Farbe, Gegner rot
  radar(s, me) {
    const c = this.map.getContext('2d'), W = this.map.width, H = this.map.height, f = s.f[me], F = fieldOf(s), k = Math.max(3.2, Math.min(W / (2 * F.x + 4), H / (2 * F.z + 4))), ganz = (2 * F.x + 4) * k <= W + 1, ox = ganz ? 0 : f.x, oz = ganz ? 0 : f.z, X = x => (x - ox) * k + W / 2, Z = z => (z - oz) * k + H / 2;
    c.fillStyle = '#17121f'; c.fillRect(0, 0, W, H); c.fillStyle = '#3a3357'; c.fillRect(X(-F.x), Z(-F.z), 2 * F.x * k, 2 * F.z * k); this.zeichen(c, s, me, X, Z, W, H, 1.4);
  }
  zeichen(c, s, me, X, Z, W, H, g = 1) {
    const q = s.q, f = s.f[me], dot = (o, r, col, fest) => { let x = X(o.x), y = Z(o.z); if (fest) { x = Math.max(9, Math.min(W - 9, x)); y = Math.max(9, Math.min(H - 9, y)); } c.beginPath(); c.arc(x, y, r * g, 0, 7); c.fillStyle = col; c.fill(); c.lineWidth = 2; c.strokeStyle = '#17121f'; c.stroke(); };
    s.f.forEach((o, i) => { if (i < q.n || o.out || o.hp <= 0) return; if (q.tor < 0 && laeuferVon(s, i)) dot(o, 8, GEFAHR[gefahr(s, me, i)][1], true); else { c.globalAlpha = o.wach || o.big ? 1 : .5; dot(o, o.big ? 9 : 5.5, '#ff3b2f'); c.globalAlpha = 1; } if (i === f.tg && (o.wach || o.big)) { c.beginPath(); c.arc(X(o.x), Z(o.z), 10 * g, 0, 7); c.lineWidth = 2.5; c.strokeStyle = '#ffffff'; c.stroke(); } });
    if (q.tor < 0) for (const o of this.kiezleute.orte(q)) dot(o, 7, '#5ab8ff', true);
    s.f.slice(0, q.n).forEach((o, i) => { if (i !== me) dot(o, 7, FREUND[i], true); }); c.save(); c.translate(X(f.x), Z(f.z)); c.rotate(Math.atan2(f.fz, f.fx)); c.scale(g, g); c.beginPath(); c.moveTo(12, 0); c.lineTo(-8, 8); c.lineTo(-4, 0); c.lineTo(-8, -8); c.closePath(); c.fillStyle = '#ffd21f'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#17121f'; c.stroke(); c.restore();
  }
  karte(s, me) {
    const c = this.map.getContext('2d'), W = this.map.width, H = this.map.height, q = s.q, f = s.f[me], n = Math.max(0, kiezBei(f.x, f.z)), K0 = KARTEN[n], voll = !!this.gross, auf = i => q.offen >> i & 1, k = voll ? H / (K0.z1 - K0.z0 + 80) : 1.9, ox = voll ? K0.lage[0] : f.x, oz = voll ? K0.lage[1] : f.z, X = x => (x - ox) * k + W / 2, Z = z => (z - oz) * k + H / 2, puls = Math.sin(this.o.view.time * 5);
    c.fillStyle = '#26233a'; c.fillRect(0, 0, W, H); c.textAlign = 'center'; c.textBaseline = 'middle'; const L = KARTEN.map((K, i) => [K, i]).filter(([K]) => X(K.x1 + 40) > 0 && X(K.x0 - 40) < W && Z(K.z1 + 40) > 0 && Z(K.z0 - 40) < H);
    for (const ganz of [true, false]) for (const [K, i] of L) { const G = this.plan(i), r = ganz ? G?.R : 0; if (G) c.drawImage(G, (G.R - r) * G.M, (G.R - r) * G.M, G.width - 2 * (G.R - r) * G.M, G.height - 2 * (G.R - r) * G.M, X(K.x0 - r), Z(K.z0 - r), (K.x1 - K.x0 + 2 * r) * k, (K.z1 - K.z0 + 2 * r) * k); }
    for (const [K, i] of L) { if (!auf(i)) { c.fillStyle = 'rgba(38,28,70,.72)'; c.fillRect(X(K.x0), Z(K.z0), (K.x1 - K.x0) * k, (K.z1 - K.z0) * k); continue; } c.strokeStyle = '#a06aff'; c.lineWidth = 3; for (const [r, a, b, d, e] of [['n', K.x0, K.z0, K.x1, K.z0], ['s', K.x0, K.z1, K.x1, K.z1], ['w', K.x0, K.z0, K.x0, K.z1], ['o', K.x1, K.z0, K.x1, K.z1]]) { const m = nachbar(i, r); if (m >= 0 && auf(m)) continue; c.beginPath(); c.moveTo(X(a), Z(b)); c.lineTo(X(d), Z(e)); c.stroke(); } }
    if (voll) { c.font = '700 15px "Barlow Condensed", sans-serif'; c.lineWidth = 3; c.strokeStyle = '#17121f'; c.fillStyle = '#ffffff'; for (const S of STRASSEN) { if (S.kiez !== n) continue; let best = null, l0 = 0; for (const p of S.linien) for (let i = 2; i < p.length; i += 2) { const l = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); if (l > l0) { l0 = l; best = [p[i - 2], p[i - 1], p[i], p[i + 1]]; } } if (l0 < 30) continue; let a = Math.atan2(best[3] - best[1], best[2] - best[0]); if (a > 1.6 || a < -1.5) a += Math.PI; c.save(); c.translate(X((best[0] + best[2]) / 2), Z((best[1] + best[3]) / 2)); c.rotate(a); c.strokeText(S.name, 0, 0); c.fillText(S.name, 0, 0); c.restore(); }
      c.fillStyle = '#c9a8ff'; c.font = 'italic 900 17px "Barlow Condensed", sans-serif'; for (const r of ['n', 'o', 's', 'w']) { const m = nachbar(n, r), N = m >= 0 ? kiezVon(m) : KIEZE.find(o => o.an === n && o.richtung === r); if (!N) continue; const t = N.name.toUpperCase() + (m < 0 ? ' · KOMMT SPÄTER' : auf(m) ? ' · OFFEN' : ' · NACH KAPITEL 1'); c.save(); c.translate(r === 'w' ? X(K0.x0 - 20) : r === 'o' ? X(K0.x1 + 20) : X(K0.lage[0]), r === 'n' ? Z(K0.z0 - 20) : r === 's' ? Z(K0.z1 + 20) - 24 : Z(K0.lage[1])); if (r === 'w' || r === 'o') c.rotate(-Math.PI / 2); c.strokeText(t, 0, 0); c.fillText(t, 0, 0); c.restore(); } }
    if (this.route) { const p = this.route.p; c.beginPath(); c.moveTo(X(f.x), Z(f.z)); for (let i = 2; i < p.length; i += 2) c.lineTo(X(p[i]), Z(p[i + 1])); c.lineWidth = 4; c.lineJoin = 'round'; c.setLineDash([9, 7]); c.strokeStyle = '#ffd21f'; c.stroke(); c.setLineDash([]); }
    const innen = (x, z) => [Math.max(9, Math.min(W - 9, X(x))), Math.max(9, Math.min(H - 9, Z(z)))], dot = (x, z, r, col, rand, fest) => { const [u, v] = fest ? innen(x, z) : [X(x), Z(z)]; c.beginPath(); c.arc(u, v, r, 0, 7); c.fillStyle = col; c.fill(); if (rand) { c.lineWidth = 2; c.strokeStyle = rand; c.stroke(); } };
    LICHTER.forEach((l, i) => { if (auf(i)) dot(l.x, l.z, 6, '#ffd21f', '#17121f', i === n); }); for (const b of BAHN) if (auf(b.kiez)) { const u = X(b.x), v = Z(b.z), g = voll ? 9 : 8; c.fillStyle = '#115bb0'; c.fillRect(u - g, v - g, 2 * g, 2 * g); c.fillStyle = '#ffffff'; c.font = `900 ${2 * g}px "Barlow Condensed", sans-serif`; c.fillText('U', u, v + 1); } TORE.forEach((t, i) => { if (!torOffen(q, i)) { if (auf(t.kiez)) dot(t.x, t.z, 5, '#8d8aa0', '#17121f'); } else { c.globalAlpha = torDran(q) === i ? 1 : .55; dot(t.x, t.z, 6, t.farbe, '#17121f', torDran(q) === i); c.globalAlpha = 1; } });
    const z = zielOrt(s, me); if (z) { c.lineWidth = 3; c.strokeStyle = '#ffffff'; c.beginPath(); c.arc(...innen(z.x, z.z), 9 + puls * 2, 0, 7); c.stroke(); }
    this.zeichen(c, s, me, X, Z, W, H);
    const hier = strasseBei(f.x, f.z) || strasseBei(f.x, f.z, 60); if (hier) this.hier = hier; c.fillStyle = 'rgba(23,18,31,.82)'; c.fillRect(0, H - 34, W, 34); c.fillStyle = '#ffffff'; c.font = '700 26px "Barlow Condensed", sans-serif'; c.fillText(this.hier || 'Moabit', W / 2, H - 16, W - 12);
    // Am Rand des Kiezes: sagen, was dahinter liegt
    const r = f.x > K0.x1 - 1.5 ? 'o' : f.x < K0.x0 + 1.5 ? 'w' : f.z > K0.z1 - 1.5 ? 's' : f.z < K0.z0 + 1.5 ? 'n' : ''; if (r && r !== this.rand) { const m = nachbar(n, r), N = m >= 0 ? kiezVon(m) : KIEZE.find(o => o.an === n && o.richtung === r); if (N && !(m >= 0 && auf(m))) this.o.hud.note(`Hinter dem Nebel liegt: ${wo(N)}. ${m >= 0 ? 'Geht auf, sobald Kapitel 1 geschafft ist.' : 'Kommt später dazu.'}`, true, true); } this.rand = r;
  }

  // ---- Bildschirm ----
  show(screen) { this.screen = screen; if (screen === 'title') { const w = wallet.welt, { lv } = levelOf(w.xp); $('weltinfo').textContent = w.xp ? `Level ${lv}, ${rangOf(lv)}` : 'Offene Welt mit Geschichte'; } if (screen === 'welt') { if (this.live) this.save(); $('wbook').hidden = $('wfahne').hidden = true; this.redraw(); } }
  punkte() { store(); const s = this.o.state(); if (this.live && !this.o.online() && s.q?.welt) { s.q.pkt[0] = { ...wallet.welt.pkt }; wachsen(s.f[0], s.q.xp[0], s.q.pkt[0]); } this.redraw(); }
  redraw() {
    if (this.screen !== 'welt') return; const w = wallet.welt, W = this.welt(), L = levelOf(w.xp), frei = freiePunkte(w), k = this.o.konto, S = STUFEN[W.stufe], zu = STUFEN.filter((q, i) => q.art === 'tor' && i < W.stufe).length;
    $('wtitle').textContent = TITEL; $('wlevel').textContent = `Level ${L.lv} · ${rangOf(L.lv)}`; $('wep').textContent = `${L.rest} von ${L.ziel} Erfahrung`; $('wbar').style.transform = `scaleX(${L.rest / L.ziel})`;
    $('wziel').textContent = w.xp || W.stufe ? `Eure Welt: ${zu} von ${TORE.length} Toren zu, ${W.licht} Licht. Nächstes Ziel: ${S.ziel}. Offen: ${KIEZE.filter(K => K.karte >= 0 && offenBei(W.stufe) >> K.karte & 1).map(K => K.name).join(' und ')} in Moabit, Bezirk ${bezirkVon('Moabit').name}.` : 'Moabit, 3 Uhr nachts: Alle Laternen sind aus, auf den Straßen stehen leuchtende Tore. Du spielst deinen Hauptkämpfer, sein Level gilt überall. Die Welt ist für dich und deine Freunde dieselbe, und sie bleibt, wie ihr sie verlasst.';
    $('wpkt').textContent = frei ? `${frei} ${frei === 1 ? 'Punkt' : 'Punkte'} zu verteilen` : 'Deine Punkte'; $('wreset').hidden = !Object.values(w.pkt).some(Boolean); const on = this.live && this.o.online();
    $('wstats').replaceChildren(...Object.entries(KOENNEN).map(([n, [name, text]]) => { const b = el('button'), t = el('b', '', name); t.dataset.i = ICON[n]; b.append(t, el('span', '', String(w.pkt[n])), el('small', '', text)); b.disabled = !frei || w.pkt[n] >= PUNKT_MAX; b.onclick = () => { (FIGHTERS[HAUPT]?.stats || w.pkt)[n]++; this.o.sound.play({ type: 'coin' }); this.punkte(); }; return b; }));
    $('whint').textContent = on ? 'Mit Freunden wirken neue Punkte, sobald ihr die Welt das nächste Mal betretet.' : '';
    const F = k.welten().map(o => ({ name: o.name, xp: o.xp, siege: o.siege })), all = [{ name: this.o.name(), xp: w.xp, siege: w.siege, me: true }, ...F].sort((a, b) => b.xp - a.xp); $('wfolk').replaceChildren(...all.slice(0, 12).map(p => { const li = el('li', p.me ? 'me' : ''), v = levelOf(p.xp).lv; li.append(el('b', '', p.name), el('span', '', rangOf(v)), el('strong', '', `Level ${v}`)); return li; }));
    $('wshared').textContent = !k.active ? 'Diese Welt liegt noch nur auf deinem Gerät. Mach mit, dann ist es mit deinen Freunden dieselbe.' : F.length ? 'Alle hier spielen in derselben Welt. Jeder bringt Licht hinein und schließt Tore für alle. Spitzname, Level und Aussehen sind öffentlich.' : 'Sobald deine Freunde auch mitspielen, erscheinen sie hier und es ist dieselbe Welt.';
    $('wjoin').hidden = k.active; $('wgo').textContent = this.live ? 'Weiterspielen' : 'Welt betreten'; $('wfriends').hidden = $('wfighter').hidden = this.live; $('wback').dataset.back = this.live ? 'pause' : 'title';
  }
  buch() { const W = this.welt(), [kopf, L] = this.kiezleute.buch(); $('wbook').replaceChildren(el('h3', '', kopf), ...(L.length ? L : [['', 'Sprich mit den Leuten auf der Straße. Manche haben etwas gesehen.']]).map(([w, x]) => { const p = el('p'); if (w) p.append(el('b', '', w + ': ')); p.append(x); return p; }), el('h3', '', 'Was bisher geschah'), ...STUFEN.slice(0, W.stufe + 1).flatMap((S, i) => { const t = S.art === 'tor' && i < W.stufe ? W.zu[TORE[S.tor].id] : null; return [...S.sagt.map(([w, x]) => { const p = el('p'); if (w) p.append(el('b', '', w + ': ')); p.append(x); return p; }), ...(t ? [el('p', 'zu', `${TORE[S.tor].name} geschlossen von ${t.von}, ${new Date(t.at * 1000).toLocaleDateString('de-DE')}`)] : [])]; })); }
}
export const FIGUREN = { ...Object.fromEntries(Object.entries(SCHATTEN).map(([k, v]) => [k, { name: v.name, look: v.look }])) };
