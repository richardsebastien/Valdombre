// Avatars des autres joueurs : position lissée, squelette animé, arme en main, planeur.
import * as THREE from 'three';
import { clamp, lerp, height, normalAt, surface } from './world.js';
import { spawnModel, gearMesh } from './creatures.js';
import { merge } from './geo.js';
import { WEAPONS } from './gear.js';
import { sfx } from './audio.js';
const { sin, cos, max, min, PI } = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ang = a => Math.atan2(sin(a), cos(a)), pas = t => t * t * (3 - 2 * t);
const R = (b, x, y, z, k) => { const r = b.rotation; r.x += (x - r.x) * k; r.y += (y - r.y) * k; r.z += (z - r.z) * k; };
export const COULEURS = [0x5ac8ff, 0xffb040, 0x8fe060, 0xff6ab0];
export const F = { sol: 1, nage: 2, plane: 4, court: 8, garde: 32, bande: 64, boit: 128, mort: 256, ruade: 512, peche: 1024, bord: 2048 };
const BRUIT = { s: 'swipe', m: 'heavy', d: 'dague', l: 'estoc' }, NOR = new THREE.Vector3();
// Coups : durée, instant de l'impact (comme SWING dans player.js)
const COUP = { s0: [0.46, 0.17], s1: [0.44, 0.15], s2: [0.66, 0.25], m0: [1, 0.44], m1: [1.25, 0.55], b0: [0.46, 0.13], b1: [0.85, 0.36], arc: [0.3, 0.02], d0: [0.3, 0.1], d1: [0.3, 0.1], d9: [0.45, 0.05], l0: [0.6, 0.2], l1: [0.85, 0.34], mp: [0.44, 0.13] };

