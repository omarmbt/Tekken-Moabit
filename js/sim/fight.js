// Kampflogik. Kennt weder Grafik noch Tasten noch Uhrzeit: step(state, eingabe1, eingabe2, ...) rechnet genau 1/60 s.
// Zwei Kämpfer oder vier: gerade Plätze (0 und 2) sind Team 0, ungerade (1 und 3) Team 1. Jeder hat ein Ziel (tg).
// Der ganze Zustand ist ein einfaches Objekt (JSON-fähig) und das Ergebnis hängt nur von den Eingaben ab.
// Darauf kann später der Online-Modus aufbauen. Deshalb hier: kein Math.random, kein Date, kein sin/cos im Ablauf.
import { beuteVon } from '../data/beute.js';
import { MOVES, SHOTS, warnOf, heavyOf, surgeOf, artOf, moveFor, armed, CINE, FINALE, KILL, sceneFor, ART_NAMES } from '../data/moves.js';
import { effect, effectMult, elOf } from '../data/elements.js';
import { ROLLE, STIL, stilOf, FORM, SCHWUR, cleanSchwur } from '../data/rollen.js';
import { missionStep } from './mission.js';
import { weltStep, raus, inWand, inStadt } from './welt.js';
import { rumbleStep } from './rumble.js';
import { konterStart, konterStep, konterOf } from './konter.js';
import { bossControl, bossHurt, bossStep } from './boss.js';

const HP = 1000;

// Eingabe = Tasten-Bits plus Laufrichtung (0 = keine, sonst 1 bis 32) in Weltkoordinaten
export const IN = { PUNCH: 16, KICK: 32, BLOCK: 64, SPECIAL: 128, JUMP: 256, DODGE: 512, KI: 1024, SOFT: 1, RUSH: 2, FAR: 4, QUAKE: 8, UP: 1 << 17, DOWN: 1 << 18, RISE: 1 << 19, SINK: 1 << 20, GUN: 1 << 21, ROLL: 1 << 22, ZIEL: 1 << 23, WECHSEL: 1 << 24, SIEGEL: 1 << 25 }; // RUSH/FAR/QUAKE: Nebenfähigkeiten. RISE/SINK: im Flug höher oder tiefer. INPUT_MASK in rollback.js deckt alle Bits ab.
// UP/DOWN: Steuerkreuz zeigt im Bild nach oben oder unten. SOFT: Block ohne Chance auf den perfekten Block (nur Computergegner)
const DIR_SHIFT = 11, NDIR = 32;
const sq = v => v * v;
const round6 = v => Math.round(v * 1e6) / 1e6; // überall gleiche Zahlen, egal welcher Browser
const DIRS = Array.from({ length: NDIR }, (_, i) => [round6(Math.cos(i / NDIR * 2 * Math.PI)), round6(Math.sin(i / NDIR * 2 * Math.PI))]);
export function dirBits(x, z) {
  if (Math.abs(x) + Math.abs(z) < 1e-6) return 0;
  let best = 0, bd = -1e9; DIRS.forEach(([a, b], i) => { const d = a * x + b * z; if (d > bd) { bd = d; best = i; } });
  return (best + 1) << DIR_SHIFT;
}
const dirNo = input => input >> DIR_SHIFT & 63;
const dirOf = input => { const i = dirNo(input); return i ? DIRS[i - 1] : null; };

export const FIELD = { x: 9.2, z: 6.6 }, fieldOf = s => s.field || FIELD; // s.field: größeres Feld, zum Beispiel die Stadt in der offenen Welt
// Energie hat drei Stufen zu je 100. Der Spezialangriff verbraucht alle vollen Stufen und wird mit jeder stärker.
export const LEVEL_ENERGY = 100, MAX_ENERGY = 300;
export const bodyOf = f => f.big ? f.big * .42 : 0; // Riese im Boss-Kampf: so weit reicht sein Körper zusätzlich nach außen
export const levelOf = f => Math.floor(f.energy / LEVEL_ENERGY);
// Block: jeder geblockte Treffer kostet Schild, je stärker desto mehr. Bei 0 bricht er und man taumelt.
export const MAX_GUARD = 100;
const GUARD_COST = m => m.cine ? 60 : (12 + m.dmg * .15) * (m.crush || 1), GUARD_WAIT = 70, GUARD_REFILL = .8, BROKEN_TIME = 60;

// Item: Wer die Dose einsammelt, hat für kurze Zeit die Aura seines Elements und ist in allem besser.
export const POWER = { time: 480, speed: 1.3, dmg: 1.25, energy: 1.6, guard: .5, jump: 1.1 };
// Aura + Waffe: ein großer Waffenschlag entlädt einen Teil der Aura (surge 1 = holt aus, 2 = entladen). Er kostet cost Schritte Aura, auch wenn er danebengeht oder geblockt wird,
// also höchstens fünf je Dose. dmg ist für alle Waffen und Elemente gleich viel dazu, sonst würde der Hammer davonziehen. Block, Ausweichen und perfekter Block helfen wie immer.
export const SURGE = { cost: 80, dmg: 45, reach: .3, guard: 15 };
const ITEM = { first: 480, wait: [780, 1260], stay: 660, near: .62 };

// Fliegen: Sprung gedrückt halten. Die Flugkraft reicht einige Sekunden und lädt am Boden nach.
// Frei steuern (Wunsch des Besitzers): Sprung halten (oder RISE) steigt, SINK sinkt, losgelassen bleibt die Höhe (alt) genau da, wo man ist. Der Gegner spielt dabei keine Rolle.
// Der Joystick lenkt in alle Richtungen. Weiter weg als look schaut man in Flugrichtung, näher zum Gegner. aid = so weit gleicht ein Luftschlag die Höhe noch von selbst aus.
// Kurz Sprung tippen (höchstens tap Schritte) = Landung. Ausweichen ist auch im Flug Ausweichen.
export const FLY = { max: 600, hold: 13, up: .06, down: .068, speed: .084, top: 4.6, look: 3, aid: .9, tap: 9, stadt: 18, stadtUp: .11, spar: .3, halt: 3, stun: 20 }; // stadt: so hoch geht es in der offenen Welt, stadtUp = schneller steigen, spar = Verbrauch dort. halt = so viele leichte Treffer steckt man dort in der Luft weg, ohne zu fallen
// Ein geblockter Spezialangriff ist nicht umsonst: durch = Anteil des Schadens, der durch einen normalen Block kommt (besiegt nie), zurück = Anteil der Energie, die man behält. Nur der perfekte Block stoppt ihn ganz
export const SPEZIAL = { durch: .5, zurueck: .5 };
// Anvisieren mit mehreren Gegnern: weit = so weit weg darf das feste Ziel sein, nah = so nah muss ein anderer stehen, damit Schlag + Richtung auf ihn wechselt
export const ZIEL = { weit: 16, eng: 7, nah: 3.4 };
const dach = s => s.q?.welt && s.q.tor < 0 ? FLY.stadt : FLY.top;

// Gegen Endlos-Kombos: ab dem 4. Treffer wird die Trefferstarre kürzer, der 8. Treffer wirft immer um.
const COMBO_MAX = 8, stunFor = (stun, hits) => Math.round(stun * Math.max(.4, 1 - .16 * Math.max(0, hits - 3)));

// Niemand darf festgehalten werden, egal von wie vielen: Jeder zählt selbst mit, was er einsteckt (taken = Treffer, lock = Schritte in Trefferstarre).
// Kurze Lücken zwischen den Schlägen setzen das nicht zurück, erst loose Schritte echte Freiheit. Ist es zu viel, reißt er sich los (burst):
// Die Angreifer in der Nähe (near) werden weggestoßen, er kann sofort handeln und ist safe Schritte geschützt. Nach dem Aufstehen schützt rise.
// Trifft sein eigener Angriff, bleiben davon nur own Schritte. crack = sein Block ist in dieser Bedrängnis schon einmal gebrochen, der nächste geblockte Schlag befreit ihn.
export const LOCK = { hits: 4, time: 90, loose: 24, safe: 50, rise: 40, own: 20, near: 2.4, push: .17, stun: 18 };

// Trifft im Kampf zu viert ein Spezialangriff, schiebt der Luftstoß andere Gegner in der Nähe (near) leicht weg, ohne Schaden. Zählt nicht als Treffer.
export const NUDGE = { near: 2.6, push: .115, stun: 14 };

// Match: wer zuerst need Runden gewinnt. time = Schritte je Runde
// Einlauf vor der ersten Runde: Flug durch die Arena, dann kommt einer nach dem anderen. Ein Tipp überspringt ihn (online: beide).
export const SHOW = { in: [250, 420], end: 590 };
export const MATCH = { need: 2, time: 60 * 60, intro: 110, over: 170, lang: 60 * 300 };
// Regeln eines Kampfs: need = Siege zum Gewinn, time = Sekunden je Runde (0 = ohne Uhr), hp = Leben in Prozent
export const RULES = { need: [1, 2, 3, 5], time: [30, 60, 99, 0], hp: [50, 100, 150, 200, 300] };
// Waffen: 0 = nur Fäuste, 1 = Waffen fallen in die Arena, 2 = jeder startet mit seiner Waffe
export const ARMS_MODE = [0, 1, 2], DROPS = ['schwert', 'hammer', 'stab'];
const ARM = { first: 260, wait: [520, 900], stay: 1100, near: .7, uses: { schwert: 12, hammer: 8, stab: 12 } };
export const cleanRules = o => ({ arms: ARMS_MODE.includes(o?.arms) ? o.arms : 1, need: RULES.need.includes(o?.need) ? o.need : 2, time: RULES.time.includes(o?.time) ? o.time : 60, hp: RULES.hp.includes(o?.hp) ? o.hp : 100 });
// Perfekter Block: Block höchstens so viele Schritte vor dem Treffer gedrückt, und nicht wild getippt
const PARRY = { window: 9, gap: 14, stun: 36, energy: 25, offen: 45, extra: .25 }; // window ist etwas größer, als es aussieht: ein knapp später Block zählt noch. Gibt es gerade keinen Konter-Moment (Pause), macht der erste Treffer in offen Schritten extra mehr Schaden
// Ausweichen: Salto nach hinten, mit Richtung zur Seite ein Sprung. free = so viele Schritte unberührbar, danach kurz offen (bis time).
// Ging dabei ein Angriff ins Leere (evade), darf er sofort wieder handeln. cost = Ausdauer, damit niemand nur noch springt.
export const FLIP = { time: 27, free: 16, cost: 95, back: .085, side: .078, sharp: 10, turn: 7 };
// Vier Regeln für faire Kämpfe (Wunsch des Besitzers): Block stoppt Schläge, Griff knackt Block, schneller Schlag stoppt Griff (tell bei throw lässt dafür Zeit).
// Perfekt ausgewichen (Angriff kam höchstens sharp Schritte nach dem Absprung): er bleibt nah dran und bekommt den Konter-Moment mit Zeitlupe nur für die beiden (konter.js). Gibt es den gerade nicht (Pause, Riese), taumelt der Angreifer COUNTER Schritte länger.
// Starker Angriff ins Leere: WHIFF Schritte länger offen, keine Folge möglich. Wer Block nur hält, wird müde: nach hold Schritten sinkt die Deckung bis low, erst Loslassen lädt sie wieder.
export const WHIFF = 14, COUNTER = 26, TIRE = { hold: 90, drain: .2, low: 12 };
const TECH_TIME = 14, THROW_AT = 18, THROW_END = 36;
// Teamangriff: Trifft ein Spezialangriff, wartet die Szene kurz (wait). Drückt der Partner in dieser Zeit Spezial, greifen beide zusammen an.
// Schaden: beide Stufen zusammen, mal bonus, höchstens max. hit = Extra-Energie für beide, wenn sie denselben Gegner in einer Kombo treffen
// paar = mehr Schaden, wenn man den trifft, den ein Freund gerade getroffen hat (Zuspiel, wenn er noch fliegt). weit = so nah muss ein Freund für den Teamangriff sein
// Doppel-Ki: treffen sich zwei Ki-Bomben von Freunden (nah), wird eine große daraus, plus = so viel stärker als beide zusammen
export const FUSION = { nah: 1.3, plus: 1.25, r: .35 };
export const TEAM = { wait: 84, weit: 12, paar: 1.2, bonus: 1.1, max: 850, hit: 6, side: 1.25 };
export const LEVEL_DMG = [0, 180, 330, 520];
export const teamOf = i => i & 1, mateOf = (s, i) => s.r ? -1 : s.q ? s.q.n === 2 && i < 2 ? 1 - i : -1 : !s.free && (i ^ 2) < s.f.length ? i ^ 2 : -1, foeOf = (s, i) => s.f[s.f[i].tg];
const foes = (s, i) => { const t = s.f[i].tg, o = t ^ 2; if (s.r) { const L = [t]; for (let k = 0; k < s.f.length; k++) if (k !== t && k !== i) L.push(k); return L; } if (s.q) { const L = side(s, t) === side(s, i) ? [] : [t]; for (let k = 0; k < s.f.length; k++) if (k !== t && side(s, k) !== side(s, i)) L.push(k); return L; } if (s.free) { if (i) return [t]; const L = [t]; for (let k = 1; k < s.f.length; k++) if (k !== t) L.push(k); return L; } return o < s.f.length ? [t, o] : [t]; };
export const side = (s, i) => s.r ? i : s.q ? +(i >= s.q.n) : s.free ? +(i > 0) : teamOf(i); // im freien Training: ich gegen alle anderen, im Rumble jeder für sich
export const RAGE = { at: .2, time: 420, dmg: 1.18, energy: 100 };
export const DUEL = { start: 24, end: 190, lead: 14 };
// Finisher (Wunsch des Besitzers: gibt es nicht geschenkt). f.fin: 0 = keiner, 1 = verdient, 2 = bereit (Knopf Spezial leuchtet). Verdient mit perfektem Ausweichen, perfektem Block oder einer Kombo ab combo Treffern.
// Bereit, wenn das eigene Ziel höchstens at seines Lebens hat und nah ist. Er kostet keine Energie, lässt sich blocken und ausweichen, ist dann aber weg. Trifft er, besiegt er immer. Nie gegen Riesen, Säcke und Mitspieler im Gym.
export const FINISH = { at: .25, combo: 5, near: 5 };
export function verdienen(s, i) { const f = s.f[i]; if (s.q && i >= s.q.n && !(f.chief && f.trick > 2) /* Gegner in Welt und Straßenkampf können das erst als starke Wächter ab Level 15 */ || f.fin || f.big || still(f) || s.gym || s.q?.boss) return; f.fin = 1; s.events.push({ type: 'verdient', who: i }); }
const reif = (s, i) => { const f = s.f[i], o = foeOf(s, i); return f.hp > 0 && o.hp > 0 && !o.out && !o.big && !still(o) && o.hp <= o.maxHp * FINISH.at && distance(f, o) < FINISH.near && !(f.ban & IN.SPECIAL); };
// Zwei Waffen: eine in der Hand (weapon, uses, beute, plus), die andere eingesteckt (w2 = { weapon, uses, beute, plus } oder null). uses = Treffer bis sie zerbricht (-1 = nie), slot 0 = die eigene ist in der Hand.
// Wechseln geht im Stehen, Laufen, Fliegen und mitten in einer Kombo nach einem Treffer: Der nächste Schlag kommt dann schon mit der anderen Waffe. pause = Schritte bis zum nächsten Wechsel, warn = so viele Treffer vor dem Bruch kommt die Warnung
export const WECHSEL = { pause: 24, warn: 5 };
const LEER = () => ({ weapon: 'faust', uses: -1, beute: '', plus: 1 }), HAND = ['weapon', 'uses', 'beute', 'plus'];
export function wechseln(f) { const hand = {}; for (const k of HAND) hand[k] = f[k]; Object.assign(f, f.w2 || LEER()); f.w2 = hand; f.slot ^= 1; }
const inHand = f => f.weapon !== 'faust' || f.beute, voll2 = f => inHand(f) && !!f.w2 && f.w2.weapon !== 'faust'; // beide Plätze belegt
// Die Waffe in der Hand ist weg (zerbrochen oder aus der Hand geschlagen): Die andere rückt sofort nach
export function ablegen(f) { Object.assign(f, LEER()); if (f.w2) { Object.assign(f, f.w2); f.w2 = null; f.slot ^= 1; } if (!f.slot && f.z0) f.w2 = { ...LEER(), weapon: f.z0 }; }
// Neue Waffe aufnehmen. fest = offene Welt: Die eigene (slot 0) bleibt immer dabei, die gefundene nimmt den zweiten Platz. Sonst (Waffen fallen in die Arena) füllen sich beide Plätze
export function aufnehmen(f, w, fest) { if (fest ? !f.slot : inHand(f)) wechseln(f); Object.assign(f, LEER(), w); }
// Geheime Pistole, ein Gag nur für den Besitzer (wer sie online ziehen darf, prüft net/pistole.js, hier zählt nur die Taste). Der ganze Kampf hält an, auch zu viert, getroffen wird nur das Ziel.
// t = Schritte: Der Schütze weicht drei Angriffen aus (bis hop), zieht (draw), sagt seinen Spruch (say, say2) und schießt (shot). quick = ab hier geht es weiter, wenn er sie im selben Kampf noch einmal zieht.
// Gegenwehr: Einmal pro Kampf kann sich jeder wegducken (`s.duck`, ein Bit je Platz). Bei cue blitzt der Lauf, Ausweichen zählt ab open bis zum Schuss. Nur der erste Druck je Schuss gilt, zu früh ist vertan.
// Sie besiegt nie: left Leben bleiben, das sind zwei leichte Treffer.
// cue = es blitzt, open bis shot = so lange kann man sich wegducken, danach bleibt das Ergebnis stehen, damit beide es verstehen
export const GAG = { hop: [104, 128], draw: 132, say: 170, skip: 176, say2: 400, cue: 520, open: 524, shot: 576, end: 760, near: .62, far: 1.45, left: 40 };
const PRICE = { rush: MOVES.rush.cost, quake: MOVES.quake.cost, far: SHOTS.blast.cost };
const MASH = IN.PUNCH | IN.KICK | IN.SPECIAL | IN.KI | IN.JUMP | IN.DODGE | IN.BLOCK;

