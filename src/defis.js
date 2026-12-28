// Ce qui se renouvelle : vagues de l'arène, règles du jour, contrats. Et les succès du joueur.
import { rng } from './world.js';
const pris = (l, r = Math.random) => l[r() * l.length | 0], ent = (a, b, r = Math.random) => a + (r() * (b - a + 1) | 0);

// ---------------------------------------------------------------- Arène
export const REGLES = {
  meute: ['Meute', 'Rien que des loups, et beaucoup.'], colosses: ['Colosses', 'Les brutes arrivent dès la vague 2.'], verre: ['Verre', 'Tous les dégâts sont doublés, les vôtres comme les leurs.'], sec: ['À sec', 'Aucune potion.'],
  vif: ['Frénésie', 'Tous les ennemis sont véloces.'], braise: ['Brasier', 'Tous les ennemis explosent en tombant.'], nuit: ['Nuit noire', 'Le combat se livre à minuit.'], lourd: ['Poids lourd', 'Les ennemis ont moitié plus de vie.'],
};
const CONFLIT = [['meute', 'colosses'], ['vif', 'braise']];
export const jourDe = (d = new Date()) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
export function reglesDuJour(j) { const r = rng(j), k = Object.keys(REGLES); for (;;) { const a = pris(k, r), b = pris(k, r); if (a !== b && !CONFLIT.some(c => c.includes(a) && c.includes(b))) return [a, b]; } }
const PRIX = { loup: 1, rodeur: 1.25, sorcier: 1.7, brute: 4.2, archer: 1.6, araignee: 1.9, spectre: 2, garde: 2.4, golem: 4.8, crane: 0.9 };
export const POINTS = { loup: 60, rodeur: 100, sorcier: 130, brute: 320, archer: 130, araignee: 140, spectre: 150, garde: 180, golem: 380, crane: 60 };
export const CHEFS = ['Vorn le Balafré', 'Ysolde aux Cendres', 'Grimmar', 'La Veuve grise', 'Oskarn Brise-Côtes', 'Maelis sans Visage', 'Croc-Noir', 'Hedwen le Muet', 'Tharg le Vorace', 'L’Écorcheur', 'Sivane des Brumes', 'Korr Deux-Cornes', 'Nerys la Pâle', 'Vieux Rancœur', 'Fenwick le Pendu', 'Ombre-Longue'];
export function vague(v, R) {
  const l = [], force = { hp: (1 + 0.085 * (v - 1)) * (R.includes('lourd') ? 1.5 : 1), dmg: 1 + 0.045 * (v - 1), alert: true }, af = () => R.includes('vif') ? 'vif' : R.includes('braise') ? 'braise' : Math.random() < Math.min(0.45, (v - 4) * 0.05) ? pris(['vif', 'roc', 'vivace', 'braise']) : undefined;
  let b = 2.6 + v * 1.4; while (b > 0.8 && l.length < 12) { const k = R.includes('meute') ? 'loup' : pris(['loup', 'rodeur', 'rodeur', ...(v > 2 ? ['sorcier', 'archer', 'crane'] : []), ...(v > 4 ? ['araignee', 'garde'] : []), ...(v > 6 ? ['spectre', 'golem'] : []), ...(v > 3 || R.includes('colosses') && v > 1 ? R.includes('colosses') ? ['brute', 'brute', 'brute'] : ['brute'] : [])]); if (PRIX[k] > b + 1) { b -= 0.4; continue; } b -= PRIX[k]; l.push([k, { ...force, af: af() }]); }
  if (v % 5 === 0) l.push([R.includes('meute') ? 'loup' : 'brute', { ...force, hp: force.hp * (R.includes('meute') ? 5 : 1.2), af: pris(['vif', 'roc', 'vivace', 'braise']), scale: 1.25, name: `${pris(CHEFS)}, champion de l’arène` }]); return l;
}
export const gains = v => ({ ess: v * 4, fer: v, gem: Math.floor(v / 2) });
export const PALIERS = [5, 10, 15, 20]; // une relique à chaque palier, une fois par partie

