// Shop: Taler gibt es für jeden Kampf, Arcade, Tagesaufgaben und in Level-Geschenken. icon/bg = Bild auf der Karte, sonst ein Porträt. Alles nur Aussehen, nichts davon macht stärker.
// set = Kopfbedeckung, die zum Outfit gehört und beim Kauf dabei ist
export const EXTRAS = {
  'hat:brille':   { name: 'Sonnenbrille', price: 60 },
  'hat:maske':    { name: 'Kampfmaske', price: 90 },
  'hat:krone':    { name: 'Krone', gate: 'arcade', info: 'Arcade durchspielen' },
  'outfit:pirat': { name: 'Strohhut-Pirat', price: 250, set: 'federhut' },
  'outfit:funken': { name: 'Funken-Ninja', price: 250, set: 'funkenband' },
  'outfit:nachtfalke': { name: 'Nachtfalkin', price: 300, set: 'niqab' },
  'outfit:damaskus': { name: 'Löwe von Damaskus', price: 450, set: 'turbanhelm' },
  'outfit:sultan': { name: 'Sultansgarde', price: 450, set: 'federhelm' },
  'hat:federhut': { name: 'Federhut', gate: 'set', info: 'Outfit „Strohhut-Pirat“' },
  'hat:funkenband': { name: 'Stahlstirnband', gate: 'set', info: 'Outfit „Funken-Ninja“' },
  'hat:niqab':    { name: 'Niqab', gate: 'set', info: 'Outfit „Nachtfalkin“' },
  'hat:turbanhelm': { name: 'Turbanhelm', gate: 'set', info: 'Outfit „Löwe von Damaskus“' },
  'hat:federhelm': { name: 'Federhelm', gate: 'set', info: 'Outfit „Sultansgarde“' },
  'muster:tarn':  { name: 'Tarnmuster', price: 80, bg: 'radial-gradient(circle at 30% 30%, #5d6b3a 28%, transparent 30%), radial-gradient(circle at 70% 65%, #2c331f 30%, transparent 32%), #8a8f5c' },
  'muster:flammen': { name: 'Flammen', price: 140, bg: 'linear-gradient(#2b2b34 35%, #e07a1f 60%, #ffd21f)' },
  'muster:sterne': { name: 'Sternennacht', price: 160, bg: 'radial-gradient(circle at 25% 30%, #fff 3%, transparent 5%), radial-gradient(circle at 70% 25%, #fff 4%, transparent 6%), radial-gradient(circle at 55% 70%, #fff 3%, transparent 5%), #1b2350' },
  'muster:lava':  { name: 'Lava', price: 220, bg: 'repeating-linear-gradient(120deg, #1c1614 0 12px, #ff6a1f 13px 16px)' },
  'stoff:seide':  { name: 'Seide', price: 70, bg: 'linear-gradient(115deg, #7a1d4a, #ffb0d8 45%, #7a1d4a 70%)' },
  'stoff:chrom':  { name: 'Chrom', price: 150, bg: 'linear-gradient(#f4f8ff, #6b7484 48%, #20242e 52%, #b9c4d6)' },
  'stoff:neon':   { name: 'Neonfaden', price: 200, bg: 'repeating-linear-gradient(90deg, #14121c 0 14px, #ff3df0 15px 18px)' },
  'aura:eis':     { name: 'Eisaura', price: 80, bg: 'linear-gradient(#e8fbff, #4fc3ff)' },
  'aura:gift':    { name: 'Giftaura', price: 80, bg: 'linear-gradient(#e4ff9a, #3fae2a)' },
  'aura:gold':    { name: 'Goldaura', price: 120, bg: 'linear-gradient(#fff3b0, #ffb81f)' },
  'aura:sterne':  { name: 'Sternenaura', price: 150, bg: 'linear-gradient(#ffffff, #5a6cff)' },
  'aura:regenbogen': { name: 'Regenbogenaura', price: 250, bg: 'linear-gradient(90deg, #ff4a4a, #ffd21f, #3fcf6a, #3d9bff, #b04aff)' },
  'pose:muskeln': { name: 'Muskeln', price: 50, icon: '💪' },
  'pose:verbeugen': { name: 'Verbeugung', price: 50, icon: '🙇' },
  'pose:boxen':   { name: 'Schattenboxen', price: 110, icon: '🥊' },
  'pose:tanz':    { name: 'Siegertanz', price: 140, icon: '🕺' },
  'pose:kicks':   { name: 'Kick-Show', price: 180, icon: '🦵' },
  'spark:gold':   { name: 'Goldfunken', price: 70, bg: 'radial-gradient(#fff, #ffd21f 35%, #7a4a00)' },
  'spark:neon':   { name: 'Neonfunken', price: 110, bg: 'radial-gradient(#fff, #ff3df0 35%, #1d2bff)' },
  'spark:sterne': { name: 'Sternenregen', price: 140, icon: '⭐' },
  'spark:konfetti': { name: 'Konfetti', price: 160, icon: '🎉' },
  'spark:blitz':  { name: 'Blitzschlag', price: 200, icon: '⚡' },
};
// Nicht mehr im Shop: wer es gekauft hat, bekommt beim nächsten Laden seine Taler zurück (cleanWallet)
export const REFUND = { 'outfit:schatten': 200, 'outfit:champion': 400 };
// Tagesaufgaben: count sagt, wie viel ein Kampf dazu beiträgt. m = Ergebnis (siehe main.js)
export const TASKS = [
  { id: 'win', text: 'Gewinne 2 Kämpfe', goal: 2, count: m => +m.won },
  { id: 'parry', text: 'Schaffe 3 perfekte Blocks', goal: 3, count: m => m.st.parry },
  { id: 'grab', text: 'Lande 3 Griffe', goal: 3, count: m => m.st.grab },
  { id: 'special', text: 'Triff mit 4 Spezialangriffen', goal: 4, count: m => m.st.special },
  { id: 'ki', text: 'Triff mit 10 Ki-Bomben', goal: 10, count: m => m.st.ki },
  { id: 'dmg', text: 'Verursache 4000 Schaden', goal: 4000, count: m => m.st.dmg },
  { id: 'combo', text: 'Schaffe eine Kombo mit 6 Treffern', goal: 1, count: m => +(m.st.best >= 6) },
  { id: 'arcade', text: 'Schaffe 3 Arcade-Kämpfe', goal: 3, count: m => +(m.won && m.mode === 'arcade') },
  { id: 'strong', text: 'Besiege „Stark“ oder „Sehr stark“', goal: 1, count: m => +(m.won && ['strong', 'boss'].includes(m.level)) },
];
// Geschenk bei jedem Level: Taler oder ein Teil bis zu diesem Preis, das man noch nicht hat
export const GIFT = { min: 40, max: 90, item: .35, upTo: 160 };
export const TASK_REWARD = 40, ALL_REWARD = 60;
export function tasksFor(day) { // drei Aufgaben, für alle am selben Tag gleich
  let h = 0; for (const c of day) h = (h * 31 + c.charCodeAt(0)) % 100003; const pool = [...TASKS], out = []; for (let i = 0; i < 3; i++) { h = (h * 48271 + 11) % 2147483647; out.push(pool.splice(h % pool.length, 1)[0]); } return out;
}
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Arcade: acht Gegner, jeder schwerer als der letzte
export const ARCADE = [
  { id: 'nala', el: 'water', level: 'weak', arena: 'platz' }, { id: 'riko', el: 'fire', level: 'weak', arena: 'spree' }, { id: 'amal', el: 'water', level: 'medium', arena: 'dach' }, { id: 'bobo', el: 'earth', level: 'medium', arena: 'ubahn' },
  { id: 'nala', el: 'bolt', level: 'strong', arena: 'spree' }, { id: 'riko', el: 'dark', level: 'strong', arena: 'platz' }, { id: 'amal', el: 'earth', level: 'boss', arena: 'dach' }, { id: 'endboss', el: 'dark', level: 'boss', arena: 'ubahn', bulk: 1.35 },
];
