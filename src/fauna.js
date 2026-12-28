// Cerfs craintifs et nuées d'oiseaux.
import * as THREE from 'three';
import { height, biomes, clamp, nearSite } from './world.js';
import { spawnModel } from './creatures.js';
import { shared } from './gfx.js';
export class Fauna {
  constructor(scene) {
    this.scene = scene; this.deer = [];
    for (let i = 0; i < 8; i++) { const m = spawnModel('cerf'); m.mesh.scale.setScalar(0.92 + Math.random() * 0.2); m.mesh.visible = false; scene.add(m.mesh); this.deer.push({ g: m.mesh, b: m.bones, x: 1e6, z: 1e6, a: 0, t: 0, sp: 0, ph: Math.random() * 6, eat: 0 }); }
    const n = 45, p = [], off = []; for (let i = 0; i < n; i++) { const o = [Math.random() * 6.28, Math.random(), Math.random()]; for (const v of [[0, 0, 0.35], [-1, 0, -0.1], [0, 0, -0.25], [0, 0, 0.35], [0, 0, -0.25], [1, 0, -0.1]]) { p.push(...v); off.push(...o); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('o', new THREE.Float32BufferAttribute(off, 3));
    this.birds = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { time: shared.time, c: { value: new THREE.Color() } }, vertexShader: 'attribute vec3 o; uniform float time; void main(){ float fl=floor(o.x/2.1); float t=time*(.09+.03*fl)+fl*2.1+o.y*.35; float R=70.+fl*45.+o.z*16.; vec3 p=position*.75; p.y+=abs(position.x)*sin(time*(7.+o.y*3.)+o.x*9.)*.55; float a=-t; p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz; vec3 c=vec3(cos(t)*R,42.+fl*14.+o.y*9.+sin(time*.4+o.x)*3.,sin(t)*R); gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(c+p,1.); }', fragmentShader: 'uniform vec3 c; void main(){ gl_FragColor=vec4(c,1.); }' })); this.birds.frustumCulled = false; scene.add(this.birds); this.bc = new THREE.Vector3(1e6, 0, 0);
  }
  update(dt, p, night, hor, threat) {
    if (Math.hypot(this.bc.x - p.x, this.bc.z - p.z) > 260) { this.bc.set(p.x, Math.max(0, height(p.x, p.z)), p.z); this.birds.position.copy(this.bc); } this.birds.visible = night < 0.5; this.birds.material.uniforms.c.value.copy(hor).multiplyScalar(0.14);
    if (p.z < -4000) { for (const d of this.deer) { d.g.visible = false; d.x = 1e6; } return; } // pas de cerfs sur Nocterive
    for (const d of this.deer) {
      let dx = d.x - p.x, dz = d.z - p.z, D = Math.hypot(dx, dz);
      if (D > 200) { const a = Math.random() * 6.28, r = 90 + Math.random() * 80, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, h = height(x, z), B = biomes(x, z); if (h > 2.5 && h < 110 && B[1] < 0.4 && !nearSite(x, z, 1.4) && Math.abs(height(x + 2, z) - h) < 1) { d.x = x; d.z = z; d.a = a; d.g.visible = true; } else d.g.visible = false; continue; }
      d.t -= dt; d.bl = (d.bl || 0) - dt; if (d.bl > 0) { /* contourne l'eau avant de reprendre sa fuite */ } else if (D < (threat ? 34 : 17)) { d.t = 2.5; d.want = 9.5; d.ta = Math.atan2(dx, dz) + Math.sin(d.ph) * 0.4; } else if (d.t < 0) { d.t = 2 + Math.random() * 6; d.want = Math.random() < 0.45 ? 1.1 : 0; d.ta = d.a + (Math.random() - 0.5) * 2; }
      d.sp += ((d.want || 0) - d.sp) * Math.min(1, dt * 3); let q = (d.ta || 0) - d.a; q = Math.atan2(Math.sin(q), Math.cos(q)); d.a += q * Math.min(1, dt * 4); const nx = d.x + Math.sin(d.a) * d.sp * dt, nz = d.z + Math.cos(d.a) * d.sp * dt, h = height(nx, nz); if (h > 1.2) { d.x = nx; d.z = nz; } else { d.bl = 0.9; d.sp *= 0.5; d.ta = d.a + 2.2 * (d.cote ||= Math.random() < 0.5 ? -1 : 1); } if (D > 40) d.cote = 0;
      d.ph += dt * (2 + d.sp * 1.5); const run = clamp(d.sp / 6, 0, 1); d.g.position.set(d.x, height(d.x, d.z) + Math.abs(Math.sin(d.ph)) * 0.3 * run, d.z); d.g.rotation.y = d.a; const A = 0.06 + clamp(d.sp * 0.11, 0, 0.75), B = d.b, L = (u, l, o, h) => { const s = Math.sin(d.ph + o), c = Math.cos(d.ph + o); u.rotation.x = -s * A; l.rotation.x = Math.max(0, c) * A * (h ? -0.7 : 1.5); }; const o = run > 0.5 ? [0, 0.5, 2.7, 3.2] : [0, 3.14, 3.14, 0]; L(B.armL, B.foreL, o[0]); L(B.armR, B.foreR, o[1]); L(B.thighL, B.shinL, o[2], 1); L(B.thighR, B.shinR, o[3], 1); d.eat += ((d.sp < 0.3 && Math.sin(d.ph * 0.11) > 0.1 && D > 26 ? 1 : 0) - d.eat) * Math.min(1, dt * 1.6); B.neck.rotation.x = d.eat * 1.35 + Math.sin(d.ph) * 0.1 * run; B.head.rotation.x = d.eat * 0.35; B.hips.rotation.x = Math.sin(d.ph) * 0.1 * run; const G = d.g.userData.lod, lo = D > 34 ? 1 : 0; if (d.g.geometry !== G[lo]) d.g.geometry = G[lo]; d.g.castShadow = D < 70;
    }
  }
}
