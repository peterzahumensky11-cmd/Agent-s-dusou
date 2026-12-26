// Matematika, náhoda a šum. Žiadny DOM ani Three.js – beží aj v Node testoch.
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const sat = v => v < 0 ? 0 : v > 1 ? 1 : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const wrapA = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
export const hyp = (x, z) => Math.sqrt(x * x + z * z);

export function rng(seed) {
  let s = (seed >>> 0) || 1;
  const f = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.range = (a, b) => a + (b - a) * f();
  f.int = (a, b) => Math.floor(a + (b - a + 1) * f());
  f.pick = a => a[Math.floor(f() * a.length)];
  f.sign = () => f() < .5 ? -1 : 1;
  return f;
}

// 2D gradientný šum, výstup približne -1..1. Parameter per = perióda pre dlaždicové textúry.
export function makeNoise(seed) {
  const r = rng(seed), p = new Uint8Array(512), gx = new Float32Array(256), gz = new Float32Array(256);
  for (let i = 0; i < 256; i++) { p[i] = i; const a = r() * TAU; gx[i] = Math.cos(a); gz[i] = Math.sin(a); }
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = p[i]; p[i] = p[j]; p[j] = t; }
  for (let i = 0; i < 256; i++) p[i + 256] = p[i];
  const n = (x, z) => {
    const X = Math.floor(x), Z = Math.floor(z), fx = x - X, fz = z - Z;
    const x0 = X & 255, x1 = (X + 1) & 255, z0 = Z & 255, z1 = (Z + 1) & 255;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
    const a = p[p[x0] + z0], b = p[p[x1] + z0], c = p[p[x0] + z1], d = p[p[x1] + z1];
    const n0 = gx[a] * fx + gz[a] * fz, n1 = gx[b] * (fx - 1) + gz[b] * fz;
    const n2 = gx[c] * fx + gz[c] * (fz - 1), n3 = gx[d] * (fx - 1) + gz[d] * (fz - 1);
    const q0 = n0 + (n1 - n0) * u, q1 = n2 + (n3 - n2) * u;
    return (q0 + (q1 - q0) * v) * 1.5;
  };
  n.tile = (x, z, per) => {
    const X = Math.floor(x), Z = Math.floor(z), fx = x - X, fz = z - Z, m = a => ((a % per) + per) % per;
    const x0 = m(X) & 255, x1 = m(X + 1) & 255, z0 = m(Z) & 255, z1 = m(Z + 1) & 255;
    const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
    const a = p[p[x0] + z0], b = p[p[x1] + z0], c = p[p[x0] + z1], d = p[p[x1] + z1];
    const q0 = lerp(gx[a] * fx + gz[a] * fz, gx[b] * (fx - 1) + gz[b] * fz, u);
    const q1 = lerp(gx[c] * fx + gz[c] * (fz - 1), gx[d] * (fx - 1) + gz[d] * (fz - 1), u);
    return (q0 + (q1 - q0) * v) * 1.5;
  };
  n.fbm = (x, z, o) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * n(x, z); const t = x * 1.6 + z * 1.2; z = z * 1.6 - x * 1.2; x = t; a *= .5; } return s; };
  n.ridge = (x, z, o) => { let s = 0, a = .5, w = 1; for (let i = 0; i < o; i++) { let v = 1 - Math.abs(n(x, z)); v *= v * w; w = sat(v * 1.6); s += a * v; const t = x * 1.6 + z * 1.2; z = z * 1.6 - x * 1.2; x = t; a *= .5; } return s; };
  return n;
}

export const money = v => Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + '\u00a0€';
export const fmtTime = t => { if (t == null || !isFinite(t)) return '–'; const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2).replace('.', ','); };
export const fmtGap = t => '+' + (t >= 60 ? fmtTime(t) : t.toFixed(1).replace('.', ',') + ' s');
export const hexToRgb = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
