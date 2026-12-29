// Startpunkt: verbindet Eingabe, Kampflogik und Grafik. Die Logik läuft immer mit 60 Schritten pro Sekunde.
import { createState, step, wucht } from './sim/fight.js';
import { LEVELS, humanController, npcController, calmController, missionController, rumbleController } from './sim/controllers.js';
import { createMission, GANG, STREETS } from './sim/mission.js';
import { createBoss, BOSSE, RIESEN, cleanStufe } from './sim/boss.js';
import { createWelt, wuchtWelt, wachNah, WELT, passt, standVon, gefahr, GEFAHR, laeuferVon } from './sim/welt.js';
import { rangOf, schub, wirksam } from './data/level.js';
import { SCHATTEN, TORE, BAHN, cleanWelt, zusammen } from './data/welt.js';
import { Schattentore, FIGUREN, NACHTS } from './ui/schattentore.js';
import { createRumble, ranking } from './sim/rumble.js';
import { View } from './render/view.js';
import { Input } from './ui/input.js';
import { Sound } from './ui/audio.js';
import { Hud, bahn } from './ui/hud.js';
import { Menu, loadSettings } from './ui/menu.js';
import { FIGHTERS, FIXED, HAUPT, statsOf } from './data/fighters.js';
import { load, store, erreicht, kannVon, danke, gainXp, XP_FACTOR, wallet, progress, unlock, learn, need, points, hurtRito, cleanStats, STATS, STAT_MAX, LEVEL_MAX } from './data/profile.js';
import { ELEMENTS, FREUND } from './data/elements.js';
import { OPTIONS, WEAPONS, zweitVon } from './data/looks.js';
import { ARENAS } from './render/arena.js';
import { Ubahn } from './ui/ubahn.js';
import { naturTon } from './ui/naturton.js';
import { Coach, LESSONS, DRILLS } from './ui/coach.js';
import { IN, SHOW, mehrere, BAGS, TEMPO, createGym, shell, shove, sceneOf, teamOf, side as sideOf } from './sim/fight.js';
import { MOVES } from './data/moves.js';
import { GYM_STATES, placeOf, moveOf } from './net/room.js';
import { erbeuten } from './data/beute.js';
import { ARCADE, today } from './data/extras.js';
import { opt, buzz, wieFrueher } from './ui/settings.js';
import { spruehen } from './ui/spruehen.js';
import { Replay, canRecord, record, shareFile } from './ui/replay.js';
import { Shop } from './ui/shop.js';
import { Minis } from './ui/minispiele.js';
import { Streckenkarte } from './ui/streckenkarte.js';
import { SACK, newSack, sackStep } from './sim/sandsack.js';
import { newKonterspiel, konterFoe, konterspielStep } from './sim/konterspiel.js';
import { Lobby } from './ui/lobby.js';
import { Tips } from './ui/tips.js';
import { Kommentar } from './ui/kommentar.js';
import { Knoepfe } from './ui/knoepfe.js';
import { drawQr } from './ui/qr.js';
import { Notfall } from './ui/notfall.js';
import { GymBots, BOT } from './net/gymbots.js';
import { icon, vergleich, wirkung } from './ui/staerke.js';
import { powerOf, talentStage, TALENTS } from './data/power.js';
import { TECHNIK, PRUEFUNG, MEISTER, FOLGE, ueben, zielText, testText, cleanKann } from './data/baum.js';
import { spruchVon } from './data/auftritt.js';
import { buchen, titelName } from './data/karriere.js';
import { SPRUCH, GUTES, guteTat, trost, SENSEI } from './data/weisheit.js';
import { SCHWUR, stilOf, typName } from './data/rollen.js';
import { Baum } from './ui/baum.js';
import { Session } from './net/rollback.js';
import { Vertretung, Heimkehr, HOLEN } from './net/rueckkehr.js';
import { Wahl } from './ui/wahl.js';
import { Konto, extraOf, codeOf } from './net/konto.js';
import { Social } from './ui/freunde.js';
import { Da } from './net/da.js';

const $ = id => document.getElementById(id), STEP = 1 / 60;
const TEST = new URLSearchParams(location.search).has('test'); // nur für automatische Tests: Zeit läuft nicht von allein
Object.assign(FIGHTERS, GANG, FIGUREN, RIESEN); // die Bande aus dem Straßenkampf, nicht auswählbar
const COINS = { weak: 8, medium: 15, strong: 25, boss: 40, online: 25 };

