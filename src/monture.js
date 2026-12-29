// Le cerf de brume : apprivoisement, appel, allure sous le cavalier. Chaque joueur a le sien ; il ne le quitte ni sous terre ni en mer.
import * as THREE from 'three';
import { height, clamp, lerp, MER, normalAt } from './world.js';
import { spawnModel } from './creatures.js';
import { PLANTES, PLANTES2 } from './recoltes.js';
import { QUETES, semer, etape } from './quetes.js';
import { ROBES, mienne } from './apparences.js';
import { sfx } from './audio.js';
const { sin, cos, max, min, abs, PI, hypot, random } = Math, ang = a => Math.atan2(sin(a), cos(a)), N = new THREE.Vector3(), R = (b, x, y, z, k) => { const r = b.rotation; r.x += (x - r.x) * k; r.y += (y - r.y) * k; r.z += (z - r.z) * k; };
export const ECH = 0.82, DOS = 1.02; // taille ; hauteur dont l'œil du cavalier monte
// Allure d'un cerf : trot jusqu'à 6 m/s, galop au-delà. cou : encolure baissée quand on vise
export function allure(b, ph, v, t, dt, cou = 0) {
  const run = clamp(v / 13, 0, 1), gal = v > 6.5, k = 1 - Math.exp(-dt * 14), A = v < 0.3 ? 0 : 0.18 + 0.62 * run, o = gal ? [0, 0.55, PI + 0.2, PI + 0.75] : [0, PI, PI, 0], leg = (up, dn, f, i, h) => { const s = sin(ph + o[i]), c = cos(ph + o[i]); R(up, -s * A, 0, 0, k); R(dn, h ? -max(0, c) * A * 0.9 : max(0, c) * A * 1.6, 0, 0, k); if (f) R(f, max(0, c) * A * 0.9, 0, 0, k); };
  leg(b.armL, b.foreL, null, 0); leg(b.armR, b.foreR, null, 1); leg(b.thighL, b.shinL, b.footL, 2, 1); leg(b.thighR, b.shinR, b.footR, 3, 1); const pit = gal ? sin(ph) * 0.11 * run : 0; b.hips.position.y = lerp(b.hips.position.y, b.hips.userData.rest.y + (gal ? abs(sin(ph * 0.5)) * 0.12 : abs(sin(ph)) * 0.03 * run), k);
  R(b.hips, pit, 0, 0, k); R(b.chest, -pit * 1.3, 0, 0, k); R(b.neck, 0.22 + run * 0.42 + cou * 0.5 + pit * 0.6, sin(t * 0.7) * 0.05 * (1 - run), 0, k); R(b.head, -0.12 - run * 0.3 - cou * 0.3, sin(t * 0.9) * 0.1 * (1 - run), 0, k); R(b.jaw, 0.03, 0, 0, k); R(b.tail, 0.2 - run * 0.7, sin(t * 4) * 0.3, 0, k); return pit;
}
export function habiller(m, i) { const r = ROBES[i] || ROBES[0]; m.u.uTe.value.set(r[1]); m.u.uEm.value.set(r[2]); }
export class Monture {
  constructor(G) { // G : { scene, player, combat, ui, av(), touche, acquise() }
    this.G = G; const m = this.o = spawnModel('brume'); this.m = m.mesh; this.b = m.bones; this.u = m.u; this.m.rotation.order = 'YXZ'; this.m.scale.setScalar(ECH); this.m.visible = false; this.m.castShadow = true; G.scene.add(this.m); this.ph = 0; this.t = 0; this.yaw = 0; this.vu = 0; this.appel = 0; this.mode = ''; this.p = new THREE.Vector3(); this.inc = 0; this.robe = -1;
  }
  // ---- Appeler, descendre
  basculer() {
    const G = this.G, P = G.player; if (P.selle) { this.descendre(); return; } if (!P.gear.cerf) { G.ui.toast('Aucune monture ne répond', 'On parle d’un cerf de brume, dans la Forêt d’Émeraude. Nolwenn, la chasseuse, en sait plus.'); return; }
    if (P.dead || P.fige || this.appel > 0) return; if (P.cave) { G.ui.toast('Le cerf ne descend pas sous terre'); return; } if (P.swim || P.glide || !P.ground && P.airT > 0.5) { sfx('ui'); return; } if (G.interdit?.()) { G.ui.toast('Le cerf n’entre pas ici'); return; }
    this.appel = 0.55; this.souffle(P.pos, 60); sfx('cor', 0.45);
  }
  monter() { const P = this.G.player; if (P.dead || P.cave || P.fige || P.swim) return; P.selle = true; P.sw = null; P.guard = false; P.lacher(); this.mode = 'selle'; this.vu = 0; this.yaw = P.yaw + PI; this.ph = 0; if (P.w !== 0 && !this.dit) { this.dit = true; this.G.ui.toast('À dos de cerf, seul l’arc sert', `${this.G.touche('monture')} ou l’esquive pour descendre. Changez d’arme pour prendre l’arc.`); } sfx('terre', 1.2); }
  descendre() { const P = this.G.player; if (!P.selle) return; P.selle = false; sfx('land', 0.6); }
  souffle(p, n = 40) { this.G.combat.fx.emit(p.x, p.y + 0.9, p.z, { n, color: 0xc8f4e8, speed: 2.6, up: 0.8, size: 0.7, life: 1.1, spread: 0.9 }); }
  // ---- Le cerf sauvage de la quête : quatre clairières, qu'on approche sans courir
  get quete() { return QUETES.findIndex(q => q.e.some(e => e.t === 'cerf')); }
  get lieux() { return this.l ??= (() => { const h = this.G.av().L.halte[3], l = semer(9107, h.x, h.z, 70, 270, 4); return l.sort((a, b) => hypot(a.x - h.x, a.z - h.z) - hypot(b.x - h.x, b.z - h.z)); })(); }
  get etape() { const A = this.G.av(), i = this.quete, s = A.q[i], e = s && etape(i, s); return e?.t === 'cerf' ? { i, s, l: this.lieux[min(s.f, 3)] } : null; }
  proche() { const E = this.etape, p = this.G.player.pos; if (!E || E.s.f < 3 || this.fuite > 0 || hypot(p.x - E.l.x, p.z - E.l.z) > 3.4) return null; return { t: 'Tendre trois plantes au cerf', f: () => { const G = this.G, I = G.player.gear.inv, l = [...PLANTES, ...PLANTES2]; if (l.reduce((a, k) => a + I[k], 0) < 3) { G.ui.toast('Il vous faut trois plantes', 'N’importe lesquelles : cueillez ce qui pousse dans la forêt.'); return; } let n = 3; for (const k of l.sort((a, b) => I[b] - I[a])) { const q = min(n, I[k]); I[k] -= q; n -= q; } G.player.gear.cerf = 1; sfx('heal'); sfx('unlock'); this.souffle(E.l, 90); G.compter('monture', 1, true); G.av().noter('cerf'); this.fuite = 0; this.mode = ''; setTimeout(() => G.ui.toast('Le cerf de brume vous suivra', `${G.touche('monture')} pour l’appeler et le monter.`), 1500); G.player.selle = false; this.basculer(); } }; }
  sauvage(dt) {
    const E = this.etape, G = this.G, P = G.player, p = P.pos; if (!E) { if (this.mode === 'sauvage') { this.mode = ''; this.m.visible = false; } return; } const l = E.l, d = hypot(l.x - p.x, l.z - p.z); this.fuite = (this.fuite || 0) - dt; if (d > 160 || this.fuite > 0) { if (this.mode === 'sauvage' && this.fuite <= 0) { this.mode = ''; this.m.visible = false; } if (this.fuite > 0) this.bond(dt); return; }
    this.m.visible = true; if (this.mode !== 'sauvage') { this.mode = 'sauvage'; this.m.visible = true; this.p.set(l.x, l.y, l.z); this.yaw = random() * 6; this.v = 0; this.u.uDis.value = 0.8; } this.u.uDis.value = max(0, this.u.uDis.value - dt); this.yaw += ang(Math.atan2(p.x - this.p.x, p.z - this.p.z) + (d > 20 ? 0.9 : 0) - this.yaw) * min(1, dt * 1.6); this.poser(this.p, 0, dt); if (random() < dt * 8) this.G.combat.fx.emit(this.p.x, this.p.y + 0.4, this.p.z, { n: 1, color: 0xc8f4e8, speed: 0.4, up: 0.2, size: 0.8, life: 2.2, spread: 1 });
    const bruit = d < 15 && (P.sprint || P.glide || P.dashT > 0 || P.selle) || d < 26 && G.combat.enemies.some(e => e.alert && !e.dead && e.pos.distanceTo(p) < 25);
    if (bruit) { this.partir(null); G.ui.toast('Il s’est enfui', 'Il reviendra au même endroit. Approchez-le sans courir.'); return; } if (E.s.f < 3 && d < 5.2) { const s = this.lieux[E.s.f + 1]; sfx('cueillir'); this.partir(s); G.av().noter('cerf'); }
  }
  partir(but) { this.fuite = but ? 2.6 : 7; this.va = but; sfx('snarl', 0.25); }
  bond(dt) { if (!this.m.visible) return; const b = this.va, a = b ? Math.atan2(b.x - this.p.x, b.z - this.p.z) : this.yaw + PI * 0.02; this.yaw += ang(a - this.yaw) * min(1, dt * 6); this.p.x += sin(this.yaw) * 15 * dt; this.p.z += cos(this.yaw) * 15 * dt; this.p.y = max(height(this.p.x, this.p.z), 0); this.poser(this.p, 15, dt); this.u.uDis.value = min(1, this.u.uDis.value + dt * 0.7); if (random() < dt * 40) this.G.combat.fx.emit(this.p.x, this.p.y + 0.5, this.p.z, { n: 1, color: 0xc8f4e8, speed: 0.5, up: 0.2, size: 0.9, life: 2.6, spread: 0.6 }); if (this.u.uDis.value >= 1) { this.m.visible = false; this.mode = ''; } }
  // ---- À chaque image
  poser(p, v, dt, cou = 0) { this.t += dt; this.u.uPulse.value = 0.35 + 0.9 * (this.G.nuit?.() || 0); this.ph += dt * (v < 0.3 ? 0 : 3.2 + v * 0.62); allure(this.b, this.ph, v, this.t, dt, cou); normalAt(p.x, p.z, N); const f = -(N.x * sin(this.yaw) + N.z * cos(this.yaw)); this.inc = lerp(this.inc, clamp(-f * 0.8, -0.4, 0.4), 1 - Math.exp(-dt * 6)); this.m.position.copy(p); this.m.rotation.set(this.air ? 0 : this.inc, this.yaw, 0); }
  tick(dt) {
    const G = this.G, P = G.player, r = mienne()[2]; if (r !== this.robe) { this.robe = r; habiller(this, r); }
    if (this.appel > 0 && (this.appel -= dt) <= 0) this.monter();
    if (P.selle && G.interdit?.()) this.descendre();
    if (P.selle) {
      this.m.visible = true; this.mode = 'selle'; const v = hypot(P.vel.x, P.vel.z), av = v > 1.4 && -P.vel.x * sin(P.yaw) - P.vel.z * cos(P.yaw) > -0.5 ? Math.atan2(P.vel.x, P.vel.z) : P.yaw + PI; this.yaw += ang(av - this.yaw) * (1 - Math.exp(-dt * (v > 1.4 ? 7 : 3.2))); this.air = !P.ground; const p = this.p.copy(P.pos); p.y = P.eye ?? p.y; this.poser(p, P.ground ? v : min(v, 6), dt, P.drawing || P.zoom > 0.2 ? 1 : 0); this.m.position.x -= sin(this.yaw) * 0.12; this.m.position.z -= cos(this.yaw) * 0.12; this.u.uDis.value = max(0, this.u.uDis.value - dt * 2.4);
      if (P.ground && v > 6 && random() < dt * v * 1.4) G.combat.fx.emit(p.x - sin(this.yaw) * 0.8, p.y + 0.15, p.z - cos(this.yaw) * 0.8, { n: 1, color: 0xb8e8dc, speed: 0.8, up: 0.5, size: 0.55, life: 0.8, spread: 0.4 });
      if (v > 12) for (const e of G.combat.enemies) if (!e.dead && !e.grand && !e.boss && !e.colosse && !e.lourd && (e.pieT ?? -9) < this.t - 1.2 && hypot(e.pos.x - p.x, e.pos.z - p.z) < 1.5 + e.r && abs(e.pos.y - p.y) < 2) { e.pieT = this.t; e.hurt(16 * P.dmg / P.kv, new THREE.Vector3(sin(this.yaw), 0, cos(this.yaw)), { kb: 10, poise: 2, brut: true }); sfx('thud', 1); G.combat.shake(0.2); }
      return;
    }
    if (this.mode === 'selle') { this.mode = 'part'; this.va = null; this.v = 9; sfx('cor', 0); } if (this.mode === 'part') { if (P.cave) { this.m.visible = false; this.mode = ''; this.u.uDis.value = 1; return; } this.p.x += sin(this.yaw) * this.v * dt; this.p.z += cos(this.yaw) * this.v * dt; this.p.y = max(height(this.p.x, this.p.z), 0); this.air = false; this.poser(this.p, this.v, dt); this.u.uDis.value = min(1, this.u.uDis.value + dt * 0.9); if (random() < dt * 40) G.combat.fx.emit(this.p.x, this.p.y + 0.8, this.p.z, { n: 1, color: 0xc8f4e8, speed: 0.6, up: 0.3, size: 0.8, life: 1.4, spread: 0.7 }); if (this.u.uDis.value >= 1) { this.m.visible = false; this.mode = ''; } return; }
    if (!this.mode) this.m.visible = false; if (p0(P)) this.sauvage(dt); else if (this.mode === 'sauvage') { this.mode = ''; this.m.visible = false; }
  }
}
const p0 = P => P.pos.z > MER && P.pos.x < 4000;
