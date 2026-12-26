// Model motorky: rám, motor, plasty, odpruženie, kolesá. Všetko procedurálne, farby a diely podľa výbavy.
import * as THREE from 'three';
import { Mesher, V3 } from './build.js';
import { patch, G } from './gfx.js';
import { canvas, tex } from './textures.js';
import { BRANDS, model } from './data.js';
import { rng, lerp, clamp, TAU, smooth } from './util.js';

const R = (x0, y0, x1, y1) => [x0 / 1024, 1 - y1 / 1024, x1 / 1024, 1 - y0 / 1024], F = r => [r[2], r[1], r[0], r[3]];
const REG = { shR: R(0, 0, 512, 256), shL: F(R(512, 0, 1024, 256)), sdR: R(0, 256, 384, 512), sdL: F(R(384, 256, 768, 512)), front: R(768, 256, 1024, 512), fend: R(0, 512, 256, 768) };
const lum = h => { const c = new THREE.Color(h); return c.r * .3 + c.g * .59 + c.b * .11; };
export const FONT = '"Saira Condensed","Arial Narrow",Impact,sans-serif';

export const defaultLook = b => { const m = model(b), B = BRANDS[m.brand]; return B ? { c1: B.c1, c2: B.c2, c3: B.c3, frame: B.frame, rim: B.rim, style: 0, plate: '#f6f6f4', num: 74 } : { c1: m.c1, c2: m.c2, c3: '#f3f3f3', frame: '#22252b', rim: '#16161a', style: 0, plate: '#f6f6f4', num: 74 }; };

export function graphics(L, name, S = 1024) {
  const [c, g] = canvas(S, S); g.scale(S / 1024, S / 1024); g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 1024);
  const word = (t, x, y, w, h, col, al = 'center', skew = -.18) => { g.save(); g.translate(x, y); g.transform(1, 0, skew, 1, 0, 0); g.fillStyle = col; g.textAlign = al; g.textBaseline = 'middle'; g.font = `800 ${h}px ${FONT}`; const k = Math.min(1, w / g.measureText(t).width); g.scale(k, 1); g.fillText(t, 0, 0); g.restore(); };
  const design = (ox, oy, w, h, dir, small) => { // dir: 1 = predok vpravo
    g.save(); g.beginPath(); g.rect(ox, oy, w, h); g.clip(); g.translate(dir > 0 ? ox : ox + w, oy); g.scale(dir, 1); g.fillStyle = L.c1; g.fillRect(0, 0, w, h); const P = (col, ...p) => { g.fillStyle = col; g.beginPath(); g.moveTo(p[0] * w, p[1] * h); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i] * w, p[i + 1] * h); g.fill(); };
    if (L.style === 0) { P(L.c2, 0, .55, .55, .62, 1, .2, 1, .42, .6, .82, 0, .8); P(L.c3, 0, .50, .54, .57, 1, .12, 1, .17, .55, .62, 0, .55); }
    else if (L.style === 1) { P(L.c2, 0, 0, .34, 0, .62, 1, 0, 1); P(L.c3, .36, 0, .42, 0, .70, 1, .64, 1); P(L.c3, .46, 0, .48, 0, .76, 1, .74, 1); }
    else if (L.style === 2) { for (let i = 0; i < 7; i++) P(i % 2 ? L.c3 : L.c2, i * .16 - .12, 1, i * .16 - .04, 1, i * .16 + .16, 0, i * .16 + .10, 0); P(L.c1, 0, .28, 1, .28, 1, .74, 0, .74); }
    else if (L.style === 3) { P(L.c2, 0, .62, 1, .3, 1, 1, 0, 1); for (let i = 0; i < 40; i++) { g.fillStyle = i % 3 ? L.c2 : L.c3; g.beginPath(); g.arc((i * .618 % 1) * w, (.5 + (i * .37 % 1) * .24 - ((i * .618 % 1) - .5) * .3) * h, 3 + i % 6 * 2.4, 0, TAU); g.fill(); } }
    else { P(L.c3, 0, 0, 1, 0, 1, .5, 0, .5); P(L.c2, 0, .46, 1, .46, 1, .56, 0, .56); }
    g.restore();
  };
  const on = lum(L.c1) > .45 ? '#111' : '#fff';
  design(0, 0, 512, 256, 1); design(512, 0, 512, 256, -1); word(name, 262, L.style === 0 ? 74 : 128, 360, 104, L.style === 4 ? (lum(L.c3) > .45 ? '#111' : '#fff') : on); word(name, 762, L.style === 0 ? 74 : 128, 360, 104, L.style === 4 ? (lum(L.c3) > .45 ? '#111' : '#fff') : on);
  const pn = lum(L.plate) > .4 ? '#0c0c0e' : '#fff'; for (const [x, d] of [[0, 1], [384, -1]]) { design(x, 256, 384, 256, d); g.save(); g.fillStyle = L.plate; g.beginPath(); g.roundRect(x + 52, 270, 280, 206, 34); g.fill(); g.restore(); word(String(L.num), x + 192, 378, 220, 196, pn, 'center', -.1); word((L.team || 'BLATO RACING').toUpperCase(), x + 192, 494, 220, 26, on); }
  g.fillStyle = L.plate; g.fillRect(768, 256, 256, 256); word(String(L.num), 896, 392, 190, 176, pn, 'center', 0); g.fillStyle = L.c1; g.fillRect(768, 256, 256, 32); word(name, 896, 273, 200, 30, on, 'center', 0);
  g.fillStyle = L.c1; g.fillRect(0, 512, 256, 256); g.save(); g.translate(128, 640); g.rotate(-Math.PI / 2); word(name, 0, 0, 190, 70, on, 'center', 0); g.restore();
  g.fillStyle = '#fff'; g.fillRect(0, 940, 90, 84); return tex(c);
}

