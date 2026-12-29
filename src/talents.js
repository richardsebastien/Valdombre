// Talents : trois voies, un point par niveau d'aventure. L'expérience et les rangs font partie de l'équipement (gear.xp, gear.tal).
export const NIVMAX = 30, VOIES = [
  { nom: 'Lame', c: '#ff9a6a', t: 'Frapper, parer, tenir.' }, { nom: 'Vent', c: '#8fe6ff', t: 'Courir, planer, tirer.' }, { nom: 'Lueur', c: '#d8b0ff', t: 'Soigner, éclairer, geler.' },
];
const pc = (n, k) => `${n * k} %`;
// [identifiant, nom, rangs, texte selon le rang]
export const TALENTS = [
  ['poigne', 'Poigne', 3, r => `+${pc(r, 5)} de dégâts au corps à corps.`], ['haleine', 'Second souffle', 3, r => `Chaque coup porté au corps à corps rend ${r + 1} d’endurance.`], ['contre', 'Riposte', 2, r => `+${pc(r, 25)} de dégâts pendant 3 s après une parade ou une esquive au dernier instant.`],
  ['garde', 'Garde ferme', 2, r => `La garde coûte ${pc(r, 30)} d’endurance en moins, la parade est plus facile, et vous subissez ${pc(r, 4)} de dégâts en moins.`], ['moisson', 'Moisson', 2, r => `Chaque ennemi vaincu rend ${r * 3} de vie.`], ['danse', 'Danse des lames', 1, () => 'Après une parade ou une esquive au dernier instant, votre prochain coup au corps à corps frappe deux fois plus fort.'],
  ['oeil', 'Œil vif', 3, r => `+${pc(r, 5)} de dégâts à l’arc.`], ['pied', 'Pied léger', 3, r => `${pc(r, 6)} d’endurance dépensée en moins.`], ['corde', 'Corde souple', 2, r => `L’arc se bande ${pc(r, 12)} plus vite.`],
  ['arriere', 'Vent arrière', 2, r => `Vous courez ${pc(r, 4)} plus vite, et votre cerf aussi.`], ['mouvement', 'Tir en mouvement', 2, r => `En l’air ou en selle, vos flèches infligent ${pc(r, 15)} de dégâts en plus.`], ['contretemps', 'Contretemps', 1, () => 'Une esquive au dernier instant rend toute votre endurance, et votre prochaine flèche part chargée à fond.'],
  ['etincelle', 'Étincelle', 3, r => `+${pc(r, 6)} de dégâts au bâton, et les pouvoirs de toutes les armes se rechargent ${pc(r, 5)} plus vite.`], ['fioles', 'Fioles généreuses', 3, r => `Les potions et le Baume de lune rendent ${pc(r, 8)} de vie en plus.`], ['veilleur', 'Sang de veilleur', 2, r => `Hors combat, la vie revient ${r * 2} s plus tôt.`],
  ['partage', 'Partage', 2, r => `Quand vous buvez une potion, vos alliés à moins de 15 m regagnent ${pc(r, 15)} de leur vie. En solo, vous frappez ${pc(r, 10)} plus fort pendant 6 s.`], ['halo', 'Halo', 2, r => `Nova de givre et séisme portent ${pc(r, 15)} plus loin.`], ['seconde', 'Seconde lueur', 1, () => 'Un coup mortel vous laisse 35 % de votre vie et gèle tout autour de vous. Se recharge en 5 minutes.'],
].map(([id, nom, max, t], i) => ({ id, nom, max, t, i, v: i / 6 | 0, seuil: [0, 0, 3, 3, 6, 9][i % 6] }));
const RANG = Object.fromEntries(TALENTS.map(t => [t.id, t.i]));
export const rangDe = (g, id) => g.tal?.[RANG[id]] || 0;
export const vides = () => TALENTS.map(() => 0);
// Expérience qu'il faut en tout pour atteindre un niveau : 60, puis 20 de plus à chaque fois
export const seuilNiveau = n => 60 * n + 10 * n * (n - 1);
export const niveau = xp => { let n = 0; while (n < NIVMAX && xp >= seuilNiveau(n + 1)) n++; return n; };
export const depenses = l => l.reduce((a, b) => a + b, 0), libres = g => niveau(g.xp) - depenses(g.tal);
export const dansVoie = (l, v) => l.reduce((a, r, i) => a + ((i / 6 | 0) === v ? r : 0), 0);
export const peut = (g, i) => { const T = TALENTS[i]; return !!T && libres(g) > 0 && g.tal[i] < T.max && dansVoie(g.tal, T.v) >= T.seuil; };
export function apprendre(g, i) { if (!peut(g, i)) return false; g.tal[i]++; return true; }
// Données d'une sauvegarde ou d'un autre PC : seulement des rangs possibles, et pas plus de points que n'en donne le niveau
export function talentsSains(l, xp) { const o = TALENTS.map((T, i) => Math.max(0, Math.min(T.max, Math.floor(+l?.[i]) || 0))), n = niveau(xp); if (depenses(o) > n || TALENTS.some(T => o[T.i] && dansVoie(o.slice(0, T.i), T.v) < T.seuil)) return vides(); return o; }
// Ce que rapporte chaque fait d'armes ; les ennemis valent le double de leur essence
export const XP = { phare: 60, village: 60, gardien: 160, donjon: 90, colosse: 110, brasier: 40, sceau: 110, reine: 220, quete: 30, camp: 15, imprevu: 20, contrat: 15, batir: 12, souvenir: 10 };
// Parties commencées avant les talents : l'expérience est estimée d'après ce qui a été accompli
export function xpAncienne(d, gear) {
  const s = a => (Array.isArray(a) ? a : []).reduce((n, v) => n + (+v ? 1 : 0), 0), b = v => { let n = 0, q = Math.max(0, +v || 0) | 0; while (q) { n += q & 1; q >>= 1; } return n; }, a = d?.a2 || {}, k = 1 + (+d?.cycle || 0);
  return Math.round(Math.min(2500, (+d?.kills || 0) * 4) + k * ((s(d?.lit)) * XP.phare + s(d?.bast) * XP.village + (d?.bossDone ? XP.gardien : 0)) + s(gear?.ves) * XP.donjon + b(a.br) * XP.brasier + b(a.sc) * XP.sceau + (a.fin ? XP.reine : 0) + (Array.isArray(d?.quetes) ? d.quetes.filter(q => +q?.[0] === 99).length : 0) * XP.quete);
}
// Effets chiffrés, au format des armes enchantées
export const effetsTalents = (g, w) => { const r = id => rangDe(g, id), l = []; const p = (k, v) => v && l.push([k, v]); p('riposte', r('contre') * 25); p('arm', r('garde') * 4); p('soin', r('moisson') * 3); p('end', r('pied') * 6); p('vit', r('arriere') * 4); p('rech', r('etincelle') * 5); if (w === 0) p('cad', r('corde') * 12); return l; };
