// Effets chiffrés partagés par les armes enchantées et les pouvoirs de la Faille : ils s'additionnent dans player.E.
import { WEAPONS } from './gear.js';
const pc = t => v => t.replace('#', v), pl = (v, a, b) => `${v} ${v > 1 ? b : a}`;
// [texte, valeur de base sur une arme, plafond du total]
export const EFFETS = {
  dmg: [pc('+# % de dégâts'), 9, 400], crit: [pc('+# % de chances de coup critique'), 6, 60], critd: [pc('+# % de dégâts critiques'), 22, 300], vol: [pc('Rend # % des dégâts en vie'), 3, 20],
  feu: [pc('Enflamme : # % du coup en 3 secondes'), 24, 200], gel: [pc('# % de chances de ralentir'), 13, 70], foudre: [pc('# % de chances qu’un éclair frappe deux voisins'), 12, 75], explo: [pc('Un ennemi vaincu explose : # dégâts autour, accrus par le niveau de l’arme et du monde'), 18, 200],
  exec: [pc('+# % de dégâts sous 35 % de vie'), 24, 200], neuf: [pc('+# % de dégâts aux ennemis indemnes'), 26, 250], dos: [pc('+# % de dégâts dans le dos'), 20, 200], elite: [pc('+# % de dégâts aux élites, chefs et colosses'), 16, 150],
  cad: [pc('Coups # % plus rapides'), 7, 50], rech: [pc('Pouvoirs d’arme rechargés # % plus vite'), 12, 60], rafale: [pc('Chaque ennemi vaincu : +# % de dégâts pendant 6 s, jusqu’à 6 fois'), 3, 20], riposte: [pc('Après une esquive ou une parade : +# % de dégâts pendant 3 s'), 32, 300],
  soin: [pc('Chaque ennemi vaincu rend # de vie'), 4, 30], vit: [pc('+# % de vitesse'), 5, 35], end: [pc('−# % d’endurance dépensée'), 10, 60], arm: [pc('−# % de dégâts subis'), 5, 55], vie: [pc('+# % de vie maximale'), 10, 150], epines: [pc('Un assaillant au contact subit # dégâts'), 24, 300],
  perce: [v => `Les flèches traversent ${pl(v, 'ennemi', 'ennemis')} de plus`, 1, 6], multi: [v => `${pl(v, 'flèche', 'flèches')} de plus à chaque tir`, 1, 4], butin: [pc('+# % de ressources dans la Faille'), 20, 200], fureur: [pc('Jusqu’à +# % de dégâts quand la vie baisse'), 30, 200],
  phenix: [() => 'Vous relève une fois d’un coup mortel', 1, 3], choc: [pc('+# % de dégâts aux ennemis à la fois ralentis et en feu'), 40, 200], arcfeu: [() => 'Vos éclairs enflamment', 1, 1], festin: [pc('Un coup critique rend # de vie'), 3, 20],
  // dons des armes légendaires
  croissant: [() => 'Le troisième coup lance cinq lames de lumière', 1, 1], volcan: [() => 'Chaque coup lourd soulève une onde de feu', 1, 1], cyclone: [() => 'L’éclair rebondit trois fois de plus', 1, 1], soif: [() => 'Une ruée mortelle se recharge aussitôt', 1, 1], aube: [() => 'Le javelot part en trois traits', 1, 1], lune: [() => 'Une seconde faux part de l’autre côté', 1, 1],
};
export const dire = (k, v) => EFFETS[k][0](v);

