// Port-Brume à rebâtir : phare, atelier, taverne et serre. L'état (un bit par chantier) appartient à la partie, dans acte2.e.po.
import * as THREE from 'three';
import { height, PORT, MER } from './world.js';
import { Builder, glowLit, solidCyl, solidBox, groupe, oter, beamMat } from './places.js';
import { Villages } from './villages.js';
import { glowBall } from './vfx.js';
import { Pnj } from './lieux.js';
import { paint, merge, attr } from './geo.js';
import { soft } from './gfx.js';
import { formes } from './recoltes.js';
const { sin, cos, PI, hypot, abs, min, max } = Math, B1 = 0x4a3a2c, B2 = 0x7a6248, K = (g, k) => attr(g, 'kind', 1, [k]), V0 = Villages.prototype;
export const CHANTIERS2 = [
  { k: 'phare', nom: 'Phare du port', t: 'Il éclaire tout le marais et le dévoile sur la carte. Sous sa protection, les nappes d’ombre n’empêchent plus vos blessures de se refermer.', c: { bois: 14, pierre: 24, fer: 8 } },
  { k: 'atelier', nom: 'Atelier de Sorha', t: 'Une vraie forge, bâtie dans la pierre du volcan. L’essence et le fer des améliorations y coûtent un tiers de moins.', c: { bois: 12, pierre: 18, fer: 14 } },
  { k: 'taverne', nom: 'Taverne du Ponton', t: 'Un lit, une grande cuisine pour les plats rares, et des nouvelles de ce qui rôde.', c: { bois: 22, pierre: 10, ess: 18 } },
  { k: 'serre', nom: 'Serre des lueurs', t: 'Un jardin des trois plantes de Nocterive, à cueillir toutes les huit minutes, et deux fioles d’élixir de plus.', c: { bois: 14, pierre: 12, ess: 24 } },
];
const PLACES = [[9, 31], [23, -20], [-21, -19], [21, 19]], GENS = [
  ['Ronan', 'gardien du phare', 0x90a8c0, ['Quarante ans que je monte cet escalier pour rien. Hier, je l’ai monté pour quelque chose.', 'La Reine était l’une des nôtres, vous savez. Une veilleuse. La meilleure.']], ['Tanguy', 'apprenti fondeur', 0xc89070, ['Sorha dit que je tape trop fort. Le fer, lui, ne se plaint pas.', 'On a refait le foyer avec la pierre du volcan. Il ne s’éteint plus. Au début, ça m’a fait peur.']],
  ['Soizic', 'aubergiste', 0xd8a888, ['Entrez, posez vos bottes. Pas sur la table.', 'Les marins de passage parlent d’un navire sans équipage. Je leur sers à boire quand même.']], ['Nolwenn', 'jardinière', 0x9ac0a0, ['Elles poussent mieux quand on leur chante quelque chose. N’importe quoi. Elles n’ont pas d’oreille.', 'Lilwenn cueille, moi je plante. À nous deux, on finira par avoir un printemps.']]];
