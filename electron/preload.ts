import { contextBridge, ipcRenderer } from 'electron';

export interface UpdateStatusPayload {
  state: 'idle' | 'checking' | 'available' | 'not-available' | 'downloading' | 'downloaded' | 'error';
  version?: string;
  percent?: number;
  message?: string;
}

export interface ElectronAPI {
  isElectron: boolean;
  loadCases: () => Promise<unknown | null>;
  saveCases: (payload: unknown) => Promise<{ ok: boolean; path?: string; error?: string }>;
  exportCaseFile: (
    suggestedName: string,
    jsonText: string
  ) => Promise<{ ok: boolean; canceled?: boolean; filePath?: string }>;
  importCaseFile: () => Promise<{
    ok: boolean;
    canceled?: boolean;
    content?: string;
    filePath?: string;
  }>;
  saveImagePng: (
    suggestedName: string,
    dataUrl: string
  ) => Promise<{ ok: boolean; canceled?: boolean; filePath?: string }>;
  savePdf: (
    suggestedName: string
  ) => Promise<{ ok: boolean; canceled?: boolean; filePath?: string }>;
  saveHtmlFile: (
    suggestedName: string,
    htmlText: string
  ) => Promise<{ ok: boolean; canceled?: boolean; filePath?: string }>;
  saveBinaryFile: (
    suggestedName: string,
    ext: string,
    base64Data: string,
    filterName: string
  ) => Promise<{ ok: boolean; canceled?: boolean; filePath?: string }>;
  getDataDir: () => Promise<string>;
  getVersion: () => Promise<string>;
  checkForUpdates: () => Promise<{ ok: boolean; dev?: boolean; error?: string }>;
  installUpdate: () => Promise<void>;
  onUpdateStatus: (callback: (payload: UpdateStatusPayload) => void) => () => void;
}

const api: ElectronAPI = {
  isElectron: true,
  loadCases: () => ipcRenderer.invoke('cases:load'),
  saveCases: (payload) => ipcRenderer.invoke('cases:save', payload),
  exportCaseFile: (suggestedName, jsonText) =>
    ipcRenderer.invoke('file:exportCase', suggestedName, jsonText),
  importCaseFile: () => ipcRenderer.invoke('file:importCase'),
  saveImagePng: (suggestedName, dataUrl) =>
    ipcRenderer.invoke('file:savePng', suggestedName, dataUrl),
  savePdf: (suggestedName) => ipcRenderer.invoke('file:savePdf', suggestedName),
  saveHtmlFile: (suggestedName, htmlText) =>
    ipcRenderer.invoke('file:saveHtml', suggestedName, htmlText),
  saveBinaryFile: (suggestedName, ext, base64Data, filterName) =>
    ipcRenderer.invoke('file:saveBinary', suggestedName, ext, base64Data, filterName),
  getDataDir: () => ipcRenderer.invoke('app:getDataDir'),
  getVersion: () => ipcRenderer.invoke('app:getVersion'),
  checkForUpdates: () => ipcRenderer.invoke('updater:check'),
  installUpdate: () => ipcRenderer.invoke('updater:install'),
  onUpdateStatus: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: UpdateStatusPayload) => {
      callback(payload);
    };
    ipcRenderer.on('updater:status', listener);
    return () => ipcRenderer.removeListener('updater:status', listener);
  },
};

contextBridge.exposeInMainWorld('electronAPI', api);
