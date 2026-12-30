# Valdombre

Jeu d'exploration et de combat à la première personne, dans une île ouverte de 4 km sur 4.

**Jouer :** lancer `Valdombre/Valdombre.exe`.

## Modifier le jeu
- `npm install` puis `npm start` : compile et lance
- `npm run dist` : recrée le dossier `Valdombre/` (supprimer l'ancien avant)
- `npm run site` : recrée le ZIP et `site/version.json`, lus par la mise à jour intégrée (après `npm run dist`). La page du site renvoie au Microsoft Store
- `npm run store` : crée le paquet MSIX pour le Microsoft Store dans `store/sortie/` (après `npm run dist`), sans rien envoyer ; voir `store/GUIDE.md`
- `npm run models` : recalcule les créatures et les armes (`assets/models.bin`) après une modification de `src/sculpt.js` ou `src/sculpt2.js` ; ajouter leurs noms après `--` pour ne refaire que ceux-là

## Publier une version
1. Augmenter `version` dans `package.json`.
2. Envoyer sur la branche `main` : `git push`.

GitHub compile le jeu, crée la Release avec le ZIP et met le site à jour (`.github/workflows/publier.yml`). Sans changement de version, seul le site est mis à jour.

Les joueurs qui ont la version 2.1.0 ou plus récente voient la nouvelle version dans le menu du jeu et l'installent d'un clic. Le jeu lit `version.json` sur le site, créé par `npm run site`, et interroge GitHub en secours. Pour que cela marche, garder le nom `Valdombre-x.y.z-windows.zip` et le dossier `Valdombre/` dans l'archive.

## Organisation
| Fichier | Contenu |
|---|---|
| `src/world.js` | relief, biomes, emplacement des lieux |
| `src/gfx.js` | rendu : ombres, occlusion, eau et reflets, brume, halo, résolution dynamique |
| `src/render.js`, `src/textures.js` | terrain, ciel, météo ; matières calculées au lancement |
| `src/flora.js`, `src/plantes.js` | arbres, rochers, herbe ; fleurs, plantes basses et débris du sol |
| `src/places.js` | constructions et collisions |
| `src/lieux.js`, `src/carte.js`, `tools/carte.js` | petits lieux, sentiers, lanternes, habitants ; leur emplacement figé et son générateur (`npm run carte`) |
| `src/quetes.js`, `src/aventure.js` | quêtes secondaires : textes et étapes ; déroulement, camps d'ombres, bénédictions, urnes |
| `src/player.js` | déplacements, armes, esquive, parade, planeur |
| `src/faille.js` | la Faille : plan des étages tiré d'une graine, décors, salles, butin ; l'espace souterrain est au large, à x > 4000 |
| `src/donjons.js`, `src/miroirs.js` | les sept donjons : plans, énigmes, pièges, mobilier, entrées sur l'île ; tracé des rayons de miroirs. Les murs, herses et combats viennent de `faille.js` |
| `src/colosses.js` | Ormak, Sahr, Ilvane et Morgane : trajets, actions, points faibles, retour après leur chute |
| `src/acte2.js`, `src/carte2.js` | Nocterive : bateau et traversée, Port-Brume, brasiers, sanctuaires, Citadelle, combats de l'acte II ; tracé figé de ses sentiers. L'île occupe z < `MER` dans les mêmes coordonnées que la première ; son relief et ses biomes sont dans `src/world.js` |
| `src/port.js`, `src/brisants.js`, `src/fragments.js` | chantiers de Port-Brume ; récif et harpons de Morgane ; souvenirs de la veilleuse |
| `src/commandes.js` | clavier, souris et manette : actions, touches au choix, parcours des menus. Le reste du jeu ne connaît que le nom des actions |
| `src/photo.js` | mode photo |
| `src/recoltes.js`, `src/peche.js` | plantes, bois et pierre à ramasser, plats et élixirs ; pêche et espèces de poissons |
| `src/talents.js`, `src/monture.js` | voies, niveaux et expérience ; cerf de brume, sa quête et son allure |
| `src/marche.js`, `src/signaux.js`, `src/apparences.js` | Marche des Ombres ; roue de signaux et bilan de combat ; tenues, écharpes et robes |
| `src/villages.js` | villages à rebâtir : chantiers, bâtiments, habitants. Leurs terrains sont fixés dans `CHANTIERS` (`src/world.js`) |
| `src/imprevus.js` | événements imprévus : tirage par l'hôte, déroulement, récompenses |
| `src/parties.js` | emplacements de sauvegarde, en solo et pour les parties hébergées : clés, liste, résumé |
| `src/nouveautes.js` | notes de version du menu : ajouter une entrée en tête à chaque version |
| `src/effets.js` | effets des armes enchantées et des pouvoirs, tirages, raretés |
| `src/reperes.js` | mini-carte, repères et leur suivi |
| `src/gear.js` | armes, armure, reliques, vestiges, coûts, garnisons des villages |
| `src/defis.js` | vagues et règles de l'arène, contrats, succès |
| `src/foes.js`, `src/entities.js` | ennemis et Gardien ; projectiles, dégâts, butin |
| `src/sculpt.js`, `src/sculpt2.js`, `src/sculpt3.js`, `src/sculpt4.js`, `src/sculpt5.js`, `src/creatures.js`, `src/vfx.js` | sculpture des modèles, squelettes, effets |
| `src/tuto.js` | tutoriel |
| `src/musique.js` | thèmes des régions et des combats : accords, mélodies, instruments |
| `src/fauna.js`, `src/audio.js`, `src/ui.js` | animaux, son (bruitages enregistrés, musique générée), interface |
| `assets/sons.bin`, `tools/sons.js` | banque de bruitages et son générateur (`npm run sons -- <dossier>`) ; provenance dans `assets/SONS.md` |
| `app/maj.js`, `app/preload.js`, `src/maj.js` | mise à jour intégrée : téléchargement vérifié, installation, retour arrière ; encart du menu |
| `app/boutique.js`, `tools/store.js`, `tools/msix.ps1`, `store/` | version du Microsoft Store : reprise des parties du ZIP, assemblage du paquet ; guide, essais, politique de confidentialité et identité d'exemple |
| `assets/logo.svg`, `assets/valdombre.ico` | logo ; `tools/dist.js` place l'icône et le nom du jeu dans `Valdombre.exe` |
| `src/net.js`, `src/coop.js`, `src/allies.js` | coopération : liaison par code, synchronisation, avatars. L'hôte décide des ennemis et du monde ; chaque PC juge les coups reçus par son joueur |
| `src/main.js` | boucle de jeu, ambiance de combat, progression, sauvegarde |
| `assets/`, `tools/models.js`, `tools/foliage.js`, `tools/feuillage.js` | modèles et feuillages précalculés, et leurs générateurs |

F3 affiche les images par seconde, F12 les outils de développement.
