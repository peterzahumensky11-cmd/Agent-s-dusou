// Procedurálne textúry: vrstvy terénu, kôra, lístie, plagáty. Žiadne stiahnuté obrázky.
import * as THREE from 'three';
import { makeNoise, rng, lerp, sat, smooth, clamp, TAU } from './util.js';
export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: w <= 512 })]; };

export const LAYERS = 5; // tráva, hlina, lesná pôda, skala, štrk/piesok
let cache = null;
export function* terrainLayers(S) {
  if (cache && cache.S === S) return cache;
  const n = makeNoise(99), alb = new Uint8Array(S * S * 4 * LAYERS), nor = new Uint8Array(S * S * 4 * LAYERS), h = new Float32Array(S * S);
  const t = (x, y, f, o = 4) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * n.tile(x * f + i * 17, y * f + i * 31, f); f *= 2; a *= .5; } return s; };
  const tt = (x, y, f, o = 4) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * n.tile(x * f, y * f, f); f *= 2; a *= .5; } return s; };
  for (let L = 0; L < LAYERS; L++) {
    const r = rng(L * 9 + 4), col = new Float32Array(S * S * 3);
    // roztrúsené detaily: kamienky, lístie, steblá
    const stamp = new Float32Array(S * S), hue = new Float32Array(S * S), wrap = v => (v + S * 4) % S | 0, u = S / 512;
    const blob = (cx, cy, rad, ht, hu) => { const R = Math.ceil(rad); const sx = r.range(.7, 1.3), an = r() * TAU, ca = Math.cos(an), sa = Math.sin(an); for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const p = (x * ca + y * sa) * sx, q = (y * ca - x * sa) / sx, d = (p * p + q * q) / (rad * rad); if (d < 1) { const I = wrap(cy + y) * S + wrap(cx + x), v = ht * Math.sqrt(1 - d); if (v > stamp[I]) { stamp[I] = v; hue[I] = hu; } } } };
    const blade = (cx, cy, len, w, ht, hu, bend = .4) => { let a = r() * TAU; for (let i = 0; i < len; i++) { a += bend * (r() - .5) * .25; cx += Math.cos(a); cy += Math.sin(a); for (let k = 0; k < w; k++) { const I = wrap(cy + k) * S + wrap(cx), v = ht * (1 - Math.abs(i / len - .4)); if (v > stamp[I]) { stamp[I] = v; hue[I] = hu; } } } };
    if (L === 0) for (let i = 0; i < 9500; i++) blade(r() * S, r() * S, r.range(10, 34) * u, Math.max(1, 1.6 * u), r.range(.3, 1), r());
    if (L === 1) for (let i = 0; i < 4200; i++) blob(r() * S, r() * S, Math.pow(r(), 2.6) * 12 * u + 1.4, r.range(.25, .85), r());
    if (L === 2) { for (let i = 0; i < 3300; i++) blob(r() * S, r() * S, r.range(3, 9) * u, r.range(.2, .7), r()); for (let i = 0; i < 1500; i++) blade(r() * S, r() * S, r.range(8, 42) * u, Math.max(1, 1.5 * u), r.range(.4, .95), 1 + r(), .2); }
    if (L === 4) for (let i = 0; i < 5200; i++) blob(r() * S, r() * S, Math.pow(r(), 2.4) * 9 * u + 1.2, r.range(.25, .9), r());
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const a = x / S, b = y / S, I = y * S + x; let H, R, Gc, B; const lo = tt(a, b, 4, 3), hi = t(a, b, 32, 3), st = stamp[I], hu = hue[I];
      if (L === 0) { H = .25 + st * .7 + hi * .15; const k = .35 + st * .75 + lo * .18; R = lerp(.55, .74, hu) * k; Gc = lerp(.62, .68, hu) * k; B = lerp(.38, .42, hu) * k; }
      else if (L === 1) { const clod = tt(a, b, 14, 5); H = .45 + clod * .6 + hi * .16 + st * .4; const k = .52 + clod * .42 + hi * .22 + (st ? st * .30 - .04 : -.05); R = Gc = B = k; if (st) { R = lerp(k, .62, .25); B = lerp(k, .66, .25); } }
      else if (L === 2) { H = .3 + st * .6 + lo * .2 + hi * .1; const k = .34 + st * .5 + lo * .2; if (hu > 1) { R = k * .9; Gc = k * .78; B = k * .58; } else { R = lerp(.74, .5, hu) * k * 1.4; Gc = lerp(.52, .5, hu) * k * 1.3; B = lerp(.3, .3, hu) * k * 1.2; } }
      else if (L === 3) { const cr = 1 - Math.abs(tt(a + lo * .06, b + hi * .01, 5, 5)) * 2.1, st2 = tt(a * 1, b, 3, 6); H = .5 + st2 * .6 - smooth(.86, 1, cr) * .4 + hi * .1; const k = .55 + st2 * .42 - smooth(.88, 1, cr) * .3 + hi * .14; R = k * 1.02; Gc = k; B = k * .96; }
      else { H = .3 + st * .7 + hi * .1; const k = .46 + st * .3 + (hu - .5) * .16 * (st > 0) + lo * .12 + hi * .1; R = k * 1.03; Gc = k; B = k * .95; }
      h[I] = H; col[I * 3] = R; col[I * 3 + 1] = Gc; col[I * 3 + 2] = B;
    }
    const str = [2.2, 3.2, 2.6, 4.5, 2.6][L] * u * 2; const o = S * S * 4 * L;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const I = y * S + x, J = o + I * 4, hx = (h[y * S + (x + 1) % S] - h[y * S + (x + S - 1) % S]) * str, hy = (h[((y + 1) % S) * S + x] - h[((y + S - 1) % S) * S + x]) * str, l = 1 / Math.sqrt(1 + hx * hx + hy * hy);
      const ao = clamp(.62 + h[I] * .5, .4, 1); for (let k = 0; k < 3; k++) alb[J + k] = clamp(Math.pow(clamp(col[I * 3 + k], 0, 1), 1) * 255, 0, 255); alb[J + 3] = clamp(h[I], 0, 1) * 255; nor[J] = (-hx * l * .5 + .5) * 255; nor[J + 1] = (-hy * l * .5 + .5) * 255; nor[J + 2] = ao * 255; nor[J + 3] = 255;
    }
    yield ['Miešam povrchy', .72 + .02 * L];
  }
  const mk = (d, srgb) => { const x = new THREE.DataArrayTexture(d, S, S, LAYERS); x.format = THREE.RGBAFormat; x.wrapS = x.wrapT = THREE.RepeatWrapping; x.minFilter = THREE.LinearMipmapLinearFilter; x.magFilter = THREE.LinearFilter; x.generateMipmaps = true; x.anisotropy = 8; if (srgb) x.colorSpace = THREE.SRGBColorSpace; x.needsUpdate = true; return x; };
  return cache = { S, alb: mk(alb, true), nor: mk(nor, false) };
}

