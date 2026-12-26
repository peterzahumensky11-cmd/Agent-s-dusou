// Kariéra: uloženie v prehliadači, ekonomika, sezóna. Bez DOM okrem localStorage.
import { MODELS, model, BRANDS, UPG, SERVICE, MECHS, SPONSORS, CLASSES, PRIZE, POINTS, riderName, TEAMMATES, GEAR, stats } from './data.js';
import { freshCond, PARTS } from './physics.js';
import { VENUES } from './venues.js';
import { clamp, rng } from './util.js';
const KEY = 'blato.kariera.v1';
export const newBike = id => ({ id: Math.random().toString(36).slice(2, 9), model: id, upg: {}, cond: freshCond(), look: {}, mud: 0, km: 0, races: 0 });
export const newState = () => { const b = newBike('Suzuki-RMZ250'); b.cond.chain = .8; b.cond.tyres = .75; b.cond.engine = .85; b.mud = .35; return { v: 1, name: '', money: 3500, rep: 0, bikes: [b], cur: b.id, rider: null, own: { helmet: 0, goggles: 0, jersey: 0, pants: 0, boots: 0, armor: 0 }, mech: 'jozo', team: null, mates: [], sponsor: 'bufet', season: null, best: {}, log: { races: 0, wins: 0, podiums: 0, earned: 0, crashes: 0 }, set: { quality: 'auto', vol: .8, laps: 2, assist: .6, len: .5, cam: 0 } }; };
export let S = newState();
export const load = () => { try { const j = JSON.parse(localStorage.getItem(KEY)); if (j?.v === 1) { const n = newState(); S = { ...n, ...j, set: { ...n.set, ...j.set }, own: { ...n.own, ...j.own }, log: { ...n.log, ...j.log } }; return true; } } catch { } return false; };
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch { return false; } };
export const wipe = () => { S = newState(); save(); };
export const exportCode = () => btoa(unescape(encodeURIComponent(JSON.stringify(S))));
export const importCode = c => { const j = JSON.parse(decodeURIComponent(escape(atob(c.trim())))); if (j?.v !== 1 || !Array.isArray(j.bikes) || !j.bikes.length || !j.bikes.every(b => model(b.model))) throw 0; S = { ...newState(), ...j }; save(); };
export const bike = () => S.bikes.find(b => b.id === S.cur) || S.bikes[0];
export const mech = () => MECHS.find(m => m.id === S.mech) || MECHS[0];
export const pay = n => { if (S.money < n) return false; S.money -= n; return true; };
export const repairPrice = (b, p) => { const car = model(b.model).car; return Math.max(b.cond[p] < .995 ? 5 : 0, Math.round(SERVICE[p][1] * (car ? 2.6 : 1) * (1 - b.cond[p]) * mech().cost / 5) * 5); };
export const repairAll = b => PARTS.reduce((s, p) => s + repairPrice(b, p), 0);
export const health = b => PARTS.reduce((s, p) => s + b.cond[p], 0) / PARTS.length;
export const sellPrice = b => Math.round((model(b.model).price * (.42 + .2 * health(b)) + Object.entries(b.upg).reduce((s, [k, l]) => s + UPG[k].price * l * .55, 0)) / 50) * 50;
export const protection = () => Object.entries(S.own).reduce((s, [k, i]) => s + GEAR[k].items[i][2], 0);
export const clsOpen = k => S.rep >= CLASSES[k].rep;
/* sezóna: 12 súperov s menom a stálou silou */
export const rivals = (disc, k) => { const r = rng(disc.length * 97 + disc.charCodeAt(0) * 13 + k.length * 7), br = Object.keys(BRANDS); return Array.from({ length: 11 }, (_, i) => { const cand = MODELS.filter(m => (disc === 'mx' ? m.type === 'mx' && m.cls >= (k === 'hobby' ? 125 : 250) : m.type === 'en')); return { id: 'r' + i, name: riderName(i + disc.charCodeAt(0)), num: 3 + (i * 37 + disc.charCodeAt(1)) % 290, model: r.pick(cand).id, skill: CLASSES[k].skill * (1.045 - i * .0125 + r.range(-.012, .012)), hue: r() }; }); };
export const rounds = disc => VENUES.filter(v => v.disc === disc).map(v => v.id);
export const startSeason = (disc, k, n = 11) => { S.season = { disc, cls: k, n, round: 0, pts: {}, res: [] }; save(); };
export const table = () => { const s = S.season; if (!s) return []; return [{ id: 'me', name: S.name || 'Jazdec', me: true }, ...S.mates.map(id => ({ id, name: TEAMMATES.find(t => t.id === id).name, mate: true })), ...rivals(s.disc, s.cls).slice(0, s.n || 11)].map(r => ({ ...r, p: s.pts[r.id] || 0 })).sort((a, b) => b.p - a.p); };
/* vyúčtovanie pretekov; order = [{id,...}] podľa poradia */
export function settle({ venue, cls, order, season, dmg, crashes, car, laps, frac, time, bestLap }) {
  const C = CLASSES[cls], pos = order.findIndex(o => o.me), m = mech(), rows = []; const scale = venue.disc === 'mx' ? .55 + .225 * laps : frac < 1 ? .7 : 1.15; const prize = Math.round((PRIZE[venue.disc][pos] ?? 250) * C.mult * .42 * scale / 10) * 10; rows.push([`Prize money – ${pos + 1}. miesto`.replace('Prize money', 'Odmena'), prize]);
  if (C.fee) rows.push(['Štartovné', -C.fee]); const sp = SPONSORS.find(s => s.id === S.sponsor); if (sp) { const ok = pos + 1 <= sp.goal; rows.push([`${sp.name}${ok ? '' : ' (cieľ nesplnený)'}`, Math.round(sp.pay * (ok ? 1 : .35))]); } rows.push([`Mzda: ${m.name}`, -m.wage]);
  for (const id of S.mates) { const t = TEAMMATES.find(q => q.id === id), p = order.findIndex(o => o.id === id); if (p >= 0) rows.push([`${t.name} – ${p + 1}. miesto pre tím`, Math.round((PRIZE[venue.disc][p] || 200) * C.mult * .42 * scale * .6 / 10) * 10 - t.wage]); }
  if (!crashes && pos < 6) rows.push(['Čistá jazda bez pádu', Math.round(90 * C.mult)]); const sum = rows.reduce((s, r) => s + r[1], 0); S.money = Math.max(0, S.money + sum); const rep = Math.max(2, Math.round(C.repGain * (1.6 - pos * .13))); S.rep += rep; S.log.races++; S.log.crashes += crashes; if (pos === 0) S.log.wins++; if (pos < 3) S.log.podiums++; S.log.earned += Math.max(0, sum);
  let champ = null; if (season && S.season) { order.forEach((o, i) => { S.season.pts[o.id] = (S.season.pts[o.id] || 0) + (POINTS[i] || 0); }); S.season.res.push(pos + 1); S.season.round++; if (S.season.round >= rounds(S.season.disc).length) { const t = table(), p = t.findIndex(q => q.me), bonus = Math.round([9000, 5200, 3000, 1500, 800][p] ?? 300) * C.mult; S.money += bonus; S.rep += [160, 90, 50][p] || 15; champ = { p, bonus, t }; S.season = null; } }
  save(); return { rows, sum, rep, pos, champ };
}
