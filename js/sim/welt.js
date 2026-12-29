// Regeln der offenen Welt „Schattentore“. Ohne Grafik, genauso berechenbar wie fight.js, darum auch online nutzbar.
// Baut auf dem Straßenkampf auf: s.q mit n Freunden auf den Plätzen 0 bis n-1, dahinter Gegnerplätze (out = leer). s.q.welt kennzeichnet die Welt.
// q.tor = -1: in der Stadt (s.field = STADT), sonst Nummer des Tors (normales Kampffeld).
// q.phase: start | fight | fade | lost. q.xp = Erfahrung je Freund, q.neu = in dieser Runde gesammeltes Licht, q.rudel = { n: wer noch da ist (Bits), t: Schritte bis sie wiederkommen }
import { plusVon } from '../data/beute.js';
import { FUNDE, SCHWACH, STARK, SIEGEL_MAX, cleanTrag, cleanFund, fundWaffe } from '../data/fund.js';
import { schub } from '../data/level.js';
import { createState, distance, newFighter, set, talente, wechseln, aufnehmen, IN, LOCK, POWER, FLY } from './fight.js';
import { MISSION, SLOTS, SCALE } from './mission.js';
import { WELTBOSSE, flaechen } from './boss.js';
import { wetterStep, NACHT_BIS, STUNDE } from './wetter.js';
import { kasten, raus as schieb, kiezBei, inWand } from './karte.js';
import { STADT, SPAETI, LAGER, LICHTER, BAHN, ANFANG, offenBei, RUDEL, LAEUFER, runde, TORE, STUFEN, SCHATTEN, GRUND, KOENNEN, stufe, punkt, levelOf, XP_MAX } from '../data/welt.js';

export const WELT = { gemeinsam: 1.25 /* mehr Erfahrung, wenn mehrere Freunde den Gegner getroffen haben */, sehen: 46, weg: 62, wach: 7.5, wieder: 60 * 70, sprint: 2.6, roller: 4.3, flug: 2.9 /* fliegen ist immer schneller als laufen: FLY.speed mal 1.5 mal flug */, ohneRoller: 18 /* so nah darf kein wacher Gegner sein, sonst kein Aufsteigen */, tor: 2.2, torNah: 6, warten: 50, holen: 200, dabei: 16, heim: 90, start: 70, bahn: 45, fahrt: 220, fern: 115, blick: 9, los: 30, revier: 75, gang: .034 }; // tor = Kreis vor dem Tor, torNah = ab hier geht der Knopf „Hineingehen“, holen = so lange dauert es, wenn Freunde weiter weg sind als dabei, fern = ab hier sieht man die starken Läufer, blick = ab hier sehen sie dich, los = ab hier haben sie dich verloren, revier = so weit jagen sie, gang = Meter je Schritt
kasten(SPAETI.x, SPAETI.z, 0, 2.6, .9, 3); // Nuris Späti
for (const b of BAHN) kasten(b.x, b.z - 1.9, 0, 1.7, 1.5, 1.2); // Treppen der U-Bahnhöfe, man steht davor (nach Süden)
export { raus, inWand } from './karte.js';
const raus = (s, f) => schieb(f, undefined, s.q.offen);
export const inStadt = s => !!s.q && (s.q.welt ? s.q.tor < 0 : !!s.q.route); // auch der Straßenkampf läuft auf der echten Karte