export const G = .0078; const JUMP_V = .15, MIN_DIST = .66;
const WALK = .042, BACK = .034, SIDE = .036, RUN = .072, JUMP_MOVE = .05, RUN_DIST = 2.3;
// Weglaufen: wer vom Gegner weg lenkt, dreht sich um und rennt frei. Das kostet Ausdauer, damit niemand endlos flieht.
export const STAM = { max: 300, turn: 5, refill: 1.2 };
const BUFFER = 9, DASH_WINDOW = 14, DASH_LEN = 16, REFILL_DELAY = 75, KO_TIME = 130;
const BUTTONS = [['dodge', IN.DODGE], ['special', IN.SPECIAL], ['rush', IN.RUSH], ['far', IN.FAR], ['quake', IN.QUAKE], ['ki', IN.KI], ['punch', IN.PUNCH], ['kick', IN.KICK]];
const NEUTRAL = new Set(['idle', 'walk', 'run', 'block']);
const HURT = new Set(['hit', 'airhit', 'down', 'ko', 'cineD', 'kontD', 'held']);
export const HURT_ENERGY = 4; // je Treffer im Konter-Moment, weniger als bei einer selbst gebauten Kombo

// Werte müssen im Kampf spürbar sein (Wunsch des Besitzers): Wirkung je Punkt, dazu Talente ab 5 und noch einmal ab 10 Punkten (tal = 0, 1 oder 2).
// Kraft zerrt je Talent mehr am Block, Leben heilt beim Wutausbruch, Tempo spart Puste, Ausdauer schont den Block, Mana (energie) bringt Startenergie mit. Anzeige: power.js
export const PER_POINT = { kraft: .025, leben: .03, tempo: .02, ausdauer: .03, energie: .04 };
export const TALENT = { kraft: .25, leben: 60, tempo: .2, ausdauer: .15, energie: 50, at: [5, 10] };
export const talentOf = v => TALENT.at.filter(n => (v || 0) >= n).length;
const effort = f => 1 - TALENT.tempo * f.tal.tempo; // Ausdauer beim Rennen und Ausweichen
export const wucht = q => Math.sqrt((1 + PER_POINT.leben * (q?.leben || 0)) * (1 + PER_POINT.kraft * (q?.kraft || 0))); // wie stark diese Werte im Kampf machen, für den Schub im Team
export const talente = q => ({ kraft: talentOf(q.kraft), leben: talentOf(q.leben), tempo: talentOf(q.tempo), ausdauer: talentOf(q.ausdauer), energie: talentOf(q.energie) });
// stats: wirksame Punkte des Kämpfers (statsOf in fighters.js), extra = kleiner Schub für Schwächere im Team (schub in level.js)
const banOf = v => (SCHWUR[cleanSchwur(v)].ban || []).reduce((n, k) => n | IN[k], 0);
const START = { 2: [[-1.1, 0], [1.1, 0]], 4: [[-1.6, -1.3], [1.6, -1.3], [-1.6, 1.3], [1.6, 1.3]] };
export const newFighter = ({ id, el, weapon = 'box', stats: q = {}, bulk = 1, stil, kann = [], schwur = '', extra = 0, beute = '', zweit = '' }, i, n, at = START[n][i]) => ({
  tg: i ^ 1, fest: false, halt: 0, wisch: 0, paar: false, by: -1, id, el, weapon, maxHp: Math.round(HP * bulk * (SCHWUR[cleanSchwur(schwur)].hp || 1) * (1 + PER_POINT.leben * (q.leben || 0)) * (1 + extra)), mDmg: (1 + PER_POINT.kraft * (q.kraft || 0)) * (1 + extra), mSpeed: 1 + PER_POINT.tempo * (q.tempo || 0), mStam: 1 + PER_POINT.ausdauer * (q.ausdauer || 0), mEnergy: 1 + PER_POINT.energie * (q.energie || 0), tal: talente(q), mad: 0, home: -1, x: at[0], y: 0, z: at[1], vx: 0, vy: 0, vz: 0, fx: i & 1 ? -1 : 1, fz: 0, hp: Math.round(HP * bulk * (SCHWUR[cleanSchwur(schwur)].hp || 1) * (1 + PER_POINT.leben * (q.leben || 0)) * (1 + extra)), energy: TALENT.energie * talentOf(q.energie), level: 0,
  stil: stilOf(stil, weapon), kann, ban: banOf(schwur), voll: 0, form: 0, brand: 0, // Kämpfertyp, Techniken aus dem Baum, vom Schwur gesperrte Tasten, Verwandlung (Ladung, Restzeit), brennt noch so lange
  beute: beuteVon({ beute, weapon }), plus: 1, slot: 0, z0: zweit === weapon ? '' : zweit, w2: zweit && zweit !== weapon ? { weapon: zweit, uses: -1, beute: '', plus: 1 } : null, wt: 0, fin: 0, siegel: 0,
  state: 'idle', sf: 0, move: null, connected: false, stun: 0, hitLevel: 'high',
  prev: 0, neu: 0, buf: null, bufT: 0, bufDir: 0, bufV: 0, str: 0, flow: false, w0: weapon, uses: -1, tapDir: 0, tapT: 0, safeT: 0, offen: 0, juggle: 0, jumps: 0, jumpHit: false, held: 0, guard: MAX_GUARD, guardT: 0, power: 0, fly: FLY.max, flying: false, shot: null, armor: 0, wins: 0, blockT: 0, offT: 99, mash: 0, rage: 0, raged: false, away: 0, stam: STAM.max, tired: false, taken: 0, lock: 0, loose: 0, safe: 0, crack: false, evade: false, tell: 0, lag: 0, surge: 0, mask: 0, tausch: 0, alt: 0, hand: 0, tip: 0, kont: 0, drop: false, poor: false,
});

// ---- Freies Training: Platz 0 bin ich, dann kommen Computer-Kämpfer (crew) oder die Hülle für Mitspieler (mates), dann die Boxsäcke ----
// Säcke und Hülle (still) rechnen kaum mit: Sie werden nicht weggestoßen, gehen nie K.o. und lassen sich endlos treffen.
export const BAGS = [[5.4, -2.6], [-5.4, -2.6], [5.4, 2.6], [-5.4, 2.6]], ACTS = ['fight', 'calm', 'block', 'still', 'bag'], BAG_STUN = 48, BAG_DOWN = [60, 104]; // Sekundenbruchteile, in denen die Kombo weiterläuft | liegt am Boden, dann hängt ein neuer
const CREW = [[1.1, 0], [.5, -2.3], [.5, 2.3]], still = f => !!(f.bag || f.shell);
export const TEMPO = [1, .5, .25], BOSS_ACTS = ['fight', 'still', 'drill'], BOSS_MOVES = ['b_smash', 'b_sweep', 'b_stomp', 'b_leap', 'b_charge', 'b_rain', 'b_ring', 'b_halb'];
const word = v => typeof v === 'string' && /^\w{1,24}$/.test(v) ? v : '';
export const cleanGym = o => ({ crew: [0, 1, 2, 3].includes(o?.crew) ? o.crew : 0, act: ACTS.includes(o?.act) ? o.act : 'fight', fill: [0, 1, 2, 3].includes(o?.fill) ? o.fill : 3, hurt: !!o?.hurt, limit: !!o?.limit, arms: ARMS_MODE.includes(o?.arms) ? o.arms : 0,
  // Kreativmodus: foe = Gegner (Schlüssel aus FIGHTERS, leer = der aus dem Kampf), el = sein Element, weap = meine Waffe bei arms 2 (leer = die eigene), aura = immer an, tempo = Zeitlupe
  foe: word(o?.foe), rfoe: word(o?.rfoe), /* Riese fürs Training im Raum */ el: word(o?.el) && elOf(o.el, ''), arena: word(o?.arena) || 'gym', weap: Object.hasOwn(ART_NAMES, String(o?.weap)) ? o.weap : '', aura: !!o?.aura, tempo: TEMPO.includes(o?.tempo) ? o.tempo : 1,
  // gegen einen Riesen: bact = was er tut, bmove = Angriff zum Üben, help = Computer, die mir helfen
  bact: BOSS_ACTS.includes(o?.bact) ? o.bact : 'fight', bmove: BOSS_MOVES.includes(o?.bmove) ? o.bmove : 'b_smash', help: [0, 1, 2, 3].includes(o?.help) ? o.help : 0 });
// o: { crew: [{ id, el, weapon, stats }], act, mates, fill (0 = Energie wie im Kampf, sonst immer diese Stufe), hurt, limit, arms, aura, bags = mit Säcken, fuss = Säcke am Ständer (dort, wo keine Decke ist) }
export function createGym({ me, crew = [], mates = false, seed = 1, bags = true, fuss = false, ...o }) {
  const q = cleanGym({ ...o, crew: 0 }), dress = p => q.arms === 2 ? p : { ...p, weapon: 'faust', zweit: '' }, s = createState({ p1: dress(me), p2: { id: 'riko', el: me.el, weapon: 'faust' }, rules: { arms: q.arms }, soft: !q.hurt, limit: q.limit, seed });
  const put = (p, at, more) => { const f = Object.assign(newFighter(p, 1, 2, at), { tg: 0 }, more); s.f.push(f); return f; }; s.f.length = 1; if (mates) put({ id: 'riko', el: me.el, weapon: 'faust' }, [0, 0], { shell: true, hp: 0 });
  const first = mates ? 2 : 1 + crew.length; crew.forEach((p, k) => { const [x, z] = BAGS[k]; put(dress(p), q.act === 'bag' ? [x - Math.sign(x) * 1.1, z] : CREW[k], q.act === 'bag' ? { tg: first + k, home: first + k } : {}); }); if (bags) BAGS.forEach(at => put({ id: 'riko', el: me.el, weapon: 'faust' }, at, { bag: true, fuss, hx: at[0], hz: at[1] }));
  s.st = s.f.map(() => ({ ...s.st[0] })); s.combo = s.f.map(() => ({ hits: 0, dmg: 0, last: 0, t: 0 })); return Object.assign(s, { free: true, gym: mates, fill: q.fill, aura: q.aura });
}
function hang(f) { // ein Schritt für Sack oder Hülle
  f.vx = f.vy = f.vz = f.y = 0; f.buf = null; if (f.state === 'hit' && f.sf >= f.stun) set(f, 'idle'); if (f.state !== 'down') return;
  if (f.sf === BAG_DOWN[0]) { f.x = f.hx; f.z = f.hz; } if (f.sf >= BAG_DOWN[1]) set(f, 'idle');
}
const capped = (s, d) => s.limit || !!s.q && (d.chief || s.f.indexOf(d) < s.q.n) || !!s.free && d === s.f[0]; // ich selbst bin immer vor Endlos-Kombos geschützt, die Trainingspartner nur auf Wunsch

// p1 bis p4: { id: Figur, el: Element }, p3 und p4 nur bei 2 gegen 2 (p1 und p3 gegen p2 und p4). refill: Leben füllt sich nach einer Pause von selbst auf.
export function createState({ p1, p2, p3 = null, p4 = null, refill = true, items = false, seed = 1, match = false, rules = null, show = false, both = false, soft = false, gym = false, limit = true }) {
  const R = rules ? cleanRules(rules) : { need: MATCH.need, time: MATCH.time / 60, hp: 100, arms: 2 }, big = q => { const p = R.arms === 2 ? q : { ...q, weapon: 'faust', zweit: '' }; return match ? { ...p, bulk: (p.bulk || 1) * R.hp / 100 } : p; };
  const who = p3 && p4 ? [p1, p2, p3, p4] : [p1, p2], n = who.length, combo = () => ({ hits: 0, dmg: 0, last: 0, t: 0 });
  const stat = () => ({ dmg: 0, hits: 0, best: 0, parry: 0, grab: 0, special: 0, ki: 0, took: 0, dodge: 0, form: 0 }); // took = eingesteckter Schaden
  return { match: !!match, phase: match ? 'intro' : 'fight', pt: 0, round: 1, need: R.need, time: R.time * 60, clock: R.time * 60, winner: -1, st: who.map(stat), duel: null, frame: 0, stop: 0, refill: refill && !match, cine: null, cines: [], duels: [], konter: [], shots: [], shotId: 0, items, arms: R.arms, arm: null, armT: ARM.first, show: match && show && n === 2, both, soft, gym, limit, gag: null, gunQ: -1, gunP: 0, guns: 0, duck: 0, skip: [false, false], sk: [0, 0], item: null, itemT: ITEM.first, rng: seed % 2147483646 + 1, f: who.map((p, i) => newFighter(big(p), i, n)), combo: who.map(combo), events: [] };
}

