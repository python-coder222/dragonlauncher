const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('dragonworld', {
  isElectron: true,
  minimize: () => ipcRenderer.send('window:minimize'),
  maximize: () => ipcRenderer.send('window:maximize'),
  close: () => ipcRenderer.send('window:close'),
  openExternal: (url) => ipcRenderer.invoke('shell:openExternal', url),
  getSystemInfo: () => ipcRenderer.invoke('system:info'),
  openGameFolder: () => ipcRenderer.invoke('minecraft:openFolder'),
  syncMods: (payload) => ipcRenderer.invoke('mods:sync', payload),
  searchModrinth: (payload) => ipcRenderer.invoke('mods:search', payload),
  installModrinthMod: (payload) => ipcRenderer.invoke('mods:install', payload),
  listInstalledMods: () => ipcRenderer.invoke('mods:listInstalled'),
  removeInstalledMod: (filename) => ipcRenderer.invoke('mods:remove', filename),
  saveSkin: (payload) => ipcRenderer.invoke('skin:save', payload),
  loadSkin: (username) => ipcRenderer.invoke('skin:load', username),
  launchMinecraft: (payload) => ipcRenderer.invoke('minecraft:launch', payload),
  googleAuth: (url) => ipcRenderer.invoke('auth:google', url),
  getVersion: () => ipcRenderer.invoke('app:version'),
  getUpdateState: () => ipcRenderer.invoke('updater:getState'),
  downloadUpdate: () => ipcRenderer.invoke('updater:download'),
  installUpdate: () => ipcRenderer.invoke('updater:install'),
  onUpdateState: (cb) => {
    const handler = (_e, data) => cb(data);
    ipcRenderer.on('updater:state', handler);
    return () => ipcRenderer.removeListener('updater:state', handler);
  },
  onProgress: (cb) => {
    const handler = (_e, data) => cb(data);
    ipcRenderer.on('minecraft:progress', handler);
    return () => ipcRenderer.removeListener('minecraft:progress', handler);
  },
  onLog: (cb) => {
    const handler = (_e, msg) => cb(msg);
    ipcRenderer.on('minecraft:log', handler);
    return () => ipcRenderer.removeListener('minecraft:log', handler);
  },
  onClose: (cb) => {
    const handler = (_e, data) => cb(data);
    ipcRenderer.on('minecraft:close', handler);
    return () => ipcRenderer.removeListener('minecraft:close', handler);
  },
});
