import { spawn, execFile } from 'child_process';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { app } from 'electron';
import {
  CHROMIUM_NATIVE_AUDIO_CODECS,
  CHROMIUM_NATIVE_IMAGE_EXTENSIONS,
  CHROMIUM_NATIVE_VIDEO_CODECS,
  CHROMIUM_NATIVE_VIDEO_CONTAINERS,
  IMAGE_EXTENSIONS,
  AUDIO_EXTENSIONS,
} from '../src/shared/formats';
import { MediaAsset, MediaType, SystemCapabilities } from '../src/shared/types';

let cachedFfmpegPath: string | null = null;
let cachedFfprobePath: string | null = null;

export function resolveBinaries(): { ffmpegPath: string; ffprobePath: string } {
  if (cachedFfmpegPath && cachedFfprobePath) {
    return { ffmpegPath: cachedFfmpegPath, ffprobePath: cachedFfprobePath };
  }

  const isWin = process.platform === 'win32';
  const ffmpegName = isWin ? 'ffmpeg.exe' : 'ffmpeg';
  const ffprobeName = isWin ? 'ffprobe.exe' : 'ffprobe';

  const osSubdir = isWin ? 'win' : 'mac';
  const candidates = [
    path.join(process.resourcesPath || '', 'bin'),
    path.join(app.getAppPath(), 'build-resources', 'bin', osSubdir),
    path.join(app.getAppPath(), 'build-resources', 'bin'),
    path.join(process.cwd(), 'build-resources', 'bin', osSubdir),
    path.join(process.cwd(), 'build-resources', 'bin'),
    ...(isWin ? [] : ['/opt/homebrew/bin', '/usr/local/bin', '/usr/bin']),
  ];

  let ffmpegPath = 'ffmpeg';
  let ffprobePath = 'ffprobe';

  for (const dir of candidates) {
    const f = path.join(dir, ffmpegName);
    const p = path.join(dir, ffprobeName);
    if (fs.existsSync(f) && fs.existsSync(p)) {
      if (!isWin) {
        try {
          fs.chmodSync(f, 0o755);
          fs.chmodSync(p, 0o755);
        } catch {
          // ignore
        }
      }
      ffmpegPath = f;
      ffprobePath = p;
      break;
    }
  }

  cachedFfmpegPath = ffmpegPath;
  cachedFfprobePath = ffprobePath;
  return { ffmpegPath, ffprobePath };
}

export function getCacheDir(): string {
  const dir = path.join(app.getPath('userData'), 'media-cache');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function encodeMediaUrl(filePath: string): string {
  const encoded = Buffer.from(filePath, 'utf8').toString('base64url');
  return `media://local/${encoded}`;
}

export function decodeMediaUrl(urlStr: string): string | null {
  try {
    const parsed = new URL(urlStr);
    const token = parsed.pathname.replace(/^\/+/, '');
    if (!token) return null;
    return Buffer.from(token, 'base64url').toString('utf8');
  } catch {
    return null;
  }
}

function execFileAsync(
  bin: string,
  args: string[],
  timeoutMs = 15000
): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    execFile(bin, args, { maxBuffer: 25 * 1024 * 1024, timeout: timeoutMs }, (err, stdout, stderr) => {
      if (err) {
        reject(new Error(`${err.message}\n${stderr}`));
        return;
      }
      resolve({ stdout: stdout.toString(), stderr: stderr.toString() });
    });
  });
}

function parseFps(rateStr?: string): number {
  if (!rateStr || rateStr === '0/0') return 30;
  const parts = rateStr.split('/');
  if (parts.length === 2) {
    const num = Number(parts[0]);
    const den = Number(parts[1]);
    if (den > 0 && num > 0) {
      const fps = num / den;
      if (fps > 0 && fps <= 240) return Math.round(fps * 1000) / 1000;
    }
  }
  const parsed = Number(rateStr);
  return Number.isFinite(parsed) && parsed > 0 && parsed <= 240 ? parsed : 30;
}

