// Ce que l'île donne : plantes, bois et pierre à ramasser, puis plats et élixirs à préparer.
import * as THREE from 'three';
import { height, biomes, nearSite, emprise, sentier, rng, HALF, NOC } from './world.js';
import { paint, merge, attr } from './geo.js';
import { fx as lit } from './gfx.js';
const { sin, cos, PI, hypot, max, min, floor } = Math, K = (g, k) => attr(g, 'kind', 1, [k]);
// [nom, couleur, pluriel]
export const INV = {
  bois: ['Bois', '#c89a64'], pierre: ['Pierre', '#b4b0a8'], solis: ['Fleur de solis', '#ffd24a'], mousse: ['Mousse-lune', '#7fd8c8'], sel: ['Rose de sel', '#ffb0c0'], lichen: ['Lichen de givre', '#b8e4ff'], cepe: ['Cèpe braise', '#ff8a4a'], poi: ['Poisson', '#8fc0d8'], noble: ['Poisson noble', '#e0c0ff'], jonc: ['Jonc-lanterne', '#ffdc7a'], scorie: ['Fleur de scorie', '#ff6a3a'], spore: ['Bulbe de spore', '#e09aff'],
};
export const PLANTES = ['solis', 'mousse', 'sel', 'lichen', 'cepe'], PLANTES2 = ['jonc', 'scorie', 'spore'], INVMAX = 99;
export const inventaire = d => Object.fromEntries(Object.keys(INV).map(k => [k, max(0, min(INVMAX, floor(+d?.[k]) || 0))]));
export const assez = (inv, c) => Object.keys(c).every(k => (inv[k] || 0) >= c[k]);
export const payer = (inv, c) => { for (const k in c) inv[k] -= c[k]; };

// Plats : un seul à la fois, dix minutes. au : il faut la cuisine d'une auberge rebâtie. Les effets s'ajoutent à ceux des armes enchantées
export const DUREE_PLAT = 600, DUREE_ELIXIR = 60;
export const PLATS = [
  { nom: 'Brochette au feu', c: { poi: 1 }, e: { vie: 10 }, h: '#d8a070' }, { nom: 'Soupe de solis', c: { poi: 1, solis: 2 }, e: { vie: 14, end: 14 }, h: '#ffd24a' }, { nom: 'Poêlée de cèpes', c: { cepe: 3 }, e: { dmg: 11 }, h: '#ff8a4a' },
  { nom: 'Poisson en croûte de sel', c: { poi: 2, sel: 2 }, e: { arm: 11 }, h: '#ffb0c0' }, { nom: 'Bouillon de lichen', c: { poi: 1, lichen: 2 }, e: { gel: 14, arm: 5 }, h: '#b8e4ff' }, { nom: 'Tourte des bois', c: { poi: 1, cepe: 2, mousse: 2 }, e: { dmg: 12, vit: 6 }, h: '#c8a060' },
  { nom: 'Grillade de braise', c: { noble: 1, cepe: 2 }, e: { feu: 30, dmg: 10 }, h: '#ff7a3a', au: 1 }, { nom: 'Festin du voyageur', c: { noble: 1, solis: 2, mousse: 2 }, e: { vie: 25, soin: 5, vit: 6 }, h: '#a0e080', au: 1 }, { nom: 'Banquet des cinq vents', c: { noble: 2, solis: 1, mousse: 1, sel: 1, lichen: 1, cepe: 1 }, e: { dmg: 16, vie: 20, arm: 10, vit: 7 }, h: '#e0c0ff', au: 1 },
  { nom: 'Matelote des brumes', c: { poi: 2, jonc: 2 }, e: { vie: 18, soin: 4 }, h: '#ffdc7a' }, { nom: 'Poivrade de scorie', c: { poi: 1, scorie: 2 }, e: { feu: 22, cad: 7 }, h: '#ff6a3a' }, { nom: 'Table des veilleurs', c: { noble: 1, jonc: 2, scorie: 1, spore: 2 }, e: { dmg: 18, crit: 9, soin: 5 }, h: '#e09aff', au: 1 },
];
// Élixirs : une seule sorte emportée, bue avec B, une minute
export const ELIXIRS = [
  { nom: 'Élixir de fureur', c: { cepe: 2, sel: 1 }, e: { dmg: 35, cad: 10 }, h: '#ff6a4a' }, { nom: 'Élixir de roc', c: { lichen: 2, sel: 1 }, e: { arm: 34 }, h: '#c8c4b8' }, { nom: 'Élixir de vent', c: { solis: 2, mousse: 1 }, e: { vit: 22, end: 55 }, h: '#8fe6ff' },
  { nom: 'Élixir de sang', c: { mousse: 2, cepe: 1 }, e: { vol: 10 }, h: '#ff5a7a' }, { nom: 'Élixir du guetteur', c: { solis: 1, lichen: 1, noble: 1 }, e: { crit: 25, critd: 50 }, h: '#ffe06a' }, { nom: 'Baume de lune', c: { mousse: 2, solis: 2 }, e: { soin: 6, vie: 10 }, pv: 0.7, h: '#7dffb0' },
  { nom: 'Élixir de brume', c: { jonc: 2, spore: 1 }, e: { vit: 16, soin: 6 }, h: '#ffe6a0' }, { nom: 'Élixir de fonte', c: { scorie: 2, jonc: 1 }, e: { arm: 24, feu: 45 }, h: '#ff7a3a' }, { nom: 'Élixir de spores', c: { spore: 2, scorie: 1 }, e: { foudre: 45, crit: 16 }, h: '#e09aff' },
];
export const effetsPlat = g => g?.mets?.[1] > 0 && PLATS[g.mets[0]] ? Object.entries(PLATS[g.mets[0]].e) : [];

