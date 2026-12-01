const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('mayaDesktop', {
  isElectron: true,
  launchApp: (appId) => ipcRenderer.invoke('maya:launch-app', appId),
  openExternalUrl: (url) => ipcRenderer.invoke('maya:open-external-url', url),
  triggerKeyAction: (action) => ipcRenderer.invoke('maya:trigger-key-action', action),
  switchWindow: (titleHint) => ipcRenderer.invoke('maya:switch-window', titleHint),
  searchApprovedFiles: (folder, query) => ipcRenderer.invoke('maya:search-files', folder, query),
  organizeApprovedFiles: (folder, confirmed) =>
    ipcRenderer.invoke('maya:organize-files', folder, confirmed),
  pickApprovedFolder: () => ipcRenderer.invoke('maya:pick-folder'),
  captureDesktopScreen: () => ipcRenderer.invoke('maya:capture-screen'),
});