// ---------------------------------------------------------------- Armes enchantées
export const RARETE = [{ nom: 'Gravée', c: '#8fc4ff', n: 1, k: 1 }, { nom: 'Runique', c: '#c08aff', n: 2, k: 1.08 }, { nom: 'Ancestrale', c: '#ffb04a', n: 3, k: 1.2 }, { nom: 'Légendaire', c: '#ff6a5a', n: 3, k: 1.35 }];
const NOM = { dmg: 'de Force', crit: 'du Faucon', critd: 'du Funeste', vol: 'de Sang', feu: 'de Braise', gel: 'de Givre', foudre: 'de Foudre', explo: 'de Ruine', exec: 'du Bourreau', neuf: 'de l’Aurore', dos: 'du Traître', elite: 'du Chasseur', cad: 'de Hâte', rech: 'du Sablier', rafale: 'de Frénésie', riposte: 'de Riposte', soin: 'de Moisson', vit: 'du Vent', end: 'de Souffle', arm: 'du Rempart', perce: 'd’Os', multi: 'de Nuée' };
const COMMUN = Object.keys(NOM).filter(k => k !== 'perce' && k !== 'multi'), DON = [['multi', 2, 'Nuée des Cinq Phares'], ['croissant', 1, 'Croissant Éternel'], ['volcan', 1, 'Cœur de Volcan'], ['cyclone', 1, 'Œil du Cyclone'], ['soif', 1, 'Dernière Soif'], ['aube', 1, 'Aube Brisée'], ['lune', 1, 'Dernière Lune']];
const pris = l => l[Math.random() * l.length | 0]; export const SACMAX = 30;
const SANS = COMMUN.filter(k => k !== 'rech'), bassin = a => a === 0 ? [...SANS, 'perce'] : a === 1 ? SANS : COMMUN, /* l'arc et la lame n'ont pas de pouvoir à recharger */ valeur = (k, r, p) => k === 'perce' ? 1 : Math.max(1, Math.round(EFFETS[k][1] * RARETE[r].k * (0.8 + Math.random() * 0.4) * (1 + 0.045 * Math.min(p, 30))));
// Tire une arme parmi celles que le joueur possède. p : profondeur ou difficulté ; chance : 0 à 1, monte la rareté
export function forger(own, p = 0, chance = 0, r) {
  const L = WEAPONS.map((_, i) => i).filter(i => own[i]), a = pris(L), q = Math.random() - chance * 0.3 - Math.min(p, 20) * 0.008; r ??= q < 0.03 ? 3 : q < 0.16 ? 2 : q < 0.48 ? 1 : 0;
  const e = [], B = bassin(a).slice(); while (e.length < RARETE[r].n) { const k = B.splice(Math.random() * B.length | 0, 1)[0]; e.push([k, valeur(k, r, p)]); } if (r === 3) e.push([DON[a][0], DON[a][1]]); return { a, r, p: Math.min(99, p | 0), e };
}
export const nomArme = o => o.r === 3 ? DON[o.a][2] : `${WEAPONS[o.a].name} ${NOM[o.e[0]?.[0]] || ''}`.trim();
export const prixReforge = o => ({ ess: 8 + 8 * o.r, gem: 1 + o.r }), rebut = o => ({ ess: [5, 11, 22, 45][o.r], gem: [0, 1, 2, 4][o.r] });
// Relance un effet au hasard, sans toucher au don d'une légendaire
export function reforger(o) { const n = RARETE[o.r].n, i = Math.random() * n | 0, k = pris(bassin(o.a).filter(k => !o.e.some(e => e[0] === k))); o.e[i] = [k, valeur(k, o.r, o.p)]; return dire(...o.e[i]); }
// Données d'une sauvegarde ou d'un autre PC : uniquement des armes possibles
export function sainButin(l) {
  const vu = new Set(), n = (v, b) => Math.max(0, Math.min(b, Math.floor(+v) || 0)); return (Array.isArray(l) ? l : []).slice(0, SACMAX).map(o => { if (!o || !Array.isArray(o.e)) return null; const r = n(o.r, 3), a = n(o.a, WEAPONS.length - 1), e = o.e.slice(0, 4).filter(q => Array.isArray(q) && Object.hasOwn(EFFETS, q[0])).map(([k, v]) => [k, Math.max(1, n(v, EFFETS[k][2]))]); if (!e.length) return null; const m = o.m && !vu.has(a); if (m) vu.add(a); return { a, r, p: n(o.p, 99), e, ...(m ? { m: 1 } : {}) }; }).filter(Boolean);
}
export const portee = (g, w) => g.but?.find(o => o.m && o.a === w);
export function porter(g, o) { const on = !o.m; for (const q of g.but) if (q.a === o.a) delete q.m; if (on) o.m = 1; }

