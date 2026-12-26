// Spoločné svetlo, hmla, obloha a záverečná úprava obrazu.
import * as THREE from 'three';
import { clamp } from './util.js';

export const G = {
  uTime: { value: 0 }, uSun: { value: new THREE.Vector3(.5, .6, .3).normalize() }, uSunC: { value: new THREE.Color(1, .9, .75) },
  uFogC: { value: new THREE.Color(.7, .78, .85) }, uFog: { value: new THREE.Vector4(.0009, .012, 0, .5) }, // hustota, pokles s výškou, základ, žiara slnka
  uBake: { value: null }, uHalf: { value: 300 }, uShade: { value: 1 }, uWet: { value: 0 }, uFocus: { value: new THREE.Vector3() }, uWind: { value: 1 },
};
const FOG_V = 'vFogV = -mvPosition.xyz; vWPos = (vec4(mvPosition.xyz,0.)*viewMatrix).xyz + cameraPosition;';
export const FOG_FN = `
uniform vec3 uSun,uSunC,uFogC; uniform vec4 uFog; uniform float uTime,uWet,uHalf,uShade; uniform sampler2D uBake; uniform vec3 uFocus;
vec3 applyFog(vec3 c, vec3 wp){ vec3 d=wp-cameraPosition; float l=length(d); d/=max(l,.001);
 float k=uFog.y, y0=cameraPosition.y-uFog.z, dy=d.y*l; float hf=exp(-k*max(y0,-40.))*(abs(dy*k)<.001?1.:(1.-exp(-clamp(dy*k,-8.,40.)))/(dy*k));
 float f=1.-exp(-l*uFog.x*(.35+1.3*hf)); float s=pow(max(dot(d,uSun),0.),7.);
 return mix(c, uFogC+uSunC*s*uFog.w, clamp(f,0.,1.)); }`;
// Obalí štandardný materiál: vlastná hmla, zapečený tieň terénu a ľubovoľné vsuvky do shadera.
export function patch(mat, o = {}) {
  mat.fog = false; mat.customProgramCacheKey = () => o.key || 'g';
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, G, o.uniforms || {}); mat.userData.shader = s;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vFogV; varying vec3 vWPos; uniform float uTime,uWind; ${o.vPars || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.vBegin || ''}`).replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${o.vNormal || ''}`)
      .replace('#include <project_vertex>', o.vProject || '#include <project_vertex>').replace('#include <fog_vertex>', FOG_V + (o.vEnd || ''));
    if (o.vWorld) s.vertexShader = s.vertexShader.replace('#include <worldpos_vertex>', o.vWorld);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vFogV; varying vec3 vWPos; ${FOG_FN}\n${o.fPars || ''}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${o.fColor || ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${o.fRough || ''}`).replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${o.fMetal || ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.fNormal || ''}`)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight );\n${o.fLight || (o.noBake ? '' : 'directLight.color *= mix(1.,texture2D(uBake,(vWPos.xz+uHalf)/(2.*uHalf)).b,uShade);')}`))
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>\n${o.fAO || ''}`)
      .replace('#include <opaque_fragment>', `${o.fOut || ''}\n#include <opaque_fragment>`)
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb = applyFog(gl_FragColor.rgb, vWPos);');
  };
  return mat;
}