// ---------------------------------------------------------------- Où cela pousse : toujours aux mêmes endroits
const GENRE = [['solis', 4, 34], ['mousse', 0, 34], ['sel', 1, 30], ['lichen', 2, 30], ['cepe', 3, 30], ['bois', -1, 78], ['pierre', -2, 46]], REPOUSSE = 600;
function semis() {
  const r = rng(28028), l = []; for (const [k, b, n] of GENRE) { let c = 0; for (let g = 0; c < n && g < 30000; g++) { const x = (r() * 2 - 1) * HALF * 0.86, z = (r() * 2 - 1) * HALF * 0.86, h = height(x, z); if (h < 2.6 || h > (b === -2 ? 210 : 130) || nearSite(x, z, 1.25) || emprise(x, z) < 1.4 || sentier(x, z) < 2.6) continue; const B = biomes(x, z); if (b >= 0 ? B[b] < 0.72 : b === -1 ? B[1] > 0.3 : false) continue; if (hypot(height(x + 1.5, z) - h, height(x, z + 1.5) - h) > 0.9 || l.some(o => hypot(o.x - x, o.z - z) < (o.k === k ? 62 : 14))) continue; l.push({ k, x, z, y: h, a: r() * 6.28, s: 0.85 + r() * 0.4 }); c++; } }
  // Nocterive, ajoutée à la suite : les sauvegardes désignent chaque plant par son rang
  const q = rng(30030); for (const [k, b, n] of [['mousse', 7, 16], ['cepe', 6, 12], ['lichen', 6, 8], ['sel', 5, 12], ['solis', 5, 8], ['bois', -1, 26], ['pierre', -2, 18], ['jonc', 5, 16], ['scorie', 6, 16], ['spore', 7, 16]]) { let c = 0; for (let g = 0; c < n && g < 20000; g++) { const x = NOC.x + (q() * 2 - 1) * 1150, z = NOC.z + (q() * 2 - 1) * 1150, h = height(x, z); if (h < 0.7 || h > 140 || nearSite(x, z, 1.25) || emprise(x, z) < 1.4 || sentier(x, z) < 2.6) continue; const B = biomes(x, z); if (b >= 0 && B[b] < 0.7 || hypot(height(x + 1.5, z) - h, height(x, z + 1.5) - h) > 0.9 || l.some(o => hypot(o.x - x, o.z - z) < (o.k === k ? 70 : 14))) continue; l.push({ k, x, z, y: h, a: q() * 6.28, s: 0.9 + q() * 0.5 }); c++; } } return l;
}
const V2 = l => l.map(([x, y]) => new THREE.Vector2(x, y));
export function formes() {
  const T = (a, b, r1, r2, c, c2) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r2, r1, d.length(), 7); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return paint(g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), c, c2); }, feuille = (a, l, w, e, c, c2) => paint(new THREE.SphereGeometry(1, 8, 6).scale(w, 0.012, l / 2).translate(0, 0, l / 2).rotateX(-e).rotateY(a), c, c2), champi = (x, z, h, R, c, c2) => [T([x, 0, z], [x * 1.05, h, z * 1.05], R * 0.36, R * 0.26, 0xd8ccb0, 0xf0e8d4), paint(new THREE.LatheGeometry(V2([[0.02, -R * 0.1], [R, -R * 0.12], [R * 0.95, R * 0.16], [R * 0.6, R * 0.52], [0, R * 0.68]]), 18).toNonIndexed().translate(x * 1.05, h, z * 1.05), c, c2)];
  const solis = merge([0, 1, 2].flatMap(k => { const x = [0, 0.2, -0.17][k], z = [0, 0.1, 0.14][k], h = 0.95 - k * 0.2, X = x * 1.4, Z = z * 1.4; return [T([x, 0, z], [X, h, Z], 0.018, 0.013, 0x3a6a24, 0x6a9a3a), ...[0, 1, 2].map(i => feuille(i * 2.1 + k, 0.26, 0.055, 0.7, 0x3a6a24, 0x6a9a3a).translate(x, 0.12 + i * 0.14, z)), ...Array.from({ length: 12 }, (_, i) => paint(new THREE.SphereGeometry(1, 7, 5).scale(0.034, 0.012, 0.1).translate(0, 0, 0.13).rotateX(-0.25).rotateY(i * PI / 6).rotateX(0.5).translate(X, h, Z), 0xffa818, 0xffe060)), paint(new THREE.SphereGeometry(0.065, 12, 8).scale(1, 0.6, 1).translate(X, h + 0.02, Z), 0x8a4a10, 0xd88a20)]; }));
  const mousse = merge([...Array.from({ length: 9 }, (_, i) => { const a = i * 2.4, d = i ? 0.1 + (i % 4) * 0.09 : 0; return champi(cos(a) * d, sin(a) * d, 0.16 + (i * 5 % 4) * 0.07, 0.075 + (i * 3 % 3) * 0.022, 0x2a9a8a, 0x9affe8); }).flat(), paint(new THREE.SphereGeometry(0.44, 18, 8).scale(1, 0.16, 1), 0x2a5a4a, 0x4a9a80)]);
  const sel = merge(Array.from({ length: 22 }, (_, i) => { const a = i * 2.4, e = 0.25 + (i / 22) * 1.15, l = 0.34 - i * 0.006; return paint(new THREE.BoxGeometry(0.15, 0.022, l).translate(0, 0, l / 2).rotateX(-e).rotateY(a).translate(0, 0.05, 0), 0xe07a94, 0xffe4ea); }));
  const lichen = merge(Array.from({ length: 13 }, (_, i) => { const a = i * 2.4, d = 0.08 + (i % 4) * 0.08, h = 0.28 + (i * 7 % 5) * 0.09, x = cos(a) * d, z = sin(a) * d, u = [x * 1.9, h, z * 1.9]; return [T([x, 0, z], u, 0.028, 0.017, 0x7ab0d0, 0xc8ecff), ...[0, 1, 2].map(k => T(u.map((v, q) => v * (0.62 + k * 0.17)), [u[0] + cos(a + k * 2.1) * 0.12, h * (0.8 + k * 0.16) + 0.08, u[2] + sin(a + k * 2.1) * 0.12], 0.015, 0.006, 0x9ad0ea, 0xf0fbff))]; }).flat());
  const cepe = merge([[0, 0, 0.3, 0.2], [0.24, 0.1, 0.2, 0.14], [-0.2, 0.14, 0.17, 0.12], [0.06, -0.24, 0.23, 0.15], [-0.17, -0.15, 0.12, 0.08]].flatMap(([x, z, h, R]) => champi(x, z, h, R, 0xa83a14, 0xffa050)));
  const bois = merge([[0, 0.13, 0, 0.13, 1.5, 0.1], [0.24, 0.11, 0.1, 0.11, 1.3, 0.25], [0.11, 0.32, 0.03, 0.1, 1.35, 0.16], [-0.26, 0.08, 0.05, 0.075, 1.1, -0.35]].flatMap(([x, y, z, R, l, a]) => [K(paint(new THREE.CylinderGeometry(R, R * 1.08, l, 12).rotateX(PI / 2).rotateY(a).translate(x, y, z), 0x5a4029, 0x86643e), 8), ...[-1, 1].map(s => K(paint(new THREE.CircleGeometry(R * 0.9, 12).rotateY(s > 0 ? 0 : PI).translate(0, 0, s * (l / 2 + 0.004)).rotateY(a).translate(x, y, z), 0xc89a64, 0xd8b080), 7))]));
  const pierre = merge([[0, 0.17, 0, 0.32], [0.42, 0.12, 0.12, 0.23], [-0.33, 0.11, 0.2, 0.2], [0.06, 0.1, -0.4, 0.21], [0.12, 0.42, 0.04, 0.17]].map(([x, y, z, s], i) => K(paint(new THREE.IcosahedronGeometry(s, 1).scale(1, 0.72, 0.9).rotateY(i * 1.3).translate(x, y, z), 0x77746c, 0xb0aca2, 0.05), 2)));
  // Nocterive : joncs à lanterne, fleur de roche fondue, bulbes gonflés de lumière
  const jonc = merge([0, 1, 2, 3, 4].flatMap(i => { const a = i * 1.3, d = i ? 0.17 : 0, h = 1.15 - i * 0.13, x = cos(a) * d, z = sin(a) * d, u = [x * 2, h, z * 2]; return [T([x, 0, z], u, 0.016, 0.01, 0x2a4a2c, 0x6a8a4a), paint(new THREE.SphereGeometry(0.055 + (i % 2) * 0.012, 12, 10).scale(1, 1.7, 1).translate(u[0], h + 0.06, u[2]), 0xffc040, 0xfff2b0), feuille(a + 0.6, 0.62, 0.026, 1.15, 0x2a4a2c, 0x6a8a4a).translate(x, 0.02, z)]; }));
  const scorie = merge([paint(new THREE.IcosahedronGeometry(0.2, 1).scale(1.3, 0.4, 1.2).translate(0, 0.03, 0), 0x1c1614, 0x4a3a34), ...[0, 1].flatMap(r => Array.from({ length: 7 - r * 2 }, (_, i) => { const a = i / (7 - r * 2) * 6.283 + r * 0.4; return paint(new THREE.ConeGeometry(0.075, 0.42 - r * 0.08, 4).scale(1, 1, 0.35).translate(0, 0.21, 0).rotateX(0.95 - r * 0.45).rotateY(a).translate(0, 0.1, 0), 0x2a1a18, 0xff5a1c); })), paint(new THREE.SphereGeometry(0.075, 12, 8).translate(0, 0.22, 0), 0xff8a20, 0xffe080)]);
  const spore = merge([[0, 0, 0.19, 0.24], [0.25, 0.06, 0.13, 0.13], [-0.2, 0.15, 0.15, 0.15], [0.05, -0.24, 0.11, 0.1], [-0.15, -0.16, 0.09, 0.08]].flatMap(([x, z, r, h]) => [T([x, 0, z], [x * 1.1, h, z * 1.1], r * 0.34, r * 0.26, 0x5a3a7a, 0x9a7ab0), paint(new THREE.SphereGeometry(r, 18, 14).scale(1, 1.12, 1).translate(x * 1.1, h + r * 0.75, z * 1.1), 0x7a30b0, 0xf0b0ff), paint(new THREE.ConeGeometry(r * 0.2, r * 0.55, 6).translate(x * 1.1, h + r * 2, z * 1.1), 0xf0c0ff, 0xffffff)]));
  return { solis, mousse, sel, lichen, cepe, bois, pierre, jonc, scorie, spore };
}
export class Recoltes {
  constructor(scene, mat) {
    this.l = semis(); this.der = new THREE.Vector3(1e9, 0, 0); const G = this.G = formes(), lueur = (c, k) => lit(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: c, emissiveIntensity: k }), 'fleur'); this.M = { solis: lueur(0xffb020, 0.16), mousse: lueur(0x40e0c0, 0.5), sel: lueur(0xff8aa0, 0.16), lichen: lueur(0x80d0ff, 0.28), cepe: lueur(0xff6a20, 0.4), jonc: lueur(0xc08020, 0.3), scorie: lueur(0xff4a10, 0.4), spore: lueur(0x9030d0, 0.5), bois: mat, pierre: mat };
    this.I = Object.fromEntries(Object.keys(G).map(k => { const m = new THREE.InstancedMesh(G[k], this.M[k], 12); m.count = 0; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; scene.add(m); return [k, m]; })); this.o = new THREE.Object3D();
  }
  // Seules les cueillettes récentes sont gardées : [rang, heure]
  charger(l, T) { for (const n of this.l) n.t = 0; for (const e of Array.isArray(l) ? l : []) { const n = this.l[e?.[0]]; if (n && e[1] > 0) n.t = min(T, +e[1]); } this.der.x = 1e9; }
  perso(T) { return this.l.flatMap((n, i) => n.t && T - n.t < REPOUSSE ? [[i, Math.round(n.t)]] : []); }
  la(n, T) { return !n.t || T - n.t > REPOUSSE; }
  proche(p, T) { let b = null, m = 2; for (const n of this.pres || []) { const d = hypot(n.x - p.x, n.z - p.z); if (d < m && Math.abs(p.y - n.y) < 2.2 && this.la(n, T)) { m = d; b = n; } } return b; }
  cueillir(n, T) { n.t = max(1, T); this.der.x = 1e9; return n.k === 'bois' ? 3 + (Math.random() * 2 | 0) : n.k === 'pierre' ? 2 + (Math.random() * 2 | 0) : 1 + (Math.random() < 0.45 ? 1 : 0); }
  marques(p, T) { const C = { bois: '#c89a64', pierre: '#b4b0a8' }; return (this.pres || []).filter(n => hypot(n.x - p.x, n.z - p.z) < 60 && this.la(n, T)).map(n => ({ t: 'dot', x: n.x, z: n.z, c: C[n.k] || '#a8f07a' })); }
  tick(p, T) { // on ne range et n'affiche que les alentours
    if (hypot(p.x - this.der.x, p.z - this.der.z) < 14 && (this.tt = (this.tt || 0) + 1) < 600) return; this.tt = 0; this.der.set(p.x, 0, p.z); this.pres = this.l.filter(n => hypot(n.x - p.x, n.z - p.z) < 190); const o = this.o; for (const k in this.I) { const I = this.I[k], l = this.pres.filter(n => n.k === k && this.la(n, T)).slice(0, 12); l.forEach((n, i) => { o.position.set(n.x, n.y - 0.02, n.z); o.rotation.y = n.a; o.scale.setScalar(n.s * 1.15); o.updateMatrix(); I.setMatrixAt(i, o.matrix); }); I.count = l.length; I.instanceMatrix.needsUpdate = true; }
  }
  // Rend tout visible pour compiler les matières au chargement
  montrer(c) { this.o.position.copy(c); this.o.scale.setScalar(0.01); this.o.updateMatrix(); for (const k in this.I) { this.I[k].count = 1; this.I[k].setMatrixAt(0, this.o.matrix); } this.der.x = 1e9; return () => { for (const k in this.I) this.I[k].count = 0; }; }
}

