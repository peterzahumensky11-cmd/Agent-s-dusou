// Vykreslenie terénu: LOD dlaždice s výškou z textúry, miešanie povrchov podľa výšky, vzdialené hory.
import * as THREE from 'three';
import { patch, G } from './gfx.js';
import { terrainLayers } from './textures.js';
import { clamp, sat, smooth, lerp, hyp } from './util.js';

// farby vrstiev podľa biómu: tráva, hlina mimo trate, lesná pôda, skala, štrk
const PAL = {
  vineyard: ['#96985a', '#8d6a48', '#8f7a52', '#9a9080', '#a8977a'], mixed: ['#87925a', '#7d5f43', '#8a6f4c', '#8f8a80', '#9a8d76'], pine: ['#97995e', '#a58a62', '#9c8258', '#9a948a', '#c9b086'],
  alpine: ['#8a9558', '#8f8169', '#8a7a56', '#b1aba0', '#b5ac9c'], meadow: ['#8c9d56', '#a08a68', '#8a7a50', '#c4bda8', '#c9c0a8'], nordic: ['#83934e', '#7d6a52', '#77754a', '#a39c98', '#9c968e'],
  patagonia: ['#a39a58', '#5b5048', '#7f744f', '#7c7672', '#6e665e'], tropic: ['#6f9a3a', '#94492a', '#7e6a40', '#847a68', '#a05a38'], spruce: ['#7d8850', '#5b432e', '#7d5f40', '#8b877e', '#8a7c66'],
  eucalypt: ['#a09a5a', '#8f7452', '#a0825a', '#b0a798', '#b8a286'], quarry: ['#8a8a52', '#7c5240', '#7f6248', '#9a7462', '#9a6a52'], snow: ['#e9eff6', '#cfd6de', '#dfe5ec', '#8c8c90', '#dfe6ee'],
  autumn: ['#9a9448', '#5f452f', '#a8713c', '#8f897e', '#8f7c62'], dunes: ['#b3aa72', '#cbb189', '#c0a878', '#b0a48e', '#d2b98e'], desert: ['#b0a060', '#b98556', '#b88f60', '#b07650', '#c59868'], erg: ['#d0a468', '#d0a468', '#d0a468', '#c08850', '#d6aa6c'],
};
export class Terrain {
  constructor(W, L, q) {
    this.W = W; this.q = q; const N = W.N, v = W.v; this.group = new THREE.Group(); this.chunks = [];
    this.tH = new THREE.DataTexture(W.H, N, N, THREE.RedFormat, THREE.FloatType); this.tH.needsUpdate = true;
    this.nor = new Uint8Array(N * N * 4); this.tN = new THREE.DataTexture(this.nor, N, N); this.tN.magFilter = THREE.LinearFilter; this.tN.minFilter = THREE.LinearMipmapLinearFilter; this.tN.generateMipmaps = true; this.tN.anisotropy = 4;
    const map = new Uint16Array(N * N * 4), hf = THREE.DataUtils.toHalfFloat, P = W.path, can = this.canopy();
    // tabuľka polovičných floatov pre rýchlosť
    const tab = new Uint16Array(4096); for (let i = 0; i < 4096; i++) tab[i] = hf((i - 2048) / 64); const enc = f => tab[clamp(Math.round(f * 64) + 2048, 0, 4095)];
    for (let i = 0; i < N * N; i++) { const near = W.NEAR[i] !== 65535, e = near ? W.D[i] - P.W[W.NEAR[i]] / 2 : 20; map[i * 4] = enc(e); map[i * 4 + 1] = enc(near ? W.LAT[i] : 0); map[i * 4 + 2] = enc(can[i] / 255 * 8); let wet = 0; map[i * 4 + 3] = enc(wet); }
    if (W.T.stream) { const c = W.cell; for (let z = 0; z < N; z += 1) for (let x = 0; x < N; x += 1) { const I = z * N + x; const [, d] = W.T.stream.at(x * c - W.half, z * c - W.half); if (d < 9) map[I * 4 + 3] = enc(8 * smooth(8.5, 3, d)); } }
    if (v.water) for (let i = 0; i < N * N; i++) { const l = v.biome === 'dunes' ? -2.4 : -9; map[i * 4 + 3] = enc(8 * smooth(l + 2.4, l + .2, W.H[i])); }
    this.can = can; this.tM = new THREE.DataTexture(map, N, N, THREE.RGBAFormat, THREE.HalfFloatType); this.tM.magFilter = this.tM.minFilter = THREE.LinearFilter; this.tM.needsUpdate = true;
    const pal = (PAL[v.biome] || PAL.mixed).map(c => new THREE.Color(c)); const soil = new THREE.Color(W.soil.col); this.grassCol = pal[0];
    this.tint = [pal[0].clone().multiplyScalar(1.7), soil.clone().multiplyScalar(2.25), pal[2].clone().multiplyScalar(1.75), pal[3].clone().multiplyScalar(1.6), pal[4].clone().multiplyScalar(1.7)];
    const grassy = { quarry: .25, desert: -.35, erg: -2, dunes: -.05, snow: 1.2, patagonia: .45, eucalypt: .3, alpine: .7 }[v.biome] ?? .9; this.grassy = grassy;
    this.U = { tH: { value: this.tH }, tN: { value: this.tN }, tM: { value: this.tM }, tA: { value: L.alb }, tR: { value: L.nor }, uN: { value: N }, uCell: { value: W.cell }, uTint: { value: this.tint.map(c => new THREE.Vector3(c.r, c.g, c.b)) }, uGrassy: { value: grassy }, uSnow: { value: v.biome === 'snow' ? 1 : 0 }, uSoft: { value: v.soil === 'sand' || v.soil === 'snow' ? 1 : 0 } };
    G.uHalf.value = W.half; G.uBake.value = this.tN;
    const HFN = `uniform highp sampler2D tH; uniform float uN,uCell; float hT(ivec2 p){ return texelFetch(tH,clamp(p,ivec2(0),ivec2(int(uN)-1)),0).r; }`; this.HFN = HFN;
    const LOOK = `uniform mediump sampler2DArray tA,tR; uniform sampler2D tM; uniform vec3 uTint[5]; uniform float uN,uCell,uGrassy,uSnow,uSoft; vec3 gTN; float gRough; float gAO;
      float hh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}`;
    this.mat = patch(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }), {
      key: 'terrain', uniforms: this.U, vPars: HFN,
      vNormal: 'objectNormal=vec3(0.,1.,0.);',
      vBegin: `vec3 wq=(modelMatrix*vec4(position.x,0.,position.z,1.)).xyz; ivec2 ip=ivec2(floor((wq.xz+vec2(uCell*(uN-1.)*.5))/uCell+.5)); transformed.y=hT(ip)-position.y*2.5;`,
      fPars: LOOK,
      fColor: `
        vec2 muv=(vWPos.xz+uHalf)/(2.*uHalf); vec2 tuv=(muv*(uN-1.)+.5)/uN; vec4 nb=texture2D(uBake,tuv); vec3 N0; N0.xz=nb.xy*2.-1.; N0.y=sqrt(max(.02,1.-dot(N0.xz,N0.xz))); vec4 mp=texture2D(tM,tuv);
        vec3 V0=cameraPosition-vWPos; float dist=length(V0); vec2 p=vWPos.xz; float m1=nn(p*.021)*.6+nn(p*.077+7.)*.4, m2=nn(p*.31+3.);
        float edge=mp.r+(nn(p*1.3)-.5)*1.5+(nn(p*.35)-.5)*1.6; float trk=1.-smoothstep(-.5,.7,edge); float forest=clamp(mp.b/8.,0.,1.); float wet=clamp(mp.a/8.,0.,1.); float slope=1.-N0.y;
        // koľaje pozdĺž trate
        float lat=mp.g; float rl=lat*1.55+(nn(p*.09)-.5)*3.2; float rut=trk*(smoothstep(.30,.0,abs(fract(rl)-.5))*(.35+.65*nn(p*.16+20.))); float groove=trk*(nn(vec2(lat*7.+nn(p*.4)*2.,(p.x+p.y)*.12))-.5);
        float w[5]; w[3]=smoothstep(.16,.34,slope+(m2-.5)*.10+(m1-.5)*.06)*(1.-uSoft*.55); w[1]=trk*1.6+smoothstep(.55,.8,m2*.5+m1*.7-uGrassy*.35)*.55; w[2]=forest*1.35*(1.-trk)+smoothstep(.10,.2,slope)*.25; w[4]=wet*1.1+smoothstep(.62,.85,m2)*.28*(1.-trk)+(1.-smoothstep(-.4,.6,uGrassy))*.8; w[0]=max(0.,uGrassy*(1.-forest*.75)+(m1-.5)*.7)*(1.-trk); w[3]*=(1.-trk*.75);
        float sc=.42; vec2 u1=p*sc; vec2 u2=mat2(.8,-.6,.6,.8)*p*.105; vec4 c[5]; float mx=0.; float far=smoothstep(14.,70.,dist);
        for(int i=0;i<5;i++){ if(w[i]>.01){ vec4 a=texture(tA,vec3(u1,float(i))); vec4 b=texture(tA,vec3(u2,float(i))); if(i==3){ vec3 an=abs(N0); vec4 e1=texture(tA,vec3(vWPos.xy*.21,3.)),e2=texture(tA,vec3(vWPos.zy*.21,3.)); a=mix(a,(an.z>an.x)?mix(e1,e2,smoothstep(.7,1.,an.x/an.z)*.5):mix(e2,e1,smoothstep(.7,1.,an.z/an.x)*.5),smoothstep(.45,.7,1.-an.y+.25)); } c[i]=mix(a,b,.28+.5*far); c[i].a=mix(a.a,b.a,.3); w[i]=w[i]*(.35+c[i].a); mx=max(mx,w[i]); } else { c[i]=vec4(0.); w[i]=0.; } }
        vec3 alb=vec3(0.); float sw=0.; vec3 tn=vec3(0.); for(int i=0;i<5;i++){ float k=max(0.,w[i]-mx+.22); if(k>0.){ alb+=c[i].rgb*uTint[i]*k; vec3 t=texture(tR,vec3(u1,float(i))).rgb; tn+=t*k; sw+=k; } } alb/=sw; tn/=sw;
        alb*=mix(.80,1.20,m1)*mix(.92,1.08,m2); vec2 dn=(tn.xy*2.-1.)*mix(1.,.25,smoothstep(10.,60.,dist)); float ao=tn.z;
        // vlhká, uježdená hlina v koľajach a sypký okraj
        alb*=1.-rut*.34; alb*=1.+groove*.22; float bermE=smoothstep(-1.6,-.2,mp.r)*trk; alb*=1.+bermE*.16; ao*=1.-rut*.25;
        float W0=clamp(uWet*(.55+.45*trk)+wet*.8,0.,1.); float pud=W0*trk*smoothstep(.55,.75,rut*.7+m2*.55)*step(slope,.06); if(uSnow>.5){ alb=mix(alb,vec3(.86,.91,.97)*(.8+.3*c[0].a),(1.-trk*.55)*(1.-smoothstep(.25,.42,slope))*.85); W0*=.3; }
        alb*=mix(1.,.55,W0); alb=mix(alb,uTint[1]*.13,pud*.8); dn*=1.-pud;
        // jemný detail zblízka: hrudky, kamienky, steblá
        float nd=1.-smoothstep(5.,20.,dist); if(nd>.01){ float li=trk>.5?1.:(w[3]>=mx-.01?3.:(w[0]>=mx-.01?0.:2.)); vec2 u3=mat2(.6,.8,-.8,.6)*p*1.55; vec4 f=texture(tA,vec3(u3,li)); vec3 fn=texture(tR,vec3(u3,li)).rgb; alb*=mix(1.,.42+f.a*1.12,nd*.75); dn+=(fn.xy*2.-1.)*nd*.8; ao*=mix(1.,fn.z,nd*.6); }
        gRough=mix(mix(.97,.62,W0),.06,pud); gAO=ao*(1.-forest*.42);
        vec3 nG=normalize(vec3(N0.x-dn.x*1.35,N0.y,N0.z-dn.y*1.35));
        float bh=(-rut*.13+groove*.07+(c[1].a-.5)*trk*.05)*(1.-smoothstep(22.,60.,dist)); vec3 dpx=dFdx(vWPos),dpy=dFdy(vWPos),r1=cross(dpy,nG),r2=cross(nG,dpx); float det=dot(dpx,r1); vec3 gr=sign(det)*(dFdx(bh)*r1+dFdy(bh)*r2); nG=normalize(abs(det)*nG-clamp(gr,-abs(det)*.9,abs(det)*.9)); gTN=normalize((viewMatrix*vec4(nG,0.)).xyz); diffuseColor.rgb=max(alb,vec3(.004));`,
      fRough: 'roughnessFactor=gRough;', fNormal: 'normal=gTN;',
      fLight: 'float cn=mix(1.,nb.a,smoothstep(34.,58.,distance(vWPos.xz,uFocus.xz))); directLight.color*=nb.b*cn;',
      fAO: 'reflectedLight.indirectDiffuse*=gAO; reflectedLight.indirectSpecular*=gAO*gAO;',
    });
    this.build();
  }
  canopy() { // hustota korún stromov ako mapa tieňa a lesnej pôdy
    const { W } = this, N = W.N, o = new Uint8Array(N * N), c = W.cell; for (const t of W.trees) { const R = (t.type === 'bush' ? 1.2 : t.type === 'cactus' ? .1 : 4.2) * t.s, cx = (t.x + W.half) / c, cz = (t.z + W.half) / c, r = R / c; for (let z = Math.max(0, Math.ceil(cz - r)); z <= Math.min(N - 1, cz + r); z++) for (let x = Math.max(0, Math.ceil(cx - r)); x <= Math.min(N - 1, cx + r); x++) { const d = hyp(x - cx, z - cz) / r; if (d < 1) { const I = z * N + x; o[I] = Math.min(255, o[I] + 150 * (1 - d * d)); } } } return o;
  }
  build() {
    const { W } = this, S = 48, N = W.N; this.S = S; this.geos = [1, 2, 4, 8].map(st => { const n = S / st, pos = [], idx = []; for (let z = -1; z <= n + 1; z++) for (let x = -1; x <= n + 1; x++) { const sk = x < 0 || z < 0 || x > n || z > n; pos.push(clamp(x, 0, n) * st * W.cell, sk ? st : 0, clamp(z, 0, n) * st * W.cell); } const w = n + 3; for (let z = 0; z < w - 1; z++) for (let x = 0; x < w - 1; x++) { const a = z * w + x; idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).fill(0).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(idx); return g; });
    const box = new THREE.Box3(); for (let z = 0; z < N - 1; z += S) for (let x = 0; x < N - 1; x += S) { let a = 1e9, b = -1e9; for (let j = z; j <= Math.min(N - 1, z + S); j += 2) for (let i = x; i <= Math.min(N - 1, x + S); i += 2) { const h = W.H[j * N + i]; if (h < a) a = h; if (h > b) b = h; } const m = new THREE.Mesh(this.geos[3], this.mat); m.position.set(x * W.cell - W.half, 0, z * W.cell - W.half); m.frustumCulled = false; m.receiveShadow = true; m.userData = { box: new THREE.Box3(new THREE.Vector3(m.position.x, a - 3, m.position.z), new THREE.Vector3(m.position.x + S * W.cell, b + 1, m.position.z + S * W.cell)) }; m.matrixAutoUpdate = false; m.updateMatrix(); this.group.add(m); this.chunks.push(m); }
    // vzdialené okolie
    const R = [], ring = 150; for (let i = 0; i < 60; i++) R.push(W.half * .82 * Math.pow(1.058, i)); const pos = [], uv = [], idx = []; const col = [], c = new THREE.Color();
    for (let i = 0; i < R.length; i++) for (let k = 0; k <= ring; k++) { const a = k / ring * Math.PI * 2, sx = Math.cos(a), sz = Math.sin(a), q = 1 / Math.max(Math.abs(sx), Math.abs(sz)), f = lerp(q, 1, smooth(W.half, W.half * 5, R[i])), x = sx * R[i] * f, z = sz * R[i] * f, inn = Math.max(Math.abs(x), Math.abs(z)); pos.push(x, W.fars(x, z) - (inn < W.half - 1 ? 14 : 0) - .1, z); }
    for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < ring; k++) { const a = i * (ring + 1) + k, b = a + ring + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const v = W.v, wood = { alpine: .75, spruce: .95, mixed: .8, autumn: .95, quarry: .7, nordic: .8, tropic: .9, patagonia: .5, eucalypt: .6, vineyard: .6, snow: .8, meadow: .35, pine: .85 }[v.biome] || 0, fc = { autumn: ['#7a4a22', '#a86a2a'], tropic: ['#2f5226', '#4f7a34'], snow: ['#5a6a68', '#c6d2da'], eucalypt: ['#4a5a3c', '#6a7a50'] }[v.biome] || ['#24361f', '#44602e'];
    this.farMat = patch(new THREE.MeshStandardMaterial({ roughness: 1 }), { key: 'far', noBake: true, uniforms: { tA: this.U.tA, uTint: this.U.uTint, uF1: { value: new THREE.Color(fc[0]) }, uF2: { value: new THREE.Color(fc[1]) }, uWood: { value: wood }, uSnowL: { value: { alpine: 520, patagonia: 420, snow: 60 }[v.biome] || 9999 } },
      fPars: `uniform mediump sampler2DArray tA; uniform vec3 uTint[5]; uniform vec3 uF1,uF2; uniform float uWood,uSnowL; float hh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}`,
      fColor: `vec3 nW=normalize((vec4(normalize(vNormal),0.)*viewMatrix).xyz); vec2 p=vWPos.xz; float m=nn(p*.008)*.6+nn(p*.03)*.4; vec3 gr=uTint[0]*texture(tA,vec3(p*.05,0.)).rgb; vec3 fo=mix(uF1,uF2,nn(p*.16)*nn(p*.43+4.)*1.5); float w=smoothstep(.0,.22,uWood-1.+m+.35)*(1.-smoothstep(uSnowL*.55,uSnowL*.9,vWPos.y+m*90.)); vec3 c=mix(gr,fo*.8,w*step(.01,uWood));
        float rk=smoothstep(.20,.42,1.-nW.y+(m-.5)*.12); c=mix(c,uTint[3]*texture(tA,vec3(p*.013+vWPos.y*.02,3.)).rgb*.9,rk); float sn=smoothstep(uSnowL,uSnowL*1.35,vWPos.y+m*160.)*(1.-smoothstep(.28,.55,1.-nW.y)); c=mix(c,vec3(.88,.92,.97),sn); diffuseColor.rgb=c;` });
    this.far = new THREE.Mesh(g, this.farMat); this.far.frustumCulled = false; this.group.add(this.far);
  }
  bake(az) { // tieň kopcov + normály
    const { W } = this, N = W.N, H = W.H, c = W.cell, s = G.uSun.value, l = Math.hypot(s.x, s.z), dx = s.x / l, dz = s.z / l, tan = s.y / l, o = this.nor, st = 2; const sh = new Float32Array(Math.ceil(N / st) ** 2), M = Math.ceil(N / st);
    let mx = -1e9; for (let i = 0; i < H.length; i += 7) if (H[i] > mx) mx = H[i];
    for (let z = 0; z < M; z++) for (let x = 0; x < M; x++) { const X = x * st, Z = z * st, h = H[Math.min(N - 1, Z) * N + Math.min(N - 1, X)]; let v = 1; for (let d = 2.5, i = 0; i < 26; i++, d *= 1.17) { const px = Math.round(X + dx * d), pz = Math.round(Z + dz * d); if (px < 0 || pz < 0 || px >= N || pz >= N) break; const hh = h + .25 + d * c * tan; if (hh > mx) break; const q = 1 - (H[pz * N + px] - hh) / (d * c * .07); if (q < v) v = q; if (v <= 0) break; } sh[z * M + x] = v < 0 ? 0 : v; }
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const I = z * N + x, a = H[z * N + Math.max(0, x - 1)], b = H[z * N + Math.min(N - 1, x + 1)], e = H[Math.max(0, z - 1) * N + x], f = H[Math.min(N - 1, z + 1) * N + x], nx = (a - b) / (2 * c), nz = (e - f) / (2 * c), k = 1 / Math.sqrt(1 + nx * nx + nz * nz), J = I * 4; o[J] = (nx * k * .5 + .5) * 255; o[J + 1] = (nz * k * .5 + .5) * 255; const fx = x / st, fz = z / st, ix = Math.min(M - 2, fx | 0), iz = Math.min(M - 2, fz | 0), u = fx - ix, w = fz - iz, q = iz * M + ix; o[J + 2] = 255 * ((sh[q] * (1 - u) + sh[q + 1] * u) * (1 - w) + (sh[q + M] * (1 - u) + sh[q + M + 1] * u) * w); }
    // tieň korún posunutý v smere od slnka
    const off = clamp(5 / tan, 0, 22) / c; for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const px = clamp(Math.round(x + dx * off), 0, N - 1), pz = clamp(Math.round(z + dz * off), 0, N - 1); o[(z * N + x) * 4 + 3] = 255 - this.can[pz * N + px] * .82; }
    this.tN.needsUpdate = true;
  }
  update(cam, fr) { const p = cam.position, d = this.q.near < 40 ? .7 : 1; for (const m of this.chunks) { const b = m.userData.box; if (!(m.visible = fr.intersectsBox(b))) continue; const D = b.distanceToPoint(p) / d, l = D < 38 ? 0 : D < 95 ? 1 : D < 230 ? 2 : 3; m.geometry = this.geos[l]; } }
  dispose() { this.geos.forEach(g => g.dispose()); this.far.geometry.dispose(); this.mat.dispose(); this.farMat.dispose(); [this.tH, this.tN, this.tM].forEach(t => t.dispose()); }
}
