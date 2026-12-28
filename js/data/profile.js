// Profil: drei eigene Kämpfer mit Level und Werten. Liegt auf dem Gerät und lässt sich als Link sichern oder umziehen.
// Später kann hier eine Online-Speicherung andocken: load() und store() sind die einzigen Zugriffe.
import { cleanBeute } from './beute.js';
import { cleanWelt } from './welt.js';
import { cleanWeg, cleanMeister, meisterVon } from './baum.js';
import { cleanKar } from './karriere.js';
import { cleanGut } from './weisheit.js';
import { FIGHTERS, TEMPLATES, SLOTS, RATING } from './fighters.js';
import { cleanHurt, feed } from './rito.js';
import { cleanLook } from './looks.js';
import { EXTRAS, REFUND, GIFT, TASKS, tasksFor, today, TASK_REWARD, ALL_REWARD, ARCADE } from './extras.js';

export const STATS = { kraft: ['Kraft', 'mehr Schaden, +2,5 % je Punkt'], leben: ['Leben', 'mehr Lebenspunkte, +3 % je Punkt'], tempo: ['Tempo', 'schneller laufen und fliegen, +2 % je Punkt'], energie: ['Energie', 'Treffer laden mehr Energie, +4 % je Punkt'] };
export const STAT_MAX = 10, LEVEL_MAX = 25;
// Erfahrung: so viel braucht man von Level n zu n+1
export const need = level => 80 + 40 * level;
export const XP_FACTOR = { still: 0, weak: .5, medium: 1, strong: 1.7, boss: 2.6 };
export const cleanName = n => String(n ?? '').replace(/[^\p{L}\p{N} .-]/gu, '').trim().slice(0, 10).toUpperCase();

