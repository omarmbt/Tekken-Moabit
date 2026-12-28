// Menü: Titel, Kämpfer wählen, Editor, Gegner einstellen, Profil, Move-Liste. Die Auswahl bleibt auf dem Gerät gespeichert.
import { FIGHTERS, FIXED, SLOTS, TYPES } from '../data/fighters.js';
import { WEAPONS, OPTIONS } from '../data/looks.js';
import { ELEMENTS, BEATS, weakTo, effect } from '../data/elements.js';
import { RULES, cleanRules, cleanGym, ACTS } from '../sim/fight.js';
import { cleanRumble } from '../sim/rumble.js';
import { ARENAS } from '../render/arena.js';
import { ARCADE, TASK_REWARD, ALL_REWARD } from '../data/extras.js';
import { OPT, SIZES, opt, setOpt } from './settings.js';
import { wallet, daily, store, removeSlot, points, toCode, fromCode, apply } from '../data/profile.js';
import { LEVELS } from '../sim/controllers.js';
import { Editor, newSlot } from './editor.js';
import { LESSONS, DRILLS, keyChips } from './coach.js';
import { panel, mini, versus, explain } from './staerke.js';
import { powerOf, compare, edges } from '../data/power.js';
const ARTS = Object.fromEntries(OPTIONS.art), $ = id => document.getElementById(id);
const DEFAULT = { p1: { id: 'riko', el: 'fire' }, p2: { id: 'amal', el: 'water' }, level: 'medium', mode: 'match', arena: 'platz', items: true, rules: cleanRules(null) };
const list = ids => ids.map(k => ELEMENTS[k].name).join(' und ');
const PRESETS = { Blitz: { need: 1, time: 30, hp: 50 }, Normal: { need: 2, time: 60, hp: 100 }, Marathon: { need: 3, time: 99, hp: 200 } };
export const rulesText = r => `${r.need === 1 ? '1 Sieg' : r.need + ' Siege'}, ${r.time ? r.time + ' s' : 'ohne Uhr'}, ${r.hp} % Leben`;
export const ARMS = [[0, 'Nur Fäuste', 'Beide kämpfen mit ihrem Kampfstil.', '👊'], [1, 'Waffen in der Arena', 'Ihr startet mit Fäusten. Ab und zu fällt eine Waffe in die Arena, sie macht mehr Schaden und zerbricht irgendwann.', '🎁'], [2, 'Eigene Waffe', 'Jeder startet mit der Waffe aus dem Editor und behält sie.', '⚔️']];
const PRESET_ICON = { Blitz: '⚡', Normal: '⏱️', Marathon: '🏃' };
export const FACE = { still: '🧍', weak: '🙂', medium: '😐', strong: '😠', boss: '😈' }; // Gesicht je Stärke
// Arenen als Bilder zum Antippen. Liefert eine Funktion, die die gewählte markiert
export function placeCards(box, pick) {
  const L = Object.entries(ARENAS).map(([k, t]) => { const b = document.createElement('button'), i = document.createElement('img'), n = document.createElement('span'); b.type = 'button'; b.dataset.k = k; i.src = `assets/arenen/${k}.webp`; i.alt = ''; i.draggable = false; n.textContent = t; b.append(i, n); b.onclick = () => pick(k); return b; }); box.replaceChildren(...L);
  return (id, on = true) => L.forEach(b => { b.setAttribute('aria-pressed', b.dataset.k === id); b.disabled = !on; });
}
const PLAYABLE = id => [...FIXED, ...SLOTS].includes(id) && FIGHTERS[id];

