import { ExportContainer } from './types';

export const VIDEO_EXTENSIONS = [
  'mp4', 'mkv', 'mov', 'avi', 'webm', 'flv', 'wmv', 'm4v', 'ts', 'mts', 'm2ts',
  'mpg', 'mpeg', 'mpe', 'mpv', '3gp', '3g2', 'vob', 'ogv', 'mxf', 'asf', 'rm',
  'rmvb', 'divx', 'xvid', 'f4v', 'dv', 'nut', 'y4m', 'hevc', 'h264', 'h265',
  'av1', 'wtv', 'dvr-ms', 'trp', 'tod', 'mod', 'roq', 'bik', 'smk',
];

export const AUDIO_EXTENSIONS = [
  'mp3', 'wav', 'aac', 'flac', 'ogg', 'opus', 'm4a', 'wma', 'aiff', 'aif',
  'aifc', 'ac3', 'eac3', 'dts', 'amr', 'awb', 'mka', 'weba', 'caf', 'au',
  'wv', 'ape', 'ra', 'oga', 'spx', 'mpc', 'tta', 'dsf', 'dff', 'mp2', 'mpa',
];

export const IMAGE_EXTENSIONS = [
  'png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'tif', 'tiff', 'tga', 'avif',
  'jxl', 'ico', 'svg', 'apng', 'ppm', 'pgm', 'pbm', 'pcx', 'sgi', 'exr', 'hdr',
];

export const ALL_MEDIA_EXTENSIONS = [
  ...VIDEO_EXTENSIONS,
  ...AUDIO_EXTENSIONS,
  ...IMAGE_EXTENSIONS,
];

export const CHROMIUM_NATIVE_VIDEO_CONTAINERS = new Set(['mp4', 'm4v', 'webm', 'ogv']);
export const CHROMIUM_NATIVE_VIDEO_CODECS = new Set(['h264', 'avc1', 'vp8', 'vp9', 'av1']);
export const CHROMIUM_NATIVE_AUDIO_CODECS = new Set(['aac', 'mp3', 'opus', 'vorbis', 'flac', 'pcm_s16le', 'pcm_f32le']);
export const CHROMIUM_NATIVE_IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg', 'avif', 'ico', 'apng']);

export interface ContainerMeta {
  id: ExportContainer;
  label: string;
  ext: string;
  isAudioOnly: boolean;
  isGif?: boolean;
  videoCodecs: { id: string; label: string; hwGroup?: 'h264' | 'hevc' | 'av1' }[];
  audioCodecs: { id: string; label: string }[];
  descriptionTr: string;
  descriptionEn: string;
}

