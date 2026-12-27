const { app, BrowserWindow, Menu, screen } = require('electron');
app.commandLine.appendSwitch('force_high_performance_gpu');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
Menu.setApplicationMenu(null);
app.whenReady().then(() => {
  const w = new BrowserWindow({ width: 1600, height: 900, show: false, backgroundColor: '#10181c', title: 'Valdombre', autoHideMenuBar: true });
  w.webContents.on('before-input-event', (e, i) => {
    if (i.type === 'keyDown' && i.key === 'F11') { w.setFullScreen(!w.isFullScreen()); e.preventDefault(); }
    if (i.type === 'keyDown' && i.key === 'F12') w.webContents.toggleDevTools();
  });
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  w.once('ready-to-show', () => { w.maximize(); w.show(); });
  w.loadFile(__dirname + '/index.html', { query: { hz: String(Math.round(screen.getDisplayMatching(w.getBounds()).displayFrequency) || 60) } });
});
app.on('window-all-closed', () => app.quit());