// Level und Punkte wirken lassen. Leben steigt anteilig mit. mehr = 1 plus kleiner Schub für Schwächere im Team
export function wachsen(f, xp, pkt, mehr = 1) {
  const { lv } = levelOf(xp), w = k => KOENNEN[k][2] * punkt(pkt[k]), hp = Math.round(1000 * (1 + GRUND.hp * stufe(lv) + w('leben')) * mehr), voll = f.maxHp ? f.hp / f.maxHp : 1;
  f.wl = lv; f.maxHp = hp; f.hp = f.hp > 0 ? Math.max(1, Math.round(hp * voll)) : f.hp; f.mDmg = (1 + GRUND.dmg * stufe(lv) + w('kraft')) * mehr; f.mSpeed = 1 + w('tempo'); f.mStam = 1 + w('ausdauer'); f.mEnergy = 1 + w('energie'); f.tal = talente(pkt);
}
export const wuchtWelt = (xp, pkt) => { const lv = stufe(levelOf(xp).lv); return Math.sqrt((1 + GRUND.hp * lv + KOENNEN.leben[2] * punkt(pkt?.leben)) * (1 + GRUND.dmg * lv + KOENNEN.kraft[2] * punkt(pkt?.kraft))); };
const alleWachsen = s => { const q = s.q, L = q.xp.map((x, i) => wuchtWelt(x, q.pkt[i])), top = Math.max(...L); for (let i = 0; i < q.n; i++) wachsen(s.f[i], q.xp[i], q.pkt[i], 1 + schub(L[i], top)); };
// Damit es nie langweilig wird: Gegner sind höchstens so viele Level unter dem schwächsten Freund im Team
export const DICHT = 9; const hoch = (s, lv) => Math.max(lv, Math.min(...s.q.xp.map(x => levelOf(x).lv)) - DICHT);
// team: [{ id, el, weapon, xp, pkt }], welt: { stufe, licht } = Stand der gemeinsamen Welt, ort: { x, z } = wo man weitermacht
// stand (von standVon): Es geht in einer laufenden Welt weiter, weil jemand dazukommt. stand.p hat je Platz einen Eintrag, null = ist neu.
// Gefundene Waffe und Siegel eines Spielers: anlegen (aus dem gespeicherten Stand) und wieder auslesen. Die eigene Waffe bleibt dabei in der Hand
export function tragen(f, fund, hand = 0) { const t = cleanTrag(fund?.trag); f.siegel = cleanFund(fund).siegel; if (!t) { if (hand) wechseln(f); return; } aufnehmen(f, fundWaffe(...t), true); if (!hand) wechseln(f); }
export const tragVon = f => { const w = f.slot ? f : f.w2; return w && w.uses > 0 && w.beute ? [w.beute, w.uses] : null; };
export function createWelt({ team, welt = {}, ort = null, seed = 1, stand = null }) {
  const n = Math.max(1, Math.min(4, team.length)), m = SLOTS[n - 1] + 1 /* der letzte Platz gehört den starken Läufern */, s = createState({ p1: team[0], p2: { id: 'riko', el: 'fire' }, refill: false, items: false, limit: false, rules: { arms: 2 }, seed });
  s.f = team.slice(0, n).map(({ id, el, weapon, zweit, beute }) => newFighter({ id, el, weapon, zweit, beute }, 0, 2, [0, 0])); for (let k = 0; k < m; k++) s.f.push(newFighter({ id: 'huscher', el: 'bolt', weapon: 'faust' }, 1, 2, [0, 0]));
  s.st = s.f.map(() => ({ ...s.st[0] })); s.combo = s.f.map(() => ({ hits: 0, dmg: 0, last: 0, t: 0 })); const stufe = Math.min(STUFEN.length - 1, welt.stufe | 0);
  s.q = { welt: true, n, stage: 0, left: 0, lives: 0, kills: 0, time: 0, uhr: 8 + seed % 1100 / 100 /* Uhrzeit beim Betreten: irgendwann zwischen 8 und 19 Uhr */, wet: seed % 99991 /* Wetter dieser Runde */, phase: 'start', t: 0, tor: -1, ziel: -1, stufe, zahl: 0, licht: welt.licht | 0, neu: 0, xp: team.slice(0, n).map(p => p.xp | 0), pkt: team.slice(0, n).map(p => ({ kraft: 0, leben: 0, tempo: 0, ausdauer: 0, energie: 0, ...p.pkt })), rudel: {}, offen: offenBei(stufe), platz: Array(m).fill(null), reihe: [], boss: '', zones: [], tot: {} /* besiegte Läufer: Schritte bis sie wiederkommen */, beute: [], bid: 0, steht: 0, auf: -1 /* Tor, das gerade aufgeht */, wer: -1 /* wer es öffnet */, knopf: false };
  for (let i = 0; i < n; i++) { s.f[i].help = 0; s.f[i].plus = plusVon(s.f[i].beute); tragen(s.f[i], team[i].fund); s.f[i].hp = 1000; s.f[i].maxHp = 1000; s.f[i].raged = false; s.f[i].umstieg = false; } alleWachsen(s); stadt(s, ort || (stufe ? LAGER : ANFANG)); if (stand) weiterMit(s, stand); s.events = []; return s;
}
// ---- Dazukommen: Wer in eine laufende Welt will, für den fangen alle im selben Augenblick mit demselben Stand neu an ----
// Passt es gerade? Nie im Tor, in der U-Bahn, in einer Szene oder solange jemand am Boden liegt. eilig = wache Schatten stören nicht mehr
export function passt(s, eilig = false) {
  const q = s.q, team = s.f.slice(0, q.n); return q.tor < 0 && q.phase === 'fight' && !q.steht && !s.stop && !s.cines.length && !s.duels.length && !s.konter.length && !s.shots.length && team.every(f => f.hp > 0 && !f.fahrt) && s.f.every((f, i) => i < q.n || f.out || f.hp > 0 && (eilig || !f.wach));
}
// Alles, was bleiben muss, als kurze Liste. wer = alte Plätze in neuer Reihenfolge, -1 = ist neu
export function standVon(s, wer) {
  const q = s.q, r = v => Math.round(v * 100) / 100; return { stufe: q.stufe, zahl: q.zahl, licht: q.licht, neu: q.neu, kills: q.kills, time: q.time, uhr: r(q.uhr), wet: q.wet, rudel: structuredClone(q.rudel), tot: { ...q.tot }, p: wer.map(i => { const f = s.f[i]; return f ? [r(f.x), r(f.z), r(f.fx), r(f.fz), Math.round(f.hp), Math.round(f.energy), f.roll ? 1 : 0, f.bahn < 0 ? 1 : 0, f.raged ? 1 : 0, q.xp[i], tragVon(f), f.siegel, f.slot] : null; }) };
}
// Der Stand kommt über die Leitung, darum wird alles begrenzt
export function cleanStand(o, n) {
  if (!o || typeof o !== 'object' || !Array.isArray(o.p)) return null; const v = (x, a, b) => Math.max(a, Math.min(b, Number(x) || 0)), g = (x, b) => Math.floor(v(x, 0, b)), rudel = {};
  RUDEL.forEach((r, k) => { const R = o.rudel?.[k]; if (R) rudel[k] = { n: g(R.n, (1 << r.wer.length) - 1), t: g(R.t, WELT.wieder) }; });
  return { stufe: g(o.stufe, STUFEN.length - 1), zahl: g(o.zahl, 999), licht: g(o.licht, 1e6), neu: g(o.neu, 1e5), kills: g(o.kills, 1e5), time: g(o.time, 1e8), uhr: v(o.uhr, 0, 24), wet: g(o.wet, 1e5), rudel, tot: Object.fromEntries(LAEUFER.map((_, k) => [k, g(o.tot?.[k], WELT.wieder * 3)]).filter(([, t]) => t)), p: Array.from({ length: n }, (_, i) => { const a = o.p[i]; return Array.isArray(a) ? [v(a[0], -5000, 5000), v(a[1], -5000, 5000), v(a[2], -1, 1), v(a[3], -1, 1), g(a[4], 1e5), g(a[5], 300), g(a[6], 1), g(a[7], 1), g(a[8], 1), g(a[9], XP_MAX), cleanTrag(a[10]), g(a[11], SIEGEL_MAX), g(a[12], 1)] : null; }) };
}
function weiterMit(s, o) {
  const q = s.q; if (o.stufe === q.stufe) q.zahl = o.zahl; q.licht = o.licht; q.time = Math.max(3, o.time); q.uhr = o.uhr; q.wet = o.wet; q.rudel = structuredClone(o.rudel); q.tot = { ...o.tot }; go(q, 'fight'); const da = o.p.find(Boolean); o.p.slice(0, q.n).forEach((a, i) => { if (a) q.xp[i] = a[9]; }); alleWachsen(s);
  o.p.slice(0, q.n).forEach((a, i) => {
    const f = s.f[i]; if (a) { [f.x, f.z] = a; if (Math.hypot(a[2], a[3]) > .5) { f.fx = a[2]; f.fz = a[3]; } f.hp = Math.max(1, Math.min(f.maxHp, a[4])); f.energy = a[5]; f.roll = a[6]; f.bahn = -a[7]; f.raged = !!a[8]; if (f.slot) wechseln(f); f.w2 = f.z0 ? { weapon: f.z0, uses: -1, beute: '', plus: 1 } : null; tragen(f, { trag: a[10], siegel: a[11] }, a[12]); } // schon dabei: bleibt, wo er ist
    else if (da) { f.x = da[0] + [0, 1.3, -1.3, 2.6][i]; f.z = da[1] + 1.2; f.bahn = -1; } raus(s, f); // neu: taucht neben den anderen auf
  });
}
// Wer von einem Rudel noch da ist (Bits). Gespeichert sind nur angeschlagene, damit der Zustand klein bleibt.
export const rudelDa = (q, k) => q.offen >> RUDEL[k].kiez & 1 ? q.rudel[k]?.n ?? (1 << RUDEL[k].wer.length) - 1 : 0;
const go = (q, phase) => { q.phase = phase; q.t = 0; };
function leer(s) { s.shots = []; s.cines = []; s.duels = []; s.konter = []; s.item = s.arm = null; s.stop = 0; s.q.beute = []; Object.assign(s.q, { boss: '', zones: [], halb: false, zid: 0, auf: -1 }); s.f.forEach((f, i) => { f.vx = f.vy = f.vz = f.y = 0; f.move = null; f.buf = null; f.flying = false; f.help = 0; f.rage = 0; f.roll = 0; f.umstieg = false; /* kein Scooter hinter Toren */ if (i >= s.q.n) weg(s, i); else { set(f, 'idle'); f.taken = f.lock = 0; f.guard = 100; } }); }
function weg(s, i) { const f = s.f[i]; f.out = true; f.hp = 0; f.x = 0; f.z = 500; f.y = f.vx = f.vy = f.vz = 0; f.energy = f.power = f.rage = 0; f.move = null; f.wach = false; f.chief = false; f.big = 0; s.q.platz[i - s.q.n] = null; set(f, 'ko'); }
function stadt(s, p) { // in der Stadt ankommen, rund um p
  const q = s.q; q.tor = -1; q.lives = 0; s.field = { ...STADT }; leer(s); s.f.slice(0, q.n).forEach((f, i) => { f.x = p.x + [0, 1.3, -1.3, 2.6][i]; f.z = p.z + [1.6, 1.8, 1.8, 2.2][i]; f.fx = 0; f.fz = 1; f.tg = q.n; f.safe = LOCK.safe; raus(s, f); f.roll = f.bahn = f.fahrt = 0; });
}
function hinein(s, t) { // durch ein Tor
  const q = s.q, W = TORE[t]; q.tor = t; q.lives = q.n === 1 ? 1 : 0; s.field = W.feld ? { ...W.feld } : null; leer(s); if (W.gruppen) { q.lager = 0; q.lives += 1; q.reihe = [...W.gruppen.flatMap((G, g) => [...G.wer, ...G.wer.slice(0, q.n - 1)].map((id, k) => [id, g, k])), [W.chef, W.gruppen.length, 0]]; s.events.push({ type: 'torauf', n: t }); s.f.slice(0, q.n).forEach((f, i) => { f.x = -16 - (i > 1 ? 1.2 : 0); f.z = q.n < 2 ? 0 : (i % 2 ? 1 : -1) * 1.2; f.fx = 1; f.fz = 0; f.tg = q.n; if (f.hp <= 0) f.hp = Math.round(f.maxHp * .5); f.raged = false; }); return; }
  q.reihe = [...TORE[t].folge]; if (q.n > 1) q.reihe.push(...TORE[t].folge.slice(0, q.n - 1)); q.reihe.push(TORE[t].chef); s.events.push({ type: 'torauf', n: t });
  s.f.slice(0, q.n).forEach((f, i) => { f.x = -5 - (i > 1 ? 1.1 : 0); f.z = q.n < 2 ? 0 : (i % 2 ? 1 : -1) * 1.2; f.fx = 1; f.fz = 0; f.tg = q.n; if (f.hp <= 0) f.hp = Math.round(f.maxHp * .5); f.raged = false; });
}
// Leichte und schwere Gegner: hast = wie schnell der nächste Angriff kommt, wucht = Rüstung beim Schlagen. trick = neue Tricks je Level (TRICKS in controllers.js): Höhere Gegner haben nicht nur mehr Leben, sie können auch mehr
const GEWICHT = { leicht: { hp: .85, hast: .6, tempo: 1.12, wucht: 0 }, schwer: { hp: 1, hast: -.35, tempo: .95, wucht: 1 }, normal: { hp: 1, hast: 0, tempo: 1, wucht: 0 } };
// Einen Schatten auf Platz i stellen
function stell(s, i, id, lv, x, z, chef) {
  lv = hoch(s, lv); const q = s.q, T = SCHATTEN[id], G = GEWICHT[T.art] || GEWICHT.normal, viele = chef ? 1 + (q.n - 1) * .75 : SCALE[q.n - 1] * (q.n > 1 ? 1.25 : 1), g = newFighter({ id, el: T.el, weapon: T.waffe, zweit: T.zweit, bulk: T.hp * G.hp * (1 + .07 * stufe(lv + 1)) * viele }, 1, 2, [x, z]);
  Object.assign(s.f[i], g, { mDmg: T.dmg * (1 + .05 * stufe(lv + 1)), raged: !chef, out: false, chief: !!chef, tg: 0, help: 0, wl: lv, ai: T.level, trick: Math.min(3, Math.floor(lv / 5)), hast: G.hast, wucht: G.wucht, mSpeed: G.tempo, wach: q.tor >= 0, tot: false, safe: LOCK.rise }); if (q.tor < 0) raus(s, s.f[i]); s.events.push({ type: 'arrive', who: i, boss: !!chef });
}
// Ist ein wacher Schatten in der Nähe von Platz i? Davon hängen Kamera, Sprint und Heilung ab
export const wachNah = (s, i, r) => s.f.some((f, k) => k >= s.q.n && !f.out && f.hp > 0 && f.wach && distance(f, s.f[i]) < r);
const frei = s => s.f.findIndex((f, i) => i >= s.q.n && i < s.f.length - 1 && f.out);
// Nächste Stufe der Geschichte. Schon Erreichtes (Licht) zählt sofort.
function weiter(s) { const q = s.q; if (q.stufe >= STUFEN.length - 1) return; q.stufe++; q.zahl = 0; q.offen = offenBei(q.stufe); if (q.stufe === NACHT_BIS) { q.uhr = ((5 - q.time / STUNDE) % 24 + 24) % 24; for (const f of s.f.slice(0, q.n)) f.fly = FLY.max; s.events.push({ type: 'morgen' }); } s.events.push({ type: 'stufe', n: q.stufe }); } // Nach dem ersten Tor geht zum ersten Mal die Sonne auf, und man kann fliegen
export const torOffen = (q, t) => { if (TORE[t].ab) return q.stufe >= TORE[t].ab; const k = STUFEN.findIndex(S => S.art === 'tor' && S.tor === t); return q.stufe >= k; };
// Warum ist ein Tor noch zu? Kurz und so, dass man weiß, was zu tun ist
export function torGrund(q, t) {
  if (TORE[t].ab) return `Erst das ${TORE[TORE[t].vor].name} schließen`;
  const k = STUFEN.findIndex(S => S.art === 'tor' && S.tor === t), S = STUFEN[q.stufe], vor = STUFEN.slice(q.stufe, k).find(o => o.art === 'tor');
  return vor ? `Erst das ${TORE[vor.tor].name} schließen` : S.art === 'licht' ? `Sammelt noch ${Math.max(1, S.n - q.licht)} Licht` : S.art === 'jagd' ? `Erst noch ${Math.max(1, S.n - q.zahl)} Schatten vertreiben` : 'Erst zurück zu Nuri';
}
export const torDran = q => { const S = STUFEN[q.stufe]; return S.art === 'tor' ? S.tor : -1; };
// Wo geht es weiter? Für Zeiger und Karte
export function zielOrt(s, i = 0) { // i = für welchen Spieler
  const q = s.q, S = STUFEN[q.stufe], a = s.f[i], hier = kiezBei(a.x, a.z), dort = S.art === 'geh' ? 0 : S.art === 'tor' ? TORE[S.tor].kiez : S.kiez ?? hier; if (inStadt(s) && hier >= 0 && dort !== hier && q.offen >> dort & 1) return BAHN.find(b => b.kiez === hier); // anderer Kiez: erst zum Bahnhof
  if (S.art === 'geh') return { x: LAGER.x, z: LAGER.z }; if (S.art === 'tor') return TORE[S.tor];
  if (S.art !== 'jagd') return null; let best = null, d = 1e9; RUDEL.forEach((r, k) => { const v = Math.abs(r.x - a.x) + Math.abs(r.z - a.z) + r.lv * 14; if (rudelDa(q, k) && (S.kiez ?? 0) === r.kiez && v < d) { d = v; best = r; } }); return best;
}

