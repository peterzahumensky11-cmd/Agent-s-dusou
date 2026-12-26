// Generátor sveta: pôdorys trate, výškové pole, skoky, potoky, rokliny, stromy a skaly.
// Čisté dáta – používa ho hra aj automatické testy.
import { rng, makeNoise, clamp, sat, lerp, smooth, hyp, TAU, wrapA } from './util.js';
import { SOIL } from './venues.js';

/* ---------- pôdorys: obrys náhodného stromu na mriežke = uzavretá slučka, ktorá sa nikdy nekríži ---------- */
function loopPoints(v, r) {
  const [W, Hh] = v.grid || [5, 5], key = (x, y) => y * W + x;
  const inTree = new Map(), edges = [];
  const add = (x, y) => inTree.set(key(x, y), [x, y]);
  if (v.disc === 'mx') { const n = Math.min(W, 3 + r.int(0, 1)), o = r.int(0, W - n); for (let i = 0; i < n; i++) { add(o + i, 0); if (i) edges.push([o + i - 1, 0, o + i, 0]); } }
  else add(W >> 1, Hh >> 1);
  let guard = 0;
  while (inTree.size < Math.min(v.nodes, W * Hh) && guard++ < 5000) {
    const [x, y] = r.pick([...inTree.values()]), d = r.pick([[1, 0], [-1, 0], [0, 1], [0, -1]]), a = x + d[0], b = y + d[1];
    if (a < 0 || b < 0 || a >= W || b >= Hh || inTree.has(key(a, b))) continue;
    add(a, b); edges.push([x, y, a, b]);
  }
  const N = new Map(), k = (x, y) => x + ',' + y;
  const link = (a, b) => { (N.get(a) || N.set(a, new Set()).get(a)).add(b); (N.get(b) || N.set(b, new Set()).get(b)).add(a); };
  const cut = (a, b) => { N.get(a).delete(b); N.get(b).delete(a); };
  for (const [x, y] of inTree.values()) { const X = 2 * x, Y = 2 * y; link(k(X, Y), k(X + 1, Y)); link(k(X + 1, Y), k(X + 1, Y + 1)); link(k(X + 1, Y + 1), k(X, Y + 1)); link(k(X, Y + 1), k(X, Y)); }
  for (let [x, y, a, b] of edges) {
    if (a < x || b < y) [x, y, a, b] = [a, b, x, y];
    const X = 2 * x, Y = 2 * y;
    if (a > x) { cut(k(X + 1, Y), k(X + 1, Y + 1)); cut(k(X + 2, Y), k(X + 2, Y + 1)); link(k(X + 1, Y), k(X + 2, Y)); link(k(X + 1, Y + 1), k(X + 2, Y + 1)); }
    else { cut(k(X, Y + 1), k(X + 1, Y + 1)); cut(k(X, Y + 2), k(X + 1, Y + 2)); link(k(X, Y + 1), k(X, Y + 2)); link(k(X + 1, Y + 1), k(X + 1, Y + 2)); }
  }
  const start = N.keys().next().value, out = []; let prev = null, cur = start;
  do { out.push(cur.split(',').map(Number)); const nx = [...N.get(cur)].find(q => q !== prev); prev = cur; cur = nx; } while (cur !== start && out.length < 999);
  let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9;
  for (const [x, y] of out) { mnx = Math.min(mnx, x); mxx = Math.max(mxx, x); mny = Math.min(mny, y); mxy = Math.max(mxy, y); }
  const ox = (mnx + mxx) / 2, oy = (mny + mxy) / 2;
  return out.map(([x, y]) => [(x - ox) * v.cell, (y - oy) * v.cell]);
}

function resample(P, ds) {
  const n = P.length, acc = [0];
  for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; acc.push(acc[i] + hyp(b[0] - a[0], b[1] - a[1])); }
  const L = acc[n], m = Math.round(L / ds), out = []; let j = 0;
  for (let i = 0; i < m; i++) { const s = i * L / m; while (acc[j + 1] < s) j++; const t = (s - acc[j]) / (acc[j + 1] - acc[j] || 1), a = P[j], b = P[(j + 1) % n]; out.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]); }
  return out;
}
function gauss(a, sig) {
  const n = a.length, R = Math.ceil(sig * 2.6), w = []; let sw = 0;
  for (let i = -R; i <= R; i++) { const q = Math.exp(-i * i / (2 * sig * sig)); w.push(q); sw += q; }
  const o = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let j = -R; j <= R; j++) s += a[(i + j + n * 4) % n] * w[j + R]; o[i] = s / sw; }
  return o;
}

