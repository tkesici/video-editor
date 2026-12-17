import { ClipEffects, ClipTransform, ExportContainer, TextStyle, TransitionType } from './types';

export const DEFAULT_EFFECTS: ClipEffects = {
  brightness: 0,
  contrast: 1,
  saturation: 1,
  hue: 0,
  gamma: 1,
  blur: 0,
  sharpen: 0,
  vignette: 0,
  sepia: 0,
  grayscale: false,
  invert: false,
  presetId: 'none',
};

export const DEFAULT_TRANSFORM: ClipTransform = {
  scale: 1,
  x: 0,
  y: 0,
  rotation: 0,
  opacity: 1,
  flipH: false,
  flipV: false,
  cropTop: 0,
  cropBottom: 0,
  cropLeft: 0,
  cropRight: 0,
  fitMode: 'contain',
};

export interface EffectPreset {
  id: string;
  nameTr: string;
  nameEn: string;
  badgeColor: string;
  effects: Partial<ClipEffects>;
}

export const EFFECT_PRESETS: EffectPreset[] = [
  {
    id: 'none',
    nameTr: 'Orijinal (Doğal)',
    nameEn: 'Original (Natural)',
    badgeColor: '#64748b',
    effects: { ...DEFAULT_EFFECTS },
  },
  {
    id: 'cinematic',
    nameTr: 'Sinematik Kontrast',
    nameEn: 'Cinematic Punch',
    badgeColor: '#0ea5e9',
    effects: {
      contrast: 1.22,
      saturation: 0.92,
      gamma: 0.95,
      vignette: 0.45,
      sharpen: 0.4,
    },
  },
  {
    id: 'warm-golden',
    nameTr: 'Sıcak Gün Batımı',
    nameEn: 'Golden Hour',
    badgeColor: '#f59e0b',
    effects: {
      brightness: 0.04,
      contrast: 1.1,
      saturation: 1.28,
      hue: -12,
      sepia: 0.2,
      vignette: 0.25,
    },
  },
  {
    id: 'cool-teal',
    nameTr: 'Soğuk Gece / Teal',
    nameEn: 'Cool Midnight',
    badgeColor: '#06b6d4',
    effects: {
      brightness: -0.03,
      contrast: 1.18,
      saturation: 0.9,
      hue: 16,
      gamma: 0.92,
      vignette: 0.35,
    },
  },
  {
    id: 'vivid-pop',
    nameTr: 'Canlı Sosyal Medya',
    nameEn: 'Vivid Social Pop',
    badgeColor: '#ec4899',
    effects: {
      brightness: 0.05,
      contrast: 1.18,
      saturation: 1.45,
      sharpen: 0.6,
    },
  },
  {
    id: 'vintage-film',
    nameTr: 'Retro Film 1970',
    nameEn: 'Vintage Film',
    badgeColor: '#d97706',
    effects: {
      brightness: 0.03,
      contrast: 0.92,
      saturation: 0.78,
      sepia: 0.48,
      vignette: 0.5,
      gamma: 1.08,
    },
  },
  {
    id: 'noir-bw',
    nameTr: 'Siyah & Beyaz Noir',
    nameEn: 'Noir B&W',
    badgeColor: '#94a3b8',
    effects: {
      grayscale: true,
      contrast: 1.4,
      brightness: -0.02,
      vignette: 0.55,
      sharpen: 0.5,
    },
  },
  {
    id: 'cyber-neon',
    nameTr: 'Cyberpunk Neon',
    nameEn: 'Cyberpunk Neon',
    badgeColor: '#a855f7',
    effects: {
      contrast: 1.35,
      saturation: 1.75,
      hue: -28,
      gamma: 0.9,
      sharpen: 0.7,
    },
  },
  {
    id: 'dreamy-soft',
    nameTr: 'Rüya Gibi Yumuşak',
    nameEn: 'Dreamy Soft',
    badgeColor: '#f472b6',
    effects: {
      brightness: 0.08,
      contrast: 0.9,
      saturation: 1.1,
      blur: 2.2,
      vignette: 0.2,
    },
  },
  {
    id: 'crisp-hd',
    nameTr: 'Ultra Keskin HD',
    nameEn: 'Ultra Crisp HD',
    badgeColor: '#10b981',
    effects: {
      contrast: 1.14,
      saturation: 1.12,
      sharpen: 1.4,
    },
  },
  {
    id: 'negative',
    nameTr: 'Negatif / Ters Renk',
    nameEn: 'Negative Invert',
    badgeColor: '#ef4444',
    effects: {
      invert: true,
    },
  },
];