export const distance = (a, b) => Math.sqrt(sq(a.x - b.x) + sq(a.z - b.z));
// ---- Kämpfertyp (rollen.js): Aufgabe des Elements und Kampfstil ----
const kann = (f, k) => f.kann.includes(k);
export const zaeh = d => d.el === 'earth' ? ROLLE.earth.hurt : 1; // Erde steckt weniger ein
// Stil: so viel mehr macht dieser Treffer. art = 'schlag', 'element' oder 'schuss'
const stilMult = (f, art, weapon) => f.stil === 'nah' && art === 'schlag' && (!weapon || weapon === 'faust' || weapon === 'box') ? STIL.nah : f.stil === 'magie' && art === 'element' ? STIL.magie : f.stil === 'fern' && art === 'schuss' ? STIL.fern : 1;
// Treffer mit dem Element: Feuer brennt nach, Dunkelheit klaut Energie
export function elementar(s, i, j) {
  const a = s.f[i], d = s.f[j]; if (still(d) || d.hp <= 0) return;
  if (a.el === 'fire') { if (d.brand < 60) s.events.push({ type: 'glut', who: j }); d.brand = ROLLE.fire.time; }
  if (a.el === 'dark' && !d.big) { const n = Math.min(d.energy, ROLLE.dark.take); d.energy -= n; a.energy = Math.min(MAX_ENERGY, a.energy + n); if (n) s.events.push({ type: 'klau', who: i, to: j }); }
}
// Verwandlung: Ladung sammeln, voll verwandelt man sich beim nächsten freien Schritt von selbst
export const laden = (f, n) => { if (!f.big && !still(f) && f.form <= 0 && f.hp > 0) f.voll = Math.min(FORM.full, f.voll + n * (kann(f, 'quelle') ? 1.3 : 1)); };
function typStep(s, i, live) {
  const f = s.f[i]; if (f.brand > 0) { f.brand--; if (f.hp <= 0) f.brand = 0; else if (live && !(f.big && s.q.train) && f.brand % ROLLE.fire.every === 0) { const n = Math.min(ROLLE.fire.dmg, f.hp - 1); if (n > 0) { f.hp -= n; s.st[i].took += n; s.events.push({ type: 'brand', who: i }); } } }
  if (f.form > 0 && --f.form === 0) s.events.push({ type: 'formend', who: i });
  if (live && f.voll >= FORM.full && f.form <= 0 && f.hp > 0 && NEUTRAL.has(f.state) && f.y <= 0) { f.voll = 0; f.form = FORM.time + (kann(f, 'form') ? FORM.meister : 0); f.power = Math.max(f.power, f.form); s.st[i].form++; s.events.push({ type: 'power', who: i, x: f.x, z: f.z, form: true }); }
}
export function set(f, state) { f.state = state; f.sf = 0; }
function face(f, o) { if (o.out && o.z > 99) return; /* offene Welt: gerade kein Gegner da */ const dx = o.x - f.x, dz = o.z - f.z, d = Math.sqrt(dx * dx + dz * dz); if (d > .05) { f.fx = dx / d; f.fz = dz / d; } }

// 2 gegen 2: Ziel ist der nächste Gegner. Wer in Richtung eines Gegners lenkt, nimmt lieber den.
// Im Rumble verteilen sich die Computer: nicht alle auf denselben. Wer brennend draußen steht, lohnt sich weniger.
const rival = (s, i, k) => { let n = 0; if (s.f[i].cpu) for (let j = 0; j < s.f.length; j++) if (j !== i && j !== k && s.f[j].hp > 0 && s.f[j].tg === k) n++; return n * 1.3; };
const FREE = new Set(['idle', 'walk', 'run', 'block', 'jump', 'fly', 'dash', 'flip', 'getup']);
// Zielknopf: weiter zum nächsten Gegner in der Nähe, der bleibt dann fest anvisiert. Schlag oder Kick mit Richtung: den nehmen, zu dem man lenkt, auch mitten in der Folge
const ziele = (s, i, r) => { const f = s.f[i], L = []; for (let k = 0; k < s.f.length; k++) { const o = s.f[k]; if (k !== i && side(s, k) !== side(s, i) && o.hp > 0 && !o.out && !(s.q?.welt && k >= s.q.n && !o.wach) && distance(f, o) < r) L.push(k); } return L; };
export const mehrere = (s, i) => s.f.length > 2 && !s.free && s.f[i].hp > 0 && ziele(s, i, ZIEL.weit).length > 1; // lohnt sich der Zielknopf?
function wende(s, i, dir) {
  const f = s.f[i], T = s.f[f.tg]; if (!dir || s.f.length < 3 || s.free) return; const recht = o => { const d = distance(f, o) || 1; return ((o.x - f.x) * dir[0] + (o.z - f.z) * dir[1]) / d; }; let best = -1, v = Math.max(.5, T.hp > 0 && !T.out ? recht(T) + .35 : 0);
  for (const k of ziele(s, i, ZIEL.nah)) if (k !== f.tg && recht(s.f[k]) > v && !bound(s, s.f[k])) { v = recht(s.f[k]); best = k; } if (best >= 0) f.tg = best;
}
function zielen(s, i, input) {
  const f = s.f[i]; if (s.f.length < 3 || s.free || f.hp <= 0) return false; const T = s.f[f.tg]; if (f.fest && (T.hp <= 0 || T.out || side(s, f.tg) === side(s, i) || distance(f, T) > ZIEL.weit)) f.fest = false;
  if (f.neu & IN.ZIEL && !bound(s, f)) { let L = ziele(s, i, ZIEL.eng); if (L.length < 2) L = ziele(s, i, ZIEL.weit); if (L.length) { f.tg = L.find(k => k > f.tg) ?? L[0]; f.fest = true; s.events.push({ type: 'ziel', who: i, to: f.tg }); } }
  if (f.fest && FREE.has(f.state) && f.neu & (IN.PUNCH | IN.KICK)) wende(s, i, dirOf(input)); return f.fest;
}
function aim(s, i, input) {
  if (zielen(s, i, input)) return; const f = s.f[i]; if (s.f.length < 3 || s.free && i || !FREE.has(f.state)) return; const dir = dirOf(input); let best = -1, score = 1e9;
  for (const k of foes(s, i)) { const o = s.f[k]; if (o.hp <= 0) continue; const d = distance(f, o) || 1, q = d - (k === f.tg ? .9 : 0) + (o.state === 'down' ? 1.2 : bound(s, o) ? 4 : 0) + (s.r ? rival(s, i, k) : 0) - (dir ? 1.6 * ((o.x - f.x) * dir[0] + (o.z - f.z) * dir[1]) / d : 0); if (q < score) { score = q; best = k; } }
  if (best >= 0) f.tg = best;
}
// Szenen und Duelle: zu zweit gibt es höchstens eins (s.cine, s.duel) und alles andere wartet.
// Zu viert laufen sie neben dem Kampf her (s.cines, s.duels): nur die Beteiligten sind gebunden, alle anderen kämpfen weiter.
const crowd = s => s.f.length > 2, BOUND = new Set(['cineA', 'cineD', 'duel']), bound = (s, f) => crowd(s) && BOUND.has(f.state) || f.state === 'kontA' || f.state === 'kontD' && !f.big; // einen Riesen dürfen die Freunde weiter schlagen, während einer an ihm hochklettert
export const sceneOf = (s, i) => s.cine || (i >= 0 && s.cines.find(c => c.who === i || c.to === i || c.mate === i)) || null;
export const duelOf = (s, i) => s.duel || s.duels.find(q => q.who.includes(i)) || null;
// Durch wessen Augen sieht man? Durch die eigenen, nach dem K.o. durch die des Partners. -1 = Zuschauer
export const eyeOf = (s, me) => { if (s.r && me >= 0 && s.f[me].hp <= 0 && s.f[me].sf > 50) { const b = s.f[s.f[me].by]; return b?.hp > 0 ? s.f[me].by : Math.max(0, s.f.findIndex(f => f.hp > 0)); } if (s.q && me >= 0 && s.f[me].hp <= 0) { const k = s.f.findIndex((f, i) => i < s.q.n && f.hp > 0); return k < 0 ? me : k; } const m = me >= 0 ? mateOf(s, me) : -1; return m >= 0 && s.f[me].hp <= 0 && s.f[m].hp > 0 ? m : me; };
// Unberührbar: am Boden, gerade geschützt, oder in der Luft nach zu vielen Treffern (dann fällt er in Ruhe zu Boden)
const rolling = d => d.state === 'flip' && d.sf < FLIP.free;
const spared = (s, d) => rolling(d) || ['down', 'getup', 'ko'].includes(d.state) || d.hp <= 0 || d.safe > 0 || bound(s, d) || capped(s, d) && d.state === 'airhit' && (d.taken >= COMBO_MAX || d.lock >= LOCK.time);
const used = f => { f.safe = Math.min(f.safe, LOCK.own); };
const calm = f => { f.taken = f.lock = f.loose = 0; f.crack = false; }, crack = d => { d.crack = true; d.taken = Math.max(d.taken, 2); };
const locked = (s, d) => !still(d) && capped(s, d) && (d.taken >= LOCK.hits || d.lock >= LOCK.time);
// Losreißen: sofort frei und kurz geschützt, die Angreifer daneben taumeln zurück
function burst(s, j) {
  const d = s.f[j]; calm(d); d.safe = LOCK.safe; d.guard = Math.max(d.guard, MAX_GUARD * .6); d.move = null; d.buf = null; d.vx = d.vz = 0; set(d, 'idle');
  if (!s.gym || s.free) for (const k of foes(s, j)) { // im Gym rechnet jeder nur sich selbst
    const o = s.f[k], dx = o.x - d.x, dz = o.z - d.z, q = Math.sqrt(dx * dx + dz * dz); if (o.hp <= 0 || o.big || still(o) || q > LOCK.near || HURT.has(o.state) || bound(s, o) || ['getup', 'broken', 'throwA'].includes(o.state)) continue;
    const ux = q > .05 ? dx / q : d.fx, uz = q > .05 ? dz / q : d.fz; o.move = null; o.buf = null; o.flying = false; o.armor = 0; o.fx = -ux; o.fz = -uz;
    if (o.y > 0) { o.jumps = 2; o.vx = ux * .07; o.vz = uz * .07; set(o, 'jump'); } else { o.vx = ux * LOCK.push; o.vz = uz * LOCK.push; o.stun = LOCK.stun; set(o, 'bstun'); }
  }
  s.stop = Math.max(s.stop, 8); s.events.push({ type: 'free', who: j, x: d.x, y: 1.1, z: d.z });
}
// Luftstoß neben einem Spezialangriff: nur wer steht und frei ist, wird geschoben. Keine Trefferstarre, kein Zählen für LOCK
function nudge(s, i, j) {
  if (!crowd(s) || s.gym) return; const c = s.f[j]; for (const k of foes(s, i)) {
    const o = s.f[k], dx = o.x - c.x, dz = o.z - c.z, d = Math.sqrt(dx * dx + dz * dz); if (k === j || o.hp <= 0 || o.big || o.y > 0 || still(o) || spared(s, o) || HURT.has(o.state) || d > NUDGE.near || ['bstun', 'broken', 'throwA'].includes(o.state)) continue;
    const ux = d > .05 ? dx / d : -o.fx, uz = d > .05 ? dz / d : -o.fz; o.move = null; o.buf = null; o.armor = 0; o.stun = NUDGE.stun; o.vx = ux * NUDGE.push; o.vz = uz * NUDGE.push; set(o, 'bstun'); s.events.push({ type: 'nudge', who: k, x: o.x, z: o.z });
  }
}
// Freies Training: Wer angegriffen wird, wehrt sich eine Weile (mad), auch wenn er sonst nur dasteht oder am Sack boxt. Jeder neue Angriff verlängert das, danach lässt er es gut sein.
// home = Platz des Sacks, an dem er sonst boxt. Wer wirklich zurückschlägt, entscheidet calmController.
export const MAD = 240;
const anger = (s, d) => { if (s.free && !still(d)) d.mad = MAD; };
// Kombo zählen. Trifft der Partner denselben Gegner weiter, läuft die Kombo gemeinsam und beide bekommen Energie.
function chainHit(s, i, j) {
  const d = s.f[j], c = s.combo[i], m = s.q && i < s.q.n ? d.by !== i && d.by >= 0 && d.by < s.q.n ? d.by : -1 : mateOf(s, i); c.paar = false; if (!HURT.has(d.state) || s.r && d.by !== i) { c.hits = 0; c.dmg = 0; }
  else if (m >= 0 && d.by === m) { const q = s.combo[m]; c.hits = q.hits; c.dmg = q.dmg; for (const k of [i, m]) if (s.f[k].hp > 0) s.f[k].energy = Math.min(MAX_ENERGY, s.f[k].energy + TEAM.hit); c.paar = true; d.paar = true; s.events.push({ type: 'assist', who: i, to: j, mate: m, hits: c.hits + 1 }, { type: 'paar', who: i, to: j, mate: m, luft: d.y > .2 }); }
  used(s.f[i]); d.by = i; d.taken++; d.loose = 0; anger(s, d); return c;
}

