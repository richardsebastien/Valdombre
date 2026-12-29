// Constructions : phares, camps, tours, villages, courants ascendants, éclats. Et collisions statiques.
import * as THREE from 'three';
import { SHRINES, CAMPS, TOWERS, VILLAGES, UPDRAFTS, SUMMIT, ARENE, height, nearSite, rng, HALF, NOC, PORT, BRASIERS, SANCTUAIRES, ANTRES } from './world.js';
import { paint, merge, attr, sculpt, ell, cap, noise3 } from './geo.js';
import { shared, fx, TRI, SOFT, softU, soft } from './gfx.js';

// ---------------- Collisions : cylindres et boîtes orientées, rangés dans une grille
const grid = new Map(), GS = 16;
let lot = null; // groupe en cours : des solides que l'on pourra retirer ensemble
export const groupe = () => lot = [];
export function oter(l) { lot = null; if (!l) return; const S = new Set(l); for (const [k, c] of grid) { const n = c.filter(o => !S.has(o)); if (n.length === c.length) continue; if (n.length) grid.set(k, n); else grid.delete(k); } }
function put(o, R) { if (lot) lot.push(o); for (let i = Math.floor((o.x - R) / GS); i <= Math.floor((o.x + R) / GS); i++) for (let j = Math.floor((o.z - R) / GS); j <= Math.floor((o.z + R) / GS); j++) { const k = i * 10000 + j; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(o); } return o; }
export const solidCyl = (x, z, r, y0, y1) => put({ x, z, r, y0, y1 }, r + 2);
export const solidBox = (x, z, hx, hz, rot, y0, y1) => put({ x, z, hx, hz, c: Math.cos(rot), s: Math.sin(rot), y0, y1, box: true }, Math.hypot(hx, hz) + 2);
// Boîte qui bouge : rangée d'avance dans toutes les cases qu'elle peut traverser
export const solidMobile = (x, z, hx, hz, rot, y0, y1, R) => put({ x, z, hx, hz, c: Math.cos(rot), s: Math.sin(rot), y0, y1, box: true }, Math.hypot(hx, hz) + R);
export const solidsNear = (x, z) => grid.get(Math.floor(x / GS) * 10000 + Math.floor(z / GS)) || [];
export function insideSolid(o, x, y, z, pad = 0) {
  if (y < o.y0 || y > o.y1) return false; const dx = x - o.x, dz = z - o.z;
  if (!o.box) return dx * dx + dz * dz < (o.r + pad) ** 2;
  return Math.abs(dx * o.c - dz * o.s) < o.hx + pad && Math.abs(dx * o.s + dz * o.c) < o.hz + pad;
}
// ---------------- Assemblage de blocs
function smoothCyl(r0, r1, h, n, c, c2) { const g = new THREE.CylinderGeometry(r1, r0, h, n, Math.ceil(h / 2)).translate(0, h / 2, 0), nn = g.toNonIndexed().attributes.normal.clone(), q = paint(g, c, c2); q.setAttribute('normal', nn); return q; }
// Matériau des constructions : pierre, bois, tissu ou métal selon l'attribut `kind`
export const buildMat = () => fx(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 }), 'build', {
  vs: s => s.replace('#include <common>', '#include <common>\nattribute float kind; varying float vK; varying vec3 vWP,vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=kind; vWP=(modelMatrix*vec4(position,1.)).xyz; vWN=mat3(modelMatrix)*normal;'),
  fs: s => s.replace('#include <common>', `#include <common>\n${TRI} varying float vK; varying vec3 vWP,vWN; vec3 gN; float gRo,gMe;`).replace('#include <color_fragment>', `float K=floor(vK+.5); vec3 wn=normalize(vWN)*(gl_FrontFacing?1.:-1.); float sc=K==6.?.36:K==7.?.55:K==10.?1.2:K==9.?.8:.4; vec4 a=tri4(tA,vWP*sc,wn,K),b=triN(vWP*sc,wn,K,gN); vec3 c=vColor.rgb*a.rgb*2.05; float n1=texture2D(uNoise,vWP.xz*.05+vWP.y*.03).r,n2=texture2D(uNoise,vWP.xy*.13+vWP.z*.11).a; c*=.78+.44*n1; gRo=b.z; gMe=K==10.?.9:0.;
    if(K==6.||K==2.){ vec4 r=tri4(tA,vWP*.13,wn,2.); c*=.7+.6*r.r; float ms=smoothstep(.55,.85,wn.y*.75+n1*.35+n2*.3+(1.-a.a)*.3-.1); float warm=vColor.r/max(vColor.b,.01); ms*=1.-smoothstep(1.25,1.7,warm); c=mix(c,vec3(.085,.13,.035)*(a.a+.6),ms*.8); gRo=mix(gRo,.95,ms); float st=smoothstep(.5,.8,texture2D(uNoise,vec2((vWP.x+vWP.z)*.21,vWP.y*.018)).r)*(1.-abs(wn.y)); c*=1.-st*.35; }
    diffuseColor.rgb=c*(1.-uWet*.35); gRo-=uWet*.4; gAO=b.w;`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gRo,.05,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gMe;').replace('#include <normal_fragment_maps>', 'normal=normalize(normal+(viewMatrix*vec4(gN,0.)).xyz*(vK>8.5&&vK<9.5?.5:1.1));') });
export const glowLit = (c, e, k) => fx(new THREE.MeshLambertMaterial({ color: c, emissive: e, emissiveIntensity: k }), 'glowlit');
export class Builder {
  constructor(x, y, z) { this.x = x; this.y = y; this.z = z; this.l = []; this.k = 6; }
  kind(k) { this.k = k; return this; }
  add(g, k) { this.l.push(attr(g, 'kind', 1, [k])); }
  box(x, y, z, w, h, d, rot = 0, c = 0x8b877c, solid = true, c2 = c) { // y = base
    this.add(paint(new THREE.BoxGeometry(w, h, d, Math.ceil(w / 1.2), Math.ceil(h / 1.2), Math.ceil(d / 1.2)).translate(0, h / 2, 0), c, c2, 0.05).rotateY(rot).translate(x, y, z), this.k);
    if (solid) solidBox(this.x + x, this.z + z, w / 2, d / 2, rot, this.y + y, this.y + y + h); return this;
  }
  cyl(x, y, z, r0, r1, h, n = 10, c = 0x8b877c, solid = true, c2 = c) {
    this.add(smoothCyl(r0, r1, h, Math.max(n, r0 > 5 ? 64 : r0 > 1.5 ? 36 : 20), c, c2).translate(x, y, z), this.k);
    if (solid) solidCyl(this.x + x, this.z + z, Math.max(r0, r1), this.y + y, this.y + y + h); return this;
  }
  geo(g, k = this.k) { this.add(g, k); return this; }
  done(scene, mat) { const m = new THREE.Mesh(merge(this.l), mat); m.position.set(this.x, this.y, this.z); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); scene.add(m); return m; }
}
export const beamMat = (c, op) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...softU(), c: { value: new THREE.Color(c) }, a: { value: op }, time: shared.time, nz: shared.noise },
  vertexShader: 'varying vec2 u; varying vec3 n,v; void main(){ u=uv; vec4 p=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; v=-p.xyz; gl_Position=projectionMatrix*p; }',
  fragmentShader: SOFT + 'varying vec2 u; varying vec3 n,v; uniform vec3 c; uniform float a,time; uniform sampler2D nz; void main(){ float f=abs(dot(normalize(n),normalize(v))); float k=texture2D(nz,vec2(u.x*2.,u.y*1.5-time*.12)).r; gl_FragColor=vec4(c,a*f*f*(1.-u.y)*(.35+k)*smoothstep(0.,.02,u.y)*softVis(v.z,1.5)); }' });