/* ---------- obloha ---------- */
export const SKY_FN = `
uniform vec3 uZen,uHor,uGnd; uniform float uCloud,uCloudD; uniform vec3 uCloudC;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
vec3 sky(vec3 d,vec3 sun,vec3 sunC,float disc){
 float h=max(d.y,0.); vec3 c=mix(uHor,uZen,pow(h,.52)); float m=max(dot(d,sun),0.);
 c+=sunC*(pow(m,6.)*.10+pow(m,60.)*.30)*(1.-uCloud*.75);
 if(d.y>.005){ vec2 p=d.xz/(d.y+.09)*1.15; p+=vec2(uTime*.004,0.); float n=fbm(p+fbm(p*1.7)*.35); float cov=smoothstep(1.-uCloud-.18,1.-uCloud+.30,n+.12);
  float n2=fbm(p+sun.xz*.16+vec2(.03)); float lit=clamp(.62+(n-n2)*2.6,0.,1.4); vec3 cc=mix(uCloudC*.52,uCloudC*1.12,lit)+sunC*pow(m,14.)*.5*(1.-cov*.5); c=mix(c,cc,cov*uCloudD*smoothstep(.0,.16,d.y)); }
 c+=sunC*disc*smoothstep(.99955,.99985,m)*(1.-smoothstep(.5,.9,uCloud)); return d.y<0.?mix(uHor,uGnd,smoothstep(0.,-.25,d.y)):c; }`;