export function loadSettings() {
  let o = {}; try { o = JSON.parse(localStorage.getItem('auswahl')) || {}; } catch { /* privat */ }
  const who = (a, d) => ({ id: PLAYABLE(a?.id) ? a.id : d.id, el: ELEMENTS[a?.el] ? a.el : d.el });
  return { p1: who(o.p1, DEFAULT.p1), p2: who(o.p2, DEFAULT.p2), level: LEVELS[o.level] && o.level !== 'still' ? o.level : DEFAULT.level, mode: 'match', sparring: LEVELS[o.sparring] && o.sparring !== 'still' ? o.sparring : 'medium', gym: cleanGym(o.gym), rumble: { ...cleanRumble(o.rumble), arena: ARENAS[o.rumble?.arena] ? o.rumble.arena : 'zufall' }, arena: ARENAS[o.arena] ? o.arena : 'platz', items: o.items !== false, rules: cleanRules(o.rules) };
}
const save = o => { try { localStorage.setItem('auswahl', JSON.stringify(o)); } catch { /* privat */ } };
const HINT = {
  still: 'Bewegt sich nicht. Gut, um Kombos zu üben. Gibt keine Erfahrung.', weak: 'Greift selten an und blockt kaum.', medium: 'Greift an, blockt manchmal und kann kurze Kombos.',
  strong: 'Blockt viel, weicht aus, fliegt dir nach und schießt Ki-Bomben.', boss: 'Reagiert blitzschnell und bestraft jeden Fehler. Meiste Erfahrung.',
};

