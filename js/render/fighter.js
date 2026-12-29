// Zeigt eine Figur und bewegt ihre Gelenke. Liest den Kampfzustand nur, verändert ihn nie.
import { waffeVon, beuteVon } from '../data/beute.js';
import { beuteWaffe } from './beutewaffe.js';
import * as THREE from 'three';
import { outlineMaterial } from './build.js';
import { poseFor, poseTime, flipLift, sideLift, blendTime, gripFor, runLift, SIZE, J, OX, RY } from './poses.js';
import { Motion } from './motion.js';
import { Ragdoll } from './ragdoll.js';
import { Strike, reactionOf } from './impact.js';
import { Spiegel } from './spiegel.js';
import { Koerper, messen } from './koerper.js';
import { FINALES, MOVES, SHOTS } from '../data/moves.js';
import { cluster, loadModel, loadWeapon, assemble, fighterMaterial, inkMaterial, stilen } from './model.js';

const RAD = Math.PI / 180, UP = .28, FORE = .25, HAND = .088;
const NODES = ['pel', 'sp', 'ch', 'hd', 'tail', 'sl', 'el', 'handL', 'sr', 'er', 'handR', 'hl', 'kl', 'al', 'hr', 'kr', 'ar', 'wp'];
// Punkte, die nicht unter den Boden dürfen: [Teil, Versatz, Radius]
const GROUND = [['al', [-.06, -.095, 0], 0], ['al', [.19, -.095, 0], 0], ['ar', [-.06, -.095, 0], 0], ['ar', [.19, -.095, 0], 0], ['kl', [0, 0, 0], .07], ['kr', [0, 0, 0], .07], ['pel', [0, 0, 0], .13], ['ch', [0, .1, 0], .15], ['hd', [0, .13, 0], .11]];
export const DECK = .17, ROLLT = new Set(['idle', 'walk', 'run', 'land']); // E-Scooter der offenen Welt: Höhe des Trittbretts
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), CAN_FLIP = new Set(['run', 'jump', 'dash', 'airhit', 'getup', 'cineA', 'cineD', 'fly', 'hero', 'crew', 'stunt', 'roller']);
// Wo greift die zweite Hand (Meter entlang der Waffe)? Klinge von wo bis wo (für die Schlagspur)?
const GRIP = { hammer: -.3, stab: .46 }, EDGE = { schwert: [.35, 1.1], hammer: [.5, .86], stab: [.45, .98], bogen: [.2, .72], box: null };
const DOWN = new THREE.Vector3(0, -1, 0), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), mr = new THREE.Matrix4(), m3 = new THREE.Matrix3(), ALT = [0, 1, 2].map(() => new THREE.Quaternion());

