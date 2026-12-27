// Startpunkt: verbindet Eingabe, Kampflogik und Grafik. Die Logik läuft immer mit 60 Schritten pro Sekunde.
import { createState, step } from './sim/fight.js';
import { humanController, dummyController } from './sim/controllers.js';
import { View } from './render/view.js';
import { Input } from './ui/input.js';
import { Sound } from './ui/audio.js';
import { Hud } from './ui/hud.js';

const $ = id => document.getElementById(id), STEP = 1 / 60;
const TEST = new URLSearchParams(location.search).has('test'); // nur für automatische Tests: Zeit läuft nicht von allein
const newState = () => createState({ p1: 'riko', p2: 'kalle', training: true });

async function start() {
  await Promise.all(['900 italic 40px "Barlow Condensed"', '600 20px "Barlow Condensed"'].map(f => document.fonts.load(f, 'Ä'))).catch(() => {});
  let s = newState(), acc = 0, last = 0, playing = false, slowmo = 0;
  const pos = () => s.f.map(f => ({ x: f.x, y: f.y }));
  let prev = pos();
  const view = new View($('scene'), s), input = new Input($('controls')), sound = new Sound(), hud = new Hud(s);
  const controllers = [humanController(input), dummyController()];

  function tick() {
    prev = pos(); step(s, controllers[0].read(s, 0), controllers[1].read(s, 1));
    for (const e of s.events) { view.event(e, s); hud.event(e); sound.play(e); if (e.type === 'hit' && e.ko) slowmo = .9; }
  }
  function frame(dt) {
    let speed = 1; if (slowmo > 0) { slowmo -= dt; speed = .3; }
    if (playing) { acc += Math.min(dt, .1) * speed; while (acc >= STEP) { acc -= STEP; tick(); } hud.update(s, dt); }
    view.render(s, prev, acc / STEP, dt, dt * speed);
  }
  const portrait = matchMedia('(orientation: portrait)');
  const loop = now => { const dt = Math.min(.25, (now - last) / 1000 || 0); last = now; if (!portrait.matches && !document.hidden) { frame(Math.min(dt, .1)); if (playing) view.watch(dt); } requestAnimationFrame(loop); };

  const canFull = !!(document.documentElement.requestFullscreen && document.fullscreenEnabled);
  async function fullscreen(on) { try { if (on) { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } else await document.exitFullscreen(); } catch { /* manche Browser erlauben es nicht */ } }
  function setMenu(open) { playing = !open; input.enabled = playing; input.clear(); document.body.classList.toggle('playing', playing); $('menu').hidden = !open; if (open) $('play').textContent = 'Weiter trainieren'; }
  function reset() { s = newState(); document.body.classList.remove('cine'); prev = pos(); acc = 0; slowmo = 0; hud.reset(s); input.clear(); }

  $('play').onclick = () => { sound.unlock(); if (matchMedia('(pointer: coarse)').matches && canFull && !document.fullscreenElement) fullscreen(true); setMenu(false); $('play').blur(); };
  $('pause').onclick = () => setMenu(true); $('reset').onclick = () => { reset(); $('reset').blur(); };
  $('full').hidden = !canFull; $('full').onclick = () => fullscreen(!document.fullscreenElement);
  document.addEventListener('fullscreenchange', () => { $('full').textContent = document.fullscreenElement ? 'Vollbild aus' : 'Vollbild'; });
  const label = () => { $('sound').textContent = sound.on ? 'Ton: an' : 'Ton: aus'; }; label(); $('sound').onclick = () => { sound.unlock(); sound.toggle(); label(); };
  addEventListener('keydown', e => { if (e.code === 'Escape') setMenu(playing); else if (e.code === 'KeyR' && playing && !e.ctrlKey && !e.metaKey) reset(); });
  addEventListener('pointerdown', () => sound.ctx && sound.unlock());
  for (const t of ['gesturestart', 'dblclick']) document.addEventListener(t, e => e.preventDefault());
  document.addEventListener('visibilitychange', () => { if (document.hidden && playing) setMenu(true); });

  hud.update(s, 0); frame(0); document.body.classList.add('ready');
  if (TEST) window.__game = { get s() { return s; }, view, frame, reset, tick }; else requestAnimationFrame(loop);
}
start().catch(err => { console.error(err); $('error').hidden = false; });
