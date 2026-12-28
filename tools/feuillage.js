// Dessine et enregistre assets/foliage.webp : npm run feuillage
const { app, BrowserWindow } = require('electron'), fs = require('fs'), path = require('path'), racine = path.join(__dirname, '..'), code = path.join(racine, 'node_modules/.cache/foliage.js');
app.whenReady().then(async () => {
  const w = new BrowserWindow({ show: false, webPreferences: { offscreen: true } }); await w.loadURL('about:blank'); await w.webContents.executeJavaScript(fs.readFileSync(code, 'utf8') + ';window.Feuillage=Feuillage;1');
  const url = await w.webContents.executeJavaScript(`Feuillage.drawFoliage().toDataURL('image/webp',.86)`), b = Buffer.from(url.split(',')[1], 'base64'); fs.writeFileSync(path.join(racine, 'assets/foliage.webp'), b); console.log('assets/foliage.webp :', (b.length / 1e6).toFixed(2), 'Mo'); app.exit(0);
}).catch(e => { console.error(e); app.exit(1); });
