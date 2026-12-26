// Značky, stroje, diely, výstroj, ľudia. Všetky ceny v eurách.
import { clamp } from './util.js';
export const BRANDS = {
  KTM:       { name: 'KTM', c1: '#ff6a00', c2: '#141414', c3: '#f4f4f4', frame: '#ff6a00', rim: '#16161a' },
  GasGas:    { name: 'GASGAS', c1: '#d8121c', c2: '#f5f5f5', c3: '#1a1a1a', frame: '#d8121c', rim: '#c9ccd1' },
  Husqvarna: { name: 'HUSQVARNA', c1: '#f4f5f6', c2: '#16315f', c3: '#f2e500', frame: '#1b2b4a', rim: '#16161a' },
  Honda:     { name: 'HONDA', c1: '#e10a17', c2: '#141414', c3: '#ffffff', frame: '#b9bdc4', rim: '#16161a' },
  Yamaha:    { name: 'YAMAHA', c1: '#0f3fae', c2: '#0b1020', c3: '#dfe9ff', frame: '#22252b', rim: '#1746b8' },
  Suzuki:    { name: 'SUZUKI', c1: '#f5dd00', c2: '#1a1a1a', c3: '#1d56b8', frame: '#b9bdc4', rim: '#c9a227' },
  Kawasaki:  { name: 'KAWASAKI', c1: '#3dae2b', c2: '#101410', c3: '#f1f1f1', frame: '#22252b', rim: '#16161a' },
  Ducati:    { name: 'DUCATI', c1: '#c4101e', c2: '#f3f3f3', c3: '#101010', frame: '#a9aeb6', rim: '#16161a' },
  Beta:      { name: 'BETA', c1: '#c81420', c2: '#ffffff', c3: '#1c2c5c', frame: '#c81420', rim: '#c9ccd1' },
  Triumph:   { name: 'TRIUMPH', c1: '#111214', c2: '#e8ff2a', c3: '#f3f3f3', frame: '#a9aeb6', rim: '#16161a' },
};
const M = [];
const add = (brand, name, type, cls, power, mass, susp, grip, price) => M.push({ id: brand + '-' + name.replace(/\W/g, ''), brand, name, type, cls, power, mass, susp, grip, price, two: /2T|EXC|TE|EC|RR/.test(name) && cls <= 300 && type === 'en' });
add('Yamaha', 'YZ125', 'mx', 125, 27, 95, .92, 1, 4300); add('KTM', '125 SX', 'mx', 125, 28, 92, .94, 1, 4900);
add('Suzuki', 'RM-Z250', 'mx', 250, 30, 106, .92, .99, 5600); add('Honda', 'CRF250R', 'mx', 250, 32, 104, .97, 1.01, 7400); add('KTM', '250 SX-F', 'mx', 250, 34, 101, .99, 1.01, 8600);
add('GasGas', 'MC 250F', 'mx', 250, 33, 101, .96, 1.01, 7900); add('Triumph', 'TF 250-X', 'mx', 250, 34, 104, 1, 1.01, 8800); add('Kawasaki', 'KX250', 'mx', 250, 33, 105, .96, 1, 7600);
add('Suzuki', 'RM-Z450', 'mx', 450, 39, 112, .93, 1, 6900); add('Honda', 'CRF450R', 'mx', 450, 42, 111, 1, 1.02, 9400); add('Yamaha', 'YZ450F', 'mx', 450, 43, 109, 1.02, 1.01, 9600);
add('KTM', '450 SX-F', 'mx', 450, 44, 105, 1.02, 1.02, 10600); add('Husqvarna', 'FC 450', 'mx', 450, 44, 106, 1.03, 1.02, 10900); add('GasGas', 'MC 450F', 'mx', 450, 43, 105, .98, 1.02, 9700);
add('Kawasaki', 'KX450', 'mx', 450, 43, 110, 1, 1.02, 9500); add('Ducati', 'Desmo450 MX', 'mx', 450, 46, 105, 1.04, 1.03, 12400);
add('Yamaha', 'WR250F', 'en', 250, 28, 115, .95, 1.02, 6900); add('Beta', 'RR 300 2T', 'en', 300, 35, 104, 1, 1.05, 9300); add('KTM', '300 EXC', 'en', 300, 36, 104, 1.02, 1.05, 10400);
add('Husqvarna', 'TE 300', 'en', 300, 36, 105, 1.03, 1.05, 10800); add('GasGas', 'EC 300', 'en', 300, 35, 104, .99, 1.05, 9600); add('Honda', 'CRF450RX', 'en', 450, 40, 114, 1, 1.03, 10200); add('Yamaha', 'WR450F', 'en', 450, 40, 117, 1, 1.03, 10000); add('Suzuki', 'RMX450Z', 'en', 450, 37, 120, .94, 1.02, 7200);
export const MODELS = M;
export const CARS = [
  { id: 'car-buggy', car: true, body: 'buggy', brand: 'Baja', name: 'Baja Buggy 1000', type: 'car', cls: 'SSV', power: 130, mass: 780, susp: 1.15, grip: 1.05, price: 24000, c1: '#f2b400', c2: '#17181a', wheelR: .40, track: .82, base: 1.3 },
  { id: 'car-pickup', car: true, body: 'pickup', brand: 'Trophy', name: 'Trophy Pickup 4×4', type: 'car', cls: 'T1', power: 260, mass: 1550, susp: 1.1, grip: 1.04, price: 46000, c1: '#d3222a', c2: '#f3f3f3', wheelR: .46, track: .9, base: 1.55 },
  { id: 'car-rally', car: true, body: 'rally', brand: 'Rally', name: 'Rally R4 Turbo', type: 'car', cls: 'R4', power: 230, mass: 1180, susp: 1, grip: 1.1, price: 39000, c1: '#1457c8', c2: '#ffffff', wheelR: .34, track: .78, base: 1.28 },
];
export const model = id => M.find(m => m.id === id) || CARS.find(m => m.id === id);

