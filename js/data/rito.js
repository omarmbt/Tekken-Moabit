// Rito wächst durch Schaden (Wunsch des Besitzers): Alles, was er in einem Kampf einsteckt, macht ihn danach stärker, egal wer ihn spielt.
// Hier stehen alle Stellschrauben. hurt = eingesteckter Schaden insgesamt, liegt in wallet.rito (profile.js) auf dem Gerät und zieht mit dem Sicherungslink um.
// speed: Kampfkraft, half: so viel Schaden, bis das Wachstum halb so schnell läuft. max = Grenze gegen gefälschte Daten, bis dahin braucht man über 2000 Kämpfe.
// train: So viel Schaden aus dem Training zählt am Tag voll, danach nur noch der Bruchteil rest. Sonst könnte man ihn endlos am Stück verprügeln und hochziehen.
export const RITO = { speed: 60, half: 30000, max: 5e6, train: 6000, rest: .1 };
export const cleanHurt = v => Math.max(0, Math.min(RITO.max, Math.floor(Number(v)) || 0));
// Zusätzliche Kampfkraft, immer langsamer, aber nie zu Ende. hurtFor = Umkehrung: so viel Schaden braucht es dafür
export const grownBy = hurt => Math.floor(RITO.speed * Math.log(1 + cleanHurt(hurt) / RITO.half) + 1e-9);
export const hurtFor = power => Math.ceil(RITO.half * (Math.exp(power / RITO.speed) - 1));
// Verteilung auf die Werte in Punkten: er schlägt härter und hält mehr aus, Tempo und Energie wachsen halb so schnell. SUM = Kampfkraft je Punkt (RATING in power.js)
const SHARE = { kraft: 1, leben: 1, tempo: .5, energie: .5 };
export const growth = (typ, hurt, rating) => { const p = grownBy(hurt) / Object.keys(SHARE).reduce((n, k) => n + SHARE[k] * rating[k], 0); return Object.fromEntries(Object.keys(typ).map(k => [k, Math.round((typ[k] + SHARE[k] * p) * 1000) / 1000])); };
// Schaden eines Kampfs gutschreiben. book = { hurt, day, train }, liefert, wie viel davon zählt
export function feed(book, dmg, training, day) {
  dmg = Math.max(0, Math.round(dmg)); if (book.day !== day) { book.day = day; book.train = 0; } let n = dmg;
  if (training) { const full = Math.min(dmg, Math.max(0, RITO.train - book.train)); book.train += full; n = Math.round(full + (dmg - full) * RITO.rest); } const was = book.hurt; book.hurt = cleanHurt(book.hurt + n); return book.hurt - was;
}
