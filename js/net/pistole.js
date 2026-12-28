// Wer darf die geheime Pistole ziehen? Nur, wessen Gerät einen der Schlüssel hat, die hier als Besitzer eingetragen sind.
// Der geheime Teil entsteht auf dem Gerät und bleibt dort (localStorage 'pistole', nicht im Sicherungslink). Hier im öffentlichen Code steht nur der Freischalt-Code, damit kann niemand etwas anfangen.
// Zu Beginn jedes Online-Kampfs unterschreibt das Gerät genau diesen Kampf. Jedes andere Gerät prüft das selbst, ohne Unterschrift nimmt es die Pistole nicht an.
import { newKey, keyFrom, secretOf, toHex, isKey, sign, verify } from './nostr.js';

export const OWNERS = [ // Freischalt-Codes der Geräte des Besitzers (öffentlich, kein Geheimnis)
  '1b951b629a8b1bde093225fa6d7a6107118b69c31e3f1f202140db055d8b4318', // Gerät 1, 28.12.2026
];
const BOX = 'pistole', enc = new TextEncoder();
export const newSalt = () => toHex(crypto.getRandomValues(new Uint8Array(8))), cleanSalt = s => /^[0-9a-f]{16}$/.test(s) ? s : ''; // Zufallszahl je Gerät und Besuch: eine alte Unterschrift passt nie zu einem neuen Kampf

export class Pistole {
  constructor(box = globalThis.localStorage) { this.box = box; let d = null; try { d = box.getItem(BOX); } catch { /* privat */ } if (isKey(d)) try { this.key = keyFrom(d); } catch { /* kaputt */ } }
  create() { if (this.key) return true; const k = newKey(); try { this.box.setItem(BOX, secretOf(k)); if (this.box.getItem(BOX) !== secretOf(k)) return false; } catch { return false; } this.key = k; return true; }
  get code() { return this.key ? toHex(this.key.pub) : ''; }
  get mine() { return !!this.key && OWNERS.includes(this.code); }
  async prove(text) { return { k: this.code, s: await sign(this.key, await digest(text)) }; }
}
const digest = async t => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(t)));
// Was unterschrieben wird: Raum, Kampf, Platz und die Zufallszahlen aller. Die eigene Zahl setzt jeder selbst ein.
export const matchText = (code, info, seat, me, salt) => ['tekken-moabit-pistole', code, info.no, info.seed, seat, ...info.p.map(p => p.id === me ? salt : p.salt || '')].join('|');
export const cleanProof = o => isKey(o?.k) && /^[0-9a-f]{128}$/.test(o?.s) ? { k: o.k, s: o.s } : null;
export async function checkProof(o, text) { const q = cleanProof(o); try { return !!q && OWNERS.includes(q.k) && await verify(q.k, await digest(text), q.s); } catch { return false; } }
