const path = require('node:path');
const { spawn } = require('node:child_process');
const {
  app,
  BrowserWindow,
  desktopCapturer,
  dialog,
  globalShortcut,
  ipcMain,
  session,
} = require('electron');
const {
  launchApprovedApp,
  openExternalUrl,
  organizeFiles,
  searchApprovedFiles,
  switchWindow,
  triggerSafeKeyAction,
} = require('./windowsAutomation.cjs');

let mainWindow = null;
let serverProc = null;

function startEmbeddedServer() {
  const appRoot = app.isPackaged
    ? path.join(process.resourcesPath, 'app')
    : path.resolve(__dirname, '..');

  const tsxBin = path.join(
    appRoot,
    'node_modules',
    '.bin',
    process.platform === 'win32' ? 'tsx.cmd' : 'tsx'
  );

  serverProc = spawn(tsxBin, [path.join(appRoot, 'server.ts')], {
    cwd: appRoot,
    env: {
      ...process.env,
      PORT: '3000',
      NODE_ENV: app.isPackaged ? 'production' : 'development',
      MAYA_ELECTRON_SHELL: '1',
      MAYA_HEADED: 'true',
    },
    stdio: 'inherit',
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1080,
    minHeight: 700,
    backgroundColor: '#040712',
    title: 'MAYA AI — Autonomous Personal Desktop AI',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // Transparent permission prompt: only grant microphone/media when requested by user action
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    const allowed = ['media', 'audioCapture', 'display-capture', 'clipboard-read'].includes(
      permission
    );
    callback(allowed);
  });

  // Wait briefly for Express server on port 3000
  const loadApp = () => {
    mainWindow?.loadURL('http://127.0.0.1:3000').catch(() => {
      setTimeout(loadApp, 800);
    });
  };
  setTimeout(loadApp, 1000);
}

app.whenReady().then(() => {
  startEmbeddedServer();
  createWindow();

  // Global Emergency STOP hotkey: Ctrl+Shift+X
  globalShortcut.register('CommandOrControl+Shift+X', async () => {
    try {
      await fetch('http://127.0.0.1:3000/api/stop-all', { method: 'POST' });
    } catch {
      // ignore if server shutting down
    }
  });

  ipcMain.handle('maya:launch-app', (_evt, appId) => {
    return launchApprovedApp(appId);
  });

  ipcMain.handle('maya:open-external-url', (_evt, url) => {
    return openExternalUrl(url);
  });

  ipcMain.handle('maya:trigger-key-action', (_evt, action) => {
    return triggerSafeKeyAction(action);
  });

  ipcMain.handle('maya:switch-window', (_evt, titleHint) => {
    return switchWindow(titleHint);
  });

  ipcMain.handle('maya:search-files', async (_evt, folder, query) => {
    return searchApprovedFiles(folder, query);
  });

  ipcMain.handle('maya:organize-files', async (_evt, folder, confirmed) => {
    return organizeFiles(folder, Boolean(confirmed));
  });

  ipcMain.handle('maya:pick-folder', async () => {
    if (!mainWindow) return null;
    const res = await dialog.showOpenDialog(mainWindow, {
      properties: ['openDirectory'],
      title: 'Select Approved Folder for MAYA AI',
    });
    return res.canceled ? null : res.filePaths[0];
  });

  ipcMain.handle('maya:capture-screen', async () => {
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: 1280, height: 720 },
    });
    if (sources.length === 0) return null;
    return sources[0].thumbnail.toDataURL();
  });
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  if (serverProc) {
    serverProc.kill();
    serverProc = null;
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
