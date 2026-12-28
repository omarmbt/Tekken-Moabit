// Karten zum Straßenkampf: klein im Spiel (rund um die Figur) und die ganze Route im Menü. Den Plan zeichnet schattentore.js (plan), hier kommen nur Route, Etappen und Figuren dazu.
// Der Hinweis auf OpenStreetMap und Overture steht in #m-strasse und muss bleiben.
import { STREETS, PAKET } from '../sim/mission.js';
import { PUNKTE, LAENGE, aufRoute, punkt } from '../sim/route.js';
import { strasseBei } from '../sim/karte.js';

const punktAuf = (c, x, y, r, col, rand = '#17121f') => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = col; c.fill(); c.lineWidth = 2; c.strokeStyle = rand; c.stroke(); };
const HALB_X = G => G.width / G.M / 2, HALB_Z = G => G.height / G.M / 2;
export class Streckenkarte {
  constructor(canvas) { this.c = canvas; this.n = 0; }
  draw(s, me, G, time) { // G = fertig gezeichneter Plan
    if (this.n++ % 6) return; const C = this.c; if (C.width !== 280) { C.width = 280; C.height = 184; }
    const c = C.getContext('2d'), W = C.width, H = C.height, q = s.q, f = s.f[Math.max(0, me)], k = 1.9, X = x => (x - f.x) * k + W / 2, Z = z => (z - f.z) * k + H / 2, S = STREETS[q.stage], ab = aufRoute(f.x, f.z).d;
    c.fillStyle = '#26233a'; c.fillRect(0, 0, W, H); if (G) c.drawImage(G, X(-HALB_X(G)), Z(-HALB_Z(G)), G.width / G.M * k, G.height / G.M * k); c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineJoin = 'round'; c.lineWidth = 4; c.setLineDash([9, 7]); c.strokeStyle = '#7dffb0'; c.beginPath(); for (let d = ab; d < Math.min(LAENGE, S.d); d += 6) { const p = punkt(d); c[d === ab ? 'moveTo' : 'lineTo'](X(p.x), Z(p.z)); } c.stroke(); c.setLineDash([]);
    const innen = (x, z) => [Math.max(9, Math.min(W - 9, X(x))), Math.max(9, Math.min(H - 43, Z(z)))]; if (q.phase !== 'fight') punktAuf(c, ...innen(S.x, S.z), 7 + Math.sin(time * 5) * 1.5, '#7dffb0');
    for (const p of q.pakete) if (p.t < PAKET.t) punktAuf(c, X(p.x), Z(p.z), 4, '#ffd98a'); s.f.forEach((g, i) => { if (i >= q.n && !g.out && g.hp > 0) punktAuf(c, ...innen(g.x, g.z), 4.5, '#ff3b2f'); else if (i < q.n && i !== me) punktAuf(c, ...innen(g.x, g.z), 5, '#3d9bff'); });
    c.save(); c.translate(X(f.x), Z(f.z)); c.rotate(Math.atan2(f.fz, f.fx)); c.beginPath(); c.moveTo(10, 0); c.lineTo(-7, 6.5); c.lineTo(-3.5, 0); c.lineTo(-7, -6.5); c.closePath(); c.fillStyle = '#ffffff'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#17121f'; c.stroke(); c.restore();
    this.hier = strasseBei(f.x, f.z) || this.hier || 'Moabit'; c.fillStyle = 'rgba(23,18,31,.82)'; c.fillRect(0, H - 34, W, 34); c.fillStyle = '#ffffff'; c.font = '700 26px "Barlow Condensed", sans-serif'; c.fillText(this.hier, W / 2, H - 16, W - 12);
  }
  // Im Menü: die Route quer, links der Start im Norden, rechts die Spree im Süden. weit = so viele Etappen sind schon geschafft
  static route(C, plan, weit) {
    const G = plan(); if (!G) { setTimeout(() => Streckenkarte.route(C, plan, weit), 300); return; } // Kartendaten sind noch unterwegs
    const c = C.getContext('2d'), W = C.width, H = C.height, k = W / 560, mz = 76, mx = -14, X = (x, z) => (z - mz) * k + W / 2, Y = (x, z) => -(x - mx) * k + H / 2;
    c.save(); c.fillStyle = '#26233a'; c.fillRect(0, 0, W, H); c.translate(W / 2, H / 2); c.rotate(-Math.PI / 2); c.scale(k, k); c.drawImage(G, -HALB_X(G) - mx, -HALB_Z(G) - mz, G.width / G.M, G.height / G.M); c.restore();
    c.lineJoin = c.lineCap = 'round'; for (const [w, col] of [[9, '#17121f'], [5, '#7dffb0']]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); PUNKTE.forEach(([x, z], i) => c[i ? 'lineTo' : 'moveTo'](X(x, z), Y(x, z))); c.stroke(); }
    c.textAlign = 'center'; c.textBaseline = 'middle'; STREETS.forEach((S, i) => { const x = X(S.x, S.z), y = Y(S.x, S.z); punktAuf(c, x, y, 17, i < weit ? '#7dffb0' : '#ffd21f'); c.fillStyle = '#17121f'; c.font = 'italic 900 24px "Barlow Condensed", sans-serif'; c.fillText(i + 1, x - 1, y + 1); c.font = '700 21px "Barlow Condensed", sans-serif'; c.lineWidth = 5; c.strokeStyle = '#17121f'; c.fillStyle = '#ffffff'; const u = Math.max(82, Math.min(W - 60, x)), v = y + (i % 2 ? -33 : 34); c.strokeText(S.name, u, v); c.fillText(S.name, u, v); });
  }
}
