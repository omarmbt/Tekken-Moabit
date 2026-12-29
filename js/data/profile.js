// Profil: ein Hauptkämpfer (Platz p1) mit Level und Werten, der überall gilt. Liegt auf dem Gerät und lässt sich als Link sichern oder umziehen.
// Später kann hier eine Online-Speicherung andocken: load() und store() sind die einzigen Zugriffe.
import { cleanBeute } from './beute.js';
import { cleanFund } from './fund.js';
import { cleanWelt } from './welt.js';
import { LEVEL_MAX, WERT_MAX, need, levelOf, gesamt, fitOf } from './level.js';
import { cleanWeg, cleanMeister, meisterVon } from './baum.js';
import { cleanKar } from './karriere.js';
import { cleanGut } from './weisheit.js';
import { cleanGeheim } from './geheim.js';
import { FIGHTERS, TEMPLATES, HAUPT, RATING } from './fighters.js';
import { cleanHurt, feed } from './rito.js';
import { cleanLook } from './looks.js';
import { EXTRAS, REFUND, GIFT, TASKS, tasksFor, today, TASK_REWARD, ALL_REWARD, ARCADE } from './extras.js';

export const STATS = { kraft: ['Kraft', 'mehr Schaden, +2,5 % je Punkt'], leben: ['Leben', 'mehr Lebenspunkte, +3 % je Punkt'], tempo: ['Tempo', 'schneller laufen und fliegen, +2 % je Punkt'], ausdauer: ['Ausdauer', 'deine Puste kommt schneller zurück, +3 % je Punkt'], energie: ['Mana', 'Treffer laden mehr Mana für Spezial und Ki, +4 % je Punkt'] }; // der Schlüssel energie heißt überall sonst Mana
export const STAT_MAX = WERT_MAX;
export { LEVEL_MAX, need };
export const XP_FACTOR = { still: 0, weak: .5, medium: 1, strong: 1.7, boss: 2.6 };
export const cleanName = n => String(n ?? '').replace(/[^\p{L}\p{N} .-]/gu, '').trim().slice(0, 10).toUpperCase();