export async function detectCapabilities(): Promise<SystemCapabilities> {
  const { ffmpegPath, ffprobePath } = resolveBinaries();
  let ffmpegVersion = 'unknown';
  try {
    const { stdout } = await execFileAsync(ffmpegPath, ['-version'], 5000);
    const firstLine = stdout.split(/\r?\n/)[0] || '';
    ffmpegVersion = firstLine.replace('ffmpeg version ', '').trim();
  } catch {
    // ignore
  }

  const hwCandidates = [
    'h264_nvenc',
    'hevc_nvenc',
    'av1_nvenc',
    'h264_qsv',
    'hevc_qsv',
    'av1_qsv',
    'h264_amf',
    'hevc_amf',
    'av1_amf',
    'h264_videotoolbox',
    'hevc_videotoolbox',
  ];
  const hwEncoders: string[] = [];

  try {
    const { stdout } = await execFileAsync(ffmpegPath, ['-hide_banner', '-encoders'], 6000);
    const availableInBuild = hwCandidates.filter((enc) => stdout.includes(enc));

    await Promise.all(
      availableInBuild.map(async (enc) => {
        try {
          await execFileAsync(
            ffmpegPath,
            [
              '-hide_banner',
              '-loglevel',
              'error',
              '-f',
              'lavfi',
              '-i',
              'color=c=black:s=256x256:d=0.1',
              '-c:v',
              enc,
              '-f',
              'null',
              '-',
            ],
            3500
          );
          hwEncoders.push(enc);
        } catch {
          // GPU encoder not supported on current hardware
        }
      })
    );
  } catch {
    // ignore
  }

  return {
    ffmpegPath,
    ffprobePath,
    ffmpegVersion,
    hwEncoders,
  };
}

export async function probeMedia(filePath: string): Promise<MediaAsset> {
  const { ffprobePath } = resolveBinaries();
  const stat = fs.statSync(filePath);
  const ext = path.extname(filePath).replace(/^\./, '').toLowerCase();
  const name = path.basename(filePath);
  const id = crypto.createHash('md5').update(`${filePath}:${stat.size}:${stat.mtimeMs}`).digest('hex').slice(0, 16);

  const { stdout } = await execFileAsync(
    ffprobePath,
    ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', filePath],
    20000
  );

  const data = JSON.parse(stdout || '{}');
  const streams: any[] = Array.isArray(data.streams) ? data.streams : [];
  const format = data.format || {};

  // Ignore attached picture streams (cover art in MP3/FLAC) when detecting primary video
  const videoStream = streams.find(
    (s) => s.codec_type === 'video' && !(s.disposition && s.disposition.attached_pic === 1)
  );
  const audioStream = streams.find((s) => s.codec_type === 'audio');

  let duration = Number(format.duration) || Number(videoStream?.duration) || Number(audioStream?.duration) || 0;

  // Determine media type
  let type: MediaType = 'video';
  const isImageExt = IMAGE_EXTENSIONS.includes(ext);
  const isAudioExt = AUDIO_EXTENSIONS.includes(ext);

  if (isAudioExt && !videoStream) {
    type = 'audio';
  } else if (ext === 'gif') {
    const nbFrames = Number(videoStream?.nb_frames) || 0;
    type = nbFrames > 1 || duration > 0.15 ? 'video' : 'image';
  } else if (isImageExt) {
    type = 'image';
  } else if (!videoStream && audioStream) {
    type = 'audio';
  } else if (videoStream) {
    type = 'video';
  } else if (audioStream) {
    type = 'audio';
  }

  let width = Number(videoStream?.width) || 0;
  let height = Number(videoStream?.height) || 0;

  // Check display rotation metadata (90/270 phone videos)
  const rotTag = Number(videoStream?.tags?.rotate || 0);
  const sideDataRot = Number(
    videoStream?.side_data_list?.find((sd: any) => typeof sd.rotation === 'number')?.rotation || 0
  );
  const rotation = Math.abs(rotTag || sideDataRot);
  if (rotation === 90 || rotation === 270) {
    const tmp = width;
    width = height;
    height = tmp;
  }

  if (type === 'image') {
    duration = 5;
  }

  const fps = type === 'video' ? parseFps(videoStream?.avg_frame_rate || videoStream?.r_frame_rate) : 30;
  const videoCodec = videoStream?.codec_name?.toLowerCase();
  const audioCodec = audioStream?.codec_name?.toLowerCase();
  const hasVideo = type !== 'audio' && Boolean(videoStream);
  const hasAudio = Boolean(audioStream);

  // Check native Chromium playback support
  let isNative = false;
  if (type === 'image') {
    isNative = CHROMIUM_NATIVE_IMAGE_EXTENSIONS.has(ext);
  } else if (type === 'audio') {
    isNative =
      ['mp3', 'wav', 'aac', 'm4a', 'ogg', 'opus', 'flac', 'weba'].includes(ext) &&
      (!audioCodec || CHROMIUM_NATIVE_AUDIO_CODECS.has(audioCodec));
  } else {
    isNative =
      CHROMIUM_NATIVE_VIDEO_CONTAINERS.has(ext) &&
      Boolean(videoCodec && CHROMIUM_NATIVE_VIDEO_CODECS.has(videoCodec)) &&
      (!hasAudio || Boolean(audioCodec && CHROMIUM_NATIVE_AUDIO_CODECS.has(audioCodec)));
  }

  const mediaUrl = encodeMediaUrl(filePath);

  const asset: MediaAsset = {
    id,
    name,
    path: filePath,
    mediaUrl,
    proxyStatus: isNative ? 'native' : 'pending',
    type,
    extension: ext,
    fileSize: stat.size,
    duration: Math.max(0.1, duration),
    width,
    height,
    fps,
    hasVideo,
    hasAudio,
    videoCodec,
    audioCodec,
    sampleRate: audioStream?.sample_rate ? Number(audioStream.sample_rate) : undefined,
    channels: audioStream?.channels ? Number(audioStream.channels) : undefined,
    bitrate: format.bit_rate ? Number(format.bit_rate) : undefined,
    addedAt: Date.now(),
  };

  // Extract thumbnail & waveform quickly in parallel (non-blocking proxy follows separately)
  const [thumbnailUrl, waveformPeaks] = await Promise.all([
    generateThumbnail(asset).catch(() => undefined),
    hasAudio ? extractWaveformPeaks(filePath, 220).catch(() => undefined) : Promise.resolve(undefined),
  ]);

  asset.thumbnailUrl = thumbnailUrl;
  asset.waveformPeaks = waveformPeaks;

  return asset;
}

