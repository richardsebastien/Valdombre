// Définition mathématique du monde : relief, biomes, couleurs du sol, lieux.
// Tout est déterministe : même graine => même île.
import * as THREE from 'three';
import { LIEUX, SENTIERS } from './carte.js';
import { SENTIERS2 } from './carte2.js';
import { version } from '../package.json';
export { LIEUX, SENTIERS, SENTIERS2 };

export const SEED = 7341;
export const HALF = 2048; // demi-taille du monde en mètres

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

const P = new Uint8Array(512);
{
  const r = rng(SEED), p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
}
const GX = [1, -1, 1, -1, 1.414, -1.414, 0, 0], GZ = [1, 1, -1, -1, 0, 0, 1.414, -1.414];

// Bruit de gradient 2D, environ [-1, 1]. `per` permet un bruit répétable (textures).
export function noise(x, z, per = 256) {
  const fx = Math.floor(x), fz = Math.floor(z);
  const u = x - fx, v = z - fz;
  const m = per - 1;
  const x0 = fx & m, z0 = fz & m, x1 = (x0 + 1) & m, z1 = (z0 + 1) & m;
  const a = P[P[x0] + z0] & 7, b = P[P[x1] + z0] & 7, c = P[P[x0] + z1] & 7, d = P[P[x1] + z1] & 7;
  const su = u * u * u * (u * (u * 6 - 15) + 10), sv = v * v * v * (v * (v * 6 - 15) + 10);
  const n0 = GX[a] * u + GZ[a] * v, n1 = GX[b] * (u - 1) + GZ[b] * v;
  const n2 = GX[c] * u + GZ[c] * (v - 1), n3 = GX[d] * (u - 1) + GZ[d] * (v - 1);
  const l0 = n0 + (n1 - n0) * su, l1 = n2 + (n3 - n2) * su;
  return l0 + (l1 - l0) * sv;
}
function fbm(x, z, o) {
  let s = 0, a = 0.5;
  for (let i = 0; i < o; i++) { s += noise(x, z) * a; a *= 0.5; const t = x * 1.6 + z * 1.2 + 17.3; z = z * 1.6 - x * 1.2 + 9.1; x = t; }
  return s;
}
function ridged(x, z, o) {
  let s = 0, a = 0.5, p = 1;
  for (let i = 0; i < o; i++) { let n = 1 - Math.abs(noise(x, z)); n *= n; s += n * a * p; p = n; a *= 0.5; const t = x * 1.6 + z * 1.2 + 31.7; z = z * 1.6 - x * 1.2 + 3.3; x = t; }
  return s;
}

