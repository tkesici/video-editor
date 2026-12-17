import { spawn, ChildProcess } from 'child_process';
import fs from 'fs';
import path from 'path';
import os from 'os';
import {
  ExportConfig,
  ExportProgress,
  MediaAsset,
  ProjectSettings,
  TimelineClip,
  Track,
} from '../src/shared/types';
import { EXPORT_CONTAINERS } from '../src/shared/formats';
import { resolveBinaries } from './ffmpeg';

interface ActiveJob {
  process: ChildProcess;
  cancelled: boolean;
  tempFiles: string[];
}

const activeJobs = new Map<string, ActiveJob>();

function even(n: number): number {
  const rounded = Math.max(2, Math.round(n));
  return rounded % 2 === 0 ? rounded : rounded + 1;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function normalizeColorHex(hex: string): string {
  const cleaned = (hex || '#000000').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(cleaned)) return cleaned;
  return '#000000';
}

function buildAtempoChain(speed: number): string[] {
  const filters: string[] = [];
  let s = clamp(speed, 0.25, 8);
  while (s < 0.5) {
    filters.push('atempo=0.5');
    s /= 0.5;
  }
  while (s > 2.0) {
    filters.push('atempo=2.0');
    s /= 2.0;
  }
  if (Math.abs(s - 1) > 0.001) {
    filters.push(`atempo=${s.toFixed(4)}`);
  }
  return filters;
}

function computeScaledDimensions(
  srcW: number,
  srcH: number,
  canvasW: number,
  canvasH: number,
  fitMode: 'contain' | 'cover' | 'stretch',
  scale: number,
  cropLeft: number,
  cropRight: number,
  cropTop: number,
  cropBottom: number
): { targetW: number; targetH: number } | null {
  if (!srcW || !srcH) return null;
  const effW = Math.max(2, srcW * Math.max(0.1, 1 - cropLeft - cropRight));
  const effH = Math.max(2, srcH * Math.max(0.1, 1 - cropTop - cropBottom));

  let baseW = canvasW;
  let baseH = canvasH;

  if (fitMode === 'contain') {
    const ratio = Math.min(canvasW / effW, canvasH / effH);
    baseW = effW * ratio;
    baseH = effH * ratio;
  } else if (fitMode === 'cover') {
    const ratio = Math.max(canvasW / effW, canvasH / effH);
    baseW = effW * ratio;
    baseH = effH * ratio;
  }

  return {
    targetW: even(baseW * clamp(scale, 0.05, 8)),
    targetH: even(baseH * clamp(scale, 0.05, 8)),
  };
}

function sliceClipsToRange(
  clips: TimelineClip[],
  rangeStart: number,
  rangeEnd: number
): TimelineClip[] {
  const result: TimelineClip[] = [];
  for (const clip of clips) {
    const clipEnd = clip.startTime + clip.duration;
    if (clipEnd <= rangeStart || clip.startTime >= rangeEnd) continue;

    const clippedStart = Math.max(clip.startTime, rangeStart);
    const clippedEnd = Math.min(clipEnd, rangeEnd);
    const newDuration = clippedEnd - clippedStart;
    if (newDuration <= 0.02) continue;

    const trimHead = clippedStart - clip.startTime;
    const speed = clip.speed || 1;
    const newSourceIn = clip.sourceIn + trimHead * speed;
    const newSourceOut = newSourceIn + newDuration * speed;

    result.push({
      ...clip,
      startTime: clippedStart - rangeStart,
      duration: newDuration,
      sourceIn: newSourceIn,
      sourceOut: newSourceOut,
    });
  }
  return result;
}

export function cancelExportJob(jobId: string): boolean {
  const job = activeJobs.get(jobId);
  if (!job) return false;
  job.cancelled = true;
  try {
    job.process.kill('SIGKILL');
  } catch {
    // ignore
  }
  return true;
}