export async function generateThumbnail(asset: MediaAsset): Promise<string | undefined> {
  if (asset.type === 'audio') return undefined;
  const { ffmpegPath } = resolveBinaries();
  const cacheDir = getCacheDir();
  const thumbPath = path.join(cacheDir, `${asset.id}_thumb.jpg`);

  if (fs.existsSync(thumbPath)) {
    return encodeMediaUrl(thumbPath);
  }

  const seekSec = asset.type === 'video' ? Math.min(1.5, Math.max(0, asset.duration * 0.15)) : 0;
  const args =
    asset.type === 'video'
      ? ['-y', '-ss', String(seekSec), '-i', asset.path, '-frames:v', '1', '-vf', 'scale=320:-2', '-q:v', '5', thumbPath]
      : ['-y', '-i', asset.path, '-frames:v', '1', '-vf', 'scale=320:-2', '-q:v', '5', thumbPath];

  await execFileAsync(ffmpegPath, args, 15000).catch(() => {});
  if (!fs.existsSync(thumbPath) && asset.type === 'video') {
    await execFileAsync(
      ffmpegPath,
      ['-y', '-i', asset.path, '-frames:v', '1', '-vf', 'scale=320:-2', '-q:v', '5', thumbPath],
      15000
    ).catch(() => {});
  }
  return fs.existsSync(thumbPath) ? encodeMediaUrl(thumbPath) : undefined;
}

export function extractWaveformPeaks(filePath: string, buckets = 220): Promise<number[]> {
  const { ffmpegPath } = resolveBinaries();
  return new Promise((resolve, reject) => {
    const proc = spawn(ffmpegPath, [
      '-v',
      'error',
      '-i',
      filePath,
      '-vn',
      '-ac',
      '1',
      '-ar',
      '4000',
      '-f',
      'f32le',
      'pipe:1',
    ]);

    const chunks: Buffer[] = [];
    proc.stdout.on('data', (chunk: Buffer) => chunks.push(chunk));
    proc.on('error', reject);
    proc.on('close', (code) => {
      if (code !== 0 && chunks.length === 0) {
        reject(new Error(`Waveform extraction failed with code ${code}`));
        return;
      }
      const buffer = Buffer.concat(chunks);
      const totalSamples = Math.floor(buffer.length / 4);
      if (totalSamples === 0) {
        resolve(new Array(buckets).fill(0.05));
        return;
      }

      const peaks: number[] = [];
      const samplesPerBucket = Math.max(1, Math.floor(totalSamples / buckets));
      let globalMax = 0.001;

      for (let b = 0; b < buckets; b++) {
        const start = b * samplesPerBucket;
        const end = Math.min(totalSamples, start + samplesPerBucket);
        let maxAbs = 0;
        const step = Math.max(1, Math.floor((end - start) / 40));
        for (let i = start; i < end; i += step) {
          const val = Math.abs(buffer.readFloatLE(i * 4));
          if (val > maxAbs) maxAbs = val;
        }
        if (maxAbs > globalMax) globalMax = maxAbs;
        peaks.push(maxAbs);
      }

      const normalized = peaks.map((p) => Math.max(0.04, Math.min(1, p / globalMax)));
      resolve(normalized);
    });
  });
}

