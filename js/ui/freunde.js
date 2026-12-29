// Bildschirme für Rangliste und Freunde, dazu Einladungen in den Raum. Die Daten kommen aus net/konto.js.
import { cleanFriendCode, codeOf } from '../net/konto.js';
import { mini } from './staerke.js';
import { ELEMENTS } from '../data/elements.js';
const $ = id => document.getElementById(id), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; if (t === 'button') e.type = 'button'; return e; };
const button = (text, cls, fn, label) => { const b = el('button', cls, text); if (label) b.setAttribute('aria-label', label); b.onclick = () => fn(b); return b; };
const OWN = ['rang', 'freunde', 'geist'];

export class Social {
  // geist(g) startet den Kampf gegen den Geist, level(weiter) -> Name der Computer-Stärke, portrait(look) -> Bild
  // da: wer online ist (net/da.js), einladen(pub) lädt ein und öffnet wenn nötig einen Raum, spielt() -> true mitten im Spiel
  // o: konto, show(screen), toast(text), name() -> Vorschlag für den Spitznamen, join(code), free() -> true, wenn eine Einladung gezeigt werden darf
  constructor(o) {
    this.o = o; this.k = o.konto; this.all = false; this.want = 'rang'; this.screen = ''; this.sent = new Map(); this.call = null; this.add = ''; this.pics = {}; this.gefragt = new Map(); $('fsicht').onclick = () => o.da.schalten(); $('glevel').onclick = () => { o.level(true); this.geister(); };
    $('jgo').onclick = () => { this.k.create($('jname').value || o.name()); o.show(this.want); }; $('jname').onkeydown = $('fcode').onkeydown = e => e.stopPropagation();
    $('fcode').oninput = () => { $('fcode').value = cleanFriendCode($('fcode').value); }; $('fadd').onclick = () => this.search($('fcode').value); $('fshare').onclick = () => this.share(); $('fqr').onclick = () => o.qr('Mein Freundescode', 'Dein Freund öffnet die Kamera, hält sie auf den Code und kann dich gleich anfragen.', location.origin + location.pathname + '#freund=' + this.k.code); $('fname').onclick = () => { $('jname').value = this.k.me.name; this.rename = true; o.show('mitmachen'); };
    for (const [id, all] of [['rfriends', false], ['rall', true]]) $(id).onclick = () => { this.all = all; this.draw(); };
    $('ringyes').onclick = () => { const c = this.call; this.call = null; this.ring(); if (c?.frage) o.einladen(c.pub); else if (c) o.join(c.code); }; $('ringno').onclick = () => { this.call = null; this.ring(); };
    setInterval(() => { if (this.call) this.ring(); }, 1000);
  }
  // Wird bei jedem Bildschirmwechsel gerufen
  show(screen) {
    if (OWN.includes(screen)) { if (!this.k.active) { this.want = screen; this.rename = false; $('jname').value = this.o.name(); this.o.show('mitmachen'); return; } this.want = screen; }
    if (screen === 'mitmachen') { $('jtitle').textContent = this.rename ? 'Spitzname ändern' : 'Mitmachen'; $('jgo').textContent = this.rename ? 'Speichern' : 'Mitmachen'; $('jgo').onclick = () => { if (this.rename) this.k.rename($('jname').value); else this.k.create($('jname').value || this.o.name()); this.rename = false; this.o.show(this.want); }; }
    this.screen = screen; this.k.watchAll(['rang', 'sack'].includes(screen)); if (screen === 'freunde') { $('finfo').textContent = ''; if (this.add) { $('fcode').value = this.add; this.add = ''; $('finfo').textContent = 'Tippe auf „Anfragen“, um die Anfrage zu senden.'; } }
    this.draw();
  }
  draw() {
    const k = this.k, n = k.list('anfrage').length; for (const b of document.querySelectorAll('.badge')) { b.textContent = n; b.hidden = !n; } this.ring(); const da = k.active ? this.o.da.online() : []; $('leuteinfo').textContent = $('titelleute').textContent = da.length ? `${da.length} online: ${da.slice(0, 3).map(f => f.name).join(', ')}` : 'Zusammen spielen und Rangliste'; $('leuteinfo').textContent = da.length ? $('titelleute').textContent : 'Raum öffnen oder beitreten'; if (!k.active) return; if (this.screen === 'online') this.dabei('odabei'); if (this.screen === 'pause') this.dabei('pdabei');
    if (this.screen === 'rang') this.ranking(); if (this.screen === 'freunde') this.friends(); if (this.screen === 'lobby') this.lobby(); if (this.screen === 'geist') this.geister();
  }
  status() { return this.k.online ? '' : 'Keine Verbindung. Du siehst den letzten Stand.'; }

