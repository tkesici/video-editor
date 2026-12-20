import { app, BrowserWindow, protocol } from 'electron';
import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { Readable } from 'stream';
import {
  decodeMediaUrl,
  detectCapabilities,
  generateProxyForAsset,
  probeMedia,
  resolveBinaries,
} from '../electron/ffmpeg';
import { startExportJob } from '../electron/exporter';
import { DEFAULT_EFFECTS, DEFAULT_TRANSFORM } from '../src/shared/presets';
import { MediaAsset, ProjectSettings, TimelineClip, Track } from '../src/shared/types';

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

const LOG_PATH = path.resolve('dist-electron/e2e-result.log');
fs.writeFileSync(LOG_PATH, '');
function log(...args: any[]) {
  const line = args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ');
  fs.appendFileSync(LOG_PATH, line + '\n');
  console.log(line);
}

const TEST_USER_DATA = path.resolve('dist-electron/.e2e-userdata');
fs.mkdirSync(TEST_USER_DATA, { recursive: true });
app.setPath('userData', TEST_USER_DATA);
app.setPath('temp', path.resolve('dist-electron/.e2e-temp'));
fs.mkdirSync(path.resolve('dist-electron/.e2e-temp'), { recursive: true });

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

function runFfmpegSync(ffmpegPath: string, args: string[]) {
  execFileSync(ffmpegPath, args, { stdio: 'pipe' });
}

function probeRaw(ffprobePath: string, filePath: string): any {
  const out = execFileSync(
    ffprobePath,
    ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', filePath],
    { encoding: 'utf8' }
  );
  return JSON.parse(out);
}