// ---------------------------------------------------------------- Biomes
export const BIOMES = [
  { id: 'foret', name: 'Forêt d’Émeraude', x: -1050, z: 0 },
  { id: 'desert', name: 'Désert de Cendrambre', x: 1080, z: 60 },
  { id: 'neige', name: 'Toundra du Long Silence', x: 60, z: -1180 },
  { id: 'automne', name: 'Bois d’Automne', x: -800, z: 1000 },
  { id: 'plaine', name: 'Prairies du Levant', x: 450, z: 1050 },
  { id: 'mont', name: 'Mont Valdombre' }, // 5 : rang réservé au sommet de la première île
  { id: 'marais', name: 'Marais des Lanternes', x: 0, z: 700 }, { id: 'cendre', name: 'Terres de Cendre', x: -700, z: -330 }, { id: 'sylve', name: 'Sylve luminescente', x: 700, z: -330 }, { id: 'lagon', name: 'Lagon de la Citadelle' },
];
// ---------------------------------------------------------------- Nocterive, la seconde île : même repère, loin au nord. Tout ce qui a z < MER lui appartient
export const NOC = { x: 0, z: -7000, R: 1220, half: 1400 }, MER = -4000, surNoc = z => z < MER;
export const VOLCAN = { x: -790, z: -7480, R: 40, h: 172 }; // cratère et niveau de sa lave
// Poids des régions, aux rangs 5 (marais), 6 (cendre) et 7 (sylve) du tableau partagé
function regions(x, z) {
  const lx = x - NOC.x, lz = z - NOC.z, wx = lx + noise(x * 0.004, z * 0.004) * 130, wz = lz + noise(x * 0.004 + 40, z * 0.004 + 80) * 130; let sum = 0;
  for (let i = 0; i < 3; i++) { const b = BIOMES[6 + i], w = Math.exp(-((wx - b.x) ** 2 + (wz - b.z) ** 2) / 62000) + 1e-12; bw[5 + i] = w; sum += w; }
  for (let i = 0; i < 5; i++) bw[i] = 0; for (let i = 5; i < 8; i++) bw[i] /= sum; return bw;
}
const bw = new Float64Array(8);
export function biomes(x, z) {
  if (z < MER) return regions(x, z); bw[5] = bw[6] = bw[7] = 0;
  const wx = x + noise(x * 0.0031, z * 0.0031) * 190, wz = z + noise(x * 0.0031 + 40, z * 0.0031 + 80) * 190;
  let sum = 0;
  for (let i = 0; i < 5; i++) {
    const dx = wx - BIOMES[i].x, dz = wz - BIOMES[i].z;
    const w = Math.exp(-(dx * dx + dz * dz) / 90000) + 1e-12;
    bw[i] = w; sum += w;
  }
  for (let i = 0; i < 5; i++) bw[i] /= sum;
  return bw; // tableau partagé : à lire immédiatement
}
export function biomeAt(x, z) {
  if (z < MER) { if (Math.hypot(x - NOC.x, z - NOC.z) < 300) return 9; const b = regions(x, z); return b[5] > b[6] ? b[5] > b[7] ? 6 : 8 : b[6] > b[7] ? 7 : 8; }
  if (Math.hypot(x, z) < 430) return 5;
  const b = biomes(x, z); let k = 0;
  for (let i = 1; i < 5; i++) if (b[i] > b[k]) k = i;
  return k;
}
export const PEAK_NAME = 'Mont Valdombre';

// ---------------------------------------------------------------- Relief
function rawNoc(x, z) {
  const b = regions(x, z), M = b[5], C = b[6], S = b[7], lx = x - NOC.x, lz = z - NOC.z, r = Math.hypot(lx, lz);
  let h = M * (1.5 + fbm(x * 0.008, z * 0.008, 4) * 9 + noise(x * 0.03, z * 0.03) * 0.9); // marais : à fleur d'eau
  if (C > 0.01) { // cendre : crêtes noires et cône du volcan
    let v = 20 + ridged(x * 0.0052 + 3, z * 0.0052 + 9, 5) * 58 + fbm(x * 0.012, z * 0.012, 3) * 10; const d = Math.hypot(x - VOLCAN.x, z - VOLCAN.z) + noise(x * 0.02, z * 0.02) * 9;
    v += 215 * Math.exp(-((d / 175) ** 1.5)); if (d < 90) v = lerp(VOLCAN.h - 9, v, smooth(VOLCAN.R - 4, VOLCAN.R + 26, d)); h += C * v;
  }
  if (S > 0.01) { // sylve : terrasses moussues, l'une au-dessus de l'autre
    const t = Math.max(6 + fbm(x * 0.01, z * 0.01, 2) * 6, 40 + fbm(x * 0.0046 + 30, z * 0.0046 + 11, 4) * 88), q = t / 15, k = Math.floor(q), f = q - k; h += S * ((k + smooth(0.62, 0.98, f)) * 15 + fbm(x * 0.02, z * 0.02, 2) * 3.2);
  }
  h += noise(x * 0.055, z * 0.055) * 0.45; const lag = r + noise(x * 0.011, z * 0.011) * 34; h = lerp(-8.5, h, smooth(232, 330, lag)); if (r < 110) h = lerp(9, h, smooth(62, 100, r + noise(x * 0.05, z * 0.05) * 7)); // lagon, puis l'îlot de la Citadelle
  const e = r / NOC.R + noise(x * 0.0032 + 90, z * 0.0032) * 0.13 + noise(x * 0.011, z * 0.011 + 50) * 0.035; h = lerp(h, -32, smooth(0.84, 1.03, e));
  if (lz > 960 && lz < 1160) { const w = 13 + Math.max(0, lz - 990) * 0.45; h = lerp(h, Math.min(h, -3), smooth(w + 9, w, Math.abs(lx + 16) + noise(x * 0.06, z * 0.06) * 4) * smooth(966, 984, lz)); } // chenal du port, jusqu'à la haute mer
  return h;
}
function rawHeight(x, z) {
  if (z < MER) return rawNoc(x, z);
  const b = biomes(x, z), B0 = b[0], B1 = b[1], B2 = b[2], B3 = b[3], B4 = b[4];
  const r = Math.hypot(x, z);
  let h = 20 + fbm(x * 0.0013 + 5, z * 0.0013 + 5, 3) * 52;
  h += fbm(x * 0.0042, z * 0.0042, 4) * (B0 * 62 + B1 * 14 + B2 * 54 + B3 * 46 + B4 * 22);
  if (B1 > 0.02) {
    const m = fbm(x * 0.0034 + 60, z * 0.0034 + 20, 4);
    h += B1 * (smooth(0.07, 0.14, m) * 34 + smooth(0.2, 0.26, m) * 30 + (1 - Math.abs(noise(x * 0.013 + z * 0.004, z * 0.006))) * 6);
  }
  const d = r + noise(x * 0.004, z * 0.004) * 90;
  if (d < 1150) {
    const M = Math.exp(-(d * d) / 160000);
    h += M * (120 + 300 * ridged(x * 0.0026 + 2, z * 0.0026 + 7, 5));
  }
  h += noise(x * 0.055, z * 0.055) * 0.55;
  const e = r / 1900 + noise(x * 0.0022 + 90, z * 0.0022) * 0.09 + noise(x * 0.008, z * 0.008 + 50) * 0.02;
  return lerp(h, -32, smooth(0.8, 1.02, e));
}

