// Startpunkt: verbindet Eingabe, Kampflogik und Grafik. Die Logik läuft immer mit 60 Schritten pro Sekunde.
import { createState, step } from './sim/fight.js';
import { humanController, npcController } from './sim/controllers.js';
import { View } from './render/view.js';
import { Input } from './ui/input.js';
import { Sound } from './ui/audio.js';
import { Hud } from './ui/hud.js';
import { Menu, loadSettings } from './ui/menu.js';
import { FIGHTERS } from './data/fighters.js';
import { load, store, gainXp, XP_FACTOR } from './data/profile.js';

const $ = id => document.getElementById(id), STEP = 1 / 60;
const TEST = new URLSearchParams(location.search).has('test'); // nur für automatische Tests: Zeit läuft nicht von allein

async function start() {
  await Promise.all(['900 italic 40px "Barlow Condensed"', '600 20px "Barlow Condensed"'].map(f => document.fonts.load(f, 'Ä'))).catch(() => {});
  load(); const cfg = loadSettings(), view = new View($('scene')), input = new Input($('controls')), sound = new Sound();
  let s, prev, controllers, acc = 0, last = 0, playing = false, slowmo = 0, xp = 0;
  const pos = () => s.f.map(f => ({ x: f.x, y: f.y, z: f.z }));
  function newFight() {
    const who = c => ({ ...c, weapon: FIGHTERS[c.id].look.weapon, stats: FIGHTERS[c.id].stats }); xp = 0;
    s = createState({ p1: who(cfg.p1), p2: who(cfg.p2), refill: cfg.refill, items: cfg.items, seed: 1 + Math.floor(Math.random() * 1e9) }); prev = pos(); acc = 0; slowmo = 0;
    controllers = [humanController(input), npcController(cfg.level, 1 + Math.floor(Math.random() * 1e6))];
    view.home(); input.clear(); document.body.classList.remove('cine');
  }
  newFight();
  const hud = new Hud(s), restart = () => { newFight(); hud.reset(s); };

  // Erfahrung für eigene Kämpfer: etwas für Schaden, viel für einen Sieg. Mit aufgefülltem Leben nur die Hälfte.
  const toast = t => { const e = $('toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('show'), 2600); };
  function reward(e) {
    const f = FIGHTERS[cfg.p1.id], k = XP_FACTOR[cfg.level] * (cfg.refill ? .5 : 1); if (!f?.stats || !k || e.type !== 'hit') return;
    if (e.who === 0) { xp += e.dmg * .035 * k; if (e.ko) { f.wins++; xp += 45 * k; } } if (!e.ko) return;
    const got = Math.round(xp); xp = 0; if (!got) return; const up = gainXp(f, got); store(); toast(up ? `Level ${f.level}! Neuer Punkt für ${f.name}` : `+${got} Erfahrung`); if (up) sound.play({ type: 'level' });
  }
  function tick() {
    prev = pos(); step(s, controllers[0].read(s, 0), controllers[1].read(s, 1));
    for (const e of s.events) { view.event(e, s); hud.event(e); sound.play(e); reward(e); if (e.type === 'hit' && e.ko) slowmo = .9; }
  }
  function frame(dt) {
    let speed = 1; if (playing && slowmo > 0) { slowmo -= dt; speed = .3; }
    if (playing) { input.yaw = view.yaw; acc += Math.min(dt, .1) * speed; while (acc >= STEP) { acc -= STEP; tick(); } hud.update(s, dt); }
    if (playing || view.menu) view.render(s, prev, acc / STEP, dt, dt * speed);
    if (playing) hud.mark(view.mark);
  }
  const portrait = matchMedia('(orientation: portrait)');
  const loop = now => { requestAnimationFrame(loop); const dt = Math.min(.25, (now - last) / 1000 || 0); last = now; if (!portrait.matches && !document.hidden) { frame(Math.min(dt, .1)); if (playing) view.watch(dt); } };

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

  let queue = Promise.resolve();
  const setPlaying = on => { playing = on; input.enabled = on; input.clear(); document.body.classList.toggle('playing', on); $('menu').hidden = on; };
  const menu = new Menu(cfg, {
    portrait: look => (queue = queue.then(() => view.portrait(look), () => view.portrait(look))),
    look(part) { if (part === 'weapon' || part === 'sex' || part === 'stats') restart(); },
    change() { restart(); sound.play({ type: 'ui' }); },
    show(screen) {
      $('update').hidden = !['title', 'pause'].includes(screen); if (!$('update').hidden) checkUpdate();
      if (screen !== 'pause') { view.menu = screen === 'fighter' || screen === 'edit' ? { mode: 'p1', off: 1.05 } : screen === 'npc' ? { mode: 'p2', off: 1.05 } : screen === 'moves' ? view.menu : { mode: 'title' }; }
      if (screen !== 'moves' && menu) menu.from = screen;
    },
    start() { sound.unlock(); if (matchMedia('(pointer: coarse)').matches && canFull && !document.fullscreenElement) fullscreen(true); restart(); view.menu = null; setPlaying(true); document.activeElement?.blur(); },
  });
  menu.show('title');
  function pause() { if (!playing) return; setPlaying(false); view.menu = null; menu.show('pause'); }
  function resume() { view.menu = null; setPlaying(true); document.activeElement?.blur(); }

  $('again').onclick = () => { restart(); resume(); }; $('quit').onclick = () => { restart(); menu.show('title'); };
  $('pause').onclick = pause; $('resume').onclick = resume; $('reset').onclick = () => { restart(); $('reset').blur(); };
  $('movesback').onclick = () => menu.show(menu.from || 'title');
  $('full').hidden = !canFull; $('full').onclick = () => fullscreen(!document.fullscreenElement);
  document.addEventListener('fullscreenchange', () => { $('full').textContent = document.fullscreenElement ? 'Vollbild aus' : 'Vollbild'; });
  const label = () => document.querySelectorAll('.sound').forEach(b => { b.textContent = sound.on ? 'Ton: an' : 'Ton: aus'; }); label();
  document.querySelectorAll('.sound').forEach(b => { b.onclick = () => { sound.unlock(); sound.toggle(); label(); }; });
  addEventListener('keydown', e => { if (e.code === 'Escape') { if (playing) pause(); else if (menu.screen === 'pause') resume(); } else if (e.code === 'KeyR' && playing && !e.ctrlKey && !e.metaKey) restart(); });
  addEventListener('pointerdown', () => sound.unlock());
  for (const t of ['gesturestart', 'dblclick']) document.addEventListener(t, e => e.preventDefault());
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  if (/#profil=/.test(location.hash)) { const code = location.hash; history.replaceState(null, '', location.pathname + location.search); menu.show('profile'); menu.restore(code); }
  frame(0); if (TEST) await view.loading; document.body.classList.add('ready');
  if (TEST) window.__game = { get s() { return s; }, F: FIGHTERS, view, frame, restart, tick, menu, cfg }; else requestAnimationFrame(loop);
}
start().catch(err => { console.error(err); $('error').hidden = false; });
