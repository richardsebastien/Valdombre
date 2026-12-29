const { app, BrowserWindow, Menu, screen, ipcMain } = require('electron'), maj = require('./maj.js');
app.commandLine.appendSwitch('force_high_performance_gpu');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
Menu.setApplicationMenu(null);
if (maj.but) { app.setPath('userData', require('path').join(maj.profil || app.getPath('temp'), 'profil')); maj.appliquer(maj.but); }
else if (maj.enCours() || !app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(() => {
  maj.preparer();
  const w = new BrowserWindow({ width: 1600, height: 900, show: false, backgroundColor: '#10181c', title: 'Valdombre', autoHideMenuBar: true, webPreferences: { preload: __dirname + '/preload.js' } });
  // À plusieurs, une fenêtre réduite doit continuer à tourner : elle peut héberger la partie
  // Mode photo : l'image va dans Images\Valdombre, sous un nom daté ; rien d'autre qu'un PNG n'est accepté
  ipcMain.handle('fenetre:photo', async (_, d) => {
    try { const fs = require('fs'), path = require('path'), b = Buffer.from(d); if (b.length < 100 || b.length > 1e8 || b.readUInt32BE(0) !== 0x89504e47) return null; const D = path.join(app.getPath('pictures'), 'Valdombre'), t = new Date(), z = n => String(n).padStart(2, '0'); await fs.promises.mkdir(D, { recursive: true }); const base = `Valdombre ${t.getFullYear()}-${z(t.getMonth() + 1)}-${z(t.getDate())} ${z(t.getHours())}.${z(t.getMinutes())}.${z(t.getSeconds())}`; for (let i = 0; i < 20; i++) { const n = `${base}${i ? ` (${i})` : ''}.png`; try { await fs.promises.writeFile(path.join(D, n), b, { flag: 'wx' }); return `Valdombre\\${n}`; } catch (e) { if (e.code !== 'EEXIST') throw e; } } return null; } catch { return null; }
  });
  ipcMain.on('fenetre:veille', (_, v) => w.webContents.setBackgroundThrottling(!v));
  app.on('second-instance', () => { if (w.isMinimized()) w.restore(); w.focus(); });
  w.webContents.on('before-input-event', (e, i) => {
    if (i.type === 'keyDown' && i.key === 'F11') { w.setFullScreen(!w.isFullScreen()); e.preventDefault(); }
    if (i.type === 'keyDown' && i.key === 'F12') w.webContents.toggleDevTools();
  });
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('will-navigate', e => e.preventDefault());
  w.once('ready-to-show', () => { w.maximize(); w.show(); });
  w.loadFile(__dirname + '/index.html', { query: { hz: String(Math.round(screen.getDisplayMatching(w.getBounds()).displayFrequency) || 60) } });
});
app.on('window-all-closed', () => { if (!maj.but) app.quit(); });
