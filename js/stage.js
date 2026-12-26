// Scéna: renderer, svetlá, tiene, načítanie sveta a kamera.
import * as THREE from 'three';
import { G, SKY, makeSky, setMood, Post, QUALITY } from './gfx.js';
import { terrainLayers } from './textures.js';
import { generate } from './worldgen.js';
import { Terrain } from './terrain.js';
import { Flora } from './flora.js';

const tick = () => new Promise(r => setTimeout(r, 0));
export class Stage {
  constructor(el, quality) {
    this.r = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFSoftShadowMap; this.r.shadowMap.autoUpdate = false; this.r.toneMapping = THREE.NoToneMapping; el.prepend(this.r.domElement); this.el = el;
    this.cam = new THREE.PerspectiveCamera(68, 1, .08, 9000); this.scene = new THREE.Scene(); this.sun = new THREE.DirectionalLight(0xffffff, 4); this.sun.castShadow = true; this.scene.add(this.sun, this.sun.target); this.hemi = new THREE.HemisphereLight(0xbfd6ff, 0x6b5a45, .35); this.scene.add(this.hemi);
    this.sky = makeSky(); this.scene.add(this.sky); this.focus = new THREE.Vector3(); this.fr = new THREE.Frustum(); this.pm = new THREE.PMREMGenerator(this.r); this.post = new Post(this.r, QUALITY.high); this.extra = [];
    this.setQuality(quality); addEventListener('resize', () => this.resize());
  }
  setQuality(k) { this.qk = k; this.q = QUALITY[k]; const s = this.sun.shadow; s.mapSize.set(this.q.shadow, this.q.shadow); s.map?.dispose(); s.map = null; s.bias = -.00012; s.normalBias = .02; s.radius = 2.2; const R = this.q.shR; Object.assign(s.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 230 }); s.camera.updateProjectionMatrix(); this.resize(); }
  resize() { const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, 2) * (this.q.px >= 1.5 ? 1 : this.q.px === 1 ? .85 : .62) * (this.rs || 1); this.r.setPixelRatio(d); this.r.setSize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.post.size(Math.max(2, Math.floor(w * d)), Math.max(2, Math.floor(h * d)), this.q); }
  mood(w, biome) { const M = setMood(w, biome, this.az ?? 2.2); this.M = M; this.sun.color.set(M.sun); this.sun.intensity = M.si; this.hemi.color.set(M.zen).lerp(new THREE.Color('#ffffff'), .5); this.hemi.intensity = .32 * M.amb; this.post.fin.uniforms.exp0.value = M.ex; this.post.rays = { gold: .9, fog: .8, sun: .35 }[w] || 0; this.envFromSky(M.amb); }
  envFromSky(amb) { const s = new THREE.Scene(), k = makeSky(); k.material.uniforms.uDisc.value = 0; k.material.uniforms.uFogK.value = .4; k.material.vertexShader = 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }'; k.scale.setScalar(50); s.add(k); this.env?.dispose(); this.env = this.pm.fromScene(s, 0, .1, 100); this.scene.environment = this.env.texture; this.scene.environmentIntensity = .78 * amb; k.geometry.dispose(); k.material.dispose(); }
  async loadWorld(v, w, prog) {
    this.unload(); this.az = (v.seed * 1.7) % 6.28; const step = async g => { let q; let t = performance.now(); while (!(q = g.next()).done) { prog(...q.value); if (performance.now() - t > 30) { await tick(); t = performance.now(); } } return q.value; };
    const W = this.W = await step(generate(v)); const L = await step(terrainLayers(this.q.tex)); prog('Svetlo a tiene', .84); await tick(); this.mood(w, v.biome); G.uFog.value.z = W.path.Y[0]; this.terr = new Terrain(W, L, this.q); this.terr.bake(); prog('Stromy a tráva', .9); await tick(); this.flora = new Flora(W, this.terr, this.q, this.r); this.scene.add(this.terr.group, this.flora.group); this.weather = w; return W;
  }
  unload() { if (!this.terr) return; this.scene.remove(this.terr.group, this.flora.group); this.terr.dispose(); this.flora.dispose(); this.terr = this.flora = this.W = null; }
  render(dt) {
    G.uTime.value += dt; const c = this.cam; c.updateMatrixWorld(); this.fr.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); G.uFocus.value.copy(this.focus);
    if (this.terr) { this.terr.update(c, this.fr); this.flora.update(c); }
    const s = this.sun, tx = 2 * this.q.shR / this.q.shadow, f = this.focus; s.target.position.set(Math.round(f.x / tx / 8) * tx * 8, f.y, Math.round(f.z / tx / 8) * tx * 8); s.position.copy(G.uSun.value).multiplyScalar(110).add(s.target.position); s.target.updateMatrixWorld(); s.updateMatrixWorld();
    this.n = (this.n | 0) + 1; if (this.n % this.q.shEvery === 0) this.r.shadowMap.needsUpdate = true; this.post.render(this.scene, c);
  }
}