// ---------------------------------------------------------------- Lieux
export const SHRINES = [
  { id: 0, name: 'Phare des Racines', x: -1080, z: 60, reward: 'vie', rewardText: 'Cœur de sève : +40 de vie maximale' },
  { id: 1, name: 'Phare des Dunes', x: 1100, z: 120, reward: 'feu', rewardText: 'Flèche ardente : un tir chargé à fond explose' },
  { id: 2, name: 'Phare du Givre', x: 60, z: -1200, reward: 'souffle', rewardText: 'Souffle du nord : +60 d’endurance maximale' },
  { id: 3, name: 'Phare des Feuilles Mortes', x: -800, z: 1000, reward: 'saut', rewardText: 'Pas de feuille : un second saut, en l’air' },
  { id: 4, name: 'Phare du Levant', x: 720, z: 980, reward: 'triple', rewardText: 'Triple trait : chaque tir lance trois flèches' },
];
export const CAMPS = [
  { name: 'Camp du Rivage', x: 40, z: 1300 }, { name: 'Camp des Collines', x: 400, z: 660 },
  { name: 'Camp du Sentier', x: -420, z: 680 }, { name: 'Camp des Fougères', x: -880, z: -380 },
  { name: 'Camp des Mousses', x: -1330, z: 380 }, { name: 'Camp des Mesas', x: 760, z: -460 },
  { name: 'Camp du Sel', x: 1320, z: 470 }, { name: 'Camp des Congères', x: -420, z: -960 },
  { name: 'Camp du Vent Blanc', x: 520, z: -1050 }, { name: 'Camp du Piémont', x: 20, z: 560 },
];
export const TOWERS = [
  { x: 240, z: 1080 }, { x: -1180, z: -220 }, { x: 980, z: -230 }, { x: -430, z: 1190 }, { x: 1060, z: 720 }, { x: -150, z: -820 }, { x: -640, z: 420 },
];
export const VILLAGES = [{ name: 'Hameau des Brumes', x: -150, z: 940 }, { name: 'Ruines de Sable', x: 800, z: 420 }, { name: 'Bourg Gelé', x: -760, z: -720 }];
export const UPDRAFTS = [
  { x: 150, z: 740, up: 110 }, { x: -860, z: 230, up: 100 }, { x: 860, z: -60, up: 110 }, { x: 260, z: -830, up: 110 }, { x: -560, z: 880, up: 100 },
  { x: 90, z: 470, up: 330, great: true }, // s'éveille quand les cinq phares brillent
];
export const SUMMIT = { x: 0, z: 0 };
// Emplacement choisi pour ne déplacer aucun filon, coffre ni éclat : les sauvegardes les désignent par leur rang
export const ARENE = { name: 'Arène des Ombres', x: 220, z: 1215, R: 23 };

