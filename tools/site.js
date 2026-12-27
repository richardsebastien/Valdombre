// Prépare le site : archive ZIP du dossier Valdombre/, puis version, tailles et empreinte dans site/index.html et site/version.json.
// --garder : reprend le ZIP déjà présent au lieu de le recréer.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), { createHash } = require('crypto');
const root = path.join(__dirname, '..'), page = path.join(root, 'site/index.html'), dir = path.join(root, 'site/telechargement');
if (!fs.existsSync(path.join(root, 'Valdombre/Valdombre.exe'))) throw new Error('Dossier Valdombre/ absent : lancer d’abord « npm run dist ».');
const { version } = JSON.parse(fs.readFileSync(path.join(root, 'Valdombre/resources/app/package.json'))), name = `Valdombre-${version}-windows.zip`, zip = path.join(dir, name);
fs.mkdirSync(dir, { recursive: true });
if (!process.argv.includes('--garder')) execFileSync(path.join(process.env.SystemRoot, 'System32/tar.exe'), ['-a', '-c', '-f', zip, 'Valdombre'], { cwd: root });
const size = d => fs.readdirSync(d, { withFileTypes: true }).reduce((n, f) => n + (f.isDirectory() ? size(path.join(d, f.name)) : fs.statSync(path.join(d, f.name)).size), 0), mo = n => Math.round(n / 1e6) + ' Mo';
const val = { version, zip: mo(fs.statSync(zip).size), dossier: mo(size(path.join(root, 'Valdombre'))), empreinte: createHash('sha256').update(fs.readFileSync(zip)).digest('hex') };
let html = fs.readFileSync(page, 'utf8').replace(/Valdombre-[\d.]+-windows\.zip/g, name);
for (const k in val) html = html.replace(new RegExp(`(data-v="${k}"[^>]*>)[^<]*`, 'g'), (_, a) => a + val[k]);
fs.writeFileSync(page, html);
// Lu par le jeu pour proposer les mises à jour (app/maj.js)
fs.writeFileSync(path.join(root, 'site/version.json'), JSON.stringify({ version, taille: fs.statSync(zip).size, sha256: val.empreinte }) + '\n');
console.log(name, val);
