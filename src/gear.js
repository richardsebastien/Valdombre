// Équipement : armes, armures, coûts et effets des améliorations.
export const MAXLV = 5;
export const WEAPONS = [
  { id: 'arc', name: 'Arc de guet', color: 0x5ac8ff, lmb: 'Maintenir pour bander, relâcher pour tirer', rmb: 'Viser', perks: { 3: 'Corde vive : bande 35 % plus vite', 5: 'Trait perçant : traverse deux ennemis' } },
  { id: 'epee', name: 'Lame d’Aube', color: 0xffb84a, lmb: 'Enchaîner trois coups', rmb: 'Se garder ; juste avant l’impact : parade', perks: { 3: 'Soif de lumière : rend 5 % des dégâts en vie', 5: 'Croissant : le troisième coup projette une lame de lumière' } },
  { id: 'marteau', name: 'Brise-Roc', color: 0xff6a2a, lmb: 'Coup lourd qui étourdit', rmb: 'Séisme autour de vous', perks: { 3: 'Onde lourde : chaque coup frappe plus large', 5: 'Réplique : une seconde onde suit le séisme' } },
  { id: 'baton', name: 'Bâton d’Orage', color: 0x9aa4ff, lmb: 'Éclair qui rebondit', rmb: 'Nova de givre', perks: { 3: 'Fourche : deux rebonds de plus', 5: 'Grand froid : la nova frappe deux fois plus fort' } },
];
export const ARMOR = [
  { id: 'casque', name: 'Casque', fx: l => `+${l * 12} de vie` }, { id: 'plastron', name: 'Plastron', fx: l => `−${l * 7} % de dégâts subis` }, { id: 'bottes', name: 'Bottes', fx: l => `+${l * 8} d’endurance, +${l * 2} % de vitesse` },
];
export const cost = lv => ({ fer: 2 + 2 * lv, ess: 3 + 4 * lv, gem: lv < 2 ? 0 : lv - 1 });
export const RES = { fer: ['Fer noir', '#8fc4ff'], ess: ['Essence', '#b48aff'], gem: ['Gemmes', '#ff6ad0'] };
export const power = lv => 1 + 0.2 * lv;
export const fresh = () => ({ own: [1, 0, 0, 0], lv: [0, 0, 0, 0], ar: [0, 0, 0], fer: 0, ess: 0, gem: 0, pot: 3, cur: 0 });
export const can = (g, lv) => { const c = cost(lv); return lv < MAXLV && g.fer >= c.fer && g.ess >= c.ess && g.gem >= c.gem; };
export function upgrade(g, kind, i) { const a = kind === 'w' ? g.lv : g.ar; if (!can(g, a[i])) return false; const c = cost(a[i]); g.fer -= c.fer; g.ess -= c.ess; g.gem -= c.gem; a[i]++; return true; }
// Bastions des trois villages : composition de la garnison et capitaine
export const BASTIONS = [
  { arm: 1, cap: { name: 'Morvane, geôlier des Brumes', emis: 0x6affc0, rim: 0x0c4a38, hp: 1.15, scale: 1.08 }, foes: ['rodeur', 'rodeur', 'loup', 'loup'] },
  { arm: 2, cap: { name: 'Khar-Dûn, marcheur des Sables', emis: 0xffb02a, rim: 0x5a3408, hp: 1.7, scale: 1.16 }, foes: ['rodeur', 'rodeur', 'rodeur', 'sorcier', 'loup', 'loup'] },
  { arm: 3, cap: { name: 'Ysgrim, briseur de Glace', emis: 0x5ac8ff, rim: 0x103a5a, hp: 2, scale: 1.2 }, foes: ['rodeur', 'rodeur', 'sorcier', 'sorcier', 'loup', 'loup', 'loup'] },
];