export interface TransitionMeta {
  id: TransitionType;
  nameTr: string;
  nameEn: string;
  descriptionTr: string;
  descriptionEn: string;
}

export const TRANSITION_OPTIONS: TransitionMeta[] = [
  { id: 'none', nameTr: 'Yok', nameEn: 'None', descriptionTr: 'Keskin geçiş', descriptionEn: 'Hard cut' },
  { id: 'fade', nameTr: 'Yumuşak Geçiş (Fade)', nameEn: 'Smooth Fade', descriptionTr: 'Saydamlaşarak açılma/kapanma', descriptionEn: 'Alpha opacity fade' },
  { id: 'dipBlack', nameTr: 'Siyahtan Geçiş', nameEn: 'Dip to Black', descriptionTr: 'Siyah üzerinden yumuşak geçiş', descriptionEn: 'Fade through black' },
  { id: 'dipWhite', nameTr: 'Beyazdan Geçiş', nameEn: 'Dip to White', descriptionTr: 'Beyaz flaş geçişi', descriptionEn: 'Fade through white' },
  { id: 'wipeLeft', nameTr: 'Sola Silme (Wipe)', nameEn: 'Wipe Left', descriptionTr: 'Soldan sağa silerek açılır', descriptionEn: 'Horizontal wipe reveal' },
  { id: 'wipeRight', nameTr: 'Sağa Silme (Wipe)', nameEn: 'Wipe Right', descriptionTr: 'Sağdan sola silerek açılır', descriptionEn: 'Reverse horizontal wipe' },
  { id: 'slideLeft', nameTr: 'Kaydırma (Slide)', nameEn: 'Slide In', descriptionTr: 'Klip ekrana kayarak girer', descriptionEn: 'Slide motion transition' },
  { id: 'zoomIn', nameTr: 'Yakınlaşma (Zoom)', nameEn: 'Zoom In', descriptionTr: 'Küçükten büyüyerek giriş', descriptionEn: 'Dynamic zoom reveal' },
];

export interface TextPreset {
  id: string;
  nameTr: string;
  nameEn: string;
  defaultDuration: number;
  defaultY: number;
  style: TextStyle;
}

