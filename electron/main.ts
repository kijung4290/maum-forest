import { app, BrowserWindow, dialog, ipcMain } from 'electron';
import { autoUpdater } from 'electron-updater';
import * as fs from 'fs';
import * as path from 'path';

let mainWindow: BrowserWindow | null = null;

export interface UpdateStatusPayload {
  state: 'idle' | 'checking' | 'available' | 'not-available' | 'downloading' | 'downloaded' | 'error';
  version?: string;
  percent?: number;
  message?: string;
}

function sendUpdateStatus(payload: UpdateStatusPayload): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('updater:status', payload);
  }
}

function setupAutoUpdater(): void {
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => {
    sendUpdateStatus({ state: 'checking', message: '새 버전을 확인하고 있습니다...' });
  });

  autoUpdater.on('update-available', (info) => {
    sendUpdateStatus({
      state: 'available',
      version: info.version,
      message: `새 버전 v${info.version}을 발견했습니다. 다운로드를 시작합니다...`,
    });
  });

  autoUpdater.on('update-not-available', () => {
    sendUpdateStatus({ state: 'not-available', message: '현재 최신 버전입니다.' });
  });

  autoUpdater.on('download-progress', (progress) => {
    sendUpdateStatus({
      state: 'downloading',
      percent: Math.round(progress.percent),
      message: `업데이트 다운로드 중... (${Math.round(progress.percent)}%)`,
    });
  });

  autoUpdater.on('update-downloaded', (info) => {
    sendUpdateStatus({
      state: 'downloaded',
      version: info.version,
      message: `v${info.version} 업데이트가 준비되었습니다! 재시작하면 바로 적용됩니다.`,
    });
  });

  autoUpdater.on('error', (err) => {
    console.error('AutoUpdater error:', err);
    sendUpdateStatus({
      state: 'error',
      message: '업데이트 확인 중 문제가 발생했습니다. (오프라인 상태이거나 릴리스가 아직 없습니다)',
    });
  });

  // Automatically check on startup when running as an installed app
  if (app.isPackaged) {
    setTimeout(() => {
      autoUpdater.checkForUpdates().catch((err) => {
        console.error('Startup update check failed:', err);
      });
    }, 3500);
  }
}

function getCasesFilePath(): string {
  return path.join(app.getPath('userData'), 'maum-forest-cases.json');
}