// La Faille : son entrée sur l'île, et l'espace souterrain, loin au large, dont le sol change à chaque étage (faille.js)
export const FAILLE = { x: 26, z: 1332 }, gouffre = { x: 6000, z: 0, y: 600, sol: null, sorte: 'stone' };
// Entrées des donjons, du plus facile au plus dur, les deux dernières sur Nocterive : posées sans toucher au relief, comme la Faille
export const ANTRES = [{ x: 488, z: 829 }, { x: -810, z: 1225 }, { x: -689, z: -18 }, { x: 1192, z: 576 }, { x: 686, z: -1096 }, { x: -761, z: -7154 }, { x: 657, z: -7256 }];
// Terrains à bâtir des trois villages : auberge, bâtiment propre au village, tour. Choisis entre les maisons, hors des sentiers ; rien n'y pousse
export const CHANTIERS = [[[-119.4, 929.1], [-167.6, 912.7], [-174, 962]], [[783.6, 448.1], [832.3, 423.9], [777.5, 398.7]], [[-733.2, -701.6], [-757.2, -752.4], [-780.2, -696.5]]];
// Nocterive : port, neuf brasiers (trois par région), trois sanctuaires, citadelle
const noc = (name, x, z, o = {}) => ({ name, x: NOC.x + x, z: NOC.z + z, ...o });
export const QUAI = { name: 'Quai des Veilleurs', x: 120, z: 1692 }, PORT = noc('Port-Brume', -20, 905), CITADELLE = noc('Citadelle noyée', 0, 0, { R: 31 }), BRISANTS = noc('Les Brisants', -640, 1190, { R: 14 });
export const BRASIERS = [noc('Brasier des Roseaux', -330, 610, { g: 0 }), noc('Brasier des Lucioles', 330, 860, { g: 0 }), noc('Brasier du Lagon', 40, 440, { g: 0 }), noc('Brasier des Scories', -600, 90, { g: 1 }), noc('Brasier du Cratère', -470, -470, { g: 1 }), noc('Brasier des Orgues', -300, -880, { g: 1 }), noc('Brasier des Spores', 440, -110, { g: 2 }), noc('Brasier des Terrasses', 830, -480, { g: 2 }), noc('Brasier de la Canopée', 390, -760, { g: 2 })];
export const SANCTUAIRES = [noc('La Nef engloutie', 500, 600, { R: 22 }), noc('Le Haut-Fourneau', -740, -170, { R: 22 }), noc('Le Berceau des Spores', 690, -230, { R: 22 })];
const sites = [], siteGrid = new Map();
function addSite(o, r, minH) {
  o.h = Math.max(rawHeight(o.x, o.z), minH); o.r = r; sites.push(o);
  const R = r * 2.4;
  for (let i = Math.floor((o.x - R) / 128); i <= Math.floor((o.x + R) / 128); i++)
    for (let j = Math.floor((o.z - R) / 128); j <= Math.floor((o.z + R) / 128); j++) {
      const k = i * 1000 + j; if (!siteGrid.has(k)) siteGrid.set(k, []); siteGrid.get(k).push(o);
    }
}
addSite(SUMMIT, 38, 330);
SHRINES.forEach(s => addSite(s, 19, 9));
CAMPS.forEach(s => addSite(s, 9, 5));
TOWERS.forEach(s => addSite(s, 9, 9));
VILLAGES.forEach(s => addSite(s, 30, 7));
UPDRAFTS.forEach(s => addSite(s, 6, 5));
addSite(ARENE, 27, 9);
addSite(PORT, 32, 2.3); BRASIERS.forEach(s => addSite(s, 8, 2.6)); SANCTUAIRES.forEach(s => addSite(s, 25, 3)); addSite(CITADELLE, 46, 9);

