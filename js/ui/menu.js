// Menü: Titel, Kämpfer wählen, Editor, Gegner einstellen, Profil, Move-Liste. Die Auswahl bleibt auf dem Gerät gespeichert.
import { FIGHTERS, FIXED, SLOTS } from '../data/fighters.js';
import { WEAPONS, OPTIONS } from '../data/looks.js';
import { ELEMENTS, elOf, BEATS, weakTo, effect } from '../data/elements.js';
import { RULES, cleanRules, cleanGym, ACTS, TEMPO, BOSS_ACTS, BOSS_MOVES } from '../sim/fight.js';
import { MOVES } from '../data/moves.js';
import { RIESEN } from '../sim/boss.js';
import { cleanRumble } from '../sim/rumble.js';
import { ARENAS } from '../render/arena.js';
import { ARCADE, TASK_REWARD, ALL_REWARD } from '../data/extras.js';
import { OPT, SIZES, opt, setOpt } from './settings.js';
import { wallet, daily, store, removeSlot, points, toCode, fromCode, apply } from '../data/profile.js';
import { LEVELS } from '../sim/controllers.js';
import { Editor, newSlot } from './editor.js';
import { LESSONS, DRILLS, keyChips } from './coach.js';
import { panel, mini, versus } from './staerke.js';
import { STILE, AUFGABE, SCHWUR, stilOf, typName, cleanSchwur } from '../data/rollen.js';
import { powerOf, compare, edges } from '../data/power.js';
const ARTS = Object.fromEntries(OPTIONS.art), $ = id => document.getElementById(id);
const DEFAULT = { p1: { id: 'riko', el: 'fire' }, p2: { id: 'amal', el: 'water' }, level: 'medium', mode: 'match', arena: 'platz', items: true, rules: cleanRules(null) };
const list = ids => ids.map(k => ELEMENTS[k].name).join(' und ');
const PRESETS = { Blitz: { need: 1, time: 30, hp: 50 }, Normal: { need: 2, time: 60, hp: 100 }, Marathon: { need: 3, time: 99, hp: 200 } };
export const rulesText = r => `${r.need === 1 ? '1 Sieg' : r.need + ' Siege'}, ${r.time ? r.time + ' s' : 'ohne Uhr'}, ${r.hp} % Leben`;
export const ARMS = [[0, 'Nur Fäuste', 'Beide kämpfen mit ihrer Kampfkunst.', '👊'], [1, 'Waffen in der Arena', 'Ihr startet mit Fäusten. Ab und zu fällt eine Waffe in die Arena, sie macht mehr Schaden und zerbricht irgendwann.', '🎁'], [2, 'Eigene Waffe', 'Jeder startet mit der Waffe aus dem Editor und behält sie.', '⚔️']];
const PRESET_ICON = { Blitz: '⚡', Normal: '⏱️', Marathon: '🏃' };
export const FACE = { still: '🧍', weak: '🙂', medium: '😐', strong: '😠', boss: '😈' }; // Gesicht je Stärke
// Arenen als Bilder zum Antippen. Liefert eine Funktion, die die gewählte markiert
export function placeCards(box, pick) {
  const L = Object.entries(ARENAS).map(([k, t]) => { const b = document.createElement('button'), i = document.createElement('img'), n = document.createElement('span'); b.type = 'button'; b.dataset.k = k; i.src = `assets/arenen/${k}.webp`; i.alt = ''; i.draggable = false; n.textContent = t; b.append(i, n); b.onclick = () => pick(k); return b; }); box.replaceChildren(...L);
  return (id, on = true) => L.forEach(b => { b.setAttribute('aria-pressed', b.dataset.k === id); b.disabled = !on; });
}
// Schritt 1 vor jedem Kampf: Art, wie viele Menschen und Regeln. n = mögliche Anzahl, mode = Spielart im Raum
export const KAMPF = {
  duell: { name: '1 gegen 1', icon: '🥊', n: [1, 2, 3, 4, 8], mode: 'duell', info: 'Zwei Kämpfer, einer gewinnt.' },
  team: { name: '2 gegen 2', icon: '🤝', n: [2, 3, 4], mode: 'team', info: 'Zwei Teams kämpfen gleichzeitig, auch mit gemeinsamem Spezialangriff.' },
  rumble: { name: 'Jeder gegen jeden', icon: '👑', n: [1, 2, 3, 4, 8], mode: 'rumble', info: 'Kiez-Rumble: Alle sind im selben Ring, der Letzte gewinnt.' },
  riese: { name: 'Gegen einen Riesen', icon: '👹', n: [1, 2, 3, 4], mode: 'boss', info: 'Ihr kämpft zusammen gegen einen riesigen Boss.' },
};
const WER = { 1: ['Nur ich', '👤'], 2: ['2', '👥'], 3: ['3', '👥'], 4: ['4', '👥'], 8: ['Bis zu 8', '👥'] };
export const cleanKampf = o => { const art = Object.hasOwn(KAMPF, String(o?.art)) ? o.art : 'duell', L = KAMPF[art].n; return { art, wer: L.includes(o?.wer) ? o.wer : L[0] }; };
const PLAYABLE = id => [...FIXED, ...SLOTS].includes(id) && FIGHTERS[id];

