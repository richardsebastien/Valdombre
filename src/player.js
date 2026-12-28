// Contrôleur à la première personne : déplacements, esquive, armes, garde, potions.
import * as THREE from 'three';
import { height, normalAt, clamp, lerp, biomeAt, surface, HALF } from './world.js';
import { solidsNear, insideSolid } from './places.js';
import { paint, merge } from './flora.js';
import { fx as lit, soft, softU, SOFT, shared } from './gfx.js';
import { gearMesh } from './creatures.js';
import { WEAPONS, RELIQUES, power, fresh } from './gear.js';
import { sfx } from './audio.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), H = 1.72, R = 0.38, ease = t => t * t * (3 - 2 * t);
// Poses des armes dans le repère de la caméra : position puis rotation
const pose = (x, y, z, a, b, c) => ({ p: V(x, y, z), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(a, b, c)) });
const IDLE = [null, pose(0.33, -0.37, -0.58, -0.5, 0, 0.22), pose(0.33, -0.44, -0.66, -0.42, 0.5, 0.2), pose(0.35, -0.36, -0.68, -0.34, 0, 0.16), pose(0, -0.33, -0.52, 0, 0, 0), pose(0.3, -0.3, -0.42, -1.28, 0.02, 0.08)], GUARD = pose(0.17, -0.27, -0.5, -0.3, 0, 1.05);
// durée, instant du coup, multiplicateur, poses de départ et d'arrivée, inclinaison de la traînée
const SWING = {
  s0: { T: 0.46, h: 0.17, k: 1, a: pose(0.46, -0.16, -0.52, -0.45, 0, -1.05), b: pose(-0.34, -0.36, -0.62, -1.25, 0, 1.35), z: 0.35 }, s1: { T: 0.44, h: 0.15, k: 1, a: pose(-0.3, -0.18, -0.52, -0.5, 0, 1.25), b: pose(0.46, -0.34, -0.6, -1.25, 0, -1.3), z: Math.PI - 0.3 }, s2: { T: 0.66, h: 0.25, k: 1.75, a: pose(0.2, 0.12, -0.44, 0.6, 0, -0.25), b: pose(0.02, -0.5, -0.72, -1.95, 0, 0.12), z: -1.35 },
  m0: { T: 1.0, h: 0.44, k: 1, a: pose(0.26, 0.06, -0.42, 0.75, 0.3, -0.4), b: pose(0.02, -0.56, -0.86, -1.8, 0.2, 0.15), z: -1.2 }, m1: { T: 1.25, h: 0.55, k: 1, a: pose(0.12, 0.2, -0.4, 0.95, 0, 0), b: pose(0.02, -0.66, -0.8, -2, 0, 0), z: -1.57 }, b0: { T: 0.46, h: 0.13, k: 1, a: pose(0.36, -0.3, -0.5, 0.1, 0, -0.1), b: pose(0.2, -0.3, -0.84, -0.95, 0, 0.12) }, b1: { T: 0.85, h: 0.36, k: 1, a: pose(0.26, -0.08, -0.6, -0.1, 0, 0), b: pose(0.26, -0.62, -0.62, -0.2, 0, 0) },
  l0: { T: 0.6, h: 0.2, k: 1, a: pose(0.32, -0.27, -0.12, -1.36, 0.04, 0.1), b: pose(0.1, -0.2, -1.02, -1.5, 0.07, 0) }, l1: { T: 0.85, h: 0.34, k: 1, a: pose(0.4, 0.02, -0.12, -1.3, 0.02, 0.1), b: pose(0.2, -0.06, -0.95, -1.52, 0, 0) },
}; for (const n of ['d0', 'd1']) SWING[n] = { T: 0.3, h: 0.1, k: 1, a: IDLE[4], b: IDLE[4] }; SWING.d9 = { T: 0.45, h: 0.05, k: 1, a: IDLE[4], b: IDLE[4] };
const MELEE = { T: 0.44, h: 0.13, cd: 1, cout: 10 }; // coup de poing : durée, instant de l'impact, délai, endurance
const REL = Object.fromEntries(RELIQUES.map((r, i) => [r.id, i])), RECHARGE = [0, 0, 6, 8, 5, 6];

