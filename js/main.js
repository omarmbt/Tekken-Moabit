// Startpunkt: verbindet Eingabe, Kampflogik und Grafik. Die Logik läuft immer mit 60 Schritten pro Sekunde.
import { createState, step } from './sim/fight.js';
import { humanController, npcController } from './sim/controllers.js';
import { View } from './render/view.js';
import { Input } from './ui/input.js';
import { Sound } from './ui/audio.js';
import { Hud } from './ui/hud.js';
import { Menu, loadSettings } from './ui/menu.js';
import { FIGHTERS } from './data/fighters.js';
import { load, store, gainXp, XP_FACTOR, wallet, progress, unlock } from './data/profile.js';
import { ARCADE } from './data/extras.js';
import { opt, buzz } from './ui/settings.js';
import { Replay, canRecord, record, shareFile } from './ui/replay.js';
import { Lobby } from './ui/lobby.js';
import { Session } from './net/rollback.js';

const $ = id => document.getElementById(id), STEP = 1 / 60;
const TEST = new URLSearchParams(location.search).has('test'); // nur für automatische Tests: Zeit läuft nicht von allein
const COINS = { weak: 8, medium: 15, strong: 25, boss: 40, online: 25 };

async function start() {
  await Promise.all(['900 italic 40px "Barlow Condensed"', '600 20px "Barlow Condensed"'].map(f => document.fonts.load(f, 'Ä'))).catch(() => {});
  load(); const cfg = loadSettings(), view = new View($('scene')), input = new Input($('controls')), sound = new Sound(), replay = new Replay(), body = document.body.classList;
  let s, prev, controllers, acc = 0, last = 0, playing = false, slowmo = 0, xp = 0, stage = -1, ended = null, net = null, film = null, lobby = null;
  const pos = () => s.f.map(f => ({ x: f.x, y: f.y, z: f.z })), names = () => s.f.map(f => FIGHTERS[f.id].name);
  const pitch = L => (L.sex === 'f' ? 215 : 128) * (1.12 - L.tall * .12 - L.broad * .1);
  function begin(state, me) { // gemeinsamer Anfang für alle Kampfarten
    s = state; prev = pos(); acc = 0; slowmo = 0; xp = 0; ended = null; film = null; replay.clear(); view.fx.heal(); view.mend(); view.replay = 0; view.home(); input.clear(); body.remove('cine', 'replay', 'waiting'); sound.pitch = s.f.map(f => pitch(FIGHTERS[f.id].look)); hud.me = me; hud.reset(s);
  }
  const rnd = () => 1 + Math.floor(Math.random() * 1e9);
  function newFight() { // gegen den Computer. stage >= 0: Arcade
    const who = c => ({ ...c, weapon: FIGHTERS[c.id].look.weapon, stats: FIGHTERS[c.id].stats }), a = ARCADE[stage]; net = null; body.remove('watching');
    view.setArena(a ? a.arena : cfg.arena); controllers = [humanController(input), npcController(a ? a.level : cfg.level, rnd())];
    begin(createState({ p1: who(cfg.p1), p2: a ? { ...who({ id: a.id, el: a.el }), bulk: a.bulk } : who(cfg.p2), refill: true, match: !!a || cfg.mode === 'match', rules: a ? { arms: 1 } : cfg.rules, items: cfg.items, seed: rnd() }), 0);
  }
  const hud = new Hud(createState({ p1: { id: 'riko', el: 'fire' }, p2: { id: 'amal', el: 'water' } })), restart = newFight; newFight();

  const toast = t => { const e = $('toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('show'), 2600); };
  function giveXp(k) { const f = FIGHTERS[cfg.p1.id], got = Math.round(xp); xp = 0; if (!f?.stats || !got || !k) return ''; const up = gainXp(f, got); store(); if (up) sound.play({ type: 'level' }); return up ? `Level ${f.level}! Neuer Punkt für ${f.name}` : `+${got} Erfahrung`; }
  // Training: Erfahrung nach jedem K.o., aber nur die Hälfte
  function reward(e) { const k = XP_FACTOR[cfg.level] * .5; if (s.match || e.type !== 'hit') return; if (e.who === 0) xp += (e.dmg * .035 + (e.ko ? 45 : 0)) * k; if (e.ko) { const t = giveXp(k); if (t) toast(t); } }
  // Belohnung am Ende eines ganzen Kampfs
  function award(won, me, mode, level) {
    const st = s.st[me], k = mode === 'online' ? 1.7 : XP_FACTOR[level], f = FIGHTERS[cfg.p1.id], lines = []; xp = (st.dmg * .035 + s.f[me].wins * 45) * k; if (won && f.stats) f.wins++; const t = giveXp(k); if (t) lines.push(t);
    let coins = Math.round((COINS[mode === 'online' ? 'online' : level] || 0) * (won ? 1 : .25)); const fresh = progress({ won, mode, level, st });
    if (mode === 'arcade' && won) { const first = stage === wallet.arcade; if (first) { wallet.arcade++; coins += 20; if (wallet.arcade === ARCADE.length) { coins += 150; if (unlock('hat:krone')) lines.push('Krone freigeschaltet'); } } }
    wallet.coins += coins; store(); if (coins) lines.push(`+${coins} Taler`); for (const q of fresh) lines.push('Aufgabe geschafft: ' + q); if (fresh.length) sound.play({ type: 'coin' }); return lines.join(' · ');
  }

  function present(events) { // Ereignisse zeigen und hörbar machen
    for (const e of events) { view.event(e, s); hud.event(e); sound.play(e); sound.announce(e, names()); if (!net) reward(e); if (e.type === 'hit' && e.ko) slowmo = net ? 0 : .9; if (e.type === 'hit' && e.who === 1 - hud.me && net?.local !== -1) buzz(e.ko ? 120 : 14 + e.power); if (e.type === 'round' && e.n > 1) view.home(); }
    if (s.match) replay.add(s);
  }
  function tick() { prev = pos(); step(s, controllers[0].read(s, 0), controllers[1].read(s, 1)); present(s.events); if (s.phase === 'done' && !ended) finish(s.f[0].wins >= s.f[1].wins ? 0 : 1); }

  // ---- Online: jede Seite rechnet selbst, siehe net/rollback.js ----
  function onlineStart(info) {
    const room = lobby.room, me = info.a.id === room.me ? 0 : info.b.id === room.me ? 1 : -1, q = [info.a, info.b]; sound.unlock(); stage = -1;
    q.forEach((p, i) => { FIGHTERS['on' + i] = { name: p.name, look: p.look, level: p.level }; }); view.setArena(info.opts.arena);
    const who = i => ({ id: 'on' + i, el: q[i].el, weapon: q[i].look.weapon, stats: info.opts.fair ? undefined : q[i].stats }), st = createState({ p1: who(0), p2: who(1), match: true, rules: info.opts.rules, items: info.opts.items, seed: info.seed });
    net = { ses: new Session(st, me), local: me, no: info.no, fed: 0, n: 0, quiet: 0, stuck: 0, seen: [0, 0], over: false }; begin(st, Math.max(0, me)); body.toggle('watching', me < 0); $('overtext').textContent = me < 0 ? `Du schaust zu: ${q[0].name} gegen ${q[1].name}` : ''; view.menu = null; setPlaying(true); document.activeElement?.blur();
  }
  function onlineTick() {
    const N = net, S = N.ses, room = lobby.room; if (!room) return; prev = pos(); let ev = S.tick(() => controllers[0].read(s, N.local)); if (N.local < 0) for (let k = Math.min(3, Math.floor((Math.min(S.confirmed(0), S.confirmed(1)) - S.cur) / 20)); ev && k-- > 0;) ev.push(...(S.tick() || []));
    s = S.s; if (ev) { N.stuck = 0; present(ev); } else N.stuck++; N.n++;
    if (N.over) return; if (N.local >= 0 && N.n % 2 === 0) room.send(S.packet());
    const wait = N.local >= 0 && N.stuck > 45; if (wait !== N.wait) { N.wait = wait; body.toggle('waiting', wait); if (wait) $('overtext').textContent = 'Warte auf den anderen …'; }
    N.seen[0]++; N.seen[1]++; // Schritte ohne Nachricht
    if (room.isHost) {
      if (N.n % 6 === 0) { const c = Math.min(S.confirmed(0), S.confirmed(1)); if (c > N.fed) { room.feed(N.fed, S.inputs[0].slice(N.fed, c), S.inputs[1].slice(N.fed, c)); N.fed = c; } }
      if (s.phase === 'done' && S.dirty === Infinity && S.cur <= Math.min(S.confirmed(0), S.confirmed(1)) + 1) { room.finish(s.f[0].wins >= s.f[1].wins ? 0 : 1); return; }
      for (const p of [0, 1]) if (p !== N.local && N.seen[p] > 900) { toast('Verbindung verloren'); room.forfeit(1 - p); return; } // 15 Sekunden Stille
    } else if (N.local >= 0 && N.seen[1 - N.local] > 1500) { lobby.leave(); $('oinfo').textContent = 'Die Verbindung ist abgebrochen.'; menu.show('online'); }
  }
  function onlineEnd(winner) { if (!net || net.over) return; net.over = true; body.remove('waiting'); finish(winner); }

  // ---- Ende eines Kampfs: K.o. in Zeitlupe, dann Ergebnis ----
  const SHOW = [['Schaden', 'dmg'], ['Längste Kombo', 'best'], ['Perfekte Blocks', 'parry'], ['Griffe', 'grab'], ['Spezialtreffer', 'special'], ['Ki-Treffer', 'ki']];
  function finish(winner) {
    const mode = net ? 'online' : stage >= 0 ? 'arcade' : 'npc', level = stage >= 0 ? ARCADE[stage].level : cfg.level, me = net ? net.local : 0, won = winner === me, gain = me < 0 ? '' : award(won, me, mode, level), n = names();
    ended = { winner, state: s }; $('rtitle').textContent = `${me < 0 ? n[winner] + ' gewinnt' : won ? (stage === ARCADE.length - 1 ? 'Arcade geschafft!' : 'Gewonnen!') : 'Verloren'} ${s.f[0].wins} : ${s.f[1].wins}`; $('rn0').textContent = n[0]; $('rn1').textContent = n[1];
    $('rstats').replaceChildren(...SHOW.map(([t, k]) => { const r = document.createElement('tr'); for (const v of [t, Math.round(s.st[0][k]), Math.round(s.st[1][k])]) { const d = document.createElement('td'); d.textContent = v; r.append(d); } return r; }));
    $('rgain').textContent = gain; $('rnext').textContent = net ? 'Zurück zum Raum' : stage < 0 ? 'Revanche' : !won ? 'Noch einmal' : stage < ARCADE.length - 1 ? 'Nächster Gegner' : 'Zur Übersicht'; ended.next = stage >= 0 && won ? stage + 1 : stage;
    const clip = !!replay.cut(); $('rko').hidden = !clip; $('rclip').hidden = !clip || !canRecord(); $('rclip').textContent = 'Clip aufnehmen'; ended.file = null; setPlaying(false); $('menu').hidden = true; if (clip) watchKo(false); else results();
  }
  function results() { film = null; view.replay = 0; body.remove('replay'); s = ended.state; prev = pos(); view.menu = { mode: 'p' + (ended.winner + 1), off: 1.05, pose: true }; view.fx.clear(); $('menu').hidden = false; menu.show('result'); }
  function watchKo(rec) { // spielt den Ausschnitt ab, mit rec wird er dabei aufgenommen
    sound.unlock(); view.menu = null; view.home(); view.arena.reset(); $('menu').hidden = true; body.add('replay'); $('overtext').textContent = rec ? 'Clip wird aufgenommen …' : 'Wiederholung (tippen zum Überspringen)'; replay.start(); film = { t: 0 }; if (rec) try { film.stop = record($('scene'), sound.stream()); } catch { film.stop = null; }
  }
  async function filmEnd() { const stop = film.stop, e = ended; results(); if (!stop) return; $('rclip').disabled = true; const f = await stop().catch(() => null); $('rclip').disabled = false; e.file = f; $('rclip').textContent = f ? 'Clip teilen' : 'Aufnahme ging nicht'; }
  function filmFrame(dt) { const q = replay.next(dt); if (!q) { filmEnd(); return; } film.t += dt; view.replay = film.t; s = q.s; for (const e of q.events) { view.event(e, s); sound.play(e); } view.render(q.s, q.prev, q.alpha, dt, dt * q.speed); }
  $('rko').onclick = () => watchKo(false); $('rclip').onclick = async () => { if (ended.file) { const r = await shareFile(ended.file); if (r === 'gespeichert') toast('Clip gespeichert'); } else watchKo(true); };
  $('rmenu').onclick = () => { stage = -1; if (net) { net = null; lobby.leave(); } restart(); menu.show('title'); };
  $('rnext').onclick = () => { if (net) { toLobby(); return; } if (ended.next >= ARCADE.length) { stage = -1; restart(); menu.show('arcade'); return; } stage = ended.next; go(); };
  function toLobby() { net = null; body.remove('watching', 'waiting'); restart(); setPlaying(false); menu.show('lobby'); lobby.draw(); }
  addEventListener('pointerdown', () => { if (film && !film.stop && film.t > .3) filmEnd(); });

  const mood = () => film ? '' : !playing ? (document.hidden ? '' : 'menu') : s.phase !== 'done' && s.f.some(f => f.hp < f.maxHp * .3 && f.hp > 0) ? 'hot' : 'fight';
  function frame(dt) {
    sound.beat(mood()); sound.crowd(playing || film ? view.mood || 0 : -1); if (film) { filmFrame(dt); return; } let speed = 1; if (playing && slowmo > 0) { slowmo -= dt; speed = .3; }
    const live = net && !net.over, run = playing || live;
    if (run) { input.yaw = view.yaw; acc += Math.min(dt, .1) * speed; const N = net; while (acc >= STEP && !film && N === net && (!ended || net)) { acc -= STEP; if (net) { if (net.over) break; onlineTick(); } else tick(); } if (acc > STEP) acc = 0; if (playing) hud.update(s, dt); if (film) return; }
    if (run || view.menu) view.render(s, prev, Math.min(1, acc / STEP), dt, dt * speed);
    if (playing) hud.mark(view.mark);
  }
  const portrait = matchMedia('(orientation: portrait)');
  const loop = now => { requestAnimationFrame(loop); const dt = Math.min(.25, (now - last) / 1000 || 0); last = now; if ((!portrait.matches || net) && !document.hidden) { frame(Math.min(dt, .1)); if (playing && !opt.eco) view.watch(dt); } };

  const canFull = !!(document.documentElement.requestFullscreen && document.fullscreenEnabled);
  async function fullscreen(on) { try { if (on) { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } else await document.exitFullscreen(); } catch { /* manche Browser erlauben es nicht */ } }

  // Aktualisieren: holt die neueste Startseite von GitHub. Alle anderen Dateien hängen an ihrer Versionsnummer.
  const current = $('ver').textContent, page = location.pathname, say = t => { $('updatetext').textContent = t; };
  let checked = 0;
  async function newest(cache) { const r = await fetch(page, { cache }); if (!r.ok) throw new Error(r.status); return /id="ver">([\d.]+)/.exec(await r.text())?.[1]; }
  async function checkUpdate() { // leise im Hintergrund, höchstens einmal pro Minute
    if (TEST || Date.now() - checked < 60000) return; checked = Date.now();
    try { const v = await newest('no-store'); if (v && v !== current) { say('Neue Version ' + v); $('update').classList.add('new'); } } catch { /* offline */ }
  }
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
  const setPlaying = on => { playing = on; if (on) menu.screen = ''; input.enabled = on; input.clear(); document.body.classList.toggle('playing', on); $('menu').hidden = on; };
  let menu = null; menu = new Menu(cfg, {
    portrait: look => (queue = queue.then(() => view.portrait(look), () => view.portrait(look))),
    look(part) { if (part === 'weapon' || part === 'sex' || part === 'stats') restart(); if (view.menu) { view.menu.pose = part === 'pose'; view.menu.aura = part === 'aura'; } },
    change() { stage = -1; restart(); sound.play({ type: 'ui' }); },
    zoom: k => zoom(k),
    option(k) { applyOpts(); if (k !== 'music' && k !== 'voice') sound.play({ type: 'ui' }); if (k === 'voice') sound.say('Kampf!'); },
    arcade(n) { stage = n; go(); },
    show(screen) {
      $('update').hidden = !['title', 'pause'].includes(screen); if (!$('update').hidden) checkUpdate();
      if (screen !== 'pause') { const old = view.menu; view.menu = screen === 'fighter' || screen === 'edit' ? { mode: 'p1', off: 1.05, ...(old?.mode === 'p1' && !old.pose ? { turn: old.turn, zoom: old.zoom, c: old.c } : {}) } : screen === 'npc' ? { mode: 'p2', off: 1.05 } : ['moves', 'options'].includes(screen) ? view.menu : screen === 'result' ? view.menu : { mode: 'title' }; }
      if (lobby?.active && screen === 'lobby') { lobby.room.setMe(mine()); lobby.draw(); } if (screen === 'pause') { $('pausepick').hidden = $('again').hidden = !!net || stage >= 0; $('again').hidden = !!net; $('quit').textContent = net ? (net.local < 0 ? 'Raum verlassen' : 'Aufgeben') : 'Kampf beenden'; }
      $('zoom').hidden = !['fighter', 'edit'].includes(screen); if (screen === 'fighter') zoom('ganz');
      if (!['moves', 'options'].includes(screen) && menu) menu.from = screen;
    },
    start() { stage = -1; go(); },
  });
  function go() { sound.unlock(); if (matchMedia('(pointer: coarse)').matches && canFull && !document.fullscreenElement) fullscreen(true); restart(); view.menu = null; setPlaying(true); document.activeElement?.blur(); }
  const applyOpts = () => { view.shakeOn = opt.shake; view.setBlood(opt.blood); view.setEco(opt.eco); document.documentElement.style.setProperty('--k', opt.size); }; applyOpts();
  const mine = () => { const f = FIGHTERS[cfg.p1.id]; return { name: f.name, look: f.look, el: cfg.p1.el, stats: f.stats, level: f.level || 1 }; };
  // Figur im Menü: wischen dreht, zwei Finger oder Mausrad zoomen, Knöpfe springen zu Gesicht, Körper, Beinen
  const fingers = new Map(); let span = 0; const M = $('menu');
  M.addEventListener('pointerdown', e => { if (e.target === M && view.menu && view.menu.mode !== 'title') { fingers.set(e.pointerId, e); M.setPointerCapture(e.pointerId); span = 0; } });
  M.addEventListener('pointermove', e => { const o = fingers.get(e.pointerId), m = view.menu; if (!o || !m) return; fingers.set(e.pointerId, e); if (fingers.size === 1) { m.turn = (m.turn || 0) + (e.clientX - o.clientX) * .011; if (m.zoom && m.zoom !== 'ganz') m.lift = Math.max(-.5, Math.min(.5, (m.lift || 0) + (e.clientY - o.clientY) * .002)); } else { const [a, b] = [...fingers.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (span) m.pinch = Math.max(.45, Math.min(1.6, (m.pinch || 1) * span / d)); span = d; } });
  for (const t of ['pointerup', 'pointercancel']) M.addEventListener(t, e => { fingers.delete(e.pointerId); span = 0; });
  M.addEventListener('wheel', e => { if (view.menu && view.menu.mode !== 'title' && e.target === M) view.menu.pinch = Math.max(.45, Math.min(1.6, (view.menu.pinch || 1) * (1 + Math.sign(e.deltaY) * .08))); }, { passive: true });
  document.querySelectorAll('[data-zoom]').forEach(b => { b.onclick = () => zoom(b.dataset.zoom); });
  lobby = new Lobby({ rules: h => menu.rules(h, 'lobby'), version: $('ver').textContent, me: mine, toast, show: x => { if (!playing) menu.show(x); }, match: onlineStart, result: onlineEnd,
    input(p, m) { if (net && !net.over) { net.seen[p] = 0; net.ses.onPacket(p, m); } }, feed(f, a, b) { if (net) { net.seen = [0, 0]; net.ses.receive(0, f, a); net.ses.receive(1, f, b); } },
    forfeit(w) { toast(net && net.local === w ? 'Der andere ist weg. Du gewinnst!' : net && net.local === 1 - w ? 'Aufgegeben' : 'Der Kampf wurde abgebrochen'); if (net && !net.over) s.f[w].wins = Math.max(s.need, s.f[w].wins); },
    closed() { const was = net; net = null; body.remove('watching', 'waiting'); if (was) { film = null; body.remove('replay'); restart(); setPlaying(false); } } });
  view.onSmash = () => sound.play({ type: 'crate' }); menu.show('title');
  function pause() { if (!playing) return; setPlaying(false); view.menu = null; menu.screen = ''; menu.show('pause'); }
  function resume() { view.menu = null; setPlaying(true); document.activeElement?.blur(); }

  $('again').onclick = () => { restart(); resume(); }; $('quit').onclick = () => { if (net) { if (net.local < 0) { lobby.leave(); menu.show('online'); } else lobby.room.quit(); return; } const a = stage >= 0; stage = -1; restart(); menu.show(a ? 'arcade' : 'title'); };
  $('pause').onclick = pause; $('resume').onclick = resume; $('reset').onclick = () => { restart(); $('reset').blur(); };
  $('movesback').onclick = $('optsback').onclick = () => menu.show(menu.from || 'title');
  $('full').hidden = !canFull; $('full').onclick = () => fullscreen(!document.fullscreenElement);
  document.addEventListener('fullscreenchange', () => { $('full').textContent = document.fullscreenElement ? 'Vollbild aus' : 'Vollbild'; });
  const label = () => document.querySelectorAll('.sound').forEach(b => { b.textContent = sound.on ? 'Ton: an' : 'Ton: aus'; }); label();
  document.querySelectorAll('.sound').forEach(b => { b.onclick = () => { sound.unlock(); sound.toggle(); label(); }; });
  addEventListener('keydown', e => { if (e.code === 'Escape') { if (playing) pause(); else if (menu.screen === 'pause') resume(); } else if (e.code === 'KeyR' && playing && !s.match && !e.ctrlKey && !e.metaKey) restart(); });
  addEventListener('pointerdown', () => sound.unlock());
  for (const t of ['gesturestart', 'dblclick']) document.addEventListener(t, e => e.preventDefault());
  document.addEventListener('visibilitychange', () => { if (document.hidden && !net) pause(); if (document.hidden) { sound.beat(''); sound.crowd(-1); } });

  const invite = () => { const m = /#raum=([\w]{6})/.exec(location.hash); if (!m) return; history.replaceState(null, '', location.pathname + location.search); if (lobby.active) return; if (playing) pause(); menu.show('online'); $('ocode').value = m[1].toUpperCase(); $('oinfo').textContent = 'Du bist eingeladen. Wähle deinen Kämpfer und tippe auf Beitreten.'; };
  addEventListener('hashchange', invite); invite();
  if (/#profil=/.test(location.hash)) { const code = location.hash; history.replaceState(null, '', location.pathname + location.search); menu.show('profile'); menu.restore(code); }
  frame(0); if (TEST) await view.loading; document.body.classList.add('ready');
  if (TEST) window.__game = { get s() { return s; }, F: FIGHTERS, view, frame, restart, tick, menu, cfg, go, lobby, wallet: () => wallet, get net() { return net; }, get film() { return film; }, replay }; else requestAnimationFrame(loop);
}
start().catch(err => { console.error(err); $('error').hidden = false; });
