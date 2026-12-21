const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('mini', {
  onState: (cb) => ipcRenderer.on('state', (_e, s) => cb(s)),
  cmd: (c) => ipcRenderer.send('mini-cmd', c),
  onDock: (cb) => ipcRenderer.on('dock', (_e, d) => cb(d)),
  onFlash: (cb) => ipcRenderer.on('flash', () => cb()),
  menu: () => ipcRenderer.send('mini-menu')
});
