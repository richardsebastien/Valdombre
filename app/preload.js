const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('miseAJour', { etat: () => ipcRenderer.invoke('maj:etat'), chercher: () => ipcRenderer.invoke('maj:chercher'), telecharger: () => ipcRenderer.invoke('maj:telecharger'), annuler: () => ipcRenderer.invoke('maj:annuler'), installer: () => ipcRenderer.invoke('maj:installer'), surEtat: f => { ipcRenderer.on('maj:etat', (_, e) => f(e)); } });
contextBridge.exposeInMainWorld('fenetre', { veille: v => ipcRenderer.send('fenetre:veille', !!v), photo: d => ipcRenderer.invoke('fenetre:photo', d) });
