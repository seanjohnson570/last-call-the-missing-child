const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('lastCallDesktop', Object.freeze({
  platform: process.platform,
  version: '0.2.0',
  geminiChat: payload => ipcRenderer.invoke('gemini:chat', payload),
  speechTranscribe: payload => ipcRenderer.invoke('speech:transcribe', payload)
}));
