// Náhľad pôdorysov: node tests/maps.mjs výstup.ppm-priečinok
import { VENUES } from '../js/venues.js'; import { generateSync } from '../js/worldgen.js'; import { writeFileSync } from 'fs';
const out = process.argv[2], only = process.argv[3];
for (const v of VENUES) {
  if (only && !only.split(',').includes(v.id)) continue; const t = Date.now(), W = generateSync(v), S = 300, b = Buffer.alloc(S * S * 3); let mn = 1e9, mx = -1e9;
  for (const h of W.H) { if (h < mn) mn = h; if (h > mx) mx = h; }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const wx = (x / S - .5) * W.size, wz = (y / S - .5) * W.size, e = W.size / S, h = W.heightAt(wx, wz), l = .6 + (W.heightAt(wx + e, wz) - h - W.heightAt(wx, wz + e) + h) / e * .5; let c = [90 * l + 60 * (h - mn) / (mx - mn), 140 * l, 80 * l]; if (W.trackDist(wx, wz) < 0) c = [230 * l, 150 * l, 70 * l]; if (h < W.waterAt(wx, wz)) c = [40, 90, 200]; for (let k = 0; k < 3; k++) b[(y * S + x) * 3 + k] = Math.max(0, Math.min(255, c[k])); }
  for (const t of W.trees) { const x = ((t.x / W.size + .5) * S) | 0, y = ((t.z / W.size + .5) * S) | 0; b[(y * S + x) * 3] *= .7; b[(y * S + x) * 3 + 1] *= .8; b[(y * S + x) * 3 + 2] *= .7; }
  const p = W.path, dot = (i, c) => { for (let a = -2; a <= 2; a++) for (let q = -2; q <= 2; q++) { const x = ((p.X[i] / W.size + .5) * S | 0) + a, y = ((p.Z[i] / W.size + .5) * S | 0) + q; if (x >= 0 && y >= 0 && x < S && y < S) for (let k = 0; k < 3; k++) b[(y * S + x) * 3 + k] = c[k]; } }; dot(0, [255, 255, 255]); for (const f of p.feats) if (f.lip) dot((f.s + Math.round(f.lip)) % p.n, [200, 0, 0]);
  let sep = 1e9; for (let i = 0; i < p.n; i += 3) for (let j = i + 60; j < p.n - 60 + i && j < p.n; j += 3) sep = Math.min(sep, Math.hypot(p.X[i] - p.X[j], p.Z[i] - p.Z[j]));
  let kmax = 0, sl = 0; for (let i = 0; i < p.n; i++) { kmax = Math.max(kmax, Math.abs(p.K[i])); sl = Math.max(sl, Math.abs(p.Y[(i + 1) % p.n] - p.Y[i])); }
  let rad = 0; for (let i = 0; i < p.n; i++) rad = Math.max(rad, Math.abs(p.X[i]), Math.abs(p.Z[i]));
  console.log(v.id.padEnd(14), 'L', p.n, 'rovinka', p.straight, 'sep', sep.toFixed(1), 'Rmin', (1 / kmax).toFixed(1), 'sklon', sl.toFixed(2), 'okraj', (W.half - rad).toFixed(0), 'v.', (mx - mn).toFixed(0), 'str', W.trees.length, 'skaly', W.rocks.length, 'klady', W.logs.length, p.feats.map(f => f.type[0] + (f.v ? f.v.toFixed(0) : '')).join(' '), (Date.now() - t) + 'ms');
  if (out) writeFileSync(`${out}/${v.id}.ppm`, Buffer.concat([Buffer.from(`P6 ${S} ${S} 255\n`), b]));
}