function startMove(s, i, id, chained) {
  const f = s.f[i]; f.str = chained ? f.str + 1 : 0;
  face(f, foeOf(s, i));
  const m = MOVES[id]; f.move = id; f.connected = false; f.mask = 0; f.buf = null; f.flying = f.state === 'fly' || (f.flying && f.y > 0);
  if (MOVES[id].energy) { f.level = levelOf(f); f.energy -= f.level * LEVEL_ENERGY; }
  if (m.cine) f.flow = !!chained && f.str >= 2; if (m.cost) f.energy -= m.cost;
  if (m.fin) { f.level = 1; f.fin = 0; }
  if (m.art) { f.level = 2; f.power = Math.min(f.power, (chained ? 0 : m.tell) + m.start + m.active + 4); } // reicht genau bis zum Treffer
  if (MOVES[id].hop) { f.y = .001; f.vy = .098; const d = distance(f, foeOf(s, i)), v = d > 1 ? .035 : 0; f.vx = f.fx * v; f.vz = f.fz * v; f.jumps = 2; }
  f.armor = Math.max(MOVES[id].armor || 0, f.form > 0 ? 1 : 0, f.wucht || 0);
  f.surge = f.power > SURGE.cost && surgeOf(MOVES[id]) ? 1 : 0; if (f.surge) { f.power -= SURGE.cost; s.events.push({ type: 'surge', who: i }); }
  set(f, 'attack'); f.lag = 0; f.tell = chained ? 0 : MOVES[id].tell || 0; f.sf = -f.tell; if (f.tell) s.events.push({ type: 'tell', who: i, warn: warnOf(MOVES[id]) });
  s.events.push({ type: m.fx ? 'special' : m.cost ? id : 'whoosh', who: i, art: m.art, fin: m.fin });
}
function chooseMove(f, stance) {
  const id = f.buf && moveFor(f.weapon, stance, f.buf); if (id === 'special' && f.fin === 2) return 'fin_' + f.weapon; if (id === 'special' && artOf(f)) return artOf(f);
  return id && f.energy >= (MOVES[id].energy || MOVES[id].cost || 0) ? id : null;
}
export const kiCost = f => f.stil === 'fern' ? STIL.ki : SHOTS.ki.cost;
// Ki-Bombe oder Pfeil ansetzen. Geht im Stehen, Laufen, Springen und Fliegen.
function startShot(s, i, kind) {
  const f = s.f[i], k = SHOTS[kind], cost = kind === 'ki' ? kiCost(f) : k.cost; if (f.energy < cost) return false;
  f.energy -= cost; f.buf = null; f.flying = f.state === 'fly' || (f.flying && f.y > 0); f.shot = kind; if (k.hop && f.y <= 0) f.vx = f.vz = 0; face(f, foeOf(s, i)); set(f, 'shoot'); s.events.push({ type: 'charge', who: i, kind }); return true;
}
const wantShot = (f, dist) => f.buf === 'far' ? (f.energy >= SHOTS.blast.cost ? 'blast' : null) : f.buf === 'ki' ? (f.energy >= kiCost(f) ? 'ki' : null) : f.buf === 'punch' && f.weapon === 'bogen' && dist > 2.1 ? 'arrow' : null;
function fire(s, i) {
  const f = s.f[i], T = foeOf(s, i), o = T.out && T.z > 99 ? { x: f.x + f.fx * 9, y: f.y + .2, z: f.z + f.fz * 9 } : T, k = SHOTS[f.shot], y = f.y + 1.25, x = f.x + f.fx * .5, z = f.z + f.fz * .5, dx = o.x - x, dy = o.y + 1.05 - y, dz = o.z - z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1, v = f.stil === 'fern' ? STIL.speed : 1;
  s.shots.push({ id: ++s.shotId, who: i, to: f.tg, kind: f.shot, w: f.weapon, el: f.el, x, y, z, vx: dx / d * k.speed * v, vy: dy / d * k.speed * v, vz: dz / d * k.speed * v, v, t: 0, boost: mult(f) * stilMult(f, 'schuss') * (f.shot === 'arrow' ? 1 : stilMult(f, 'element')) });
  s.events.push({ type: 'fire', who: i, kind: f.shot, el: f.el, x, y, z });
}
function shotStep(s) {
  for (const p of s.shots) {
    if (p.ab) { p.x += p.vx; p.y += p.vy; p.z += p.vz; if (++p.t > 26 || inStadt(s) && inWand(p.x, p.y, p.z, s.q.offen)) { p.dead = true; s.events.push({ type: 'fizzle', who: p.who, kind: p.kind, el: p.el, x: p.x, y: p.y, z: p.z }); } continue; }
    const k = SHOTS[p.kind], T = foes(s, p.who).map(j => { const o = s.f[j]; return { j, o, dx: o.x - p.x, dy: o.y + 1.05 - p.y, dz: o.z - p.z }; }), { dx, dy, dz } = T.find(q => q.j === p.to) || T[0], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1; p.t++;
    if (p.t < 45 && dx * p.vx + dz * p.vz > 0) { // leicht nachlenken, seitliches Ausweichen klappt trotzdem
      const v = k.speed * p.v; p.vx += (dx / d * v - p.vx) * k.home; p.vy += (dy / d * v - p.vy) * k.home; p.vz += (dz / d * v - p.vz) * k.home;
    }
    p.x += p.vx; p.y += p.vy; p.z += p.vz;
    const gone = type => { p.dead = true; s.events.push({ type, who: p.who, kind: p.kind, el: p.el, x: p.x, y: p.y, z: p.z }); };
    if (p.t > k.life || Math.abs(p.x) > fieldOf(s).x + .8 || Math.abs(p.z) > fieldOf(s).z + .8 || p.y < .08 || inStadt(s) && inWand(p.x, p.y, p.z, s.q.offen)) { gone('fizzle'); continue; }
    for (const { j, o, dx, dz } of T) {
      if (spared(s, o)) continue;
      const flat = Math.sqrt(dx * dx + dz * dz), [lo, hi] = hurtBox(o); if (flat > k.r + (p.el2 ? FUSION.r : 0) + bodyOf(o) || p.y < lo - .12 || p.y > hi + .12) continue;
      p.dead = true; shotHit(s, p, k, j); break;
    }
  }
  for (const a of s.shots) for (const b of s.shots) if (a.id < b.id && !a.dead && !b.dead && !a.ab && !b.ab && a.kind === 'ki' && b.kind === 'ki' && !a.el2 && !b.el2 && a.who !== b.who && !s.r && side(s, a.who) === side(s, b.who) && Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.z - b.z) < FUSION.nah) { b.dead = true; a.el2 = b.el; a.boost = (a.boost + b.boost) * FUSION.plus; a.t = 0; s.events.push({ type: 'fusion', who: a.who, mate: b.who, el: a.el, el2: b.el, x: a.x, y: a.y, z: a.z }); }
  for (const a of s.shots) for (const b of s.shots) if (!a.dead && !b.dead && !a.ab && !b.ab && side(s, a.who) < side(s, b.who) && Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.z - b.z) < .55) { a.dead = b.dead = true; s.events.push({ type: 'clash', who: 0, el: a.el, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 }); }
  s.shots = s.shots.filter(p => !p.dead);
}
// Offene Welt: Ein leichter Treffer im Flug stößt nur zurück, erst der letzte (FLY.halt) oder ein schwerer holt einen herunter
const haelt = (s, d) => dach(s) > FLY.top && d.flying && d.y > .3 && d.halt < FLY.halt - 1;
function schwebe(d, vx, vz) { d.halt++; d.flying = true; d.stun = FLY.stun; d.vx = vx; d.vz = vz; d.vy = 0; set(d, 'hit'); }
function shotHit(s, p, k, j) {
  const a = s.f[p.who], d = s.f[j], sp = Math.sqrt(p.vx * p.vx + p.vz * p.vz) || 1, ux = p.vx / sp, uz = p.vz / sp, at = { who: p.who, to: j, x: p.x, y: p.y, z: p.z, move: p.kind, kind: p.kind, el: p.el, power: p.kind === 'blast' ? 9 : 5, limb: 'handR' };
  if (d.big) return bossHurt(s, p.who, j, { ...k, kind: p.kind, stop: 2 }, at, p.boost, p.kind !== 'arrow' ? p.el : null);
  if (inBlock(d) && -ux * d.fx - uz * d.fz >= 0) {
    anger(s, d);
    if (perfect(d)) { // Geschoss zurückwerfen
      p.dead = false; p.to = p.who; p.who = j; p.vx = -p.vx; p.vy = 0; p.vz = -p.vz; p.t = 0; p.x += p.vx * 3; p.z += p.vz * 3; s.st[p.who].parry++; d.energy = Math.min(MAX_ENERGY, d.energy + 12); d.fresh = false; s.stop = 5;
      s.events.push({ type: 'parry', ...at, who: p.who, to: p.to, shot: true }); return;
    }
    d.guard = Math.max(0, d.guard - .6 * k.guard * (d.power > 0 ? POWER.guard : 1) * (d.el === 'water' ? ROLLE.water.guard : 1)); d.guardT = 0; const broken = d.guard <= 0; if (broken) s.stop = 14;
    d.stun = k.bstun; d.vx = ux * k.push; d.vz = uz * k.push; set(d, broken ? 'broken' : 'bstun'); d.wisch = 0;
    if (!broken) { const v = p.id & 1 ? 1 : -1; d.wisch = v; p.dead = false; p.ab = 1; p.t = 0; p.vx = (-uz * v - ux * .3) * sp * 1.1; p.vz = (ux * v - uz * .3) * sp * 1.1; p.vy = .07; } // aufgefangen und zur Seite weggelenkt, trifft niemanden mehr
    s.events.push({ type: broken ? 'break' : 'block', ...at, ...(broken ? {} : { ab: true }) }); if (broken) crack(d); else if (capped(s, d) && d.crack) burst(s, j); return;
  }
  const c = chainHit(s, p.who, j), schwebt = haelt(s, d);
  const eff = p.kind !== 'arrow' ? effect(p.el, d.el) : 0, dmg = Math.round(k.dmg * p.boost * (eff ? effectMult(p.el, d.el) : 1) * zaeh(d) * (c.paar ? TEAM.paar : 1) * Math.max(.4, 1 - .1 * c.hits)); c.hits++; laden(a, FORM.hit); laden(d, FORM.hurt); if (p.kind !== 'arrow') elementar(s, p.who, j); c.dmg += dmg; c.last = dmg; c.t = 0;
  s.st[p.who].dmg += dmg; s.st[j].took += dmg; s.st[p.who].hits++; s.st[p.who].best = Math.max(s.st[p.who].best, c.hits); if (p.kind === 'ki') s.st[p.who].ki++;
  d.hp = Math.max(still(d) ? 1 : 0, d.hp - dmg); d.safeT = 0; d.move = null; d.buf = null; d.flying = false; s.stop = 2; d.fx = -ux; d.fz = -uz; d.hitLevel = 'high'; if (p.kind === 'arrow') a.energy = Math.min(MAX_ENERGY, a.energy + 6);
  const ko = d.hp <= 0, air = d.y > 0 || d.state === 'airhit'; if (ko) koScore(s, j);
  if (still(d)) { d.stun = BAG_STUN; set(d, 'hit'); } else if (schwebt && !ko) schwebe(d, ux * k.push, uz * k.push); else if (air || ko || c.hits >= COMBO_MAX && (capped(s, d) || !s.free)) { d.juggle = air ? d.juggle + 1 : 1; d.vy = ko ? .088 : Math.max(.03, .07 - .012 * d.juggle); d.vx = ux * .03; d.vz = uz * .03; d.y = Math.max(d.y, .001); set(d, 'airhit'); } else { d.stun = stunFor(k.stun, s.free && !capped(s, d) ? 0 : Math.max(c.hits, d.taken)); d.vx = ux * k.push; d.vz = uz * k.push; set(d, 'hit'); }
  s.events.push({ type: 'hit', ...at, dmg, combo: c.hits, ko, eff }); if (d.state === 'hit' && locked(s, d)) burst(s, j);
}

function readInput(f, input) {
  f.offT = input & IN.BLOCK ? f.offT : f.offT + 1; if (!(input & IN.BLOCK)) f.blockT = 0; else { if (!f.blockT) f.fresh = f.offT >= PARRY.gap && !(input & IN.SOFT); f.blockT++; f.offT = 0; }
  const pressed = input & ~f.prev, tap = !dirNo(f.prev) && dirNo(input);
  f.neu = pressed; f.prev = input; if (pressed & IN.WECHSEL) f.tausch = 13; // auch im kurzen Stillstand nach einem Treffer gemerkt
  if (input & (IN.RISE | IN.SINK)) f.held = 99; else if (input & IN.JUMP) f.held++; else { f.drop = f.held > 0 && f.held <= FLY.tap; f.held = 0; } f.jumpHit = !!(pressed & IN.JUMP) || (f.jumpHit && f.state !== 'jump');
  if (pressed & IN.ROLL) f.umstieg = true; // E-Scooter, siehe welt.js
  for (const [name, bit] of BUTTONS) if (pressed & bit) { f.buf = name; f.bufT = BUFFER; f.bufDir = dirNo(input); f.bufV = input & IN.UP ? 1 : input & IN.DOWN ? -1 : 0; break; }
  if (pressed & IN.JUMP && f.state === 'attack' && !f.buf) { f.buf = 'jump'; f.bufT = BUFFER; } // nur für Folgen wie Kick, Kick, Sprung, Kick
  if (f.buf in PRICE && f.bufT === BUFFER && f.energy < PRICE[f.buf]) { f.buf = null; f.poor = true; } if (pressed & MASH) f.mash++; if (pressed & (IN.PUNCH | IN.KICK)) f.tip++;
  return tap;
}

export function random(s) { s.rng = s.rng * 48271 % 2147483647; return s.rng / 2147483647; }
// Faire Stelle in der Nähe: möglichst gleich weit von beiden Teams entfernt
function fairSpot(s) {
  const L = s.f.filter(f => f.hp > 0 || s.f.length < 3), mx = L.reduce((q, f) => q + f.x, 0) / L.length, mz = L.reduce((q, f) => q + f.z, 0) / L.length, wide = s.r ? Math.min(12, s.r.zone * 1.3) : 7, near = (p, t) => s.r ? L.map(f => distance(p, f)).sort((a, b) => a - b)[Math.min(t, L.length - 1)] : s.f.reduce((m, f, i) => (s.q ? side(s, i) : teamOf(i)) === t && (f.hp > 0 || s.f.length < 3) ? Math.min(m, distance(p, f)) : m, 99); let best = null, score = 1e9;
  for (let k = 0; k < 14; k++) {
    const p = { x: clamp(mx + (random(s) - .5) * wide, fieldOf(s).x - .6), z: clamp(mz + (random(s) - .5) * wide, fieldOf(s).z - .6) };
    const da = near(p, 0), db = near(p, 1), q = Math.abs(da - db) + (Math.min(da, db) < 1.5 ? 5 : 0); if (q < score) { score = q; best = p; }
  }
  return best;
}
function itemStep(s) {
  if (!s.items) return;
  if (!s.item) {
    if (--s.itemT > 0) return;
    const best = fairSpot(s);
    s.item = { ...best, t: 0 }; s.events.push({ type: 'item', ...best });
    return;
  }
  s.item.t++;
  const take = s.f.findIndex((f, i) => !still(f) && !(s.q && i >= s.q.n) && f.y < 1.2 && f.hp > 0 && !HURT.has(f.state) && !bound(s, f) && f.state !== 'getup' && f.state !== 'broken' && distance(f, s.item) < ITEM.near);
  if (take >= 0) { const f = s.f[take]; f.power = Math.max(f.power, POWER.time); laden(f, FORM.can); f.guard = MAX_GUARD; s.events.push({ type: 'power', who: take, x: s.item.x, z: s.item.z }); }
  if (take >= 0 || s.item.t > ITEM.stay) { s.item = null; s.itemT = ITEM.wait[0] + Math.floor(random(s) * (ITEM.wait[1] - ITEM.wait[0])); }
}

