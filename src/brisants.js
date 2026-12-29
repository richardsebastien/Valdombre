// Les Brisants : une épave retournée sur un récif, au large de Nocterive, d'où l'on affronte Morgane. Trois harpons, quatre abris.
import * as THREE from 'three';
import { BRISANTS as R0 } from './world.js';
import { Builder, solidCyl, solidBox, glowLit } from './places.js';
import { paint, merge, attr } from './geo.js';
import { glowBall } from './vfx.js';
import { sfx } from './audio.js';
const { sin, cos, PI, hypot, abs, min, max } = Math, B1 = 0x3a2e24, B2 = 0x7a6248, P1 = 0x343c44, P2 = 0x6a7884, F1 = 0x34363c, F2 = 0x7c828a, K = (g, k) => attr(g, 'kind', 1, [k]);
export const PONT = 1.15, RECHARGE = 60;
export class Brisants {
  constructor(G) { // G : { scene (groupe de Nocterive), places, combat, ui, player, ev }
    this.G = G; const { x, z } = R0, B = new Builder(x, 0, z), mat = G.places.mat; this.h = [0, 0, 0].map(() => -99); this.t = 0;
    // récif en marches, pont de planches, bordés de coque retournée
    solidCyl(x, z, 17.2, -9, 0.3); B.kind(2).cyl(0, -9, 0, 21, 16.6, 9.3, 48, P1, false, P2).cyl(0, 0.2, 0, 16.4, 15.4, 0.45, 48, P1, true, P2); for (let i = 0; i < 26; i++) { const a = i * 2.4, d = 15.5 + (i * 7 % 5) * 1.1, s = 0.7 + (i % 4) * 0.4; B.geo(paint(new THREE.IcosahedronGeometry(s, 2).scale(1.2, 0.75, 1).rotateY(i), P1, P2, 0.09), 2); B.l.at(-1).translate(cos(a) * d, 0.1, sin(a) * d); }
    B.kind(7).cyl(0, 0.6, 0, 14.2, 14, PONT - 0.6, 48, B1, true, B2); for (let i = -10; i <= 10; i++) { const w = 2 * Math.sqrt(max(0, 13.9 ** 2 - (i * 1.32) ** 2)); if (w > 1) B.kind(7).box(0, PONT - 0.02, i * 1.32, w, 0.05, 1.2, 0, B1, false, B2); }
    // membrures brisées et mât abattu
    for (let k = 0; k < 9; k++) { const a = 0.5 + k * 0.66, H = [6.5, 4, 7.5, 3, 5.6, 8, 3.6, 6.2, 4.6][k]; if (abs(sin(a / 2)) < 0.12) continue; let p = null; for (let j = 0; j <= 7; j++) { const q = j / 7, r = 14.4 - q * q * 3.4, v = new THREE.Vector3(cos(a) * r, 0.4 + q * H, sin(a) * r); if (p) { const d = v.clone().sub(p), g = new THREE.CylinderGeometry(0.27 - j * 0.02, 0.31 - j * 0.02, d.length() * 1.1, 8); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); B.geo(paint(g.translate((p.x + v.x) / 2, (p.y + v.y) / 2, (p.z + v.z) / 2), 0x2a2019, 0x6a5640), 8); } p = v; } solidCyl(x + cos(a) * 14.2, z + sin(a) * 14.2, 0.4, 0, 0.5 + H * 0.6); }
    // abris : rochers dressés et caisses arrimées
    this.abris = [[-5.2, -4.4], [5.6, -3.6], [-4.4, 5.6], [5.2, 5]].map(([a, b], i) => { B.kind(2).cyl(a, PONT - 0.4, b, 1.35, 0.85, 3.2 + (i % 2) * 0.6, 14, P1, true, P2); B.kind(7).box(a + 1.7, PONT, b + 0.5, 0.95, 0.95, 0.95, i, B1, true, 0x9a7a54); return [a, b]; });
    // ponton d'amarrage au nord
    for (let i = 0; i < 7; i++) B.kind(7).box(0, PONT - 0.16, -14.4 - i * 0.98, 2.6, 0.14, 0.9, 0, B1, false, B2); solidBox(x, z - 17.5, 1.3, 3.8, 0, PONT - 0.8, PONT); for (const s of [-1, 1]) for (const d of [-15, -20.4]) { B.kind(8).cyl(s * 1.25, -5, d, 0.15, 0.12, PONT + 5.9, 10, 0x2e241c, true, 0x6a563e); } this.quai = { x, y: PONT, z: z - 19 };
    B.done(G.scene, mat); const lum = (a, y, b, s = 1) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.15 * s, 14, 10).scale(1, 1.3, 1), glowLit(0x40301a, 0xffc060, 2.4)); m.position.set(x + a, y, z + b); G.scene.add(m); const h = glowBall(0xffb050, 0.7 * s); h.position.copy(m.position); G.scene.add(h); return { x: x + a, y, z: z + b, i: 16 }; }; this.lampes = [lum(1.25, PONT + 1.15, -20.4), lum(-1.25, PONT + 1.15, -15), ...this.abris.map(([a, b], i) => lum(a, PONT + 3.2 + (i % 2) * 0.6, b, 1.1))];
    // Harpons : affût, bras d'arc, flèche barbelée
    const C = (r0, r1, l, y, z0) => new THREE.CylinderGeometry(r0, r1, l, 10).rotateX(PI / 2).translate(0, y, z0), tete = merge([K(paint(new THREE.BoxGeometry(0.34, 0.3, 1.7).translate(0, 0, 0.1), B1, B2), 7), K(paint(C(0.07, 0.07, 2.4, 0.24, 0.5), F1, F2), 10), K(paint(new THREE.ConeGeometry(0.17, 0.6, 4).rotateX(PI / 2).translate(0, 0.24, 1.9), F1, 0xb0b8c0), 10), ...[-1, 1].flatMap(s => [K(paint(new THREE.CylinderGeometry(0.045, 0.085, 1.5, 8).rotateZ(PI / 2).rotateY(s * 0.42).translate(s * 0.72, 0.1, 0.55), F1, F2), 10), K(paint(new THREE.ConeGeometry(0.07, 0.34, 4).rotateX(-0.7 * 1).translate(s * 0.13, 0.24, 1.55), F1, 0xb0b8c0), 10)])]), pied = merge([K(paint(new THREE.CylinderGeometry(0.34, 0.5, 0.9, 14).translate(0, 0.45, 0), B1, B2), 8), K(paint(new THREE.CylinderGeometry(0.4, 0.4, 0.12, 16).translate(0, 0.94, 0), F1, F2), 10)]);
    this.harpons = [PI / 2, PI / 2 + 2.094, PI / 2 + 4.189].map((a, i) => { const X = x + cos(a) * 11.2, Z = z + sin(a) * 11.2, p = new THREE.Mesh(pied, mat), m = new THREE.Mesh(tete, mat); p.position.set(X, PONT, Z); m.position.set(X, PONT + 1.16, Z); m.rotation.order = 'YXZ'; m.rotation.y = Math.atan2(cos(a), sin(a)); for (const o of [p, m]) { o.castShadow = o.receiveShadow = true; G.scene.add(o); } solidCyl(X, Z, 0.55, PONT - 1, PONT + 1.4); return { x: X, z: Z, m, i, y0: m.rotation.y }; });
  }
  get bete() { return this.G.combat.enemies.find(e => e.kind === 'morgane' && !e.dead); }
  proche(p) {
    const G = this.G, d = o => hypot(p.x - o.x, p.z - o.z); if (d(R0) > 34) return null; if (G.player.swim || p.y < 0.1 && d(R0) > 16) return d(R0) < 22 ? { t: 'Se hisser sur le récif', f: () => { const k = 12.6 / d(R0); G.player.reset(); p.set(R0.x + (p.x - R0.x) * k, PONT + 0.1, R0.z + (p.z - R0.z) * k); sfx('land'); } } : null; if (d(this.quai) < 3.4 && abs(p.y - PONT) < 2.5) return { t: 'Rentrer à Port-Brume', f: () => G.partir() };
    for (const h of this.harpons) if (d(h) < 2) { const r = RECHARGE - (this.t - this.h[h.i]); if (r > 0) return { t: `Harpon à réarmer (${Math.ceil(r)} s)`, f: () => { } }; return { t: 'Tirer le harpon', f: () => { const b = this.bete; if (!b || !b.dressee) { G.ui.toast(b ? 'Pas encore' : 'Rien à viser', b ? 'Attendez qu’elle se dresse hors de l’eau.' : 'Morgane ne rôde pas autour du récif en ce moment.'); return; } G.ev('harpon', h.i); } }; } return null;
  }
  // Un harpon part : chacun le voit, l'hôte fait tomber la bête
  tirer(i) {
    const h = this.harpons[i], b = this.bete; if (!h || this.t - this.h[i] < RECHARGE - 1) return; this.h[i] = this.t; const G = this.G, o = h.m.position.clone(); o.y += 0.3; const P = G.player.pos, k = P.x > 4000 ? 0 : max(0, min(1, 1.1 - hypot(P.x - h.x, P.z - h.z) / 150)); sfx('arbalete', k, o); sfx('grappin', k, o); if (!b) return; for (const c of [0xd0e0f0, 0xfff0c0]) G.combat.bolts.add(o, b.cp.clone(), c, c > 0xe0ffff ? 0.05 : 0.12, 0.9, 0.002); G.combat.fx.emit(b.cp.x, b.cp.y, b.cp.z, { n: 60, color: 0x9affea, speed: 9, size: 0.4, life: 1, grav: 7 }); G.combat.shake(0.4 * k); if (!b.loin) b.harponner?.();
  }
  tick(dt, T) { this.t += dt; const b = this.bete; for (const h of this.harpons) { const pret = this.t - this.h[h.i] > RECHARGE, vise = b && b.d < 60 ? Math.atan2(b.cp.x - h.x, b.cp.z - h.z) : h.y0, q = Math.atan2(sin(vise - h.m.rotation.y), cos(vise - h.m.rotation.y)); h.m.rotation.y += q * (1 - Math.exp(-dt * 3)); h.m.rotation.x += ((pret ? -0.18 : 0.3) - h.m.rotation.x) * (1 - Math.exp(-dt * 4)); } }
}
