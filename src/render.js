// Rendu du monde : terrain à niveaux de détail, ciel, lumière, météo.
import * as THREE from 'three';
import { height, ground, HALF, NOC, MER, clamp, lerp, smooth, rng } from './world.js';
import { shared, fx, TRI, SOFT, softU, soft } from './gfx.js';
export { shared };

// ================================================================ Terrain (quadtree)
const N = 32, W = N + 3;
let terrainIndex;
function makeIndex() { const a = []; for (let j = 0; j < W - 1; j++) for (let i = 0; i < W - 1; i++) { const p = j * W + i; a.push(p, p + W, p + 1, p + 1, p + W, p + W + 1); } return new THREE.BufferAttribute(new Uint16Array(a), 1); }
const H = new Float32Array(W * W), G = new Float64Array(10);
class Node { constructor(x, z, size) { this.x = x; this.z = z; this.size = size; this.kids = null; this.mesh = null; this.used = 0; this.queued = false; this.lo = -40; this.hi = 420; } }
function terrainMaterial() {
  return fx(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }), 'terrain', {
    vs: s => s.replace('#include <common>', '#include <common>\nattribute vec4 bio; varying vec4 vBio; varying vec3 vWP; varying vec3 vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBio = bio; vWP = (modelMatrix*vec4(position,1.)).xyz; vWN = normal;'),
    fs: s => s.replace('#include <common>', `#include <common>\n${TRI} varying vec4 vBio; varying vec3 vWP; varying vec3 vWN; vec3 gN,gE=vec3(0.); float gRo,gW=0.; vec2 gL;
      void lay(inout vec4 A,inout vec4 B,vec2 u,float l,float w,float nr,float D){ if(w<.02) return; vec4 a=texture(tA,vec3(u*.42,l)),b=texture(tB,vec3(u*.42,l)); if(D<18.){ float s=texture(tA,vec3((u+gL*.016)*.42,l)).a; a.rgb*=1.-clamp((s-a.a-.05)*(l==3.||l==4.?.5:1.7),0.,.6)*(1.-smoothstep(9.,18.,D)); } /* ombre des petits reliefs */ vec2 v=mat2(.8,.6,-.6,.8)*u*.093; float f=smoothstep(7.,42.,D); a=mix(a,texture(tA,vec3(v,l)),f*.6); b=mix(b,texture(tB,vec3(v,l)),f*.6); float k=w*exp2((a.a+w)*6.5); /* le plus haut l'emporte : l'herbe dépasse de la terre au lieu de s'y fondre */ A+=a*k; B+=b*k; gW+=k; }`)
      .replace('#include <color_fragment>', `
        float D=length(vWP-cameraPosition); vec3 wn=normalize(vWN); vec4 nB=texture2D(uNoise,vWP.xz*.013), nC=texture2D(uNoise,vWP.xz*.0021), nD=texture2D(uNoise,vWP.xz*.11);
        gL=uLightDir.xz/max(uLightDir.y,.28); float noc=step(vWP.z,-4000.), cendre=max(-vBio.x,0.)*noc, luit=max(-vBio.y,0.)*noc, desert=max(vBio.x,0.), snow=max(vBio.y,0.), lit=max(vBio.z,0.), gr=max(vBio.w,0.), piste=smoothstep(.15,.7,-vBio.w); float dirt=smoothstep(.56,.74,nB.a*.7+nD.r*.3)*(1.-snow)*(1.-desert);
        float rk=1.-smoothstep(.70,.79,wn.y+(nB.r-.5)*.25+(nD.r-.5)*.16-snow*.06);
        vec4 A=vec4(0.),B=vec4(0.); vec2 u=vWP.xz; float sandy=max(desert,(1.-gr)*(1.-snow)*(1.-lit)*mix(smoothstep(7.5,4.,vWP.y),cendre,noc)), terre=max(dirt,piste); float sn=smoothstep(.25,.6,snow+(nD.r-.5)*.5);
        if(rk<.98){ lay(A,B,u,4.,sn,1.,D); lay(A,B,u,3.,sandy*(1.-sn),1.,D); lay(A,B,u,5.,(terre*.9+.04)*(1.-sn)*(1.-desert*.8),1.,D); lay(A,B,u,1.,lit*(1.-sn)*(1.-terre)*smoothstep(.35,.6,nB.r+.12),1.,D); lay(A,B,u,0.,(1.-sandy)*(1.-sn)*(1.-max(dirt*.8,piste))*mix(1.,.55,lit),1.,D); } vec3 alb=A.rgb/max(gW,.001); vec4 nb=B/max(gW,.001); vec3 g3=vec3(nb.x*2.-1.,0.,nb.y*2.-1.);
        g3=clamp(g3,-1.5,1.5); vec3 tint=vColor.rgb*mix(1.,.72,dirt*(1.-snow)); tint=mix(tint,vec3(dot(tint,vec3(.35,.5,.15)))*vec3(1.12,.95,.75),dirt*.55); alb*=2.35*tint*(.8+.4*nB.r)*(.82+.36*nC.a); float ro=clamp(nb.z,.3,1.); float ao=clamp(nb.w,.2,1.1);
        if(rk>.02){ vec3 rn; float far=smoothstep(30.,140.,D); vec4 a=tri4(tA,vWP*.17,wn,2.),b=triN(vWP*.17,wn,2.,rn); vec3 rn2; vec4 a2=tri4(tA,vWP*.034+.3,wn,2.),b2=triN(vWP*.034+.3,wn,2.,rn2); a=mix(a,a2,.35+.45*far); rn=mix(rn,rn2,.35+.45*far);
          float st=texture2D(uNoise,vec2(vWP.y*.021+nB.r*.09,.3)).r; vec3 red=mix(vec3(.36,.14,.07),vec3(.74,.41,.22),smoothstep(.3,.7,st)); vec3 grey=mix(vec3(.17,.165,.155),vec3(.36,.345,.32),nB.r); grey=mix(grey,mix(vec3(.075,.07,.075),vec3(.17,.16,.165),nB.r),noc*(.55+.45*cendre)); vec3 rc=mix(grey,red,smoothstep(.3,.6,desert))*a.rgb*2.1; float moss=smoothstep(.62,.8,wn.y+a.a*.25)*(1.-desert)*(1.-snow)*(1.-cendre); rc=mix(rc,mix(vec3(.1,.14,.045),vec3(.03,.13,.13),noc)*a.a*2.,moss*.75);
          float k=smoothstep(.0,1.,clamp((rk-.5)*2.4+.5+(a.a-.5)*.9,0.,1.)); alb=mix(alb,rc,k); g3=mix(g3,rn*1.35,k); ro=mix(ro,.82,k); ao=mix(ao,b.w,k); }
        float wet=max(uWet*(1.-snow),smoothstep(.9,.1,vWP.y+(nD.r-.5)*.6)); float pud=uWet*smoothstep(.62,.7,nB.r+nD.a*.16)*smoothstep(.95,.99,wn.y)*(1.-snow)*(1.-desert); alb*=mix(1.,.55,wet); ro=mix(ro,.32,wet*.75); ro=mix(ro,.04,pud); g3*=1.-pud*.95; if(vWP.y<0.) alb*=.75;
        gAO=ao*mix(1.,.9,gr*(1.-smoothstep(20.,90.,D))); gN=g3; gRo=ro; diffuseColor.rgb=alb;
        if(noc>.5){ // braises dans les fentes de la cendre, mousse qui luit dans la sylve
          if(cendre>.3){ vec2 q=vWP.xz+vWP.y*.35; float f1=abs(texture2D(uNoise,q*.017).r-.5),f2=abs(texture2D(uNoise,q*.043+.31).a-.5); float zone=smoothstep(.5,.7,texture2D(uNoise,q*.0031+.7).r)*smoothstep(.45,.8,cendre); float f=smoothstep(.022,.0,f1+f2*.22)*zone; float pul=.65+.35*sin(uTime*.7+texture2D(uNoise,q*.01).r*12.); gE=mix(vec3(2.6,.32,.03),vec3(4.2,1.5,.25),f*f)*f*pul*(.5+.5*A.a/max(gW,.001)); diffuseColor.rgb*=1.-f*.7; }
          if(luit>.05){ float s=smoothstep(.7,.82,texture2D(uNoise,vWP.xz*.35).r*.6+texture2D(uNoise,vWP.xz*1.7).a*.4)*luit*(1.-smoothstep(35.,110.,D)); gE+=vec3(.06,.62,.55)*s*(.6+.4*sin(uTime*.9+vWP.x*.3+vWP.z*.2)); } }`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gE;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRo;')
      .replace('#include <normal_fragment_maps>', 'normal=normalize(normal+(viewMatrix*vec4(gN,0.)).xyz*mix(1.,.55,smoothstep(60.,400.,D)));'),
  });
}
export class Terrain {
  constructor(scene) { this.group = new THREE.Group(); scene.add(this.group); terrainIndex = makeIndex(); this.mat = terrainMaterial(); this.iles = [new Node(-HALF, -HALF, HALF * 2), new Node(NOC.x - HALF, NOC.z - HALF, HALF * 2)]; this.root = this.iles[0]; this.queue = []; this.frame = 0; this.count = 0; this.detail = 1.7; this.iles.forEach(n => this.build(n)); }
  build(n) {
    const st = n.size / N, pos = new Float32Array(W * W * 3), nor = new Float32Array(W * W * 3), col = new Float32Array(W * W * 3), bio = new Float32Array(W * W * 4); let lo = 1e9, hi = -1e9;
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) H[j * W + i] = height(n.x + (i - 1) * st, n.z + (j - 1) * st);
    const skirt = n.size * 0.05 + 1;
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i, ci = clamp(i, 1, W - 2), cj = clamp(j, 1, W - 2), c = cj * W + ci, h = H[c], x = (ci - 1) * st, z = (cj - 1) * st, edge = ci !== i || cj !== j;
      pos[k * 3] = x; pos[k * 3 + 1] = edge ? h - skirt : h; pos[k * 3 + 2] = z; const dx = H[c - 1] - H[c + 1], dz = H[c - W] - H[c + W], l = 1 / Math.hypot(dx, 2 * st, dz); nor[k * 3] = dx * l; nor[k * 3 + 1] = 2 * st * l; nor[k * 3 + 2] = dz * l;
      ground(n.x + x, n.z + z, h, G); col[k * 3] = G[0]; col[k * 3 + 1] = G[1]; col[k * 3 + 2] = G[2]; bio[k * 4] = G[4]; bio[k * 4 + 1] = G[5]; bio[k * 4 + 2] = G[9]; bio[k * 4 + 3] = G[3]; if (h < lo) lo = h; if (h > hi) hi = h;
    }
    const g = new THREE.BufferGeometry(); g.setIndex(terrainIndex); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('bio', new THREE.BufferAttribute(bio, 4)); n.lo = lo; n.hi = hi;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(n.size / 2, (lo + hi) / 2, n.size / 2), Math.hypot(n.size * 0.71, (hi - lo) / 2 + skirt));
    const m = new THREE.Mesh(g, this.mat); m.position.set(n.x, 0, n.z); m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); m.visible = false; m.renderOrder = 2; this.group.add(m); n.mesh = m; n.queued = false; this.count++;
  }
  dist(n, p) { const dx = Math.max(n.x - p.x, 0, p.x - n.x - n.size), dz = Math.max(n.z - p.z, 0, p.z - n.z - n.size); return Math.hypot(dx, dz, Math.max(0, p.y - n.hi)); }
  visit(n, p) {
    n.used = this.frame;
    if (n.size > 64 && this.dist(n, p) < n.size * this.detail) {
      if (!n.kids) { const s = n.size / 2; n.kids = [new Node(n.x, n.z, s), new Node(n.x + s, n.z, s), new Node(n.x, n.z + s, s), new Node(n.x + s, n.z + s, s)]; }
      let ok = true; for (const k of n.kids) { k.used = this.frame; if (!k.mesh) { ok = false; if (!k.queued) { k.queued = true; this.queue.push(k); } } } if (ok) { for (const k of n.kids) this.visit(k, p); return; }
    } n.mesh.visible = true;
  }
  purge(n) { if (!n.kids) return; if (n.kids.every(k => this.frame - k.used > 500)) { for (const k of n.kids) this.drop(k); n.kids = null; } else n.kids.forEach(k => this.purge(k)); }
  drop(n) { if (n.kids) n.kids.forEach(k => this.drop(k)); if (n.mesh) { n.mesh.geometry.dispose(); this.group.remove(n.mesh); n.mesh = null; this.count--; } n.dead = true; }
  update(p, budget = 3) {
    this.frame++; for (const m of this.group.children) m.visible = false; this.root = this.iles[p.z < MER ? 1 : 0]; this.visit(this.root, p);
    if (this.queue.length) { const t = performance.now(); this.queue = this.queue.filter(n => !n.dead); this.queue.sort((a, b) => (this.dist(b, p) - b.size) - (this.dist(a, p) - a.size)); while (this.queue.length && performance.now() - t < budget) this.build(this.queue.pop()); }
    if (this.frame % 200 === 0) this.iles.forEach(n => this.purge(n));
  }
  settle(p) { for (let i = 0, n = -1; i < 14 && n !== this.count; i++) { n = this.count; this.update(p, 1e9); } this.update(p, 1e9); }
}