// Ausweichen: ohne Richtung oder vom Gegner weg = Rückwärtssalto. Jede andere Richtung = Sprung zur Seite, schräg nach vorn oder hinten geht auch. Wer erst abspringt und dann lenkt (turn Schritte), springt trotzdem zur Seite: So reicht am Handy ein Daumen, der auf dem Knopf zieht. stun merkt sich die Art (0 Salto, 1 und 2 Seite), das geht im Gym mit über die Leitung.
function dodge(s, i, dir, o) {
  const f = s.f[i]; const cost = FLIP.cost * effort(f); if (f.stam < cost || f.tired) return false; face(f, o); f.stam -= cost;
  aside(f, dir); f.evade = false; f.tapT = 0;
  set(f, 'flip'); s.events.push({ type: 'flip', who: i }); return true;
}
function aside(f, dir) {
  const side = dir ? dir[0] * -f.fz + dir[1] * f.fx : 0, u = dir ? dir[0] * f.fx + dir[1] * f.fz : -1, go = Math.abs(side) > .38 || u > 0; f.stun = go ? side >= 0 ? 1 : 2 : 0; if (!go) { f.vx = -f.fx * FLIP.back; f.vz = -f.fz * FLIP.back; return; }
  const k = side >= 0 ? 1 : -1, front = Math.min(.45, u), x = -f.fz * k + f.fx * front, z = f.fx * k + f.fz * front, l = Math.sqrt(x * x + z * z); f.vx = x / l * FLIP.side; f.vz = z / l * FLIP.side; // nie geradeaus in den Gegner hinein
}
const TAUSCH = new Set(['idle', 'walk', 'run', 'block', 'jump', 'fly', 'dash', 'flip']);
function wechsel(s, i) {
  const f = s.f[i]; if (f.wt > 0) f.wt--; if (f.tausch > 0) f.tausch--; if (!f.tausch || f.wt || f.hp <= 0 || !f.w2) return;
  if (!TAUSCH.has(f.state) && !(f.state === 'attack' && f.connected && !MOVES[f.move].cine && f.sf >= MOVES[f.move].start + 1)) return; f.tausch = 0; f.wt = WECHSEL.pause; wechseln(f); s.events.push({ type: 'wechsel', who: i, kind: f.weapon, beute: f.beute });
}
function control(s, i, input, tap) {
  if (still(s.f[i])) return hang(s.f[i]); if (s.f[i].big) return bossControl(s, i);
  aim(s, i, input); if (s.free) { const f = s.f[i]; if (f.mad > 0) f.mad--; if (f.home >= 0 && !HURT.has(f.state)) f.tg = f.mad > 0 ? 0 : f.home; }
  wechsel(s, i);
  if (s.f[i].poor) { s.f[i].poor = false; s.events.push({ type: 'poor', who: i }); }
  const f = s.f[i], aura = s.f[i].power > 0, fast = (aura ? POWER.speed : 1) * s.f[i].mSpeed * (s.f[i].el === 'bolt' ? ROLLE.bolt.speed : 1) * (s.f[i].form > 0 ? FORM.speed : 1), o = f.state === 'held' ? s.f[f.by] : foeOf(s, i), dir = dirOf(input), dist = distance(f, o);

  if (NEUTRAL.has(f.state)) {
    if (f.buf === 'dodge') { f.buf = null; if (dodge(s, i, dir, o)) return; }
    const shot = wantShot(f, dist); if (shot && startShot(s, i, shot)) return;
    // Griff: Waffe bei gehaltenem oder gerade losgelassenem Block, nur aus nächster Nähe
    if (f.buf === 'punch' && f.offT <= 9 && dist < 1.25 && canGrab(o)) return startMove(s, i, 'throw');
    if (f.buf) {
      face(f, o);
      // Richtung + Knopf: hoch, runter vor und zurück ergeben je einen eigenen Angriff
      const bd = f.bufDir && dist < 2.6 ? DIRS[f.bufDir - 1] : null, u = bd ? bd[0] * f.fx + bd[1] * f.fz : 0;
      const id = chooseMove(f, bd && f.bufV < 0 ? 'down' : bd && f.bufV > 0 ? 'up' : u > .55 ? 'fwd' : u < -.55 ? 'back' : 'stand');
      if (id) return startMove(s, i, id);
    }
    if (tap) {
      const diff = Math.abs(tap - f.tapDir), near = Math.min(diff, NDIR - diff) <= 4;
      if (f.tapDir && near && f.tapT > 0) {
        f.tapT = 0; f.vx = dir[0] * .115 * fast; f.vz = dir[1] * .115 * fast; face(f, o);
        s.events.push({ type: 'dash', who: i });
        return set(f, 'dash');
      }
      f.tapDir = tap; f.tapT = DASH_WINDOW;
    }
    if (input & IN.JUMP && !(input & IN.BLOCK) && f.held < 99) { // 99: Daumen liegt nach dem Sinken noch auf Sprung, erst loslassen
      f.vy = JUMP_V * (aura ? POWER.jump : 1); f.y = .001; f.jumps = 1; f.jumpHit = false; f.vx = dir ? dir[0] * JUMP_MOVE : 0; f.vz = dir ? dir[1] * JUMP_MOVE : 0;
      if (f.state === 'run') { f.vx *= 1.5; f.vz *= 1.5; }
      s.events.push({ type: 'jump', who: i });
      return set(f, 'jump');
    }
    let next = 'idle'; f.vx = f.vz = 0;
    if (input & IN.BLOCK) next = 'block';
    else if (dir) {
      // Weit weg vom Gegner: frei rennen. Nah dran: Blick auf den Gegner und in jede Richtung umkreisen.
      const ux = (o.x - f.x) / (dist || 1), uz = (o.z - f.z) / (dist || 1), from = dir[0] * ux + dir[1] * uz < (f.state === 'run' ? .1 : -.4), was = f.state === 'run'; f.away = from ? f.away + 1 : 0;
      const flee = from && !f.tired && (was || f.away > STAM.turn); if (from && dist < 5.5 && (was || flee)) { f.stam -= effort(f) + STAM.refill * f.mStam; if (f.stam <= 0) f.tired = true; }
      const free = flee || (dist > RUN_DIST && !(from && f.tired)) || (was && dist > RUN_DIST - .5 && !(from && f.tired));
      if (free) { next = 'run'; const v = RUN * fast * (f.sprint || 1); f.vx = dir[0] * v; f.vz = dir[1] * v; f.fx = dir[0]; f.fz = dir[1]; }
      else {
        next = 'walk'; face(f, o); const u = dir[0] * f.fx + dir[1] * f.fz, v = (u > .5 ? WALK : u < -.5 ? BACK : SIDE) * fast;
        f.vx = dir[0] * v; f.vz = dir[1] * v;
      }
    }
    if (next !== 'run') face(f, o);
    if (next !== f.state) set(f, next);
  } else if (f.state === 'dash') {
    f.vx *= .92; f.vz *= .92; face(f, o);
    const shot = wantShot(f, dist); if (shot && f.sf > 3 && startShot(s, i, shot)) return;
    const id = f.sf > 3 && chooseMove(f, 'stand');
    if (id) return startMove(s, i, id);
    if (f.sf >= DASH_LEN) set(f, 'idle');
  } else if (f.state === 'flip') {
    if (!f.stun && dir && f.sf <= FLIP.turn && !f.evade) aside(f, dir);
    if (f.sf >= FLIP.free) { f.vx *= .78; f.vz *= .78; } face(f, o); if (f.flying) f.vy = 0;
    if (f.sf >= (f.evade ? FLIP.free : FLIP.time)) { f.vx = f.vz = 0; set(f, f.flying && f.y > 0 ? 'fly' : 'idle'); }
  } else if (f.state === 'shoot') {
    const k = SHOTS[f.shot]; if (f.y <= 0 || f.flying) { f.vx *= .8; f.vz *= .8; if (f.flying) f.vy = 0; } face(f, o); if (k.hop && f.y <= 0 && f.sf < 14) { f.vx = -f.fx * k.hop; f.vz = -f.fz * k.hop; } // Sprung zurück beim Fernangriff
    if (f.sf === k.at) fire(s, i);
    const next = f.sf >= k.next && wantShot(f, dist); if (next && startShot(s, i, next)) return;
    if (f.sf >= k.end) set(f, f.y > 0 ? (f.flying ? 'fly' : 'jump') : 'idle');
  } else if (f.state === 'fly') {
    const shot = wantShot(f, dist); if (shot && startShot(s, i, shot)) return;
    const id = chooseMove(f, 'air'); if (id) return startMove(s, i, id);
    if (f.buf === 'dodge') { f.buf = null; if (dodge(s, i, dir, o)) return; }
    if (f.drop) { f.drop = false; f.jumps = 2; f.flying = false; f.vy = Math.min(f.vy, -.04); set(f, 'jump'); s.events.push({ type: 'flyend', who: i }); return; } // getippt: landen
    const top = dach(s), stadt = top > FLY.top, v = FLY.speed * fast * (stadt ? 1.5 * (f.sprint || 1) : 1); f.vx += ((dir ? dir[0] * v : 0) - f.vx) * .16; f.vz += ((dir ? dir[1] * v : 0) - f.vz) * .16;
    const hand = input & IN.SINK ? -FLY.down : input & IN.RISE || f.held > FLY.tap ? stadt ? FLY.stadtUp : FLY.up : 0; if (hand) f.alt = Math.min(top, Math.max(.3, f.y + f.vy * 4)); f.hand = Math.sign(hand);
    const up = hand || Math.max(-FLY.down, Math.min(FLY.up, (f.alt - f.y) * .08)); f.vy += (up - f.vy) * .18; if (f.y > top && f.vy > 0) f.vy = 0;
    if (dir && dist > FLY.look) { f.fx += (dir[0] - f.fx) * .2; f.fz += (dir[1] - f.fz) * .2; const l = Math.sqrt(f.fx * f.fx + f.fz * f.fz) || 1; f.fx /= l; f.fz /= l; } else if (dist > .5 && dist <= FLY.look) face(f, o);
    if ((f.fly -= stadt ? FLY.spar : 1) <= 0) { f.jumps = 2; f.flying = false; set(f, 'jump'); s.events.push({ type: 'flyend', who: i }); }
  } else if (f.state === 'jump' && f.y > 0) {
    const shot = wantShot(f, dist); if (shot && startShot(s, i, shot)) return;
    if (f.held >= FLY.hold && f.fly > 30) { f.vy = Math.max(f.vy, .02); f.flying = true; f.hand = 0; f.alt = f.y; f.drop = false; s.events.push({ type: 'fly', who: i }); return set(f, 'fly'); }
    const id = chooseMove(f, 'air');
    if (id) return startMove(s, i, id);
    if (f.jumpHit && f.jumps < 2) { // Doppelsprung: einmal in der Luft, die Richtung lässt sich dabei ändern
      f.jumps = 2; f.vy = JUMP_V * .92; if (dir) { f.vx = dir[0] * JUMP_MOVE * 1.15; f.vz = dir[1] * JUMP_MOVE * 1.15; }
      s.events.push({ type: 'jump2', who: i }); set(f, 'jump');
    }
    f.jumpHit = false;
  } else if (f.state === 'throwA') {
    f.vx = f.vz = 0; if (f.sf === THROW_AT) throwOut(s, i); if (f.sf >= THROW_END) set(f, 'idle');
  } else if (f.state === 'held') {
    f.vx = f.vz = 0; if (o.state !== 'throwA') return set(f, 'idle');
    f.x = o.x + o.fx * .6; f.z = o.z + o.fz * .6;
    if (f.buf === 'punch' && f.sf <= TECH_TIME) { // Griff abgewehrt: beide lösen sich
      f.buf = null; s.events.push({ type: 'tech', who: i, x: (f.x + o.x) / 2, y: 1.2, z: (f.z + o.z) / 2 });
      for (const [q, k] of [[f, 1], [o, -1]]) { q.stun = 16; set(q, 'bstun'); q.vx = o.fx * .1 * k; q.vz = o.fz * .1 * k; }
    }
  } else if (f.state === 'broken') {
    f.vx *= .86; f.vz *= .86;
    if (f.sf >= BROKEN_TIME) { f.guard = MAX_GUARD; set(f, 'idle'); }
  } else if (f.state === 'attack') {
    const m = MOVES[f.move], whiff = !f.connected && heavyOf(m) && f.sf >= m.start + m.active, end = m.start + m.active + m.rec + f.lag + (whiff ? WHIFF : 0);
    if (f.surge === 1 && f.sf >= m.start) { f.surge = 2; s.events.push({ type: 'wave', who: i, x: f.x, y: f.y, z: f.z, fx: f.fx, fz: f.fz }); }
    if (!m.air) {
      if (f.sf < m.start * .4) face(f, o); // nur am Anfang nachdrehen, danach kann man ausweichen
      if (f.sf < m.start || m.dash && !f.connected && f.sf < m.start + m.active) { const v = f.sf >= 0 && dist > .8 ? m.lunge : 0; f.vx = f.fx * v; f.vz = f.fz * v; } else { f.vx *= .7; f.vz *= .7; }
    }
    if (m.dash && f.y > 0 && f.sf < m.start + m.active) f.vy = Math.max(-.16, Math.min(.12, (o.y - f.y) * .12)) + (f.flying ? 0 : G); // aus der Luft: schräg auf den Gegner zu
    if (m.round && f.y > 0) { f.vx = f.vz = 0; f.flying = false; f.vy = f.sf < 6 ? G : -.17; f.sf = Math.min(f.sf, m.start - 2); } // aus der Luft: Sturz, die Welle kommt beim Aufschlag
    if (m.round && f.sf >= m.start && !f.mask) { f.mask = 1 << 30; s.events.push({ type: 'quakehit', who: i, x: f.x, z: f.z }); }
    if (f.buf === 'dodge' && f.connected && f.y <= 0 && f.sf >= m.start + 5 && !m.cine && !m.cost && s.f.length > 2 && !s.free && ziele(s, i, ZIEL.nah).length > 1) { f.buf = null; f.move = null; if (dodge(s, i, dir, o)) return; set(f, 'idle'); return; } // gegen mehrere: nach einem Treffer sofort ausweichen
    if (f.buf && f.sf >= m.start + 2 && !f.lag && (f.connected || !heavyOf(m))) {
      const next = f.buf === 'punch' && m.base === 'cross' && kann(f, 'm_' + f.weapon) ? 'm3' : m.chain && m.chain[f.buf]; if (next && f.connected) wende(s, i, dir); // m3: neue Folge aus der Meisterschaft
      if (next && (f.buf !== 'jump' || f.connected)) return startMove(s, i, armed(f.weapon, next), true);
      // Ein Treffer lässt sich direkt in den Spezialangriff fortsetzen.
      if (f.connected && !m.cine && !m.air && !m.cost && ['special', 'rush', 'quake'].includes(f.buf)) { const id = chooseMove(f, 'stand'); if (id) return startMove(s, i, id, true); }
    }
    if (m.air && f.flying) { const v = f.sf < m.start ? .07 : .02; f.vx = f.fx * v; f.vz = f.fz * v; f.vy = f.sf < m.start && Math.abs(o.y - f.y) < FLY.aid ? (o.y - f.y) * .1 : f.vy * .8; f.alt = f.y; }
    if (f.sf >= end) { f.move = null; set(f, f.y > 0 ? (f.flying ? 'fly' : 'jump') : 'idle'); }
  } else if (f.state === 'hit' || f.state === 'bstun') {
    f.vx *= .86; f.vz *= .86;
    if (f.flying) f.vy *= .7; if (f.sf >= f.stun) set(f, f.flying && f.y > 0 ? 'fly' : 'idle');
  } else if (f.state === 'down') {
    f.vx *= .8; f.vz *= .8;
    if (f.sf >= 32) set(f, 'getup');
  } else if (f.state === 'getup') {
    f.vx = f.vz = 0;
    if (f.sf >= 26) { set(f, 'idle'); calm(f); if (s.limit) f.safe = LOCK.rise; }
  } else if (f.state === 'ko') {
    f.vx *= .8; f.vz *= .8;
    if (f.sf >= KO_TIME && !s.match && !s.q && !s.r) {
      f.raged = false;
      f.hp = f.maxHp; if (!s.refill) o.hp = o.maxHp;
      set(f, 'getup'); s.events.push({ type: 'revive', who: i });
    }
  }
}

function move(s, i) {
  const f = s.f[i];
  f.x += f.vx; f.z += f.vz;
  const hover = f.flying && ['fly', 'attack', 'shoot', 'flip', 'hit'].includes(f.state);
  if (f.y > 0 || f.vy > 0) {
    if (!hover) f.vy -= G; f.y += f.vy;
    if (f.y <= 0) {
      f.y = 0; f.vy = 0; f.flying = false; f.halt = 0;
      s.events.push({ type: 'land', who: i, hard: f.state === 'airhit' });
      if (f.state === 'airhit') { set(f, f.hp <= 0 ? 'ko' : 'down'); if (f.hp <= 0) s.events.push({ type: 'kodown', who: i }); }
      else if (f.state !== 'attack' || MOVES[f.move].air) { f.move = null; f.vx = f.vz = 0; set(f, 'idle'); } // Sturm und Druckwelle laufen am Boden weiter
    }
  }
}

