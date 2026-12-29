// Wer ist gerade online? Kurze Lebenszeichen an die eigenen Freunde, über dieselben Weiterleiter wie konto.js, aber flüchtig (sie werden dort nicht gespeichert).
// Jeder Freund bekommt seinen Teil einzeln verschlüsselt. Nur er und ich kennen den Schlüssel, deshalb ist das zugleich der Nachweis, von wem es kommt:
// Es braucht keine langsame Prüfung der Unterschrift, und Lebenszeichen kommen auch mitten im Kampf an, ohne dass etwas ruckelt.
import { makeEvent } from './nostr.js';
export const DA = 21754, ZEIT = { takt: 2000, puls: 50000, still: 150000, ruhe: 4000, nochmal: 10000, gruss: 300000 }; // Millisekunden: Prüfen | Lebenszeichen | so lange gilt man als online | Mindestabstand | zweiter und späterer Gruß an Freunde, die nicht antworten
const ORTE = ['menu', 'kampf', 'welt', 'raum'], GRUPPE = 10, kurz = pub => pub.slice(0, 16);

export class Da {
  // k = Konto, wo() -> { s: Ort aus ORTE, c: Raumcode oder '' }, change() = jemand kam oder ging, frage(pub) = möchte mitspielen
  constructor(k, { wo, change = () => {}, frage = () => {} }, zeit = ZEIT) { Object.assign(this, { k, wo, change, frage, zeit, leute: new Map(), gruss: new Map(), at: 0, war: '', liste: '' }); k.da = this; this.uhr = setInterval(() => this.takt(), zeit.takt); }
  close() { clearInterval(this.uhr); }
  get an() { try { return this.k.box.getItem('unsichtbar') !== '1'; } catch { return true; } }
  schalten() { const an = this.an; if (an) this.weg(); try { this.k.box.setItem('unsichtbar', an ? '1' : ''); } catch { /* privat */ } this.leute.clear(); this.gruss.clear(); this.takt(); this.change(); }
  of(pub) { const q = this.leute.get(pub); return this.an && q?.s && Date.now() - q.zeit < this.zeit.still && this.k.isFriend(pub) ? q : null; }
  online() { return this.k.friends().filter(f => this.of(f.pub)); }
  get bereit() { return !!this.k.me && this.an && this.k.online && this.k.healed && !globalThis.document?.hidden; }

  takt() {
    const F = this.k.me ? this.k.friends() : [], jetzt = Date.now(), Z = this.zeit, da = F.filter(f => this.of(f.pub)), l = da.map(f => f.pub).join(); if (l !== this.liste) { this.liste = l; this.change(); } if (!this.bereit) return;
    const neu = F.filter(f => { if (this.of(f.pub)) return false; const g = this.gruss.get(f.pub); return !g || jetzt - g.t > (g.n < 2 ? Z.nochmal : Z.gruss); }); for (const f of neu) this.gruss.set(f.pub, { n: (this.gruss.get(f.pub)?.n || 0) + 1, t: jetzt }); if (neu.length) this.send(neu.map(f => f.pub), { a: 1 });
    const o = this.wo(), wo = o.s + o.c; if (da.length && (jetzt - this.at > Z.puls || wo !== this.war && jetzt - this.at > Z.ruhe)) { this.at = jetzt; this.war = wo; this.send(da.map(f => f.pub)); }
  }
  wach() { this.gruss.clear(); this.at = 0; } // Handy wieder in der Hand: alle neu grüßen
  weg() { if (this.k.me && this.an && this.k.online) this.send(this.online().map(f => f.pub), { s: '' }); }
  fragen(pub) { return this.send([pub], { f: 1 }); }
  // a = bitte antworten, f = ich möchte mitspielen
  async send(L, mehr = {}) {
    const k = this.k, o = { ...this.wo(), ...mehr, v: kurz(k.pub) }; for (let i = 0; i < L.length; i += GRUPPE) try {
      const T = L.slice(i, i + GRUPPE), c = {}; for (const p of T) c[kurz(p)] = await k.seal(p, { ...o, t: this.t = Math.max(Date.now(), (this.t || 0) + 1) });
      const e = await makeEvent(k.key, DA, [['t', k.app + '-da'], ...T.map(p => ['p', p])], JSON.stringify(c), Math.floor(Date.now() / 1000)); for (const n of k.pool?.nodes || []) k.pool.tell(n, ['EVENT', e]);
    } catch { /* beim nächsten Mal */ }
  }
  async hoer(e) {
    const k = this.k, from = e.pubkey; if (!this.an || typeof e.content !== 'string' || e.content.length > 6000 || !k.me || !k.isFriend(from)) return;
    let o; try { o = JSON.parse(await k.open(from, JSON.parse(e.content)[kurz(k.pub)])); } catch { return; } const alt = this.leute.get(from), t = Number(o?.t); if (o?.v !== kurz(from) || !(Math.abs(t - Date.now()) < 600000) || alt?.t >= t) return; // fremd, uralt oder schon gehört
    const war = this.of(from), q = { s: ORTE.includes(o.s) ? o.s : '', c: /^[A-Z0-9]{6}$/.test(o.c) ? o.c : '', t, zeit: Date.now() }; this.leute.set(from, q); if (o.a && this.bereit) this.send([from]); if (o.f) this.frage(from); if (war?.s !== q.s || war?.c !== q.c) this.change();
  }
}
