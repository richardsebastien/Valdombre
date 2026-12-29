// La Marche des Ombres : douze grands adversaires à la suite, dans l'arène. Données et calculs ; le déroulement est dans main.js, avec celui de l'arène.
import { PV } from './foes.js';
// [genre, nom, taille, force, lueur, pourtour]
export const MARCHE = [
  ['garde', 'Le Roi Creux', 1.7, 1, 0xff5a48, 0x5a1410], ['automate', 'L’Horloger', 1.28, 0.95, 0xffa040, 0x4a2c08], ['crapaud', 'Gobe-Lune', 1.3, 0.95, 0xffe28a, 0x3a4a1c], ['faucheur', 'Le Fossoyeur', 1.38, 1, 0xffa038, 0x5a2408],
  ['sylve', 'Vieille-Écorce', 1.28, 0.95, 0x9dff5a, 0x1c3a10], ['fondeur', 'Le Maître-Fondeur', 1.2, 1, 0xff6a1a, 0x5a2408], ['grandcerf', 'Le Grand Cerf de givre', 1.32, 1, 0x9adcff, 0x2a5a90], ['mere', 'La Mère-Spore', 1.15, 1, 0xff7ad8, 0x5a1c4a],
  ['pharaon', 'Le Roi ensablé', 1.5, 1, 0xffc040, 0x5a3a08], ['noctuelle', 'La grande Noctuelle', 1.4, 1, 0xb08aff, 0x3a2a6a], ['forgeronne', 'Keravel, la Première Forge', 1.2, 1.05, 0xff7a22, 0x5a2006], ['reine', 'La Reine Éteinte', 1.25, 1.05, 0x7ae0ff, 0x24508a] ];
export const OR = 480, ARGENT = 720; // secondes
export const medaille = t => t <= OR ? ['Or', '#ffd860'] : t <= ARGENT ? ['Argent', '#d8e0e8'] : ['Bronze', '#d89a60'];
export const chrono = t => { const s = Math.max(0, Math.floor(t)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
// Vie visée, indépendante des phares rallumés : le même défi pour tous, plus dur à chaque Nouvelle partie +
export function adversaire(i, cycle) { const [k, name, scale, dmg, emis, rim] = MARCHE[i], nv = 5 + 4 * cycle; return [k, { name, scale, dmg, emis, rim, nv, alert: true, fixe: 1, hp: (3000 + 280 * i) / (PV(k) * 2.2) }]; }
export const PALIERS2 = [[3, 'Trois adversaires : 40 essences, 12 fers noirs et 5 gemmes'], [6, 'Six adversaires : une relique'], [9, 'Neuf adversaires : une arme enchantée de grande qualité'], [12, 'La Marche entière : une arme légendaire et 20 gemmes']];
export const gainsMarche = n => ({ ess: n * 7, fer: n * 2, gem: Math.floor(n / 2) });
