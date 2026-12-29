// Apparences : tenue, écharpe et robe du cerf. Le choix suit le joueur d'une partie à l'autre, comme ses succès.
import { profil, garder, SUCCES } from './defis.js';
// [nom, teinte ou lueur, lueur du cerf, succès qui la débloque]
export const TENUES = [['Voyageur', 0xffffff], ['Lichen', 0xb4e08a, 0, 'quete5'], ['Rouille', 0xff9a6a, 0, 'elites'], ['Givre', 0xb8dcff, 0, 'faille7'], ['Ambre', 0xffd070, 0, 'eclats'], ['Pourpre', 0xe08ac0, 0, 'contrats'], ['Suie', 0x5a5a66, 0, 'v10'], ['Lagon', 0x6ae0d8, 0, 'noc1'], ['Deuil de la Reine', 0x8a7ae0, 0, 'reine'], ['Manteau d’ombre', 0x3a3446, 0, 'marche']];
export const ECHARPES = [['Couleur du joueur', 0], ['Braise', 0xff6a2a, 0, 'brasier9'], ['Lune', 0xd8e8ff, 0, 'peche10'], ['Sève', 0x7dff7a, 0, 'quete15'], ['Aube', 0xffd860, 0, 'gardien'], ['Rose des sels', 0xff8ac0, 0, 'plats'], ['Abysse', 0x3ad8c8, 0, 'leviathan'], ['Améthyste', 0xb07aff, 0, 'donjon7']];
export const ROBES = [['Brume', 0xffffff, 0x9affe0], ['Crépuscule', 0xd0a8c8, 0xffa0e0, 'cerf'], ['Neige', 0xf4f8ff, 0xa8d8ff, 'donjon5'], ['Ambre', 0xe0b070, 0xffc060, 'imprevus'], ['Nuit', 0x4a5070, 0x7a9aff, 'faille13'], ['Mousse', 0x90b070, 0xc0ff70, 'ombres'], ['Cendre vive', 0x5a4a48, 0xff6a2a, 'marche'], ['Aurore', 0xb8f0e0, 0x70ffb0, 'fragments']];
export const RAYONS = [['Tenue', TENUES], ['Écharpe', ECHARPES], ['Robe du cerf', ROBES]];
export const acquise = (r, i) => { const s = RAYONS[r]?.[1][i]?.[3]; return !!RAYONS[r]?.[1][i] && (!s || !!profil.ok[s]); };
export const condition = (r, i) => { const s = SUCCES.find(q => q[0] === RAYONS[r][1][i][3]); return s ? `${s[1]} : ${s[2][0].toLowerCase()}${s[2].slice(1)}` : ''; };
export const mienne = () => { const l = Array.isArray(profil.look) ? profil.look : []; return RAYONS.map((_, r) => acquise(r, l[r]) ? l[r] : 0); };
export function choisir(r, i) { if (!acquise(r, i)) return false; const l = mienne(); l[r] = i; profil.look = l; garder(); return true; }
// Sur le réseau, un seul nombre
export const coder = l => l[0] + l[1] * 16 + l[2] * 256;
export const lire = n => RAYONS.map(([, L], r) => { const i = Math.floor((+n || 0) / 16 ** r) % 16; return L[i] ? i : 0; });
