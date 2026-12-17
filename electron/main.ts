import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  protocol,
  shell,
} from 'electron';
import fs from 'fs';
import path from 'path';
import { Readable } from 'stream';
import {
  decodeMediaUrl,
  detectCapabilities,
  generateProxyForAsset,
  probeMedia,
} from './ffmpeg';
import { cancelExportJob, startExportJob } from './exporter';
import {
  ALL_MEDIA_EXTENSIONS,
  AUDIO_EXTENSIONS,
  IMAGE_EXTENSIONS,
  VIDEO_EXTENSIONS,
} from '../src/shared/formats';
import {
  ExportConfig,
  MediaAsset,
  ProjectSettings,
  SavedProject,
  TimelineClip,
  Track,
} from '../src/shared/types';

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'media',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      bypassCSP: true,
      corsEnabled: true,
    },
  },
]);

let mainWindow: BrowserWindow | null = null;
const proxyQueue: MediaAsset[] = [];
let proxyRunning = false;

const MIME_MAP: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.ogv': 'video/ogg',
  '.mkv': 'video/x-matroska',
  '.mov': 'video/quicktime',
  '.avi': 'video/x-msvideo',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/opus',
  '.flac': 'audio/flac',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.bmp': 'image/bmp',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
};

function registerMediaProtocol() {
  protocol.handle('media', async (request) => {
    const filePath = decodeMediaUrl(request.url);
    if (!filePath || !fs.existsSync(filePath)) {
      return new Response('Not found', { status: 404 });
    }

    const stat = fs.statSync(filePath);
    const total = stat.size;
    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_MAP[ext] || 'application/octet-stream';
    const rangeHeader = request.headers.get('range');

    if (rangeHeader) {
      const match = rangeHeader.match(/bytes=(\d*)-(\d*)/);
      if (match) {
        const start = match[1] ? parseInt(match[1], 10) : 0;
        const end = match[2] ? Math.min(total - 1, parseInt(match[2], 10)) : total - 1;

        if (start >= total || start > end) {
          return new Response(null, {
            status: 416,
            headers: { 'Content-Range': `bytes */${total}` },
          });
        }

        const chunkSize = end - start + 1;
        const nodeStream = fs.createReadStream(filePath, { start, end });
        const webStream = Readable.toWeb(nodeStream) as ReadableStream;
        return new Response(webStream, {
          status: 206,
          headers: {
            'Content-Type': contentType,
            'Content-Length': String(chunkSize),
            'Content-Range': `bytes ${start}-${end}/${total}`,
            'Accept-Ranges': 'bytes',
            'Access-Control-Allow-Origin': '*',
            'Cache-Control': 'no-cache',
          },
        });
      }
    }

    const nodeStream = fs.createReadStream(filePath);
    const webStream = Readable.toWeb(nodeStream) as ReadableStream;
    return new Response(webStream, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Length': String(total),
        'Accept-Ranges': 'bytes',
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'no-cache',
      },
    });
  });
}

async function processProxyQueue() {
  if (proxyRunning) return;
  proxyRunning = true;

  while (proxyQueue.length > 0) {
    const asset = proxyQueue.shift()!;
    mainWindow?.webContents.send('media:proxy-update', {
      assetId: asset.id,
      proxyStatus: 'generating',
      proxyProgress: 2,
    });

    try {
      const { proxyPath, proxyUrl } = await generateProxyForAsset(asset, (pct) => {
        mainWindow?.webContents.send('media:proxy-update', {
          assetId: asset.id,
          proxyStatus: 'generating',
          proxyProgress: pct,
        });
      });

      mainWindow?.webContents.send('media:proxy-update', {
        assetId: asset.id,
        proxyStatus: 'ready',
        proxyProgress: 100,
        proxyPath,
        proxyUrl,
      });
    } catch (err) {
      console.error('Proxy failed for', asset.path, err);
      mainWindow?.webContents.send('media:proxy-update', {
        assetId: asset.id,
        proxyStatus: 'failed',
        proxyProgress: 0,
      });
    }
  }

  proxyRunning = false;
}

function enqueueProxyIfNeeded(asset: MediaAsset) {
  if (asset.proxyStatus === 'pending') {
    proxyQueue.push(asset);
    void processProxyQueue();
  }
}

function createWindow() {
  const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);
  const preloadPath = path.join(__dirname, 'preload.cjs');

  const isMac = process.platform === 'darwin';
  const iconPngPath = path.join(app.getAppPath(), 'build-resources', 'icon.png');

  mainWindow = new BrowserWindow({
    width: 1480,
    height: 920,
    minWidth: 1100,
    minHeight: 700,
    title: 'Video Editor',
    icon: fs.existsSync(iconPngPath) ? iconPngPath : undefined,
    frame: isMac,
    ...(isMac
      ? { titleBarStyle: 'hiddenInset' as const, trafficLightPosition: { x: 14, y: 14 } }
      : {}),
    backgroundColor: '#16171a',
    show: false,
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.maximize();
    mainWindow?.show();
  });

  mainWindow.on('maximize', () => {
    mainWindow?.webContents.send('window:maximized-changed', true);
  });
  mainWindow.on('unmaximize', () => {
    mainWindow?.webContents.send('window:maximized-changed', false);
  });

  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    void mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    void mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