export function tex(c, o = {}) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }

/* Atlas stromu 512×512: vľavo (0–384) vetva/lístie s priehľadnosťou, vpravo (400–512) kôra. */
export function treeTex(kind) {
  const [c, g] = canvas(512, 512), r = rng(kind.length * 7 + kind.charCodeAt(0)); const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;
  const bark = { birch: ['#d9d6cf', '#3a3733'], palm: ['#8a755c', '#5a4936'], pine: ['#a87a5a', '#6b4c38'], eucalypt: ['#b9a994', '#7b6a58'], cactus: ['#5f7a45', '#3f5a30'], poplar: ['#8b8678', '#4e4a40'] }[kind] || ['#857361', '#4a3d32'];
  g.fillStyle = bark[0]; g.fillRect(396, 0, 116, 512); for (let i = 0; i < 700; i++) { g.fillStyle = bark[1]; g.globalAlpha = r.range(.1, .5); if (kind === 'birch' || kind === 'palm') g.fillRect(396 + r() * 116, r() * 512, r.range(8, 46), kind === 'palm' ? 3 : r.range(1, 6)); else g.fillRect(396 + r() * 116, r() * 512, r.range(1, 4), r.range(12, 70)); } g.globalAlpha = 1;
  const spruce = kind.endsWith('spruce'), snow = kind === 'snowspruce';
  if (spruce) { // vetva: stonka zľava doprava, ihličie a bočné vetvičky
    const twig = (x, y, a, len, w, d) => { g.strokeStyle = '#4a3626'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len; g.lineTo(ex, ey); g.stroke(); const n = len / 1.5; for (let i = 0; i < n; i++) { const t = i / n, px = lerp(x, ex, t), py = lerp(y, ey, t); for (const s of [-1, 1]) { const q = a + s * r.range(.5, 1.05), l = r.range(9, 15) * (1 - t * .35), li = r.range(24, 44) + (snow && r() < .5 ? 50 : 0); g.strokeStyle = snow && li > 60 ? hsl(205, 20, li + 12) : hsl(r.range(98, 128), r.range(20, 34), li); g.lineWidth = r.range(1.5, 2.6); g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(q) * l, py + Math.sin(q) * l); g.stroke(); } } if (d) { const m = Math.floor(len / 17); for (let i = 1; i < m; i++) { const t = i / m, s = i % 2 ? 1 : -1; twig(lerp(x, ex, t), lerp(y, ey, t), a + s * r.range(.55, .85), len * (1 - t) * .55 + 18, w * .5, 0); } } };
    twig(6, 256, 0, 350, 8, 1); if (snow) { g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(240,246,252,${r.range(.3, .85)})`; g.beginPath(); g.ellipse(r() * 380, 256 + (r() - .5) * 280, r.range(6, 22), r.range(3, 9), r() * 3, 0, TAU); g.fill(); } g.globalCompositeOperation = 'source-over'; }
  } else if (kind === 'palm') { g.strokeStyle = '#7d8a3a'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, 256); g.lineTo(380, 256); g.stroke(); for (let i = 0; i < 86; i++) for (const s of [-1, 1]) { const x = 8 + i * 4.3, l = 200 * Math.pow(Math.sin(Math.PI * (.12 + i / 100)), .6), a = s * lerp(1.15, .5, i / 86); g.strokeStyle = hsl(r.range(72, 100), r.range(38, 55), r.range(22, 40)); g.lineWidth = r.range(4, 7); g.beginPath(); g.moveTo(x, 256); g.quadraticCurveTo(x + Math.cos(a) * l * .5, 256 + Math.sin(a) * l * .55, x + Math.cos(a) * l, 256 + Math.sin(a) * l + 8); g.stroke(); } }
  else if (kind === 'cactus') { g.fillStyle = '#5f7a45'; g.fillRect(0, 0, 384, 512); }
  else { // zhluk listov
    const P = { beech: [72, 100, 34, 50, 30, 54], birch: [62, 86, 38, 52, 36, 58], beech2: [42, 62, 50, 66, 36, 56], maple: [8, 38, 60, 80, 38, 56], eucalypt: [84, 122, 14, 26, 36, 54], pine: [84, 112, 22, 34, 27, 46], poplar: [70, 94, 34, 48, 32, 54], cypress: [92, 122, 22, 34, 20, 38], bush: [62, 94, 22, 38, 29, 50] }[kind] || [80, 110, 30, 50, 20, 42];
    for (let i = 0; i < 16; i++) { g.strokeStyle = '#4b3a2b'; g.lineWidth = r.range(1.5, 4); g.beginPath(); g.moveTo(192, 256); const a = r() * TAU; g.quadraticCurveTo(192 + Math.cos(a) * 70, 256 + Math.sin(a) * 90, 192 + Math.cos(a + .3) * 150, 256 + Math.sin(a + .3) * 190); g.stroke(); }
    const n = kind === 'pine' ? 400 : 430; for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.pow(r(), .55), x = 192 + Math.cos(a) * d * 172, y = 256 + Math.sin(a) * d * 232, L = lerp(P[4], P[5], r()) * lerp(.65, 1.1, i / n); g.save(); g.translate(x, y); g.rotate(r() * TAU); g.fillStyle = hsl(r.range(P[0], P[1]), r.range(P[2], P[3]), L);
      if (kind === 'pine' || kind === 'cypress') { g.strokeStyle = g.fillStyle; g.lineWidth = 2; for (let k = 0; k < 11; k++) { const q = (k / 10 - .5) * 2.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(q) * 25, Math.sin(q) * 25); g.stroke(); } }
      else { const w = kind === 'eucalypt' ? 4 : kind === 'birch' ? 7 : 9, l = kind === 'eucalypt' ? 19 : kind === 'birch' ? 11 : 15; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -w, l, 0); g.quadraticCurveTo(0, w, -l, 0); g.fill(); g.strokeStyle = 'rgba(0,0,0,.16)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke(); } g.restore(); }
  }
  // farba okrajov, aby mipmapy netmavli
  const im = g.getImageData(0, 0, 384, 512), d = im.data; let R = 0, Gg = 0, B = 0, k = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { R += d[i]; Gg += d[i + 1]; B += d[i + 2]; k++; } if (k) for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 8) { d[i] = R / k; d[i + 1] = Gg / k; d[i + 2] = B / k; d[i + 3] = 0; }
  const D = new THREE.DataTexture(new Uint8Array(512 * 512 * 4), 512, 512), F = g.getImageData(0, 0, 512, 512).data, o = D.image.data; for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) { const s = (y * 512 + x) * 4, t = ((511 - y) * 512 + x) * 4, z = x < 384 ? d : F, q = x < 384 ? (y * 384 + x) * 4 : s; o[t] = z[q]; o[t + 1] = z[q + 1]; o[t + 2] = z[q + 2]; o[t + 3] = z[q + 3]; }
  D.colorSpace = THREE.SRGBColorSpace; D.generateMipmaps = true; D.minFilter = THREE.LinearMipmapLinearFilter; D.magFilter = THREE.LinearFilter; D.anisotropy = 4; D.needsUpdate = true; return D;
}
export function softDot() { const [c, g] = canvas(64, 64), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.4, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return tex(c); }
