// Online-Kampf ohne spürbare Verzögerung: Jedes Handy rechnet den ganzen Kampf selbst. Übertragen werden nur die Tasten.
// Fehlt die Eingabe des anderen noch, wird sie geraten. War sie falsch, wird zurückgespult und neu gerechnet.
import { step, IN } from '../sim/fight.js';

export const DELAY = 2, MAX_AHEAD = 9; // eigene Eingabe um 2 Schritte verzögert, höchstens 9 Schritte raten
export const INPUT_MASK = 0x3ffffff, HIT_BITS = 0x7fe; // alle Eingabe-Bits (IN in fight.js), Bits 1 bis 10 sind Knöpfe
const clone = s => structuredClone(s);

export class Session {
  // local: eigener Kämpfer, -1 = nur zuschauen. own: alle, für die dieses Gerät die Tasten liefert (beim Gastgeber auch Computergegner)
  constructor(state, local, extra = []) {
    const n = this.n = state.f.length, all = this.all = [...Array(n).keys()]; this.s = state; this.local = local; this.own = new Set(local < 0 ? extra : [local, ...extra]); this.cur = 0; this.inputs = all.map(() => []); this.used = all.map(() => []); this.saved = new Map(); this.seen = new Set(); this.guns = new Set(); /* wer die Pistole ziehen darf, siehe pistole.js */ this.dirty = Infinity; this.far = all.map(() => ({ cur: 0, lead: 0, got: all.map(() => 0) })); this.skip = 0; this.behalten = MAX_AHEAD + 6; /* so viele alte Zustände bleiben */ this.bis = new Map(); /* Platz, den dieses Gerät nur noch bis zu diesem Schritt spielt, siehe rueckkehr.js */
    for (let i = 0; i < DELAY; i++) for (const I of this.inputs) I[i] = 0;
  }
  confirmed(p) { return this.inputs[p].length; }
  get safe() { return Math.min(...this.inputs.map(I => I.length)); } // bis hier sind alle Eingaben da
  get others() { return this.all.filter(p => !this.own.has(p)); }
  // Der Langsamste der anderen gibt das Tempo vor
  get slow() { return this.others.reduce((m, p) => !m || this.far[p].cur < m.cur ? this.far[p] : m, null); }
  get lead() { const q = this.slow; return q ? this.cur - q.cur : 0; }
  // Eingaben des anderen ab Schritt from. Unbekannte Lücken werden nicht angenommen.
  // Pistole ohne gültigen Nachweis: ab da wird nichts mehr angenommen (liefert false). Kommt der Nachweis noch, geht es weiter, sonst gilt er nach einer Weile als weg.
  receive(p, from, list) {
    const I = this.inputs[p]; if (!I || this.own.has(p) || !Array.isArray(list) || !Number.isInteger(from) || from < 0 || from > I.length || list.length > 600) return;
    for (let k = 0; k < list.length; k++) { const f = from + k; if (f < I.length) continue; const v = list[k] & INPUT_MASK; if (v & IN.GUN && !this.guns.has(p)) return false; I[f] = v; if (f < this.cur && this.used[p][f] !== v) this.dirty = Math.min(this.dirty, f); }
  }
  // Paket für Kämpfer p: alle Tasten, die noch nicht jeder andere bestätigt hat
  packet(p = this.local) { const from = Math.max(0, Math.min(this.confirmed(p), ...this.others.map(q => this.far[q].got[p]))); return { p, f: from, i: this.inputs[p].slice(from, from + 240), c: this.cur, l: this.lead, a: this.inputs.map(I => I.length) }; }
  onPacket(p, m) {
    const ok = this.receive(p, m.f, m.i), F = this.far[p]; if (!F) return ok;
    if (Array.isArray(m.a)) for (const q of this.all) if (Number.isInteger(m.a[q])) F.got[q] = Math.max(F.got[q], Math.min(m.a[q], this.inputs[q].length)); if (Number.isInteger(m.c) && m.c >= F.cur) { F.cur = m.c; F.lead = +m.l || 0; } return ok;
  }
  // Ein Spieler ist weg: dieses Gerät übernimmt ihn. Was bisher geraten war, gilt ab jetzt für alle.
  adopt(p) { if (this.own.has(p)) return; const I = this.inputs[p]; for (let f = I.length; f < this.cur + DELAY; f++) I[f] = this.used[p][f] ?? 0; this.own.add(p); }
  // Der Computer hat meinen Platz ab Schritt h gespielt: eigene Tasten ab da vergessen. false = der Zustand von damals ist nicht mehr da
  abgeben(h) { const p = this.local, I = this.inputs[p]; this.own.delete(p); this.halt = false; if (h < I.length) I.length = h; if (h < this.cur) { if (!this.saved.has(h)) return false; this.dirty = Math.min(this.dirty, h); } return true; }

  run(out, sicher = false) { // genau einen Schritt rechnen. sicher = alle Tasten sind da, der Zustand wird nie mehr gebraucht
    const f = this.cur; if (!sicher) this.saved.set(f, clone(this.s)); this.saved.delete(f - this.behalten);
    const pick = p => { const I = this.inputs[p]; return f < I.length ? I[f] : this.own.has(p) ? 0 : (I[I.length - 1] ?? 0) & ~HIT_BITS | (I[I.length - 1] ?? 0) & 0x340; }, v = this.all.map(pick); // geraten: Richtung, Block, Ausweichen und Sprung bleiben, Schläge nicht
    v.forEach((x, p) => { this.used[p][f] = x; }); step(this.s, ...v); this.cur++;
    for (const e of this.s.events) { const k = f + e.type + (e.who ?? '') + (e.move ?? '') + (this.n > 2 ? e.to ?? '' : ''); if (!this.seen.has(k)) { this.seen.add(k); out.push(e); } }
  }
  // Einen Takt weiter. read(p) liefert die Eingabe für jeden eigenen Kämpfer. Gibt die neuen Ereignisse zurück oder null, wenn gewartet wird.
  tick(read) {
    const out = []; if (this.halt) return null; // wartet auf den Gastgeber, siehe Heimkehr
    if (this.dirty < this.cur) { const to = this.cur, back = this.saved.get(this.dirty); if (back) { this.s = clone(back); this.cur = this.dirty; while (this.cur < to) this.run(out); } this.dirty = Infinity; }
    if (!this.own.size) { if (this.cur >= this.safe) return out.length ? out : null; this.run(out, this.dirty === Infinity); return out; }
    const behind = this.cur - Math.min(Infinity, ...this.all.filter(p => !this.own.has(p)).map(p => this.confirmed(p))); if (behind >= MAX_AHEAD) return out.length ? out : null;
    if (++this.skip > 12 && (this.lead - (this.slow?.lead || 0)) / 2 > 1.5) { this.skip = 0; return out; } // wer vorausläuft, wartet ab und zu einen Takt
    for (const [p, ab] of this.bis) if (this.inputs[p].length >= ab) { this.bis.delete(p); this.own.delete(p); }
    for (const p of this.own) if (this.inputs[p].length <= this.cur + DELAY) this.inputs[p][this.cur + DELAY] = read(p) & INPUT_MASK; this.run(out); return out;
  }
  // Prüfsumme eines Zustands, in dem beide Eingaben sicher sind
  sum(s = this.s) { let h = 7; for (const f of s.f) for (const v of [f.x, f.y, f.z, f.hp, f.energy, f.sf]) h = (h * 31 + Math.round(v * 1000)) % 1000003; return h; }
}