export function startExportJob(
  jobId: string,
  project: ProjectSettings,
  tracks: Track[],
  rawClips: TimelineClip[],
  assets: MediaAsset[],
  config: ExportConfig,
  onProgress: (progress: ExportProgress) => void
): void {
  const { ffmpegPath } = resolveBinaries();
  const tempFiles: string[] = [];
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'novacut-export-'));

  const cleanupTemp = () => {
    for (const f of tempFiles) {
      try {
        if (fs.existsSync(f)) fs.unlinkSync(f);
      } catch {
        // ignore
      }
    }
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  };

  try {
    const containerMeta = EXPORT_CONTAINERS.find((c) => c.id === config.container);
    const isAudioOnly = Boolean(containerMeta?.isAudioOnly);
    const isGif = config.container === 'gif';

    const timelineMax = rawClips.reduce((m, c) => Math.max(m, c.startTime + c.duration), 0);
    const rangeStart =
      config.rangeMode === 'inout' && typeof config.inTime === 'number'
        ? Math.max(0, config.inTime)
        : 0;
    const rangeEnd =
      config.rangeMode === 'inout' &&
      typeof config.outTime === 'number' &&
      config.outTime > rangeStart
        ? Math.min(timelineMax || config.outTime, config.outTime)
        : timelineMax;

    const totalDuration = Math.max(0.1, rangeEnd - rangeStart);
    const clips = sliceClipsToRange(rawClips, rangeStart, rangeEnd);

    const W = even(config.width > 0 ? config.width : project.width || 1920);
    const H = even(config.height > 0 ? config.height : project.height || 1080);
    const FPS = Math.max(1, config.fps > 0 ? config.fps : project.fps || 30);
    const sampleRate = config.sampleRate || 48000;

    const assetMap = new Map<string, MediaAsset>();
    for (const a of assets) assetMap.set(a.id, a);

    const trackMap = new Map<string, Track>();
    for (const t of tracks) trackMap.set(t.id, t);

    const anySolo = tracks.some((t) => t.solo);

    const inputArgs: string[] = [];
    const filterChains: string[] = [];
    let nextInputIdx = 0;

    // 1. Video Graph
    let currentVideoLabel = 'vbase0';
    if (!isAudioOnly) {
      const bgHex = normalizeColorHex(project.backgroundColor);
      filterChains.push(
        `color=c=${bgHex}:s=${W}x${H}:r=${FPS}:d=${totalDuration.toFixed(4)},format=rgba[${currentVideoLabel}]`
      );

      // Order video tracks bottom-to-top
      const videoTracks = tracks.filter((t) => t.type === 'video' && t.visible).reverse();
      let layerCount = 0;

      for (const track of videoTracks) {
        const trackClips = clips
          .filter((c) => c.trackId === track.id && c.kind !== 'audio')
          .sort((a, b) => a.startTime - b.startTime);

        for (const clip of trackClips) {
          if (clip.kind === 'text') {
            const dataUrl = config.textOverlays?.[clip.id];
            if (!dataUrl) continue;
            const base64 = dataUrl.replace(/^data:image\/png;base64,/, '');
            const pngPath = path.join(tempDir, `text_${clip.id}.png`);
            fs.writeFileSync(pngPath, Buffer.from(base64, 'base64'));
            tempFiles.push(pngPath);

            const idx = nextInputIdx++;
            inputArgs.push(
              '-loop',
              '1',
              '-framerate',
              String(FPS),
              '-t',
              clip.duration.toFixed(4),
              '-i',
              pngPath
            );

            const vFilters: string[] = [`scale=${W}:${H}:flags=lanczos`, 'format=rgba'];
            if (clip.transform.opacity < 0.999) {
              vFilters.push(`colorchannelmixer=aa=${clamp(clip.transform.opacity, 0, 1).toFixed(3)}`);
            }
            if (clip.transitionIn !== 'none' && clip.transitionInDuration > 0.02) {
              const d = Math.min(clip.transitionInDuration, clip.duration * 0.45);
              vFilters.push(`fade=t=in:st=0:d=${d.toFixed(3)}:alpha=1`);
            }
            if (clip.transitionOut !== 'none' && clip.transitionOutDuration > 0.02) {
              const d = Math.min(clip.transitionOutDuration, clip.duration * 0.45);
              const st = Math.max(0, clip.duration - d);
              vFilters.push(`fade=t=out:st=${st.toFixed(3)}:d=${d.toFixed(3)}:alpha=1`);
            }
            vFilters.push(`setpts=PTS-STARTPTS+${clip.startTime.toFixed(4)}/TB`);

            const clipLabel = `vclip_${layerCount}`;
            const nextBase = `vbase_${++layerCount}`;
            filterChains.push(`[${idx}:v]${vFilters.join(',')}[${clipLabel}]`);
            filterChains.push(
              `[${currentVideoLabel}][${clipLabel}]overlay=x=0:y=0:enable='between(t,${clip.startTime.toFixed(4)},${(clip.startTime + clip.duration).toFixed(4)})':eof_action=pass[${nextBase}]`
            );
            currentVideoLabel = nextBase;
            continue;
          }

          const asset = clip.assetId ? assetMap.get(clip.assetId) : undefined;
          if (!asset || !fs.existsSync(asset.path)) continue;

          const idx = nextInputIdx++;
          const speed = clamp(clip.speed || 1, 0.25, 8);

          if (clip.kind === 'image') {
            inputArgs.push(
              '-loop',
              '1',
              '-framerate',
              String(FPS),
              '-t',
              clip.duration.toFixed(4),
              '-i',
              asset.path
            );
          } else {
            const srcDur = Math.max(0.05, clip.sourceOut - clip.sourceIn);
            inputArgs.push(
              '-ss',
              Math.max(0, clip.sourceIn).toFixed(4),
              '-t',
              srcDur.toFixed(4),
              '-i',
              asset.path
            );
          }

          const vFilters: string[] = [];
          if (clip.kind === 'video') {
            if (clip.reverse) {
              vFilters.push('reverse');
            }
            if (Math.abs(speed - 1) > 0.001) {
              vFilters.push(`setpts=(PTS-STARTPTS)/${speed.toFixed(4)}`);
            } else {
              vFilters.push('setpts=PTS-STARTPTS');
            }
          } else {
            vFilters.push('setpts=PTS-STARTPTS');
          }

          vFilters.push(`fps=${FPS}`, 'setsar=1');

          // Crop
          const { cropTop, cropBottom, cropLeft, cropRight } = clip.transform;
          if (cropTop > 0.001 || cropBottom > 0.001 || cropLeft > 0.001 || cropRight > 0.001) {
            const cw = clamp(1 - cropLeft - cropRight, 0.1, 1);
            const ch = clamp(1 - cropTop - cropBottom, 0.1, 1);
            vFilters.push(
              `crop=iw*${cw.toFixed(4)}:ih*${ch.toFixed(4)}:iw*${clamp(cropLeft, 0, 0.45).toFixed(4)}:ih*${clamp(cropTop, 0, 0.45).toFixed(4)}`
            );
          }

          if (clip.transform.flipH) vFilters.push('hflip');
          if (clip.transform.flipV) vFilters.push('vflip');

          // Color & Visual Effects
          const fx = clip.effects;
          if (
            Math.abs(fx.brightness) > 0.005 ||
            Math.abs(fx.contrast - 1) > 0.005 ||
            Math.abs(fx.saturation - 1) > 0.005 ||
            Math.abs(fx.gamma - 1) > 0.005
          ) {
            vFilters.push(
              `eq=brightness=${clamp(fx.brightness, -1, 1).toFixed(3)}:contrast=${clamp(fx.contrast, 0.1, 3).toFixed(3)}:saturation=${clamp(fx.saturation, 0, 3).toFixed(3)}:gamma=${clamp(fx.gamma, 0.1, 3).toFixed(3)}`
            );
          }
          if (Math.abs(fx.hue) > 0.5) {
            vFilters.push(`hue=h=${fx.hue.toFixed(1)}`);
          }
          if (fx.grayscale) {
            vFilters.push('hue=s=0');
          }
          if (fx.sepia > 0.01) {
            const s = clamp(fx.sepia, 0, 1);
            const rr = (1 - s + 0.393 * s).toFixed(3);
            const rg = (0.769 * s).toFixed(3);
            const rb = (0.189 * s).toFixed(3);
            const gr = (0.349 * s).toFixed(3);
            const gg = (1 - s + 0.686 * s).toFixed(3);
            const gb = (0.168 * s).toFixed(3);
            const br = (0.272 * s).toFixed(3);
            const bg = (0.534 * s).toFixed(3);
            const bb = (1 - s + 0.131 * s).toFixed(3);
            vFilters.push(
              `colorchannelmixer=${rr}:${rg}:${rb}:0:${gr}:${gg}:${gb}:0:${br}:${bg}:${bb}`
            );
          }
          if (fx.invert) {
            vFilters.push('negate');
          }
          if (fx.blur > 0.2) {
            const r = clamp(Math.round(fx.blur), 1, 25);
            vFilters.push(`boxblur=luma_radius=${r}:luma_power=1`);
          }
          if (fx.sharpen > 0.05) {
            vFilters.push(`unsharp=5:5:${clamp(fx.sharpen, 0, 3).toFixed(2)}:5:5:0`);
          }
          if (fx.vignette > 0.02) {
            const angle = (Math.PI / clamp(5 - fx.vignette * 3.1, 1.7, 5)).toFixed(3);
            vFilters.push(`vignette=angle=${angle}`);
          }

          // Scale to target canvas proportionally
          const dims = computeScaledDimensions(
            asset.width,
            asset.height,
            W,
            H,
            clip.transform.fitMode,
            clip.transform.scale,
            cropLeft,
            cropRight,
            cropTop,
            cropBottom
          );
          if (dims) {
            vFilters.push(`scale=${dims.targetW}:${dims.targetH}:flags=lanczos`);
          } else {
            vFilters.push(`scale=${W}:${H}:force_original_aspect_ratio=decrease`);
          }

          vFilters.push('format=rgba');

          if (Math.abs(clip.transform.rotation) > 0.1) {
            const rad = ((clip.transform.rotation * Math.PI) / 180).toFixed(5);
            vFilters.push(`rotate=${rad}:c=none:ow=rotw(${rad}):oh=roth(${rad})`);
          }

          // Transitions (apply before custom opacity so alpha fade scales cleanly)
          if (clip.transitionIn !== 'none' && clip.transitionInDuration > 0.02) {
            const d = Math.min(clip.transitionInDuration, clip.duration * 0.45);
            if (clip.transitionIn === 'dipBlack') {
              vFilters.push(`fade=t=in:st=0:d=${d.toFixed(3)}:color=black`);
            } else if (clip.transitionIn === 'dipWhite') {
              vFilters.push(`fade=t=in:st=0:d=${d.toFixed(3)}:color=white`);
            } else {
              vFilters.push(`fade=t=in:st=0:d=${d.toFixed(3)}:alpha=1`);
            }
          }
          if (clip.transitionOut !== 'none' && clip.transitionOutDuration > 0.02) {
            const d = Math.min(clip.transitionOutDuration, clip.duration * 0.45);
            const st = Math.max(0, clip.duration - d);
            if (clip.transitionOut === 'dipBlack') {
              vFilters.push(`fade=t=out:st=${st.toFixed(3)}:d=${d.toFixed(3)}:color=black`);
            } else if (clip.transitionOut === 'dipWhite') {
              vFilters.push(`fade=t=out:st=${st.toFixed(3)}:d=${d.toFixed(3)}:color=white`);
            } else {
              vFilters.push(`fade=t=out:st=${st.toFixed(3)}:d=${d.toFixed(3)}:alpha=1`);
            }
          }

          if (clip.transform.opacity < 0.999) {
            vFilters.push(`colorchannelmixer=aa=${clamp(clip.transform.opacity, 0, 1).toFixed(3)}`);
          }

          vFilters.push(`setpts=PTS-STARTPTS+${clip.startTime.toFixed(4)}/TB`);

          const clipLabel = `vclip_${layerCount}`;
          const nextBase = `vbase_${++layerCount}`;

          // Scale transform X/Y relative to project canvas vs export resolution
          const scaleFactorX = W / (project.width || W);
          const scaleFactorY = H / (project.height || H);
          const offX = Math.round(clip.transform.x * scaleFactorX);
          const offY = Math.round(clip.transform.y * scaleFactorY);

          let xExpr = `(W-w)/2+${offX}`;
          if (clip.transitionIn === 'slideLeft' && clip.transitionInDuration > 0.02) {
            const d = Math.min(clip.transitionInDuration, clip.duration * 0.45);
            const t0 = clip.startTime;
            xExpr = `if(lt(t-${t0.toFixed(3)},${d.toFixed(3)}),(W-w)/2+${offX}-${W}*(1-(t-${t0.toFixed(3)})/${d.toFixed(3)}),(W-w)/2+${offX})`;
          }

          filterChains.push(`[${idx}:v]${vFilters.join(',')}[${clipLabel}]`);
          filterChains.push(
            `[${currentVideoLabel}][${clipLabel}]overlay=x='${xExpr}':y='(H-h)/2+${offY}':enable='between(t,${clip.startTime.toFixed(4)},${(clip.startTime + clip.duration).toFixed(4)})':eof_action=pass[${nextBase}]`
          );
          currentVideoLabel = nextBase;
        }
      }

      if (isGif) {
        const gifFps = Math.max(5, Math.min(30, config.gifFps || FPS || 15));
        filterChains.push(
          `[${currentVideoLabel}]fps=${gifFps},split[gif_s0][gif_s1];[gif_s0]palettegen=stats_mode=diff[gif_p];[gif_s1][gif_p]paletteuse=dither=bayer:bayer_scale=5[vfinal]`
        );
      } else {
        const outPixFmt = config.videoCodec === 'prores_ks' ? 'yuv422p10le' : 'yuv420p';
        filterChains.push(`[${currentVideoLabel}]format=${outPixFmt}[vfinal]`);
      }
    }

    // 2. Audio Graph
    const audioOutputLabels: string[] = [];
    if (!isGif) {
      filterChains.push(`anullsrc=r=${sampleRate}:cl=stereo:d=${totalDuration.toFixed(4)}[abase0]`);
      audioOutputLabels.push('[abase0]');

      let audioIdx = 0;
      for (const clip of clips) {
        if (clip.kind === 'image' || clip.kind === 'text') continue;
        const track = trackMap.get(clip.trackId);
        if (!track || track.muted) continue;
        if (anySolo && !track.solo) continue;
        if (clip.muted || clip.volume <= 0.001) continue;

        const asset = clip.assetId ? assetMap.get(clip.assetId) : undefined;
        if (!asset || !asset.hasAudio || !fs.existsSync(asset.path)) continue;

        const idx = nextInputIdx++;
        const speed = clamp(clip.speed || 1, 0.25, 8);
        const srcDur = Math.max(0.05, clip.sourceOut - clip.sourceIn);

        inputArgs.push(
          '-ss',
          Math.max(0, clip.sourceIn).toFixed(4),
          '-t',
          srcDur.toFixed(4),
          '-i',
          asset.path
        );

        const aFilters: string[] = [];
        if (clip.reverse) aFilters.push('areverse');
        aFilters.push(...buildAtempoChain(speed));

        if (Math.abs(clip.volume - 1) > 0.01) {
          aFilters.push(`volume=${clamp(clip.volume, 0, 3).toFixed(3)}`);
        }
        if (clip.audioFadeIn > 0.02) {
          const d = Math.min(clip.audioFadeIn, clip.duration * 0.5);
          aFilters.push(`afade=t=in:st=0:d=${d.toFixed(3)}`);
        }
        if (clip.audioFadeOut > 0.02) {
          const d = Math.min(clip.audioFadeOut, clip.duration * 0.5);
          const st = Math.max(0, clip.duration - d);
          aFilters.push(`afade=t=out:st=${st.toFixed(3)}:d=${d.toFixed(3)}`);
        }

        aFilters.push(`aformat=sample_fmts=fltp:sample_rates=${sampleRate}:channel_layouts=stereo`);

        if (Math.abs(clip.audioPan) > 0.02) {
          const p = clamp(clip.audioPan, -1, 1);
          const left = (p <= 0 ? 1 : 1 - p).toFixed(3);
          const right = (p >= 0 ? 1 : 1 + p).toFixed(3);
          aFilters.push(`pan=stereo|c0=${left}*c0|c1=${right}*c1`);
        }

        const delayMs = Math.max(0, Math.round(clip.startTime * 1000));
        if (delayMs > 0) {
          aFilters.push(`adelay=${delayMs}:all=1`);
        }

        const lbl = `aud_${audioIdx++}`;
        filterChains.push(`[${idx}:a]${aFilters.join(',')}[${lbl}]`);
        audioOutputLabels.push(`[${lbl}]`);
      }

      if (audioOutputLabels.length === 1) {
        filterChains.push(`[abase0]acopy[afinal]`);
      } else {
        filterChains.push(
          `${audioOutputLabels.join('')}amix=inputs=${audioOutputLabels.length}:duration=first:dropout_transition=0:normalize=0[afinal]`
        );
      }
    }

    // Write filter_complex script to temp file to bypass Windows CLI length limit
    const filterScriptPath = path.join(tempDir, 'filter_complex.txt');
    fs.writeFileSync(filterScriptPath, filterChains.join(';\n'), 'utf8');
    tempFiles.push(filterScriptPath);

    const ffmpegArgs: string[] = ['-y', ...inputArgs, '-/filter_complex', filterScriptPath];

    if (!isAudioOnly) {
      ffmpegArgs.push('-map', '[vfinal]');
      if (!isGif) {
        const vc = config.videoCodec || 'libx264';
        ffmpegArgs.push('-c:v', vc);

        if (vc === 'libx264' || vc === 'libx265') {
          ffmpegArgs.push('-preset', config.preset || 'medium');
          if (config.qualityMode === 'bitrate' && config.videoBitrateKbps > 0) {
            ffmpegArgs.push('-b:v', `${config.videoBitrateKbps}k`);
          } else {
            ffmpegArgs.push('-crf', String(config.crf ?? 18));
          }
        } else if (vc.includes('nvenc')) {
          ffmpegArgs.push('-preset', 'p4');
          if (config.qualityMode === 'bitrate' && config.videoBitrateKbps > 0) {
            ffmpegArgs.push('-b:v', `${config.videoBitrateKbps}k`);
          } else {
            ffmpegArgs.push('-cq', String(config.crf ?? 20));
          }
        } else if (vc.includes('qsv') || vc.includes('amf')) {
          if (config.qualityMode === 'bitrate' && config.videoBitrateKbps > 0) {
            ffmpegArgs.push('-b:v', `${config.videoBitrateKbps}k`);
          } else {
            ffmpegArgs.push('-global_quality', String(config.crf ?? 20));
          }
        } else if (vc.includes('videotoolbox')) {
          ffmpegArgs.push(
            '-b:v',
            `${config.videoBitrateKbps > 0 ? config.videoBitrateKbps : 8000}k`
          );
        } else if (vc === 'libvpx-vp9') {
          ffmpegArgs.push('-b:v', config.qualityMode === 'bitrate' ? `${config.videoBitrateKbps}k` : '0');
          if (config.qualityMode !== 'bitrate') {
            ffmpegArgs.push('-crf', String(config.crf ?? 28));
          }
        } else if (vc === 'libsvtav1') {
          ffmpegArgs.push('-preset', '6', '-crf', String(config.crf ?? 28));
        } else if (vc === 'prores_ks') {
          ffmpegArgs.push('-profile:v', '3');
        }
      }
    } else {
      ffmpegArgs.push('-vn');
    }

    if (!isGif) {
      ffmpegArgs.push('-map', '[afinal]');
      const ac = config.audioCodec || 'aac';
      ffmpegArgs.push('-c:a', ac);
      if (ac !== 'pcm_s16le' && ac !== 'flac') {
        ffmpegArgs.push('-b:a', `${config.audioBitrateKbps || 192}k`);
      }
      ffmpegArgs.push('-ar', String(sampleRate));
    }

    if (config.container === 'mp4' || config.container === 'mov') {
      ffmpegArgs.push('-movflags', '+faststart');
    }

    ffmpegArgs.push('-t', totalDuration.toFixed(4), '-progress', 'pipe:1', '-nostats', config.outputPath);

    const proc = spawn(ffmpegPath, ffmpegArgs);
    const job: ActiveJob = { process: proc, cancelled: false, tempFiles };
    activeJobs.set(jobId, job);

    const startedAt = Date.now();
    let stderrTail = '';
    let lastFps = 0;
    let lastSpeed = '1.0x';
    let lastSec = 0;

    proc.stderr.on('data', (chunk: Buffer) => {
      const s = chunk.toString();
      stderrTail += s;
      if (stderrTail.length > 8000) stderrTail = stderrTail.slice(-8000);
      const fpsMatch = s.match(/fps=\s*([\d.]+)/);
      if (fpsMatch) lastFps = Number(fpsMatch[1]) || lastFps;
    });

    proc.stdout.on('data', (chunk: Buffer) => {
      const text = chunk.toString();
      const timeMatch = text.match(/out_time_us=(\d+)/);
      const speedMatch = text.match(/speed=\s*([^\s]+)/);
      if (speedMatch) lastSpeed = speedMatch[1];

      if (timeMatch) {
        lastSec = Number(timeMatch[1]) / 1_000_000;
        const pct = Math.min(99, Math.max(0, Math.round((lastSec / totalDuration) * 100)));
        const elapsed = (Date.now() - startedAt) / 1000;
        const eta = pct > 2 ? Math.max(0, Math.round((elapsed / pct) * (100 - pct))) : 0;

        onProgress({
          jobId,
          percent: pct,
          currentTime: lastSec,
          totalDuration,
          fps: lastFps,
          speed: lastSpeed,
          etaSeconds: eta,
          status: 'running',
        });
      }
    });

    proc.on('error', (err) => {
      activeJobs.delete(jobId);
      cleanupTemp();
      onProgress({
        jobId,
        percent: 0,
        currentTime: lastSec,
        totalDuration,
        fps: lastFps,
        speed: lastSpeed,
        etaSeconds: 0,
        status: 'error',
        error: err.message,
      });
    });

    proc.on('close', (code) => {
      activeJobs.delete(jobId);
      cleanupTemp();
      if (job.cancelled) {
        try {
          if (fs.existsSync(config.outputPath)) fs.unlinkSync(config.outputPath);
        } catch {
          // ignore
        }
        onProgress({
          jobId,
          percent: 0,
          currentTime: lastSec,
          totalDuration,
          fps: 0,
          speed: '0x',
          etaSeconds: 0,
          status: 'cancelled',
        });
        return;
      }

      if (code === 0) {
        onProgress({
          jobId,
          percent: 100,
          currentTime: totalDuration,
          totalDuration,
          fps: lastFps,
          speed: lastSpeed,
          etaSeconds: 0,
          status: 'completed',
          outputPath: config.outputPath,
        });
      } else {
        onProgress({
          jobId,
          percent: 0,
          currentTime: lastSec,
          totalDuration,
          fps: lastFps,
          speed: lastSpeed,
          etaSeconds: 0,
          status: 'error',
          error: `FFmpeg error (code ${code}): ${stderrTail.slice(-900)}`,
        });
      }
    });
  } catch (err: any) {
    cleanupTemp();
    onProgress({
      jobId,
      percent: 0,
      currentTime: 0,
      totalDuration: 0,
      fps: 0,
      speed: '0x',
      etaSeconds: 0,
      status: 'error',
      error: err?.message || String(err),
    });
  }
}
