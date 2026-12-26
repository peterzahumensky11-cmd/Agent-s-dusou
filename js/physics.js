// Fyzika motorky (odpruženie, trakcia, let, pády) a auta (4 kolesá na lúčoch). Bez DOM, krok 1/120 s.
import { clamp, sat, lerp, smooth, wrapA, hyp } from './util.js';
import { WEATHER } from './venues.js';
const G = 9.81, TURN = 1.5, // TURN: koľkonásobok trenia znesie motorka v zákrute (koľaje, klopenie, noha dole)
  OFF = [-.34, -.2, 0, .2, .34];

export const PARTS = ['engine', 'susp', 'tyres', 'brakes', 'chain', 'plastics', 'wheels'];
export const freshCond = () => Object.fromEntries(PARTS.map(p => [p, 1]));

class Vehicle {
  constructor(W, stats, cond) {
    this.W = W; this.st = stats; this.c = cond || freshCond();
    this.p = { x: 0, y: 0, z: 0 }; this.v = { x: 0, y: 0, z: 0 };
    this.yaw = 0; this.pitch = 0; this.roll = 0; this.yawR = 0; this.pitR = 0; this.rolR = 0;
    this.in = { thr: 0, brk: 0, steer: 0, lean: 0 }; this.steer = 0; this.speed = 0; this.gear = 1; this.rpm = .15; this.spin = 0;
    this.idx = -1; this.lap = 0; this.air = 0; this.crash = 0; this.ev = []; this.mud = 0; this.wet = 0; this.slide = 0; this.off = false; this.wheelie = 0; this.assist = .6;
    this.wear = 1; this.mu = WEATHER.sun.mu; this.wetness = 0; this.stat = { air: 0, maxAir: 0, top: 0, crashes: 0, dist: 0, hits: 0 }; this.surf = { mu: 1, drag: 0, off: 0 };
  }
  setWeather(w) { this.mu = WEATHER[w].mu; this.wetness = WEATHER[w].wet; }
  place(i, lat = 0, back = 0) {
    const P = this.W.path; i = (Math.round(i) + P.n * 4) % P.n;
    const x = P.X[i] - P.TZ[i] * lat, z = P.Z[i] + P.TX[i] * lat; this.placeAt(x, z, Math.atan2(P.TX[i], P.TZ[i])); this.idx = i;
  }
  placeAt(x, z, yaw) {
    this.p.x = x; this.p.z = z; this.yaw = yaw; this.v.x = this.v.y = this.v.z = 0; this.yawR = this.pitR = this.rolR = this.roll = this.steer = 0;
    const W = this.W, f = this.car ? 1.2 : .74, a = W.groundAt(x + Math.sin(yaw) * f, z + Math.cos(yaw) * f), b = W.groundAt(x - Math.sin(yaw) * f, z - Math.cos(yaw) * f);
    this.pitch = Math.atan2(a - b, 2 * f); this.p.y = (a + b) / 2 + (this.car ? .95 : .76); this.crash = 0; this.air = 0; this.idx = W.locate(x, z, -1); this.reset?.();
  }
  surface() {
    const W = this.W, d = W.trackDist(this.p.x, this.p.z), o = smooth(-.2, 1.4, d), s = this.surf, S = W.soil; this.td = d;
    s.off = o; s.mu = lerp(S.mu, S.mu * .86, o) * this.mu; s.drag = lerp(S.drag, S.drag + (W.v.disc === 'mx' ? 1.1 : .55), o) + this.wetness * .3;
    const wy = W.waterAt(this.p.x, this.p.z), dep = wy - (this.p.y - .72); this.depth = dep > 0 ? dep : 0;
    if (dep > .02) { s.drag += Math.min(3, dep * 5); s.mu *= .85; this.wet = 1; if (this.speed > 2) this.ev.push('splash'); }
  }
  engine(dt, wheelV, thr, load) {
    const g = this.st.gears, n = g.length; const r = wheelV / g[this.gear - 1];
    if (this.shiftT > 0) this.shiftT -= dt; else if (r > .97 && this.gear < n) { this.gear++; this.shiftT = .16; this.ev.push('shift'); } else if (this.gear > 1 && wheelV < g[this.gear - 2] * .62) { this.gear--; this.shiftT = .1; }
    const want = clamp(Math.max(r, .16 + thr * .32 * (this.gear === 1 ? 1 : .2)), .14, 1.06); this.rpm += (want - this.rpm) * Math.min(1, dt * 16);
    const q = clamp(this.rpm, .2, 1.05), curve = .38 + .62 * Math.sin(Math.min(1, q) * 1.75) - (q > 1 ? 2 * (q - 1) : 0);
    const P = this.st.power * 1000 * curve * (.72 + .28 * this.c.engine) * (.94 + .06 * this.c.chain) * (this.shiftT > 0 ? .35 : 1);
    return Math.min(P / Math.max(3.2, wheelV), this.st.mass * 13.5) * thr;
  }
  hurt(p, a) { this.c[p] = clamp(this.c[p] - a * this.wear, 0, 1); }
  progress() {
    const n = this.W.path.n, i = this.W.locate(this.p.x, this.p.z, this.idx); let d = i - this.idx; if (d > n / 2) { d -= n; this.lap--; } else if (d < -n / 2) { d += n; this.lap++; } this.idx = i; return d;
  }
  get dist() { return this.lap * this.W.path.n + this.idx; }
}