// ---------------------------------------------------------------- Contrats
const PLURIEL = { loup: 'loups', rodeur: 'rôdeurs', sorcier: 'sorciers', brute: 'brutes', archer: 'archers d’ombre', araignee: 'araignées', garde: 'gardes de fer' }, GENRES = Object.keys(PLURIEL), TYPES = ['chasse', 'mine', 'parade', 'critique', 'elite', 'arene', 'traque'];
export function contrat(place, { own, cycle, repaires, autres = [] }) {
  const k = 1 + 0.4 * cycle, g = (ess, fer, gem) => ({ ess: Math.round(ess * k), fer: Math.round(fer * k), gem }); if (place === 0) { const evite = autres.map(c => c.i); let i; do i = ent(0, repaires - 1); while (repaires > 3 && evite.includes(i)); return { t: 'traque', i, m: ent(0, CHEFS.length - 1), k: ent(0, 6), n: 1, f: 0, g: g(14, 5, 3) }; }
  const l = ['chasse', 'chasse', 'mine', 'critique', 'arene', ...(own[1] ? ['parade'] : []), ...(cycle ? ['elite', 'elite'] : [])].filter(t => !autres.some(c => c.t === t)), t = pris(l);
  if (t === 'chasse') { const q = ent(0, 6), n = [8, 8, 5, 2, 5, 5, 4][q] + ent(0, 2); return { t, k: q, n, f: 0, g: g(8 + n, 2, 1) }; } if (t === 'mine') return { t, n: 6 + ent(0, 2) * 3, f: 0, g: g(10, 4, 1) }; if (t === 'critique') return { t, n: 12 + ent(0, 2) * 4, f: 0, g: g(12, 2, 1) }; if (t === 'parade') return { t, n: 4 + ent(0, 2) * 2, f: 0, g: g(12, 2, 2) }; if (t === 'elite') return { t, n: 2 + ent(0, 2), f: 0, g: g(14, 4, 2) }; return { t: 'arene', n: 4 + ent(0, 3), f: 0, g: g(12, 3, 2) };
}
export function contratsSains(l, ctx) { const n = (v, b) => Number.isFinite(+v) ? Math.max(0, Math.min(b, Math.floor(+v))) : 0, o = []; for (let i = 0; i < 3; i++) { const c = l?.[i]; o.push(c && TYPES.includes(c.t) && (i === 0) === (c.t === 'traque') ? { t: c.t, k: n(c.k, 6), i: n(c.i, ctx.repaires - 1), m: n(c.m, CHEFS.length - 1), n: Math.max(1, n(c.n, 40)), f: n(c.f, 40), g: { ess: n(c.g?.ess, 200), fer: n(c.g?.fer, 60), gem: n(c.g?.gem, 9) } } : contrat(i, { ...ctx, autres: o })); } return o; }
export const texte = c => ({ traque: ['Traque : ' + CHEFS[c.m], 'Un chef d’élite et ses gardes. Son repaire est marqué sur la carte.'], chasse: [`Vaincre ${c.n} ${PLURIEL[GENRES[c.k]]}`, 'Seul ou avec vos alliés, près de vous.'], mine: [`Extraire ${c.n} fer noir`, 'Aux filons bleutés de l’île.'], parade: [`Parer ${c.n} coups`, 'À l’épée, clic droit juste avant l’impact.'], critique: [`Placer ${c.n} coups critiques`, 'Visez la tête à l’arc, ou prenez les Crocs.'], elite: [`Vaincre ${c.n} élites`, 'Ils brillent d’une couleur inhabituelle.'], arene: [`Terminer la vague ${c.n} de l’arène`, 'Au nord-est du premier camp.'] })[c.t];
export const genre = k => GENRES[k];