async function start() {
  await Promise.all(['900 italic 40px "Barlow Condensed"', '600 20px "Barlow Condensed"'].map(f => document.fonts.load(f, 'Ä'))).catch(() => {});
  load(); wieFrueher(wallet.fights); const cfg = loadSettings(), view = new View($('scene'), cfg.arena), input = new Input($('controls')), sound = new Sound(), replay = new Replay(), tips = new Tips(), talk = new Kommentar(), body = document.body.classList;
  let zug = null, s, prev, controllers, acc = 0, last = 0, playing = false, slowmo = 0, xp = 0, stage = -1, ended = null, net = null, film = null, lobby = null, coach = null, seen = '', gym = null, shop = null, street = false, welt = null, inWelt = false, rumble = false, riese = false, probe = null, kspiel = null, naechste = '', gezaehlt = false, geist = null; // geist: Gegner ist der Kämpfer eines Freundes, gespielt vom Computer
  const pos = () => s.f.map(f => ({ x: f.x, y: f.y, z: f.z })), names = () => s.f.map(f => FIGHTERS[f.id].name), sides = () => s.f.length > 2 ? ['Team Rot', 'Team Blau'] : names();
  const pitch = L => (L.sex === 'f' ? 215 : 128) * (1.12 - L.tall * .12 - L.broad * .1) / (L.big ? 1.6 : 1);
  function begin(state, me) { // gemeinsamer Anfang für alle Kampfarten
    ritoGrow(); if (gezaehlt) { gezaehlt = false; store(); } probe = kspiel = null; body.remove('sack'); booked = 0; s = state; prev = pos(); acc = 0; slowmo = 0; xp = 0; ended = null; film = null; replay.clear(); view.fx.heal(); view.mend(); view.replay = 0; view.home(); input.clear(); body.remove('cine', 'gag', 'gagme', 'gagnow', 'replay', 'waiting', 'intro'); $('entry').hidden = true; sound.pitch = s.f.map(f => pitch(FIGHTERS[f.id].look)); hud.me = me; hud.watch = net?.local === -1; view.me = net?.local === -1 ? -1 : me; hud.reset(s);
  }
  // Rito wird durch jeden Schaden stärker, den er einsteckt, auch als Computergegner. Gebucht wird am Ende eines Kampfs, beim Abbrechen und beim Weglegen des Handys.
  let booked = 0; const isRito = i => net ? i === net.local && cfg.p1.id === 'rito' : s.f[i].id === 'rito';
  function ritoGrow(quiet = false) {
    if (!s) return null; const all = s.st.reduce((n, q, i) => n + (isRito(i) ? q.took : 0), 0) + (s.r && !net ? s.r.board.reduce((n, b) => n + (b.id === 'rito' ? b.took : 0), 0) : 0), dmg = all - booked; if (dmg <= 0) return null; booked = all; const from = powerOf(FIGHTERS.rito); hurtRito(dmg, !s.match && (!s.q || !!s.q.train)); const to = powerOf(FIGHTERS.rito);
    if (to > from && !quiet) toast(`Rito hat eingesteckt und wird stärker: Kampfkraft ${to}`); return { dmg, from, to };
  }
  const rnd = () => 1 + Math.floor(Math.random() * 1e9);
  // Ich selbst als Kämpfer: Stil, Techniken aus dem Baum und Meisterschaft kommen mit. Nur für Kämpfe gegen den Computer, online entscheidet onlineStart.
  const ich = () => ({ stil: stilOf(cfg.p1.stil, FIGHTERS[cfg.p1.id].look.weapon), kann: cleanKann(kannVon(cfg.p1.id)) });
  // Üben, Meisterschaft und gute Taten mitzählen. Boxsäcke und Prüfungen zählen nicht als Übung.
  function zaehlen(e) {
    const me = net ? net.local : 0, f = FIGHTERS[cfg.p1.id]; if (me < 0 || coach) return; const mein = e.who === me, was = e.type === 'evade' && mein && e.perfect ? 'dodge' : e.type === 'parry' && mein && !e.shot ? 'parry' : e.type === 'hit' && mein && e.move === 'throw' ? 'grab' : e.type === 'hit' && mein && e.combo === 5 ? 'kombo' : e.type === 'cine' && !e.fin && mein ? 'cine' : e.type === 'power' && e.form && mein ? 'form' : '';
    if (probe) { if (was === probe.test[0]) probe.n++; return; } if (e.to >= 0 && s.f[e.to]?.bag) return;
    if (was) { const neu = ueben(f, was); gezaehlt = true; if (neu) { toast(`${TECHNIK[neu].name}: bereit für die Prüfung beim Sensei!`); sound.play({ type: 'coin' }); } }
    const w = e.type === 'hit' && mein && MOVES[e.move]?.weapon; if (w && w in FOLGE) { gezaehlt = true; if (f.kar) f.kar.w[w]++; if (++wallet.meister[w] === MEISTER) { toast(`Meister mit ${WEAPONS[w].name}: ${FOLGE[w]}! Tippe viermal Schlag`); sound.play({ type: 'level' }); } }
    if (e.type === 'torzu' && s.q?.welt) for (const t of buchen(f, { art: 'tor', won: true })) toast(`Neuer Titel: ${t}`);
    if (e.type === 'helped' && s.q && !s.q.train && e.who !== me && s.q.n > 1 && s.f[me].hp > 0 && Math.hypot(s.f[me].x - s.f[e.who].x, s.f[me].z - s.f[e.who].z) < 2.5) gut();
  }
  function gut() { const g = guteTat(wallet.gut, today()); if (g.lohn) wallet.coins += GUTES.taler; gezaehlt = true; toast(g.lohn ? `Gute Tat: +${GUTES.taler} Taler` : 'Gute Tat'); return g; }
  // ---- Prüfung beim Sensei: ein kurzer Kampf mit einer Aufgabe. Geschafft ist sie, sobald die Aufgabe erfüllt ist, gewinnen muss man nicht. ----
  function pruefen(k) { stage = -1; coach = null; naechste = k; go(false); toast(testText(TECHNIK[k].test)); }
  function probeStep() { // läuft nach jedem Schritt
    const P = probe, [was, n] = P.test, f = s.f[0]; if (P.ok) { if (++P.t > 50) probeEnd(true); return; } if (s.phase === 'fight') P.t++; const da = was === 'halten' ? P.t >= n * 60 && f.hp > 0 : was === 'sieg' ? s.phase === 'over' && s.winner === 0 && s.f[0].wins >= s.need : P.n >= n;
    if (da) { P.ok = true; P.t = 0; hud.banner('Bestanden!', '#7dffb0'); sound.play({ type: 'level' }); } else if (s.phase === 'done') probeEnd(false);
  }
  function probeEnd(ok) {
    const k = probe.k, T = TECHNIK[k], f = FIGHTERS[cfg.p1.id]; probe = null; if (ok && f.weg && !f.weg.tech.includes(k)) { f.weg.tech.push(k); if (f.weg.ziel === k) f.weg.ziel = ''; wallet.coins += T.taler || 30; toast(`${T.name} gelernt! +${T.taler || 30} Taler`); store(); }
    ended = { state: s }; setPlaying(false); baum.draw(ok ? SPRUCH.ja : SPRUCH.nein); menu.show('kraft');
  }
  function newFight(show = false) { // gegen den Computer. stage >= 0: Arcade, train: Training, coach: Übung
    const who = c => ({ ...c, weapon: FIGHTERS[c.id].look.weapon, ...(coach ? { weapon: 'faust', zweit: c === cfg.p1 ? 'schwert' : '' } : { zweit: zweitVon(FIGHTERS[c.id].look) }), stats: statsOf(FIGHTERS[c.id]) }), a = ARCADE[stage], free = !!coach, k = naechste, T = k && TECHNIK[k]; naechste = ''; net = null; body.remove('watching'); body.toggle('coached', !!coach); view.low = !!coach; $('coach').hidden = !coach;
    view.setArena(k ? 'dojo' : a ? a.arena : coach ? 'gym' : cfg.arena); view.arena.audience(!coach && !k); const me = humanController(input); controllers = coach ? [{ read: st => coach.me(st, me.read()) }, { read: st => coach.foe(st) }] : [me, npcController(k ? T.test[0] === 'sieg' ? 'boss' : T.test[0] === 'cine' || T.test[0] === 'grab' ? 'medium' : 'strong' : a ? a.level : cfg.level, rnd())];
    if (k) { begin(createState({ p1: { ...who(cfg.p1), ...ich() }, p2: { id: 'sensei', el: 'earth', weapon: 'faust', bulk: 1.3 }, match: true, rules: { need: T.test[0] === 'sieg' ? 2 : 1, time: PRUEFUNG.time, arms: 0 }, items: false, seed: rnd() }), 0); if (T.test[0] === 'cine') s.f[0].energy = 100; probe = { k, test: T.test, n: 0, t: 0, ok: false }; return; }
    begin(createState({ p1: { ...who(cfg.p1), ...(coach ? {} : { ...ich(), schwur: cfg.schwur }) }, p2: a ? { ...who({ id: a.id, el: a.el }), bulk: a.bulk } : geist && !coach ? who({ id: 'geist', el: geist.el, stil: geist.stil, kann: geist.kann }) : who(cfg.p2), refill: true, match: !free, rules: a ? { arms: 1 } : coach ? { arms: 2 } : cfg.rules, items: !coach && cfg.items, limit: !coach, seed: rnd(), show: show && !free && opt.show }), 0); if (coach) coach.fresh = true;
  }
  const hud = new Hud(createState({ p1: { id: 'riko', el: 'fire' }, p2: { id: 'amal', el: 'water' } })), restart = () => inWelt ? weltStart() : rumble ? rumbleStart() : kspiel ? kspielStart() : riese ? bossStart() : street ? streetStart() : gym?.solo ? gymStart(true, !!gym.game) : newFight(); newFight();

  const toast = t => bahn.toast(t);
  // Alles zählt für den Hauptkämpfer: Spielt man mal eine andere Figur, bekommt er die Hälfte
  function giveXp(k) { const f = FIGHTERS[HAUPT], fremd = cfg.p1.id !== HAUPT, got = Math.round(xp * k * (fremd ? .5 : 1)); xp = 0; if (!f || !got) return null; const from = { level: f.level, xp: f.xp }, up = gainXp(f, got); store(); return { got, up, from, f, fremd }; }
  // Im freien Training gibt es weder Taler noch Erfahrung noch Punkte (mit dem Besitzer so abgesprochen), dafür darf man dort alles.
  // Belohnung am Ende eines ganzen Kampfs
  function award(won, me, mode, level) {
    const had = wallet.coins, st = s.st[me], k = mode === 'online' ? 1.7 : XP_FACTOR[level], f = FIGHTERS[cfg.p1.id], lines = [], beute = mode !== 'online' && won ? SCHWUR[cfg.schwur].beute : 1; xp = beute * ((st.dmg / s.f[s.f[me].tg].maxHp * 1000) * .035 + s.f[me].wins * 45) * k; if (won && f.stats) f.wins++; const gain = giveXp(1);
    let coins = Math.round((COINS[mode === 'online' ? 'online' : level] || 0) * (won ? 1 : .4) * beute); if (beute > 1) lines.push(`Schwur gehalten: +${Math.round((beute - 1) * 100)} % Beute`); const fresh = progress({ won, mode, level, st });
    if (mode === 'arcade' && won) { const first = stage === wallet.arcade; if (first) { wallet.arcade++; coins += 20; if (wallet.arcade === ARCADE.length) { coins += 150; if (unlock('hat:krone')) lines.push('Krone freigeschaltet'); } } }
    lines.push(...karriere({ won, kombo: st.best })); wallet.coins += coins; store(); for (const q of fresh) lines.push('Aufgabe geschafft: ' + q); if (fresh.length) sound.play({ type: 'coin' }); return { gain, coins: wallet.coins - had, text: lines.join(' · ') };
  }

  // Karriere: Ergebnis beim gewählten eigenen Kämpfer eintragen, neue Titel melden
  const karriere = o => { const L = buchen(FIGHTERS[cfg.p1.id], o); if (L.length) store(); return L.map(t => `Neuer Titel: ${t}`); };
  function present(events, leise = false) { // Ereignisse zeigen und hörbar machen
    for (const e of events) { zaehlen(e); if (['show', 'entry', 'round'].includes(e.type)) intro(e); view.event(e, s); hud.event(e, s); welt?.event(e, s); if (leise) continue; /* Verpasstes nachholen: ohne Lärm */ talk.event(e, s); sound.play(e.type === 'kodown' && (s.q || s.r) ? { ...e, small: !s.f[e.who].chief && !(s.r && [e.who, s.f[e.who].by].includes(hud.me)) } : e); if (e.type === 'hit' && e.ko) slowmo = net || s.q || s.r || s.f.length < 3 && s.match && s.f[e.who].wins < s.need ? 0 : .9; if (e.type === 'fin' && !net) slowmo = .4; /* Zeitlupe nur in besonderen Momenten: der entscheidende Treffer des ganzen Kampfs und der Finisher */ if (e.type === 'hit' && (e.to ?? 1 - e.who) === hud.me && net?.local !== -1) buzz(e.ko ? 120 : 14 + e.power); if (e.type === 'round' && e.n > 1) view.home(); }
    if (s.q?.route && !net && events.some(e => e.type === 'cleared' && !e.last)) { wallet.lauf = { seed: s.seed0, stage: s.q.stage, time: s.q.time, kills: s.q.kills }; store(); } // Zwischenstand im Straßenkampf
    if (s.match) replay.add(s);
  }
  function tick() { prev = pos(); step(s, ...s.f.map((_, i) => controllers[i].read(s, i))); present(s.events); if (s.q?.welt) { welt.step(); if (weltOffen()) return; } if (coach) coach.after(s, s.events); if (gym) gymStep(s.events); if (probe) { probeStep(); return; } if (kspiel) { kspielStep(); return; } if (s.phase === 'done' && !ended) if (s.q?.boss) bossEnd(s.winner); else if (s.q) streetEnd(s.winner); else if (s.r) rumbleEnd(); else finish(s.f[0].wins >= s.f[1].wins ? 0 : 1); }

  // Einlauf: Namen einblenden, Bedienung ausblenden
  function intro(e) {
    const on = e.type !== 'round'; body.toggle('intro', on); $('entry').hidden = !on; if (!on) return; const E = $('entry'); E.className = ''; void E.offsetWidth; E.className = e.type === 'show' ? 'center' : e.who ? 'right' : 'left';
    if (e.type === 'show') { const a = ARENAS[view.arenaId]; $('ewhat').textContent = net ? 'Online-Kampf' : stage >= 0 ? `Arcade, Kampf ${stage + 1}` : geist ? 'Freundes-Geist' : 'Heute Abend'; $('ewho').textContent = a; $('ehow').textContent = names().join(' gegen '); $('esay').textContent = ''; E.style.setProperty('--c', '#ffd21f'); sound.play({ type: 'show' }); return; }
    const f = s.f[e.who], L = FIGHTERS[f.id], el = ELEMENTS[f.el], art = OPTIONS.art.find(([k]) => k === L.look.art)[1], typ = typName(f.el, f.stil); $('ewhat').textContent = [L.level ? `Level ${L.level}, ${rangOf(L.level)}` : '', titelName(L.look.titel)].filter(Boolean).join(' · ') || 'Hier kommt'; $('ewho').textContent = L.name; $('ehow').textContent = `${typ} · ${art}`; $('esay').textContent = `„${spruchVon(L.look)}“`; E.style.setProperty('--c', el.light); sound.play({ type: 'special' });
  }
  addEventListener('pointerdown', () => { if (playing && s.show && s.phase === 'intro' && s.round === 1 && s.pt < SHOW.end) input.latch |= IN.KICK; });

  // ---- Online: jede Seite rechnet selbst, siehe net/rollback.js ----
  function onlineStart(info) {
    if (net?.train) ritoGrow(true); const T = info.train, room = lobby.room, q = info.p, me = q.findIndex(p => p.id === room.me), stand = info.stand; if (stand && me < 0 && !net) return; // sitzt noch im Raum, die Welt der anderen geht ohne ihn weiter
    const dabei = stand && welt.live, cam = dabei && [view.yaw, view.cx, view.cz]; if (dabei) welt.abrechnen({ ...stand, xp: stand.p[me]?.[9] }); lobby.baut = vorab = inWelt = false; offen = 0;
    const n4 = q.length > 2 && !info.rumble; sound.unlock(); stage = -1; coach = null; view.low = false; if (gym) gymLeave(); view.low = false; body.remove('coached'); $('coach').hidden = true;
    q.forEach((p, i) => { FIGHTERS['on' + i] = { name: p.name, look: p.look, level: p.level }; }); if (!info.welt) { view.setArena(info.opts.arena); view.arena.audience(true); }
    const team = info.coop && !info.rumble, zaehlt = team || !info.opts.fair, werteVon = p => p.typ ? p.stats : p.stats && wirksam(p.stats), L = q.map(p => info.welt ? wuchtWelt(p.welt?.xp || 0, p.welt?.pkt) : wucht(werteVon(p))), top = Math.max(...L); // zusammen gegen Computer zählt das Level immer, Schwächere bekommen einen kleinen Schub. Gegeneinander entscheidet der Schalter „Stärke“
    const who = i => ({ id: 'on' + i, el: q[i].el, weapon: T?.weap || q[i].look.weapon, beute: q[i].look.beute, zweit: zweitVon(q[i].look, T?.weap || q[i].look.weapon), stats: zaehlt ? werteVon(q[i]) : undefined, extra: team ? schub(L[i], top) : 0, stil: q[i].stil, /* Techniken und Meisterschaft nur, wenn alle zusammen spielen: Kämpfe gegeneinander bleiben fair */ kann: info.coop && !info.rumble ? q[i].kann : [] }), coop = !!info.coop, melee = !!info.rumble, pilot = () => melee ? rumbleController(rnd()) : coop ? missionController(rnd()) : npcController(info.opts.bots, rnd()), st = info.welt ? createWelt({ team: q.map((p, i) => ({ ...who(i), fund: p.fund, xp: p.welt?.xp || 0, pkt: p.welt?.pkt })), welt: info.welt, seed: info.seed, stand }) : melee ? createRumble({ ...info.opts.rumble, team: q.map((_, i) => who(i)), seed: info.seed }) : info.opts.mode === 'boss' ? createBoss({ team: q.map((_, i) => who(i)), boss: info.opts.boss, seed: info.seed, stufe: info.opts.stufe, ...(T ? { train: { ...T, act: T.bact, move: T.bmove, all: true } } : {}) }) : coop ? createMission({ team: q.map((_, i) => who(i)), seed: info.seed }) : createState({ p1: who(0), p2: who(1), ...(n4 ? { p3: who(2), p4: who(3) } : {}), match: true, rules: info.opts.rules, items: info.opts.items, seed: info.seed, show: info.no === 1, both: true });
    { const n = team && !stand && me >= 0 ? Math.round(schub(L[me], top) * 100) : 0; if (n) toast(`Deine Freunde sind stärker. Du bekommst einen Schub: ${n} % mehr Leben und Schaden`); }
    const bots = room.isHost ? [...st.f.keys()].filter(i => !q[i] || q[i].bot) : []; // Computergegner rechnet der Gastgeber für alle
    net = { p: info.p.slice(), ses: new Session(st, me, bots), npc: Object.fromEntries(bots.map(i => [i, pilot()])), level: info.opts.bots, fair: info.opts.fair, team: n4 || coop || melee, coop, melee, train: !!T, pilot, local: me, no: info.no, fed: 0, n: 0, quiet: 0, stuck: 0, seen: st.f.map(() => 0), over: false }; if (net.team) { net.seen.fill(-HOLEN.start); if (room.isHost) net.vert = new Vertretung(net.ses, (p, m) => room.toOne(info.p[p].id, { ...m, m: info.no }, m.t === 'nach')); else if (me >= 0) net.heim = new Heimkehr(net.ses); } if (st.q?.boss) bossPlace(info.opts.boss); begin(st, Math.max(0, me)); if (st.q?.route) streetPlace(); if (info.welt) { view.setArena('stadt'); if (dabei) { welt.weiter(); [view.yaw, view.cx, view.cz] = cam; const f = s.f[Math.max(0, me)]; if (Math.hypot(f.x - view.cx, f.z - view.cz) > 4) { view.cx = f.x; view.cz = f.z; } const neu = q.filter((_, i) => !stand.p[i]).map(p => p.name); if (neu.length) toast(`${neu.join(' und ')} ${neu.length > 1 ? 'sind' : 'ist'} jetzt dabei!`); } else { welt.begin(s); if (stand) { view.cx = s.f[Math.max(0, me)].x; view.cz = s.f[Math.max(0, me)].z; welt.event({ type: 'stufe', n: s.q.stufe, erst: true }, s); toast('Du bist dabei!'); } } } body.toggle('watching', me < 0); $('overtext').textContent = me < 0 ? `Du schaust zu: ${info.welt ? 'Offene Welt' : melee ? 'Kiez-Rumble' : T ? 'Riesen-Training' : info.opts.mode === 'boss' ? 'Boss-Kampf' : coop ? 'Straßenkampf Moabit' : n4 ? 'Team Rot gegen Team Blau' : `${q[0].name} gegen ${q[1].name}`}` : ''; view.menu = null; if (T && me >= 0) { gym = { ...newGym(), boss: info.opts.boss }; body.add('gymming', 'sparring'); body.toggle('vier', q.length > 3); $('gset').hidden = $('greset').hidden = !room.isHost; $('gslow').hidden = true; $('gtip').hidden = true; gymText(); } setPlaying(true); document.activeElement?.blur(); joke.match(net, room, info);
  }
  // Dazukommen: erst die Stadt und die Figuren der anderen fertig bauen, dann Bescheid sagen. So wartet in der Welt niemand auf ein langsames Handy.
  let vorab = false, offen = 0; // offen: so lange wartet die eigene Welt schon darauf, für Freunde aufzugehen
  async function dazu() {
    const r = lobby.room; if (!r?.dazu || lobby.baut) return; sound.unlock(); wide(); lobby.baut = true; r.setMe(mine()); lobby.draw(); await new Promise(ok => setTimeout(ok, 500));
    try {
      if (lobby.room !== r || !r.dazu) return; const p = [...r.players.filter(q => r.run.includes(q.id)).slice(0, 3), r.players.find(q => q.id === r.me)].filter(Boolean), W = welt.welt(); p.forEach((q, i) => { FIGHTERS['on' + i] = { name: q.name, look: q.look, level: q.level }; W.stufe = Math.max(W.stufe, q.welt?.stufe || 0); });
      vorab = true; begin(createWelt({ team: p.map((q, i) => ({ id: 'on' + i, el: q.el, weapon: q.look.weapon, beute: q.look.beute, zweit: zweitVon(q.look) })), welt: W, ort: r.ort, seed: 1 }), p.length - 1); view.setArena('stadt'); view.stock(NACHTS); const t0 = performance.now();
      do { await new Promise(ok => setTimeout(ok, 250)); await view.loading?.catch(() => {}); } while (performance.now() - t0 < 12000 && (!view.arena.fertig || performance.now() - t0 < 1000)); if (lobby.room === r && r.dazu) r.setReady(true);
    } finally { if (lobby.room === r) { lobby.baut = false; lobby.draw(); } }
  }
  // Gastgeber: Wer im Raum bereit ist, kommt in die laufende Welt, sobald es passt. Gerechnet wird mit dem letzten Schritt, der für alle sicher ist.
  function einlass(N, S, room) {
    const W = room.wartet; if (!W.length) { N.warte = 0; return false; } if (!N.warte) { const p = W[0], i = room.live.p.filter(q => !q.bot).length; toast(s.q.tor < 0 ? `${p.name} kommt gleich dazu` : `${p.name} wartet, bis ihr aus dem Tor raus seid`); vorbauen(p, i); }
    if (++N.warte < 60 || S.dirty !== Infinity) return false; const st = S.cur <= S.safe ? S.s : S.saved.get(S.safe); if (!st || !passt(st, N.warte > 900)) return false;
    room.einlass(L => standVon(st, L), neu => { const da = konto.welten(); return neu.reduce((n, q) => n + (q.welt && !(q.wid && da.some(o => codeOf(o.pub).startsWith(q.wid))) ? q.welt.licht : 0), 0); }); return true;
  }
  // Die Figur eines Neuen schon bauen, während noch gewartet wird
  const vorbauen = (p, i) => { FIGHTERS['on' + i] = { name: p.name, look: p.look, level: p.level }; view.stock([{ id: 'on' + i, el: p.el, w0: p.look.weapon }]); };
  // ---- Box-Gym: freies Training (solo, auch mit Computer-Kämpfern) und Warteraum im Raum. Dort rechnet jeder nur sich selbst, Schläge tun nicht weh. ----
  const PARTNERS = [...FIXED, ...ARCADE.map(a => a.id)], person = c => ({ ...c, weapon: FIGHTERS[c.id].look.weapon, beute: FIGHTERS[c.id].look.beute, stats: statsOf(FIGHTERS[c.id]), ...(c === cfg.p1 ? { zweit: zweitVon(FIGHTERS[c.id].look), ...ich() } : {}) });
  const trainer = (g, id) => { // Rito lässt sich nie einfach verprügeln: Er wehrt sich, solange man ihn angreift, auch wenn er sonst nur dasteht
    const fight = npcController(cfg.sparring, rnd()); if (g.act === 'fight') return fight; const base = g.act === 'bag' ? npcController('medium', rnd()) : { read: () => g.act === 'block' ? IN.BLOCK | IN.SOFT : 0 }; return g.act === 'calm' || id === 'rito' ? calmController(base, fight) : base;
  };
  const crewIds = n => [foeOf(cfg.gym), ...PARTNERS].filter((id, i, L) => FIGHTERS[id] && L.indexOf(id) === i && (i === 0 || id !== cfg.p1.id)).slice(0, n);
  // Kreativmodus: Gegner ist jeder, den es im Spiel gibt, auch die Riesen. Riesen kämpfen in ihrer eigenen Arena.
  const FOES = () => [...FIXED, HAUPT, 'bobo', 'nala', 'endboss', ...Object.keys(GANG), ...Object.keys(SCHATTEN).filter(k => !SCHATTEN[k].look.big), ...Object.keys(RIESEN)].filter((k, i, L) => FIGHTERS[k] && L.indexOf(k) === i);
  const bossId = g => g.foe.startsWith('boss_') && BOSSE[g.foe.slice(5)] ? g.foe.slice(5) : null, foeOf = g => FOES().includes(g.foe) && !bossId(g) ? g.foe : FIGHTERS[cfg.p2.id] ? cfg.p2.id : 'amal';
  const slower = () => gym?.solo && !gym.game ? cfg.gym.tempo : 1; // Zeitlupe nur allein, online nie
  const ALONE = { crew: 0, act: 'fight', fill: 0, hurt: false, limit: true, arms: 0, aura: false }; // Sandsack-Rekord: für alle gleich, ohne Werte und Waffen
  const newGym = () => ({ solo: false, boss: null, run: 0, zug: false, au: false, t: 0, dmg: 0, done: false, n: 0, others: new Map(), near: null, hits: 0, best: 0, game: null });
  const roomBoss = () => lobby?.active ? lobby.room.canTrain ? bossId({ foe: cfg.gym.rfoe }) : null : bossId(cfg.gym); // im Raum wählt nur der Gastgeber einen Riesen
  function gymStart(solo = false, game = false) {
    if (!solo && !lobby.room) return; menu.played(!solo ? 'online' : game ? 'sack' : 'gym'); if (gym) gymLeave(); const g = game ? ALONE : cfg.gym, B = solo && !game ? bossId(g) : null, place = B ? BOSSE[B].arena : solo && !game && ARENAS[g.arena] ? g.arena : 'gym'; net = null; coach = null; stage = -1; gym = { ...newGym(), solo, boss: B, game: game ? newSack() : null }; body.toggle('vier', !!B && g.help > 2); view.low = !B; body.remove('coached', 'watching', 'waiting'); body.add('gymming'); body.toggle('sparring', solo && (g.crew > 0 || !!B)); body.toggle('solo', solo); body.toggle('sack', game); $('gset').hidden = game; $('greset').hidden = $('gslow').hidden = !solo || game; slowDraw(); if (game) sackDraw(''); $('coach').hidden = true; view.setArena(place); view.arena.audience(place !== 'gym' && !B); $('pause').textContent = solo ? 'Menü' : 'Raum';
    const els = Object.keys(ELEMENTS), foe = foeOf(cfg.gym), own = foe === cfg.p2.id ? cfg.p2.el : FIGHTERS[foe].el || SCHATTEN[foe]?.el || cfg.p2.el, at = els.indexOf(ELEMENTS[g.el] ? g.el : own), arm = p => ({ ...p, weapon: SCHATTEN[p.id]?.waffe || p.weapon, ...(p.id === 'endboss' ? { bulk: 1.35 } : {}) }), me = { ...person(cfg.p1), ...(g.weap ? { weapon: g.weap, zweit: zweitVon(FIGHTERS[cfg.p1.id].look, g.weap) } : {}) };
    if (B) { // gegen einen Riesen, mit bis zu drei Computern an der Seite
      const team = [me, ...PARTNERS.filter(id => id !== cfg.p1.id).slice(0, g.help).map((id, k) => person({ id, el: els[(els.indexOf(me.el) + 1 + k * 2) % els.length] }))]; controllers = [humanController(input), ...team.slice(1).map(() => missionController(rnd(), cfg.sparring)), { read: () => 0 }];
      begin(createBoss({ team, boss: B, seed: rnd(), train: { ...g, act: g.bact, move: g.bmove } }), 0); gymText(); view.menu = null; setPlaying(true); document.activeElement?.blur(); return;
    }
    const crew = crewIds(solo ? g.crew : 0).map((id, k) => arm(person({ id, el: els[(at + k * 2) % els.length] })));
    controllers = [humanController(input), ...(solo ? crew.map(c => trainer(g, c.id)) : [{ read: () => 0 }]), ...Array(4).fill({ read: () => 0 })]; begin(createGym({ ...g, bags: place === 'gym' || !crew.length || g.act === 'bag', fuss: place !== 'gym', me: solo && !game ? me : { id: cfg.p1.id, el: cfg.p1.el }, crew, mates: !solo, ...(solo ? {} : { hurt: false, arms: 0, aura: false }), seed: rnd() }), 0);
    if (game) { s.f[0].x = BAGS[2][0] - 1.6; s.f[0].z = BAGS[2][1]; prev = pos(); } if (!solo) { const i = lobby.room.me; s.f[0].x = [-1.4, 1.4, -3, 3, -1.4, 1.4, -3, 3][i % 8]; s.f[0].z = [0, 0, 1.6, 1.6, -2.6, -2.6, -1, -1][i % 8]; prev = pos(); } gymText(); view.menu = null; setPlaying(true); document.activeElement?.blur();
  }
  function gymLeave() { if (gym?.bots) lobby.room?.botPlaces([]); gym = null; view.low = false; view.arena.audience(true); $('pause').textContent = 'Menü'; view.guests([], 0); $('tags').replaceChildren(); body.remove('gymming', 'sparring', 'solo', 'sack', 'vier'); } // nur aufräumen
  function gymOut() { gymLeave(); lobby.room?.setReady(false); restart(); setPlaying(false); menu.show('lobby'); lobby.draw(); }
  const gymPlayers = () => { const r = lobby.room; return r && !gym?.solo ? [...r.players.filter(p => p.id !== r.me && r.ready.has(p.id)), ...(r.ready.has(0) ? roomBots(r.opts.crew) : [])] : []; };
  // Computer im Raum-Gym: bei allen dieselben, deshalb reicht ihre Anzahl. Rechnen und verteilen tut sie der Gastgeber.
  const roomBots = n => { const E = Object.keys(ELEMENTS); return PARTNERS.filter(id => !FIXED.includes(id)).slice(0, n).map((id, k) => ({ id: BOT + 1 + k, fig: id, name: FIGHTERS[id].name, look: FIGHTERS[id].look, el: E[(1 + k * 2) % E.length] })); };
  function gymBots(room) {
    const n = room.opts.crew, key = [n, cfg.gym.act, cfg.sparring].join(); if (gym.botKey !== key) { gym.botKey = key; gym.bots = n ? new GymBots(roomBots(n).map(b => ({ id: b.fig, el: b.el, weapon: 'faust' })), Array.from({ length: n }, () => trainer(cfg.gym)), cfg.gym.act, rnd()) : null; room.botPlaces([]); }
    if (!gym.bots) return; const people = [{ ...s.f[0], id: room.me }]; for (const [id, o] of gym.others) if (id < BOT) people.push({ ...o, id }); gym.bots.step(people, (to, h, from) => room.gymHit(to, h, from)); if ((gym.n + 1) % 5 === 0) room.botPlaces(gym.bots.list.map(b => [b.id, placeOf(b.st.f[0], sceneOf(b.st, 0)?.level)]));
  }
  const slowDraw = () => { const t = cfg.gym.tempo, b = $('gslow'); b.textContent = t === 1 ? '' : t === .5 ? '½' : '¼'; b.setAttribute('aria-pressed', t !== 1); };
  // Riesen üben: mitzählen, wie oft man einem Angriff in Folge heil entkommt
  function giantStep(ev, me = 0) {
    let neu = false; for (const e of ev) {
      if ((e.type === 'hit' || e.type === 'block' || e.type === 'break') && e.to === me || e.type === 'burn' && e.who === me) { gym.au = true; if (gym.run) { gym.run = 0; neu = true; } }
      if (e.type === 'taumel') gym.zug = false; if (e.type === 'bzug') { if (gym.zug && !gym.au) { gym.run++; neu = true; if (gym.run % 5 === 0) { sound.play({ type: 'coin' }); hud.banner(`${gym.run}-mal in Folge!`, '#7dffb0'); } } gym.zug = true; gym.au = false; }
    } if (neu) gymText();
  }
  function giantText() {
    if (!s.q?.train) return; const T = s.q.train, drill = T.act === 'drill'; $('gtitle').textContent = drill ? gym.run ? `${gym.run}-mal entkommen` : `Übung: ${MOVES[T.move].name}` : gym.best ? `Beste Kombo: ${gym.hits}` : T.act === 'still' ? 'Hau drauf!' : 'Riesen-Training';
    $('ginfo').textContent = drill ? { b_smash: 'Raus aus dem roten Kreis', b_sweep: 'Weit weg vom Riesen', b_stomp: 'Spring über die Welle', b_leap: 'Raus aus dem roten Kreis', b_charge: 'Zur Seite springen', b_rain: 'Immer in Bewegung bleiben', b_ring: 'Dicht zum Riesen laufen', b_halb: 'Sein eigener Angriff aus der zweiten Hälfte' }[T.move] : gym.best ? `${gym.best} Schaden am Stück` : s.fill ? `Spezial ist immer bereit (Stufe ${s.fill})` : 'Treffer laden dein Mana'; $('gstart').hidden = $('gshare').hidden = true;
  }
  function gymText() {
    if (gym?.boss) { giantText(); return; }
    if (!gym) return; if (gym.game) { const g = gym.game; $('gtitle').textContent = g.done ? 'Zeit um!' : g.t ? `Noch ${Math.ceil((SACK.time - g.t) / 60)} s` : 'Schlag zu, dann läuft die Zeit'; $('gwho').hidden = true; $('ginfo').textContent = g.t ? `Beste Kombo: ${g.best} · Rekord: ${wallet.sack}` : 'Abwechseln! Die letzten vier Schläge zählen nicht noch einmal'; $('gstart').hidden = $('gshare').hidden = true; return; } if (gym.solo) { $('gwho').hidden = true; const g = cfg.gym; $('gtitle').textContent = gym.best ? `Längste Kombo: ${gym.hits} Treffer` : 'Freies Training'; $('ginfo').textContent = gym.best ? `${gym.best} Schaden am Stück` : g.fill ? `Spezial ist immer bereit (Stufe ${g.fill})` : 'Treffer laden dein Mana'; $('gstart').hidden = $('gshare').hidden = true; return; }
    if (!lobby.room) return; const r = lobby.room, left = Math.ceil(30 - gym.t / 60), wait = r.players.filter(p => !r.ready.has(p.id)).map(p => p.name); let a, b;
    if (gym.t && !gym.done) { a = `${gym.dmg} · noch ${left} s`; b = `Sandsack. Dein Rekord: ${wallet.bag}`; } else if (gym.done) { a = `${gym.dmg} Schaden am Sandsack`; b = gym.fresh ? 'Neuer Rekord!' : `Dein Rekord: ${wallet.bag}`; } else { const place = 'Arena: ' + (ARENAS[r.opts.arena] || ARENAS.platz) + '. '; a = r.players.length < 2 ? 'Raum ' + r.code : wait.length ? 'Noch nicht da: ' + wait.join(', ') : 'Alle da!'; b = place + (r.canStart ? 'Du startest, wann du willst.' : r.isHost ? 'Schick deinen Freunden den Link.' : 'Der Gastgeber startet den Kampf.'); }
    $('gtitle').textContent = a; $('ginfo').textContent = b; $('gstart').hidden = !r.isHost; $('gwho').hidden = r.isHost; $('gstart').disabled = !r.canStart; $('gstart').classList.toggle('all', r.canStart && !wait.length); $('gshare').hidden = r.players.length >= 8;
  }
  function gymPlaces(list) { if (!gym || gym.solo || gym.boss) return; for (const [id, x, y, z, fx, fz, st, sf, mv, stun] of list) { if (id === lobby.room.me) continue; const o = gym.others.get(id) || {}, state = GYM_STATES[st], move = state === 'attack' ? moveOf(mv) : null, same = o.state === state && o.move === move && sf >= o.sf0; gym.others.set(id, { ...o, x, y, z, fx, fz, vx: o.x === undefined ? 0 : (x - o.x) / 5, vz: o.x === undefined ? 0 : (z - o.z) / 5, vy: 0, state, move, stun, sf0: sf, sf: same ? Math.max(o.sf, sf) : sf, weapon: 'faust', hitLevel: 'high', energy: 0, power: 0, rage: 0, jumps: 1, hp: 1000 }); } }
  function gymHit(h) { if (!gym || gym.solo || gym.boss || s.phase !== 'fight') return; const e = shove(s, h); if (e) { view.event(e, s); sound.play(e); buzz(14 + e.power); } }
  // ---- Minispiel „Wer kontert am längsten?“ ----
  function kspielStart() {
    menu.played('konter'); if (gym) gymLeave(); net = null; coach = null; stage = -1; street = rumble = riese = false; body.remove('coached', 'watching', 'waiting', 'gymming'); $('coach').hidden = true; view.low = false; view.setArena('gym'); view.arena.audience(true);
    const g = newKonterspiel(), me = humanController(input); controllers = [me, { read: st => konterFoe(g, st) }]; begin(createState({ p1: { id: cfg.p1.id, el: cfg.p1.el, weapon: FIGHTERS[cfg.p1.id].look.weapon === 'box' ? 'box' : 'faust' }, p2: { id: cfg.p1.id === 'amal' ? 'riko' : 'amal', el: 'earth', weapon: 'faust' }, match: false, rules: { arms: 0 }, items: false, seed: rnd() }), 0);
    kspiel = g; body.add('sack'); kspielDraw('start'); view.menu = null; setPlaying(true); document.activeElement?.blur();
  }
  function kspielDraw(what) { const g = kspiel, e = $('sackn'); e.firstChild.textContent = g.n; e.lastChild.textContent = '❤️'.repeat(Math.max(0, g.herzen)) || 'Schluss!'; e.classList.add('show'); e.classList.toggle('same', what === 'miss'); e.classList.remove('bump'); if (what !== 'start') { void e.offsetWidth; e.classList.add('bump'); } }
  function kspielStep() {
    const g = kspiel; if (g.done) { if (++g.ende > 90) { const r = g.result; kspiel = null; restart(); setPlaying(false); minis.spiel = 'konter'; minis.end(r); menu.show('sack'); } return; } const what = konterspielStep(g, s); if (what) kspielDraw(what);
    { const m = s.f[1].state === 'attack' && MOVES[s.f[1].move], an = !!m && g.runde <= 3 && s.f[1].sf >= m.start - 9 && s.f[1].sf < m.start; if (an !== g.licht) { g.licht = an; document.querySelector('#controls [data-btn=dodge]')?.classList.toggle('want', an); } } // bei den ersten drei Angriffen leuchtet der Knopf im richtigen Moment
    if (what === 'miss' && g.herzen > 0) hud.note(g.herzen === 1 ? 'Noch ein Fehler, dann ist Schluss' : 'Weich aus, kurz bevor er trifft'); if (what !== 'end') return;
    const fresh = g.n > wallet.konter, coins = Math.min(10, Math.floor(g.n / 10)) + (fresh ? 10 : 0); wallet.coins += coins; if (fresh) wallet.konter = g.n; store(); konto.konter(wallet.konter); g.result = { n: g.n, fresh, coins }; g.ende = 0; hud.banner(fresh ? 'Neuer Rekord!' : 'Schluss!', fresh ? '#7dffb0' : undefined); sound.play({ type: fresh ? 'level' : 'coin' });
  }
  // ---- Minispiel Sandsack-Rekord ----
  function sackDraw(what) { const g = gym.game, e = $('sackn'); e.firstChild.textContent = g.run; e.lastChild.textContent = what === 'same' ? 'Schon gehabt!' : what === 'finish' ? 'Finale!' : 'Treffer'; e.classList.toggle('show', g.run > 0); if (what === 'count' || what === 'finish') { e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); } e.classList.toggle('same', what === 'same'); }
  function sackTick() {
    const g = gym.game; if (g.done) { if (++gym.n > 100) { const r = gym.result; gymLeave(); restart(); setPlaying(false); minis.end(r); menu.show('sack'); } return; }
    const what = sackStep(g, s); if (what) sackDraw(what); if (what === 'count' && g.run % 10 === 0) sound.play({ type: 'coin' }); if (what || g.t % 30 === 0) gymText(); if (what !== 'end') return;
    const fresh = g.best > wallet.sack, coins = Math.min(10, Math.floor(g.best / 3)) + (fresh ? 10 : 0); wallet.coins += coins; if (fresh) wallet.sack = g.best; store(); konto.sack(wallet.sack); gym.result = { n: g.best, fresh, coins }; gym.n = 0; hud.banner(fresh ? 'Neuer Rekord!' : 'Zeit um!', fresh ? '#7dffb0' : undefined); sound.play({ type: fresh ? 'level' : 'coin' });
  }
  // ---- Minispiel Straßenkampf Moabit: allein oder im Raum mit Freunden, Regeln in sim/mission.js ----
  function streetStart(lauf = null) {
    menu.played('strasse'); street = true; riese = false; net = null; coach = null; stage = -1; if (gym) gymLeave(); view.low = false; body.remove('coached', 'watching', 'waiting'); $('coach').hidden = true; view.setArena('stadt');
    const seed = lauf?.seed || rnd(), st = createMission({ team: [person(cfg.p1)], seed, lauf }); st.seed0 = seed; st.lauf = lauf ? lauf.stage : 0; controllers = st.f.map((_, i) => i ? missionController(rnd()) : humanController(input)); begin(st, 0); streetPlace(); view.menu = null; setPlaying(true); document.activeElement?.blur();
  }
  function streetPlace() { view.setArena('stadt'); view.route(s); view.stock(Object.keys(GANG).map(id => ({ id, el: GANG[id].el, w0: 'faust' })), true); } // nach begin: Straßen, Absperrungen und die ganze Bande stehen bereit, bevor es hell wird
  // ---- Offene Welt: allein oder im Raum mit Freunden, Regeln in sim/welt.js, Bildschirm in ui/schattentore.js ----
  function weltStart(stand = null) {
    if (!FIGHTERS[HAUPT]) { toast('Erstell zuerst deinen Hauptkämpfer, er kommt mit in die Welt'); menu.ctx = 'welt'; menu.edit(HAUPT); return; } weltHaupt();
    menu.played('welt'); inWelt = true; street = rumble = riese = false; net = null; coach = null; stage = -1; if (gym) gymLeave(); view.low = false; body.remove('coached', 'watching', 'waiting'); $('coach').hidden = true; view.setArena('stadt'); const me = person(cfg.p1), W = welt.welt();
    const st = createWelt({ team: [{ ...me, fund: wallet.fund, xp: wallet.welt.xp, pkt: wallet.welt.pkt }], welt: stand ? { ...W, stufe: stand.stufe, licht: stand.licht } : W, seed: rnd(), stand }); controllers = st.f.map((_, i) => i ? missionController(rnd()) : humanController(input)); begin(st, 0); welt.begin(s); view.menu = null; setPlaying(true); document.activeElement?.blur();
  }
  function weltHaupt() { if (FIGHTERS[HAUPT] && cfg.p1.id !== HAUPT) { cfg.p1.id = HAUPT; menu.mark(); menu.keep(); } } // in die Welt geht immer der Hauptkämpfer
  function weltEnd() { welt?.end(); inWelt = false; $('fade').style.opacity = 0; zug?.draw(0); }
  const karte = new Streckenkarte($('wmap'));
  function streetDraw() { // Aufblenden am Anfang, kleine Karte. Offene Welt: Schauplatz wechseln, solange das Bild dunkel ist
    if (s.q.welt) { const q = s.q, dark = q.phase === 'fade' ? Math.min(1, q.t / 24) : q.phase === 'start' ? Math.max(0, 1 - q.t / 30) : 0, a = q.tor < 0 ? 'stadt' : TORE[q.tor].arena, bahn = s.f[Math.max(0, view.me ?? 0)].fahrt || 0, v = Math.max(dark, bahn ? Math.min(1, bahn / 20, (WELT.fahrt - bahn) / 40) : 0).toFixed(2); if (view.arenaId !== a) { view.setArena(a); view.arena.audience(false); view.fx.heal(); view.fx.clear(); view.home(); view.prime(); if (q.tor < 0) view.yaw = Math.PI; } if ($('fade').style.opacity !== v) $('fade').style.opacity = v; if (bahn || zug) (zug ||= new Ubahn()).draw(bahn, WELT.fahrt, bahn ? BAHN[s.f[Math.max(0, view.me ?? 0)].nach].name : '', opt.calm); if (q.auf >= 0 || q.phase === 'fade' && q.ziel >= 0) view.vorbauen(TORE[q.auf >= 0 ? q.auf : q.ziel].arena); /* im Kreis vor dem Tor */ return; }
    const q = s.q, v = (q.phase === 'start' ? Math.max(0, 1 - q.t / 30) : 0).toFixed(2); if ($('fade').style.opacity !== v) $('fade').style.opacity = v; karte.draw(s, view.me, welt.plan(0), view.time);
  }
  function streetEnd(winner) {
    let neuT = []; const q = s.q, me = net ? net.local : 0, won = winner === 0, done = won ? STREETS.length : q.stage, time = Math.round(q.time / 60), online = !!net; let coins = 0, fresh = false; ritoGrow(); $('fade').style.opacity = 0;
    const neu = done - (s.lauf || 0); if (won && !online) wallet.lauf = null; // Bestzeit nur für Läufe am Stück
    if (me >= 0) {
      const st = s.st[me]; coins = neu * 6 + (won ? 20 : 0); if (won && wallet.route < STREETS.length) coins += 30; fresh = done > wallet.route || won && !s.lauf && (!wallet.routeT || time < wallet.routeT); wallet.route = Math.max(wallet.route, done); if (won && !s.lauf && (!wallet.routeT || time < wallet.routeT)) wallet.routeT = time;
      const had = wallet.coins; progress({ won, mode: 'street', level: 'medium', st }); neuT = karriere({ art: 'strasse', won, kombo: st.best }); xp = st.dmg * .012 + neu * 25; const g = giveXp(1); wallet.coins += coins; store(); coins = wallet.coins - had; const T = [g ? g.up ? `Level ${g.f.level}! 🎁 Dein Geschenk liegt im Shop` : `+${g.got} Erfahrung` : '', ...neuT].filter(Boolean).join(' · '); if (T) toast(T); sound.play({ type: won || fresh ? 'level' : 'coin' });
    }
    ended = { state: s }; street = false; minis.street({ won, done, kills: q.kills, time, coins, fresh, online, watch: me < 0 }); setPlaying(false); view.menu = { mode: 'title' }; menu.show('strasse');
  }
  // ---- Boss-Kampf: gegen einen Riesen, allein mit einem Computer-Freund oder im Raum, Regeln in sim/boss.js ----
  function bossPlace(id) { view.setArena(BOSSE[id].arena); view.fx.heal(); view.fx.clear(); view.home(); }
  function bossStart(id = minis.riese) {
    menu.played('boss', id); riese = true; street = rumble = false; net = null; coach = null; stage = -1; if (gym) gymLeave(); view.low = false; body.remove('coached', 'watching', 'waiting'); $('coach').hidden = true; bossPlace(id);
    const me = person(cfg.p1), E = Object.keys(ELEMENTS), st = createBoss({ team: [me, person({ id: cfg.p1.id === 'amal' ? 'riko' : 'amal', el: E[(E.indexOf(me.el) + 1) % E.length] })], boss: id, solo: true, seed: rnd(), stufe: cleanStufe(cfg.stufe) }); controllers = st.f.map((_, i) => i ? missionController(rnd()) : humanController(input)); begin(st, 0); view.menu = null; setPlaying(true); document.activeElement?.blur();
  }
  function bossEnd(winner) {
    let neuT = []; const q = s.q, id = q.boss, b = s.f[q.n], me = net ? net.local : 0, won = winner === 0, time = Math.round(q.time / 60), online = !!net; let coins = 0, fresh = false, beute = null; ritoGrow(); $('fade').style.opacity = 0;
    if (me >= 0) {
      const st = s.st[me], had = wallet.coins, part = 1 - b.hp / b.maxHp, S = q.stufe, alt = S ? wallet.boss2[id][S - 1] : wallet.boss[id]; coins = won ? [35, 60, 100][S] : Math.round(part * [14, 20, 28][S]); if (won && !alt) coins += 40; if (won) { beute = erbeuten(wallet.beute, id, S); coins += beute.taler; } fresh = won && (!alt || time < alt); if (fresh) if (S) wallet.boss2[id][S - 1] = Math.max(1, time); else wallet.boss[id] = Math.max(1, time);
      progress({ won, mode: 'street', level: 'strong', st }); neuT = karriere({ art: 'riese', won, kombo: st.best, was: id }); xp = st.dmg * .012 + (won ? 90 : 60 * part); const g = giveXp(1); wallet.coins += coins; store(); coins = wallet.coins - had; const T = [g ? g.up ? `Level ${g.f.level}! 🎁 Dein Geschenk liegt im Shop` : `+${g.got} Erfahrung` : '', ...neuT].filter(Boolean).join(' · '); if (T) toast(T); sound.play({ type: won ? 'level' : 'coin' });
    }
    ended = { state: s }; riese = false; minis.boss({ id, beute, stufe: q.stufe, won, left: Math.max(1, Math.round(b.hp / b.maxHp * 100)), time, dmg: Math.round(s.st[Math.max(0, me)].dmg), coins, fresh, online, watch: me < 0 }); setPlaying(false); view.menu = { mode: 'title' }; menu.show('boss');
  }
  // ---- Kiez-Rumble: jeder gegen jeden, allein mit Computern oder im Raum, Regeln in sim/rumble.js ----
  function rumbleStart() {
    menu.played('rumble'); rumble = true; street = riese = false; net = null; coach = null; stage = -1; if (gym) gymLeave(); view.low = false; body.remove('coached', 'watching', 'waiting'); $('coach').hidden = true; const R = cfg.rumble, L = Object.keys(ARENAS); view.setArena(ARENAS[R.arena] ? R.arena : L[rnd() % L.length]); view.arena.audience(true);
    const me = person(cfg.p1), st = createRumble({ ...R, team: [me], skip: [me.id], buff: { rito: statsOf(FIGHTERS.rito) }, seed: rnd() }); controllers = st.f.map((_, i) => i ? rumbleController(rnd()) : humanController(input)); begin(st, 0); view.menu = null; setPlaying(true); document.activeElement?.blur();
  }
  function rumbleEnd() {
    let neuT = []; const me = net ? net.local : 0, L = ranking(s), online = !!net, grew = ritoGrow(true), place = L.findIndex(b => b.i === me) + 1, won = place === 1, lv = online || cfg.rumble.level === 'mix' ? 'medium' : cfg.rumble.level; let coins = 0;
    if (me >= 0) { const st = s.st[me], had = wallet.coins, k = s.r.rounds * .6; if (won) wallet.rumble++; progress({ won, mode: 'rumble', level: lv, st }); neuT = karriere({ art: 'ring', won, kombo: st.best }); wallet.coins += Math.round(COINS[lv] * k * ([1.5, 1, .7][place - 1] || .4)); xp = (st.dmg * .02 + (won ? 45 : 15) * k) * XP_FACTOR[lv]; const g = giveXp(1); store(); coins = wallet.coins - had; const T = [g ? g.up ? `Level ${g.f.level}! 🎁 Dein Geschenk liegt im Shop` : `+${g.got} Erfahrung` : '', ...neuT].filter(Boolean).join(' · '); if (T) toast(T); sound.play({ type: won ? 'level' : 'coin' }); }
    ended = { state: s }; rumble = false; minis.rumble({ place, coins, online, rito: grew?.to > grew?.from ? grew.to : 0, list: L.map(b => ({ name: (FIGHTERS[b.id] || FIGHTERS.riko).name, me: b.i === me, man: b.man, pts: b.pts, ko: b.ko, wins: b.wins })) }); setPlaying(false); view.menu = { mode: 'title' }; menu.show('rumble');
  }
  const LYING = ['airhit', 'down', 'getup', 'cineA'];
  function topCombo(c) { if (c.hits > gym.hits && c.hits > 1 || c.hits === gym.hits && c.dmg > gym.best && c.hits > 1) { gym.hits = c.hits; gym.best = c.dmg; if (gym.solo || gym.boss) gymText(); } }
  function gymStep(ev) { // nach jedem Schritt
    if (gym.game) { sackTick(); return; }
    if (gym.boss) giantStep(ev); const f = s.f[0], room = lobby.room; topCombo(s.combo[0]); if (gym.solo || !room) return; let hit = 0;
    for (const e of ev) if ((e.type === 'hit' || e.type === 'block') && e.who === 0) { if (s.f[e.to]?.bag) hit += MOVES[e.move] && !MOVES[e.move].energy ? MOVES[e.move].dmg : 0; else if (e.to === 1 && gym.near) room.gymHit(gym.near.id, { move: e.kind ? 'jab' : e.move, fx: f.fx, fz: f.fz }); } // Rekord am Sack: nur Schläge und Tritte zählen
    const ids = new Set(gymPlayers().map(p => p.id)); for (const [id, o] of gym.others) if (!ids.has(id)) gym.others.delete(id); else { o.sf++; if (o.state === 'attack' && o.sf === MOVES[o.move].start) view.swing(s, o.x + o.fx * .8, o.z + o.fz * .8, o.fx, o.fz, 6); }
    // Welcher Mitspieler steht am nächsten? Für ihn steht die Hülle, die Säcke kennt die Kampflogik selbst
    let best = null, d = 1e9; for (const [id, o] of gym.others) { const q = Math.hypot(o.x - f.x, o.z - f.z) - (gym.near?.id === id ? .3 : 0); if (q < d && !LYING.includes(o.state)) { d = q; best = { id, x: o.x, y: o.y, z: o.z, fx: o.fx, fz: o.fz, block: ['block', 'bstun'].includes(o.state) }; } }
    gym.near = best; shell(s, best);
    if (room.isHost) gymBots(room); if (++gym.n % 5 === 0) room.gymSend(placeOf(f, sceneOf(s, 0)?.level));
    if (gym.done && gym.rest > 0) { gym.rest--; return; } if (hit && (!gym.t || gym.done)) { gym.t = 1; gym.dmg = 0; gym.done = false; } if (!gym.t || gym.done) return; gym.dmg += hit; gym.t++;
    if (gym.t >= 1800) { gym.done = true; gym.rest = 90; gym.fresh = gym.dmg > wallet.bag; if (gym.fresh) { wallet.bag = gym.dmg; store(); sound.play({ type: 'level' }); } room.bagScore(gym.dmg); } if (hit || gym.t % 30 === 0 || gym.done) gymText();
  }
  // Namen über den Köpfen: L = [{ x, y, z, text, cls }]
  function tags(L) {
    const T = $('tags'); while (T.children.length < L.length) T.append(document.createElement('b')); while (T.children.length > L.length) T.lastChild.remove();
    L.forEach((g, i) => { const v = view.v.set(g.x, g.y + 2.05, g.z).project(view.cam), e = T.children[i]; if (e.textContent !== g.text) e.textContent = g.text; if (e.className !== g.cls) e.className = g.cls; if (e.dataset.col !== (g.col || '')) { e.dataset.col = g.col || ''; e.style.color = g.col || ''; } const hp = g.hp === undefined ? '' : g.hp.toFixed(2); if (e.dataset.hp !== hp) { e.dataset.hp = hp; e.style.setProperty('--hp', hp || 0); } e.hidden = v.z > 1 || Math.abs(v.x) > 1.1; e.style.transform = `translate(${((v.x + 1) / 2 * innerWidth).toFixed(0)}px, ${Math.max(g.top || 0, (1 - v.y) / 2 * innerHeight).toFixed(0)}px) translate(-50%, -100%)`; });
  }
  function gymDraw(dt) { // Mitspieler und ihre Namen
    if (gym.boss) { if (s.f.length > 2) teamDraw(); else tags([]); return; } if (gym.solo) { tags(s.f.flatMap((f, i) => !i || f.bag || f.hp <= 0 || sceneOf(s, 0) || sceneOf(s, i) ? [] : [{ ...view.views[i].root.position, y: f.y - .1, text: FIGHTERS[f.id].name + (f.mad > 0 && cfg.gym.act !== 'fight' ? ' wehrt sich!' : ''), cls: '', top: 124 }])); return; }
    view.guests(gymPlayers().filter(p => gym.others.has(p.id)).map(p => ({ id: p.id, key: JSON.stringify(p.look) + p.el, look: p.look, el: p.el, f: gym.others.get(p.id) })), dt);
    const names = new Map(gymPlayers().map(p => [p.id, p.name])); tags([...view.mates].map(([id, g]) => ({ x: g.x, y: g.y, z: g.z, text: names.get(id) || '', cls: '' })));
  }
  // Offene Welt: Name und Level in der Farbe der Gefahr. Schlafende sieht man erst aus der Nähe, die starken Läufer von weitem.
  function feindTag(f, i) {
    const me = Math.max(0, view.me), a = s.f[me], d = Math.hypot(f.x - a.x, f.z - a.z), o = laeuferVon(s, i); if (!view.views[i] || f.hp <= 0 || f.big || !view.ruhig && a.tg !== i && !(o && !f.wach && d > 12) /* im Kampf nur das eigene Ziel */ || d > (o ? WELT.fern : f.wach ? 22 : 15) || sceneOf(s, me)) return []; const g = gefahr(s, me, i);
    return [{ ...view.views[i].root.position, y: f.y - .1, top: 146, cls: 'g' + g + (o ? ' stark' : '') + (a.tg === i && f.wach ? ' ziel' + (a.fest ? ' fest' : '') : ''), text: `${FIGHTERS[f.id].name} · ${f.wl}${o ? ` · ${GEFAHR[g][0]}${d > 20 ? ` · ${Math.round(d / 5) * 5} m` : ''}` : ''}` }];
  }
  const teamDraw = () => tags(s.f.flatMap((f, i) => s.q?.welt && i >= s.q.n && !f.out ? feindTag(f, i) : i === view.me || f.out || f.big || s.q?.welt && (i >= s.q.n && !f.wach || Math.hypot(f.x - s.f[Math.max(0, view.me)].x, f.z - s.f[Math.max(0, view.me)].z) > 22) || f.hp <= 0 && !(s.q && i < s.q.n) ? [] : [{ ...view.views[i].root.position, y: f.y - .1 - (f.hp <= 0 ? .9 : 0), top: 124, hp: s.r ? f.hp / f.maxHp : undefined, text: s.r && f.cpu && s.f[Math.max(0, view.me)].tg !== i ? '' : (FIGHTERS[f.id] || FIGHTERS.riko).name + (s.q?.welt ? ' · ' + f.wl : '') + (f.hp <= 0 ? (f.help > 0 ? ` steht auf: ${Math.min(99, Math.round(f.help / 80 * 100))} %` : ' braucht Hilfe!') : ''), col: s.q && i < s.q.n ? FREUND[i] : '', cls: (s.r ? 'r' + (i === (s.f[view.me]?.tg ?? -1) ? '' : ' far') : sideOf(s, i) ? 'b' : 'r') + (view.me >= 0 && s.f[view.me].tg === i && sideOf(s, i) !== sideOf(s, view.me) ? ' ziel' + (s.f[view.me].fest ? ' fest' : '') : '') }]).concat(s.q?.welt && s.q.tor < 0 && welt.tags || []));
  function onlineTick() {
    const N = net, S = N.ses, room = lobby.room; if (!room) return; prev = pos(); const H = N.heim, watch = !S.own.size; let ev = S.tick(p => p === N.local ? controllers[0].read(s, p) : N.npc[p].read(S.s, p)); let leise = false; if (H?.offen) { const t = performance.now(), c = S.cur; while (S.cur < S.safe && performance.now() - t < 7) (ev ||= []).push(...(S.tick() || [])); leise = S.cur - c > 5; } else if (watch) for (let k = Math.min(3, Math.floor((S.safe - S.cur) / 20)); ev && k-- > 0;) ev.push(...(S.tick() || []));
    s = S.s; if (ev && room.isHost && s.q?.welt && s.phase !== 'done' && einlass(N, S, room)) return; if (ev) { N.stuck = 0; present(ev, leise); if (gym?.boss) { giantStep(ev, N.local); topCombo(s.combo[N.local]); } if (s.q?.welt) welt.step(); } else N.stuck++; N.n++;
    if (N.over) return; if (N.n % 2 === 0) if (N.melee) room.sendAll([...S.own].map(p => S.packet(p))); else for (const p of S.own) room.send(S.packet(p));
    if (H?.takt()) toast('Du spielst wieder selbst'); if (H?.aktiv && N.n % 6 === 0) room.send(H.paket);
    const wait = H?.aktiv ? 2 : !watch && N.stuck > 45; if (wait !== N.wait) { N.wait = wait; body.toggle('waiting', !!wait); if (wait) $('overtext').textContent = wait === 2 ? 'Gleich bist du wieder dabei …' : N.team ? 'Warte auf die anderen …' : 'Warte auf den anderen …'; }
    for (const p of S.others) N.seen[p]++; // Schritte ohne Nachricht
    if (room.isHost) {
      if (N.n % 6 === 0) { const c = S.safe; if (c > N.fed) { room.feed(N.fed, S.inputs.map(I => I.slice(N.fed, c))); N.fed = c; } }
      if (s.phase === 'done' && S.dirty === Infinity && S.cur <= S.safe + 1) { room.finish(s.r ? 0 : s.q ? s.winner : s.f[0].wins >= s.f[1].wins ? 0 : 1); return; }
      for (const p of S.others) if (N.seen[p] > (N.team ? HOLEN.stille : 900)) { if (N.team) { room.weg(p); continue; } toast('Verbindung verloren'); room.lost(p); return; } // 8 Sekunden Stille, bei 1 gegen 1 sind es 15
    } else if (N.local >= 0 && Math.min(...S.others.map(p => N.seen[p])) > (N.team ? 3000 : 1500)) { const w = s.q?.welt; lobby.leave(true); if (!w) { $('oinfo').textContent = 'Die Verbindung ist abgebrochen.'; menu.show('online'); } }
  }
  function onlineEnd(winner) { if (!net || net.over) return; if (s.q?.welt && s.phase !== 'done' && net.local >= 0 && lobby.room && !lobby.room.isHost) { lobby.leave(true); return; } /* der Gastgeber hört auf: allein weiter */ net.over = true; body.remove('waiting'); if (net.train) { ritoGrow(true); body.remove('watching', 'riese', 'mission'); gymStart(false); } else if (s.r) rumbleEnd(); else if (s.q?.welt) toLobby(); else if (s.q?.boss) bossEnd(winner); else if (s.q) streetEnd(winner); else finish(winner); }

  // ---- Ende eines Kampfs: K.o. in Zeitlupe, dann Ergebnis ----
  const TABLE = [['Treffer', 'hits'], ['Schaden', 'dmg'], ['Längste Kombo', 'best'], ['Perfekte Blocks', 'parry'], ['Griffe', 'grab'], ['Spezialtreffer', 'special'], ['Ki-Treffer', 'ki']];
  function finish(winner) {
    const mode = net ? 'online' : stage >= 0 ? 'arcade' : 'npc', level = stage >= 0 ? ARCADE[stage].level : cfg.level, me = net ? net.local : 0, won = me >= 0 && winner === teamOf(me), res = me < 0 ? { gain: null, coins: 0, text: '' } : award(won, me, mode, level), rito = ritoGrow(true), drawn = net && s.guns > 0, rank = net && !drawn ? konto.fight(net.p, me, won, net.fair ? undefined : extraOf) : null, n = names(), t2 = sides(), st = s.st[Math.max(0, me)];
    if (rito && (FIGHTERS[cfg.p1.id] !== FIGHTERS.rito || FIGHTERS[HAUPT])) res.text = [`Rito hat ${rito.dmg.toLocaleString('de-DE')} Schaden eingesteckt und hat jetzt Kampfkraft ${rito.to}`, res.text].filter(Boolean).join(' · ');
    ended = { winner, me, won, res, rito, state: s, nums: [['rhits', st.hits], ['rdmg', Math.round(st.dmg)], ['rbest', st.best], ['rcoins', res.coins]] }; $('rcoins').parentNode.hidden = me < 0; $('rtitle').textContent = `${me < 0 ? t2[winner] + ' gewinnt' : won ? (stage === ARCADE.length - 1 ? 'Arcade geschafft!' : 'Gewonnen!') : 'Verloren'} ${s.f[0].wins} : ${s.f[1].wins}`; $('rhead').replaceChildren(document.createElement('td'), ...n.map((t, i) => { const h = document.createElement('th'); h.textContent = t; if (n.length > 2) h.className = teamOf(i) ? 'b' : 'r'; return h; }));
    $('rstats').replaceChildren(...TABLE.map(([t, k]) => { const r = document.createElement('tr'); for (const v of [t, ...s.st.map(q => Math.round(q[k]))]) { const d = document.createElement('td'); d.textContent = v; r.append(d); } return r; })); $('rmore').hidden = true; $('rdetails').textContent = 'Mehr';
    if (rank) res.text = `Rangliste: ${rank.d < 0 ? '−' : '+'}${Math.abs(rank.d)}, jetzt ${rank.pts} Punkte` + (res.text ? ' · ' + res.text : '');
    if (drawn) res.text = 'Mit Pistole: zählt nicht für die Rangliste' + (res.text ? ' · ' + res.text : '');
    if (geist && mode === 'npc') res.text = 'Freundes-Geist: zählt nicht für die Rangliste' + (res.text ? ' · ' + res.text : '');
    const z = me >= 0 && zielText(FIGHTERS[cfg.p1.id]); if (z) res.text = [res.text, 'Ziel: ' + z].filter(Boolean).join(' · '); $('rhand').hidden = !(won && !net); $('rhand').firstElementChild.textContent = `${n[1]} liegt am Boden.`; $('rhand').lastElementChild.hidden = false; $('rtrost').hidden = won || me < 0; $('rtrost').firstElementChild.textContent = SENSEI; $('rtrost').lastElementChild.textContent = trost(wallet.fights);
    $('rgain').textContent = res.text; $('rnext').textContent = net ? lobby.room?.isHost ? 'Zurück zum Raum' : 'Ab ins Gym' : stage < 0 ? 'Revanche' : !won ? 'Noch einmal' : stage < ARCADE.length - 1 ? 'Nächster Gegner' : 'Zur Übersicht'; ended.next = stage >= 0 && won ? stage + 1 : stage;
    const clip = !!replay.cut(); $('rko').hidden = !clip; $('rclip').hidden = !clip || !canRecord(); $('rclip').textContent = 'Clip aufnehmen'; ended.file = null; setPlaying(false); $('menu').hidden = true; if (clip) watchKo(false); else results();
  }
  function results() { film = null; view.replay = 0; body.remove('replay'); s = ended.state; prev = pos(); const who = ended.me < 0 ? ended.winner : ended.me; view.menu = { mode: 'p' + (who + 1), off: 1.05, pose: teamOf(who) === ended.winner }; view.fx.clear(); $('menu').hidden = false; menu.show('result'); if (!ended.told) { ended.told = true; tally(); } }
  // Ergebnis hochzählen: erst Treffer, Schaden, Kombo, dann der Erfahrungsbalken. Ein Tipp zeigt sofort das Ende.
  let count = null; const smooth = u => 1 - (1 - u) ** 3;
  function tally() {
    const g = ended.res.gain, f = g?.f || FIGHTERS[HAUPT] || FIGHTERS[cfg.p1.id]; $('rxp').hidden = ended.me < 0; $('rup').hidden = true; spend.war = null; $('rnote').textContent = ''; $('rgot').textContent = ''; $('rbar').style.transform = 'scaleX(0)'; $('rlvl').textContent = '';
    if (f === FIGHTERS.rito && ended.me >= 0) { const q = ended.rito, p = powerOf(f); $('rlvl').textContent = `Rito, Kampfkraft ${p}`; $('rgot').textContent = q?.to > q?.from ? `+${q.to - q.from} Kampfkraft` : ''; $('rbar').parentNode.hidden = false; $('rbar').style.transform = `scaleX(${p % 10 / 10})`; $('rnote').textContent = `${(q?.dmg || 0).toLocaleString('de-DE')} Schaden eingesteckt, das macht Rito stärker.`; }
    else if (!f.stats && ended.me >= 0) { $('rlvl').textContent = f.name; $('rnote').textContent = 'Erstell dir unter „Mein Kämpfer“ deinen Hauptkämpfer. Er steigt mit jedem Kampf im Level auf.'; $('rbar').parentNode.hidden = true; } else $('rbar').parentNode.hidden = false;
    count = { t: 0, tick: 0, g, f, lv: 0 }; const from = g ? g.from : { level: f.level || 1, xp: f.xp || 0 }; count.from = from; draw();
  }
  function draw() { // ein Bild der Zählung
    const c = count, u = smooth(Math.min(1, c.t / 1)), v = c.g ? smooth(Math.max(0, Math.min(1, (c.t - 1) / 1.6))) : 0; for (const [id, n] of ended.nums) $(id).textContent = Math.round(n * u).toLocaleString('de-DE'); if (!c.f.stats || ended.me < 0) return;
    let lv = c.from.level, x = c.from.xp + (c.g ? c.g.got * v : 0); while (lv < LEVEL_MAX && x >= need(lv)) { x -= need(lv); lv++; } const max = lv >= LEVEL_MAX; $('rlvl').textContent = `${c.g?.fremd ? c.f.name + ', ' : ''}Level ${lv}, ${rangOf(lv)}`; $('rgot').textContent = c.g ? `+${Math.round(c.g.got * v)} Erfahrung` : ''; $('rbar').style.transform = `scaleX(${max ? 1 : (x / need(lv)).toFixed(3)})`; $('rnote').textContent = max ? 'Höchstes Level erreicht.' : `Noch ${Math.max(0, Math.ceil(need(lv) - x))} bis Level ${lv + 1}`;
    if (lv - c.from.level > c.lv) { if (rangOf(lv) !== rangOf(c.from.level + c.lv)) toast(`Neuer Rang: ${rangOf(lv)}!`); c.lv = lv - c.from.level; sound.play({ type: 'level' }); $('rxp').classList.remove('up'); void $('rxp').offsetWidth; $('rxp').classList.add('up'); buzz(60); }
  }
  function countStep(dt) { const c = count; c.t += dt; draw(); if ((c.t < 1 || c.g && c.t < 2.6) && (c.tick += dt) > .07) { c.tick = 0; sound.play({ type: 'count' }); } if (c.t >= (c.g ? 2.7 : 1.05)) { count = null; if (c.f.stats && ended.me >= 0) spend(c.f, c.g?.up); if (c.g?.up) shop.gift(c.f.level); } }
  // Freie Punkte gleich hier vergeben: man sieht, was sich ändert
  function spend(f, up) {
    const free = points(f); $('rup').hidden = free < 1; if (free < 1) return; spend.war ||= { ...f.stats }; $('rups').className = 'ups'; $('ruptitle').textContent = up ? `Level ${f.level - up} → ${f.level}! Was soll steigen?` : `${free} ${free === 1 ? 'Punkt' : 'Punkte'} frei. Was soll steigen?`;
    $('rups').replaceChildren(...Object.entries(STATS).map(([k, [n]]) => { const v = f.stats[k], b = document.createElement('button'), a = document.createElement('b'), c = document.createElement('span'); b.type = 'button'; a.textContent = n; c.textContent = v < STAT_MAX ? `${v} → ${v + 1}` : 'voll'; a.prepend(icon(k)); b.append(a, c); if (v < STAT_MAX) { const p = document.createElement('small'); p.textContent = wirkung(k, v); b.append(p); } b.disabled = v >= STAT_MAX; b.onclick = () => { const war = powerOf(f); f.stats[k]++; store(); const p = powerOf(f); sound.play({ type: talentStage(f.stats[k]) > talentStage(v) ? 'level' : 'coin' }); if (talentStage(f.stats[k]) > talentStage(v)) toast(`Talent ${TALENTS[k][0]}: ${TALENTS[k][talentStage(f.stats[k])]}`); buzz(20); b.classList.add('got'); c.textContent = String(f.stats[k]); $('rups').querySelectorAll('button').forEach(q => { q.disabled = true; }); setTimeout(() => { if (points(f) > 0) spend(f); else { const alt = spend.war; spend.war = null; $('ruptitle').textContent = `Stärker geworden! Kampfkraft ${powerOf({ stats: alt })} → ${p}`; $('rups').className = 'ups vgl'; $('rups').replaceChildren(...vergleich(alt, f.stats)); } }, 650); }; return b; }));
  }
  $('rdetails').onclick = () => { const o = $('rmore').hidden; $('rmore').hidden = !o; $('rdetails').textContent = o ? 'Weniger' : 'Mehr'; if (o) $('rmore').scrollIntoView({ block: 'nearest' }); };
  $('m-result').addEventListener('pointerdown', () => { if (count && count.t > .2) count.t = Math.max(count.t, count.g ? 2.6 : 1); });
  function watchKo(rec) { // spielt den Ausschnitt ab, mit rec wird er dabei aufgenommen
    sound.unlock(); view.menu = null; view.home(); view.arena.reset(); $('menu').hidden = true; body.add('replay'); $('overtext').textContent = rec ? 'Clip wird aufgenommen …' : 'Wiederholung (tippen zum Überspringen)'; replay.start(); film = { t: 0 }; if (rec) try { film.stop = record($('scene'), sound.stream()); } catch { film.stop = null; }
  }
  async function filmEnd() { const stop = film.stop, e = ended; results(); if (!stop) return; $('rclip').disabled = true; const f = await stop().catch(() => null); $('rclip').disabled = false; e.file = f; $('rclip').textContent = f ? 'Clip teilen' : 'Aufnahme ging nicht'; }
  function filmFrame(dt) { const q = replay.next(dt); if (!q) { filmEnd(); return; } film.t += dt; view.replay = film.t; s = q.s; for (const e of q.events) { view.event(e, s); sound.play(e); } view.render(q.s, q.prev, q.alpha, dt, dt * q.speed); }
  $('rko').onclick = () => watchKo(false); $('rclip').onclick = async () => { if (ended.file) { const r = await shareFile(ended.file); if (r === 'gespeichert') toast('Clip gespeichert'); } else watchKo(true); };
  $('rhand').lastElementChild.onclick = e => { const g = gut(); e.currentTarget.hidden = true; $('rhand').firstElementChild.textContent = g.neu ? 'Gute Tat. Der Sensei hat dir etwas zu sagen.' : 'Gute Tat.'; const f = FIGHTERS[HAUPT]; if (g.lohn && f && !count) { xp = GUTES.xp; const q = giveXp(1); if (q?.up) spend(f, q.up); } sound.play({ type: 'coin' }); store(); };
  $('rmenu').onclick = () => { count = null; stage = -1; geist = null; if (net) { net = null; lobby.leave(); } restart(); menu.show('title'); };
  $('rnext').onclick = () => { count = null; if (net) { toLobby(); return; } if (ended.next >= ARCADE.length) { stage = -1; restart(); menu.show('arcade'); return; } const same = stage === ended.next; stage = ended.next; go(!same || stage >= 0 && ended.won, geist); };
  function toLobby() { if (welt?.live) weltEnd(); net = null; body.remove('watching', 'waiting'); restart(); setPlaying(false); menu.show('lobby'); lobby.draw(); const r = lobby.room; if (r && !r.isHost && !r.live && !r.dazu) { lobby.picked = true; r.setReady(true); gymStart(); } } // Gäste warten nie vor einer Liste, sondern im Gym
  addEventListener('pointerdown', () => { if (film && !film.stop && film.t > .3) filmEnd(); });

  let nah = false, weg = 0; // offene Welt: Kampfmusik erst, wenn wache Gegner nah sind, und dann noch fünf Sekunden
  const naehe = dt => { if (!playing || !s.q?.welt) { nah = false; return; } if (s.q.phase === 'fight' && wachNah(s, Math.max(0, view.me ?? 0), nah ? 21 : 12)) { nah = true; weg = 0; } else if (nah && (weg += dt) > 5) nah = false; };
  const mood = () => { const m = mood_(); return opt.calm ? { hot: 'fight', riese2: 'riese' }[m] || m : m; }, mood_ = () => film ? '' : !playing ? (document.hidden ? '' : 'menu') : s.q?.welt && !nah ? s.q.tor >= 0 ? 'tor' : 'welt' : s.q?.route && s.q.phase === 'weg' ? 'welt' : s.q?.boss ? s.q.phase !== 'fight' ? 'riese0' : s.q.halb ? 'riese2' : 'riese' : gym && !gym.game ? 'gym' : s.phase === 'intro' || s.q?.phase === 'start' ? 'auftakt' : s.phase !== 'done' && (s.r ? s.f.filter(f => f.hp > 0).length < 3 : s.f.some(f => f.hp < f.maxHp * .3 && f.hp > 0)) ? 'hot' : 'fight';
  function frame(dt) {
    tips.update(dt, playing && gym && !gym.game && !gym.boss ? 'gym' : menu?.screen === 'lobby' ? 'raum' : ''); naehe(dt); sound.beat(mood()); sound.crowd(playing || film ? view.mood || 0 : -1); if (film) { filmFrame(dt); return; } let speed = playing ? slower() : 1; if (playing && slowmo > 0) { slowmo -= dt; speed = Math.min(speed, .3); }
    if (count && menu?.screen === 'result') countStep(dt); const live = net && !net.over, run = playing || live;
    input.frei = !!s.q?.welt; input.ruhig = !!view.ruhig; if (input.dreh || input.neig) { view.drehen(input.dreh, input.neig); if (input.auto !== null) input.auto += input.dreh; input.dreh = input.neig = 0; } view.blick = input.blick;
    if (input.auto !== null && s.q) { const f = s.f[Math.max(0, view.me ?? 0)], a = input.weg ||= { x: f.x, z: f.z, t: 0 }; if (Math.hypot(f.x - a.x, f.z - a.z) > .6) input.weg = null; else if ((a.t += dt) > 1.4) { input.stopp(); hud.note('Hier geht es nicht weiter. Dreh die Kamera und lauf neu los.', true, true); } } else input.weg = null; // läuft allein gegen eine Wand
    if (run) { input.yaw = view.yaw; input.flying = !!s.f[hud.me]?.flying; input.einfach = tasten.E; input.warnung = hud.last.jetzt; acc += Math.min(dt, .1) * speed; const N = net; while (acc >= STEP && !film && N === net && (!ended || net)) { acc -= STEP; if (net) { if (net.over) break; onlineTick(); } else tick(); } if (acc > STEP) acc = 0; if (playing) { hud.update(s, dt); tasten.update(s.f[hud.me], noetig()); } if (film) return; }
    if (run || view.menu) view.render(s, prev, Math.min(1, acc / STEP), dt, dt * speed);
    talk.update(dt, s, view, playing); joke.update(s, view, net, playing);
    if (s.q && !s.q.boss && (playing || live)) streetDraw(); if (s.q?.welt && welt.live && playing) welt.draw(s, dt); if (gym && playing) gymDraw(dt); else if (playing && s.f.length > 2) teamDraw(); if (playing) hud.mark(view.mark);
  }
  const portrait = matchMedia('(orientation: portrait)');
  // Bilder pro Sekunde: höchstens 60 bis 90 im Kampf, 30 im Menü und im Akku-Modus. Gerechnet wird immer mit 60 Schritten, das Spiel wird also nie langsamer.
  const gap = () => film || playing && !opt.eco ? 10 : 29;
  const loop = now => { requestAnimationFrame(loop); if (now - last < gap()) return; const dt = Math.min(.25, (now - last) / 1000 || 0); last = now; if ((!portrait.matches || net) && !document.hidden) { frame(Math.min(dt, .1)); if (playing && !opt.eco && opt.auto) view.watch(dt); } };

  const canFull = !!(document.documentElement.requestFullscreen && document.fullscreenEnabled);
  async function fullscreen(on) { try { if (on) { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } else await document.exitFullscreen(); } catch { /* manche Browser erlauben es nicht */ } }

  // Aktualisieren: holt die neueste Startseite von GitHub. Alle anderen Dateien hängen an ihrer Versionsnummer.
  const current = $('ver').textContent, page = location.pathname, say = t => { $('updatetext').textContent = t; };
  let checked = 0;
  async function newest(cache) { const r = await fetch(page, { cache }); if (!r.ok) throw new Error(r.status); return /id="ver">([\d.]+)/.exec(await r.text())?.[1]; }
  async function checkUpdate() { // leise im Hintergrund, höchstens einmal pro Minute
    if (TEST || Date.now() - checked < 60000) return; checked = Date.now();
    try { const v = await newest('no-store'); if (v && v !== current) { say('Neue Version ' + v); $('update').classList.add('new'); neu = v; $('update').hidden = !['start', 'title', 'more', 'pause'].includes(menu.screen); askUpdate(); } } catch { /* offline */ }
  }
  // Gibt es eine neue Version, fragt das Spiel einmal von selbst, nie im Kampf und nie im Raum
  let neu = ''; const asked = () => { try { return sessionStorage.getItem('neu') === neu; } catch { return true; } }, tell = () => { try { sessionStorage.setItem('neu', neu); } catch { /* privat */ } };
  function askUpdate() { if (!neu || playing || film || lobby?.active || lobby?.busy || !['start', 'title', 'online'].includes(menu.screen) || !$('neu').hidden || asked()) return; $('neutitel').textContent = `Neue Version ${neu} ist da`; $('neu').hidden = false; $('neuja').focus(); }
  $('neuspaet').onclick = () => { tell(); $('neu').hidden = true; };
  $('neuja').onclick = async () => { tell(); $('neuja').disabled = true; try { await newest('reload'); const c = menu.screen === 'online' && $('ocode').value; if (c) history.replaceState(null, '', location.pathname + location.search + '#raum=' + c); location.reload(); } catch { $('neu').hidden = true; toast('Keine Verbindung'); } $('neuja').disabled = false; }; // eine Einladung geht dabei nicht verloren
  async function update() {
    say('Prüfe …'); $('update').disabled = true;
    try {
      const v = await newest('reload'); // 'reload' ersetzt auch die gespeicherte Startseite
      if (v && v !== current) { say('Lade ' + v + ' …'); location.reload(); return; }
      say('Schon aktuell: ' + current);
    } catch { say('Keine Verbindung'); }
    $('update').disabled = false; setTimeout(() => { if (!$('update').classList.contains('new')) say('Aktualisieren'); }, 2500);
  }
  $('update').onclick = update;

  function zoom(k) { if (view.menu) Object.assign(view.menu, { zoom: k, lift: 0, pinch: 1 }); document.querySelectorAll('[data-zoom]').forEach(b => { b.setAttribute('aria-pressed', b.dataset.zoom === k); }); }
  let queue = Promise.resolve();
  const setPlaying = on => { playing = on; if (on) menu.screen = ''; input.enabled = on; input.clear(); document.body.classList.toggle('playing', on); $('menu').hidden = on; if (on) { tasten.neu(noetig()); } };
  // Tutorial und Training zeigen immer alle Knöpfe. Riesen und offene Welt brauchen Sprung und Ki von Anfang an
  const noetig = () => ({ all: !!coach || !!gym, frei: !!(s.q?.boss || s.q?.welt), ruhig: !!(s.q?.welt && view.ruhig && !s.f[Math.max(0, view.me ?? 0)]?.flying), viele: mehrere(s, Math.max(0, view.me ?? 0)) }), tasten = new Knoepfe({ toast: t => toast(t), show: x => menu.show(x) });
  // Rangliste und Freunde. Nur für Tests: eigener Weiterleiter über ?weiterleiter=localhost:9002
  const node = /^(localhost|127\.0\.0\.1):(\d+)$/.exec(new URLSearchParams(location.search).get('weiterleiter') || ''), konto = new Konto({ ...(node ? { urls: [`ws://${node[0]}`], app: 'tm-test' } : {}), on: { welt: o => { if (o) { const w = wallet.welt, f = FIGHTERS[HAUPT], neu = Object.values(w.pkt).some(Boolean) ? w.pkt : o.pkt; erreicht(o.xp, false); if (f && !Object.values(f.stats).some(Boolean)) f.stats = cleanStats(neu, f.level); wallet.welt = cleanWelt({ xp: Math.max(w.xp, o.xp), licht: Math.max(w.licht, o.licht), stufe: Math.max(w.stufe, o.stufe), siege: Math.max(w.siege, o.siege), zu: zusammen(w, [o]).zu, nr: Object.fromEntries(TORE.map(t => [t.id, Math.max(w.nr[t.id] || 0, o.nr[t.id] || 0)])), fahne: (o.fahne?.at || 0) > (w.fahne?.at || 0) ? o.fahne : w.fahne || o.fahne, pkt: neu }); store(); } else if (wallet.welt.xp) welt?.eintragen(); }, change: () => { social?.draw(); minis?.draw(); welt?.redraw(); }, ring: c => social?.invited(c), busy: () => playing } }); let social = null, minis = null;
  let menu = null; menu = new Menu(cfg, {
    portrait: look => (queue = queue.then(() => view.portrait(look), () => view.portrait(look))),
    ready() { lobby.picked = true; if (lobby.room.dazu) { menu.show('lobby'); dazu(); return; } lobby.room.setMe(mine()); lobby.room.setReady(true); gymStart(); }, lesson(i) { drill(LESSONS, i, true); }, drill(i) { drill(DRILLS, i, false); },
    gym: { go() { sound.unlock(); wide(); const r = lobby.room, B = roomBoss(); if (!lobby.active) gymStart(true); else if (B) r.train({ ...cfg.gym, boss: B }); else if (r.live?.train) r.endTrain(); else gymStart(false); }, friends() { if (gym) gymLeave(); restart(); menu.show('online'); }, back() { if (net) resume(); else if (gym && !gym.solo) gymStart(false); else menu.show(gym ? 'pause' : 'training'); }, who: n => crewIds(n), foes: FOES, boss: roomBoss, canTrain: () => !lobby?.active || lobby.room.canTrain, foe: () => foeOf(cfg.gym), leave() { if (gym) { gymLeave(); restart(); setPlaying(false); } }, room: () => !!lobby?.active, crew: () => !lobby?.active ? null : lobby.room.isHost ? lobby.room.opts.crew : -1, setCrew: n => lobby.room.setOpts({ crew: n }) },
    look(part) { if (part === 'weapon' || part === 'sex' || part === 'stats') restart(); if (view.menu) { view.menu.pose = part === 'pose' ? true : part === 'auftritt' ? 'sign' : false; view.menu.t0 = undefined; view.menu.aura = part === 'aura'; } },
    change() { stage = -1; geist = null; street = rumble = riese = false; if (inWelt) weltEnd(); restart(); sound.play({ type: 'ui' }); },
    zoom: k => zoom(k),
    option(k) { applyOpts(); if (k !== 'music' && k !== 'voice') sound.play({ type: 'ui' }); if (k === 'voice' && opt.voice) sound.shout(140, 'big'); },
    arcade(n) { stage = n; coach = null; go(true); },
    toast: t => toast(t), baum: () => baum.draw(),
    // Weiterspielen: direkt dorthin, wo man zuletzt war
    freunde(o, n) { sound.unlock(); wide(); lobby.want = o; lobby.soll = n; if (lobby.active) { lobby.wish(); menu.show('lobby'); } else { menu.show('online'); lobby.go(null); } }, // aus „Neuer Kampf“: Raum mit allen Einstellungen öffnen
    weiter({ m, id }) { if (lobby.active) { menu.show('lobby'); return; } const los = { npc: () => this.start(), arcade: () => this.arcade(Math.min(wallet.arcade, ARCADE.length - 1)), strasse: () => { sound.unlock(); wide(); streetStart(wallet.lauf); }, welt: () => { sound.unlock(); wide(); weltStart(); }, boss: () => { sound.unlock(); wide(); bossStart(id); }, rumble: () => { sound.unlock(); wide(); rumbleStart(); }, konter: () => { sound.unlock(); wide(); kspielStart(); }, gym: () => { sound.unlock(); wide(); gymStart(true); } }[m]; if (los) los(); else menu.show(m); },
    konto: o => o ? konto.adopt(o) : konto.export(),
    tausch: () => wahl.open('tausch'),
    show(screen) {
      if (screen === 'title' && wallet.frage) setTimeout(() => { if (menu.screen === 'title' && wallet.frage) wahl.open(wallet.frage); }, 300);
      if (['title', 'geist', 'leute'].includes(screen)) geistSenden(); social?.show(screen); minis?.show(screen); welt?.show(screen); if (menu && menu.screen !== screen) return; // ohne Konto erst zum Mitmachen
      $('update').hidden = !['start', 'more', 'pause', ...(neu ? ['title'] : [])].includes(screen); if (['start', 'title', 'more', 'pause', 'online'].includes(screen)) checkUpdate(); askUpdate(); tasten.edit(screen === 'tasten'); if (screen === 'options') optInfo(); if (['kampf', 'art', 'fighter', 'arcade', 'mini', 'training', 'lobby', 'welt'].includes(screen))
      if (screen !== 'pause') { const old = view.menu; view.menu = ['fighter', 'edit', 'shop', 'kraft'].includes(screen) ? { mode: 'p1', off: 1.05, ...(old?.mode === 'p1' && !old.pose ? { turn: old.turn, zoom: old.zoom, c: old.c } : {}) } : screen === 'npc' ? { mode: 'p2', off: 1.05 }  : screen === 'place' ? { mode: 'title' } : ['moves', 'options', 'tasten', 'geheim'].includes(screen) ? view.menu : screen === 'result' ? view.menu : { mode: 'title' }; }
      if (lobby?.active && screen === 'lobby') { lobby.room.setMe(mine()); lobby.draw(); } if (screen === 'pause') { const R = net && s.q?.welt && lobby.room; $('praum').hidden = !R; if (R) $('praum').textContent = `Raum ${R.code}: Freunde können jederzeit dazukommen.`; $('again').hidden = !!net || !!s.q?.welt || !!probe; $('pwelt').hidden = !welt?.live; $('plevel').hidden = !gym?.solo || !!gym.game; $('quit').textContent = net?.train && net.local >= 0 ? lobby.room.isHost ? 'Alle zurück ins Gym' : 'Training verlassen' : net ? (net.local < 0 ? 'Raum verlassen' : s.q?.welt ? lobby.room.isHost ? 'Welt für alle beenden' : 'Welt verlassen' : 'Aufgeben') : coach ? 'Übung beenden' : gym?.game || kspiel ? 'Beenden' : gym ? 'Training beenden' : welt?.live ? 'Welt verlassen' : rumble ? 'Rumble beenden' : riese ? 'Boss-Kampf beenden' : street ? 'Straßenkampf beenden' : 'Kampf beenden'; }
      $('zoom').hidden = !['fighter', 'edit', 'shop', 'kraft'].includes(screen); if (screen === 'fighter') zoom('ganz'); shop?.screen(screen);
      if (!['moves', 'options', 'tasten', 'geheim'].includes(screen) && menu) menu.from = screen;
    },
    start() { stage = -1; coach = null; const k = JSON.stringify([cfg.p1, cfg.p2, cfg.arena]); go(k !== seen); seen = k; },
  });
  // Aus zwei Kämpfern wird einer: einmal beim Start fragen (oder kurz sagen, was sich geändert hat). Später unter „Mein Kämpfer“ zum Tauschen
  const wahl = new Wahl({ portrait: look => (queue = queue.then(() => view.portrait(look), () => view.portrait(look))), done(neu) { if (neu !== undefined) { menu.pics[HAUPT] = null; cfg.p1.id = HAUPT; menu.cards(!!menu.screen && menu.screen !== 'title'); menu.mark(); menu.changed(); toast(`${FIGHTERS[HAUPT].name} ist dein Hauptkämpfer`); welt?.redraw(); } menu.home(); } });
  const dank = danke(); if (dank) setTimeout(() => toast(`Der Fähigkeiten-Baum ersetzt die Kronen. Für deine Kronen gibt es ${dank} Taler!`), 1500);
  const baum = new Baum({ fighter: () => FIGHTERS[cfg.p1.id], portrait: (look, size) => (queue = queue.then(() => view.portrait(look, size), () => view.portrait(look, size))), share: async f => { if (await shareFile(f) === 'gespeichert') toast('Karte gespeichert'); }, worn() { menu.pics[cfg.p1.id] = null; }, probe: k => pruefen(k) });
  // Übungen: auto = Tutorial, läuft von selbst weiter
  function drill(list, i, auto) {
    stage = -1; const over = () => { const fin = coach; coach = null; fin?.end(); setPlaying(false); restart(); };
    coach = new Coach(list, i, auto, { done(g) { sound.play({ type: 'coin' }); buzz(30); hud.banner('Geschafft!', '#7dffb0'); if (learn(g.id)) { wallet.coins += 10; store(); toast('+10 Taler'); } },
      win() { over(); if (auto && learn('tutorial')) { wallet.coins += 60; store(); toast('Tutorial geschafft! +60 Taler'); } menu.show(auto ? 'tutorial' : 'training'); } }); go();
  }
  shop = new Shop({ cfg, view, sound, zoom, portrait: look => (queue = queue.then(() => view.portrait(look), () => view.portrait(look))), state: () => s, edit: slot => menu.edit(slot), worn(slot) { menu.pics[slot] = null; } });
  $('cdemo').onclick = () => coach?.show(s); $('cnext').onclick = () => coach?.next();
  const wide = () => { if (matchMedia('(pointer: coarse)').matches && canFull && !document.fullscreenElement) fullscreen(true); };
  function go(show, G = null) { geist = G; menu.played(coach ? coach.auto ? 'tutorial' : 'training' : stage >= 0 ? 'arcade' : G ? 'geist' : 'npc'); street = rumble = riese = false; if (inWelt) weltEnd(); sound.unlock(); wide(); newFight(show); view.menu = null; setPlaying(true); document.activeElement?.blur(); }
  // Ansager und Schiedsrichter bleiben im Akku-Modus weg, Blut und Wackeln im ruhigen Modus
  const applyOpts = () => { body.toggle('calm', opt.calm); view.setCalm(opt.calm); view.shakeOn = opt.shake && !opt.calm; view.setBlood(opt.blood && !opt.calm); view.setEco(opt.eco); view.setCrew(opt.crew && !opt.eco); document.documentElement.style.setProperty('--k', opt.size); tasten.apply(); optInfo(); }, optInfo = () => { $('optinfo').textContent = [opt.eco ? 'Akku-Modus: 30 Bilder pro Sekunde, keine Schatten, weniger Effekte, ohne Schiedsrichter.' : '', opt.calm ? 'Ruhiger Modus: kein Wackeln, kein Blinken, kein Blut, sanftere Lichter.' : '', opt.auto && !opt.eco ? 'Automatische Grafik: Ruckelt es, wird das Bild von selbst einfacher.' : ''].filter(Boolean).join(' '); }; applyOpts(); view.onSlow = () => { if (!view.gesagt) { view.gesagt = true; toast('Grafik vereinfacht, damit es flüssig bleibt'); } };
  const zeigQr = (t, x, url) => { if (!drawQr($('qrbild'), url)) return; $('qrtitel').textContent = t; $('qrtext').textContent = x; $('qr').hidden = false; $('qrzu').focus(); }; $('qrzu').onclick = () => { $('qr').hidden = true; };
  const mine = () => { if (lobby?.room?.opts.mode === 'welt') weltHaupt(); const f = FIGHTERS[cfg.p1.id]; return { name: f.name, look: f.look, el: cfg.p1.el, ...ich(), stats: f.stats, typ: FIXED.includes(cfg.p1.id) ? cfg.p1.id : undefined, hurt: f.hurt, level: f.level || 1, pts: konto.me?.pts, welt: wallet.welt, fund: wallet.fund, wid: konto.code?.slice(0, 4), salt: joke.salt }; };
  // Meinen Kämpfer für die Freunde bereitlegen. Rito wächst mit jedem Kampf, neu verschickt wird er erst, wenn sich seine Kampfkraft ändert.
  function geistSenden() { if (!konto.active || !social) return; const { name, look, el, stil, kann, stats, typ, hurt, level } = mine(), o = { name, look, el, stil, kann, stats, typ, level }; konto.geist({ ...o, hurt }, JSON.stringify([o, powerOf(FIGHTERS[cfg.p1.id])])); }
  function geistStart(g) { const w = g.who; FIGHTERS.geist = { name: w.name, look: w.look, stats: w.stats, ...(w.typ ? {} : { level: w.level }) }; stage = -1; coach = null; go(true, w); }
  const joke = new Notfall({ show: x => menu.show(x), fire: () => input.gun() });
  // Figur im Menü: wischen dreht, zwei Finger oder Mausrad zoomen, Knöpfe springen zu Gesicht, Körper, Beinen
  const fingers = new Map(); let span = 0; const M = $('menu');
  M.addEventListener('pointerdown', e => { if (e.target === M && view.menu && view.menu.mode !== 'title') { fingers.set(e.pointerId, e); M.setPointerCapture(e.pointerId); span = 0; } });
  M.addEventListener('pointermove', e => { const o = fingers.get(e.pointerId), m = view.menu; if (!o || !m) return; fingers.set(e.pointerId, e); if (fingers.size === 1) { m.turn = (m.turn || 0) + (e.clientX - o.clientX) * .011; if (m.zoom && m.zoom !== 'ganz') m.lift = Math.max(-.5, Math.min(.5, (m.lift || 0) + (e.clientY - o.clientY) * .002)); } else { const [a, b] = [...fingers.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (span) m.pinch = Math.max(.45, Math.min(1.6, (m.pinch || 1) * span / d)); span = d; } });
  for (const t of ['pointerup', 'pointercancel']) M.addEventListener(t, e => { fingers.delete(e.pointerId); span = 0; });
  M.addEventListener('wheel', e => { if (view.menu && view.menu.mode !== 'title' && e.target === M) view.menu.pinch = Math.max(.45, Math.min(1.6, (view.menu.pinch || 1) * (1 + Math.sign(e.deltaY) * .08))); }, { passive: true });
  document.querySelectorAll('[data-zoom]').forEach(b => { b.onclick = () => zoom(b.dataset.zoom); });
  lobby = new Lobby({ qr: zeigQr, setup: h => { minis.host = h; menu.show('rumble'); }, rules: h => menu.rules(h, 'lobby'), version: $('ver').textContent, me: mine, toast, ready: () => { lobby.room.setReady(true); gymStart(); }, dazu, ort: () => net && s.q?.welt ? [Math.round(s.f[0].x), Math.round(s.f[0].z)] : null, gym: gymPlaces, hit: gymHit, bot: (id, h) => gym?.bots?.shove(id, h), drawn: () => { gymText(); const r = lobby.room; if (gym && !gym.solo && !net && r?.dazu && r.run.length < 4 && !lobby.baut) { gymLeave(); setPlaying(false); menu.show('lobby'); dazu(); } }, /* im Gym gewartet, und jetzt ist die Welt offen */ joined: () => { menu.ctx = 'lobby'; menu.show('fighter'); }, show: x => { if (!playing) menu.show(x); }, match: onlineStart, world: p => { const W = welt.welt(); for (const q of p) if (q.welt) { W.stufe = Math.max(W.stufe, q.welt.stufe); if (q.id !== lobby.room.me && !(q.wid && konto.welten().some(o => codeOf(o.pub).startsWith(q.wid)))) W.licht += q.welt.licht; } return W; }, result: onlineEnd,
    input(p, m) { if (net?.heim && p === net.local) { net.heim.eigen(m); return; } if (net?.vert?.K.has(p)) net.vert.hoer(p, m, net.n); if (net && !net.over && net.ses.onPacket(p, m) !== false) net.seen[p] = 0; }, feed(f, L) { if (net) { net.seen.fill(0); L.forEach((l, p) => net.ses.receive(p, f, l)); } }, gun: (no, p, q) => joke.proof(no, p, q),
    adopt(p) { if (net && !net.over) { net.npc[p] = net.pilot(); if (net.vert) net.vert.weg(p); else net.ses.adopt(p); } },
    fern(p, m) { if (net?.vert && !net.over && net.vert.hoer(p, m, net.n)) { net.seen[p] = -240; lobby.room.zurueck(p); } },
    heim(m) { const H = net?.heim; if (!H || net.over) return; net.seen.fill(0); if (m.t === 'nach') H.nach(m); else if (!H.rueck(m)) { lobby.room.quit(); toLobby(); toast('Der Computer spielt für dich weiter'); } }, out() { if (net && !net.over) { toLobby(); toast('Der Computer spielt für dich weiter'); } },
    forfeit(w) { toast(net?.coop || net?.melee ? 'Der Gastgeber hat beendet' : net && net.local >= 0 && teamOf(net.local) === w ? (net.team ? 'Das andere Team gibt auf. Ihr gewinnt!' : 'Der andere ist weg. Du gewinnst!') : net && net.local >= 0 ? 'Aufgegeben' : 'Der Kampf wurde abgebrochen'); if (net && !net.over) s.f.forEach((f, i) => { if (teamOf(i) === w) f.wins = Math.max(s.need, f.wins); }); },
    closed(weg) { const was = net || gym || vorab, allein = weg && net && !net.over && net.local >= 0 && s.q?.welt && s.phase !== 'done'; if (allein) { weltAllein(); return; } vorab = lobby.baut = false; if (welt?.live) weltEnd(); net = null; if (gym) gymLeave(); body.remove('watching', 'waiting'); if (was) { film = null; body.remove('replay'); restart(); setPlaying(false); } } });
  // ---- Zusammen spielen ohne Link: wer ist online (net/da.js), einladen, mitspielen ----
  const wo = () => { const r = lobby?.room; return r ? { s: r.run.length ? 'welt' : r.live || r.kampf ? 'kampf' : 'raum', c: r.players.length && r.players.length < 8 ? r.code : '' } : { s: inWelt && welt?.live ? 'welt' : playing ? 'kampf' : 'menu', c: '' }; };
  const da = new Da(konto, { wo, change: () => social?.draw(), frage: p => social?.frage(p) });
  // Beendet, was man gerade allein spielt oder in welchem Raum man ist
  function raus() { if (lobby.active) lobby.leave(); alleinEnde(); setPlaying(false); }
  async function einladen(pub) {
    if (lobby.busy) return; if (!lobby.active) { if (inWelt && welt.live && !net) { if (!playing) resume(); await lobby.go(null, true); if (lobby.room) lobby.room.opts.mode = 'welt'; } else { raus(); menu.show('online'); await lobby.go(null); } }
    const r = lobby.room; if (!r) return; try { await konto.invite(pub, r.code); toast(`Einladung an ${konto.nameOf(pub)} geschickt`); } catch { toast('Einladung ging nicht raus'); }
  }
  function beitreten(code) { if (lobby.busy) return; raus(); menu.show('online'); lobby.go(code); }
  // Die eigene Welt für Freunde öffnen, sobald es passt (nie mitten im Tor oder im Kampf). Läuft nach jedem Schritt
  function weltOffen() { const r = lobby?.room; if (!r?.isHost || r.live || r.opts.mode !== 'welt' || !passt(s, ++offen > 900)) return false; r.setMe(mine()); r.weltAuf(standVon(s, [0])); return true; }
  // Der Gastgeber ist weg: Man spielt in der Welt allein weiter, möglichst an derselben Stelle
  function weltAllein() {
    const S = net.ses, st = S.cur <= S.safe ? S.s : S.saved.get(S.safe) || S.s, stand = st.q.tor < 0 && st.f[net.local].hp > 0 ? standVon(st, [net.local]) : null, cam = [view.yaw, view.cx, view.cz]; welt.end(); net = null; weltStart(stand); if (stand) [view.yaw, view.cx, view.cz] = cam; hud.note('Der Gastgeber ist weg. Du spielst allein weiter.', true, true);
  }
  social = new Social({ da, einladen, spielt: () => !playing && menu.screen !== 'pause' ? '' : inWelt || net && s.q?.welt ? 'welt' : 'kampf', geist: geistStart, portrait: look => (queue = queue.then(() => view.portrait(look), () => view.portrait(look))), level(weiter) { const L = Object.keys(LEVELS).filter(k => k !== 'still'); if (weiter) { cfg.level = L[(L.indexOf(cfg.level) + 1) % L.length]; menu.keep(); } return LEVELS[cfg.level].name; }, qr: zeigQr, konto, show: x => menu.show(x), toast, name: () => FIGHTERS[cfg.p1.id].name, room: () => lobby.room?.code, join: beitreten, free: () => !film && !lobby.busy && !(net && !net.over && !s.q?.welt), sound: () => sound.play({ type: 'level' }) }); if (!TEST || node) konto.connect();
  minis = new Minis({ plan: () => welt.plan(0), lobby: () => menu.show('lobby'), konto, cfg, keep: () => menu.keep(), fight() { sound.unlock(); wide(); rumbleStart(); }, melee() { lobby.want = 'rumble'; if (lobby.active) { lobby.wish(); menu.show('lobby'); } else { $('oinfo').textContent = 'Öffne einen Raum und schick deinen Freunden den Link. Bis zu acht kämpfen im selben Ring.'; menu.show('online'); } }, street(lauf) { sound.unlock(); wide(); streetStart(lauf); }, room() { toLobby(); }, boss(id) { sound.unlock(); wide(); bossStart(id); }, crew(id) { lobby.want = { mode: 'boss', boss: id }; if (lobby.active) { lobby.wish(); menu.show('lobby'); } else { $('oinfo').textContent = 'Öffne einen Raum und schick deinen Freunden den Link. Bis zu vier kämpfen zusammen gegen den Riesen.'; menu.show('online'); } }, friends() { lobby.want = 'street'; if (lobby.active) { lobby.wish(); menu.show('lobby'); } else { $('oinfo').textContent = 'Öffne einen Raum und schick deinen Freunden den Link. Bis zu vier spielen zusammen.'; menu.show('online'); } }, start() { sound.unlock(); wide(); gymStart(true, true); }, konter() { sound.unlock(); wide(); kspielStart(); }, join() { social.want = 'sack'; social.rename = false; $('jname').value = FIGHTERS[cfg.p1.id].name; menu.show('mitmachen'); } });
  welt = new Schattentore({ konto, view, sound, hud, toast, state: () => s, me: () => net ? net.local : 0, online: () => !!net, name: () => konto.me?.name || FIGHTERS[cfg.p1.id].name, fighter: () => ({ look: FIGHTERS[cfg.p1.id].look, el: cfg.p1.el }), start() { sound.unlock(); wide(); weltStart(); }, weiter: () => resume(), roller: () => input.roller(), siegel: () => input.siegel(),
    friends() { lobby.want = 'welt'; if (lobby.active) { lobby.wish(); menu.show('lobby'); } else { $('oinfo').textContent = 'Öffne einen Raum und schick deinen Freunden den Link. Bis zu vier gehen zusammen in die Welt.'; menu.show('online'); } }, join() { social.want = 'welt'; social.rename = false; $('jname').value = FIGHTERS[cfg.p1.id].name; menu.show('mitmachen'); } });
  view.onSmash = () => sound.play({ type: 'crate' }); view.onNature = k => { if (playing) { naturTon(sound, k); if (opt.crew && view.crew?.live) talk.nature(k); } }; menu.show('start');
  $('m-start').onclick = () => { sound.unlock(); if (matchMedia('(pointer: coarse)').matches && canFull && !document.fullscreenElement) fullscreen(true); sound.play({ type: opt.calm ? 'ui' : 'spray' }); menu.show('title'); };
  $('gwho').onclick = () => { $('gwho').blur(); gymOut(); menu.ctx = 'lobby'; menu.show('fighter'); }; // Gast: anderen Kämpfer nehmen
  $('gshare').onclick = () => { $('gshare').blur(); lobby.share(); }; $('gstart').onclick = () => { $('gstart').blur(); lobby.room?.start(); };
  function pause() { if (!playing) return; if (gym && !gym.solo && !gym.boss) { gymOut(); return; } setPlaying(false); view.menu = null; menu.screen = ''; menu.show('pause'); }
  function resume() { view.menu = null; setPlaying(true); document.activeElement?.blur(); }

  $('again').onclick = () => { restart(); resume(); }; $('quit').onclick = () => { if (net) { if (net.local < 0) { lobby.leave(); menu.show('online'); } else if (net.train && lobby.room.isHost) lobby.room.endTrain(); else lobby.room.quit(); return; } if (lobby.active) lobby.leave(); const to = probe ? 'kraft' : kspiel ? 'sack' : stage >= 0 ? 'arcade' : coach ? coach.auto ? 'tutorial' : 'training' : gym?.game ? 'sack' : gym ? 'training' : inWelt ? 'welt' : rumble ? 'rumble' : riese ? 'boss' : street ? 'strasse' : geist ? 'geist' : 'title'; alleinEnde(); menu.show(to); };
  function alleinEnde() { stage = -1; geist = null; street = rumble = riese = false; if (inWelt) weltEnd(); $('fade').style.opacity = 0; coach?.end(); coach = null; if (gym) gymLeave(); if (kspiel) minis.spiel = 'konter'; kspiel = null; restart(); }
  $('plevel').onclick = () => menu.show('gym'); $('greset').onclick = () => { $('greset').blur(); if (net) lobby.room.train(lobby.room.live.train); else restart(); hud.banner('Alles neu!', '#7dffb0'); }; $('gslow').onclick = () => { $('gslow').blur(); const L = TEMPO; cfg.gym.tempo = L[(L.indexOf(cfg.gym.tempo) + 1) % L.length]; menu.keep(); slowDraw(); hud.banner({ 1: 'Normales Tempo', .5: 'Halbes Tempo', .25: 'Zeitlupe' }[cfg.gym.tempo], '#6ec5ff'); }; $('gset').onclick = () => { $('gset').blur(); setPlaying(false); view.menu = null; menu.screen = ''; menu.show('gym'); };
  $('pause').onclick = pause; $('resume').onclick = resume; $('reset').onclick = () => { restart(); $('reset').blur(); };
  $('movesback').onclick = $('optsback').onclick = () => menu.show(menu.from || 'title');
  $('full').hidden = !canFull; $('full').onclick = () => fullscreen(!document.fullscreenElement);
  document.addEventListener('fullscreenchange', () => { $('full').textContent = document.fullscreenElement ? 'Vollbild aus' : 'Vollbild'; });
  const label = () => document.querySelectorAll('.sound').forEach(b => { b.textContent = sound.on ? 'Ton: an' : 'Ton: aus'; b.dataset.i = sound.on ? '🔊' : '🔇'; }); label();
  document.querySelectorAll('.sound').forEach(b => { b.onclick = () => { sound.unlock(); sound.toggle(); label(); }; });
  addEventListener('keydown', e => { if (e.code === 'Escape') { if (playing) pause(); else if (menu.screen === 'pause') resume(); } else if (e.code === 'KeyR' && playing && !s.match && (!s.q || s.q.train) && !s.r && !(gym && !gym.solo) && !e.ctrlKey && !e.metaKey) restart(); });
  addEventListener('pointerdown', () => sound.unlock());
  for (const t of ['gesturestart', 'dblclick']) document.addEventListener(t, e => e.preventDefault());
  document.addEventListener('visibilitychange', () => { if (document.hidden) da.weg(); else { konto.wake(); da.wach(); } if (document.hidden) welt?.live && welt.save(true); if (document.hidden && !net) { pause(); ritoGrow(true); } if (document.hidden) { sound.beat(''); sound.crowd(-1); } sound.sleep(document.hidden); });

  const invite = () => { const m = /#raum=([\w]{6})/.exec(location.hash); if (!m) return; history.replaceState(null, '', location.pathname + location.search); if (lobby.active) return; if (playing) pause(); menu.show('online'); $('ocode').value = m[1].toUpperCase(); $('oinfo').textContent = 'Du bist eingeladen. Wähle deinen Kämpfer und tippe auf Beitreten.'; };
  const befriend = () => { const m = /#freund=([\w]{8})/.exec(location.hash); if (!m) return; history.replaceState(null, '', location.pathname + location.search); if (lobby.active) return; if (playing) pause(); social.add = m[1].toUpperCase(); menu.show('freunde'); };
  addEventListener('hashchange', invite); invite(); addEventListener('hashchange', befriend); befriend();
  if (/#profil=/.test(location.hash)) { const code = location.hash; history.replaceState(null, '', location.pathname + location.search); menu.show('profile'); menu.restore(code); }
  hud.warm(() => s); frame(0); if (TEST) await view.loading; document.body.classList.add('ready'); const geladen = Promise.resolve(view.loading); Promise.race([geladen, new Promise(r => setTimeout(r, 4000))]).then(() => TEST ? $('m-start').classList.remove('skizze') : spruehen($('m-start'))).then(() => geladen).then(() => setTimeout(() => view.setCrew(opt.crew && !opt.eco), 500));
  if (TEST) window.__game = { pruefen, get probe() { return probe; }, baum, get s() { return s; }, F: FIGHTERS, view, talk, frame, restart, tick, menu, shop, finish, cfg, go, lobby, konto, social, wallet: () => wallet, get net() { return net; }, joke, get film() { return film; }, get kspiel() { return kspiel; }, da, einladen, beitreten, kspielStart, get coach() { return coach; }, get gym() { return gym; }, start: gymStart, street: streetStart, boss: bossStart, welt, weltStart, rumble: rumbleStart, replay, names: tags, fight(state, list, me = 0) { controllers = list; net = null; begin(state, me); view.menu = null; setPlaying(true); }, npc: npcController, create: createState }; else requestAnimationFrame(loop);
}
start().catch(err => { console.error(err); $('error').hidden = false; });
