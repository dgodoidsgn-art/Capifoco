// ponte entre o site e o programa: o site manda o estado do timer e recebe os comandos da bandeja/mini timer
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('capiDesktop', {
  isDesktop: true,
  // Windows 11 tem o vidro Mica: o fundo do app fica transparente e o sistema desenha o vidro
  mica: process.platform === 'win32' && Number(String(process.getSystemVersion ? process.getSystemVersion() : '').split('.')[2] || 0) >= 22000,
  update: (s) => ipcRenderer.send('state', s),
  onCommand: (cb) => ipcRenderer.on('cmd', (_e, c) => cb(c)),
  showMini: () => ipcRenderer.send('show-mini'),
  // respiração ao vivo do relógio começou: traz a janela para a frente
  showMain: () => ipcRenderer.send('show-main'),
  titleBar: (c, sym) => ipcRenderer.send('titlebar', c, sym),
  // cópia de segurança semanal em Documentos\\CapiFoco\\Backups (devolve a pasta)
  saveBackup: (name, text) => ipcRenderer.invoke('save-backup', String(name), String(text))
});