app.whenReady().then(async () => {
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'novacut-e2e-'));
  log('E2E test dir:', workDir);

  try {
    // Register media protocol for BrowserWindow verification
    protocol.handle('media', async (request) => {
      const filePath = decodeMediaUrl(request.url);
      if (!filePath || !fs.existsSync(filePath)) return new Response('404', { status: 404 });
      const nodeStream = fs.createReadStream(filePath);
      return new Response(Readable.toWeb(nodeStream) as ReadableStream, { status: 200 });
    });

    // 1. Capabilities
    const caps = await detectCapabilities();
    log('FFmpeg version:', caps.ffmpegVersion);
    log('Hardware encoders:', caps.hwEncoders);
    assert(caps.ffmpegVersion !== 'unknown', 'FFmpeg version detected');

    const { ffmpegPath, ffprobePath } = resolveBinaries();

    // 2. Generate synthetic sample media across many extensions
    const samples: Record<string, string> = {
      mp4: path.join(workDir, 'clip.mp4'),
      mkv: path.join(workDir, 'clip.mkv'),
      avi: path.join(workDir, 'clip.avi'),
      mov: path.join(workDir, 'clip.mov'),
      webm: path.join(workDir, 'clip.webm'),
      flv: path.join(workDir, 'clip.flv'),
      ts: path.join(workDir, 'clip.ts'),
      mp3: path.join(workDir, 'tone.mp3'),
      wav: path.join(workDir, 'tone.wav'),
      flac: path.join(workDir, 'tone.flac'),
      png: path.join(workDir, 'overlay.png'),
      jpg: path.join(workDir, 'photo.jpg'),
      gif: path.join(workDir, 'anim.gif'),
    };

    runFfmpegSync(ffmpegPath, [
      '-y',
      '-f', 'lavfi', '-i', 'testsrc=duration=3:size=640x360:rate=30',
      '-f', 'lavfi', '-i', 'sine=frequency=440:duration=3',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac',
      samples.mp4,
    ]);
    runFfmpegSync(ffmpegPath, ['-y', '-i', samples.mp4, '-c:v', 'libx264', '-c:a', 'ac3', samples.mkv]);
    runFfmpegSync(ffmpegPath, ['-y', '-i', samples.mp4, '-c:v', 'mpeg4', '-c:a', 'libmp3lame', samples.avi]);
    runFfmpegSync(ffmpegPath, ['-y', '-i', samples.mp4, '-c:v', 'libx264', '-c:a', 'pcm_s16le', samples.mov]);
    runFfmpegSync(ffmpegPath, ['-y', '-i', samples.mp4, '-c:v', 'libvpx', '-c:a', 'libopus', samples.webm]);
    runFfmpegSync(ffmpegPath, ['-y', '-i', samples.mp4, '-c:v', 'flv1', '-c:a', 'libmp3lame', samples.flv]);
    runFfmpegSync(ffmpegPath, ['-y', '-i', samples.mp4, '-c:v', 'libx264', '-c:a', 'aac', samples.ts]);
    runFfmpegSync(ffmpegPath, ['-y', '-f', 'lavfi', '-i', 'sine=frequency=523:duration=3', '-c:a', 'libmp3lame', samples.mp3]);
    runFfmpegSync(ffmpegPath, ['-y', '-f', 'lavfi', '-i', 'sine=frequency=523:duration=3', samples.wav]);
    runFfmpegSync(ffmpegPath, ['-y', '-f', 'lavfi', '-i', 'sine=frequency=523:duration=3', '-c:a', 'flac', samples.flac]);
    runFfmpegSync(ffmpegPath, ['-y', '-f', 'lavfi', '-i', 'color=c=red:s=200x100:d=1', '-frames:v', '1', samples.png]);
    runFfmpegSync(ffmpegPath, ['-y', '-f', 'lavfi', '-i', 'color=c=blue:s=320x240:d=1', '-frames:v', '1', samples.jpg]);
    runFfmpegSync(ffmpegPath, ['-y', '-i', samples.mp4, '-vf', 'fps=10,scale=160:-1', '-t', '1.5', samples.gif]);

    // 3. Probe all generated formats
    const probed: Record<string, MediaAsset> = {};
    for (const [key, p] of Object.entries(samples)) {
      const asset = await probeMedia(p);
      probed[key] = asset;
      log(
        `Probed .${key}: type=${asset.type}, dur=${asset.duration.toFixed(2)}s, proxy=${asset.proxyStatus}, thumb=${Boolean(asset.thumbnailUrl)}, wave=${asset.waveformPeaks?.length || 0}`
      );
      assert(asset.duration > 0, `Duration valid for ${key}`);
    }

    // 4. Test Proxy generation on non-native AVI and MKV
    assert(probed.avi.proxyStatus === 'pending', 'AVI marked for proxy');
    const aviProxy = await generateProxyForAsset(probed.avi, () => {});
    assert(fs.existsSync(aviProxy.proxyPath), 'AVI proxy generated');
    log('AVI proxy generated:', aviProxy.proxyPath);

    // 5. Test Multi-Track Export Engine (Trim + Speed + Color + Image Overlay + Audio Mix + PNG Text Overlay)
    const project: ProjectSettings = {
      name: 'E2E Test',
      width: 1280,
      height: 720,
      fps: 30,
      backgroundColor: '#000000',
      inPoint: null,
      outPoint: null,
    };

    const tracks: Track[] = [
      { id: 'v2', name: 'V2', type: 'video', muted: false, solo: false, locked: false, visible: true, height: 60 },
      { id: 'v1', name: 'V1', type: 'video', muted: false, solo: false, locked: false, visible: true, height: 68 },
      { id: 'a1', name: 'A1', type: 'audio', muted: false, solo: false, locked: false, visible: true, height: 54 },
    ];

    // 1x1 transparent PNG data URL for text clip test
    const tinyPngDataUrl =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mNk+M9Qz0AEYBxVSF+FAAhKDveksOjmAAAAAElFTkSuQmCC';

    const clips: TimelineClip[] = [
      {
        id: 'c1',
        trackId: 'v1',
        kind: 'video',
        assetId: probed.mkv.id,
        name: 'Trimmed MKV',
        startTime: 0,
        duration: 1.5,
        sourceIn: 0.5,
        sourceOut: 2.0,
        maxSourceDuration: probed.mkv.duration,
        speed: 1,
        reverse: false,
        volume: 0.8,
        muted: false,
        audioFadeIn: 0.2,
        audioFadeOut: 0.2,
        audioPan: 0,
        transitionIn: 'fade',
        transitionInDuration: 0.3,
        transitionOut: 'dipBlack',
        transitionOutDuration: 0.3,
        effects: { ...DEFAULT_EFFECTS, contrast: 1.2, saturation: 1.3, vignette: 0.3 },
        transform: { ...DEFAULT_TRANSFORM },
      },
      {
        id: 'c2',
        trackId: 'v2',
        kind: 'image',
        assetId: probed.png.id,
        name: 'PNG Logo',
        startTime: 0.2,
        duration: 1.2,
        sourceIn: 0,
        sourceOut: 1.2,
        maxSourceDuration: 3600,
        speed: 1,
        reverse: false,
        volume: 1,
        muted: true,
        audioFadeIn: 0,
        audioFadeOut: 0,
        audioPan: 0,
        transitionIn: 'fade',
        transitionInDuration: 0.2,
        transitionOut: 'fade',
        transitionOutDuration: 0.2,
        effects: { ...DEFAULT_EFFECTS },
        transform: { ...DEFAULT_TRANSFORM, scale: 0.25, x: 300, y: -200, opacity: 0.85 },
      },
      {
        id: 'c3',
        trackId: 'v2',
        kind: 'text',
        name: 'Text Overlay',
        startTime: 0.1,
        duration: 1.4,
        sourceIn: 0,
        sourceOut: 1.4,
        maxSourceDuration: 3600,
        speed: 1,
        reverse: false,
        volume: 1,
        muted: true,
        audioFadeIn: 0,
        audioFadeOut: 0,
        audioPan: 0,
        transitionIn: 'fade',
        transitionInDuration: 0.2,
        transitionOut: 'fade',
        transitionOutDuration: 0.2,
        effects: { ...DEFAULT_EFFECTS },
        transform: { ...DEFAULT_TRANSFORM },
      },
      {
        id: 'c4',
        trackId: 'a1',
        kind: 'audio',
        assetId: probed.mp3.id,
        name: 'BG MP3',
        startTime: 0,
        duration: 1.6,
        sourceIn: 0.2,
        sourceOut: 1.8,
        maxSourceDuration: probed.mp3.duration,
        speed: 1,
        reverse: false,
        volume: 0.4,
        muted: false,
        audioFadeIn: 0.2,
        audioFadeOut: 0.3,
        audioPan: 0,
        transitionIn: 'none',
        transitionInDuration: 0,
        transitionOut: 'none',
        transitionOutDuration: 0,
        effects: { ...DEFAULT_EFFECTS },
        transform: { ...DEFAULT_TRANSFORM },
      },
    ];

    const exportTargets: Array<{
      ext: string;
      container: any;
      videoCodec: string;
      audioCodec: string;
    }> = [
      { ext: 'mp4', container: 'mp4', videoCodec: 'libx264', audioCodec: 'aac' },
      { ext: 'mkv', container: 'mkv', videoCodec: 'libx264', audioCodec: 'libopus' },
      { ext: 'webm', container: 'webm', videoCodec: 'libvpx-vp9', audioCodec: 'libopus' },
      { ext: 'gif', container: 'gif', videoCodec: 'gif', audioCodec: '' },
      { ext: 'mp3', container: 'mp3', videoCodec: '', audioCodec: 'libmp3lame' },
    ];

    for (const tgt of exportTargets) {
      const outPath = path.join(workDir, `out.${tgt.ext}`);
      await new Promise<void>((resolve, reject) => {
        startExportJob(
          `e2e-${tgt.ext}`,
          project,
          tracks,
          clips,
          Object.values(probed),
          {
            outputPath: outPath,
            container: tgt.container,
            videoCodec: tgt.videoCodec,
            audioCodec: tgt.audioCodec,
            width: 640,
            height: 360,
            fps: 24,
            qualityMode: 'crf',
            crf: 24,
            videoBitrateKbps: 2000,
            preset: 'ultrafast',
            audioBitrateKbps: 128,
            sampleRate: 48000,
            rangeMode: 'all',
            gifFps: 10,
            textOverlays: { c3: tinyPngDataUrl },
          },
          (p) => {
            if (p.status === 'completed') resolve();
            if (p.status === 'error') reject(new Error(p.error || 'export error'));
          }
        );
      });

      assert(fs.existsSync(outPath) && fs.statSync(outPath).size > 500, `Output valid: ${outPath}`);
      const info = probeRaw(ffprobePath, outPath);
      log(
        `Exported .${tgt.ext}: size=${fs.statSync(outPath).size} bytes, streams=${info.streams?.length}`
      );
    }

    // 6. Verify real Renderer UI loads cleanly in BrowserWindow with zero errors
    const win = new BrowserWindow({
      show: false,
      width: 1280,
      height: 800,
      webPreferences: {
        preload: path.resolve('dist-electron/preload.cjs'),
        contextIsolation: true,
        nodeIntegration: false,
      },
    });

    const consoleErrors: string[] = [];
    win.webContents.on('console-message', (_e, level, msg) => {
      if (level >= 3) consoleErrors.push(msg);
    });
    win.webContents.on('render-process-gone', (_e, details) => {
      throw new Error(`Renderer crashed: ${details.reason}`);
    });

    await win.loadFile(path.resolve('dist/index.html'));
    await new Promise((r) => setTimeout(r, 1500));

    const domCheck = await win.webContents.executeJavaScript(`
      (() => {
        const root = document.getElementById('root');
        const text = root?.innerText || '';
        const buttons = document.querySelectorAll('button').length;
        const canvases = document.querySelectorAll('canvas').length;
        const hasLogo = Boolean(document.querySelector('svg[aria-label="Video Editor"]'));
        const hasBridge = typeof window.novacut === 'object' && typeof window.novacut.startExport === 'function';
        return {
          textLen: text.length,
          hasTitle: text.includes('Video Editor'),
          hasOldBrand: text.includes('NovaCut'),
          hasLogo,
          buttons,
          canvases,
          hasBridge,
        };
      })();
    `);

    log('UI DOM check:', domCheck);
    assert(domCheck.textLen > 50, 'UI rendered content');
    assert(domCheck.hasTitle && !domCheck.hasOldBrand, 'App branded as Video Editor');
    assert(domCheck.hasLogo, 'Favicon C logo mounted');
    assert(domCheck.buttons >= 15, 'UI rendered toolbar & dock buttons');
    assert(domCheck.canvases >= 1, 'Preview canvas mounted');
    assert(domCheck.hasBridge, 'Preload IPC bridge active');

    // Verify keyboard shortcuts modal ('?') + Escape close + Preview right-click menu
    win.webContents.sendInputEvent({ type: 'keyDown', keyCode: '?', modifiers: ['shift'] });
    await new Promise((r) => setTimeout(r, 150));
    const shortcutsOpen = await win.webContents.executeJavaScript(`document.body.innerText.includes('Klavye Kısayolları')`);
    assert(shortcutsOpen, 'Shortcuts modal opens with ?');
    win.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' });
    await new Promise((r) => setTimeout(r, 150));
    await win.webContents.executeJavaScript(`
      (() => {
        const c = document.querySelector('canvas');
        if (c) {
          const r = c.getBoundingClientRect();
          c.dispatchEvent(new MouseEvent('contextmenu', {
            bubbles: true, cancelable: true, clientX: r.left + 40, clientY: r.top + 40, button: 2
          }));
        }
      })();
    `);
    await new Promise((r) => setTimeout(r, 150));
    const viewerCtxOpen = await win.webContents.executeJavaScript(
      `(document.body.textContent || '').includes('Giriş İşaretle (I)') && (document.body.textContent || '').includes('Kareyi PNG Kaydet')`
    );
    assert(viewerCtxOpen, 'Preview right-click context menu opens');

    assert(consoleErrors.length === 0, `Console errors: ${consoleErrors.join('; ')}`);

    win.destroy();
    log('ALL E2E CHECKS PASSED!');
    fs.rmSync(workDir, { recursive: true, force: true });
    app.exit(0);
  } catch (err: any) {
    log('E2E TEST FAILED:', err?.stack || err?.message || String(err));
    fs.rmSync(workDir, { recursive: true, force: true });
    app.exit(1);
  }
});
