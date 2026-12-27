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