export const UPG = {
  engine:  { name: 'Motor', price: 700, tiers: ['Sériový', 'Piest a hlava', 'Vačka a ventily', 'Závodný blok', 'Továrenský motor'], fx: 'Výkon' },
  exhaust: { name: 'Výfuk', price: 420, tiers: ['Sériový', 'Slip-on', 'Celý oceľový', 'Titánový', 'Titán a karbón'], fx: 'Výkon a zvuk' },
  ecu:     { name: 'Mapa motora', price: 300, tiers: ['Sériová', 'Vstrek +', 'Trakčná mapa', 'Závodná ECU', 'Telemetria'], fx: 'Výkon a trakcia' },
  susp:    { name: 'Tlmiče', price: 800, tiers: ['Sériové', 'Nové pružiny', 'Prestavaná vidlica', 'Závodná súprava', 'Továrenské 52 mm'], fx: 'Dopady a stabilita' },
  brakes:  { name: 'Brzdy', price: 340, tiers: ['Sériové', 'Lepšie platničky', 'Kotúč 270 mm', 'Závodný strmeň', 'Továrenská súprava'], fx: 'Brzdenie' },
  wheels:  { name: 'Kolesá', price: 460, tiers: ['Sériové', 'Pevnejšie špice', 'Ľahké ráfiky', 'Frézované náboje', 'Karbón-magnézium'], fx: 'Hmotnosť a odolnosť' },
  tyres:   { name: 'Pneumatiky', price: 220, tiers: ['Sériové', 'Stredná zmes', 'Mäkká zmes', 'Závodná zmes', 'Mousse factory'], fx: 'Priľnavosť' },
  gearbox: { name: 'Spojka a prevody', price: 380, tiers: ['Sériové', 'Zosilnená spojka', 'Hydraulická spojka', 'Závodné prevody', 'Quickshifter'], fx: 'Zrýchlenie' },
};
export const UPG_MAX = 4;
export const upgPrice = (k, lvl, car) => Math.round(UPG[k].price * [0, 1, 1.9, 3.4, 6][lvl] * (car ? 2.4 : 1) / 10) * 10;