function lohn(s, i) { // Schatten auf Platz i besiegt: Erfahrung für alle, ein Funken Licht, manchmal Beute
  const q = s.q, f = s.f[i], T = SCHATTEN[f.id]; f.tot = true; q.kills++; q.neu += f.chief ? 10 : 1; q.licht += f.chief ? 10 : 1;
  for (let k = 0; k < q.n; k++) erfahrung(s, k, T.xp * (1 + .15 * f.wl) * (s.f[k].wl > f.wl + 5 ? .4 : 1) * (f.paar ? WELT.gemeinsam : 1)); if (f.paar) { f.paar = false; s.events.push({ type: 'zusammen', who: i }); } if (STUFEN[q.stufe].art === 'jagd' && q.tor < 0) { q.zahl++; if (q.zahl >= STUFEN[q.stufe].n) weiter(s); }
  s.events.push({ type: 'funke', who: i, x: f.x, z: f.z, n: f.chief ? 10 : 1 }); s.rng = s.rng * 48271 % 2147483647; const z = s.rng / 2147483647; if (!f.chief && z < (q.n === 1 && q.tor >= 0 ? .8 : .5)) q.beute.push({ id: ++q.bid, art: z < .13 ? 'dose' : 'herz', x: f.x, z: f.z, t: 0 }); waffenfall(s, f, z);
}
// Gefundene Waffen: Schatten mit Waffe lassen manchmal eine liegen, Wächter eine sehr starke (je Freund eine). Das Siegel liegt auf dem Weg dorthin: Der letzte Schatten vor dem Wächter hat es.
const FALLEN = { schwach: .14, stark: .4, siegel: .4 }; // Chance. Beim ersten Mal lassen Tore Siegel und Waffe immer da
function waffenfall(s, f, z) {
  const q = s.q, neu = q.tor >= 0 && torDran(q) === q.tor, hin = (art, x, k = 0) => q.beute.push({ id: ++q.bid, art, ...x, x: f.x + [0, 1.1, -1.1, 0][k], z: f.z + [0, .7, .7, -1.1][k], t: 0 });
  if (f.chief) { if (neu || z < FALLEN.stark) for (let k = 0; k < q.n; k++) hin('fund', { w: STARK[((q.tor >= 0 ? q.tor : f.wl) + k) % STARK.length] }, k); return; }
  if (q.tor >= 0 && q.reihe.length === 1 && !s.f.some((g, i) => i >= q.n && !g.out && g.hp > 0) && (neu && s.f.slice(0, q.n).some(o => !o.siegel) || z < FALLEN.siegel)) { hin('siegel', {}, 1); return; }
  if (SCHATTEN[f.id].waffe !== 'faust' && z > 1 - FALLEN.schwach) hin('fund', { w: SCHWACH.find(k => FUNDE[k].art === SCHATTEN[f.id].waffe) || SCHWACH[0] });
}
// Aufheben: nie eine stärkere gegen eine schwächere tauschen, dieselbe Art nur, wenn sie noch länger hält
const passtFund = (f, w) => { const h = f.slot ? f : f.w2; if (h?.beute && h.uses < 0 && FUNDE[h.beute]?.plus >= FUNDE[w].plus) return false; const t = tragVon(f); return !t || FUNDE[w].plus > FUNDE[t[0]].plus || FUNDE[w].plus === FUNDE[t[0]].plus && t[1] < FUNDE[w].uses * .5; };
// Siegel benutzen (Taste SIEGEL): macht die gefundene Waffe in der Hand für immer zur eigenen
export const siegelbar = f => f.siegel > 0 && f.hp > 0 && f.slot === 1 && f.uses > 0 && !!f.beute;
export function besiegeln(s, team) { team.forEach((f, i) => { if (!(f.neu & IN.SIEGEL) || !siegelbar(f)) return; f.siegel--; f.uses = -1; s.events.push({ type: 'gebunden', who: i, beute: f.beute }); }); }
function erfahrung(s, k, n) { const q = s.q, f = s.f[k], old = f.wl; q.xp[k] = Math.min(XP_MAX, q.xp[k] + Math.round(n)); if (levelOf(q.xp[k]).lv === old) return; alleWachsen(s); if (f.hp > 0) f.hp = f.maxHp; s.events.push({ type: 'wlevel', who: k, n: f.wl }); }