export class Menu {
  // on.change(): Auswahl geändert, on.look(teil): eigene Figur verändert, on.show(screen), on.start(), on.portrait(look) -> Bild
  constructor(settings, on) {
    this.s = settings; this.on = on; this.ctx = 'npc'; this.pics = {}; this.marks = [];
    const chips = (box, items, get, set) => {
      const list = items.map(([key, text, color, icon]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; if (icon) b.dataset.i = icon; if (color) b.style.setProperty('--c', color); b.onclick = () => { set(key); this.mark(); this.changed(); }; box.append(b); return [key, b]; });
      this.marks.push(() => list.forEach(([k, b]) => b.setAttribute('aria-pressed', k === get())));
    };
    for (const p of ['p1', 'p2']) {
      chips($(p + 'el'), Object.entries(ELEMENTS).map(([k, e]) => [k, e.name, e.color, e.icon]), () => this.s[p].el, v => { this.s[p].el = v; });
      this.marks.push(() => { $(p + 'move').textContent = ELEMENTS[this.s[p].el].moves.map((m, i) => `${i + 1} ${m}`).join(' · '); });
    }
    chips($('level'), Object.entries(LEVELS).filter(([k]) => k !== 'still').map(([k, l]) => [k, l.name, '', FACE[k]]), () => this.s.level, v => { this.s.level = v; });
    const place = placeCards($('arenas'), v => { this.s.arena = v; this.mark(); this.changed(); }); this.marks.push(() => place(this.s.arena)); chips($('arms'), ARMS.map(([k, t, , i]) => [k, t, '', i]), () => this.s.rules.arms, v => { this.s.rules = { ...this.s.rules, arms: v }; });
    this.marks.push(() => {
      $('armhint').textContent = ARMS[this.s.rules.arms][2]; $('rshort').textContent = rulesText(this.s.rules); this.markPresets(this.s.rules);
      $('levelhint').textContent = HINT[this.s.level]; const id = this.s.p1.id, f = FIGHTERS[id], own = SLOTS.includes(id); $('own').hidden = !own; const foe = FIGHTERS[this.s.p2.id]; $('p1kk').replaceChildren(...panel(f)); $('p2kk').replaceChildren(...versus(f, foe), Object.assign(document.createElement('span'), { textContent: compare(powerOf(f), powerOf(foe)) + '. ' + edges(f, foe) }));
      $('p1info').textContent = ARTS[f.look.art] + (own ? `, Level ${f.level}` + (points(f) ? `, ${points(f)} Punkte frei` : '') : `, ${TYPES[id]}. ${id === 'rito' ? 'Jeder Treffer macht Rito stärker.' : 'Eigene Kämpfer steigen im Level auf.'}`);
      $('items').textContent = 'Items: ' + (this.s.items ? 'an' : 'aus'); $('p1beat').textContent = `Stark gegen ${list(BEATS[this.s.p1.el])}, schwach gegen ${list(weakTo(this.s.p1.el))}.`; const e = effect(this.s.p1.el, this.s.p2.el); $('p2beat').textContent = e > 0 ? `Dein Element ist hier stark.` : e < 0 ? `Vorsicht: Dein Element ist hier schwach.` : ''; $('qinfo').textContent = `${f.name} gegen ${FIGHTERS[this.s.p2.id].name}, ${LEVELS[this.s.level].name}`;
    });
    $('items').onclick = () => { this.s.items = !this.s.items; this.mark(); this.changed(); }; $('mode').onclick = () => this.rules(null, 'place');
    const setR = o => { const r = cleanRules({ ...this.rule(), ...o }); if (this.ruleSet) this.ruleSet(r); else { this.s.rules = r; this.mark(); this.changed(); } this.drawRules(r); };
    for (const [n, p] of Object.entries(PRESETS)) { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.dataset.i = PRESET_ICON[n]; b.dataset.preset = n; b.onclick = () => { this.ruleGet = this.ruleSet = null; setR(p); }; $('rpreset').append(b); }
    for (const [k, name] of [['need', v => v === 1 ? '1 Sieg' : v + ' Siege'], ['time', v => v ? v + ' s' : 'Ohne Uhr'], ['hp', v => v + ' %']]) for (const v of RULES[k]) { const b = document.createElement('button'); b.type = 'button'; b.textContent = name(v); b.dataset.v = v; b.onclick = () => setR({ [k]: v }); $('r' + k).append(b); }
    for (const [v, t, , i] of ARMS) { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.dataset.i = i; b.dataset.v = v; b.onclick = () => setR({ arms: v }); $('rarmsel').append(b); }
    $('rulesback').onclick = () => this.show(this.ruleBack); $('quick').onclick = () => this.on.start();
    // Einstellungen
    const O = $('opts'); for (const [k, [name, , icon]] of Object.entries(OPT)) { const b = document.createElement('button'); b.type = 'button'; b.dataset.i = icon; const draw = () => { b.textContent = `${name}: ${opt[k] ? 'an' : 'aus'}`; b.setAttribute('aria-pressed', opt[k]); }; b.onclick = () => { setOpt(k, !opt[k]); draw(); this.on.option(k); }; draw(); if (k === 'gun') b.id = 'optgun'; O.append(b); }
    const sz = $('sizes'); for (const [v, t] of SIZES) { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.setAttribute('aria-pressed', opt.size === v); b.onclick = () => { setOpt('size', v); sz.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); this.on.option('size'); }; sz.append(b); }
    this.editor = new Editor({ change: part => { this.dirty = true; this.on.look(part); }, tab: k => this.on.zoom({ gesicht: 'gesicht', haare: 'gesicht', outfit: 'koerper' }[k] || 'ganz'), done: slot => { this.pics[slot] = null; this.dirty = false; this.changed(); this.cards(); this.mark(); this.show('fighter'); } });
    $('edit').onclick = () => this.edit(this.s.p1.id); $('fdel').onclick = () => this.askDelete(this.s.p1.id); $('p1kk').onclick = $('kmore').onclick = () => this.show('kraft'); $('kedit').onclick = () => this.edit(this.s.p1.id); $('sureno').onclick = () => { $('sure').hidden = true; }; $('sure').onkeydown = e => { if (e.key === 'Escape') { e.stopPropagation(); $('sure').hidden = true; } }; $('fnext').onclick = () => this.ctx === 'lobby' ? this.on.ready() : this.show(this.ctx === 'npc' ? 'npc' : this.ctx);
    document.querySelectorAll('[data-fighter]').forEach(b => { b.onclick = () => { this.ctx = b.dataset.fighter; this.show('fighter'); }; });
    $('psave').onclick = async () => { const link = location.origin + location.pathname + '#profil=' + toCode(this.on.konto()); try { await navigator.clipboard.writeText(link); $('pinfo').textContent = 'Link kopiert. Schick ihn dir selbst, zum Beispiel per Nachricht.'; } catch { $('pcode').value = link; $('pcode').select(); $('pinfo').textContent = 'Kopieren ging nicht automatisch. Der Link steht jetzt im Feld.'; } };
    $('pload').onclick = () => this.restore($('pcode').value); $('pcode').onkeydown = e => e.stopPropagation();
    document.querySelectorAll('[data-go]').forEach(b => { b.onclick = () => this.show(b.dataset.go); });
    document.querySelectorAll('[data-back]').forEach(b => { b.onclick = () => this.show(this.screen === 'fighter' && this.ctx !== 'npc' ? this.ctx : b.dataset.back); });
    $('start').onclick = () => this.on.start(); $('free').onclick = () => this.show('gym'); this.setupGym(); this.cards(); this.mark();
  }
  mark() { this.marks.forEach(m => m()); }
  keep() { save(this.s); }
  changed() { save(this.s); this.on.change(this.s); }
  edit(slot) { if (!FIGHTERS[slot]) { FIGHTERS[slot] = newSlot(); store(); } this.s.p1.id = slot; this.changed(); this.editor.open(slot); this.show('edit'); }
  // Eigenen Kämpfer löschen: erst nachfragen, denn das lässt sich nicht zurücknehmen. Taler und gekaufte Teile bleiben.
  askDelete(slot) {
    const f = FIGHTERS[slot]; if (!SLOTS.includes(slot) || !f) return; $('suretitle').textContent = `${f.name} löschen?`;
    $('suretext').textContent = `Bist du dir sicher? Wenn du ${f.name} löschst, verschwindet dieser Kämpfer für immer, mit Level ${f.level}${f.wins ? ` und ${f.wins} ${f.wins === 1 ? 'Sieg' : 'Siegen'}` : ''}. Deine Taler und alles aus dem Shop behältst du.`;
    $('sureyes').onclick = () => { $('sure').hidden = true; if (!removeSlot(slot)) return; this.pics[slot] = null; this.cards(); this.mark(); this.changed(); this.on.toast(`${f.name} ist gelöscht`); }; $('sure').hidden = false; $('sureno').focus();
  }
  // Karten: feste Kämpfer, eigene Plätze, freie Plätze (nur bei dir selbst)
  cards() {
    for (const p of ['p1', 'p2']) {
      if (!FIGHTERS[this.s[p].id]) this.s[p].id = DEFAULT[p].id;
      $(p + 'fig').replaceChildren(...[...FIXED, ...SLOTS].filter(id => FIGHTERS[id] || p === 'p1').map(id => {
        const f = FIGHTERS[id], b = document.createElement('button'); b.type = 'button';
        if (!f) { b.className = 'free'; b.textContent = '+'; b.setAttribute('aria-label', 'Neuen Kämpfer erstellen'); const s = document.createElement('span'); s.textContent = 'NEU'; b.append(s); b.onclick = () => this.edit(id); return b; }
        const img = document.createElement('img'), n = document.createElement('span'); img.alt = ''; n.textContent = f.name; b.append(img, n); if (f.level) { const l = document.createElement('em'); l.textContent = f.level; b.append(l); } b.append(mini(f));
        if (this.pics[id]) img.src = this.pics[id]; else { img.style.visibility = 'hidden'; this.on.portrait(f.look).then(src => { if (FIGHTERS[id] === f) this.pics[id] = src; img.src = src; img.style.visibility = ''; }).catch(() => {}); }
        b.setAttribute('aria-pressed', this.s[p].id === id); b.onclick = () => { this.s[p].id = id; $(p + 'fig').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); this.mark(); this.changed(); }; return b;
      }));
    }
  }
  // Regeln: für den eigenen Kampf (host = null) oder für den Online-Raum
  rule() { return this.ruleGet ? this.ruleGet() : this.s.rules; }
  rules(host, back) { this.ruleGet = host?.get; this.ruleSet = host?.set; this.ruleBack = back; $('ritems').hidden = !!host; $('rarms').hidden = !host; this.drawRules(); this.show('rules'); }
  markPresets(r) { $('rpreset').querySelectorAll('button').forEach(b => { const p = PRESETS[b.dataset.preset]; b.setAttribute('aria-pressed', p.need === r.need && p.time === r.time && p.hp === r.hp); }); }
  drawRules(r = this.rule()) { for (const [k, id] of [['need', 'rneed'], ['time', 'rtime'], ['hp', 'rhp'], ['arms', 'rarmsel']]) $(id).querySelectorAll('button').forEach(b => { b.setAttribute('aria-pressed', +b.dataset.v === r[k]); }); $('rhint').textContent = 'Leben gilt für beide Kämpfer gleich.'; }
  // Freies Training: jede Kachel schaltet beim Antippen weiter, gespeichert wird sofort
  setupGym() {
    const G = () => this.s.gym, next = (L, v) => L[(L.indexOf(v) + 1) % L.length], set = o => { this.s.gym = cleanGym({ ...G(), ...o }); this.keep(); this.drawGym(); }, N = [0, 1, 2, 3], on = (id, go) => { $(id).onclick = go; };
    on('ycrew', () => { const c = this.on.gym.crew(); if (c === null) set({ crew: next(N, G().crew) }); else if (c >= 0) { this.on.gym.setCrew(next(N, c)); this.drawGym(); } }); on('yact', () => set({ act: next(ACTS, G().act) })); on('ylevel', () => { this.s.sparring = next(Object.keys(LEVELS).filter(k => k !== 'still'), this.s.sparring); this.keep(); this.drawGym(); });
    on('yfill', () => set({ fill: next([3, 2, 1, 0], G().fill) })); on('ylimit', () => set({ limit: !G().limit })); on('yhurt', () => set({ hurt: !G().hurt })); on('yarms', () => set({ arms: next(ARMS.map(a => a[0]), G().arms) })); on('yfriends', () => this.on.gym.friends()); on('ygo', () => this.on.gym.go()); on('yback', () => this.on.gym.back());
  }
  drawGym() {
    const room = this.on.gym.room(), host = room && this.on.gym.crew() >= 0, g = { ...this.s.gym, ...(host ? { crew: this.on.gym.crew() } : {}) }, own = !room || host, rito = !room && this.on.gym.who(g.crew).includes('rito'), // im Raum bestimmt der Gastgeber über die Computer
       act = { calm: ['😤', 'Wehrt sich nur'], fight: ['🥊', 'Kämpft mit dir'], block: ['🛡️', 'Blockt nur'], still: ['🧍', 'Steht still'], bag: ['💪', 'Boxt am Sack'] }[g.act], tile = (id, i, t, v, show = true) => { const s = document.createElement('small'), b = document.createElement('b'); s.textContent = t; b.textContent = v; $(id).dataset.i = i; $(id).replaceChildren(s, b); $(id).hidden = !show; };
    tile('ycrew', g.crew ? '🤖' : '🧘', 'Mit dabei', g.crew ? `${g.crew} Computer` : room ? 'Keine Computer' : 'Nur du', own); tile('yact', act[0], 'Computer', act[1], own && g.crew > 0); tile('ylevel', FACE[this.s.sparring], 'Stärke', LEVELS[this.s.sparring].name, own && g.crew > 0 && (['fight', 'calm'].includes(g.act) || rito)); tile('yfriends', '👥', 'Mit Freunden', 'Raum öffnen', !room);
    tile('yfill', '⚡', 'Spezialangriff', g.fill ? `Immer Stufe ${g.fill}` : 'Wie im Kampf'); tile('ylimit', '🔗', 'Kombos', g.limit ? 'Wie im Kampf' : 'Ohne Grenze', !room && g.crew > 0); tile('yhurt', '❤️', 'Leben', g.hurt ? 'Wie im Kampf' : 'Unendlich', !room && g.crew > 0); tile('yarms', ARMS[g.arms][3], 'Waffen', ['Nur Fäuste', 'In der Arena', 'Eigene'][g.arms], !room);
    $('yinfo').textContent = host ? 'Die Computer trainieren mit allen im Raum. Der Spezialangriff gilt nur für dich.' : g.crew && g.act === 'calm' ? 'Sie stehen ruhig da. Greifst du einen an, schlägt er zurück. Lässt du ihn 4 Sekunden in Ruhe, hört er auf.' : rito && g.act !== 'fight' ? 'Rito lässt sich nichts gefallen: Greifst du ihn an, schlägt er zurück. Lässt du ihn 4 Sekunden in Ruhe, hört er auf.' : room ? 'Gilt nur für dich. Computer kann der Gastgeber dazuholen.' : g.crew && g.act === 'fight' && !g.fill && g.limit && g.hurt ? 'Gleiche Regeln wie im Kampf: Jeder K.o. bringt halbe Erfahrung.' : 'Vier Boxsäcke hängen bereit. An ihnen reißt keine Kombo ab.'; $('ygo').textContent = room ? 'Zurück ins Gym' : 'Ins Box-Gym';
  }
  // Hauptmenü: unter jedem Punkt steht, wo man gerade steht
  home() {
    const L = wallet.learned, t = LESSONS.filter(q => L.includes(q.id)).length, d = DRILLS.filter(q => L.includes(q.id)).length; $('tutinfo').textContent = t === 0 ? `Hier anfangen: ${LESSONS.length} kurze Übungen` : t < LESSONS.length ? `${t} von ${LESSONS.length} geschafft` : 'Geschafft'; $('traininfo').textContent = d ? `${d} von ${DRILLS.length} Angriffen gemeistert` : 'Folgen und Richtungsangriffe üben';
    $('arcinfo').textContent = wallet.arcade >= ARCADE.length ? 'Durchgespielt' : wallet.arcade ? `${wallet.arcade} von ${ARCADE.length} besiegt` : 'Acht Gegner bis zum Endboss'; document.querySelector('.t1').classList.toggle('first', t === 0);
  }
  drills(box, list, go, keys) { $(box).replaceChildren(...list.map((q, i) => { const b = document.createElement('button'), n = document.createElement('b'), k = document.createElement('div'); b.type = 'button'; n.textContent = (keys ? '' : i + 1 + '. ') + q.name; if (wallet.learned.includes(q.id)) b.className = 'ok'; b.append(n); if (keys) { k.append(...keyChips(q.keys)); b.append(k); } b.onclick = () => go(i); return b; })); }
  tutorial() { const n = LESSONS.findIndex(q => !wallet.learned.includes(q.id)), all = n < 0; $('tutlead').textContent = all ? 'Alles gelernt! Du kannst jede Übung wiederholen. Mehr Folgen gibt es im Training.' : `${LESSONS.length} kurze Übungen, zusammen etwa sieben Minuten. Am Ende gibt es 60 Taler.`; $('tutgo').textContent = all ? 'Von vorn' : n ? 'Weitermachen' : 'Los geht es'; $('tutgo').onclick = () => this.on.lesson(all ? 0 : n); this.drills('tutlist', LESSONS, i => this.on.lesson(i)); }
  // Arcade: acht Gegner in einer Reihe, geschafft sind die ersten wallet.arcade
  arcade() {
    $('acards').replaceChildren(...ARCADE.map((a, i) => {
      const f = FIGHTERS[a.id], b = document.createElement('button'), img = document.createElement('img'), n = document.createElement('span'), open = i <= wallet.arcade, boss = i === ARCADE.length - 1; b.type = 'button'; img.alt = ''; n.textContent = open || !boss ? f.name : 'ENDBOSS'; b.append(img, n); b.disabled = !open; if (i < wallet.arcade) { const e = document.createElement('em'); e.textContent = '✓'; b.append(e); }
      const pic = this.pics[a.id]; if (pic) img.src = pic; else { img.style.visibility = 'hidden'; this.on.portrait(f.look).then(src => { this.pics[a.id] = src; img.src = src; img.style.visibility = ''; }).catch(() => {}); }
      b.setAttribute('aria-pressed', i === Math.min(wallet.arcade, ARCADE.length - 1)); b.onclick = () => this.on.arcade(i); return b;
    }));
    const n = Math.min(wallet.arcade, ARCADE.length - 1); $('ainfo').textContent = wallet.arcade >= ARCADE.length ? 'Geschafft! Du kannst jeden Gegner noch einmal fordern.' : wallet.arcade ? `${wallet.arcade} von 8 geschafft. Als Nächstes: Kampf ${n + 1}, ${LEVELS[ARCADE[n].level].name}.` : 'Acht Gegner, jeder stärker als der letzte. Am Ende wartet der Endboss mit einer Krone als Belohnung.';
    $('astart').textContent = `Kampf ${n + 1} starten`; $('astart').onclick = () => this.on.arcade(n); $('afighter').textContent = 'Kämpfer: ' + FIGHTERS[this.s.p1.id].name;
  }
  tasks() {
    $('tlist').replaceChildren(...daily().map(t => { const li = document.createElement('li'), b = document.createElement('span'), u = document.createElement('u'), i = document.createElement('i'), n = document.createElement('b'); b.textContent = t.text; i.style.transform = `scaleX(${t.have / t.goal})`; u.append(i); n.textContent = t.have >= t.goal ? 'Geschafft' : `${Math.floor(t.have)} / ${t.goal}`; li.append(b, u, n); return li; }));
    $('tcoins').textContent = wallet.coins + ' Taler'; $('tinfo').textContent = `Jede Aufgabe bringt ${TASK_REWARD} Taler, alle drei zusammen noch einmal ${ALL_REWARD}. Morgen gibt es neue. Ausgeben kannst du sie im Shop.`;
  }
  restore(code) {
    const slots = fromCode(code); if (!slots) { $('pinfo').textContent = 'Das ist kein gültiger Sicherungslink.'; return; }
    const names = slots.filter(Boolean).map(f => `${f.name} (Level ${f.level})`).concat(slots.konto ? ['Freunde und Ranglistenpunkte'] : []).join(', '), mine = SLOTS.some(k => FIGHTERS[k]) || slots.konto && this.on.konto();
    if (mine && this.pending !== code) { this.pending = code; $('pcode').value = code; $('pinfo').textContent = `Gefunden: ${names}. Das ersetzt deinen jetzigen Stand auf diesem Gerät. Tippe noch einmal auf Laden, um zu bestätigen.`; return; }
    this.pending = null; apply(slots); if (slots.konto) this.on.konto(slots.konto); this.pics = {}; this.cards(); this.mark(); this.changed(); $('pcode').value = ''; $('pinfo').textContent = 'Geladen: ' + names;
  }
  show(screen) {
    if (screen === 'title') this.ctx = 'npc'; if (screen === 'fighter' || screen === 'npc') { this.cards(); this.mark(); $('fnext').textContent = this.ctx === 'npc' ? 'Weiter' : this.ctx === 'lobby' ? 'Bereit' : 'Fertig'; $('quick').hidden = this.ctx !== 'npc'; document.querySelector('#m-fighter .step').hidden = this.ctx !== 'npc'; }
    if (screen === 'kraft') { const f = FIGHTERS[this.s.p1.id]; $('ktitle').textContent = `Wie stark ist ${f.name}?`; $('kbody').replaceChildren(...explain(f)); $('kedit').hidden = !f.stats; } if (screen === 'arcade') this.arcade(); if (screen === 'tasks') this.tasks(); if (screen === 'title') this.home(); if (screen === 'tutorial') this.tutorial(); if (screen === 'gym') this.drawGym(); if (screen === 'training') this.drills('drills', DRILLS, i => this.on.drill(i), true);
    this.screen = screen; document.querySelectorAll('.screen').forEach(e => { e.hidden = e.id !== 'm-' + screen; }); if (screen === 'kraft') $('m-kraft').scrollTop = 0; this.on.show(screen);
  }
}