function createWindow(): void {
  const isDev = !app.isPackaged;
  const iconPath = path.join(__dirname, '..', 'build', 'icon.png');

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1080,
    minHeight: 700,
    title: '마음숲 - 사례관리 가계도·생태도',
    backgroundColor: '#FFF9EC',
    autoHideMenuBar: true,
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  if (isDev && process.env.VITE_DEV_SERVER_URL !== 'off') {
    const devUrl = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173';
    mainWindow.loadURL(devUrl).catch(() => {
      mainWindow?.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
    });
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  createWindow();
  setupAutoUpdater();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// IPC: Persistent local storage in userData
ipcMain.handle('cases:load', async () => {
  try {
    const filePath = getCasesFilePath();
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw);
  } catch (err) {
    console.error('Failed to load cases:', err);
    return null;
  }
});

ipcMain.handle('cases:save', async (_event, payload: unknown) => {
  try {
    const filePath = getCasesFilePath();
    const tmpPath = `${filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), 'utf-8');
    fs.renameSync(tmpPath, filePath);
    return { ok: true, path: filePath };
  } catch (err) {
    console.error('Failed to save cases:', err);
    return { ok: false, error: String(err) };
  }
});

ipcMain.handle('file:exportCase', async (_event, suggestedName: string, jsonText: string) => {
  if (!mainWindow) return { ok: false, canceled: true };
  const result = await dialog.showSaveDialog(mainWindow, {
    title: '사례 파일 내보내기',
    defaultPath: `${suggestedName}.maum.json`,
    filters: [
      { name: '마음숲 사례 파일', extensions: ['maum.json', 'json'] },
      { name: '모든 파일', extensions: ['*'] },
    ],
  });
  if (result.canceled || !result.filePath) {
    return { ok: false, canceled: true };
  }
  fs.writeFileSync(result.filePath, jsonText, 'utf-8');
  return { ok: true, filePath: result.filePath };
});

ipcMain.handle('file:importCase', async () => {
  if (!mainWindow) return { ok: false, canceled: true };
  const result = await dialog.showOpenDialog(mainWindow, {
    title: '사례 파일 불러오기',
    properties: ['openFile'],
    filters: [
      { name: '마음숲 사례 파일', extensions: ['json'] },
      { name: '모든 파일', extensions: ['*'] },
    ],
  });
  if (result.canceled || result.filePaths.length === 0) {
    return { ok: false, canceled: true };
  }
  const content = fs.readFileSync(result.filePaths[0], 'utf-8');
  return { ok: true, content, filePath: result.filePaths[0] };
});

ipcMain.handle('file:savePng', async (_event, suggestedName: string, dataUrl: string) => {
  if (!mainWindow) return { ok: false, canceled: true };
  const result = await dialog.showSaveDialog(mainWindow, {
    title: '이미지(PNG)로 저장',
    defaultPath: `${suggestedName}.png`,
    filters: [{ name: 'PNG 이미지', extensions: ['png'] }],
  });
  if (result.canceled || !result.filePath) {
    return { ok: false, canceled: true };
  }
  const base64 = dataUrl.replace(/^data:image\/png;base64,/, '');
  fs.writeFileSync(result.filePath, Buffer.from(base64, 'base64'));
  return { ok: true, filePath: result.filePath };
});

ipcMain.handle('file:savePdf', async (_event, suggestedName: string) => {
  if (!mainWindow) return { ok: false, canceled: true };
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'PDF 보고서로 저장',
    defaultPath: `${suggestedName}.pdf`,
    filters: [{ name: 'PDF 문서', extensions: ['pdf'] }],
  });
  if (result.canceled || !result.filePath) {
    return { ok: false, canceled: true };
  }
  const pdfBuffer = await mainWindow.webContents.printToPDF({
    landscape: true,
    printBackground: true,
    pageSize: 'A4',
  });
  fs.writeFileSync(result.filePath, pdfBuffer);
  return { ok: true, filePath: result.filePath };
});

ipcMain.handle('file:saveHtml', async (_event, suggestedName: string, htmlText: string) => {
  if (!mainWindow) return { ok: false, canceled: true };
  const result = await dialog.showSaveDialog(mainWindow, {
    title: '움직이는 인터랙티브 가계도(HTML) 저장',
    defaultPath: `${suggestedName}.html`,
    filters: [{ name: '움직이는 HTML 파일', extensions: ['html'] }],
  });
  if (result.canceled || !result.filePath) {
    return { ok: false, canceled: true };
  }
  fs.writeFileSync(result.filePath, htmlText, 'utf-8');
  return { ok: true, filePath: result.filePath };
});

ipcMain.handle(
  'file:saveBinary',
  async (
    _event,
    suggestedName: string,
    ext: string,
    base64Data: string,
    filterName: string
  ) => {
    if (!mainWindow) return { ok: false, canceled: true };
    const cleanExt = ext.replace(/^\./, '');
    const result = await dialog.showSaveDialog(mainWindow, {
      title: `${filterName} 저장`,
      defaultPath: `${suggestedName}.${cleanExt}`,
      filters: [{ name: filterName, extensions: [cleanExt] }],
    });
    if (result.canceled || !result.filePath) {
      return { ok: false, canceled: true };
    }
    fs.writeFileSync(result.filePath, Buffer.from(base64Data, 'base64'));
    return { ok: true, filePath: result.filePath };
  }
);

ipcMain.handle('app:getDataDir', async () => {
  return app.getPath('userData');
});

ipcMain.handle('app:getVersion', async () => {
  return app.getVersion();
});

ipcMain.handle('updater:check', async () => {
  if (!app.isPackaged) {
    sendUpdateStatus({
      state: 'not-available',
      message: '개발 모드입니다. 설치형 버전에서 GitHub 자동 업데이트가 동작합니다.',
    });
    return { ok: true, dev: true };
  }
  try {
    await autoUpdater.checkForUpdates();
    return { ok: true };
  } catch (err) {
    sendUpdateStatus({ state: 'error', message: '업데이트 확인에 실패했습니다.' });
    return { ok: false, error: String(err) };
  }
});

ipcMain.handle('updater:install', async () => {
  autoUpdater.quitAndInstall(false, true);
});