// ---------------------------------------------------------------- Marmite des camps : trépied, chaudron, louche
export function marmite() {
  const F = 0x3a3c42, F2 = 0x62666e; return merge([K(paint(new THREE.LatheGeometry(V2([[0.02, 0], [0.24, 0.02], [0.36, 0.16], [0.38, 0.32], [0.31, 0.47], [0.35, 0.51], [0.31, 0.52], [0.27, 0.45], [0.02, 0.4]]), 26).toNonIndexed().translate(0, 0.34, 0), F, F2), 10), K(paint(new THREE.CircleGeometry(0.29, 22).rotateX(-PI / 2).translate(0, 0.76, 0), 0x8a4a1c, 0x8a4a1c), 9), ...[0, 1, 2].map(i => { const a = i * 2.094; return K(paint(new THREE.CylinderGeometry(0.022, 0.026, 1.75, 7).translate(0, 0.86, 0).rotateX(-0.42).translate(0, 0, 0.72).rotateY(a), F, F2), 10); }), K(paint(new THREE.CylinderGeometry(0.012, 0.012, 0.72, 6).translate(0, 1.2, 0), F2), 10), K(paint(new THREE.CylinderGeometry(0.014, 0.014, 0.62, 6).rotateZ(-0.5).translate(0.26, 0.98, 0.05), 0x6e5238, 0x8f6b45), 7), ...[0, 1, 2, 3].map(i => K(paint(new THREE.CylinderGeometry(0.045, 0.055, 0.7, 6).rotateX(1.25).rotateY(i * 1.57 + 0.4).translate(0, 0.12, 0), 0x2a1c14, 0x4a3020), 8))]);
}