export function cleanStats(o, free = LEVEL_MAX) { const r = {}; for (const k in STATS) { const v = Math.max(0, Math.min(STAT_MAX, free, Math.floor(o?.[k]) || 0)); r[k] = v; free -= v; } return r; }
// alt = Stand von vor dem Zusammenlegen: Dort brauchte ein Level 80 + 40 je Level, der Balken bleibt gleich voll
function cleanSlot(o, alt = false) {
  if (!o || typeof o !== 'object') return null;
  const level = Math.max(1, Math.min(LEVEL_MAX, Math.floor(o.level) || 1)), stats = cleanStats(o.stats, level), xp = alt ? Math.floor((o.xp || 0) / (80 + 40 * level) * need(level)) : o.xp;
  return { name: cleanName(o.name) || 'NEU', look: cleanLook(o.look), level, xp: Math.max(0, Math.min(need(level) - 1, Math.floor(xp) || 0)), stats, wins: Math.max(0, Math.floor(o.wins) || 0), weg: cleanWeg(o.weg), kar: cleanKar(o.kar, o.wins) };
}
// Gemeinsam für das ganze Spiel: Taler, Freigeschaltetes, Arcade-Fortschritt, Tagesaufgaben
const int = (v, max) => Math.max(0, Math.min(max, Math.floor(v) || 0));
const refund = o => Array.isArray(o?.owned) ? Object.keys(REFUND).reduce((n, k) => n + (o.owned.includes(k) ? REFUND[k] : 0), 0) : 0;
// Angefangener Straßenkampf: stage = Etappen, die schon geschafft sind
const cleanLauf = o => o && int(o.stage, 4) ? { seed: int(o.seed, 2e9), stage: int(o.stage, 4), time: int(o.time, 1e6), kills: int(o.kills, 999) } : null;
// Aufgehobene Figuren: Name, Aussehen und das Level von früher. Mit ihnen kann man die Figur des Hauptkämpfers tauschen
const cleanAlt = o => Array.isArray(o) ? o.slice(0, 3).filter(f => f && typeof f === 'object').map(f => ({ name: cleanName(f.name) || 'NEU', look: cleanLook(f.look), level: Math.max(1, int(f.level, LEVEL_MAX)) })) : [];
const cleanWallet = o => ({ alt: cleanAlt(o?.alt), war: int(o?.war, LEVEL_MAX), /* Level der jetzigen Figur vor dem Zusammenlegen */ frage: ['wahl', 'neu'].includes(o?.frage) ? o.frage : '', /* offener Hinweis beim Start */ coins: int(int(o?.coins, 1e6) + refund(o), 1e6), gifts: int(o?.gifts, 99), owned: Array.isArray(o?.owned) ? Object.keys(EXTRAS).filter(k => o.owned.includes(k)) : [], arcade: int(o?.arcade, ARCADE.length), bag: int(o?.bag, 99999), sack: int(o?.sack, 999), konter: int(o?.konter, 999), /* Minispiel „Wer kontert am längsten?“ */ street: int(o?.street, 4), streetT: int(o?.streetT, 9999), /* beide aus der Zeit vor der echten Route */ route: int(o?.route, 5), routeT: int(o?.routeT, 9999), boss: Object.fromEntries(['beton', 'glut', 'nacht'].map(k => [k, int(o?.boss?.[k], 9999)])), /* Bestzeit je Riese in Sekunden, 0 = noch nicht besiegt */ boss2: Object.fromEntries(['beton', 'glut', 'nacht'].map(k => [k, [0, 1].map(i => int(o?.boss2?.[k]?.[i], 9999))])), /* dasselbe für Schwer und Albtraum */ beute: cleanBeute(o?.beute), fund: cleanFund(o?.fund), /* gefundene Waffen und Siegel */ /* Teile der Riesenwaffen */ welt: cleanWelt(o?.welt), geheim: cleanGeheim(o?.geheim), /* geheime Orte und Bitten in der Welt */ meister: cleanMeister(o?.meister), /* Treffer je Waffe */ gut: cleanGut(o?.gut), umbau: !!o?.umbau, rumble: int(o?.rumble, 99999), fights: o ? int(o.fights ?? 99, 999) : 0, /* Kämpfe bis zum Ende, blendet neue Knöpfe ein (ui/knoepfe.js). Alte Stände ohne Zahl haben alles */ lauf: cleanLauf(o?.lauf), rito: { hurt: cleanHurt(o?.rito?.hurt), day: String(o?.rito?.day ?? '').slice(0, 10), train: int(o?.rito?.train, 1e6) }, day: String(o?.day ?? '').slice(0, 10), done: Object.fromEntries(TASKS.map(t => [t.id, int(o?.done?.[t.id], t.goal)])), allDone: !!o?.allDone, learned: Array.isArray(o?.learned) ? [...new Set(o.learned.filter(k => /^[a-z0-9]{2,8}$/.test(k)))].slice(0, 60) : [] });
// Kronen gibt es nicht mehr, der Fähigkeiten-Baum löst sie ab. Punkte und Talente bleiben, für jede verdiente Krone ab der zweiten gibt es einmalig DANK Taler.
export const DANK = 50; let dank = 0; export const danke = () => { const n = dank; dank = 0; return n; };
const umbau = (slots, w) => { if (w.umbau) return 0; w.umbau = true; const n = slots.reduce((q, f) => q + (f ? Math.min(4, Math.floor(Object.entries(f.stats).reduce((v, [k, p]) => v + RATING[k] * p, 0) / 20)) : 0), 0) * DANK; w.coins = Math.min(1e6, w.coins + n); return n; };
export let wallet = cleanWallet(null);
const KEY = 'profil';
// Rito: eingesteckten Schaden gutschreiben. Liefert, wie viel davon zählt. Ab dem nächsten Kampf ist er stärker.
const grow = () => { TEMPLATES.rito.hurt = wallet.rito.hurt; };
export function hurtRito(dmg, training = false, day = today()) { const n = feed(wallet.rito, dmg, training, day); grow(); store(); return n; }
// ---- Aus mehreren wird einer (5.69): früher gab es drei eigene Kämpfer mit je einem Level und dazu ein eigenes Level in der offenen Welt ----
// Das höchste Level gilt, Techniken und Karriere aller werden zusammengelegt. Die anderen Figuren bleiben in w.alt aufgehoben. Nichts geht verloren, auch wenn die Frage nie beantwortet wird.
function einer(slots, w) {
  const L = slots.filter(Boolean); if (!L.length) return null; const best = L.reduce((a, b) => gesamt(b) > gesamt(a) ? b : a), W = levelOf(w.welt.xp), welt = w.welt.xp > gesamt(best), f = { ...best }, sum = (g, h) => typeof g === 'number' ? g + (h || 0) : g;
  if (welt) { f.level = W.lv; f.xp = W.rest; if (Object.values(w.welt.pkt).some(Boolean)) f.stats = cleanStats(w.welt.pkt, W.lv); }
  for (const o of L) if (o !== best) {
    f.wins += o.wins; f.weg = cleanWeg({ tech: [...f.weg.tech, ...o.weg.tech], ueb: Object.fromEntries(Object.keys(f.weg.ueb).map(k => [k, Math.max(f.weg.ueb[k], o.weg.ueb[k])])), ziel: f.weg.ziel });
    const a = f.kar, b = o.kar, k = {}; for (const x in a) k[x] = x === 'serie' ? a.serie : ['best', 'kombo'].includes(x) ? Math.max(a[x], b[x]) : typeof a[x] === 'object' ? Object.fromEntries(Object.keys(a[x]).map(y => [y, sum(a[x][y], b[x][y])])) : sum(a[x], b[x]); f.kar = cleanKar(k, f.wins);
  }
  w.alt = [...L.filter(o => o !== best).map(({ name, look, level }) => ({ name, look, level })), ...w.alt].slice(0, 3); w.war = best.level; w.frage = L.length > 1 ? 'wahl' : w.welt.xp ? 'neu' : ''; return f;
}
// Figur tauschen: Name und Aussehen wechseln, Level, Werte, Techniken und Karriere bleiben beim Hauptkämpfer
export function tauschen(i) { const f = FIGHTERS[HAUPT], a = wallet.alt[i]; if (!f || !a) return false; wallet.alt[i] = { name: f.name, look: f.look, level: wallet.war || f.level }; f.name = a.name; f.look = a.look; wallet.war = a.level; store(); return true; }
export function beantwortet() { wallet.frage = ''; store(); }
// Der erste eigene Kämpfer übernimmt, was man in der offenen Welt schon erreicht hat
export function anlegen(f) { const w = wallet.welt, { lv, rest } = levelOf(w.xp); if (w.xp) { f.level = lv; f.xp = rest; f.stats = cleanStats(w.pkt, lv); } FIGHTERS[HAUPT] = f; store(); return f; }
// So viel Erfahrung insgesamt hat man in der offenen Welt (oder auf dem anderen Gerät) erreicht. Es geht nie zurück. Liefert neue Level.
export function erreicht(total, geschenk = true) { const f = FIGHTERS[HAUPT]; if (!f) { wallet.welt.xp = Math.max(wallet.welt.xp, total); return 0; } if (total <= gesamt(f)) return 0; const l = levelOf(total), up = l.lv - f.level; f.level = l.lv; f.xp = l.rest; if (geschenk) wallet.gifts = Math.min(99, wallet.gifts + up); return up; }
// Der Eintrag in der offenen Welt zeigt immer Level und Werte des Hauptkämpfers, sein Körper zeigt das Training
function abgleich() { const f = FIGHTERS[HAUPT]; if (!f?.stats || !f.look) return; wallet.welt.xp = gesamt(f); wallet.welt.pkt = cleanStats(f.stats, f.level); const fit = f.look.schlank ? 0 : fitOf(f); if (fit) f.look.fit = fit; else delete f.look.fit; }
const lesen = (o, alt) => { const slots = (Array.isArray(o) ? o : o?.slots || o?.s || []).slice(0, 3).map(q => cleanSlot(q, alt)), w = cleanWallet(o?.wallet || o?.w); let d = 0; if (alt) d = umbau(slots, w); return { f: alt ? einer(slots, w) : slots[0] || null, w, d }; };
export function load() {
  let o = null, roh = null; try { roh = localStorage.getItem(KEY); o = JSON.parse(roh); } catch { /* privat */ } const alt = !!o && !(o.v >= 3); if (alt) try { if (!localStorage.getItem(KEY + '_vorher')) localStorage.setItem(KEY + '_vorher', roh); } catch { /* voll */ } // der alte Stand bleibt unverändert liegen
  const r = lesen(o, alt); FIGHTERS[HAUPT] = r.f; wallet = r.w; dank = r.d; grow(); if (o) store();
}
export function store() { abgleich(); try { localStorage.setItem(KEY, JSON.stringify({ v: 3, slots: [FIGHTERS[HAUPT]], wallet })); return true; } catch { return false; } }
export const owns = key => !EXTRAS[key] || wallet.owned.includes(key) || key.startsWith('hat:') && wallet.owned.some(o => EXTRAS[o]?.set === key.slice(4));
export function buy(key) { const e = EXTRAS[key]; if (!e?.price || owns(key) || wallet.coins < e.price) return false; wallet.coins -= e.price; wallet.owned.push(key); store(); return true; }
// Geschenk auspacken: Taler oder ein noch fehlendes Teil. rnd = Zufall (für Tests austauschbar)
export function openGift(rnd = Math.random) {
  if (!wallet.gifts) return null; wallet.gifts--; const free = Object.keys(EXTRAS).filter(k => EXTRAS[k].price <= GIFT.upTo && !owns(k)); let g;
  if (free.length && rnd() < GIFT.item) { g = { key: free[Math.floor(rnd() * free.length)] }; wallet.owned.push(g.key); } else { g = { coins: GIFT.min + Math.round(rnd() * (GIFT.max - GIFT.min) / 5) * 5 }; wallet.coins = Math.min(1e6, wallet.coins + g.coins); } store(); return g;
}
export function unlock(key) { if (owns(key)) return false; wallet.owned.push(key); return true; }
export function daily(day = today()) { if (wallet.day !== day) { wallet.day = day; wallet.done = Object.fromEntries(TASKS.map(t => [t.id, 0])); wallet.allDone = false; } return tasksFor(day).map(t => ({ ...t, have: wallet.done[t.id] })); }
// Ergebnis eines Kampfs auf die Tagesaufgaben anrechnen, liefert neu geschaffte
export function progress(m, day = today()) { wallet.fights = Math.min(999, wallet.fights + 1); const list = daily(day), fresh = []; for (const t of list) { if (t.have >= t.goal) continue; wallet.done[t.id] = Math.min(t.goal, t.have + t.count(m)); if (wallet.done[t.id] >= t.goal) { fresh.push(t.text); wallet.coins += TASK_REWARD; } } if (!wallet.allDone && list.every(t => wallet.done[t.id] >= t.goal)) { wallet.allDone = true; wallet.coins += ALL_REWARD; fresh.push('Alle Aufgaben des Tages'); } return fresh; }
export function learn(id) { if (wallet.learned.includes(id)) return false; wallet.learned.push(id); store(); return true; }
// Was der gewählte Kämpfer außer Werten kann: Techniken aus seinem Baum und die Meisterschaft des Spielers
export const kannVon = id => [...(FIGHTERS[id]?.weg?.tech || []), ...meisterVon(wallet.meister)];
export const points = f => f.level - Object.values(f.stats).reduce((a, b) => a + b, 0); // ein Punkt je Level, auch für das erste
export function gainXp(f, xp) { let up = 0; f.xp += Math.round(xp); while (f.level < LEVEL_MAX && f.xp >= need(f.level)) { f.xp -= need(f.level); f.level++; up++; } if (f.level >= LEVEL_MAX) f.xp = 0; wallet.gifts = Math.min(99, wallet.gifts + up); return up; /* je Level ein Geschenk */ }

