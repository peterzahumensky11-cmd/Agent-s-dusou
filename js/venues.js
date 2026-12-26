// Trate. Charakter (povrch, profil, vegetácia) vychádza zo skutočných miest, pôdorys je vlastný návrh hry.
// disc: mx = motokros, en = enduro, cc = cross country, free = voľná jazda
// soil: hard | loam | sand | rock | mud | snow.  biome určuje stromy, trávu a farby.
const V = [];
const mx = o => V.push({ disc: 'mx', size: 614, N: 1024, cell: 31, width: 9, gate: 12, laps: 3, amp: 20, freq: 230, warp: 15, max: .5, trees: .35, feat: { table: 3, double: 2, triple: 1, roller: 1, whoops: 1, step: 1 }, ...o });
const en = o => V.push({ disc: 'en', size: 1230, N: 1536, cell: 74, width: 3.6, gate: 1, laps: 1, amp: 70, freq: 520, warp: 38, wig: 9, max: .47, trees: 1, feat: { logs: 3, rocks: 3, roller: 1, kicker: 2 }, ...o });
const cc = o => V.push({ disc: 'cc', size: 1230, N: 1536, cell: 82, width: 7.5, gate: 12, laps: 1, amp: 42, freq: 480, warp: 34, wig: 9, max: .42, trees: .7, cars: true, feat: { roller: 2, kicker: 2, table: 1, whoops: 1, logs: 1 }, ...o });

mx({ id: 'senkvice', name: 'Šenkvice', place: 'Slovensko', cc: 'SVK', soil: 'loam', biome: 'vineyard', seed: 11, grid: [5, 3], nodes: 13, desc: 'Malokarpatský svah medzi vinohradmi. Hlinitý povrch, rýchle zjazdy a dlhé stolové skoky.' });
mx({ id: 'loket', name: 'Loket', place: 'Česko', cc: 'CZE', soil: 'hard', biome: 'mixed', seed: 27, grid: [5, 3], nodes: 14, amp: 26, trees: .6, desc: 'Prírodný amfiteáter v lese. Tvrdý kamenistý podklad a veľké prevýšenie.' });
mx({ id: 'lommel', name: 'Lommel', place: 'Belgicko', cc: 'BEL', soil: 'sand', biome: 'pine', seed: 35, grid: [5, 3], nodes: 14, amp: 4, feat: { table: 2, double: 1, roller: 3, whoops: 5 }, desc: 'Najťažší piesok sveta. Rovina, hlboké vlny a únava od prvého kola.' });
mx({ id: 'arco', name: 'Pietramurata', place: 'Taliansko, Trentino', cc: 'ITA', soil: 'hard', biome: 'alpine', seed: 49, grid: [4, 3], nodes: 12, amp: 12, cliffs: 1, feat: { table: 3, double: 3, triple: 2, step: 2 }, desc: 'Úzka tvrdá trať pod skalnými stenami Dolomitov. Skok za skokom.' });
mx({ id: 'matterley', name: 'Matterley Basin', place: 'Veľká Británia', cc: 'GBR', soil: 'hard', biome: 'meadow', seed: 58, grid: [5, 3], nodes: 14, cell: 33, amp: 30, width: 10, trees: .12, feat: { table: 4, triple: 2, step: 2, double: 1 }, desc: 'Široká a rýchla trať v zelenej kotline s obrovskými skokmi.' });
mx({ id: 'teutschenthal', name: 'Teutschenthal', place: 'Nemecko', cc: 'GER', soil: 'hard', biome: 'mixed', seed: 63, grid: [5, 3], nodes: 13, amp: 22, desc: 'Talkessel – strmé výjazdy a zjazdy z jednej strany údolia na druhú.' });
mx({ id: 'ernee', name: 'Ernée', place: 'Francúzsko', cc: 'FRA', soil: 'loam', biome: 'meadow', seed: 76, grid: [5, 3], nodes: 13, amp: 24, trees: .3, desc: 'Klasika na svahu. Mäkká hlina, hlboké koľaje a búrlivé publikum.' });
mx({ id: 'kegums', name: 'Ķegums', place: 'Lotyšsko', cc: 'LAT', soil: 'sand', biome: 'pine', seed: 82, grid: [5, 3], nodes: 13, amp: 11, trees: .8, feat: { table: 3, roller: 2, whoops: 3, double: 1 }, desc: 'Piesok v borovicovom lese s príjemným zvlnením.' });
mx({ id: 'uddevalla', name: 'Uddevalla', place: 'Švédsko', cc: 'SWE', soil: 'hard', biome: 'nordic', seed: 97, grid: [5, 3], nodes: 13, amp: 20, rocks: 1.6, desc: 'Glenn Helen severu: žulové balvany, smreky a tvrdý povrch.' });
mx({ id: 'angostura', name: 'Villa La Angostura', place: 'Argentína, Patagónia', cc: 'ARG', soil: 'volcanic', biome: 'patagonia', seed: 104, grid: [5, 3], nodes: 14, amp: 15, water: true, feat: { table: 4, double: 2, triple: 2, roller: 1 }, desc: 'Tmavá sopečná pôda pri jazere, na obzore Andy.' });
mx({ id: 'lombok', name: 'Lombok', place: 'Indonézia', cc: 'INA', soil: 'red', biome: 'tropic', seed: 118, grid: [5, 3], nodes: 13, amp: 7, desc: 'Horúčava, červená hlina a palmy. Rytmické sekcie bez oddychu.' });
mx({ id: 'maggiora', name: 'Maggiora', place: 'Taliansko, Piemont', cc: 'ITA', soil: 'loam', biome: 'mixed', seed: 121, grid: [5, 3], nodes: 14, amp: 28, desc: 'Legendárny Mottaccio del Balmone s prudkým výjazdom a panoramatickým zjazdom.' });