const inBlock = f => f.state === 'block' || f.state === 'bstun';
function hurtBox(f) {
  if (f.big) return [f.y, f.y + 1.8 * f.big];
  if (f.state === 'attack' && MOVES[f.move].crouch) return [f.y, f.y + 1.12];
  if (f.state === 'airhit') return [f.y - .15, f.y + 1.35];
  return [f.y, f.y + 1.8];
}
export function koScore(s, loser) { if (s.phase !== 'fight' || s.q || s.r) return; const t = 1 - teamOf(loser); if (s.match && s.f.some((f, i) => teamOf(i) !== t && f.hp > 0)) return; score(s, t); if (s.match) { s.phase = 'over'; s.pt = 0; s.winner = t; } }
const score = (s, t) => s.f.forEach((f, i) => { if (teamOf(i) === t) f.wins++; }); // jeder im Team zählt mit
const canGrab = o => !still(o) && !o.big && (NEUTRAL.has(o.state) && o.y <= 0 || o.state === 'dash' || o.state === 'flip');
// Zuschläge werden zusammengezählt, nicht malgenommen, und enden bei MULT_MAX: Aura, Wut und Kraft zusammen machen nie mehr als die Hälfte dazu.
export const MULT_MAX = 1.5, mult = f => Math.min(Math.max(MULT_MAX, f.mDmg), 1 + (f.power > 0 ? POWER.dmg - 1 : 0) + (f.rage > 0 ? RAGE.dmg - 1 : 0) + f.mDmg - 1);
// Ein Spezialangriff allein nimmt nie mehr als CINE_MAX mal seinen Grundschaden: Stufe 3 bleibt damit unter drei Vierteln des Lebens, niemand geht von voll auf null.
const CINE_MAX = 1.3;
// Waffe aus der Hand geschlagen: sie bleibt liegen, wer schneller ist, bekommt sie
export function disarm(s, i) {
  const f = s.f[i]; if (f.uses <= 0 || s.arms !== 1) return; const k = f.weapon; // gefundene Waffen in der Welt schlägt einem niemand aus der Hand
  if (!s.arm) s.arm = { kind: k, uses: f.uses, x: clamp(f.x - f.fz * 1.5, fieldOf(s).x - .5), z: clamp(f.z + f.fx * 1.5, fieldOf(s).z - .5), t: 30 };
  ablegen(f); s.events.push({ type: 'disarm', who: i, kind: k, x: f.x, z: f.z });
}
// Ein Treffer weniger. Kurz vor dem Ende kommt die Warnung, damit man rechtzeitig wechseln kann
function abnutzen(s, i, at) {
  const a = s.f[i]; if (a.uses <= 0) return; a.uses--; if (a.uses === WECHSEL.warn) s.events.push({ type: 'wwarn', who: i, kind: a.weapon, beute: a.beute }); if (a.uses) return;
  const { weapon: kind, beute } = a; ablegen(a); s.events.push({ type: 'wbreak', who: i, kind, beute, neu: a.weapon, x: at.x, y: at.y, z: at.z });
}
function armStep(s) {
  if (s.arms !== 1) return; const A = s.arm;
  if (!A) {
    if (s.f.every(f => f.uses > 0 || voll2(f) || f.beute || f.big || still(f)) || --s.armT > 0) return; const p = fairSpot(s), kind = DROPS[Math.floor(random(s) * DROPS.length)];
    s.arm = { kind, uses: ARM.uses[kind], ...p, t: 0 }; s.events.push({ type: 'arm', kind, ...p }); return;
  }
  A.t++; const take = A.t > 24 ? s.f.findIndex(f => !still(f) && !f.big && !voll2(f) && f.y < .9 && f.hp > 0 && !HURT.has(f.state) && !bound(s, f) && !['getup', 'broken', 'attack', 'shoot', 'throwA', 'duel'].includes(f.state) && distance(f, A) < ARM.near) : -1;
  if (take >= 0) { const f = s.f[take]; aufnehmen(f, { weapon: A.kind, uses: Math.round(A.uses * (f.stil === 'schwert' ? STIL.uses : 1)) }); s.events.push({ type: 'armed', who: take, kind: A.kind, x: A.x, z: A.z }); }
  if (take >= 0 || A.t > ARM.stay) { s.arm = null; s.armT = ARM.wait[0] + Math.floor(random(s) * (ARM.wait[1] - ARM.wait[0])); }
}
function throwOut(s, i) {
  const a = s.f[i], j = a.tg, d = s.f[j], c = s.combo[i], dmg = Math.round(MOVES.throw.dmg * mult(a) * stilMult(a, 'schlag') * (kann(a, 'griff') ? 1.25 : 1) * zaeh(d)); if (d.state !== 'held' || d.by !== i) return;
  c.hits = 1; c.dmg = c.last = dmg; c.t = 0; d.hp = Math.max(0, d.hp - dmg); d.safeT = 0; s.st[i].grab++; s.st[i].hits++; s.st[i].dmg += dmg; s.st[j].took += dmg; anger(s, d); a.energy = Math.min(MAX_ENERGY, a.energy + 15);
  const ko = d.hp <= 0; if (ko) koScore(s, j); d.juggle = 3; d.fx = -a.fx; d.fz = -a.fz; d.y = .5; d.vy = .1; d.vx = a.fx * .085; d.vz = a.fz * .085; set(d, 'airhit'); s.stop = 6;
  disarm(s, j); laden(a, FORM.hit * 2); laden(d, FORM.hurt);
  s.events.push({ type: 'hit', who: i, to: j, x: d.x, y: 1.1, z: d.z, move: 'throw', power: 12, limb: 'handR', dmg, combo: 1, ko });
}
// Perfekter Block: der Angreifer taumelt kurz und ist offen
export const perfect = d => d.fresh && d.blockT > 0 && d.blockT <= PARRY.window + (kann(d, 'fels') ? 2 : 0) && d.y <= 0 && d.state === 'block';
function parried(s, i, j, at) {
  const a = s.f[i], d = s.f[j]; a.by = j; s.stop = 12; d.energy = Math.min(MAX_ENERGY, d.energy + PARRY.energy); d.guard = Math.min(MAX_GUARD, d.guard + 25); d.buf = null; s.st[j].parry++; laden(d, FORM.sharp); verdienen(s, j); set(d, 'idle');
  a.move = null; a.buf = null; a.flying = false; a.hitLevel = 'high'; a.stun = PARRY.stun; a.vx = -a.fx * .045; a.vz = -a.fz * .045; if (a.y > 0) { a.vy = .05; a.juggle = 1; set(a, 'airhit'); } else set(a, 'hit');
  s.combo[j].hits = 0; s.combo[j].dmg = 0; const konter = konterStart(s, j, i, 'parry'); if (konter) s.stop = 6; else a.offen = PARRY.offen; s.events.push({ type: 'parry', ...at, who: j, to: i, konter });
}

function attack(s, i) { if (!s.f[i].big) for (const j of foes(s, i)) strike(s, i, j); } // erst das eigene Ziel, dann wer sonst im Weg steht
function strike(s, i, j) {
  const a = s.f[i], d = s.f[j];
  if (a.state !== 'attack') return; const m = MOVES[a.move]; if (m.round ? a.mask >> j & 1 || a.y > 0 : a.connected) return;
  if (a.sf < m.start || a.sf >= m.start + m.active) return;
  const roll = rolling(d); if (!roll && spared(s, d)) return;
  const dx = d.x - a.x, dz = d.z - a.z, far = Math.sqrt(dx * dx + dz * dz), all = m.round && far > .05, gx = all ? dx / far : a.fx, gz = all ? dz / far : a.fz, ahead = dx * gx + dz * gz, aside = Math.abs(dx * gz - dz * gx); // gx, gz: Richtung des Stoßes
  const body = bodyOf(d), miss = ahead < -.2 || ahead > m.reach + .06 + (a.surge ? SURGE.reach : 0) + (a.stil === 'schwert' ? STIL.reach : 0) + body || aside > (m.wide || .42) + body * .8;
  if (d.state === 'flip' && (roll || miss)) { if (!d.evade && ahead > -.4 && ahead < m.reach + 1.3 && aside < 1.5 && Math.abs(a.y - d.y) < 1.2) { const perfect = roll && d.sf <= FLIP.sharp + (kann(d, 'auge') ? 3 : 0); d.evade = true; if (perfect) { s.st[j].dodge++; laden(d, FORM.sharp); verdienen(s, j); d.vx *= .3; d.vz *= .3; a.lag = COUNTER; } const konter = perfect && konterStart(s, j, i, 'evade'); s.events.push({ type: 'evade', who: j, to: i, perfect, konter, x: d.x, y: 1, z: d.z }); } return; }
  if (miss) return;
  const [lo, hi] = hurtBox(d);
  if (a.y + m.y[1] < lo || a.y + m.y[0] > hi) return;

  if (m.grab) {
    if (!canGrab(d)) return; a.connected = true; used(a); a.tg = j; d.by = i; a.move = null; d.move = null; d.buf = null; d.flying = false; s.combo[i].hits = 0; s.combo[i].dmg = 0; d.fx = -a.fx; d.fz = -a.fz; set(a, 'throwA'); set(d, 'held'); s.stop = 3;
    s.events.push({ type: 'grab', who: i, to: j, x: d.x, y: 1.2, z: d.z }); return;
  }
  if (!m.round || !a.connected) a.tg = j; a.connected = true; a.mask |= 1 << j;
  const facingIt = -dx * d.fx - dz * d.fz >= 0;
  const blocked = inBlock(d) && d.y <= 0 && facingIt;
  const hy = Math.max(.15, Math.min(hi - .12, a.y + (m.y[0] + m.y[1]) / 2));
  const at = { who: i, to: j, x: d.x - a.fx * .16, y: hy, z: d.z - a.fz * .16, move: a.move, power: m.stop, limb: m.limb, surge: a.surge > 0 };
  const push = v => { d.vx = gx * v; d.vz = gz * v; };
  const plus = m.weapon === a.weapon ? a.plus : 1; if (!m.cine && m.weapon === a.weapon) abnutzen(s, i, at);

  if (d.big) { used(a); at.x = d.x - gx * body * .8; at.z = d.z - gz * body * .8; return bossHurt(s, i, j, { ...m, dmg: (m.dmg + (a.surge ? SURGE.dmg : 0)) * plus }, at, mult(a) * stilMult(a, m.cost || m.cine ? 'element' : 'schlag', m.weapon), a.power > 0 || m.cine || m.cost ? a.el : null); }
  if (blocked && perfect(d)) return parried(s, i, j, at);
  // Zwei Spezialangriffe prallen aufeinander: Duell
  if (m.cine && d.state === 'attack' && MOVES[d.move].cine && d.y <= 0 && a.y <= 0) { startDuel(s, i, j); return; }
  if (blocked) {
    anger(s, d);
    d.guard = Math.max(0, d.guard - GUARD_COST(m) * (1 + TALENT.kraft * a.tal.kraft) * (1 - TALENT.ausdauer * d.tal.ausdauer) * (d.power > 0 ? POWER.guard : 1) * (a.power > 0 ? POWER.dmg : 1) * (d.el === 'water' ? ROLLE.water.guard : 1) - (a.surge ? SURGE.guard : 0)); d.guardT = 0;
    const broken = d.guard <= 0; if (d.el === 'water' && !broken && !m.cine && heavyOf(m)) { a.lag = Math.max(a.lag, ROLLE.water.lag); s.events.push({ type: 'lenk', who: j, to: i }); }
    s.stop = broken ? 14 : 4; d.stun = m.bstun; push(m.push * 1.2); a.vx -= a.fx * .03; a.vz -= a.fz * .03;
    set(d, broken ? 'broken' : 'bstun'); if (broken) d.buf = null;
    a.energy = Math.min(MAX_ENERGY, a.energy + 3);
    let durch = 0; if (m.cine && !d.shell) { // Spezialangriff: ein Teil kommt durch, und die Energie ist nicht ganz weg
      durch = Math.min(d.hp - 1, Math.round(LEVEL_DMG[a.level] * SPEZIAL.durch * Math.min(CINE_MAX, mult(a) * effectMult(a.el, d.el)) * zaeh(d))); d.hp -= durch; s.st[i].dmg += durch; s.st[j].took += durch; if (!m.art && !m.fin) a.energy = Math.min(MAX_ENERGY, a.energy + a.level * LEVEL_ENERGY * SPEZIAL.zurueck); }
    used(a); s.events.push({ type: broken ? 'break' : 'block', ...at, ...(durch ? { durch } : {}) }); if (broken) crack(d); else if (capped(s, d) && d.crack) burst(s, j);
    return;
  }

  if (d.state === 'broken') d.guard = MAX_GUARD;
  const keep = { move: d.move, sf: d.sf, connected: d.connected }; if (d.state !== 'attack') d.armor = 0;
  const c = chainHit(s, i, j), soft = still(d), schwebt = !m.launch && !m.knock && !m.cine && haelt(s, d);
  // Lange Kombos: jeder weitere Treffer macht etwas weniger Schaden.
  const strafe = d.offen > 0 && !m.cine; d.offen = 0; if (strafe) at.strafe = true; const boost = Math.min(Math.max(MULT_MAX, mult(a)), mult(a) + (strafe ? PARRY.extra : 0)), elem = a.power > 0 && !m.cine || !!m.cost, dmg = Math.round((m.dmg + (a.surge ? SURGE.dmg : 0)) * boost * plus * (elem ? effectMult(a.el, d.el) : 1) * stilMult(a, m.cost || m.cine ? 'element' : 'schlag', m.weapon) * zaeh(d) * (c.paar ? TEAM.paar : 1) * Math.max(.4, 1 - (kann(a, 'fluss') ? .07 : .1) * c.hits));
  c.hits++; c.dmg += dmg; c.last = dmg; c.t = 0; laden(a, FORM.hit); laden(d, FORM.hurt); if (elem) elementar(s, i, j); if (c.hits >= FINISH.combo && !soft) verdienen(s, i);
  d.hp = Math.max(soft ? 1 : 0, d.hp - dmg); d.safeT = 0; d.move = null; d.buf = null; d.flying = false;
  // Energie gibt es nur für Treffer, und je länger die Kombo, desto mehr.
  if (!m.cine && !m.cost) a.energy = Math.min(MAX_ENERGY, a.energy + (6 + 4 * Math.min(c.hits, 5)) * (a.power > 0 ? POWER.energy : 1) * a.mEnergy);
  d.energy = Math.min(MAX_ENERGY, d.energy + 3);
  d.fx = -gx; d.fz = -gz; d.hitLevel = m.y[1] < 1.4 ? 'low' : 'high';
  s.st[i].dmg += dmg; s.st[j].took += dmg; s.st[i].hits++; s.st[i].best = Math.max(s.st[i].best, c.hits);
  const was = s.stop; s.stop = m.stop;
  if (m.cine && !d.shell) { // Mitspieler im Gym trifft es als harter Schlag, jeder rechnet dort nur sich selbst
    // Koordinaten der Szene: "vor" = Richtung des Angriffs, "seitlich" = quer dazu
    if (m.art) a.power = 0; const q = { id: a.el, level: a.level, art: m.art || null, fin: m.fin || null, who: i, to: j, mate: -1, ally: -1, wait: 0, t: 0, ox: d.x, oz: d.z, fx: a.fx, fz: a.fz, sa: -ahead, ss: -(dx * -a.fz + dz * a.fx), ay: a.y, dy: d.y, flow: a.flow, scale: Math.min(CINE_MAX, boost * (a.flow ? 1.15 : 1) * effectMult(a.el, d.el) * stilMult(a, 'element')) * zaeh(d) * Math.max(.5, 1 - .1 * (c.hits - 1)) };
    if (crowd(s)) { q.stop = m.stop; s.stop = was; s.cines.push(q); } else { s.cine = q; s.shots = []; } a.flying = false; s.st[i].special++;
    a.move = null; a.vx = a.vy = a.vz = d.vx = d.vy = d.vz = 0; set(a, 'cineA'); set(d, 'cineD');
    s.events.push({ type: 'hit', ...at, dmg, combo: c.hits, ko: false }, { type: 'cine', who: i, to: j, id: a.el, level: a.level, art: m.art, fin: m.fin, flow: a.flow }); nudge(s, i, j);
    const k = m.fin ? -1 : partner(s, i), M = s.f[k]; if (M && M.state === 'attack' && MOVES[M.move].cine && !M.connected) { M.energy = Math.min(MAX_ENERGY, M.energy + M.level * LEVEL_ENERGY); q.ally = k; join(s, q); } else if (canJoin(s, k)) { q.ally = k; q.wait = TEAM.wait; M.buf = null; s.events.push({ type: 'offer', who: k }); }
    return;
  }
  if (soft) { d.stun = BAG_STUN; set(d, 'hit'); s.events.push({ type: 'hit', ...at, dmg, combo: c.hits, ko: false }); return; }
  const ko = d.hp <= 0, air = d.y > 0 || d.state === 'airhit';
  if (ko) koScore(s, j);
  // Schwere Waffe: leichte Treffer unterbrechen einen Hammerschlag nicht, machen aber Schaden.
  if (!ko && !air && d.armor > 0 && !m.launch && !m.knock && m.stop < 10) { d.armor--; d.state = 'attack'; d.move = keep.move; d.sf = keep.sf; d.connected = keep.connected; s.stop = 3; s.events.push({ type: 'hit', ...at, dmg, combo: c.hits, ko, armor: true }); return; }
  if (schwebt && !ko) schwebe(d, gx * m.push, gz * m.push); else if (m.launch || m.knock || air || ko || c.hits >= COMBO_MAX && (capped(s, d) || !s.free)) {
    if (!air) d.juggle = 0;
    d.juggle++;
    d.vy = m.launch ? Math.max(.09, m.launch - .02 * (d.juggle - 1)) : air && !m.knock ? Math.max(.045, .1 - .012 * d.juggle) : a.move === 'sweep' ? .06 : .088;
    push(air && !m.knock ? .022 : m.push * .6);
    d.y = Math.max(d.y, .001);
    set(d, 'airhit');
  } else {
    d.stun = stunFor(m.stun, s.free && !capped(s, d) ? 0 : Math.max(c.hits, d.taken)); push(m.push);
    set(d, 'hit');
  }
  s.events.push({ type: 'hit', ...at, dmg, combo: c.hits, ko }); if (d.state === 'hit' && locked(s, d)) burst(s, j);
}

