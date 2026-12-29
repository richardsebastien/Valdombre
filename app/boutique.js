// Version du Microsoft Store : reconnue à la marque « boutique » que tools/store.js ajoute au package.json du paquet.
// Le Store fait les mises à jour, donc maj.js n'y figure pas. Les données ont leur propre dossier : dans un paquet, Windows
// redirige les fichiers créés dans AppData vers %LOCALAPPDATA%\Packages\<famille>\LocalCache\Roaming, mais laisse modifier et
// effacer ceux qui existent déjà. Avec le dossier « Valdombre », le jeu écrirait donc dans les parties de la version ZIP.
const { app, dialog } = require('electron'), fs = require('fs'), path = require('path');
let actif = false; try { actif = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf8')).boutique === true; } catch { }
if (actif) app.setPath('userData', path.join(app.getPath('appData'), 'Valdombre Store'));
const STOCK = 'Local Storage', zip = path.join(app.getPath('appData'), 'Valdombre'), ici = (...a) => path.join(app.getPath('userData'), ...a);

// La version ZIP tient « lockfile » tant qu'elle tourne : une copie prise à ce moment pourrait être incomplète. Windows le laisse lire
// mais refuse de l'ouvrir en écriture ; rien n'y est écrit
const zipOuvert = () => { try { fs.closeSync(fs.openSync(path.join(zip, 'lockfile'), 'r+')); return false; } catch (e) { return e.code !== 'ENOENT'; } };
// Au premier lancement, copie les parties et les réglages de la version ZIP, qui sont seulement lus. Rend 'rien', 'copie', 'ouvert' ou 'echec'
function copier() {
  if (!actif || fs.existsSync(ici(STOCK)) || !fs.existsSync(path.join(zip, STOCK, 'leveldb', 'CURRENT'))) return 'rien'; if (zipOuvert()) return 'ouvert';
  const T = ici('reprise-en-cours');
  try {
    fs.rmSync(T, { recursive: true, force: true }); fs.cpSync(path.join(zip, STOCK), T, { recursive: true, filter: f => path.basename(f) !== 'LOCK' });
    try { fs.copyFileSync(path.join(zip, 'fenetre.json'), ici('fenetre.json')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    fs.renameSync(T, ici(STOCK)); return 'copie'; // en dernier : une copie interrompue recommence au lancement suivant
  } catch { return 'echec'; }
}
// Dit au joueur ce qui a été repris. Rend false s'il préfère quitter pour réessayer plus tard
function annoncer(r) {
  const dire = (type, message, detail, buttons) => dialog.showMessageBoxSync({ type, title: 'Valdombre', message, detail, buttons, defaultId: 0, cancelId: buttons.length - 1, noLink: true });
  while (r === 'ouvert' || r === 'echec') {
    const c = r === 'ouvert' ? dire('info', 'Fermez l’autre Valdombre pour retrouver vos parties', 'La version téléchargée du jeu est ouverte. Fermez-la, puis choisissez Réessayer : vos parties seront copiées ici.', ['Réessayer', 'Jouer sans mes parties', 'Quitter'])
      : dire('warning', 'Vos parties n’ont pas pu être copiées', 'Celles de la version téléchargée sont intactes. Si vous jouez sans elles, la copie ne sera plus proposée.', ['Réessayer', 'Jouer sans mes parties', 'Quitter']);
    if (c === 2) return false; if (c === 1) return true; r = copier();
  }
  if (r === 'copie') dire('info', 'Vos parties sont là', 'Les parties et les réglages de la version téléchargée ont été copiés. Les originaux n’ont pas changé, et les deux versions avancent maintenant séparément. Désinstaller cette version effacera ses parties.', ['Jouer']);
  return true;
}
module.exports = { actif, copier, annoncer };