export class Player {
  constructor(camera, scene, flora) {
    Object.assign(this, { camera, scene, flora }); this.pos = V(); this.vel = V(); this.yaw = 0; this.pitch = 0; this.keys = {}; this.maxHp = 100; this.hp = 100; this.maxSt = 100; this.st = 100; this.ab = {}; this.n = V(0, 1, 0); this.baseFov = 75; this.sens = 1;
    this.bob = 0; this.charge = 0; this.zoom = 0; this.updrafts = []; this.hurtT = 99; this.dmg = 1; this.recoil = 0; this.gear = fresh(); this.inv = 0; this.dashT = 0; this.dashCd = 0; this.sw = null; this.combo = 0; this.comboT = 0; this.cds = [0, 0, 0, 0, 0, 0]; this.phenixT = 0; this.verre = 1; this.ben = null; this.guard = false; this.guardT = 9; this.drink = 0; this.swapT = 1; this.guardK = 0; this.mel = null; this.melCd = 0; this.buildView(); this.reset();
  }
  reset() { this.vel.set(0, 0, 0); this.ground = false; this.glide = false; this.dead = false; this.tired = false; this.airT = 0; this.jumped = false; this.landDip = 0; this.steepT = 0; this.lacher(); this.fallV = 0; this.sw = null; this.mel = null; this.guard = false; this.drink = 0; this.dashT = 0; this.inv = 0; }
  get w() { return this.gear.cur; }
  a(id) { return this.gear.eq.includes(REL[id]); } // relique portée
  get legere() { return 0.92 ** this.gear.ar[4]; }
  // Multiplicateur de ses propres coups selon la cible ; o.crit passe à vrai sur un coup critique dû à l'Œil du guetteur
  force(e, o) { let k = this.verre; if (this.a('rage') && this.hp < this.maxHp * 0.4) k *= 1.3; if (this.a('chasse') && (e.boss || e.cap || e.af)) k *= 1.25; if (this.ben?.k === 0) k *= 1.2; if (this.a('oeil') && !o.crit && Math.random() < 0.1) { k *= 1.7; o.crit = true; } return k; }
  center() { return V(this.pos.x, this.pos.y + 1.05, this.pos.z); }
  dir() { return V(0, 0, -1).applyEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ')); }
  buildView() {
    const v = this.view = new THREE.Group(), hand = m => { const h = gearMesh('main'); h.scale.x = m; return h; }; this.camera.add(v); this.arms = WEAPONS.map((W, i) => { const g = new THREE.Group(), m = gearMesh(W.id, W.color); g.userData.u = m.material.userData.u; g.add(m, hand(1)); g.visible = false; v.add(g); return g; });
    const B = this.arms[0]; B.scale.setScalar(0.78); this.rh = hand(-1); B.add(this.rh); { const h = hand(-1); h.position.set(0, -0.2, 0); this.arms[2].add(h); }
    { const g = this.arms[4], d = new THREE.Group(), l = new THREE.Group(); while (g.children.length) d.add(g.children[0]); const m = new THREE.Mesh(d.children[0].geometry, d.children[0].material); m.scale.x = -1; m.frustumCulled = false; l.add(m, hand(-1)); g.add(d, l); this.crocs = [d, l]; const h = hand(-1); h.position.set(0, 0.3, 0); this.arms[5].add(h); for (const q of [1, 2]) this.arms[5].children[q].rotation.x = 1.15; }
    const sg = this.sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); this.string = new THREE.Line(sg, new THREE.LineBasicMaterial({ color: new THREE.Color(0x8fe6ff).multiplyScalar(1.6) })); this.string.frustumCulled = false;
    this.nock = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.78, 6).rotateX(Math.PI / 2).translate(0, 0, -0.38), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x8fe6ff) })); this.nock.frustumCulled = false; B.add(this.string, this.nock);
    this.flask = new THREE.Group(); const fl = gearMesh('fiole', 0xff4030); this.flask.add(fl, hand(-1)); this.flask.visible = false; v.add(this.flask); this.poing = new THREE.Group(); this.poing.add(hand(-1)); this.poing.visible = false; v.add(this.poing); v.traverse(o => { const u = o.material?.userData.u; if (u) u.uVue.value = 1; }); // hors occlusion ambiante
    // Traînée lumineuse des coups
    this.trail = new THREE.Mesh(new THREE.RingGeometry(0.5, 1.28, 64, 1, -1.25, 2.5), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...softU(), t: { value: 0 }, col: { value: new THREE.Color() }, nz: shared.noise }, vertexShader: 'varying vec2 p; varying float vz; void main(){ p=position.xy; vec4 q=modelViewMatrix*vec4(position,1.); vz=-q.z; gl_Position=projectionMatrix*q; }', fragmentShader: SOFT + 'varying vec2 p; varying float vz; uniform float t; uniform vec3 col; uniform sampler2D nz; void main(){ float r=(length(p)-.5)/.78, a=atan(p.y,p.x)/1.25; float h=t*2.6-1.; float k=smoothstep(h-1.1,h,a)*step(a,h); float n=texture2D(nz,vec2(a*.5,r*1.4)).r; float e=smoothstep(1.,.86,r)*smoothstep(.1,.95,r); gl_FragColor=vec4(mix(col,vec3(1.),smoothstep(.75,.95,r)*.7)*(1.2+2.*e),k*e*(.45+.9*n)*smoothstep(1.,.6,t)*.75); }' })); this.trail.frustumCulled = false; this.trail.visible = false; soft(this.trail, 9); this.camera.add(this.trail);
    // Planeur
    const pts = [], idx = []; for (let j = 0; j < 3; j++) for (let i = 0; i <= 10; i++) { const x = (i / 10 - 0.5) * 2, z = j / 2; pts.push(x * 2.3, 0.35 - x * x * 0.75 - (z - 0.4) ** 2 * 0.3, -0.75 + z * (1.15 - x * x * 0.5) + x * x * 0.35); } for (let j = 0; j < 2; j++) for (let i = 0; i < 10; i++) { const a = j * 11 + i; idx.push(a, a + 11, a + 1, a + 1, a + 11, a + 12); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setIndex(idx); const cloth = paint(g, 0xb8482e, 0xe8a040); for (let i = 0; i < cloth.attributes.position.count; i++) if (Math.abs(cloth.attributes.position.getX(i)) > 1.4) cloth.attributes.color.setXYZ(i, 0.75, 0.68, 0.5);
    const rod = x => paint(new THREE.CylinderGeometry(0.014, 0.014, 0.5, 5).rotateZ(x * 0.35).translate(x * 0.45, 0.06, -0.45), 0x5a3a22); this.wing = new THREE.Mesh(merge([cloth, rod(1), rod(-1), paint(new THREE.CylinderGeometry(0.017, 0.017, 0.75, 6).rotateZ(Math.PI / 2).translate(0, -0.16, -0.45), 0x5a3a22)]), lit(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'voile')); this.wing.frustumCulled = false; this.wing.visible = false; this.wingT = 0; this.camera.add(this.wing);
    this.lamp = new THREE.PointLight(0xffc88a, 0, 38, 1.5); this.lamp.position.set(0.3, -0.1, -0.2); this.camera.add(this.lamp);
  }
  look(dx, dy) { const s = 0.0021 * this.sens * (1 - this.zoom * 0.5); this.yaw -= dx * s; this.pitch = clamp(this.pitch - dy * s, -1.54, 1.54); }
  hurt(d, from, foe) {
    if (this.dead || this.god) return false; if (this.inv > 0) { if (!this.dodged) { this.dodged = true; this.onDodge?.(); } return 'dodge'; }
    if (this.guard && from) { const v = V().subVectors(from, this.pos).setY(0).normalize(), f = this.dir().setY(0).normalize(); if (v.dot(f) > 0.15) { const c = this.camera.position, p = c.clone().addScaledVector(f, 0.9); if (this.guardT < 0.24) { sfx('parry'); this.fx?.emit(p.x, p.y - 0.1, p.z, { n: 46, color: 0xffe0a0, speed: 8, size: 0.05, grav: 8, spread: 0.1 }); this.st = Math.min(this.maxSt, this.st + 20); this.guardK = 1; this.onParry?.(foe); return 'parry'; } this.st -= d * 0.9; this.guardK = 0.6; if (this.st > 0) { sfx('block'); this.fx?.emit(p.x, p.y - 0.1, p.z, { n: 14, color: 0xffd090, speed: 5, size: 0.045, grav: 8, spread: 0.1 }); this.combat?.shake(0.2); d *= 0.2; from = null; } else { this.st = 0; this.tired = true; this.guard = false; } } }
    d *= 0.93 ** this.gear.ar[1] * this.verre * (this.a('sceau') ? 0.88 : 1) * (this.ben?.k === 2 ? 0.8 : 1); if (d >= this.hp && this.a('phenix') && this.phenixT <= 0) { this.phenixT = 180; this.hp = this.maxHp * 0.4; this.inv = 1.6; this.dodged = true; this.hurtT = 0; sfx('heal'); this.onPhenix?.(); return true; } this.hp -= d; this.hurtT = 0; sfx('hurt'); this.onHurt?.(d); if (from) { const v = V().subVectors(this.pos, from).setY(0).normalize(); this.vel.addScaledVector(v, 5); } if (this.hp <= 0) { this.hp = 0; this.dead = true; this.guard = false; this.onDeath?.(); } return true;
  }
  select(i) { if (!this.gear.own[i] || i === this.gear.cur || this.sw) return; this.gear.cur = i; this.swapT = 0; this.lacher(); this.combo = 0; sfx(['encocher', 'epee_sort', 'lourd_sort', 'lourd_sort', 'crocs_sort', 'lourd_sort'][i]); this.onSwap?.(i); }
  cycle(d) { let i = this.w; for (let k = 0; k < 6; k++) { i = (i + d + 6) % 6; if (this.gear.own[i]) break; } this.select(i); }
  dodge() { if (this.dead || this.dashCd > 0 || this.st < 12 || this.swim || this.glide || !this.ground && this.airT > 0.35) return; const K = this.keys, f = (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0), r = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0), l = Math.hypot(f, r); const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), a = l ? f / l : -1, b = l ? r / l : 0; this.dash = V(-sy * a + cy * b, 0, -cy * a - sy * b); this.dashR = b; this.dashT = 0.26; this.inv = 0.34; this.dodged = false; this.dashCd = 0.55; this.st = Math.max(0, this.st - 16 * this.legere * (this.a('plume') ? 0.5 : 1)); this.sw = null; this.lacher(); sfx('dash'); this.fx?.emit(this.pos.x, this.pos.y + 0.2, this.pos.z, { n: 10, color: 0x8a8070, speed: 2, size: 0.4, life: 0.4 }); this.onDash?.(); }
  potion() { if (this.dead || this.mel || this.drink > 0 || this.gear.pot < 1 || this.sec || this.sw || this.swim || this.glide) return; if (this.hp >= this.maxHp) { this.onFull?.(); return; } this.drink = 0.001; sfx('boire'); this.drunk = false; this.lacher(); }
  // Attaques des armes de mêlée et du bâton
  begin(n) { this.onGeste?.(n); this.sw = { n, t: 0, S: SWING[n], hit: false }; if (n[0] === 's' || n[0] === 'm') { const T = this.trail; T.position.set(0, -0.05, -0.62); T.rotation.set(n === 's2' || n[0] === 'm' ? -0.25 : -1.15, 0, 0); T.rotateZ(this.sw.S.z + (n === 's0' || n === 's1' ? 1.57 : 0)); if (n[0] === 's' && n !== 's2') { T.rotation.set(-1.12, n === 's0' ? 0.2 : -0.2, 0); T.scale.set(n === 's0' ? -1 : 1, 1, 1); T.rotateZ(1.57); } else { T.rotation.set(0, 1.42, 0.35); T.scale.set(1, 1, 1); } } }
  attack() {
    const w = this.w, lv = this.gear.lv[w]; if (w === 1) { if (this.comboT <= 0) this.combo = 0; this.begin('s' + this.combo); this.combo = (this.combo + 1) % 3; } else if (w === 2) { if (this.st < 8) return; this.st -= 12; this.begin('m0'); } else if (w === 3) { if (this.st < 10) { sfx('ui'); return; } this.st -= Math.max(6, 11 - lv); this.begin('b0'); } else if (w === 4) { this.main = this.main ? 0 : 1; this.begin('d' + this.main); } else if (w === 5) { if (this.st < 6) return; this.st -= 7; this.begin('l0'); }
  }
  special() {
    const w = this.w; if (this.cds[w] > 0 || this.sw && w !== 4 || this.st < (w === 4 ? 16 : 24)) return; this.st -= w === 4 ? 18 : 28; this.cds[w] = RECHARGE[w] * (this.a('sable') ? 0.7 : 1); this.begin(['', '', 'm1', 'b1', 'd9', 'l1'][w]);
    if (w === 4) { const f = this.dir().setY(0).normalize(); this.dash = f.multiplyScalar(1.7); this.dashR = 0; this.dashT = 0.27; this.inv = 0.42; this.dodged = true; this.dashCd = 0.5; sfx('dash'); }
  }
  land(n) {
    const C = this.combat, w = this.w, lv = this.gear.lv[w], k = this.dmg * power(lv), P = this.pos, f = this.dir(); 
    if (n[0] === 's') { const d = 21 * k * this.sw.S.k, q = C.strike(n === 's2' ? 2.9 : 2.7, n === 's2' ? 0.3 : 0.15, d, { kb: n === 's2' ? 6 : 3, color: 0xffd080, stop: n === 's2' ? 0.09 : 0.05 }); if (q) { C.shake(0.12); if (lv >= 3) this.heal(d * 0.05 * q); } if (n === 's2' && lv >= 5) { const c = this.camera.position; for (const s of [-0.16, -0.08, 0, 0.08, 0.16]) C.shoot(c.clone().addScaledVector(f, 0.8), f.clone().add(V(Math.cos(this.yaw) * s, 0, -Math.sin(this.yaw) * s)).normalize(), 0.3, d * 0.3, false, { pierce: 2 }); } }
    if (n === 'm0') { const q = C.strike(3.2 + (lv >= 3 ? 1 : 0), -0.05, 50 * k, { kb: 8, poise: 1.7, stop: 0.11, color: 0xffa060 }), g = P.clone().addScaledVector(V(f.x, 0, f.z).normalize(), 1.7); C.shake(q ? 0.4 : 0.22); sfx('thump'); C.fx.emit(g.x, height(g.x, g.z) + 0.15, g.z, { n: 26, color: 0x9a8468, speed: 4, up: 1.5, size: 0.45, life: 0.5, grav: 6 }); C.fx.emit(g.x, height(g.x, g.z) + 0.2, g.z, { n: 14, color: 0xff7a30, speed: 6, up: 2, size: 0.12, grav: 9 }); }
    if (n === 'm1') { const g = P.clone(); C.wave(g, 8.5, 44 * k, 0xff8a3a, true); if (lv >= 5) setTimeout(() => !this.dead && C.wave(this.pos.clone(), 11, 34 * k, 0xffb04a, true), 420); C.shake(0.6); }
    if (n[0] === 'd' && n !== 'd9') C.strike(2.35, 0.2, 12.5 * k, { kb: 1, poise: 0.7, crit: 0.2 + (lv >= 3 ? 0.2 : 0), color: 0xa0ffc0, stop: 0.03 });
    if (n === 'd9') { const q = C.ruee(P.clone(), f, 7.5, 46 * k); if (q.mort && lv >= 5) this.cds[4] = 0; if (q.n) C.shake(0.25); }
    if (n === 'l0') { const q = C.strike(lv >= 3 ? 4.9 : 4.2, 0.84, 31 * k, { kb: lv >= 3 ? 7 : 3, poise: 1.1, color: 0xfff0b0, stop: 0.05 }); if (q) C.shake(0.14); }
    if (n === 'l1') { const c = this.camera.position; C.shoot(c.clone().addScaledVector(f, 0.9).add(V(0, -0.05, 0)), f, 0.55, 78 * k, lv >= 5, { pierce: 4, lance: true }); sfx('heavy'); C.shake(0.18); }
    if (n === 'b0') { this.view.updateWorldMatrix(true, true); const from = this.arms[3].localToWorld(V(0, 0.88, 0)); C.zap(from, f, 34, 25 * k, 2 + (lv >= 3 ? 2 : 0)); C.shake(0.1); sfx('zap'); } if (n === 'b1') { C.nova(P, 7.5, 26 * k * (lv >= 5 ? 2 : 1), 4.5); C.shake(0.35); sfx('frost'); }
  }
  // Coup de poing : disponible avec toutes les armes, il interrompt et repousse
  melee() {
    if (this.dead || this.mel || this.melCd > 0 || this.drink > 0 || this.swim || this.glide || this.climb || this.sw && !this.sw.hit) return; if (this.st < MELEE.cout) { sfx('ui'); return; }
    this.st -= MELEE.cout; this.mel = { t: 0, hit: false }; this.melCd = MELEE.cd; this.sw = null; this.guard = false; this.lacher(); sfx('poing_air'); this.onGeste?.('mp');
  }
  frapper() { const C = this.combat, n = C.strike(2.35, 0.35, 15 * this.dmg * power(this.gear.lv[this.w]), { kb: 7, poise: 1.5, sonne: 0.6, color: 0xffe0b0, stop: 0.06 }); if (n) { C.shake(0.16); sfx('poing'); } this.onMelee?.(n); }
  heal(v) { this.hp = Math.min(this.maxHp, this.hp + v); }
  floor(x, z, y) { let h = height(x, z), solid = false; const f = o => { if (o.y1 > h && o.y1 <= y + 0.55 && insideSolid(o, x, o.y1, z, 0.12)) { h = o.y1; solid = true; } }; solidsNear(x, z).forEach(f); this.flora.near4(x, z, f); this.onSolid = solid; return h; }
  // Bruit de pas selon ce qu'on foule
  sol() { return surface(this.pos.x, this.pos.y, this.pos.z, this.n.y, this.floorSolid); }
  // Rend la corde de l'arc sans tirer
  lacher() { this.drawing = false; this.charge = 0; this.corde?.stop(0.05); this.corde = null; }
  jump() {
    if (this.dead) return; if (this.swim) { this.vel.y = 5; return; } if ((this.ground || this.airT < 0.12) && !this.jumped) { this.vel.y = 8.3; this.ground = false; this.jumped = true; this.dbl = false; sfx('jump'); return; }
    if (this.glide) return; if (this.ab.saut && !this.dbl && this.airT > 0.1 && this.vel.y > -14) { this.dbl = true; this.vel.y = 9; sfx('wing'); this.fx?.emit(this.pos.x, this.pos.y, this.pos.z, { n: 16, color: 0xffb060, speed: 3, grav: 3 }); }
  }
  update(dt, active) {
    const K = active && !this.dead ? this.keys : {}, P = this.pos, v = this.vel; let f = (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0), r = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0); const l = Math.hypot(f, r) || 1; f /= l; r /= l;
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), wx = -sy * f + cy * r, wz = -cy * f - sy * r, moving = f || r; this.hurtT += dt; let use = 0;
    const th = height(P.x, P.z); this.swim = th < -1.25 && P.y < -1.1; normalAt(P.x, P.z, this.n); const steep = this.ground && !this.floorSolid && this.n.y < 0.67 && !this.swim; this.climb = false; this.sprint = false;
    let sp = 5.2, ac = 11; const run = K.ShiftLeft || K.ShiftRight;
    if (this.swim) { sp = run && !this.tired ? 5 : 3.4; ac = 3; if (run && moving) use = 7; } else if (this.glide) { ac = 1.5; sp = 15; } else if (!this.ground) { ac = 2.6; sp = run ? 9 : 6; } else if (run && moving && f > -0.1 && !this.tired && !this.drawing) { this.sprint = !this.sw && !this.guard; sp = this.sprint ? 9.4 : 4.2; use = 8; } else if (this.drawing || this.guard || this.drink > 0) sp = 3.4; else if (this.sw) sp = 4.2; if (this.ground) sp *= 1 + 0.02 * this.gear.ar[2]; const vent = this.ben?.k === 1; if (vent && this.ground) sp *= 1.14;
    if (steep) { const up = -(wx * this.n.x + wz * this.n.z); if (moving && !this.tired && up > -0.2) { this.climb = true; sp = 2.7; use = 9; ac = 14; } else if (this.tired || up < -0.2) { const q = Math.hypot(this.n.x, this.n.z); v.x += this.n.x / q * 16 * dt; v.z += this.n.z / q * 16 * dt; ac = 1; } }
    let inUp = null; for (const u of this.updrafts) if (u.on && Math.hypot(P.x - u.x, P.z - u.z) < u.R + 1 && P.y < u.h + u.up) inUp = u;
    if (this.glide) { const g = inUp ? f * 9 : 10 + f * 5, k = 1 - Math.exp(-dt * (inUp ? 3 : ac)); v.x = lerp(v.x, -sy * g + cy * r * 6, k); v.z = lerp(v.z, -cy * g - sy * r * 6, k); } else { const k = 1 - Math.exp(-dt * ac); v.x = lerp(v.x, wx * sp, k); v.z = lerp(v.z, wz * sp, k); }
    this.inv -= dt; this.dashCd -= dt; if (this.dashT > 0) { this.dashT -= dt; v.x = this.dash.x * 14.5; v.z = this.dash.z * 14.5; use = 0; }
    // Vertical
    if (this.swim) { v.y += ((-1.42 - P.y) * 9 - v.y * 3.5) * dt; this.glide = false; this.fallV = 0; }
    else if (!this.ground) {
      const canG = K.Space && (v.y < 0 || inUp) && !this.tired && P.y - Math.max(th, 0) > 1.6; if (canG && !this.glide && (this.airT > 0.25)) { this.glide = true; sfx('glide'); } if (!canG) this.glide = false;
      if (this.glide) { if (inUp) v.y = lerp(v.y, inUp.great ? 20 : 12, 1 - Math.exp(-dt * 2.2)); else { v.y = lerp(v.y, -2.1, 1 - Math.exp(-dt * 4)); use = 3.2 * this.legere; } } else v.y -= 21 * dt; v.y = Math.max(v.y, -55); this.fallV = v.y;
    } else { this.glide = false; if (inUp && K.Space) { v.y = 9; this.ground = false; this.airT = 0.3; } }
    if (vent) use *= 0.65; if (use) this.st = Math.max(0, this.st - use * dt); else if (this.ground || this.swim) this.st = Math.min(this.maxSt, this.st + 24 * dt); if (this.st <= 0) this.tired = true; if (this.st > 28) this.tired = false;
    this.phenixT -= dt; { const p = this.a('perle'); if (this.hurtT > (p ? 4.5 : 9) && !this.dead) this.hp = Math.min(this.maxHp, this.hp + (p ? 7 : 3.5) * dt); }
    // Déplacement par petits pas et collisions
    const n = Math.max(1, Math.ceil(Math.hypot(v.x, v.z) * dt / 0.25)), s = dt / n; const was = this.ground;
    for (let i = 0; i < n; i++) {
      P.x += v.x * s; P.z += v.z * s; const e = HALF * 0.985, d = Math.hypot(P.x, P.z); if (d > e) { P.x *= e / d; P.z *= e / d; }
      const push = o => { if (o.y1 <= P.y + 0.55 || o.y0 >= P.y + H + 0.1) return; const dx = P.x - o.x, dz = P.z - o.z; if (!o.box) { const q = Math.hypot(dx, dz), m = o.r + R; if (q < m && q > 1e-4) { const nx = dx / q, nz = dz / q; P.x = o.x + nx * m; P.z = o.z + nz * m; const vn = v.x * nx + v.z * nz; if (vn < 0) { v.x -= nx * vn; v.z -= nz * vn; } } }
        else { const lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c, ax = o.hx + R - Math.abs(lx), az = o.hz + R - Math.abs(lz); if (ax > 0 && az > 0) { let nx = 0, nz = 0, m; if (ax < az) { nx = Math.sign(lx) || 1; m = ax; } else { nz = Math.sign(lz) || 1; m = az; } const gx = nx * o.c + nz * o.s, gz = -nx * o.s + nz * o.c; P.x += gx * m; P.z += gz * m; const vn = v.x * gx + v.z * gz; if (vn < 0) { v.x -= gx * vn; v.z -= gz * vn; } } } };
      solidsNear(P.x, P.z).forEach(push); this.flora.near4(P.x, P.z, push);
    }
    P.y += v.y * dt; if (v.y > 0) for (const o of solidsNear(P.x, P.z)) if (o.y0 > P.y + 1 && o.y0 < P.y + H + 0.15 && insideSolid(o, P.x, o.y0, P.z, 0.1)) { P.y = o.y0 - H - 0.15; v.y = 0; }
    const fl = this.floor(P.x, P.z, Math.max(P.y, P.y - v.y * dt)); this.floorSolid = this.onSolid;
    if (P.y <= fl) { if (!was && this.fallV < -6) { sfx('land', clamp(-this.fallV / 16, 0.5, 1.4)); sfx(this.sol(), 1.4); this.landDip = clamp(-this.fallV * 0.012, 0, 0.35); if (this.fallV < -21 && fl > -1) this.hurt((-this.fallV - 21) * 4.5); } P.y = fl; if (v.y < 0) v.y = 0; this.ground = true; this.jumped = false; this.dbl = false; this.airT = 0; this.fallV = 0; }
    else if (was && v.y <= 0 && P.y - fl < 0.55 + Math.hypot(v.x, v.z) * dt * 1.3) { P.y = fl; v.y = 0; this.ground = true; this.airT = 0; } else { this.ground = false; this.airT += dt; }
    if (this.swim && !this.wasSwim) sfx('splash'); this.wasSwim = this.swim;
    // Pas
    const hs = Math.hypot(v.x, v.z); if (this.ground && hs > 0.6) { const o = this.bob; this.bob += hs * dt * (this.sprint ? 1.12 : 1.45); if (Math.floor(o / Math.PI) !== Math.floor(this.bob / Math.PI)) sfx(this.sol(), this.sprint ? 1.5 : 1.05); } else if (this.swim && hs > 1) { const o = this.bob; this.bob += dt * 2.6; if (Math.floor(o / Math.PI) !== Math.floor(this.bob / Math.PI)) sfx('nage'); }
    this.melCd -= dt; if (this.mel) { const m = this.mel; m.t += dt; if (!m.hit && m.t >= MELEE.h) { m.hit = true; this.frapper(); } if (m.t >= MELEE.T) this.mel = null; }
    // Armes
    const can = active && !this.dead && !this.mel && !this.swim && !this.glide && !(this.drink > 0) && this.swapT >= 0.6, W = this.w; this.swapT = Math.min(1, this.swapT + dt * 4.5); this.comboT -= dt; for (let i = 0; i < 6; i++) this.cds[i] = Math.max(0, this.cds[i] - dt); this.guardK = Math.max(0, this.guardK - dt * 4);
    if (W === 0) { if (can && this.mouse0) { if (!this.drawing) { this.drawing = true; this.charge = 0; this.corde = sfx('bander'); } this.charge = Math.min(1, this.charge + dt / (this.gear.lv[0] >= 3 ? 0.5 : 0.75)); } else if (this.drawing) { if (can && this.charge > 0.18) this.shoot(); this.lacher(); } this.guard = false; }
    else {
      this.drawing = false; const g = W === 1 && can && this.mouse2 && !this.sw && !this.tired; if (g && !this.guard) this.guardT = 0; this.guard = g; this.guardT += dt; if (W > 1 && can && this.mouse2 && !this.held2) this.special(); if (can && this.mouse0 && !this.sw && !this.guard) this.attack();
      if (this.sw) { const q = this.sw; if (!can && this.swapT >= 0.6) this.sw = null; else { q.t += dt; if (!q.hit && q.t > q.S.h - 0.09 && !q.snd) { q.snd = true; if (q.n[0] !== 'b' && q.n !== 'd9') sfx({ m: 'heavy', d: 'dague', l: 'estoc' }[q.n[0]] || 'swipe'); } if (!q.hit && q.t >= q.S.h) { q.hit = true; this.land(q.n); this.onAttack?.(q.n); } if (q.t >= q.S.T * (this.mouse0 && q.n !== 's2' ? 0.86 : 1)) { this.sw = null; this.comboT = 0.5; } } }
    } this.held2 = this.mouse2;
    if (this.drink > 0) { this.drink += dt; if (this.drink > 0.75 && !this.drunk) { this.drunk = true; this.gear.pot--; this.heal(this.maxHp * (this.a('ambre') ? 0.9 : 0.55)); sfx('heal'); const c = this.center(); this.fx?.emit(c.x, c.y, c.z, { n: 30, color: 0x7dffa0, speed: 1.5, up: 1.5, size: 0.14, spread: 0.5 }); this.onDrink?.(); } if (this.drink > 1.15) this.drink = 0; }
    this.zoom = lerp(this.zoom, can && W === 0 && this.mouse2 ? 1 : 0, 1 - Math.exp(-dt * 11)); this.recoil = Math.max(0, this.recoil - dt * 5); this.landDip = lerp(this.landDip, 0, 1 - Math.exp(-dt * 9)); this.present(dt, hs);
  }
  shoot() { this.onGeste?.('arc'); const c = this.charge, full = c >= 1, d = this.dir(), from = this.camera.position.clone().addScaledVector(d, 0.6).add(V(0, -0.06, 0)), dmg = (11 + 26 * c) * this.dmg * power(this.gear.lv[0]), side = V(Math.cos(this.yaw), 0, -Math.sin(this.yaw)); d.y += 0.012; const up = this.ab.triple ? [-1, 0, 1] : [0]; for (const k of up) this.combat.shoot(from, d.clone().addScaledVector(side, k * 0.055).normalize(), c, k ? dmg * 0.55 : dmg, full && this.ab.feu && k === 0, { pierce: this.gear.lv[0] >= 5 && full ? 2 : 0 }); sfx('shoot'); this.recoil = 1; this.onAttack?.('arc'); }
  present(dt, hs) {
    const c = this.camera, w = this.ground ? clamp(hs / 9, 0, 1) : 0; this.bw = lerp(this.bw || 0, w, 1 - Math.exp(-dt * 8)); const B = this.bw, by = Math.abs(Math.sin(this.bob)) * 0.085 * B, bx = Math.cos(this.bob) * 0.045 * B; this.eye = this.eye === undefined || Math.abs(this.eye - this.pos.y) > 1.2 ? this.pos.y : lerp(this.eye, this.pos.y, 1 - Math.exp(-dt * (this.ground ? 22 : 90)));
    const sh = (this.combat?.shakeAmt || 0) * 0.05, rr = () => (Math.random() - 0.5) * sh; c.position.set(this.pos.x + Math.cos(this.yaw) * bx, this.eye + (this.dead ? 0.4 : H - 0.1) + by - this.landDip + (this.swim ? 0.12 + Math.sin(performance.now() * 0.002) * 0.05 : 0), this.pos.z - Math.sin(this.yaw) * bx); const side = (this.vel.x * Math.cos(this.yaw) - this.vel.z * Math.sin(this.yaw)); this.roll = lerp(this.roll || 0, this.glide ? -side * 0.035 : -side * 0.0025, 1 - Math.exp(-dt * 5)); c.rotation.set(this.pitch + rr(), this.yaw + rr(), this.roll + rr() + (this.dead ? 0.5 : 0) - (this.dashT > 0 ? this.dashR * 0.05 * Math.sin(this.dashT / 0.26 * Math.PI) : 0), 'YXZ');
    this.fovK = lerp(this.fovK || 0, this.dashT > 0 ? 9 : this.sprint ? 7 : this.glide ? 11 : 0, 1 - Math.exp(-dt * 6)); const fov = (this.baseFov + this.fovK) * (1 - this.zoom * 0.42); if (Math.abs(fov - c.fov) > 0.01) { c.fov = fov; c.updateProjectionMatrix(); }
    // Bras et armes
    const show = !(this.glide || this.swim || this.climb || this.dead), W = this.w; this.hide = lerp(this.hide ?? 1, show ? 0 : 1, 1 - Math.exp(-dt * 9)); const down = Math.max(this.hide, 1 - ease(clamp(this.swapT, 0, 1)), this.drink > 0 && W !== 1 ? 0.55 : 0); this.view.visible = this.hide < 0.97; const z = this.zoom, sway = Math.sin(shared.time.value * 1.6) * 0.004;
    this.arms.forEach((g, i) => { g.visible = i === W; g.userData.u.uPulse.value = i === W ? 0.35 + this.gear.lv[i] * 0.22 + (this.sw ? 0.7 : 0) + this.guardK * 2 : 0; }); const g = this.arms[W], ox = bx * 0.35, oy = -by * 0.35 - down * 0.75 - this.landDip * 0.2 + sway;
    if (W === 0) { const q = this.charge * (2 - this.charge); g.position.set(lerp(0.3, 0.09, Math.max(q * 0.45, z)) + ox, -0.25 + z * 0.05 + oy, -0.56 + this.recoil * 0.035); g.rotation.set(-0.04 + this.recoil * 0.06 + (this.sprint ? -0.25 : 0), 0.04, lerp(-0.62, -0.24, Math.max(q, z)) - (this.sprint ? 0.35 : 0)); const pull = 0.13 + q * 0.32, a = this.sg.attributes.position; a.setXYZ(0, 0, -0.68, 0.13); a.setXYZ(1, 0, 0, pull); a.setXYZ(2, 0, 0.68, 0.13); a.needsUpdate = true;
      this.nock.visible = this.rh.visible = this.drawing; this.nock.position.set(0.016, 0.03, pull); const nk = this.charge >= 1 ? 3.6 : 1.2 + this.charge * 1.4; this.nock.material.color.set(this.ab.feu && this.charge >= 1 ? 0xffa040 : 0x8fe6ff).multiplyScalar(nk); if (this.drawing) { this.rh.position.set(0.01, 0.0, pull + 0.03); this.rh.rotation.set(0.35, -0.35, 0.9); } }
    else { // interpolation entre la pose de repos, l'armé et la fin du coup
      const I = IDLE[W], T = this.tp ??= pose(0, 0, 0, 0, 0, 0); T.p.copy(I.p); T.q.copy(I.q); let kk = 16; this.gk = lerp(this.gk || 0, this.guard ? 1 : 0, 1 - Math.exp(-dt * 22)); if (this.gk > 0.01) { T.p.lerp(GUARD.p, this.gk); T.q.slerp(GUARD.q, this.gk); T.p.z += this.guardK * 0.09; }
      if (this.sprint && !this.sw) { T.p.y -= 0.05; T.q.multiply(this.sq ??= new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.35, 0, -0.3))); }
      if (this.sw) { const { S, t } = this.sw, a = S.h - 0.1, e = S.h + 0.08; if (t < a) { T.p.copy(S.a.p); T.q.copy(S.a.q); kk = 7 / a; } else { const u = ease(clamp((t - a) / (e - a), 0, 1)); T.p.lerpVectors(S.a.p, S.b.p, u); T.p.z -= Math.sin(u * Math.PI) * 0.16; T.q.slerpQuaternions(S.a.q, S.b.q, u); kk = 60; if (t > e + 0.08) { const r = ease(clamp((t - e - 0.08) / (S.T - e - 0.08), 0, 1)); T.p.lerp(I.p, r); T.q.slerp(I.q, r); kk = 20; } } }
      const cur = this.cur ??= pose(0, 0, 0, 0, 0, 0); if (this.cw !== W) { cur.p.copy(I.p); cur.q.copy(I.q); this.cw = W; } const k = 1 - Math.exp(-dt * kk); cur.p.lerp(T.p, k); cur.q.slerp(T.q, k); g.position.copy(cur.p); g.position.x += ox; g.position.y += oy; g.quaternion.copy(cur.q);
      if (W === 4) { const q = this.sw, S = q?.S, t = q ? clamp(q.t / S.T, 0, 1) : 0, u = q ? Math.sin(Math.min(1, t * 1.5) * Math.PI) : 0; this.crocs.forEach((c, i) => { const s = i ? -1 : 1, on = q && (q.n === 'd9' || q.n === 'd' + i) ? u : 0, r = this.sprint && !q ? 0.35 : 0; c.position.set(s * (0.31 - on * 0.2), on * 0.12 - r * 0.2, -on * 0.42); c.rotation.set(-0.55 - on * 0.85 - r, 0, s * (0.22 + on * 0.5)); c.children[1].rotation.x = on * 0.95 + r; }); }
      if (W === 5) g.children[0].visible = !(this.sw?.n === 'l1' && this.sw.t > this.sw.S.h && this.sw.t < this.sw.S.T - 0.12); }
    { const q = this.sw, t = q && (q.n[0] === 's' || q.n[0] === 'm') ? (q.t - q.S.h + 0.08) / 0.24 : -1; this.trail.visible = t > 0 && t < 1; if (this.trail.visible) { this.trail.material.uniforms.t.value = t; this.trail.material.uniforms.col.value.set(WEAPONS[W].color).multiplyScalar(0.7 + this.gear.lv[W] * 0.18); } }
    { const t = this.drink; this.flask.visible = t > 0; if (t > 0) { const u = ease(clamp(t / 0.35, 0, 1)) * (1 - ease(clamp((t - 0.85) / 0.3, 0, 1))); this.flask.position.set(lerp(-0.4, -0.1, u), lerp(-0.7, -0.2, u), -0.44); this.flask.rotation.set(lerp(0, 0.95, u), 0.2, lerp(0.3, -0.35, u)); } }
    { const m = this.mel, on = !!m; this.poing.visible = on; if (on) { const t = m.t, a = ease(clamp(t / (MELEE.h - 0.02), 0, 1)), r = ease(clamp((t - MELEE.h - 0.07) / (MELEE.T - MELEE.h - 0.07), 0, 1)), u = a * (1 - r); this.poing.position.set(lerp(-0.42, -0.06, u), lerp(-0.62, -0.15, u), lerp(-0.2, -0.72, u)); this.poing.rotation.set(lerp(0.5, 1.45, u), lerp(0.4, 1.35, u), lerp(-0.6, -0.1, u)); } // la main gauche quitte l'arme le temps du coup
      this.arms[2].children[2].visible = this.arms[5].children[2].visible = !on; this.crocs[1].visible = !on; if (on) this.rh.visible = false; }
    this.wingT = lerp(this.wingT, this.glide ? 1 : 0, 1 - Math.exp(-dt * 9)); this.wing.visible = this.wingT > 0.03; this.wing.position.set(0, 0.66 + (1 - this.wingT) * 0.8, -1.0); this.wing.scale.set(this.wingT, 1, 1); this.wing.rotation.set(0.12 - this.pitch * 0.55, 0, Math.sin(performance.now() * 0.003) * 0.02);
  }
}
