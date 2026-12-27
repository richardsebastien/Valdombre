// Assemble la version autonome : runtime Electron + fichiers du jeu.
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), out = path.join(root, 'Valdombre');
fs.cpSync(path.join(root, 'node_modules/electron/dist'), out, { recursive: true });
fs.renameSync(path.join(out, 'electron.exe'), path.join(out, 'Valdombre.exe'));
fs.rmSync(path.join(out, 'resources/default_app.asar'), { force: true });
for (const f of fs.readdirSync(path.join(out, 'locales'))) if (!/^(fr|en-US)\.pak$/.test(f)) fs.rmSync(path.join(out, 'locales', f));
fs.cpSync(path.join(root, 'app'), path.join(out, 'resources/app'), { recursive: true });
const p = require('../package.json');
fs.writeFileSync(path.join(out, 'resources/app/package.json'), JSON.stringify({ name: p.name, productName: p.productName, version: p.version, main: 'main.js' }));
console.log('Prêt : ' + path.join(out, 'Valdombre.exe'));