export const EXPORT_CONTAINERS: ContainerMeta[] = [
  {
    id: 'mp4',
    label: 'MP4 (MPEG-4)',
    ext: 'mp4',
    isAudioOnly: false,
    videoCodecs: [
      { id: 'libx264', label: 'H.264 / AVC (Evrensel Uyumluluk)', hwGroup: 'h264' },
      { id: 'libx265', label: 'H.265 / HEVC (Yüksek Sıkıştırma)', hwGroup: 'hevc' },
      { id: 'libsvtav1', label: 'AV1 (Yeni Nesil Ultra Verimli)', hwGroup: 'av1' },
    ],
    audioCodecs: [
      { id: 'aac', label: 'AAC (Standart)' },
      { id: 'libmp3lame', label: 'MP3' },
      { id: 'libopus', label: 'Opus' },
    ],
    descriptionTr: 'YouTube, TikTok, Instagram ve tüm cihazlar için en uyumlu format.',
    descriptionEn: 'Most compatible format for web, social media, and all devices.',
  },
  {
    id: 'mkv',
    label: 'MKV (Matroska)',
    ext: 'mkv',
    isAudioOnly: false,
    videoCodecs: [
      { id: 'libx264', label: 'H.264 / AVC', hwGroup: 'h264' },
      { id: 'libx265', label: 'H.265 / HEVC', hwGroup: 'hevc' },
      { id: 'libsvtav1', label: 'AV1 (SVT-AV1)', hwGroup: 'av1' },
      { id: 'libvpx-vp9', label: 'VP9' },
      { id: 'ffv1', label: 'FFV1 (Kayıpsız Arşiv)' },
    ],
    audioCodecs: [
      { id: 'aac', label: 'AAC' },
      { id: 'libopus', label: 'Opus' },
      { id: 'flac', label: 'FLAC (Kayıpsız)' },
      { id: 'libmp3lame', label: 'MP3' },
    ],
    descriptionTr: 'Esnek açık kaynak kapsayıcı, kayıpsız ses ve yüksek kalite arşivleme.',
    descriptionEn: 'Flexible open container supporting lossless audio and archival codecs.',
  },
  {
    id: 'mov',
    label: 'MOV (QuickTime)',
    ext: 'mov',
    isAudioOnly: false,
    videoCodecs: [
      { id: 'libx264', label: 'H.264 / AVC', hwGroup: 'h264' },
      { id: 'libx265', label: 'H.265 / HEVC', hwGroup: 'hevc' },
      { id: 'prores_ks', label: 'Apple ProRes 422 HQ (Stüdyo)' },
    ],
    audioCodecs: [
      { id: 'aac', label: 'AAC' },
      { id: 'pcm_s16le', label: 'PCM 16-bit (Sıkıştırmasız)' },
    ],
    descriptionTr: 'Mac, iPhone ve profesyonel post-prodüksiyon kurgu akışları için.',
    descriptionEn: 'Ideal for Apple devices and pro post-production workflows.',
  },
  {
    id: 'webm',
    label: 'WebM (Web Optimize)',
    ext: 'webm',
    isAudioOnly: false,
    videoCodecs: [
      { id: 'libvpx-vp9', label: 'VP9 (Web Standardı)' },
      { id: 'libsvtav1', label: 'AV1 (SVT-AV1)', hwGroup: 'av1' },
    ],
    audioCodecs: [
      { id: 'libopus', label: 'Opus (Yüksek Kalite)' },
      { id: 'libvorbis', label: 'Vorbis' },
    ],
    descriptionTr: 'Web siteleri, tarayıcılar ve Discord için küçük boyutlu yüksek kalite.',
    descriptionEn: 'Compact high-quality format built for web streaming.',
  },
  {
    id: 'avi',
    label: 'AVI (Classic Windows)',
    ext: 'avi',
    isAudioOnly: false,
    videoCodecs: [
      { id: 'libx264', label: 'H.264' },
      { id: 'libxvid', label: 'Xvid / MPEG-4' },
      { id: 'mjpeg', label: 'Motion JPEG' },
    ],
    audioCodecs: [
      { id: 'libmp3lame', label: 'MP3' },
      { id: 'pcm_s16le', label: 'PCM WAV' },
    ],
    descriptionTr: 'Eski Windows oynatıcılar ve klasik sistemlerle uyumlu.',
    descriptionEn: 'Legacy compatibility with classic Windows video players.',
  },
  {
    id: 'ts',
    label: 'MPEG-TS (.ts)',
    ext: 'ts',
    isAudioOnly: false,
    videoCodecs: [
      { id: 'libx264', label: 'H.264 / AVC', hwGroup: 'h264' },
      { id: 'libx265', label: 'H.265 / HEVC', hwGroup: 'hevc' },
    ],
    audioCodecs: [
      { id: 'aac', label: 'AAC' },
      { id: 'libmp3lame', label: 'MP3' },
    ],
    descriptionTr: 'Yayın akışı (broadcast) ve kesintiye dayanıklı taşıma akışı.',
    descriptionEn: 'Broadcast transport stream resilient to interruptions.',
  },
  {
    id: 'gif',
    label: 'Animated GIF',
    ext: 'gif',
    isAudioOnly: false,
    isGif: true,
    videoCodecs: [{ id: 'gif', label: 'GIF (Özel Renk Paletli)' }],
    audioCodecs: [],
    descriptionTr: 'Sosyal medya, tepki ve kısa döngüler için yüksek kaliteli hareketli GIF.',
    descriptionEn: 'High-quality palette-optimized animated GIF without audio.',
  },
  {
    id: 'mp3',
    label: 'MP3 (Sadece Ses)',
    ext: 'mp3',
    isAudioOnly: true,
    videoCodecs: [],
    audioCodecs: [{ id: 'libmp3lame', label: 'MP3 (LAME)' }],
    descriptionTr: 'Zaman çizelgesindeki tüm ses kanallarını MP3 olarak dışa aktarır.',
    descriptionEn: 'Exports the mixed audio timeline as MP3.',
  },
  {
    id: 'wav',
    label: 'WAV (Kayıpsız Ses)',
    ext: 'wav',
    isAudioOnly: true,
    videoCodecs: [],
    audioCodecs: [{ id: 'pcm_s16le', label: 'PCM 16-bit Uncompressed' }],
    descriptionTr: 'Stüdyo kalitesinde sıkıştırmasız WAV ses dosyası.',
    descriptionEn: 'Studio-quality uncompressed WAV audio.',
  },
  {
    id: 'flac',
    label: 'FLAC (Kayıpsız Sıkıştırılmış Ses)',
    ext: 'flac',
    isAudioOnly: true,
    videoCodecs: [],
    audioCodecs: [{ id: 'flac', label: 'FLAC Lossless' }],
    descriptionTr: 'Kayıpsız ama WAV’a göre %40 daha küçük ses dosyası.',
    descriptionEn: 'Lossless compressed audio archive.',
  },
  {
    id: 'aac',
    label: 'AAC / M4A (Ses)',
    ext: 'm4a',
    isAudioOnly: true,
    videoCodecs: [],
    audioCodecs: [{ id: 'aac', label: 'AAC LC' }],
    descriptionTr: 'Modern mobil ve web uyumlu yüksek verimli ses dosyası.',
    descriptionEn: 'Modern high-efficiency AAC audio file.',
  },
  {
    id: 'ogg',
    label: 'OGG Opus / Vorbis (Ses)',
    ext: 'ogg',
    isAudioOnly: true,
    videoCodecs: [],
    audioCodecs: [
      { id: 'libopus', label: 'Opus' },
      { id: 'libvorbis', label: 'Vorbis' },
    ],
    descriptionTr: 'Oyun motorları ve açık web standartları için OGG ses.',
    descriptionEn: 'Open-standard OGG audio for web and game engines.',
  },
];