export class Allie {
  constructor(id, nom, scene, voile) {
    Object.assign(this, { id, nom, scene, allie: true, coul: COULEURS[id % 4], f: F.sol, w: 0, charge: 0, hp: 100, maxHp: 100, pitch: 0, yaw: 0, lv: 0 }); this.pos = V(0, -500, 0); this.vel = V(); this.de = V(); this.vers = V(); this.k = 1; this.pas = 0.06; this.recu = 0; this.ph = 0; this.t = 0; this.coup = null;
    const m = spawnModel('heros', { emis: this.coul }); this.m = m.mesh; this.b = m.bones; this.u = m.u; scene.add(this.m); this.armes = WEAPONS.map((W, i) => { const g = gearMesh(W.id, W.color); g.position.set(0, -0.045, 0.02); if (i) g.rotation.x = 1.35; else g.rotation.set(PI / 2, PI, 0); g.castShadow = true; g.visible = false; this.b[i ? 'handR' : 'handL'].add(g); return g; }); { const d = this.armes[4], g = new THREE.Mesh(d.geometry, d.material); g.position.copy(d.position); g.rotation.copy(d.rotation); g.scale.x = -1; g.visible = false; g.castShadow = true; this.b.handL.add(g); this.croc2 = g; }
    this.fleche = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.8, 5).rotateX(PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x8fe6ff).multiplyScalar(2) })); this.fleche.visible = false; this.armes[0].add(this.fleche);
    // Corde de l'arc, fiole, canne à pêche et son fil : visibles quand l'allié s'en sert
    const fil = n => new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); this.corde = new THREE.Line(fil(3), new THREE.LineBasicMaterial({ color: new THREE.Color(0x8fe6ff).multiplyScalar(1.6) })); this.corde.frustumCulled = false; this.armes[0].add(this.corde);
    this.fiole = gearMesh('fiole', 0xff4030); this.fiole.position.set(0, -0.06, 0.06); this.fiole.rotation.x = -1.2; this.fiole.visible = false; this.b.handL.add(this.fiole);
    this.canne = new THREE.Mesh(merge([new THREE.CylinderGeometry(0.005, 0.018, 2.1, 6).translate(0, 1.05, 0), new THREE.CylinderGeometry(0.024, 0.026, 0.34, 8)]), new THREE.MeshLambertMaterial({ color: 0x8a5c30 })); this.canne.position.set(0, -0.045, 0.02); this.canne.castShadow = true; this.canne.visible = false; this.b.handR.add(this.canne);
    this.ligne = new THREE.Line(fil(12), new THREE.LineBasicMaterial({ color: 0xe8f0f4, transparent: true, opacity: 0.6 })); this.ligne.frustumCulled = false; this.ligne.visible = false; scene.add(this.ligne); this.liane = null;
    this.voile = new THREE.Mesh(voile.geometry, voile.material); this.voile.position.set(0, 2.35, 0.55); this.voile.rotation.y = PI; this.voile.visible = false; this.m.add(this.voile);
  }
  get dead() { return !!(this.f & F.mort); } get swim() { return !!(this.f & F.nage); }
  main() { return V(0, -0.05, 0).applyMatrix4(this.b.handR.matrixWorld); }
  center() { return V(this.pos.x, this.pos.y + 1.05, this.pos.z); }
  dir() { return V(0, 0, -1).applyEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ')); }
  hurt() { return 'distant'; } // chaque PC gère les coups reçus par son propre joueur
  etat(s) { // [x, y, z, yaw, pitch, drapeaux, arme, charge, vie, vie max, niveau]
    const now = performance.now(), d = this.recu ? (now - this.recu) / 1000 : 0.05; this.recu = now; this.pas = lerp(this.pas, clamp(d, 0.03, 0.3), 0.2); this.vers.set(s[0], s[1], s[2]); if (this.vers.distanceTo(this.pos) > 14) this.pos.copy(this.vers); this.de.copy(this.pos); this.k = 0; this.yawV = s[3]; this.pitch = s[4]; this.f = s[5]; this.w = s[6]; this.charge = s[7]; this.hp = s[8]; this.maxHp = s[9]; this.lv = s[10];
  }
  say(n, v, loin = 45) { const d = this.d ?? 99; if (d < loin) sfx(n, v * (1 - d / loin), this.pos); }
  geste(n) { if (!COUP[n]) return; this.coup = { n, t: 0 }; }
  retirer() { this.scene.remove(this.m); this.m.material.dispose(); this.m.skeleton.dispose(); this.armes.forEach(a => a.material.dispose()); for (const o of [this.fleche, this.corde, this.canne, this.ligne]) { o.geometry.dispose(); o.material.dispose(); } this.fiole.material.dispose(); this.scene.remove(this.ligne); }
  update(dt, cam) {
    const D = this.pas * 1.6, o = this.pos.clone(); this.k = min(1, this.k + dt / D); this.pos.lerpVectors(this.de, this.vers, this.k); if (dt > 0) { const q = 1 - Math.exp(-dt * 10); this.vel.x = lerp(this.vel.x, (this.pos.x - o.x) / dt, q); this.vel.y = lerp(this.vel.y, (this.pos.y - o.y) / dt, q); this.vel.z = lerp(this.vel.z, (this.pos.z - o.z) / dt, q); }
    this.yaw += ang((this.yawV ?? this.yaw) - this.yaw) * (1 - Math.exp(-dt * 16)); this.t += dt; const f = this.f, b = this.b, v = Math.hypot(this.vel.x, this.vel.z), fw = -this.vel.x * sin(this.yaw) - this.vel.z * cos(this.yaw); this.ph += dt * (1.2 + v * 1.75) * (fw < -0.5 ? -1 : 1);
    const d = this.d = this.pos.distanceTo(cam.position); this.m.visible = d < 700; const L = this.m.userData.lod, g = L[d > 45 ? 1 : 0]; if (this.m.geometry !== g) this.m.geometry = g; this.m.castShadow = d < 80; this.m.position.copy(this.pos); this.m.rotation.y = this.yaw + PI;
    const s = sin(this.ph), c = cos(this.ph), run = clamp(v / 8, 0, 1.15), w = this.w, P = this.pitch, dead = f & F.mort, air = !(f & (F.sol | F.nage | F.plane)), A = f & F.sol ? 0.18 * min(1, v) + 0.6 * run : 0.15; let k = 1 - Math.exp(-dt * 14), hx = 0, hy = f & F.sol ? Math.abs(c) * 0.05 * run - 0.02 * run : 0, sX = 0.04 + 0.2 * run, sY = s * 0.12 * run, tete = -P * 0.7 - sX * 0.6, acc = 0.05 + run * 0.08;
    let aL = [s * 0.65 * run, 0, 0.12], aR = [-s * 0.65 * run, 0, -0.12], fL = -0.25 - run * 0.7, fR = -0.25 - run * 0.7, jL = -s * A, jR = s * A, tL = max(0, c) * A * 1.7, tR = max(0, -c) * A * 1.7, mR = -0.1;
    if (w && !(f & F.plane)) { aR = [-0.35 - s * 0.25 * run, 0, -0.16]; fR = -0.75; } if (w === 4 && !(f & F.plane)) { aL = [-0.35 + s * 0.25 * run, 0, 0.16]; fL = -0.75; } if (w === 0 && !(f & F.plane)) { aL = [-0.25 + s * 0.3 * run, 0, 0.2]; fL = -0.6; }
    if (air) { jL = -0.55; tL = 0.9; jR = 0.12; tR = 0.6; aL = [-0.5, 0, 0.7]; aR = [-0.5, 0, -0.7]; }
    if (f & F.bande || this.coup?.n === 'arc') { const q = f & F.bande ? this.charge : 0.2; sY = -0.5; aL = [-1.5 - P, 0.25, 0.1]; fL = -0.04; aR = [-1.35 - P, 0.2, -0.75 + q * 0.2]; fR = -1.2 - q * 0.9; tete = -P * 0.7; k = 1 - Math.exp(-dt * 20); }
    if (f & F.garde) { aR = [-1.25, 0, 0.55]; fR = -0.85; mR = -0.6; acc = 0.22; k = 1 - Math.exp(-dt * 24); }
    if (this.coup && this.coup.n !== 'arc') { const C = this.coup, [T, h] = COUP[C.n], t = C.t, av = t < h - 0.04, q = clamp((t - h + 0.06) / 0.14, 0, 1), fin = clamp((t - h - 0.16) / (T - h - 0.16), 0, 1); k = 1 - Math.exp(-dt * (av ? 16 : 34)); const n = C.n;
      if (n === 's0' || n === 's1') { const S = n === 's0' ? 1 : -1; if (av) { aR = [-1.9, 0, -0.9 * S]; fR = -0.7; sY = -0.6 * S; } else { aR = [-1.1, 0, 0.9 * S]; fR = -0.15; sY = 0.7 * S; sX = 0.25; } } else if (n === 's2') { if (av) { aR = [-2.8, 0, -0.2]; fR = -0.8; sX = -0.15; } else { aR = [-0.7, 0, 0.1]; fR = -0.05; sX = 0.55; acc = 0.35; } }
      else if (n === 'mp') { aL = av ? [-0.6, 0, 0.3] : [-1.5 - P * 0.6, 0, -0.25]; fL = av ? -1.9 : -0.05; sY = av ? 0.45 : -0.55; sX = 0.22; acc = 0.2; } else if (n[0] === 'm') { if (av) { aR = [-2.7, 0, 0.2]; aL = [-2.6, 0, -0.35]; fR = fL = -0.9; sX = -0.3; } else { aR = [-0.75, 0, 0.2]; aL = [-0.8, 0, -0.3]; fR = fL = -0.1; sX = 0.75; acc = 0.45; } } else if (n === 'd9') { aR = [-1.5, 0, 0.3]; aL = [-1.5, 0, -0.3]; fR = fL = -0.1; sX = 0.6; acc = 0.3; } else if (n[0] === 'd') { const g = n === 'd1', X = av ? [-0.7, 0, 0] : [-1.45, 0, g ? -0.35 : 0.35], y = av ? -1.5 : -0.1; if (g) { aL = X; fL = y; } else { aR = X; fR = y; } sY = (g ? -1 : 1) * (av ? -0.35 : 0.45); sX = 0.2; } else if (n[0] === 'l') { const J = n === 'l1'; aR = av ? (J ? [-2.3, 0, -0.3] : [-0.5, 0, -0.2]) : [-1.45 - P * 0.6, 0, 0.1]; fR = av ? -1.5 : -0.05; aL = [-1.1, 0, 0.1]; fL = -0.6; sY = av ? -0.5 : 0.45; sX = av ? 0 : 0.35; acc = av ? 0.05 : 0.25; } else if (n === 'b0') { aR = av ? [-0.9, 0, -0.3] : [-1.55 - P, 0, 0]; fR = av ? -1.3 : -0.05; sX = 0.15; } else { aR = av ? [-2.6, 0, 0] : [-0.95, 0, 0.1]; fR = av ? -0.3 : -0.35; sX = av ? -0.1 : 0.4; acc = av ? 0.05 : 0.4; }
      if (fin > 0.75) k = 1 - Math.exp(-dt * 9); }
    // Bruits : pas, brasses et coups, quand l'allié est à portée d'oreille
    const pied = Math.floor(this.ph / PI); if (pied !== this.pied) { this.pied = pied; if (d < 28 && v > 0.8 && !dead) { const p = this.pos; if (f & F.nage) this.say('nage', 0.7, 28); else if (f & F.sol) this.say(surface(p.x, p.y, p.z, normalAt(p.x, p.z, NOR).y, p.y > height(p.x, p.z) + 0.3), f & F.court ? 1.2 : 0.8, 28); } }
    if (this.coup) { const C = this.coup, n = C.n, h = COUP[n][1]; if (!C.son && C.t >= h - 0.09) { C.son = true; const q = n === 'arc' ? 'shoot' : n === 'mp' ? 'poing_air' : n === 'd9' ? 'dash' : BRUIT[n[0]]; if (q) this.say(q, 0.9); } if (n === 'm0' && !C.choc && C.t >= h) { C.choc = true; this.say('thump', 0.9, 60); } }
    if (this.coup) { this.coup.t += dt; if (this.coup.t > COUP[this.coup.n][0]) this.coup = null; }
    if (f & F.peche) { aR = [-0.75, 0, 0.1]; fR = -0.55; mR = -0.15; aL = [-0.85, 0, -0.3]; fL = -0.75; sX = 0.08; tete = 0.12; }
    if (this.liane && ((this.liane.t -= dt) < 0 || !this.liane.bref && this.liane.t < 1.3 && f & F.sol)) this.liane = null; if (this.liane) { aR = [-2.3, 0, 0]; fR = -0.1; }
    if (f & F.boit) { aL = [-1.9, 0, -0.35]; fL = -1.7; tete = -0.35; }
    if (f & F.ruade) { sX = 0.7; acc = 0.55; k = 1 - Math.exp(-dt * 26); }
    if (f & F.nage) { hx = v > 0.6 ? 1.15 : 0.35; const q = this.t * (v > 0.6 ? 5.5 : 2.4); aL = [-1.6 + sin(q) * 1.1, 0, 0.35]; aR = [-1.6 - sin(q) * 1.1, 0, -0.35]; fL = fR = -0.3; jL = sin(q * 1.6) * 0.35; jR = -jL; tL = tR = 0.25; tete = -hx * 0.8; hy = v > 0.6 ? 0.35 : 0; }
    if (f & F.plane) { hx = 0.45; aL = [-2.75, 0, 0.28]; aR = [-2.75, 0, -0.28]; fL = fR = -0.12; jL = 0.25 + sin(this.t * 2) * 0.08; jR = 0.35 - sin(this.t * 2) * 0.08; tL = tR = 0.35; tete = -0.5; }
    if (dead) { hx = -1.45; hy = -0.78; aL = [0.1, 0, 0.9]; aR = [0.1, 0, -0.9]; fL = fR = -0.2; jL = -0.1; jR = 0.08; tL = 0.25; tR = 0.1; sX = sY = 0; tete = 0.2; acc = 0; k = 1 - Math.exp(-dt * 7); }
    const h = b.hips; h.position.y = lerp(h.position.y, h.userData.rest.y + hy - acc * 0.14, k); R(h, hx, sY * 0.3, 0, k); R(b.spine, sX * 0.5, sY * 0.4, 0, k); R(b.chest, sX * 0.4 + sin(this.t * 1.7) * 0.015, sY * 0.5, 0, k); R(b.head, tete, -sY * 0.8, 0, k); R(b.armL, ...aL, k); R(b.armR, ...aR, k); R(b.foreL, fL, 0, 0, k); R(b.foreR, fR, 0, 0, k); R(b.handR, mR, 0, 0, k); R(b.handL, 0, 0, 0, k);
    R(b.thighL, jL - acc, 0, 0.03, k); R(b.shinL, tL + acc * 1.7, 0, 0, k); R(b.footL, -acc * 0.6, 0, 0, k); R(b.thighR, jR - acc, 0, -0.03, k); R(b.shinR, tR + acc * 1.7, 0, 0, k); R(b.footR, -acc * 0.6, 0, 0, k);
    const tient = !(f & (F.nage | F.plane | F.mort | F.peche | F.bord)), boit = !!(f & F.boit), lance = this.coup?.n === 'l1' && this.coup.t > 0.34 && this.coup.t < 0.73; this.armes.forEach((a, i) => { a.visible = tient && i === w && !(boit && i === 0) && !(lance && i === 5); a.material.userData.u.uPulse.value = 0.35 + this.lv * 0.22 + (this.coup ? 0.7 : 0); }); this.croc2.visible = tient && w === 4 && !boit; this.fiole.visible = boit; this.fleche.visible = tient && w === 0 && !!(f & F.bande); this.fleche.position.set(0, 0, -0.1 + this.charge * 0.3); if (this.armes[0].visible) { const A = this.corde.geometry.attributes.position; A.setXYZ(0, 0, -0.68, 0.13); A.setXYZ(1, 0, 0, 0.13 + (f & F.bande ? this.charge * (2 - this.charge) * 0.32 : 0)); A.setXYZ(2, 0, 0.68, 0.13); A.needsUpdate = true; }
    this.canne.visible = !!(f & F.peche); this.ligne.visible = this.canne.visible && d < 120; if (this.canne.visible) { this.canne.rotation.x = 1.0 + sin(this.t * 1.3) * 0.04; if (this.ligne.visible) { this.m.updateMatrixWorld(true); const a = V(0, 2.1, 0).applyMatrix4(this.canne.matrixWorld), q = V(this.pos.x - sin(this.yaw) * 10, 0.05 + sin(this.t * 2.1) * 0.02, this.pos.z - cos(this.yaw) * 10), A = this.ligne.geometry.attributes.position; for (let i = 0; i < 12; i++) { const k = i / 11; A.setXYZ(i, lerp(a.x, q.x, k), lerp(a.y, q.y, k) - sin(k * PI) * 0.7, lerp(a.z, q.z, k)); } A.needsUpdate = true; } }
    this.voile.visible = !!(f & F.plane); this.u.uHit.value = max(0, this.u.uHit.value - dt * 5);
  }
}
