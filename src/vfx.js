// Effets : particules, éclairs, ondes de choc, marques au sol, barres de vie.
import * as THREE from 'three';
import { SOFT, softU, soft, shared } from './gfx.js';
export const rnd = (a, b) => a + Math.random() * (b - a);
const mat = (vs, fs, uni = {}, add = true) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { ...softU(), time: shared.time, nz: shared.noise, ...uni }, vertexShader: 'varying float vz; ' + vs, fragmentShader: SOFT + 'varying float vz; uniform float time; uniform sampler2D nz; ' + fs });

export class Particles {
  constructor(scene) {
    const n = this.n = 3000; this.i = 0; for (const [k, s] of [['p', 3], ['c', 4], ['s', 1], ['v', 3], ['life', 1], ['max', 1], ['g', 1], ['s0', 1]]) this[k] = new Float32Array(n * s); this.max.fill(1);
    const g = this.geo = new THREE.BufferGeometry(), A = (nm, a, s) => { const b = new THREE.BufferAttribute(a, s); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(nm, b); }; A('position', this.p, 3); A('col', this.c, 4); A('size', this.s, 1);
    const m = new THREE.Points(g, mat('attribute vec4 col; attribute float size; uniform vec2 uRes; varying vec4 c; void main(){ c=col; vec4 p=modelViewMatrix*vec4(position,1.); vz=-p.z; gl_PointSize=clamp(size*uRes.y*.85/-p.z,0.,uRes.y*.22); gl_Position=projectionMatrix*p; }', 'varying vec4 c; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.0,d); gl_FragColor=vec4(c.rgb*(1.1+1.9*a*a),c.a*a*softVis(vz,.3)*smoothstep(.35,2.2,vz)); }')); m.frustumCulled = false; soft(m, 6); scene.add(m); this.objets = [m]; this.C = new THREE.Color();
  }
  emit(x, y, z, o = {}) {
    const C = this.C.set(o.color ?? 0x9fe8ff), sp = o.speed ?? 3, s = o.spread ?? 0;
    for (let k = 0; k < (o.n ?? 10); k++) { const i = this.i = (this.i + 1) % this.n, a = rnd(-1, 1), b = rnd(-1, 1), c = rnd(-1, 1), q = sp * rnd(0.3, 1) / (Math.hypot(a, b, c) || 1), j = i * 3;
      this.p[j] = x + a * s; this.p[j + 1] = y + b * s; this.p[j + 2] = z + c * s; this.v[j] = a * q + (o.vx ?? 0); this.v[j + 1] = b * q + (o.up ?? 0); this.v[j + 2] = c * q + (o.vz ?? 0); this.c.set([C.r, C.g, C.b, 1], i * 4); this.life[i] = this.max[i] = (o.life ?? 0.7) * rnd(0.6, 1.2); this.g[i] = o.grav ?? 0; this.s0[i] = (o.size ?? 0.18) * rnd(0.6, 1.3); }
  }
  update(dt) {
    for (let i = 0; i < this.n; i++) { if (this.life[i] <= 0) { this.s[i] = 0; continue; } this.life[i] -= dt; const t = Math.max(0, this.life[i] / this.max[i]), k = i * 3; this.v[k + 1] -= this.g[i] * dt; this.p[k] += this.v[k] * dt; this.p[k + 1] += this.v[k + 1] * dt; this.p[k + 2] += this.v[k + 2] * dt; this.c[i * 4 + 3] = t; this.s[i] = this.s0[i] * (0.4 + 0.6 * t); }
    for (const a of ['position', 'col', 'size']) this.geo.attributes[a].needsUpdate = true;
  }
}
export class Bolts { // éclairs : rubans brisés face à la caméra
  constructor(scene) {
    this.N = 18; this.m = mat('attribute float u; varying float k; attribute float t; varying float q; void main(){ k=u; q=t; vec4 p=viewMatrix*vec4(position,1.); vz=-p.z; gl_Position=projectionMatrix*p; }', 'varying float k,q; uniform vec3 col; uniform float a; void main(){ float d=abs(k); gl_FragColor=vec4(mix(col,vec3(1.),smoothstep(.35,.0,d))*(smoothstep(1.,.0,d)*1.2+smoothstep(.3,.0,d)*5.),a*softVis(vz,.2)); }', { col: { value: new THREE.Color() }, a: { value: 1 } });
    this.l = Array.from({ length: 16 }, () => { const g = new THREE.BufferGeometry(), n = this.N, ix = []; for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); g.setIndex(ix); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); g.setAttribute('u', new THREE.BufferAttribute(new Float32Array(n * 2).map((_, i) => i % 2 ? 1 : -1), 1)); g.setAttribute('t', new THREE.BufferAttribute(new Float32Array(n * 2).map((_, i) => (i >> 1) / n), 1)); const mt = this.m.clone(); for (const k of ['tD', 'uRes', 'uNF', 'time', 'nz']) mt.uniforms[k] = this.m.uniforms[k]; const m = new THREE.Mesh(g, mt); m.frustumCulled = false; m.visible = false; soft(m, 7); scene.add(m); return { m, life: 0 }; }); this.i = 0;
  }
  add(a, b, color = 0x9fb0ff, w = 0.09, life = 0.22, jag = 0.05) { const o = this.l[this.i = (this.i + 1) % this.l.length], L = a.distanceTo(b); Object.assign(o, { a: a.clone(), b: b.clone(), w, life, max: life, jag: L * jag, re: 0 }); o.m.material.uniforms.col.value.set(color); o.m.visible = true; }
  update(dt, cam) {
    const d = new THREE.Vector3(), s = new THREE.Vector3(), p = new THREE.Vector3(), v = new THREE.Vector3();
    for (const o of this.l) { if (o.life <= 0) { o.m.visible = false; continue; } o.life -= dt; o.re -= dt; o.m.material.uniforms.a.value = Math.max(0, o.life / o.max); if (o.re > 0) continue; o.re = 0.04; const P = o.m.geometry.attributes.position; d.subVectors(o.b, o.a); let ox = 0, oy = 0, oz = 0;
      for (let i = 0; i < this.N; i++) { const t = i / (this.N - 1), e = Math.sin(t * Math.PI) * o.jag; ox = ox * 0.5 + rnd(-1, 1) * e; oy = oy * 0.5 + rnd(-1, 1) * e; oz = oz * 0.5 + rnd(-1, 1) * e; p.copy(o.a).addScaledVector(d, t); p.x += ox; p.y += oy; p.z += oz; v.subVectors(cam.position, p); s.crossVectors(d, v).normalize().multiplyScalar(o.w); P.setXYZ(i * 2, p.x + s.x, p.y + s.y, p.z + s.z); P.setXYZ(i * 2 + 1, p.x - s.x, p.y - s.y, p.z - s.z); } P.needsUpdate = true; }
  }
}
const waveG = new THREE.CylinderGeometry(1, 1, 1, 96, 1, true).translate(0, 0.5, 0), discG = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
const UV = 'varying vec2 u; void main(){ u=uv; vec4 p=modelViewMatrix*vec4(position,1.); vz=-p.z; gl_Position=projectionMatrix*p; }';
export const waveMesh = c => { const m = new THREE.Mesh(waveG, mat(UV, 'varying vec2 u; uniform vec3 col; uniform float a; void main(){ float n=texture2D(nz,vec2(u.x*6.,u.y*.4-time*1.6)).r; float f=smoothstep(1.,.0,u.y+(n-.5)*.9)*smoothstep(0.,.06,u.y); gl_FragColor=vec4(mix(col,vec3(1.,.85,.6),f*f*.6)*(.5+f*1.7),f*a*.8*softVis(vz,.5)); }', { col: { value: new THREE.Color(c) }, a: { value: 1 } })); m.frustumCulled = false; return soft(m, 5); };
export const markMesh = c => { const m = new THREE.Mesh(discG, mat(UV, 'varying vec2 u; uniform vec3 col; uniform float a,f; void main(){ float d=length(u-.5)*2.; float r=smoothstep(.06,.0,abs(d-.94))+smoothstep(f,f-.12,d)*.32*step(d,1.)+smoothstep(.03,.0,abs(d-f))*.8; if(d>1.02) discard; float n=texture2D(nz,u*2.+time*.1).r; gl_FragColor=vec4(col*(2.+n*2.),r*a*softVis(vz-1.4,1.)); }', { col: { value: new THREE.Color(c) }, a: { value: 1 }, f: { value: 0 } })); m.frustumCulled = false; return soft(m, 5); };
const barG = new THREE.PlaneGeometry(1, 1);
export const barMesh = () => { const m = new THREE.Mesh(barG, mat('uniform float w; varying vec2 u; void main(){ u=uv; vec4 p=viewMatrix*vec4(modelMatrix[3].xyz,1.); vz=-p.z-.6; p.xy+=position.xy*vec2(w,.085)*clamp(-p.z*.12,1.,2.6); gl_Position=projectionMatrix*p; }', 'varying vec2 u; uniform float f,g; void main(){ vec3 c=u.x<f?mix(vec3(.75,.12,.1),vec3(1.,.38,.25),u.y):u.x<g?vec3(1.,.85,.6):vec3(.03,.035,.045); float e=step(.012,u.x)*step(u.x,.988)*step(.18,u.y)*step(u.y,.82); gl_FragColor=vec4(mix(vec3(.01),c,e),(.55+.4*e*step(u.x,g))*softVis(vz,.5)); }', { w: { value: 0.95 }, f: { value: 1 }, g: { value: 1 } }, false)); m.frustumCulled = false; m.visible = false; return soft(m, 8); };
export const glowBall = (c, r) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat('varying vec2 u; uniform float r; void main(){ u=uv*2.-1.; vec4 p=viewMatrix*vec4(modelMatrix[3].xyz,1.); vz=-p.z-r*.5; p.xy+=position.xy*r; gl_Position=projectionMatrix*p; }', 'varying vec2 u; uniform vec3 col; void main(){ float d=length(u); if(d>1.) discard; float a=atan(u.y,u.x); float n=texture2D(nz,vec2(a*.32,d*.35-time*.9)).r; float c=smoothstep(.42,.1,d); float h=smoothstep(1.,.15,d+(n-.5)*.55); gl_FragColor=vec4(col*h*h*2.6+vec3(1.,.95,.85)*c*4.,h*softVis(vz,.3)); }', { col: { value: new THREE.Color(c) }, r: { value: r } })); m.frustumCulled = false; return soft(m, 6); };