function registerIpcHandlers() {
  ipcMain.handle('window:minimize', () => mainWindow?.minimize());
  ipcMain.handle('window:maximize', () => {
    if (!mainWindow) return false;
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
    return mainWindow.isMaximized();
  });
  ipcMain.handle('window:close', () => mainWindow?.close());
  ipcMain.handle('window:is-maximized', () => mainWindow?.isMaximized() ?? false);

  ipcMain.handle('app:get-capabilities', async () => {
    return detectCapabilities();
  });

  ipcMain.handle('dialog:open-media', async () => {
    if (!mainWindow) return [];
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Medya Dosyaları Seç / Import Media',
      properties: ['openFile', 'multiSelections'],
      filters: [
        { name: 'Tüm Medya Dosyaları (Video, Ses, Görsel)', extensions: ALL_MEDIA_EXTENSIONS },
        { name: 'Video Dosyaları', extensions: VIDEO_EXTENSIONS },
        { name: 'Ses Dosyaları', extensions: AUDIO_EXTENSIONS },
        { name: 'Görsel Dosyaları', extensions: IMAGE_EXTENSIONS },
        { name: 'Tüm Dosyalar (*.*)', extensions: ['*'] },
      ],
    });
    if (res.canceled) return [];
    return res.filePaths;
  });

  ipcMain.handle('media:import-paths', async (_event, filePaths: string[]) => {
    const imported: MediaAsset[] = [];
    const errors: { path: string; error: string }[] = [];

    for (const filePath of filePaths) {
      try {
        if (!fs.existsSync(filePath)) continue;
        const stat = fs.statSync(filePath);
        if (stat.isDirectory()) continue;
        const asset = await probeMedia(filePath);
        imported.push(asset);
        enqueueProxyIfNeeded(asset);
      } catch (err: any) {
        errors.push({ path: filePath, error: err?.message || String(err) });
      }
    }

    return { imported, errors };
  });

  ipcMain.handle('dialog:save-export', async (_event, defaultName: string, ext: string) => {
    if (!mainWindow) return null;
    const res = await dialog.showSaveDialog(mainWindow, {
      title: 'Dışa Aktarılacak Dosya / Save Export',
      defaultPath: path.join(app.getPath('videos'), `${defaultName}.${ext}`),
      filters: [
        { name: `${ext.toUpperCase()} Dosyası`, extensions: [ext] },
        { name: 'Tüm Dosyalar', extensions: ['*'] },
      ],
    });
    return res.canceled ? null : res.filePath;
  });

  ipcMain.handle('dialog:save-project', async (_event, defaultName: string) => {
    if (!mainWindow) return null;
    const res = await dialog.showSaveDialog(mainWindow, {
      title: 'Projeyi Kaydet / Save Project',
      defaultPath: path.join(app.getPath('documents'), `${defaultName}.ncproj`),
      filters: [{ name: 'NovaCut Project (.ncproj)', extensions: ['ncproj'] }],
    });
    return res.canceled ? null : res.filePath;
  });

  ipcMain.handle('dialog:open-project', async () => {
    if (!mainWindow) return null;
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Proje Aç / Open Project',
      properties: ['openFile'],
      filters: [{ name: 'NovaCut Project (.ncproj)', extensions: ['ncproj'] }],
    });
    return res.canceled || res.filePaths.length === 0 ? null : res.filePaths[0];
  });

  ipcMain.handle('project:write-file', async (_event, filePath: string, data: SavedProject) => {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
    return true;
  });

  ipcMain.handle('project:read-file', async (_event, filePath: string) => {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as SavedProject;
    // Re-queue proxies if needed for missing cache files
    for (const asset of parsed.assets) {
      if (asset.proxyStatus === 'ready' && asset.proxyPath && !fs.existsSync(asset.proxyPath)) {
        asset.proxyStatus = 'pending';
        enqueueProxyIfNeeded(asset);
      }
    }
    return parsed;
  });

  ipcMain.handle(
    'snapshot:save-dataurl',
    async (_event, dataUrl: string, defaultName: string) => {
      if (!mainWindow) return null;
      const res = await dialog.showSaveDialog(mainWindow, {
        title: 'Kareyi PNG Olarak Kaydet',
        defaultPath: path.join(app.getPath('pictures'), `${defaultName}.png`),
        filters: [{ name: 'PNG Image', extensions: ['png'] }],
      });
      if (res.canceled || !res.filePath) return null;
      const base64 = dataUrl.replace(/^data:image\/png;base64,/, '');
      fs.writeFileSync(res.filePath, Buffer.from(base64, 'base64'));
      return res.filePath;
    }
  );

  ipcMain.handle(
    'export:start',
    async (
      _event,
      payload: {
        jobId: string;
        project: ProjectSettings;
        tracks: Track[];
        clips: TimelineClip[];
        assets: MediaAsset[];
        config: ExportConfig;
      }
    ) => {
      startExportJob(
        payload.jobId,
        payload.project,
        payload.tracks,
        payload.clips,
        payload.assets,
        payload.config,
        (progress) => {
          mainWindow?.webContents.send('export:progress', progress);
        }
      );
      return true;
    }
  );

  ipcMain.handle('export:cancel', async (_event, jobId: string) => {
    return cancelExportJob(jobId);
  });

  ipcMain.handle('shell:show-item', async (_event, filePath: string) => {
    shell.showItemInFolder(filePath);
  });

  ipcMain.handle('shell:open-path', async (_event, filePath: string) => {
    return shell.openPath(filePath);
  });
}

app.whenReady().then(() => {
  registerMediaProtocol();
  registerIpcHandlers();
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