// ---- Szene nach einem getroffenen Spezialangriff: beide folgen festen Wegen, Eingaben zählen nicht ----
const EASE = { l: u => u, o: u => 1 - (1 - u) * (1 - u), i: u => u * u, s: () => 1 };
export const clamp = (v, m) => Math.max(-m, Math.min(m, v));
function path(keys, t, start) {
  const at = k => k[1] === 'S' ? [start[0], k[2] || 0, start[2]] : [k[1], k[2], k[3]];
  let p = start, t0 = 0;
  for (const k of keys) {
    const q = at(k);
    if (t < k[0]) { const u = EASE[k[4] || 'l']((t - t0) / (k[0] - t0)); return p.map((v, i) => v + (q[i] - v) * u); }
    p = q; t0 = k[0];
  }
  return p;
}
// ---- Teamangriff: der Partner steigt in die Szene ein, beide Elemente mischen sich ----
const partner = (s, i) => { if (!s.q || i >= s.q.n) return mateOf(s, i); let best = -1, bd = TEAM.weit; for (let k = 0; k < s.q.n; k++) { const d = distance(s.f[i], s.f[k]); if (k !== i && d < bd && (canJoin(s, k) || s.f[k].state === 'attack' && MOVES[s.f[k].move].cine)) { bd = d; best = k; } } return best; }; // in Welt und Straßenkampf: der nächste Freund, der mitmachen kann
const canJoin = (s, k) => k >= 0 && s.f[k].hp > 0 && !bound(s, s.f[k]) && levelOf(s.f[k]) > 0 && !HURT.has(s.f[k].state) && !['getup', 'broken'].includes(s.f[k].state);
function join(s, c) {
  const M = s.f[c.ally], a = s.f[c.who], d = s.f[c.to], lv = levelOf(M), own = effectMult(c.id, d.el); M.energy -= lv * LEVEL_ENERGY;
  c.scale *= (own + effectMult(M.el, d.el)) / 2 / own * Math.min(TEAM.max, TEAM.bonus * (LEVEL_DMG[c.level] + LEVEL_DMG[lv])) / LEVEL_DMG[3];
  const dx = M.x - c.ox, dz = M.z - c.oz; Object.assign(c, { mate: c.ally, id2: M.el, level: 3, art: null, wait: 0, mx: M.x, my: M.y, mz: M.z, ms: (dx * -c.fz + dz * c.fx) - c.ss >= 0 ? 1 : -1 });
  M.move = null; M.buf = null; M.flying = false; M.vx = M.vy = M.vz = 0; M.fx = a.fx; M.fz = a.fz; set(M, 'cineA'); s.st[c.ally].special++; s.events.push({ type: 'team', who: c.who, mate: c.ally, to: c.to, id: c.id, id2: M.el });
}
function cineStep(s, c) {
  if (c.wait > 0) { const M = s.f[c.ally]; if (M.hp <= 0) c.wait = 0; else if (M.buf === 'special' && canJoin(s, c.ally)) { join(s, c); return; } } // der Partner kämpft so lange weiter
  if (c.stop > 0) { c.stop--; return; } if (c.wait > 0) { c.wait--; return; }
  const k = sceneFor(c.id, c.level, c.art, c.fin), C = c.fin ? KILL : c.art ? { ...FINALE, hitDmg: FINALE.sum / k.hits.length } : CINE[c.level], a = s.f[c.who], d = s.f[c.to], M = s.f[c.mate], t = ++c.t, m = s.combo[c.who];
  a.sf = d.sf = t; a.buf = d.buf = null; d.safeT = 0; m.t = 0;
  const place = (f, [u, y, v]) => { f.x = clamp(c.ox + c.fx * u - c.fz * v, fieldOf(s).x); f.z = clamp(c.oz + c.fz * u + c.fx * v, fieldOf(s).z); f.y = y; if (inStadt(s)) raus(f, undefined, s.q.offen); };
  place(d, path(k.d, t, [0, c.dy, 0])); place(a, path(k.a, t, [c.sa, c.ay, c.ss]));
  if (M) { // neben dem Angreifer her, am Anfang weich vom eigenen Platz dorthin
    const [u, y, v] = path(k.a, t, [c.sa, c.ay, c.ss]), g = Math.min(1, t / 22), e = g * (2 - g); place(M, [u, y, v + c.ms * TEAM.side]); M.x = c.mx + (M.x - c.mx) * e; M.y = c.my + (M.y - c.my) * e; M.z = c.mz + (M.z - c.mz) * e;
    const x = d.x - M.x, z = d.z - M.z, q = Math.sqrt(x * x + z * z); if (q > .45) { M.fx = x / q; M.fz = z / q; } M.sf = t; M.buf = null; M.safeT = 0;
  }
  const ax = d.x - a.x, az = d.z - a.z, gap = Math.sqrt(ax * ax + az * az);
  if (gap > .45 && !(c.fin === 'schwert' && t > 87)) { a.fx = ax / gap; a.fz = az / gap; } // der letzte Schnitt läuft am Gegner vorbei, danach steht man Rücken an Rücken
  const hurt = (dmg, power, slam) => {
    const n = c.fin && slam ? d.hp : Math.round(dmg * c.scale), alive = d.hp > 0;
    m.hits++; m.dmg += n; m.last = n; s.st[c.who].dmg += n; s.st[c.to].took += n; anger(s, d); s.st[c.who].hits++; s.st[c.who].best = Math.max(s.st[c.who].best, m.hits); d.hp = Math.max(slam && !d.bag ? 0 : 1, d.hp - n); (crowd(s) ? c : s).stop = slam ? 10 : 4;
    const ko = alive && d.hp <= 0; if (ko) koScore(s, c.to);
    s.events.push({ type: 'hit', who: c.who, to: c.to, x: d.x - c.fx * .16, y: d.y + (slam ? .2 : 1), z: d.z - c.fz * .16, move: 'special', power, dmg: n, combo: m.hits, ko, quiet: true, eff: slam ? effect(c.id, d.el) : 0 });
  };
  if (k.hits.includes(t)) hurt(C.hitDmg, 7);
  if (c.fin && t === C.slam) { hurt(0, 16, true); s.events.push({ type: 'fin', who: c.who, to: c.to, w: c.fin, el: c.id, x: d.x, y: d.y + 1.1, z: d.z, fx: c.fx, fz: c.fz }); }
  if (c.fin && t === C.land) { d.y = 0; s.events.push({ type: 'land', who: c.to, hard: true }, { type: 'kodown', who: c.to }); }
  if (!c.fin && t === C.slam) { d.y = 0; disarm(s, c.to); hurt(C.slamDmg, 16, true); elementar(s, c.who, c.to); laden(a, FORM.hit * 3); laden(d, FORM.hurt * 3); s.events.push({ type: 'slam', who: c.who, to: c.to, mate: c.mate, x: d.x, z: d.z, id: c.id, id2: c.id2, level: c.level, art: c.art }); if (d.hp <= 0) s.events.push({ type: 'kodown', who: c.to }); }
  if (t >= C.end) { if (crowd(s)) { s.cines = s.cines.filter(q => q !== c); a.buf = d.buf = null; for (const f of [a, M]) if (f) { f.buf = null; f.safe = Math.max(f.safe, LOCK.own); } } else { s.cine = null; for (const f of s.f) f.buf = null; } a.y = d.y = 0; set(a, 'idle'); if (M) { M.y = 0; set(M, 'idle'); } set(d, d.hp <= 0 ? 'ko' : 'down'); if (d.bag) { d.x = clamp(d.x, fieldOf(s).x - 1); d.z = clamp(d.z, fieldOf(s).z - 1); } }
}

// ---- Strahlenduell: wer schneller tippt, gewinnt. Der Sieger bekommt seine Szene. ----
function startDuel(s, i, j) { // who: erst Team 0, dann Team 1
  const q = { t: 0, n: [0, 0], first: i, who: side(s, i) ? [j, i] : [i, j] }; if (crowd(s)) { q.stop = 8; s.duels.push(q); } else { s.duel = q; s.shots = []; s.stop = 8; }
  q.who.forEach((n, k) => { const f = s.f[n]; f.tg = q.who[1 - k]; face(f, s.f[f.tg]); f.move = null; f.buf = null; f.vx = f.vy = f.vz = 0; f.mash = 0; f.flying = false; set(f, 'duel'); });
  s.events.push({ type: 'duel', who: i, to: j });
}
function duelStep(s, q) {
  if (q.stop > 0) { q.stop--; return; }
  const P = q.who.map(n => s.f[n]), [a, b] = P, end = () => { if (crowd(s)) s.duels = s.duels.filter(d => d !== q); else s.duel = null; };
  if (crowd(s) && s.phase !== 'fight') { end(); for (const f of P) set(f, 'idle'); return; } // Runde ist schon vorbei
  q.t++; a.sf = b.sf = q.t; a.buf = b.buf = null; a.safeT = b.safeT = 0;
  const d = distance(a, b), gap = 3.1 - d; if (gap > .02) { const v = Math.min(.05, gap / 2); a.x -= a.fx * v; a.z -= a.fz * v; b.x -= b.fx * v; b.z -= b.fz * v; for (const f of P) { f.x = clamp(f.x, fieldOf(s).x); f.z = clamp(f.z, fieldOf(s).z); } }
  if (q.t <= DUEL.start) { a.mash = b.mash = 0; return; }
  q.n[0] = a.mash; q.n[1] = b.mash; const lead = q.n[0] - q.n[1];
  if (Math.abs(lead) < DUEL.lead && q.t < DUEL.end) return;
  const n = lead > 0 ? 0 : lead < 0 ? 1 : random(s) < .5 ? 0 : 1, w = q.who[n], j = q.who[1 - n], f = s.f[w], o = s.f[j], c = s.combo[w]; o.by = w; end(); c.hits = 0; c.dmg = 0; f.level = Math.max(1, a.level, b.level); s.st[w].special++; set(o, 'cineD'); set(f, 'cineA');
  const C = { id: f.el, level: f.level, who: w, to: j, mate: -1, ally: -1, wait: 0, t: 0, ox: o.x, oz: o.z, fx: f.fx, fz: f.fz, sa: -distance(a, b), ss: 0, ay: 0, dy: 0, scale: Math.min(CINE_MAX, mult(f) * effectMult(f.el, o.el) * stilMult(f, 'element')) * zaeh(o) }; if (crowd(s)) s.cines.push(C); else s.cine = C;
  s.events.push({ type: 'duelend', who: w }, { type: 'cine', who: w, to: j, id: f.el, level: f.level });
}

// ---- Pistole: gezogen wird, sobald keine Szene und kein Duell den Schützen oder das Ziel bindet ----
function gunStart(s) {
  const i = s.gunQ, f = s.f[i], busy = k => sceneOf(s, k) || duelOf(s, k) || konterOf(s, k), can = k => s.f[k].hp > 0 && !busy(k) && (!s.q?.welt || distance(f, s.f[k]) < 12); if (f.hp <= 0) { s.gunQ = -1; return; } if (busy(i)) return;
  const to = [f.tg, ...foes(s, i)].find(can); if (to === undefined) return; const d = s.f[to]; s.gunQ = -1; f.tg = to; face(f, d); d.fx = -f.fx; d.fz = -f.fz;
  for (const o of s.f) if (o === f || o === d || ['held', 'throwA'].includes(o.state)) { o.move = null; o.buf = null; o.flying = false; o.armor = o.surge = 0; o.vx = o.vy = o.vz = 0; calm(o); set(o, 'idle'); }
  const m = p => clamp((f[p] + d[p]) / 2, fieldOf(s)[p] - 2); s.stop = 0; s.gag = { who: i, to, t: 0, can: !(s.duck >> to & 1), hold: true, at: 0, miss: false, quick: s.guns > 0, halb: 0, cx: m('x'), cz: m('z'), fx: f.fx, fz: f.fz, a: [f.x, f.y, f.z], d: [d.x, d.y, d.z] }; s.guns++; s.events.push({ type: 'gun', who: i, to });
}
function gunStep(s, key) {
  const q = s.gag, f = s.f[q.who], d = s.f[q.to]; if (q.t < GAG.draw && !q.quick && (q.halb ^= 1)) return; /* der Anfang läuft beim ersten Mal in Zeitlupe */ if (++q.t === GAG.skip && q.quick) q.t = GAG.say2; const t = q.t, soft = (a, b) => { const u = Math.max(0, Math.min(1, (t - a) / (b - a))); return u * u * (3 - 2 * u); }, k = soft(0, 18), gap = GAG.near + (GAG.far - GAG.near) * soft(...GAG.hop);
  const put = (o, from, m) => { o.x = clamp(from[0] + (q.cx + q.fx * m - from[0]) * k, fieldOf(s).x); o.y = from[1] * (1 - k); o.z = clamp(from[2] + (q.cz + q.fz * m - from[2]) * k, fieldOf(s).z); }; put(f, q.a, -gap); f.sf = 0;
  if (t < GAG.shot) { put(d, q.d, GAG.near + (gap - GAG.near) * .4); d.sf = 0; }
  if (t === GAG.draw) s.events.push({ type: 'gundraw', who: q.who }); if (t === GAG.cue) s.events.push({ type: 'guncue', who: q.who, to: q.to });
  if (q.can && t >= GAG.say2 && t < GAG.shot && key && !q.hold && !q.at) { q.at = t; q.miss = t >= GAG.open; } q.hold = !!key;
  if (q.miss) { if (t === GAG.shot) { s.duck |= 1 << q.to; s.events.push({ type: 'gunmiss', who: q.who, to: q.to, x: d.x, y: 1.5, z: d.z }); } }
  else if (t === GAG.shot) { d.hp = Math.min(d.hp, GAG.left); d.hitLevel = 'high'; d.y = .001; d.vy = .125; d.vx = q.fx * .06; d.vz = q.fz * .06; set(d, 'airhit'); s.events.push({ type: 'gunshot', who: q.who, to: q.to, x: d.x, y: 1.25, z: d.z }); }
  else if (t > GAG.shot) { d.sf++; if (d.y > 0) { d.x = clamp(d.x + d.vx, fieldOf(s).x); d.z = clamp(d.z + d.vz, fieldOf(s).z); d.y += d.vy; d.vy -= G; if (d.y <= 0) { d.y = d.vx = d.vy = d.vz = 0; set(d, 'down'); s.events.push({ type: 'land', who: q.to, hard: true }); } } }
  if (t >= GAG.end) { s.gag = null; for (const o of s.f) o.buf = null; if (d.y <= 0 && !q.miss) set(d, 'down'); }
}