// ================================================================ Ciel et lumière
const C = h => new THREE.Color(h);
const KEYS = [ // hauteur du soleil, zénith, horizon, astre, intensité, ambiance, intensité ambiante
  [-0.25, C(0x040a1e), C(0x15233f), C(0x9db8ff), 1.0, C(0x5a7ab8), 1.7], [-0.08, C(0x16234e), C(0x5a4a68), C(0x9db8ff), 0.15, C(0x6a7ab0), 1.8],
  [0.03, C(0x35508e), C(0xe58a5a), C(0xff8a45), 1.7, C(0x9a90b8), 2.1], [0.22, C(0x3a74bc), C(0xe4bd94), C(0xffc587), 3.9, C(0xa8b8d8), 2.4],
  [0.5, C(0x2766bb), C(0xa6c9e4), C(0xfff0d6), 5.0, C(0xb4cdee), 2.6], [1.01, C(0x1f5db4), C(0x9fc6e6), C(0xfff6e6), 5.2, C(0xb8d2f0), 2.7]];
const MOOD = { top: C(0x1a1330), hor: C(0x6d3a5c), sun: C(0xff9a86), amb: C(0x8a7ab8) }, STORM = { top: C(0x14060c), hor: C(0x7a2420), sun: C(0xff7048), amb: C(0xa06070) };
export class Sky {
  constructor(scene) {
    this.scene = scene; this.top = shared.top.value; this.hor = shared.hor.value; this.sunC = shared.sunC.value; this.amb = C(0); this.sunDir = shared.sunDir.value; this.lightDir = shared.lightDir.value; this.rain = 0; this.night = 0; this.mood = 0; this.storm = 0; this.flash = 0; this.fd = 0.0004;
    const mk = (R, size, far) => { const l = new THREE.DirectionalLight(0xffffff, 0); l.castShadow = true; const c = l.shadow.camera; l.userData.R = R; c.left = c.bottom = -R; c.right = c.top = R; c.near = 1; c.far = far; l.shadow.mapSize.set(size, size); scene.add(l, l.target); return l; };
    this.light = mk(34, 3072, 420); this.light.shadow.bias = -0.0003; this.light.shadow.normalBias = 0.035; this.light.shadow.radius = 2.2; this.far = mk(150, 2048, 620); this.far.shadow.bias = -0.0008; this.far.shadow.normalBias = 0.2; this.far.shadow.radius = 1.4; this.far.shadow.autoUpdate = false; this.fr = 0;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x9a917a, 1); scene.add(this.hemi);
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(4000, 48, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: { top: shared.top, hor: shared.hor, sunC: shared.sunC, sun: shared.sunDir, night: shared.night, rain: shared.rain, time: shared.time, nz: shared.noise, ns: shared.noiseS, mood: shared.mood, storm: shared.storm, flash: shared.flash, aur: shared.aurore },
      vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position.z=gl_Position.w; }',
      fragmentShader: `varying vec3 d; uniform vec3 top,hor,sunC,sun; uniform float night,rain,time,mood,storm,flash,aur; uniform sampler2D nz,ns;
        float h21(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
        float dn(vec2 u,float h,float cov){ float n=texture2D(ns,u).r*.55+texture2D(ns,u*2.3+.3).g*.27+texture2D(ns,u*5.7-time*.0006).r*.13+texture2D(nz,u*14.).a*.07; float sh=1.-abs(h*2.-.75); return smoothstep(cov,cov+.17,n*(.78+.3*sh)); }
        void main(){ vec3 v=normalize(d); float y=max(v.y,0.); vec3 c=mix(hor,top,1.-exp(-y*4.2)); float sd=dot(v,sun); float up=smoothstep(-.12,.05,sun.y);
          c+=sunC*up*(1.-rain*.8)*(pow(max(sd,0.),7.)*.16+pow(max(sd,0.),90.)*.4); float disc=smoothstep(.99965,.9998,sd)*up; float md=dot(v,-sun);
          if(night>.01){ for(int k=0;k<2;k++){ vec3 g=v*(210.+float(k)*190.); vec3 id=floor(g); float s=h21(id+float(k)*7.); float r=length(fract(g)-.5); vec3 tn=mix(vec3(.7,.82,1.),vec3(1.,.85,.7),fract(s*77.)); c+=tn*step(.9925,s)*smoothstep(.36,.03,r)*night*smoothstep(0.,.25,v.y)*(.6+.5*sin(time*2.+s*900.))*(1.7-float(k)); }
            float mb=exp(-pow((v.x*.6+v.y*.4-v.z*.3)*3.2,2.)); vec2 vl=v.xz/(max(v.y,0.)+.45); float mw=texture2D(ns,vl*.55).r*texture2D(ns,vl*1.45+.37).g; /* projection plane : ni couture à l'ouest, ni éventail au zénith */ c+=vec3(.16,.17,.34)*night*mw*mb*1.5*smoothstep(.0,.3,v.y);
            float mr=length(v+sun)/.034; if(mr<1.&&md>0.){ float cr=texture2D(nz,(v.xz-v.y)*2.5).r; c+=mix(vec3(.85,.9,1.),vec3(1.3,.3,.16),smoothstep(.02,.07,hor.r-hor.b))*(1.6*(.55+.6*cr))*smoothstep(1.,.93,mr)*night; } c+=vec3(.25,.35,.6)*night*pow(max(md,0.),60.)*.35; }
          if(aur>.01&&v.y>.02){ // aurore : trois rideaux plissés, verts au pied, violets en haut
            vec2 q=v.xz/(v.y+.3); vec3 A=vec3(0.); for(int k=0;k<4;k++){ float f=float(k); if(k==3) q=-q; float x=q.x*.8+q.y*(.35-f*.3)+f*3.1,e=q.y*.8-q.x*.2+f*.95-1.1; e+=sin(x*1.15+time*.03+f*2.)*.42+sin(x*2.7-time*.021)*.13+(texture2D(ns,vec2(x*.045+time*.0006,f*.31)).r-.5)*1.7; float b=smoothstep(-.05,.05,e)*exp(-max(e,0.)*(2.1+f*.5)); float ray=.35+.9*smoothstep(.3,.75,texture2D(ns,vec2(x*.23-time*.0016,.2+f*.4)).r)*(.7+.5*texture2D(nz,vec2(x*.9,f*.3)).r); A+=mix(vec3(.04,.9,.55),vec3(.42,.16,.95),clamp(e*1.15,0.,1.))*b*ray*(1.-f*.22); }
            c+=A*aur*night*.6*smoothstep(.03,.22,v.y)*(1.-rain*.7); }
          float den=0.,T=1.; vec3 cc=vec3(0.); float cov=mix(mix(.47,.2,rain),.3,mood);
          if(v.y>.015){ vec3 lc=sunC*(.16+1.05*up)*(1.-rain*.6)*mix(1.,.28,night); vec3 am=mix(hor,top,.42)*mix(.8,.55,mood); vec2 sl=sun.xz*.016; for(int i=0;i<6;i++){ float h=(float(i)+.5)/6.; vec2 uv=v.xz/(v.y+.1)*(.046+h*.0075)+time*vec2(.0006,.00025)*(1.+mood*3.); float a=dn(uv,h,cov); if(a>.01){ float ld=dn(uv+sl,h+.2,cov)*.6+dn(uv+sl*2.6,h+.4,cov)*.4; float bt=exp(-ld*2.6); float pw=1.-exp(-(a+.15)*3.); float ph=.75+pow(max(sd,0.),6.)*1.6; vec3 e=am*(.5+.6*h)+lc*bt*pw*ph; float al=a*.5; cc+=T*al*e; T*=1.-al; if(T<.04) break; } } den=(1.-T)*smoothstep(.015,.14,v.y); cc/=max(1.-T,.001); }
          c+=vec3(1.,.93,.8)*sunC*disc*14.*(1.-den)*(1.-rain); cc+=vec3(.75,.8,1.)*flash*(.6+texture2D(ns,v.xz*.7).r); c=mix(c,cc,den*.95); if(v.y<0.) c=hor; gl_FragColor=vec4(c,1.); }`,
    })); this.dome.frustumCulled = false; this.dome.renderOrder = 100; scene.add(this.dome);
  }
  place(l, cam, L, ahead) {
    const R = l.userData.R, tx = (R * 2) / l.shadow.mapSize.x, right = new THREE.Vector3(0, 1, 0).cross(L).normalize(), up = L.clone().cross(right), f = new THREE.Vector3(); cam.getWorldDirection(f); f.y = 0; f.normalize();
    const p = cam.position.clone().addScaledVector(f, R * ahead), x = Math.round(p.dot(right) / tx) * tx, y = Math.round(p.dot(up) / tx) * tx, z = p.dot(L); l.target.position.set(0, 0, 0).addScaledVector(right, x).addScaledVector(up, y).addScaledVector(L, z); l.position.copy(l.target.position).addScaledVector(L, R * 2 + 160); l.target.updateMatrixWorld(); l.updateMatrixWorld();
  }
  update(hour, cam, dt = 0.016) {
    const a = (hour - 6) / 12 * Math.PI, e = Math.sin(a); this.sunDir.set(Math.cos(a), e, 0.38).normalize(); const s = this.sunDir.y; let i = 0; while (i < KEYS.length - 2 && s > KEYS[i + 1][0]) i++;
    const A = KEYS[i], B = KEYS[i + 1], t = clamp((s - A[0]) / (B[0] - A[0]), 0, 1); this.top.lerpColors(A[1], B[1], t); this.hor.lerpColors(A[2], B[2], t); this.sunC.lerpColors(A[3], B[3], t); this.amb.lerpColors(A[5], B[5], t);
    const r = this.rain, lum = (this.hor.r + this.hor.g + this.hor.b) / 3, grey = new THREE.Color(lum * 0.62, lum * 0.68, lum * 0.76); this.hor.lerp(grey, r * 0.85); this.top.lerp(grey, r * 0.7); this.night = shared.night.value = 1 - smooth(-0.2, 0.02, s); shared.rain.value = r;
    // Ambiance de combat : le ciel vire au violet, puis au rouge sang face au Gardien
    const m = this.mood, q = this.storm, dk = lerp(1, 0.38, this.night), mix = (c, k, w) => c.lerp(new THREE.Color().lerpColors(MOOD[k], STORM[k], q).multiplyScalar(dk), m * w); mix(this.top, 'top', 0.82); mix(this.hor, 'hor', 0.78); mix(this.sunC, 'sun', 0.55); mix(this.amb, 'amb', 0.6); shared.mood.value = m; shared.storm.value = q;
    this.flash = Math.max(0, this.flash - dt * 3.2) * (Math.random() < 0.12 ? 0.4 : 1); this.flashV = this.flash * (this.kEcl ?? 1); shared.flash.value = this.flashV;
    this.lightDir.copy(this.sunDir); if (s < -0.08) this.lightDir.negate(); const bas = smooth(0, 0.035, Math.abs(s + 0.08)); /* la lumière passe par zéro quand la lune prend le relais du soleil */ if ((s < -0.08) !== this.lune) { this.lune = s < -0.08; shared.relief = true; } this.lightDir.y = Math.max(this.lightDir.y, 0.13); this.lightDir.normalize();
    this.light.color.copy(this.sunC); const I = lerp(A[4], B[4], t) * (1 - r * 0.78) * (1 - m * 0.42) * bas; this.light.intensity = I + this.flashV * 3; shared.li.value = I; this.hemi.color.copy(this.amb); this.hemi.intensity = lerp(A[6], B[6], t) * 1.12 * (1 + r * 0.1) * (1 + m * 0.5) + this.flashV * 2.5; shared.cloud.value = clamp(0.45 + r * 0.6 + m * 0.4, 0, 1);
    this.fd = lerp(0.00036, 0.0015, r) * lerp(1, 1.25, this.night) * (1 + m * 1.9 + q * m * 0.8); this.mist = lerp(0.16, 0.62, smooth(0.42, 0.05, Math.abs(s - 0.02))) * (1 - r * 0.3) + m * 0.3;
    this.place(this.light, cam, this.lightDir, 0.62); if (this.fr++ % 4 === 0) { this.place(this.far, cam, this.lightDir, 0.6); this.far.shadow.needsUpdate = true; }
  }
}

