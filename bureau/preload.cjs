const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('bureau', {
  depart: ipcRenderer.sendSync('plein?'),
  plein: on => ipcRenderer.invoke('plein', on),
  change: f => { ipcRenderer.on('plein', (_e, on) => f(on)); },
});
