# Essais du paquet Store, version 3.2.1

Faits le 29 décembre 2026 sous Windows 11, avec le paquet installé en mode développeur et une identité fictive.

| Essai | Résultat |
|---|---|
| Construction | `npm run store` : 12 s, 141 Mo. Les 31 fichiers et les 4802 blocs correspondent à leurs empreintes. |
| Emplacement des données | `%LOCALAPPDATA%\Packages\<famille>\LocalCache\Roaming\Valdombre Store`. Rien n'est créé dans le vrai AppData. |
| Reprise des parties du ZIP | Quatre parties solo, partie à plusieurs, profil et réglages retrouvés. Les 100 fichiers d'origine sont identiques avant et après (taille, date, empreinte). |
| Jeu ZIP ouvert au premier lancement | Reconnu : le jeu demande de le fermer, puis copie. |
| Cas limites de la reprise | 14 sur 14 : copie interrompue, échec, pas de version ZIP, second lancement sans écrasement, etc. |
| Désinstallation | Les données du paquet sont effacées, les originaux restent. |
| Mise à jour intégrée | Absente du paquet (`maj.js`, `maj.html`) et du menu, qui affiche la version. |
| Mise à jour du ZIP | Installation de 3.2.0 vers 3.2.1 : copie conforme, jeu relancé, ancienne version nettoyée. Le téléchargement n'a pas été rejoué. |
| Mode photo | PNG de 3840 × 2160 dans Images\Valdombre, y compris quand Images est dans OneDrive. |
| Plein écran mémorisé | Plein écran au premier lancement. Désactivé dans les options, il le reste après redémarrage. |
| Coopération | Store et ZIP ensemble, chacun hôte à son tour : liaison par code, déplacements et départ vus de l'autre côté. |
| Fluidité | Temps de la carte graphique (RTX 3070, qualité Haute, rendu 3840 × 2160 sans résolution dynamique, 9 s de marche dans la plaine de départ, fenêtre cachée) : 12,1 ms par image en médiane, 14,1 ms au 95e centile, pour 16,7 ms disponibles à 60 images/s. |

## Non vérifié

- La cadence des images affichées par le paquet en 4K. Le chiffre de 432 images/s donné d’abord ici était faux : il comptait aussi les images que le jeu saute volontairement.
- La touche F11 dans le paquet : une autre fenêtre était devant pendant l'essai. Elle appelle la même fonction que l'option du menu.
- La coopération entre deux PC : les deux jeux tournaient sur le même.
- Le paquet signé et installé par le Store, le Windows App Certification Kit et Windows 10.
