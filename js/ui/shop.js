// Shop und Geschenke: Taler gibt es nur im Spiel, zu kaufen gibt es nur Aussehen, nie Stärke.
// Antippen = Anprobe an der Figur links, erst der große Knopf kauft oder zieht an.
import { EXTRAS } from '../data/extras.js';
import { FIGHTERS, SLOTS } from '../data/fighters.js';
import { OPTIONS, DEFAULT_LOOK, cleanLook, fitsSex } from '../data/looks.js';
import { ELEMENTS } from '../data/elements.js';
import { wallet, owns, buy, store, openGift } from '../data/profile.js';
const $ = id => document.getElementById(id), el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; };
const TABS = { outfit: ['👕', 'Kleidung'], hat: ['🧢', 'Kopf'], muster: ['🎨', 'Stoffe'], pose: ['💪', 'Pose'], aura: ['🌟', 'Aura'], spark: ['💥', 'Treffer'] };
const HINT = { outfit: 'Kleidung für deinen Kämpfer.', hat: 'Für den Kopf.', muster: 'Besondere Muster und Stoffe. Sie passen auf jedes Outfit.', pose: 'So feierst du nach einem Sieg.', aura: 'Leuchtet, wenn du die Dose geholt hast.', spark: 'So sprühen die Funken, wenn du triffst.' };