export function stats(b) {
  const m = model(b.model), u = b.upg || {}, L = k => u[k] || 0;
  const power = m.power * (1 + .035 * L('engine') + .018 * L('exhaust') + .014 * L('ecu')) + 0, mass = (m.car ? m.mass : m.mass + 82) * (1 - .009 * L('wheels') - .006 * L('exhaust'));
  const susp = m.susp * (1 + .06 * L('susp')), grip = m.grip * (1 + .02 * L('tyres') + .008 * L('ecu')), q = 1 + .02 * L('gearbox');
  const top = m.car ? (m.body === 'buggy' ? 34 : 44) : m.cls <= 125 ? 28 : m.cls <= 250 ? 31 : m.cls === 300 ? 30 : 35;
  const s = { power: power * q, mass, susp, grip, brake: 1 + .06 * L('brakes'), top, gears: [.27, .42, .58, .78, 1].map(g => g * top), k: 13500, damp: 1150, toughness: 1 + .15 * L('wheels') };
  if (m.car) Object.assign(s, { car: 1, wheelR: m.wheelR, track: m.track, base: m.base, brake: s.brake * 1.05, hull: m.body === 'buggy' ? [[.6, .95, .1], [-.6, .95, .1], [.6, .9, -.8], [-.6, .9, -.8], [.5, -.05, 1.6], [-.5, -.05, 1.6]] : [[.65, .85, 0], [-.65, .85, 0], [.65, .8, -.9], [-.65, .8, -.9], [.7, 0, 2], [-.7, 0, 2], [.7, .1, -2], [-.7, .1, -2]] });
  return s;
}
// 0..100 pre grafy v garáži
export const rate = b => { const s = stats(b), car = s.car, pw = s.power / s.mass * 1000; return { 'Výkon': clamp(car ? pw / 2.6 : (pw - 120) / 1.6, 5, 100), 'Odpruženie': clamp((s.susp - .8) / .5 * 100, 5, 100), 'Priľnavosť': clamp((s.grip - .92) / .27 * 100, 5, 100), 'Brzdy': clamp((s.brake - .85) / .45 * 100, 5, 100), 'Ľahkosť': clamp(car ? (1700 - s.mass) / 10 : (208 - s.mass) / .42, 5, 100) }; };

export const SERVICE = { engine: ['Motor', 520, 'Piest, olej, filter'], susp: ['Tlmiče', 380, 'Olej, gufera, nastavenie'], tyres: ['Pneumatiky', 170, 'Nový pár'], brakes: ['Brzdy', 130, 'Platničky, odvzdušnenie'], chain: ['Reťaz a spojka', 190, 'Reťazová sada, lamely'], plastics: ['Plasty', 210, 'Nové plasty a polepy'], wheels: ['Kolesá', 240, 'Centrovanie, špice, ložiská'] };