en({ id: 'gelnica', name: 'Gelnica', place: 'Slovensko, Volovské vrchy', cc: 'SVK', soil: 'forest', biome: 'spruce', seed: 211, nodes: 13, amp: 92, stream: 1, ravine: 1, desc: 'Domáce lesy pod Volovskými vrchmi. Korene, potoky, rokliny a dlhé výjazdy.' });
en({ id: 'fafe', name: 'Fafe', place: 'Portugalsko', cc: 'POR', soil: 'rock', biome: 'eucalypt', seed: 223, nodes: 12, amp: 66, rocks: 1.7, trees: .55, stream: 1, desc: 'Žula, prach a eukalyptové háje. Technické kamenné záhrady.' });
en({ id: 'skovde', name: 'Skövde', place: 'Švédsko', cc: 'SWE', soil: 'forest', biome: 'nordic', seed: 238, nodes: 12, amp: 34, stream: 1, trees: 1.1, desc: 'Rýchle singletraily medzi brezami a machom, mokré brody.' });
en({ id: 'erzberg', name: 'Erzberg', place: 'Rakúsko, Štajersko', cc: 'AUT', soil: 'iron', biome: 'quarry', seed: 246, nodes: 13, amp: 130, terrace: 13, max: .54, trees: .3, rocks: 2, desc: 'Hard enduro v železnorudnom lome. Terasy, sute a výjazdy, z ktorých bolia ruky.' });
en({ id: 'sibiu', name: 'Sibiu', place: 'Rumunsko, Karpaty', cc: 'ROU', soil: 'forest', biome: 'mixed', seed: 257, nodes: 14, amp: 112, stream: 1, ravine: 1, max: .52, desc: 'Karpatské hard enduro. Hlboké rokliny, bahno a strmé lesné zvážnice.' });
en({ id: 'donovaly', name: 'Donovaly', place: 'Slovensko, zimné enduro', cc: 'SVK', soil: 'snow', biome: 'snow', seed: 262, nodes: 12, amp: 74, max: .38, stream: 1, desc: 'Zimná špeciálka na snehu. Málo priľnavosti, veľa citu v plyne.' });