function streifen(s, team) { // Rudel tauchen auf, wenn jemand in die Nähe kommt, und verschwinden wieder, wenn alle weg sind
  const q = s.q, nah = (x, z) => team.reduce((m, f) => f.hp > 0 ? Math.min(m, Math.abs(f.x - x) + Math.abs(f.z - z)) : m, 1e9);
  for (const k in q.rudel) if (q.rudel[k].t > 0 && --q.rudel[k].t === 0) delete q.rudel[k];
  if (s.frame % 12 === 0) for (const { r, k, d } of RUDEL.map((r, k) => ({ r, k, d: rudelDa(q, k) ? nah(r.x, r.z) : 1e9 })).filter(o => o.d < WELT.sehen).sort((a, b) => a.d - b.d || a.k - b.k)) r.wer.forEach((id, b) => {
    if (!(rudelDa(q, k) >> b & 1) || q.platz.some(p => p && p[0] === k && p[1] === b)) return; let i = frei(s);
    if (i < 0) { let m = d + 4; s.f.forEach((f, n) => { if (n < q.n || n === s.f.length - 1 || f.wach || f.hp <= 0) return; const v = nah(f.x, f.z); if (v > m) { m = v; i = n; } }); if (i < 0) return; weg(s, i); } // kein Platz: ein weiter entfernter Schatten, der noch schläft, macht Platz
    stell(s, i, id, r.lv, r.x + (b ? 1.3 : -.4), r.z + (b ? .9 : 0)); q.platz[i - q.n] = [k, b];
  });
  for (let i = q.n; i < s.f.length; i++) {
    const f = s.f[i], p = q.platz[i - q.n]; if (f.out || !p || p[0] < 0) continue; const d = nah(f.x, f.z);
    if (f.hp > 0) { if (!f.wach && (d < WELT.wach || f.hp < f.maxHp)) { s.f.forEach((g, k) => { if (k >= q.n && q.platz[k - q.n]?.[0] === p[0]) g.wach = true; }); s.events.push({ type: 'wach', who: i }); } if (d > WELT.weg && !['cineD', 'cineA', 'kontA', 'kontD', 'duel'].includes(f.state)) weg(s, i); }
    else if (f.state === 'ko' && f.sf >= MISSION.out) { const Q = q.rudel[p[0]] ||= { n: rudelDa(q, p[0]), t: 0 }; Q.n &= ~(1 << p[1]); if (!Q.n) Q.t = WELT.wieder; weg(s, i); }
  }
}
// ---- Starke Gegner, die frei herumlaufen. Wo einer gerade ist, folgt aus der Zeit, deshalb steht im Zustand nur, wer besiegt ist. ----
export const laeuferVon = (s, i = s.f.length - 1) => { const p = s.q?.welt && s.q.platz[i - s.q.n]; return p && p[0] < 0 ? LAEUFER[-1 - p[0]] : null; };
export const laeuferOrt = (q, o) => runde(o, q.time * WELT.gang);
const frei2 = (a, b, offen) => { const n = Math.ceil(distance(a, b)); for (let k = 1; k < n; k++) if (inWand(a.x + (b.x - a.x) * k / n, 1, a.z + (b.z - a.z) * k / n, offen)) return false; return true; }; // kein Haus dazwischen
function laufen(s, team) {
  const q = s.q, i = s.f.length - 1, f = s.f[i], nah = p => team.reduce((m, o) => o.hp > 0 && !o.fahrt ? Math.min(m, distance(o, p)) : m, 1e9); for (const k in q.tot) if (--q.tot[k] <= 0) delete q.tot[k];
  if (f.out) { if (s.frame % 12) return; let best = -1, d = WELT.fern; LAEUFER.forEach((o, k) => { if (q.tot[k] || !(q.offen >> o.kiez & 1)) return; const v = nah(laeuferOrt(q, o)); if (v > 24 && v < d) { d = v; best = k; } }); if (best < 0) return; const o = LAEUFER[best], p = laeuferOrt(q, o); stell(s, i, o.id, o.lv, p.x, p.z, true); s.events.pop(); q.platz[i - q.n] = [-1 - best, 0]; Object.assign(f, { mSpeed: .84, war: f.maxHp, mued: 0, hx: p.x, hz: p.z }); s.events.push({ type: 'laeufer', who: i }); return; }
  const o = laeuferVon(s, i); if (f.hp <= 0) { if (f.state === 'ko' && f.sf >= MISSION.out) { q.tot[LAEUFER.indexOf(o)] = WELT.wieder * 3; weg(s, i); } return; } if (['cineD', 'cineA', 'kontA', 'kontD', 'duel'].includes(f.state)) return; const d = nah(f), p = laeuferOrt(q, o);
  if (f.wach) { f.sprint = 1; if (d > WELT.los || d > 12 && Math.hypot(f.x - f.hx, f.z - f.hz) > WELT.revier) { f.wach = false; f.mued = 300; s.events.push({ type: 'verloren', who: i }); } f.war = f.hp; return; }
  const weit = distance(f, p); f.sprint = Math.max(.3, Math.min(1.7, weit / 2.5)); if (f.mued > 0) f.mued--; const getroffen = f.hp < f.war; if (!getroffen && f.hp < f.maxHp) f.hp = Math.min(f.maxHp, f.hp + Math.ceil(f.maxHp * .004)); f.war = f.hp;
  if (getroffen || !f.mued && s.frame % 6 === 0 && d < WELT.blick && team.some(a => a.hp > 0 && distance(a, f) < WELT.blick && frei2(a, f, q.offen))) { f.wach = true; f.hx = f.x; f.hz = f.z; s.events.push({ type: 'wach', who: i, stark: true }); return; }
  if (d > WELT.fern + 20) weg(s, i); else if (weit > 14 && d > 34) { f.x = p.x; f.z = p.z; raus(s, f); } // hängt fest und ist weit weg: weiter auf seiner Runde
}
// Wie gefährlich ist der Gegner auf Platz k für den Spieler auf Platz i? 0 leicht, 1 machbar, 2 gefährlich, 3 zu stark. Verglichen wird, wer wen schneller besiegen würde.
export const GEFAHR = [['leicht', '#7dffb0'], ['machbar', '#ffd21f'], ['gefährlich', '#ff9a3a'], ['zu stark', '#ff4a3a']];
export function gefahr(s, i, k) { const a = s.f[i], b = s.f[k], v = Math.sqrt(b.maxHp / (b.chief ? 1 + (s.q.n - 1) * .75 : SCALE[s.q.n - 1] * (s.q.n > 1 ? 1.25 : 1)) * b.mDmg / (a.maxHp * a.mDmg)); return v < GRENZEN[0] ? 0 : v < GRENZEN[1] ? 1 : v < GRENZEN[2] ? 2 : 3; }
export const GRENZEN = [.6, .85, 1.1]; // aus Probekämpfen: unter .6 gewinnt ein mittlerer Computer immer, bei .8 etwa die Hälfte, ab 1.1 fast nie
function aufheben(s, team) { const q = s.q; for (const b of q.beute) { b.t++; if (b.t < 25) continue; const k = team.findIndex(f => f.hp > 0 && f.y < 1.2 && (b.art !== 'fund' || passtFund(f, b.w)) && distance(f, b) < (b.w || b.art === 'siegel' ? q.phase === 'sieg' ? 60 : 1.1 : .85)); if (k < 0) continue; const f = team[k]; b.t = 1e9;
  if (b.art === 'siegel') { for (const o of team) o.siegel = Math.min(SIEGEL_MAX, o.siegel + 1); s.events.push({ type: 'siegel', who: k, x: b.x, z: b.z }); continue; } // jeder Freund bekommt eins
  if (b.w) { if (['cineA', 'cineD', 'kontA', 'kontD'].includes(f.state)) { b.t = 30; continue; } aufnehmen(f, fundWaffe(b.w), true); s.events.push({ type: 'fund', who: k, w: b.w, x: b.x, z: b.z }); continue; }
  if (b.art === 'herz') f.hp = Math.min(f.maxHp, f.hp + Math.round(f.maxHp * .25)); else f.power = POWER.time; s.events.push(b.art === 'herz' ? { type: 'herz', who: k } : { type: 'power', who: k, x: b.x, z: b.z }); } q.beute = q.beute.filter(b => b.t < 60 * 40); }

