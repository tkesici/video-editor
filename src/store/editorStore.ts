import { create } from 'zustand';
import {
  ClipEffects,
  ClipTransform,
  Language,
  MediaAsset,
  ProjectSettings,
  SavedProject,
  SystemCapabilities,
  TextStyle,
  TimelineClip,
  ToolMode,
  Track,
  TrackType,
} from '../shared/types';
import { DEFAULT_EFFECTS, DEFAULT_TRANSFORM, TextPreset } from '../shared/presets';
import type { ProxyUpdatePayload } from '../../electron/preload';

export type LeftTab = 'media' | 'effects' | 'transitions' | 'text' | 'audio';

interface HistorySnapshot {
  project: ProjectSettings;
  tracks: Track[];
  clips: TimelineClip[];
}

interface ToastState {
  id: number;
  text: string;
  type: 'info' | 'success' | 'error';
}

const createDefaultTracks = (): Track[] => [
  { id: 'track-v2', name: 'V2 (Kaplama / Metin)', type: 'video', muted: false, solo: false, locked: false, visible: true, height: 60 },
  { id: 'track-v1', name: 'V1 (Ana Video)', type: 'video', muted: false, solo: false, locked: false, visible: true, height: 68 },
  { id: 'track-a1', name: 'A1 (Ana Ses)', type: 'audio', muted: false, solo: false, locked: false, visible: true, height: 54 },
  { id: 'track-a2', name: 'A2 (Müzik / Efekt)', type: 'audio', muted: false, solo: false, locked: false, visible: true, height: 54 },
];

const createDefaultProject = (): ProjectSettings => ({
  name: 'Yeni Video Projesi',
  width: 1920,
  height: 1080,
  fps: 30,
  backgroundColor: '#000000',
  inPoint: null,
  outPoint: null,
});

function cloneSnapshot(s: HistorySnapshot): HistorySnapshot {
  return JSON.parse(JSON.stringify(s));
}