/* ---------- blato ako vrstva v materiáli ---------- */
export class Mud {
  constructor(seed = 1) { this.S = 96; this.d = new Uint8Array(this.S * this.S); this.t = new THREE.DataTexture(this.d, this.S, this.S, THREE.RedFormat); this.t.minFilter = this.t.magFilter = THREE.LinearFilter; this.t.needsUpdate = true; this.r = rng(seed); }
  splat(z, y, side, rad, a) { const S = this.S, H = S / 2, cx = (z / 2.4 + .5) * S, cy = clamp((y + .85) / 1.75, 0, 1) * H, R = rad / 2.4 * S; for (let j = Math.max(0, Math.floor(cy - R)); j <= Math.min(H - 1, cy + R); j++) for (let i = Math.max(0, Math.floor(cx - R)); i <= Math.min(S - 1, cx + R); i++) { const q = 1 - ((i - cx) ** 2 + (j - cy) ** 2) / (R * R); if (q > 0) { const I = (j + (side > 0 ? H : 0)) * S + i; this.d[I] = clamp(this.d[I] + a * q * 255, 0, 255); } } this.t.needsUpdate = true; }
  add(n) { for (let k = 0; k < n; k++) { const r = this.r, low = Math.pow(r(), 1.5); this.splat(r.range(-1.1, 1.1), -.8 + low * 1.35, r.sign(), r.range(.05, .2), r.range(.08, .3)); } }
  fill(v) { this.d.fill(0); this.add(Math.round(v * 420)); }
  get level() { let s = 0; for (let i = 0; i < this.d.length; i += 5) s += this.d[i]; return s / (this.d.length / 5) / 255; }
}
const zero = new Mud();
export function machineMat(map, mud, key = 'mach') {
  const U = { uInv: { value: new THREE.Matrix4() }, uMud: { value: (mud || zero).t }, uMudA: { value: 0 }, uMudC: { value: new THREE.Color('#5e4530') }, uGloss: { value: 0 }, uGlow: { value: 1 } };
  const m = patch(new THREE.MeshStandardMaterial({ map, vertexColors: true, envMapIntensity: 1 }), { key, uniforms: U, vPars: 'attribute vec3 mrs; varying vec3 vMrs;', vEnd: 'vMrs=mrs;', fLight: key === 'machG' ? '//' : undefined,
    fPars: `varying vec3 vMrs; uniform mat4 uInv; uniform sampler2D uMud; uniform float uMudA,uGloss,uGlow; uniform vec3 uMudC; float gM; float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));} float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`,
    fColor: `vec3 lp=(uInv*vec4(vWPos,1.)).xyz; float mu=texture2D(uMud,vec2(lp.z/2.4+.5,clamp((lp.y+.85)/1.75,.01,.985)*.5+(lp.x>0.?.5:0.))).r; mu=clamp(mu+uMudA*clamp(1.15-(lp.y+.8)*.62,.12,1.),0.,1.); float nz=n3(lp*9.)*.5+n3(lp*27.)*.32+n3(lp*85.)*.18; float dust=mu*.55*(1.-step(1.5,vMrs.z)); gM=mu<.01?0.:smoothstep(.0,.12,nz-(1.-mu*.92))*(1.-step(1.5,vMrs.z)); diffuseColor.rgb=mix(diffuseColor.rgb,uMudC*1.15,dust*.55); diffuseColor.rgb=mix(diffuseColor.rgb,uMudC*(.55+.7*nz),gM);`,
    fRough: 'roughnessFactor=mix(mix(vMrs.x,.85,dust),mix(.95,.5,uGloss),gM);', fMetal: 'metalnessFactor=mix(vMrs.y,0.,max(gM,dust*.6));', fOut: 'if(vMrs.z>1.5) outgoingLight+=diffuseColor.rgb*2.2*uGlow;' });
  m.userData.U = U; return m;
}

