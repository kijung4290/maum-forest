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

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}

export {};
