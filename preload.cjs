const { contextBridge } = require('electron');
contextBridge.exposeInMainWorld('lastCallDesktop', Object.freeze({ platform: process.platform, version: '0.1.0' }));