// ---------------------------------------------------------------- Succès et records du joueur, communs au solo et à la coopération
const CLE = 'valdombre.profil', VIDE = { kills: 0, elites: 0, chefs: 0, contrats: 0, parades: 0, phares: 0, villages: 0, gardien: 0, cycle: 0, vague: 0, score: 0, scoreJour: 0, jour: 0, jours: 0, reliques: 0, armes: 1, forge: 0, eclats: 0, quetes: 0, ombres: 0, steles: 0, poings: 0, profondeur: 0, salles: 0, gardiens: 0, trouvailles: 0, remontees: 0, pouvoirs: 0, releves: 0, coop: 0, ok: {} };
export const profil = (() => { try { return { ...VIDE, ...JSON.parse(localStorage.getItem(CLE)) }; } catch { return { ...VIDE }; } })();
export const SUCCES = [
  ['lueur', 'Première lueur', 'Rallumer un phare', 'phares', 1], ['aube', 'L’aube revient', 'Rallumer les cinq phares', 'phares', 5], ['libre', 'Libérateur', 'Libérer les trois villages', 'villages', 3], ['gardien', 'Tombeur de Gardien', 'Vaincre le Gardien', 'gardien', 1], ['cycle1', 'Encore une fois', 'Commencer une Nouvelle partie +', 'cycle', 1], ['cycle3', 'Sans fin', 'Atteindre le troisième cycle', 'cycle', 3],
  ['kills', 'Chasseur d’ombres', 'Vaincre 300 ennemis', 'kills', 300], ['elites', 'Hors du commun', 'Vaincre 20 élites', 'elites', 20], ['chef', 'Première prime', 'Vaincre un chef traqué', 'chefs', 1], ['chefs', 'Chasseur de primes', 'Vaincre 10 chefs traqués', 'chefs', 10], ['contrats', 'Parole tenue', 'Remplir 15 contrats', 'contrats', 15], ['parades', 'Mur d’acier', 'Parer 30 coups', 'parades', 30],
  ['v5', 'Entrée en piste', 'Terminer la vague 5 de l’arène', 'vague', 5], ['v10', 'Champion', 'Terminer la vague 10 de l’arène', 'vague', 10], ['v20', 'Légende de l’arène', 'Terminer la vague 20 de l’arène', 'vague', 20], ['score', 'Cinq chiffres', 'Marquer 20 000 points à l’arène', 'score', 20000], ['jours', 'Assidu', 'Réussir cinq défis du jour', 'jours', 5],
  ['reliques', 'Collectionneur', 'Posséder 6 reliques', 'reliques', 6], ['reliquaire', 'Reliquaire', 'Posséder les 12 reliques', 'reliques', 12], ['armes', 'Arsenal', 'Posséder les six armes', 'armes', 6], ['forge', 'Maître forgeron', 'Porter une arme au niveau 5', 'forge', 5], ['eclats', 'Pleine lumière', 'Trouver les 60 éclats', 'eclats', 60], ['amis', 'À plusieurs', 'Rallumer un phare en coopération', 'coop', 1], ['releve', 'Main tendue', 'Relever trois alliés', 'releves', 3],
  ['quete5', 'Voisinage', 'Accomplir 5 quêtes', 'quetes', 5], ['quete15', 'Ami de l’île', 'Accomplir 15 quêtes', 'quetes', 15], ['ombres', 'Grand ménage', 'Détruire 10 camps d’ombres', 'ombres', 10], ['steles', 'Mémoire des pierres', 'Lire les 18 stèles', 'steles', 18], ['poings', 'Poings de fer', 'Toucher 100 ennemis au poing', 'poings', 100],
  ['faille3', 'Premier vertige', 'Atteindre la profondeur 3 de la Faille', 'profondeur', 3], ['faille7', 'Sous les racines', 'Atteindre la profondeur 7', 'profondeur', 7], ['faille13', 'Au-delà du Brasier', 'Atteindre la profondeur 13', 'profondeur', 13], ['faille25', 'Sans fond', 'Atteindre la profondeur 25', 'profondeur', 25], ['salles', 'Maître des lieux', 'Vaincre 50 salles de la Faille', 'salles', 50], ['trones', 'Briseur de trônes', 'Vaincre 8 gardiens de la Faille', 'gardiens', 8], ['armurier', 'Armurier', 'Trouver 25 armes enchantées', 'trouvailles', 25],
];
let suivi = 0;
// Ajoute à un compteur (ou retient le maximum), puis renvoie les succès débloqués
export function noter(cle, v = 1, max = false) { const a = profil[cle] || 0; profil[cle] = max ? Math.max(a, v) : a + v; if (profil[cle] === a) return []; const n = SUCCES.filter(s => s[3] === cle && !profil.ok[s[0]] && profil[cle] >= s[4]); for (const s of n) profil.ok[s[0]] = 1; clearTimeout(suivi); if (n.length) garder(); else suivi = setTimeout(garder, 3000); return n; }
export function garder() { try { localStorage.setItem(CLE, JSON.stringify(profil)); } catch { } }
