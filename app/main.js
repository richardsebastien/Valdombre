const { app, BrowserWindow, Menu, screen, ipcMain } = require('electron'), boutique = require('./boutique.js'), maj = boutique.actif ? null : require('./maj.js');
app.commandLine.appendSwitch('force_high_performance_gpu');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
Menu.setApplicationMenu(null);
if (maj?.but) { app.setPath('userData', require('path').join(maj.profil || app.getPath('temp'), 'profil')); maj.appliquer(maj.but); }
else if (maj?.enCours() || !app.requestSingleInstanceLock()) app.quit();
else { const reprise = boutique.copier(); app.whenReady().then(() => { // copie avant que le stockage local ne s'ouvre
  if (maj) maj.preparer(); else if (!boutique.annoncer(reprise)) return app.quit();
  // Plein écran au lancement, sauf si le joueur en a décidé autrement (F11 ou options)
  const fs = require('fs'), memo = require('path').join(app.getPath('userData'), 'fenetre.json'); let plein = true; try { plein = JSON.parse(fs.readFileSync(memo, 'utf8')).plein !== false; } catch { }
  const w = new BrowserWindow({ width: 1600, height: 900, show: false, backgroundColor: '#10181c', title: 'Valdombre', autoHideMenuBar: true, webPreferences: { preload: __dirname + '/preload.js', additionalArguments: maj ? [] : ['--boutique'] } });
  // À plusieurs, une fenêtre réduite doit continuer à tourner : elle peut héberger la partie
  // Mode photo : l'image va dans Images\Valdombre, sous un nom daté ; rien d'autre qu'un PNG n'est accepté
  ipcMain.handle('fenetre:photo', async (_, d) => {
    try { const fs = require('fs'), path = require('path'), b = Buffer.from(d); if (b.length < 100 || b.length > 1e8 || b.readUInt32BE(0) !== 0x89504e47) return null; const D = path.join(app.getPath('pictures'), 'Valdombre'), t = new Date(), z = n => String(n).padStart(2, '0'); await fs.promises.mkdir(D, { recursive: true }); const base = `Valdombre ${t.getFullYear()}-${z(t.getMonth() + 1)}-${z(t.getDate())} ${z(t.getHours())}.${z(t.getMinutes())}.${z(t.getSeconds())}`; for (let i = 0; i < 20; i++) { const n = `${base}${i ? ` (${i})` : ''}.png`; try { await fs.promises.writeFile(path.join(D, n), b, { flag: 'wx' }); return `Valdombre\\${n}`; } catch (e) { if (e.code !== 'EEXIST') throw e; } } return null; } catch { return null; }
  });
  const choisir = v => { plein = v; w.setFullScreen(v); fs.promises.writeFile(memo, JSON.stringify({ plein: v })).catch(() => {}); };
  ipcMain.on('fenetre:plein', (_, v) => choisir(!!v)); ipcMain.handle('fenetre:estPlein', () => w.isFullScreen()); let agrandie = false;
  w.on('enter-full-screen', () => w.webContents.send('fenetre:plein', true)); w.on('leave-full-screen', () => { w.webContents.send('fenetre:plein', false); if (!agrandie) { agrandie = true; setTimeout(() => { if (!w.isDestroyed() && !w.isFullScreen()) w.maximize(); }, 60); } });
  ipcMain.on('fenetre:veille', (_, v) => w.webContents.setBackgroundThrottling(!v));
  app.on('second-instance', () => { if (w.isMinimized()) w.restore(); w.focus(); });
  w.webContents.on('before-input-event', (e, i) => {
    if (i.type === 'keyDown' && i.key === 'F11') { if (!i.isAutoRepeat) choisir(!w.isFullScreen()); e.preventDefault(); }
    if (i.type === 'keyDown' && i.key === 'F12') w.webContents.toggleDevTools();
  });
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('will-navigate', e => e.preventDefault());
  w.once('ready-to-show', () => { if (plein) { w.show(); w.setFullScreen(true); } else { agrandie = true; w.maximize(); w.show(); } });
  w.loadFile(__dirname + '/index.html', { query: { hz: String(Math.round(screen.getDisplayMatching(w.getBounds()).displayFrequency) || 60) } });
}); }
app.on('window-all-closed', () => { if (!maj?.but) app.quit(); });
