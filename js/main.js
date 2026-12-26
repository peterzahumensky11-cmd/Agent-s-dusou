// Vstup do hry: slučka, prechod garáž ↔ jazda, displej počas jazdy.
import { Stage } from './stage.js';
import { Garage } from './garage.js';
import { Session } from './session.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { UI, CAMS, recKey, mname } from './ui.js';
import * as SV from './save.js';
import { model, TEAMMATES, MODELS, CARS, CLASSES } from './data.js';
import { DISC, WEATHER } from './venues.js';
import { PARTS } from './physics.js';
import { defaultRider } from './rider.js';
import { clamp, fmtTime, fmtGap, money } from './util.js';
const $ = s => document.querySelector(s), wait = () => new Promise(r => setTimeout(r, 0));
const TIPS = ['Do prudkého výjazdu daj váhu dopredu, inak ideš cez chrbát.', 'Na dopade má byť uhol motorky rovnaký ako rampa. Vtedy tlmiče nebolia.', 'V piesku nepúšťaj plyn, predné koleso sa inak zaborí.', 'Brod prejdi rovno a s plynom. Voda motorku aj trochu umyje.', 'V daždi brzdi skôr a drž sa mimo vyjazdených koľají.', 'Špinavý stroj sa opotrebuje rýchlejšie. Umyť stojí len chvíľu.', 'Vlny jazdi s váhou vzadu a stálym plynom.', 'Čistá jazda bez pádu má vlastnú prémiu.'];
class App {
  autoQ() { const s = SV.S.set; if (s.auto2) return s.auto2; const c = navigator.hardwareConcurrency || 4, m = navigator.deviceMemory || 4, touch = matchMedia('(pointer: coarse)').matches; return touch ? (c >= 6 && m >= 4 ? 'medium' : 'low') : c >= 8 ? 'high' : 'medium'; }
  qk() { const q = SV.S.set.quality; return q === 'auto' ? this.autoQ() : q; }
  quality() { this.stage.rs = 1; this.stage.setQuality(this.qk()); }
  progress(t, f) { $('#ld-t').textContent = t; $('#ld-b').style.width = Math.round(f * 100) + '%'; }
  cover(title, on = true) { const l = $('#load'); if (on) { l.querySelector('strong').textContent = title; $('#ld-h').textContent = TIPS[Math.random() * TIPS.length | 0]; this.progress('Pripravujem trať', 0); l.classList.remove('off'); } else l.classList.add('off'); }
  async start() {
    const had = SV.load(); Sound.volume(SV.S.set.vol); await Promise.all([600, 700, 800].map(w => document.fonts.load(`${w} 40px "Saira Condensed"`, 'Bľ'))).catch(() => { }); this.progress('Zapaľujem svetlá', .3); await wait();
    try { this.stage = new Stage($('#view'), this.qk()); } catch (e) { console.error(e); $('#ld-t').textContent = 'Hra potrebuje WebGL 2. Skús novší prehliadač alebo v ňom zapni grafickú akceleráciu.'; return; }
    this.stage.r.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); this.dead = true; this.cover('Prestávka'); $('#ld-t').textContent = 'Grafika sa odpojila. Načítaj stránku znova, kariéra je uložená.'; });
    this.input = new Input(); this.input.bindTouch($('#touch')); this.ui = new UI(this); this.input.on = { reset: () => this.playing() && this.ses.reset(), cam: () => this.playing() && this.cam(), pause: () => this.ses && !this.done && (this.paused ? this.ui.do_resume() : this.pause()), skip: () => this.playing() && this.ses.skip() };
    this.progress('Leštím motorku', .6); await wait(); this.garage = new Garage(this.stage); if (SV.S.team) this.garage.room(SV.S.team); this.look(); this.garage.enter(); this.pointer(); this.ui.go('home'); if (!had || !SV.S.name) this.ui.first();
    addEventListener('resize', () => this.offset()); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (this.playing() && this.ses.phase !== 'intro') this.pause(); Sound.suspend(true); } else Sound.suspend(false); });
    this.progress('Hotovo', 1); this.last = performance.now(); requestAnimationFrame(t => this.loop(t)); await wait(); this.cover('', false);
  }
  playing() { return this.ses && !this.paused && !this.loading; }
  rlook() { const S = SV.S; return { ...defaultRider(), ...(S.rider || {}), lvl: S.own, team: S.team?.name }; }
  show(b) { this.garage.show({ ...b, look: { num: SV.S.rider?.num ?? 27, team: SV.S.team?.name, ...b.look } }); this.offset(); }
  look() { this.show(SV.bike()); this.garage.rider(this.rlook()); } room() { this.garage.room(SV.S.team); this.look(); }
  offset() { const g = this.garage; if (!g || this.ses) return; const p = $('#panel').getBoundingClientRect(), W = innerWidth, H = innerHeight; if (H > W && W <= 760) { g.ox = 0; const top = p.top; g.oy = this.ui.scr === 'home' ? (H - (top + 60)) / 2 / H : (H - (top + 60)) / 2 / H; } else { g.oy = 0; g.ox = -(p.right / 2) / W; } }
  pointer() { // otáčanie kamery a umývanie
    const v = $('#view'), P = new Map(); let pin = 0; v.addEventListener('contextmenu', e => e.preventDefault());
    v.addEventListener('pointerdown', e => { if (this.ses) return; Sound.init(); P.set(e.pointerId, [e.clientX, e.clientY]); v.setPointerCapture(e.pointerId); if (this.ui.scr === 'wash' && P.size === 1 && e.button === 0) { this.spray = [e.clientX, e.clientY]; } else this.spray = null; });
    v.addEventListener('pointermove', e => { const q = P.get(e.pointerId); if (!q) return; const dx = e.clientX - q[0], dy = e.clientY - q[1]; if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pin) this.garage.zoom(clamp(pin / d, .8, 1.25)); pin = d; this.garage.drag(dx * .6, dy * .6); } else if (this.spray) this.spray = [e.clientX, e.clientY]; else this.garage.drag(dx, dy); P.set(e.pointerId, [e.clientX, e.clientY]); });
    const up = e => { P.delete(e.pointerId); pin = 0; this.spray = null; }; v.addEventListener('pointerup', up); v.addEventListener('pointercancel', up); v.addEventListener('wheel', e => { if (!this.ses) this.garage.zoom(e.deltaY > 0 ? 1.08 : .93); }, { passive: true });
  }
  washStart() { this.washing = true; } washStop() { this.washing = false; this.spray = null; Sound.wash(false); this.garage.spraying = false; SV.save(); }
  washTick() { const g = this.garage, on = !!(this.washing && this.spray && SV.bike().mud > 0); g.spraying = on; if (on !== this.sprOn) { this.sprOn = on; Sound.wash(on); } if (!on) return; const off = [g.ox * innerWidth, g.oy * innerHeight]; g.spray(this.spray[0] / innerWidth * 2 - 1, -(this.spray[1] / innerHeight * 2 - 1)); const d = g.dirt; this.ui.washed(d); if (d < .05) { SV.bike().mud = 0; g.mud.fill(0); SV.save(); Sound.fx('buy'); this.ui.toast('Čistá ako z obchodu.'); this.spray = null; g.spraying = false; Sound.wash(false); this.sprOn = false; this.look(); this.ui.draw(); } else this.dirtNow = d; }

  /* jazda */
  field(c) {
    const S = SV.S, disc = c.venue.disc === 'free' ? 'en' : c.venue.disc; let F = SV.rivals(disc, c.cls || 'hobby'); if (c.car) F = F.map((f, i) => ({ ...f, model: CARS[(i + 1) % 3].id }));
    if (S.team && !c.car) { const cur = model(SV.bike().model), ty = disc === 'mx' ? 'mx' : 'en', mm = MODELS.find(m => m.brand === cur.brand && m.type === ty && m.cls >= 250) || MODELS.find(m => m.type === ty && m.cls >= 300); S.mates.forEach((id, i) => { const t = TEAMMATES.find(q => q.id === id); F.push({ id, name: t.name, num: 301 + i * 17, model: mm.id, skill: t.skill * (.985 + Math.random() * .03), mate: true, c1: S.team.color }); }); } return F;
  }
  async ride(c) {
    this.cfg = c; this.loading = true; this.cover(c.venue.name); $('#ui').hidden = true; this.garage.leave(); await wait(); await wait(); if (this.ses) { this.ses.dispose(); this.ses = null; } const S = SV.S, b = SV.bike(); this.c0 = { ...b.cond }; this.stage.r.shadowMap.autoUpdate = false;
    const s = new Session(this.stage, { venue: c.venue, weather: c.weather, race: c.race, laps: c.laps, frac: c.frac, field: c.race ? this.field(c) : null, bike: { ...b, look: { ...b.look, team: S.team?.name } }, me: this.rlook(), assist: S.set.assist, mechSave: SV.mech().save, prot: SV.protection(), car: c.car, cam: S.set.cam, rnd: 1 + (Math.random() * 999 | 0) }); this.ses = s; this.done = false; this.paused = false;
    s.onCount = n => this.msg(n ? String(n) : 'Štart!', n ? .8 : 1, n ? 'cnt' : ''); s.onLap = (l, t) => { const v = c.venue; let rec = false; if (v.disc === 'mx' || !c.race) rec = this.record(recKey({ ...v, disc: 'mx' }, c.car, 0), t); this.msg(`${fmtTime(t)}<small>${rec ? 'najlepšie kolo' : `${l}. kolo`}</small>`, 2.4); }; s.onAir = t => this.msg(`${t.toFixed(1).replace('.', ',')} s vo vzduchu`, 1.2); s.onEnd = () => { const p = s.order().findIndex(e => e.me) + 1; this.msg(`Cieľ<small>${p}. miesto</small>`, 3); $('#touch').hidden = true; }; s.onFinish = r => this.finish(r);
    try { await s.build((t, f) => this.progress(t, f), wait); } catch (e) { console.error(e); this.ses = null; this.loading = false; this.toGarage('home', true); this.ui.toast('Trať sa nepodarilo načítať. Skús nižšiu kvalitu obrazu.', true); return; }
    this.input.active = true; this.input.k = {}; document.body.classList.toggle('touch', this.input.touch); $('#touch').hidden = true; this.hud(); s.update(.001, this.input); this.stage.render(.016); await wait(); this.loading = false; this.last = performance.now(); this.ft = 0; this.fn = 0; this.cover('', false);
  }
  record(k, t) { const B = SV.S.best; if (t > 5 && (!B[k] || t < B[k])) { B[k] = t; SV.save(); return true; } return false; }
  hud() {
    const s = this.ses, c = this.cfg, v = c.venue, h = $('#hud'); h.hidden = false; h.innerHTML = `<div class="hp">${c.race ? '<div class="pos num"><span id="h-p">1</span><small id="h-n"></small></div>' : ''}<div class="inf"><div class="num" id="h-t">0:00,00</div><div id="h-l"></div></div></div><div id="dmg"></div><canvas id="map" width="300" height="300"></canvas><div class="hb"><button type="button" data-a="hreset">Na trať</button><button type="button" data-a="hcam">Kamera</button><button type="button" data-a="hpause" aria-label="Pauza">II</button></div><div class="hs"><div class="kmh num"><span id="h-v">0</span><small>km/h</small></div><div class="gr"><span id="h-g">N</span><div class="rpm"><i id="h-r"></i></div></div></div><div id="msg"></div><div id="intro"><h1>${v.name}</h1><p>${v.place}. ${WEATHER[c.weather].name}${c.race ? `, ${CLASSES[c.cls].name}` : ''}.</p><button type="button" class="btn red" data-a="hskip">Na štart</button></div>`; $('#intro').hidden = !c.race; $('#msg').addEventListener('x', () => { });
    this.ui.do_hreset = () => this.playing() && s.reset(); this.ui.do_hcam = () => this.cam(); this.ui.do_hpause = () => this.pause(); this.ui.do_hskip = () => s.skip();
    const P = s.W.path, x = [], z = []; for (let i = 0; i < P.n; i += 6) { x.push(P.X[i]); z.push(P.Z[i]); } const a = Math.min(...x), b = Math.max(...x), d = Math.min(...z), e = Math.max(...z), k = 262 / Math.max(b - a, e - d); this.mp = (X, Z) => [150 + (X - (a + b) / 2) * k, 150 + (Z - (d + e) / 2) * k]; const base = this.mb = document.createElement('canvas'); base.width = base.height = 300; const g = base.getContext('2d'); g.lineJoin = 'round'; g.beginPath(); x.forEach((q, i) => g.lineTo(...this.mp(q, z[i]))); g.closePath(); g.strokeStyle = '#131517d0'; g.lineWidth = 15; g.stroke(); g.strokeStyle = '#f3f4f2'; g.lineWidth = 6; g.stroke(); const f = this.mp(P.X[c.race ? s.finIdx : 0], P.Z[c.race ? s.finIdx : 0]); g.fillStyle = '#d91f17'; g.fillRect(f[0] - 8, f[1] - 8, 16, 16); this.hk = 0; this.tch = false; this.H = Object.fromEntries(['h-p', 'h-n', 'h-t', 'h-l', 'h-v', 'h-g', 'h-r', 'dmg', 'map', 'intro'].map(i => [i, document.getElementById(i)]));
  }
  msg(t, d, cls = '') { const m = $('#msg'); if (!m) return; m.innerHTML = t; m.className = 'on ' + cls; this.mt = d; }
  cam() { const s = this.ses; if (!s) return; s.camMode = (s.camMode + 1) % 4; s.snap = true; SV.S.set.cam = s.camMode; SV.save(); this.msg(CAMS[s.camMode], .8); }
  tickHud(dt) {
    const s = this.ses, H = this.H, b = s.me.b, c = this.cfg; if (this.mt > 0 && (this.mt -= dt) <= 0) $('#msg').classList.remove('on'); H['h-r'].style.transform = `scaleX(${clamp(b.rpm, .03, 1)})`; if (++this.hk % 4) return; if (!this.tch && s.phase !== 'intro') { this.tch = true; H.intro.hidden = true; $('#touch').hidden = !this.input.touch; }
    const set = (k, t) => { if (H[k] && H[k]._t !== t) { H[k]._t = t; H[k].textContent = t; } }; set('h-v', String(Math.round(b.speed * 3.6))); set('h-g', b.speed < .6 && s.phase !== 'race' ? 'N' : String(b.gear)); const n = s.W.path.n;
    const run = s.phase === 'race'; if (c.race) { const o = s.order(), p = o.findIndex(e => e.me) + 1; set('h-p', p + '.'); set('h-n', '/' + o.length); if (!s.me.fin) set('h-t', fmtTime(run ? s.t : 0)); set('h-l', c.venue.disc === 'mx' ? `${clamp((s.me.ln || 0) + 1, 1, c.laps)}. kolo z ${c.laps}` : `${clamp(Math.floor(b.dist / s.total * 100), 0, 100)} % trate`); } else { set('h-t', fmtTime(s.t - s.me.lapS)); set('h-l', `${(b.stat.dist / 1000).toFixed(1).replace('.', ',')} km`); }
    if (this.hk % 8 === 0) { const g = H.map.getContext('2d'); g.clearRect(0, 0, 300, 300); g.drawImage(this.mb, 0, 0); const dot = (e, r, col) => { const [x, y] = this.mp(e.b.p.x, e.b.p.z); g.beginPath(); g.arc(clamp(x, r, 300 - r), clamp(y, r, 300 - r), r, 0, 7); g.fillStyle = col; g.fill(); g.lineWidth = 3; g.strokeStyle = '#131517'; g.stroke(); }; for (const e of s.others) if (!e.hold) dot(e, 8, e.mate ? '#8fd0ff' : '#c9ced1'); dot(s.me, 12, '#ffd60a'); }
    if (this.hk % 24 === 0) { const N = { engine: 'Motor', susp: 'Tlmiče', tyres: 'Pneumatiky', brakes: 'Brzdy', chain: 'Reťaz', plastics: 'Plasty', wheels: 'Kolesá' }, w = PARTS.filter(p => b.c[p] < .35).map(p => `<span>${N[p]} ${Math.round(b.c[p] * 100)} %</span>`).join(''); if (H.dmg._t !== w) { H.dmg._t = w; H.dmg.innerHTML = w; } if (s.wrong > 1) this.msg('Otoč sa, ideš opačne', 1); else if (s.lost > 1.5) this.msg('Vráť sa na trať', 1); }
  }
  pause() { if (!this.playing() || this.done) return; this.paused = true; this.input.k = {}; Sound.mute?.(true); this.ui.pause(!this.cfg.race); } resume() { this.paused = false; this.last = performance.now(); Sound.mute?.(false); }
  commit() { const s = this.ses, b = SV.bike(), m = s.me; if (this.kept === s) return; this.kept = s; for (const p of PARTS) b.cond[p] = clamp(m.b.c[p], 0, 1); b.mud = clamp(Math.max(m.b.mud, (b.mud || 0) * .9), 0, 1); b.km += m.b.stat.dist / 1000; if (this.cfg.race) b.races++; SV.save(); }
  finish(r) {
    this.done = true; const s = this.ses, c = this.cfg, st = s.me.b.stat; this.commit(); const me = r.find(e => e.me); if (c.venue.disc !== 'mx') this.record(recKey(c.venue, c.car, c.frac), me.time); const res = SV.settle({ venue: c.venue, cls: c.cls, order: r, season: c.season, crashes: st.crashes, car: c.car, laps: c.laps, frac: c.frac }); $('#hud').hidden = true; $('#touch').hidden = true;
    const b = SV.bike(), L = PARTS.map(p => ({ p, c: b.cond[p], loss: this.c0[p] - b.cond[p] })); this.ui.results(c.venue, r, res, L, `Najvyššia rýchlosť ${Math.round(st.top * 3.6)} km/h, najdlhší let ${st.maxAir.toFixed(1).replace('.', ',')} s, pády ${st.crashes}.`);
  }
  quit() { this.commit(); this.toGarage('home'); } again() { this.commit(); Sound.mute?.(false); this.ride(this.cfg); }
  async toGarage(x) { this.cover('Garáž'); this.progress('Skladám stroj z dodávky', .5); await wait(); await wait(); if (this.ses) { this.ses.dispose(); this.ses = null; } this.paused = false; this.input.active = false; Sound.mute?.(false); $('#hud').hidden = true; $('#touch').hidden = true; this.garage.enter(); this.look(); this.ui.go(x || 'home'); this.progress('Hotovo', 1); this.last = performance.now(); this.cover('', false); }
  loop(t) {
    requestAnimationFrame(q => this.loop(q)); if (this.dead || this.loading || document.hidden) { this.last = t; return; } const raw = (t - this.last) / 1000, dt = clamp(raw, .001, .1); this.last = t;
    if (this.ses) { if (!this.paused) { this.ses.update(dt, this.input); this.tickHud(dt); } else this.input.read({}, 0); this.stage.render(this.paused ? 0 : dt); this.adapt(raw); } else { this.washTick(); this.garage.update(dt); this.garage.render(); }
  }
  adapt(raw) { // automatická kvalita podľa skutočnej rýchlosti
    if (SV.S.set.quality !== 'auto' || this.paused || raw > .4) return; this.ft += raw; this.fn++; if (this.ft < 3) return; const f = this.fn / this.ft; this.ft = this.fn = 0; const st = this.stage; if (f < 33 && (st.rs || 1) > .8) { st.rs = Math.max(.78, (st.rs || 1) - .11); st.resize(); } else if (f < 26 && st.q.shEvery === 1) st.q = { ...st.q, shEvery: 2 }; else if (f < 24 && !this.lowered) { const k = { high: 'medium', medium: 'low' }[st.qk]; if (k) { SV.S.set.auto2 = k; SV.save(); this.lowered = true; } }
  }
}
const app = new App(); app.start(); if (/[?&]test/.test(location.search)) window.app = app, app.SV = SV;
