const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  versions: process.versions,
  minimize: () => ipcRenderer.send('window-minimize'),
  maximize: () => ipcRenderer.send('window-maximize'),
  close: () => ipcRenderer.send('window-close'),
  getScreenSources: () => ipcRenderer.invoke('GET_SCREEN_SOURCES'),
  startScreenShare: () => ipcRenderer.invoke('START_SCREEN_SHARE'),
  stopScreenShare: () => ipcRenderer.invoke('STOP_SCREEN_SHARE'),
});