const tabOf = key => key.startsWith('stoff:') ? 'muster' : key.split(':')[0];
export class Shop {
  // o: cfg, view, sound, zoom(k), portrait(look), state(), edit(slot), worn(slot)
  constructor(o) {
    this.o = o; this.tab = 'outfit'; this.pick = null; this.pics = new Map();
    for (const [k, [icon, name]] of Object.entries(TABS)) { const b = el('button', '', `${icon} ${name}`); b.dataset.tab = k; b.onclick = () => { this.open(k); }; $('stabs').append(b); }
    $('sbuy').onclick = () => this.act(); $('sgift').onclick = () => this.gift(); $('giftok').onclick = () => this.giftNext(); $('giftwear').onclick = () => { this.wear(this.got); this.giftNext(); }; $('giftbox').onclick = () => this.unpack();
  }
  // Wer trägt es? Der gewählte eigene Kämpfer, sonst der erste eigene
  get slot() { const id = this.o.cfg.p1.id; return SLOTS.includes(id) && FIGHTERS[id] ? id : SLOTS.find(k => FIGHTERS[k]) || null; }
  fits(key) { const f = FIGHTERS[this.slot]; return !!f && !(f.look.figur && /^(outfit|hat|muster|stoff):/.test(key)) && fitsSex(...key.split(':'), f.look.sex); } // der Boxer hat feste Kleidung
  screen(name) { clearInterval(this.demo); $('hcoins').textContent = wallet.coins; $('hgift').hidden = !wallet.gifts; if (name === 'shop') this.open(this.tab); }
  open(tab) {
    this.tab = tab; const all = Object.keys(EXTRAS).filter(k => tabOf(k) === tab); this.pick = all.find(k => !owns(k)) || all[0]; $('stabs').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === tab)); $('shint').textContent = HINT[tab];
    $('scards').replaceChildren(...all.map(k => this.card(k))); this.o.zoom(tab === 'hat' ? 'gesicht' : 'ganz'); this.draw(); this.show();
  }
  base() { const f = FIGHTERS[this.slot || this.o.cfg.p1.id]; return f.look.figur && ['outfit', 'hat', 'muster'].includes(this.tab) ? DEFAULT_LOOK : f.look; }
  look(key) { const [k, v] = key.split(':'); return cleanLook({ ...this.base(), ...(fitsSex(k, v) ? {} : { sex: 'f' }), ...(k === 'outfit' ? { hose: '', schuhe: '' } : {}), ...(EXTRAS[key].set ? { hat: EXTRAS[key].set } : {}), [k]: v }); }
  card(key) {
    const x = EXTRAS[key], b = el('button', 'sc'), i = el('div', 'si', x.icon || ''); b.dataset.key = key; if (x.bg) i.style.background = x.bg;
    if (!x.icon && !x.bg) { const img = el('img'), L = this.look(key), id = JSON.stringify(L); img.alt = ''; i.append(img); if (this.pics.has(id)) img.src = this.pics.get(id); else { img.style.visibility = 'hidden'; this.o.portrait(L).then(src => { this.pics.set(id, src); img.src = src; img.style.visibility = ''; }).catch(() => {}); } }
    b.append(i, el('b', '', x.name), el('span')); b.onclick = () => { this.pick = key; this.draw(); this.show(); }; return b;
  }
  worn(key) { const [k, v] = key.split(':'); return this.fits(key) && FIGHTERS[this.slot].look[k] === v; }
  draw() { // Preise, Kontostand und der große Knopf
    $('scoins').textContent = $('hcoins').textContent = wallet.coins; $('sgift').hidden = $('hgift').hidden = !wallet.gifts; $('sgift').textContent = wallet.gifts > 1 ? `🎁 ${wallet.gifts} Geschenke öffnen` : '🎁 Geschenk öffnen';
    $('scards').querySelectorAll('button').forEach(b => { const k = b.dataset.key, x = EXTRAS[k], s = b.querySelector('span'); b.setAttribute('aria-pressed', k === this.pick); b.classList.toggle('own', owns(k)); s.className = owns(k) || x.gate ? '' : 'coin'; s.textContent = this.worn(k) ? '✓ an' : owns(k) ? '✓' : x.gate ? '🔒' : x.price; });
    const k = this.pick, x = EXTRAS[k], B = $('sbuy'), I = $('sinfo'), f = FIGHTERS[this.slot]; B.disabled = false; I.textContent = '';
    if (!owns(k)) { const miss = x.price - wallet.coins; if (x.gate) { B.disabled = true; B.textContent = 'Gesperrt'; I.textContent = `Gibt es für: ${x.info}`; } else if (miss > 0) { B.disabled = true; B.textContent = `Noch ${miss} Taler`; I.textContent = 'Taler gibt es für jeden Kampf, für Aufgaben und in Geschenken.'; } else { B.textContent = `Kaufen: ${x.price}`; if (x.set) I.textContent = 'Mit passender Kopfbedeckung.'; } if (f && !f.look.figur && !this.fits(k)) I.textContent += ' Nur für Kämpferinnen.'; }
    else if (!f) { B.textContent = 'Kämpfer erstellen'; I.textContent = 'Das trägt nur ein eigener Kämpfer.'; }
    else if (!this.fits(k)) { B.disabled = true; B.textContent = 'Passt nicht'; I.textContent = f.look.figur ? `${f.name} ist der Boxer, seine Kleidung ist fest.` : `Nur für Kämpferinnen. ${f.name} ist ein Mann.`; }
    else { B.textContent = this.worn(k) ? 'Ausziehen' : 'Anziehen'; I.textContent = `Für ${f.name}`; if (['pose', 'aura', 'spark'].includes(this.tab)) B.textContent = this.worn(k) ? 'Ausschalten' : 'Benutzen'; }
  }
  show() { // Anprobe
    const { view, state } = this.o; clearInterval(this.demo); if (!view.menu) return; view.menu.look = this.look(this.pick); view.menu.pose = this.tab === 'pose'; view.menu.aura = this.tab === 'aura';
    if (this.tab === 'spark') { const kind = this.pick.split(':')[1], bang = () => { if (document.hidden || !$('gift').hidden) return; const f = state().f[0]; view.fx.hit({ x: f.x + view.fx.rx * .55, y: 1.25, z: f.z + view.fx.rz * .55, power: 11, kind: 'schau' }, { fx: view.fx.rx, fz: view.fx.rz }, ELEMENTS.fire, kind); }; bang(); this.demo = setInterval(bang, 900); }
  }
  act() {
    const k = this.pick; if (!owns(k)) { if (!buy(k)) return; this.o.sound.play({ type: 'level' }); if (this.fits(k)) this.wear(k); this.draw(); return; }
    if (!this.slot) { this.o.edit(SLOTS[0]); return; } if (!this.fits(k)) return; this.o.sound.play({ type: 'ui' }); this.wear(k, this.worn(k)); this.draw();
  }
  wear(key, off) { const [k, v] = key.split(':'), id = this.slot; if (!this.fits(key)) return; const L = FIGHTERS[id].look, set = EXTRAS[key].set; FIGHTERS[id].look = cleanLook({ ...L, ...(set && (!off || L.hat === set) ? { hat: off ? '' : set } : {}), ...(k === 'outfit' ? { hose: '', schuhe: '' } : {}), [k]: off ? DEFAULT_LOOK[k] : v }); store(); this.o.worn(id); }

  // ---- Geschenk: erst wackelt die Kiste, ein Tipp packt aus ----
  gift(level) { if (!wallet.gifts) return; this.got = null; const G = $('gift'); G.hidden = false; G.className = ''; $('gifttitle').textContent = level ? `Level ${level}!` : 'Geschenk'; $('gifttext').textContent = 'Tippe auf die Kiste'; $('giftok').hidden = $('giftwear').hidden = true; $('gifticon').textContent = '🎁'; }
  unpack() {
    if ($('gift').className === 'open') return; const g = openGift(); if (!g) { this.giftNext(); return; } this.got = g.key || null; $('gift').className = 'open'; this.o.sound.play({ type: 'level' });
    $('gifttitle').textContent = g.key ? EXTRAS[g.key].name : `+${g.coins} Taler`; $('gifticon').textContent = g.key ? TABS[tabOf(g.key)][0] : '💰'; $('gifttext').textContent = g.key ? 'Neu für dich, jetzt im Shop' : `Du hast jetzt ${wallet.coins} Taler`;
    $('giftwear').hidden = !g.key || !this.fits(g.key); $('giftok').hidden = false; $('giftok').textContent = wallet.gifts ? 'Nächstes Geschenk' : 'Weiter';
  }
  giftNext() { if (wallet.gifts) { this.gift(); return; } $('gift').hidden = true; $('hcoins').textContent = wallet.coins; $('hgift').hidden = true; if (!$('m-shop').hidden) this.draw(); }
}
