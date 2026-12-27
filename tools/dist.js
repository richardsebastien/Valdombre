// Assemble la version autonome : runtime Electron + fichiers du jeu.
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), out = path.join(root, 'Valdombre');
fs.cpSync(path.join(root, 'node_modules/electron/dist'), out, { recursive: true });
fs.renameSync(path.join(out, 'electron.exe'), path.join(out, 'Valdombre.exe'));
fs.rmSync(path.join(out, 'resources/default_app.asar'), { force: true });
for (const f of fs.readdirSync(path.join(out, 'locales'))) if (!/^(fr|en-US)\.pak$/.test(f)) fs.rmSync(path.join(out, 'locales', f));
fs.cpSync(path.join(root, 'app'), path.join(out, 'resources/app'), { recursive: true });
const p = require('../package.json');
fs.writeFileSync(path.join(out, 'resources/app/package.json'), JSON.stringify({ name: p.name, productName: p.productName, version: p.version, main: 'main.js' }));
// Logo et nom du jeu dans l'exécutable, à la place de ceux d'Electron
(async () => {
  const { NtExecutable, NtExecutableResource, Data, Resource } = await import('resedit'), f = path.join(out, 'Valdombre.exe');
  const exe = NtExecutable.from(fs.readFileSync(f)), res = NtExecutableResource.from(exe), ico = Data.IconFile.from(fs.readFileSync(path.join(root, 'assets/valdombre.ico')));
  for (const g of Resource.IconGroupEntry.fromEntries(res.entries)) Resource.IconGroupEntry.replaceIconsForResource(res.entries, g.id, g.lang, ico.icons.map(i => i.data));
  const [v] = Resource.VersionInfo.fromEntries(res.entries); v.setFileVersion(p.version + '.0'); v.setProductVersion(p.version + '.0');
  for (const l of v.getAllLanguagesForStringValues()) v.setStringValues(l, { FileDescription: p.productName, ProductName: p.productName, InternalName: p.productName, OriginalFilename: 'Valdombre.exe', CompanyName: p.productName, LegalCopyright: '', FileVersion: p.version, ProductVersion: p.version });
  v.outputToResourceEntries(res.entries); res.outputResource(exe); fs.writeFileSync(f, Buffer.from(exe.generate()));
  console.log('Prêt : ' + f);
})().catch(e => { console.error(e); process.exit(1); });