// ================================================================ Pluie, neige, lucioles, cendres de combat
export class Weather {
  constructor(scene) {
    const r = rng(5), box = 'vec3 wrap(vec3 b,vec3 v,vec3 s){ return mod(b*s+v*time-cameraPosition,s)-s*.5+cameraPosition; }';
    const mk = (count, dup) => { const a = new Float32Array(count * dup * 3), e = new Float32Array(count * dup); for (let i = 0; i < count; i++) { const v = [r(), r(), r()]; for (let k = 0; k < dup; k++) { a.set(v, (i * dup + k) * 3); e[i * dup + k] = k; } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1)); return g; };
    const mat = (vs, fs, blend) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: blend || THREE.NormalBlending, uniforms: { time: shared.time, amt: { value: 0 }, storm: shared.storm, ...softU() }, vertexShader: `attribute float e; uniform float time,amt; uniform vec2 uRes; varying float al,vz; ${box} void main(){ float px=uRes.y/1080.; ${vs} vz=gl_Position.w; }`, fragmentShader: `${SOFT} uniform float amt,storm; varying float al,vz; void main(){ float k=softVis(vz,.25); if(k<=0.) discard; ${fs} gl_FragColor.a*=k; }` });
    this.rain = new THREE.LineSegments(mk(7000, 2), mat('vec3 p=wrap(position,vec3(2.,-26.,1.),vec3(44.,30.,44.)); p+=vec3(-.05,.65,-.02)*e; al=(1.-e)*.3; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);', 'gl_FragColor=vec4(.68,.76,.86,al*amt);'));
    this.snow = new THREE.Points(mk(7000, 1), mat('vec3 p=wrap(position,vec3(1.6,-2.2,.7),vec3(50.,30.,50.)); p.x+=sin(time+position.y*40.)*.4; vec4 m=viewMatrix*vec4(p,1.); al=.9; gl_PointSize=clamp(50./-m.z,1.,9.)*px; gl_Position=projectionMatrix*m;', 'float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(.85,.9,1.),smoothstep(.5,.15,d)*al*amt);'));
    this.fly = new THREE.Points(mk(450, 1), mat('vec3 p=wrap(position,vec3(.3,.05,.2),vec3(60.,7.,60.)); p+=vec3(sin(time*.7+position.x*90.),sin(time+position.y*70.)*.4,cos(time*.6+position.z*80.))*.8; vec4 m=viewMatrix*vec4(p,1.); al=pow(max(0.,sin(time*1.4+position.x*300.)),2.); gl_PointSize=clamp(70./-m.z,1.,12.)*px; gl_Position=projectionMatrix*m;', 'float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(1.3,1.7,.5)*2.,smoothstep(.5,.0,d)*al*amt);', THREE.AdditiveBlending));
    this.ash = new THREE.Points(mk(1400, 1), mat('vec3 p=wrap(position,vec3(1.8,1.1,-.9),vec3(46.,20.,46.)); p+=vec3(sin(time*1.7+position.x*90.),sin(time*2.+position.y*70.)*.5,cos(time*1.3+position.z*80.))*.7; vec4 m=viewMatrix*vec4(p,1.); al=.4+.6*pow(max(0.,sin(time*3.+position.x*300.)),2.); gl_PointSize=clamp(38./-m.z,1.,7.)*px; gl_Position=projectionMatrix*m;', 'float d=length(gl_PointCoord-.5); gl_FragColor=vec4(mix(vec3(1.5,.7,2.6),vec3(3.4,.9,.25),storm),smoothstep(.5,.05,d)*al*amt);', THREE.AdditiveBlending));
    for (const m of [this.rain, this.snow, this.fly, this.ash]) { m.frustumCulled = false; soft(m, 3); scene.add(m); }
  }
  set(rain, snow, fly, ash) { for (const [m, v] of [[this.rain, rain], [this.snow, snow], [this.fly, fly], [this.ash, ash]]) { m.material.uniforms.amt.value = v; m.visible = v > 0.01; } }
}