/* ---------- kolesá ---------- */
function wheel(front, look, U, hi, enduro, soft) {
  const m = new Mesher(), RR = .35, r = rng(3), tw = front ? .043 : .056, tr = front ? .046 : .056, rr = RR - .012 - tr, rim = rr - tr * .55, lv = U.wheels || 0;
  m.set('#17171a', .93, 0, 1); const sec = [], n = hi ? 56 : 30, q = hi ? 12 : 8; const rows = []; for (let i = 0; i <= n; i++) { const a = i / n * TAU, row = []; for (let k = 0; k <= q; k++) { const b = lerp(-2.45, 2.45, k / q), x = Math.sin(b) * tw, d = rr + Math.cos(b) * tr; row.push([x, Math.cos(a) * d, Math.sin(a) * d]); } rows.push(row); } m.grid(rows);
  const kn = hi ? 40 : 24, kh = .017; for (let i = 0; i < kn; i++) { const a = i / kn * TAU, od = i % 2; for (const [x, w, tilt] of od ? [[-.55, .55, -.55], [.55, .55, .55]] : [[0, .72, 0], [-1.02, .3, -1.05], [1.02, .3, 1.05]]) { const b = x, X = Math.sin(b) * tw * 1.02, D = rr + Math.cos(b) * tr * 1.02; m.push(new THREE.Matrix4().makeRotationX(a)).at(X, D + kh * .35, 0, 0, 0, -tilt).bx(tw * w * 1.05, kh * 1.7, soft ? .017 : .021).pop().pop(); } }
  const rc = lv >= 4 ? '#17181c' : look.rim; m.set(rc, lv >= 4 ? .3 : .28, lv >= 4 ? .35 : .85); { const p = [[-.032, rim - .004], [-.034, rim + .012], [-.026, rim + .012], [-.022, rim - .004], [-.012, rim - .012], [.012, rim - .012], [.022, rim - .004], [.026, rim + .012], [.034, rim + .012], [.032, rim - .004], [.02, rim - .013], [-.02, rim - .013], [-.032, rim - .004]], rw = []; for (let i = 0; i <= n; i++) { const a = i / n * TAU; rw.push(p.map(([x, d]) => [x * (front ? .85 : 1.1), Math.cos(a) * d, Math.sin(a) * d])); } m.grid(rw, null, false, false); m.grid(rw.map(q => q.slice().reverse())); }
  m.set(lv >= 3 ? look.c1 : lv >= 2 ? '#c79a2c' : '#a7abb2', .3, .9).cyl(.026, .026, front ? .11 : .15, 18, 'x'); for (const s of [-1, 1]) m.at(s * (front ? .04 : .055), 0, 0).cyl(.045, .045, .008, 20, 'x').pop(); m.set('#c9ccd2', .25, 1).cyl(.011, .011, front ? .19 : .24, 12, 'x');
  m.set(lv >= 1 ? '#e4e6ea' : '#aeb2b9', .28, 1); const sp = hi ? 36 : 18; for (let i = 0; i < sp; i++) { const s = i % 2 ? 1 : -1, t = (i >> 1) % 2 ? 1 : -1, a = i / sp * TAU, b = a + t * .42, x0 = s * (front ? .04 : .055), p0 = V3(x0, Math.cos(b) * .043, Math.sin(b) * .043), p1 = V3(s * .008, Math.cos(a) * (rim - .01), Math.sin(a) * (rim - .01)), d = p1.clone().sub(p0), g = new THREE.CylinderGeometry(.0021, .0021, d.length(), hi ? 6 : 3, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.clone().normalize())); g.translate(...p0.add(p1).multiplyScalar(.5)); m.geo(g); }
  // brzdový kotúč (vľavo predok, vpravo zadok), rozeta vľavo vzadu
  const bl = U.brakes || 0, dr = front ? lerp(.125, .15, bl / 4) : .11, dx = front ? .062 : -.07; m.set(bl >= 3 ? '#8d9097' : '#c6c9cf', .28, 1); const ring = (x, a, b, w, teeth) => { const N = hi ? 72 : 32, rw = []; for (let i = 0; i <= N; i++) { const t = i / N * TAU, wv = teeth ? (i % 2 ? .004 : -.004) : Math.sin(t * 9) * .0035, A = b + wv; rw.push([[x - w, a, t], [x - w, A, t], [x + w, A, t], [x + w, a, t], [x - w, a, t]].map(([q, d, e]) => [q, Math.cos(e) * d, Math.sin(e) * d])); } m.grid(rw); m.grid(rw.map(q => q.slice().reverse())); }; ring(dx, dr * .74, dr, .0016); m.set(bl >= 2 ? look.c1 : '#2b2c30', .4, .7); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; m.push(new THREE.Matrix4().makeRotationX(a)).at(dx, dr * .5, 0, .35).box(.004, dr * .62, .014, .002).pop().pop(); }
  if (hi) { m.set('#101114', .8, .2); for (let i = 0; i < 30; i++) { const a = i / 30 * TAU, d = dr * (i % 3 === 0 ? .8 : i % 3 === 1 ? .87 : .94); m.at(dx, Math.cos(a) * d, Math.sin(a) * d).cyl(.0036, .0036, .0044, 7, 'x').pop(); } }
  if (!front) { m.set((U.gearbox || 0) >= 2 ? look.c1 : '#b9bcc3', .35, .9); ring(.078, .085, .112, .0024, 1); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; m.push(new THREE.Matrix4().makeRotationX(a)).at(.078, .068, 0).box(.005, .05, .02, .002).pop().pop(); } }
  return m.build();
}