export class Bike extends Vehicle {
  constructor(W, st, c) { super(W, st, c); this.sus = [0, 0]; this.wrot = [0, 0]; this.susV = [0, 0]; this.con = [0, 0]; this.gn = { x: 0, y: 1, z: 0 }; this.R = .35; this.travel = .31; this.relLand = 0; }
  reset() { this.sus = [.08, .08]; }
  hold(I) { // pustené riadenie: motorka sa sama zrovná so smerom trate
    if (this.ai || !this.assist || Math.abs(I.steer) > .15 || this.surf.off > .5 || this.idx < 0 || this.vt < 3) return 0; const P = this.W.path, i = (this.idx + 3) % P.n, e = wrapA(Math.atan2(P.TX[i], P.TZ[i]) - this.yaw); return Math.abs(e) < .6 ? clamp(e * 1.6, -.5, .5) * Math.min(1, this.assist) : 0;
  }
  wheelGround(x, z, fx, fz, y) { let b = -1e9; const W = this.W; for (let k = 0; k < 5; k++) { const o = OFF[k], h = W.groundAt(x + fx * o, z + fz * o, y) + Math.sqrt(this.R * this.R - o * o); if (h > b) b = h; } return b; }
  step(dt) {
    const { p, v, W, st, c } = this, I = this.in; if (this.crash > 0) return this.stepCrash(dt);
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), sp = Math.sin(this.pitch), cp = Math.cos(this.pitch);
    const f = [sy * cp, sp, cy * cp], u = [-sy * sp, cp, -cy * sp], rx = -cy, rz = sy;
    if (I.brk > .3 && !this.ai) I.thr = 0; const m = st.mass; v.y -= G * dt; let load = 0, nx = 0, ny = 0, nz = 0, vn0 = 0; const Fz = [0, 0], wasAir = this.air;
    if ((this.tick = (this.tick | 0) + 1) % 4 === 1) this.surface();
    let pt = 0; const leanT = Math.abs(I.lean) > .05 || this.ai || this.air > 0 ? I.lean : sat(this.assist * 1.7) * ((this.slope || 0) > .22 ? -.7 : (this.slope || 0) < -.28 ? .7 : 0); this.leanS = (this.leanS || 0) + (leanT - (this.leanS || 0)) * Math.min(1, dt * 7);
    for (let i = 0; i < 2; i++) {
      const zo = i ? .74 : -.74, ex = p.x + f[0] * zo - u[0] * .44, ey = p.y + f[1] * zo - u[1] * .44, ez = p.z + f[2] * zo - u[2] * .44;
      const top = this.wheelGround(ex, ez, sy, cy, ey), x = (top - ey) / Math.max(.45, u[1]);
      if (x <= 0) { this.susV[i] = 0; this.sus[i] += (0 - this.sus[i]) * Math.min(1, dt * 14); this.con[i] = 0; continue; }
      const e = .34, hx = (W.groundAt(ex + e, ez, ey) - W.groundAt(ex - e, ez, ey)) / (2 * e), hz = (W.groundAt(ex, ez + e, ey) - W.groundAt(ex, ez - e, ey)) / (2 * e);
      const cx = clamp(hx, -1.3, 1.3), cz = clamp(hz, -1.3, 1.3), l = 1 / Math.sqrt(1 + cx * cx + cz * cz), n0 = -cx * l, n1 = l, n2 = -cz * l;
      const vx = v.x + u[0] * this.pitR * zo, vy = v.y + u[1] * this.pitR * zo, vz = v.z + u[2] * this.pitR * zo, vn = vx * n0 + vy * n1 + vz * n2;
      const q = st.susp * (.7 + .3 * c.susp), k = st.k, xx = Math.min(x, this.travel); let F = k * xx * (1 + xx * 1.6) - vn * (vn < 0 ? st.damp * q : st.damp * 1.25 * q);
      if (x > this.travel) { F += (x - this.travel) * 85000 - vn * 1500; if (x > this.travel + .12) p.y += (x - this.travel - .12) * .5; if (-vn > 3.4) this.bottom = Math.max(this.bottom || 0, -vn); }
      F = clamp(F, 0, m * 95); if (vn < vn0) vn0 = vn; Fz[i] = F; this.sus[i] = xx; this.con[i] = 1; load += F; nx += n0 * F; ny += n1 * F; nz += n2 * F;
      const a = F * dt / m; v.x += n0 * a; v.y += n1 * a; v.z += n2 * a; pt += F * zo * (n0 * u[0] + n1 * u[1] + n2 * u[2]);
    }
    const gnd = load > 0; const Ip = m * .3;
    if (gnd) {
      const l = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz); nx *= l; ny *= l; nz *= l; this.gn.x = nx; this.gn.y = ny; this.gn.z = nz;
      const slope = Math.asin(clamp(-(nx * sy + nz * cy), -1, 1)); this.slope = slope;
      if (wasAir > .3) this.land(vn0, slope, wasAir); if (this.crash > 0) return;
      this.air = 0;
      let tx = sy, ty = 0, tz = cy; const dn = tx * nx + tz * nz; tx -= nx * dn; ty -= ny * dn; tz -= nz * dn; const tl = 1 / Math.sqrt(tx * tx + ty * ty + tz * tz); tx *= tl; ty *= tl; tz *= tl;
      const sx = ny * tz - nz * ty, syy = nz * tx - nx * tz, sz = nx * ty - ny * tx; // bočný smer (vľavo)
      let vt = v.x * tx + v.y * ty + v.z * tz, vl = v.x * sx + v.y * syy + v.z * sz;
      const mu = this.surf.mu * st.grip * (.8 + .2 * c.tyres), hf = Fz[1], hr = Fz[0];
      // pohon
      let drive = 0, spin = 0; if (I.thr > .02) { let F = this.engine(dt, Math.max(Math.abs(vt), this.spin * .5), I.thr); const cap = hr > 0 ? mu * (hr * .5 + load * .5) * 1.12 * (this.ai || slope < .2 ? 1 : 1 + .3 * sat(this.assist * 1.3)) : 0; if (F > cap) { spin = clamp((F - cap) / (m * 2.2), 0, 6); F = cap * (1 - .02 * spin); } drive = hr > 0 ? F : 0; if (hr <= 0) spin = 6 * I.thr; } else { this.engine(dt, Math.abs(vt), 0); drive = -Math.min(hr * .4, m * 2.2) * Math.sign(vt) * sat(Math.abs(vt)); }
      this.spin += ((Math.abs(vt) + spin) - this.spin) * Math.min(1, dt * 12); this.slipR = spin;
      // brzdy
      let br = 0; if (I.brk > .02) { if (vt > .4) br = Math.min(I.brk * st.brake * (.55 + .45 * c.brakes) * m * 16, mu * 1.6 * (hf * .95 + hr * .8)); else if (I.thr < .1 && slope < .35) br = clamp(m * 2.6 * I.brk * sat((vt + 2.4) / 1.5), 0, 900); }
      const drag = (this.surf.drag * m * .55 * sat(Math.abs(vt) / 3) + .36 * vt * vt * (I.lean < -.5 ? .85 : 1)) * Math.sign(vt);
      vt += (drive - br - drag) * dt / m; if (Math.abs(vt) < .25 && I.thr < .05 && Math.abs(slope) < .55) vt *= .9;
      pt += drive * .62 - (br > 0 && vt > 0 ? br * .30 : 0);
      // bočná priľnavosť + zatáčanie
      const used = Math.min(1, Math.abs(drive) / (mu * load * .8 + 1)), latMu = mu * TURN * (1 - .35 * used * sat(spin / 3)), aMax = latMu * load / m, need = -vl / Math.max(dt, .035), al = clamp(need, -aMax, aMax); vl += al * dt; this.slide += (Math.min(1, Math.abs(vl) / 5) - this.slide) * Math.min(1, dt * 8);
      const vn = v.x * nx + v.y * ny + v.z * nz; v.x = tx * vt + sx * vl + nx * vn; v.y = ty * vt + syy * vl + ny * vn; v.z = tz * vt + sz * vl + nz * vn;
      const inward = (I.steer > 0 ? 1 : -1) * (nx * rx + nz * rz), latA = G * (mu * TURN * .97 + clamp(inward / Math.max(.4, ny), -.5, .9)) * clamp(load / (m * G), .35, 1.6);
      this.steer += (I.steer - this.steer) * Math.min(1, dt * 18); const sv = Math.max(Math.abs(vt), .01), kMax = Math.min(.5, 1 / (1.9 + sv * .10)), yT = -this.steer * Math.min(sv * kMax, Math.max(2, latA) / sv) * (vt < -.2 ? -1 : 1) * (1 + .35 * sat(spin / 3) * I.thr) * (1 + .3 * I.brk * sat(vt / 5)) * (hf > 0 ? 1 : .6) + this.hold(I);
      this.yawR += (yT - this.yawR) * Math.min(1, dt * 16); if (vt > 6 && spin > 1.5) this.yawR += -this.steer * spin * dt * .9;
      const eq = -Math.atan2(vt * this.yawR, G); this.roll += (clamp(eq, -1.0, 1.0) - this.roll) * Math.min(1, dt * 11); // rovnovážny náklon
      // naklonenie jazdca, obmedzenie prevrátenia cez zadné koleso
      const rel = this.pitch - slope; pt += this.leanS * (this.leanS > 0 ? 330 : 260) * sat(.4 + Math.abs(vt) / 5) + (I.thr > .6 && this.leanS > .4 && rel < .55 ? 190 : 0);
      if (rel > .3) pt -= (rel - .3) * (900 + 2600 * this.assist) + this.pitR * 60; if (rel < -.25) pt -= (rel + .25) * 2600; this.wheelie = hf <= 0 && hr > 0 && vt > 3 ? this.wheelie + dt : 0;
      this.pitR += pt / Ip * dt; this.pitR *= 1 - Math.min(1, dt * 2.2); if (hr > 0 && hf > 0 && Math.abs(vt) < 1 && I.thr < .1) this.pitR *= 1 - dt * 6;
      if (rel > 1.15 || rel < -1.05) return this.doCrash('loop');
      if (this.bottom) { const b = this.bottom; this.bottom = 0; if (b > 4) { this.ev.push('thud'); this.hurt('susp', (b - 3) * .0022); this.hurt('wheels', (b - 3) * .0016); this.shake = Math.min(1, b / 9); } }
      this.hurt('tyres', (Math.abs(al) * .000010 + spin * .000016) * dt * 10); this.hurt('brakes', br / m * dt * .00012); this.hurt('chain', drive / m * dt * .00006);
      if (this.slide > .35 || spin > 1.2) this.mud = Math.min(1, this.mud + dt * .004); this.mud = Math.min(1, this.mud + sat(vt / 12) * dt * .0035 * (W.soil.mud + this.wetness));
    } else {
      this.air += dt; this.stat.air += dt; this.stat.maxAir = Math.max(this.stat.maxAir, this.air); this.steer += (I.steer - this.steer) * Math.min(1, dt * 6);
      const vh = hyp(v.x, v.z), hd = Math.atan2(v.x, v.z), da = vh > 3 ? wrapA(this.yaw - hd) : 0;
      // let: motorka sa sama zľahka pripravuje na dopad, jazdec môže korigovať
      const t = clamp(this.tof || .5, .05, 1.2), gx = p.x + v.x * t, gz = p.z + v.z * t, e = .9, sx = v.x / (vh + .1), sz = v.z / (vh + .1); if (this.tick % 6 === 0) { let q = .05; for (; q < 2.4; q += .07) if (p.y + v.y * q - 4.9 * q * q - .7 < W.heightAt(p.x + v.x * q, p.z + v.z * q)) break; this.tof = q; this.ls = Math.atan2(W.heightAt(gx + sx * e, gz + sz * e) - W.heightAt(gx - sx * e, gz - sz * e), 2 * e); }
      const auto = clamp((this.ls || 0) + .05, -.75, .6), man = I.lean * 2.6 + (I.thr - .35) * .35 - I.brk * .9;
      this.pitR += ((man + (auto - this.pitch) * (2.6 * this.assist) * (1 - Math.abs(I.lean) * .85)) - this.pitR) * Math.min(1, dt * 5);
      if (this.air > .22) this.yawR += (-this.steer * 1.9 - da * 5.5 - this.yawR) * Math.min(1, dt * 4.5); const rt = clamp(this.steer * 1.05, -1.2, 1.2) * smooth(.05, .4, this.tof || 0); if (this.air > .22) this.roll += (rt - this.roll) * Math.min(1, dt * 5);
      this.engine(dt, this.spin, I.thr); this.spin += (I.thr * st.gears[this.gear - 1] * 1.05 + (1 - I.thr) * this.spin * .99 - this.spin) * Math.min(1, dt * 4); if (I.brk > .5) this.spin *= 1 - dt * 6; this.slipR = 0;
      const d = 1 - .0016 * hyp(vh, v.y) * dt; v.x *= d; v.z *= d; this.wheelie = 0; if (this.air > .12) this.con[0] = this.con[1] = 0;
    }
    this.pitR = clamp(this.pitR, -7, 7); this.yaw = wrapA(this.yaw + this.yawR * dt); this.pitch += this.pitR * dt; p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
    this.finishStep(dt);
  }
  finishStep(dt) {
    const { p, v, W } = this, L = W.half - 14; if (Math.abs(p.x) > L) { p.x = clamp(p.x, -L, L); v.x *= -.2; } if (Math.abs(p.z) > L) { p.z = clamp(p.z, -L, L); v.z *= -.2; }
    const vt = v.x * Math.sin(this.yaw) + v.z * Math.cos(this.yaw); this.speed = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z); this.vt = vt; this.stat.top = Math.max(this.stat.top, this.speed); this.stat.dist += this.speed * dt;
    this.wrot[1] += vt / this.R * dt; this.wrot[0] += (this.air > .1 ? this.spin : Math.sign(vt) * Math.max(Math.abs(vt), this.spin)) / this.R * dt;
    this.hurt('engine', (.000016 + .00004 * this.rpm * this.in.thr) * dt); if (this.wet) this.wet = Math.max(0, this.wet - dt * .1);
    const h = W.hit(p.x, p.z, p.y - .3, this.car ? .9 : .34);
    if (h) {
      const dx = p.x - h.x, dz = p.z - h.z, d = hyp(dx, dz) || 1, ux = dx / d, uz = dz / d, vn = v.x * ux + v.z * uz, R = (h.t ? h.r : h.r * .8) + (this.car ? .9 : .34);
      p.x = h.x + ux * R; p.z = h.z + uz * R; if (vn < 0) { v.x -= ux * vn * 1.25; v.z -= uz * vn * 1.25; const imp = -vn; if (imp > 2) { this.stat.hits++; this.ev.push('hit'); this.hurt('plastics', imp * .012); this.hurt('wheels', imp * .004); this.shake = Math.min(1, imp / 8); if (this.car) this.hurt('engine', imp * .003); } if (!this.car && imp > (this.ai ? 11 : 6.2 + 5.5 * this.assist)) this.doCrash('tree'); else this.yaw += (ux * Math.cos(this.yaw) - uz * Math.sin(this.yaw)) * .25; }
    }
  }
  land(vn, slope, air) {
    const imp = -vn, rel = this.pitch - slope, hd = Math.atan2(this.v.x, this.v.z), cross = hyp(this.v.x, this.v.z) > 5 ? Math.abs(wrapA(this.yaw - hd)) : 0; this.lastLand = { imp, rel, air };
    this.ev.push(imp > 5 ? 'landhard' : 'land'); if (imp > 6) { this.hurt('susp', (imp - 5) * .003 / this.st.susp); this.hurt('wheels', (imp - 5) * .002); } this.shake = Math.min(1, imp / 11);
    const tol = this.ai ? 1.4 : 1; if (Math.abs(rel) > .95 * tol || imp > (12.5 + 2.5 * this.st.susp) * tol || Math.abs(this.roll) > 1.2 * tol || cross > .95 * tol) this.doCrash('land');
    else this.pitR *= .35;
  }
  doCrash(why) {
    if (this.crash > 0) return; if (this.ai && this.speed < 6) { this.pitR = 0; this.pitch = this.slope || 0; return; }
    this.crash = 2.7 * (1 - 1.4 * (this.prot || 0)); this.why = why; this.stat.crashes++; this.ev.push('crash'); const s = clamp(this.speed / 14, .25, 1.6), q = Math.random;
    this.hurt('plastics', .05 + .09 * s * q()); this.hurt('wheels', .05 * s * q()); this.hurt('susp', .04 * s * q()); this.hurt('engine', .025 * s * q()); this.hurt('brakes', .04 * s * q());
    this.cr = { pr: (q() - .3) * 5 * s, rr: (q() < .5 ? -1 : 1) * (2 + q() * 4) * s, yr: (q() - .5) * 4 }; this.v.y = Math.max(this.v.y, 1.5 + s); this.v.x *= .7; this.v.z *= .7; this.spin = 0; this.air = 0; this.mud = Math.min(1, this.mud + .12);
  }
  stepCrash(dt) {
    const { p, v, W, cr } = this; this.crash -= dt; v.y -= G * dt; p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt; const L = W.half - 14; p.x = clamp(p.x, -L, L); p.z = clamp(p.z, -L, L);
    const h = W.groundAt(p.x, p.z), lying = Math.abs(Math.sin(this.roll)), min = h + lerp(.7, .32, lying);
    if (p.y < min) { p.y = min; if (v.y < -2) { v.y *= -.28; cr.rr *= .7; cr.pr *= .6; this.ev.push('thud'); } else v.y = 0; const d = Math.exp(-3.2 * dt); v.x *= d; v.z *= d; cr.pr *= d; cr.yr *= d; cr.rr *= Math.exp(-2 * dt); const t = (Math.sin(this.roll) >= 0 ? 1 : -1) * 1.42; this.roll += (Math.round((this.roll - t) / (Math.PI * 2)) * Math.PI * 2 + t - this.roll) * Math.min(1, dt * 4); this.pitch += (0 - this.pitch) * Math.min(1, dt * 3); }
    this.roll += cr.rr * dt; this.pitch += cr.pr * dt; this.yaw += cr.yr * dt; this.speed = hyp(v.x, v.z); this.vt = 0; this.rpm += (0 - this.rpm) * Math.min(1, dt * 3); this.sus[0] = this.sus[1] = .02; this.con[0] = this.con[1] = 0;
    if (this.crash <= 0) this.respawn();
  }
  respawn() { const P = this.W.path; let i = this.W.locate(this.p.x, this.p.z, this.idx, 30); const lap = this.lap, d = i - this.idx; this.lapfix = 0; const free = this.free && hyp(P.X[i] - this.p.x, P.Z[i] - this.p.z) > 18; const yaw = this.yaw, x = this.p.x, z = this.p.z; if (free) { this.placeAt(x, z, yaw); } else this.place((i + P.n - 3) % P.n, 0); this.lap = lap + (d > P.n / 2 ? -1 : d < -P.n / 2 ? 1 : 0) - (i < 3 ? 1 : 0); this.air = 0; this.crash = 0; this.ev.push('respawn'); this.ghost = 2; }
}

