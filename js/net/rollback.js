// Online-Kampf ohne spürbare Verzögerung: Jedes Handy rechnet den ganzen Kampf selbst. Übertragen werden nur die Tasten.
// Fehlt die Eingabe des anderen noch, wird sie geraten. War sie falsch, wird zurückgespult und neu gerechnet.
import { step } from '../sim/fight.js';

export const DELAY = 2, MAX_AHEAD = 9; // eigene Eingabe um 2 Schritte verzögert, höchstens 9 Schritte raten
const clone = s => structuredClone(s);

export class Session {
  // local: 0 oder 1 = eigener Kämpfer, -1 = nur zuschauen
  constructor(state, local) {
    this.s = state; this.local = local; this.cur = 0; this.inputs = [[], []]; this.used = [[], []]; this.saved = new Map(); this.seen = new Set(); this.dirty = Infinity; this.remoteCur = 0; this.remoteLead = 0; this.ack = 0; this.skip = 0;
    if (local >= 0) for (let i = 0; i < DELAY; i++) { this.inputs[0][i] = 0; this.inputs[1][i] = 0; }
  }
  confirmed(p) { return this.inputs[p].length; }
  get lead() { return this.cur - this.remoteCur; }
  // Eingaben des anderen ab Schritt from. Unbekannte Lücken werden nicht angenommen.
  receive(p, from, list) {
    const I = this.inputs[p]; if (p === this.local || !Array.isArray(list) || !Number.isInteger(from) || from < 0 || from > I.length || list.length > 600) return;
    for (let k = 0; k < list.length; k++) { const f = from + k; if (f < I.length) continue; const v = list[k] & 0x1ffff; I[f] = v; if (f < this.cur && this.used[p][f] !== v) this.dirty = Math.min(this.dirty, f); }
  }
  // Paket an den anderen: alles, was er noch nicht bestätigt hat
  packet() { const from = Math.max(0, Math.min(this.ack, this.confirmed(this.local))); return { f: from, i: this.inputs[this.local].slice(from, from + 240), c: this.cur, l: this.lead, a: this.confirmed(1 - this.local) }; }
  onPacket(p, m) { this.receive(p, m.f, m.i); if (Number.isInteger(m.a)) this.ack = Math.max(this.ack, m.a); if (Number.isInteger(m.c) && m.c >= this.remoteCur) { this.remoteCur = m.c; this.remoteLead = +m.l || 0; } }

  run(out) { // genau einen Schritt rechnen
    const f = this.cur; this.saved.set(f, clone(this.s)); this.saved.delete(f - MAX_AHEAD - 6);
    const pick = p => { const I = this.inputs[p]; return f < I.length ? I[f] : p === this.local ? 0 : (I[I.length - 1] ?? 0) & ~0x7f0 | (I[I.length - 1] ?? 0) & 0x340; }, a = pick(0), b = pick(1); // geraten: Richtung, Block, Ducken und Sprung bleiben, Schläge nicht
    this.used[0][f] = a; this.used[1][f] = b; step(this.s, a, b); this.cur++;
    for (const e of this.s.events) { const k = f + e.type + (e.who ?? '') + (e.move ?? ''); if (!this.seen.has(k)) { this.seen.add(k); out.push(e); } }
  }
  // Einen Takt weiter. read() liefert die eigene Eingabe. Gibt die neuen Ereignisse zurück oder null, wenn gewartet wird.
  tick(read) {
    const out = [];
    if (this.dirty < this.cur) { const to = this.cur, back = this.saved.get(this.dirty); if (back) { this.s = clone(back); this.cur = this.dirty; while (this.cur < to) this.run(out); } this.dirty = Infinity; }
    if (this.local < 0) { if (this.cur >= Math.min(this.confirmed(0), this.confirmed(1))) return out.length ? out : null; this.run(out); return out; }
    const behind = this.cur - this.confirmed(1 - this.local); if (behind >= MAX_AHEAD) return out.length ? out : null;
    if (++this.skip > 12 && (this.lead - this.remoteLead) / 2 > 1.5) { this.skip = 0; return out; } // wer vorausläuft, wartet ab und zu einen Takt
    this.inputs[this.local][this.cur + DELAY] = read() & 0x1ffff; this.run(out); return out;
  }
  // Prüfsumme eines Zustands, in dem beide Eingaben sicher sind
  sum(s = this.s) { let h = 7; for (const f of s.f) for (const v of [f.x, f.y, f.z, f.hp, f.energy, f.sf]) h = (h * 31 + Math.round(v * 1000)) % 1000003; return h; }
}
