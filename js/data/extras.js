// Freischalten: Taler gibt es für Siege, Arcade und Tagesaufgaben. Alles nur Aussehen, nichts davon macht stärker.
export const EXTRAS = {
  'hat:brille':   { name: 'Sonnenbrille', price: 60 },
  'hat:maske':    { name: 'Kampfmaske', price: 90 },
  'hat:krone':    { name: 'Krone', gate: 'arcade', info: 'Arcade durchspielen' },
  'outfit:schatten': { name: 'Schattenanzug', price: 200 },
  'outfit:champion': { name: 'Champion', price: 400 },
  'aura:gold':    { name: 'Goldaura', price: 120 },
  'aura:sterne':  { name: 'Sternenaura', price: 150 },
  'aura:regenbogen': { name: 'Regenbogenaura', price: 250 },
  'pose:muskeln': { name: 'Muskeln', price: 50 },
  'pose:verbeugen': { name: 'Verbeugung', price: 50 },
  'pose:tanz':    { name: 'Siegertanz', price: 140 },
};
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
export const TASK_REWARD = 40, ALL_REWARD = 60;
export function tasksFor(day) { // drei Aufgaben, für alle am selben Tag gleich
  let h = 0; for (const c of day) h = (h * 31 + c.charCodeAt(0)) % 100003; const pool = [...TASKS], out = []; for (let i = 0; i < 3; i++) { h = (h * 48271 + 11) % 2147483647; out.push(pool.splice(h % pool.length, 1)[0]); } return out;
}
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Arcade: acht Gegner, jeder schwerer als der letzte
export const ARCADE = [
  { id: 'nala', el: 'air', level: 'weak', arena: 'platz' }, { id: 'riko', el: 'fire', level: 'weak', arena: 'spree' }, { id: 'amal', el: 'water', level: 'medium', arena: 'dach' }, { id: 'bobo', el: 'earth', level: 'medium', arena: 'ubahn' },
  { id: 'nala', el: 'bolt', level: 'strong', arena: 'spree' }, { id: 'riko', el: 'dark', level: 'strong', arena: 'platz' }, { id: 'amal', el: 'ghost', level: 'boss', arena: 'dach' }, { id: 'endboss', el: 'dark', level: 'boss', arena: 'ubahn', bulk: 1.35 },
];