/* ---------- auto: tuhé teleso so 4 kolesami ---------- */
export class Car extends Vehicle {
  constructor(W, st, c) {
    super(W, st, c); this.car = true; this.q = [0, 0, 0, 1]; this.w = [0, 0, 0]; this.R = st.wheelR || .38; this.travel = .34; this.sus = [0, 0, 0, 0]; this.wrot = [0, 0, 0, 0]; this.con = [0, 0, 0, 0];
    const a = st.track || .82, b = st.base || 1.32; this.wp = [[a, -.12, b], [-a, -.12, b], [a, -.12, -b], [-a, -.12, -b]]; this.I = [st.mass * .75, st.mass * .95, st.mass * .42];
  }
  reset() { const y = this.yaw / 2, p = -this.pitch / 2, a = [0, Math.sin(y), 0, Math.cos(y)], b = [Math.sin(p), 0, 0, Math.cos(p)]; this.q = [a[3] * b[0], a[1] * b[3], -a[1] * b[0], a[3] * b[3]]; this.w = [0, 0, 0]; this.stuck = 0; }
  step(dt) {
    const { p, v, W, st, c, q, w } = this, I = this.in, m = st.mass; if (this.crash > 0) { this.crash -= dt; if (this.crash <= 0) { this.respawn(); return; } }
    const [x, y, z, s] = q, X = [1 - 2 * (y * y + z * z), 2 * (x * y + z * s), 2 * (x * z - y * s)], Y = [2 * (x * y - z * s), 1 - 2 * (x * x + z * z), 2 * (y * z + x * s)], Z = [2 * (x * z + y * s), 2 * (y * z - x * s), 1 - 2 * (x * x + y * y)];
    if ((this.tick = (this.tick | 0) + 1) % 4 === 1) this.surface();
    let Fx = 0, Fy = -G * m, Fz = 0, Tx = 0, Ty = 0, Tz = 0, n = 0; const wasAir = this.air, vt = v.x * Z[0] + v.y * Z[1] + v.z * Z[2]; this.vt = vt;
    this.steer += (I.steer - this.steer) * Math.min(1, dt * 7); const sa = -this.steer * lerp(.62, .16, sat(Math.abs(vt) / 30)), ss = Math.sin(sa), cs = Math.cos(sa), on = this.crash > 0 ? 0 : 1;
    const drive = I.thr > .02 ? this.engine(dt, Math.max(Math.abs(vt), this.spin * .5), I.thr) * on : (this.engine(dt, Math.abs(vt), 0), 0), rev = I.brk > .02 && vt < .6 && I.thr < .1; let slide = 0, sp = 0, imp = 0;
    for (let i = 0; i < 4; i++) {
      const o = this.wp[i], ax = X[0] * o[0] + Y[0] * o[1] + Z[0] * o[2], ay = X[1] * o[0] + Y[1] * o[1] + Z[1] * o[2], az = X[2] * o[0] + Y[2] * o[1] + Z[2] * o[2], L = this.travel + this.R;
      const wx = p.x + ax, wy = p.y + ay, wz = p.z + az, bx = wx - Y[0] * this.travel, by = wy - Y[1] * this.travel, bz = wz - Y[2] * this.travel; let top = -1e9; for (let k = -1; k <= 1; k++) { const d = k * this.R * .7, h = W.groundAt(bx + Z[0] * d, bz + Z[2] * d) + (k ? this.R * .71 : this.R); if (h > top) top = h; }
      const xx = (top - by) / Math.max(.35, Y[1]); if (Y[1] < .15 || xx <= 0) { this.con[i] = 0; this.sus[i] *= 1 - Math.min(1, dt * 12); continue; } n++; this.con[i] = 1; const xc = Math.min(xx, this.travel); this.sus[i] = xc;
      const e = .4, hx = clamp((W.groundAt(bx + e, bz) - W.groundAt(bx - e, bz)) / .8, -1.2, 1.2), hz = clamp((W.groundAt(bx, bz + e) - W.groundAt(bx, bz - e)) / .8, -1.2, 1.2), l = 1 / Math.sqrt(1 + hx * hx + hz * hz), nx = -hx * l, ny = l, nz = -hz * l;
      const rx = ax - Y[0] * (this.travel - xc) - nx * this.R, ry = ay - Y[1] * (this.travel - xc) - ny * this.R, rz = az - Y[2] * (this.travel - xc) - nz * this.R, cx = v.x + w[1] * rz - w[2] * ry, cy = v.y + w[2] * rx - w[0] * rz, cz = v.z + w[0] * ry - w[1] * rx, vn = cx * nx + cy * ny + cz * nz;
      if (vn < imp) imp = vn; const k = m * 13, d = m * 1.35 * st.susp * (.7 + .3 * c.susp); let N = k * xc * (1 + xc) - vn * d; if (xx > this.travel) { N += (xx - this.travel) * m * 160; if (xx > this.travel + .15) p.y += (xx - this.travel - .15) * .3; } N = clamp(N, 0, m * 40);
      let fx = Z[0], fy = Z[1], fz = Z[2]; if (i < 2) { fx = Z[0] * cs + X[0] * ss; fy = Z[1] * cs + X[1] * ss; fz = Z[2] * cs + X[2] * ss; } const dn = fx * nx + fy * ny + fz * nz; fx -= nx * dn; fy -= ny * dn; fz -= nz * dn; const fl = 1 / Math.sqrt(fx * fx + fy * fy + fz * fz); fx *= fl; fy *= fl; fz *= fl; const sx = ny * fz - nz * fy, sy = nz * fx - nx * fz, sz = nx * fy - ny * fx, vl = cx * sx + cy * sy + cz * sz, vf = cx * fx + cy * fy + cz * fz;
      const mu = this.surf.mu * st.grip * 1.45 * (.8 + .2 * c.tyres), cap = mu * N; let lo = drive * (st.rwd ? (i > 1 ? .5 : 0) : .25); if (rev) lo -= m * 1.1 * I.brk * sat((vt + 7) / 4) * on; else if (I.brk > .02) lo -= Math.sign(vf) * Math.min(1, Math.abs(vf)) * I.brk * st.brake * m * 4.4 * (.55 + .45 * c.brakes); if (I.lean < -.5 && i > 1) lo -= Math.sign(vf) * cap * .8 * sat(Math.abs(vf)); lo -= Math.sign(vf) * this.surf.drag * m * .13 * sat(Math.abs(vf) / 2);
      if (I.thr < .05 && I.brk < .05 && Math.abs(vf) < .6) lo -= vf * m * .9; let la = -vl * m * 2.6; const t = Math.sqrt(lo * lo + la * la); if (t > cap) { const r = cap / t; if (Math.abs(lo) > cap) sp = Math.max(sp, Math.min(6, (Math.abs(lo) - cap) / (m * .8))); lo *= r; la *= r; slide = Math.max(slide, Math.min(1, Math.abs(vl) / 5)); }
      const qx = nx * N + fx * lo + sx * la, qy = ny * N + fy * lo + sy * la, qz = nz * N + fz * lo + sz * la; Fx += qx; Fy += qy; Fz += qz; const hy = ry * .55, hhx = rx, hhz = rz; Tx += hy * qz - hhz * qy; Ty += hhz * qx - hhx * qz; Tz += hhx * qy - hy * qx; this.wrot[i] += vf / this.R * dt + sp * dt * 2;
    }
    if (n) { if (wasAir > .3) { this.ev.push(-imp > 6 ? 'landhard' : 'land'); this.shake = Math.min(1, -imp / 12); if (-imp > 7) { this.hurt('susp', (-imp - 6) * .004); this.hurt('wheels', (-imp - 6) * .003); } } this.air = 0; } else { this.air += dt; this.stat.air += dt; this.stat.maxAir = Math.max(this.stat.maxAir, this.air); }
    // karoséria o zem (prevrátenie)
    for (const o of st.hull) { const ax = X[0] * o[0] + Y[0] * o[1] + Z[0] * o[2], ay = X[1] * o[0] + Y[1] * o[1] + Z[1] * o[2], az = X[2] * o[0] + Y[2] * o[1] + Z[2] * o[2], d = W.groundAt(p.x + ax, p.z + az) - (p.y + ay); if (d > 0) { const cx = v.x + w[1] * az - w[2] * ay, cy = v.y + w[2] * ax - w[0] * az, cz = v.z + w[0] * ay - w[1] * ax, N = clamp(m * (110 * d) - cy * m * 3, 0, m * 60), a = -cx * m * .5, b = -cz * m * .5; Fx += a; Fy += N; Fz += b; Tx += ay * b - az * N; Ty += az * a - ax * b; Tz += ax * N - ay * a; if (cy < -3 && this.tick % 20 === 0) { this.ev.push('hit'); this.hurt('plastics', .015); } } }
    const sp2 = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z); Fx -= v.x * sp2 * .8; Fy -= v.y * sp2 * .3; Fz -= v.z * sp2 * .8; if (!n) { Tx += X[0] * -I.lean * m * 1.6; Tz += X[2] * -I.lean * m * 1.6; Ty += X[1] * -I.lean * m * 1.6; }
    // stabilizácia: auto sa neprevráti pri prvej chybe
    const st2 = m * (n ? 2.2 : 1.1) * this.assist * 1.6; Tx += -Y[2] * st2; Tz += Y[0] * st2; // Y × (0,1,0)
    v.x += Fx / m * dt; v.y += Fy / m * dt; v.z += Fz / m * dt; const lx = (Tx * X[0] + Ty * X[1] + Tz * X[2]) / this.I[0] * dt, ly = (Tx * Y[0] + Ty * Y[1] + Tz * Y[2]) / this.I[1] * dt, lz = (Tx * Z[0] + Ty * Z[1] + Tz * Z[2]) / this.I[2] * dt, d = 1 - dt * (n ? 1.6 : .5);
    for (let i = 0; i < 3; i++) w[i] = clamp((w[i] + X[i] * lx + Y[i] * ly + Z[i] * lz) * d, -7, 7);
    p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt; const h = dt / 2, a = w[0] * h, b = w[1] * h, e = w[2] * h, r = [x + a * s + b * z - e * y, y + b * s + e * x - a * z, z + e * s + a * y - b * x, s - a * x - b * y - e * z], l = 1 / Math.sqrt(r[0] * r[0] + r[1] * r[1] + r[2] * r[2] + r[3] * r[3]); this.q = r.map(k => k * l);
    this.yaw = Math.atan2(Z[0], Z[2]); this.pitch = Math.asin(clamp(Z[1], -1, 1)); this.roll = Math.atan2(X[1], Y[1]); this.spin += (Math.abs(vt) + sp - this.spin) * Math.min(1, dt * 10); this.slipR = sp; this.slide += (slide - this.slide) * Math.min(1, dt * 8);
    this.hurt('tyres', slide * .00006 * dt); this.hurt('brakes', I.brk * sat(vt / 10) * .0006 * dt); this.mud = Math.min(1, this.mud + sat(sp2 / 12) * dt * .003 * (W.soil.mud + this.wetness + .15));
    this.stuck = Y[1] < .35 && sp2 < 2.5 ? (this.stuck || 0) + dt : 0; if (this.stuck > 1.6 && !this.crash) { this.stat.crashes++; this.ev.push('crash'); this.crash = .6; }
    this.finishStep(dt);
  }
  doCrash() { }
}
Car.prototype.respawn = Bike.prototype.respawn;
Car.prototype.finishStep = Bike.prototype.finishStep;
