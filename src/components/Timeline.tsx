import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy,
  Eye,
  EyeOff,
  Film,
  Lock,
  Magnet,
  Maximize,
  MousePointer,
  Music,
  Plus,
  Scissors,
  Trash2,
  Unlock,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useEditorStore } from '../store/editorStore';
import { TRANSLATIONS } from '../shared/i18n';
import { MediaAsset, TimelineClip, Track } from '../shared/types';
import { formatDurationShort } from '../utils/time';

interface TimelineProps {
  onImportPaths: (paths: string[]) => Promise<void>;
}

const TRACK_HEADER_WIDTH = 188;

export const Timeline: React.FC<TimelineProps> = ({ onImportPaths }) => {
  const {
    language,
    project,
    tracks,
    clips,
    assets,
    selectedClipId,
    playhead,
    toolMode,
    snapEnabled,
    rippleEnabled,
    pixelsPerSecond,
    selectClip,
    setPlayhead,
    setIsPlaying,
    setToolMode,
    toggleSnap,
    toggleRipple,
    setPixelsPerSecond,
    addTrack,
    removeTrack,
    toggleTrackFlag,
    renameTrack,
    addClipFromAsset,
    moveClip,
    trimClipStart,
    trimClipEnd,
    splitClipAtTime,
    splitAtPlayhead,
    trimStartToPlayhead,
    trimEndToPlayhead,
    deleteClip,
    duplicateClip,
    detachAudio,
    copyClipEffects,
    pasteClipEffects,
    copiedEffects,
    copiedClip,
    copySelectedClip,
    pasteClipAtPlayhead,
    updateClip,
    closeGapAt,
    fitTimelineTick,
    pushHistory,
  } = useEditorStore();

  const t = TRANSLATIONS[language];
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const trackRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const [snapLineTime, setSnapLineTime] = useState<number | null>(null);
  const [dragTooltip, setDragTooltip] = useState<{ x: number; y: number; text: string } | null>(null);
  const [razorHover, setRazorHover] = useState<{ clipId: string; time: number } | null>(null);
  const [editingTrackId, setEditingTrackId] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    clip: TimelineClip;
  } | null>(null);
  const [trackMenu, setTrackMenu] = useState<{
    x: number;
    y: number;
    track: Track;
    time: number;
  } | null>(null);

  useEffect(() => {
    const close = () => {
      setContextMenu(null);
      setTrackMenu(null);
    };
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, []);

  useEffect(() => {
    if (fitTimelineTick > 0) {
      handleFitZoom();
    }
  }, [fitTimelineTick]);

  const assetMap = useMemo(() => {
    const m = new Map<string, MediaAsset>();
    for (const a of assets) m.set(a.id, a);
    return m;
  }, [assets]);

  const timelineEnd = useMemo(
    () => Math.max(30, clips.reduce((m, c) => Math.max(m, c.startTime + c.duration), 0) + 15),
    [clips]
  );

  const timelineWidthPx = Math.max(1200, Math.ceil(timelineEnd * pixelsPerSecond));

  // Adaptive ruler intervals
  const rulerStep = useMemo(() => {
    if (pixelsPerSecond >= 130) return 0.5;
    if (pixelsPerSecond >= 65) return 1;
    if (pixelsPerSecond >= 32) return 2;
    if (pixelsPerSecond >= 16) return 5;
    if (pixelsPerSecond >= 8) return 10;
    return 30;
  }, [pixelsPerSecond]);

  const ticks = useMemo(() => {
    const arr: number[] = [];
    for (let s = 0; s <= timelineEnd; s += rulerStep) {
      arr.push(Number(s.toFixed(2)));
    }
    return arr;
  }, [timelineEnd, rulerStep]);

  const getSnapPoints = (excludeClipId: string) => {
    const pts = new Set<number>([0, playhead]);
    if (project.inPoint !== null) pts.add(project.inPoint);
    if (project.outPoint !== null) pts.add(project.outPoint);
    for (const c of clips) {
      if (c.id === excludeClipId) continue;
      pts.add(c.startTime);
      pts.add(c.startTime + c.duration);
    }
    return Array.from(pts);
  };

  const snapTime = (rawTime: number, excludeClipId: string): number => {
    if (!snapEnabled) {
      setSnapLineTime(null);
      return Math.max(0, rawTime);
    }
    const thresholdSec = 10 / pixelsPerSecond;
    const pts = getSnapPoints(excludeClipId);
    let best = rawTime;
    let bestDist = thresholdSec;
    let snappedTo: number | null = null;

    for (const p of pts) {
      const dist = Math.abs(rawTime - p);
      if (dist < bestDist) {
        bestDist = dist;
        best = p;
        snappedTo = p;
      }
    }
    setSnapLineTime(snappedTo);
    return Math.max(0, best);
  };

  const clientXToTime = (clientX: number): number => {
    const container = scrollContainerRef.current;
    if (!container) return 0;
    const rect = container.getBoundingClientRect();
    const xInTracks = clientX - rect.left - TRACK_HEADER_WIDTH + container.scrollLeft;
    return Math.max(0, xInTracks / pixelsPerSecond);
  };

  const startScrubRuler = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    setIsPlaying(false);
    setPlayhead(clientXToTime(e.clientX));

    const onMove = (ev: MouseEvent) => {
      setPlayhead(clientXToTime(ev.clientX));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const findTrackAtY = (clientY: number): Track | undefined => {
    for (const track of tracks) {
      const el = trackRefs.current.get(track.id);
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (clientY >= r.top && clientY <= r.bottom) return track;
    }
    return undefined;
  };

  const handleClipBodyMouseDown = (e: React.MouseEvent, clip: TimelineClip) => {
    e.stopPropagation();
    setContextMenu(null);

    if (e.button === 2) {
      selectClip(clip.id);
      setContextMenu({ x: e.clientX, y: e.clientY, clip });
      return;
    }

    if (e.button !== 0) return;

    if (toolMode === 'razor') {
      const tCut = clientXToTime(e.clientX);
      splitClipAtTime(clip.id, tCut);
      return;
    }

    selectClip(clip.id);

    const track = tracks.find((tr) => tr.id === clip.trackId);
    if (track?.locked) return;

    const startClientX = e.clientX;
    const origStart = clip.startTime;
    let historyPushed = false;

    const onMove = (ev: MouseEvent) => {
      const dxPx = ev.clientX - startClientX;
      if (!historyPushed && Math.abs(dxPx) > 3) {
        historyPushed = true;
        pushHistory();
      }
      if (!historyPushed) return;

      const rawStart = origStart + dxPx / pixelsPerSecond;
      // Try snapping both start edge and end edge
      const snappedStart = snapTime(rawStart, clip.id);
      let finalStart = snappedStart;
      if (snappedStart === rawStart) {
        const snappedEnd = snapTime(rawStart + clip.duration, clip.id);
        if (snappedEnd !== rawStart + clip.duration) {
          finalStart = Math.max(0, snappedEnd - clip.duration);
        }
      }

      const hoveredTrack = findTrackAtY(ev.clientY);
      const targetTrackId =
        hoveredTrack &&
        !hoveredTrack.locked &&
        ((clip.kind === 'audio' && hoveredTrack.type === 'audio') ||
          (clip.kind !== 'audio' && hoveredTrack.type === 'video'))
          ? hoveredTrack.id
          : clip.trackId;

      moveClip(clip.id, targetTrackId, finalStart, false);
      setDragTooltip({
        x: ev.clientX,
        y: ev.clientY - 30,
        text: formatDurationShort(finalStart),
      });
    };

    const onUp = () => {
      setSnapLineTime(null);
      setDragTooltip(null);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleTrimHandleMouseDown = (
    e: React.MouseEvent,
    clip: TimelineClip,
    edge: 'start' | 'end'
  ) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    const track = tracks.find((tr) => tr.id === clip.trackId);
    if (track?.locked) return;

    selectClip(clip.id);
    const startClientX = e.clientX;
    const origStart = clip.startTime;
    const origEnd = clip.startTime + clip.duration;
    let historyPushed = false;

    const onMove = (ev: MouseEvent) => {
      const dxPx = ev.clientX - startClientX;
      if (!historyPushed && Math.abs(dxPx) > 2) {
        historyPushed = true;
        pushHistory();
      }
      if (!historyPushed) return;

      const dt = dxPx / pixelsPerSecond;
      if (edge === 'start') {
        const raw = origStart + dt;
        const snapped = snapTime(raw, clip.id);
        trimClipStart(clip.id, snapped, false);
        setDragTooltip({
          x: ev.clientX,
          y: ev.clientY - 30,
          text: `In: ${formatDurationShort(snapped)}`,
        });
      } else {
        const raw = origEnd + dt;
        const snapped = snapTime(raw, clip.id);
        trimClipEnd(clip.id, snapped, false);
        setDragTooltip({
          x: ev.clientX,
          y: ev.clientY - 30,
          text: `Out: ${formatDurationShort(snapped)}`,
        });
      }
    };

    const onUp = () => {
      setSnapLineTime(null);
      setDragTooltip(null);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleFitZoom = () => {
    const contentDur = clips.reduce((m, c) => Math.max(m, c.startTime + c.duration), 0);
    const containerW = (scrollContainerRef.current?.clientWidth || 900) - TRACK_HEADER_WIDTH - 40;
    if (contentDur > 0 && containerW > 200) {
      setPixelsPerSecond(Math.max(8, Math.min(180, containerW / contentDur)));
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.15 : 0.87;
      setPixelsPerSecond(pixelsPerSecond * factor);
    }
  };

  const handleTrackDrop = async (e: React.DragEvent, track: Track) => {
    e.preventDefault();
    if (track.locked) return;
    const dropTime = clientXToTime(e.clientX);

    const assetId = e.dataTransfer.getData('application/novacut-asset');
    if (assetId) {
      const asset = assetMap.get(assetId);
      if (!asset) return;
      const compatible =
        (asset.type === 'audio' && track.type === 'audio') ||
        (asset.type !== 'audio' && track.type === 'video');
      addClipFromAsset(asset, compatible ? track.id : undefined, dropTime);
      return;
    }

    const files = Array.from(e.dataTransfer.files || []);
    if (files.length > 0) {
      const paths = files.map((f) => window.novacut.getPathForFile(f)).filter(Boolean);
      if (paths.length > 0) {
        await onImportPaths(paths);
      }
    }
  };

  const renderClipVisuals = (clip: TimelineClip) => {
    const asset = clip.assetId ? assetMap.get(clip.assetId) : undefined;
    const peaks = asset?.waveformPeaks;

    const isSpineTrack = clip.trackId === 'track-v1';
    const isConnectedAbove = clip.kind !== 'audio' && !isSpineTrack;
    const isConnectedAudio = clip.kind === 'audio';

    const clipStyles =
      clip.kind === 'video'
        ? {
            body: isSpineTrack
              ? 'bg-[#1d4ed8] border-[#60a5fa]/80'
              : 'bg-[#2c4470] border-[#60a5fa]/75',
            header: isSpineTrack ? 'bg-[#1e40af]' : 'bg-[#365387]',
            wave: 'bg-[#93c5fd]/85',
          }
        : clip.kind === 'image'
          ? {
              body: 'bg-[#1e3a5f] border-[#38bdf8]/75',
              header: 'bg-[#274b7a]',
              wave: 'bg-[#7dd3fc]/75',
            }
          : clip.kind === 'text'
            ? {
                body: 'bg-[#363259] border-[#818cf8]/75',
                header: 'bg-[#4b457a]',
                wave: 'bg-[#c7d2fe]/75',
              }
            : {
                body: 'bg-[#14532d] border-[#22c55e]/75',
                header: 'bg-[#166534]',
                wave: 'bg-[#4ade80]/85',
              };

    const isSelected = clip.id === selectedClipId;
    const widthPx = Math.max(12, clip.duration * pixelsPerSecond);

    return (
      <div
        key={clip.id}
        onMouseDown={(e) => handleClipBodyMouseDown(e, clip)}
        onMouseMove={(e) => {
          if (toolMode === 'razor') {
            setRazorHover({ clipId: clip.id, time: clientXToTime(e.clientX) });
          } else if (razorHover) {
            setRazorHover(null);
          }
        }}
        onMouseLeave={() => {
          if (razorHover?.clipId === clip.id) setRazorHover(null);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          selectClip(clip.id);
          setTrackMenu(null);
          setContextMenu({ x: e.clientX, y: e.clientY, clip });
        }}
        className={`absolute top-1 bottom-1 rounded-[5px] border overflow-hidden select-none group ${clipStyles.body} ${
          isSelected ? 'ring-2 ring-[#f59e0b] border-[#fbbf24] z-10' : 'hover:brightness-110'
        } ${toolMode === 'razor' ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}`}
        style={{
          left: clip.startTime * pixelsPerSecond,
          width: widthPx,
        }}
      >
        {/* Background Thumbnail Strip for Video/Image */}
        {asset?.thumbnailUrl && (clip.kind === 'video' || clip.kind === 'image') && (
          <div
            className="absolute inset-x-0 top-4 bottom-0 opacity-35 pointer-events-none bg-repeat-x bg-contain"
            style={{ backgroundImage: `url("${asset.thumbnailUrl}")` }}
          />
        )}

        {/* Waveform Bars */}
        {peaks && peaks.length > 0 && !clip.muted && (
          <div
            className={`absolute left-0 right-0 bottom-0 flex items-end gap-px px-0.5 pointer-events-none ${
              clip.kind === 'audio' ? 'top-5 opacity-85' : 'h-3.5 opacity-75'
            }`}
          >
            {peaks.slice(0, Math.min(peaks.length, Math.max(8, Math.floor(widthPx / 3)))).map((p, idx) => (
              <div
                key={idx}
                className={`flex-1 rounded-t-[1px] ${clipStyles.wave}`}
                style={{ height: `${Math.max(12, Math.round(p * 100))}%` }}
              />
            ))}
          </div>
        )}

        {/* Final Cut Style Top Header Strip */}
        <div
          className={`relative h-[18px] px-2 flex items-center justify-between gap-1 text-[10px] font-medium text-[#f1f3f5] pointer-events-none ${clipStyles.header}`}
        >
          <span className="truncate">{clip.name}</span>
          {clip.speed !== 1 && (
            <span className="px-1 rounded bg-black/45 text-[#fbbf24] font-mono shrink-0">
              {clip.speed}x
            </span>
          )}
        </div>

        {/* V2 Magnetic Anchor Stem Indicator */}
        {isConnectedAbove && (
          <div className="absolute bottom-0 left-3 w-0.5 h-2.5 bg-[#60a5fa] pointer-events-none z-10" title="Connected B-Roll" />
        )}
        {isConnectedAudio && (
          <div className="absolute top-0 left-3 w-0.5 h-2.5 bg-[#22c55e] pointer-events-none z-10" title="Connected Audio" />
        )}

        {/* Transition Corner Indicators */}
        {clip.transitionIn !== 'none' && (
          <div
            className="absolute left-0 top-[18px] bottom-0 bg-gradient-to-r from-white/20 to-transparent pointer-events-none"
            style={{ width: Math.min(widthPx / 2, clip.transitionInDuration * pixelsPerSecond) }}
          />
        )}
        {clip.transitionOut !== 'none' && (
          <div
            className="absolute right-0 top-[18px] bottom-0 bg-gradient-to-l from-white/20 to-transparent pointer-events-none"
            style={{ width: Math.min(widthPx / 2, clip.transitionOutDuration * pixelsPerSecond) }}
          />
        )}

        {/* Razor Cut Preview Line */}
        {toolMode === 'razor' && razorHover?.clipId === clip.id && (
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-[#ef4444] pointer-events-none z-20"
            style={{ left: Math.max(0, (razorHover.time - clip.startTime) * pixelsPerSecond) }}
          />
        )}

        {/* Left & Right Trim Handles */}
        <div
          onMouseDown={(e) => handleTrimHandleMouseDown(e, clip, 'start')}
          className="absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-[#fbbf24] bg-white/15 opacity-0 group-hover:opacity-100 transition z-20 flex items-center justify-center"
          title={t.startIn}
        >
          <div className="w-0.5 h-3.5 bg-white rounded-full" />
        </div>
        <div
          onMouseDown={(e) => handleTrimHandleMouseDown(e, clip, 'end')}
          className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-[#fbbf24] bg-white/15 opacity-0 group-hover:opacity-100 transition z-20 flex items-center justify-center"
          title={t.endOut}
        >
          <div className="w-0.5 h-3.5 bg-white rounded-full" />
        </div>
      </div>
    );
  };

  return (
    <section
      className="h-80 bg-[#15171c] border-t border-[#2e323d] flex flex-col shrink-0 select-none relative"
      onClick={() => setContextMenu(null)}
    >
      {/* V2 Magnetic Storyline Toolbar */}
      <div className="h-10 px-3 bg-[#1d2028] border-b border-[#2e323d] flex items-center justify-between gap-2 shrink-0">
        {/* Left: Tools & Editing Operations */}
        <div className="flex items-center gap-1.5 overflow-x-auto">
          <div className="flex items-center bg-[#111317] p-0.5 rounded-md border border-[#2e323d]">
            <button
              onClick={() => setToolMode('select')}
              className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 transition cursor-pointer ${
                toolMode === 'select'
                  ? 'bg-[#2563eb] text-white'
                  : 'text-[#9197a3] hover:text-[#f1f3f5]'
              }`}
              title={t.toolSelect}
            >
              <MousePointer className="w-3.5 h-3.5" />
              <span className="hidden md:inline">V</span>
            </button>

            <button
              onClick={() => setToolMode('razor')}
              className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 transition cursor-pointer ${
                toolMode === 'razor'
                  ? 'bg-[#ef4444] text-white'
                  : 'text-[#9197a3] hover:text-[#f1f3f5]'
              }`}
              title={t.toolRazor}
            >
              <Scissors className="w-3.5 h-3.5" />
              <span className="hidden md:inline">C</span>
            </button>
          </div>

          <div className="flex items-center bg-[#121316] p-0.5 rounded-md border border-[#2f333c] gap-0.5">
            <button
              onClick={() => splitAtPlayhead()}
              className="px-2 py-1 rounded hover:bg-[#262930] text-[#f1f3f5] text-[11px] font-medium flex items-center gap-1 transition cursor-pointer"
              title={t.splitAtPlayhead}
            >
              <Scissors className="w-3.5 h-3.5 text-[#9197a3]" />
              <span>{language === 'tr' ? 'Böl' : 'Split'}</span>
            </button>

            <button
              onClick={() => trimStartToPlayhead()}
              className="px-2 py-1 rounded hover:bg-[#262930] text-[#d1d5db] text-[11px] font-medium transition cursor-pointer"
              title={t.trimStart}
            >
              [← Q
            </button>

            <button
              onClick={() => trimEndToPlayhead()}
              className="px-2 py-1 rounded hover:bg-[#262930] text-[#d1d5db] text-[11px] font-medium transition cursor-pointer"
              title={t.trimEnd}
            >
              W →]
            </button>
          </div>

          <div className="flex items-center bg-[#121316] p-0.5 rounded-md border border-[#2f333c]">
            <button
              onClick={() => selectedClipId && duplicateClip(selectedClipId)}
              disabled={!selectedClipId}
              className="p-1.5 rounded hover:bg-[#262930] text-[#d1d5db] disabled:opacity-30 transition cursor-pointer"
              title={t.duplicate}
            >
              <Copy className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={() => selectedClipId && deleteClip(selectedClipId, false)}
              disabled={!selectedClipId}
              className="p-1.5 rounded hover:bg-[#ef4444] text-[#d1d5db] hover:text-white disabled:opacity-30 transition cursor-pointer"
              title={t.deleteClip}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Right: Snap, Ripple, Add Tracks, Zoom */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center bg-[#121316] p-0.5 rounded-md border border-[#2f333c] gap-0.5">
            <button
              onClick={toggleSnap}
              className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 transition cursor-pointer ${
                snapEnabled
                  ? 'bg-[#2b2e36] text-[#f1f3f5]'
                  : 'text-[#9197a3] hover:text-[#f1f3f5]'
              }`}
              title={t.snapToggle}
            >
              <Magnet className={`w-3.5 h-3.5 ${snapEnabled ? 'text-[#3478f6]' : ''}`} />
            </button>

            <button
              onClick={toggleRipple}
              className={`px-2 py-1 rounded text-[11px] font-medium transition cursor-pointer ${
                rippleEnabled
                  ? 'bg-[#2b2e36] text-[#3478f6]'
                  : 'text-[#9197a3] hover:text-[#f1f3f5]'
              }`}
              title={t.rippleToggle}
            >
              {language === 'tr' ? 'Kaydır' : 'Ripple'}
            </button>
          </div>

          <div className="flex items-center bg-[#121316] p-0.5 rounded-md border border-[#2f333c] gap-0.5">
            <button
              onClick={() => addTrack('video')}
              className="px-2 py-1 rounded hover:bg-[#262930] text-[11px] text-[#d1d5db] font-medium flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3 text-[#4c7cc2]" /> Video
            </button>
            <button
              onClick={() => addTrack('audio')}
              className="px-2 py-1 rounded hover:bg-[#262930] text-[11px] text-[#d1d5db] font-medium flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3 text-[#3b8c80]" /> {t.trackAudio}
            </button>
          </div>

          <div className="flex items-center gap-1.5 pl-1 border-l border-[#2f333c]">
            <button
              onClick={() => setPixelsPerSecond(pixelsPerSecond * 0.78)}
              className="p-1 text-[#9197a3] hover:text-white cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <input
              type="range"
              min={6}
              max={240}
              value={pixelsPerSecond}
              onChange={(e) => setPixelsPerSecond(Number(e.target.value))}
              className="w-24 cursor-pointer"
            />
            <button
              onClick={() => setPixelsPerSecond(pixelsPerSecond * 1.25)}
              className="p-1 text-[#9197a3] hover:text-white cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handleFitZoom}
              className="p-1 text-[#9197a3] hover:text-white cursor-pointer"
              title="Fit Timeline (Shift+Z)"
            >
              <Maximize className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Scrollable Timeline Area */}
      <div
        ref={scrollContainerRef}
        onWheel={handleWheel}
        className="flex-1 overflow-auto relative bg-[#13151b]"
      >
        <div
          className="relative min-h-full"
          style={{ width: TRACK_HEADER_WIDTH + timelineWidthPx }}
        >
          {/* Sticky Time Ruler Row */}
          <div className="sticky top-0 z-30 flex h-7 bg-[#1d2028] border-b border-[#2e323d]">
            <div
              className="sticky left-0 z-40 shrink-0 bg-[#1d2028] border-r border-[#2e323d] px-3 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[#9197a3]"
              style={{ width: TRACK_HEADER_WIDTH }}
            >
              <span>{language === 'tr' ? 'Hikâye Şeridi' : 'Storyline'}</span>
              <span className="text-[9px] text-[#38bdf8]">MAGNET</span>
            </div>

            <div
              onMouseDown={startScrubRuler}
              className="relative flex-1 cursor-pointer"
            >
              {/* In-Out Range Shading */}
              {project.inPoint !== null && project.outPoint !== null && project.outPoint > project.inPoint && (
                <div
                  className="absolute top-0 bottom-0 bg-[#3478f6]/15 border-x border-[#3478f6] pointer-events-none"
                  style={{
                    left: project.inPoint * pixelsPerSecond,
                    width: (project.outPoint - project.inPoint) * pixelsPerSecond,
                  }}
                />
              )}

              {ticks.map((sec) => (
                <div
                  key={sec}
                  className="absolute top-0 bottom-0 border-l border-[#383d48] pl-1 text-[10px] font-mono tabular-nums text-[#9197a3] pointer-events-none"
                  style={{ left: sec * pixelsPerSecond }}
                >
                  {formatDurationShort(sec).replace(/\.0$/, '')}
                </div>
              ))}
            </div>
          </div>

          {/* Tracks Stack */}
          <div className="relative">
            {clips.length === 0 && (
              <div
                className="absolute inset-0 flex items-center justify-center pointer-events-none z-10"
                style={{ left: TRACK_HEADER_WIDTH }}
              >
                <div className="px-4 py-2 rounded-md bg-[#1b1d22] border border-[#2f333c] text-xs text-[#9197a3]">
                  {t.emptyTimelineHint}
                </div>
              </div>
            )}

            {tracks.map((track) => {
              const trackClips = clips.filter((c) => c.trackId === track.id);
              const canDelete = tracks.filter((tr) => tr.type === track.type).length > 1;

              return (
                <div
                  key={track.id}
                  className="flex border-b border-[#262930]"
                  style={{ height: track.height }}
                >
                  {/* Sticky Track Header */}
                  <div
                    className="sticky left-0 z-20 shrink-0 bg-[#1b1d22] border-r border-[#2f333c] px-2.5 flex flex-col justify-center gap-1"
                    style={{ width: TRACK_HEADER_WIDTH }}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {track.type === 'video' ? (
                          <Film className="w-3.5 h-3.5 text-[#4c7cc2] shrink-0" />
                        ) : (
                          <Music className="w-3.5 h-3.5 text-[#3b8c80] shrink-0" />
                        )}
                        {editingTrackId === track.id ? (
                          <input
                            autoFocus
                            defaultValue={track.name}
                            onBlur={(e) => {
                              renameTrack(track.id, e.target.value || track.name);
                              setEditingTrackId(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                renameTrack(track.id, (e.target as HTMLInputElement).value || track.name);
                                setEditingTrackId(null);
                              }
                            }}
                            className="bg-[#121316] text-xs text-[#f1f3f5] px-1 rounded border border-[#3478f6] w-24 outline-none"
                          />
                        ) : (
                          <span
                            onDoubleClick={() => setEditingTrackId(track.id)}
                            className="text-[11px] font-medium text-[#f1f3f5] truncate cursor-text"
                            title={track.name}
                          >
                            {track.name}
                          </span>
                        )}
                      </div>
                      {canDelete && (
                        <button
                          onClick={() => removeTrack(track.id)}
                          className="text-[#6b7280] hover:text-[#ef4444] text-[10px] cursor-pointer"
                          title="Kanalı Sil"
                        >
                          ×
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      {track.type === 'video' && (
                        <button
                          onClick={() => toggleTrackFlag(track.id, 'visible')}
                          className={`p-1 rounded text-[10px] cursor-pointer ${
                            track.visible
                              ? 'text-[#9197a3] hover:bg-[#262930]'
                              : 'text-[#ef4444] bg-[#ef4444]/15'
                          }`}
                          title="Görünürlük"
                        >
                          {track.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        </button>
                      )}

                      <button
                        onClick={() => toggleTrackFlag(track.id, 'muted')}
                        className={`p-1 rounded text-[10px] cursor-pointer ${
                          track.muted
                            ? 'text-[#ef4444] bg-[#ef4444]/15'
                            : 'text-[#9197a3] hover:bg-[#262930]'
                        }`}
                        title="Sessize Al (Mute)"
                      >
                        {track.muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                      </button>

                      <button
                        onClick={() => toggleTrackFlag(track.id, 'solo')}
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold cursor-pointer ${
                          track.solo
                            ? 'bg-[#f59e0b] text-[#121316]'
                            : 'text-[#9197a3] hover:bg-[#262930]'
                        }`}
                        title="Solo"
                      >
                        S
                      </button>

                      <button
                        onClick={() => toggleTrackFlag(track.id, 'locked')}
                        className={`p-1 rounded text-[10px] cursor-pointer ${
                          track.locked
                            ? 'text-[#f59e0b] bg-[#f59e0b]/15'
                            : 'text-[#9197a3] hover:bg-[#262930]'
                        }`}
                        title="Kilitle"
                      >
                        {track.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                      </button>
                    </div>
                  </div>

                  {/* Track Lane */}
                  <div
                    ref={(el) => {
                      if (el) trackRefs.current.set(track.id, el);
                      else trackRefs.current.delete(track.id);
                    }}
                    onDragOver={(e) => {
                      if (!track.locked) e.preventDefault();
                    }}
                    onDrop={(e) => handleTrackDrop(e, track)}
                    onMouseDown={(e) => {
                      if (e.target === e.currentTarget && e.button === 0) {
                        selectClip(null);
                        setIsPlaying(false);
                        setPlayhead(clientXToTime(e.clientX));
                      }
                    }}
                    onContextMenu={(e) => {
                      if (e.target === e.currentTarget) {
                        e.preventDefault();
                        e.stopPropagation();
                        setContextMenu(null);
                        setTrackMenu({
                          x: e.clientX,
                          y: e.clientY,
                          track,
                          time: clientXToTime(e.clientX),
                        });
                      }
                    }}
                    className={`flex-1 relative ${
                      track.locked
                        ? 'bg-[#101216] opacity-60'
                        : track.id === 'track-v1'
                          ? 'bg-[#0e1014] border-y border-[#2d323f]'
                          : 'bg-[#14161c]'
                    }`}
                  >
                    {trackClips.map(renderClipVisuals)}
                  </div>
                </div>
              );
            })}

            {/* Magnetic Snap Line */}
            {snapLineTime !== null && (
              <div
                className="absolute top-0 bottom-0 w-px bg-[#fbbf24] z-30 pointer-events-none"
                style={{ left: TRACK_HEADER_WIDTH + snapLineTime * pixelsPerSecond }}
              />
            )}
          </div>

          {/* V2 Skimmer / Playhead Diamond Line */}
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-[#ef4444] z-40 pointer-events-none"
            style={{ left: TRACK_HEADER_WIDTH + playhead * pixelsPerSecond }}
          >
            <div
              onMouseDown={startScrubRuler}
              className="w-2.5 h-2.5 bg-[#ef4444] -ml-[4px] mt-0.5 rotate-45 pointer-events-auto cursor-ew-resize shadow"
            />
          </div>
        </div>
      </div>

      {/* Live Drag Tooltip */}
      {dragTooltip && (
        <div
          className="fixed z-50 px-2 py-0.5 rounded bg-[#121316] border border-[#2f333c] text-[11px] font-mono tabular-nums text-[#f1f3f5] shadow-lg pointer-events-none"
          style={{ left: dragTooltip.x + 8, top: dragTooltip.y }}
        >
          {dragTooltip.text}
        </div>
      )}

      {/* Right-click Clip Context Menu */}
      {contextMenu && (
        <div
          className="fixed z-50 w-52 bg-[#1f2126] border border-[#383d48] rounded-md shadow-2xl py-1 text-xs text-[#f1f3f5]"
          style={{
            left: Math.min(window.innerWidth - 220, contextMenu.x),
            top: Math.min(window.innerHeight - 280, contextMenu.y),
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => {
              splitAtPlayhead();
              setContextMenu(null);
            }}
            className="w-full px-3 py-1.5 text-left hover:bg-[#3478f6] hover:text-white flex justify-between"
          >
            <span>{t.splitAtPlayhead}</span>
            <span className="text-[#9197a3] font-mono">S</span>
          </button>
          <button
            onClick={() => {
              trimStartToPlayhead();
              setContextMenu(null);
            }}
            className="w-full px-3 py-1.5 text-left hover:bg-[#3478f6] hover:text-white flex justify-between"
          >
            <span>{t.trimStart}</span>
            <span className="text-[#9197a3] font-mono">Q</span>
          </button>
          <button
            onClick={() => {
              trimEndToPlayhead();
              setContextMenu(null);
            }}
            className="w-full px-3 py-1.5 text-left hover:bg-[#3478f6] hover:text-white flex justify-between"
          >
            <span>{t.trimEnd}</span>
            <span className="text-[#9197a3] font-mono">W</span>
          </button>
          <div className="my-1 border-t border-[#2f333c]" />
          {contextMenu.clip.kind === 'video' && (
            <button
              onClick={() => {
                detachAudio(contextMenu.clip.id);
                setContextMenu(null);
              }}
              className="w-full px-3 py-1.5 text-left hover:bg-[#3478f6] hover:text-white"
            >
              {t.detachAudio}
            </button>
          )}
          <button
            onClick={() => {
              selectClip(contextMenu.clip.id);
              copySelectedClip();
              setContextMenu(null);
            }}
            className="w-full px-3 py-1.5 text-left hover:bg-[#3478f6] hover:text-white flex justify-between"
          >
            <span>{language === 'tr' ? 'Klibi Kopyala' : 'Copy Clip'}</span>
            <span className="text-[#9197a3] font-mono">Ctrl+C</span>
          </button>
          <button
            onClick={() => {
              duplicateClip(contextMenu.clip.id);
              setContextMenu(null);
            }}
            className="w-full px-3 py-1.5 text-left hover:bg-[#3478f6] hover:text-white flex justify-between"
          >
            <span>{t.duplicate}</span>
            <span className="text-[#9197a3] font-mono">Ctrl+D</span>
          </button>
          {(contextMenu.clip.kind === 'video' || contextMenu.clip.kind === 'audio') && (
            <>
              <button
                onClick={() => {
                  updateClip(contextMenu.clip.id, { muted: !contextMenu.clip.muted });
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-[#3478f6] hover:text-white"
              >
                {contextMenu.clip.muted
                  ? language === 'tr' ? 'Sesi Aç (Unmute)' : 'Unmute Clip'
                  : language === 'tr' ? 'Sesi Kapat (Mute)' : 'Mute Clip'}
              </button>
              <button
                onClick={() => {
                  updateClip(contextMenu.clip.id, { reverse: !contextMenu.clip.reverse });
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-[#3478f6] hover:text-white"
              >
                {contextMenu.clip.reverse
                  ? language === 'tr' ? 'Normal Oynat (İleri)' : 'Play Forward'
                  : language === 'tr' ? 'Ters Oynat (Reverse)' : 'Reverse Clip'}
              </button>
            </>
          )}
          {(contextMenu.clip.kind === 'video' || contextMenu.clip.kind === 'image') && (
            <>
              <button
                onClick={() => {
                  copyClipEffects(contextMenu.clip.id);
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-[#3478f6] hover:text-white"
              >
                {language === 'tr' ? 'Efektleri Kopyala' : 'Copy Effects'}
              </button>
              {copiedEffects && (
                <button
                  onClick={() => {
                    pasteClipEffects(contextMenu.clip.id);
                    setContextMenu(null);
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[#3478f6] hover:text-white"
                >
                  {language === 'tr' ? 'Efektleri Yapıştır' : 'Paste Effects'}
                </button>
              )}
            </>
          )}
          <div className="my-1 border-t border-[#2f333c]" />
          <button
            onClick={() => {
              deleteClip(contextMenu.clip.id, false);
              setContextMenu(null);
            }}
            className="w-full px-3 py-1.5 text-left hover:bg-[#ef4444] hover:text-white text-[#fca5a5] flex justify-between"
          >
            <span>{t.deleteClip}</span>
            <span className="text-[#9197a3] font-mono">Del</span>
          </button>
          <button
            onClick={() => {
              deleteClip(contextMenu.clip.id, true);
              setContextMenu(null);
            }}
            className="w-full px-3 py-1.5 text-left hover:bg-[#ef4444] hover:text-white text-[#fca5a5] flex justify-between"
          >
            <span>{t.rippleDelete}</span>
            <span className="text-[#9197a3] font-mono">Shift+Del</span>
          </button>
        </div>
      )}

      {/* Right-click Empty Track Context Menu (NLE standard: Close Gap / Track Controls / Paste) */}
      {trackMenu && (
        <div
          className="fixed z-50 w-56 bg-[#1e2128] border border-[#383d48] rounded-md shadow-2xl py-1 text-xs text-[#f1f3f5]"
          style={{
            left: Math.min(window.innerWidth - 235, trackMenu.x),
            top: Math.min(window.innerHeight - 230, trackMenu.y),
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => {
              closeGapAt(trackMenu.track.id, trackMenu.time);
              setTrackMenu(null);
            }}
            className="w-full px-3 py-1.5 text-left hover:bg-[#2563eb] hover:text-white cursor-pointer"
          >
            {language === 'tr' ? 'Boşluğu Kapat (Close Gap)' : 'Ripple Delete Gap'}
          </button>
          <button
            onClick={() => {
              setPlayhead(trackMenu.time);
              setTrackMenu(null);
            }}
            className="w-full px-3 py-1.5 text-left hover:bg-[#2563eb] hover:text-white cursor-pointer"
          >
            {language === 'tr' ? 'İmleci Buraya Taşı' : 'Move Playhead Here'}
          </button>
          {copiedClip && (
            <button
              onClick={() => {
                setPlayhead(trackMenu.time);
                pasteClipAtPlayhead();
                setTrackMenu(null);
              }}
              className="w-full px-3 py-1.5 text-left hover:bg-[#2563eb] hover:text-white flex justify-between cursor-pointer"
            >
              <span>{language === 'tr' ? 'Klibi Yapıştır' : 'Paste Clip'}</span>
              <span className="text-[#9197a3] font-mono">Ctrl+V</span>
            </button>
          )}
          <div className="my-1 border-t border-[#2e323d]" />
          <button
            onClick={() => {
              addTrack('video');
              setTrackMenu(null);
            }}
            className="w-full px-3 py-1.5 text-left hover:bg-[#2563eb] hover:text-white cursor-pointer"
          >
            {language === 'tr' ? 'Yeni Video Kanalı Ekle' : 'Add Video Track'}
          </button>
          <button
            onClick={() => {
              addTrack('audio');
              setTrackMenu(null);
            }}
            className="w-full px-3 py-1.5 text-left hover:bg-[#2563eb] hover:text-white cursor-pointer"
          >
            {language === 'tr' ? 'Yeni Ses Kanalı Ekle' : 'Add Audio Track'}
          </button>
          <div className="my-1 border-t border-[#2e323d]" />
          <button
            onClick={() => {
              toggleTrackFlag(trackMenu.track.id, 'locked');
              setTrackMenu(null);
            }}
            className="w-full px-3 py-1.5 text-left hover:bg-[#2563eb] hover:text-white cursor-pointer"
          >
            {trackMenu.track.locked
              ? language === 'tr' ? 'Kanal Kilidini Aç' : 'Unlock Track'
              : language === 'tr' ? 'Kanalı Kilitle' : 'Lock Track'}
          </button>
        </div>
      )}
    </section>
  );
};
