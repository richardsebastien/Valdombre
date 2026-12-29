<p align="center"><img src="assets/logo.svg" width="96" alt="Logo de Valdombre : un cristal bleu sur fond violet"></p>
<h1 align="center">Valdombre</h1>
<p align="center">Cinq phares éteints, une île sans aube.<br>Jeu d’exploration et de combat à la première personne, dans une île ouverte de 4 km sur 4.</p>
<p align="center"><a href="https://github.com/richardsebastien/Valdombre/releases/latest"><b>Télécharger pour Windows</b></a> · <a href="https://richardsebastien.github.io/Valdombre/">Site du jeu</a></p>

[![Le Gardien, colosse de pierre et de lave, image de la bande-annonce](site/img/bande-annonce.webp)](https://richardsebastien.github.io/Valdombre/#bande-annonce)

<p align="center"><a href="https://richardsebastien.github.io/Valdombre/#bande-annonce">Voir la bande-annonce (1 min 16)</a></p>

## Le jeu

- **Une île à explorer** à pied et au planeur : prairies, forêt, désert, toundra et bois d’automne autour d’une montagne.
- **Une seconde île, Nocterive**, après le Gardien : une passeuse, un crépuscule sans fin, neuf brasiers à rallumer, trois gardiens et la Reine Éteinte dans sa citadelle noyée. S’y ajoutent un port à rebâtir et douze souvenirs à retrouver.
- **Cinq phares à rallumer.** Chacun donne un pouvoir, comme le second saut ou la flèche explosive.
- **Trois villages occupés.** Battez le capitaine et sa garnison pour gagner une épée, un marteau ou un bâton de foudre. Puis rebâtissez-les : auberge, marché, herboristerie, grande forge, et des habitants qui reviennent.
- **Récolte, pêche et cuisine** : huit plantes, dix-neuf poissons, douze plats et neuf élixirs à préparer à la marmite des camps ; les quatre plats les plus riches demandent une auberge rebâtie ou la taverne de Port-Brume.
- **Des événements imprévus** : une étoile qui tombe, une colporteuse à secourir, un cerf d’or, une lune rouge.
- **Vingt-six quêtes secondaires** confiées par onze habitants : cueillette, pêche, chasse, courses contre le vent, défense d’une halte.
- **Des sentiers et 159 petits lieux** entre les phares : camps d’ombres, ruines, stèles, autels, cercles de veilleurs.
- **Une forge** à chaque camp, pour améliorer sept armes et cinq pièces d’armure.
- **La Faille**, un donjon qui change à chaque descente : quatre décors, quatre gardiens, un pouvoir à choisir après chaque salle. Remontez avec le butin ou risquez-le plus bas.
- **Sept donjons** : leviers, cloches, cristaux, miroirs, flammes à porter, marées de lave et jardin qui se retourne, des gouffres à franchir, et un gardien au bout. Chacun donne un vestige, un pouvoir gardé pour toujours, comme le grappin.
- **Quatre colosses** : une montagne qui marche, un ver des dunes, une raie géante et, au large de Nocterive, un serpent de mer. Ils n’attaquent que si on les provoque ou si on reste sous leurs pas.
- **Des armes enchantées** aux effets tirés au sort, à porter, à relancer ou à briser à la forge.
- **Treize sortes d’ennemis**, de l’archer d’ombre au golem, et des créatures propres à Nocterive.
- **Une mini-carte et des repères** : marquez un point sur la carte (M) ou celui que vous visez (G), et suivez son faisceau de loin.
- **L’Arène des Ombres** : des vagues sans fin, un score et un défi du jour aux règles changeantes. Et la Marche des Ombres : douze grands adversaires à la suite, contre la montre.
- **Trois voies de talents** : la lame, le vent ou la lueur. Un point à chaque niveau, à reprendre près d’un feu.
- **Un cerf de brume** à apprivoiser, puis à monter : il galope, saute, et l’on tire à l’arc en selle.
- **Des contrats et des reliques** : traquez des chefs d’élite et portez deux ou trois des vingt-deux reliques. Nocterive a ses propres contrats et ses propres chefs.
- **La Nouvelle partie +** : gardez votre équipement et affrontez une ombre plus forte à chaque cycle.
- **Des combats qui changent l’ambiance** : le ciel s’assombrit, des cendres tombent et la musique monte.
- **Un Gardien** en trois phases, au sommet.
- **À votre main** : clavier et souris avec touches au choix, ou manette ; quatre niveaux de difficulté, taille des textes, couleurs pour daltoniens.
- **Un mode photo** : caméra libre, heure, filtres et poses.
- **La coopération jusqu’à 4 joueurs**, avec un simple code de partie, des signaux entre alliés et un bilan après les grands combats.
- **Des apparences** à débloquer : tenues, écharpes et robes du cerf.

| | |
|---|---|
| ![Combat à l’épée contre le capitaine Morvane](site/img/epee.webp) | ![Le planeur face au Mont Valdombre](site/img/planeur.webp) |
| ![Un camp avec son feu et son enclume](site/img/camp.webp) | ![Le Gardien, colosse de pierre et de lave](site/img/gardien.webp) |

## Installer

1. Téléchargez le ZIP de la [dernière version](https://github.com/richardsebastien/Valdombre/releases/latest).
2. Extrayez tout le dossier.
3. Lancez `Valdombre.exe`.

Il faut Windows 10 ou 11 en 64 bits et une carte graphique compatible WebGL 2. Le jeu n’est pas signé : si Windows affiche un avertissement, choisissez « Informations complémentaires », puis « Exécuter quand même ».

À partir de la version 2.1.0, le menu du jeu propose les nouvelles versions et les installe en un clic, sans toucher à vos parties.

## Jouer à plusieurs

Dans le menu, choisissez **Jouer à plusieurs**. Un joueur héberge et donne son code à 6 caractères ; les autres le saisissent.

- Tous les joueurs doivent avoir la même version du jeu.
- L’hôte fait tourner la partie : quand il quitte, elle s’arrête pour tout le monde. Il retrouve ensuite le monde et l’équipement de chacun.
- La mise en relation passe par le service public de [PeerJS](https://peerjs.com), puis les PC se relient directement. Chaque joueur peut donc connaître l’adresse IP des autres. Certains réseaux, comme ceux d’écoles ou d’entreprises, peuvent bloquer la liaison.

## Commandes

| Touche | Action |
|---|---|
| <kbd>ZQSD</kbd> ou <kbd>WASD</kbd> | Se déplacer |
| <kbd>Maj</kbd> | Courir |
| <kbd>Espace</kbd> | Sauter, maintenir en l’air pour planer |
| <kbd>Ctrl</kbd> ou <kbd>C</kbd> | Esquiver |
| Clic gauche | Attaquer ; à l’arc, maintenir puis relâcher |
| Clic droit | Viser, parer ou lancer le pouvoir de l’arme |
| <kbd>V</kbd> ou clic molette | Coup de poing : interrompt et repousse l’ennemi |
| <kbd>1</kbd> à <kbd>7</kbd> ou molette | Changer d’arme |
| <kbd>R</kbd> | Boire une potion |
| <kbd>B</kbd> | Boire l’élixir emporté |
| <kbd>X</kbd> | Lancer le grappin, une fois trouvé |
| <kbd>E</kbd> | Parler, cueillir, pêcher, miner, cuisiner, ouvrir la forge |
| <kbd>F</kbd> | Lanterne |
| <kbd>M</kbd> | Carte et voyage rapide |
| <kbd>J</kbd> | Journal : talents, quêtes, contrats, donjons, villages, pêche, reliques, succès |
| <kbd>G</kbd> | Marquer l’endroit visé |
| <kbd>H</kbd> | Appeler le cerf de brume, ou en descendre |
| <kbd>Y</kbd> maintenu | Envoyer un signal aux alliés |
| <kbd>P</kbd> | Mode photo |
| <kbd>F11</kbd> | Quitter le plein écran, ou y revenir |
| <kbd>Échap</kbd> | Pause |

## Compiler

Il faut [Node.js](https://nodejs.org) 20 ou plus récent, sous Windows.

```sh
npm install
npm start       # compile et lance le jeu
npm run dist    # crée le dossier Valdombre/ avec l’exécutable
```

Le jeu utilise [Three.js](https://threejs.org), [Electron](https://www.electronjs.org) et [PeerJS](https://peerjs.com). Ses bruitages viennent d’enregistrements CC0 d’[OpenGameArt](https://opengameart.org), listés dans [assets/SONS.md](assets/SONS.md). L’organisation du code et la publication d’une version sont décrites dans [LISEZMOI.md](LISEZMOI.md).