export const SKY = { uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uGnd: { value: new THREE.Color(.2, .18, .15) }, uCloud: { value: .4 }, uCloudD: { value: .9 }, uCloudC: { value: new THREE.Color(1, 1, 1) } };
export function makeSky() {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, uniforms: { ...SKY, uTime: G.uTime, uSun: G.uSun, uSunC: G.uSunC, uDisc: { value: 14 }, uFogC: G.uFogC, uFogK: { value: .8 } },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform vec3 uSun,uSunC,uFogC; uniform float uTime,uDisc,uFogK; ${SKY_FN} void main(){ vec3 d=normalize(vD); vec3 c=sky(d,uSun,uSunC,uDisc); c=mix(c,uFogC+uSunC*pow(max(dot(d,uSun),0.),7.)*.3,exp(-max(d.y,0.)*14.)*uFogK); gl_FragColor=vec4(c,1.); }` });
  const s = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), m); s.frustumCulled = false; s.renderOrder = 5; return s;
}
const col = (c, h) => c.value.set(h);
export function setMood(w, biome, sunAz) {
  const M = {
    sun:   { el: 46, sun: '#fff0d6', si: 4.3, zen: '#2f6fc0', hor: '#b7d3ea', fog: '#b4cbdd', d: .00065, amb: 1.25, cl: .42, cd: .95, cc: '#ffffff', gl: .10, ex: 1.12 },
    gold:  { el: 13, sun: '#ffb36b', si: 4.6, zen: '#3f6aa6', hor: '#f3c894', fog: '#dfb894', d: .0013, amb: 1.5, cl: .45, cd: .9, cc: '#ffe2c4', gl: .30, ex: 1.62 },
    cloud: { el: 50, sun: '#dfe6ee', si: 1.5, zen: '#8b9bab', hor: '#c6cfd6', fog: '#b9c3cb', d: .0012, amb: 1.5, cl: .92, cd: 1, cc: '#dfe4e8', gl: .05, ex: 1.35 },
    fog:   { el: 22, sun: '#ffe3bd', si: 2.6, zen: '#8fa9c0', hor: '#dcdcd4', fog: '#cfd2cd', d: .0055, amb: 1.25, cl: .55, cd: .8, cc: '#ffffff', gl: .34, ex: 1.35 },
    rain:  { el: 55, sun: '#c9d4df', si: .85, zen: '#5d6a76', hor: '#98a4ad', fog: '#8f9ba3', d: .0026, amb: 1.45, cl: 1.05, cd: 1, cc: '#aab4bc', gl: .02, ex: 1.5 },
  }[w];
  const e = M.el * Math.PI / 180, a = sunAz; G.uSun.value.set(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)); G.uSunC.value.set(M.sun);
  col(SKY.uZen, M.zen); col(SKY.uHor, M.hor); col(SKY.uCloudC, M.cc); SKY.uCloud.value = M.cl; SKY.uCloudD.value = M.cd; col(G.uFogC, M.fog); G.uFog.value.set(M.d, .012, 0, M.gl); G.uWet.value = { rain: 1, fog: .35, cloud: .12 }[w] || 0;
  if (biome === 'desert' || biome === 'erg') { G.uFogC.value.lerp(new THREE.Color('#e3c39a'), .55); SKY.uHor.value.lerp(new THREE.Color('#e9cfa8'), .5); G.uFog.value.x *= 1.3; }
  if (biome === 'tropic') G.uFog.value.x *= 1.5;
  return M;
}

/* ---------- postprocessing: bloom, slnečné lúče, tonemapping, farby ---------- */
const FS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
export class Post {
  constructor(r, q) {
    this.r = r; this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.tri = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.tri.frustumCulled = false; this.scene.add(this.tri);
    const m = (f, u) => new THREE.ShaderMaterial({ vertexShader: FS, fragmentShader: 'varying vec2 vUv;' + f, uniforms: u, depthTest: false, depthWrite: false });
    this.down = m(`uniform sampler2D t; uniform vec2 px; uniform float first; vec3 s(vec2 o){ vec3 c=min(texture2D(t,vUv+o*px).rgb,vec3(30.)); return c; }
      void main(){ vec3 c=s(vec2(0))*.25+(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.1875; if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(1.4,4.,l); } gl_FragColor=vec4(c,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.upM = m(`uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=vec3(0); for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++) c+=texture2D(t,vUv+vec2(x,y)*px).rgb*(x==0?2.:1.)*(y==0?2.:1.); gl_FragColor=vec4(c/16.,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() } }); this.upM.blending = THREE.AdditiveBlending; this.upM.transparent = true;
    this.fin = m(`uniform sampler2D t,b; uniform vec2 sun; uniform float ray,exp0,sat0,vig,blur,time,bloom,warm,fade,contrast; uniform vec3 rayC;
      vec3 aces(vec3 x){ const mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x=A*x; vec3 a=x*(x+.0245786)-.000090537,c=x*(.983729*x+.4329510)+.238081; return clamp(B*(a/c),0.,1.); }
      float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      vec3 sm(vec2 u){ vec3 c=min(texture2D(t,u).rgb,vec3(40.)); return c/(1.+c); } float lu(vec3 c){ return dot(c,vec3(.3,.59,.11)); }
      vec3 fx(vec2 u){ vec2 P=1./vec2(textureSize(t,0)); vec3 M=sm(u); float a=lu(sm(u+vec2(-.5,-.5)*P)),b2=lu(sm(u+vec2(.5,-.5)*P)),c2=lu(sm(u+vec2(-.5,.5)*P)),d=lu(sm(u+vec2(.5,.5)*P)),m=lu(M),lo=min(m,min(min(a,b2),min(c2,d))),hi=max(m,max(max(a,b2),max(c2,d))); vec3 r=M; if(hi-lo>max(.03,hi*.12)){ vec2 g=vec2(-((a+b2)-(c2+d)),(a+c2)-(b2+d)); float k=max((a+b2+c2+d)*.03,.004); g=clamp(g/(min(abs(g.x),abs(g.y))+k),-6.,6.)*P; vec3 A=.5*(sm(u+g*(1./3.-.5))+sm(u+g*(2./3.-.5))),B=A*.5+.25*(sm(u-g*.5)+sm(u+g*.5)); float l=lu(B); r=l<lo||l>hi?A:B; } r=min(r,vec3(.975)); return r/(1.-r); }
      void main(){ vec2 q=vUv-.5; vec3 c;
        if(blur>.001){ c=vec3(0); float w=0.; float j=hash(vUv*917.+time)*.5; float am=blur*smoothstep(.12,.7,length(q)); for(int i=0;i<7;i++){ float k=(float(i)+j)/7.; c+=min(texture2D(t,.5+q*(1.-am*k)).rgb,vec3(40.)); w+=1.; } c/=w; } else c=fx(vUv);
        c+=texture2D(b,vUv).rgb*bloom;
        if(ray>.001){ vec2 d=(sun-vUv)/16.; vec2 p=vUv+d*hash(vUv*431.+time); vec3 s=vec3(0); float dc=1.; for(int i=0;i<16;i++){ s+=texture2D(b,p).rgb*dc; dc*=.93; p+=d; } c+=s/16.*ray*rayC; }
        c*=exp0*(1.-vig*dot(q,q)*1.5); c=aces(c*1.22); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,sat0); c=mix(c,c*c*(3.-2.*c),contrast); c*=mix(vec3(1),vec3(1.035,1.,.955),warm);
        c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c)); c+=(hash(vUv*777.+time)-.5)/160.; gl_FragColor=vec4(c*fade,1.); }`,
      { t: { value: null }, b: { value: null }, sun: { value: new THREE.Vector2() }, ray: { value: 0 }, rayC: { value: new THREE.Color(1, .85, .6) }, exp0: { value: 1 }, sat0: { value: 1.12 }, vig: { value: .5 }, blur: { value: 0 }, time: { value: 0 }, bloom: { value: .55 }, warm: { value: .6 }, fade: { value: 1 }, contrast: { value: .22 } });
    this.q = q; this.rts = [];
  }
  size(w, h, q) {
    this.w = w; this.h = h; this.q = q; this.rt?.dispose(); this.rts.forEach(r => r.dispose()); const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false };
    this.rt = new THREE.WebGLRenderTarget(w, h, { ...o, samples: q.msaa }); this.rts = []; let a = w, b = h; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.rts.push(new THREE.WebGLRenderTarget(a, b, { ...o, depthBuffer: false })); }
  }
  pass(m, rt, clear = true) { this.tri.material = m; this.r.setRenderTarget(rt); const ac = this.r.autoClear; this.r.autoClear = clear; this.r.render(this.scene, this.cam); this.r.autoClear = ac; }
  render(scene, cam) {
    const r = this.r; r.setRenderTarget(this.rt); r.render(scene, cam); const F = this.fin.uniforms;
    let src = this.rt; const D = this.down.uniforms, U = this.upM.uniforms;
    for (let i = 0; i < this.rts.length; i++) { D.t.value = src.texture; D.px.value.set(1 / src.width, 1 / src.height); D.first.value = i ? 0 : 1; this.pass(this.down, this.rts[i]); src = this.rts[i]; }
    for (let i = this.rts.length - 1; i > 0; i--) { U.t.value = this.rts[i].texture; U.px.value.set(1 / this.rts[i].width, 1 / this.rts[i].height); this.pass(this.upM, this.rts[i - 1], false); }
    const s = G.uSun.value.clone().multiplyScalar(900).add(cam.position).project(cam), fwd = new THREE.Vector3(); cam.getWorldDirection(fwd); const f = fwd.dot(G.uSun.value);
    F.sun.value.set(s.x * .5 + .5, s.y * .5 + .5); F.ray.value = this.rays && this.q.rays ? clamp((f - .25) * 1.4, 0, 1) * this.rays : 0; F.rayC.value.copy(G.uSunC.value); F.t.value = this.rt.texture; F.b.value = this.rts[0].texture; F.time.value = (G.uTime.value * 7.13) % 10; this.pass(this.fin, null);
  }
}
export const QUALITY = {
  low:    { name: 'Nízka', dpr: 1.4, msaa: 2, shadow: 1024, shR: 30, grass: .3, near: 38, far: 320, rays: false, tex: 512, ai: 7, crowd: .5, parts: .6, shEvery: 2 },
  medium: { name: 'Stredná', dpr: 1.75, msaa: 4, shadow: 2048, shR: 44, grass: .6, near: 52, far: 460, rays: true, tex: 512, ai: 9, crowd: .8, parts: .85, shEvery: 1 },
  high:   { name: 'Vysoká', dpr: 2, msaa: 4, shadow: 4096, shR: 62, grass: 1, near: 72, far: 700, rays: true, tex: 512, ai: 11, crowd: 1, parts: 1, shEvery: 1 },
};