function uid(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

function isCompatibleTrack(clipKind: TimelineClip['kind'], trackType: TrackType): boolean {
  if (clipKind === 'audio') return trackType === 'audio';
  return trackType === 'video';
}

export interface EditorState {
  language: Language;
  project: ProjectSettings;
  projectFilePath: string | null;
  capabilities: SystemCapabilities | null;
  assets: MediaAsset[];
  tracks: Track[];
  clips: TimelineClip[];
  selectedClipId: string | null;
  selectedAssetId: string | null;
  playhead: number;
  isPlaying: boolean;
  playbackRate: number;
  masterVolume: number;
  masterMuted: boolean;
  toolMode: ToolMode;
  snapEnabled: boolean;
  rippleEnabled: boolean;
  pixelsPerSecond: number;
  leftTab: LeftTab;
  exportModalOpen: boolean;
  shortcutsModalOpen: boolean;
  copiedEffects: ClipEffects | null;
  copiedClip: TimelineClip | null;
  fitTimelineTick: number;
  past: HistorySnapshot[];
  future: HistorySnapshot[];
  toast: ToastState | null;

  setLanguage: (lang: Language) => void;
  setCapabilities: (cap: SystemCapabilities) => void;
  setLeftTab: (tab: LeftTab) => void;
  setToolMode: (mode: ToolMode) => void;
  setPlayhead: (t: number) => void;
  setIsPlaying: (playing: boolean) => void;
  setPlaybackRate: (rate: number) => void;
  setMasterVolume: (vol: number) => void;
  setMasterMuted: (muted: boolean) => void;
  toggleSnap: () => void;
  toggleRipple: () => void;
  setPixelsPerSecond: (pps: number) => void;
  setExportModalOpen: (open: boolean) => void;
  setShortcutsModalOpen: (open: boolean) => void;
  showToast: (text: string, type?: 'info' | 'success' | 'error') => void;
  selectClip: (clipId: string | null) => void;
  selectAsset: (assetId: string | null) => void;

  pushHistory: () => void;
  undo: () => void;
  redo: () => void;

  updateProject: (patch: Partial<ProjectSettings>, record?: boolean) => void;
  setProjectFilePath: (p: string | null) => void;

  addAssets: (newAssets: MediaAsset[]) => void;
  updateAssetProxy: (payload: ProxyUpdatePayload) => void;
  removeAsset: (assetId: string) => void;

  addTrack: (type: TrackType) => void;
  removeTrack: (trackId: string) => void;
  toggleTrackFlag: (trackId: string, flag: 'muted' | 'solo' | 'locked' | 'visible') => void;
  renameTrack: (trackId: string, name: string) => void;

  addClipFromAsset: (asset: MediaAsset, targetTrackId?: string, startTime?: number) => void;
  addTextClip: (preset: TextPreset, targetTrackId?: string, startTime?: number) => void;
  updateClip: (clipId: string, patch: Partial<TimelineClip>, record?: boolean) => void;
  updateClipEffects: (clipId: string, patch: Partial<ClipEffects>, record?: boolean) => void;
  updateClipTransform: (clipId: string, patch: Partial<ClipTransform>, record?: boolean) => void;
  updateClipTextStyle: (clipId: string, patch: Partial<TextStyle>, record?: boolean) => void;
  moveClip: (clipId: string, targetTrackId: string, newStartTime: number, record?: boolean) => void;
  trimClipStart: (clipId: string, newStartTime: number, record?: boolean) => void;
  trimClipEnd: (clipId: string, newEndTime: number, record?: boolean) => void;
  splitClipAtTime: (clipId: string, splitTime: number) => void;
  splitAtPlayhead: () => void;
  trimStartToPlayhead: () => void;
  trimEndToPlayhead: () => void;
  deleteClip: (clipId: string, ripple?: boolean) => void;
  duplicateClip: (clipId: string) => void;
  detachAudio: (clipId: string) => void;
  copyClipEffects: (clipId: string) => void;
  pasteClipEffects: (clipId: string) => void;
  copySelectedClip: () => void;
  pasteClipAtPlayhead: () => void;
  stepToEditPoint: (dir: -1 | 1) => void;
  closeGapAt: (trackId: string, timeSec: number) => void;
  triggerFitTimeline: () => void;

  newProject: () => void;
  loadSavedProject: (saved: SavedProject, filePath: string) => void;
  getTimelineDuration: () => number;
}

export const useEditorStore = create<EditorState>((set, get) => ({
  language: 'tr',
  project: createDefaultProject(),
  projectFilePath: null,
  capabilities: null,
  assets: [],
  tracks: createDefaultTracks(),
  clips: [],
  selectedClipId: null,
  selectedAssetId: null,
  playhead: 0,
  isPlaying: false,
  playbackRate: 1,
  masterVolume: 1,
  masterMuted: false,
  toolMode: 'select',
  snapEnabled: true,
  rippleEnabled: false,
  pixelsPerSecond: 42,
  leftTab: 'media',
  exportModalOpen: false,
  shortcutsModalOpen: false,
  copiedEffects: null,
  copiedClip: null,
  fitTimelineTick: 0,
  past: [],
  future: [],
  toast: null,

  setLanguage: (language) => set({ language }),
  setCapabilities: (capabilities) => set({ capabilities }),
  setLeftTab: (leftTab) => set({ leftTab }),
  setToolMode: (toolMode) => set({ toolMode }),
  setPlayhead: (t) => set({ playhead: Math.max(0, t) }),
  setIsPlaying: (isPlaying) => set({ isPlaying }),
  setPlaybackRate: (playbackRate) => set({ playbackRate }),
  setMasterVolume: (masterVolume) => set({ masterVolume: Math.max(0, Math.min(1, masterVolume)) }),
  setMasterMuted: (masterMuted) => set({ masterMuted }),
  toggleSnap: () => set((s) => ({ snapEnabled: !s.snapEnabled })),
  toggleRipple: () => set((s) => ({ rippleEnabled: !s.rippleEnabled })),
  setPixelsPerSecond: (pps) => set({ pixelsPerSecond: Math.max(6, Math.min(260, pps)) }),
  setExportModalOpen: (exportModalOpen) => set({ exportModalOpen, isPlaying: false }),
  setShortcutsModalOpen: (shortcutsModalOpen) => set({ shortcutsModalOpen }),
  showToast: (text, type = 'info') => {
    const id = Date.now();
    set({ toast: { id, text, type } });
    setTimeout(() => {
      if (get().toast?.id === id) set({ toast: null });
    }, 3800);
  },
  selectClip: (selectedClipId) => set({ selectedClipId }),
  selectAsset: (selectedAssetId) => set({ selectedAssetId }),

  pushHistory: () => {
    const { project, tracks, clips, past } = get();
    const snap = cloneSnapshot({ project, tracks, clips });
    set({ past: [...past.slice(-49), snap], future: [] });
  },

  undo: () => {
    const { past, future, project, tracks, clips } = get();
    if (past.length === 0) return;
    const prev = past[past.length - 1];
    const current = cloneSnapshot({ project, tracks, clips });
    set({
      project: prev.project,
      tracks: prev.tracks,
      clips: prev.clips,
      past: past.slice(0, -1),
      future: [current, ...future.slice(0, 49)],
      selectedClipId: null,
    });
  },

  redo: () => {
    const { past, future, project, tracks, clips } = get();
    if (future.length === 0) return;
    const next = future[0];
    const current = cloneSnapshot({ project, tracks, clips });
    set({
      project: next.project,
      tracks: next.tracks,
      clips: next.clips,
      past: [...past, current],
      future: future.slice(1),
      selectedClipId: null,
    });
  },

  updateProject: (patch, record = true) => {
    if (record) get().pushHistory();
    set((s) => ({ project: { ...s.project, ...patch } }));
  },

  setProjectFilePath: (projectFilePath) => set({ projectFilePath }),

  addAssets: (newAssets) => {
    set((s) => {
      const existingIds = new Set(s.assets.map((a) => a.id));
      const merged = [...s.assets];
      for (const a of newAssets) {
        if (!existingIds.has(a.id)) merged.push(a);
      }
      return { assets: merged };
    });
  },

  updateAssetProxy: (payload) => {
    set((s) => ({
      assets: s.assets.map((a) =>
        a.id === payload.assetId
          ? {
              ...a,
              proxyStatus: payload.proxyStatus,
              proxyProgress: payload.proxyProgress,
              proxyPath: payload.proxyPath ?? a.proxyPath,
              proxyUrl: payload.proxyUrl ?? a.proxyUrl,
            }
          : a
      ),
    }));
  },

  removeAsset: (assetId) => {
    get().pushHistory();
    set((s) => ({
      assets: s.assets.filter((a) => a.id !== assetId),
      clips: s.clips.filter((c) => c.assetId !== assetId),
      selectedAssetId: s.selectedAssetId === assetId ? null : s.selectedAssetId,
    }));
  },

  addTrack: (type) => {
    get().pushHistory();
    set((s) => {
      const count = s.tracks.filter((t) => t.type === type).length + 1;
      const newTrack: Track = {
        id: uid('track'),
        name: type === 'video' ? `V${count}` : `A${count}`,
        type,
        muted: false,
        solo: false,
        locked: false,
        visible: true,
        height: type === 'video' ? 60 : 54,
      };
      if (type === 'video') {
        // Insert new video track at the top of video stack
        return { tracks: [newTrack, ...s.tracks] };
      }
      return { tracks: [...s.tracks, newTrack] };
    });
  },

  removeTrack: (trackId) => {
    const { tracks } = get();
    const track = tracks.find((t) => t.id === trackId);
    if (!track) return;
    if (tracks.filter((t) => t.type === track.type).length <= 1) return;
    get().pushHistory();
    set((s) => ({
      tracks: s.tracks.filter((t) => t.id !== trackId),
      clips: s.clips.filter((c) => c.trackId !== trackId),
    }));
  },

  toggleTrackFlag: (trackId, flag) => {
    set((s) => ({
      tracks: s.tracks.map((t) => (t.id === trackId ? { ...t, [flag]: !t[flag] } : t)),
    }));
  },

  renameTrack: (trackId, name) => {
    set((s) => ({
      tracks: s.tracks.map((t) => (t.id === trackId ? { ...t, name } : t)),
    }));
  },

  addClipFromAsset: (asset, targetTrackId, startTime) => {
    const { tracks, clips } = get();
    const desiredType: TrackType = asset.type === 'audio' ? 'audio' : 'video';
    let track = targetTrackId
      ? tracks.find((t) => t.id === targetTrackId && t.type === desiredType && !t.locked)
      : undefined;

    if (!track) {
      const candidates = tracks.filter((t) => t.type === desiredType && !t.locked);
      if (candidates.length === 0) return;
      // Prefer bottom video track (V1) for main videos, top track (V2) for images
      track =
        desiredType === 'video'
          ? asset.type === 'image'
            ? candidates[0]
            : candidates[candidates.length - 1]
          : candidates[0];
    }

    const trackEnd = clips
      .filter((c) => c.trackId === track!.id)
      .reduce((m, c) => Math.max(m, c.startTime + c.duration), 0);

    const pos = typeof startTime === 'number' ? Math.max(0, startTime) : trackEnd;
    const duration = asset.type === 'image' ? 5 : Math.max(0.2, asset.duration);

    get().pushHistory();
    const newClip: TimelineClip = {
      id: uid('clip'),
      trackId: track.id,
      kind: asset.type,
      assetId: asset.id,
      name: asset.name,
      startTime: pos,
      duration,
      sourceIn: 0,
      sourceOut: duration,
      maxSourceDuration: asset.type === 'image' ? 3600 : asset.duration,
      speed: 1,
      reverse: false,
      volume: 1,
      muted: false,
      audioFadeIn: 0,
      audioFadeOut: 0,
      audioPan: 0,
      transitionIn: 'none',
      transitionInDuration: 0.5,
      transitionOut: 'none',
      transitionOutDuration: 0.5,
      effects: { ...DEFAULT_EFFECTS },
      transform: { ...DEFAULT_TRANSFORM },
    };

    set((s) => ({
      clips: [...s.clips, newClip],
      selectedClipId: newClip.id,
    }));
  },

  addTextClip: (preset, targetTrackId, startTime) => {
    const { tracks, playhead } = get();
    let track = targetTrackId
      ? tracks.find((t) => t.id === targetTrackId && t.type === 'video' && !t.locked)
      : tracks.find((t) => t.type === 'video' && !t.locked);
    if (!track) return;

    get().pushHistory();
    const newClip: TimelineClip = {
      id: uid('text'),
      trackId: track.id,
      kind: 'text',
      name: preset.nameTr,
      startTime: typeof startTime === 'number' ? Math.max(0, startTime) : playhead,
      duration: preset.defaultDuration,
      sourceIn: 0,
      sourceOut: preset.defaultDuration,
      maxSourceDuration: 3600,
      speed: 1,
      reverse: false,
      volume: 1,
      muted: true,
      audioFadeIn: 0,
      audioFadeOut: 0,
      audioPan: 0,
      transitionIn: 'fade',
      transitionInDuration: 0.35,
      transitionOut: 'fade',
      transitionOutDuration: 0.35,
      effects: { ...DEFAULT_EFFECTS },
      transform: { ...DEFAULT_TRANSFORM, y: preset.defaultY },
      textStyle: { ...preset.style },
    };

    set((s) => ({
      clips: [...s.clips, newClip],
      selectedClipId: newClip.id,
    }));
  },

  updateClip: (clipId, patch, record = true) => {
    if (record) get().pushHistory();
    set((s) => ({
      clips: s.clips.map((c) => {
        if (c.id !== clipId) return c;
        const updated = { ...c, ...patch };
        // Keep duration synced when speed changes
        if (typeof patch.speed === 'number' && patch.speed !== c.speed && c.kind !== 'image' && c.kind !== 'text') {
          const srcSpan = Math.max(0.1, updated.sourceOut - updated.sourceIn);
          updated.duration = Math.max(0.1, srcSpan / Math.max(0.25, patch.speed));
        }
        return updated;
      }),
    }));
  },

  updateClipEffects: (clipId, patch, record = true) => {
    if (record) get().pushHistory();
    set((s) => ({
      clips: s.clips.map((c) =>
        c.id === clipId ? { ...c, effects: { ...c.effects, ...patch } } : c
      ),
    }));
  },

  updateClipTransform: (clipId, patch, record = true) => {
    if (record) get().pushHistory();
    set((s) => ({
      clips: s.clips.map((c) =>
        c.id === clipId ? { ...c, transform: { ...c.transform, ...patch } } : c
      ),
    }));
  },

  updateClipTextStyle: (clipId, patch, record = true) => {
    if (record) get().pushHistory();
    set((s) => ({
      clips: s.clips.map((c) =>
        c.id === clipId && c.textStyle
          ? {
              ...c,
              textStyle: { ...c.textStyle, ...patch },
              name: typeof patch.text === 'string' && patch.text.trim() ? patch.text.slice(0, 28) : c.name,
            }
          : c
      ),
    }));
  },

  moveClip: (clipId, targetTrackId, newStartTime, record = false) => {
    const { tracks, clips } = get();
    const clip = clips.find((c) => c.id === clipId);
    const targetTrack = tracks.find((t) => t.id === targetTrackId);
    if (!clip || !targetTrack || targetTrack.locked) return;
    if (!isCompatibleTrack(clip.kind, targetTrack.type)) return;
    if (record) get().pushHistory();
    set((s) => ({
      clips: s.clips.map((c) =>
        c.id === clipId ? { ...c, trackId: targetTrackId, startTime: Math.max(0, newStartTime) } : c
      ),
    }));
  },

  trimClipStart: (clipId, newStartTime, record = false) => {
    const clip = get().clips.find((c) => c.id === clipId);
    if (!clip) return;
    const track = get().tracks.find((t) => t.id === clip.trackId);
    if (track?.locked) return;

    const oldEnd = clip.startTime + clip.duration;
    const minStart =
      clip.kind === 'image' || clip.kind === 'text'
        ? 0
        : Math.max(0, clip.startTime - clip.sourceIn / clip.speed);
    const maxStart = oldEnd - 0.1;
    const clampedStart = Math.max(minStart, Math.min(maxStart, newStartTime));
    const deltaTimeline = clampedStart - clip.startTime;

    if (record) get().pushHistory();
    set((s) => ({
      clips: s.clips.map((c) => {
        if (c.id !== clipId) return c;
        const newDuration = oldEnd - clampedStart;
        const newSourceIn =
          c.kind === 'image' || c.kind === 'text'
            ? 0
            : Math.max(0, c.sourceIn + deltaTimeline * c.speed);
        return {
          ...c,
          startTime: clampedStart,
          duration: newDuration,
          sourceIn: newSourceIn,
          sourceOut:
            c.kind === 'image' || c.kind === 'text'
              ? newDuration
              : newSourceIn + newDuration * c.speed,
        };
      }),
    }));
  },

  trimClipEnd: (clipId, newEndTime, record = false) => {
    const clip = get().clips.find((c) => c.id === clipId);
    if (!clip) return;
    const track = get().tracks.find((t) => t.id === clip.trackId);
    if (track?.locked) return;

    const maxDuration =
      clip.kind === 'image' || clip.kind === 'text'
        ? 3600
        : (clip.maxSourceDuration - clip.sourceIn) / clip.speed;
    const clampedEnd = Math.max(
      clip.startTime + 0.1,
      Math.min(clip.startTime + maxDuration, newEndTime)
    );
    const newDuration = clampedEnd - clip.startTime;

    if (record) get().pushHistory();
    set((s) => ({
      clips: s.clips.map((c) =>
        c.id === clipId
          ? {
              ...c,
              duration: newDuration,
              sourceOut:
                c.kind === 'image' || c.kind === 'text'
                  ? newDuration
                  : c.sourceIn + newDuration * c.speed,
            }
          : c
      ),
    }));
  },

  splitClipAtTime: (clipId, splitTime) => {
    const { clips, tracks } = get();
    const clip = clips.find((c) => c.id === clipId);
    if (!clip) return;
    const track = tracks.find((t) => t.id === clip.trackId);
    if (track?.locked) return;

    const offset = splitTime - clip.startTime;
    if (offset <= 0.08 || offset >= clip.duration - 0.08) return;

    get().pushHistory();
    const leftDur = offset;
    const rightDur = clip.duration - offset;
    const midSource =
      clip.kind === 'image' || clip.kind === 'text'
        ? 0
        : clip.sourceIn + offset * clip.speed;

    const leftClip: TimelineClip = {
      ...clip,
      duration: leftDur,
      sourceOut: clip.kind === 'image' || clip.kind === 'text' ? leftDur : midSource,
      transitionOut: 'none',
      effects: { ...clip.effects },
      transform: { ...clip.transform },
      textStyle: clip.textStyle ? { ...clip.textStyle } : undefined,
    };

    const rightClip: TimelineClip = {
      ...clip,
      id: uid('clip'),
      startTime: splitTime,
      duration: rightDur,
      sourceIn: midSource,
      sourceOut: clip.kind === 'image' || clip.kind === 'text' ? rightDur : clip.sourceOut,
      transitionIn: 'none',
      effects: { ...clip.effects },
      transform: { ...clip.transform },
      textStyle: clip.textStyle ? { ...clip.textStyle } : undefined,
    };

    set((s) => ({
      clips: s.clips.flatMap((c) => (c.id === clipId ? [leftClip, rightClip] : [c])),
      selectedClipId: rightClip.id,
    }));
  },

  splitAtPlayhead: () => {
    const { playhead, selectedClipId, clips, tracks } = get();
    const lockedIds = new Set(tracks.filter((t) => t.locked).map((t) => t.id));
    const selected = clips.find(
      (c) =>
        c.id === selectedClipId &&
        !lockedIds.has(c.trackId) &&
        playhead > c.startTime + 0.08 &&
        playhead < c.startTime + c.duration - 0.08
    );

    if (selected) {
      get().splitClipAtTime(selected.id, playhead);
      return;
    }

    const targets = clips.filter(
      (c) =>
        !lockedIds.has(c.trackId) &&
        playhead > c.startTime + 0.08 &&
        playhead < c.startTime + c.duration - 0.08
    );
    if (targets.length === 0) return;

    // Split all unlocked clips under playhead as a single undo step
    get().pushHistory();
    const nextClips: TimelineClip[] = [];
    let lastRightId: string | null = null;
    for (const clip of clips) {
      if (
        !lockedIds.has(clip.trackId) &&
        playhead > clip.startTime + 0.08 &&
        playhead < clip.startTime + clip.duration - 0.08
      ) {
        const offset = playhead - clip.startTime;
        const leftDur = offset;
        const rightDur = clip.duration - offset;
        const midSource =
          clip.kind === 'image' || clip.kind === 'text'
            ? 0
            : clip.sourceIn + offset * clip.speed;
        const left: TimelineClip = {
          ...clip,
          duration: leftDur,
          sourceOut: clip.kind === 'image' || clip.kind === 'text' ? leftDur : midSource,
          transitionOut: 'none',
          effects: { ...clip.effects },
          transform: { ...clip.transform },
          textStyle: clip.textStyle ? { ...clip.textStyle } : undefined,
        };
        const right: TimelineClip = {
          ...clip,
          id: uid('clip'),
          startTime: playhead,
          duration: rightDur,
          sourceIn: midSource,
          sourceOut: clip.kind === 'image' || clip.kind === 'text' ? rightDur : clip.sourceOut,
          transitionIn: 'none',
          effects: { ...clip.effects },
          transform: { ...clip.transform },
          textStyle: clip.textStyle ? { ...clip.textStyle } : undefined,
        };
        lastRightId = right.id;
        nextClips.push(left, right);
      } else {
        nextClips.push(clip);
      }
    }
    set({ clips: nextClips, selectedClipId: lastRightId });
  },

  trimStartToPlayhead: () => {
    const { playhead, selectedClipId, clips, tracks } = get();
    const lockedIds = new Set(tracks.filter((t) => t.locked).map((t) => t.id));
    const target =
      clips.find((c) => c.id === selectedClipId && !lockedIds.has(c.trackId)) ||
      clips.find(
        (c) =>
          !lockedIds.has(c.trackId) &&
          playhead > c.startTime + 0.05 &&
          playhead < c.startTime + c.duration - 0.1
      );
    if (!target) return;
    if (playhead <= target.startTime || playhead >= target.startTime + target.duration - 0.1) return;
    get().trimClipStart(target.id, playhead, true);
  },

  trimEndToPlayhead: () => {
    const { playhead, selectedClipId, clips, tracks } = get();
    const lockedIds = new Set(tracks.filter((t) => t.locked).map((t) => t.id));
    const target =
      clips.find((c) => c.id === selectedClipId && !lockedIds.has(c.trackId)) ||
      clips.find(
        (c) =>
          !lockedIds.has(c.trackId) &&
          playhead > c.startTime + 0.1 &&
          playhead < c.startTime + c.duration - 0.05
      );
    if (!target) return;
    if (playhead <= target.startTime + 0.1 || playhead >= target.startTime + target.duration) return;
    get().trimClipEnd(target.id, playhead, true);
  },

  deleteClip: (clipId, ripple) => {
    const { clips, tracks, rippleEnabled } = get();
    const clip = clips.find((c) => c.id === clipId);
    if (!clip) return;
    const track = tracks.find((t) => t.id === clip.trackId);
    if (track?.locked) return;

    const useRipple = typeof ripple === 'boolean' ? ripple : rippleEnabled;
    get().pushHistory();

    set((s) => {
      let remaining = s.clips.filter((c) => c.id !== clipId);
      if (useRipple) {
        const deletedEnd = clip.startTime + clip.duration;
        remaining = remaining.map((c) =>
          c.trackId === clip.trackId && c.startTime >= deletedEnd - 0.01
            ? { ...c, startTime: Math.max(0, c.startTime - clip.duration) }
            : c
        );
      }
      return {
        clips: remaining,
        selectedClipId: s.selectedClipId === clipId ? null : s.selectedClipId,
      };
    });
  },

  duplicateClip: (clipId) => {
    const clip = get().clips.find((c) => c.id === clipId);
    if (!clip) return;
    get().pushHistory();
    const clone: TimelineClip = {
      ...JSON.parse(JSON.stringify(clip)),
      id: uid('clip'),
      startTime: clip.startTime + clip.duration,
    };
    set((s) => ({
      clips: [...s.clips, clone],
      selectedClipId: clone.id,
    }));
  },

  detachAudio: (clipId) => {
    const { clips, assets, tracks, language } = get();
    const clip = clips.find((c) => c.id === clipId);
    if (!clip || clip.kind !== 'video') return;
    const asset = assets.find((a) => a.id === clip.assetId);
    if (!asset?.hasAudio) {
      get().showToast(
        language === 'tr' ? 'Bu videoda ses kanalı bulunmuyor.' : 'This video clip has no audio stream.',
        'error'
      );
      return;
    }

    const audioTracks = tracks.filter((t) => t.type === 'audio' && !t.locked);
    if (audioTracks.length === 0) return;

    // Pick an audio track with no overlapping clip in [start, end]
    let targetTrack = audioTracks.find((t) => {
      const overlap = clips.some(
        (c) =>
          c.trackId === t.id &&
          c.startTime < clip.startTime + clip.duration - 0.05 &&
          c.startTime + c.duration > clip.startTime + 0.05
      );
      return !overlap;
    });
    if (!targetTrack) targetTrack = audioTracks[0];

    get().pushHistory();
    const audioClip: TimelineClip = {
      id: uid('aud'),
      trackId: targetTrack.id,
      kind: 'audio',
      assetId: clip.assetId,
      name: `${clip.name} (Ses)`,
      startTime: clip.startTime,
      duration: clip.duration,
      sourceIn: clip.sourceIn,
      sourceOut: clip.sourceOut,
      maxSourceDuration: clip.maxSourceDuration,
      speed: clip.speed,
      reverse: clip.reverse,
      volume: clip.volume,
      muted: false,
      audioFadeIn: clip.audioFadeIn,
      audioFadeOut: clip.audioFadeOut,
      audioPan: clip.audioPan,
      transitionIn: 'none',
      transitionInDuration: 0.3,
      transitionOut: 'none',
      transitionOutDuration: 0.3,
      effects: { ...DEFAULT_EFFECTS },
      transform: { ...DEFAULT_TRANSFORM },
    };

    set((s) => ({
      clips: [
        ...s.clips.map((c) => (c.id === clip.id ? { ...c, muted: true } : c)),
        audioClip,
      ],
      selectedClipId: audioClip.id,
    }));
  },

  copyClipEffects: (clipId) => {
    const clip = get().clips.find((c) => c.id === clipId);
    if (!clip) return;
    set({ copiedEffects: { ...clip.effects } });
  },

  pasteClipEffects: (clipId) => {
    const { copiedEffects } = get();
    if (!copiedEffects) return;
    get().updateClipEffects(clipId, copiedEffects, true);
  },

  copySelectedClip: () => {
    const { clips, selectedClipId } = get();
    const src = clips.find((c) => c.id === selectedClipId);
    if (!src) return;
    set({ copiedClip: JSON.parse(JSON.stringify(src)) });
  },

  pasteClipAtPlayhead: () => {
    const { copiedClip, tracks, playhead } = get();
    if (!copiedClip) return;
    const track = tracks.find((t) => t.id === copiedClip.trackId && !t.locked) ||
      tracks.find((t) => isCompatibleTrack(copiedClip.kind, t.type) && !t.locked);
    if (!track) return;
    get().pushHistory();
    const clone: TimelineClip = {
      ...JSON.parse(JSON.stringify(copiedClip)),
      id: uid('clip'),
      trackId: track.id,
      startTime: Math.max(0, playhead),
    };
    set((s) => ({
      clips: [...s.clips, clone],
      selectedClipId: clone.id,
    }));
  },

  stepToEditPoint: (dir) => {
    const { clips, playhead } = get();
    const pts = new Set<number>([0]);
    for (const c of clips) {
      pts.add(Number(c.startTime.toFixed(4)));
      pts.add(Number((c.startTime + c.duration).toFixed(4)));
    }
    const sorted = Array.from(pts).sort((a, b) => a - b);
    const eps = 0.015;
    if (dir < 0) {
      for (let i = sorted.length - 1; i >= 0; i--) {
        if (sorted[i] < playhead - eps) {
          set({ playhead: sorted[i], isPlaying: false });
          return;
        }
      }
      set({ playhead: 0, isPlaying: false });
    } else {
      for (let i = 0; i < sorted.length; i++) {
        if (sorted[i] > playhead + eps) {
          set({ playhead: sorted[i], isPlaying: false });
          return;
        }
      }
    }
  },

  closeGapAt: (trackId, timeSec) => {
    const { clips, tracks } = get();
    const tr = tracks.find((t) => t.id === trackId);
    if (!tr || tr.locked) return;
    const onTrack = clips
      .filter((c) => c.trackId === trackId)
      .sort((a, b) => a.startTime - b.startTime);
    const prev = [...onTrack].reverse().find((c) => c.startTime + c.duration <= timeSec + 0.02);
    const next = onTrack.find((c) => c.startTime > timeSec - 0.02);
    if (!next) return;
    const gapStart = prev ? prev.startTime + prev.duration : 0;
    const gapSize = next.startTime - gapStart;
    if (gapSize <= 0.01) return;
    get().pushHistory();
    set((s) => ({
      clips: s.clips.map((c) =>
        c.trackId === trackId && c.startTime >= next.startTime - 0.001
          ? { ...c, startTime: Math.max(0, c.startTime - gapSize) }
          : c
      ),
    }));
  },

  triggerFitTimeline: () => set((s) => ({ fitTimelineTick: s.fitTimelineTick + 1 })),

  newProject: () => {
    set({
      project: createDefaultProject(),
      projectFilePath: null,
      assets: [],
      tracks: createDefaultTracks(),
      clips: [],
      selectedClipId: null,
      selectedAssetId: null,
      playhead: 0,
      isPlaying: false,
      past: [],
      future: [],
    });
  },

  loadSavedProject: (saved, filePath) => {
    set({
      project: saved.settings,
      tracks: saved.tracks,
      clips: saved.clips,
      assets: saved.assets,
      projectFilePath: filePath,
      selectedClipId: null,
      selectedAssetId: null,
      playhead: 0,
      isPlaying: false,
      past: [],
      future: [],
    });
  },

  getTimelineDuration: () => {
    const { clips } = get();
    return clips.reduce((m, c) => Math.max(m, c.startTime + c.duration), 0);
  },
}));