// Zuletzt gespielt, für „Weiterspielen“: m = Spielart, id = Riese
const MODI = ['npc', 'arcade', 'tutorial', 'training', 'gym', 'sack', 'konter', 'strasse', 'welt', 'boss', 'rumble', 'online', 'geist'], cleanLast = o => MODI.includes(o?.m) ? { m: o.m, ...(RIESEN['boss_' + o.id] ? { id: o.id } : {}) } : null;
export function loadSettings() {
  let o = {}; try { o = JSON.parse(localStorage.getItem('auswahl')) || {}; } catch { /* privat */ }
  const who = (a, d) => ({ id: PLAYABLE(a?.id) ? a.id : d.id, el: elOf(a?.el, d.el) });
  return { kampf: cleanKampf(o.kampf), p1: { ...who(o.p1, DEFAULT.p1), stil: Object.hasOwn(STILE, String(o.p1?.stil)) ? o.p1.stil : '' }, schwur: cleanSchwur(o.schwur), p2: who(o.p2, DEFAULT.p2), level: LEVELS[o.level] && o.level !== 'still' ? o.level : DEFAULT.level, mode: 'match', sparring: LEVELS[o.sparring] && o.sparring !== 'still' ? o.sparring : 'medium', gym: cleanGym(o.gym), stufe: [0, 1, 2].includes(o.stufe) ? o.stufe : 0, last: cleanLast(o.last), rumble: { ...cleanRumble(o.rumble), arena: ARENAS[o.rumble?.arena] ? o.rumble.arena : 'zufall' }, arena: ARENAS[o.arena] ? o.arena : 'platz', items: o.items !== false, rules: cleanRules(o.rules) };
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
      chips($(p + 'el'), Object.entries(ELEMENTS).map(([k, e]) => [k, e.name, e.color, e.icon]), () => this.s[p].el, v => { this.s[p].el = v; }); if (p === 'p1') { const stil = () => stilOf(this.s.p1.stil, FIGHTERS[this.s.p1.id].look.weapon); chips($('p1stil'), Object.entries(STILE).map(([k, q]) => [k, q.name, '', { nah: '👊', schwert: '⚔️', magie: '✨', fern: '🏹' }[k]]), stil, v => { this.s.p1.stil = v; }); this.marks.push(() => { const f = FIGHTERS[this.s.p1.id], n = f.stats ? points(f) : 0; $('p1info').replaceChildren(Object.assign(document.createElement('b'), { textContent: typName(this.s.p1.el, stil()) + (n ? ` · ${n} ${n === 1 ? 'Punkt' : 'Punkte'} frei` : '') }), ` ${AUFGABE[this.s.p1.el][1]} ${STILE[stil()].info}`); }); }
      this.marks.push(() => { $(p + 'move').textContent = ELEMENTS[this.s[p].el].moves.map((m, i) => `${i + 1} ${m}`).join(' · '); });
    }
    chips($('level'), Object.entries(LEVELS).filter(([k]) => k !== 'still').map(([k, l]) => [k, l.name, '', FACE[k]]), () => this.s.level, v => { this.s.level = v; });
    const place = placeCards($('arenas'), v => { this.s.arena = v; this.mark(); this.changed(); }); this.marks.push(() => { place(this.s.arena); $('ortbild').src = `assets/arenen/${this.s.arena}.webp`; $('ortname').textContent = ARENAS[this.s.arena]; });
    const setK = o => { this.s.kampf = cleanKampf({ ...this.s.kampf, ...o }); }; chips($('kart'), Object.entries(KAMPF).map(([k, q]) => [k, q.name, '', q.icon]), () => this.s.kampf.art, v => setK({ art: v })); chips($('kwer'), Object.entries(WER).map(([k, [t, i]]) => [+k, t, '', i]), () => this.s.kampf.wer, v => setK({ wer: v }));
    this.marks.push(() => {
      const { art, wer } = this.s.kampf, K = KAMPF[art], allein = wer === 1, regeln = art === 'duell' || art === 'team'; $('kartinfo').textContent = K.info; [...$('kwer').children].forEach((b, i) => { b.hidden = !K.n.includes(+Object.keys(WER)[i]); });
      $('kwerinfo').textContent = allein ? art === 'riese' ? 'Ein Computer hilft dir.' : 'Du spielst gegen den Computer.' : (art === 'duell' && wer > 2 ? 'Ab drei Spielern wird es ein Turnier. ' : art === 'team' && wer < 4 ? 'Freie Plätze spielt der Computer. ' : '') + 'Du bekommst einen Raum für deine Freunde.';
      $('kregeln').hidden = $('mode').hidden = !regeln; $('pstep').textContent = allein ? 4 : 3; $('start').textContent = allein ? 'Kampf starten' : 'Raum öffnen'; $('start').dataset.i = allein ? '▶️' : '🏠'; document.querySelector('#m-place [data-back]').dataset.back = allein ? 'npc' : 'fighter';
    }); chips($('arms'), ARMS.map(([k, t, , i]) => [k, t, '', i]), () => this.s.rules.arms, v => { this.s.rules = { ...this.s.rules, arms: v }; });
    this.marks.push(() => {
      $('armhint').textContent = ARMS[this.s.rules.arms][2]; $('rshort').textContent = rulesText(this.s.rules) + (this.s.schwur ? `, Schwur: ${SCHWUR[this.s.schwur].name}` : ''); this.markPresets(this.s.rules);
      $('levelhint').textContent = HINT[this.s.level]; const id = this.s.p1.id, f = FIGHTERS[id], own = SLOTS.includes(id); $('own').hidden = !own; const foe = FIGHTERS[this.s.p2.id]; $('p1kk').replaceChildren(...panel(f)); $('p2kk').replaceChildren(...versus(f, foe), Object.assign(document.createElement('span'), { textContent: compare(powerOf(f), powerOf(foe)) + '. ' + edges(f, foe) }));
      $('items').textContent = 'Items: ' + (this.s.items ? 'an' : 'aus'); $('p1beat').textContent = `Stark gegen ${list(BEATS[this.s.p1.el])}, schwach gegen ${list(weakTo(this.s.p1.el))}.`; const e = effect(this.s.p1.el, this.s.p2.el); $('p2beat').textContent = e > 0 ? `Dein Element ist hier stark.` : e < 0 ? `Vorsicht: Dein Element ist hier schwach.` : ''; $('qinfo').textContent = `${f.name} gegen ${FIGHTERS[this.s.p2.id].name}, ${LEVELS[this.s.level].name}`;
    });
    chips($('rschwurs'), Object.entries(SCHWUR).map(([k, q]) => [k, q.name]), () => this.s.schwur, v => { this.s.schwur = v; $('rhint').textContent = SCHWUR[v].info; });
    $('items').onclick = () => { this.s.items = !this.s.items; this.mark(); this.changed(); }; $('mode').onclick = () => this.rules(null, 'art');
    const setR = o => { const r = cleanRules({ ...this.rule(), ...o }); if (this.ruleSet) this.ruleSet(r); else { this.s.rules = r; this.mark(); this.changed(); } this.drawRules(r); };
    for (const [n, p] of Object.entries(PRESETS)) { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.dataset.i = PRESET_ICON[n]; b.dataset.preset = n; b.onclick = () => { this.ruleGet = this.ruleSet = null; setR(p); }; $('rpreset').append(b); }
    for (const [k, name] of [['need', v => v === 1 ? '1 Sieg' : v + ' Siege'], ['time', v => v ? v + ' s' : 'Ohne Uhr'], ['hp', v => v + ' %']]) for (const v of RULES[k]) { const b = document.createElement('button'); b.type = 'button'; b.textContent = name(v); b.dataset.v = v; b.onclick = () => setR({ [k]: v }); $('r' + k).append(b); }
    for (const [v, t, , i] of ARMS) { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.dataset.i = i; b.dataset.v = v; b.onclick = () => setR({ arms: v }); $('rarmsel').append(b); }
    $('rulesback').onclick = () => this.show(this.ruleBack); $('quick').onclick = () => this.on.start(); $('weiter').onclick = () => this.on.weiter(this.last()); $('kbauf').onclick = () => this.show('tasten');
    // Einstellungen
    for (const [k, [name, , icon, group]] of Object.entries(OPT)) { const b = document.createElement('button'); b.type = 'button'; b.dataset.i = icon; const draw = () => { b.textContent = `${name}: ${opt[k] ? 'an' : 'aus'}`; b.setAttribute('aria-pressed', opt[k]); }; b.onclick = () => { setOpt(k, !opt[k]); draw(); this.on.option(k); }; draw(); if (k === 'gun') b.id = 'optgun'; $('opts-' + group).append(b); }
    const sz = $('sizes'); for (const [v, t] of SIZES) { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.setAttribute('aria-pressed', opt.size === v); b.onclick = () => { setOpt('size', v); sz.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); this.on.option('size'); }; sz.append(b); }
    this.editor = new Editor({ change: part => { this.dirty = true; this.on.look(part); }, tab: k => this.on.zoom({ gesicht: 'gesicht', haare: 'gesicht', kopf: 'gesicht', oben: 'koerper', muster: 'koerper', wappen: 'koerper', hose: 'beine', schuhe: 'beine' }[k] || 'ganz'), done: slot => { this.pics[slot] = null; this.dirty = false; this.changed(); this.cards(); this.mark(); this.show('fighter'); } });
    $('edit').onclick = () => this.edit(this.s.p1.id); $('fdel').onclick = () => this.askDelete(this.s.p1.id); $('p1kk').onclick = $('kmore').onclick = () => this.show('kraft'); $('kedit').onclick = () => this.edit(this.s.p1.id); $('sureno').onclick = () => { $('sure').hidden = true; }; $('sure').onkeydown = e => { if (e.key === 'Escape') { e.stopPropagation(); $('sure').hidden = true; } }; $('fnext').onclick = () => this.ctx === 'lobby' ? this.on.ready() : this.ctx === 'npc' ? this.weiter() : this.show(this.ctx);
    document.querySelectorAll('[data-fighter]').forEach(b => { b.onclick = () => { this.ctx = b.dataset.fighter; this.show('fighter'); }; });
    $('psave').onclick = async () => { const link = location.origin + location.pathname + '#profil=' + toCode(this.on.konto()); try { await navigator.clipboard.writeText(link); $('pinfo').textContent = 'Link kopiert. Schick ihn dir selbst, zum Beispiel per Nachricht.'; } catch { $('pcode').value = link; $('pcode').select(); $('pinfo').textContent = 'Kopieren ging nicht automatisch. Der Link steht jetzt im Feld.'; } };
    $('pload').onclick = () => this.restore($('pcode').value); $('pcode').onkeydown = e => e.stopPropagation();
    document.querySelectorAll('[data-go]').forEach(b => { b.onclick = () => this.show(b.dataset.go); });
    document.querySelectorAll('[data-back]').forEach(b => { b.onclick = () => this.show(this.screen === 'fighter' && this.ctx !== 'npc' ? this.ctx : b.dataset.back); });
    $('start').onclick = () => this.s.kampf.wer > 1 ? this.freunde() : this.on.start(); $('free').onclick = () => this.show('gym'); this.setupGym(); this.cards(false); this.mark();
  }
  // Nach der Kämpferwahl: allein zum Gegner, mit Freunden zur Arena. Riesen und Rumble haben ihren eigenen Bildschirm
  weiter() { const { art, wer } = this.s.kampf; if (wer > 1) { if (art === 'riese') this.freunde(); else this.show('place'); } else this.show({ duell: 'npc', rumble: 'rumble', riese: 'boss' }[art]); }
  freunde() { const { art, wer } = this.s.kampf; this.on.freunde({ mode: KAMPF[art].mode, arena: this.s.arena, items: this.s.items, rules: { ...this.s.rules } }, wer); }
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
  // malen = false: beim Start nur prüfen. Die Bilder kommen erst ab Schritt 1, sonst lädt jeder sofort Ritos große Datei
  cards(malen = true) {
    for (const p of ['p1', 'p2']) {
      if (!FIGHTERS[this.s[p].id]) this.s[p].id = DEFAULT[p].id; if (!malen) continue;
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
  rules(host, back) { this.ruleGet = host?.get; this.ruleSet = host?.set; this.ruleBack = back; $('ritems').hidden = $('rschwur').hidden = !!host; $('rarms').hidden = !host; this.drawRules(); this.show('rules'); }
  markPresets(r) { $('rpreset').querySelectorAll('button').forEach(b => { const p = PRESETS[b.dataset.preset]; b.setAttribute('aria-pressed', p.need === r.need && p.time === r.time && p.hp === r.hp); }); }
  drawRules(r = this.rule()) { for (const [k, id] of [['need', 'rneed'], ['time', 'rtime'], ['hp', 'rhp'], ['arms', 'rarmsel']]) $(id).querySelectorAll('button').forEach(b => { b.setAttribute('aria-pressed', +b.dataset.v === r[k]); }); $('rhint').textContent = this.ruleGet || !this.s.schwur ? 'Leben gilt für beide Kämpfer gleich.' : SCHWUR[this.s.schwur].info; }
  // Freies Training: jede Kachel schaltet beim Antippen weiter, gespeichert wird sofort
  setupGym() {
    const G = () => this.s.gym, next = (L, v) => L[(L.indexOf(v) + 1) % L.length], set = this.setGym = o => { this.s.gym = cleanGym({ ...G(), ...o }); this.keep(); this.drawGym(); }, N = [0, 1, 2, 3], one = [1, 2, 3], boss = () => this.on.gym.boss(), on = (id, go) => { $(id).onclick = go; };
    on('ycrew', () => { const c = this.on.gym.crew(); if (boss() && !this.on.gym.room()) set({ help: next(N, G().help) }); else if (c === null) set({ crew: next(one, G().crew) }); else if (c >= 0) { this.on.gym.setCrew(next(N, c)); this.drawGym(); } }); on('yact', () => set(boss() ? { bact: next(BOSS_ACTS, G().bact) } : { act: next(ACTS, G().act) })); on('ylevel', () => { this.s.sparring = next(Object.keys(LEVELS).filter(k => k !== 'still'), this.s.sparring); this.keep(); this.drawGym(); });
    on('yfill', () => set({ fill: next([3, 2, 1, 0], G().fill) })); on('ylimit', () => set({ limit: !G().limit })); on('yhurt', () => set({ hurt: !G().hurt })); on('ymove', () => set({ bmove: next(BOSS_MOVES, G().bmove) })); on('yaura', () => set({ aura: !G().aura })); on('ytempo', () => set({ tempo: next(TEMPO, G().tempo) })); on('yfein', () => { this.fein = true; this.drawGym(); });
    on('yme', () => { this.on.gym.leave(); this.ctx = 'gym'; this.show('fighter'); }); for (const k of ['foe', 'arena', 'arms']) on('y' + k, () => { this.pickWhat = k; this.show('gwahl'); }); on('gwback', () => this.show('gym')); on('yfriends', () => this.on.gym.friends()); on('ygo', () => { this.fein = false; this.on.gym.go(); }); on('yback', () => { if (this.fein) { this.fein = false; this.drawGym(); } else this.on.gym.back(); });
  }
  drawGym() {
    const room = this.on.gym.room(), B = this.on.gym.boss(), fein = (!room || !!B) && !!this.fein, main = !fein, host = room && this.on.gym.crew() >= 0, g = { ...this.s.gym, ...(host ? { crew: this.on.gym.crew() } : {}) }, own = !room || host, crew = B ? g.help : g.crew, rito = !room && !B && this.on.gym.who(g.crew).includes('rito'), // im Raum bestimmt der Gastgeber über die Computer
       act = B ? { fight: ['🥊', 'Kämpft richtig'], still: ['🧍', 'Lässt sich vermöbeln'], drill: ['🎯', 'Übt einen Angriff'] }[g.bact] : { calm: ['😤', 'Wehrt sich nur'], fight: ['🥊', 'Kämpft mit dir'], block: ['🛡️', 'Blockt nur'], still: ['🧍', 'Steht still'], bag: ['💪', 'Boxt am Sack'] }[g.act], tile = (id, i, t, v, show = true) => { const s = document.createElement('small'), b = document.createElement('b'); s.textContent = t; b.textContent = v; $(id).dataset.i = i; $(id).replaceChildren(s, b); $(id).hidden = !show; };
    const foe = B ? RIESEN['boss_' + B] : FIGHTERS[this.on.gym.foe()], W = g.arms === 2 && g.weap ? WEAPONS[g.weap].name : ['Nur Fäuste', 'In der Arena', 'Eigene'][g.arms];
    tile('yme', '🥋', 'Mein Kämpfer', FIGHTERS[this.s.p1.id].name, main && !room); tile('yfoe', B ? '👹' : g.crew ? '🎭' : '🥊', 'Gegner', B || g.crew && !room ? foe.name : room ? 'Kein Riese' : 'Nur Boxsäcke', main && (!room || host && this.on.gym.canTrain())); tile('yarena', '🏟️', 'Arena', B ? 'Die des Riesen' : ARENAS[g.arena] || ARENAS.gym, main && !room); $('yarena').disabled = !!B; tile('yarms', g.arms === 2 && g.weap ? '⚔️' : ARMS[g.arms][3], 'Waffen', W, main && (!room || !!B));
    tile('ycrew', crew ? '🤖' : '🧘', B ? 'Helfer' : room ? 'Mit dabei' : 'Wie viele', B ? g.help ? `${g.help} Computer` : 'Keine' : g.crew ? `${g.crew} Computer` : 'Keine Computer', !fein && (B ? !room : own && (room || g.crew > 0))); tile('yact', act[0], B ? 'Der Riese' : 'Computer', act[1], !fein && (B || own && g.crew > 0)); tile('ymove', '💥', 'Sein Angriff', MOVES[g.bmove].name, main && B && g.bact === 'drill');
    tile('ylevel', FACE[this.s.sparring], B ? 'Stärke der Helfer' : 'Stärke', LEVELS[this.s.sparring].name, !fein && (B ? !room && g.help > 0 && g.bact !== 'drill' : own && g.crew > 0 && (['fight', 'calm'].includes(g.act) || rito))); tile('yfriends', '👥', 'Mit Freunden', 'Raum öffnen', main && !room);
    tile('yfill', '⚡', 'Spezialangriff', g.fill ? `Immer Stufe ${g.fill}` : 'Wie im Kampf', fein || room && !B); tile('ylimit', '🔗', 'Kombos', g.limit ? 'Wie im Kampf' : 'Ohne Grenze', fein && !B && g.crew > 0); tile('yhurt', '❤️', B ? 'Mein Leben' : 'Leben', g.hurt ? 'Wie im Kampf' : 'Unendlich', fein && (B || g.crew > 0)); tile('yaura', '✨', 'Aura', g.aura ? 'Immer an' : 'Wie im Kampf', fein); tile('ytempo', '🐢', 'Tempo', { 1: 'Normal', .5: 'Halbes Tempo', .25: 'Zeitlupe' }[g.tempo], fein && !room); $('yfein').hidden = !main || room && !B; $('m-gym').querySelector('h2').textContent = fein ? 'Feinheiten' : 'Freies Training';
    $('yinfo').textContent = fein ? g.aura ? 'Mit Aura löst Spezial immer den Angriff deiner Waffe aus.' : 'Alles ausprobieren kostet nichts.' : B ? { fight: 'Er kämpft wie im Boss-Kampf. Besiegst du ihn, steht er wieder auf.', still: 'Er tut dir nichts. Ist seine Standkraft leer, taumelt er und steckt mehr ein.', drill: 'Er macht immer denselben Angriff. Das Spiel zählt, wie oft du in Folge entkommst.' }[g.bact] + (room ? ' Alle im Gym kommen mit.' : '') : host ? 'Die Computer trainieren mit allen im Raum. Der Spezialangriff gilt nur für dich.' : g.crew && g.act === 'calm' ? 'Sie stehen ruhig da. Greifst du einen an, schlägt er zurück. Lässt du ihn 4 Sekunden in Ruhe, hört er auf.' : rito && g.act !== 'fight' ? 'Rito lässt sich nichts gefallen: Greifst du ihn an, schlägt er zurück. Lässt du ihn 4 Sekunden in Ruhe, hört er auf.' : room ? 'Gilt nur für dich. Computer kann der Gastgeber dazuholen.' : g.crew ? 'Hier zählt nichts: keine Taler, keine Erfahrung, keine Punkte. Probier alles aus.' : 'Vier Boxsäcke hängen bereit. An ihnen reißt keine Kombo ab.'; $('ygo').textContent = room ? B ? 'Zum Riesen' : 'Zurück ins Gym' : 'Los';
  }
  // Auswahl fürs freie Training auf einem eigenen Bildschirm: Gegner mit Element, Arena oder Waffe
  drawPick() {
    const g = this.s.gym, k = this.pickWhat, box = $('gwlist'), X = $('gwel'), el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s) e.textContent = s; return e; }; X.replaceChildren(); $('gwtitle').textContent = { foe: 'Gegen wen?', arena: 'Wo?', arms: 'Womit?' }[k]; box.className = { foe: 'cards eight', arena: 'places', arms: 'sets' }[k]; $('gwback').textContent = k === 'foe' ? 'Fertig' : 'Zurück';
    const done = o => { this.setGym(o); this.show('gym'); };
    if (k === 'arena') { placeCards(box, id => done({ arena: id }))(ARENAS[g.arena] ? g.arena : 'gym'); return; }
    if (k === 'arms') {
      const L = [[0, '', ARMS[0][3], 'Nur Fäuste', 'Alle kämpfen ohne Waffe'], [1, '', ARMS[1][3], 'In der Arena', 'Ab und zu fällt eine herunter'], [2, '', '⭐', 'Eigene', 'Jeder nimmt seine Waffe mit'], ...Object.entries(WEAPONS).filter(([w]) => w !== 'faust').map(([w, q]) => [2, w, { hammer: '🔨', bogen: '🏹', box: '🥊', stab: '🥢' }[w] || '⚔️', q.name, q.info])];
      box.replaceChildren(...L.map(([arms, weap, i, t, info]) => { const b = el('button'); b.type = 'button'; b.dataset.i = i; b.append(el('b', '', t), el('small', '', info)); b.setAttribute('aria-pressed', g.arms === arms && (arms < 2 || g.weap === weap)); b.onclick = () => done({ arms, weap }); return b; })); return;
    }
    const room = this.on.gym.room(), B = this.on.gym.boss(), now = B ? 'boss_' + B : g.crew && !room ? this.on.gym.foe() : '';
    const sack = el('button', 'free'); sack.type = 'button'; sack.textContent = '🥊'; sack.append(el('span', '', 'Boxsäcke')); sack.setAttribute('aria-pressed', !now); sack.onclick = () => { this.setGym(room ? { rfoe: '' } : { crew: 0, foe: '' }); this.drawPick(); };
    const top = $('m-gwahl').scrollTop, cards = this.on.gym.foes().filter(id => !room || RIESEN[id]).map(id => {
      const f = FIGHTERS[id], b = el('button', RIESEN[id] ? 'riese' : ''), img = el('img'); b.type = 'button'; img.alt = ''; b.append(img, el('span', '', f.name)); if (RIESEN[id]) b.append(el('em', '', 'RIESE')); b.setAttribute('aria-pressed', id === now); b.onclick = () => { this.setGym(room ? { rfoe: id } : RIESEN[id] ? { foe: id } : { foe: id, el: '', crew: g.crew || 1 }); this.drawPick(); };
      if (this.pics[id]) img.src = this.pics[id]; else { img.style.visibility = 'hidden'; this.on.portrait(RIESEN[id] ? { ...f.look, big: 1 } : f.look).then(src => { if (FIGHTERS[id] === f) this.pics[id] = src; img.src = src; img.style.visibility = ''; }).catch(() => {}); } return b;
    }), n = cards.findIndex(b => b.className === 'riese'); box.replaceChildren(sack, ...cards.slice(n), ...cards.slice(0, n)); $('m-gwahl').scrollTop = top;
    if (now && !B) for (const [id, q] of [['', { icon: '', name: 'Sein Element' }], ...Object.entries(ELEMENTS)]) { const b = el('button', '', q.name); b.type = 'button'; if (q.icon) b.dataset.i = q.icon; if (q.color) b.style.setProperty('--c', q.color); b.setAttribute('aria-pressed', g.el === id); b.onclick = () => { this.setGym({ el: id }); this.drawPick(); }; X.append(b); }
  }
  // Weiterspielen: Wer neu ist, landet im Tutorial
  last() { return this.s.last || { m: wallet.learned.length || wallet.fights ? 'npc' : 'tutorial' }; }
  played(m, id) { this.s.last = { m, ...(id ? { id } : {}) }; this.keep(); }
  lastText() {
    const { m, id } = this.last(), n = Math.min(wallet.arcade, ARCADE.length - 1); return { npc: `Schnelles Spiel, ${FIGHTERS[this.s.p1.id].name} gegen ${FIGHTERS[this.s.p2.id].name}`, arcade: `Arcade, Kampf ${n + 1} von ${ARCADE.length}`, tutorial: 'Tutorial, kurze Übungen', training: 'Training, Folgen üben', gym: 'Freies Training', sack: 'Sandsack-Rekord', konter: 'Wer kontert am längsten?', strasse: wallet.lauf ? `Straßenkampf, Etappe ${wallet.lauf.stage + 1} von 5` : 'Straßenkampf Moabit', welt: 'Schattentore', boss: `Boss-Kampf${id ? ', ' + RIESEN['boss_' + id].name : ''}`, rumble: 'Kiez-Rumble', online: 'Mit Freunden', geist: 'Freundes-Geist' }[m];
  }
  // Hauptmenü: unter jedem Punkt steht, wo man gerade steht
  home() {
    const L = wallet.learned, t = LESSONS.filter(q => L.includes(q.id)).length, d = DRILLS.filter(q => L.includes(q.id)).length; $('tutinfo').textContent = t === 0 ? `Hier anfangen: ${LESSONS.length} kurze Übungen` : t < LESSONS.length ? `${t} von ${LESSONS.length} geschafft` : 'Geschafft'; $('traininfo').textContent = d ? `${d} von ${DRILLS.length} Angriffen gemeistert` : 'Folgen und Richtungsangriffe üben';
    $('weitertext').textContent = this.s.last ? 'Weiterspielen' : 'Los geht es'; $('weiterinfo').textContent = this.lastText(); const f = FIGHTERS[this.s.p1.id]; $('ichinfo').textContent = f.name + (f.level ? `, Level ${f.level}` + (points(f) ? `, ${points(f)} Punkte frei` : '') : ''); $('kampfinfo').textContent = 'Allein oder mit Freunden';
    $('arcinfo').textContent = wallet.arcade >= ARCADE.length ? 'Durchgespielt' : wallet.arcade ? `${wallet.arcade} von ${ARCADE.length} besiegt` : 'Acht Gegner bis zum Endboss'; document.querySelector('#m-kampf .t1').classList.toggle('first', t === 0);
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
    if (screen === 'title' || screen === 'kampf') this.ctx = 'npc'; if (screen === 'art') { this.mark(); this.cards(); } if (screen === 'fighter' || screen === 'npc') { this.cards(); this.mark(); $('fnext').textContent = this.ctx === 'npc' ? 'Weiter' : this.ctx === 'lobby' ? 'Bereit' : 'Fertig'; $('quick').hidden = this.ctx !== 'npc' || this.s.kampf.wer > 1 || this.s.kampf.art !== 'duell'; document.querySelector('#m-fighter .step').hidden = this.ctx !== 'npc'; }
    if (screen === 'kraft') this.on.baum(); if (screen === 'arcade') this.arcade(); if (screen === 'tasks') this.tasks(); if (screen === 'title' || screen === 'kampf') this.home(); if (screen === 'tutorial') this.tutorial(); if (screen === 'gym') this.drawGym(); if (screen === 'gwahl') this.drawPick(); if (screen === 'training') this.fein = false; if (screen === 'training') this.drills('drills', DRILLS, i => this.on.drill(i), true);
    this.screen = screen; document.querySelectorAll('.screen').forEach(e => { e.hidden = e.id !== 'm-' + screen; }); if (screen === 'kraft') $('m-kraft').scrollTop = 0; this.on.show(screen);
  }
}
