// Combat : projectiles, ondes, butin, coups du joueur.
import * as THREE from 'three';
import { height, clamp } from './world.js';
import { solidsNear, insideSolid } from './places.js';
import { Foe, Guardian, force, V } from './foes.js';
import { Particles, Bolts, waveMesh, markMesh, glowBall, rnd } from './vfx.js';
import { fx as lit } from './gfx.js';
import { sfx } from './audio.js';
export { Particles };
const DROP = { ess: 0xb48aff, vie: 0x7dffa0, fer: 0x8fc4ff, gem: 0xff6ad0 }, arrowG = new THREE.CylinderGeometry(0.012, 0.012, 0.9, 6).rotateX(Math.PI / 2);

export class Combat {
  constructor(scene, camera, player, flora, places) {
    Object.assign(this, { scene, camera, player, flora, places }); this.fx = new Particles(scene); this.bolts = new Bolts(scene); for (const k of ['enemies', 'corpses', 'arrows', 'orbs', 'waves', 'marks', 'drops']) this[k] = []; this.onKill = this.onBossDead = this.onLoot = () => { }; this.level = () => 0; this.shakeAmt = 0; this.stop = 0; this.slow = 0;
    const am = c => lit(new THREE.MeshStandardMaterial({ color: 0x9a7a50, emissive: c, emissiveIntensity: 1.6, roughness: 0.6 }), 'fleche'); this.arrowM = am(0x4fc8ff); this.fireM = am(0xff8020);
    this.light = new THREE.PointLight(0xffffff, 0, 26, 1.7); scene.add(this.light); // éclat bref des explosions et de la foudre
  }
  shake(a) { this.shakeAmt = Math.max(this.shakeAmt, a); }
  flash(p, c, i = 60) { this.light.position.copy(p); this.light.position.y += 1; this.light.color.set(c); this.light.intensity = i; }
  // En coopération, « net » (coop.js) relaie naissances, coups et effets ; seul l'hôte fait naître des ennemis
  add(kind, x, z, src, o) { const e = new Foe(this, x, z, kind, src, o); this.inscrire(e, o); return e; }
  inscrire(e, o) { e.id = this.net?.on ? this.net.numero() : 0; this.enemies.push(e); if (this.net?.on) { e.nj = Math.max(1, this.net.pres(e.pos, 130)); const q = force(e.nj, e); e.max *= q; e.hp *= q; if (e.lag) e.lag *= q; this.net.naissance(e, o); } }
  pack(kinds, c, R, src, o) { const n = this.net?.on ? Math.max(1, this.net.pres(c, 250)) : 1; if (n > 1) kinds = [...kinds, ...Array.from({ length: Math.ceil(kinds.length * 0.35 * (n - 1)) }, (_, i) => ['rodeur', 'loup', 'sorcier', 'rodeur'][i % 4])]; return kinds.map((k, i) => { const a = i / kinds.length * 6.283 + Math.random() * 0.8, r = R * rnd(0.8, 1.15); return this.add(k, c.x + Math.cos(a) * r, c.z + Math.sin(a) * r, src, o); }); }
  spawn(n, c, R, src, ranged = 0) { return this.pack(Array.from({ length: n }, (_, i) => i < ranged ? 'sorcier' : i % 3 === 2 ? 'loup' : 'rodeur'), c, R, src); }
  boss() { const b = new Guardian(this); this.inscrire(b); this.onBoss?.(b); return b; }
  clear(src) { const l = this.enemies.filter(e => !src || e.src === src); this.net?.oubli(l); for (const e of l) e.remove(); this.enemies = this.enemies.filter(e => !e.dead); if (!src) { for (const l of ['orbs', 'waves', 'marks', 'drops', 'arrows']) { for (const o of this[l]) this.kill(o); this[l] = []; } } }
  kill(o) { this.scene.remove(o.m); if (o.own !== false) o.m.material.dispose?.(); }
  lootFrom(e) { if (this.net?.on && e.pos.distanceTo(this.player.pos) > 90) return; /* butin propre à chaque joueur présent */ const p = e.hd.clone(), n = Math.round(e.K.ess * (e.cap ? 3 : 1)); for (let i = 0; i < Math.min(n, 9); i++) this.drop(p, 'ess', Math.ceil((n - i) / Math.min(n, 9))); if (e.K.iron) for (let i = 0; i < e.K.iron; i++) this.drop(p, 'fer', 1); else if (Math.random() < 0.12) this.drop(p, 'fer', 1); if (e.cap) for (let i = 0; i < 3; i++) this.drop(p, 'gem', 1); if (Math.random() < (this.player.hp < this.player.maxHp * 0.5 ? 0.6 : 0.25)) this.drop(p, 'vie', 18); }
  drop(p, k, n = 1) { const m = glowBall(DROP[k], k === 'gem' ? 0.3 : 0.21); m.position.copy(p); this.scene.add(m); this.drops.push({ m, k, n, t: 0, v: V(rnd(-2.5, 2.5), rnd(2.5, 5), rnd(-2.5, 2.5)) }); }
  shoot(from, dir, pow, dmg, fire, o = {}) { if (!o.vu) this.net?.effet('fl', from, dir, pow, fire); const m = new THREE.Mesh(arrowG, fire ? this.fireM : this.arrowM); m.position.copy(from); this.scene.add(m); this.arrows.push({ m, own: false, v: dir.clone().multiplyScalar(38 + pow * 52), dmg, fire, life: 4, t: 0, pierce: o.pierce || 0, seen: new Set(), vu: o.vu }); }
  orb(from, to, sp, dmg) { const m = glowBall(0xff6a20, 0.46); m.position.copy(from); this.scene.add(m); this.orbs.push({ m, v: to.sub(from).normalize().multiplyScalar(sp), dmg, life: 5 }); sfx('orb', clamp(1 - from.distanceTo(this.player.pos) / 50, 0.1, 1)); }
  wave(p, R = 34, dmg = 24, c = 0xff5a4a, mine = false) { if (mine && dmg) this.net?.effet('on', p, null, R, c); const m = waveMesh(c); m.position.set(p.x, p.y - 0.1, p.z); this.scene.add(m); this.waves.push({ m, r: 0.6, R, dmg, mine, hit: new Set() }); sfx('boom', clamp(1.1 - p.distanceTo(this.player.pos) / 60, 0.1, 1)); this.shake(clamp(0.8 - p.distanceTo(this.player.pos) / 40, 0, 0.7)); this.fx.emit(p.x, p.y + 0.4, p.z, { n: 50, color: c, speed: 9, size: 0.34, grav: 6 }); this.fx.emit(p.x, p.y + 0.2, p.z, { n: 26, color: 0x7a6a58, speed: 4, size: 0.9, life: 0.8, up: 1 }); this.flash(p, c, 70); }
  mark(p, R, T, done, c = 0xff4a3a) { const m = markMesh(c); m.position.set(p.x, p.y + 0.25, p.z); m.scale.setScalar(R); this.scene.add(m); this.marks.push({ m, T, t: 0, done }); }
  blast(p, R, dmg, c) { this.fx.emit(p.x, p.y + 0.5, p.z, { n: 70, color: c, speed: 10, size: 0.5, life: 0.8, grav: 5 }); this.fx.emit(p.x, p.y + 0.3, p.z, { n: 20, color: 0xffe0a0, speed: 3, size: 1.1, life: 0.35 }); sfx('boom', clamp(1.1 - p.distanceTo(this.player.pos) / 50, 0.15, 1)); this.shake(clamp(0.8 - p.distanceTo(this.player.pos) / 30, 0, 0.7)); this.flash(p, c, 90); const P = this.player.pos; if (Math.hypot(P.x - p.x, P.z - p.z) < R && Math.abs(P.y - p.y) < 3) this.player.hurt(dmg, p); }
  meteor(p) { this.mark(p, 3, 1.15, () => this.blast(p, 3.1, 20, 0xff6a2a)); const m = glowBall(0xff5a20, 1.1); m.position.set(p.x + 9, p.y + 34, p.z + 4); this.scene.add(m); this.orbs.push({ m, v: V(-9 / 1.15, -34 / 1.15, -4 / 1.15), dmg: 0, life: 1.14, ghost: true }); }
  beam(a, b, c, dt) { this.bolts.add(a, b, c, 0.28, 0.07, 0.003); const P = this.player.center(), ab = b.clone().sub(a), t = clamp(P.clone().sub(a).dot(ab) / ab.lengthSq(), 0, 1), q = a.clone().addScaledVector(ab, t); this.fx.emit(q.x, q.y, q.z, { n: 2, color: c, speed: 3, size: 0.3 }); this.beamT = (this.beamT || 0) - dt; if (q.distanceTo(P) < 0.95 && this.beamT <= 0) { this.beamT = 0.3; this.player.hurt(11, a); } this.shake(0.12); }
  boom(p, dmg = 24, vu = false) { this.fx.emit(p.x, p.y, p.z, { n: 60, color: 0xff9a3a, speed: 9, size: 0.5, life: 0.7 }); this.fx.emit(p.x, p.y, p.z, { n: 20, color: 0xffe0a0, speed: 3, size: 1, life: 0.35 }); this.flash(p, 0xff9a40, 80); const d = p.distanceTo(this.player.pos); sfx('boom', clamp(1 - d / 80, 0.15, 0.8)); this.shake(clamp(0.5 - d / 60, 0, 0.4)); if (vu) return; for (const e of [...this.enemies]) if (!e.dead && e.pos.distanceTo(p) < (e.boss ? 9 : 4.5)) e.hurt(dmg, V().subVectors(e.pos, p).normalize(), { kb: 7 }); }
  // Coup de mêlée : cône devant le joueur
  strike(range, arc, dmg, o = {}) {
    const P = this.player, c = P.center(), f = P.dir(); f.y = 0; f.normalize(); let n = 0;
    for (const e of [...this.enemies]) { if (e.dead) continue; const v = V().subVectors(e.pos, P.pos), dy = v.y; v.y = 0; const d = v.length(); if (d > range + e.r || dy > 3 || dy < -3.2 - (e.boss ? 0 : 0)) continue; v.normalize(); if (d > e.r + 0.4 && v.dot(f) < arc) continue; n++; const crit = Math.random() < (o.crit ?? 0.08); e.hurt(dmg * (crit ? 1.7 : 1) * (e.boss ? 0.85 : 1), v, { ...o, crit }); const h = e.boss ? c.clone().addScaledVector(f, 2) : V(e.pos.x - v.x * e.r, e.pos.y + Math.min(1.3, e.K.h * 0.6), e.pos.z - v.z * e.r); this.fx.emit(h.x, h.y, h.z, { n: crit ? 34 : 18, color: o.color ?? 0xffd9a0, speed: 7, size: 0.055, grav: 9, spread: 0.12, life: 0.5 }); this.onHit?.(crit, e); }
    if (n) this.stop = Math.max(this.stop, o.stop ?? 0.055); this.onSwing?.(c, f, range); return n;
  }
  // Foudre : première cible proche de l'axe de visée, puis rebonds
  zap(from, dir, range, dmg, chain, o = {}) {
    let best = null, bs = 0.955; for (const e of this.enemies) { if (e.dead) continue; const v = V().subVectors(e.boss ? e.cp : V(e.pos.x, e.pos.y + e.K.h * 0.55 * e.S, e.pos.z), from), d = v.length(); if (d > range) continue; const s = v.normalize().dot(dir) + (d < 6 ? 0.04 : 0); if (s > bs) { bs = s; best = e; } }
    const mid = e => e.boss ? e.cp.clone() : V(e.pos.x, e.pos.y + e.K.h * 0.55 * e.S, e.pos.z); if (!best) { let q = from.clone(); for (let i = 0; i < range * 2; i++) { q.addScaledVector(dir, 0.5); if (this.solidAt(q)) break; } this.net?.eclair([from, q]); this.bolts.add(from, q, 0x8fa0ff, 0.06); this.fx.emit(q.x, q.y, q.z, { n: 14, color: 0x9fb0ff, speed: 4 }); this.flash(q, 0x9fb0ff, 30); return 0; }
    let a = from, n = 0; const seen = new Set(), pts = [from.clone()]; while (best && n <= chain) { const p = mid(best); this.bolts.add(a, p, 0x8fa0ff, n ? 0.06 : 0.1); this.bolts.add(a, p, 0xb8c4ff, 0.035, 0.16, 0.09); this.fx.emit(p.x, p.y, p.z, { n: 22, color: 0x9fb0ff, speed: 5, size: 0.14 }); this.flash(p, 0x9fb0ff, 55); seen.add(best); this.onHit?.(false, best); best.hurt(dmg * 0.78 ** n, dir, { kb: 2, poise: 0.7 }); a = p; pts.push(p); n++; let q = null, m = 9; for (const e of this.enemies) if (!e.dead && !seen.has(e)) { const d = mid(e).distanceTo(p); if (d < m) { m = d; q = e; } } best = q; } this.net?.eclair(pts); return n;
  }
  // Pouvoirs des autres joueurs : l'image et le son, sans les dégâts
  eclairVu(pts) { for (let i = 1; i < pts.length; i++) { const p = pts[i]; this.bolts.add(pts[i - 1], p, 0x8fa0ff, i > 1 ? 0.06 : 0.1); this.fx.emit(p.x, p.y, p.z, { n: 18, color: 0x9fb0ff, speed: 5, size: 0.14 }); } const p = pts[pts.length - 1]; this.flash(p, 0x9fb0ff, 40); sfx('zap', clamp(1 - p.distanceTo(this.player.pos) / 60, 0, 0.8)); }
  novaVue(p, R) { this.waveFx(p, R, 0x8fd8ff); this.fx.emit(p.x, p.y + 0.8, p.z, { n: 90, color: 0xb8ecff, speed: 11, size: 0.2, life: 0.8, grav: 3 }); sfx('frost', clamp(1 - p.distanceTo(this.player.pos) / 60, 0, 0.8)); }
  nova(p, R, dmg, t) { this.net?.effet('no', p, null, R, 0); this.waveFx(p, R, 0x8fd8ff); this.fx.emit(p.x, p.y + 0.8, p.z, { n: 120, color: 0xb8ecff, speed: 11, size: 0.2, life: 0.8, grav: 3 }); this.flash(p, 0x8fd8ff, 70); for (const e of [...this.enemies]) if (!e.dead && e.pos.distanceTo(p) < R + e.r) { e.freeze(t); e.hurt(dmg, V().subVectors(e.pos, p).setY(0).normalize(), { kb: 5 }); } }
  waveFx(p, R, c) { const m = waveMesh(c); m.position.set(p.x, p.y - 0.1, p.z); this.scene.add(m); this.waves.push({ m, r: 0.6, R, dmg: 0, mine: true, hit: new Set(), v: 24 }); }
  solidAt(p) { if (p.y < Math.max(height(p.x, p.z), -0.3)) return true; for (const o of solidsNear(p.x, p.z)) if (insideSolid(o, p.x, p.y, p.z)) return true; let r = false; this.flora.near4(p.x, p.z, o => { if (!r && insideSolid(o, p.x, p.y, p.z)) r = true; }); return r; }
  update(dt) {
    const fx = this.fx, P = this.player; this.shakeAmt = Math.max(0, this.shakeAmt - dt * 1.6); this.light.intensity *= Math.exp(-dt * 9); for (const e of [...this.enemies]) if (!e.dead) e.update(dt); this.enemies = this.enemies.filter(e => !e.dead); this.corpses = this.corpses.filter(e => e.corpse(dt));
    for (const a of this.arrows) {
      a.life -= dt; a.t += dt; a.v.y -= 9 * dt; const n = Math.ceil(a.v.length() * dt / 0.35), s = dt / n, p = a.m.position;
      for (let i = 0; i < n && a.life > 0; i++) { p.addScaledVector(a.v, s); let hit = false;
        for (const e of this.enemies) { if (e.dead || a.seen.has(e)) continue; const k = e.hitTest(p); if (k && a.vu) { hit = true; if (a.fire) this.boom(p.clone(), 0, true); break; } if (k) { a.seen.add(e); this.onHit?.(k > 1, e); if (a.fire) this.boom(p.clone()); if (!e.dead) e.hurt(a.dmg * k, a.v.clone().normalize(), { crit: k > 1 }); fx.emit(p.x, p.y, p.z, { n: k > 1 ? 26 : 14, color: k > 1 ? 0xffe08a : 0x9fe8ff, speed: 5, size: 0.14 }); if (a.pierce-- <= 0) hit = true; break; } }
        if (!hit && !a.vu && this.onArrow?.(p)) hit = true; if (!hit && this.solidAt(p)) { hit = true; if (a.fire) this.boom(p.clone(), 24, a.vu); else { fx.emit(p.x, p.y, p.z, { n: 9, speed: 2.5, grav: 5 }); sfx('thud', clamp(1 - p.distanceTo(P.pos) / 60, 0, 0.7)); } } if (hit) a.life = 0; }
      a.m.lookAt(p.clone().sub(a.v)); if (a.life > 0 && a.t > 0.04) fx.emit(p.x, p.y, p.z, { n: 2, speed: 0.2, size: a.fire ? 0.24 : 0.09, life: 0.32, color: a.fire ? 0xff9a3a : 0x8fe6ff }); else if (a.life <= 0) this.kill(a);
    } this.arrows = this.arrows.filter(a => a.life > 0);
    const c = P.center();
    for (const o of this.orbs) {
      o.life -= dt; const p = o.m.position.addScaledVector(o.v, dt); fx.emit(p.x, p.y, p.z, { n: o.ghost ? 3 : 1, color: o.mine ? 0x8fe0ff : 0xff7a30, speed: 0.5, size: o.ghost ? 0.8 : 0.3, life: 0.4 });
      if (!o.ghost) { if (o.mine) { for (const e of this.enemies) if (!e.dead && (e.hitTest(p) || e.pos.distanceTo(p) < 1.2)) { e.hurt(o.dmg * 3, o.v.clone().normalize(), { kb: 6 }); o.life = 0; break; } } else if (Math.hypot(p.x - c.x, p.z - c.z) < 0.7 && Math.abs(p.y - c.y) < 1.15) { const r = P.hurt(o.dmg, p); if (r === 'parry') { const t = this.enemies.filter(e => !e.dead).sort((a, b) => a.pos.distanceTo(p) - b.pos.distanceTo(p))[0], d = t ? V().subVectors(t.boss ? t.cp : t.hd, p).normalize() : P.dir(); o.v.copy(d.multiplyScalar(34)); o.mine = true; o.life = 3; o.m.material.uniforms.col.value.set(0x5ac8ff); } else if (r !== 'dodge') o.life = 0; } if (o.life > 0 && this.solidAt(p)) o.life = 0; if (o.life > 0 && !o.mine && this.net?.on) for (const h of this.net.pals) if (!h.dead && Math.hypot(p.x - h.pos.x, p.z - h.pos.z) < 0.6 && Math.abs(p.y - h.pos.y - 1.05) < 1.1) { o.life = 0; h.u.uHit.value = 1; } }
      if (o.life <= 0) { this.kill(o); if (!o.ghost) { fx.emit(p.x, p.y, p.z, { n: 18, color: o.mine ? 0x8fe0ff : 0xff7a30, speed: 4 }); this.flash(p, 0xff7a30, 20); } }
    } this.orbs = this.orbs.filter(o => o.life > 0);
    for (const w of this.waves) {
      w.r += dt * (w.v ?? 15); const f = 1 - w.r / w.R; w.m.scale.set(w.r, 1.5 * f + 0.4, w.r); w.m.material.uniforms.a.value = Math.min(1, f * 1.6);
      if (w.dmg && !w.mine) { const d = Math.hypot(P.pos.x - w.m.position.x, P.pos.z - w.m.position.z); if (!w.hit.has(P) && Math.abs(d - w.r) < 0.9 && P.pos.y < w.m.position.y + 1.1 && P.pos.y > w.m.position.y - 2.5) { w.hit.add(P); P.hurt(w.dmg, w.m.position); } }
      if (w.dmg && w.mine) for (const e of this.enemies) if (!e.dead && !w.hit.has(e) && Math.abs(e.pos.distanceTo(w.m.position) - w.r) < 1 + e.r) { w.hit.add(e); e.hurt(w.dmg, V().subVectors(e.pos, w.m.position).setY(0).normalize(), { kb: 6 }); }
      if (w.r > w.R) this.kill(w);
    } this.waves = this.waves.filter(w => w.r <= w.R);
    for (const m of this.marks) { m.t += dt; m.m.material.uniforms.f.value = m.t / m.T; m.m.material.uniforms.a.value = 0.6 + 0.4 * Math.sin(m.t * 20); if (m.t >= m.T) { this.kill(m); m.done(); } } this.marks = this.marks.filter(m => m.t < m.T);
    for (const o of this.drops) { o.t += dt; const p = o.m.position, d = c.distanceTo(p); if (o.t < 0.7) { o.v.y -= 9 * dt; p.addScaledVector(o.v, dt); const h = height(p.x, p.z) + 0.3; if (p.y < h) { p.y = h; o.v.y = Math.abs(o.v.y) * 0.4; } } else p.addScaledVector(V().subVectors(c, p).normalize(), Math.min(d, dt * (5 + (o.t - 0.7) * 22))); if ((o.t > 0.7 && d < 0.7) || o.t > 9) { this.kill(o); o.t = 99; if (o.k === 'vie') P.heal(o.n); this.onLoot(o.k, o.n); } } this.drops = this.drops.filter(o => o.t < 99);
    fx.update(dt); this.bolts.update(dt, this.camera);
  }
}
