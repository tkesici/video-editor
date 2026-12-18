# Video Editor

Çok kanallı, FFmpeg tabanlı, Windows ve macOS için masaüstü video düzenleme programı.

## İndirme (Download)

- **Kullanım Kılavuzu (PDF):** [Video-Editor-Kullanim-Kilavuzu.pdf](docs/Video-Editor-Kullanim-Kilavuzu.pdf)

Hazır kurulum dosyalarını (**Windows `.exe`** ve **macOS `.dmg` / `.zip`**) GitHub Releases sayfasından indirebilirsiniz:

- **[Releases Sayfasına Git (Windows & macOS)](../../releases/latest)**
  - **Windows:** `Video.Editor.Setup.1.0.0.exe`
  - **macOS (Apple Silicon M1/M2/M3/M4):** `Video.Editor-1.0.0-arm64.dmg` veya `.zip`
  - **macOS (Intel):** `Video.Editor-1.0.0.dmg` veya `.zip`

> **macOS Notu:** Uygulama henüz Apple Developer sertifikasıyla imzalanmadığı için macOS ilk açılışta uyarabilir. Sağ tık → **Aç** yapabilir veya Terminal'den `xattr -cr "/Applications/Video Editor.app"` komutunu çalıştırabilirsiniz.

## Özellikler

- **Geniş Format Desteği:** MP4, MKV, MOV, AVI, WebM, FLV, WMV, TS, MXF, GIF, MP3, WAV, FLAC, AAC, OGG, PNG, JPG, WebP, TIFF vb.
- **Otomatik Proxy Önizleme:** Tarayıcıların doğrudan oynatamadığı MKV/AVI/FLV/MOV/TS dosyaları arka planda otomatik proxy ile önizlenir; dışa aktarımda orijinal kaynak kullanılır.
- **Çok Kanallı Zaman Çizelgesi:** Sınırsız video ve ses kanalı, başlangıç/bitiş kenar kırpma, jilet/bölme (`S`/`C`), `Q`/`W` ile imlece kırpma, ses ayırma (Detach Audio), mıknatıs hizalama, dalga formu ve geri al/yinele (`Ctrl+Z`/`Ctrl+Y`).
- **Efektler, Geçişler & Metin:** Renk ayarları, sinematik şablonlar, kırpma/ölçek/döndürme/PiP, giriş/çıkış geçişleri ve Türkçe karakter destekli başlık/altyazı editörü.
- **Esnek Dışa Aktarım (Export):** MP4, MKV, MOV, WebM, AVI, TS, GIF, MP3, WAV, FLAC, M4A, OGG formatları; H.264, H.265/HEVC, AV1, VP9, ProRes ve donanım hızlandırma (NVENC / QSV / AMF / VideoToolbox).

## Geliştirme ve Derleme

```bash
npm install
npm run build
npm run build:exe   # Windows
npm run build:mac   # macOS
```
