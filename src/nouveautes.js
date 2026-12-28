// Notes de version affichées dans le menu. Ajouter la version à publier en tête de liste.
import { version } from '../package.json';
import { $, el } from './ui.js';
export const NOTES = [
  ['2.9.0', 'Parties, sons et animations', ['Cinq emplacements de sauvegarde en solo, et cinq pour les parties que vous hébergez. Votre partie actuelle est dans le premier.', 'Un bouton pour revenir au menu principal. La mise à jour s’y cherche et s’y télécharge, puis le jeu redémarre seul.', 'Corrigé : quitter le jeu pendant une partie à plusieurs pouvait remplacer la partie solo.', 'Corrigé : après un changement de fenêtre, il fallait appuyer plusieurs fois sur Échap pour fermer le menu.', 'À plusieurs, on n’entend plus les combats des alliés partis au loin : ni la musique, ni le Gardien, ni ses secousses et ses éclairs.', 'La musique de combat monte et s’éteint en douceur. Le vent, la mer et le feu suivent mieux la distance et l’altitude.', 'On voit ses alliés pêcher, boire, bander leur arc et se hisser à la liane.', 'Les ennemis tombent dans le sens du coup ; les bêtes se couchent sur le flanc.', 'La voile reste ouverte à la sortie d’un courant, et l’arc ne tire plus seul au retour d’un menu.', 'Corrigé : les arbres et rochers criblés de trous à moyenne distance, et le décor proche qui changeait à l’ouverture d’un menu.', 'Souterrains : la pierre suit les plateformes, la Source a retrouvé son eau, les lumières ne flottent plus.', 'Les nouveautés de chaque version se lisent ici, dans le menu.']],
  ['2.8.0', 'Villages, pêche et imprévus', ['Trois villages à rebâtir : auberge, marché, herboristerie, grande forge, tour de guet, et des habitants qui reviennent.', 'Plantes, bois et pierre à récolter ; treize poissons à pêcher.', 'Neuf plats et six élixirs à préparer. B boit l’élixir emporté.', 'Sept événements imprévus : étoile tombée, colporteuse, brèche, cerf d’or, lune rouge, banc de poissons et assaut.', 'Quatre quêtes secondaires et huit succès de plus.', 'Corrigé : un colosse abattu ne renaît plus à chaque relance du jeu.']],
  ['2.7.0', 'Donjons et colosses', ['Cinq donjons, un par région, avec leurs énigmes, leurs pièges et leur gardien.', 'Trois colosses parcourent l’île : Ormak, Sahr et Ilvane.', 'Cinq vestiges permanents, dont le grappin (X).']],
  ['2.6.0', 'La Faille', ['Un donjon tiré au sort à chaque descente, avec un pouvoir à choisir après chaque salle.', 'Six nouveaux ennemis : archer d’ombre, araignée, spectre, golem, garde et crâne.', 'Armes enchantées, à relancer ou à briser à la forge.', 'Mini-carte, et repères à suivre de loin, partagés à plusieurs.']],
  ['2.5.0', 'Sons et nature', ['Bruitages et ambiances refaits à partir d’enregistrements.', 'Textures deux fois plus fines en qualité Haute et Ultra.', 'Feuillages, herbe, fleurs et roseaux plus détaillés.']],
  ['2.4.0', 'Quêtes et sentiers', ['Quinze quêtes secondaires, données par les habitants des haltes.', 'Des sentiers et de petits lieux entre les régions.', 'Un coup de poing pour repousser l’ennemi trop proche.', 'Corrigé : le scintillement de l’herbe au bas de l’écran.']],
  ['2.3.0', 'Après le Gardien', ['Nouvelle partie + : vous gardez votre équipement, les ennemis se renforcent.', 'Arène des Ombres : vagues sans fin et défi du jour.', 'Contrats, chefs traqués, journal et succès.', 'Crocs jumeaux, Lance du Phare, gants, cape et reliques.']],
  ['2.2.1', 'Mises à jour plus fiables', ['La recherche de mise à jour passe par le site du jeu.']],
  ['2.2.0', 'À plusieurs', ['Coopération jusqu’à quatre joueurs, avec un code à partager.', 'On relève un allié à terre ; chacun a son propre butin.', 'Une sauvegarde à part de la partie solo.']],
  ['2.1.1', 'Logo', ['Le logo du jeu apparaît sur l’exécutable.']],
  ['2.1.0', 'Mise à jour depuis le menu', ['Le jeu se met à jour seul, sans repasser par le site.']],
  ['2.0.0', 'Nouveau rendu', ['Graphismes refaits, pensés pour la 4K.', 'Ennemis animés, capitaines, et un Gardien en trois phases.', 'Trois armes à conquérir, forge, armure, esquive, parade et potions.', 'Un tutoriel que l’on peut passer.']],
  ['1.0.0', 'Première version', ['Une île, cinq phares à rallumer et un Gardien au sommet.']],
];
const VU = 'valdombre.notes';
// ouvrir : montre le volet. Il s'ouvre de lui-même une fois après une mise à jour, jamais à la toute première partie.
export function initNotes({ ouvrir, ancien }) {
  const B = $('notesl'), vue = localStorage.getItem(VU), neuf = vue !== version && (vue || ancien);
  NOTES.forEach(([v, titre, l], i) => { const d = document.createElement('details'), s = document.createElement('summary'), u = document.createElement('ul'); d.open = !i; s.append(el('b', '', v), el('span', '', titre)); if (v === version) s.append(el('i', '', 'installée')); for (const t of l) u.append(el('li', '', t)); d.append(s, u); B.append(d); });
  localStorage.setItem(VU, version); if (neuf) ouvrir();
}