export const TEXT_PRESETS: TextPreset[] = [
  {
    id: 'bold-title',
    nameTr: 'Büyük Başlık',
    nameEn: 'Big Bold Title',
    defaultDuration: 4,
    defaultY: 0,
    style: {
      text: 'YENİ BAŞLIK',
      fontFamily: 'Segoe UI',
      fontSize: 84,
      color: '#ffffff',
      backgroundColor: '#000000',
      backgroundOpacity: 0,
      strokeColor: '#000000',
      strokeWidth: 4,
      shadow: true,
      bold: true,
      italic: false,
      align: 'center',
      boxPadding: 16,
      borderRadius: 12,
    },
  },
  {
    id: 'subtitle-pill',
    nameTr: 'Altyazı Kutusu',
    nameEn: 'Subtitle Box',
    defaultDuration: 4,
    defaultY: 360,
    style: {
      text: 'Buraya altyazı metninizi yazın',
      fontFamily: 'Segoe UI',
      fontSize: 44,
      color: '#ffffff',
      backgroundColor: '#0f172a',
      backgroundOpacity: 0.82,
      strokeColor: '#000000',
      strokeWidth: 0,
      shadow: false,
      bold: true,
      italic: false,
      align: 'center',
      boxPadding: 18,
      borderRadius: 14,
    },
  },
  {
    id: 'lower-third',
    nameTr: 'Alt Bant (İsim / Bilgi)',
    nameEn: 'Lower Third Banner',
    defaultDuration: 5,
    defaultY: 320,
    style: {
      text: 'Video Editor • Başlık Metni',
      fontFamily: 'Segoe UI',
      fontSize: 40,
      color: '#f8fafc',
      backgroundColor: '#0284c7',
      backgroundOpacity: 0.9,
      strokeColor: '#000000',
      strokeWidth: 0,
      shadow: true,
      bold: true,
      italic: false,
      align: 'left',
      boxPadding: 20,
      borderRadius: 10,
    },
  },
  {
    id: 'neon-yellow',
    nameTr: 'Reels / Shorts Vurgu',
    nameEn: 'Viral Yellow Caption',
    defaultDuration: 3,
    defaultY: 240,
    style: {
      text: 'DİKKAT ÇEKEN METİN!',
      fontFamily: 'Impact',
      fontSize: 68,
      color: '#facc15',
      backgroundColor: '#000000',
      backgroundOpacity: 0,
      strokeColor: '#000000',
      strokeWidth: 7,
      shadow: true,
      bold: true,
      italic: false,
      align: 'center',
      boxPadding: 12,
      borderRadius: 8,
    },
  },
  {
    id: 'minimal-tag',
    nameTr: 'Minimal Filigran / Etiket',
    nameEn: 'Minimal Watermark',
    defaultDuration: 8,
    defaultY: -420,
    style: {
      text: '@kanaladi',
      fontFamily: 'Segoe UI',
      fontSize: 32,
      color: '#e2e8f0',
      backgroundColor: '#000000',
      backgroundOpacity: 0.4,
      strokeColor: '#000000',
      strokeWidth: 0,
      shadow: true,
      bold: false,
      italic: false,
      align: 'center',
      boxPadding: 12,
      borderRadius: 20,
    },
  },
];

export interface AspectPreset {
  id: string;
  labelTr: string;
  labelEn: string;
  width: number;
  height: number;
}

export const CANVAS_PRESETS: AspectPreset[] = [
  { id: '1080p', labelTr: '16:9 Full HD (1920×1080)', labelEn: '16:9 Full HD (1920×1080)', width: 1920, height: 1080 },
  { id: '4k', labelTr: '16:9 4K UHD (3840×2160)', labelEn: '16:9 4K UHD (3840×2160)', width: 3840, height: 2160 },
  { id: '720p', labelTr: '16:9 HD (1280×720)', labelEn: '16:9 HD (1280×720)', width: 1280, height: 720 },
  { id: '9:16', labelTr: '9:16 Dikey Reels/Shorts (1080×1920)', labelEn: '9:16 Vertical Reels (1080×1920)', width: 1080, height: 1920 },
  { id: '1:1', labelTr: '1:1 Kare (1080×1080)', labelEn: '1:1 Square (1080×1080)', width: 1080, height: 1080 },
  { id: '4:5', labelTr: '4:5 Instagram Portre (1080×1350)', labelEn: '4:5 Instagram Portrait (1080×1350)', width: 1080, height: 1350 },
];

export interface ExportPreset {
  id: string;
  nameTr: string;
  nameEn: string;
  subtitleTr: string;
  subtitleEn: string;
  container: ExportContainer;
  videoCodec: string;
  audioCodec: string;
  width: number; // 0 = follow project canvas
  height: number;
  fps: number; // 0 = follow project fps
  crf: number;
  preset: string;
  audioBitrateKbps: number;
}

