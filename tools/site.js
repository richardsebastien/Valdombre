// Archive ZIP du dossier Valdombre/ et site/version.json, pour la mise à jour des joueurs qui ont la version ZIP. La page, elle, renvoie au Microsoft Store.
// --garder : reprend le ZIP déjà présent au lieu de le recréer.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), { createHash } = require('crypto');
const root = path.join(__dirname, '..'), dir = path.join(root, 'site/telechargement');
if (!fs.existsSync(path.join(root, 'Valdombre/Valdombre.exe'))) throw new Error('Dossier Valdombre/ absent : lancer d’abord « npm run dist ».');
const { version } = JSON.parse(fs.readFileSync(path.join(root, 'Valdombre/resources/app/package.json'))), name = `Valdombre-${version}-windows.zip`, zip = path.join(dir, name);
fs.mkdirSync(dir, { recursive: true });
if (!process.argv.includes('--garder')) execFileSync(path.join(process.env.SystemRoot, 'System32/tar.exe'), ['-a', '-c', '-f', zip, 'Valdombre'], { cwd: root });
const taille = fs.statSync(zip).size, sha256 = createHash('sha256').update(fs.readFileSync(zip)).digest('hex');
// Lu par le jeu pour proposer les mises à jour (app/maj.js)
fs.writeFileSync(path.join(root, 'site/version.json'), JSON.stringify({ version, taille, sha256 }) + '\n');
console.log(name, taille, sha256);
