/**
 * White Collars (WHITESPACE) // Native Desktop Runtime
 * Electron Main Process
 * ----------------------------------------------------------------
 * - Frameless window discipline (#0B0B0E background) with sculpted W icon
 * - Session-level HTTP header stripping (removes X-Frame-Options & CSP for web embedding)
 * - Auto-granted media permissions + Display Media / Desktop Capturer screen/window picker
 * - IPC window control bridges & external browser opener
 */

const { app, BrowserWindow, ipcMain, session, desktopCapturer, shell } = require('electron');
const path = require('path');
const fs = require('fs');

app.commandLine.appendSwitch('enable-features', 'VaapiVideoDecoder,WebAssemblySimd');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('ignore-certificate-errors');

let mainWindow = null;

function resolveAppIcon() {
  const pngPath = path.join(__dirname, '../build/icon.png');
  if (fs.existsSync(pngPath)) return pngPath;
  const icoPath = path.join(__dirname, '../build/icon.ico');
  if (fs.existsSync(icoPath)) return icoPath;
  return undefined;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    frame: false,
    backgroundColor: '#0B0B0E',
    icon: resolveAppIcon(),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webviewTag: true,
      webSecurity: false
    }
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Open target="_blank" external links in user's default OS browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  // 1. Session Header Stripper: Remove X-Frame-Options & CSP for iframe embedding
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    const responseHeaders = { ...details.responseHeaders };

    delete responseHeaders['x-frame-options'];
    delete responseHeaders['X-Frame-Options'];
    delete responseHeaders['frame-options'];
    delete responseHeaders['content-security-policy'];
    delete responseHeaders['Content-Security-Policy'];
    delete responseHeaders['content-security-policy-report-only'];

    callback({
      cancel: false,
      responseHeaders
    });
  });

  // 2. Permission Auto-Grant Handler (Mic, Camera, Screen Capture, Notifications)
  session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => {
    callback(true);
  });

  if (typeof session.defaultSession.setPermissionCheckHandler === 'function') {
    session.defaultSession.setPermissionCheckHandler(() => true);
  }

  // 3. Display Media Request Handler (Required in Electron for native getDisplayMedia fallback)
  if (typeof session.defaultSession.setDisplayMediaRequestHandler === 'function') {
    session.defaultSession.setDisplayMediaRequestHandler((_request, callback) => {
      desktopCapturer.getSources({ types: ['screen', 'window'] }).then((sources) => {
        if (sources && sources.length > 0) {
          callback({ video: sources[0], audio: 'loopback' });
        } else {
          callback({});
        }
      }).catch(() => {
        callback({});
      });
    }, { useSystemPicker: false });
  }

  // 4. Load target URL
  const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;
  if (isDev) {
    const devUrl = process.env.ELECTRON_DEV_URL || 'http://localhost:5173';
    mainWindow.loadURL(devUrl).catch(() => {
      setTimeout(() => mainWindow.loadURL(devUrl), 1000);
    });
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// IPC Desktop Screen & Window Sources for Stage Picker
ipcMain.handle('get-desktop-sources', async () => {
  try {
    const sources = await desktopCapturer.getSources({
      types: ['screen', 'window'],
      thumbnailSize: { width: 420, height: 240 },
      fetchWindowIcons: true
    });
    return sources.map((src) => ({
      id: src.id,
      name: src.name,
      displayId: src.display_id || '',
      isScreen: src.id.startsWith('screen:'),
      thumbnail: src.thumbnail ? src.thumbnail.toDataURL() : '',
      appIcon: src.appIcon ? src.appIcon.toDataURL() : ''
    }));
  } catch (err) {
    console.error('desktopCapturer.getSources failed:', err);
    return [];
  }
});

// IPC Window Controls
ipcMain.on('window-minimize', () => {
  if (mainWindow) mainWindow.minimize();
});

ipcMain.on('window-maximize', () => {
  if (!mainWindow) return;
  if (mainWindow.isMaximized()) {
    mainWindow.unmaximize();
  } else {
    mainWindow.maximize();
  }
});

ipcMain.on('window-close', () => {
  if (mainWindow) mainWindow.close();
});

ipcMain.handle('is-maximized', () => {
  return mainWindow ? mainWindow.isMaximized() : false;
});

ipcMain.handle('get-platform', () => {
  return process.platform;
});

// App lifecycle
app.whenReady().then(() => {
  app.on('web-contents-created', (_event, contents) => {
    if (contents.getType() === 'webview') {
      contents.setWindowOpenHandler(({ url }) => {
        if (/^https?:\/\//i.test(url)) {
          contents.loadURL(url);
        }
        return { action: 'deny' };
      });
    }
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