export class Port {
  constructor(G) { // G : { scene (groupe de Nocterive), places, flamme }
    this.G = G; this.e = 0; this.m = []; this.gens = []; this.verre = new THREE.MeshStandardMaterial({ color: 0xa8e0e0, transparent: true, opacity: 0.16, roughness: 0.1, metalness: 0.1, emissive: 0x2a7a70, emissiveIntensity: 0.5, side: THREE.DoubleSide, depthWrite: false }); this.vitre = glowLit(0x232c34, 0xffb050, 1.05); this.h = PORT.h; this.pl = PLACES.map(([x, z]) => ({ x: PORT.x + x, z: PORT.z + z, ry: Math.atan2(-x, -z) })); const p = this.reg = { x: PORT.x - 5, z: PORT.z - 5.4, ry: Math.atan2(5, 5.4) };
    const m = new THREE.Mesh(V0.panneau.call(this), G.places.mat); m.position.set(p.x, this.h, p.z); m.rotation.y = p.ry; m.castShadow = m.receiveShadow = true; G.scene.add(m); solidBox(p.x, p.z, 0.9, 0.12, p.ry, this.h - 1, this.h + 2);
  }
  outil(B, p) { return V0.outil.call(this, B, p); } vitres(v, l) { V0.vitres.call(this, v, l); } toit(...a) { V0.toit.apply(this, a); }
  poser(v, m) { this.m.push(m); return m; }
  a(b) { return !!(this.e >> b & 1); } get n() { return [0, 1, 2, 3].filter(b => this.a(b)).length; } peut(b) { return !!CHANTIERS2[b] && !this.a(b); }
  charger(e) { this.raser(); this.e = e & 15; this.batir(); }
  raser() { for (const o of this.m) { this.G.scene.remove(o); if (o.geometry && !o.userData.garde) o.geometry.dispose(); } this.m = []; if (this.sol) oter(this.sol); this.sol = null; for (const g of this.gens) g.retirer(); this.gens = []; const A = this.G.places.anvils, i = A.indexOf(this.enclume); if (i >= 0) A.splice(i, 1); this.enclume = this.feux = null; }
  batir() {
    const sol = groupe(); this.lampes = []; CHANTIERS2.forEach((c, b) => { if (!this.a(b)) return; const p = this.pl[b], B = new Builder(p.x, this.h, p.z); p.fumee = p.porte = p.enclume = null; this[c.k](B, p); if (B.l.length) this.poser(2, B.done(this.G.scene, this.G.places.mat)); if (p.enclume) { p.enclume.rabais = 0.65; this.G.places.anvils.push(this.enclume = p.enclume); }
      const [nom, role, teinte, dit] = GENS[b], q = p.porte || [p.x + sin(p.ry) * 4, p.z + cos(p.ry) * 4], x = q[0] + cos(p.ry) * 1.9, z = q[1] - sin(p.ry) * 1.9, g = new Pnj(this.G.scene, { x: PORT.x, z: PORT.z, pnj: { x, z, y: max(height(x, z), b === 2 ? this.h + 0.24 : 0) } }, nom, teinte, 0xffc870); g.role = role; g.dit = dit; g.lieu = b; this.gens.push(g); }); oter(null); this.sol = sol;
  }
  taverne(B, p) { V0.auberge.call(this, B, p, 0); this.lampes.push({ x: p.porte[0], y: this.h + 2.6, z: p.porte[1], i: 16 }); }
  atelier(B, p) { V0.forge.call(this, B, p, 2); this.lampes.push({ x: p.x, y: this.h + 2, z: p.z, i: 24 }); }
  // Tour de pierre claire, galerie, lanterne vitrée et ses deux faisceaux
  phare(B, p) {
    const O = this.outil(B, p), C = 0x6a7080, C2 = 0xc8ccd0, H = 17; B.kind(6).cyl(0, -4, 0, 3.6, 2.2, H + 4, 30, C, true, C2); for (const y of [4.5, 9.5, 14]) B.cyl(0, y, 0, 3.4 - y * 0.0667, 3.3 - y * 0.0667, 1.6, 30, 0x7a3428, false, 0xb0503c); B.cyl(0, H, 0, 2.3, 3.2, 0.6, 30, C, true, C2); for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283; B.kind(10).cyl(cos(a) * 3, H + 0.6, sin(a) * 3, 0.045, 0.045, 1, 6, 0x2c2c32, false, 0x5a5c64); } B.geo(paint(new THREE.TorusGeometry(3, 0.05, 6, 40).rotateX(PI / 2).translate(0, H + 1.6, 0), 0x2c2c32, 0x5a5c64), 10); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; B.cyl(cos(a) * 1.45, H + 0.6, sin(a) * 1.45, 0.07, 0.07, 2.7, 6, 0x2c2c32, false, 0x5a5c64); } B.cyl(0, H + 3.3, 0, 2, 0.15, 1.7, 30, 0x7a3428, false, 0xb0503c); B.geo(paint(new THREE.SphereGeometry(0.2, 12, 8).translate(0, H + 5.1, 0), 0xd8a040, 0xf0c870), 10); O.box(0, 0, 3.2, 1.3, 2.3, 0.5, 7, 0x5a3a22, 0x8a5c36); O.box(0, 2.3, 3.4, 1.9, 0.2, 0.9, 6, C, C2);
    const l = this.lentille = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 1), glowLit(0x40381c, 0xffe0a0, 3)); l.position.set(p.x, this.h + H + 1.95, p.z); this.G.scene.add(l); this.poser(0, l); const h = glowBall(0xffc870, 2.6); h.position.copy(l.position); this.G.scene.add(h); this.poser(0, h);
    const f = this.feux = new THREE.Mesh(merge([0, 1].map(k => new THREE.CylinderGeometry(5.5, 0.5, 90, 18, 1, true).translate(0, 45, 0).rotateX(PI / 2 - 0.05).rotateY(k * PI))), beamMat(0xffd890, 0.55)); f.position.copy(l.position); f.frustumCulled = false; soft(f, 6); this.G.scene.add(f); this.poser(0, f); p.porte = O.monde(0, 4.4); this.lampes.push({ x: p.porte[0], y: this.h + 3, z: p.porte[1], i: 18 });
  }
  // Charpente de bois et verre, plates-bandes lumineuses
  serre(B, p) {
    const O = this.outil(B, p), W = 8, D = 5.6, F = formes(), v = []; O.box(0, -2.4, 0, W + 0.3, 2.75, D + 0.3, 6, 0x5a6068, 0x8a9098, true); const px = [-W / 2, -W / 6, W / 6, W / 2]; for (const s of [-1, 1]) for (const x of px) O.box(x, 0.35, s * D / 2, 0.14, 2.2, 0.14, 7, B1, B2); for (const s of [-1, 1]) O.box(0, 2.5, s * D / 2, W + 0.2, 0.14, 0.16, 7, B1, B2); O.box(0, 4.35, 0, W + 0.3, 0.16, 0.16, 7, B1, B2); const pen = Math.atan2(1.85, D / 2), L = hypot(1.85, D / 2); for (const s of [-1, 1]) for (const x of px) O.geo(paint(new THREE.BoxGeometry(0.1, 0.1, L).rotateX(s * pen).translate(x, 3.43, s * D / 4), B1, B2), 7);
    const G = (w, h, x, y, z, rx, ry) => v.push(new THREE.PlaneGeometry(w, h).rotateX(rx).rotateY(ry).translate(x, y, z)); for (const s of [-1, 1]) { G(W, 2.15, 0, 1.45, s * D / 2, 0, 0); G(W, L, 0, 3.45, s * D / 4, -PI / 2 + s * pen, 0); if (s < 0) G(D, 2.15, s * W / 2, 1.45, 0, 0, PI / 2); else for (const z of [-1, 1]) G(D / 2 - 0.75, 2.15, s * W / 2, 1.45, z * (D / 4 + 0.375), 0, PI / 2); }
    const verre = new THREE.Mesh(merge(v), this.verre); verre.position.set(p.x, this.h, p.z); verre.rotation.y = p.ry; verre.renderOrder = 3; this.G.scene.add(verre); this.poser(3, verre); for (const s of [-1, 1]) O.mur(0, s * D / 2, W, 0.2, 3); O.mur(-W / 2, 0, 0.2, D, 3);
    for (const [z, k] of [[-1.7, 'jonc'], [1.7, 'scorie']]) { O.box(-0.4, 0.35, z, W - 1.6, 0.42, 1.2, 7, B1, B2, true); this.plants(p, F[k], k, [-3, -1.6, -0.2, 1.2, 2.4].map(x => [x, 0.72, z, 0.8])); } this.plants(p, F.spore, 'spore', [[-3.2, 0.35, 0, 0.9], [-2.4, 0.35, 0.2, 0.7]]); p.porte = O.monde(W / 2 + 1.4, 0); this.lampes.push({ x: p.x, y: this.h + 2.2, z: p.z, i: 14 });
  }
  plants(p, g, k, l) { const c = cos(p.ry), s = sin(p.ry), m = new THREE.InstancedMesh(g, this.G.mats(k), l.length), o = new THREE.Object3D(); l.forEach(([x, y, z, e], i) => { o.position.set(p.x + x * c + z * s, this.h + y, p.z - x * s + z * c); o.rotation.y = i * 2.1; o.scale.setScalar(e); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = true; m.computeBoundingSphere(); this.G.scene.add(m); this.poser(3, m); }
  // Ce que le joueur a devant lui : -1 le registre, sinon l'habitant ou la porte
  proche(p) { if (hypot(PORT.x - p.x, PORT.z - p.z) > 60) return null; if (hypot(this.reg.x - p.x, this.reg.z - p.z) < 2.4 && abs(p.y - this.h) < 2.5) return { b: -1 }; const g = this.gens.find(q => hypot(q.pos.x - p.x, q.pos.z - p.z) < 2.3 && abs(p.y - q.pos.y) < 2.5); return g ? { b: g.lieu, g } : null; }
  tick(dt, oeil, T, fx) { if (oeil.z > MER) return; for (const g of this.gens) g.update(dt, oeil, T); if (this.feux) { this.feux.rotation.y = T * 0.35; this.lentille.rotation.y = T * 0.35; } if (hypot(PORT.x - oeil.x, PORT.z - oeil.z) < 190) for (const p of this.pl) if (p.fumee && Math.random() < dt * 5) fx.emit(...p.fumee, { n: 1, color: 0x5a5650, speed: 0.4, up: 1.5, size: 1.3, life: 3.2, spread: 0.2 }); }
}