// Sicherung als Text für einen Link. Wird beim Einlesen genauso streng geprüft wie gespeicherte Daten.
// konto = Spielerkonto für Rangliste und Freunde (net/konto.js), wird dort geprüft
export function toCode(konto) { abgleich(); const b = new TextEncoder().encode(JSON.stringify({ v: 3, s: [FIGHTERS[HAUPT]], w: wallet, ...(konto ? { k: konto } : {}) })); let s = ''; b.forEach(c => { s += String.fromCharCode(c); }); return btoa(s).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', ''); }
// Liefert [Hauptkämpfer] mit wallet und konto. Alte Links (ohne v) werden genauso zusammengelegt wie ein alter Stand auf dem Gerät. Ganz alte ohne Taler lassen die jetzigen Taler in Ruhe.
export function fromCode(code) { const m = /(?:profil=)?([\w-]{20,})\s*$/.exec(code || ''); if (!m) return null; try { const b = atob(m[1].replaceAll('-', '+').replaceAll('_', '/')), o = JSON.parse(new TextDecoder().decode(Uint8Array.from(b, c => c.charCodeAt(0)))), L = Array.isArray(o); if (!L && !Array.isArray(o?.s)) return null; const r = lesen(o, !(o.v >= 3)), s = [r.f]; s.wallet = L ? null : r.w; s.alt = r.w; s.konto = !L && o.k && typeof o.k === 'object' ? o.k : null; return r.f || s.konto ? s : null; } catch { return null; } }
export function apply(s) { FIGHTERS[HAUPT] = s[0]; if (s.wallet) wallet = s.wallet; else Object.assign(wallet, { alt: s.alt.alt, war: s.alt.war, frage: s.alt.frage }); grow(); store(); }
