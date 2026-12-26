// Súper: sleduje stopu, brzdí podľa rýchlostného profilu trate a používa rovnakú fyziku ako hráč.
import { clamp, sat, lerp, wrapA, hyp } from './util.js';
export class Driver {
  constructor(veh, skill, r) { this.b = veh; veh.ai = true; veh.assist = 1.6; this.k = skill; this.r = r; this.off = r.range(-1, 1); this.offT = this.off; this.t = r() * 9; this.stuck = 0; this.mood = 1; this.wave = r() * 6; }
  think(dt, others) {
    const b = this.b, W = b.W, P = W.path, n = P.n, I = b.in; if (b.crash > 0) { I.thr = I.brk = I.steer = I.lean = 0; return; }
    this.t += dt; if (this.t > 5) { this.t = 0; this.offT = this.r.range(-1, 1); this.mood = this.r.range(.965, 1.025); }
    let avoid = 0, slow = 0; const v = Math.max(0, b.vt || 0), fx = Math.sin(b.yaw), fz = Math.cos(b.yaw);
    if (others) for (const o of others) { if (o === b || o.crash > 0 && o.crash < 2) continue; const dx = o.p.x - b.p.x, dz = o.p.z - b.p.z, f = dx * fx + dz * fz; if (f < .2 || f > 7 + v * .35) continue; const l = dx * -fz + dz * fx; if (Math.abs(l) < (b.car ? 2.6 : 1.15)) { avoid += (l > 0 ? -1 : 1) * (1.3 - Math.abs(l) * .5) * (b.car ? 2 : 1); if (f < (b.car ? 7 : 2.8) && v > o.speed + 1) slow = 1; } }
    this.off += (this.offT - this.off) * Math.min(1, dt * .6); this.av = (this.av || 0) + (avoid - (this.av || 0)) * Math.min(1, dt * 3);
    const nar = W.v.disc === 'mx' ? 1 : .72, la = Math.round((b.car ? 6 : 3.2 * nar) + v * (b.car ? .5 : .42 * nar)), i = (b.idx + la) % n, room = Math.max(0, P.W[i] / 2 - (b.car ? 1.7 : .85)), lat = clamp(P.line[i] * (nar < 1 ? .4 : .8) + this.off * room * .55 + this.av, -room, room);
    const tx = P.X[i] - P.TZ[i] * lat, tz = P.Z[i] + P.TX[i] * lat, want = Math.atan2(tx - b.p.x, tz - b.p.z), e = wrapA(want - b.yaw);
    I.steer = clamp(-e * (b.car ? 2.6 : 2.9) + b.yawR * .10, -1, 1);
    const gripK = Math.sqrt(b.mu) * lerp(1, .95, b.wetness), look = Math.round(v * .22), fair = b.car ? (W.v.disc === 'mx' ? .74 : .82) : 1; let t = P.V[(b.idx + look) % n] * this.k * this.mood * gripK * fair; const f = P.feats.find(q => q.lip && b.idx > q.s - 14 && b.idx < q.s + q.lip + 1); if (f && !b.car) t = Math.min(f.v * lerp(.93, 1.0, sat(this.k)), P.V[b.idx] * 1.1) * (this.k < .85 ? .93 : 1);
    if (slow) t *= .8; if (Math.abs(e) > .9) t = Math.min(t, 5);
    const d = t - v; I.thr = sat(.35 + d * .55); I.brk = d < -.8 ? sat(-d * .32) : 0; if (I.brk) I.thr = 0; const up = b.slope || 0;
    I.lean = b.air > 0 ? 0 : up > .25 ? -.6 : up < -.3 ? .7 : 0; if (b.car) I.lean = 0;
    if (v < 1.2) this.stuck += dt; else this.stuck = Math.max(0, this.stuck - dt * 2); if (this.stuck > 3.2 || Math.abs(W.trackDist(b.p.x, b.p.z)) > 14 && (this.lost = (this.lost || 0) + dt) > 3) { b.respawn(); (this.where = this.where || []).push(b.idx); this.stuck = 0; this.lost = 0; this.res = (this.res || 0) + 1; }
  }
}
