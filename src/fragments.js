// Fragments de mémoire : douze éclats semés sur Nocterive, qui racontent la dernière veilleuse. Un bit chacun, dans acte2.e.fr.
import * as THREE from 'three';
import { height, nearSite, sentier, NOC, MER, CITADELLE } from './world.js';
import { solidsNear } from './places.js';
import { glowBall } from './vfx.js';
import { sfx } from './audio.js';
const { sin, cos, hypot, abs } = Math;
export const MEMOIRE = [
  ['La sixième', 'Ceux qui ont bâti les cinq phares de la grande île en ont posé un sixième ici, seul, face au nord. Il a toujours fallu quelqu’un pour l’habiter. Un jour, une fille de Port-Brume a levé la main. Elle s’appelait Aelis.'],
  ['L’escalier', 'Trois cent douze marches. Elle les comptait à voix haute pour ne pas penser au vent. Au bout d’un an, elle ne comptait plus : elle chantait.'],
  ['Les lettres', 'Chaque automne, le bateau montait des lettres, de l’huile et du pain dur. Aelis répondait à tout le monde, même à ceux qui n’écrivaient pas.'],
  ['Le premier hiver noir', 'Une nuit, les cinq autres phares ont pâli en même temps. Le sien a tenu. On a dit que c’était la chance. C’était elle, debout, les mains brûlées, qui nourrissait la flamme avec ses propres meubles.'],
  ['Ce qu’elle a vu', 'Du haut de la tour, elle a vu l’ombre arriver par la mer. Ce n’était pas une armée. C’était une fatigue, immense, qui cherchait où s’asseoir.'],
  ['Le marché', 'L’ombre lui a proposé un échange. « Donne-moi ta lumière, et je les laisserai dormir. » Aelis a demandé : « Tous ? » L’ombre a répondu : « Tous. » Elle n’avait pas menti. Elle avait seulement choisi ses mots.'],
  ['Gobe-Lune', 'Il y avait un crapaud dans le bassin de la cour. Elle lui parlait le soir. Le jour où elle a éteint la lampe, il a sauté si haut qu’il a avalé le reflet de la lune. Il croyait la mettre à l’abri.'],
  ['Le fondeur', 'Elle est allée trouver le vieux maître au pied du volcan. Elle voulait une couronne, pour qu’on la reconnaisse quand elle reviendrait. Il l’a forgée sans demander de prix. Le prix est venu après.'],
  ['La sylve', 'Les spores ont poussé dans ses pas. Elle les trouvait belles. Elle est restée assise parmi elles une saison entière, et quand elle s’est relevée, elle ne savait plus son nom.'],
  ['Le silence du port', 'Le bateau de Nérine est revenu à vide, un matin. Il n’y avait plus de lettres. En haut de la tour, une silhouette regardait la mer et ne répondait pas aux signes.'],
  ['Reine', 'Ceux qui l’ont vue de loin l’ont appelée Reine, à cause de la couronne. Personne n’a osé monter. S’ils avaient monté les trois cent douze marches, ils l’auraient entendue compter.'],
  ['La dernière page', 'Son carnet est resté ouvert sur le pupitre. « Si quelqu’un lit ceci : je ne garde plus la lumière, je garde la place. Venez me relever. »'],
];
const CIBLES = [[-180, 780], [430, 700], [90, 420], [-520, 300], [-900, -120], [-640, -640], [-300, -880], [180, -900], [560, -620], [900, -250], [640, 250]];
export class Fragments {
  constructor(G) { // G : { scene, ev, lire(i) }
    this.G = G; this.e = 0; const geo = new THREE.OctahedronGeometry(0.24, 0).scale(0.75, 1.5, 0.75), mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x7fe8ff).multiplyScalar(2.2) }); this.l = CIBLES.map(([x, z]) => this.place(NOC.x + x, NOC.z + z)).concat([{ x: CITADELLE.x + 9, z: CITADELLE.z - 20, y: CITADELLE.h + 0.4 }]).map((o, i) => { const m = new THREE.Mesh(geo, mat), h = glowBall(0x5ad0ff, 0.5); m.position.set(o.x, o.y + 1.2, o.z); h.position.copy(m.position); m.visible = h.visible = false; G.scene.add(m, h); return { ...o, i, m, halo: h }; });
  }
  // Terrain sec et calme autour du point voulu, toujours le même
  place(X, Z) { for (let i = 0; i < 700; i++) { const a = i * 2.39996, d = 2.2 * Math.sqrt(i * 6), x = X + cos(a) * d, z = Z + sin(a) * d, h = height(x, z); if (h < 0.9 || nearSite(x, z, 1.3) || sentier(x, z) < 7 || hypot(height(x + 1.5, z) - h, height(x, z + 1.5) - h) > 0.7 || solidsNear(x, z).some(o => hypot(o.x - x, o.z - z) < 2.5)) continue; return { x, z, y: h }; } return { x: X, z: Z, y: Math.max(0, height(X, Z)) }; }
  a(i) { return !!(this.e >> i & 1); } get n() { return this.l.filter(o => this.a(o.i)).length; }
  charger(e) { this.e = e; }
  proche(p) { for (const o of this.l) if (!this.a(o.i) && hypot(o.x - p.x, o.z - p.z) < 2.4 && abs(p.y - o.y) < 3) return { t: 'Recueillir le souvenir', f: () => { sfx('shard'); this.G.ev('a2frag', o.i); this.G.lire(o.i); } }; return null; }
  marques(p) { return this.l.filter(o => !this.a(o.i) && hypot(o.x - p.x, o.z - p.z) < 110).map(o => ({ t: 'dot', x: o.x, z: o.z, c: '#7fe8ff', max: 110 })); }
  tick(T, p, fx, dt) { for (const o of this.l) { const v = p.z < MER && !this.a(o.i) && hypot(o.x - p.x, o.z - p.z) < 170; o.m.visible = o.halo.visible = v; if (!v) continue; o.m.rotation.y = T * 1.3 + o.i; o.m.position.y = o.halo.position.y = o.y + 1.2 + sin(T * 1.6 + o.i) * 0.14; if (Math.random() < dt * 4) fx.emit(o.x, o.y + 1.1, o.z, { n: 1, color: 0x7fe8ff, speed: 0.4, up: 0.7, size: 0.1, life: 1.8, spread: 0.5 }); } }
}
