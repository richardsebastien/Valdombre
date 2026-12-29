// Équipement : armes, armures, coûts et effets des améliorations.
import { sainButin } from './effets.js';
import { inventaire, PLATS, ELIXIRS, DUREE_PLAT } from './recoltes.js';
export const MAXLV = 5, ABSLV = 10; // plafond de la forge : 5, puis +2 à chaque Nouvelle partie +
export const plafond = cycle => Math.min(ABSLV, MAXLV + 2 * (cycle || 0));
export const WEAPONS = [
  { id: 'arc', name: 'Arc de guet', color: 0x5ac8ff, lmb: 'Maintenir pour bander, relâcher pour tirer', rmb: 'Viser', perks: { 3: 'Corde vive : bande 35 % plus vite', 5: 'Trait perçant : traverse deux ennemis' } },
  { id: 'epee', name: 'Lame d’Aube', color: 0xffb84a, lmb: 'Enchaîner trois coups', rmb: 'Se garder ; juste avant l’impact : parade', perks: { 3: 'Soif de lumière : rend 5 % des dégâts en vie', 5: 'Croissant : le troisième coup projette une lame de lumière' } },
  { id: 'marteau', name: 'Brise-Roc', color: 0xff6a2a, lmb: 'Coup lourd qui étourdit', rmb: 'Séisme autour de vous', perks: { 3: 'Onde lourde : chaque coup frappe plus large', 5: 'Réplique : une seconde onde suit le séisme' } },
  { id: 'baton', name: 'Bâton d’Orage', color: 0x9aa4ff, lmb: 'Éclair qui rebondit', rmb: 'Nova de givre', perks: { 3: 'Fourche : deux rebonds de plus', 5: 'Grand froid : la nova frappe deux fois plus fort' } },
  { id: 'croc', name: 'Crocs jumeaux', color: 0x7dffa0, lmb: 'Coups rapides, souvent critiques', rmb: 'Ruée qui traverse les ennemis', perks: { 3: 'Affûtés : 20 % de critiques en plus', 5: 'Curée : une ruée mortelle se recharge aussitôt' }, ou: 'Arène des Ombres, vague 8' },
  { id: 'lance', name: 'Lance du Phare', color: 0xfff0a0, lmb: 'Longue estocade', rmb: 'Javelot qui transperce', perks: { 3: 'Élan : l’estocade repousse et touche plus loin', 5: 'Foudre d’aube : le javelot explose' }, ou: 'Vaincre le Gardien' },
];
const pc = (b, l) => Math.round((1 - b ** l) * 100);
export const ARMOR = [
  { id: 'casque', name: 'Casque', fx: l => `+${l * 12} de vie` }, { id: 'plastron', name: 'Plastron', fx: l => `−${pc(0.93, l)} % de dégâts subis` }, { id: 'bottes', name: 'Bottes', fx: l => `+${l * 8} d’endurance, +${l * 2} % de vitesse` },
  { id: 'gants', name: 'Gants', fx: l => `+${l * 4} % de dégâts` }, { id: 'cape', name: 'Cape', fx: l => `−${pc(0.92, l)} % d’endurance pour esquiver et planer` },
];
// Reliques : effets passifs, deux portées à la fois (trois en Nouvelle partie +)
export const RELIQUES = [
  { id: 'croc', name: 'Croc sanglant', t: 'Chaque ennemi vaincu près de vous rend 6 de vie.', c: '#ff6a6a' },
  { id: 'oeil', name: 'Œil du guetteur', t: 'Une chance sur dix d’infliger un coup critique.', c: '#ffd86a' },
  { id: 'plume', name: 'Plume de vent', t: 'Les esquives coûtent moitié moins d’endurance.', c: '#a8e8ff' },
  { id: 'ambre', name: 'Larme d’ambre', t: 'Les potions rendent 90 % de la vie.', c: '#ffb04a' },
  { id: 'epine', name: 'Écaille d’épines', t: 'Un ennemi qui vous frappe au corps à corps subit 35 dégâts.', c: '#a0d080' },
  { id: 'phenix', name: 'Cendre de phénix', t: 'Vous survivez à un coup mortel, une fois toutes les 3 minutes.', c: '#ff8a3a' },
  { id: 'sable', name: 'Sablier fêlé', t: 'Les pouvoirs des armes se rechargent 30 % plus vite.', c: '#e0c890' },
  { id: 'mineur', name: 'Lampe du mineur', t: 'Un fer noir de plus à chaque filon frappé.', c: '#8fc4ff' },
  { id: 'rage', name: 'Masque de rage', t: '+30 % de dégâts quand il vous reste moins de 40 % de vie.', c: '#ff5a8a' },
  { id: 'perle', name: 'Perle d’éclat', t: 'La vie revient deux fois plus tôt et plus vite.', c: '#d8c0ff' },
  { id: 'sceau', name: 'Sceau du Gardien', t: '12 % de dégâts subis en moins.', c: '#c0c8d8' },
  { id: 'chasse', name: 'Trophée de chasse', t: '+25 % de dégâts contre les élites, les capitaines et le Gardien.', c: '#e8a86a' },
];
// Butin propre aux colosses : jamais tiré au hasard
RELIQUES.push({ id: 'montagne', name: 'Cœur de la montagne', t: '+20 % de vie maximale, et les coups ordinaires ne vous font plus reculer.', c: '#c8b48a', col: 1 }, { id: 'mue', name: 'Mue du ver', t: 'Chaque esquive soulève un nuage de sable qui ralentit les ennemis proches.', c: '#e8b06a', col: 1 }, { id: 'voile', name: 'Voile d’Ilvane', t: 'Planer ne coûte plus d’endurance et va un quart plus vite.', c: '#a8e0ff', col: 1 }, { id: 'couronne', name: 'Couronne de la Reine', t: 'Vos coups critiques rendent 5 de vie, et vous en portez 8 % de plus.', c: '#9ae8ff', col: 1 }, { id: 'ecaille', name: 'Écaille de Morgane', t: 'Esquiver coûte deux fois moins d’endurance et rend 3 de vie.', c: '#5affe0', col: 1 });
// Vestiges des cinq donjons : acquis pour toujours, sans emplacement à occuper
export const VESTIGES = [
  { name: 'Ressort du beffroi', t: 'En planant, Ctrl vous relance vers le ciel, une fois par envol.', c: '#ffc070' },
  { name: 'Pas des feuilles mortes', t: 'Vous pouvez esquiver une fois en plein saut.', c: '#ff9448' },
  { name: 'Grappin de ronce', t: 'X lance une liane : elle vous tire vers une paroi, ou attire un ennemi léger.', c: '#9cf07a' },
  { name: 'Braise du roi', t: 'Vos esquives enflamment les ennemis que vous frôlez.', c: '#ffb454' },
  { name: 'Cœur de givre', t: 'Une parade ou une esquive au dernier instant gèle tout autour de vous.', c: '#a0d8ff' },
];
// Pouvoirs des trois gardiens de Nocterive, aux rangs 5 à 7
VESTIGES.push({ name: 'Lampe de Gobe-Lune', t: 'Lampe allumée (F), sa clarté brûle les ombres proches.', c: '#ffe28a' }, { name: 'Cœur de fonte', t: 'La lave ne vous brûle plus : elle vous soigne. Les explosions vous blessent moitié moins.', c: '#ff8a3a' }, { name: 'Spore légère', t: 'Un saut de plus en l’air.', c: '#ff9ae0' });
export const places = cycle => cycle > 0 ? 3 : 2;
// La grande forge du Bourg Gelé fait un prix : remise en cours, 1 partout ailleurs
let remise = 1; export const solder = v => { remise = v || 1; }; const rab = v => v && Math.max(1, Math.floor(v * remise));
export const cost = lv => ({ fer: rab(2 + 2 * lv), ess: rab(3 + 4 * lv), gem: rab(lv < 2 ? 0 : lv < 5 ? lv - 1 : 4) });
export const RES = { fer: ['Fer noir', '#8fc4ff'], ess: ['Essence', '#b48aff'], gem: ['Gemmes', '#ff6ad0'] };
export const power = lv => 1 + 0.2 * lv;
export const fresh = () => ({ own: [1, 0, 0, 0, 0, 0], lv: [0, 0, 0, 0, 0, 0], ar: [0, 0, 0, 0, 0], rel: [], eq: [], but: [], ves: [0, 0, 0, 0, 0, 0, 0, 0], inv: inventaire(), mets: [0, 0], eli: [0, 0], fer: 0, ess: 0, gem: 0, pot: 3, cur: 0 });
// Remet un équipement en ordre : anciennes sauvegardes, ou données reçues d'un autre PC (uniquement des nombres dans les bornes du jeu)
export function sain(g, cycle = 0) {
  const n = (v, b, d = 0) => Number.isFinite(+v) ? Math.max(0, Math.min(b, Math.floor(+v))) : d, l = (a, k, b) => Array.from({ length: k }, (_, i) => n(a?.[i], b)), ids = a => [...new Set((Array.isArray(a) ? a : []).filter(i => Number.isInteger(i) && i >= 0 && i < RELIQUES.length))], own = l(g?.own, 6, 1), rel = ids(g?.rel); own[0] = 1; const cur = n(g?.cur, 5);
  return { but: sainButin(g?.but), own, lv: l(g?.lv, 6, ABSLV), ves: l(g?.ves, 8, 1), inv: inventaire(g?.inv), mets: [n(g?.mets?.[0], PLATS.length - 1), n(g?.mets?.[1], DUREE_PLAT * 1.5)], eli: [n(g?.eli?.[0], ELIXIRS.length - 1), n(g?.eli?.[1], 7)], ar: l(g?.ar, 5, ABSLV), rel, eq: ids(g?.eq).filter(i => rel.includes(i)).slice(0, places(cycle)), fer: n(g?.fer, 9999), ess: n(g?.ess, 9999), gem: n(g?.gem, 9999), pot: n(g?.pot, 3, 3), cur: own[cur] ? cur : 0 };
}
export const can = (g, lv, max = MAXLV) => { const c = cost(lv); return lv < max && g.fer >= c.fer && g.ess >= c.ess && g.gem >= c.gem; };
export function upgrade(g, kind, i, max = MAXLV) { const a = kind === 'w' ? g.lv : g.ar; if (!can(g, a[i], max)) return false; const c = cost(a[i]); g.fer -= c.fer; g.ess -= c.ess; g.gem -= c.gem; a[i]++; return true; }
// Bastions des trois villages : composition de la garnison et capitaine
export const BASTIONS = [
  { arm: 1, cap: { name: 'Morvane, geôlier des Brumes', emis: 0x6affc0, rim: 0x0c4a38, hp: 1.15, scale: 1.08 }, foes: ['rodeur', 'rodeur', 'loup', 'loup'] },
  { arm: 2, cap: { name: 'Khar-Dûn, marcheur des Sables', emis: 0xffb02a, rim: 0x5a3408, hp: 1.7, scale: 1.16 }, foes: ['rodeur', 'rodeur', 'rodeur', 'sorcier', 'loup', 'loup'] },
  { arm: 3, cap: { name: 'Ysgrim, briseur de Glace', emis: 0x5ac8ff, rim: 0x103a5a, hp: 2, scale: 1.2 }, foes: ['rodeur', 'rodeur', 'sorcier', 'sorcier', 'loup', 'loup', 'loup'] },
];
