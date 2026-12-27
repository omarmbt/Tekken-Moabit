// Startpunkt: verbindet Eingabe, Kampflogik und Grafik. Die Logik läuft immer mit 60 Schritten pro Sekunde.
import { createState, step } from './sim/fight.js';
import { humanController, npcController } from './sim/controllers.js';
import { View } from './render/view.js';
import { Input } from './ui/input.js';
import { Sound } from './ui/audio.js';
import { Hud } from './ui/hud.js';
import { Menu, loadSettings } from './ui/menu.js';

const $ = id => document.getElementById(id), STEP = 1 / 60;
const TEST = new URLSearchParams(location.search).has('test'); // nur für automatische Tests: Zeit läuft nicht von allein

async function start() {
  await Promise.all(['900 italic 40px "Barlow Condensed"', '600 20px "Barlow Condensed"'].map(f => document.fonts.load(f, 'Ä'))).catch(() => {});
  const cfg = loadSettings(), view = new View($('scene')), input = new Input($('controls')), sound = new Sound();
  let s, prev, controllers, acc = 0, last = 0, playing = false, slowmo = 0;
  const pos = () => s.f.map(f => ({ x: f.x, y: f.y, z: f.z }));
  function newFight() {
    s = createState({ p1: { ...cfg.p1 }, p2: { ...cfg.p2 }, refill: cfg.refill, items: cfg.items, seed: 1 + Math.floor(Math.random() * 1e9) }); prev = pos(); acc = 0; slowmo = 0;
    controllers = [humanController(input), npcController(cfg.level, 1 + Math.floor(Math.random() * 1e6))];
    view.home(); input.clear(); document.body.classList.remove('cine');
  }
  newFight();
  const hud = new Hud(s), restart = () => { newFight(); hud.reset(s); };

  function tick() {
    prev = pos(); step(s, controllers[0].read(s, 0), controllers[1].read(s, 1));
    for (const e of s.events) { view.event(e, s); hud.event(e); sound.play(e); if (e.type === 'hit' && e.ko) slowmo = .9; }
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

  const setPlaying = on => { playing = on; input.enabled = on; input.clear(); document.body.classList.toggle('playing', on); $('menu').hidden = on; };
  const menu = new Menu(cfg, view.portraits(), {
    change() { menu.entry = null; restart(); sound.play({ type: 'ui' }); },
    show(screen) {
      $('update').hidden = !['title', 'pause'].includes(screen); if (!$('update').hidden) checkUpdate();
      if (screen !== 'pause') { view.menu = screen === 'fighter' ? { mode: 'p1', off: 1.05 } : screen === 'npc' ? { mode: 'p2', off: 1.05 } : screen === 'moves' ? view.menu : { mode: 'title' }; }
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

  frame(0); document.body.classList.add('ready');
  if (TEST) window.__game = { get s() { return s; }, view, frame, restart, tick, menu, cfg }; else requestAnimationFrame(loop);
}
start().catch(err => { console.error(err); $('error').hidden = false; });