  ranking() {
    const k = this.k, L = k.ranking(this.all), at = L.findIndex(c => c.me), row = (c, i) => { const li = el('li', c.me ? 'me' : ''); li.append(el('i', i < 3 ? 'top' + (i + 1) : '', i + 1), el('b', '', c.name), el('small', '', c.won === 1 ? '1 Sieg' : c.won + ' Siege'), el('strong', '', c.pts)); const s = k.state(c.pub); li.append(s === '' || s === 'anfrage' ? button('+', 'plus', () => this.ask(c.pub, c.name), `${c.name} als Freund anfragen`) : el('u')); return li; };
    $('rfriends').setAttribute('aria-pressed', !this.all); $('rall').setAttribute('aria-pressed', this.all); const top = L.slice(0, 100).map(row); if (at >= 100) top.push(row(L[at], at)); $('rlist').replaceChildren(...top);
    $('rinfo').textContent = this.status() || (L.length < 2 ? (this.all ? 'Noch ist hier niemand. Lade Freunde ein und kämpft online.' : 'Noch keine Freunde in der Liste. Füge sie unter „Freunde“ hinzu.') : 'Punkte gibt es nur für Online-Kämpfe. Gegen Stärkere gewinnst du mehr, gegen Schwächere weniger.');
  }
  friends() {
    const k = this.k, group = (title, L, make) => L.length ? [el('h3', '', title), ...L.map(f => { const li = el('li'); li.append(el('b', '', f.name), this.ort(f) ? el('small', 'da', this.ort(f)) : el('small', '', f.pts ? f.pts + ' Punkte' : codeOf(f.pub)), ...make(f)); return li; })] : [];
    $('fmine').textContent = k.code; $('fme').textContent = k.me.name;
    const F = k.friends().sort((a, b) => !!this.o.da.of(b.pub) - !!this.o.da.of(a.pub)); $('fsicht').textContent = this.o.da.an ? 'Online zeigen: an' : 'Online zeigen: aus'; $('fsicht').setAttribute('aria-pressed', this.o.da.an); $('flist').replaceChildren(
      ...group('Anfragen an dich', k.list('anfrage').slice(0, 50), f => [button('Annehmen', 'yes', () => this.ask(f.pub, f.name)), button('Ablehnen', '', () => { k.drop(f.pub); })]),
      ...group(`Deine Freunde (${F.length})`, F, f => [...this.tun(f), button('Entfernen', '', b => { if (this.sure !== f.pub) { this.sure = f.pub; this.draw(); clearTimeout(this.unsure); this.unsure = setTimeout(() => { this.sure = null; this.draw(); }, 4000); return; } this.sure = null; k.drop(f.pub); this.o.toast(`${f.name} ist nicht mehr in deiner Liste`); })]),
      ...group('Von dir angefragt', k.list('gesendet'), f => [button('Zurückziehen', '', () => { k.relate(f.pub, 'x', f.name); })]));
    if (this.sure) { const i = F.findIndex(f => f.pub === this.sure); if (i >= 0) { const b = [...$('flist').children].filter(e => e.tagName === 'LI')[k.list('anfrage').slice(0, 50).length + i].querySelector('button:last-child'); b.textContent = 'Wirklich entfernen?'; b.className = 'no'; } }
    if (!$('flist').children.length) $('flist').append(el('li', 'none', 'Noch leer. Schick deinen Code an einen Freund oder gib seinen ein.')); if (!k.online) $('finfo').textContent = this.status(); else if ($('finfo').textContent === this.status() || $('finfo').textContent.startsWith('Keine Verbindung')) $('finfo').textContent = '';
  }
  // Freundes-Geist: der Kämpfer eines Freundes, gespielt vom Computer
  geister() {
    const all = this.k.geister(), L = all.filter(g => g.who), fehlt = all.filter(g => !g.who).map(g => g.name); $('glevel').textContent = 'Stärke: ' + this.o.level();
    $('gcards').replaceChildren(...L.map(g => { const key = JSON.stringify(g.who.look), b = button('', '', () => this.o.geist(g), `Gegen den Geist von ${g.name} kämpfen, Element ${ELEMENTS[g.who.el].name}`), img = el('img'), E = ELEMENTS[g.who.el]; img.alt = ''; b.append(img, mini(g.who), el('em', '', E.icon), el('span', '', g.name)); const da = src => { this.pics[key] = src; img.src = src; img.style.visibility = ''; }; if (this.pics[key]) da(this.pics[key]); else { img.style.visibility = 'hidden'; this.o.portrait(g.who.look).then(da).catch(() => {}); } return b; }));
    $('geinfo').textContent = [!all.length ? 'Du hast noch keine Freunde in der Liste. Füge zuerst einen hinzu.' : L.length ? 'Tippe auf einen Freund. Der Computer spielt seinen Kämpfer, auch wenn er gerade nicht da ist. Das zählt nicht für die Rangliste.' : '', fehlt.length ? `Noch kein Geist da: ${fehlt.slice(0, 5).join(', ')}${fehlt.length > 5 ? ' und andere' : ''}. Dafür muss das Spiel dort einmal mit der neuen Version geöffnet werden.` : '', this.status()].filter(Boolean).join(' ');
  }
  ask(pub, name) { const was = this.k.state(pub); if (!this.k.ask(pub, name)) { this.o.toast(this.k.full ? 'Deine Freundesliste ist voll' : 'Das geht gerade nicht'); return false; } this.o.toast(was === 'anfrage' ? `${name} ist jetzt dein Freund` : `Anfrage an ${name} gesendet`); return true; }
  async search(code) {
    const k = this.k, say = t => { $('finfo').textContent = t; }; code = cleanFriendCode(code); if (code.length !== 8) { say('Der Freundescode hat 8 Zeichen.'); return; } if (code === k.code) { say('Das ist dein eigener Code.'); return; } if (this.busy) return;
    this.busy = true; say('Suche …'); const c = await k.find(code); this.busy = false; if (!c) { say(k.online ? 'Kein Spieler mit diesem Code gefunden. Er muss einmal auf „Mitmachen“ getippt haben.' : 'Keine Verbindung ins Internet.'); return; }
    const s = k.state(c.pub); if (s === 'freund' || s === 'gesendet') { say(s === 'freund' ? `${c.name} ist schon dein Freund.` : `${c.name} hat deine Anfrage schon.`); return; } if (this.ask(c.pub, c.name)) { $('fcode').value = ''; say(s === 'anfrage' ? `${c.name} ist jetzt dein Freund.` : `Anfrage an ${c.name} gesendet.`); }
  }
  async share() {
    const url = location.origin + location.pathname + '#freund=' + this.k.code, text = `Tekken-Moabit: Füg mich als Freund hinzu, mein Code ist ${this.k.code}`; if (navigator.share) { try { await navigator.share({ title: 'Tekken-Moabit', text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(url); $('finfo').textContent = 'Link kopiert. Schick ihn deinem Freund.'; } catch { $('finfo').textContent = url; }
  }
  // ---- Wer ist online, und was kann man mit ihm tun? Immer genau ein Knopf je Freund ----
  ort(f) { const q = this.o.da.of(f.pub); return q && { menu: 'online', kampf: 'kämpft gerade', welt: 'in der offenen Welt', raum: 'in einem Raum' }[q.s]; }
  was(f) { // [Text, Tun]
    const q = this.o.da.of(f.pub), mein = this.o.room(); if (!q) return null; if (mein) return q.c === mein ? ['ist dabei', null] : ['Einladen', () => this.o.einladen(f.pub)]; if (q.c) return ['Beitreten', () => this.o.join(q.c)];
    if (q.s === 'menu') return ['Einladen', () => this.o.einladen(f.pub)]; return Date.now() - (this.gefragt.get(f.pub) || 0) < 30000 ? ['angefragt', null] : ['Mitspielen', () => { this.gefragt.set(f.pub, Date.now()); this.o.da.fragen(f.pub); this.o.toast(`${f.name} wird gefragt. Sagt er ja, geht es gleich los`); this.draw(); setTimeout(() => this.draw(), 30100); }];
  }
  tun(f) { const w = this.was(f); if (!w) return []; const b = button(w[0], 'yes', () => w[1]()); b.disabled = !w[1]; return [b]; }
  dabei(id) { const L = this.o.da.online(); $(id).hidden = !L.length; $(id).replaceChildren(...L.map(f => { const w = this.was(f), b = button('', '', () => w[1]()); b.append(el('b', '', f.name), el('small', '', this.ort(f)), el('em', '', w[0])); b.disabled = !w[1]; return b; })); }
  // Ein Freund möchte mitspielen
  frage(pub) { if (this.o.room() || !this.k.isFriend(pub)) return; this.invited({ frage: true, pub, name: this.k.nameOf(pub), until: Date.now() / 1000 + 45 }); }
  // Im Raum: ein Tipp auf den Namen schickt die Einladung
  lobby() {
    const F = this.k.friends().filter(f => this.o.da.of(f.pub)?.c !== this.o.room() || !this.o.room()).sort((a, b) => !!this.o.da.of(b.pub) - !!this.o.da.of(a.pub)), code = this.o.room(); $('lfriends').hidden = !F.length || !code; if (!code) return;
    $('lfchips').replaceChildren(...F.map(f => { const id = code + f.pub, sent = Date.now() - (this.sent.get(id) || 0) < 20000, b = button(sent ? f.name + ' ✓' : f.name, '', async () => { this.sent.set(id, Date.now()); this.lobby(); setTimeout(() => { if (this.screen === 'lobby') this.lobby(); }, 20100); try { await this.k.invite(f.pub, code); this.o.toast(`Einladung an ${f.name} geschickt`); } catch { this.sent.delete(id); this.lobby(); this.o.toast('Einladung ging nicht raus'); } }); b.disabled = sent; b.classList.toggle('da', !!this.o.da.of(f.pub)); return b; }));
  }
  // Wer selbst gefragt hat, kommt ohne weitere Nachfrage dazu
  invited(c) { if (c.code && c.code === this.o.room()) return; if (c.code && Date.now() - (this.gefragt.get(c.pub) || 0) < 120000 && !this.o.spielt()) { this.gefragt.delete(c.pub); this.o.toast(`${c.name} hat ja gesagt`); this.o.join(c.code); return; } this.call = c; this.ring(); }
  ring() { const c = this.call; if (c && Date.now() / 1000 > c.until) this.call = null; const on = !!this.call && this.o.free(); if (on && $('ring').hidden) this.o.sound(); $('ring').hidden = !on; if (on) { const mitten = this.o.spielt(); $('ringtext').textContent = c.frage ? `${c.name} möchte mitspielen` + (mitten === 'kampf' ? '. Dein Kampf endet dann' : '') : `${c.name} lädt dich ein` + (mitten ? '. Dein Spiel endet dann' : ''); $('ringyes').textContent = c.frage ? 'Ja' : 'Beitreten'; } }
}