export function weltStep(s) { // einmal je Schritt, nach dem Kampf
  const q = s.q, team = s.f.slice(0, q.n); q.t++; q.time++; if (q.time === 2) s.events.push({ type: 'stufe', n: q.stufe, erst: true });
  if (q.stufe < NACHT_BIS) for (const f of team) f.fly = 0; // Fliegen lernt man mit dem ersten geschlossenen Tor
  if (q.phase === 'fade') { if (q.t < MISSION.fade) return; const t = q.ziel; if (t >= 0) hinein(s, t); else stadt(s, q.heim || LAGER); q.heim = null; go(q, 'start'); return; }
  if (q.phase === 'lost') { if (q.t < WELT.heim) return; for (const f of team) { f.hp = Math.round(f.maxHp * .7); f.raged = false; } q.heim = q.tor >= 0 ? draussen(q.tor) : LICHTER[Math.max(0, kiezBei(team[0].x, team[0].z))]; q.ziel = -1; go(q, 'fade'); return; }
  if (q.phase === 'start') { if (q.t >= (q.tor < 0 ? 20 : WELT.start)) { go(q, 'fight'); if (q.tor >= 0) s.events.push({ type: 'go' }); } return; }
  for (let i = q.n; i < s.f.length; i++) if (!s.f[i].out && s.f[i].hp <= 0 && !s.f[i].tot) lohn(s, i);
  besiegeln(s, team); aufheben(s, team); hilfe(s, team); if (q.phase !== 'fight') return;
  if (q.tor >= 0) { for (const f of team) f.umstieg = false; imTor(s); return; }
  streifen(s, team); laufen(s, team); wetterStep(s, team, raus); const ruhe = i => !wachNah(s, i, 11); tasten(s, team);
  team.forEach((f, i) => {
    const still = ruhe(i); roller(s, f, i, still); bahn(s, f, i, still);
    f.sprint = still && f.state === 'run' && f.sf > 24 ? Math.min(f.roll ? WELT.roller : WELT.sprint, 1 + (f.sf - 24) / (f.roll ? 24 : 45)) : still && f.state === 'fly' && f.sf > 12 ? Math.min(WELT.flug, 1 + (f.sf - 12) / 30) : 1; // wer weiterläuft, wird schneller: Die Straßen sind so lang wie in echt
    if (f.hp <= 0 || !still) return;
    const heim = LICHTER.some(l => distance(f, l) < l.r); if (f.hp < f.maxHp && s.frame % 6 === 0) f.hp = Math.min(f.maxHp, f.hp + Math.ceil(f.maxHp * (heim ? .02 : .003)));
  });
  const S = STUFEN[q.stufe]; if (S.art === 'geh' && team.some(f => f.hp > 0 && distance(f, LAGER) < 4)) weiter(s); if (S.art === 'licht' && q.licht >= S.n) weiter(s); if (S.art === 'kiez' && team.some(f => f.hp > 0 && !f.fahrt && kiezBei(f.x, f.z) === S.kiez)) weiter(s);
  oeffnen(s, team);
}
// ---- Durch ein Tor: in den Kreis davor laufen oder in der Nähe den Knopf (Taste ROLL) drücken. Alle gehen zusammen hinein, wer geht oder angegriffen wird, bricht ab. ----
export const torBei = f => TORE.findIndex(T => distance(f, T) < WELT.torNah); // auch verschlossene
export const torBereit = (s, i) => { const t = torBei(s.f[i]); return t >= 0 && torOffen(s.q, t) && s.f[i].hp > 0 && !s.f[i].fahrt && !wachNah(s, i, 11) ? t : -1; };
export const torZeit = s => s.f.slice(0, s.q.n).every(f => distance(f, TORE[s.q.auf]) < WELT.dabei) ? WELT.warten : WELT.holen;
function tasten(s, team) { // vor einem offenen Tor heißt ROLL „Hineingehen“, noch einmal gedrückt „Abbrechen“
  const q = s.q; team.forEach((f, i) => { if (!f.umstieg) return; const t = torBereit(s, i); if (t < 0) return; f.umstieg = false; if (q.auf < 0) starten(s, t, i, true); else if (q.wer === i && q.knopf) halt(s); });
}
function starten(s, t, i, knopf) { const q = s.q; q.auf = t; q.wer = i; q.knopf = knopf; q.steht = 0; s.events.push({ type: 'toran', who: i, n: t, weit: torZeit(s) > WELT.warten }); }
function halt(s) { const q = s.q; q.auf = q.wer = -1; q.knopf = false; q.steht = 0; }
function oeffnen(s, team) {
  const q = s.q, imKreis = (i, t) => team[i].y <= 0 && distance(team[i], TORE[t]) < WELT.tor;
  if (q.auf >= 0 && (torBereit(s, q.wer) !== q.auf || !q.knopf && !imKreis(q.wer, q.auf))) halt(s);
  if (q.auf < 0) { const i = team.findIndex((f, k) => { const t = torBereit(s, k); return t >= 0 && imKreis(k, t); }); if (i < 0) return; starten(s, torBei(team[i]), i, false); }
  if (++q.steht >= torZeit(s)) { const t = q.auf; halt(s); q.ziel = t; go(q, 'fade'); }
}
// E-Scooter: Taste ROLL steigt auf und ab. Sobald Schatten aufwachen oder man kämpft, springt man von selbst ab.
export const darfRollen = (s, i) => inStadt(s) && s.q.stufe >= 1 && s.f[i].hp > 0 && !wachNah(s, i, WELT.ohneRoller);
function roller(s, f, i, still) {
  const an = f.umstieg; f.umstieg = false; if (f.roll && (!still || f.y > .05 || !['idle', 'walk', 'run', 'land'].includes(f.state))) { f.roll = 0; s.events.push({ type: 'roller', who: i, an: false }); return; }
  if (!an || f.fahrt || !f.roll && (!darfRollen(s, i) || f.y > .05 || !['idle', 'walk', 'run', 'land'].includes(f.state))) return; f.roll = f.roll ? 0 : 1; s.events.push({ type: 'roller', who: i, an: !!f.roll });
}
// U-Bahn: jeder fährt für sich. Kurz am Eingang stehen, dann wird es für diesen Spieler dunkel und er steigt am nächsten offenen Bahnhof aus. bahn = -1: gerade angekommen, erst weggehen
export const bahnhofBei = f => BAHN.findIndex(b => distance(f, b) < 1.7);
function bahn(s, f, i, still) {
  const q = s.q; if (f.fahrt) {
    f.vx = f.vz = 0; f.safe = 30; if (++f.fahrt === WELT.fahrt >> 1) { const n = f.nach, b = BAHN[n]; f.x = b.x + [0, 1.3, -1.3, 2.6][i]; f.z = b.z + .5; f.fx = 0; f.fz = 1; raus(s, f); set(f, 'idle'); s.events.push({ type: 'bahn', who: i, n }); } if (f.fahrt >= WELT.fahrt) { f.fahrt = 0; f.bahn = -1; } return;
  }
  const n = bahnhofBei(f); if (n < 0) { if (f.bahn > 0 || BAHN.every(b => distance(f, b) > 3.4)) f.bahn = 0; return; } if (f.bahn < 0 || f.hp <= 0 || !still || f.state !== 'idle') { if (f.bahn > 0) f.bahn = 0; return; }
  const offen = BAHN.map((b, k) => k).filter(k => q.offen >> BAHN[k].kiez & 1); if (offen.length < 2) return; if (++f.bahn < WELT.bahn) return; f.nach = offen[(offen.indexOf(n) + 1) % offen.length]; f.fahrt = 1; f.roll = 0; s.events.push({ type: 'einsteigen', who: i, n: f.nach });
}
const draussen = t => ({ x: TORE[t].x, z: TORE[t].z + 3 });
function imTor(s) {
  const q = s.q, T = TORE[q.tor]; for (let i = q.n; i < s.f.length; i++) if (!s.f[i].out && s.f[i].hp <= 0 && s.f[i].state === 'ko' && s.f[i].sf >= MISSION.out) { if (s.f[i].big) Object.assign(q, { boss: '', zones: [], auf: -1 }); weg(s, i); }
  if (T.gruppen) lager(s, T); else
  { const da = s.f.filter((f, i) => i >= q.n && !f.out).length; if (q.reihe.length && s.frame % 20 === 0) { const chef = q.reihe.length === 1, i = frei(s); if (i >= 0 && da < (q.n === 1 ? s.f[0].wl > T.lv + 2 ? 2 : 1 : s.f.length - q.n - 1) && !(chef && da)) { const k = i - q.n; stell(s, i, q.reihe.shift(), chef ? T.lv + 1 : T.lv, 8.4, [0, -2.4, 2.4][k % 3], chef); } } }
  if (q.reihe.length || s.f.some((f, i) => i >= q.n && !f.out)) return;
  const neu = torDran(q) === q.tor; for (let k = 0; k < q.n; k++) { erfahrung(s, k, (40 + 20 * T.lv) * (neu ? 1 : T.gruppen ? .8 : .5)); if (s.f[k].hp <= 0) { s.f[k].hp = 1; set(s.f[k], 'getup'); } s.f[k].hp = Math.max(s.f[k].hp, Math.round(s.f[k].maxHp * .6)); } q.licht += 15; q.neu += 15;
  s.events.push({ type: 'torzu', n: q.tor, neu }); if (neu) weiter(s); q.heim = draussen(q.tor); q.ziel = -1; q.phase = 'sieg'; q.t = 0;
}
// Andere Welten: Die Gegner schlafen in Lagern, bis jemand nah kommt oder einer getroffen wird. Das nächste Lager füllt sich erst, wenn das alte leer ist, ganz am Ende wartet der Riese.
function lager(s, T) {
  const q = s.q, team = s.f.slice(0, q.n), L = s.f.slice(q.n), nah = p => team.reduce((m, f) => f.hp > 0 ? Math.min(m, distance(f, p)) : m, 1e9);
  if (q.boss) { if (s.f[q.n].hp > 0) flaechen(s); return; }
  if (q.reihe.length && s.frame % 12 === 0) {
    const [id, g, k] = q.reihe[0], leerer = L.every(f => f.out), i = frei(s); if (g !== q.lager && leerer) q.lager = g;
    if (g === q.lager && i >= 0) {
      const G = T.gruppen[g]; if (!G) { const B = WELTBOSSE[T.riese]; q.reihe.shift(); stell(s, i, id, T.lv + 1, T.thron.x, T.thron.z, true); s.events.pop(); Object.assign(s.f[i], { big: B.big, raged: true, wut: 0, cool: 130, last: '', treu: 0, fx: -1, fz: 0 }); Object.assign(q, { boss: T.riese, seit: q.time, zones: [], halb: false, auf: 0 }); s.events.push({ type: 'bossda', who: i, id: T.riese }); return; }
      const wach = L.some(f => !f.out && f.wach); q.reihe.shift(); stell(s, i, id, T.lv, G.x + [0, 1.7, -1.5, .4, 2.6][k % 5] + (wach ? 2.5 : 0), G.z + [0, 1.3, 1.5, -1.8, -1][k % 5], false); s.f[i].wach = wach; s.f[i].fx = -1; s.f[i].fz = 0;
    }
  }
  const da = L.filter(f => !f.out && f.hp > 0); if (da.some(f => !f.wach && (nah(f) < 6.5 || f.hp < f.maxHp))) { for (const f of da) f.wach = true; s.events.push({ type: 'wach', who: s.f.indexOf(da[0]) }); }
  if (!da.some(f => f.wach) && s.frame % 6 === 0) for (const f of team) if (f.hp > 0 && f.hp < f.maxHp) f.hp = Math.min(f.maxHp, f.hp + Math.ceil(f.maxHp * .004)); // Verschnaufen zwischen zwei Lagern
}
function hilfe(s, team) { // Aufhelfen wie im Straßenkampf. Liegen alle, geht es zurück ins Licht, Erfahrung bleibt.
  const q = s.q; if (q.phase === 'sieg') { if (q.t >= 130) go(q, 'fade'); return; } let up = 0; team.forEach((f, i) => {
    if (f.hp > 0) { up++; return; } if (f.state !== 'ko') { up++; return; } const near = team.some((o, k) => k !== i && o.hp > 0 && o.y <= 0 && ['idle', 'walk', 'block'].includes(o.state) && distance(o, f) < MISSION.near); f.help = near ? f.help + 1 : Math.max(0, f.help - 1); const selbst = q.lives > 0 && f.sf >= 100; if (selbst) q.lives--; else if (f.help < MISSION.help) return; // allein steht man je Tor einmal von selbst wieder auf
    f.hp = Math.round(f.maxHp * (selbst ? .6 : MISSION.back)); f.help = 0; f.raged = false; f.guard = 100; set(f, 'getup'); f.safe = LOCK.safe; up++; s.events.push({ type: 'helped', who: i });
  });
  if (!up && !q.lives && team.every(f => f.sf >= 60)) { go(q, 'lost'); s.events.push({ type: 'beaten' }); }
}
