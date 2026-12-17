import { contextBridge, ipcRenderer, webUtils } from 'electron';
import {
  ExportConfig,
  ExportProgress,
  MediaAsset,
  ProjectSettings,
  SavedProject,
  SystemCapabilities,
  TimelineClip,
  Track,
} from '../src/shared/types';

export interface ProxyUpdatePayload {
  assetId: string;
  proxyStatus: MediaAsset['proxyStatus'];
  proxyProgress?: number;
  proxyPath?: string;
  proxyUrl?: string;
}

const api = {
  platform: process.platform,
  minimizeWindow: () => ipcRenderer.invoke('window:minimize'),
  maximizeWindow: () => ipcRenderer.invoke('window:maximize'),
  closeWindow: () => ipcRenderer.invoke('window:close'),
  isMaximized: (): Promise<boolean> => ipcRenderer.invoke('window:is-maximized'),
  onMaximizedChanged: (cb: (maximized: boolean) => void) => {
    const handler = (_: unknown, val: boolean) => cb(val);
    ipcRenderer.on('window:maximized-changed', handler);
    return () => {
      ipcRenderer.removeListener('window:maximized-changed', handler);
    };
  },

  getCapabilities: (): Promise<SystemCapabilities> =>
    ipcRenderer.invoke('app:get-capabilities'),

  openMediaDialog: (): Promise<string[]> => ipcRenderer.invoke('dialog:open-media'),
  importMediaPaths: (
    paths: string[]
  ): Promise<{ imported: MediaAsset[]; errors: { path: string; error: string }[] }> =>
    ipcRenderer.invoke('media:import-paths', paths),

  getPathForFile: (file: File): string => {
    try {
      return webUtils.getPathForFile(file);
    } catch {
      return (file as any).path || '';
    }
  },

  onProxyUpdate: (cb: (payload: ProxyUpdatePayload) => void) => {
    const handler = (_: unknown, payload: ProxyUpdatePayload) => cb(payload);
    ipcRenderer.on('media:proxy-update', handler);
    return () => {
      ipcRenderer.removeListener('media:proxy-update', handler);
    };
  },

  chooseExportPath: (defaultName: string, ext: string): Promise<string | null> =>
    ipcRenderer.invoke('dialog:save-export', defaultName, ext),

  chooseSaveProjectPath: (defaultName: string): Promise<string | null> =>
    ipcRenderer.invoke('dialog:save-project', defaultName),

  chooseOpenProjectPath: (): Promise<string | null> =>
    ipcRenderer.invoke('dialog:open-project'),

  writeProjectFile: (filePath: string, data: SavedProject): Promise<boolean> =>
    ipcRenderer.invoke('project:write-file', filePath, data),

  readProjectFile: (filePath: string): Promise<SavedProject> =>
    ipcRenderer.invoke('project:read-file', filePath),

  saveSnapshotDataUrl: (dataUrl: string, defaultName: string): Promise<string | null> =>
    ipcRenderer.invoke('snapshot:save-dataurl', dataUrl, defaultName),

  startExport: (payload: {
    jobId: string;
    project: ProjectSettings;
    tracks: Track[];
    clips: TimelineClip[];
    assets: MediaAsset[];
    config: ExportConfig;
  }): Promise<boolean> => ipcRenderer.invoke('export:start', payload),

  cancelExport: (jobId: string): Promise<boolean> =>
    ipcRenderer.invoke('export:cancel', jobId),

  onExportProgress: (cb: (progress: ExportProgress) => void) => {
    const handler = (_: unknown, progress: ExportProgress) => cb(progress);
    ipcRenderer.on('export:progress', handler);
    return () => {
      ipcRenderer.removeListener('export:progress', handler);
    };
  },

  showInFolder: (filePath: string): Promise<void> =>
    ipcRenderer.invoke('shell:show-item', filePath),

  openOutputPath: (filePath: string): Promise<string> =>
    ipcRenderer.invoke('shell:open-path', filePath),
};

contextBridge.exposeInMainWorld('novacut', api);

export type NovaCutApi = typeof api;