export const MECHS = [
  { id: 'jozo', name: 'Jožo Kľúčik', level: 1, hire: 0, wage: 60, speed: 1, cost: 1, save: 0, txt: 'Kamarát z dediny. Poctivý, ale má jeden gola set.' },
  { id: 'milka', name: 'Milka Hrubá', level: 2, hire: 1800, wage: 150, speed: 1.5, cost: .88, save: .12, txt: 'Dielňa v krvi. Lacnejšie diely a stroj sa menej opotrebuje.' },
  { id: 'sandro', name: 'Sandro Vitale', level: 3, hire: 5200, wage: 320, speed: 2.2, cost: .76, save: .24, txt: 'Desať sezón v paddocku MS. Tlmiče nastaví po sluchu.' },
  { id: 'ingrid', name: 'Ingrid Falk', level: 4, hire: 13500, wage: 620, speed: 3.2, cost: .64, save: .36, txt: 'Bývalá továrenská inžinierka. S ňou sa stroj nekazí.' },
];
export const GEAR = {
  helmet: { name: 'Prilba', items: [['Základ', 0, 0], ['Trail MIPS', 260, .04], ['Karbón Pro', 620, .08], ['Továrenská replika', 1100, .1]] },
  goggles: { name: 'Okuliare', items: [['Číre', 0, 0], ['Zrkadlové', 90, .01], ['Roll-off', 180, .02]] },
  jersey: { name: 'Dres', items: [['Základ', 0, 0], ['Vetraný', 80, .01], ['Závodný', 170, .02]] },
  pants: { name: 'Nohavice', items: [['Základ', 0, 0], ['Zosilnené', 140, .02], ['Závodné', 290, .03]] },
  boots: { name: 'Čižmy', items: [['Základ', 0, 0], ['Tech 5', 280, .03], ['Tech 10', 560, .06]] },
  armor: { name: 'Chránič tela', items: [['Bez', 0, 0], ['Hrudník', 160, .05], ['Hrudník a krk', 390, .1]] },
};
export const SWATCH = ['#f4f4f4', '#1a1b1e', '#d8121c', '#ff6a00', '#f5dd00', '#3dae2b', '#0fa3a3', '#0f3fae', '#6a2bbd', '#e83e8c', '#7a4a28', '#9aa0a8'];
export const SPONSORS = [
  { id: 'bufet', name: 'Bufet U Pumpy', rep: 0, pay: 120, goal: 10 }, { id: 'pila', name: 'Píla Smrek', rep: 40, pay: 260, goal: 8 }, { id: 'olej', name: 'Olej Magura', rep: 130, pay: 520, goal: 6 },
  { id: 'energy', name: 'Kofola Rebel', rep: 300, pay: 950, goal: 5 }, { id: 'banka', name: 'Tatranská Poisťovňa', rep: 600, pay: 1700, goal: 3 }, { id: 'global', name: 'Vulkan Tyres', rep: 1100, pay: 3200, goal: 3 },
]; SPONSORS[3].name = 'Sirup Rebel';
export const TEAMMATES = [
  { id: 'kubo', name: 'Kubo Rýchly', skill: .86, sign: 3500, wage: 260 }, { id: 'nela', name: 'Nela Horská', skill: .93, sign: 8200, wage: 520 }, { id: 'mats', name: 'Mats Lindgren', skill: 1, sign: 19000, wage: 1100 },
];
const FN = 'Tim Jeffrey Romain Jorge Lucas Mattia Andrea Pauls Glenn Calvin Ruben Kay Isak Brent Ben Alberto Filip Tomáš Marek Petr Jakub Samuel Oriol Steve Josep Nathan Wil Hugo Zach Daniel'.split(' ');
const LN = 'Verhoeven Marchetti Lindqvist Dubois Kovalenko Santos Brandner Hrubý Novák Ozols Petersen Rinaldi Garrido Bakker Holub Král Meriläinen Watanabe Costa Fischer Leroy Svoboda Baran Hudák Kjellberg Moretti Peeters Silva Tóth Walsh'.split(' ');
export const riderName = i => FN[(i * 7 + 3) % FN.length] + ' ' + LN[(i * 11 + 5) % LN.length];
export const PRIZE = { mx: [2600, 1900, 1450, 1150, 950, 800, 680, 580, 500, 430, 370, 320], en: [2400, 1800, 1400, 1100, 900, 760, 650, 560, 480, 420, 360, 310], cc: [2800, 2050, 1550, 1250, 1000, 850, 720, 610, 520, 450, 390, 340] };
export const POINTS = [25, 22, 20, 18, 16, 15, 14, 13, 12, 11, 10, 9];
export const CLASSES = {
  hobby:  { name: 'Hobby', skill: .80, mult: 1, fee: 0, rep: 0, repGain: 9 },
  narod:  { name: 'Národný pohár', skill: .89, mult: 1.6, fee: 120, rep: 60, repGain: 18 },
  svet:   { name: 'Svetová séria', skill: .98, mult: 3.2, fee: 450, rep: 260, repGain: 36 },
  elita:  { name: 'Elita', skill: 1.07, mult: 5.5, fee: 1100, rep: 700, repGain: 60 },
};