/* ---------- prírodný reliéf ---------- */
const FAR = { alpine: 950, patagonia: 1000, spruce: 330, snow: 420, mixed: 170, quarry: 620, tropic: 420, nordic: 90, autumn: 260, desert: 260, erg: 120, eucalypt: 190, vineyard: 230, meadow: 60, pine: 12, dunes: 0 };
function terrainFn(v) {
  const n = makeNoise(v.seed * 7 + 3), r = rng(v.seed + 77), A = v.amp, F = v.freq, far = FAR[v.biome] ?? 100;
  const ang = r() * TAU, ca = Math.cos(ang), sa = Math.sin(ang), ph = r() * 9;
  const cliffA = r() * TAU;
  const raw = (x, z) => {
    let h;
    if (v.biome === 'erg') {
      const wx = x + n(x / 400, z / 400) * 120, q = (wx * ca + z * sa) / F + n(x / 260, z / 260) * .55, f = q - Math.floor(q);
      const crest = f < .68 ? smooth(0, .68, f) : 1 - smooth(.68, 1, f);
      h = crest * A * (.45 + .55 * sat(.5 + n(x / 500 + 9, z / 500))) + n.fbm(x / 90, z / 90, 3) * 3;
    } else {
      h = n.fbm(x / F + ph, z / F, 5) * A * 1.5;
      if (A > 50) h += (n.ridge(x / F * .8 + 5, z / F * .8, 4) - .4) * A * .8;
      h += n.fbm(x / 38, z / 38 + 7, 3) * Math.min(2.6, A * .06);
    }
    if (v.terrace) { const T = v.terrace, q = h / T, f = Math.floor(q), t = q - f; h = (f + smooth(.55, .95, t)) * T + n(x / 14, z / 14) * .7; }
    if (v.mesa) { const m = n(x / 330 + 30, z / 330) + n(x / 60, z / 60) * .13; h += 58 * smooth(.42, .56, m); }
    if (v.cliffs) { const d = x * Math.cos(cliffA) + z * Math.sin(cliffA) + n(x / 90, z / 90) * 34; h += 190 * smooth(205, 330, d) * (1 + .5 * n.ridge(x / 120, z / 120, 4)) + 26 * smooth(170, 215, d); }
    if (v.water) h = v.biome === 'dunes' ? h * .8 + 8 : Math.max(h, -5 + n(x / 30, z / 30));
    const R = hyp(x, z);
    if (R > 500 && far) h += far * smooth(v.size * .75, 3600, R) * Math.pow(n.ridge(x / 1500 + 3, z / 1500, 5), 1.4) * 2.1 + far * .10 * smooth(500, 1500, R) * (1 + n(x / 420, z / 420));
    if (v.water) { const d = -x * sa + z * ca; const sh = v.disc === 'mx' ? 330 : 520; h = lerp(h, v.biome === 'dunes' ? 2.2 - (d - sh) * .02 : -16 + n(x / 160, z / 160) * 3, smooth(sh - 130, sh + 90, d) * smooth(6000, 2500, R)); if (v.biome === 'dunes') h = Math.max(h, -7); }
    return h;
  };
  const curve = (a, off, amp, lam) => { const c = Math.cos(a), s = Math.sin(a), p = r() * 9; return { at: (x, z) => { const u = x * c + z * s, w = -x * s + z * c; return [u, Math.abs(w - off - amp * Math.sin(u / lam + p) - amp * .35 * Math.sin(u / lam * 2.7 + p * 2)) / (1 + .25 * amp / lam)]; }, pos: u => { const w = off + amp * Math.sin(u / lam + p) + amp * .35 * Math.sin(u / lam * 2.7 + p * 2); return [u * c - w * s, u * s + w * c]; } }; };
  const sa0 = r() * TAU, stream = v.stream ? curve(sa0, r.range(-60, 60), 60, 95) : null;
  const ravine = v.ravine ? curve(sa0 + 1.2, r.range(-150, 150), 45, 120) : null;
  const s0 = stream ? raw(...stream.pos(0)) - A * .35 : 0, sH = u => s0 - u * .028;
  const h = (x, z) => {
    let y = raw(x, z);
    if (ravine) { const [u, d] = ravine.at(x, z); if (d < 26 && Math.abs(u) < 620) { const wob = n(x / 11, z / 11) * 2.2; y -= 10.5 * smooth(17, 5.5, d + wob) * smooth(620, 420, Math.abs(u)); } }
    if (stream) { const [u, d] = stream.at(x, z); if (d < 170) { const t = smooth(170, 7, d); y = lerp(y, sH(u) + .55 + Math.max(0, d - 4) * .16 + n(x / 9, z / 9) * .25 * sat(d / 8), t); y = Math.min(y, lerp(sH(u) - .38 + n(x / 3, z / 3) * .1, y, smooth(2.1, 4.6, d))); } }
    return y;
  };
  return { h, stream, ravine, sH, noise: n };
}

