export type MediaType = 'video' | 'audio' | 'image';
export type ProxyStatus = 'native' | 'pending' | 'generating' | 'ready' | 'failed';
export type TrackType = 'video' | 'audio';
export type ClipKind = 'video' | 'image' | 'audio' | 'text';
export type ToolMode = 'select' | 'razor' | 'hand';
export type Language = 'tr' | 'en';

export type TransitionType =
  | 'none'
  | 'fade'
  | 'dipBlack'
  | 'dipWhite'
  | 'wipeLeft'
  | 'wipeRight'
  | 'slideLeft'
  | 'zoomIn';

export interface MediaAsset {
  id: string;
  name: string;
  path: string;
  mediaUrl: string;
  proxyPath?: string;
  proxyUrl?: string;
  proxyStatus: ProxyStatus;
  proxyProgress?: number;
  type: MediaType;
  extension: string;
  fileSize: number;
  duration: number;
  width: number;
  height: number;
  fps: number;
  hasVideo: boolean;
  hasAudio: boolean;
  videoCodec?: string;
  audioCodec?: string;
  sampleRate?: number;
  channels?: number;
  bitrate?: number;
  thumbnailUrl?: string;
  filmstripUrls?: string[];
  waveformPeaks?: number[];
  addedAt: number;
}

export interface Track {
  id: string;
  name: string;
  type: TrackType;
  muted: boolean;
  solo: boolean;
  locked: boolean;
  visible: boolean;
  height: number;
}

export interface ClipEffects {
  brightness: number; // -0.6 .. 0.6 (0 default)
  contrast: number;   // 0.2 .. 2.5 (1 default)
  saturation: number; // 0 .. 3.0 (1 default)
  hue: number;        // -180 .. 180 (0 default)
  gamma: number;      // 0.3 .. 2.5 (1 default)
  blur: number;       // 0 .. 25 (0 default)
  sharpen: number;    // 0 .. 3 (0 default)
  vignette: number;   // 0 .. 1 (0 default)
  sepia: number;      // 0 .. 1 (0 default)
  grayscale: boolean;
  invert: boolean;
  presetId?: string;
}

export interface ClipTransform {
  scale: number;      // 0.1 .. 5 (1 default)
  x: number;          // px offset from canvas center
  y: number;          // px offset from canvas center
  rotation: number;   // degrees -360 .. 360
  opacity: number;    // 0 .. 1
  flipH: boolean;
  flipV: boolean;
  cropTop: number;    // 0 .. 0.45
  cropBottom: number; // 0 .. 0.45
  cropLeft: number;   // 0 .. 0.45
  cropRight: number;  // 0 .. 0.45
  fitMode: 'contain' | 'cover' | 'stretch';
}

export interface TextStyle {
  text: string;
  fontFamily: string;
  fontSize: number;
  color: string;
  backgroundColor: string;
  backgroundOpacity: number;
  strokeColor: string;
  strokeWidth: number;
  shadow: boolean;
  bold: boolean;
  italic: boolean;
  align: 'left' | 'center' | 'right';
  boxPadding: number;
  borderRadius: number;
}

export interface TimelineClip {
  id: string;
  trackId: string;
  kind: ClipKind;
  assetId?: string;
  name: string;
  startTime: number;
  duration: number;
  sourceIn: number;
  sourceOut: number;
  maxSourceDuration: number;
  speed: number;
  reverse: boolean;
  volume: number;
  muted: boolean;
  audioFadeIn: number;
  audioFadeOut: number;
  audioPan: number;
  transitionIn: TransitionType;
  transitionInDuration: number;
  transitionOut: TransitionType;
  transitionOutDuration: number;
  effects: ClipEffects;
  transform: ClipTransform;
  textStyle?: TextStyle;
  colorTag?: string;
}

export interface ProjectSettings {
  name: string;
  width: number;
  height: number;
  fps: number;
  backgroundColor: string;
  inPoint: number | null;
  outPoint: number | null;
}

export interface SavedProject {
  version: number;
  settings: ProjectSettings;
  tracks: Track[];
  clips: TimelineClip[];
  assets: MediaAsset[];
}

export type ExportContainer =
  | 'mp4'
  | 'mkv'
  | 'mov'
  | 'webm'
  | 'avi'
  | 'ts'
  | 'gif'
  | 'mp3'
  | 'wav'
  | 'flac'
  | 'aac'
  | 'ogg';

export interface ExportConfig {
  outputPath: string;
  container: ExportContainer;
  videoCodec: string;
  audioCodec: string;
  width: number;
  height: number;
  fps: number;
  qualityMode: 'crf' | 'bitrate';
  crf: number;
  videoBitrateKbps: number;
  preset: string;
  audioBitrateKbps: number;
  sampleRate: number;
  rangeMode: 'all' | 'inout';
  inTime?: number;
  outTime?: number;
  gifFps?: number;
  textOverlays?: Record<string, string>; // clipId -> transparent PNG dataUrl
}

export interface ExportProgress {
  jobId: string;
  percent: number;
  currentTime: number;
  totalDuration: number;
  fps: number;
  speed: string;
  etaSeconds: number;
  status: 'running' | 'completed' | 'error' | 'cancelled';
  outputPath?: string;
  error?: string;
}

export interface SystemCapabilities {
  ffmpegPath: string;
  ffprobePath: string;
  ffmpegVersion: string;
  hwEncoders: string[]; // e.g. ['h264_nvenc', 'h264_qsv', 'h264_amf', ...]
}