export function height(x, z) {
  if (x > 4000) return gouffre.sol ? gouffre.sol(x, z) : gouffre.y - 90;
  let h = rawHeight(x, z);
  const l = siteGrid.get(Math.floor(x / 128) * 1000 + Math.floor(z / 128));
  if (l) for (const s of l) {
    const d = Math.hypot(x - s.x, z - s.z);
    if (d < s.r * 2.4) h = lerp(s.h, h, smooth(s.r, s.r * 2.4, d));
  }
  return h;
}
export function normalAt(x, z, out) {
  const e = 0.9, a = height(x - e, z), b = height(x + e, z), c = height(x, z - e), d = height(x, z + e);
  return out.set(a - b, 2 * e, c - d).normalize();
}
export function nearSite(x, z, k = 1) {
  const l = siteGrid.get(Math.floor(x / 128) * 1000 + Math.floor(z / 128));
  if (l) for (const s of l) if (Math.hypot(x - s.x, z - s.z) < s.r * k) return true;
  return false;
}

// ---------------------------------------------------------------- Sentiers et petits lieux : ils ne changent pas le relief, seulement le sol et la végétation
const bouts = new Map(), clef = (x, z) => Math.floor(x / 32) * 1000 + Math.floor(z / 32);
for (const l of [...SENTIERS, ...SENTIERS2]) for (let i = 2; i < l.length; i += 2) { const [a, b, c, d] = [l[i - 2], l[i - 1], l[i], l[i + 1]]; for (let u = Math.floor((Math.min(a, c) - 5) / 32); u <= Math.floor((Math.max(a, c) + 5) / 32); u++) for (let v = Math.floor((Math.min(b, d) - 5) / 32); v <= Math.floor((Math.max(b, d) + 5) / 32); v++) { const k = u * 1000 + v; if (!bouts.has(k)) bouts.set(k, []); bouts.get(k).push(a, b, c - a, d - b, 1 / ((c - a) ** 2 + (d - b) ** 2 || 1)); } }
// Distance au sentier le plus proche, exacte jusqu'à 5 m
export function sentier(x, z) { const l = bouts.get(clef(x, z)); if (!l) return 99; let m = 9801; for (let i = 0; i < l.length; i += 5) { const px = x - l[i], pz = z - l[i + 1], t = clamp((px * l[i + 2] + pz * l[i + 3]) * l[i + 4], 0, 1), ex = px - l[i + 2] * t, ez = pz - l[i + 3] * t, q = ex * ex + ez * ez; if (q < m) m = q; } return Math.sqrt(m); }
export const EMPRISE = { halte: 7, ombre: 8.5, ruine: 7, stele: 2.6, autel: 4, veille: 8, arche: 4.5, epave: 8, statue: 3, puits: 2.8, dolmen: 4, obelisque: 2.6 };
const coins = new Map(); for (const t in LIEUX) for (const [x, z] of LIEUX[t]) for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) { const k = (Math.floor(x / 32) + u) * 1000 + Math.floor(z / 32) + v; if (!coins.has(k)) coins.set(k, []); coins.get(k).push(x, z, EMPRISE[t]); }
for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) { const k = (Math.floor(FAILLE.x / 32) + u) * 1000 + Math.floor(FAILLE.z / 32) + v; if (!coins.has(k)) coins.set(k, []); coins.get(k).push(FAILLE.x, FAILLE.z, 6.5); }
for (const [x, z, R] of CHANTIERS.flatMap(l => l.map(([x, z], i) => [x, z, [12, 10.5, 7][i]]))) for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) { const k = (Math.floor(x / 32) + u) * 1000 + Math.floor(z / 32) + v; if (!coins.has(k)) coins.set(k, []); coins.get(k).push(x, z, R); }
for (const A of ANTRES) for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) { const k = (Math.floor(A.x / 32) + u) * 1000 + Math.floor(A.z / 32) + v; if (!coins.has(k)) coins.set(k, []); coins.get(k).push(A.x, A.z, 13); }
// Emprise du petit lieu le plus proche : 0 en son centre, 1 à sa limite
export function emprise(x, z) { const l = coins.get(clef(x, z)); let m = 9; if (l) for (let i = 0; i < l.length; i += 3) m = Math.min(m, Math.hypot(x - l[i], z - l[i + 1]) / l[i + 2]); return m; }