const AX = V3(0, .67, -.335).normalize(); // os vidlice
export class BikeModel {
  constructor(bike, o = {}) {
    this.o = o; const M = this.M = model(bike.model), L = this.look = { ...defaultLook(bike.model), ...bike.look }, U = bike.upg || {}, hi = o.hi !== false, en = M.type === 'en'; this.root = new THREE.Group(); this.mud = o.mud || null;
    this.map = graphics(L, BRANDS[M.brand].name, hi ? 1024 : 512); this.mat = machineMat(this.map, this.mud, o.garage ? 'machG' : 'mach'); const mesh = (g, p) => { const q = new THREE.Mesh(g, this.mat); q.castShadow = q.receiveShadow = true; p.add(q); return q; };
    const grp = (p, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };
    this.body = grp(this.root, 0, -.72, 0); mesh(this.chassis(L, U, hi, en, M), this.body);
    this.steer = grp(this.body, 0, .99, .39); this.steer.quaternion.setFromUnitVectors(V3(0, 1, 0), AX); this.turn = grp(this.steer, 0, 0, 0); mesh(this.front(L, U, hi, en, M), this.turn);
    this.lower = grp(this.turn, 0, 0, 0); mesh(this.forkLower(L, U, hi, en), this.lower); this.fw = grp(this.lower, 0, -.7415, .0052); this.fwi = grp(this.fw, 0, 0, 0); this.fw.quaternion.copy(this.steer.quaternion).invert(); mesh(wheel(true, L, U, hi, en), this.fwi);
    this.swing = grp(this.body, 0, .42, -.13); mesh(this.swingarm(L, U, hi), this.swing); this.rw = grp(this.swing, 0, -.07, -.61); mesh(wheel(false, L, U, hi, en), this.rw);
    this.pose({ sus: [.07, .07], steer: 0, wrot: [0, 0] });
  }
  pose(s) { const f = clamp(s.sus[1] - .07, -.09, .26), r = s.sus[0] - .07; this.lower.position.y = f * 1.1; this.turn.rotation.y = -s.steer * .42; this.swing.rotation.x = -Math.asin(clamp(r / .61, -.4, .55)) * -1; this.fwi.rotation.x = s.wrot[1] % TAU; this.rw.rotation.x = s.wrot[0] % TAU; }
  sync() { this.root.updateMatrixWorld(); this.mat.userData.U.uInv.value.copy(this.root.matrixWorld).invert(); }
  chassis(L, U, hi, en, M) {
    const m = new Mesher(), two = M.two || M.cls === 125, q = hi ? 1 : .55, S = n => Math.max(6, Math.round(n * q));
    // rám
    m.set(L.frame, .38, .55); const alu = !/KTM|GasGas|Husq|Beta/.test(M.brand); for (const s of [1, -1]) {
      m.tube([[s * .03, .955, .372], [s * .075, .87, .27], [s * .118, .72, .08], [s * .118, .56, -.08], [s * .098, .42, -.13], [s * .085, .30, -.12]], alu ? [.026, .034, .036, .034, .03, .024] : [.019, .021, .021, .021, .024, .019], S(26), S(12));
      m.tube([[s * .012, .80, .385], [s * .035, .55, .335], [s * .07, .33, .27], [s * .085, .255, .16], [s * .085, .25, -.02], [s * .085, .30, -.12]], .0165, S(26), S(10)); m.tube([[s * .03, .90, .36], [s * .06, .70, .30]], .012, 6, 8);
      m.set(alu ? '#b4b8bf' : '#2a2c31', .45, .7).tube([[s * .07, .80, -.02], [s * .07, .87, -.3], [s * .06, .945, -.62]], .0125, 12, 8).tube([[s * .1, .52, -.13], [s * .085, .70, -.3], [s * .07, .90, -.48]], .011, 10, 8); m.set(L.frame, .38, .55);
    }
    m.at(0, .915, .383, -.46).cyl(.036, .036, .15, S(20)).pop(); m.set('#1d1e22', .6, .3).at(0, .42, -.13).cyl(.02, .02, .25, 12, 'x').pop();
    // motor
    const eng = '#83878e', dark = '#4b4e54', mag = (U.engine || 0) >= 3 ? '#8c6a34' : '#5b5e64'; m.set(eng, .5, .75).at(0, .375, .035).loft([{ z: -.17, y: .02, w: .055, h: .05 }, { z: -.12, y: 0, w: .088, h: .095, e: 3.2 }, { z: 0, y: 0, w: .1, h: .108, e: 3.4 }, { z: .1, y: -.005, w: .096, h: .1, e: 3.2 }, { z: .17, y: -.01, w: .07, h: .07 }], S(28)).pop();
    m.set(mag, .42, .7).at(-.1, .37, -.02).cyl(.098, .102, .05, S(34), 'x').at(-.028, 0, 0).cyl(.082, .094, .016, S(34), 'x').pop().pop(); m.at(.1, .375, .09).cyl(.074, .08, .045, S(30), 'x').at(.026, 0, 0).cyl(.058, .07, .012, S(30), 'x').pop().pop(); if (hi) { m.set('#d7d9dd', .3, 1); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; m.at(-.127, .37 + Math.cos(a) * .091, -.02 + Math.sin(a) * .091).cyl(.0055, .0055, .008, 6, 'x').pop(); } for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; m.at(.125, .375 + Math.cos(a) * .069, .09 + Math.sin(a) * .069).cyl(.005, .005, .008, 6, 'x').pop(); } }
    m.set(dark, .55, .65).at(.105, .36, -.09).cyl(.045, .05, .03, S(22), 'x').pop();
    m.at(0, .565, .085, .16); m.set(eng, .5, .75).box(.135, .17, .135, .02); if (two) { m.set('#9a9da3', .45, .8); for (let i = 0; i < (hi ? 6 : 3); i++) m.at(0, -.05 + i * .026, 0).box(.158, .006, .16, .003).pop(); } m.set(mag, .45, .65).at(0, two ? .11 : .13, 0).box(two ? .12 : .15, two ? .05 : .11, two ? .13 : .165, .022).pop(); if (!two) { m.set((U.engine || 0) >= 2 ? '#c4452a' : '#35373c', .5, .4).at(0, .205, 0).box(.135, .05, .15, .02).pop(); } m.set('#16171a', .8).at(-.0, two ? .15 : .21, .0).cyl(.012, .014, .05, 10).pop(); m.pop();
    // výfuk
    const xl = U.exhaust || 0, pc = xl >= 3 ? '#9c8fae' : xl >= 1 ? '#c8c4bd' : '#8a8580', mc = xl >= 4 ? '#1b1c1f' : xl >= 3 ? '#a59fae' : '#aeb1b7'; m.set(pc, .24, 1);
    if (two) m.tube([[0, .63, .18], [0, .60, .30], [-.05, .46, .37], [-.13, .34, .27], [-.15, .36, .08], [-.135, .50, -.08], [-.12, .64, -.2], [-.12, .72, -.32]], t => [.022, .03, .048, .062, .06, .042, .024, .019, .018][Math.min(8, Math.round(t * 8))] * 1 + 0, S(54), S(16)); else m.tube([[-.01, .70, .17], [-.03, .69, .27], [-.095, .58, .31], [-.155, .52, .22], [-.158, .55, .05], [-.135, .63, -.1], [-.125, .69, -.24], [-.125, .735, -.36]], [.02, .021, .022, .022, .023, .024, .025, .026], S(50), S(14));
    m.set(mc, xl >= 4 ? .35 : .3, xl >= 4 ? .3 : .95).at(-.128, .80, -.545, .20); const ml = two ? .27 : .36; m.loft([{ z: ml / 2 + .03, y: 0, w: .026, h: .026, e: 2 }, { z: ml / 2, y: 0, w: .046, h: .052, e: 3 }, { z: -ml / 2 + .02, y: 0, w: .05, h: .058, e: 3 }, { z: -ml / 2, y: 0, w: .046, h: .052, e: 3 }], S(26)); m.set(xl >= 2 ? '#17181b' : '#54575d', .4, .5).loft([{ z: -ml / 2 + .005, y: 0, w: .052, h: .060, e: 3 }, { z: -ml / 2 - .035, y: -.004, w: .038, h: .042, e: 2.4 }], S(24)); m.set('#050506', 1).at(0, -.004, -ml / 2 - .037).cyl(.02, .02, .004, 14, 'z').pop(); if (xl >= 1) { m.set(L.c1, .4).at(-.0, .0, 0).box(.106, .03, .1, .004).pop(); } m.pop();
    // chladiče
    for (const s of [1, -1]) { m.set('#1a1b1f', .7, .5).at(s * .115, .70, .295, -.12, s * .1).box(.075, .23, .032, .008); if (hi) { m.set('#7b7f87', .4, .9); for (let i = 0; i < 9; i++) m.at(0, -.1 + i * .025, .017).bx(.062, .004, .003).pop(); } m.pop(); m.set('#111215', .75).tube([[s * .1, .6, .3], [s * .06, .55, .27], [s * .02, .6, .18]], .011, 10, 8); }
    // tlmič
    const sl = U.susp || 0; m.set(sl >= 3 ? '#c9a23a' : '#3b3d43', .3, .8).tube([[0, .78, -.105], [0, .60, -.155]], .024, 6, 14).set('#d5d7db', .15, 1).tube([[0, .62, -.15], [0, .43, -.2]], .009, 4, 10); { const p = []; const n = 7.5; for (let i = 0; i <= n * 10; i++) { const t = i / (n * 10), a = t * n * TAU; p.push([Math.cos(a) * .034, lerp(.74, .46, t) + 0, lerp(-.115, -.192, t) + Math.sin(a) * .034]); } if (hi) m.set(sl >= 2 ? L.c1 : '#e8e8ea', .35, .25).tube(p, .0055, 150, 6, { t: .5 }); } if (sl >= 1) m.set(sl >= 3 ? '#c9a23a' : '#30323a', .35, .6).at(.062, .75, -.1).cyl(.021, .021, .1, 14).pop();
    // nádrž, sedlo
    m.set(M.type === 'en' ? '#e6e6e2' : '#22242a', .55).loft([{ z: .3, y: .80, w: .06, h: .06 }, { z: .2, y: .84, w: .1, h: .085 }, { z: .05, y: .845, w: .1, h: .075 }, { z: -.12, y: .83, w: .06, h: .05 }], S(24)); m.set('#101114', .5).at(0, .935, .215, .1).cyl(.031, .034, .028, S(20)).pop();
    m.set('#1b1c20', .88).loft([{ z: .275, y: .925, w: .032, h: .012, e: 3 }, { z: .2, y: .925, w: .05, h: .02, e: 3 }, { z: .05, y: .915, w: .066, h: .032, e: 3.2, tp: .15 }, { z: -.15, y: .917, w: .083, h: .042, e: 3.4, tp: .2 }, { z: -.38, y: .94, w: .092, h: .042, e: 3.6, tp: .18 }, { z: -.58, y: .972, w: .086, h: .030, e: 3.4, tp: .15 }, { z: -.68, y: .99, w: .07, h: .013, e: 3 }], S(30)); if (hi) { m.set(L.c1, .7).loft([{ z: -.355, y: .944, w: .0945, h: .044, e: 3.6, tp: .18 }, { z: -.36, y: .944, w: .0945, h: .044, e: 3.6, tp: .18 }], 30, { cap: false }); for (let i = 0; i < 5; i++) m.set('#2b2d33', .8).at(0, .952 + i * .004, -.06 - i * .065).box(.115, .006, .012, .003).pop(); }
    // plasty: spojlery, bočné panely, zadný blatník
    const W = '#ffffff', gl = .32; m.set(W, gl); m.plate([[-.10, .80], [.02, .875], [.18, .895], [.33, .865], [.43, .80], [.44, .73], [.36, .62], [.27, .53], [.21, .535], [.17, .64], [.06, .735], [-.07, .755]], .0035, (z, y) => .085 + .095 * smooth(-.12, .3, z) - .02 * smooth(.3, .46, z) - .055 * smooth(.80, .91, y) + .012 * Math.sin(z * 11 + y * 9), { uv: REG.shR, uvL: REG.shL, step: hi ? .03 : .06 });
    m.plate([[-.60, .905], [-.40, .875], [-.18, .845], [-.07, .80], [-.085, .70], [-.16, .605], [-.27, .60], [-.40, .67], [-.54, .80]], .0035, (z, y) => .105 + .035 * smooth(.62, .74, y) - .035 * smooth(.80, .92, y) - .03 * smooth(-.45, -.62, z) + .012, { uv: REG.sdR, uvL: REG.sdL, step: hi ? .03 : .06 });
    const fend = (zs, w0) => { const rows = []; for (const [z, y, w, d] of zs) { const r = []; for (let i = 0; i <= 12; i++) { const t = i / 6 - 1; r.push([-t * w, y - d * Math.pow(Math.abs(t), 2.6) + .006 * Math.cos(t * 9), z]); } rows.push(r); } return rows; };
    m.set('#ffffff', gl).grid(fend([[-1.06, 1.045, .055, .012], [-1.0, 1.035, .078, .026], [-.88, 1.012, .09, .04], [-.72, .99, .094, .052], [-.56, .965, .096, .06], [-.42, .94, .094, .06]]), REG.fend, false, true);
    if (en) { m.set('#c61a1f', .25, 0, 2).at(0, .985, -1.04, .5).box(.08, .03, .014, .006).pop(); m.set('#24262b', .6).at(0, .90, -.98, -.5).box(.13, .15, .004, .002).pop(); }
    // stupačky, páky, kryt motora
    for (const s of [1, -1]) { m.set((U.gearbox || 0) >= 3 ? '#c9a23a' : '#8d9198', .45, .9).at(s * .195, .378, -.085).box(.1, .014, .05, .004); for (let i = 0; i < (hi ? 6 : 0); i++) for (const z of [-.021, .021]) m.at(-.04 + i * .016, .011, z).bx(.006, .01, .006).pop(); m.pop(); m.set('#2a2c31', .5, .6).tube([[s * .1, .40, -.10], [s * .15, .385, -.09]], .012, 4, 8); }
    m.set('#b9bcc3', .3, 1).tube([[.115, .345, .0], [.135, .35, .06], [.14, .365, .125]], .007, 8, 8).at(.155, .368, .128).cyl(.008, .008, .035, 8, 'x').pop().tube([[-.115, .33, -.06], [-.145, .325, .04], [-.15, .335, .1]], .007, 8, 8).at(-.16, .337, .105).box(.034, .009, .024, .003).pop(); m.set(en || (U.engine || 0) >= 1 ? '#1d1e22' : '#6c7077', .5, .3).loft([{ z: .3, y: .36, w: .06, h: .05, e: 3 }, { z: .24, y: .285, w: .095, h: .03, e: 4 }, { z: 0, y: .247, w: .1, h: .014, e: 4 }, { z: -.12, y: .262, w: .09, h: .012, e: 4 }], S(20));
    // reťaz (horná a dolná vetva), airbox, káble
    m.set('#6d6f74', .4, .9); for (const [a, b] of [[[.078, .405, -.1], [.078, .462, -.74]], [[.078, .315, -.1], [.078, .24, -.74]]]) { const n = hi ? 34 : 1; for (let i = 0; i < n; i++) { const t = (i + .5) / n; m.at(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), Math.atan2(b[1] - a[1], .64)).bx(i % 2 ? .009 : .013, .011, .64 / n * (hi ? .85 : 1)).pop(); } }
    m.set('#16171a', .8).loft([{ z: -.12, y: .74, w: .06, h: .06, e: 3 }, { z: -.3, y: .77, w: .085, h: .085, e: 4 }, { z: -.5, y: .85, w: .07, h: .05, e: 4 }], S(20)); return m.build();
  }
  front(L, U, hi, en, M) { // priestor vidlice: y pozdĺž osi, z dopredu kolmo
    const m = new Mesher(), S = n => hi ? n : Math.round(n * .6), sl = U.susp || 0, fx = .098; for (const s of [1, -1]) { m.set(sl >= 4 ? '#1c1d21' : sl >= 2 ? '#c7a03a' : '#aeb2b8', .25, .9).at(s * fx, -.16, 0).cyl(.0275, .0255, .44, S(22)).pop(); m.set(sl >= 3 ? '#2456c9' : '#d9dade', .3, .9).at(s * fx, .068, 0).cyl(.022, .026, .02, S(18)).pop(); }
    m.set(sl >= 3 ? L.c1 : '#8b8f96', .4, .8); for (const y of [.035, -.13]) { m.at(0, y, -.012).box(.17, .03, .06, .012).pop(); for (const s of [1, -1]) m.at(s * fx, y, 0).cyl(.037, .037, .034, S(20)).pop(); }
    // riadidlá
    const iq = new THREE.Quaternion().setFromUnitVectors(AX, V3(0, 1, 0)), P = (x, y, z) => { const v = V3(x, y - .99, z - .39).applyQuaternion(iq); return [v.x, v.y, v.z]; }; this.gripL = V3(...P(.355, 1.155, .262)); const bar = [[.41, 1.162, .245], [.27, 1.15, .285], [.17, 1.105, .345], [.08, 1.09, .352], [0, 1.09, .352], [-.08, 1.09, .352], [-.17, 1.105, .345], [-.27, 1.15, .285], [-.41, 1.162, .245]].map(p => P(...p));
    m.set('#1a1b1f', .35, .7).tube(bar, .0135, 44, S(12)); m.set('#8b8f96', .4, .8); for (const s of [1, -1]) m.at(...P(s * .04, 1.06, .362)).box(.03, .06, .034, .008).pop(); m.set(L.c1, .8).at(...P(0, 1.128, .335), .3).box(.2, .042, .05, .018).pop(); for (const s of [1, -1]) { m.set('#1b1b1f', .95).tube([P(s * .295, 1.153, .278), P(s * .415, 1.163, .243)], .0175, 6, S(14)); m.set('#26272c', .5, .3).tube([P(s * .27, 1.15, .287), P(s * .3, 1.153, .277)], .021, 3, 12); m.set('#b9bcc3', .3, 1).tube([P(s * .262, 1.145, .3), P(s * .31, 1.143, .335), P(s * .40, 1.148, .30)], [.008, .0065, .006], 14, 8); if (en) { const h = [[.275, 1.15, .345], [.33, 1.15, .355], [.4, 1.153, .335], [.432, 1.158, .275]], rw = []; for (const [x, y, z] of h) rw.push([-.055, -.02, .02, .05].map((d, i) => P(s * x, y + d, z - Math.abs(i - 1.5) * .008))); m.set(L.c1, .4).grid(s > 0 ? rw : rw.reverse(), null, false, true); } }
    m.set('#121316', .7).tube([P(.27, 1.14, .30), P(.16, 1.05, .43), P(.1, .8, .46), P(.105, .55, .62)], .0055, 24, 6).tube([P(-.27, 1.14, .30), P(-.15, 1.0, .42), P(-.09, .85, .33)], .0055, 16, 6);
    // predná tabuľka / maska so svetlom
    const pl = []; for (let j = 0; j <= 8; j++) { const t = j / 8, r = []; for (let i = 0; i <= 10; i++) { const u = i / 5 - 1, w = (en ? .115 : .118) * (1 - .35 * Math.pow(Math.abs(t - .55) * 1.9, 2.4)); r.push(P(u * w, lerp(.86, 1.105, t), lerp(.492, .418, t) - u * u * .055)); } pl.push(r); } m.set('#fff', .35).grid(pl, REG.front, false, true); if (en) { m.set('#0f1013', .3).at(...P(0, .915, .492), .0).box(.13, .085, .03, .02).pop(); m.set('#fff3d6', .1, 0, 2).at(...P(0, .915, .508)).box(.105, .06, .012, .01).pop(); }
    // predný blatník
    const f = [[1.06, .70, .032, .006], [1.0, .725, .055, .016], [.88, .755, .066, .028], [.74, .772, .070, .032], [.60, .775, .070, .03], [.48, .765, .066, .024], [.38, .735, .055, .016]].map(([z, y, w, d]) => { const r = []; for (let i = 0; i <= 12; i++) { const t = i / 6 - 1; r.push(P(-t * w, y - d * Math.pow(Math.abs(t), 2.2) + .005 * Math.cos(t * 9.4), z)); } return r; }); m.set(L.c1, .32).grid(f, null, false, true); return m.build();
  }
  forkLower(L, U, hi, en) {
    const m = new Mesher(), S = n => hi ? n : Math.round(n * .6), sl = U.susp || 0, fx = .098; for (const s of [1, -1]) { m.set(sl >= 4 ? '#2a2320' : '#dfe1e5', .1, 1).at(s * fx, -.47, 0).cyl(.0225, .0225, .38, S(20)).pop(); m.set('#4a4d53', .45, .8).at(s * fx, -.69, .002).box(.05, .12, .06, .014).pop();
      const g = []; for (let j = 0; j <= 10; j++) { const y = lerp(-.72, -.36, j / 10), r = [], w = .042 * (j > 7 ? 1.02 : 1); for (let i = 0; i <= 8; i++) { const a = lerp(-1.75, 1.75, i / 8); r.push([s * fx + -Math.sin(a) * w, y, Math.cos(a) * w * 1.05 + .004]); } g.push(r); } m.set(L.c1, .4).grid(g, null, false, true); }
    m.set('#b9bcc3', .3, 1).at(0, -.7415, .0052).cyl(.012, .012, .235, 12, 'x').pop(); const bl = U.brakes || 0; m.set(bl >= 3 ? '#c4101e' : bl >= 1 ? '#c9a23a' : '#34363c', .4, .6).at(.072, -.66, -.115, .15).box(.05, .1, .045, .012).pop(); return m.build();
  }
  swingarm(L, U, hi) { // stred = čap; os kolesa v (0,-.07,-.61)
    const m = new Mesher(), S = n => hi ? n : Math.round(n * .6); m.set('#aab0b8', .38, .85); for (const s of [1, -1]) { m.at(s * .098, 0, 0).push(new THREE.Matrix4().makeRotationX(-.115)); m.loft([{ z: .03, y: 0, w: .018, h: .035, e: 4 }, { z: -.12, y: .008, w: .016, h: .045, e: 5 }, { z: -.4, y: .002, w: .0145, h: .034, e: 5 }, { z: -.665, y: 0, w: .013, h: .026, e: 5 }], S(20)); m.pop().pop(); m.set(L.c1, .4, .6).at(s * .108, -.073, -.655).box(.022, .035, .03, .006).pop(); m.set('#aab0b8', .38, .85); } m.at(0, .01, -.13).box(.19, .06, .06, .016).pop(); m.set('#17181b', .7).at(.078, -.10, -.42).box(.03, .055, .09, .01).pop(); m.set(L.c1, .4).at(-.075, -.06, -.52).box(.03, .06, .1, .012).pop(); m.set('#34363c', .4, .7).at(-.07, .045, -.55, .5).box(.045, .05, .085, .012).pop(); return m.build();
  }
  dispose() { this.root.traverse(o => o.geometry?.dispose()); this.map.dispose(); this.mat.dispose(); }
}