/* ---------- profily prekážok; x = metre od začiatku ---------- */
const up = (x, L, H) => H * Math.pow(sat(x / L), 1.65), down = (x, L, H) => H * (1 - smooth(0, L, x));
const FEAT = {
  table: r => { const H = r.range(1.7, 2.5), a = 9 + H, t = r.range(7, 13), b = 9 + H; return { len: a + t + b, H, lip: a, land: a + t + b * .4, f: x => x < a ? up(x, a, H) : x < a + t ? H : down(x - a - t, b, H) }; },
  double: r => { const H = r.range(1.6, 2.1), a = 8 + H, g = r.range(8, 12), b = 10; return { len: a + g + b, H, lip: a, land: a + g + b * .3, f: x => x < a ? up(x, a, H) : x < a + g ? H * (1 - .72 * Math.pow(Math.sin(Math.PI * (x - a) / g), .7)) : down(x - a - g, b, H) }; },
  triple: r => { const H = r.range(2, 2.5), a = 9 + H, g = r.range(17, 21), b = 12; return { len: a + g + b, H, lip: a, land: a + g + b * .3, f: x => x < a ? up(x, a, H) : x < a + g ? H * (1 - .7 * Math.abs(Math.sin(TAU * (x - a) / g))) : down(x - a - g, b, H) }; },
  step: r => { const H = r.range(2, 2.8), a = 9 + H, t = 10, b = 24; return { len: a + t + b, H, lip: a, land: a + 9, f: x => x < a ? up(x, a, H) : x < a + t ? H : down(x - a - t, b, H) }; },
  roller: r => { const n = r.int(3, 5), l = 8, H = r.range(.6, .85); return { len: n * l, H, vcap: 12.5, f: x => H * Math.pow(Math.sin(Math.PI * x / l), 2) }; },
  whoops: (r, v) => { const n = r.int(7, 12), l = 5, H = v.soil === 'sand' ? .62 : .5; return { len: n * l, H, vcap: 12, f: x => H * Math.pow(Math.sin(Math.PI * x / l), 2) }; },
  kicker: r => { const H = r.range(.8, 1.3); return { len: 18, H, lip: 8, land: 14, f: x => x < 8 ? up(x, 8, H) : down(x - 8, 10, H) }; },
  logs: r => ({ len: 16, H: 0, vcap: 8, logs: r.int(1, 3), f: () => 0 }),
  rocks: r => ({ len: r.range(18, 34), H: 0, vcap: 8, rocks: 1, f: () => 0 }),
};

