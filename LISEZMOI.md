# Valdombre

Jeu d'exploration et de combat à la première personne, dans une île ouverte de 4 km sur 4.

**Jouer :** lancer `Valdombre/Valdombre.exe`.

## Modifier le jeu
- `npm install` puis `npm start` : compile et lance
- `npm run dist` : recrée le dossier `Valdombre/` (supprimer l'ancien avant)
- `npm run site` : recrée le ZIP et met à jour la page de téléchargement dans `site/` (après `npm run dist`)

## Publier une version
1. Augmenter `version` dans `package.json`.
2. Envoyer sur la branche `main` : `git push`.

GitHub compile le jeu, crée la Release avec le ZIP et met le site à jour (`.github/workflows/publier.yml`). Sans changement de version, seul le site est mis à jour.

## Organisation
| Fichier | Contenu |
|---|---|
| `src/world.js` | relief, biomes, emplacement des lieux |
| `src/render.js` | terrain, ciel, eau, météo |
| `src/flora.js` | arbres, rochers, herbe |
| `src/places.js` | constructions et collisions |
| `src/player.js` | déplacements, arc, planeur |
| `src/entities.js` | ennemis, Gardien, projectiles |
| `src/fauna.js`, `src/audio.js`, `src/ui.js` | animaux, son, interface |
| `src/main.js` | boucle de jeu, progression, sauvegarde |

F3 affiche les images par seconde, F12 les outils de développement.