// ---------------------------------------------------------------- Couleurs (espace linéaire)
const lin = h => new THREE.Color(h).toArray();
const GROUND = [lin(0x4c6836), lin(0xcf9c60), lin(0xb4bfcb), lin(0x857035), lin(0x76904a)];
const GRASS = [lin(0x5b8040), lin(0xc0a45c), lin(0xa3b0b4), lin(0xb08a34), lin(0x8ea650)];
const TERRE = lin(0x7a6146), PISTE = lin(0xa06a3c), NEIGE2 = lin(0x76808e), SAND = lin(0xd9c293), SNOW = lin(0xb9c4d0), ALP = lin(0x6f7a52);
// Sols de Nocterive : tourbe, cendre, mousse bleue. Le désert et la neige, négatifs, y désignent la cendre et la mousse qui luit (lus par le shader du terrain)
const SOLN = [lin(0x5a5438), lin(0x454246), lin(0x3a6266)], HERBN = [lin(0x8a8a44), lin(0x4a4644), lin(0x3aa49a)], VASE = lin(0x665c46), GALET = lin(0x54545c);
function groundNoc(x, z, h, out) {
  const b = regions(x, z), W = [b[5], b[6], b[7]], n = noise(x * 0.02, z * 0.02), n2 = noise(x * 0.0065 + 9, z * 0.0065), t = 1 + n * 0.2 + n2 * 0.26, bord = 1 - smooth(0.35, 1.7, h + n * 0.8);
  for (let c = 0; c < 3; c++) { let g = 0, k = 0; for (let i = 0; i < 3; i++) { g += SOLN[i][c] * W[i]; k += HERBN[i][c] * W[i]; } out[c] = lerp(g * t, lerp(GALET[c], VASE[c], W[0]), bord * 0.85); out[6 + c] = k * t; }
  const q = sentier(x, z), e = emprise(x, z), k = q < 3.8 || e < 1 ? Math.max(1 - smooth(0.9, 3.1, q + n * 0.9), (1 - smooth(0.45, 1, e + n * 0.2)) * 0.6) : 0, lag = smooth(300, 380, Math.hypot(x - NOC.x, z - NOC.z));
  out[3] = (1 - bord) * (W[0] * (0.55 + 0.45 * smooth(-0.3, 0.3, n)) + W[2] * 0.95 + W[1] * 0.02) * (0.35 + 0.65 * lag); out[4] = -W[1]; out[5] = -W[2] * smooth(-0.1, 0.35, n + n2 * 0.5); out[9] = 0; out[3] = out[3] * (1 - Math.min(1, k * 1.25)) - k * 0.8;
  return out;
}
// out: [r, v, b, herbe 0..1, désert, neige, r/v/b de l'herbe]
export function ground(x, z, h, out) {
  if (z < MER) return groundNoc(x, z, h, out);
  const b = biomes(x, z);
  const n = noise(x * 0.02, z * 0.02), n2 = noise(x * 0.0065 + 9, z * 0.0065);
  for (let c = 0; c < 3; c++) {
    let g = 0, k = 0;
    for (let i = 0; i < 5; i++) { g += GROUND[i][c] * b[i]; k += GRASS[i][c] * b[i]; }
    const t = 1 + n * 0.16 + n2 * 0.22;
    out[c] = g * t; out[6 + c] = k * t;
  }
  let snow = b[2] * smooth(0.3, 0.6, b[2]);
  const alp = smooth(80, 150, h + n * 20) * (1 - b[2]);
  const cap = smooth(175, 225, h + n * 26 + n2 * 20);
  const beach = 1 - smooth(1.6, 4.2, h + n * 1.6);
  for (let c = 0; c < 3; c++) {
    out[c] = lerp(out[c], ALP[c], alp * 0.8); out[6 + c] = lerp(out[6 + c], ALP[c] * 1.3, alp * 0.8);
    out[c] = lerp(out[c], SNOW[c], cap); out[c] = lerp(out[c], SAND[c], beach);
  }
  out[3] = (1 - beach) * (1 - cap) * (1 - b[1] * 0.93) * (1 - snow * 0.8) * (1 - alp * 0.4);
  out[9] = clamp(b[0] * 0.95 + b[3] - alp - cap - beach, 0, 1); out[4] = b[1]; out[5] = Math.max(snow, cap) * (1 - beach);
  const q = sentier(x, z), e = emprise(x, z); if (q < 3.8 || e < 1) { // terre battue
    const k = Math.max(1 - smooth(0.9, 3.1, q + n * 0.9), (1 - smooth(0.45, 1, e + n * 0.2)) * 0.6), v = 0.9 + n2 * 0.25; for (let c = 0; c < 3; c++) out[c] = lerp(out[c], lerp(lerp(TERRE[c], PISTE[c], b[1]), NEIGE2[c], b[2]) * v, k * 0.85); out[3] = out[3] * (1 - Math.min(1, k * 1.25)) - k * (1 - b[1]); /* négatif : piste de terre */ out[5] *= 1 - k * 0.55 * (1 - b[2]); out[9] *= 1 - k * 0.7;
  }
  return out;
}