export const EXPORT_PRESETS: ExportPreset[] = [
  {
    id: 'youtube-1080',
    nameTr: 'YouTube / Genel 1080p',
    nameEn: 'YouTube / Standard 1080p',
    subtitleTr: 'MP4 • H.264 • Yüksek Kalite',
    subtitleEn: 'MP4 • H.264 • High Quality',
    container: 'mp4',
    videoCodec: 'libx264',
    audioCodec: 'aac',
    width: 1920,
    height: 1080,
    fps: 0,
    crf: 18,
    preset: 'medium',
    audioBitrateKbps: 256,
  },
  {
    id: 'project-master',
    nameTr: 'Proje Ayarlarıyla (Tam Kalite)',
    nameEn: 'Project Native (High Quality)',
    subtitleTr: 'MP4 • H.264 • CRF 16',
    subtitleEn: 'MP4 • H.264 • CRF 16',
    container: 'mp4',
    videoCodec: 'libx264',
    audioCodec: 'aac',
    width: 0,
    height: 0,
    fps: 0,
    crf: 16,
    preset: 'medium',
    audioBitrateKbps: 320,
  },
  {
    id: 'uhd-4k',
    nameTr: '4K Ultra HD (H.265 / HEVC)',
    nameEn: '4K Ultra HD (HEVC)',
    subtitleTr: 'MP4 • 3840×2160 • H.265',
    subtitleEn: 'MP4 • 3840×2160 • HEVC',
    container: 'mp4',
    videoCodec: 'libx265',
    audioCodec: 'aac',
    width: 3840,
    height: 2160,
    fps: 0,
    crf: 20,
    preset: 'medium',
    audioBitrateKbps: 320,
  },
  {
    id: 'tiktok-reels',
    nameTr: 'TikTok / Reels / Shorts (9:16)',
    nameEn: 'TikTok / Reels / Shorts (9:16)',
    subtitleTr: 'MP4 • 1080×1920 • 60 FPS',
    subtitleEn: 'MP4 • 1080×1920 • 60 FPS',
    container: 'mp4',
    videoCodec: 'libx264',
    audioCodec: 'aac',
    width: 1080,
    height: 1920,
    fps: 60,
    crf: 19,
    preset: 'fast',
    audioBitrateKbps: 256,
  },
  {
    id: 'discord-compact',
    nameTr: 'Hızlı Paylaşım / Küçük Dosya',
    nameEn: 'Quick Share / Compact 720p',
    subtitleTr: 'MP4 • 1280×720 • H.264',
    subtitleEn: 'MP4 • 1280×720 • H.264',
    container: 'mp4',
    videoCodec: 'libx264',
    audioCodec: 'aac',
    width: 1280,
    height: 720,
    fps: 30,
    crf: 25,
    preset: 'faster',
    audioBitrateKbps: 128,
  },
  {
    id: 'prores-studio',
    nameTr: 'Stüdyo Master (ProRes MOV)',
    nameEn: 'Studio Master (ProRes MOV)',
    subtitleTr: 'MOV • ProRes 422 • PCM Ses',
    subtitleEn: 'MOV • ProRes 422 • PCM Audio',
    container: 'mov',
    videoCodec: 'prores_ks',
    audioCodec: 'pcm_s16le',
    width: 0,
    height: 0,
    fps: 0,
    crf: 14,
    preset: 'medium',
    audioBitrateKbps: 320,
  },
  {
    id: 'animated-gif',
    nameTr: 'Hareketli GIF',
    nameEn: 'Animated GIF',
    subtitleTr: 'GIF • 720p • 15 FPS',
    subtitleEn: 'GIF • 720p • 15 FPS',
    container: 'gif',
    videoCodec: 'gif',
    audioCodec: '',
    width: 720,
    height: 405,
    fps: 15,
    crf: 20,
    preset: 'medium',
    audioBitrateKbps: 0,
  },
  {
    id: 'audio-mp3',
    nameTr: 'Sadece Ses (MP3 320kbps)',
    nameEn: 'Audio Only (MP3 320kbps)',
    subtitleTr: 'MP3 • Yüksek Kalite',
    subtitleEn: 'MP3 • 320 kbps',
    container: 'mp3',
    videoCodec: '',
    audioCodec: 'libmp3lame',
    width: 0,
    height: 0,
    fps: 0,
    crf: 0,
    preset: 'medium',
    audioBitrateKbps: 320,
  },
];