export function cleanStats(o, free = LEVEL_MAX - 1) { const r = {}; for (const k in STATS) { const v = Math.max(0, Math.min(STAT_MAX, free, Math.floor(o?.[k]) || 0)); r[k] = v; free -= v; } return r; }
function cleanSlot(o) {
  if (!o || typeof o !== 'object') return null;
  const level = Math.max(1, Math.min(LEVEL_MAX, Math.floor(o.level) || 1)), stats = cleanStats(o.stats, level - 1);
  return { name: cleanName(o.name) || 'NEU', look: cleanLook(o.look), level, xp: Math.max(0, Math.min(need(level) - 1, Math.floor(o.xp) || 0)), stats, wins: Math.max(0, Math.floor(o.wins) || 0), weg: cleanWeg(o.weg), kar: cleanKar(o.kar, o.wins) };
}
// Gemeinsam für alle drei Kämpfer: Taler, Freigeschaltetes, Arcade-Fortschritt, Tagesaufgaben
const int = (v, max) => Math.max(0, Math.min(max, Math.floor(v) || 0));
const refund = o => Array.isArray(o?.owned) ? Object.keys(REFUND).reduce((n, k) => n + (o.owned.includes(k) ? REFUND[k] : 0), 0) : 0;
// Angefangener Straßenkampf: stage = Etappen, die schon geschafft sind
const cleanLauf = o => o && int(o.stage, 4) ? { seed: int(o.seed, 2e9), stage: int(o.stage, 4), time: int(o.time, 1e6), kills: int(o.kills, 999) } : null;
const cleanWallet = o => ({ coins: int(int(o?.coins, 1e6) + refund(o), 1e6), gifts: int(o?.gifts, 99), owned: Array.isArray(o?.owned) ? Object.keys(EXTRAS).filter(k => o.owned.includes(k)) : [], arcade: int(o?.arcade, ARCADE.length), bag: int(o?.bag, 99999), sack: int(o?.sack, 999), konter: int(o?.konter, 999), /* Minispiel „Wer kontert am längsten?“ */ street: int(o?.street, 4), streetT: int(o?.streetT, 9999), /* beide aus der Zeit vor der echten Route */ route: int(o?.route, 5), routeT: int(o?.routeT, 9999), boss: Object.fromEntries(['beton', 'glut', 'nacht'].map(k => [k, int(o?.boss?.[k], 9999)])), /* Bestzeit je Riese in Sekunden, 0 = noch nicht besiegt */ boss2: Object.fromEntries(['beton', 'glut', 'nacht'].map(k => [k, [0, 1].map(i => int(o?.boss2?.[k]?.[i], 9999))])), /* dasselbe für Schwer und Albtraum */ beute: cleanBeute(o?.beute), /* Teile der Riesenwaffen */ welt: cleanWelt(o?.welt), meister: cleanMeister(o?.meister), /* Treffer je Waffe */ gut: cleanGut(o?.gut), umbau: !!o?.umbau, rumble: int(o?.rumble, 99999), fights: o ? int(o.fights ?? 99, 999) : 0, /* Kämpfe bis zum Ende, blendet neue Knöpfe ein (ui/knoepfe.js). Alte Stände ohne Zahl haben alles */ lauf: cleanLauf(o?.lauf), rito: { hurt: cleanHurt(o?.rito?.hurt), day: String(o?.rito?.day ?? '').slice(0, 10), train: int(o?.rito?.train, 1e6) }, day: String(o?.day ?? '').slice(0, 10), done: Object.fromEntries(TASKS.map(t => [t.id, int(o?.done?.[t.id], t.goal)])), allDone: !!o?.allDone, learned: Array.isArray(o?.learned) ? [...new Set(o.learned.filter(k => /^[a-z0-9]{2,8}$/.test(k)))].slice(0, 60) : [] });
// Kronen gibt es nicht mehr, der Fähigkeiten-Baum löst sie ab. Punkte und Talente bleiben, für jede verdiente Krone ab der zweiten gibt es einmalig DANK Taler.
export const DANK = 50; let dank = 0; export const danke = () => { const n = dank; dank = 0; return n; };
const umbau = (slots, w) => { if (w.umbau) return 0; w.umbau = true; const n = slots.reduce((q, f) => q + (f ? Math.min(4, Math.floor(Object.entries(f.stats).reduce((v, [k, p]) => v + RATING[k] * p, 0) / 20)) : 0), 0) * DANK; w.coins = Math.min(1e6, w.coins + n); return n; };
export let wallet = cleanWallet(null);
const KEY = 'profil';
// Rito: eingesteckten Schaden gutschreiben. Liefert, wie viel davon zählt. Ab dem nächsten Kampf ist er stärker.
const grow = () => { TEMPLATES.rito.hurt = wallet.rito.hurt; };
export function hurtRito(dmg, training = false, day = today()) { const n = feed(wallet.rito, dmg, training, day); grow(); store(); return n; }
export function load() { let o = null; try { o = JSON.parse(localStorage.getItem(KEY)); } catch { /* privat */ } SLOTS.forEach((k, i) => { FIGHTERS[k] = cleanSlot(o?.slots?.[i]); }); wallet = cleanWallet(o?.wallet); dank = umbau(SLOTS.map(k => FIGHTERS[k]), wallet); grow(); if (dank || refund(o?.wallet)) store(); }
export function store() { try { localStorage.setItem(KEY, JSON.stringify({ v: 2, slots: SLOTS.map(k => FIGHTERS[k]), wallet })); return true; } catch { return false; } }
export function removeSlot(k) { if (!SLOTS.includes(k) || !FIGHTERS[k]) return false; FIGHTERS[k] = null; store(); return true; } // für immer weg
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
export const points = f => f.level - 1 - Object.values(f.stats).reduce((a, b) => a + b, 0);
export function gainXp(f, xp) { let up = 0; f.xp += Math.round(xp); while (f.level < LEVEL_MAX && f.xp >= need(f.level)) { f.xp -= need(f.level); f.level++; up++; } if (f.level >= LEVEL_MAX) f.xp = 0; wallet.gifts = Math.min(99, wallet.gifts + up); return up; /* je Level ein Geschenk */ }

// Sicherung als Text für einen Link. Wird beim Einlesen genauso streng geprüft wie gespeicherte Daten.
// konto = Spielerkonto für Rangliste und Freunde (net/konto.js), wird dort geprüft
export function toCode(konto) { const b = new TextEncoder().encode(JSON.stringify({ s: SLOTS.map(k => FIGHTERS[k]), w: wallet, ...(konto ? { k: konto } : {}) })); let s = ''; b.forEach(c => { s += String.fromCharCode(c); }); return btoa(s).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', ''); }
export function fromCode(code) { const m = /(?:profil=)?([\w-]{20,})\s*$/.exec(code || ''); if (!m) return null; try { const b = atob(m[1].replaceAll('-', '+').replaceAll('_', '/')), o = JSON.parse(new TextDecoder().decode(Uint8Array.from(b, c => c.charCodeAt(0)))), a = Array.isArray(o) ? o : o?.s; if (!Array.isArray(a)) return null; const s = SLOTS.map((_, i) => cleanSlot(a[i])); s.wallet = Array.isArray(o) ? null : cleanWallet(o.w); if (s.wallet) umbau(s, s.wallet); s.konto = !Array.isArray(o) && o.k && typeof o.k === 'object' ? o.k : null; return s.some(Boolean) || s.konto ? s : null; } catch { return null; } }
export function apply(slots) { SLOTS.forEach((k, i) => { FIGHTERS[k] = slots[i]; }); if (slots.wallet) wallet = slots.wallet; grow(); store(); }
