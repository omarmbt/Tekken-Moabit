// Verbindet Kampfzustand und 3D-Szene: Kamera, Figuren, Effekte, automatische Qualitätsanpassung.
import * as THREE from 'three';
import { FIGHTERS } from '../data/fighters.js';
import { beuteVon } from '../data/beute.js';
import { FUNDE } from '../data/fund.js';
import { beuteWaffe } from './beutewaffe.js';
import { ELEMENTS, FREUND } from '../data/elements.js';
import { MOVES, SHOTS, warnOf } from '../data/moves.js';
import { Himmel, film } from './stimmung.js';
import { moody, merge, toon, box, cyl, blob, torus, canvasTexture } from './build.js';
import { ROLLT } from './fighter.js';
import { figur } from './kaefer.js';
import { BLOOD, loadWeapon } from './model.js';
import { BagView } from './bag.js';
import { buildArena, bauArena, buildLights, SKY, LIGHT } from './arena.js';
import { Effects } from './fx.js';
import { sceneFx, shotFx, shotBurst, flyFx, auraFx, waveFx, strikeFx, rushFx, quakeFx } from './scenes.js';
import { CAGE } from './arena.js';
import { Crew } from './crew.js';
import { contact } from './impact.js';
import { gagPose, konterPose } from './poses.js';
import { konterOf } from '../sim/konter.js';
import { Craters, GROUND } from './crater.js'; import { Truemmer } from './truemmer.js'; import { Spiegel } from './spiegel.js';
import { RUMBLE } from '../sim/rumble.js';
import { ARENAS } from './arena.js';
import { ORTE } from './orte.js';
import { GROSS, PLATZ } from './bossarena.js';
import { Flaechen, bossEvent } from './flaechen.js';
import { Strecke } from './strecke.js';
import { STREETS, PAKET } from '../sim/mission.js';
import { aufRoute, punkt } from '../sim/route.js';
import { TORE, STADT, BAHN } from '../data/welt.js';
import { wetterVon, NACHT_BIS } from '../sim/wetter.js';
import { sicht, wandNah } from '../sim/karte.js';
import { torOffen, torDran, torZeit, inStadt, zielOrt, wachNah, laeuferVon, gefahr, GEFAHR } from '../sim/welt.js';
const LEISE = .45; // so stark sieht man Effekte der anderen, 1 = voll
// Siegel: goldene Scheibe mit Rand und Ring, macht eine gefundene Waffe zur eigenen
const SIEGEL = () => merge([[cyl(.2, .2, .05, 8), '#ffb92e', [0, 0, 0], [90, 0, 0]], [torus(.19, .028), '#fff0b8', [0, 0, 0]], [box(.05, .2, .08), '#8a3a1a', [0, 0, 0]], [box(.16, .05, .08), '#8a3a1a', [0, .03, 0]], [torus(.05, .016), '#fff0b8', [0, .25, 0]]]);
import { levelOf, teamOf, side as sideOf, sceneOf, duelOf, eyeOf, DROPS, SHOW, GAG } from '../sim/fight.js';

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export class View {
  constructor(canvas, start = 'platz') {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    moody(this.r); this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(34, 2, .1, 120);
    this.himmel = new Himmel(this.r); this.scene.environment = this.env = this.himmel.von('platz', SKY.platz, LIGHT.platz); // Umgebungslicht für Metall und Leder, je Arena aus ihrem Himmel (stimmung.js)
    this.arrows = Array.from({ length: 6 }, () => { const g = new THREE.Group(), a = new THREE.Mesh(merge([[cyl(.008, .008, .8, 6), '#c9a877', [0, 0, 0], [0, 0, 90]], [cyl(.001, .022, .08, 8), '#d6dbe8', [.43, 0, 0], [0, 0, -90]], [blob(.14, .07, .006, .5, 6), '#ffffff', [-.34, 0, 0]], [blob(.14, .006, .07, .5, 6), '#ffffff', [-.34, 0, 0]]]), toon()); g.add(a); g.visible = false; this.scene.add(g); return g; });
    this.lights = buildLights(this.scene); this.arenas = {}; this.setArena(start); this.fx = new Effects(this.scene); this.craters = new Craters(this.scene, CAGE.x, CAGE.z); this.craters.use(this.arenaId); this.teile = new Truemmer(this.scene); this.blow = [];
    // Verdunkelt bei Spezialangriffen alles hinter den Kämpfern, dazu Licht in der Farbe des Elements
    this.dim = new THREE.Mesh(new THREE.PlaneGeometry(120, 80), new THREE.MeshBasicMaterial({ color: '#0d0820', transparent: true, opacity: 0, depthWrite: false, fog: false })); this.dim.renderOrder = 1;
    this.dim.material.onBeforeCompile = s => { s.vertexShader = 'varying float vUp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvUp = position.y + 12.;'); s.fragmentShader = 'varying float vUp;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= smoothstep(-.1, 1.7, vUp);'); }; // unten weich auslaufen, sonst steht eine harte Kante auf dem Boden
    this.dim.visible = false; this.scene.add(this.dim);
    // Kiez-Rumble: außerhalb des Rings glüht der Boden. Eine Fläche, der Grafikchip malt Rand und Glut
    this.zone = new THREE.Mesh(new THREE.PlaneGeometry(CAGE.x * 2, CAGE.z * 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff4a1a', transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -3 })); const ZU = this.zone.userData = { uR: { value: 12 }, uT: { value: 0 } }; this.zone.position.y = .036; this.zone.renderOrder = 1; this.zone.visible = false; this.scene.add(this.zone);
    this.zone.material.onBeforeCompile = s => { Object.assign(s.uniforms, ZU); s.vertexShader = 'varying vec2 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position.xz;'); s.fragmentShader = 'varying vec2 vP; uniform float uR, uT;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nfloat q = length(vP) - uR, a = atan(vP.y, vP.x), g = sin(a * 23. + uT * 2.) * sin(vP.x * 3.1 - uT * 1.3) * sin(vP.y * 2.7 + uT); diffuseColor.a = smoothstep(0., .12, q) * (.36 + .16 * g + .3 * exp(-q * 1.6)) + .95 * smoothstep(.09, .03, abs(q)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .85, .3), smoothstep(.1, .02, abs(q)));'); };
    this.flaechen = new Flaechen(this.scene);
    this.lamp = new THREE.PointLight('#ff7a2f', 0, 9, 1.4); this.scene.add(this.lamp);
    // Item: leuchtende Energie-Dose mit Lichtsäule
    const can = merge([[cyl(.13, .13, .36, 20), '#ffd21f'], [cyl(.132, .132, .1, 20), '#17121f', [0, .02, 0]], [cyl(.1, .13, .05, 20), '#d6dbe8', [0, .205, 0]], [cyl(.13, .1, .05, 20), '#d6dbe8', [0, -.205, 0]], [blob(.09, .02, .05, .7, 8), '#8f97ab', [.02, .235, 0]], ...[-1, 1].flatMap(q => [[blob(.09, .13, .03, .4, 8), '#e5383b', [-.012, .045, q * .125], [0, 0, 24]], [blob(.09, .13, .03, .4, 8), '#e5383b', [.02, -.035, q * .125], [0, 0, 24]]])]);
    this.item = new THREE.Group(); this.can = new THREE.Group(); this.can.add(new THREE.Mesh(can, toon({ emissive: '#6a4a00' }))); this.can.scale.setScalar(1.35);
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(.34, .34, 5, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#ffd76a', transparent: true, opacity: .2, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); this.beam.position.y = 2.5;
    // Geheime Pistole: eigene Comic-Form, Lauf zeigt in Armrichtung (-y), oben ist +x
    const box = (x, y, z) => new THREE.BoxGeometry(x, y, z); this.gun = new THREE.Mesh(merge([[box(.062, .27, .044), '#3a4260', [.062, -.185, 0]], [box(.02, .27, .03), '#ff7a2f', [.098, -.185, 0]], [box(.034, .2, .038), '#1c2030', [.018, -.17, 0]], [box(.13, .062, .04), '#5a3424', [-.035, -.082, 0], [0, 0, 14]], [box(.016, .07, .043), '#ffd21f', [-.1, -.066, 0], [0, 0, 14]], [torus(.03, .007, 14), '#1c2030', [-.018, -.145, 0]], [cyl(.017, .017, .03, 12), '#0c0d14', [.066, -.327, 0]], [box(.02, .014, .012), '#ffd21f', [.116, -.3, 0]]]), toon({ roughness: .4, metalness: .5 })); this.gun.scale.setScalar(1.12); this.gun.visible = false; this.scene.add(this.gun); this.slug = new THREE.Mesh(merge([[blob(.075, .034, .034, 1, 10), '#ffd21f']]), this.gun.material); this.slug.visible = false; this.scene.add(this.slug); this.gagK = 0;
    this.item.add(this.can, this.beam); this.item.visible = false; this.scene.add(this.item); this.itemFx = 0; this.mark = { on: false, x: 0, y: 0, a: 0 };
    this.kick = new THREE.Vector3(); this.roll = this.koT = 0; this.shades = []; this.views = [null, null]; this.ids = ['', '']; this.looks = ['', '']; this.loading = null; this.time = 0; this.quality = Math.min(devicePixelRatio || 1, 2); this.slow = this.samples = this.bad = 0; this.v = new THREE.Vector3(); this.menu = null; this.skidT = 0;
    this.shakeOn = true; this.home(); this.resize(); addEventListener('resize', () => this.resize());
  }
  // Alles schon beim Laden vorbereiten (Leuchtspur, Funken, Abdunklung), sonst ruckelt der erste Schlag
  prime() {
    if (!this.spare) { // Materialarten, die nur in manchen Arenen vorkommen: so stockt es nicht beim Wechsel
      const skin = g => { g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(new Uint8Array(g.attributes.position.count * 4), 4)); g.setAttribute('skinWeight', new THREE.Uint8BufferAttribute(new Uint8Array(g.attributes.position.count * 4).fill(63), 4, true)); const m = new THREE.SkinnedMesh(g, toon()), b = new THREE.Bone(); m.add(b); m.bind(new THREE.Skeleton([b])); m.castShadow = true; return m; }, g = this.spare = new THREE.Group(), q = blob(.1, .1, .1, 1, 6), c = merge([[q, '#ffffff']]); g.position.y = -60; g.visible = false; this.scene.add(g);
      g.add(new THREE.Mesh(q, new THREE.MeshBasicMaterial()), new THREE.Mesh(c, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })), new THREE.Mesh(c, toon({ transparent: true })), /* Boxsack vor der Kamera */ new THREE.Sprite(new THREE.SpriteMaterial({ map: this.fx.tex.peng, depthWrite: false })), /* Löwen */ skin(c));
    }
    const r = this.r, B = [], en = this.fx.en, E = this.primed ? [] : [0, 1, 2, 3].map(k => ['prime' + k, en.get('prime' + k, k, 'fire')]); if (!this.primed) for (const t of Object.values(this.fx.tex)) if (t?.isTexture) r.initTexture(t);
    for (const add of [false, true]) this.fx.spawn('shock', { x: 0, y: -60, z: 0, add, life: .02, floor: -99 });
    // Einmal alles Versteckte in eine einzelne Bildecke zeichnen: erst dann baut der Grafikchip seine Programme wirklich fertig
    const skip = new Set(Object.values(this.arenas).filter(a => a !== this.arena).map(a => a.root)); for (const c of this.scene.children) if (!skip.has(c) && !c.isLight) c.traverse(o => { B.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; });
    try { r.setScissorTest(true); r.setScissor(0, 0, 1, 1); r.render(this.scene, this.cam); } finally { r.setScissorTest(false); for (const [o, v, f] of B) { o.visible = v; o.frustumCulled = f; } for (const [k, e] of E) en.drop(k, e); this.primed = true; }
  }
  home() { this.kick?.set(0, 0, 0); this.roll = this.koT = this.skidT = 0; this.yaw = 0; this.cx = this.cz = 0; this.dist = 6; this.shake = this.zoom = this.lift = this.cine = this.gagK = 0; this.cam2 = { yaw: 0, d: 5, x: 0, y: 1, z: 0 }; this.fxT = this.auraT = 0; this.layers?.clear(); this.lamp.intensity = 0; this.fx.clear(); }
  // Nächsten Schauplatz in Häppchen vorbereiten, unsichtbar und ein Stück je Bild: erst die Formen, dann die Bilder für den Grafikchip
  vorbauen(id) {
    let B = this.bau; if (B?.id !== id) { if (this.arenas[id] || id === 'stadt') return; if (B) this.abreissen(B); B = this.bau = { id, alt: this.scene.children.length, g: bauArena(this.scene, id, this.lights) }; }
    if (B.g) { const q = B.g.next(); B.root ||= this.scene.children[B.alt]; if (!q.done) return; B.g = null; this.arenas[id] = q.value; B.T = new Set(); q.value.root.traverse(o => { for (const m of [o.material].flat()) for (const k in m || {}) if (m[k]?.isTexture) B.T.add(m[k]); }); return; }
    for (const t of B.T) { B.T.delete(t); this.r.initTexture(t); break; }
  }
  // Angefangenes, das doch nicht gebraucht wird, wieder wegräumen
  abreissen(B) { this.bau = null; if (B.g && B.root) this.weg(B.root); }
  weg(root) { this.scene.remove(root); root.traverse(o => { o.geometry?.dispose(); o.skeleton?.dispose(); for (const m of [o.material].flat()) if (m) for (const k of ['map', 'roughnessMap', 'bumpMap', 'emissiveMap']) m[k]?.dispose(); }); }
  setArena(id) {
    if (this.arenaId === id) { this.arena.reset(); return; } const gross = GROSS.includes(id); if (id !== 'stadt' && !gross && !Object.hasOwn(ARENAS, id)) id = 'platz';
    if (this.bau) { while (this.bau.id === id && this.bau.g) this.vorbauen(id); this.abreissen(this.bau); }
    const old = this.arena; this.arena = this.arenas[id] ||= buildArena(this.scene, id, this.lights); if (old && old !== this.arena) old.root.visible = false; this.arena.root.visible = true; this.arenaId = id; const far = id === 'stadt' ? 420 : 120; if (this.cam.far !== far) { this.cam.far = far; this.cam.updateProjectionMatrix(); } this.tidy(id); this.lights.use(id); Spiegel.use(id); film(id); this.scene.environment = this.env = this.himmel.von(id, SKY[id], LIGHT[id]); this.craters?.use(id); this.teile?.clear(); if (this.craters) [this.craters.X, this.craters.Z] = id === 'stadt' ? [STADT.x, STADT.z] : gross ? [PLATZ.x, PLATZ.z] : [CAGE.x, CAGE.z]; { const c = this.lights.sun.shadow.camera, k = gross ? 8.5 : 4.6; if (c.right !== k) { Object.assign(c, { left: -k, right: k, top: k, bottom: -k, far: gross ? 34 : 20 }); c.updateProjectionMatrix(); } } /* Riesen werfen große Schatten */ this.arena.reset(); this.arena.env.calm = !!this.calm; this.arena.eco(!!this.lite);
  }
  // Nur die letzten vier Arenen bleiben im Speicher (so viele braucht der Straßenkampf), sonst wird es auf dem Handy eng. Grafikprogramme bleiben absichtlich erhalten.
  tidy(id) {
    const Q = this.recent = [id, ...(this.recent || []).filter(k => k !== id)]; if (Q.length < 5) return; const a = this.arenas[Q.pop()], old = Object.keys(this.arenas).find(k => this.arenas[k] === a); if (!a) return; delete this.arenas[old]; this.weg(a.root);
  }
  smash(x, z, r) { for (const p of this.arena.smash(x, z, r)) { for (let i = 0; i < 9; i++) { const a = Math.random() * 6.3; this.fx.spawn('puff', { x: p.x, y: .2 + Math.random() * .4, z: p.z, vx: Math.cos(a) * 3, vz: Math.sin(a) * 3, vy: 2 + Math.random() * 3, g: 11, size: .1 + Math.random() * .1, life: .6, color: p.color, depth: true, order: 4 }); } this.teile.k = this.fx.k; this.teile.kiste(p.x, p.z, x, z, !['ubahn', 'gym'].includes(this.arenaId), ORTE[this.arenaId]?.dust); this.fx.dust(p.x, p.z, 6); this.onSmash?.(); } }
  // Figuren passend zum Zustand aufbauen, nur wenn sich etwas geändert hat
  cast(s) {
    const bank = s.q?.welt || s.q?.route; if (this.bank?.length && !bank) { for (const [, v] of this.bank) v.dispose(); this.bank = null; }
    if (!s.r && this.bench?.size) { for (const v of this.bench.values()) v.dispose(); this.bench.clear(); } while (this.views.length > s.f.length) { this.views.pop()?.dispose(); this.ids.pop(); this.looks.pop(); } // von vier zurück auf zwei
    if (s.r) this.swap(s);
    s.f.forEach((f, i) => {
      if (f.bag || f.shell) { const id = f.bag ? `sack,${f.hx},${f.hz},${!!f.fuss}` : 'leer'; if (this.ids[i] !== id) { this.views[i]?.dispose(); this.ids[i] = id; this.looks[i] = ''; this.views[i] = new BagView(this.scene, f); } return; }
      const look = !i && this.menu?.look || (FIGHTERS[f.id] || FIGHTERS.riko).look, /* menu.look: Anprobe im Shop */ id = [f.id, f.el, f.w0, f.z0 || '', look.sex, look.figur].join(), old = this.views[i];
      if (this.ids[i] !== id && bank && i >= s.q.n) { // offene Welt und Straßenkampf: Schatten kommen und gehen ständig. Fertige Figuren warten auf der Bank, statt jedes Mal neu gebaut zu werden.
        const B = this.bank ||= []; if (old) { old.show(false); B.push([this.ids[i], old]); while (B.length > 9) B.shift()[1].dispose(); } const k = B.findIndex(b => b[0] === id); this.ids[i] = id; this.looks[i] = JSON.stringify(look); this.views[i] = k >= 0 ? B.splice(k, 1)[0][1] : this.rest_(look, f); return;
      }
      const b = this.ids[i] !== id && bank ? (this.bank || []).findIndex(q => q[0] === id) : -1; if (b >= 0) { const v = this.bank.splice(b, 1)[0][1]; if (old) { old.show(false); this.bank.push([this.ids[i], old]); } this.ids[i] = id; this.looks[i] = JSON.stringify(look); this.views[i] = v; return; } // ein Freund kommt dazu: steht schon fertig bereit
      if (this.ids[i] !== id) { // neue Figur: die alte bleibt sichtbar, bis alle Teile geladen sind
        this.ids[i] = id; this.looks[i] = JSON.stringify(look); const v = this.views[i] = figur(this.scene, look, ELEMENTS[f.el], f.w0, f.z0);
        this.loading = Promise.all([this.loading, v.ready.then(() => { old?.dispose(); this.prime(); })]);
      } else { const l = JSON.stringify(look); if (l !== this.looks[i]) { this.looks[i] = l; old.reshape(look).catch(() => {}); } }
    });
  }
  rest_(look, f) { const v = figur(this.scene, look, ELEMENTS[f.el], f.w0, f.z0); this.loading = Promise.all([this.loading, v.ready.then(() => this.prime())]); return v; }
  // Vor dem Losgehen: von jeder Sorte einen Schatten bereitstellen. L = [{ id, el, w0 }]
  async stock(L, waffen) { for (const f of L) { const look = FIGHTERS[f.id].look, id = [f.id, f.el, f.w0, f.z0 || '', look.sex, look.figur].join(), B = this.bank ||= []; if (B.some(b => b[0] === id) || this.ids.includes(id)) continue; const v = this.rest_(look, f); v.show(false); B.push([id, v]); await v.ready.catch(() => {}); if (waffen) v.prepare(DROPS).catch(() => {}); } }
  // Straßenkampf vorbereiten: Laternen an, Absperrungen und Pakete bauen, bevor es losgeht
  route(s) { this.strecke ||= new Strecke(this.scene); this.arena.kiez?.(); const f = s.f[Math.max(0, this.me ?? 0)]; this.yaw = Math.atan2(-f.fx, -f.fz); this.cx = f.x; this.cz = f.z; if (this.primed) this.prime(); }
  // Ansager und Schiedsrichter: beim Laden gebaut, damit im Kampf nichts stockt
  setCrew(on) { this.crewOn = on; if (on && !this.crew && this.primed) { const c = new Crew(this.scene); c.ready.then(() => { this.crew = c; this.prime(); }, () => {}); } else if (!on) this.crew?.hide(); }
  // Rumble: wer nachrückt, kommt fertig gebaut von der Bank, wer raus ist, setzt sich dorthin. So wird mitten im Kampf nie eine Figur gebaut.
  swap(s) {
    const B = this.bench ||= new Map(), key = f => { const L = (FIGHTERS[f.id] || FIGHTERS.riko).look; return [f.id, f.el, f.w0, f.z0 || '', L.sex, L.figur].join(); }, sit = (id, v) => { if (!v) return; if (B.has(id)) { v.dispose(); return; } v.show(false); B.set(id, v); };
    const W = s.f.map(key), all = new Set([...W, ...s.r.board.map(b => key({ id: b.id, el: b.el, w0: b.weapon, z0: b.zweit || '' }))]), move = W.map((id, i) => i).filter(i => this.ids[i] !== W[i] && this.views[i] && all.has(this.ids[i]));
    for (const i of move) { sit(this.ids[i], this.views[i]); this.views[i] = null; this.ids[i] = ''; } for (const [id, v] of B) if (!all.has(id)) { v.dispose(); B.delete(id); }
    W.forEach((id, i) => { const v = B.get(id); if (this.ids[i] === id || !v) return; B.delete(id); this.views[i]?.dispose(); this.views[i] = v; this.ids[i] = id; this.looks[i] = JSON.stringify(v.look); v.first = true; v.wear = 0; v.show(true); });
    for (const b of s.r.board) if (!b.man) { const f = { id: b.id, el: b.el, w0: b.weapon, z0: b.zweit || '' }, id = key(f); if (this.ids.includes(id) || B.has(id) || s.f.some(q => key(q) === id)) continue; const v = figur(this.scene, FIGHTERS[b.id].look, ELEMENTS[b.el], b.weapon); v.show(false); B.set(id, v); this.loading = Promise.all([this.loading, v.ready.then(() => this.prime())]); }
    if (s.arms === 1) for (const v of B.values()) v.prepare(DROPS).catch(() => {});
  }
  zone_(s) { const on = !!s.r && !this.menu && s.phase !== 'intro' && s.r.zone < RUMBLE.wide, U = this.zone.userData; this.zone.visible = on; if (!on) { U.uR.value = 12; return; } U.uR.value += (s.r.zone - U.uR.value) * .2; U.uT.value = this.time; }
  setBlood(on) { BLOOD.value = on ? 1 : 0; this.fx.blood = on; }
  // Schatten an oder aus. Die Zahl der Schattenlichter steckt fest in jedem Grafikprogramm: meldet man das Licht mitten im Kampf ab, baut der Grafikchip alle neu und das Bild steht mehrere Sekunden.
  // Deshalb bleibt es angemeldet, der Schatten wird nur nicht mehr gezeichnet und wiegt nichts. Ganz abgemeldet wird es nur vor dem ersten Bild.
  shadows(on) { const m = this.r.shadowMap, sun = this.lights.sun; this.halb = false; this.shaded = m.autoUpdate = on; sun.shadow.intensity = on ? 1 : 0; if (on) sun.castShadow = m.enabled = true; else if (!this.primed) sun.castShadow = m.enabled = false; }
  // Bleibender Schaden am Boden. k = Stärke: 0 harter Aufschlag, 1 bis 3 Stufe des Spezialangriffs, 4 Teamangriff. In der Wiederholung ist der Krater schon da, dort fliegt nur Schutt.
  dent(x, z, k, el, el2) {
    if (!(this.replay > 0)) { const c = this.craters.hit(x, z, k, el, el2); this.fx.sweep(c.x, c.z, c.r1); x = c.x; z = c.z; }
    this.teile.k = this.fx.k; if (!(this.replay > 0)) this.fx.fels.color.set(this.craters.look.side).multiplyScalar(1.9); this.teile.platten(x, z, Math.max(.4, [.42, .8, 1.25, 1.95, 2.35][k]), k, this.craters.look);
    const n = Math.round([3, 4, 5, 7, 9][k] * this.fx.k), s = [.2, .3, .42, .55, .6][k]; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + Math.random() * .5, v = 1.4 + k * .5 + Math.random() * 1.6; this.fx.rock(x + Math.cos(a) * s, .1, z + Math.sin(a) * s, Math.cos(a) * v, 2.4 + k * .9 + Math.random() * 2, Math.sin(a) * v, s * (.45 + Math.random() * .6), .8 + k * .12); }
    this.fx.dust(x, z, 4 + k * 3, { platz: '#aab0c4', ubahn: '#cfc6b4', dach: '#a8a2b8', spree: '#cbb08a', gym: '#c4a784' }[this.arenaId] || ORTE[this.arenaId]?.dust, 2.4 + k); if (k > 1) for (let i = 0; i < 5 * this.fx.k; i++) { const a = Math.random() * 6.3; this.fx.fog(x + Math.cos(a) * s, .3, z + Math.sin(a) * s, .7 + k * .25, '#a89c98', { vx: Math.cos(a) * (1 + k * .4), vz: Math.sin(a) * (1 + k * .4), vy: .7, life: 1.1, alpha: .4 }); }
  }
  // Neuer Kampf: alles wieder heil. Zwischen den Runden bleibt der Schaden.
  mend() { this.craters.clear(); this.teile.clear(); this.arena.reset(); this.blow.length = 0; for (const v of this.views || []) if (v) v.wear = 0; }
  // Sparsame Grafik: einfache Auflösung, keine Schatten
  // Ruhiger Modus: kein Wackeln, sanftere Lichter, kein Blinken, kein Blitzlicht
  // Liegt ein Freund am Boden, pulsiert ein grüner Kreis um ihn (so nah muss man sein). Ist er nicht im Bild, zeigt der Pfeil am Rand zu ihm
  freunde(s, dt) {
    const q = s.q, me = Math.max(0, this.me ?? 0); if (!q || q.train || q.n < 2 || this.menu || !['fight', 'weg', 'jagd'].includes(q.phase)) return; this.puls = (this.puls || 0) - dt; const da = this.puls <= 0; if (da) this.puls = .7; let ziel = null, weit = 1e9;
    for (let i = 0; i < q.n; i++) { const f = s.f[i]; if (f.hp > 0 || f.out || f.state !== 'ko') continue; if (da) this.fx.ring(f.x, f.z, f.help > 0 ? '#ffffff' : '#7dffb0', .25, 1.5, .65); const d = Math.hypot(f.x - s.f[me].x, f.z - s.f[me].z); if (i !== me && d < weit) { weit = d; ziel = f; } }
    if (ziel && weit > 3 && s.f[me].hp > 0) { this.mark.on = false; this.pointer(ziel); if (this.mark.on) this.mark.hilf = true; }
  }
  setCalm(on) { this.calm = this.fx.calm = on; this.arena.env.calm = on; }
  setEco(on) { if (this.eco === on) return; this.eco = on; this.stufe = 0; this.fx.k = on ? .5 : 1; this.lite = on; this.arena.eco(on); this.quality = on ? 1 : Math.min(devicePixelRatio || 1, 2); this.shadows(!on); this.resize(); }
  resize() {
    const w = innerWidth, h = innerHeight;
    this.r.setPixelRatio(this.quality); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
  }
  // Kleines Porträt für die Auswahl
  async portrait(look, size = 144) {
    const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(19, 1, .1, 20), r = this.r; sc.environment = this.himmel.von('platz', SKY.platz, LIGHT.platz);
    // Gleiche Zahl und Art von Lichtern wie in der Arena, dazu Nebel in weiter Ferne: so passen die schon gebauten Grafikprogramme, sonst baut jedes Bild eigene (dauert Sekunden)
    sc.fog = new THREE.Fog('#000000', 900, 1000); sc.add(new THREE.HemisphereLight('#ffffff', '#8a7aa8', 1.2), new THREE.PointLight('#ffffff', 0)); const l = new THREE.DirectionalLight('#fff0d8', 2.6); l.position.set(2, 3, 3); const k = new THREE.DirectionalLight('#ff9ac0', 2); k.position.set(-3, 2, -2); sc.add(l, k); l.castShadow = r.shadowMap.enabled; l.shadow.intensity = 0;
    const v = figur(sc, look, ELEMENTS.fire, look.weapon); await v.ready; v.update({ state: 'hero', sf: 0, fx: .4, fz: .9165, vx: 0, vy: 0, vz: 0, energy: 0, power: 0, weapon: look.weapon }, { x: 0, y: 0, z: 0 }, 0, 0, 1, 0, 0, 'fire'); v.trailMesh.visible = false;
    const c = document.createElement('canvas'); c.width = c.height = size; const h = v.nodes.hd.getWorldPosition(new THREE.Vector3()); cam.position.set(h.x + .1, h.y + .14, h.z + 1.95); cam.lookAt(h.x, h.y + .06, h.z);
    r.setPixelRatio(1); r.setSize(size, size, false); r.setClearColor(look.main, 1); const m = r.shadowMap, au = m.autoUpdate, nu = m.needsUpdate; m.autoUpdate = m.needsUpdate = false; r.render(sc, cam); c.getContext('2d').drawImage(r.domElement, 0, 0, size, size); m.autoUpdate = au; m.needsUpdate = nu; r.setClearColor(0, 1); this.resize(); v.dispose();
    return c.toDataURL('image/jpeg', .9);
  }
  // Schattenbild eng um die Kämpfer legen: gleiche Kosten, aber bis zu doppelt so scharf
  sonne(s, sep, dt) { if (GROSS.includes(this.arenaId)) return; const c = this.lights.sun.shadow.camera, want = this.menu ? this.menu.mode === 'title' ? 4.6 : 2.3 : s.f.length > 2 ? 4.6 : Math.min(4.6, Math.max(3, sep / 2 + 2.3)), k = Math.abs(want - c.right) < .02 || dt > .2 ? want : c.right + (want - c.right) * (1 - Math.exp(-dt * 5)); if (c.right === k) return; c.left = c.bottom = -k; c.right = c.top = k; c.updateProjectionMatrix(); }
  // Läuft es zu langsam, wird die Auflösung schrittweise gesenkt, zuletzt der Schatten abgeschaltet.
  watch(dt) {
    if (dt > .2) return;
    this.slow += Math.min(dt, .05); /* ein einzelner Hänger ist kein langsames Gerät */ if (++this.samples < 90) return;
    const avg = this.slow / this.samples; this.slow = this.samples = 0;
    if (avg < .0205) { this.bad = 0; return; } if (++this.bad < 2) return; this.bad = 0; // erst nach zwei langsamen Messungen in Folge, sonst kostet ein kurzer Hänger dauerhaft die Schatten
    if (this.quality > 1) { this.quality = Math.max(1, this.quality - .35); this.resize(); }
    else if (this.shaded && !this.halb) { this.halb = true; this.r.shadowMap.autoUpdate = false; } // Zwischenstufe: Schatten nur in jedem zweiten Bild neu, das sieht man kaum
    else if (this.shaded) { this.shadows(false); this.lite = true; this.arena.eco(true); }
    else if (!this.stufe) { this.stufe = 1; this.fx.k = .5; this.quality = .8; this.resize(); } else return;
    this.onSlow?.();
  }
  // Gewicht eines Treffers: Figuren reagieren, die Kamera bekommt einen Stoß in Schlagrichtung. Liefert das Ereignis mit dem sichtbaren Trefferpunkt.
  impact(e, s) {
    const f = s.f[e.who], to = e.to ?? 1 - e.who, A = this.views[e.who], D = this.views[to]; if (!f || !A || !D) return e; const block = e.type !== 'hit', body = !e.kind && e.move !== 'special' && e.move !== 'throw'; let at = e;
    if (body) { const p = contact(e.move, A, D, new THREE.Vector3()); if (p && Math.hypot(p.x - e.x, p.z - e.z) < .7 && Math.abs(p.y - e.y) < 1) { if (block) p.lerp(new THREE.Vector3(e.x, e.y, e.z), .35); at = { ...e, x: p.x, y: p.y, z: p.z }; A.landed(p, e.power); } }
    if (!block) D.struck(e.kind || e.riese ? 'jab' : e.move, e.riese ? 1 : e.power, A);
    if (this.shakeOn && body) { const k = Math.min(16, e.power) * (block ? .35 : 1), side = Math.sign(f.fx * this.fx.rx + f.fz * this.fx.rz) || 1; this.kick.x += f.fx * k * .0055; this.kick.z += f.fz * k * .0055; this.kick.y -= k * .0016; if (k >= 9) this.roll = -side * k * .0014; }
    if (!block && e.power >= 9) this.zoom = Math.max(this.zoom, Math.min(1, e.power / 15)); return at;
  }
  // Zu viert: Spezialangriffe der anderen sieht man in der Arena, sie rütteln aber kaum an der eigenen Kamera
  event(e, s) {
    const me = this.me ?? -1; this.fx.leise = s.f.length > 2 && me >= 0 && s.f[e.who] && ![e.who, e.to, e.mate].includes(me) && (s.r || sideOf(s, e.who) === sideOf(s, me)) ? LEISE : 1; this.event_(e, s); this.fx.leise = 1; // Effekte der Freunde blasser
  }
  event_(e, s) {
    this.crew?.event(e, s);
    const out = s.f.length > 2 && (['cine', 'slam', 'duel', 'team'].includes(e.type) || e.type === 'hit' && e.move === 'special') && ![e.who, e.to, e.mate].includes(eyeOf(s, this.me ?? 0)), far = !!s.r && !!s.f[e.who] && ![e.who, e.to].includes(eyeOf(s, this.me ?? 0)); if (!out && !far) return this.show_(e, s); this.fx.mute = far; // fremde Kämpfe im Rumble: kein Wackeln, keine Comic-Wörter
    const { zoom, flicker, shake, roll } = this, { x, y, z } = this.kick, f = s.f[e.who], el = ELEMENTS[f.el]; this.show_(e, s); if (far) { this.kick.set(x, y, z); this.roll = roll; this.fx.mute = false; } this.zoom = zoom; this.flicker = flicker; this.shake = Math.max(shake, this.shake * .3);
    if (e.type === 'cine') { this.fx.ring(f.x, f.z, el.light, .4, 11, .6); this.fx.ring(f.x, f.z, el.color, .2, 7, .8); this.fx.glow(f.x, 1.1, f.z, 5, el.light, .4); }
  }
  show_(e, s) {
    if (s.q?.boss && bossEvent(this, e, s)) return;
    if (e.type === 'burn') { const f = s.f[e.who]; for (let k = 0; k < 4 * this.fx.k; k++) this.fx.spawn('fire', { x: f.x + (Math.random() - .5) * .5, y: Math.max(0, f.y) + Math.random() * .9, z: f.z + (Math.random() - .5) * .5, vy: 1.5, size: .34, grow: -.4, life: .4, aspect: .7, depth: true, order: 3 }); return; }
    if (['zone', 'rwin', 'rdone'].includes(e.type)) { if (e.type === 'zone') this.shake = Math.max(this.shake, .1); else if (e.who >= 0) { const f = s.f[e.who], el = ELEMENTS[f.el]; this.fx.ring(f.x, f.z, el.light, .4, 10, .7); this.fx.glow(f.x, 1.1, f.z, 5, el.light, .4); } return; }
    if (e.type === 'out') { const f = s.f[e.who]; this.fx.ring(f.x, f.z, '#ffffff', .3, 7, .5); if (e.by >= 0) { const q = s.f[e.by]; this.fx.ring(q.x, q.z, '#ffd21f', .25, 6, .5); this.fx.glow(q.x, 1, q.z, 2.6, '#ffd21f', .3); } return; }
    if (['hit', 'block', 'break'].includes(e.type)) e = this.impact(e, s); if (e.type === 'hit' && e.ko && !sceneOf(s, eyeOf(s, this.me ?? 0)) && !s.free && !s.q && !s.r && s.f.every((q, i) => (i ^ (e.to ?? 1 - e.who)) & 1 || q.hp <= 0)) this.koT = 1.5; // erst wenn das ganze Team liegt
    const f = s.f[e.who], to = e.to ?? 1 - e.who, el = f && ELEMENTS[f.el]; // Item-Ereignisse gehören zu keinem Kämpfer
    if (e.type === 'slam') this.smash(e.x, e.z, [0, 1.6, 2.4, 4][e.level]); else if (e.type === 'fence') this.smash(e.x, e.z, 1.25); else if (e.type === 'fizzle') this.smash(e.x, e.z, .9); else if (e.type === 'land' && e.hard) this.smash(f.x, f.z, .9);
    if (e.type === 'parry') { this.fx.klirr(e); this.fx.spawn('block', { x: e.x, y: e.y, z: e.z, size: .55, grow: 2, life: .16 }); this.fx.ring(f.x, f.z, '#ffffff', .4, 9, .4); this.fx.glow(e.x, e.y, e.z, 1.3, '#fff3c0', .16); this.fx.spawn('perfekt', { x: e.x, y: Math.min(e.y + .5, 1.9), z: e.z, size: .62, aspect: 2, grow: .3, life: .8, vy: .4, order: 7, pop: true }); this.zoom = 1; return; }
    if (e.type === 'free') { this.fx.ring(f.x, f.z, '#ffffff', .4, 10, .4); this.fx.ring(f.x, f.z, el.light, .3, 6, .5); this.fx.glow(f.x, 1.1, f.z, 2.6, '#dff1ff', .22); this.fx.dust(f.x, f.z, 8); this.shake = Math.max(this.shake, .06); return; }
    if (e.type === 'quakehit') { const mine = [e.who, f.tg].includes(eyeOf(s, this.me ?? 0)); quakeFx(this.fx, f.el, el, e.x, e.z, MOVES.quake.round); this.dent(e.x, e.z, 0, f.el); if (mine) this.shake = Math.max(this.shake, .11); return; }
    if (e.type === 'rush' || e.type === 'quake') { this.fx.ring(f.x, f.z, el.light, .25, 5, .3); this.fx.dust(f.x, f.z, 5); return; }
    if (e.type === 'nudge') { this.fx.ring(e.x, e.z, '#ffffff', .3, 5, .3); this.fx.dust(e.x, e.z, 5); return; }
    if (e.type === 'gun') { this.fx.ring(f.x, f.z, '#ffffff', .3, 6, .4); return; } if (e.type === 'gundraw') return;
    if (e.type === 'guncue') { const p = this.muzzle(e.who); this.fx.glow(p.x, p.y, p.z, 1.5, '#ffffff', .3); this.fx.spawn('block', { x: p.x, y: p.y, z: p.z, size: .45, grow: 2.4, life: .3, order: 8 }); return; }
    if (e.type === 'gunmiss') { // die Kugel fliegt in Zeitlupe über ihn weg
      const p = this.muzzle(e.who); this.fx.glow(p.x, p.y, p.z, 2.6, '#ffe9a0', .12); this.fx.spawn('hit', { x: p.x, y: p.y, z: p.z, size: .7, grow: 3, life: .1 });
      this.fx.spawn('daneben', { x: e.x - f.fx * .3, y: 1.72, z: e.z - f.fz * .3, size: .8, aspect: 2, grow: .3, life: 1.2, vy: .05, order: 8, pop: true }); this.shake = Math.max(this.shake, .08); return;
    }
    if (e.type === 'gunshot') { const p = this.muzzle(e.who); this.fx.glow(p.x, p.y, p.z, 2.6, '#ffe9a0', .12); this.fx.spawn('hit', { x: p.x, y: p.y, z: p.z, size: .7, grow: 3, life: .1 }); this.fx.spawn('peng', { x: p.x + f.fx * .25, y: p.y + .22, z: p.z + f.fz * .25, size: .8, aspect: 2, grow: .3, life: .95, vy: .2, order: 8, pop: true }); for (let i = 0; i < 7; i++) this.fx.fog(p.x + f.fx * i * .05, p.y, p.z + f.fz * i * .05, .3, '#d8d4dc', { vx: f.fx * (.4 + i * .1), vz: f.fz * (.4 + i * .1), vy: .4, life: .7, alpha: .4 }); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; this.fx.spawn('dizzy', { x: e.x, y: e.y + .3, z: e.z, vx: Math.cos(a) * 1.8, vz: Math.sin(a) * 1.8, vy: 2.2, g: 5, size: .2, life: .8, order: 6 }); } this.views[to].hitFlash(9); this.shake = Math.max(this.shake, .14); return; }
    if (e.type === 'fin') { // der letzte Schlag sitzt
      const p = { x: e.x, y: e.y, z: e.z }; this.views[to].hitFlash(16); this.fx.glow(p.x, p.y, p.z, 5.5, el.light, .3); this.fx.glow(p.x, p.y, p.z, 2.6, '#ffffff', .22); this.fx.ring(p.x, p.z, '#ffffff', .4, 13, .5); this.fx.ring(p.x, p.z, el.light, .25, 9, .7); strikeFx(this.fx, f.el, el, p.x, p.y, p.z, e.fx, e.fz, 16); shotBurst(this.fx, f.el, el, p.x, p.y, p.z, 2); this.fx.dust(f.x, f.z, 9); this.shake = Math.max(this.shake, .26); this.kick.set(e.fx * .22, 0, e.fz * .22); this.zoom = 1; this.arena.env.boom = 1; this.blow[to] = 16; return;
    }
    if (e.type === 'verdient') { this.fx.ring(f.x, f.z, '#ffd21f', .3, 7, .5); this.fx.glow(f.x, 1.2, f.z, 2.6, '#ffe9a0', .3); return; }
    if (e.type === 'reif') { this.fx.ring(f.x, f.z, '#ff5a3a', .3, 8, .5); return; }
    if (e.type === 'wechsel') { this.fx.ring(f.x, f.z, el.light, .2, 4, .25); const p = this.views[e.who].limbPosition('handR', this.v); this.fx.glow(p.x, p.y, p.z, 1.1, el.light, .14); return; }
    if (e.type === 'gebunden') { this.fx.ring(f.x, f.z, '#ffd21f', .3, 10, .8); this.fx.glow(f.x, 1.1, f.z, 4, '#ffd98a', .5); return; }
    if (e.type === 'fund' || e.type === 'siegel') { this.fx.ring(e.x, e.z, '#ffd98a', .25, 6, .5); this.fx.glow(e.x, .8, e.z, 2.6, '#ffe9a0', .35); return; }
    if (e.type === 'surge') { this.fx.ring(f.x, f.z, el.light, .25, 5, .3); this.fx.glow(f.x, 1.2, f.z, 2.4, el.color, .2); return; }
    if (e.type === 'wave') { waveFx(this.fx, f.el, el, e.x, e.y, e.z, e.fx, e.fz); if ([e.who, f.tg].includes(eyeOf(s, this.me ?? 0))) this.shake = Math.max(this.shake, .07); return; }
    if (e.type === 'funke') { for (let k = 0; k < 7 + e.n; k++) { const a = Math.random() * 6.3, r = Math.random() * .5; this.fx.glow(e.x + Math.cos(a) * r, .3 + Math.random() * 1.4, e.z + Math.sin(a) * r, .5 + Math.random() * .5, '#ffe9a0', .7 + Math.random() * .5, 4); } this.fx.ring(e.x, e.z, '#ffd98a', .2, 5, .5); return; }
    if (e.type === 'wlevel') { this.fx.ring(f.x, f.z, '#ffd21f', .3, 9, .7); this.fx.ring(f.x, f.z, '#fff3c0', .2, 5, .9); this.fx.glow(f.x, 1.1, f.z, 5, '#ffd98a', .5); if (e.who === this.me) this.zoom = 1; return; }
    if (e.type === 'herz') { this.fx.ring(f.x, f.z, '#ff8aa0', .2, 5, .5); this.fx.glow(f.x, 1, f.z, 2.4, '#ff8aa0', .3); return; }
    if (e.type === 'torzu') { const c = TORE[e.n].farbe; for (const k of [.3, .6, .9]) this.fx.ring(s.f[0].x, s.f[0].z, c, k, 12, .6 + k); this.fx.glow(s.f[0].x, 1.4, s.f[0].z, 8, c, .7); this.shake = .14; return; }
    if (e.type === 'wach') { this.fx.ring(f.x, f.z, '#c07aff', .3, 6, .5); this.fx.glow(f.x, 1.6, f.z, 1.6, '#ff3b5a', .35); return; }
    if (e.type === 'einsteigen') { if (e.who === this.me) this.arena.fahrt?.(BAHN[e.n]); return; }
    if (e.type === 'bahn') { const v = this.views[e.who]; if (v) v.first = true; if (e.who === this.me) { this.cx = f.x; this.cz = f.z; this.yaw = this.freiYaw(f, 0); this.arena.fahrt?.(null); } return; }
    if (e.type === 'roller') { this.fx.dust(f.x, f.z, 3); return; }
    if (['stufe', 'torauf'].includes(e.type)) return;
    if (e.type === 'helped') { if (s.f[e.by]) { const h = s.f[e.by]; this.fx.glow(h.x, 1, h.z, 2.4, '#ffd21f', .35); this.fx.ring(h.x, h.z, '#ffd21f', .3, 5, .5); } this.fx.ring(f.x, f.z, '#7dffb0', .3, 8, .5); this.fx.glow(f.x, 1, f.z, 3, '#7dffb0', .35); return; } if (e.type === 'arrive') { this.fx.dust(f.x, f.z, e.boss ? 9 : 5); if (e.boss) { this.fx.ring(f.x, f.z, el.light, .4, 10, .6); this.fx.glow(f.x, 1.1, f.z, 5, el.light, .4); this.shake = .12; } return; }
    if (e.type === 'abhau') { this.fx.dust(e.x, e.z, 8); return; } if (e.type === 'paket') { this.fx.ring(e.x, e.z, '#7dffb0', .25, 5, .5); this.fx.glow(e.x, .8, e.z, 2.6, '#ffd98a', .35); return; } if (e.type === 'dieb') { this.fx.dust(f.x, f.z, 5); return; } if (e.type === 'erwischt') { this.fx.ring(f.x, f.z, '#7dffb0', .3, 8, .5); this.fx.dust(f.x, f.z, 7); return; } if (['street', 'cleared', 'entkommen', 'spaet'].includes(e.type)) return;
    if (e.type === 'tech') { this.fx.block({ ...e, y: 1.2 }); return; }
    if (e.type === 'rage') { this.fx.glow(f.x, 1, f.z, 4, '#ff3b2f', .4); this.fx.ring(f.x, f.z, '#ff3b2f', .3, 9, .5); this.fx.ring(f.x, f.z, '#ffb21f', .2, 5, .7); this.shake = Math.max(this.shake, .1); this.zoom = 1; return; }
    if (e.type === 'duel') { this.shake = .16; this.fx.glow(f.x, 1.2, f.z, 5, '#ffffff', .3); return; }
    if (e.type === 'round') return;
    if (e.kind && e.kind !== 'arrow' && ['hit', 'block', 'break'].includes(e.type)) shotBurst(this.fx, f.el, el, e.x, e.y, e.z, e.kind === 'blast' ? 1.7 : 1);
    if (e.type === 'hit') { const wucht = e.power >= 9 && !e.kind; this.blow[to] = (wucht ? e.power * 1.35 : e.power) + (e.ko ? 4 : 0); if (f.power > 0 && !e.kind && !e.surge && e.move !== 'special') strikeFx(this.fx, f.el, el, e.x, e.y, e.z, f.fx, f.fz, e.power); const T = s.f[to]; if (T.bag || T.shell || s.gym) { // Sack oder Mitspieler: Staub statt Funken und Blut
        if (T.bag) this.views[to].push(f.fx, f.fz, e.power); this.fx.dust(e.x, e.z, e.power >= 9 ? 4 : 1); this.fx.glow(e.x, e.y, e.z, e.power >= 9 ? 2 : 1.2, '#ffd9a0', .1); if (e.combo >= 6) this.fx.ring(T.x, T.z, el.light, .2, 5, .3); this.shake = Math.max(this.shake, e.power * .004); if (e.move === 'special') this.zoom = 1; return; } this.fx.hit(e, f, el, this.views[e.who].look.spark); this.views[to].hitFlash(wucht ? e.power + 7 : e.power); if (wucht) { // starker Treffer: Man sieht ihn am Gegner, seit es keine Schadenszahlen mehr gibt
        this.fx.ring(T.x, T.z, el.light, .3, 7, .32); this.fx.dust(T.x, T.z, 6); this.fx.glow(e.x, e.y, e.z, 1.5 + e.power * .07, '#fff3d0', .12); for (let k = 0; k < 3; k++) this.fx.fog(T.x - f.fx * k * .1, .25 + k * .4, T.z - f.fz * k * .1, .32, '#d8cfc4', { vx: f.fx * 1.6, vz: f.fz * 1.6, vy: .2, life: .5, alpha: .35 }); }
      if (e.power >= 9) this.shake = Math.max(this.shake, e.power * .006); if (e.surge && !e.ko) this.dent(e.x, e.z, 0, f.el); if (e.move === 'special' || e.ko || e.surge) this.zoom = 1; }
    else if (e.type === 'slam') {
      this.fx.glow(e.x, .6, e.z, 5, el.light, .4); this.fx.ring(e.x, e.z, el.light, .5, 9, .5); this.fx.ring(e.x, e.z, el.color, .2, 6, .6);
      this.shake = [0, .16, .3, .3][e.level]; this.dent(e.x, e.z, e.level === 3 && e.id2 ? 4 : e.level, e.id, e.id2); this.arena.env.boom = 1; if (e.level > 1) this.flicker = e.level === 3 ? 1.4 : .5; sceneFx(e.id, e.level, e.art).slam(this.context({ id: e.id, art: e.art, t: 0, fx: f.fx, fz: f.fz, ox: f.x, oz: f.z }, e.who, f, s.f[to], 0, -1), e.x, e.z);
      const M = e.id2 && s.f[e.mate], l2 = M && ELEMENTS[e.id2]; if (M) { sceneFx(e.id2, e.level).slam(this.context({ id: e.id2, t: 0, fx: f.fx, fz: f.fz, ox: f.x, oz: f.z }, e.mate, M, s.f[to], 0, -1, this.fx2), e.x, e.z); this.fx.ring(e.x, e.z, l2.light, .9, 12, .7); this.fx.glow(e.x, .9, e.z, 6, l2.color, .5); }
      this.fx.spawn('word_' + e.id, { x: e.x, y: 1.75, z: e.z, size: [0, .72, 1, 1.45][e.level], aspect: 2, grow: .3, life: 1, vy: .25, order: 8, pop: true });
    }
    else if (e.type === 'arm') { this.fx.glow(e.x, .6, e.z, 2.4, '#ff9a4c', .4); }
    else if (e.type === 'armed') { this.fx.ring(e.x, e.z, '#ff9a4c', .2, 6, .4); this.fx.glow(e.x, 1, e.z, 2, '#ffb070', .25); }
    else if (e.type === 'wbreak') { this.teile.waffe(e.kind, e.x, e.y, e.z, f.fx, f.fz); for (let k = 0; k < 9; k++) { const a = Math.random() * 6.3; this.fx.spawn('puff', { x: e.x, y: e.y, z: e.z, vx: Math.cos(a) * 3, vz: Math.sin(a) * 3, vy: 1 + Math.random() * 3, g: 10, size: .06 + Math.random() * .06, life: .6, color: k % 2 ? '#aab0bd' : '#5a4030', depth: true, order: 4 }); } this.fx.glow(e.x, e.y, e.z, 1.6, '#ffffff', .15); }
    else if (e.type === 'disarm') this.fx.glow(e.x, 1, e.z, 1.8, '#ff9a4c', .25);
    else if (e.type === 'block') { this.fx.block(e); if (e.ab) { this.fx.ring(e.x, e.z, ELEMENTS[e.el]?.light || '#ffffff', .3, 6, .3); this.fx.glow(e.x, e.y, e.z, 1.5, ELEMENTS[e.el]?.light || '#ffffff', .18); } }
    else if (e.type === 'fusion') { shotBurst(this.fx, e.el, ELEMENTS[e.el], e.x, e.y, e.z, 1.4); shotBurst(this.fx, e.el2, ELEMENTS[e.el2], e.x, e.y, e.z, 1.4); this.fx.ring(e.x, e.z, ELEMENTS[e.el2].light, .4, 8, .4); }
    else if (e.type === 'fire') shotBurst(this.fx, f.el, el, e.x, e.y, e.z, e.kind === 'blast' ? 1 : .55);
    else if (e.type === 'fizzle') { if (e.kind !== 'arrow') shotBurst(this.fx, e.el, el, e.x, e.y, e.z, .8); else this.fx.dust(e.x, e.z, 2); }
    else if (e.type === 'clash') { shotBurst(this.fx, e.el, el, e.x, e.y, e.z, 1.5); this.shake = Math.max(this.shake, .06); }
    else if (e.type === 'fly') { this.fx.ring(f.x, f.z, el.light, .3, 6, .45); this.fx.dust(f.x, f.z, 6); }
    else if (e.type === 'item') { this.fx.ring(e.x, e.z, '#ffd76a', .3, 4, .7); this.fx.glow(e.x, .8, e.z, 2.5, '#ffd76a', .4); }
    else if (e.type === 'power') {
      this.fx.glow(f.x, 1, f.z, 4, el.light, .4); this.fx.ring(f.x, f.z, el.light, .3, 8, .5); this.fx.ring(f.x, f.z, el.color, .2, 5, .7); this.shake = Math.max(this.shake, .07); this.zoom = 1;
      for (let k = 0; k < 14; k++) this.power(e.who, f, 1.6);
    }
    else if (e.type === 'lenk') { this.fx.ring(f.x, f.z, el.light, .3, 4, .35); this.fx.glow(f.x + f.fx * .4, 1.2, f.z + f.fz * .4, 1.3, el.color, .2); }
    else if (e.type === 'klau') { const o = s.f[e.to]; for (let k = 0; k < 6; k++) this.fx.spawn('puff', { x: o.x, y: 1 + Math.random() * .5, z: o.z, vx: (f.x - o.x) * 3, vz: (f.z - o.z) * 3, vy: .3, size: .1, grow: -.1, life: .33, color: el.color, order: 5 }); }
    else if (e.type === 'break') { this.fx.guardBreak(e); this.views[to].hitFlash(8); this.shake = Math.max(this.shake, .09); this.zoom = 1; }
    else if (e.type === 'jump2') { for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; this.fx.spawn('puff', { x: f.x + Math.cos(a) * .15, y: f.y + .05, z: f.z + Math.sin(a) * .15, vx: Math.cos(a) * 2.2, vz: Math.sin(a) * 2.2, vy: -.6, size: .16, grow: .3, life: .28, color: el.light, depth: true, order: 4 }); } }
    else if (e.type === 'fence') { this.arena.rattle(e.x, e.z, this.blow[e.who] || 8); this.shake = Math.max(this.shake, .05); }
    else if (e.type === 'land') { this.fx.dust(f.x, f.z, e.hard ? 9 : 4); if (e.hard) { if (this.blow[e.who] >= 11) { this.dent(f.x, f.z, 0); this.shake = Math.max(this.shake, .08); } else this.fx.scar(f.x, f.z, 0); this.shake = Math.max(this.shake, .05); } }
    else if (e.type === 'tell') { if (e.warn === 'dodge') this.fx.ring(f.x, f.z, '#ff2a1a', .35, 4.5, .3); }
    else if (e.type === 'konter') { this.fx.ring(f.x, f.z, '#ffffff', .4, 12, .5); this.fx.ring(f.x, f.z, el.light, .2, 6, .7); this.zoom = 1; }
    else if (e.type === 'slip') { this.fx.ring(f.x, f.z, el.light, .3, 9, .3); this.fx.dust(f.x, f.z, 6); if (e.who === eyeOf(s, this.me ?? 0)) this.kick.set(this.fx.rx * .12, 0, this.fx.rz * .12); }
    else if (e.type === 'evade') { for (let k = 0; k < 6; k++) this.fx.fog(f.x + (Math.random() - .5) * .5, .3 + k * .22, f.z + (Math.random() - .5) * .5, .34, '#dff4ff', { life: .3, alpha: .4 }); this.fx.ring(f.x, f.z, e.perfect ? '#ffd21f' : '#8fe6ff', .3, e.perfect ? 9 : 5, .35); if (e.perfect) { this.fx.glow(f.x, 1, f.z, 3, '#ffe9a0', .25); this.zoom = 1; } }
    else if (e.type === 'jump' || e.type === 'dash' || e.type === 'flip') this.fx.dust(f.x, f.z, 3);
  }
  aura(i, f, amount = 1) { const p = this.views[i].limbPosition('handR', this.v), el = ELEMENTS[f.el], tex = { fire: 'fire', water: 'water', bolt: 'bolt', dark: 'puff', earth: 'puff' }[f.el]; this.fx.spawn(tex, { x: p.x, y: p.y + .04, z: p.z, vy: .8, size: (tex === 'puff' ? .11 : .2) * amount, grow: -.3, life: .3, aspect: tex === 'fire' || tex === 'water' ? .7 : 1, rot: tex === 'bolt' ? Math.random() * 6 : 0, color: tex === 'puff' ? el.color : undefined, order: 5 }); }

  // Warnzeichen an der Hand oder am Fuß, solange er ausholt: rot = ausweichen, weiß = blocken
  warn(i, f) {
    const m = MOVES[f.move], w = warnOf(m); if (!w || f.tell === undefined) return; const u = (f.sf + f.tell) / (m.start + f.tell), red = w === 'dodge', V = this.views[i];
    if (!red && u < .25) return; for (const n of m.grab ? ['handL', 'handR'] : [m.limb === 'footR' ? 'ar' : m.limb]) { const p = V.limbPosition(n, this.v); this.fx.glow(p.x, p.y, p.z, red ? .75 + u * .55 : .5 * Math.sin(Math.PI * Math.min(1, u)) + .15, red ? '#ff1e10' : '#e8f4ff', .05, 5); if (red) this.fx.glow(p.x, p.y, p.z, .3 + u * .2, '#ff6a50', .05, 5); }
  }
  // Glanzpunkt: läuft kurz vor dem Treffer an der Klinge entlang bis zur Spitze. Ist er vorn, ist der Moment für den perfekten Block
  glanz(i, f) {
    const m = MOVES[f.move], u = (f.sf - m.start + 16) / 11, B = u >= 0 && u <= 1.25 && !m.riese && warnOf(m) !== 'dodge' && this.blade(i, f.weapon); if (!B) return; const k = Math.min(1, u), p = this.v.copy(B[0]).lerp(B[1], k); this.fx.glow(p.x, p.y, p.z, .22 + .3 * k, '#f4fbff', .05, 6); if (u > .8 && !this.calm) this.fx.spawn('ray', { x: p.x, y: p.y, z: p.z, size: .05, grow: .1, aspect: 9, life: .07, rot: .5, color: '#ffffff', add: true });
  }
  // Aura-Teilchen rund um den Körper, passend zum Element
  power(i, f, k = 1) {
    const p = this.views[i].root.position, y = Math.max(0, f.y), a = Math.random() * 6.3, r = .3 + Math.random() * .18, el = ELEMENTS[f.el], tex = { fire: 'fire', water: 'water', bolt: 'bolt', dark: 'puff', earth: 'puff' }[f.el];
    this.fx.spawn(tex, { x: p.x + Math.cos(a) * r, y: y + .1 + Math.random() * 1.3, z: p.z + Math.sin(a) * r, vx: Math.cos(a) * k * .7, vz: Math.sin(a) * k * .7, vy: 1.3 * k, size: .24 * k, grow: -.3, life: .34, aspect: tex === 'fire' || tex === 'water' ? .7 : 1, rot: tex === 'bolt' ? Math.random() * 6 : 0, color: tex === 'puff' ? el.color : undefined, depth: true, order: 3 });
  }
  // Strahlenduell: zwei Strahlen treffen sich, der Treffpunkt wandert mit dem Vorsprung
  beams(s, q) {
    const E = this.fx.en, W = q.who || [0, 1], H = W.map(i => this.views[i].limbPosition('handR', this.v).clone()), u = .5 + Math.max(-.42, Math.min(.42, (q.n[0] - q.n[1]) / 14 * .42)), g = Math.min(1, q.t / 24), m = H[0].clone().lerp(H[1], u); m.y += .02;
    for (const i of [0, 1]) { const id = s.f[W[i]].el, el = ELEMENTS[id], e = H[i].clone().lerp(m, g), w = 1 + Math.sin(this.time * 31 + i * 2) * .07; E.beam('duell' + W[i], id, H[i], e, .13 * w, .3 * w); E.ball('duellhand' + W[i], id, H[i].x, H[i].y, H[i].z, .2 * w); if (id === 'bolt') E.bolt(H[i], e, .06, .06, { color: '#ffc21f' }); for (const k of [.3, .7]) this.fx.glow(H[i].x + (e.x - H[i].x) * k, e.y, H[i].z + (e.z - H[i].z) * k, 1.4, el.color, .05, 2); }
    if (g >= 1) { E.ball('duellmitte' + W[0], s.f[W[q.n[0] >= q.n[1] ? 0 : 1]].el, m.x, m.y, m.z, .42 + Math.random() * .1, { order: 4 }); this.fx.glow(m.x, m.y, m.z, 1.9, '#ffffff', .05, 5); if (q.t % 5 === 0) for (const k of [0, 1]) shotBurst(this.fx, s.f[W[k]].el, ELEMENTS[s.f[W[k]].el], m.x, m.y, m.z, .7); this.shake = Math.max(this.shake, q === duelOf(s, eyeOf(s, this.me ?? 0)) ? .035 : .008); }
  }
  // ---- Pistolen-Szene (s.gag): Waffe in die linke Hand, Rauch danach, drei Einstellungen wie im Film ----
  muzzle(w) { return this.gun.parent === this.scene ? this.views[w].limbPosition('handL', new THREE.Vector3()) : new THREE.Vector3(.066, -.35, 0).applyMatrix4(this.gun.matrixWorld); }
  gag(q, t, puff) {
    const on = !!q && !this.menu && t > GAG.draw + 11, H = on ? this.views[q.who].nodes.handL : this.scene; if (this.gun.parent !== H) H.add(this.gun); this.gun.visible = on;
    const u = t - GAG.shot, w = on && q.miss && u > 0 && u < 80; this.slug.visible = w; // Kugel in Zeitlupe, wenn er sich wegduckt
    if (w) { const a = this.views[q.who].root.position, d = .7 + u * .05, B = this.slug; B.position.set(a.x + q.fx * d, 1.36, a.z + q.fz * d); B.rotation.y = -Math.atan2(q.fz, q.fx); if (puff) this.fx.fog(B.position.x, 1.36, B.position.z, .07, '#ffffff', { vy: .05, life: .45, alpha: .5 }); }
    if (on && puff && !q.miss && t > GAG.shot + 8 && Math.random() < .4) { const p = this.muzzle(q.who); this.fx.fog(p.x, p.y, p.z, .12, '#e8e6ee', { vy: .5, life: .8, alpha: .35 }); }
  }
  gagCam(s, pos, q, t, P, T, dt) {
    this.gagK = q ? Math.min(1, this.gagK + dt * 4) : Math.max(0, this.gagK - dt * 3); if (this.gagK <= 0) return; const G = this.gagAt ||= { p: new THREE.Vector3(), t: new THREE.Vector3() };
    if (q) {
      const a = pos[q.who], d = pos[q.to], sx = Math.sin(this.yaw), sz = Math.cos(this.yaw), mx = (a.x + d.x) / 2, mz = (a.z + d.z) / 2, at = (x, z, f, s_, y, o) => o.set(x + q.fx * f + sx * s_, y, z + q.fz * f + sz * s_);
      if (t < GAG.draw - 4) { at(mx, mz, -.5 + t * .008, 4.3, 1.35, G.p); at(mx, mz, 0, 0, 1.02, G.t); } // Ausweichen von der Seite
      else if (t < GAG.say2 - 12) { const u = Math.min(1, (t - GAG.draw) / (GAG.say2 - GAG.draw)); at(a.x, a.z, 1.5 - u * .3, 2.7 - u * .4, 1.5, G.p); at(a.x, a.z, .05, 0, 1.42, G.t); } // nah am Schützen
      else if (t < GAG.shot - 12) { at(a.x, a.z, -1.5, 1.3, 1.75, G.p); at(d.x, d.z, -.7, 0, 1.3, G.t); } // über seine Schulter
      else { at(mx, mz, -.2, 5.2, 1.4, G.p); at(mx, mz, 0, 0, 1, G.t); } // Schuss und Flug
      const X = G.t.x - G.p.x, Z = G.t.z - G.p.z, l = Math.hypot(X, Z) || 1; pos.forEach((p, i) => { if (i === q.who || i === q.to) return; const x = p.x - G.p.x, z = p.z - G.p.z, u = (x * X + z * Z) / l; if (u > -.6 && u < l + .3 && Math.abs(x * Z - z * X) / l < 1.3) this.views[i].show(false); }); // wer im Bild steht, wird kurz ausgeblendet
    }
    const e = this.gagK * this.gagK * (3 - 2 * this.gagK); P.lerp(G.p, e); T.lerp(G.t, e);
  }
  // Beide Enden der Waffe in der Welt, ohne Waffe null
  blade(i, weapon) { const e = { schwert: [.2, 1.1], hammer: [.5, .9], stab: [-.95, .95], bogen: [-.7, .7] }[weapon]; return e && e.map(x => new THREE.Vector3(x, 0, 0).applyMatrix4(this.views[i].nodes.wp.matrixWorld)); }
  // Alles, was die Element-Szenen zum Zeichnen brauchen. Auch ohne laufende Szene nutzbar (Wiederholung, Online).
  // Zweiter Satz Effekte für den Partner beim Teamangriff: gleiche Technik, eigene Namen, damit sich beide nicht überschreiben
  get fx2() { if (!this.second) { const en = Object.create(this.fx.en); en.get = function (key, ...r) { return this.__proto__.get.call(this, 'partner_' + key, ...r); }; this.second = Object.create(this.fx); this.second.en = en; } const f = this.second; f.rx = this.fx.rx; f.rz = this.fx.rz; return f; }
  context(q, w, a, d, t, last, fx = this.fx, soft = 1) { return { id: q.id, art: q.art, fin: q.fin, blade: (q.art || q.fin) && t > 0 ? this.blade(w, q.art || q.fin) || ['handL', 'handR'].map(n => this.views[w].limbPosition(n, new THREE.Vector3())) : null, el: ELEMENTS[q.id], fx, t, a, d, time: this.time, yaw: this.yaw, rx: this.fx.rx, rz: this.fx.rz, dx: q.fx, dz: q.fz, ox: q.ox, oz: q.oz, hand: n => this.views[w].limbPosition(n, this.v), once: at => last < at && t >= at, shake: v => { this.shake = Math.max(this.shake, v * soft); } }; }
  showItem(s, dt) {
    const it = s.item; this.item.visible = !!it && !this.menu; this.mark.on = false; if (!this.item.visible) return;
    const t = this.time, end = it.t > 500 && Math.floor(it.t / 9) % 2; this.item.position.set(it.x, 0, it.z); this.can.visible = !end; const drop = Math.max(0, 1 - it.t / 24);
    this.can.position.y = .72 + Math.sin(t * 3) * .08 + drop * drop * 4; this.can.rotation.set(.25, t * 2.6, 0); this.beam.material.opacity = (.17 + Math.sin(t * 5) * .05) * (end ? .5 : 1);
    if ((this.itemFx -= dt) < 0) { this.itemFx = .09; const a = Math.random() * 6.3; this.fx.spawn('dizzy', { x: it.x + Math.cos(a) * .32, y: .2 + Math.random() * .8, z: it.z + Math.sin(a) * .32, vy: .9, size: .11, grow: -.1, life: .5, depth: true, order: 3 }); this.fx.glow(it.x, this.can.position.y, it.z, .95, '#8a6414', .2, 2); }
    this.pointer(it);
  }
  // Waffe auf dem Boden: steckt schräg im Boden, dreht sich nicht, leuchtet am Rand
  showArm(s, dt) {
    const A = this.menu ? null : s.arm, K = this.ground ||= {}; if (s.arms === 1 && !K.load) { K.load = true; K.m = {}; for (const k of DROPS) loadWeapon(k).then(g => { const m = new THREE.Mesh(g, toon({ roughness: .4, metalness: .35 })); m.castShadow = true; m.visible = false; this.scene.add(m); K.m[k] = m; }).catch(() => {}); K.glow = new THREE.Mesh(new THREE.CylinderGeometry(.16, .3, 1.7, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#ff8a3c', transparent: true, opacity: .1, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); K.glow.position.y = .85; this.scene.add(K.glow); }
    if (!K.m) return; const end = A && A.t > 940 && Math.floor(A.t / 9) % 2; for (const k in K.m) K.m[k].visible = !!A && A.kind === k && !end; K.glow.visible = !!A; if (!A) return;
    const u = Math.min(1, A.t / 22), y = (1 - u) * (1 - u) * 5, m = K.m[A.kind]; K.glow.position.set(A.x, .85, A.z); K.glow.material.opacity = .07 + Math.sin(this.time * 5) * .04; if (m) { const L = { schwert: [.98, -1], hammer: [.86, -1], stab: [.8, 1] }[A.kind]; m.rotation.set(0, A.x * 3, Math.PI / 2 * L[1] + .22 + (1 - u) * 9); m.position.set(A.x, L[0] + y - GROUND.at(A.x, A.z), A.z); }
    if (!s.item) this.pointer(A, true);
  }
  pointer(it, arm) {
    // Zeiger am Bildrand, wenn das Item gerade nicht zu sehen ist
    const v = this.v.set(it.x, .8, it.z).project(this.cam), back = v.z > 1, x = back ? -v.x : v.x, y = back ? -Math.abs(v.y) - 1 : v.y;
    if (back || Math.abs(x) > .95 || Math.abs(y) > .9) this.mark = { on: true, arm, x: Math.max(-.9, Math.min(.9, x)), y: Math.max(.14, Math.min(.5, y)), a: Math.atan2(-y, x) };
  }

  // Alle laufenden Szenen zeichnen. Die Szenenkamera (mine) bekommt nur, wer beteiligt ist, zu zweit also immer.
  cinema(s, pos, dt, alpha, mine) {
    const all = this.menu ? [] : s.cine ? [s.cine] : s.cines, on = !!mine && !this.menu, L = this.layers ||= new Map();
    this.cine = on ? Math.min(1, this.cine + dt * 5) : Math.max(0, this.cine - dt * 2);
    this.dim.visible = this.cine > 0; this.lamp.intensity *= Math.exp(-dt * 6);
    this.auraT -= dt;
    if (this.auraT <= 0) { this.auraT = .06; s.f.forEach((f, i) => { const busy = !this.menu && !!sceneOf(s, i); if (f.power > 0 && !busy) { const k = (f.form > 0 ? 1.35 : 1) * (1 + Math.min(25, FIGHTERS[f.id]?.level || 0) * .012); this.power(i, f, k); this.power(i, f, k); if (f.form > 0) this.power(i, f, k); } const lv = levelOf(f); this.fx.leise = s.f.length > 2 && i !== this.me && !this.menu ? LEISE : 1; if (lv && !busy && f.state !== 'ko') { this.aura(i, f, .7 + lv * .35); if (lv === 3) this.aura(i, f, 1.9); } }); this.fx.leise = 1; }
    let gone = false; for (const w of L.keys()) if (!all.some(q => q.who === w)) { L.delete(w); gone = true; } if (gone) this.fx.hole.visible = this.fx.orb.visible = this.fx.boulder.visible = false;
    if (!all.length) { if (this.wasOn) { this.wasOn = false; this.views.forEach(v => v.show(true)); } return; }
    this.wasOn = true; this.fxT += dt; if (s.cine && s.stop > 0) this.fxT = 0; let n = 0; while (this.fxT > 0 && n < 3) { this.fxT -= 1 / 60; n++; }
    for (const q of all) { this.fx.leise = q !== mine && s.f.length > 2 && this.me >= 0 ? LEISE : 1; this.play(s, q, pos, alpha, n, q === mine, q === (mine || all[0])); } this.fx.leise = 1;
    if (!on) return;
    const q = mine, c = this.cam2, a = pos[q.who], d = pos[q.to ?? 1 - q.who], t = q.t + (s.stop || q.stop > 0 || q.wait > 0 ? 0 : alpha);
    const right = q.fx * Math.cos(this.yaw) - q.fz * Math.sin(this.yaw) >= 0 ? 1 : -1;
    // Einstellungen: nah am Einschlag, Aufstieg von unten, Luftkampf, Totale beim Aufprall
    const shot = q.level === 1 ? (t < 34 ? [.55, 3.9, 1.05] : [-.2, 5.6, 1]) : q.level === 3 ? (t < 24 ? [.5, 3.7, 1.2] : t < 50 ? [-.35, 5.4, 1.1] : t < 106 ? [.4 - (t - 50) * .012, 7.6, 1.75] : t < 131 ? [-.42, 9.4, 2.7] : [.15, 9.4, 1.6]) : t < 24 ? [.5, 3.7, 1.2] : t < 58 ? [-.3, 5.0, .95] : t < 99 ? [.45 - (t - 58) * .014, 4.6, .95] : [.12, 6.8, 1.1], bolt = q.level === 2 && !q.art && ['bolt', 'dark', 'earth'].includes(q.id);
    const bow = q.art === 'bogen', wide = q.art && t > 14 && t < 118 ? bow ? 2.7 : .8 : 0, mix = q.art ? .5 : bolt ? .82 : .6, dy = Math.max(0, d.y), ay = Math.max(0, a.y);
    if (q.fin) { // Finisher: seitlich heran, beim Ausholen ganz nah (Zeitlupe), nach dem Treffer zurück
      const weit = Math.hypot(d.x - a.x, d.z - a.z) * .75, F = t < 46 ? [.35, 3.9, 1.05] : t < 96 ? [.62 - (t - 46) * .006, 3.5 - (t - 46) * .012 + weit * .55, .98] : [-.2, 4.7 + weit * .6, 1.05], g = { yaw: F[0] * right, d: F[1] + a.y * .9, x: (a.x + d.x) / 2, z: (a.z + d.z) / 2, y: F[2] + dy * .4 + a.y * .5 }, e = this.cine < .25 ? 1 : 1 - Math.exp(-dt * (t > 95 ? 11 : 6)); for (const n in g) c[n] += (g[n] - c[n]) * e; return;
    }
    const goal = { yaw: shot[0] * right, d: shot[1] + wide + (bolt && t > 24 && t < 99 ? .9 : 0), x: a.x * (1 - mix) + d.x * mix, z: a.z * (1 - mix) + d.z * mix, y: q.level !== 2 ? (q.level === 1 ? dy * .4 : t < 131 ? (ay + dy) / 2 : dy * .5 + ay * .12) + shot[2] : (q.art && t < 99 ? (ay + dy) / 2 : t < 38 ? dy * .72 : t < 99 ? ay * (1 - mix) + dy * mix : dy * .7 + ay * .1) + shot[2] };
    const k = this.cine < .25 ? 1 : 1 - Math.exp(-dt * (t > (q.level === 3 ? 131 : 99) ? 14 : 9)); for (const n in goal) c[n] += (goal[n] - c[n]) * k;
    // Wer daneben weiterkämpft und genau vor der Szenenkamera steht, wird so lange ausgeblendet
    const P = this.cam.position, X = d.x - P.x, Z = d.z - P.z, len = Math.hypot(X, Z) || 1; if (s.f.length > 2) pos.forEach((p, i) => { if (sceneOf(s, i)) return; const x = p.x - P.x, z = p.z - P.z, u = (x * X + z * Z) / len; if (u > -.5 && u < len - .2 && Math.abs(x * Z - z * X) / len < .9) this.views[i].show(false); });
  }
  // Eine Szene in der Arena: Figuren, Licht und Effekte. Zwei gleichzeitige Szenen bekommen getrennte Effektsätze.
  play(s, q, pos, alpha, n, own, lit) {
    const L = this.layers, w = q.who, g = q.to ?? 1 - w; let Y = L.get(w); if (!Y) L.set(w, Y = { n: [...L.values()].some(y => y.n === 0) ? 1 : 0, last: 0 });
    const hold = s.stop > 0 || q.stop > 0 || q.wait > 0, M = q.mate >= 0 ? s.f[q.mate] : null, a = pos[w], d = pos[g], t = q.t + (hold ? 0 : alpha), el = ELEMENTS[q.id], S = sceneFx(q.id, q.level, q.art, q.fin), S2 = M && sceneFx(M.el, q.level), soft = own ? 1 : .25, fx = [this.fx, this.fx2];
    if (lit) { this.lamp.color.set(M && Math.floor(this.time * 7) % 2 ? ELEMENTS[M.el].color : el.color); this.lamp.position.set(d.x + Math.sin(this.yaw) * 1.2, Math.max(0, d.y) + .8, d.z + Math.cos(this.yaw) * 1.2); this.lamp.intensity = 9 + Math.sin(this.time * 41) * 2.5; }
    this.views[w].show(!S.show || S.show(t)); this.views[g].show(!S.showD || S.showD(t)); if (M) this.views[q.mate].show(!S2.show || S2.show(t));
    const last = Y.last; Y.last = t; if (s.stop > 0 || q.stop > 0) return;
    const c = this.context(q, w, a, d, t, last, fx[Y.n], soft), c2 = M && this.context({ ...q, id: M.el }, q.mate, pos[q.mate], d, t, last, fx[1 - Y.n], soft);
    while (n-- > 0) { S.tick(c); c.once = () => false; if (c2) { S2.tick(c2); c2.once = () => false; } }
  }

  // Weicher Schatten direkt unter jedem Kämpfer: er steht damit fest am Boden, auch ohne echte Schatten auf schwachen Geräten
  ground_(s, pos) {
    this.shadeTex ||= canvasTexture(128, 128, c => { const g = c.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, 'rgba(6,4,12,.85)'); g.addColorStop(.45, 'rgba(6,4,12,.42)'); g.addColorStop(1, 'rgba(6,4,12,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
    pos.forEach((p, i) => { let m = this.shades[i]; if (!m) { m = this.shades[i] = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.shadeTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); m.position.y = .034; m.renderOrder = 1; this.scene.add(m); } const v = this.views[i], h = v?.nodes.pel; m.visible = !!v?.root.visible && p.y > -.5; if (!m.visible) return; h.getWorldPosition(this.v); const lie = ['down', 'ko'].includes(s.f[i].state), k = Math.max(0, 1 - Math.max(0, p.y) / 3); m.position.x = this.v.x; m.position.z = this.v.z; m.position.y = .034 - GROUND.at(this.v.x, this.v.z) * .92; const G_ = s.f[i].big || 1; m.scale.set((lie ? 2 : 1.35) * (.6 + .4 * k) * G_, 1, (lie ? 1.3 : 1) * (.6 + .4 * k) * G_); m.rotation.y = v.yaw || 0; m.material.opacity = .75 * k * (this.shaded ? .7 : 1); });
    for (let i = pos.length; i < this.shades.length; i++) this.shades[i].visible = false;
  }
  // Ein Mitspieler schlägt nach (x, z): der Sack dort schwingt mit
  swing(s, x, z, fx, fz, power) { s.f.forEach((f, i) => { if (f.bag && f.state !== 'cineD' && Math.hypot(f.x - x, f.z - z) < .6) this.views[i]?.push?.(fx, fz, power); }); }
  // Mitspieler im Gym: L = [{ id, look, el, f }], f = zuletzt gemeldeter Zustand. Bewegung wird dazwischen weich ergänzt.
  guests(L, dt) {
    const G = this.mates ||= new Map(); for (const [id, g] of G) if (!L.some(q => q.id === id && q.key === g.key)) { g.v.dispose(); G.delete(id); }
    for (const q of L) { let g = G.get(q.id); if (!g) { G.set(q.id, g = { key: q.key, v: figur(this.scene, q.look, ELEMENTS[q.el], 'faust'), x: q.f.x, y: q.f.y, z: q.f.z }); g.v.ready.catch(() => {}); } const k = 1 - Math.exp(-dt * 14), far = Math.hypot(q.f.x - g.x, q.f.z - g.z) > 2.5; for (const n of ['x', 'y', 'z']) g[n] = far ? q.f[n] : g[n] + (q.f[n] - g[n]) * k; g.v.update(q.f, { x: g.x, y: g.y - GROUND.at(g.x, g.z), z: g.z }, 0, this.time + q.id * 1.7, dt, 0, this.yaw, q.el, q.f.state === 'cineA' ? Math.max(1, Math.min(3, q.f.stun)) : 2); if (q.f.state === 'cineA') this.shine(g, q.el); }
  }
  // Spezialangriff eines Mitspielers: bei ihm läuft die ganze Szene, die anderen sehen ihn leuchten
  shine(p, id) { const el = ELEMENTS[id]; this.fx.glow(p.x, p.y + 1.1, p.z, 1.6, el.color, .08, 4); if (Math.random() < .4) shotBurst(this.fx, id, el, p.x + Math.random() - .5, p.y + .5 + Math.random(), p.z + Math.random() - .5, .35); }
  // ---- Einlauf: Flug durch die Arena, dann kommt einer nach dem anderen und zeigt seine Folge ----
  // Liefert null oder { who, t }: who -1 = Flug, sonst der Kämpfer, t = Schritte seit Beginn
  stage(s, alpha) { if (this.menu || this.replay || !s.show || s.phase !== 'intro' || s.round !== 1 || s.pt >= SHOW.end) return null; const t = s.pt + alpha; return t < SHOW.in[0] ? { who: -1, t } : t < SHOW.in[1] ? { who: 0, t: t - SHOW.in[0] } : { who: 1, t: t - SHOW.in[1] }; }
  entrance(E, s, pos, dt) { // Haltung und Ort des Einlaufenden: [zustand, sf]
    const w = E.who, q = w ? 1 : -1, u = Math.min(1, E.t / 48), f = s.f[w], el = ELEMENTS[f.el]; if (u < 1) pos[w].x += q * (1 - u) * 5.2;
    if (E.t > 52 && (this.showT = (this.showT || 0) + dt) > .05) { this.showT = 0; this.power(w, f, .8 + (E.t > 120 ? .8 : 0)); } if (E.t > 118 && this.boom !== w) { this.boom = w; this.fx.ring(pos[w].x, pos[w].z, el.light, .3, 9, .6); this.fx.ring(pos[w].x, pos[w].z, el.color, .2, 6, .8); this.fx.glow(pos[w].x, 1, pos[w].z, 5, el.light, .35); this.shake = .12; }
    return u < 1 ? { state: 'run', sf: E.t, vx: -q * .1, vz: 0 } : { state: 'sign', sf: E.t - 48, vx: 0, vz: 0 };
  }
  introCam(E, pos, P, T) {
    const t = E.t, X = CAGE.x, Z = CAGE.z, e = (a, b) => { const u = Math.max(0, Math.min(1, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
    if (E.who < 0) { // zwei Einstellungen: an den Fans entlang, dann der Ansager
      if (t < 56) { const u = t / 56; P.set(-7.5 + u * 8, 1.75, -Z + .42); T.set(-4.2 + u * 8, 1.62, -Z - 1.7); }
      else { const u = e(56, 150), a = -.95 + u * 1.02 + (t - 56) * .0011, r = 9.2 - u * 5.6; P.set(Math.sin(a) * r, 4.6 - u * 3.4, Math.cos(a) * r); T.set(0, 1 + u * .42, 0); } // im Kreis herunter bis nah an den Ansager in der Mitte
      return;
    }
    const w = E.who, q = w ? 1 : -1, p = pos[w], u = e(0, 170), near = e(100, 128); // von vorn, tief, kommt langsam näher, am Ende ganz nah
    P.set(p.x - q * (3.6 - u * .5 - near * 1.1), .75 + u * .35 + near * .35, p.z + 1.5 - u * .5 - near * .3); T.set(p.x, 1.0 + near * .28, p.z);
  }

  staff(s, pos, F, dt, E, P) { const c = this.crew; if (!c) return; if (!this.crewOn || this.menu || !Crew.fits(s)) c.hide(); else c.update(s, pos, F, dt, this.time, this.yaw, E, !!this.lite, P); }
  // Wem folgt die Kamera? Zu zweit beiden, zu viert der eigenen Figur und ihrem Ziel. Ist sie K.o., dem Partner.
  // Offene Welt: Wie weit (0 bis 1) reicht der Blick von Figur A in Richtung x, z, bis ein Haus kommt? Mit Abstand für Markisen (1,1 m), dicht an der Wand mit 0,3 m
  frei(A, dx, dz) { return sicht(A.x, A.z, dx, dz, wandNah(A.x, A.z) < 1.1 ? .3 : 1.1); }
  // Blickrichtung mit freier Sicht, möglichst nah an der gewünschten
  freiYaw(A, want, hinten = null) { // hinten = von hier sieht man beide Kämpfer hintereinander, dann lieber hinter der eigenen Figur stehen
    let best = want, top = -9; for (const o of [0, .35, -.35, .7, -.7, 1.05, -1.05, 1.4, -1.4, 1.8, -1.8, 2.4, -2.4, Math.PI]) { const y = want + o, sx = Math.sin(y) * this.dist, sz = Math.cos(y) * this.dist, x = A.x + sx, z = A.z + sz, eng = wandNah(x, z) < 2.2, q = this.frei(A, sx, sz) - Math.abs(o) * .16 - (eng ? .25 : 0) + (hinten === null ? 0 : .22 * Math.cos(y - hinten)); if (q > top + .01) { top = q; best = y; } }
    return best;
  }
  // Steht trotzdem ein Haus im Weg, rückt die Kamera davor und dafür etwas höher
  vorWand(A, P, dt) {
    const dx = P.x - A.x, dz = P.z - A.z, u = this.frei(A, dx, dz), k = this.wand ?? u; this.wand = k + (u - k) * (1 - Math.exp(-dt * (u < k ? 14 : 3)));
    const w = Math.min(this.wand, u); P.x = A.x + dx * w; P.z = A.z + dz * w; P.y += (1 - w) * 1.8;
  }
  drehen(yaw, neig) { this.yaw = wrap(this.yaw + yaw); this.neig = Math.max(-.45, Math.min(1.1, (this.neig || 0) + neig)); this.hand = 2.2; }
  focus(s, pos) { if (s.f.length < 3) return pos; const i = eyeOf(s, Math.max(0, this.me ?? 0)); if (this.ruhig) return [pos[i], pos[i]]; if ((s.q || s.r) && s.f[s.f[i].tg].out) return [pos[i], { x: pos[i].x + 2.4, y: pos[i].y, z: pos[i].z }]; return [pos[i], pos[s.f[i].tg]]; }
  // Straßenkampf: grüne Lichtsäule an der nächsten Etappe, dazu ein Pfeil am Bildrand, der immer der Route folgt
  way(s, pos) {
    this.strecke?.update(s, this.time, !!this.menu); const q = s.q?.route && !this.menu ? s.q : null, on = !!q && ['start', 'weg', 'jagd'].includes(q.phase); if (!on && !this.door) return; if (!this.door) { this.door = this.beam.clone(); this.door.material = this.beam.material.clone(); this.door.material.color.set('#7dffb0'); this.door.scale.set(3.4, 5, 3.4); this.scene.add(this.door); }
    this.door.visible = on; if (!on) { const f = s.f[Math.max(0, this.me ?? 0)], p = q?.phase === 'fight' && q.pakete.filter(p => p.t < PAKET.t).sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z))[0]; if (p) { this.mark.on = false; this.pointer(p); this.mark.paket = true; } return; }
    const S = STREETS[q.stage], f = pos[Math.max(0, this.me ?? 0)], d = aufRoute(f.x, f.z).d, dieb = q.phase === 'jagd' && !s.f[q.n].out ? pos[q.n] : null; this.door.position.set(S.x, 12, S.z); this.door.material.opacity = .22 + Math.sin(this.time * 5) * .08; this.pointer(dieb || (Math.abs(S.d - d) < 20 ? S : punkt(d + 20 * Math.sign(S.d - d)))); this.mark.way = true; this.mark.dieb = !!dieb; this.mark.y = Math.min(this.mark.y, .2);
  }
  // E-Scooter: vier fertige Stück, für jeden Freund einer. Sie werden nur ein- und ausgeblendet.
  scooter(s, pos) {
    if (!s.q?.welt) { if (this.roller) for (const o of this.roller) o.visible = false; return; }
    if (!this.roller) {
      const P = [], add = (...a) => P.push(a), G = '#7dffb0', D = '#1a1622', M = '#8a90a0'; add(box(.78, .05, .19), D, [-.02, .15, 0]); add(box(.8, .025, .15), G, [-.02, .115, 0]); add(box(.1, .06, .12), G, [-.44, .24, 0], [0, 0, -18]); for (const x of [-.47, .5]) { add(cyl(.115, .115, .06, 16), D, [x, .115, 0], [90, 0, 0]); add(cyl(.05, .05, .075, 10), M, [x, .115, 0], [90, 0, 0]); }
      add(cyl(.03, .035, 1.06, 10), G, [.45, .67, 0], [0, 0, 6]); add(box(.13, .05, .11), D, [.44, .17, 0]); add(cyl(.02, .02, .56, 8), D, [.4, 1.19, 0], [90, 0, 0]); for (const z of [-.23, .23]) add(cyl(.027, .027, .14, 8), M, [.4, 1.19, z], [90, 0, 0]); add(box(.05, .07, .09), '#fff3c0', [.42, 1.06, 0]); add(box(.02, .04, .1), '#ff3b2f', [-.5, .27, 0]);
      const g = merge(P), m = toon(); this.roller = [0, 1, 2, 3].map(() => { const o = new THREE.Mesh(g, m); o.castShadow = true; o.visible = false; this.scene.add(o); return o; });
    }
    this.roller.forEach((o, i) => { const f = s.f[i], v = this.views[i], an = i < s.q.n && !!f.roll && ROLLT.has(f.state) && !this.menu; o.visible = an; if (!an) return; o.position.set(pos[i].x, 0, pos[i].z); o.rotation.set(0, v?.yaw ?? 0, 0); });
  }
  // Offene Welt: Stand der Tore, Beute am Boden und ein Zeiger zum nächsten Ziel der Geschichte
  welt(s, dt) {
    const q = s.q?.welt && !this.menu ? s.q : null, L = this.loot; if (!q && !L) return;
    if (!L) { const h = new THREE.Shape(); h.moveTo(0, -.2); h.bezierCurveTo(-.34, .02, -.2, .3, 0, .12); h.bezierCurveTo(.2, .3, .34, .02, 0, -.2); const g = new THREE.ExtrudeGeometry(h, { depth: .07, bevelSize: .025, bevelThickness: .025, bevelSegments: 2, curveSegments: 8 }); g.center(); g.deleteAttribute('uv'); const herz = merge([[g, '#ff3b5a']]), toonM = toon({ emissive: '#5a0a18' }), can = this.can.children[0]; this.loot = Array.from({ length: 8 }, () => { const o = new THREE.Group(); o.add(new THREE.Mesh(herz, toonM), new THREE.Mesh(can.geometry, can.material)); const f = o.fund = new THREE.Group(); f.rotation.z = .9; for (const k in FUNDE) { const m = beuteWaffe(k); m.name = k; m.position.x = -.3; f.add(m); } const g = o.siegel = new THREE.Group(); g.add(new THREE.Mesh(SIEGEL(), can.material)); o.add(f, g); o.visible = false; this.scene.add(o); return o; }); } // Waffen und Siegel werden beim Laden gebaut, nie im Kampf
    this.loot.forEach((o, k) => { const b = q?.beute[k]; o.visible = !!b && b.t < 1e8; if (!o.visible) return; o.children[0].visible = b.art === 'herz'; o.children[1].visible = b.art === 'dose'; o.fund.visible = b.art === 'fund'; o.siegel.visible = b.art === 'siegel'; for (const m of o.fund.children) m.visible = m.name === b.w; const u = Math.min(1, b.t / 25); o.position.set(b.x, .55 + Math.sin(this.time * 3 + k) * .06 + Math.sin(u * Math.PI) * .7, b.z); o.rotation.y = this.time * 2.4 + k; if (Math.random() < dt * 5) this.fx.glow(b.x, .55, b.z, 1.1, b.art === 'herz' ? '#ff5a7a' : b.w ? FUNDE[b.w].farbe : '#ffd76a', .3, 2); });
    if (q && TORE[q.tor]?.gruppen && !q.boss && !s.item && !this.menu && !s.f.some((f, i) => i >= q.n && !f.out && f.hp > 0 && f.wach)) { const g = s.f.find((f, i) => i >= q.n && !f.out && f.hp > 0); if (g) { this.pointer(g); if (this.mark.on) { this.mark.ziel = true; this.mark.y = Math.min(this.mark.y, .2); } } } // Käferwald: zum nächsten Lager
    if (!q || q.tor >= 0 || !this.arena.stand) return; { const i = s.f.length - 1, f = s.f[i]; if (!f.out && f.hp > 0 && laeuferVon(s, i) && Math.random() < dt * 9) { const h = Math.random(), a = Math.random() * 6.3; this.fx.glow(f.x + Math.cos(a) * .4, .4 + h * 4.5, f.z + Math.sin(a) * .4, 1.5 - h * .7, GEFAHR[gefahr(s, Math.max(0, this.me ?? 0), i)][1], .8, 2.5); } } /* Leuchten in der Farbe der Gefahr, damit man ihn von weitem sieht */ { const w = wetterVon(q), k = q.stufe < NACHT_BIS ? 0 : (4 + 9 * w.tag) * (1 - .4 * w.regen) * (1 - .6 * w.sturm); this.arena.wetter(w); this.arena.leben({ n: k, regen: w.regen, flucht: this.ruhig === false, offen: q.stufe < 12 ? q.offen & 1 : q.offen }); } /* Birkenstraße: Leute erst, wenn das erste Tor dort zu ist */ const dran = torDran(q); this.arena.kieze(q.offen); this.arena.stand(TORE.map((T, k) => !torOffen(q, k) ? q.offen >> T.kiez & 1 ? 3 : 0 : k === dran ? 1 : 2), dran); this.arena.oeffnen(q.auf, q.auf >= 0 ? q.steht / torZeit(s) : 0); const z = zielOrt(s, Math.max(0, this.me ?? 0)); if (z && this.ruhig && !s.item && !sceneOf(s, eyeOf(s, this.me ?? 0))) { this.pointer(this.wegpunkt || z); if (this.mark.on) { this.mark.ziel = true; this.mark.y = Math.min(this.mark.y, .2); } }
  }
  // Farbige Ringe am Boden: Rot und Blau für die Teams, Gelb für mich, ein größerer Ring um mein Ziel
  marks(s, pos) {
    const on = s.f.length > 2 && !s.free && !this.menu && !s.gag && !sceneOf(s, eyeOf(s, this.me ?? 0)); if (!on && !this.discs) return; this.discs ||= [0, 1, 2, 3, 4, 5, 6, 7, 8].map(k => { const m = new THREE.Mesh(k !== 4 ? new THREE.RingGeometry(.36, .44, 40) : new THREE.RingGeometry(.5, .56, 4, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: .8, depthWrite: false, fog: false })); m.rotation.x = -Math.PI / 2; m.renderOrder = 1; this.scene.add(m); return m; });
    this.discs.forEach((m, k) => { const i = k < 4 ? k : k > 4 ? k - 1 : this.me >= 0 ? s.f[this.me]?.tg ?? -1 : -1, f = s.f[i]; m.visible = on && !!f && f.hp > 0 && !f.out && !(this.ruhig && i !== this.me && (s.q?.welt || i >= s.q?.n && s.q.phase !== 'jagd')) && !sceneOf(s, i) && (k !== 4 || s.f[this.me].hp > 0); if (!m.visible) return; m.position.set(pos[i].x, .035 - GROUND.at(pos[i].x, pos[i].z) * .85, pos[i].z); m.material.color.set(k !== 4 && i === this.me ? '#ffd21f' : k !== 4 && s.q && i < s.q.n ? FREUND[i] : !s.r && sideOf(s, i) ? '#3d9bff' : '#ff5a4a'); const G_ = f.big ? f.big * 1.25 : 1; if (k === 4) { m.rotation.z = this.time * 1.6; m.scale.setScalar((1 + Math.sin(this.time * 6) * .06) * G_); } else m.scale.setScalar(G_); });
  }
  render(s, prev, alpha, dt, animDt = dt) {
    const K = this.menu ? null : konterOf(s, eyeOf(s, this.me ?? 0)), slowed = K?.p === 'wait'; if (slowed && s.f.length < 3) animDt *= .3; // Konter-Moment: Zeitlupe. Sind andere dabei, laufen die im Bild normal weiter
    this.time += animDt; this.cast(s);
    if (!s.gym && (!s.q?.welt || this.menu) && this.mates?.size) this.guests([], dt); const mine = this.menu ? null : sceneOf(s, eyeOf(s, this.me ?? 0)), halt = i => sceneOf(s, i)?.stop || duelOf(s, i)?.stop || konterOf(s, i)?.stop || s.f[i].hold || 0, still = i => { const q = sceneOf(s, i); return halt(i) > 0 || !!q && (q.wait > 0 || ![q.who, q.to ?? 1 - q.who, q.mate].includes(i)); }; // diese Figuren stehen gerade
    const pos = s.f.map((f, i) => Math.abs(f.z - prev[i].z) > 60 ? { x: f.x, y: f.y, z: f.z } /* gerade aufgetaucht: nicht quer über die Karte gleiten, sonst springt die Kamera */ : { x: prev[i].x + (f.x - prev[i].x) * alpha, y: prev[i].y + (f.y - prev[i].y) * alpha, z: prev[i].z + (f.z - prev[i].z) * alpha }); this.ruhig = !this.menu && inStadt(s) && (s.q.route ? !['fight', 'lost'].includes(s.q.phase) : !wachNah(s, Math.max(0, this.me ?? 0), this.ruhig === false ? 21 : 9)); /* im Kampf bleibt die Kamera auf beiden, bis man wirklich weg ist */ this.craters.update(animDt, !!this.menu, this.fx); this.teile.update(animDt); this.teile.zeig(!this.menu); for (const p of pos) if (p.y < .8) p.y -= GROUND.at(p.x, p.z) * (1 - Math.max(0, p.y) / .8); /* im Krater stehen die Füße unten */ const F2 = this.focus(s, pos), A = F2[0], tgt = s.f[s.f[Math.max(0, this.me ?? 0)]?.tg], rest = s.free && !!tgt && (tgt.bag || tgt.shell); let B = F2[1]; // rest: kein echter Gegner, die Kamera bleibt ruhiger
    const yaw0 = this.yaw; this.hand = Math.max(0, (this.hand || 0) - dt);
    // Die Kamera dreht sich sanft mit, sodass man den Kampf immer von der Seite sieht
    if (rest && !this.menu && !mine) { const d = Math.hypot(B.x - A.x, B.z - A.z); if (d > 2.6) B = { x: A.x + (B.x - A.x) * 2.6 / d, y: A.y, z: A.z + (B.z - A.z) * 2.6 / d }; } // weit weg: nur der eigenen Figur folgen
    const dx = B.x - A.x, dz = B.z - A.z, sep = Math.hypot(dx, dz), slow = mine ? 0 : 1;
    if (sep > .3 && slow && !(rest && sep > 2.4)) {
      let want = Math.atan2(-dz, dx); if (Math.cos(want - this.yaw) < 0) want += Math.PI;
      const diff = wrap((this.arenaId === 'stadt' ? this.freiYaw(pos[Math.max(0, this.me ?? 0)], want, sep > 5 ? Math.atan2(-dx, -dz) : null) : want) - this.yaw); this.yaw = wrap(this.yaw + diff * (1 - Math.exp(-dt * (sep > 3 ? 1.5 : 3))));
    }
    const Q_ = this.ruhig && slow && !this.menu && s.q.route && ['weg', 'jagd'].includes(s.q.phase) ? s.q : null, F_ = Q_ && s.f[Math.max(0, this.me ?? 0)]; // Straßenkampf: Nach jeder Etappe und im Stehen dreht sich der Blick von allein auf den Weg, dann heißt „nach vorn“ immer „weiter“
    if (Q_ && (Q_.t < 100 || F_.state !== 'run' && F_.state !== 'walk')) { const S = STREETS[Q_.stage], d = aufRoute(F_.x, F_.z).d, p = Math.abs(S.d - d) < 14 ? S : punkt(d + 14 * Math.sign(S.d - d)); this.yaw = wrap(this.yaw + wrap(Math.atan2(F_.x - p.x, F_.z - p.z) - this.yaw) * (1 - Math.exp(-dt * 2.6))); }
    else if (this.ruhig && slow && !this.menu) { const f = s.f[Math.max(0, this.me ?? 0)]; if (f.state === 'run' || f.state === 'walk' || f.flying) this.yaw = wrap(this.yaw + Math.sin(Math.atan2(-f.fx, -f.fz) - this.yaw) * (1 - Math.exp(-dt * 1.5))); } // offene Welt: Die Kamera schwenkt langsam hinter die Figur und dreht sich von Hauswänden weg
    if (this.ruhig && slow && !this.menu) this.yaw = wrap(this.yaw + wrap(this.freiYaw(pos[Math.max(0, this.me ?? 0)], this.yaw) - this.yaw) * (1 - Math.exp(-dt * 4)));
    if (this.hand > 0 && !mine && !this.menu) this.yaw = yaw0; const S_ = this.schau ||= { x: 0, y: 0 }, B_ = !this.menu && s.q?.welt && this.blick, kS = 1 - Math.exp(-dt * 11); S_.x += ((B_ ? B_.x : 0) - S_.x) * kS; S_.y += ((B_ ? B_.y : 0) - S_.y) * kS; const basis = this.yaw; if (Math.abs(S_.x) > .002) this.yaw += S_.x; // Finger dreht die Kamera, das Auge schaut nur kurz zur Seite
    const Q = this.menu ? null : s.gag, gt = Q ? Q.t + (Q.t < GAG.draw && !Q.quick ? (alpha + Q.halb) / 2 : alpha) : 0, gag = i => { const w = Q && (i === Q.who || i === Q.to) && gagPose(gt, i === Q.who, Q); return w ? { ...s.f[i], ...w, vx: 0, vy: 0, vz: 0 } : null; };
    const E = this.stage(s, alpha); let ent = null; if (E?.who >= 0) ent = this.entrance(E, s, pos, animDt); if (!E) this.boom = -1;
    this.views.forEach((v, i) => (this.menu || !sceneOf(s, i)) && v.show(s.f[i].shell || s.f[i].out ? false : E ? i === E.who : !this.menu || this.menu.mode === 'title' || this.menu.mode === 'p' + (i + 1)));
    this.fx.rx = Math.cos(this.yaw); this.fx.rz = -Math.sin(this.yaw);
    s.f.forEach((f, i) => {
      const scene = sceneOf(s, i);
      this.views[i].aim = this.menu || Q || f.big || s.f[f.tg]?.big || s.f[f.tg]?.bag || s.f[f.tg]?.shell ? null : this.views[f.tg ?? 1 - i] || null;
      this.views[i].rang = FIGHTERS[f.id]?.level || 0; if (s.arms === 1) this.views[i].prepare(DROPS).catch(() => {}); if (this.views[i].arm && (this.views[i].kit || f.beute)) this.views[i].arm(f.weapon, f.beute || (f.slot ? '' : beuteVon(FIGHTERS[f.id]?.look, f.weapon))); // auch nach einem Regelwechsel ablegen
      const held = Math.max(s.stop, halt(i)), hurt = held > 0 && ['hit', 'airhit', 'bstun', 'cineD', 'kontD'].includes(f.state);
      if (!this.menu || this.menu.pose) this.views[i].hurt(Math.max(0, 1 - f.hp / f.maxHp), s.match || !!s.r); else this.views[i].wear = 0;
      const won = (s.r ? s.winner === i : s.match && s.winner === teamOf(i)) && (s.phase === 'done' || s.phase === 'over' && s.pt > 60) && f.state === 'idle', T = this.winT ||= [0, 0, 0, 0]; T[i] = won ? T[i] + animDt * 60 : 0;
      const Kq = !this.menu && (f.state === 'kontA' || f.state === 'kontD') && konterOf(s, i), Kp = Kq && konterPose(Kq, f, halt(i) ? 0 : alpha, prev[i]); if (Kq && f.state === 'kontA' && Kq.p === 'slip') { const p = pos[i], c = ELEMENTS[f.el]; this.fx.glow(p.x, p.y + .9, p.z, 1.1, c.color, .07, 2); this.fx.fog(p.x, p.y + .3 + Math.random() * 1.1, p.z, .36, c.light, { life: .26, alpha: .4 }); }
      this.views[i].update(this.menu && this.menu.mode !== 'title' ? { ...f, state: this.menu.pose === 'sign' ? 'sign' : this.menu.pose ? 'win' : 'hero', sf: this.menu.pose === 'sign' ? (this.time - (this.menu.t0 ??= this.time)) * 60 % 170 : this.time * 60 } : won ? { ...f, state: 'win', sf: T[i] } : ent && E.who === i ? { ...f, ...ent } : gag(i) || Kp || f, pos[i], Kp || s.stop > 0 || still(i) || Q && (i !== Q.to || gt < GAG.shot || Q.miss) ? 0 : alpha, this.time + i, animDt, hurt ? (Math.floor(this.time * 45) % 2 ? 1 : -1) * Math.min(.05, .012 + held * .0032) : 0, this.yaw, scene ? scene.id : f.el, scene?.level, scene?.fin ? '!' + scene.fin : scene?.art);
      if (f.safe > 0 && !this.menu && !scene && (this.calm || f.safe % 12 > 5)) this.views[i].flash = Math.max(this.views[i].flash, this.calm ? .16 : .38); // geschützt: blinkt hell
      const show = this.menu?.aura && !this.menu.pose; this.views[i].aura((f.power > 0 || f.rage > 0) && f.hp > 0 && !this.menu || show, f.power > 0 ? f.power : f.rage || 999, this.time, f.power <= 0 && !show, f.form > 0);
      if (f.state === 'attack' && !this.menu && !s.cine && f.sf < MOVES[f.move].start) { this.warn(i, f); this.glanz(i, f); }
      if (f.state === 'broken') this.fx.dizzy(this.views[i].nodes.hd.localToWorld(this.v.set(0, .06, 0)), this.time);
      if (f.state === 'attack' && MOVES[f.move].fx && f.sf < MOVES[f.move].start + 8) { const p = this.views[i].limbPosition('handR', this.v), el = ELEMENTS[f.el]; this.fx.glow(p.x, p.y, p.z, f.sf > 12 ? .8 : .5, el.color); this.aura(i, f, 1.8); }
    });
    // Geschosse und Flug
    let an = 0; this.shotT = (this.shotT || 0) + animDt; const puff = this.shotT > .016; if (puff) this.shotT = 0;
    for (const p of s.shots) {
      const q = s.stop > 0 ? 0 : alpha - 1, x = p.x + p.vx * q, y = p.y + p.vy * q, z = p.z + p.vz * q, el = ELEMENTS[p.el]; if (puff) { shotFx(this.fx, p, x, y, z, el, this.time); if (p.el2) for (const d of [-.22, .22]) shotFx(this.fx, { ...p, id: p.id + '+' + d, el: p.el2 }, x, y + d, z, ELEMENTS[p.el2], this.time + d); }
      if (p.kind === 'arrow' && an < this.arrows.length) { const g = this.arrows[an++]; g.visible = true; g.position.set(x, y, z); g.rotation.set(0, Math.atan2(-p.vz, p.vx), 0); g.children[0].rotation.set(this.time * 9, 0, Math.atan2(p.vy, Math.hypot(p.vx, p.vz)), 'ZXY'); }
    }
    for (; an < this.arrows.length; an++) this.arrows[an].visible = false;
    if (puff) s.f.forEach((f, i) => { if (f.flying && f.y > .1 && !this.menu) for (const n of ['al', 'ar']) { const p = this.views[i].nodes[n].getWorldPosition(this.v); flyFx(this.fx, f.el, ELEMENTS[f.el], p.x, p.y - .06, p.z, i + n); } });
    if (puff && !this.menu) s.f.forEach((f, i) => { const el = ELEMENTS[f.el]; if (f.state === 'attack' && f.move === 'rush' && f.sf > 3 && f.sf < MOVES.rush.start + MOVES.rush.active + 3) rushFx(this.fx, f.el, el, pos[i].x, pos[i].y, pos[i].z, f.fx, f.fz, i); if (f.state === 'attack' && f.move === 'quake' && f.sf < MOVES.quake.start || f.state === 'shoot' && f.shot === 'blast' && f.sf > 6 && f.sf < SHOTS.blast.at) { const p = this.views[i].limbPosition('handR', this.v); this.fx.en.ball('ladung' + i, f.el, p.x, p.y, p.z, .1 + Math.max(0, f.sf) * .009); this.fx.glow(p.x, p.y, p.z, .7 + Math.max(0, f.sf) * .04, el.color, .05, 2); } });
    if (puff) for (const q of s.duel ? [s.duel] : s.duels) this.beams(s, q);
    if (puff) s.f.forEach((f, i) => { if (f.brand > 0 && f.hp > 0 && !this.menu && Math.random() < .6) { const p = this.views[i].root.position, a = Math.random() * 6.3; this.fx.spawn('fire', { x: p.x + Math.cos(a) * .2, y: f.y + .3 + Math.random() * 1.1, z: p.z + Math.sin(a) * .2, vy: 1.1, size: .2, grow: -.3, life: .3, aspect: .7, depth: true, order: 3 }); } });
    if (puff) s.f.forEach((f, i) => { if (f.rage > 0 && f.hp > 0 && !this.menu) { const p = this.views[i].root.position, a = Math.random() * 6.3; this.fx.spawn('fire', { x: p.x + Math.cos(a) * .3, y: f.y + .1 + Math.random() * 1.2, z: p.z + Math.sin(a) * .3, vy: 1.6, size: .3, grow: -.4, life: .32, aspect: .7, depth: true, order: 3, color: '#ff6a5a' }); } });
    if (puff) s.f.forEach((f, i) => { if (f.power > 0 && f.hp > 0 && !this.menu) { const V = this.views[i], q = n => V.limbPosition(n, this.v).clone(); auraFx(this.fx, f.el, ELEMENTS[f.el], 'pa' + i, [q('handL'), q('handR')], this.blade(i, f.weapon), f.state === 'attack' && f.sf > 3 && f.sf < 22, f.state === 'attack' && f.surge > 0 && f.sf < MOVES[f.move].start + 8); } });
    if (!this.menu && !mine && s.stop <= 0 && (this.skidT += animDt) > .05) { this.skidT = 0; for (const f of s.f) if (['hit', 'bstun'].includes(f.state) && f.y <= 0 && Math.hypot(f.vx, f.vz) > .022) this.fx.skid(f.x, f.z, f.vx, f.vz); }
    this.gag(Q, gt, puff); this.ground_(s, pos);
    this.cinema(s, pos, dt, alpha, mine); this.fx.gpu.bodies(this.views); this.fx.update(dt, this.cam, s.stop > 0);

    const tan = Math.tan(this.cam.fov * Math.PI / 360), top = Math.max(A.y, B.y, 0);
    // Die Kamera folgt der eigenen Figur (me), der Gegner bleibt immer mit im Bild. Zuschauer sehen die Mitte.
    const riese = !!s.q?.boss && !this.menu, welt = !!s.q?.welt && !this.menu, weitest = riese ? 19 : welt ? 23 : 16.5, fit = Math.max(0, (weitest * tan * this.cam.aspect - 1.1) / Math.max(1, sep) - .5), four = s.f.length > 2 && !s.free, lean = this.me === 0 || this.me === 1 || four && this.me >= 0 ? Math.min(fit, .24 * Math.min(1, Math.max(0, sep - 1.2) / 2.5)) * (welt ? Math.max(0, 1 - Math.max(0, sep - 4) / 6) : 1) : 0, wa = .5 + (this.me === 1 && !four ? -lean : lean);
    let want = Math.min(weitest, Math.max(((riese ? 7.2 : 2.95) + Math.max(0, top - .3) * .7 + Math.max(0, Math.abs(A.y - B.y) - 1) * .75) / (2 * tan), (welt && !riese ? sep * (1.5 + 2 * lean) + 3.4 : sep * (1 + 2 * lean) + (this.replay ? 2.6 : 4.5)) / (2 * tan * this.cam.aspect))); const k = 1 - Math.exp(-dt * 6), ck = 1 - Math.exp(-dt * 8);
    if (four && !this.menu) { let far = 0; if (!this.ruhig) s.f.forEach((f, i) => { if (f.hp > 0 && (!s.q?.welt || Math.hypot(pos[i].x - A.x, pos[i].z - A.z) < 7) && !(s.r && Math.hypot(pos[i].x - A.x, pos[i].z - A.z) > 5)) far = Math.max(far, Math.abs((pos[i].x - this.cx) * this.fx.rx + (pos[i].z - this.cz) * this.fx.rz)); }); want = Math.max(want, Math.min(riese ? 15 : 11.5, (2 * far + 1.4) / (2 * tan * this.cam.aspect))); if (!mine && s.cines.length) want = Math.min(12.5, want * 1.18); } // die anderen beiden möglichst mit ins Bild
    if (K?.riese && !K.free) want *= K.p === 'wait' ? .88 : .7; // am Riesen hoch: nah heran
    if (this.low) want = want * 1.3; if (this.ruhig) want = 8.6; this.weitsicht = (this.weitsicht || 0) + ((this.ruhig ? 1 : 0) - (this.weitsicht || 0)) * (1 - Math.exp(-dt * 1.6)); if (welt && !this.ruhig) want = Math.max(want, Math.abs(dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw)) * .62 + 4.2); // stehen beide hintereinander, muss die Kamera hinter den vorderen // in Ruhe schaut die Kamera höher, damit man die Häuser sieht
    this.dist += (want - this.dist) * k; this.cx += (A.x * wa + B.x * (1 - wa) - this.cx) * ck; this.cz += (A.z * wa + B.z * (1 - wa) - this.cz) * ck;
    const hoch = welt && !s.q.boss ? Math.max(0, A.y - 3) : 0; /* offene Welt: hoch oben bleibt die eigene Figur im Bild */ this.lift += ((hoch ? 1.86 + hoch : top * .62) - Math.max(0, Math.abs(A.y - B.y) - 1) * .3 - this.lift) * (1 - Math.exp(-dt * 10)); this.zoom = this.calm ? 0 : Math.max(0, this.zoom - dt * 2.2); this.shake *= Math.exp(-dt * 9); if (!this.shakeOn) { this.shake = this.roll = 0; this.kick.set(0, 0, 0); } this.kick.multiplyScalar(Math.exp(-dt * 10)); this.roll *= Math.exp(-dt * 9); this.koT = Math.max(0, this.koT - dt);
    this.nah = (this.nah || 0) + ((K ? slowed ? 1 : .6 : 0) - (this.nah || 0)) * (1 - Math.exp(-dt * (K ? 9 : 4))); const d = this.dist * (1 - .07 * this.zoom - .13 * this.nah), h = 2 * tan * d, t = this.time * 60, sx = Math.sin(t * 1.9) * this.shake, sy = Math.sin(t * 2.7) * this.shake;
    const look = h * (this.low ? .32 : .275) + this.lift, P = this.cam.position, T = this.target ||= new THREE.Vector3(), up = .9 + d * (riese ? .36 : .1); // Boss-Kampf: höher und weiter weg, damit man die Flächen am Boden sieht
    const sn = Math.sin(this.yaw), cs = Math.cos(this.yaw);
    P.set(this.cx + sn * d + cs * sx, look + up + sy, this.cz + cs * d - sn * sx); T.set(this.cx + cs * sx * .5, look + sy, this.cz - sn * sx * .5); if (this.weitsicht > .01) { P.y -= .55 * this.weitsicht; T.y += .75 * this.weitsicht; }
    if (this.replay && !mine) { const y = this.yaw + Math.sin(this.replay * 1.4) * .55, rd = d * .8; P.set(this.cx + Math.sin(y) * rd, look + .45, this.cz + Math.cos(y) * rd); }
    P.add(this.kick); T.addScaledVector(this.kick, .7);
    if (s.q?.welt && !this.menu) { const n = (this.neig || 0) + S_.y; P.y = Math.max(.45, P.y + n * d * .55); if (n < 0) T.y -= n * d * .45; } // Blick nach oben und unten
    if (this.koT > 0 && !mine && !this.replay && !this.menu) { const u = this.koT, e = Math.min(1, (1.5 - u) * 5) * Math.min(1, u * 1.6), q = e * e * (3 - 2 * e), y = this.yaw + .42, kd = Math.max(4, d * .72); P.lerp(this.v.set(this.cx + Math.sin(y) * kd, .95 + top * .5, this.cz + Math.cos(y) * kd), q); T.lerp(this.v.set(this.cx, .95 + top * .55, this.cz), q); } // K.o.: nah heran und tief
    let dimYaw = this.yaw;
    if (this.cine > .001) { // Kamerafahrt der Szene einblenden
      const c = this.cam2, e = this.cine * this.cine * (3 - 2 * this.cine), y = this.yaw + c.yaw; dimYaw = this.yaw + c.yaw * e;
      P.lerp(this.v.set(c.x + Math.sin(y) * c.d + cs * sx, c.y + .25 + sy, c.z + Math.cos(y) * c.d - sn * sx), e); T.lerp(this.v.set(c.x + cs * sx * .5, c.y + sy, c.z - sn * sx * .5), e);
    }
    this.gagCam(s, pos, Q, gt, P, T, dt);
    if (E) { this.introCam(E, pos, P, T); if (sx || sy) { P.x += sx; P.y += sy; } if (Math.random() < dt * 9) { const a = Math.random() * 2 - 1, k = Math.random() < .5 ? -1 : 1; this.fx.glow(a * CAGE.x, 1.6 + Math.random() * .5, k * (CAGE.z + 1.6), 1.3, '#ffffff', .08); } }
    if (this.menu) { // Menü: Kamera zeigt die gewählte Figur von vorn oder kreist um den Platz
      const m = this.menu; m.k = Math.min(1, (m.k || 0) + dt * 3);
      if (m.mode === 'title') { const y = this.time * .07 + .5; P.set(Math.sin(y) * 6.3, 2.5, Math.cos(y) * 4.9); T.set(-Math.sin(y) * 2, 1.4, -Math.cos(y) * 2); }
      else { // turn = Drehung durch Wischen, zoom = Ausschnitt: [Abstand, Höhe], pinch = feiner Abstand
        const i = Math.min(s.f.length - 1, m.mode[1] - 1), f = s.f[i], head = Math.max(1.35, this.views[i].nodes.hd.getWorldPosition(this.v).y + .08), Z = { ganz: [4.1, .98], gesicht: [1.55, head], koerper: [2.35, head * .74], beine: [2.5, head * .27] }[m.zoom] || [4.1, .98], e = 1 - Math.exp(-dt * 9), C = m.c ||= { d: Z[0], y: Z[1], t: 0 };
        C.d += (Math.max(1.1, Math.min(5.5, Z[0] * (m.pinch || 1))) - C.d) * e; C.y += (Z[1] + (m.lift || 0) - C.y) * e; C.t += ((m.turn || 0) - C.t) * (1 - Math.exp(-dt * 16));
        const y = Math.atan2(f.fx, f.fz) + (i ? .12 : -.12) - C.t, off = m.off ? .275 * 2 * Math.tan(this.cam.fov * Math.PI / 360) * this.cam.aspect * C.d : 0; P.set(pos[i].x + Math.sin(y) * C.d, C.y + .09 * C.d, pos[i].z + Math.cos(y) * C.d); T.set(pos[i].x, C.y, pos[i].z); const ox = Math.cos(y) * off, oz = -Math.sin(y) * off; P.x += ox; P.z += oz; T.x += ox; T.z += oz; }
    }
    // Kamera bleibt vor den Häuserfronten
    const weit = this.arenaId === 'stadt', gross = GROSS.includes(this.arenaId), limX = weit ? STADT.x + 20 : gross ? 34 : this.arenaId === 'gym' ? 11.6 : 20; P.x = Math.max(-limX, Math.min(limX, P.x)); if (this.arenaId === 'gym') P.y = Math.min(5.6, P.y); const lim = weit ? STADT.z + 20 : gross ? 30 : this.arenaId === 'gym' ? 8.8 : this.arenaId === 'ubahn' ? 15 : 17.6; P.z = Math.max(-lim, Math.min(lim, P.z)); if (this.arenaId === 'ubahn') P.y = Math.min(6, P.y); if (weit && !this.menu) this.vorWand(A, P, dt); this.cam.lookAt(T); if (this.roll && !this.menu) this.cam.rotateZ(this.roll);
    if (this.dim.visible) { this.dim.material.opacity = this.cine * (mine?.level === 1 ? .42 : mine?.level === 3 || mine?.id === 'dark' ? .82 : .62); this.dim.rotation.y = dimYaw; this.dim.position.set(T.x - Math.sin(dimYaw) * 2.6, 12, T.z - Math.cos(dimYaw) * 2.6); }
    if (this.flicker > 0) { this.flicker -= dt; const q = this.flicker > 0 && Math.sin(this.time * 47) * Math.sin(this.time * 13) > .2; this.r.toneMappingExposure = 1; this.lights.dimTo(q ? .45 : 1); }
    // Stimmung der Zuschauer: steigt mit Kombos, Szenen und K.o.
    const hot = Math.max(s.cine || s.duel || s.cines.length || s.duels.length ? .8 : 0, Math.min(1, Math.max(...s.combo.map(c => c.t < 60 ? c.hits : 0)) * .16), Q || s.phase === 'over' || s.phase === 'done' || !four && s.f.some(f => f.hp <= 0) ? 1 : 0); this.mood = E ? 1 : this.menu ? .15 : Math.max(hot, (this.mood || 0) - dt * .45); this.arena.crowd.update(animDt, this.mood);
    this.freunde(s, dt); Spiegel.update(this.views, this.time, !this.lite && !this.eco && !this.halb); this.sonne(s, sep, dt);
    const env = this.arena.env; env.wende = !!(s.q?.boss && s.q.halb && !this.menu); env.mood = this.mood; env.say = this.menu ? null : this.onNature; if (env.rumble > 0 && !this.menu && !this.cine) this.shake = Math.max(this.shake, env.rumble * .016); // Beben im Vulkan, Donner im Sturm: nur ein leichtes Zittern
    this.arena.update(this.time, animDt, this.cx, this.cz, this.yaw, P, s.f.map((f, i) => ({ ...pos[i], speed: Math.hypot(f.vx, f.vz) + (f.state === 'attack' ? .05 : 0) })), this.crew?.live ? this.crew.people : []);
    this.cam.updateMatrixWorld(); if (s.free) { const w = this.cam.getWorldDirection(this.v), at = p => (p.x - P.x) * w.x + (1 - P.y) * w.y + (p.z - P.z) * w.z, me = at(pos[mine?.to ?? 0]); s.f.forEach((f, i) => { if (f.bag) this.views[i].clear?.(!this.menu && f.state !== 'cineD' && s.f[0].tg !== i && at(pos[i]) < me - .8, dt); }); }
    this.flaechen.update(s, alpha, this.time, animDt, this.fx, !!this.menu); this.showItem(s, dt); this.showArm(s, dt); this.welt(s, dt); this.scooter(s, pos); this.zone_(s); this.marks(s, pos); this.way(s, pos);
    const big = this.r.domElement.height * 1.8 / (2 * Math.tan(this.cam.fov * Math.PI / 360)); this.staff(s, pos, F2, animDt, E, P); const voll = s.f.reduce((n, f) => n + (f.hp > 0 && !f.out), 0) > 4, wichtig = [this.me ?? 0, s.f[this.me ?? 0]?.tg]; /* Gedränge: nur man selbst und das eigene Ziel dürfen fein sein */ if (s.r && !this.menu) [...this.views, ...this.bench?.values() || []].find(v => v?.lod && !v.lod[2] && !v.hairMesh)?.leicht(); /* eine je Bild, gleich am Anfang */ this.views.forEach((q, i) => q?.detail(this.eco ? 0 : big * (q.look?.big || 1) * (voll && !this.menu && !wichtig.includes(i) ? .55 : 1) / this.cam.position.distanceTo(q.root.position), voll && !wichtig.includes(i))); for (const g of this.mates?.values() || []) g.v?.detail(this.eco ? 0 : big / this.cam.position.distanceTo(g.v.root.position)); if (this.crew?.live) for (const p of this.crew.people) p.v.detail(this.eco ? 0 : big * .7 / this.cam.position.distanceTo(p.v.root.position)); /* Nebenfiguren früher sparsam */ if (this.halb && this.shaded) this.r.shadowMap.needsUpdate = (this.takt = !this.takt); { // Wer samt Schatten nicht im Bild ist, wird gar nicht erst gezeichnet
      const F = this.sicht ||= new THREE.Frustum(), K = this.kugel ||= new THREE.Sphere(), aus = []; this.cam.updateMatrixWorld(); F.setFromProjectionMatrix((this.sm ||= new THREE.Matrix4()).multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse));
      if (!this.menu) this.views.forEach((q, i) => { if (!q?.root.visible || i === this.me) return; K.center.copy(q.root.position); K.center.y += 1; K.radius = 3.2 * (q.look?.big || 1); if (!F.intersectsSphere(K)) { q.root.visible = false; aus.push(q); } });
      this.r.render(this.scene, this.cam); for (const q of aus) q.root.visible = true;
    }
    this.yaw = basis;
  }
}
