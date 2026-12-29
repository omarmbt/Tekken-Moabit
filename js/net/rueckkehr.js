// Verbindung kurz weg: Der Computer übernimmt den Platz, und wer zurückkommt, bekommt ihn wieder.
// Der Gastgeber merkt sich, ab welchem Schritt (h) der Computer spielte. Der Gast vergisst seine eigenen Tasten ab h, holt alles Verpasste
// im Schnelldurchlauf nach und spielt ab einem vereinbarten Schritt (ab) wieder selbst. Übertragen werden nur Tasten, nie ein Spielstand.
import { DELAY } from './rollback.js';

export const HOLEN = { stille: 480, start: 420, halten: 90, stueck: 240, takt: 12, nah: 90 }; // Schritte: so lange still, bis der Computer übernimmt (am Anfang etwas mehr) | so viele alte Zustände hebt ein Gast auf | Tasten je Paket | Abstand der Pakete | so nah muss er dran sein
// Tasten bleiben oft lange gleich: [Wert, Anzahl, Wert, Anzahl, …]
export const packen = L => { const o = []; for (const v of L) if (o.length && o.at(-2) === v) o[o.length - 1]++; else o.push(v, 1); return o; };
export const auspacken = L => { const o = []; if (Array.isArray(L)) for (let k = 0; k + 1 < L.length && o.length < 600; k += 2) for (let n = Math.min(600, L[k + 1] | 0); n > 0; n--) o.push(L[k] | 0); return o; };

// Beim Gastgeber
export class Vertretung {
  constructor(S, send) { this.S = S; this.send = send; this.K = new Map(); this.k = 0; } // send(platz, nachricht)
  weg(p) { this.K.set(p, { k: ++this.k, h: this.S.inputs[p].length, ab: 0, t: -99 }); this.S.bis.delete(p); this.S.adopt(p); }
  // Paket von einem, der weg war. n = laufender Takt. Liefert true, wenn er seinen Platz gerade zurückbekommt
  hoer(p, m, n) {
    const q = this.K.get(p), S = this.S; if (!q || !Array.isArray(m.a) || m.a.length !== S.n || !m.a.every(v => Number.isInteger(v) && v >= 0)) return false;
    const reif = n - q.t >= HOLEN.takt, offen = m.r === q.k; if (!offen && !q.ab) { if (reif) { q.t = n; this.send(p, { t: 'rueck', k: q.k, h: q.h }); } return false; }
    if (offen) S.onPacket(p, m); const fehlt = Math.max(...S.inputs.map((I, i) => I.length - m.a[i])); let da = false;
    if (!q.ab && fehlt <= HOLEN.nah) { q.ab = S.cur + DELAY + Math.max(0, fehlt) + 40; S.bis.set(p, q.ab); da = true; }
    if ((reif || da) && (offen || fehlt > 20)) { q.t = n; this.send(p, { t: 'nach', k: q.k, ab: q.ab, b: S.inputs.flatMap((I, i) => I.length > m.a[i] ? [{ p: i, f: m.a[i], i: packen(I.slice(m.a[i], m.a[i] + HOLEN.stueck)) }] : []) }); }
    return da;
  }
}
// Beim Gast
export class Heimkehr {
  constructor(S) { this.S = S; this.k = 0; this.ab = 0; this.offen = false; this.fremd = false; S.behalten = HOLEN.halten; }
  get aktiv() { return this.offen || this.fremd; }
  // Der Gastgeber schickt Tasten für meinen eigenen Platz: Dort spielt längst der Computer. Sofort anhalten, damit nichts auseinanderläuft.
  eigen(m) { if (!this.aktiv && Number.isInteger(m.f) && Array.isArray(m.i) && m.f + m.i.length > this.ab) { this.fremd = this.S.halt = true; this.S.own.delete(this.S.local); } else if (this.offen) this.S.receive(this.S.local, m.f, m.i); }
  // Liefert false, wenn der alte Stand schon weg ist: dann geht es nur zurück in den Raum
  rueck(m) { if (!Number.isInteger(m.k) || m.k <= this.k || !Number.isInteger(m.h) || m.h < 0) return true; this.k = m.k; this.ab = 0; this.offen = true; this.fremd = false; return this.S.abgeben(m.h); }
  nach(m) { if (m.k !== this.k || this.fremd || !Array.isArray(m.b)) return; for (const q of m.b.slice(0, this.S.n)) if (Number.isInteger(q?.p)) this.S.receive(q.p, q.f, auspacken(q.i)); if (this.offen && Number.isInteger(m.ab) && m.ab > 0) this.ab = m.ab; }
  get paket() { return { ...this.S.packet(this.S.local), i: [], ...(this.offen ? { r: this.k } : {}) }; }
  // Nach jedem Takt: true, sobald ich wieder selbst spiele
  takt() { const S = this.S; if (!this.offen || !this.ab || S.inputs[S.local].length < this.ab || S.safe - S.cur > 30) return false; this.offen = false; S.adopt(S.local); return true; }
}