let chestG;
function chest(scene, mat, x, y, z, ry, o) {
  if (!chestG) { const k = (g, q) => attr(g, 'kind', 1, [q]), W = 0x6b4a2c, W2 = 0x8a6238, I = 0x6e6250, I2 = 0xb09a68, bx = (w, h, d, a, b, c, c1, c2, q) => k(paint(new THREE.BoxGeometry(w, h, d).translate(a, b, c), c1, c2), q), half = r => new THREE.CylinderGeometry(r, r, 1, 20, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2);
    chestG = [merge([bx(1.1, 0.46, 0.66, 0, 0.23, 0, W, W2, 7), ...[-0.42, 0, 0.42].map(q => bx(0.09, 0.48, 0.7, q, 0.235, 0, I, I2, 10)), bx(1.14, 0.05, 0.7, 0, 0.025, 0, I, I2, 10)]), merge([k(paint(half(0.33).scale(1.1, 1, 1), W, W2), 7), ...[-0.42, 0, 0.42].map(q => k(paint(half(0.352).scale(0.09, 1, 1).translate(q, 0, 0), I, I2), 10)), bx(0.16, 0.2, 0.06, 0, 0, 0.35, I, 0xe0c070, 10)]).translate(0, 0, 0.33)]; }
  const g = new THREE.Group(), a = new THREE.Mesh(chestG[0], mat), l = new THREE.Mesh(chestG[1], mat); l.position.set(0, 0.46, -0.33); g.add(a, l); g.position.set(x, y, z); g.rotation.y = ry; g.traverse(q => { q.castShadow = q.receiveShadow = true; }); if (o.arm != null) g.scale.setScalar(1.3); scene.add(g); solidCyl(x, z, 0.6, y - 1, y + 0.75); return { x, y, z, g, lid: l, open: false, t: 0, ...o };
}
let oreG;
function ore(scene, x, y, z, ry) {
  if (!oreG) { const r = rng(9), p = [ell([0, 0.25, 0], [0.95, 0.75, 0.85], { c: 0x3b3a40, m: [0, 0.85, 0, 2] }), ell([0.55, 0.15, 0.4], [0.6, 0.5, 0.55], { c: 0x44424a, m: [0, 0.85, 0, 2] })]; for (let i = 0; i < 13; i++) { const a = r() * 6.28, e = 0.35 + r() * 0.9, d = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)], l = 0.95 + r() * 0.42; p.push(cap(d.map((v, q) => v * 0.5 + (q === 1 ? 0.2 : 0)), d.map((v, q) => v * l + (q === 1 ? 0.2 : 0)), 0.13, 0.03, { c: 0x6a7f9c, m: [0.85, 0.25, 0.22, 10], k: 0.015 })); } oreG = sculpt(p, { res: 0.045, k: 0.12, disp: (a, b, c) => noise3(a * 5, b * 5, c * 5) * 0.035 }); oreG.computeBoundingSphere(); }
  const m = new THREE.Mesh(oreG, creatureMat({ emis: 0x5ab4ff })); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; scene.add(m); solidCyl(x, z, 0.95, y - 1, y + 1); return { x, y, z, mesh: m, left: 3, t: 0 };
}
const PRES = (() => { const s = THREE.ShaderChunk.lights_fragment_begin, a = 'getPointLightInfo( pointLight, geometryPosition, directLight );'; if (!s.includes(a)) throw new Error('Version de Three.js inattendue'); return s.replace(a, a + ' directLight.color/=1.+uVue*.6*max(directLight.color.r,max(directLight.color.g,directLight.color.b));'); })();
// Matériau des créatures et objets sculptés : couleur/métal/rugosité/émission par sommet, détail par projection triple
export function creatureMat({ emis = 0xffffff, rim = 0, scale = 2.2, skin = false, teinte = 0xffffff } = {}) {
  const u = { uHit: { value: 0 }, uDis: { value: 0 }, uEm: { value: new THREE.Color(emis) }, uRim: { value: new THREE.Color(rim) }, uPulse: { value: 1 }, uSc: { value: scale }, uFl: { value: 1 }, uVue: { value: 0 }, uTe: { value: new THREE.Color(teinte) }, uTk: { value: 0 } }, m = new THREE.MeshStandardMaterial({ vertexColors: true, side: skin ? THREE.DoubleSide : THREE.FrontSide }); m.userData.u = u;
  return fx(m, 'creature' + skin, { uni: u,
    vs: s => s.replace('#include <common>', '#include <common>\nattribute vec4 mr; attribute float fl; varying vec4 vMr; varying vec3 vRP,vRN; uniform float uFl;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMr=mr; vRP=position; vRN=normal; transformed+=fl*uFl*vec3(sin(uTime*4.1+position.y*5.+position.z*6.)*.07,sin(uTime*3.3+position.x*7.)*.025,cos(uTime*3.7+position.y*4.+position.x*6.)*.08-.05);'),
    fs: s => s.replace('#include <common>', `#include <common>\n${TRI} varying vec4 vMr; varying vec3 vRP,vRN; uniform float uHit,uDis,uSc,uPulse,uVue; uniform vec3 uEm,uRim,uTe; uniform float uTk; vec3 gN; float gRo; vec3 gE;`)
      .replace('#include <color_fragment>', `float K=floor(vMr.w+.5); vec3 rn=normalize(vRN); vec3 rp=vRP*uSc; float dz=texture2D(uNoise,vRP.xy*.9+vRP.z*.7).r; if(uDis>0.&&dz<uDis*1.05) discard; vec4 a=tri4(tA,rp,rn,K),b=triN(rp,rn,K,gN); diffuseColor.rgb=vColor.rgb*mix(uTe,mix(vec3(1.),uTe,step(8.5,K)*step(K,9.5)),uTk)*a.rgb*2.; gRo=clamp(vMr.y*(.55+b.z*.6)-uWet*.25,.06,1.); gAO=b.w; float cr=vMr.z*mix(1.,smoothstep(.62,.3,a.a),step(K,2.5)*step(1.5,K)); gE=uEm*cr*5.*uPulse; gE+=uEm*4.*smoothstep(.07,.0,dz-uDis*1.05)*step(.001,uDis);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRo;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vMr.x;').replace('#include <normal_fragment_maps>', 'normal=normalize(normal+(viewMatrix*vec4(gN,0.)).xyz*.85);')
      // Bras et armes à la première personne : une flamme à portée de main ne doit pas les brûler en blanc
      .replace('#include <lights_fragment_begin>', PRES)
      .replace('#include <opaque_fragment>', 'outgoingLight+=gE+uRim*(1.+uMood*2.2)*pow(1.-abs(dot(normal,normalize(vViewPosition))),3.)+vec3(1.2,.95,.8)*uHit*(.07+.75*pow(1.-abs(dot(normal,normalize(vViewPosition))),2.));\n#include <opaque_fragment>\ngl_FragColor.a=1.-uVue;') });
}

export function buildPlaces(scene) {
  const mat = buildMat(), out = { mat, chests: [], ores: [], anvils: [], targets: [], shrines: [], camps: [], updrafts: [], shards: [], summit: null };
  const crystalG = new THREE.OctahedronGeometry(1, 0).scale(0.55, 1.3, 0.55);
  const TINT = [[0x7d8a72, 0x9aa588], [0xb07a4e, 0xd8a870], [0x8d9aa8, 0xc8d6e2], [0x8a7660, 0xb09a7a], [0x9a9584, 0xc4bea6]];

  SHRINES.forEach((s, n) => {
    const [a, c] = TINT[n], b = new Builder(s.x, s.h, s.z);
    b.cyl(0, -3, 0, 13, 12, 3.3, 24, a, true, c).cyl(0, 0.3, 0, 9, 8.6, 0.4, 20, a, true, c).cyl(0, 0.7, 0, 3.4, 3, 0.4, 12, a, true, c);
    for (let i = 0; i < 8; i++) {
      const t = i / 8 * 6.283 + 0.2, x = Math.cos(t) * 10.4, z = Math.sin(t) * 10.4, h = [6.4, 6.4, 3.1, 6.4, 6.4, 6.4, 2, 6.4][(i + n * 3) % 8];
      b.box(x, 0.3, z, 1.7, 0.5, 1.7, -t, a, true, c).cyl(x, 0.8, z, 0.62, 0.5, h, 9, a, true, c); if (h > 5) b.box(x, 0.8 + h, z, 1.6, 0.5, 1.6, -t, c, false);
      const h2 = [6.4, 6.4, 3.1, 6.4, 6.4, 6.4, 2, 6.4][(i + 1 + n * 3) % 8]; if (h > 5 && h2 > 5) { const q = t + 0.3927; b.box(Math.cos(q) * 9.62, 1.3 + h, Math.sin(q) * 9.62, 1.2, 0.8, 8.4, -q, a, false, c); }
    }
    b.cyl(0, 1.1, 0, 1.1, 0.75, 1.5, 6, a, true, c); b.done(scene, mat);
    const cm = glowLit(0x33424a, 0x65d8ff, 0.15), cr = new THREE.Mesh(crystalG, cm); cr.position.set(s.x, s.h + 4.4, s.z); cr.castShadow = true; scene.add(cr);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 1.3, 420, 20, 1, true).translate(0, 210, 0), beamMat(0x7fe0ff, 0.8)); beam.position.set(s.x, s.h + 3, s.z); beam.visible = false; beam.frustumCulled = false; soft(beam, 4); scene.add(beam);
    out.shrines.push({ ...s, crystal: cr, beam, lit: false });
  });
  // Sommet : arène du Gardien
  { const b = new Builder(SUMMIT.x, SUMMIT.h, SUMMIT.z);
    b.cyl(0, -6, 0, 36, 33, 6.2, 40, 0x5a5f68, true, 0x7f8792);
    for (let i = 0; i < 12; i++) { const t = i / 12 * 6.283, h = 5 + (i * 7 % 5) * 1.7; b.box(Math.cos(t) * 29, 0.2, Math.sin(t) * 29, 2, h, 3, -t, 0x59616c, true, 0x8d98a8); }
    b.cyl(0, 0.2, 0, 2.2, 1.6, 1, 8, 0x59616c, true, 0x9aa6b6); b.done(scene, mat);
    const cr = new THREE.Mesh(crystalG, glowLit(0x402030, 0xff4a6a, 1.4)); cr.position.set(0, SUMMIT.h + 3, 0); scene.add(cr);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(7, 3, 700, 24, 1, true).translate(0, 350, 0), beamMat(0xffe2a0, 1)); beam.position.set(0, SUMMIT.h, 0); beam.visible = false; beam.frustumCulled = false; soft(beam, 4); scene.add(beam);
    out.summit = { ...SUMMIT, crystal: cr, beam }; }

  // Arène des Ombres : dalle ronde, douze monolithes et un autel
  { const b = new Builder(ARENE.x, ARENE.h, ARENE.z), a = 0x5c5466, c = 0x8f86a0, R = ARENE.R;
    b.cyl(0, -4, 0, R + 1.6, R + 0.8, 4.2, 40, a, true, c).cyl(0, 0.2, 0, 3.2, 2.9, 0.22, 24, a, true, c).cyl(0, 0.4, 0, 0.85, 0.6, 1.05, 8, a, true, c);
    for (let i = 0; i < 12; i++) { const t = i / 12 * 6.283 + 0.13, h = 5.2 + (i * 5 % 4) * 0.9, x = Math.cos(t) * (R + 0.2), z = Math.sin(t) * (R + 0.2); b.box(x, 0.1, z, 1.3, h, 2.1, -t, a, true, c); if (i % 3 === 0) b.box(x, h + 0.1, z, 1.7, 0.5, 2.5, -t, c, false); }
    b.done(scene, mat); const cr = new THREE.Mesh(crystalG, glowLit(0x3a2440, 0xc05aff, 1.2)); cr.scale.setScalar(0.62); cr.position.set(ARENE.x, ARENE.h + 2.6, ARENE.z); cr.castShadow = true; scene.add(cr);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.4, R - 0.2, 16, 72, 1, true).translate(0, 8, 0), beamMat(0xa04aff, 0.35)); beam.position.set(ARENE.x, ARENE.h, ARENE.z); beam.visible = false; soft(beam, 4); scene.add(beam); out.arene = { ...ARENE, crystal: cr, beam }; }

  const flameMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...softU(), time: shared.time, nz: shared.noise },
    vertexShader: 'varying vec2 u; varying float vz; void main(){ u=uv; vec4 c=modelMatrix*vec4(0.,0.,0.,1.); vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]); gl_Position=projectionMatrix*viewMatrix*vec4(c.xyz+r*position.x+vec3(0.,position.y,0.),1.); vz=gl_Position.w; }',
    fragmentShader: SOFT + 'varying float vz; varying vec2 u; uniform float time; uniform sampler2D nz; void main(){ float n=texture2D(nz,vec2(u.x*.5,u.y*.35-time*.5)).r; float w=abs(u.x-.5+(n-.5)*.4*u.y)*2.; float f=smoothstep(.75*(1.-u.y)+.08,.0,w)*smoothstep(1.,.3,u.y+n*.4)*smoothstep(0.,.08,u.y); gl_FragColor=vec4(mix(vec3(3.2,.7,.1),vec3(4.,2.4,.8),f)*f,f*softVis(vz,.3)); }' });
  out.flamme = flameMat;
  CAMPS.forEach((s, n) => {
    const b = new Builder(s.x, s.h, s.z), f = n * 1.7; const wood = 0x5a4029;
    for (let i = 0; i < 9; i++) { const t = i / 9 * 6.283; b.geo(paint(new THREE.IcosahedronGeometry(0.27, 2), 0x6a675f, 0x8f8b80, 0.1).translate(Math.cos(t) * 0.95, 0.1, Math.sin(t) * 0.95), 2); }
    for (let i = 0; i < 5; i++) b.geo(paint(new THREE.CylinderGeometry(0.08, 0.1, 1.2, 6).rotateX(1.1).rotateY(i * 1.257).translate(0, 0.2, 0), 0x3a281b), 8);
    solidCyl(s.x, s.z, 0.95, s.h - 1, s.h + 0.7);
    for (const q of [0.8, 2.7]) b.geo(paint(new THREE.CylinderGeometry(0.27, 0.27, 2.4, 8).rotateZ(Math.PI / 2).rotateY(-q - f + 1.57).translate(Math.cos(q + f) * 2.7, 0.24, Math.sin(q + f) * 2.7), wood, 0x7a5a3c), 8);
    const tent = new THREE.BufferGeometry(), v = [[-1.5, 0, -2], [1.5, 0, -2], [0, 2.1, -2], [-1.5, 0, 2], [1.5, 0, 2], [0, 2.3, 2.1]], ix = [0, 3, 5, 0, 5, 2, 1, 5, 4, 1, 2, 5, 0, 2, 1];
    tent.setAttribute('position', new THREE.Float32BufferAttribute(ix.flatMap(i => v[i]), 3)); tent.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(ix.length * 2).fill(0), 2)); tent.computeVertexNormals();
    const tx = Math.cos(f + 4.6) * 5, tz = Math.sin(f + 4.6) * 5, ry = Math.atan2(-tx, -tz); b.geo(paint(tent, [0x8a4a34, 0x4a6a6e, 0x9a7a3c][n % 3], 0xcdb68a).rotateY(ry).translate(tx, 0, tz), 9); solidBox(s.x + tx, s.z + tz, 1, 1.9, ry, s.h - 1, s.h + 1.6);
    { const a = f + 5.75, ax = Math.cos(a) * 3.6, az = Math.sin(a) * 3.6, r = -a, M = (g, y) => g.rotateY(r).translate(ax, y, az); b.geo(M(paint(new THREE.CylinderGeometry(0.34, 0.4, 0.55, 18), 0x4a3826, 0x6b5238), 0.27), 8); const an = new THREE.Shape(); [[-0.22, 0], [0.22, 0], [0.16, 0.08], [0.09, 0.14], [0.1, 0.24], [0.2, 0.3], [0.2, 0.42], [-0.3, 0.42], [-0.52, 0.36], [-0.3, 0.3], [-0.12, 0.26], [-0.09, 0.14], [-0.16, 0.08]].forEach(([x, y], i) => i ? an.lineTo(x, y) : an.moveTo(x, y)); b.geo(M(paint(new THREE.ExtrudeGeometry(an, { depth: 0.2, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 }).translate(0, 0, -0.1), 0x4c5056, 0x7d848c), 0.55), 10); b.geo(M(paint(new THREE.CylinderGeometry(0.018, 0.022, 0.5, 8).rotateZ(1.35).translate(0.1, 0.45, 0.02), 0x5a4029), 0.57), 7); b.geo(M(paint(new THREE.BoxGeometry(0.1, 0.1, 0.2).translate(-0.14, 0.5, 0.02), 0x3c4046, 0x6a7078), 0.57), 10); solidCyl(s.x + ax, s.z + az, 0.45, s.h - 1, s.h + 0.95); out.anvils.push({ x: s.x + ax, z: s.z + az, h: s.h }); }
    b.done(scene, mat); const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2).translate(0, 1, 0), flameMat); fl.position.set(s.x, s.h + 0.1, s.z); soft(fl, 4); fl.frustumCulled = false; scene.add(fl);
    out.camps.push({ ...s, found: false, flame: fl });
  });
  TOWERS.forEach((s, n) => {
    const b = new Builder(s.x, s.h, s.z), H = 19; b.cyl(0, -2, 0, 3.4, 2.9, H + 2, 14, 0x77736a, true, 0xa39e90).cyl(0, H - 0.5, 0, 2.9, 3.35, 0.8, 14, 0x6d695f, true, 0x9a9586);
    const N = 46; for (let i = 0; i < N; i++) { const t = i * 0.262 + n, y = (i + 1) * (H / N); b.box(Math.cos(t) * 4.5, y - 0.32, Math.sin(t) * 4.5, 2.7, 0.32, 1.35, -t, 0x8b8678, true, 0xa8a292); }
    const last = (N - 1) * 0.262 + n; for (let i = 0; i < 9; i++) { const t = last + 0.9 + i * 0.6; b.box(Math.cos(t) * 3.05, H + 0.3, Math.sin(t) * 3.05, 0.45, 0.8, 1.2, -t, 0x77736a, true, 0xa39e90); }
    b.done(scene, mat); out.shards.push([s.x, s.h + H + 1.6, s.z]); { const a = n * 1.7 + 2; out.chests.push(chest(scene, mat, s.x + Math.cos(a) * 7.4, s.h, s.z + Math.sin(a) * 7.4, a, {})); }
  });
  out.maisons = [[], [], []];
  VILLAGES.forEach((s, n) => {
    const r = rng(40 + n), b = new Builder(s.x, s.h, s.z), wall = [0xb8a88c, 0xc89868, 0x98a4ae][n], w2 = [0xd6c8aa, 0xe2b888, 0xc4d0da][n];
    for (let i = 0; i < 7; i++) {
      const t = i / 7 * 6.283 + r() * 0.3, d = 17 + r() * 8, x = Math.cos(t) * d, z = Math.sin(t) * d, W = 6 + r() * 2.5, D = 5 + r() * 2, h = 2.9, rot = -t + Math.PI / 2, c = Math.cos(rot), q = Math.sin(rot);
      const at = (lx, lz) => [x + lx * c + lz * q, z - lx * q + lz * c], wl = (lx, lz, w, dd, y = -1, hh = h + 1) => { const [px, pz] = at(lx, lz); b.box(px, y, pz, w, hh, dd, rot, wall, true, w2); };
      const br = r() < 0.4; out.maisons[n].push({ x: s.x + x, z: s.z + z, W, D, rot, br }); wl(0, D / 2, W, 0.35, -1, br ? 2.6 : h + 1); wl(-W / 2, 0, 0.35, D); wl(W / 2, 0, 0.35, D, -1, br ? 3 : h + 1); wl(-W / 4 - 0.35, -D / 2, W / 2 - 0.7, 0.35); wl(W / 4 + 0.35, -D / 2, W / 2 - 0.7, 0.35);
      if (!br) { for (const k of [-1, 1]) b.geo(paint(new THREE.BoxGeometry(W + 0.9, 0.18, D / 2 + 1.3, 5, 1, 3).rotateX(k * 0.62).translate(0, h + 0.95, k * (D / 4 + 0.12)), [0x6a3f2c, 0x8f5a38, 0x55606c][n], [0x96583a, 0xb87a4c, 0xdfe8f0][n], 0.06).rotateY(rot).translate(x, 0, z), 7);
        const [bx, bz] = at(W * 0.25, D * 0.25); b.kind(7).box(bx, 0, bz, 0.9, 0.8, 0.9, rot + 0.4, 0x6b4d30, true, 0x8f6b45).kind(6); for (const k of [-1, 0, 1]) { const [qx, qz] = at(k * W * 0.42, D / 2 + 0.24); b.geo(paint(new THREE.BoxGeometry(0.18, h + 0.7, 0.14).rotateY(rot).translate(qx, h / 2, qz), 0x4a3524, 0x5f4630), 7); } }
      else out.shards.push([s.x + x, s.h + 1, s.z + z]);
    }
    b.cyl(0, 0, 0, 1.9, 1.7, 0.5, 12, 0x77736a, true, 0xa39e90); b.done(scene, mat); out.chests.push(chest(scene, mat, s.x, s.h + 0.5, s.z, 0.4, { arm: n }));
  });
  // Courants ascendants
  UPDRAFTS.forEach(s => {
    const n = 90, p = new Float32Array(n * 3), r = rng(s.x); for (let i = 0; i < n * 3; i++) p[i] = r(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const R = s.great ? 9 : 6, m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { ...softU(), time: shared.time, R: { value: R }, H: { value: s.up } }, vertexShader: 'uniform vec2 uRes; uniform float time,R,H; varying float a,vz; void main(){ float k=fract(position.y+time*9./H*(.7+position.x*.6)); float t=position.x*6.283+k*H*.12; float r=R*(.35+.65*position.z); a=smoothstep(0.,.05,k)*smoothstep(1.,.7,k); vec4 p=modelViewMatrix*vec4(cos(t)*r,k*H,sin(t)*r,1.); gl_PointSize=clamp(260./-p.z,1.5,14.)*uRes.y/1080.; gl_Position=projectionMatrix*p; vz=-p.z; }', fragmentShader: SOFT + 'varying float a,vz; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(.75,.95,1.,smoothstep(.5,.0,d)*a*.75*softVis(vz,.5)); }' }));
    m.position.set(s.x, s.h, s.z); m.frustumCulled = false; soft(m, 4); scene.add(m);
    const b = new Builder(s.x, s.h, s.z).kind(2); for (let i = 0; i < 7; i++) { const t = i / 7 * 6.283; b.box(Math.cos(t) * (R + 1), -0.6, Math.sin(t) * (R + 1), 0.9, 1.5 + (i % 3) * 0.5, 0.7, -t, 0x69707a, true, 0xa6b2be); } b.done(scene, mat);
    out.updrafts.push({ ...s, R, mesh: m, on: !s.great });
  });
  // Filons de fer noir et coffres isolés
  { const r = rng(314); let g = 0; const ok = (x, z, sl) => { const h = height(x, z); return h > 3 && h < 260 && !nearSite(x, z, 1.4) && Math.hypot(height(x + 2, z) - h, height(x, z + 2) - h) < sl; }; while (out.ores.length < 46 && g++ < 9000) { const x = (r() * 2 - 1) * HALF * 0.8, z = (r() * 2 - 1) * HALF * 0.8; if (!ok(x, z, 1.7) || out.ores.some(o => Math.hypot(o.x - x, o.z - z) < 150)) continue; out.ores.push(ore(scene, x, height(x, z), z, r() * 6)); }
    for (const [dx, dz] of [[14, -13], [-15, -9]]) { const c = CAMPS[0], x = c.x + dx, z = c.z + dz; out.ores.push(ore(scene, x, height(x, z), z, dx)); }
    while (out.chests.length < 26 && g++ < 19000) { const x = (r() * 2 - 1) * HALF * 0.8, z = (r() * 2 - 1) * HALF * 0.8; if (!ok(x, z, 0.8) || out.chests.some(o => Math.hypot(o.x - x, o.z - z) < 260)) continue; out.chests.push(chest(scene, mat, x, height(x, z) - 0.03, z, r() * 6, {})); } }
  // Nocterive : filons et coffres, à la suite des autres
  { const r = rng(3014), ok = (x, z, sl) => { const h = height(x, z); return h > 1 && h < 200 && !nearSite(x, z, 1.5) && Math.hypot(height(x + 2, z) - h, height(x, z + 2) - h) < sl; }; for (const [n, d, sl, f] of [[16, 170, 1.7, (x, z, a) => out.ores.push(ore(scene, x, height(x, z), z, a))], [12, 230, 0.8, (x, z, a) => out.chests.push(chest(scene, mat, x, height(x, z) - 0.03, z, a, {}))]]) { const deja = []; for (let g = 0; g < 12000 && deja.length < n; g++) { const x = NOC.x + (r() * 2 - 1) * 1120, z = NOC.z + (r() * 2 - 1) * 1120; if (!ok(x, z, sl) || deja.some(o => Math.hypot(o[0] - x, o[1] - z) < d)) continue; deja.push([x, z]); f(x, z, r() * 6); } } }
  // Cibles d'entraînement du premier camp
  { const c = CAMPS[0]; for (const [dx, dz] of [[-4, -19], [3, -23], [10, -20]]) { const x = c.x + dx, z = c.z + dz, h = height(x, z), g = [], ry = Math.atan2(-dx, -dz), R = (q, k) => attr(q, 'kind', 1, [k]); g.push(R(paint(new THREE.CylinderGeometry(0.06, 0.07, 2, 8).translate(0, 0.9, -0.14), 0x5a4029), 8)); [[0.62, 0xe8dcc0, 0.12], [0.44, 0xa8382c, 0.135], [0.27, 0xe8dcc0, 0.15], [0.11, 0xd8a030, 0.165]].forEach(([q, k, d]) => g.push(R(paint(new THREE.CylinderGeometry(q, q, d, 32).rotateX(Math.PI / 2).translate(0, 1.55, 0), k), 9))); const m = new THREE.Mesh(merge(g), mat); m.position.set(x, h, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; scene.add(m); out.targets.push({ x, y: h + 1.55, z, mesh: m, hit: false, t: 0 }); } }
  // Éclats : positions déterministes
  { const r = rng(77); let g = 0; while (out.shards.length < 60 && g++ < 5000) { const x = (r() * 2 - 1) * HALF * 0.85, z = (r() * 2 - 1) * HALF * 0.85, h = height(x, z); if (h < 2.5 || nearSite(x, z, 1.5) || Math.hypot(height(x + 2, z) - h, height(x, z + 2) - h) > 1.3 || out.shards.some(s => Math.hypot(s[0] - x, s[2] - z) < 170)) continue; out.shards.push([x, h + 1.1, z]); }
    const m = glowLit(0x3a2a10, 0xffb63c, 1.7), gm = new THREE.OctahedronGeometry(0.3, 0).scale(0.7, 1.4, 0.7);
    out.shards = out.shards.map(([x, y, z]) => { const o = new THREE.Mesh(gm, m); o.position.set(x, y, z); scene.add(o); return { x, y, z, mesh: o, got: false }; }); }
  out.coffreG = chestG; out.minerai = () => { const m = new THREE.Mesh(oreG, creatureMat({ emis: 0xff9a40 })); m.castShadow = m.receiveShadow = true; return m; };
  // Repaires des chefs traqués
  { const r = rng(909); let g = 0; out.repaires = []; while (out.repaires.length < 16 && g++ < 9000) { const x = (r() * 2 - 1) * HALF * 0.78, z = (r() * 2 - 1) * HALF * 0.78, h = height(x, z); if (h < 4 || h > 190 || Math.hypot(x, z) < 300 || nearSite(x, z, 3) || Math.hypot(height(x + 5, z) - h, height(x, z + 5) - h) > 2 || [...VILLAGES, ...SHRINES, ARENE].some(o => Math.hypot(o.x - x, o.z - z) < 210) || out.repaires.some(o => Math.hypot(o.x - x, o.z - z) < 330)) continue; out.repaires.push({ x, z, h }); } }
  // Et ceux de Nocterive
  { const r = rng(9091); let g = 0; out.repaires2 = []; while (out.repaires2.length < 8 && g++ < 20000) { const x = NOC.x + (r() * 2 - 1) * 1000, z = NOC.z + (r() * 2 - 1) * 1000, h = height(x, z); if (h < 2 || h > 150 || Math.hypot(x - NOC.x, z - NOC.z) < 350 || nearSite(x, z, 2) || Math.hypot(height(x + 5, z) - h, height(x, z + 5) - h) > 2.2 || Math.hypot(PORT.x - x, PORT.z - z) < 190 || [...BRASIERS, ...SANCTUAIRES, ...ANTRES].some(o => Math.hypot(o.x - x, o.z - z) < 95) || out.repaires2.some(o => Math.hypot(o.x - x, o.z - z) < 300)) continue; out.repaires2.push({ x, z, h }); } }
  return out;
}
