const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('lastCallDesktop', Object.freeze({
  platform: process.platform,
  version: '0.1.0',
  hasGeminiKey: () => ipcRenderer.invoke('gemini:has-key'),
  saveGeminiKey: key => ipcRenderer.invoke('gemini:save-key', key),
  geminiChat: payload => ipcRenderer.invoke('gemini:chat', payload)
}));
