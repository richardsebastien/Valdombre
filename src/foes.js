// Ennemis : comportements et animations (squelettes pilotés par le code).
import * as THREE from 'three';
import { height, clamp, lerp, SUMMIT, ARENE } from './world.js';
import { solidsNear, insideSolid } from './places.js';
import { spawnModel } from './creatures.js';
import { rnd, barMesh } from './vfx.js';
import { sfx } from './audio.js';
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const { sin, cos, max, min, abs, PI } = Math, ang = a => Math.atan2(sin(a), cos(a));
const R = (b, x, y, z, k) => { const r = b.rotation; r.x += (x - r.x) * k; r.y += (y - r.y) * k; r.z += (z - r.z) * k; };
const KIND = {
  rodeur: { hp: 62, dmg: 14, sp: 5.4, r: 0.42, h: 1.95, head: 0.23, ess: 2, mass: 1 },
  sorcier: { hp: 48, dmg: 12, sp: 4.1, r: 0.4, h: 2.05, head: 0.23, ess: 3, mass: 1 },
  loup: { hp: 40, dmg: 11, sp: 9.2, r: 0.55, h: 1.3, head: 0.27, ess: 1, mass: 0.8 },
  brute: { hp: 270, dmg: 27, sp: 3.7, r: 0.85, h: 2.75, head: 0.34, ess: 7, iron: 3, mass: 5 },
};
// préparation, durée du coup, récupération, portée
const ATK = { griffe: [0.42, 0.14, 0.34, 2.5, 1], double: [0.4, 0.12, 0.2, 2.6, 0.8], bond: [0.45, 0.5, 0.45, 2.2, 1.3], sort: [0.6, 0.1, 0.5, 99, 1], salve: [0.75, 0.45, 0.6, 99, 0.7], morsure: [0.28, 0.12, 0.4, 2.4, 0.8], saut: [0.42, 0.55, 0.45, 2.1, 1.2], fauche: [0.72, 0.2, 0.75, 4.2, 1], masse: [0.95, 0.14, 0.95, 4, 1.15], charge: [0.7, 1.4, 0.8, 2.3, 1.1] };

