# Mettre Valdombre sur le Microsoft Store

Règles relues chez Microsoft le 29 décembre 2026 (politiques du Store, version 7.20). Les écrans peuvent changer un peu.

Vous faites vous-même les étapes 1, 2, 4 et 5. Rien n'est envoyé par `npm run store`.

## 1. Créer le compte développeur

1. Ouvrir <https://storedeveloper.microsoft.com>. C'est la seule entrée où l'inscription est gratuite.
2. Choisir **Individual developer**. Ce compte convient à un projet personnel, sans lien avec un métier. Il ne peut pas être transformé en compte d'entreprise plus tard.
3. Se connecter avec un compte Microsoft personnel, puis présenter une pièce d'identité et un selfie.

**Nom d'éditeur : à décider avant de valider.** Tous les joueurs le voient. Selon Microsoft, un compte individuel publie sous votre propre nom. Je n'ai trouvé aucune règle officielle qui autorise un pseudonyme. Si vous ne voulez pas montrer votre nom, posez d'abord la question à l'assistance : <https://aka.ms/windowsdevelopersupport>.

## 2. Réserver le nom

1. Ouvrir <https://aka.ms/submitwindowsapp>, puis **New product** et **Game**. Un jeu doit être classé comme jeu.
2. Saisir « Valdombre », puis **Check availability** et **Reserve product name**.

La réservation tombe après trois mois sans publication. Si le nom est pris, en choisir un autre et le mettre dans `titre` à l'étape 3.

## 3. Créer le paquet

1. Dans l'Espace partenaires, ouvrir le jeu, puis **Product management** et **Product identity**.
2. Copier `store/identite.exemple.json` sous le nom `store/identite.json`, puis y recopier les valeurs à l'identique, majuscules et espaces compris :

| Dans `identite.json` | Dans l'Espace partenaires |
|---|---|
| `nom` | Package/Identity/Name |
| `editeur` | Package/Identity/Publisher (commence par `CN=`) |
| `editeurAffiche` | Package/Properties/PublisherDisplayName |
| `titre` | le nom réservé |

Ce fichier reste sur votre PC : git l'ignore.

3. Supprimer l'ancien dossier `Valdombre/`, puis lancer `npm run dist` et `npm run store`.

Le paquet est `store/sortie/Valdombre-x.y.z-store.msix`. Il n'est pas signé, et c'est normal : Microsoft le signe gratuitement après la certification.

## 4. Remplir la soumission

**Start submission**, puis :

- **Pricing and availability** : gratuit. Pour un premier essai discret, choisir **Private audience** : seules les adresses que vous indiquez voient le jeu. Cela n'est possible qu'avant la première publication ouverte à tous.
- **Properties** : une catégorie de jeu. À la question sur les informations personnelles, répondre **Yes**, car le jeu à plusieurs transmet un nom et une adresse IP. Une politique de confidentialité est de toute façon exigée pour ce type d'application. Copier `store/confidentialite.md` sous le nom `store/confidentialite.perso.md`, que git ignore, y mettre la date et le contact, puis coller le texte dans la page ou donner l'adresse où vous l'avez publié.
- **Age ratings** : répondre au questionnaire IARC, exactement. Votre nom d'éditeur et votre e-mail sont transmis à IARC. Pour Valdombre : jeu ; combats à l'épée, à l'arc et à la magie contre des créatures imaginaires ; jeu en ligne à quatre par code, où les autres joueurs voient le nom choisi ; pas de messagerie écrite ni vocale ; ni achat, ni publicité, ni pari.
- **Packages** : déposer le fichier `.msix`. L'avertissement sur `runFullTrust` est attendu.
- **Store listing** : les textes et la liste des images sont dans [FICHE.md](FICHE.md). En français, avec une description et au moins une capture PNG de 1366 × 768 ou plus (quatre conseillées ; le mode photo en fait en 4K). Pour un jeu, Microsoft conseille aussi une affiche de 720 × 1080 ou 1440 × 2160.
- **Submission options** : justifier `runFullTrust` et aider les testeurs. Textes proposés :

> **runFullTrust:** Valdombre is a desktop game built with Electron (Win32). Its executable runs as a full-trust, medium integrity process, which requires this capability. The game does not request elevation, install any service or driver, or start other programs. It writes only to its own app data and, when the player takes a picture in photo mode, to the "Valdombre" folder in Pictures.

> **Notes for certification:** The game is in French only. Click "Nouvelle partie" to start; no account is needed. F11 toggles full screen, Escape opens the menu. Co-op is optional: "Jouer à plusieurs", then "Héberger une partie" shows a code to enter on another PC running the same version. It uses the public PeerJS service to connect players.

## 5. Envoyer

**Submit for certification**. Microsoft annonce jusqu'à trois jours ouvrés. En cas de refus, le rapport indique la règle en cause ; corriger, puis soumettre à nouveau.

Avant l'envoi, Microsoft conseille de passer le **Windows App Certification Kit**, fourni avec le [SDK Windows](https://learn.microsoft.com/windows/apps/windows-sdk/downloads). Il n'est pas installé sur ce PC et n'a pas été passé.

## Pour chaque nouvelle version

1. Augmenter `version` dans `package.json`, refaire l'étape 3, puis créer une soumission avec le nouveau paquet.
2. La certification prend du temps : la version ZIP sera souvent en avance. Pour jouer ensemble, tous les joueurs doivent avoir la même version.

## Ce que les joueurs doivent savoir

- **Parties** : au premier lancement, la version Store copie les parties et les réglages de la version ZIP, si elle a déjà servi sur ce PC. Les originaux ne changent pas. Ensuite, les deux versions avancent chacune de leur côté.
- **Désinstallation** : désinstaller la version Store efface ses parties. Windows l'impose. Les photos restent.

## Essayer le paquet sur son PC

Avec le mode développeur de Windows, sans certificat. Remplacer le nom par celui de `identite.json` pour désinstaller.

```powershell
Add-AppxPackage -Register "store\sortie\contenu\AppxManifest.xml"
```

```powershell
Get-AppxPackage 12345EditeurExemple.Valdombre | Remove-AppxPackage
```

Désinstaller l'essai avant de relancer `npm run store`. Windows peut garder le dossier quelques minutes : le script le dit et ne casse rien. Ne pas lancer `contenu\Valdombre.exe` directement : hors du paquet, ses données iraient dans le vrai dossier AppData.

## Sources

- [Compte développeur](https://learn.microsoft.com/windows/apps/publish/partner-center/open-a-developer-account), [réserver un nom](https://learn.microsoft.com/windows/apps/publish/publish-your-app/msix/reserve-your-apps-name), [identité](https://learn.microsoft.com/windows/apps/publish/view-app-identity-details)
- [Exigences du paquet et signature](https://learn.microsoft.com/windows/apps/publish/publish-your-app/msix/app-package-requirements), [runFullTrust](https://learn.microsoft.com/windows/apps/package-and-deploy/app-capability-declarations), [fichiers dans un paquet](https://learn.microsoft.com/windows/msix/desktop/desktop-to-uwp-behind-the-scenes)
- [Classification par âge](https://learn.microsoft.com/windows/apps/publish/publish-your-app/msix/age-ratings), [confidentialité](https://learn.microsoft.com/windows/apps/publish/publish-your-app/msix/support-info), [politiques du Store](https://learn.microsoft.com/windows/apps/publish/store-policies) (10.2.5 : mises à jour par le Store seulement ; 10.5.1 : confidentialité), [certification](https://learn.microsoft.com/windows/apps/publish/publish-your-app/msix/app-certification-process)
