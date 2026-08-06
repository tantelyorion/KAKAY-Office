// preload.js — Pont sécurisé entre le processus principal et les fenêtres.
// Expose une API minimale et explicite : aucun accès Node direct côté UI.

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('kakay', {
  // Navigation entre applications
  openWriter: (filePath) => ipcRenderer.invoke('app:open-writer', filePath),
  openCalc: (filePath) => ipcRenderer.invoke('app:open-calc', filePath),
  openMath: (filePath) => ipcRenderer.invoke('app:open-math', filePath),
  openSlider: (filePath) => ipcRenderer.invoke('app:open-slider', filePath),
  openPdf: (filePath) => ipcRenderer.invoke('app:open-pdf', filePath),
  openAgenda: (filePath) => ipcRenderer.invoke('app:open-agenda', filePath),
  openLauncher: () => ipcRenderer.invoke('app:open-launcher'),
  getVersion: () => ipcRenderer.invoke('app:get-version'),
  openExternal: (url) => ipcRenderer.invoke('app:open-external', url),

  // Dialogues natifs
  showOpenDialog: (options) => ipcRenderer.invoke('dialog:open', options),
  showSaveDialog: (options) => ipcRenderer.invoke('dialog:save', options),

  // Fichiers
  readBinary: (filePath) => ipcRenderer.invoke('fs:readBinary', filePath),
  writeBinary: (filePath, data) => ipcRenderer.invoke('fs:writeBinary', filePath, data),
  readText: (filePath) => ipcRenderer.invoke('fs:readText', filePath),
  writeText: (filePath, text) => ipcRenderer.invoke('fs:writeText', filePath, text),
  basename: (filePath) => ipcRenderer.invoke('fs:basename', filePath),
  extname: (filePath) => ipcRenderer.invoke('fs:extname', filePath)
});