// Repousse hors d'un mur par la face la plus proche : on glisse le long au lieu de s'arrêter
function slide(o, x, z, pad) { const dx = x - o.x, dz = z - o.z, lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c, px = o.hx + pad - abs(lx), pz = o.hz + pad - abs(lz); let ax = lx, az = lz; if (px < pz) ax = Math.sign(lx || 1) * (o.hx + pad + 0.001); else az = Math.sign(lz || 1) * (o.hz + pad + 0.001); return [o.x + ax * o.c + az * o.s, o.z - ax * o.s + az * o.c]; }
function sight(a, b) { const dx = b.x - a.x, dz = b.z - a.z, dy = b.y - a.y, n = Math.ceil(Math.hypot(dx, dz) / 0.6); for (let i = 1; i < n; i++) { const k = i / n, x = a.x + dx * k, z = a.z + dz * k, y = a.y + dy * k + 1.35; for (const o of solidsNear(x, z)) if (o.box ? insideSolid(o, x, y, z) : y > o.y0 && y < o.y1 && Math.hypot(x - o.x, z - o.z) < o.r) return false; } return true; }
// Force d'un ennemi selon le nombre de joueurs présents autour de lui
const AFFIXE = { vif: { nom: 'véloce', emis: 0x40ffe0, rim: 0x0a5a50, hp: 1.5, sp: 1.35 }, roc: { nom: 'de roc', emis: 0xffc040, rim: 0x5a4210, hp: 2.6, sp: 0.95 }, vivace: { nom: 'vivace', emis: 0x70ff50, rim: 0x1a5a10, hp: 1.7, sp: 1 }, braise: { nom: 'de braise', emis: 0xff4a18, rim: 0x6a1808, hp: 1.5, sp: 1.08 } };
export const affixes = AFFIXE;
export const force = (n, e) => 1 + (e.boss ? 0.75 : e.cap ? 0.6 : 0.38) * (n - 1);
const ACT = ['orbes', 'onde', 'poing', 'meteores', 'rayon'], NATK = Object.keys(ATK), r2 = v => Math.round(v * 100) / 100;
// Choix de la cible : le joueur vivant le plus proche, sans changer d'avis à chaque pas
function cible(e, dt) {
  const w = e.w; if (!w.net?.on) return w.player; if (e.loin) return w.net.heros(e.tid ?? 0) || w.player;
  if ((e.tgtT = (e.tgtT || 0) - dt) < 0 || !e.tgt || e.tgt.dead || e.tgt.parti) { e.tgtT = 0.8; let b = null, m = 1e9; for (const h of w.net.heros()) if (!h.dead) { const q = h.pos.distanceTo(e.pos) - (h === e.tgt ? 4 : 0); if (q < m) { m = q; b = h; } } e.tgt = b || w.player; }
  if ((e.njT = (e.njT || 0) - dt) < 0) { e.njT = 1; const n = Math.max(1, w.net.heros().filter(h => h.pos.distanceTo(e.pos) < 130).length); if (n !== e.nj) { const q = force(n, e) / force(e.nj || 1, e); e.nj = n; e.max *= q; e.hp *= q; if (e.lag) e.lag *= q; } }
  return e.tgt;
}
export class Foe {
  constructor(w, x, z, kind, src, o = {}) {
    const af = AFFIXE[o.af]; if (af) { this.af = o.af; o = { ...o, emis: o.emis ?? af.emis, rim: o.rim ?? af.rim, scale: o.scale ?? 1.14 }; if (!o.loin) o = { ...o, hp: (o.hp ?? 1) * af.hp, sp: (o.sp ?? 1) * af.sp, dmg: (o.dmg ?? 1) * 1.15 }; }
    const K = this.K = KIND[kind], lv = w.level(); Object.assign(this, { w, kind, src, name: o.name, cap: !!o.name, S: o.scale ?? 1 }); this.max = this.hp = this.lag = K.hp * (o.hp ?? 1) * (1 + lv * 0.24); this.dmg = K.dmg * (o.dmg ?? 1) * (1 + lv * 0.14); this.sp = K.sp * (o.sp ?? 1);
    const m = spawnModel(kind, o.emis ? { emis: o.emis, rim: o.rim } : {}); this.m = m.mesh; this.b = m.bones; this.u = m.u; this.g = this.m; this.m.scale.setScalar(this.S); this.u.uDis.value = 1; w.scene.add(this.m); this.bar = barMesh(); this.bar.material.uniforms.w.value = kind === 'brute' ? 1.5 : 0.95; w.scene.add(this.bar);
    this.pos = V(x, max(height(x, z), 0.1), z); this.home = this.pos.clone(); this.vel = V(); this.vy = 0; this.yaw = rnd(0, 6.28); this.t = rnd(0, 9); this.ph = rnd(0, 6); this.cd = rnd(0.5, 1.4); this.a = null; this.stun = 0; this.frost = 0; this.poise = 0; this.rise = 0; this.side = Math.random() < 0.5 ? -1 : 1; this.hd = V(); this.alert = !!o.alert; this.blinkT = 3;
    this.an = 0; if (o.loin) { this.loin = true; this.max = this.hp = this.lag = o.max; this.dmg = o.dm; this.de = this.pos.clone(); this.vers = this.pos.clone(); this.ik = 1; this.ip = 0.06; }
    w.fx.emit(x, this.pos.y + 0.8, z, { n: 26, color: m.u.uEm.value.getHex(), speed: 2, up: 2, size: 0.26, life: 1, spread: 0.4 });
  }
  get type() { return this.kind === 'sorcier' ? 1 : 0; }
  get r() { return this.K.r * this.S; }
  vol() { return clamp(1 - this.pos.distanceTo(this.w.player.pos) / 60, 0.1, 1); }
  say(s, v = 1) { sfx(s, this.vol() * v, this.pos); }
  // Copie locale d'un ennemi tenu par l'hôte : état compact, puis lecture
  etat() { const p = this.pos, a = this.a; return [this.id, r2(p.x), r2(p.y), r2(p.z), r2(ang(this.yaw)), Math.ceil(this.hp), this.an, a ? NATK.indexOf(a.n) : -1, a ? r2(a.t) : 0, (this.alert ? 1 : 0) | (this.stun > 0.05 ? 2 : 0) | (this.stun > 0.5 ? 4 : 0) | (this.frost > 0 ? 8 : 0), this.tgt?.id ?? 0, Math.round(this.max)]; }
  recevoir(s) {
    const t = performance.now(), d = this.recu ? (t - this.recu) / 1000 : 0.05; this.recu = t; this.ip = lerp(this.ip, clamp(d, 0.03, 0.3), 0.2); this.vers.set(s[1], s[2], s[3]);
    if (this.vers.distanceTo(this.pos) > 5) { const E = this.u.uEm.value.getHex(), f = q => this.w.fx.emit(q.x, q.y + 1, q.z, { n: 30, color: E, speed: 3, up: 1.5, size: 0.24, life: 0.9, spread: 0.4 }); f(this.pos); this.pos.copy(this.vers); this.rise = min(this.rise, 0.25); f(this.pos); }
    this.de.copy(this.pos); this.ik = 0; this.yv = s[4]; this.hp = s[5]; this.max = s[11]; this.alert = !!(s[9] & 1); this.stun = s[9] & 4 ? max(this.stun, 0.6) : s[9] & 2 ? max(this.stun, 0.12) : min(this.stun, 0.05); this.frost = s[9] & 8 ? 0.3 : 0; this.tid = s[10];
    if (s[6] !== this.an) { this.an = s[6]; const n = NATK[s[7]]; if (n) { this.begin(n); this.a.t = s[8]; } } else if (s[7] < 0 && this.a && this.a.t > 0.3) this.a = null;
  }
  hurt(d, dir, o = {}) {
    if (this.dead) return; if (!o.par) d *= this.w.player.force(this, o); if (this.loin) { this.w.net.coup(this, d, dir, o); this.u.uHit.value = 1; this.barT = 6; this.w.onDmg?.(this.hd, d * (this.stun > 0.5 ? 1.35 : 1), o.crit || this.stun > 0.5, this); this.say(this.kind === 'brute' ? 'armor' : 'hit'); return; }
    if (this.stun > 0.5) d *= 1.35; this.hp -= d; this.u.uHit.value = 1; this.alert = true; this.barT = 6; if (!o.par) this.w.onDmg?.(this.hd, d, o.crit || this.stun > 0.5, this);
    if (dir) { this.vel.x += dir.x * (o.kb ?? 3.5) / this.K.mass; this.vel.z += dir.z * (o.kb ?? 3.5) / this.K.mass; }
    this.poise += d * (o.poise ?? 1); const lim = (this.kind === 'brute' ? this.max * 0.34 : this.max * 0.22) * (this.af === 'roc' ? 2.5 : 1); if (this.poise > lim) { this.poise = 0; this.stagger(this.kind === 'brute' ? 2 : 0.45); } else if (this.kind !== 'brute' && !this.a) this.stun = max(this.stun, 0.12);
    if (this.hp <= 0) this.die(dir); else this.say(this.kind === 'brute' ? 'armor' : 'hit');
  }
  stagger(t) { if (this.loin) this.w.net.sonne(this, t); this.stun = max(this.stun, t); this.a = null; this.cd = max(this.cd, 0.4); if (t > 1) { this.w.fx.emit(this.hd.x, this.hd.y + 0.3, this.hd.z, { n: 16, color: 0xffe08a, speed: 3 }); } }
  freeze(t) { if (this.loin) this.w.net.gel(this, t); this.frost = max(this.frost, t); }
  die(dir) { this.w.net?.mort(this, dir); this.dead = true; if (this.af === 'braise') { const q = this.pos.clone(); this.w.mark(q, 3.2, 0.95, () => this.w.blast(q, 3.3, min(60, this.dmg * 1.3), 0xff5a20)); } this.dt = 0; this.bar.visible = false; this.m.castShadow = false; this.dir = dir?.clone() || V(); this.w.corpses.push(this); const p = this.pos; this.w.fx.emit(p.x, p.y + this.K.h * 0.5, p.z, { n: 40, color: this.u.uEm.value.getHex(), speed: 4, up: 1.5, size: 0.24, life: 1.1, spread: 0.4 }); this.say('die'); this.w.lootFrom(this); this.w.onKill(this); }
  remove() { this.dead = true; this.w.scene.remove(this.m, this.bar); this.m.material.dispose(); this.m.skeleton.dispose(); this.bar.material.dispose(); }
  corpse(dt) { this.dt += dt; const t = this.dt; this.u.uDis.value = clamp((t - 0.35) / 1.3, 0.001, 1); this.u.uHit.value = max(0, this.u.uHit.value - dt * 4); this.m.rotation.x = -1.3 * min(1, t * 2.6) ** 2; this.m.position.y -= dt * 0.25; const k = 1 - Math.exp(-dt * 8); if (this.b.armL) { R(this.b.armL, -1.2, 0, 1, k); R(this.b.armR, -1.2, 0, -1, k); R(this.b.head, -0.5, 0, 0.3, k); } if (t < 1.5 && Math.random() < dt * 60) this.w.fx.emit(this.pos.x + rnd(-0.6, 0.6), this.pos.y + rnd(0, 1.2), this.pos.z + rnd(-0.6, 0.6), { n: 1, color: this.u.uEm.value.getHex(), speed: 0.4, up: 1.6, size: 0.16, life: 1 }); if (t > 1.75) { this.remove(); return false; } return true; }
  begin(n) { if (!this.loin) this.an++; this.a = { n, t: 0, k: 0, d: ATK[n] }; this.say(this.kind === 'loup' ? 'snarl' : this.kind === 'brute' ? 'roar' : this.type ? 'charge' : 'growl'); }
  // touche le joueur s'il est devant et à portée
  bite(reach, mul, arc = 0.2) { const P = this.w.player, dx = P.pos.x - this.pos.x, dz = P.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 1; if (d > reach * this.S + 0.2 || abs(P.pos.y - this.pos.y) > 2.3 * this.S || (dx * sin(this.yaw) + dz * cos(this.yaw)) / d < arc) return false; const r = P.hurt(this.dmg * mul, this.pos, this); if (r === 'parry') this.stagger(this.kind === 'brute' ? 1.6 : 2); else if (r === true && P.a('epine')) this.hurt(35, V(sin(this.yaw), 0, cos(this.yaw)).negate(), { kb: 2 }); return !!r; }
  choose(d, dy) {
    const q = Math.random(), can = abs(dy) < 2.6; if (this.kind === 'rodeur') { if (d < 2.4 && can) return q < 0.6 ? 'griffe' : 'double'; if (d > 4.5 && d < 7.5 && can && q < 0.35) return 'bond'; }
    if (this.kind === 'loup') { if (d < 2 && can) return 'morsure'; if (d > 3.5 && d < 8 && can) return 'saut'; } if (this.kind === 'sorcier' && d < 34) return q < 0.62 ? 'sort' : 'salve';
    if (this.kind === 'brute') { if (d < 4 * this.S && can) return q < 0.55 ? 'fauche' : 'masse'; if (d < 6.5 && can && q < 0.4) return 'masse'; if (d > 9 && d < 24 && can && q < 0.6) return 'charge'; } return null;
  }
  update(dt0) {
    const w = this.w, P = cible(this, dt0), M = w.player, loin = this.loin, fr = this.frost > 0; this.frost -= dt0; const dt = fr ? dt0 * 0.35 : dt0, dx = P.pos.x - this.pos.x, dz = P.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 1, nx = dx / d, nz = dz / d, dy = P.pos.y - this.pos.y, dl = P === M ? d : Math.hypot(M.pos.x - this.pos.x, M.pos.z - this.pos.z); this.d = dl; // d : vers la cible ; dl : vers le joueur de ce PC
    this.t += dt; this.rise = min(1, this.rise + dt * 1.3); this.stun -= dt; this.cd -= dt; this.blinkT -= dt; this.poise = max(0, this.poise - dt * this.max * 0.03); if (this.af === 'vivace' && !loin && this.hp < this.max) this.hp = min(this.max, this.hp + this.max * 0.022 * dt); this.u.uDis.value = this.rise < 1 ? 1 - this.rise : 0;
    const see = this.src?.startsWith?.('bastion') ? 27 : 36; if (!loin && !this.alert && d < see && abs(dy) < 25 && !P.dead) { this.alert = true; this.say(this.kind === 'loup' ? 'snarl' : 'growl'); for (const o of w.enemies) if (o.src === this.src && o.pos.distanceTo(this.pos) < (this.src?.startsWith?.('bastion') ? 70 : 22)) o.alert = true; } if (!loin && d > 80) this.alert = false;
    let sx = 0, sz = 0, sp = this.sp * (this.cap && this.hp < this.max * 0.5 ? 1.25 : 1), turn = 8; const a = this.a;
    if (a) {
      a.t += dt; const [wu, st, re, reach, mul] = a.d, t = a.t; turn = t < wu ? 7 : 0.6;
      if (t > wu && t < wu + st) {
        if (a.n === 'griffe' && !a.k) { a.k = 1; this.say('griffe'); this.bite(reach, mul); } if (a.n === 'double' && !a.k) { a.k = 1; this.say('griffe'); this.bite(reach, mul); } if (a.n === 'morsure' && !a.k) { a.k = 1; this.say('griffe'); this.bite(reach, mul, 0); }
        if (a.n === 'fauche' && !a.k) { a.k = 1; this.say('heavy'); this.bite(reach, mul, 0); } if (a.n === 'masse' && !a.k) { a.k = 1; const p = this.fwd(2.1 * this.S); w.wave(p, this.cap ? 14 : 9, this.dmg * mul, 0xff7a3a); }
        if ((a.n === 'bond' || a.n === 'saut')) { if (!a.k) { a.k = 1; const s = clamp(d / 0.5, 6, 15); this.vel.x = nx * s; this.vel.z = nz * s; this.vy = 4.6; this.say('griffe'); } sx = this.vel.x / sp; sz = this.vel.z / sp; if (a.k === 1 && dl < reach) { a.k = 2; this.bite(reach + 0.4, mul, -0.5); } }
        if (a.n === 'charge') { sx = sin(this.yaw); sz = cos(this.yaw); sp = 11.5; turn = 1.1; if (Math.random() < dt * 40) w.fx.emit(this.pos.x, this.pos.y + 0.2, this.pos.z, { n: 2, color: 0x8a7a66, speed: 2, size: 0.5, life: 0.5 }); if (!a.k && min(d, dl) < reach * this.S) { a.k = 1; if (this.bite(reach + 0.5, mul, -0.2)) { w.shake(0.6); } if (!loin) a.t = wu + st; } }
        if (a.n === 'sort' && !a.k) { a.k = 1; w.orb(this.tip(), P.center(), 17, this.dmg); } if (a.n === 'salve') { const n = Math.floor((t - wu) / 0.14); while (a.k <= n && a.k < 3) { const c = P.center(); c.x += -nz * (a.k - 1) * 2.4; c.z += nx * (a.k - 1) * 2.4; w.orb(this.tip(), c, 14, this.dmg * mul); a.k++; } }
      }
      if (a.n === 'double' && a.k === 1 && t > wu + st + 0.24) { a.k = 2; this.side2 = 1; this.say('griffe'); this.bite(reach + 0.3, mul); }
      if (t > wu + st + re) { this.a = null; this.cd = this.af === 'vif' ? rnd(0.3, 0.9) : this.kind === 'loup' ? rnd(0.7, 1.7) : this.kind === 'brute' ? rnd(0.6, 1.3) : this.type ? rnd(1.3, 2.4) : rnd(0.5, 1.4); this.side *= -1; }
    } else if (loin) { } else if (this.stun <= 0 && this.alert && !P.dead) {
      const busy = w.enemies.reduce((n, o) => n + (o.a && !o.type && o.tgt === this.tgt ? 1 : 0), 0), go = this.type || this.cap || busy < 2 + (w.level() > 2 ? 1 : 0);
      if (this.type) { const f = d > 19 || this.lost > 0.6 ? 1 : d < 10 ? -1 : 0; sx = nx * f - nz * this.side * 0.55; sz = nz * f + nx * this.side * 0.55; if (d < 6.5 && this.blinkT < 0) this.blink(nx, nz); }
      else { const ring = go ? 0 : 5.5, near = d < ring; sx = near ? -nx * 0.5 : nx; sz = near ? -nz * 0.5 : nz; if (d > 5 || !go) { const q = sin(this.t * 1.1) * 0.55 + (go ? 0 : this.side * 1.1); sx -= nz * q; sz += nx * q; } if (d < this.r + 1.15) { sx = -nx * 0.7; sz = -nz * 0.7; } if (this.kind === 'loup' && this.cd > 0.3 && d < 7) { sx = -nz * this.side - nx * 0.25; sz = nx * this.side - nz * 0.25; } }
      if (go && this.cd < 0) { const n = this.choose(d, dy); if (n) this.begin(n); }
    } else if (!this.alert) { const hx = this.home.x - this.pos.x, hz = this.home.z - this.pos.z, hd = Math.hypot(hx, hz), q = sin(this.t * 0.3) * 3; sp *= 0.22; if (sin(this.t * 0.5 + this.ph) > 0.1) { sx = hd > 6 ? hx / hd : sin(q); sz = hd > 6 ? hz / hd : cos(q); } }
    let x, y, z; if (loin) { // position reçue de l'hôte, lissée
      const o = this.pos.clone(); this.ik = min(1, this.ik + dt0 / (this.ip * 1.6)); this.pos.lerpVectors(this.de, this.vers, this.ik); ({ x, y, z } = this.pos); if (dt0 > 0) { const q = 1 - Math.exp(-dt0 * 10); this.vel.x = lerp(this.vel.x, (x - o.x) / dt0, q); this.vel.z = lerp(this.vel.z, (z - o.z) / dt0, q); }
    } else {
    // Mur entre l'ennemi et le joueur : le longer, puis passer par l'ombre si rien n'y fait
    if (this.alert && !P.dead) {
      this.seeT = (this.seeT ?? Math.random() * 0.3) - dt; if (this.seeT < 0) { this.seeT = 0.3; this.clear = d < 60 ? sight(this.pos, P.pos) : true; } this.lost = this.clear === false ? (this.lost || 0) + dt : 0;
      if (!a && (this.lost > 0.4 || this.wallT > 0.4)) { if ((this.detT = (this.detT || 0) - dt) < 0) { this.detT = 1.5; this.det = -(this.det || this.side); } sx = nx * 0.35 - nz * this.det; sz = nz * 0.35 + nx * this.det; }
      if (!a && d < 60 && (this.lost > 4.5 || this.wallT > 4) && this.stun <= 0) { if (this.emerge(P)) { this.lost = this.wallT = 0; } else { this.lost = min(this.lost, 3.5); this.wallT = min(this.wallT || 0, 3); } }
    }
    for (const o of w.enemies) if (o !== this && !o.boss) { const ax = this.pos.x - o.pos.x, az = this.pos.z - o.pos.z, q = Math.hypot(ax, az), m = (this.r + o.r) * 1.35 + 0.35; if (q < m && q > 0.01) { sx += ax / q * 0.7; sz += az / q * 0.7; } }
    const k = 1 - Math.exp(-dt * (a && a.n !== 'charge' ? 3 : 5.5)); if (!(a && (a.n === 'bond' || a.n === 'saut') && a.t > a.d[0])) { this.vel.x = lerp(this.vel.x, sx * sp, k); this.vel.z = lerp(this.vel.z, sz * sp, k); }
    x = this.pos.x + this.vel.x * dt; z = this.pos.z + this.vel.z * dt; let hitW = false; const rr = min(0.6, this.r);
    const push = o => { if (o.y1 < this.pos.y + 0.75 || o.y0 > this.pos.y + 1.5) return; if (o.box) { if (insideSolid(o, x, this.pos.y + 0.9, z, rr)) { const q = slide(o, x, z, rr); x = q[0]; z = q[1]; hitW = true; } return; } const ax = x - o.x, az = z - o.z, q = Math.hypot(ax, az), m = o.r + rr; if (q < m && q > 0.001) { x = o.x + ax / q * m; z = o.z + az / q * m; hitW = true; } };
    solidsNear(x, z).forEach(push); w.flora.near4(x, z, push); this.wallT = hitW && this.alert && d > this.r + 2.4 ? (this.wallT || 0) + dt : max(0, (this.wallT || 0) - dt * 2); if (hitW && a?.n === 'charge' && a.t > a.d[0] + 0.15 && a.t < a.d[0] + a.d[1]) { this.stagger(1.8); w.shake(0.4); this.say('boom', 0.6); }
    for (const H of w.net?.on ? w.net.heros() : [P]) { const ax = x - H.pos.x, az = z - H.pos.z, q = Math.hypot(ax, az) || 0.01, m = this.kind === 'loup' ? 1.45 : this.r + 0.95; if (q < m && !H.dead && abs(H.pos.y - this.pos.y) < 2.4) { x = H.pos.x + ax / q * m; z = H.pos.z + az / q * m; } }
    if (this.src === 'arene') { const ax = x - ARENE.x, az = z - ARENE.z, q = Math.hypot(ax, az), m = ARENE.R - 1.2; if (q > m) { x = ARENE.x + ax / q * m; z = ARENE.z + az / q * m; } }
    if (height(x, z) < -0.7 && height(x, z) < height(this.pos.x, this.pos.z)) { x = this.pos.x; z = this.pos.z; } let h = max(height(x, z), -0.6); for (const o of solidsNear(x, z)) if (o.y1 < this.pos.y + 1.1 && o.y1 > h && insideSolid(o, x, o.y1, z)) h = o.y1;
    y = this.pos.y; if (this.vy || y > h + 0.6) { this.vy -= 16 * dt; y += this.vy * dt; if (y <= h) { y = h; this.vy = 0; } } else y = lerp(y, h, 1 - Math.exp(-dt * 14)); this.pos.set(x, y, z);
    }
    const v = Math.hypot(this.vel.x, this.vel.z), want = this.alert && !(a && a.n === 'charge' && a.t > a.d[0]) ? Math.atan2(nx, nz) : v > 0.3 ? Math.atan2(this.vel.x, this.vel.z) : this.yaw; if (loin) this.yaw += ang((this.yv ?? this.yaw) - this.yaw) * min(1, dt0 * 14); else if (this.stun <= 0.1) this.yaw += ang(want - this.yaw) * min(1, dt * turn);
    this.m.position.copy(this.pos); this.m.rotation.set(0, this.yaw, 0); const fwd = (this.vel.x * sin(this.yaw) + this.vel.z * cos(this.yaw)); this.ph += dt * (this.kind === 'loup' ? 3 + v * 1.25 : this.kind === 'brute' ? 1 + v * 1.45 : 1.2 + v * 1.9) * (fwd < -0.3 ? -1 : 1); this[this.kind === 'loup' ? 'beast' : 'human'](dt, v);
    const pr = a ? clamp(a.t / a.d[0], 0, 1) * (a.t < a.d[0] + a.d[1] ? 1 : 0) : 0; this.u.uPulse.value = lerp(this.u.uPulse.value, (1 + pr * 2.6 + (this.cap && this.hp < this.max * 0.5 ? 0.9 + sin(this.t * 9) * 0.4 : 0)) * (fr ? 0.4 : 1), 1 - Math.exp(-dt0 * 12)); this.u.uHit.value = max(fr ? 0.16 : 0, this.u.uHit.value - dt0 * 6);
    const L = this.m.userData.lod, lo = dl > 42 ? 1 : 0; if (this.m.geometry !== L[lo]) this.m.geometry = L[lo]; this.m.castShadow = dl < 70 && this.rise >= 1; this.m.updateMatrixWorld(true); this.hd.setFromMatrixPosition(this.b.head.matrixWorld); this.hd.y += 0.12 * this.S;
    this.barT = (this.barT || 0) - dt0; this.lag = lerp(this.lag, this.hp, 1 - Math.exp(-dt0 * 4)); this.bar.visible = this.barT > 0 && !this.cap && dl < 60; if (this.bar.visible) { this.bar.position.set(x, y + this.K.h * this.S + 0.45, z); this.bar.material.uniforms.f.value = this.hp / this.max; this.bar.material.uniforms.g.value = this.lag / this.max; }
  }
  emerge(P) {
    const f = Math.atan2(-sin(P.yaw), -cos(P.yaw)), g = P.pos.y; for (let i = 0; i < 16; i++) { const A = f + rnd(-1.1, 1.1) * (1 + i * 0.12), r = this.type ? rnd(11, 15) : rnd(5.5, 8), x = P.pos.x + sin(A) * r, z = P.pos.z + cos(A) * r, y = height(x, z); if (y < 0.1 || abs(y - g) > 2.6 || solidsNear(x, z).some(o => o.y1 > y + 0.6 && o.y0 < y + 2 && (o.box ? insideSolid(o, x, y + 0.9, z, 0.7) : Math.hypot(x - o.x, z - o.z) < o.r + 0.7))) continue; const q = V(x, y, z); if (!sight(q, P.pos)) continue;
      const E = this.u.uEm.value.getHex(), puff = () => this.w.fx.emit(this.pos.x, this.pos.y + 1, this.pos.z, { n: 34, color: E, speed: 3, up: 1.5, size: 0.24, life: 0.9, spread: 0.4 }); puff(); this.pos.copy(q); this.vel.set(0, 0, 0); this.vy = 0; this.rise = 0.25; this.cd = max(this.cd, 1); puff(); this.say('dash'); return true; } return false;
  }
  fwd(q) { const x = this.pos.x + sin(this.yaw) * q, z = this.pos.z + cos(this.yaw) * q; return V(x, max(height(x, z), this.pos.y - 0.5), z); }
  tip() { return V(this.pos.x + sin(this.yaw) * 0.75 - cos(this.yaw) * 0.4, this.pos.y + 2.2, this.pos.z + cos(this.yaw) * 0.75 + sin(this.yaw) * 0.4); }
  blink(nx, nz) { this.blinkT = 6; const f = this.pos, a = Math.atan2(-nx, -nz) + rnd(-0.8, 0.8), x = f.x + sin(a) * 11, z = f.z + cos(a) * 11, h = height(x, z); if (h < 0.5 || abs(h - f.y) > 6) return; this.w.fx.emit(f.x, f.y + 1, f.z, { n: 40, color: 0xff7a2a, speed: 3, size: 0.3, spread: 0.5 }); f.set(x, h, z); this.rise = 0.25; this.w.fx.emit(x, h + 1, z, { n: 40, color: 0xff7a2a, speed: 3, size: 0.3, spread: 0.5 }); this.say('orb'); }
  human(dt, v) {
    const b = this.b, br = this.kind === 'brute', wz = this.kind === 'sorcier', run = clamp(v / (br ? 4 : 5), 0, br ? 1.5 : 1.15), q = this.ph, a = this.a; let k = 1 - Math.exp(-dt * 13); const A = 0.12 + 0.68 * run, s = sin(q), c = cos(q), sway = sin(this.t * 1.7), h = b.hips;
    let hy = -0.03 * run - (br ? 0.05 : 0.045) + abs(c) * 0.05 * run, sX = (br ? 0.12 : wz ? 0.04 : 0.24) + 0.2 * run, sY = s * 0.1 * run, hX = -sX * 0.75 + (this.alert ? 0 : 0.25), aL = [s * 0.6 * run - 0.12, 0, 0.14 + sway * 0.03], aR = [-s * 0.6 * run - 0.12, 0, -0.14 - sway * 0.03], fL = -0.35 - run * 0.5, fR = fL, crouch = 0.08 + run * 0.1;
    if (br) { aL[2] = 0.05; aR = [-0.25 - s * 0.2 * run, 0, -0.06]; fR = -0.55; } if (wz) { aR = [-0.18, 0, -0.05]; fR = -0.1; aL = [-0.35 + sway * 0.12, 0, 0.12]; fL = -0.7; }
    if (this.stun > 0.15) { sX = -0.32; hX = -0.45; aL = [0.3, 0, 0.7]; aR = [0.3, 0, -0.7]; crouch = 0.4; hy -= 0.1; sY = sin(this.t * 9) * 0.1; }
    if (a) {
      const [wu, st] = a.d, t = a.t, W = t < wu, Q = t < wu + st + 0.12; k = 1 - Math.exp(-dt * (W ? 9 : Q ? 34 : 7)); let g = this.side; if (a.n === 'double' && t > wu + st + 0.1) { g = -g; k = 1 - Math.exp(-dt * 26); }
      if (a.n === 'griffe' || a.n === 'double') { const X = g > 0 ? aL : aR, on = W || Q || a.n === 'double' && t < wu + st + 0.5; if (W) { X[0] = -2.3; X[2] = g * 1.0; sY = g * -0.6; sX = 0.05; crouch = 0.3; if (g > 0) fL = -0.9; else fR = -0.9; } else if (on) { X[0] = -1.15; X[2] = g * -0.5; sY = g * 0.75; sX = 0.5; if (g > 0) fL = -0.15; else fR = -0.15; crouch = 0.35; } }
      if (a.n === 'bond') { if (W) { crouch = 0.7; hy -= 0.22; sX = 0.6; aL = [0.7, 0, 0.5]; aR = [0.7, 0, -0.5]; } else if (Q) { aL = [-2.6, 0, 0.3]; aR = [-2.6, 0, -0.3]; sX = 0.35; } if (a.k === 2) { aL[0] = aR[0] = -0.7; } }
      if (a.n === 'sort' || a.n === 'salve') { if (W) { aR = [-2.3, 0, -0.25]; aL = [-2.2, 0, 0.5]; fL = -0.3; sX = -0.2; } else if (Q) { aR = [-1.35, 0, 0]; aL = [-1.5, 0, 0]; fL = 0; sX = 0.35; } }
      if (a.n === 'fauche') { if (W) { sY = -0.95; aR = [-1.0, 0, -1.25]; fR = -0.4; sX = 0; } else if (Q) { sY = 1.05; aR = [-1.25, 0, 0.55]; fR = -0.1; sX = 0.42; } }
      if (a.n === 'masse') { if (W) { aR = [-2.95, 0, 0.1]; aL = [-2.75, 0, -0.2]; fR = -0.35; sX = -0.36; crouch = 0.1; } else if (Q) { aR = [-0.75, 0, 0.12]; aL = [-0.8, 0, -0.2]; fR = 0; sX = 0.85; crouch = 0.55; hy -= 0.2; } }
      if (a.n === 'charge') { if (W) { sX = 0.55; crouch = 0.5; aL = [0.6, 0, 0.3]; aR = [0.5, 0, -0.3]; } else { sX = 0.75; aL = [-0.9, 0, -0.4]; fL = -1; aR = [0.5, 0, -0.35]; } }
    }
    R(b.thighL, -s * A - crouch, 0, 0.03, k); R(b.shinL, max(0, c) * A * 1.5 + crouch * 1.8, 0, 0, k); R(b.footL, -crouch * 0.6 + max(0, -c) * 0.2 * run, 0, 0, k); R(b.thighR, s * A - crouch, 0, -0.03, k); R(b.shinR, max(0, -c) * A * 1.5 + crouch * 1.8, 0, 0, k); R(b.footR, -crouch * 0.6 + max(0, c) * 0.2 * run, 0, 0, k);
    h.position.y = lerp(h.position.y, h.userData.rest.y + hy - crouch * 0.12, k); R(h, 0, sY * 0.25, s * 0.03 * run, k); R(b.spine, sX * 0.55, sY * 0.5, 0, k); R(b.chest, sX * 0.45 + sin(this.t * 2.1) * 0.02, sY * 0.5, 0, k); R(b.head, hX, -sY * 0.8 + (this.alert ? 0 : sin(this.t * 0.7) * 0.5), sway * 0.05, k); R(b.armL, ...aL, k); R(b.armR, ...aR, k); R(b.foreL, fL, 0, 0, k); R(b.foreR, fR, 0, 0, k); R(b.handL, -0.2, 0, 0, k); R(b.handR, br || wz ? -(aR[0] + fR) * (wz ? 0.75 : 0.15) : -0.2, 0, 0, k);
  }
  beast(dt, v) {
    const b = this.b, run = clamp(v / 8, 0, 1.15), q = this.ph, gal = v > 4.5, a = this.a; let k = 1 - Math.exp(-dt * 15), A = 0.1 + 0.75 * run, cr = 0.06, nX = 0.1 + run * 0.12, hX = -0.05, jaw = this.alert ? 0.22 + sin(this.t * 11) * 0.05 : 0.04, py = 0, pit = 0; const o = gal ? [0, 0.5, PI, PI + 0.5] : [0, PI, PI, 0];
    const leg = (up, dn, f, i, hind) => { const s = sin(q + o[i]), c = cos(q + o[i]); R(up, -s * A - cr * (hind ? 1.4 : 0.6), 0, 0, k); R(dn, hind ? -max(0, c) * A * 0.9 + cr * 1.8 : max(0, c) * A * 1.5 + cr * 1.2, 0, 0, k); if (f) R(f, max(0, c) * A * 0.9 - cr * 0.9, 0, 0, k); };
    if (gal) { pit = sin(q) * 0.16 * run; py = abs(sin(q * 0.5)) * 0.1; } if (this.stun > 0.15) { cr = 0.5; nX = 0.6; jaw = 0.5; }
    if (a) { const [wu, st] = a.d, t = a.t; if (t < wu) { cr = 0.75; nX = a.n === 'saut' ? 0.35 : -0.35; hX = -0.4; jaw = 0.55; py = -0.16; pit = a.n === 'saut' ? 0.12 : 0; } else if (t < wu + st + 0.1) { k = 1 - Math.exp(-dt * 30); nX = a.n === 'morsure' ? 0.55 : -0.1; hX = 0.1; jaw = t < wu + st * 0.6 ? 0.8 : 0; if (a.n === 'saut') { A = 0; cr = -0.45; pit = -0.22; } } }
    leg(b.armL, b.foreL, null, 0, false); leg(b.armR, b.foreR, null, 1, false); leg(b.thighL, b.shinL, b.footL, 2, true); leg(b.thighR, b.shinR, b.footR, 3, true); b.hips.position.y = lerp(b.hips.position.y, b.hips.userData.rest.y + py - max(0, cr) * 0.22, k); R(b.hips, pit, 0, 0, k); R(b.chest, -pit * 1.4, sin(this.t * 1.2) * 0.05, 0, k); R(b.neck, nX, sin(this.t * 1.6) * 0.1, 0, k); R(b.head, hX, 0, 0, k); R(b.jaw, jaw, 0, 0, k); R(b.tail, 0.2 - run * 0.5, sin(this.t * 5) * 0.35, 0, k);
  }
  hitTest(p) { if (p.distanceToSquared(this.hd) < (this.K.head * this.S) ** 2 * 1.35) return 1.8; const y = p.y - this.pos.y, r = this.r; if (y < -0.1 || y > this.K.h * this.S * 0.95) return 0; const dx = p.x - this.pos.x, dz = p.z - this.pos.z; if (this.kind === 'loup') { const f = dx * sin(this.yaw) + dz * cos(this.yaw), s = dx * cos(this.yaw) - dz * sin(this.yaw); return abs(f) < 0.95 && abs(s) < 0.4 ? 1 : 0; } return dx * dx + dz * dz < r * r * 1.25 ? 1 : 0; }
}