// ---------------------------------------------------------------- Pouvoirs de la Faille : [nom, couleur, effets, condition]
export const POUVOIRS = [
  ['Braise vive', '#ff7a3a', { feu: 34 }], ['Souffle gelé', '#8fdcff', { gel: 17 }], ['Fils d’orage', '#a0a8ff', { foudre: 17 }], ['Sang d’ombre', '#ff5a6a', { vol: 4 }], ['Tranchant', '#ffd08a', { dmg: 13 }], ['Œil du vide', '#ffe06a', { crit: 8 }], ['Coup funeste', '#ffb040', { critd: 34 }], ['Peau de pierre', '#c0c0b8', { arm: 8 }], ['Cœur ancien', '#7dffa0', { vie: 18 }],
  ['Pas de brume', '#a8f0ff', { vit: 7, end: 12 }], ['Éclatement', '#ff8a4a', { explo: 24 }], ['Bourreau', '#e06a6a', { exec: 34 }], ['Première frappe', '#fff0a0', { neuf: 38 }], ['Traîtrise', '#b08aff', { dos: 30 }], ['Sablier noir', '#e0c890', { rech: 17 }], ['Frénésie', '#ff6a9a', { rafale: 5 }], ['Moisson', '#90e080', { soin: 5 }], ['Contre-pied', '#6affd8', { riposte: 48 }],
  ['Épines noires', '#a0d080', { epines: 36 }], ['Main vive', '#ffe8b0', { cad: 9 }], ['Nuée', '#8fe6ff', { multi: 1 }, null, 1], ['Pointe d’os', '#e8dcc0', { perce: 1, dmg: 5 }], ['Tueur de géants', '#ffa06a', { elite: 24 }], ['Avidité', '#ffd860', { butin: 28 }], ['Fureur', '#ff4a4a', { fureur: 34 }], ['Seconde chance', '#ff9a5a', { phenix: 1 }, null, 1],
  // unions : proposées seulement quand on possède déjà les deux effets
  ['Choc thermique', '#ffffff', { choc: 45 }, ['feu', 'gel'], 1], ['Tempête ardente', '#ffc0a0', { arcfeu: 1, foudre: 8 }, ['feu', 'foudre'], 1], ['Festin', '#ff8a9a', { festin: 3 }, ['vol', 'crit'], 1], ['Rempart d’épines', '#c8e0a0', { epines: 40, arm: 6 }, ['epines', 'arm'], 1],
];
export const RANG = [['Commun', '#c8d0d4', 1], ['Rare', '#6ab4ff', 1.5], ['Épique', '#d08aff', 2.2]];
export const effetsDe = ([i, r]) => Object.entries(POUVOIRS[i][2]).map(([k, v]) => [k, POUVOIRS[i][4] ? v : Math.round(v * RANG[r][2])]);
// Trois pouvoirs différents. p : profondeur, E : effets déjà acquis, chance : 0 à 1
export function proposer(p, E, l, chance = 0) {
  const P = POUVOIRS.map((q, i) => [i, q[3] ? q[3].every(k => E[k]) && !l.some(o => o[0] === i) ? 2.2 : 0 : q[2].phenix ? (l.some(o => o[0] === i) ? 0 : 0.3) : q[2].multi ? 0.35 : Object.keys(q[2]).every(k => (E[k] || 0) >= EFFETS[k][2]) ? 0 : 1]), out = [];
  while (out.length < 3) { let s = P.reduce((a, q) => a + q[1], 0) * Math.random(), q = P.find(q => (s -= q[1]) <= 0 && q[1] > 0) || P.find(q => q[1] > 0); q[1] = 0; const u = Math.random() - chance * 0.35 - p * 0.012; out.push([q[0], POUVOIRS[q[0]][4] ? 2 : u < 0.09 ? 2 : u < 0.36 ? 1 : 0]); } return out;
}
export const sainPouvoirs = l => (Array.isArray(l) ? l : []).slice(0, 200).filter(o => Array.isArray(o) && POUVOIRS[o[0]] && RANG[o[1]]).map(o => [o[0], o[1]]);
// Total des effets : arme en main et pouvoirs de la descente
export function total(g, pouvoirs = [], plus = []) { const E = {}, add = ([k, v]) => { E[k] = Math.min(EFFETS[k][2], (E[k] || 0) + v); }; portee(g, g.cur)?.e.forEach(add); for (const p of pouvoirs) effetsDe(p).forEach(add); plus.forEach(add); return E; }