const LEN = { up: UP, fore: FORE, thigh: .42, shin: .41, ankle: .095 }; // Knochenlängen, der Boxer hat eigene
// Wirft nur Schatten, gezeichnet wird nichts
const SHADE = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
export class FighterView {
  constructor(scene, look, el, weapon = look.weapon, zweit = '') { // zweit = trägt zwei Waffen: beide werden einzeln geladen, damit man im Kampf wechseln kann
    this.w0 = weapon; this.zwei = !!zweit;
    this.scene = scene; this.weapon = weapon; this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); scene.add(this.root);
    this.mat = fighterMaterial(el.color); this.inkMat = inkMaterial(this.mat); this.auraMat = outlineMaterial(.03, el.color, { transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    this.nodes = {}; for (const n of NODES) { this.nodes[n] = new THREE.Bone(); this.nodes[n].matrixAutoUpdate = true; } this.tall = 1; this.len = LEN; this.meshes = [];
    this.cur = new Float32Array(SIZE); this.motion = new Motion(); this.rag = new Ragdoll(); this.strike = new Strike(); this.koerper = new Koerper(); this.aim = null;
    this.key = ''; this.blend = 1; this.walk = 0; this.yaw = null; this.flip = 1; this.flash = 0; this.first = true; this.v = new THREE.Vector3(); this.loc = { f: 0, l: 0, el: 'fire' }; this.ik = 0; this.draw = 0; this.wear = 0;
    this.formen = {}; this.beute = beuteVon(look, weapon); if (this.beute) this.form(this.beute); // Riesenwaffen und gefundene Waffen hängen fest in der Hand
    // Schlagspur der Waffe
    this.trail = { n: 34, pts: [], on: 0 }; const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.trail.n * 6), 3)); tg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.trail.n * 6), 3)); const ti = []; for (let i = 0; i < this.trail.n - 1; i++) ti.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); tg.setIndex(ti);
    this.trailMesh = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, fog: false })); this.trailMesh.frustumCulled = false; this.trailMesh.renderOrder = 3; this.trailMesh.visible = false; scene.add(this.trailMesh); this.trailCol = new THREE.Color(this.beute ? waffeVon(this.beute).farbe : el.color).lerp(new THREE.Color('#fff'), .35);
    if (weapon === 'bogen') { // Sehne und eingelegter Pfeil
      this.string = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)), new THREE.LineBasicMaterial({ color: '#f1e6cf' })); this.string.frustumCulled = false; scene.add(this.string);
      this.nock = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, .78, 6).rotateZ(-Math.PI / 2).translate(.3, 0, 0), new THREE.MeshBasicMaterial({ color: el.light })); scene.add(this.nock); this.nock.visible = false;
    }
    // Bei wackeliger Verbindung mehrmals versuchen
    const attempt = n => this.reshape(this.look).catch(e => { if (n > 6 || this.gone) throw e; return new Promise(r => setTimeout(r, 400 * n)).then(() => attempt(n + 1)); }); this.elColor = new THREE.Color(el.color); this.look = look; this.ready = attempt(1).then(() => zweit ? this.laden_([weapon, zweit]) : null);
  }
  // Aussehen (neu) aufbauen. Teile kommen aus dem Zwischenspeicher, deshalb geht das im Editor sofort.
  async reshape(look) {
    const turn = this.turn = (this.turn || 0) + 1; this.look = look; const model = await loadModel(look, this.w0, this.zwei); if (turn !== this.turn || this.gone) return;
    const a = assemble(model), first = !this.meshes.length; this.tall = a.tall * (look.big || 1);
    for (const n of a.names) { const [par, pos] = a.joints[n], b = this.nodes[n]; b.position.set(...pos); (par ? this.nodes[par] : this.body).add(b); } this.nodes.pel.position.set(0, 0, 0); this.wpR = a.wpR; if (this.zwei) this.held = null; // Waffengelenk neu einhängen
    this.len = a.len || LEN; this.koerper.M = messen(a.far, a.names, a.inverses, a.joints); this.nodes.hd.scale.setScalar(a.map ? 1.05 : look.sex === 'f' ? 1.14 : 1.1); // Kopf etwas größer als in echt, wie im Anime
    const U = this.mat.userData, f = look.sex === 'f', z = .82 + look.eyes * .36; U.eye.value.set((f ? .0262 : .0252) * (.93 + look.eyes * .14), (f ? .0262 : .0192) * z, f ? .10 : .07, f ? 1 : 0); U.tear.value = f || a.map ? 0 : 1; if (a.map && this.mat.map !== a.map) { this.mat.map = a.map; this.hairMat = this.mat.clone(); this.hairMat.userData = this.mat.userData; this.hairMat.onBeforeCompile = this.mat.onBeforeCompile; this.hairMat.map = a.hair; } stilen(U, look); U.iris.value.set(look.eye); U.hair.value.set(look.hair);
    const skeleton = new THREE.Skeleton(a.names.map(n => this.nodes[n]), a.inverses); const old = this.meshes, was = this.lod; this.meshes = []; for (const k in this.kit || {}) for (const q of this.kit[k]) q.bind(skeleton, new THREE.Matrix4());
    for (const [mat, main] of [[this.mat, true], [this.auraMat, false], [this.inkMat, false]]) { const m = new THREE.SkinnedMesh(a.geometry, mat); m.bind(skeleton, new THREE.Matrix4()); m.frustumCulled = false; m.receiveShadow = main; if (mat === this.auraMat) { m.visible = !!this.auraOn; m.renderOrder = 2; } if (mat === this.inkMat) m.visible = this.ink !== false; this.root.add(m); this.meshes.push(m); }
    if (a.map) { const m = new THREE.SkinnedMesh(a.hairGeo, this.hairMat); m.bind(skeleton, new THREE.Matrix4()); m.frustumCulled = false; m.receiveShadow = true; this.root.add(m); if (this.hairMesh) { this.root.remove(this.hairMesh); this.hairMesh.geometry.dispose(); } this.hairMesh = m; if (first) m.visible = false; if (!['faust', 'box'].includes(this.weapon) && !this.kit && !this.beute && !this.zwei) { const w = this.weapon; this.prepare([w]).then(() => { this.held = null; this.arm(w); }).catch(() => {}); } }
    const sm = this.shade = new THREE.SkinnedMesh(a.low, SHADE); sm.bind(skeleton, new THREE.Matrix4()); sm.frustumCulled = false; sm.castShadow = true; this.root.add(sm); this.meshes.push(sm); this.lod = [a.geometry, a.far]; if (this.mirror) this.root.remove(this.mirror); this.root.add(this.mirror = Spiegel.mesh(a.far, skeleton));
    for (const m of old) { this.root.remove(m); } if (old[0]) { for (const g of was) g.dispose(); old[3].geometry.dispose(); old[0].skeleton.dispose(); } if (first) { this.first = this.fresh = true; this.meshes[0].visible = this.meshes[2].visible = this.shade.visible = false; }
  }
  // Aufgehobene Waffe in die Hand geben oder wegnehmen. Die Formen werden vorab gebaut, damit es im Kampf nicht ruckelt.
  async prepare(kinds) { if (this.kit && kinds.every(k => k in this.kit)) return; await this.ready; return this.laden_(kinds); }
  async laden_(kinds) { const m = this.meshes[0]; kinds = kinds.filter(k => k !== 'faust' && k !== 'box' && !(this.kit && k in this.kit)); if (!m || this.gone) return; const K = this.kit ||= {}; for (const k of kinds) K[k] = []; const ix = Object.keys(this.nodes).length && m.skeleton.bones.indexOf(this.nodes.wp), bind = m.skeleton.boneInverses[ix].clone().invert(); for (const k of kinds) { const g = await loadWeapon(k, this.look, bind, ix); if (this.gone) return; K[k] = [this.mat, this.inkMat].map(mat => { const q = new THREE.SkinnedMesh(g, mat); q.bind(m.skeleton, new THREE.Matrix4()); q.frustumCulled = false; q.visible = false; q.castShadow = mat === this.mat; this.root.add(q); return q; }); } this.zeig(); }
  form(id) { let g = this.formen[id]; if (!g) { this.nodes.wp.add(g = this.formen[id] = beuteWaffe(id)); g.visible = false; } return g; }
  arm(kind, id = '') {
    if (this.held === kind + id) return; this.held = kind + id; this.weapon = kind; this.beute = id; this.ik = 0; this.trail.pts.length = 0; if (id) this.form(id); this.zeig();
    if (this.trailCol) this.trailCol.set(id ? waffeVon(id).farbe : '#' + this.elColor.getHexString()).lerp(new THREE.Color('#fff'), .35);
    if (this.w0 !== 'bogen' || !this.wpR) return; const bow = kind === 'bogen'; if (this.string) { this.string.visible = bow && this.root.visible; this.nock.visible = false; } const [par, at] = bow ? ['handL', [0, -.088, .018]] : this.wpR; this.nodes.wp.position.set(...at); this.nodes[par].add(this.nodes.wp); // der Bogen liegt links, alles andere rechts
  }
  zeig() { const da = !this.fresh && !this.first; for (const k in this.kit || {}) for (const q of this.kit[k]) q.visible = da && k === this.weapon && !this.beute; for (const k in this.formen) this.formen[k].visible = da && k === this.beute; }
  // Gedränge (Kiez-Rumble): eine dritte, noch sparsamere Form, vorab gebaut. Boxer Rito behält seine zweite.
  leicht() { const g = this.lod?.[1]; if (!g || this.lod[2] || this.hairMesh) return; const q = new THREE.BufferGeometry(), A = g.attributes, [p, n, h, m] = ['position', 'normal', 'aHead', 'aMat'].map(k => A[k].array); for (const k in A) q.setAttribute(k, A[k]); q.setIndex(new THREE.BufferAttribute(cluster(p, n, h, m, g.index.array, .036, .012), 1)); this.lod[2] = q; }
  // Weit weg genügt die sparsame Form. Kleine Totzone gegen Flackern.
  detail(px, voll = false) { if (!this.lod) return; const far = this.isFar ? px < 560 : px < 480; this.isFar = far; for (const k of [0, 1, 2]) this.meshes[k].geometry = far && voll && this.lod[2] || this.lod[far || k > 0 ? 1 : 0]; } // die Umrisslinie kommt mit der sparsamen Form aus
  dispose() { this.gone = true; for (const g of Object.values(this.formen)) for (const m of g.children) m.material.dispose(); if (this.hairMesh) { this.hairMesh.geometry.dispose(); this.hairMat.dispose(); } for (const o of [this.root, this.trailMesh, this.string, this.nock]) if (o) this.scene.remove(o); if (this.meshes[0]) { for (const g of [...this.lod, this.shade.geometry, ...Object.values(this.kit || {}).map(q => q[0].geometry)]) g.dispose(); this.meshes[0].skeleton.dispose(); } this.trailMesh.geometry.dispose(); this.mat.dispose(); this.inkMat.dispose(); this.auraMat.dispose(); }
  show(on) { this.root.visible = on; if (this.string) this.string.visible = on && this.weapon === 'bogen'; if (!on) { this.trailMesh.visible = false; if (this.nock) this.nock.visible = false; } }
  // Farbe der Aura: Element, freigeschaltete Aura aus dem Editor oder Rot im Wutmodus
  aura(on, left, time, rage, stark = false) {
    on = !!on; if (this.auraOn !== on) { this.auraOn = on; if (this.meshes[1]) this.meshes[1].visible = on; } if (!on) return; const c = this.auraMat.color, a = this.look.aura;
    if (rage) c.set('#ff2f1f'); else if (a === 'gold') c.set('#ffb81f'); else if (a === 'eis') c.set('#8fe6ff'); else if (a === 'gift') c.set('#7dff3a'); else if (a === 'regenbogen') c.setHSL(time * .5 % 1, 1, .5); else if (a === 'sterne') c.setHSL(.6 + Math.sin(time * 3) * .08, .9, .6 + Math.sin(time * 17) * .15); else c.copy(this.elColor);
    this.auraMat.opacity = left < 90 && Math.floor(left / 8) % 2 ? .15 : Math.min(.95, .5 + Math.min(25, this.rang || 0) * .012 + Math.sin(time * 11) * .2 + (stark ? .25 : 0));
  }
  // Kampfschaden: 0 = heil, 1 = zerfetzt. Im Match bleibt der schlimmste Stand, im Training heilt er mit
  hurt(loss, keep) { this.wear = keep ? Math.max(this.wear, loss) : loss; }
  hitFlash(power) { this.flash = Math.min(1, .45 + power * .045); }
  // Getroffen: Reaktion passend zum Schlag. a = Figur des Angreifers. Die Seite hängt davon ab, wie beide gerade gespiegelt sind.
  struck(move, power, a) { const r = reactionOf(move); this.loc.hit = { kind: r.kind, turn: r.turn * a.flip * this.flip, force: Math.min(1.15, .72 + power * .035) }; }
  // Selbst getroffen: Faust bleibt am Trefferpunkt, der Körper drückt nach
  landed(p, power) { if (p) this.strike.land(p); this.motion.drive(power, 0); }

  // f = Zustand, p = zwischen zwei Schritten geglättete Position, dt = Sekunden, shake = Zittern beim Trefferstopp
  // camYaw = Blickrichtung der Kamera: die Figur steht spiegelverkehrt, wenn man sonst nur ihren Rücken sähe
  // fin = Waffe, deren Waffen-Spezial gerade als Szene läuft, mit ! davor = ihr Finisher, sonst null
  update(f, p, sub, time, dt, shake, camYaw, el, level = 2, fin = null) {
    if (f.roll && ROLLT.has(f.state)) { f = { ...f, state: 'roller' }; p = { x: p.x, y: p.y + DECK, z: p.z }; } const weg = f.state === 'roller' ? .001 : 1; if (this.nodes.wp.scale.x !== weg) this.nodes.wp.scale.setScalar(weg); // Waffe steckt weg, solange beide Hände am Lenker sind
    const key = f.state + (f.move || '') + (f.state === 'shoot' ? f.shot : ''), L = this.loc; L.el = el; L.level = level; L.kill = fin?.[0] === '!' ? fin.slice(1) : ''; L.fin = L.kill || fin; L.pose = this.look.pose; L.art = this.look.art; L.auf = this.look.auftritt; L.crew = this.look.crew;
    const speed = Math.hypot(f.vx, f.vz) || 1e-6, k = 1 - Math.exp(-dt * 12), slow = Math.min(1, speed / .03);
    L.f += ((f.vx * f.fx + f.vz * f.fz) / speed * slow - L.f) * k; L.l += ((f.vx * -f.fz + f.vz * f.fx) / speed * slow * this.flip - L.l) * k;
    if (f.state === 'walk') this.walk += dt * 60 * speed * (L.f < -.3 ? -1 : 1); else if (f.state === 'run') { this.walk += dt * 60 * speed * Math.min(1, (.075 / speed) ** .85); } L.v = (L.v || 0) + ((f.state === 'run' ? Math.max(0, Math.min(1, (speed - .085) / .09)) : 0) - (L.v || 0)) * k; /* schnell = lange Schritte statt schneller Beine */
    const target = poseFor(f, poseTime(f, f.sf + sub), time, this.walk, L), c = this.cur;
    const Mo = this.motion, fresh = key !== this.key || f.sf + sub < this.lastT - 2; if (fresh) { if (['hit', 'airhit', 'bstun'].includes(f.state) && dt < .2) Mo.jolt(f.state === 'bstun' ? 3 : 4 + (f.stun || 20) * .28, f.hitLevel !== 'low'); this.key = key; }
    this.lastT = f.sf + sub; Mo.blend(this.pose ||= new Float32Array(SIZE), target, fresh, blendTime(f.state), this.first ? 9 : dt); c.set(this.pose); Mo.sway(c, f, L, this.first ? 9 : dt);

    // Sichtbarer Fortschritt: mit dem Level steht er aufrechter und ruhiger, ab Level 10 trägt er Narben (abschaltbar)
    const lv = this.rang || 0; if (lv > 3 && UPRIGHT.has(f.state)) { const h = Math.min(1, (lv - 3) / 15); c[J.sp + 2] += 3 * h; c[J.ch + 2] += 5 * h; c[J.hd + 2] -= 5 * h; } this.mat.userData.narbe.value = lv >= 10 && this.look.narbe !== 0 && !this.look.crew ? Math.min(1, .55 + (lv - 10) * .05) : 0;
    const yaw = Math.atan2(-f.fz, f.fx); if (this.yaw === null) this.yaw = yaw;
    this.yaw += wrap(yaw - this.yaw) * (1 - Math.exp(-dt * (f.state === 'attack' ? 30 : 15)));
    const side = Math.sin(this.yaw) * Math.sin(camYaw) + Math.cos(this.yaw) * Math.cos(camYaw); // > 0: Brust zur Kamera
    if (!this.rag.busy && !['airhit', 'down', 'ko'].includes(f.state) && side * this.flip < (CAN_FLIP.has(f.state) ? -.05 : -.45)) this.flip *= -1;

    this.root.position.set(p.x + f.fx * c[OX] + Math.cos(camYaw) * shake, 0, p.z + f.fz * c[OX] - Math.sin(camYaw) * shake);
    this.root.rotation.y = this.yaw; this.root.scale.set(this.tall, this.tall, this.tall * this.flip); this.mat.userData.stil.value.w = this.flip; this.body.rotation.set(0, (c[RY] + (f.spin || 0)) * RAD, 0);
    for (const n in J) { const i = J[n]; this.nodes[n].rotation.set(c[i] * RAD, c[i + 1] * RAD, c[i + 2] * RAD); }
    this.nodes.handL.rotation.set(0, 0, 0); this.nodes.handR.rotation.set(0, 0, 0);
    this.nodes.tail.rotation.set(0, 0, -.1 - Math.min(.9, speed * 9) * (f.state === 'run' || f.state === 'fly' ? 1 : .4) + Math.sin(time * 5.2) * .07 - f.vy * 3);

    this.body.position.y = 0; this.root.updateMatrixWorld(true);
    let min = 9; for (const [n, off, r] of GROUND) min = Math.min(min, this.v.set(off[0], n[0] === 'a' ? -this.len.ankle : off[1], off[2]).applyMatrix4(this.nodes[n].matrixWorld).y - r);
    this.lift = (this.lift || 0) + ((f.state === 'run' ? runLift(this.walk) * (1 + L.v * .9) : 0) - (this.lift || 0)) * (1 - Math.exp(-dt * 25)); this.body.position.set(0, (p.y - min) / this.tall + this.lift + (f.state === 'flip' ? flipLift(f, f.sf + sub) : sideLift(f, f.sf + sub)), 0); this.tilt = (this.tilt || 0) + ((f.tilt || 0) - (this.tilt || 0)) * (1 - Math.exp(-dt * 16)); if (this.tilt > .5) { const w = this.tilt * RAD, b = this.body; b.rotation.z = w; b.position.set(min / this.tall * Math.sin(w), (p.y - min * Math.cos(w)) / this.tall, 0); } /* läuft an einem Riesen hoch */ if (f.sprung) this.body.position.y += f.sprung / this.tall; if (f.salto) { const w = f.salto * RAD, b = this.body, h = .95; b.rotation.z = w; b.position.x += h * Math.sin(w); b.position.y += h * (1 - Math.cos(w)); } /* Schlusshieb */ this.root.updateMatrixWorld(true);
    const step = this.first ? 9 : dt; this.first = false; Mo.legs(this, f, p, step); Mo.gaze(this, f, step); this.rag.update(this, f, p, f.sf + sub, step); this.strike.update(this, f, this.aim, f.sf + sub); if (!this.ohneKoerper) { this.koerper.loesen(this); this.koerper.waffe(this, step); }
    if (this.fresh) { this.fresh = false; this.zeig(); if (this.hairMesh) this.hairMesh.visible = true; this.meshes[0].visible = this.shade.visible = true; this.meshes[2].visible = this.ink !== false; } // erst zeigen, wenn die Haltung einmal berechnet ist
    this.wehen(dt); this.secondHand(f, dt); this.weaponTrail(f, dt, f.sf + sub); this.limbTrail(dt, f.sf + sub, camYaw);

    this.mat.userData.dmg.value += (this.wear - this.mat.userData.dmg.value) * (dt > .5 ? 1 : 1 - Math.exp(-dt * 8)); this.mimic(f, sub, time, dt);
    this.flash = Math.max(0, this.flash - dt * 6.5); this.mat.userData.flash.value = this.flash; this.mat.userData.pulse.value = .85 + Math.sin(time * 3.4) * .2 + (f.energy >= 100 ? .5 : 0) + (f.power > 0 ? .8 : 0);
  }
  // Stoff schwingt der Hüfte hinterher: drei Federn, Ergebnis geht als eine Zahl je Achse an den Grafikchip
  wehen(dt) {
    const W = this.weh ||= { s: [[0, 0], [0, 0], [0, 0]], p: new THREE.Vector3(), z: 0 }, U = this.mat.userData.weh.value, E = this.nodes.pel.matrixWorld.elements; v1.set(E[12], E[13], E[14]); if (dt <= 0) return; v2.copy(W.p).sub(v1).divideScalar(dt); W.p.copy(v1); const v = v2.length(); if (dt > .2 || v > 14) { for (const s of W.s) s[0] = s[1] = 0; U.set(0, 0, 0, 0); return; } // Sprung im Bild: nichts nachziehen
    v2.multiplyScalar(Math.min(1, 5 / (v || 1)) * .02).applyMatrix3(m3.setFromMatrix4(m1.copy(this.root.matrixWorld).invert()));
    const S = this.motion; U.x = S.spring(W.s[0], v2.x, 13, .24, dt); U.y = S.spring(W.s[1], v2.y * .7, 13, .3, dt); U.z = S.spring(W.s[2], v2.z, 13, .24, dt); U.w = W.z = (W.z + dt * (6 + Math.min(8, v * 2.5))) % 628.318;
  }
  // Mimik: böser Blick im Kampf, Schreien beim Schlag, verzerrtes Gesicht bei Treffern
  mimic(f, sub, time, dt) {
    const S = f.state, t = f.sf + sub, u = this.mat.userData, F = u.face.value, M = u.mouth.value, L = this.look, seedT = time + (this.nodes.pel.id % 7) * .6, blink = dt < .5 && seedT % 3.4 < .13 ? 1 : 0; /* dt groß = Standbild, dort nie blinzeln */ let a = .8, p = 0, c = blink, o = 0, cl = 1, k = 14;
    if (L.crew) { a = L.crew === 'schiri' ? .3 : 0; if (f.talk) { o = .18 + .4 * Math.abs(Math.sin(time * 9.5) * Math.sin(time * 4.1)); cl = .0; k = 30; } else if (S === 'stunt') { o = .6; cl = 0; a = .1; } } else if (S === 'hero' || S === 'idle0') a = [.75, .45, .2][L.smile] ?? .5; else if (S === 'win') { a = 0; o = L.pose === 'verbeugen' ? 0 : .55; cl = .0; c = blink; }
    else if (S === 'attack' || S === 'throwA' || S === 'shoot') { a = 1; const big = S === 'throwA' || f.move && /hook|spin|high|air|upper|throw/.test(f.move); o = t > 3 && t < 22 ? big ? .8 : .42 : .2; cl = big ? 0 : 1; k = 24; }
    else if (S === 'sign') { a = 1; o = t % 13 < 7 ? .5 : .1; } else if (S === 'cineA' || S === 'duel') { a = 1; o = S === 'duel' || t > 26 && t < 116 ? .85 : .3; cl = o > .5 ? 0 : 1; }
    else if (['hit', 'airhit', 'cineD', 'held'].includes(S)) { a = .2; p = 1; c = S === 'cineD' && t % 40 > 26 ? .25 : .92; o = f.hitLevel === 'low' || S === 'held' ? .45 : .8; cl = o < .6 ? 1 : 0; k = 40; }
    else if (S === 'block' || S === 'bstun') { a = 1; o = S === 'bstun' ? .5 : .2; c = Math.max(c, S === 'bstun' ? .5 : .2); }
    else if (S === 'broken') { a = 0; p = .7; c = .45 + Math.sin(time * 6) * .2; o = .5; cl = 0; } else if (S === 'ko' || S === 'down') { a = 0; p = .55; c = 1; o = .35; cl = 0; }
    if (!L.crew && f.talk) { o = .16 + .36 * Math.abs(Math.sin(time * 9.5) * Math.sin(time * 4.1)); cl = 0; k = 30; } if (f.fear) { a = 0; p = .35; c = blink; o = .6; cl = 0; }
    if (f.rage > 0 && !p) { a = 1.15; o = Math.max(o, .35); }
    if (dt > .5) k = 99; const e = 1 - Math.exp(-dt * k), set = (i, v) => F.setComponent(i, F.getComponent(i) + (v - F.getComponent(i)) * e); set(0, a); set(1, p); F.z += (c - F.z) * (1 - Math.exp(-dt * Math.max(k, 34))); set(3, o); const sm = [0, .55, 1][L.smile] ?? 0; M.x = .0095 * sm; M.y = .0215 + .007 * sm; M.z += (cl - M.z) * e; u.gaze.value.set(Math.sin(seedT * .7) > .92 ? .12 : 0, 0);
  }
  // Zweite Hand an die Waffe legen (zwei Gelenke, Lösung über den Kosinussatz), beim Bogen die Sehne ziehen
  secondHand(f, dt) {
    const { up: UP, fore: FORE } = this.len, w = this.weapon, bow = w === 'bogen', fin = f.state === 'cineA' && this.loc.fin, want = (bow || GRIP[w] !== undefined) ? fin && !bow ? 1 : gripFor(f) : 0, shotAt = this.loc.kill && fin ? bow && f.sf > 62 && f.sf < 96 ? 96 : 0 : fin && bow ? FINALES.bogen.hits.find(h => f.sf >= h - 9 && f.sf < h) ?? (f.sf >= 100 && f.sf < 110 ? 110 : 0) : 0, N = this.nodes; this.ik += (want - this.ik) * (1 - Math.exp(-dt * 22)); if (dt > .5) this.ik = want;
    if (bow && this.string) {
      const pulling = (f.state === 'shoot' && f.shot === 'arrow' && f.sf < 17) || (f.state === 'attack' && MOVES_HOOK(f) && f.sf < 13) || f.state === 'shoot' && f.shot === 'blast' && f.sf > 9 && f.sf < SHOTS.blast.at || shotAt > 0, goal = pulling ? shotAt && this.loc.kill ? Math.min(1, (f.sf - 62) / 18) : Math.min(1, (shotAt ? f.sf - shotAt + 9 : f.shot === 'blast' && f.state === 'shoot' ? f.sf - 9 : f.sf) / (shotAt || f.state === 'shoot' && f.shot === 'blast' ? 7 : 11)) : 0; this.draw = pulling ? goal : Math.max(0, this.draw - dt * 14);
      const P = this.string.geometry.attributes.position; v1.set(.735, .125, 0).applyMatrix4(N.wp.matrixWorld).toArray(P.array, 0); v2.set(0, .15 + this.draw * .42, 0).applyMatrix4(N.wp.matrixWorld).toArray(P.array, 3); v1.set(-.735, .125, 0).applyMatrix4(N.wp.matrixWorld).toArray(P.array, 6); P.needsUpdate = true;
      this.nock.visible = pulling && this.root.visible; if (pulling) { this.nock.position.copy(v2); v3.set(0, -.2, 0).applyMatrix4(N.wp.matrixWorld).sub(v2).normalize(); this.nock.quaternion.setFromUnitVectors(v4.set(1, 0, 0), v3); }
    }
    const amount = bow ? Math.max(this.ik, shotAt ? 1 : 0) * Math.min(1, this.draw * 3) : this.ik; if (amount < .02) return;
    const [S, E, H] = bow ? [N.sr, N.er, N.handR] : [N.sl, N.el, N.handL], alt = [S, E, H].map((n, i) => ALT[i].copy(n.quaternion)), inv = m1.copy(N.ch.matrixWorld).invert();
    const grip = (bow ? v1.set(0, .15 + this.draw * .42, 0) : v1.set(GRIP[w] * (this.look.figur === 'boxer' ? 1.22 : 1), 0, 0)).applyMatrix4(N.wp.matrixWorld).applyMatrix4(inv), axis = v2.set(1, 0, 0).transformDirection(m2.multiplyMatrices(inv, N.wp.matrixWorld)), from = v3.copy(S.position);
    const dir = v4.copy(grip).sub(from), full = dir.length(); dir.normalize(); const d = Math.min(UP + FORE - .004, Math.max(.12, full - HAND * .8));
    const cos = Math.min(1, Math.max(-1, (UP * UP + d * d - FORE * FORE) / (2 * UP * d))), sin = Math.sqrt(1 - cos * cos), pole = new THREE.Vector3(-.35, -.8, bow ? .9 : -.7); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const u = dir.clone().multiplyScalar(cos).addScaledVector(pole, sin), elbow = from.clone().addScaledVector(u, UP), wrist = from.clone().addScaledVector(dir, d), fd = wrist.sub(elbow).normalize();
    q1.setFromUnitVectors(DOWN, u); S.quaternion.slerp(q1, amount); q2.copy(q1).invert(); E.quaternion.slerp(new THREE.Quaternion().setFromUnitVectors(DOWN, fd.clone().applyQuaternion(q2)), amount);
    // Hand so drehen, dass die Finger um den Schaft greifen
    if (!bow) { const X = axis.clone(), Y = fd.clone().negate().addScaledVector(X, fd.dot(X)).normalize(), Z = X.clone().cross(Y), q = new THREE.Quaternion().setFromRotationMatrix(mr.makeBasis(X, Y, Z)); const parent = q1.clone().multiply(new THREE.Quaternion().setFromUnitVectors(DOWN, fd.clone().applyQuaternion(q2))); H.quaternion.slerp(parent.invert().multiply(q), amount * .85); }
    S.updateMatrixWorld(true); if (!this.ohneKoerper) this.koerper.greifen(this, bow ? 1 : 0, alt, dt);
  }
  // Leuchtspur hinter Faust und Fuß: ein Band, das immer zur Kamera zeigt. Harte Schläge ziehen eine breitere Spur.
  limbTrail(dt, t, camYaw) {
    const S = this.strike, P = S.pts, live = S.limb && S.live; if (live && S.limb !== S.was) { P.length = 0; S.was = S.limb; } if (live && t !== S.at) { S.at = t; const foot = S.limb === 'ar'; P.unshift(v1.set(foot ? .08 : 0, foot ? -.05 : -.09, 0).applyMatrix4(this.nodes[S.limb].matrixWorld).toArray()); if (P.length > 8) P.length = 8; }
    S.on = live ? 1 : Math.max(0, S.on - dt * 6); if (S.on <= 0 || dt <= 0 || P.length < 3) { if (S.on <= 0) P.length = 0; return; }
    const A = this.trailMesh.geometry.attributes.position, C = this.trailMesh.geometry.attributes.color, n = this.trail.n, M = P.length, c = this.trailCol, pt = i => P[Math.max(0, Math.min(M - 1, i))], cr = (a, b, d, e, u) => .5 * (2 * b + (d - a) * u + (2 * a - 5 * b + 4 * d - e) * u * u + (3 * b - a - 3 * d + e) * u * u * u), rad = (S.limb === 'ar' ? .1 : .075) * (S.power > .9 ? 1.35 : 1), at = (g, o) => { const k = Math.floor(g), u = g - k; return o.set(cr(pt(k - 1)[0], pt(k)[0], pt(k + 1)[0], pt(k + 2)[0], u), cr(pt(k - 1)[1], pt(k)[1], pt(k + 1)[1], pt(k + 2)[1], u), cr(pt(k - 1)[2], pt(k)[2], pt(k + 1)[2], pt(k + 2)[2], u)); };
    v4.set(Math.sin(camYaw), 0, Math.cos(camYaw)); const run = Math.min(1, Math.hypot(P[0][0] - P[M - 1][0], P[0][1] - P[M - 1][1], P[0][2] - P[M - 1][2]) / .35); // steht die Faust still, verschwindet die Spur
    for (let i = 0; i < n; i++) { const g = i / (n - 1) * (M - 1), al = S.on * run * Math.min(1, (i + .2) / 4) * (1 - i / (n - 1)) ** 1.4 * (S.power > .9 ? .62 : .34), r = rad * (1 - i / (n - 1) * .75) * Math.min(1, (i + .3) / 3.5); at(g, v1); at(Math.min(M - 1.001, g + .7), v2); at(Math.max(0, g - .7), v3); v3.sub(v2).cross(v4); const l = v3.length(); v3.multiplyScalar(l > 1e-4 ? r / l : 0);
      A.setXYZ(i * 2, v1.x - v3.x, v1.y - v3.y, v1.z - v3.z); A.setXYZ(i * 2 + 1, v1.x + v3.x, v1.y + v3.y, v1.z + v3.z); C.setXYZ(i * 2, c.r * al * .25, c.g * al * .25, c.b * al * .25); C.setXYZ(i * 2 + 1, c.r * al, c.g * al, c.b * al); }
    A.needsUpdate = C.needsUpdate = true; this.trailMesh.visible = this.root.visible;
  }
  weaponTrail(f, dt, t) {
    const T = this.trail, e = EDGE[this.weapon], on = e && (f.state === 'attack' && (f.move.includes('_') || MOVES[f.move].cost) && f.sf > 2 || f.state === 'cineA' && !!this.loc.fin), still = on && t === T.at; T.at = t; T.on = on ? 1 : Math.max(0, T.on - dt * 7);
    if (!e || T.on <= 0 || dt <= 0) { if (T.pts.length && T.on <= 0) T.pts.length = 0; this.trailMesh.visible = false; return; }
    if (!still) T.pts.unshift([v1.set(e[0], 0, 0).applyMatrix4(this.nodes.wp.matrixWorld).toArray(), v2.set(e[1], 0, 0).applyMatrix4(this.nodes.wp.matrixWorld).toArray()]); T.pts.length = Math.min(T.pts.length, 9);
    if (!T.pts.length) { this.trailMesh.visible = false; return; }
    const P = this.trailMesh.geometry.attributes.position, C = this.trailMesh.geometry.attributes.color, c = this.trailCol;
    // Zwischen den gemerkten Punkten rund verbinden (Catmull-Rom)
    const M = T.pts.length, pt = i => T.pts[Math.max(0, Math.min(M - 1, i))], cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    for (let i = 0; i < T.n; i++) {
      const u = i / (T.n - 1) * (M - 1), k = Math.floor(u), t = u - k, al = T.on * (1 - i / (T.n - 1)) ** 1.6 * .5;
      for (const [j, m] of [[0, .12], [1, 1]]) for (let x = 0; x < 3; x++) { P.array[i * 6 + j * 3 + x] = cr(pt(k - 1)[j][x], pt(k)[j][x], pt(k + 1)[j][x], pt(k + 2)[j][x], t); C.array[i * 6 + j * 3 + x] = [c.r, c.g, c.b][x] * al * m; }
    }
    P.needsUpdate = C.needsUpdate = true; this.trailMesh.visible = this.root.visible;
  }
  get limbs() { return { handL: this.nodes.handL, handR: this.nodes.handR }; }
  limbPosition(name, out) { return out.set(0, -.08, 0).applyMatrix4((this.nodes[name] || this.nodes.handR).matrixWorld); }
}
const UPRIGHT = new Set(['idle', 'idle0', 'walk', 'hero', 'win']);
const MOVES_HOOK = f => f.move === 'bogen_hook';