export function* generate(v) {
  const r = rng(v.seed), T = terrainFn(v), nz = T.noise, S = v.size, N = v.N, cell = S / (N - 1), half = S / 2, soil = SOIL[v.soil];
  yield ['Vytyčujem trať', .02];

  /* --- os trate --- */
  let P = loopPoints(v, r); const rot = v.disc === 'mx' ? r.range(-.35, .35) : r() * TAU, cr = Math.cos(rot), sr = Math.sin(rot);
  P = P.map(([x, y]) => [x * cr - y * sr, x * sr + y * cr]);
  P = resample(P, 1);
  const wn = makeNoise(v.seed + 5), wa = v.warp, wf = v.cell * 2.3;
  let X = gauss(P.map(p => p[0]), v.cell * .2), Z = gauss(P.map(p => p[1]), v.cell * .2);
  for (let i = 0; i < X.length; i++) { const x = X[i], z = Z[i]; let dx = wn(x / wf, z / wf) * wa, dz = wn(x / wf + 40, z / wf + 9) * wa; if (v.wig) { dx += wn(x / 34 + 3, z / 34) * v.wig; dz += wn(x / 34, z / 34 + 60) * v.wig; } X[i] += dx; Z[i] += dz; }
  P = resample(Array.from(X, (x, i) => [x, Z[i]]), 1);
  let n = P.length; const sm = v.disc === 'mx' ? 2.5 : 2; X = gauss(P.map(p => p[0]), sm); Z = gauss(P.map(p => p[1]), sm);
  const curvOf = () => { const c = new Float32Array(n); for (let i = 0; i < n; i++) { const a = (i + n - 2) % n, b = (i + 2) % n; const h1 = Math.atan2(X[i] - X[a], Z[i] - Z[a]), h2 = Math.atan2(X[b] - X[i], Z[b] - Z[i]); c[i] = wrapA(h2 - h1) / 2; } return gauss(c, 2.5); };
  let K = curvOf();
  // štart = začiatok najdlhšej rovinky
  let best = 0, bs = 0; for (let i = 0, run = 0; i < 2 * n; i++) { if (Math.abs(K[i % n]) < (v.disc === 'mx' ? .012 : .02)) { run++; if (run > best && run < n) { best = run; bs = i - run + 1; } } else run = 0; }
  const sh = (bs + 4) % n, roll = a => Float32Array.from(a, (_, i) => a[(i + sh) % n]);
  X = roll(X); Z = roll(Z); K = roll(K);
  const path = { n, X, Z, K, Y: null, TX: new Float32Array(n), TZ: new Float32Array(n), W: new Float32Array(n), V: new Float32Array(n), line: null, feats: [], straight: best };
  for (let i = 0; i < n; i++) { const a = (i + n - 1) % n, b = (i + 1) % n, dx = X[b] - X[a], dz = Z[b] - Z[a], l = hyp(dx, dz); path.TX[i] = dx / l; path.TZ[i] = dz / l; }
  const wide = v.gate > 1 ? 17 : v.width;
  for (let i = 0; i < n; i++) { const d = Math.min(i, n - i); let w = v.width * (1 + .12 * wn(i / 40, 3)); if (i < 200) w = lerp(wide, w, smooth(45, Math.min(110, best), i)); else w = lerp(wide, w, smooth(8, 34, d)); path.W[i] = w; }
  path.W = gauss(path.W, 3);

  /* --- výškový profil trate --- */
  yield ['Tvarujem kopce', .06];
  let Y = new Float32Array(n); for (let i = 0; i < n; i++) Y[i] = T.h(X[i], Z[i]);
  Y = gauss(Y, v.disc === 'mx' ? 9 : v.disc === 'cc' ? 7 : 4);
  for (let p = 0; p < 2; p++) { for (let i = 1; i < 2 * n; i++) { const a = i % n, b = (i - 1) % n; Y[a] = Math.min(Y[a], Y[b] + v.max); } for (let i = 2 * n - 2; i >= 0; i--) { const a = i % n, b = (i + 1) % n; Y[a] = Math.min(Y[a], Y[b] + v.max); } }
  Y = gauss(Y, 2.6);
  const flat = v.disc !== 'free' ? Y[14 % n] : null;
  if (v.gate > 1) for (let i = -14; i < 46; i++) { const j = (i + n) % n; Y[j] = lerp(flat + (i - 14) * .01, Y[j], i > 20 ? smooth(20, 46, i) : i < -4 ? smooth(-4, -14, i) : 0); }
  const baseY = Y.slice();

  // prekážky na rovnejších úsekoch
  const bag = Object.entries(v.feat).flatMap(([k, c]) => Array(c).fill(k)), lim = v.disc === 'mx' ? .02 : .035;
  const obst = { logs: [], rocks: [] };
  let i = v.gate > 1 ? Math.min(105, best + 5) : 60, last = '';
  while (i < n - 40) {
    let run = 0; while (i + run < n - 34 && Math.abs(K[i + run]) < lim) run++;
    if (run < 26) { i += run + 1; continue; }
    let s = i + 3, end = i + run - 5, tries = 0;
    while (s < end - 14 && tries++ < 24) {
      const type = r.pick(bag); if (type === last && r() < .7) continue;
      const f = FEAT[type](r, v); if (s + f.len > end) continue;
      if (f.lip && (Y[Math.min(n - 1, Math.round(s + f.len))] - Y[s]) / f.len < -.3) continue;       // neskáčeme do prudkého zjazdu
      if ((type === 'logs' || type === 'rocks') && Math.abs(Y[Math.min(n - 1, Math.round(s + f.len))] - Y[s]) / f.len > .3) continue;
      if (T.stream && T.stream.at(X[s], Z[s])[1] < 22) break;
      f.type = type; f.s = s; path.feats.push(f); last = type; tries = 0;
      s += Math.ceil(f.len + (v.disc === 'mx' ? r.range(7, 15) : r.range(35, 95)));
    }
    i += run + 1;
  }
  if (v.disc === 'mx' || v.disc === 'cc') { let ok = true; for (let q = n - 46; q < n - 14; q++) if (Math.abs(K[q]) > .02) ok = false; if (ok) { const g = FEAT.table(rng(4)); g.type = 'finish'; g.s = n - 18 - Math.ceil(g.len); if (g.s > 0 && !path.feats.some(q => q.s + q.len > g.s - 4)) path.feats.push(g); } }
  for (const f of path.feats) for (let q = 0; q <= f.len; q++) Y[(f.s + q) % n] += f.f(q);
  Y = gauss(Y, .75); path.Y = Y;

  /* --- rýchlosti pre súperov --- */
  const g = 9.81, VX = path.V; const k2 = gauss(K, 1.5), Yc = gauss(baseY, 2.5);
  for (let q = 0; q < n; q++) {
    const kk = Math.abs(k2[q]), bank = smooth(.015, .06, kk) * .35;
    let vv = Math.sqrt(soil.mu * g * (v.disc === 'mx' ? .82 + bank : .56 + bank * .35) / Math.max(kk, .004));
    const a = Yc[(q + n - 3) % n], b = Yc[q], c = Yc[(q + 3) % n], crest = (2 * b - a - c) / 9; if (crest > .004) vv = Math.min(vv, Math.sqrt(g * 1.9 / crest));
    VX[q] = clamp(vv, 4.2, v.disc === 'mx' ? 27 : v.disc === 'cc' ? 27 : 21);
  }
  for (const f of path.feats) {
    if (f.vcap) for (let q = -2; q < f.len; q++) { const j = (f.s + q + n) % n; VX[j] = Math.min(VX[j], f.vcap); }
    if (f.lip) {
      const a = (f.s + Math.round(f.lip)) % n, b = (f.s + Math.round(f.land)) % n, d = f.land - f.lip, th = Math.max(.12, (Y[(a + n - 1) % n] - Y[(a + n - 4) % n]) / 3), dh = Y[b] - Y[a];
      const den = 2 * (1 + 0) * (th * d - dh); f.v = den > .1 ? Math.sqrt(g * d * d * (1 + th * th) / den) : 12; f.v = clamp(f.v, 7, 21);
      for (let q = -8; q <= 1; q++) { const j = (a + q + n) % n; VX[j] = Math.min(VX[j], f.v * 1.03); }
    }
  }
  for (let q = 2 * n; q >= 0; q--) { const j = q % n, k = (q + 1) % n, slope = (baseY[k] - baseY[j]); const dec = clamp(5.5 + slope * 9, 1.6, 9); VX[j] = Math.min(VX[j], Math.sqrt(VX[k] * VX[k] + 2 * dec)); }
  // stopa: zvonku – dnu – von
  path.line = gauss(gauss(K, 7).map((k, q) => clamp(-k * 34, -1, 1) * -1), 5).map((k, q) => k * Math.max(0, path.W[q] / 2 - 1.3) * -.75);

  /* --- výškové pole --- */
  yield ['Dvíham terén', .1];
  const H = new Float32Array(N * N);
  for (let z = 0; z < N; z++) { const wz = z * cell - half; for (let x = 0; x < N; x++) H[z * N + x] = T.h(x * cell - half, wz); if (z % 128 === 127) yield ['Dvíham terén', .1 + .4 * z / N]; }
  yield ['Frézujem trať do svahu', .52];
  const maxR = v.disc === 'mx' ? 13 : 9, D = new Float32Array(N * N).fill(99), LAT = new Float32Array(N * N), NEAR = new Uint16Array(N * N).fill(65535);
  for (let q = 0; q < n; q++) {
    const R = path.W[q] / 2 + maxR + 1, cx = (X[q] + half) / cell, cz = (Z[q] + half) / cell, rc = R / cell;
    for (let z = Math.max(0, Math.ceil(cz - rc)), z1 = Math.min(N - 1, cz + rc); z <= z1; z++) for (let x = Math.max(0, Math.ceil(cx - rc)), x1 = Math.min(N - 1, cx + rc); x <= x1; x++) {
      const dx = (x - cx) * cell, dz = (z - cz) * cell, d = dx * dx + dz * dz, I = z * N + x; if (d < D[I] * D[I]) { D[I] = Math.sqrt(d); NEAR[I] = q; }
    }
  }
  for (let I = 0; I < N * N; I++) {
    if (NEAR[I] === 65535) continue; const q = NEAR[I], x = (I % N) * cell - half, z = Math.floor(I / N) * cell - half, dx = x - X[q], dz = z - Z[q];
    const along = clamp(dx * path.TX[q] + dz * path.TZ[q], -1, 1), lat = dx * -path.TZ[q] + dz * path.TX[q], j = (q + (along > 0 ? 1 : n - 1)) % n, t = Math.abs(along);
    const y = lerp(Y[q], Y[j], t), w = lerp(path.W[q], path.W[j], t) / 2, k = lerp(K[q], K[j], t), al = Math.abs(lat);
    LAT[I] = lat; D[I] = al;
    const out = lat * Math.sign(k), bankH = smooth(.012, .06, Math.abs(k)) * (v.disc === 'mx' ? 1.25 : v.disc === 'cc' ? .8 : .45), e = sat((out + w * .35) / (w * 1.35));
    let ty = y + bankH * e * e + nz(x * .9, z * .9) * .035 + (v.soil === 'sand' ? nz(x * .33, z * .33) * .1 : 0);
    if (v.disc === 'mx' && al > w) ty += .12;
    const B = clamp(3 + Math.abs(H[I] - y) * 1.6, 3, maxR);
    H[I] = lerp(ty, H[I], smooth(w + .2, w + B, al));
  }
  const W = { v, soil, N, cell, size: S, half, H, D, LAT, NEAR, path, T, trees: [], rocks: obst.rocks, logs: obst.logs, fars: T.h };

  W.heightAt = (x, z) => {
    const fx = clamp((x + half) / cell, 0, N - 1.001), fz = clamp((z + half) / cell, 0, N - 1.001), ix = fx | 0, iz = fz | 0, a = fx - ix, b = fz - iz, I = iz * N + ix;
    return (H[I] * (1 - a) + H[I + 1] * a) * (1 - b) + (H[I + N] * (1 - a) + H[I + N + 1] * a) * b;
  };
  const cellI = (x, z) => clamp(Math.round((z + half) / cell), 0, N - 1) * N + clamp(Math.round((x + half) / cell), 0, N - 1);
  W.trackDist = (x, z) => { const I = cellI(x, z); return NEAR[I] === 65535 ? 99 : D[I] - path.W[NEAR[I]] / 2; };
  W.nearAt = (x, z) => NEAR[cellI(x, z)];
  W.waterAt = (x, z) => { if (T.stream) { const [u, d] = T.stream.at(x, z); if (d < 5) return T.sH(u); } return v.water ? (v.biome === 'dunes' ? -2.4 : -9) : -1e9; };

  /* --- skaly, klady, stromy --- */
  yield ['Ukladám skaly a klady', .6];
  const slopeAt = (x, z) => hyp(W.heightAt(x + 1.5, z) - W.heightAt(x - 1.5, z), W.heightAt(x, z + 1.5) - W.heightAt(x, z - 1.5)) / 3;
  const addRock = (x, z, rad, ry, on) => obst.rocks.push({ x, z, r: rad, ry, y: W.heightAt(x, z) - ry * r.range(.25, .5), rot: r() * TAU, k: r.int(0, 3), on });
  for (const f of path.feats) {
    if (f.logs) for (let q = 0; q < f.logs; q++) { const j = (f.s + 3 + q * 5) % n, rad = r.range(.13, .22), len = path.W[j] + r.range(1.5, 4), a = Math.atan2(path.TX[j], path.TZ[j]) + Math.PI / 2 + r.range(-.25, .25); const ex = Math.sin(a) * len / 2, ez = Math.cos(a) * len / 2, x = X[j], z = Z[j]; obst.logs.push({ x, z, a, r: rad, len, y0: W.heightAt(x - ex, z - ez) + rad * .55, y1: W.heightAt(x + ex, z + ez) + rad * .55, y: Y[j] + rad * .45 }); }
    if (f.rocks) for (let q = 0; q < f.len * path.W[f.s] * .42; q++) { const j = (f.s + r.int(0, Math.floor(f.len))) % n, l = (r() - .5) * path.W[j] * 1.25, big = Math.abs(l) > path.W[j] * .42, rad = big ? r.range(.35, .7) : r.range(.16, .42); addRock(X[j] - path.TZ[j] * l, Z[j] + path.TX[j] * l, rad, big ? rad * r.range(.6, .85) : r.range(.13, .24), true); }
  }
  const rockN = Math.round((v.disc === 'mx' ? 70 : 750) * (v.rocks || (v.soil === 'sand' ? 0 : .7)));
  for (let q = 0; q < rockN; q++) {
    let x = r.range(-half + 20, half - 20), z = r.range(-half + 20, half - 20);
    if (v.disc !== 'mx' && r() < .6) { const j = r.int(0, n - 1), l = r.sign() * (path.W[j] / 2 + r.range(1.2, 22)); x = X[j] - path.TZ[j] * l; z = Z[j] + path.TX[j] * l; }
    if (Math.abs(x) > half - 10 || Math.abs(z) > half - 10) continue;
    const rad = Math.pow(r(), 2.6) * 3.4 + .35, d = W.trackDist(x, z); if (d < rad + (v.disc === 'mx' ? 5 : .7)) continue;
    addRock(x, z, rad, rad * r.range(.55, .95), false);
  }
  if (T.stream) for (let u = -half * 1.3; u < half * 1.3; u += .9) { const [cx, cz] = T.stream.pos(u), a = r() * TAU, d = r.range(.3, 4.2), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (Math.abs(x) < half - 5 && Math.abs(z) < half - 5 && W.trackDist(x, z) > .6) addRock(x, z, r.range(.18, .75), r.range(.14, .5), false); }

  yield ['Sadím les', .66];
  const TREES = { spruce: ['spruce', 'spruce', 'spruce', 'beech'], snow: ['snowspruce'], mixed: ['beech', 'spruce', 'beech', 'birch'], pine: ['pine'], vineyard: ['beech', 'poplar'], meadow: ['beech', 'beech', 'bush'], alpine: ['spruce', 'pine', 'cypress'], nordic: ['birch', 'spruce', 'pine'], patagonia: ['beech', 'pine', 'bush'], tropic: ['palm', 'palm', 'bush'], eucalypt: ['eucalypt', 'eucalypt', 'bush'], quarry: ['spruce', 'birch'], autumn: ['maple', 'beech2', 'maple', 'spruce'], dunes: ['bush'], desert: ['bush', 'cactus', 'bush'], erg: [] }[v.biome];
  const gridT = [], step = v.disc === 'mx' ? 5 : 4.6, margin = v.disc === 'mx' ? 6.5 : v.disc === 'cc' ? 1.6 : .75, treeCap = 15000;
  if (TREES.length) for (let z = -half + 6; z < half - 6; z += step) {
    for (let x = -half + 6; x < half - 6; x += step) {
      const px = x + r.range(-2, 2), pz = z + r.range(-2, 2), I = cellI(px, pz), near = NEAR[I] !== 65535, dT = near ? D[I] - path.W[NEAR[I]] / 2 : 60;
      if (dT < margin) continue;
      const clump = nz(px / 70 + 11, pz / 70) + nz(px / 21, pz / 21 + 5) * .4;
      let p = v.disc === 'mx' ? smooth(-.1, .5, clump + v.trees - .5) * (hyp(px, pz) > 210 || clump > .25 ? .7 : .12) : smooth(-.55, .15, clump) * v.trees * (near || nearWide(px, pz) ? .62 : .2);
      if (r() > p) continue; if (slopeAt(px, pz) > 1.05) continue;
      if (T.stream && T.stream.at(px, pz)[1] < 4.5) continue; if (v.water && W.heightAt(px, pz) < W.waterAt(px, pz) + 1) continue;
      if (gridT.length > treeCap) break;
      const type = TREES[Math.floor(sat(nz(px / 90 + 50, pz / 90) * .9 + .5 + r.range(-.2, .2)) * .999 * TREES.length)];
      gridT.push({ x: px, z: pz, y: W.heightAt(px, pz) - .12, type, s: r.range(.72, 1.3), rot: r() * TAU, c: r() });
    }
  }
  function nearWide(x, z) { for (let a = 0; a < 8; a++) { const X2 = x + Math.cos(a * .785) * 24, Z2 = z + Math.sin(a * .785) * 24; if (NEAR[cellI(X2, Z2)] !== 65535) return true; } return false; }
  W.trees = gridT;

  /* --- priestorová mriežka prekážok (4 m) --- */
  const gs = 4, gn = Math.ceil(S / gs) + 1, head = new Int32Array(gn * gn).fill(-1), next = [], items = [];
  const put = (o, x, z) => { const a = clamp(Math.floor((x + half) / gs), 0, gn - 1), b = clamp(Math.floor((z + half) / gs), 0, gn - 1), c = b * gn + a; items.push(o); next.push(head[c]); head[c] = items.length - 1; };
  const span = (o, x0, x1, z0, z1) => { for (let b = Math.floor((z0 + half) / gs); b <= Math.floor((z1 + half) / gs); b++) for (let a = Math.floor((x0 + half) / gs); a <= Math.floor((x1 + half) / gs); a++) if (a >= 0 && b >= 0 && a < gn && b < gn) put(o, a * gs - half + 1, b * gs - half + 1); };
  for (const o of obst.rocks) { o.t = 0; span(o, o.x - o.r, o.x + o.r, o.z - o.r, o.z + o.r); }
  for (const o of obst.logs) { o.t = 1; o.sx = Math.sin(o.a); o.cz = Math.cos(o.a); const e = o.len / 2 + .3; span(o, o.x - e, o.x + e, o.z - e, o.z + e); }
  const RAD = { bush: 0, cactus: .3, palm: .2, birch: .16, poplar: .22, cypress: .25 };
  for (const o of W.trees) { o.t = 2; o.r = (RAD[o.type] ?? .27) * o.s; if (o.r) put(o, o.x, o.z); }
  // výška povrchu vrátane skál a klád; y = výška, z ktorej sa pýtame
  W.groundAt = (x, z, y) => {
    let h = W.heightAt(x, z); const a = Math.floor((x + half) / gs), b = Math.floor((z + half) / gs); if (a < 0 || b < 0 || a >= gn || b >= gn) return h;
    for (let i = head[b * gn + a]; i >= 0; i = next[i]) {
      const o = items[i];
      if (o.t === 0) { const dx = x - o.x, dz = z - o.z, q = (dx * dx + dz * dz) / (o.r * o.r); if (q < 1) { const t = o.y + o.ry * Math.sqrt(1 - q); if (t > h) h = t; } }
      else if (o.t === 1) { const dx = x - o.x, dz = z - o.z, u = dx * o.sx + dz * o.cz, w = dx * o.cz - dz * o.sx; if (Math.abs(u) < o.len / 2 && Math.abs(w) < o.r) { const t = lerp(o.y0, o.y1, u / o.len + .5) + Math.sqrt(o.r * o.r - w * w); if (t > h) h = t; } }
    }
    return h;
  };
  // najbližší pevný náraz (strom alebo vysoká skala) v okolí rad
  W.hit = (x, z, y, rad) => {
    const a0 = Math.floor((x + half) / gs), b0 = Math.floor((z + half) / gs);
    for (let b = b0 - 1; b <= b0 + 1; b++) for (let a = a0 - 1; a <= a0 + 1; a++) { if (a < 0 || b < 0 || a >= gn || b >= gn) continue; for (let i = head[b * gn + a]; i >= 0; i = next[i]) { const o = items[i]; if (o.t === 2) { const dx = x - o.x, dz = z - o.z, R = rad + o.r; if (dx * dx + dz * dz < R * R && y < o.y + 7) return o; } else if (o.t === 0 && o.r > .55) { const top = o.y + o.ry * .9; if (top - y > -.15) { const dx = x - o.x, dz = z - o.z, R = rad + o.r * .8; if (dx * dx + dz * dz < R * R) return o; } } } }
    return null;
  };
  // hľadanie postupu po trati blízko známeho indexu
  W.locate = (x, z, i0, win = 14) => {
    let b = 1e18, bi = i0; if (i0 < 0) { const q = W.nearAt(x, z); if (q !== 65535) { i0 = q; } else { for (let i = 0; i < n; i += 3) { const d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < b) { b = d; bi = i; } } i0 = bi; } b = 1e18; }
    for (let q = -win; q <= win; q++) { const i = (i0 + q + n) % n, d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < b) { b = d; bi = i; } }
    return bi;
  };
  yield ['Terén hotový', .72];
  return W;
}
export function generateSync(v) { const g = generate(v); let q; while (!(q = g.next()).done); return q.value; }