// Nature du sol sous les pas, telle que le terrain l'affiche. ny : verticale de la pente ; dur : posé sur une construction
const SOL = new Float64Array(10);
export function surface(x, y, z, ny, dur) {
  if (dur) return 'stone'; if (x > 4000) return gouffre.sorte; if (y < 0.05) return 'gue'; const g = ground(x, z, y, SOL); if (z < MER) return ny < 0.74 ? 'stone' : g[3] < -0.15 ? 'terre' : g[4] < -0.5 ? 'sable' : g[3] > 0.25 ? 'herbe' : 'terre'; if (ny - g[5] * 0.06 < 0.74) return 'stone'; if (g[5] > 0.45) return 'snow';
  if (g[3] < -0.15) return 'terre'; if (g[4] > 0.5 || y < 3) return 'sable'; return g[9] > 0.5 ? 'feuilles' : g[3] > 0.25 ? 'herbe' : 'terre';
}

// ---------------------------------------------------------------- Pré-calcul 512² (carte + profondeur de l'eau)
export const MAPN = 1024;
// Une carte par île : image pour l'écran, hauteurs pour les ombres du relief
export const cartes = [{ x: 0, z: 0, half: HALF, N: MAPN, canvas: null, tex: null }, { x: NOC.x, z: NOC.z, half: NOC.half, N: 768, canvas: null, tex: null }], baked = cartes[0], carteDe = z => cartes[z < MER ? 1 : 0];
// Les cartes calculées sont gardées d'un lancement à l'autre. Leur signature tient compte de la version et du relief lui-même : une île modifiée se recalcule
const base = (mode, f) => new Promise((ok, ko) => { const q = indexedDB.open('valdombre', 1); q.onupgradeneeded = () => q.result.createObjectStore('cartes'); q.onerror = () => ko(q.error); q.onsuccess = () => { const d = q.result, t = d.transaction('cartes', mode), r = f(t.objectStore('cartes')); t.oncomplete = () => { d.close(); ok(r.result); }; t.onerror = t.onabort = () => { d.close(); ko(t.error); }; }; });
function signature(M) { let s = 0; const o = new Float64Array(10); for (let i = 0; i < 900; i++) { const a = i * 2.39996, d = M.half * Math.sqrt(i / 900), x = M.x + Math.cos(a) * d, z = M.z + Math.sin(a) * d, h = height(x, z); ground(x, z, h, o); s = (s * 31 + Math.round(h * 50) + Math.round((o[0] + o[1] * 3 + o[2] * 7) * 400)) % 2147483647; } return `${version}|${M.N}|${s}`; }
function dresser(M, half, px) { const N = M.N, cv = document.createElement('canvas'); cv.width = cv.height = N; cv.getContext('2d').putImageData(new ImageData(px, N, N), 0, 0); M.canvas = cv; const tx = new THREE.DataTexture(half, N, N, THREE.RedFormat, THREE.HalfFloatType); tx.minFilter = tx.magFilter = THREE.LinearFilter; tx.needsUpdate = true; M.tex = tx; }
async function cuire(M, progress) {
  const cle = M === baked ? 'ile' : 'nocterive', sg = signature(M); try { const c = await base('readonly', s => s.get(cle)); if (c?.sg === sg && c.half?.length === M.N * M.N && c.px?.length === M.N * M.N * 4) { dresser(M, c.half, c.px); progress(1); return; } } catch { /* pas de mémoire : on calcule */ }
  const [half, px] = await calculer(M, progress); dresser(M, half, px); base('readwrite', s => s.put({ sg, half, px }, cle)).catch(() => { });
}
export async function bake(progress) { let f = 0; const total = cartes.reduce((a, c) => a + c.N * c.N, 0); for (const c of cartes) { await cuire(c, k => progress((f + k * c.N * c.N) / total)); f += c.N * c.N; } }
async function calculer(M, progress) {
  const N = M.N, X0 = M.x - M.half, Z0 = M.z - M.half, noc = M !== baked, s = (M.half * 2) / N, H = new Float32Array(N * N), o = new Float64Array(10);
  const img = new ImageData(N, N), half = new Uint16Array(N * N);
  let t = performance.now();
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const k = j * N + i; H[k] = height((i + 0.5) * s + X0, (j + 0.5) * s + Z0);
      half[k] = THREE.DataUtils.toHalfFloat(H[k]);
    }
    if (performance.now() - t > 40) { progress(j / N * 0.7); await new Promise(r => setTimeout(r)); t = performance.now(); }
  }
  const g = v => 255 * Math.pow(clamp(v, 0, 1), 1 / 2.2);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, h = H[k];
    const dx = H[j * N + Math.min(N - 1, i + 1)] - H[j * N + Math.max(0, i - 1)], dz = H[Math.min(N - 1, j + 1) * N + i] - H[Math.max(0, j - 1) * N + i];
    let r, v, b;
    if (h < 0) { const q = Math.exp(h * 0.13); r = 34 + 60 * q; v = 66 + 82 * q; b = 86 + 72 * q; }
    else {
      ground((i + 0.5) * s + X0, (j + 0.5) * s + Z0, h, o);
      const sl = Math.hypot(dx, dz) / (2 * s), rock = smooth(0.55, 0.9, sl), li = clamp(1 + (dx + dz) / (2 * s) * 0.55, 0.45, 1.5);
      if (noc) { r = lerp(g(o[0]) * 1.12, 66, rock) * li; v = lerp(g(o[1]) * 1.12, 66, rock) * li; b = lerp(g(o[2]) * 1.12, 74, rock) * li; } else {
      r = lerp(g(o[0]), o[4] > 0.5 ? 165 : 118, rock) * li; v = lerp(g(o[1]), o[4] > 0.5 ? 100 : 114, rock) * li; b = lerp(g(o[2]), o[4] > 0.5 ? 70 : 108, rock) * li; }
    }
    img.data[k * 4] = r; img.data[k * 4 + 1] = v; img.data[k * 4 + 2] = b; img.data[k * 4 + 3] = 255;
  }
  return [half, img.data];
}

// Texture de bruit répétable : R = valeur, GB = gradient, A = autre bruit
export function noiseTexture() {
  const N = 512, v = new Float32Array(N * N), w = new Float32Array(N * N), d = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let s = 0, q = 0, a = 0.5, p = 8;
    for (let o = 0; o < 6; o++) { s += noise(i / N * p, j / N * p, p) * a; q += noise(i / N * p + 0.5, j / N * p + 0.5, p) * a * (o & 1 ? -1 : 1); a *= 0.55; p *= 2; }
    v[j * N + i] = s; w[j * N + i] = q;
  }
  const at = (i, j) => v[(j & 511) * N + (i & 511)];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = (j * N + i) * 4;
    d[k] = clamp(v[j * N + i] * 0.8 + 0.5, 0, 1) * 255;
    d[k + 1] = clamp((at(i + 1, j) - at(i - 1, j)) * 4 + 0.5, 0, 1) * 255;
    d[k + 2] = clamp((at(i, j + 1) - at(i, j - 1)) * 4 + 0.5, 0, 1) * 255;
    d[k + 3] = clamp(w[j * N + i] * 0.8 + 0.5, 0, 1) * 255;
  }
  const t = new THREE.DataTexture(d, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
