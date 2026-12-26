// Simulácia: súper musí prejsť každú trať. Trate bežia paralelne vo vláknach.  node tests/sim.mjs [id,id] [skill]
import { Worker, isMainThread, workerData, parentPort } from 'worker_threads'; import os from 'os';
import { VENUES, venue } from '../js/venues.js';
if (isMainThread) {
  const only = process.argv[2] && process.argv[2] !== '-' ? process.argv[2].split(',') : null, jobs = VENUES.filter(v => !only || only.includes(v.id)).map(v => ({ id: v.id, skill: +(process.argv[3] || .98) })); let bad = 0;
  await Promise.all(Array.from({ length: Math.min(os.cpus().length, jobs.length) }, async () => { let j; while (j = jobs.shift()) { const r = await new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: j }); w.on('message', ok); w.on('error', no); }); if (r.bad) bad++; console.log(r.txt); } }));
  console.log(bad ? `CHYBA: ${bad} tratí neprešlo` : 'Všetky trate prešli'); process.exitCode = bad ? 1 : 0;
} else {
  const { generateSync } = await import('../js/worldgen.js'), { Bike, Car } = await import('../js/physics.js'), { Driver } = await import('../js/ai.js'), { stats } = await import('../js/data.js'), { rng } = await import('../js/util.js');
  const v = venue(workerData.id), W = generateSync(v), out = []; let bad = false; Math.random = rng(5);
  const run = (Cls, model, skill, tag) => {
    const b = new Cls(W, stats({ model })), d = new Driver(b, skill, rng(3)); b.place(v.disc === 'mx' ? 12 : 4); let t = 0, nan = false; const why = {}, res = []; let off = 0, pc = 0;
    for (; t < 900 && b.lap < 1; t += 1 / 120) { if ((b.tick | 0) % 4 === 0) { b.progress(); d.think(1 / 30); } b.step(1 / 120); if (b.crash > 0 && !pc) { why[b.why || 'auto'] = (why[b.why || 'auto'] || 0) + 1; res.push(b.idx); } pc = b.crash > 0; if (W.trackDist(b.p.x, b.p.z) > .5) off += 1 / 120; b.ev.length = 0; if (!isFinite(b.p.x + b.p.y)) { nan = true; break; } }
    const ok = b.lap >= 1 && !nan && b.stat.crashes < 9 && (d.res || 0) < 7; if (!ok) bad = true;
    return `${tag} ${ok ? 'ok ' : 'ZLE'} ${t.toFixed(0)}s ⌀${(W.path.n / t * 3.6).toFixed(0)} max ${(b.stat.top * 3.6).toFixed(0)}km/h let ${b.stat.air.toFixed(0)}s/${b.stat.maxAir.toFixed(1)} mimo ${off.toFixed(0)}s pády ${JSON.stringify(why)}@${res.slice(0, 5)} zasek ${d.res || 0}@${(d.where || []).slice(0, 4)}${nan ? ' NaN' : ''}`;
  };
  out.push(run(Bike, v.disc === 'mx' ? 'KTM-450SXF' : 'KTM-300EXC', workerData.skill, 'moto')); if (v.cars) out.push(run(Car, 'car-buggy', workerData.skill, 'auto'));
  parentPort.postMessage({ bad, txt: v.id.padEnd(13) + ' L' + W.path.n + ' ' + out.join('\n' + ' '.repeat(20)) });
}