export class Guardian {
  constructor(w, o = {}) {
    this.w = w; this.boss = true; this.ac = 0; if (o.loin) { this.loin = true; this.vx = SUMMIT.x; this.vz = SUMMIT.z - 16; } this.kind = 'gardien'; this.name = 'Le Gardien de Valdombre'; this.src = 'boss'; this.max = this.hp = 6200 * (1 + 0.55 * (w.cycle || 0)); this.pos = V(SUMMIT.x, SUMMIT.h, SUMMIT.z - 16); this.t = 0; this.cd = 3.4; this.phase = 1; this.alert = true; this.r = 2.4; this.yaw = 0; this.stun = 0; this.rise = 0; this.hd = V(); this.cp = V();
    const m = spawnModel('gardien'); this.m = this.g = m.mesh; this.b = m.bones; this.u = m.u; this.m.scale.setScalar(1.22); w.scene.add(this.m); this.core = new THREE.Object3D(); this.core.position.set(0, 0, 1.35); this.b.chest.add(this.core); this.u.uDis.value = 1; sfx('boss'); w.shake(0.8);
  }
  remove() { this.dead = true; this.w.scene.remove(this.m); this.m.material.dispose(); }
  say(n, v = 1) { sfx(n, v * clamp(1.05 - this.pos.distanceTo(this.w.player.pos) / 150, 0, 1), this.pos); }
  freeze() { } stagger() { this.stun = 0.4; }
  etat() { return [this.id, r2(this.pos.x), r2(this.pos.z), r2(ang(this.yaw)), Math.ceil(this.hp), Math.round(this.max), this.ac, this.act ? ACT.indexOf(this.act) : -1, r2(this.at || 0), this.phase, this.tgt?.id ?? 0]; }
  recevoir(s) { this.vx = s[1]; this.vz = s[2]; this.yv = s[3]; this.hp = s[4]; this.max = s[5]; this.tid = s[10]; if (s[9] > this.phase) { this.phase = s[9]; this.howl(); } if (s[6] !== this.ac) { this.ac = s[6]; this.act = ACT[s[7]] || null; this.at = s[8]; this.k = 0; this.k0 = this.tg = undefined; if (this.act) this.say(this.act === 'orbes' ? 'charge' : 'roar'); } }
  mourir() { if (this.dead) return; this.dead = true; this.dt = 0; this.w.corpses.push(this); this.w.onBossDead(); this.say('boom'); this.w.shake(1.4); }
  hurt(d, dir, o = {}) {
    if (this.dead) return; if (!o.par) d *= this.w.player.force(this, o); this.u.uHit.value = 0.5; this.say('armor'); if (!o.par) this.w.onDmg?.(this.cp, d, o.crit, this); if (this.loin) { this.w.net.coup(this, d, dir, o); return; }
    this.hp -= d; if (this.hp <= 0) this.mourir();
  }
  corpse(dt) { this.dt += dt; const t = this.dt, p = this.m.position; this.u.uDis.value = clamp((t - 0.8) / 2.6, 0.001, 1); this.u.uPulse.value = 2 + t * 3; p.y -= dt * 0.6; this.m.rotation.x = min(0.5, t * 0.2); if (Math.random() < dt * 14) { this.w.fx.emit(p.x + rnd(-3, 3), p.y + rnd(2, 11), p.z + rnd(-3, 3), { n: 40, color: Math.random() < 0.5 ? 0xffc070 : 0xff5570, speed: 9, size: 0.6, life: 1.8 }); this.w.shake(0.5); if (Math.random() < 0.5) this.say('boom', 0.6); } if (t > 3.6) { this.remove(); return false; } return true; }
  update(dt) {
    const w = this.w, loin = this.loin, P = cible(this, dt), dx = P.pos.x - this.pos.x, dz = P.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 1; this.d = d; this.t += dt; this.cd -= dt; this.stun -= dt; this.rise = min(1, this.rise + dt * 0.5); this.u.uDis.value = 1 - this.rise; const f = this.hp / this.max;
    if (!loin && this.phase === 1 && f < 0.64) { this.phase = 2; w.pack(['rodeur', 'loup', 'loup'], this.pos, 12, 'boss'); this.howl(); } if (!loin && this.phase === 2 && f < 0.3) { this.phase = 3; w.pack(['rodeur', 'rodeur', 'sorcier'], this.pos, 12, 'boss'); this.howl(); }
    if (loin) { const q = 1 - Math.exp(-dt * 8); this.pos.x += (this.vx - this.pos.x) * q; this.pos.z += (this.vz - this.pos.z) * q; } else { const sp = this.act ? 0 : d > 14 ? 3.8 : d < 8 ? -2.2 : 0; this.pos.x += (dx / d * sp - dz / d * 1.7) * dt; this.pos.z += (dz / d * sp + dx / d * 1.7) * dt; const r = Math.hypot(this.pos.x - SUMMIT.x, this.pos.z - SUMMIT.z); if (r > 24) { this.pos.x = SUMMIT.x + (this.pos.x - SUMMIT.x) * 24 / r; this.pos.z = SUMMIT.z + (this.pos.z - SUMMIT.z) * 24 / r; } }
    this.m.position.set(this.pos.x, this.pos.y - 0.6 + sin(this.t * 1.1) * 0.45, this.pos.z); this.yaw += ang((loin && this.yv !== undefined ? this.yv : Math.atan2(dx, dz)) - this.yaw) * min(1, dt * (loin ? 9 : this.act === 'rayon' ? 0.75 : 2.6)); this.m.rotation.y = this.yaw; this.u.uHit.value = max(0, this.u.uHit.value - dt * 5);
    if (!loin && this.cd < 0 && !this.act && !P.dead && this.rise >= 1) { this.ac++; if (w.net?.on) { const l = w.net.heros().filter(h => !h.dead && h.pos.distanceTo(this.pos) < 60); if (l.length) { this.tgt = l[Math.random() * l.length | 0]; this.tgtT = 5; } } const q = Math.random(); this.act = d < 11 && q < 0.5 ? 'poing' : q < 0.4 ? 'orbes' : q < 0.65 ? 'onde' : this.phase > 1 && q < 0.85 ? 'meteores' : this.phase > 2 ? 'rayon' : 'orbes'; this.at = 0; this.k = 0; this.say(this.act === 'orbes' ? 'charge' : 'roar'); }
    const s = sin(this.t * 1.3); let k = 1 - Math.exp(-dt * 5), aL = [-0.15 + s * 0.08, 0, 0.08], aR = [-0.15 - s * 0.08, 0, -0.08], fL = -0.35, fR = -0.35, sX = 0.05, sY = s * 0.05, pulse = 1 + sin(this.t * 3) * 0.2;
    const end = c => { this.act = null; this.cd = c - this.phase * 0.42; };
    if (this.act) {
      this.at += dt; const t = this.at; pulse = 2.4;
      if (this.act === 'orbes') { const n = 4 + this.phase * 2; aL = [-1.4, 0, 0.7]; aR = [-1.4, 0, -0.7]; sX = -0.15; if (t > 0.7 + this.k * 0.18 && this.k < n) { const to = P.center().add(V(rnd(-1.6, 1.6), rnd(-0.5, 0.5), rnd(-1.6, 1.6))); w.orb(this.cp.clone(), to, 20 + this.phase * 2, 15 * w.rage); this.k++; } if (this.k >= n) end(2.7); }
      if (this.act === 'onde') { if (t < 0.95) { aL = [-2.9, 0, 0.25]; aR = [-2.9, 0, -0.25]; sX = -0.3; } else { k = 1 - Math.exp(-dt * 26); aL = [-0.85, 0, -0.1]; aR = [-0.85, 0, 0.1]; fL = fR = -0.05; sX = 0.6; } if (t > 1.05 && !this.k) { this.k = 1; w.wave(this.pos, 34, 24 * w.rage); } if (this.phase > 2 && t > 1.75 && this.k === 1) { this.k = 2; w.wave(this.pos, 34, 24 * w.rage); } if (t > 2.1) end(2.9); }
      if (this.act === 'poing') { const L = this.k0 ??= Math.random() < 0.5; const X = L ? aL : aR, g = L ? 1 : -1; if (!this.tg && t > 0.25) { this.tg = P.pos.clone(); w.mark(this.tg, 4.4, 0.75, () => { }); } if (t < 1) { X[0] = -2.7; X[2] = g * 0.35; sY = -g * 0.4; } else { k = 1 - Math.exp(-dt * 28); X[0] = -1.0; X[2] = -g * 0.15; if (L) fL = 0; else fR = 0; sX = 0.65; sY = g * 0.35; } if (t > 1.05 && !this.k) { this.k = 1; w.blast(this.tg, 4.6, 26 * w.rage, 0xff6a4a); } if (t > 1.7) { this.k0 = this.tg = undefined; end(2.3); } }
      if (this.act === 'meteores') { aL = [-2.7, 0, 0.8]; aR = [-2.7, 0, -0.8]; sX = -0.35; const n = 6 + this.phase * 2; if (t > 0.5 + this.k * 0.22 && this.k < n) { const a = rnd(0, 6.28), q = this.k % 3 ? rnd(2, 11) : 0, p = V(P.pos.x + cos(a) * q, SUMMIT.h + 0.2, P.pos.z + sin(a) * q); w.meteor(p); this.k++; } if (this.k >= n && t > 3) end(3); }
      if (this.act === 'rayon') { aL = [0.5, 0, 0.9]; aR = [0.5, 0, -0.9]; sX = 0.12; if (t > 1 && t < 3.8) { const a = this.cp, dir = V(sin(this.yaw), (P.pos.y + 0.8 - a.y) / max(6, d), cos(this.yaw)).normalize(), b = a.clone().addScaledVector(dir, 48); w.beam(a, b, 0xff4a5a, dt); if (Math.random() < 0.7) w.bolts.add(a, b, 0xff5a6a, 0.3, 0.1, 0.008); } if (t > 4.2) end(3.2); }
    }
    const b = this.b; R(b.armL, ...aL, k); R(b.armR, ...aR, k); R(b.foreL, fL, 0, 0, k); R(b.foreR, fR, 0, 0, k); R(b.spine, sX * 0.5, sY, 0, k); R(b.chest, sX * 0.5, sY, 0, k); R(b.head, -sX * 0.6 + 0.12, 0, s * 0.05, k); this.u.uPulse.value = lerp(this.u.uPulse.value, pulse, k); this.m.updateMatrixWorld(true); this.cp.setFromMatrixPosition(this.core.matrixWorld); this.hd.setFromMatrixPosition(b.head.matrixWorld);
  }
  howl() { this.say('boss'); this.w.shake(0.7); this.w.onFlash?.(1); this.act = null; this.cd = 1.6; }
  hitTest(p) { if (this.cp.distanceToSquared(p) < 1.5) return 2; if (this.hd.distanceToSquared(p) < 2.4) return 1.2; const c = this.cp; return Math.hypot(p.x - this.pos.x, (p.y - c.y) * 0.62, p.z - this.pos.z) < 2.5 ? 0.6 : 0; }
}
