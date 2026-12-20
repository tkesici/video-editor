import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronFirst,
  ChevronLast,
  Flag,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { useEditorStore } from '../store/editorStore';
import { TRANSLATIONS } from '../shared/i18n';
import { MediaAsset, TimelineClip } from '../shared/types';
import { formatTimecode } from '../utils/time';
import { drawTextClipToContext } from '../utils/textRender';

interface MediaNodeEntry {
  el: HTMLVideoElement | HTMLAudioElement;
  src: string;
  gainNode?: GainNode;
  pannerNode?: StereoPannerNode;
}

export const PreviewMonitor: React.FC = () => {
  const {
    language,
    project,
    tracks,
    clips,
    assets,
    playhead,
    isPlaying,
    playbackRate,
    masterVolume,
    masterMuted,
    selectedClipId,
    setPlayhead,
    setIsPlaying,
    setPlaybackRate,
    setMasterVolume,
    setMasterMuted,
    updateProject,
    updateClipTransform,
    pushHistory,
    showToast,
  } = useEditorStore();

  const t = TRANSLATIONS[language];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaMapRef = useRef<Map<string, MediaNodeEntry>>(new Map());
  const imageCacheRef = useRef<Map<string, { img: HTMLImageElement; src: string }>>(new Map());
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const [vuLevel, setVuLevel] = useState(0);
  const [viewerMenu, setViewerMenu] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const close = () => setViewerMenu(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, []);
  const dragStateRef = useRef<{
    clipId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  const assetMap = useMemo(() => {
    const m = new Map<string, MediaAsset>();
    for (const a of assets) m.set(a.id, a);
    return m;
  }, [assets]);

  const totalDuration = useMemo(
    () => clips.reduce((m, c) => Math.max(m, c.startTime + c.duration), 0),
    [clips]
  );

  const ensureAudioCtx = () => {
    if (!audioCtxRef.current) {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      if (Ctx) {
        const ctx = new Ctx();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        analyser.connect(ctx.destination);
        audioCtxRef.current = ctx;
        analyserRef.current = analyser;
      }
    }
    if (audioCtxRef.current?.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
  };

  // Sync HTMLVideoElement / HTMLAudioElement pool with timeline clips
  useEffect(() => {
    const map = mediaMapRef.current;
    const activeClipIds = new Set<string>();

    for (const clip of clips) {
      if (clip.kind !== 'video' && clip.kind !== 'audio') continue;
      const asset = clip.assetId ? assetMap.get(clip.assetId) : undefined;
      if (!asset) continue;
      const playableUrl = asset.proxyUrl || asset.mediaUrl;
      activeClipIds.add(clip.id);

      const existing = map.get(clip.id);
      if (existing && existing.src === playableUrl) continue;

      if (existing) {
        existing.el.pause();
        existing.el.src = '';
        map.delete(clip.id);
      }

      const el =
        clip.kind === 'video' ? document.createElement('video') : document.createElement('audio');
      el.crossOrigin = 'anonymous';
      el.preload = 'auto';
      if (el instanceof HTMLVideoElement) el.playsInline = true;
      el.src = playableUrl;

      const entry: MediaNodeEntry = { el, src: playableUrl };
      try {
        ensureAudioCtx();
        if (audioCtxRef.current && analyserRef.current) {
          const srcNode = audioCtxRef.current.createMediaElementSource(el);
          const gainNode = audioCtxRef.current.createGain();
          const pannerNode = audioCtxRef.current.createStereoPanner();
          srcNode.connect(pannerNode);
          pannerNode.connect(gainNode);
          gainNode.connect(analyserRef.current);
          entry.gainNode = gainNode;
          entry.pannerNode = pannerNode;
        }
      } catch {
        // Fallback to native element volume if WebAudio attach fails
      }

      map.set(clip.id, entry);
    }

    for (const [clipId, entry] of map.entries()) {
      if (!activeClipIds.has(clipId)) {
        entry.el.pause();
        entry.el.src = '';
        map.delete(clipId);
      }
    }
  }, [clips, assetMap]);

  // Cleanup all media elements on unmount
  useEffect(() => {
    return () => {
      for (const entry of mediaMapRef.current.values()) {
        entry.el.pause();
        entry.el.src = '';
      }
      mediaMapRef.current.clear();
      audioCtxRef.current?.close().catch(() => {});
    };
  }, []);

  // Main Playback & Render Animation Loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;

      const state = useEditorStore.getState();
      let currentT = state.playhead;

      if (state.isPlaying) {
        const endT = state.clips.reduce((m, c) => Math.max(m, c.startTime + c.duration), 0);
        currentT += dt * state.playbackRate;
        if (endT > 0 && currentT >= endT) {
          currentT = endT;
          state.setPlayhead(currentT);
          state.setIsPlaying(false);
        } else {
          state.setPlayhead(currentT);
        }
      }

      renderFrame(currentT, state.isPlaying);
      rafId = requestAnimationFrame(step);
    };

    const renderFrame = (time: number, playing: boolean) => {
      const state = useEditorStore.getState();
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const projW = state.project.width || 1920;
      const projH = state.project.height || 1080;
      const previewScale = Math.min(1, 1280 / Math.max(projW, projH));
      const cw = Math.max(2, Math.round(projW * previewScale));
      const ch = Math.max(2, Math.round(projH * previewScale));

      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }

      ctx.fillStyle = state.project.backgroundColor || '#000000';
      ctx.fillRect(0, 0, cw, ch);

      const anySolo = state.tracks.some((tr) => tr.solo);
      const trackMap = new Map(state.tracks.map((tr) => [tr.id, tr]));

      // 1. Sync audio & video elements
      for (const clip of state.clips) {
        if (clip.kind !== 'video' && clip.kind !== 'audio') continue;
        const entry = mediaMapRef.current.get(clip.id);
        if (!entry) continue;
        const el = entry.el;
        const track = trackMap.get(clip.trackId);
        const asset = clip.assetId ? assetMap.get(clip.assetId) : undefined;
        const isActive = time >= clip.startTime && time < clip.startTime + clip.duration;

        if (!isActive) {
          if (!el.paused) el.pause();
          // Pre-seek clips coming up within 1.5s for instant cut transitions
          if (playing && clip.startTime > time && clip.startTime - time < 1.2) {
            const target = clip.reverse ? clip.sourceOut : clip.sourceIn;
            if (Math.abs(el.currentTime - target) > 0.2 && el.readyState >= 1) {
              el.currentTime = Math.max(0, target);
            }
          }
          continue;
        }

        const elapsed = time - clip.startTime;
        const speed = Math.max(0.25, Math.min(8, clip.speed || 1));
        const rawTarget = clip.reverse
          ? clip.sourceOut - elapsed * speed
          : clip.sourceIn + elapsed * speed;
        const maxDur = asset ? Math.max(0.05, asset.duration - 0.02) : 3600;
        const targetSourceTime = Math.max(0, Math.min(maxDur, rawTarget));

        if (el.playbackRate !== speed) {
          try {
            el.playbackRate = Math.min(4, Math.max(0.25, speed));
          } catch {
            // ignore
          }
        }

        // Audio Gain + Fade Envelope
        const trackSilenced = !track || track.muted || (anySolo && !track.solo);
        let fadeEnv = 1;
        if (clip.audioFadeIn > 0.02 && elapsed < clip.audioFadeIn) {
          fadeEnv *= Math.max(0, elapsed / clip.audioFadeIn);
        }
        const rem = clip.duration - elapsed;
        if (clip.audioFadeOut > 0.02 && rem < clip.audioFadeOut) {
          fadeEnv *= Math.max(0, rem / clip.audioFadeOut);
        }
        const effGain =
          state.masterMuted || trackSilenced || clip.muted
            ? 0
            : clip.volume * fadeEnv * state.masterVolume;

        if (entry.gainNode && entry.pannerNode && audioCtxRef.current) {
          entry.gainNode.gain.setTargetAtTime(effGain, audioCtxRef.current.currentTime, 0.015);
          entry.pannerNode.pan.setTargetAtTime(
            Math.max(-1, Math.min(1, clip.audioPan || 0)),
            audioCtxRef.current.currentTime,
            0.015
          );
          el.muted = false;
        } else {
          el.muted = effGain <= 0.001;
          el.volume = Math.max(0, Math.min(1, effGain));
        }

        const drift = Math.abs(el.currentTime - targetSourceTime);
        if (!playing || clip.reverse) {
          if (!el.paused) el.pause();
          if (drift > 0.04 && el.readyState >= 1) {
            el.currentTime = targetSourceTime;
          }
        } else {
          if (drift > 0.28 && el.readyState >= 1) {
            el.currentTime = targetSourceTime;
          }
          if (el.paused && el.readyState >= 2) {
            ensureAudioCtx();
            el.play().catch(() => {});
          }
        }
      }

      // 2. Composite Video / Image / Text Layers Bottom-to-Top
      const visibleVideoTracks = state.tracks.filter((tr) => tr.type === 'video' && tr.visible).reverse();
      for (const track of visibleVideoTracks) {
        const activeClips = state.clips.filter(
          (c) =>
            c.trackId === track.id &&
            c.kind !== 'audio' &&
            time >= c.startTime &&
            time < c.startTime + c.duration
        );

        for (const clip of activeClips) {
          drawVisualClip(ctx, clip, time, cw, ch, previewScale);
        }
      }

      // 3. Draw Selection Bounding Overlay if selected visual clip is visible at playhead
      if (state.selectedClipId) {
        const sel = state.clips.find((c) => c.id === state.selectedClipId);
        if (
          sel &&
          sel.kind !== 'audio' &&
          time >= sel.startTime &&
          time < sel.startTime + sel.duration
        ) {
          const cx = cw / 2 + sel.transform.x * previewScale;
          const cy = ch / 2 + sel.transform.y * previewScale;
          ctx.save();
          ctx.strokeStyle = 'rgba(52, 120, 246, 0.9)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([5, 4]);
          const boxW = cw * 0.45 * sel.transform.scale;
          const boxH = ch * 0.45 * sel.transform.scale;
          ctx.translate(cx, cy);
          ctx.rotate((sel.transform.rotation * Math.PI) / 180);
          ctx.strokeRect(-boxW / 2, -boxH / 2, boxW, boxH);
          ctx.fillStyle = '#3478f6';
          ctx.beginPath();
          ctx.arc(0, 0, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // 4. Audio VU Meter
      if (analyserRef.current && playing && !state.masterMuted) {
        const data = new Uint8Array(analyserRef.current.frequencyBinCount);
        analyserRef.current.getByteTimeDomainData(data);
        let maxDev = 0;
        for (let i = 0; i < data.length; i++) {
          const dev = Math.abs(data[i] - 128) / 128;
          if (dev > maxDev) maxDev = dev;
        }
        setVuLevel(Math.min(1, maxDev * 1.8));
      } else {
        setVuLevel((prev) => (prev > 0.01 ? prev * 0.8 : 0));
      }
    };

    const drawVisualClip = (
      ctx: CanvasRenderingContext2D,
      clip: TimelineClip,
      time: number,
      cw: number,
      ch: number,
      previewScale: number
    ) => {
      const elapsed = time - clip.startTime;
      const rem = clip.duration - elapsed;

      let transAlpha = 1;
      let slideOffsetX = 0;
      let zoomFactor = 1;
      let wipeFracLeft = 1;
      let wipeFracRight = 1;
      let dipColor: string | null = null;
      let dipOpacity = 0;

      if (clip.transitionIn !== 'none' && clip.transitionInDuration > 0.02) {
        const d = Math.min(clip.transitionInDuration, clip.duration * 0.45);
        if (elapsed < d) {
          const p = Math.max(0, Math.min(1, elapsed / d));
          if (clip.transitionIn === 'fade') transAlpha *= p;
          else if (clip.transitionIn === 'dipBlack') {
            dipColor = '#000000';
            dipOpacity = Math.max(dipOpacity, 1 - p);
          } else if (clip.transitionIn === 'dipWhite') {
            dipColor = '#ffffff';
            dipOpacity = Math.max(dipOpacity, 1 - p);
          } else if (clip.transitionIn === 'slideLeft') {
            slideOffsetX = -cw * (1 - p);
          } else if (clip.transitionIn === 'zoomIn') {
            zoomFactor *= 0.4 + 0.6 * p;
            transAlpha *= p;
          } else if (clip.transitionIn === 'wipeLeft') {
            wipeFracLeft = p;
          } else if (clip.transitionIn === 'wipeRight') {
            wipeFracRight = p;
          }
        }
      }

      if (clip.transitionOut !== 'none' && clip.transitionOutDuration > 0.02) {
        const d = Math.min(clip.transitionOutDuration, clip.duration * 0.45);
        if (rem < d) {
          const p = Math.max(0, Math.min(1, rem / d));
          if (clip.transitionOut === 'fade') transAlpha *= p;
          else if (clip.transitionOut === 'dipBlack') {
            dipColor = '#000000';
            dipOpacity = Math.max(dipOpacity, 1 - p);
          } else if (clip.transitionOut === 'dipWhite') {
            dipColor = '#ffffff';
            dipOpacity = Math.max(dipOpacity, 1 - p);
          } else if (clip.transitionOut === 'slideLeft') {
            slideOffsetX += cw * (1 - p);
          } else if (clip.transitionOut === 'zoomIn') {
            zoomFactor *= 0.4 + 0.6 * p;
            transAlpha *= p;
          } else if (clip.transitionOut === 'wipeLeft') {
            wipeFracLeft = Math.min(wipeFracLeft, p);
          }
        }
      }

      if (clip.kind === 'text' && clip.textStyle) {
        const scaledTransform = {
          ...clip.transform,
          x: clip.transform.x * previewScale + slideOffsetX,
          y: clip.transform.y * previewScale,
          scale: clip.transform.scale * zoomFactor,
        };
        const scaledText = {
          ...clip.textStyle,
          fontSize: Math.max(8, clip.textStyle.fontSize * previewScale),
          strokeWidth: clip.textStyle.strokeWidth * previewScale,
          boxPadding: clip.textStyle.boxPadding * previewScale,
          borderRadius: clip.textStyle.borderRadius * previewScale,
        };
        drawTextClipToContext(ctx, cw, ch, scaledText, scaledTransform, transAlpha);
        return;
      }

      let sourceEl: HTMLVideoElement | HTMLImageElement | null = null;
      let natW = 0;
      let natH = 0;

      if (clip.kind === 'video') {
        const entry = mediaMapRef.current.get(clip.id);
        if (entry && entry.el instanceof HTMLVideoElement && entry.el.readyState >= 2) {
          sourceEl = entry.el;
          natW = entry.el.videoWidth;
          natH = entry.el.videoHeight;
        }
      } else if (clip.kind === 'image' && clip.assetId) {
        const asset = assetMap.get(clip.assetId);
        if (asset) {
          const url = asset.proxyUrl || asset.mediaUrl;
          let cached = imageCacheRef.current.get(asset.id);
          if (!cached || cached.src !== url) {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.src = url;
            cached = { img, src: url };
            imageCacheRef.current.set(asset.id, cached);
          }
          if (cached.img.complete && cached.img.naturalWidth > 0) {
            sourceEl = cached.img;
            natW = cached.img.naturalWidth;
            natH = cached.img.naturalHeight;
          }
        }
      }

      if (!sourceEl || !natW || !natH) return;

      const tr = clip.transform;
      const sx = natW * tr.cropLeft;
      const sy = natH * tr.cropTop;
      const sw = Math.max(2, natW * (1 - tr.cropLeft - tr.cropRight));
      const sh = Math.max(2, natH * (1 - tr.cropTop - tr.cropBottom));

      let baseW = cw;
      let baseH = ch;
      if (tr.fitMode === 'contain') {
        const ratio = Math.min(cw / sw, ch / sh);
        baseW = sw * ratio;
        baseH = sh * ratio;
      } else if (tr.fitMode === 'cover') {
        const ratio = Math.max(cw / sw, ch / sh);
        baseW = sw * ratio;
        baseH = sh * ratio;
      }

      const drawW = baseW * tr.scale * zoomFactor;
      const drawH = baseH * tr.scale * zoomFactor;

      const fx = clip.effects;
      const filterParts: string[] = [];
      if (Math.abs(fx.brightness) > 0.005) {
        filterParts.push(`brightness(${Math.max(0.1, 1 + fx.brightness).toFixed(2)})`);
      }
      if (Math.abs(fx.contrast - 1) > 0.005) {
        filterParts.push(`contrast(${fx.contrast.toFixed(2)})`);
      }
      if (Math.abs(fx.saturation - 1) > 0.005) {
        filterParts.push(`saturate(${fx.saturation.toFixed(2)})`);
      }
      if (Math.abs(fx.hue) > 0.5) {
        filterParts.push(`hue-rotate(${fx.hue.toFixed(0)}deg)`);
      }
      if (fx.blur > 0.1) {
        filterParts.push(`blur(${(fx.blur * previewScale).toFixed(1)}px)`);
      }
      if (fx.sepia > 0.01) {
        filterParts.push(`sepia(${fx.sepia.toFixed(2)})`);
      }
      if (fx.grayscale) {
        filterParts.push('grayscale(1)');
      }
      if (fx.invert) {
        filterParts.push('invert(1)');
      }

      ctx.save();
      if (wipeFracLeft < 0.999) {
        ctx.beginPath();
        ctx.rect(0, 0, cw * wipeFracLeft, ch);
        ctx.clip();
      } else if (wipeFracRight < 0.999) {
        ctx.beginPath();
        ctx.rect(cw * (1 - wipeFracRight), 0, cw * wipeFracRight, ch);
        ctx.clip();
      }

      ctx.globalAlpha = Math.max(0, Math.min(1, tr.opacity * transAlpha));
      ctx.filter = filterParts.length > 0 ? filterParts.join(' ') : 'none';

      ctx.translate(cw / 2 + tr.x * previewScale + slideOffsetX, ch / 2 + tr.y * previewScale);
      if (tr.rotation) ctx.rotate((tr.rotation * Math.PI) / 180);
      ctx.scale(tr.flipH ? -1 : 1, tr.flipV ? -1 : 1);

      ctx.drawImage(sourceEl, sx, sy, sw, sh, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.filter = 'none';

      if (fx.vignette > 0.02) {
        const grad = ctx.createRadialGradient(
          0,
          0,
          Math.min(drawW, drawH) * (0.45 - fx.vignette * 0.25),
          0,
          0,
          Math.max(drawW, drawH) * 0.72
        );
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, `rgba(0,0,0,${Math.min(0.92, fx.vignette * 0.95).toFixed(2)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(-drawW / 2, -drawH / 2, drawW, drawH);
      }

      if (dipColor && dipOpacity > 0.01) {
        ctx.globalAlpha = dipOpacity;
        ctx.fillStyle = dipColor;
        ctx.fillRect(-drawW / 2, -drawH / 2, drawW, drawH);
      }

      ctx.restore();
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [assetMap]);

  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!selectedClipId) return;
    const clip = clips.find((c) => c.id === selectedClipId);
    if (!clip || clip.kind === 'audio') return;
    if (playhead < clip.startTime || playhead >= clip.startTime + clip.duration) return;

    dragStateRef.current = {
      clipId: clip.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: clip.transform.x,
      origY: clip.transform.y,
      moved: false,
    };

    const onMove = (ev: MouseEvent) => {
      const ds = dragStateRef.current;
      const canvas = canvasRef.current;
      if (!ds || !canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const scaleX = project.width / rect.width;
      const scaleY = project.height / rect.height;
      const dx = (ev.clientX - ds.startClientX) * scaleX;
      const dy = (ev.clientY - ds.startClientY) * scaleY;
      if (!ds.moved && (Math.abs(dx) > 2 || Math.abs(dy) > 2)) {
        ds.moved = true;
        pushHistory();
      }
      if (ds.moved) {
        updateClipTransform(
          ds.clipId,
          { x: Math.round(ds.origX + dx), y: Math.round(ds.origY + dy) },
          false
        );
      }
    };

    const onUp = () => {
      dragStateRef.current = null;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleSnapshot = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const saved = await window.novacut.saveSnapshotDataUrl(
      dataUrl,
      `${project.name || 'frame'}_${Math.round(playhead * 10)}`
    );
    if (saved) {
      showToast(language === 'tr' ? 'Kare PNG olarak kaydedildi.' : 'Frame saved as PNG.', 'success');
    }
  };

  const togglePlay = () => {
    ensureAudioCtx();
    if (!isPlaying && totalDuration > 0 && playhead >= totalDuration - 0.03) {
      setPlayhead(0);
    }
    setIsPlaying(!isPlaying);
  };

  const stepFrame = (dir: -1 | 1) => {
    setIsPlaying(false);
    const frameDur = 1 / (project.fps || 30);
    setPlayhead(Math.max(0, Math.min(totalDuration || 9999, playhead + dir * frameDur)));
  };

  return (
    <section className="flex-1 bg-[#0d0e12] flex flex-col min-w-0 min-h-0 overflow-hidden">
      {/* Slim Monitor Header */}
      <div className="h-7 px-3 border-b border-[#2e323d] bg-[#1a1c22] flex items-center justify-between text-[11px] text-[#9197a3] shrink-0">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-[#f1f3f5]">
            {language === 'tr' ? 'Önizleme' : 'Viewer'}
          </span>
          <span className="font-mono tabular-nums text-[#7c8390]">
            {project.width}×{project.height} • {project.fps}p
          </span>
        </div>

        <div className="flex items-center gap-2">
          {project.inPoint !== null && (
            <span className="px-1.5 py-0.5 rounded bg-[#111317] border border-[#2e323d] text-[#4ade80] font-mono tabular-nums">
              IN {formatTimecode(project.inPoint, project.fps)}
            </span>
          )}
          {project.outPoint !== null && (
            <span className="px-1.5 py-0.5 rounded bg-[#111317] border border-[#2e323d] text-[#fbbf24] font-mono tabular-nums">
              OUT {formatTimecode(project.outPoint, project.fps)}
            </span>
          )}
          {(project.inPoint !== null || project.outPoint !== null) && (
            <button
              onClick={() => updateProject({ inPoint: null, outPoint: null }, false)}
              className="text-[#9197a3] hover:text-[#ef4444] transition cursor-pointer"
              title={t.clearInOut}
            >
              <XCircle className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Canvas Viewport + Floating Glass HUD Dock */}
      <div
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setViewerMenu({ x: e.clientX, y: e.clientY });
        }}
        className="flex-1 min-h-0 p-3 pb-2 flex flex-col items-center justify-center relative monitor-well overflow-hidden gap-2.5"
      >
        <div className="flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden">
          <canvas
            ref={canvasRef}
            onMouseDown={handleCanvasMouseDown}
            className="max-w-full max-h-full rounded-md border border-[#2a2d36] bg-black cursor-move shadow-2xl shadow-black/70"
            style={{
              aspectRatio: `${project.width} / ${project.height}`,
            }}
          />
        </div>

        {/* V2 Floating Transport HUD Capsule */}
        <div className="w-full max-w-[680px] px-3.5 py-1.5 rounded-full bg-[#16181e]/95 border border-[#2e323d] shadow-xl flex items-center justify-between gap-2 shrink-0">
          {/* Left: In/Out & Timecode */}
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-mono tabular-nums text-[11px] text-[#9197a3] hidden sm:inline">
              <strong className="text-[#f1f3f5]">{formatTimecode(playhead, project.fps)}</strong>
              <span className="mx-1 text-[#4b5160]">/</span>
              {formatTimecode(totalDuration, project.fps)}
            </span>

            <button
              onClick={() => updateProject({ inPoint: playhead }, false)}
              className="p-1 rounded-full hover:bg-[#242833] text-[#9197a3] hover:text-[#4ade80] transition cursor-pointer"
              title={t.setIn}
            >
              <Flag className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => updateProject({ outPoint: playhead }, false)}
              className="p-1 rounded-full hover:bg-[#242833] text-[#9197a3] hover:text-[#fbbf24] transition cursor-pointer"
              title={t.setOut}
            >
              <Flag className="w-3.5 h-3.5 scale-x-[-1]" />
            </button>
          </div>

          {/* Center Transport */}
          <div className="flex items-center gap-0.5">
            <button
              onClick={() => {
                setIsPlaying(false);
                setPlayhead(0);
              }}
              className="p-1 rounded-full hover:bg-[#242833] text-[#d1d5db] transition cursor-pointer"
              title="Start (Home)"
            >
              <ChevronFirst className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => stepFrame(-1)}
              className="p-1 rounded-full hover:bg-[#242833] text-[#d1d5db] transition cursor-pointer"
              title="Prev Frame (←)"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={togglePlay}
              className={`w-7 h-7 rounded-full flex items-center justify-center mx-1 transition cursor-pointer ${
                isPlaying
                  ? 'bg-[#ef4444] hover:bg-[#dc2626] text-white'
                  : 'bg-[#2563eb] hover:bg-[#3b82f6] text-white'
              }`}
              title="Play / Pause (Space)"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
            </button>

            <button
              onClick={() => stepFrame(1)}
              className="p-1 rounded-full hover:bg-[#242833] text-[#d1d5db] transition cursor-pointer"
              title="Next Frame (→)"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                setIsPlaying(false);
                setPlayhead(totalDuration);
              }}
              className="p-1 rounded-full hover:bg-[#242833] text-[#d1d5db] transition cursor-pointer"
              title="End (End)"
            >
              <ChevronLast className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={() =>
                setPlaybackRate(playbackRate === 1 ? 2 : playbackRate === 2 ? 0.5 : 1)
              }
              className="ml-1 px-2 py-0.5 rounded-full bg-[#111317] hover:bg-[#242833] border border-[#2e323d] text-[10px] font-mono tabular-nums text-[#38bdf8] transition cursor-pointer"
              title="Playback Speed"
            >
              {playbackRate}x
            </button>
          </div>

          {/* Right: VU Meter, Snapshot, Volume */}
          <div className="flex items-center gap-1.5">
            <div className="w-12 h-1.5 bg-[#111317] rounded-full overflow-hidden border border-[#2e323d] hidden md:block">
              <div
                className="h-full bg-[#4ade80] transition-all duration-75"
                style={{ width: `${Math.round(vuLevel * 100)}%` }}
              />
            </div>

            <button
              onClick={handleSnapshot}
              className="p-1 rounded-full hover:bg-[#242833] text-[#9197a3] hover:text-[#f1f3f5] transition cursor-pointer"
              title={t.snapshotFrame}
            >
              <Camera className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={() => setMasterMuted(!masterMuted)}
              className="p-1 rounded-full hover:bg-[#242833] text-[#d1d5db] transition cursor-pointer"
            >
              {masterMuted || masterVolume === 0 ? (
                <VolumeX className="w-3.5 h-3.5 text-[#ef4444]" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={masterMuted ? 0 : masterVolume}
              onChange={(e) => {
                setMasterMuted(false);
                setMasterVolume(Number(e.target.value));
              }}
              className="w-14 cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Right-Click Viewer Context Menu */}
      {viewerMenu && (
        <div
          className="fixed z-50 w-56 bg-[#1e2128] border border-[#383d48] rounded-md shadow-2xl py-1 text-xs text-[#f1f3f5]"
          style={{
            left: Math.min(window.innerWidth - 235, viewerMenu.x),
            top: Math.min(window.innerHeight - 210, viewerMenu.y),
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => {
              togglePlay();
              setViewerMenu(null);
            }}
            className="w-full px-3 py-1.5 text-left hover:bg-[#2563eb] hover:text-white flex justify-between cursor-pointer"
          >
            <span>{isPlaying ? (language === 'tr' ? 'Duraklat' : 'Pause') : (language === 'tr' ? 'Oynat' : 'Play')}</span>
            <span className="text-[#9197a3] font-mono">Space</span>
          </button>
          <button
            onClick={() => {
              updateProject({ inPoint: playhead }, false);
              setViewerMenu(null);
            }}
            className="w-full px-3 py-1.5 text-left hover:bg-[#2563eb] hover:text-white flex justify-between cursor-pointer"
          >
            <span>{t.setIn}</span>
            <span className="text-[#9197a3] font-mono">I</span>
          </button>
          <button
            onClick={() => {
              updateProject({ outPoint: playhead }, false);
              setViewerMenu(null);
            }}
            className="w-full px-3 py-1.5 text-left hover:bg-[#2563eb] hover:text-white flex justify-between cursor-pointer"
          >
            <span>{t.setOut}</span>
            <span className="text-[#9197a3] font-mono">O</span>
          </button>
          {(project.inPoint !== null || project.outPoint !== null) && (
            <button
              onClick={() => {
                updateProject({ inPoint: null, outPoint: null }, false);
                setViewerMenu(null);
              }}
              className="w-full px-3 py-1.5 text-left hover:bg-[#2563eb] hover:text-white flex justify-between cursor-pointer"
            >
              <span>{t.clearInOut}</span>
              <span className="text-[#9197a3] font-mono">Alt+X</span>
            </button>
          )}
          <div className="my-1 border-t border-[#2e323d]" />
          <button
            onClick={() => {
              void handleSnapshot();
              setViewerMenu(null);
            }}
            className="w-full px-3 py-1.5 text-left hover:bg-[#2563eb] hover:text-white cursor-pointer"
          >
            {t.snapshotFrame}
          </button>
          {selectedClipId && (
            <button
              onClick={() => {
                updateClipTransform(selectedClipId, { scale: 1, x: 0, y: 0, rotation: 0 }, true);
                setViewerMenu(null);
              }}
              className="w-full px-3 py-1.5 text-left hover:bg-[#2563eb] hover:text-white cursor-pointer"
            >
              {language === 'tr' ? 'Klip Konumunu Sıfırla' : 'Reset Transform'}
            </button>
          )}
        </div>
      )}
    </section>
  );
};