cc({ id: 'snowshoe', name: 'Snowshoe', place: 'USA, Západná Virgínia', cc: 'USA', soil: 'forest', biome: 'autumn', seed: 317, nodes: 13, amp: 62, stream: 1, rocks: 1.4, desc: 'Cross country v apalačskom lese počas jesene. Kamene, korene, lúky.' });
cc({ id: 'touquet', name: 'Le Touquet', place: 'Francúzsko, pobrežie', cc: 'FRA', soil: 'sand', biome: 'dunes', seed: 326, nodes: 12, amp: 15, freq: 190, width: 10, trees: 0, water: true, feat: { whoops: 5, roller: 4, kicker: 2 }, desc: 'Enduropale na pláži: rovinky naplno a nekonečné duny.' });
cc({ id: 'aragon', name: 'Baja Aragón', place: 'Španielsko', cc: 'ESP', soil: 'desert', biome: 'desert', seed: 339, nodes: 14, amp: 58, trees: .16, mesa: 1, ravine: 1, desc: 'Prašná púštna klasika medzi stolovými horami. Domov áut aj motoriek.' });
cc({ id: 'atacama', name: 'Atacama', place: 'Čile', cc: 'CHI', soil: 'sand', biome: 'erg', seed: 343, nodes: 12, amp: 66, freq: 300, width: 10, trees: 0, feat: { roller: 3, kicker: 3 }, desc: 'Obrovské duny a horizont bez konca. Pozor, čo je za hrebeňom.' });

V.push({ ...V.find(v => v.id === 'gelnica'), id: 'volovec', name: 'Volovské vrchy', place: 'Slovensko, voľná jazda', disc: 'free', seed: 412, nodes: 14, amp: 118, width: 4.6, cars: true, rocks: 1.5, stream: 1, ravine: 1, desc: 'Celý les pre teba: kopce, skaly, zjazdy, rokliny a potoky. Žiadne pásky, žiadny čas.' });

export const VENUES = V;
export const venue = id => V.find(v => v.id === id);
export const DISC = { mx: 'Motokros', en: 'Enduro', cc: 'Cross country', free: 'Voľná jazda' };

export const SOIL = {
  //           priľnavosť, odpor, farba, prach, blato
  hard:     { mu: .96, drag: .25, col: '#8a7258', dust: .8, mud: .25, name: 'tvrdá hlina' },
  loam:     { mu: 1.06, drag: .5, col: '#66503c', dust: .3, mud: .6, name: 'hlina' },
  sand:     { mu: .84, drag: 1.15, col: '#c2a276', dust: .5, mud: .15, name: 'piesok' },
  volcanic: { mu: .98, drag: .45, col: '#4a3f39', dust: .6, mud: .4, name: 'sopečná pôda' },
  red:      { mu: 1.0, drag: .4, col: '#925339', dust: .6, mud: .5, name: 'červená hlina' },
  forest:   { mu: .92, drag: .45, col: '#5e4b39', dust: .1, mud: .75, name: 'lesná pôda' },
  rock:     { mu: .92, drag: .3, col: '#988268', dust: .7, mud: .2, name: 'žula a prach' },
  iron:     { mu: .92, drag: .3, col: '#7c5240', dust: .6, mud: .3, name: 'železná ruda' },
  desert:   { mu: .9, drag: .5, col: '#b98556', dust: 1, mud: .1, name: 'púštny prach' },
  snow:     { mu: .8, drag: .5, col: '#dfe6ee', dust: .4, mud: .1, name: 'sneh' },
};
export const WEATHER = {
  sun:   { name: 'Slnečno', mu: 1, wet: 0 },
  gold:  { name: 'Zlatá hodina', mu: 1, wet: 0 },
  cloud: { name: 'Zamračené', mu: 1, wet: .15 },
  fog:   { name: 'Ranná hmla', mu: .96, wet: .35 },
  rain:  { name: 'Dážď', mu: .84, wet: 1 },
};