export function generateProxyForAsset(
  asset: MediaAsset,
  onProgress: (percent: number) => void
): Promise<{ proxyPath: string; proxyUrl: string }> {
  const { ffmpegPath } = resolveBinaries();
  const cacheDir = getCacheDir();

  if (asset.type === 'image') {
    const proxyPath = path.join(cacheDir, `${asset.id}_proxy.png`);
    if (fs.existsSync(proxyPath)) {
      return Promise.resolve({ proxyPath, proxyUrl: encodeMediaUrl(proxyPath) });
    }
    return execFileAsync(ffmpegPath, ['-y', '-i', asset.path, '-frames:v', '1', proxyPath], 30000).then(() => ({
      proxyPath,
      proxyUrl: encodeMediaUrl(proxyPath),
    }));
  }

  if (asset.type === 'audio') {
    const proxyPath = path.join(cacheDir, `${asset.id}_proxy.m4a`);
    if (fs.existsSync(proxyPath)) {
      return Promise.resolve({ proxyPath, proxyUrl: encodeMediaUrl(proxyPath) });
    }
    return runFfmpegWithProgress(
      ffmpegPath,
      ['-y', '-i', asset.path, '-vn', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', proxyPath],
      asset.duration,
      onProgress
    ).then(() => ({ proxyPath, proxyUrl: encodeMediaUrl(proxyPath) }));
  }

  const proxyPath = path.join(cacheDir, `${asset.id}_proxy.mp4`);
  if (fs.existsSync(proxyPath)) {
    return Promise.resolve({ proxyPath, proxyUrl: encodeMediaUrl(proxyPath) });
  }

  const args = [
    '-y',
    '-i',
    asset.path,
    '-vf',
    "scale='min(1280,iw)':-2,setsar=1",
    '-c:v',
    'libx264',
    '-preset',
    'ultrafast',
    '-crf',
    '24',
    '-pix_fmt',
    'yuv420p',
  ];

  if (asset.hasAudio) {
    args.push('-c:a', 'aac', '-b:a', '128k', '-ac', '2');
  } else {
    args.push('-an');
  }
  args.push('-movflags', '+faststart', proxyPath);

  return runFfmpegWithProgress(ffmpegPath, args, asset.duration, onProgress).then(() => ({
    proxyPath,
    proxyUrl: encodeMediaUrl(proxyPath),
  }));
}

function runFfmpegWithProgress(
  ffmpegPath: string,
  args: string[],
  totalDuration: number,
  onProgress: (percent: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn(ffmpegPath, [...args, '-progress', 'pipe:1', '-nostats']);
    let errLog = '';
    proc.stderr.on('data', (d: Buffer) => {
      errLog += d.toString();
      if (errLog.length > 4000) errLog = errLog.slice(-4000);
    });
    proc.stdout.on('data', (d: Buffer) => {
      const text = d.toString();
      const match = text.match(/out_time_us=(\d+)/);
      if (match && totalDuration > 0) {
        const sec = Number(match[1]) / 1_000_000;
        onProgress(Math.min(99, Math.max(1, Math.round((sec / totalDuration) * 100))));
      }
    });
    proc.on('error', reject);
    proc.on('close', (code) => {
      if (code === 0) {
        onProgress(100);
        resolve();
      } else {
        reject(new Error(`Proxy FFmpeg exited with ${code}: ${errLog}`));
      }
    });
  });
}

export async function exportSingleFramePng(
  sourcePath: string,
  timeSec: number,
  outputPath: string
): Promise<void> {
  const { ffmpegPath } = resolveBinaries();
  await execFileAsync(
    ffmpegPath,
    ['-y', '-ss', String(Math.max(0, timeSec)), '-i', sourcePath, '-frames:v', '1', outputPath],
    15000
  );
}