// ---- Runden ----
function newRound(s) {
  s.round++; s.clock = s.time; s.phase = 'intro'; s.pt = 0; s.shots = []; s.arm = null; s.armT = ARM.first; s.item = null; s.itemT = ITEM.first; s.cine = s.duel = null; s.cines = []; s.duels = []; s.konter = []; s.gag = null; s.gunQ = -1; s.combo.forEach(c => { c.hits = c.dmg = c.last = c.t = 0; });
  s.f.forEach((f, i) => { const { id, el, w0: weapon, z0: zweit, slot, beute, w2, maxHp, mDmg, mSpeed, mEnergy, tal, energy, wins, raged, stil, kann, ban, voll } = f; Object.assign(f, newFighter({ id, el, weapon, zweit, beute: slot ? w2?.beute : beute }, i, s.f.length), { maxHp, hp: maxHp, mDmg, mSpeed, mEnergy, tal, energy, wins, raged, stil, kann, ban, voll }); });
}
function phaseStep(s) {
  s.pt++;
  if (s.phase === 'intro') {
    const show = s.show && s.round === 1, wait = show ? SHOW.end : 0; if (show) for (const [t, e] of [[1, { type: 'show' }], [SHOW.in[0], { type: 'entry', who: 0 }], [SHOW.in[1], { type: 'entry', who: 1 }]]) if (s.pt === t) s.events.push(e);
    if (s.pt === wait + 1) s.events.push({ type: 'round', n: s.round, last: s.f[0].wins === s.need - 1 && s.f[1].wins === s.need - 1 }); if (s.pt >= wait + MATCH.intro) { s.phase = 'fight'; s.pt = 0; s.events.push({ type: 'go' }); } }
  else if (s.phase === 'fight') {
    if (!s.time && !s.gym && !s.q && !s.r && s.clock <= 0) s.clock = MATCH.lang; // auch ohne Zeitlimit endet eine Runde nach fünf Minuten
    if (!s.clock || s.cine || s.duel || !crowd(s) && s.konter.length || --s.clock > 0) return;
    const q = s.f.reduce((v, f, i) => v + (teamOf(i) ? -1 : 1) * f.hp / f.maxHp, 0); s.phase = 'over'; s.pt = 0; s.winner = Math.abs(q) < .005 ? -1 : q > 0 ? 0 : 1; if (s.winner >= 0) score(s, s.winner); s.events.push({ type: 'time', who: s.winner });
  } else if (s.phase === 'over' && s.pt >= MATCH.over && !s.cine && !s.cines.length) { if (s.f.some(f => f.wins >= s.need)) { s.phase = 'done'; s.events.push({ type: 'match', winner: s.f[0].wins >= s.need ? 0 : 1 }); } else newRound(s); }
}

// ---- Gym: f[0] ist man selbst, f[1] nur eine Hülle für den, der gerade am nächsten steht (Mitspieler oder Sandsack) ----
// o = null: gerade niemand da. id = welcher Mitspieler, damit eine Kombo beim Zielwechsel neu beginnt
export function shell(s, o) {
  const f = s.f[1], me = s.f[0]; if (me.hp > 0) me.hp = me.maxHp; if (!o) { f.hp = 0; f.of = null; set(f, 'idle'); return; }
  const on = f.of === o.id && f.state === 'hit' && f.sf < f.stun; if (!on) set(f, o.block ? 'block' : 'idle'); Object.assign(f, { of: o.id, x: o.x, y: o.y || 0, z: o.z, fx: o.fx || 0, fz: o.fz || 0, blockT: 99, fresh: false, move: null, hp: 1000, maxHp: 1000, guard: MAX_GUARD });
}
export function shove(s, h) { // Treffer eines Mitspielers einstecken, ohne Schaden
  const f = s.f[0], m = MOVES[h.move]; if (!m || rolling(f) || sceneOf(s, 0) || f.safe > 0 || ['down', 'getup'].includes(f.state) || f.state === 'airhit' && (!m.launch || f.taken >= LOCK.hits)) return; const at = { who: 1, x: f.x - h.fx * .16, y: 1.2, z: f.z - h.fz * .16, move: h.move, power: m.stop, limb: m.limb }; f.taken++; f.loose = 0; anger(s, f);
  if (f.y <= 0 && (inBlock(f) || !m.launch && !m.knock) && locked(s, f)) { burst(s, 0); return { ...at, type: 'free', who: 0 }; }
  if (inBlock(f) && f.y <= 0) { f.stun = m.bstun; f.vx = h.fx * m.push; f.vz = h.fz * m.push; set(f, 'bstun'); return { type: 'block', ...at }; }
  f.move = null; f.buf = null; f.flying = false; f.fx = -h.fx; f.fz = -h.fz; f.hitLevel = m.y[1] < 1.4 ? 'low' : 'high'; if (m.launch || m.knock || f.y > 0) { f.vy = m.launch ? .13 : .088; f.y = Math.max(f.y, .001); f.vx = h.fx * m.push * .6; f.vz = h.fz * m.push * .6; set(f, 'airhit'); } else { f.stun = m.stun; f.vx = h.fx * m.push; f.vz = h.fz * m.push; set(f, 'hit'); }
  return { type: 'hit', ...at, dmg: 0, combo: 1, ko: false };
}

function separate(s) {
  const F = fieldOf(s), stadt = inStadt(s);
  const lying = f => f.shell && f.hp <= 0 || bound(s, f) || f.state === 'down' || f.state === 'ko' || f.state === 'held' && s.f.length > 2, pairs = []; s.f.forEach((a, i) => { for (let k = i + 1; k < s.f.length; k++) { const b = s.f[k]; if (still(a) && still(b)) continue; if (Math.abs(a.y - b.y) < (b.big ? 1.7 * b.big : 1.1) && !lying(a) && !lying(b)) pairs.push([a, b]); } });
  const apart = (a, b, wa, wb) => { const MIN = MIN_DIST + bodyOf(b); // der Riese steht immer hinten in der Liste
    let dx = b.x - a.x, dz = b.z - a.z, d = Math.sqrt(dx * dx + dz * dz); if (d >= MIN) return;
    if (d < .001) { dx = a.fx; dz = a.fz; d = 1; if (dx * dx + dz * dz < .5) dx = 1; }
    const gap = MIN - Math.min(d, Math.sqrt(sq(b.x - a.x) + sq(b.z - a.z))), ux = dx / d, uz = dz / d;
    a.x -= ux * gap * wa; a.z -= uz * gap * wa; b.x += ux * gap * wb; b.z += uz * gap * wb;
  };
  const wall = i => {
    const f = s.f[i]; let hit = false;
    for (const [p, v] of [['x', 'vx'], ['z', 'vz']]) if (Math.abs(f[p]) > F[p]) { f[p] = clamp(f[p], F[p]); if (Math.abs(f[v]) > .03) hit = true; if (f.state === 'airhit') f[v] *= -.35; hit && (hit = p); }
    if (stadt) { const p = raus(f, undefined, s.q.offen), v = p && 'v' + p; if (p) { if (Math.abs(f[v]) > .03) hit = p; if (f.state === 'airhit') f[v] *= -.35; } } // Häuser und Autos
    if (hit && f.state === 'airhit') s.events.push({ type: 'fence', who: i, x: f.x, y: f.y + .8, z: f.z });
    return hit;
  };
  for (const [a, b] of pairs) if (b.bag || b.big) apart(a, b, 1, 0); else apart(a, b, .5, .5); // Säcke stehen immer hinten in der Liste
  s.f.forEach((f, i) => bound(s, f) || f.out || wall(i));
  // Wer am Zaun steht, wird nicht hineingeschoben: der andere weicht zurück.
  const edge = f => Math.abs(f.x) >= F.x || Math.abs(f.z) >= F.z; for (const [a, b] of pairs) if (edge(b)) apart(a, b, 1, 0); else if (edge(a)) apart(a, b, 0, 1);
  for (const f of s.f) if (!f.out) { f.x = clamp(f.x, F.x); f.z = clamp(f.z, F.z); if (stadt) raus(f, undefined, s.q.offen); }
}

export function step(s, ...ins) {
  s.events = [];
  if (s.show && s.phase === 'intro' && s.round === 1 && s.pt < SHOW.end) { ins.forEach((v, i) => { if (v & ~s.sk[i] & (MASH) && s.pt > 25) s.skip[i] = true; s.sk[i] = v; }); if (s.both ? s.skip[0] && s.skip[1] : s.skip[0] || s.skip[1]) s.pt = SHOW.end; }
  const live = s.phase === 'fight' && !(s.q && ['fade', 'won', 'lost'].includes(s.q.phase)), inputs = s.f.map((f, i) => live ? (ins[i] | 0) & ~f.ban : 0), taps = s.f.map((f, i) => readInput(f, inputs[i]));
  if (s.match && !s.q) s.f.forEach((_, i) => { const on = inputs[i] & IN.GUN ? 1 : 0; if (on && !(s.gunP >> i & 1) && !s.gag) s.gunQ = i; s.gunP = s.gunP & ~(1 << i) | on << i; });
  if (s.gag) { gunStep(s, inputs[s.gag.to] & IN.DODGE); return s; } // alles andere steht, auch die Uhr
  if (s.stop > 0) { s.stop = Math.max(0, s.stop - (crowd(s) && !s.free ? 2 : 1)); return s; } // zu viert kürzer, sonst stockt der Kampf der anderen
  if (s.gunQ >= 0 && live) { gunStart(s); if (s.gag) return s; }
  s.frame++;
  if (s.match) phaseStep(s);
  if (s.duel) { duelStep(s, s.duel); return s; }
  if (s.cine) { cineStep(s, s.cine); return s; }
  if (s.free) { for (const f of s.f) if (still(f)) { f.energy = 0; if (f.bag) f.hp = f.maxHp; } }
  if (s.fill || s.aura) for (let i = 0; i < (s.q?.train?.n || 1); i++) { const f = s.f[i]; if (s.fill) { f.energy = s.fill * LEVEL_ENERGY; f.fly = FLY.max; } if (s.aura && f.hp > 0) f.power = Math.max(f.power, POWER.time / 2); } // Kreativmodus: gilt für mich, im Raum für alle Freunde
  const pause = s.f.map(f => s.r && f.hold > 0 && !!f.hold--); // Rumble: Treffer-Stopp nur für die Beteiligten
  for (const q of [...s.duels]) duelStep(s, q); for (const c of [...s.cines]) cineStep(s, c); for (const q of [...s.konter]) konterStep(s, q); // zu viert: der Rest kämpft weiter
  for (let i = 0; i < s.f.length; i++) { if (pause[i] || bound(s, s.f[i])) continue; s.f[i].sf++; if (s.f[i].power > 0) { s.f[i].power--; if (s.f[i].state === 'attack' && s.frame % 4 === 0) s.f[i].sf++; } if (s.f[i].el === 'bolt' && s.f[i].state === 'attack' && s.frame % ROLLE.bolt.step === 1 && s.frame % 4) s.f[i].sf++; control(s, i, inputs[i], taps[i]); }
  for (let i = 0; i < s.f.length; i++) if (!pause[i] && !bound(s, s.f[i])) move(s, i);
  separate(s);
  if (live) { itemStep(s); armStep(s); } shotStep(s); if (s.q) (s.q.welt ? weltStep : s.q.boss ? bossStep : missionStep)(s);
  // Treffen zwei im selben Augenblick, gewinnt mal der eine, mal der andere. Fest nach Plätzen gerechnet wäre Platz 1 im Vorteil.
  for (let n = 0; n < s.f.length && !s.cine && !s.duel; n++) { const i = s.r ? (n + s.frame) % s.f.length : s.frame & 1 ? s.f.length - 1 - n : n; if (!pause[i]) attack(s, i); }
  for (let i = 0; i < s.f.length; i++) {
    const f = s.f[i]; if (pause[i] || bound(s, f)) continue;
    if (f.bufT > 0 && --f.bufT === 0) f.buf = null;
    if (f.y <= 0) f.fly = Math.min(FLY.max, f.fly + 2.5);
    f.stam = Math.min(STAM.max, f.stam + STAM.refill * f.mStam); if (f.tired && f.stam > STAM.max * .4) f.tired = false;
    if (f.tapT > 0) f.tapT--; if (f.kont > 0) f.kont--; if (f.offen > 0) f.offen--;
    if (f.rage > 0) f.rage--; typStep(s, i, live); if (f.fin) { const n = live && reif(s, i) ? 2 : 1; if (n > f.fin) s.events.push({ type: 'reif', who: i }); f.fin = n; }
    if (f.safe > 0) f.safe--;
    if (['hit', 'airhit', 'held'].includes(f.state)) { f.lock++; f.loose = 0; } else if (['bstun', 'broken', 'down', 'getup'].includes(f.state)) f.loose = 0; else if (++f.loose > LOCK.loose) calm(f);
    if (!f.raged && f.hp > 0 && f.hp <= f.maxHp * RAGE.at && live && !s.refill) { f.raged = true; f.rage = RAGE.time; f.energy = Math.min(MAX_ENERGY, f.energy + RAGE.energy); const heal = TALENT.leben * f.tal.leben; f.hp = Math.min(f.maxHp, f.hp + heal); s.events.push({ type: 'rage', who: i, heal }); }
    if (f.state === 'block') { f.guardT = Math.min(f.guardT, GUARD_WAIT / 2); if (f.blockT > TIRE.hold && f.guard > TIRE.low) f.guard = Math.max(TIRE.low, f.guard - TIRE.drain); }
    else if (f.state !== 'broken' && ++f.guardT > GUARD_WAIT) f.guard = Math.min(MAX_GUARD, f.guard + GUARD_REFILL);
    if (s.soft && f.hp < f.maxHp && f.hp > 0 && !still(f) && !f.big) f.hp = f.maxHp; // Sparring: tut nicht weh
    if (HURT.has(foeOf(s, i).state)) s.combo[i].t = 0; else s.combo[i].t++;
    if (s.refill) {
      if (HURT.has(f.state) || f.hp <= 0) f.safeT = 0;
      else if (++f.safeT > REFILL_DELAY) f.hp = Math.min(f.maxHp, f.hp + 12);
    }
  }
  if (s.r) rumbleStep(s);
  return s;
}
