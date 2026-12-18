import { app, BrowserWindow } from 'electron';
import fs from 'fs';
import path from 'path';

const TEST_USER_DATA = path.resolve('dist-electron/.pdf-userdata');
fs.mkdirSync(TEST_USER_DATA, { recursive: true });
app.setPath('userData', TEST_USER_DATA);

const HTML_CONTENT = `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8" />
  <title>Video Editor — Kullanım Kılavuzu</title>
  <style>
    @page {
      size: A4;
      margin: 16mm 15mm 18mm 15mm;
    }
    * {
      box-sizing: border-box;
    }
    body {
      font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, 'Inter', sans-serif;
      color: #18181b;
      background: #ffffff;
      font-size: 10.2pt;
      line-height: 1.52;
      margin: 0;
      padding: 0;
    }
    h1, h2, h3, h4 {
      color: #111318;
      margin: 0;
      font-weight: 700;
      letter-spacing: -0.015em;
      break-after: avoid;
    }
    h2 {
      font-size: 14.5pt;
      padding-bottom: 5px;
      border-bottom: 2px solid #16171a;
      margin-top: 18px;
      margin-bottom: 10px;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    h2 .num {
      display: inline-block;
      background: #16171a;
      color: #ffffff;
      font-size: 9pt;
      padding: 2px 7px;
      border-radius: 4px;
      font-weight: 600;
    }
    h3 {
      font-size: 11pt;
      margin-top: 12px;
      margin-bottom: 5px;
      color: #1f2937;
    }
    p {
      margin: 0 0 8px 0;
      color: #27272a;
    }
    ul, ol {
      margin: 4px 0 10px 0;
      padding-left: 18px;
    }
    li {
      margin-bottom: 4px;
    }
    code, kbd {
      font-family: 'Consolas', 'SF Mono', monospace;
      font-size: 8.8pt;
      background: #f4f4f5;
      border: 1px solid #d4d4d8;
      border-radius: 4px;
      padding: 1px 5px;
      color: #18181b;
    }
    .page-break {
      page-break-before: always;
    }
    .avoid-break {
      break-inside: avoid;
    }

    /* Cover Header */
    .cover {
      background: #16171a;
      color: #f1f3f5;
      border-radius: 10px;
      padding: 20px 24px;
      margin-bottom: 14px;
      border: 1px solid #2f333c;
    }
    .cover-top {
      display: flex;
      align-items: center;
      gap: 16px;
      margin-bottom: 14px;
    }
    .cover h1 {
      color: #ffffff;
      font-size: 24pt;
      line-height: 1.1;
    }
    .cover .subtitle {
      color: #9197a3;
      font-size: 10.5pt;
      margin-top: 4px;
    }
    .cover-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 14px;
      padding-top: 12px;
      border-top: 1px solid #2f333c;
    }
    .pill {
      font-size: 8.5pt;
      padding: 3px 9px;
      border-radius: 4px;
      background: #1f2126;
      border: 1px solid #2f333c;
      color: #d1d5db;
    }
    .pill.accent {
      background: #3478f6;
      border-color: #3478f6;
      color: #ffffff;
      font-weight: 600;
    }

    /* Cards & Callouts */
    .grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      margin-bottom: 10px;
    }
    .card {
      border: 1px solid #d4d4d8;
      border-radius: 7px;
      padding: 10px 12px;
      background: #fafafa;
      break-inside: avoid;
    }
    .card-title {
      font-weight: 700;
      font-size: 10pt;
      margin-bottom: 4px;
      color: #111827;
    }
    .callout {
      border-left: 4px solid #3478f6;
      background: #f0f6ff;
      padding: 9px 12px;
      border-radius: 0 6px 6px 0;
      margin: 10px 0;
      font-size: 9.4pt;
      break-inside: avoid;
    }
    .callout.warn {
      border-left-color: #ef4444;
      background: #fef2f2;
    }

    /* Tables */
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 8px 0 12px 0;
      font-size: 9.1pt;
      break-inside: avoid;
    }
    th {
      background: #1b1d22;
      color: #f1f3f5;
      text-align: left;
      padding: 6px 8px;
      font-weight: 600;
      border: 1px solid #2f333c;
    }
    td {
      padding: 5.5px 8px;
      border: 1px solid #d4d4d8;
      vertical-align: top;
    }
    tr:nth-child(even) td {
      background: #f9fafb;
    }

    /* Tutorial Step Cards */
    .step {
      border: 1px solid #d4d4d8;
      border-radius: 8px;
      padding: 10px 12px;
      margin-bottom: 9px;
      background: #ffffff;
      break-inside: avoid;
    }
    .step-header {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 5px;
    }
    .step-badge {
      background: #3478f6;
      color: #ffffff;
      font-weight: 700;
      font-size: 8.5pt;
      padding: 2px 8px;
      border-radius: 4px;
    }
    .step-title {
      font-weight: 700;
      font-size: 10.5pt;
      color: #111827;
    }

    /* Architecture Mockup Diagram */
    .diagram-box {
      border: 1px solid #2f333c;
      border-radius: 8px;
      overflow: hidden;
      background: #16171a;
      color: #f1f3f5;
      margin: 10px 0 12px 0;
      font-size: 8.5pt;
      break-inside: avoid;
    }
  </style>
</head>
<body>

  <!-- PAGE 1: COVER & OVERVIEW -->
  <div class="cover">
    <div class="cover-top">
      <svg width="56" height="56" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="4" y="4" width="56" height="56" rx="12" fill="#17191C"/>
        <rect x="4.75" y="4.75" width="54.5" height="54.5" rx="11.25" stroke="#2F333C" stroke-width="1.5"/>
        <rect x="11" y="18" width="18" height="11" rx="2" fill="#E4E4E7"/>
        <rect x="33" y="18" width="20" height="11" rx="2" fill="#9CA3AF"/>
        <rect x="15" y="35" width="25" height="11" rx="2" fill="#D4A373"/>
        <rect x="44" y="35" width="9" height="11" rx="2" fill="#52525B"/>
        <path d="M27 11H37L32 18L27 11Z" fill="#EF4444"/>
        <rect x="30.5" y="16" width="3" height="37" rx="1.5" fill="#EF4444"/>
      </svg>
      <div>
        <h1>Video Editor</h1>
        <div class="subtitle">Windows ve macOS İçin Çok Kanallı Masaüstü Video Düzenleme Programı — Kullanım Kılavuzu</div>
      </div>
    </div>
    <p style="color:#d1d5db; margin:0; font-size:9.6pt;">
      Video Editor; modern kurgu stüdyolarından (Final Cut Pro, DaVinci Resolve, Premiere Pro) ilham alan,
      FFmpeg motoruyla neredeyse tüm video, ses ve görsel uzantılarını destekleyen, çok kanallı zaman çizelgesine,
      canlı efektlere ve esnek dışa aktarım seçeneklerine sahip masaüstü kurgu yazılımıdır.
    </p>
    <div class="cover-meta">
      <span class="pill accent">Sürüm v1.0.0</span>
      <span class="pill">Windows (.exe) &amp; macOS (.dmg / .zip)</span>
      <span class="pill">Final Cut Slate Arayüz</span>
      <span class="pill">Dahili FFmpeg + GPU Hızlandırma</span>
      <span class="pill">Türkçe / English</span>
    </div>
  </div>

  <h2><span class="num">1</span> Kurulum ve İndirme</h2>
  <p>
    Uygulama hem Windows hem macOS için kurulum paketleriyle birlikte dağıtılır. FFmpeg ikili dosyaları
    uygulama paketinin içine gömülü olduğu için harici kodek paketi kurmanıza gerek kalmaz.
  </p>

  <div class="grid-2">
    <div class="card">
      <div class="card-title">Windows Kurulumu (.exe)</div>
      <ol>
        <li><code>Video.Editor.Setup.1.0.0.exe</code> kurulum dosyasını indirin ve çalıştırın.</li>
        <li>Kurulum sihirbazından hedef klasörü seçin (isteğe bağlı masaüstü kısayolu eklenir).</li>
        <li>Başlat menüsünden veya masaüstünden <strong>Video Editor</strong> uygulamasını açın.</li>
      </ol>
    </div>
    <div class="card">
      <div class="card-title">macOS Kurulumu (.dmg / .zip)</div>
      <ol>
        <li>Apple Silicon (M1–M4) için <code>-arm64.dmg</code>, Intel Mac için <code>.dmg</code> dosyasını açın.</li>
        <li><strong>Video Editor.app</strong> simgesini <code>Applications</code> klasörüne sürükleyin.</li>
        <li>İlk açılışta Gatekeeper uyarısı çıkarsa uygulamaya <strong>Sağ tık → Aç</strong> yapın veya Terminal'de <code>xattr -cr "/Applications/Video Editor.app"</code> çalıştırın.</li>
      </ol>
    </div>
  </div>

  <div class="callout">
    <strong>Proje Dosyası (.ncproj):</strong> Yaptığınız kurguyu istediğiniz zaman <code>Ctrl+S</code> (Mac'te <code>Cmd+S</code>) ile
    <code>.ncproj</code> proje dosyası olarak kaydedebilir, daha sonra kaldığınız yerden açıp düzenlemeye devam edebilirsiniz.
  </div>

  <div class="avoid-break">
  <h2><span class="num">2</span> Arayüz Düzeni ve Çalışma Alanları</h2>
  <p>
    Video Editor arayüzü, kurgu hızını maksimuma çıkarmak için 5 ana bölgeden oluşur:
  </p>

  <!-- Interface Architecture Diagram -->
  <div class="diagram-box">
    <div style="background:#1f2126; border-bottom:1px solid #2f333c; padding:6px 10px; display:flex; justify-content:space-between; align-items:center;">
      <span><strong>[1] Üst Çubuk:</strong> Logo • Proje Adı • Yeni/Aç/Kaydet • Geri Al/Yinele • Çözünürlük (16:9 / 9:16 / 4K) &amp; FPS • TR/EN • <span style="background:#3478f6; color:#fff; padding:1px 6px; border-radius:3px;">Dışa Aktar</span></span>
    </div>
    <div style="display:grid; grid-template-columns: 1.15fr 1.6fr 1.15fr; min-height:105px;">
      <div style="background:#1b1d22; border-right:1px solid #2f333c; padding:8px;">
        <div style="font-weight:700; color:#fff; margin-bottom:4px;">[2] Sol Panel (Varlıklar)</div>
        <div style="color:#9197a3; line-height:1.45;">
          • <strong>Medya:</strong> Dosya içe aktarma, arama, sürükle-bırak<br/>
          • <strong>Efektler:</strong> 11 renk/filtre şablonu<br/>
          • <strong>Geçişler:</strong> Giriş/çıkış animasyonları<br/>
          • <strong>Metin:</strong> Hazır başlık &amp; altyazı<br/>
          • <strong>Ses:</strong> Hızlı ses araçları
        </div>
      </div>
      <div style="background:#0f1012; padding:8px; display:flex; flex-direction:column; justify-content:space-between;">
        <div style="font-weight:700; color:#fff;">[3] Önizleme Monitörü</div>
        <div style="border:1px solid #2f333c; background:#09090b; text-align:center; padding:12px 6px; color:#9197a3;">
          Canlı Çok Katmanlı Tuval (Sürükleyerek Konumlandır)<br/>
          <span style="color:#ef4444;">●</span> Zaman Kodu • Play/Pause • I/O İşaret • PNG Kare Kaydet • VU Metre
        </div>
      </div>
      <div style="background:#1b1d22; border-left:1px solid #2f333c; padding:8px;">
        <div style="font-weight:700; color:#fff; margin-bottom:4px;">[4] Sağ Panel (Denetçi)</div>
        <div style="color:#9197a3; line-height:1.45;">
          • <strong>Temel:</strong> In/Out kesim, hız (0.25x–4x), ölçek, X/Y, döndürme, kırpma, PiP, geçişler, metin<br/>
          • <strong>Renk &amp; FX:</strong> Parlaklık, kontrast, doygunluk, bulanıklık, keskinlik, vinyet<br/>
          • <strong>Ses:</strong> %0–%200 ses, Fade In/Out, Pan
        </div>
      </div>
    </div>
    <div style="background:#141518; border-top:1px solid #2f333c; padding:8px 10px;">
      <div style="font-weight:700; color:#fff; margin-bottom:3px;">[5] Çok Kanallı Zaman Çizelgesi (Timeline)</div>
      <div style="color:#9197a3;">
        Araç Çubuğu: Seç (V) • Jilet (C) • Böl (S) • Başlangıcı Kes (Q) • Bitişi Kes (W) • Mıknatıs (N) • + Video / + Ses Kanalı • Yakınlaştırma<br/>
        Kanallar: <strong>V2</strong> (Üst Katman / Metin / Logo) • <strong>V1</strong> (Ana Video) • <strong>A1</strong> (Ana Ses) • <strong>A2</strong> (Müzik / Efekt) — Kırmızı Playhead İğnesi
      </div>
    </div>
  </div>
  </div>

  <h2><span class="num">3</span> Desteklenen Uzantılar ve Otomatik Proxy Motoru</h2>
  <p>
    Video Editor, FFmpeg altyapısı sayesinde neredeyse tüm medya uzantılarını doğrudan proje kutusuna alabilir:
  </p>

  <table>
    <thead>
      <tr>
        <th style="width:18%;">Medya Türü</th>
        <th>Desteklenen İçe Aktarma Uzantıları</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Video</strong></td>
        <td><code>.mp4</code>, <code>.mkv</code>, <code>.mov</code>, <code>.avi</code>, <code>.webm</code>, <code>.flv</code>, <code>.wmv</code>, <code>.m4v</code>, <code>.ts</code>, <code>.mts</code>, <code>.m2ts</code>, <code>.mpg</code>, <code>.mpeg</code>, <code>.3gp</code>, <code>.3g2</code>, <code>.vob</code>, <code>.ogv</code>, <code>.mxf</code>, <code>.asf</code>, <code>.rm</code>, <code>.rmvb</code>, <code>.divx</code>, <code>.xvid</code>, <code>.f4v</code>, <code>.dv</code>, <code>.gif</code></td>
      </tr>
      <tr>
        <td><strong>Ses</strong></td>
        <td><code>.mp3</code>, <code>.wav</code>, <code>.aac</code>, <code>.flac</code>, <code>.ogg</code>, <code>.opus</code>, <code>.m4a</code>, <code>.wma</code>, <code>.aiff</code>, <code>.aif</code>, <code>.ac3</code>, <code>.eac3</code>, <code>.dts</code>, <code>.amr</code>, <code>.mka</code>, <code>.weba</code>, <code>.wv</code>, <code>.ape</code></td>
      </tr>
      <tr>
        <td><strong>Görsel</strong></td>
        <td><code>.png</code>, <code>.jpg</code>, <code>.jpeg</code>, <code>.webp</code>, <code>.gif</code>, <code>.bmp</code>, <code>.tif</code>, <code>.tiff</code>, <code>.tga</code>, <code>.avif</code>, <code>.jxl</code>, <code>.svg</code>, <code>.exr</code>, <code>.hdr</code></td>
      </tr>
    </tbody>
  </table>

  <h3>Akıllı Proxy Önizleme Nasıl Çalışır?</h3>
  <p>
    Masaüstü tarayıcı motorları <code>.mp4 (H.264)</code> ve <code>.webm</code> dosyalarını doğrudan oynatabilirken;
    <code>.mkv</code>, <code>.avi</code>, <code>.flv</code>, <code>.wmv</code>, <code>.ts</code>, <code>.mov</code> (ProRes/PCM) veya <code>AC3/DTS</code> sesli dosyaları yerel olarak çözemez.
    Video Editor bu tür bir dosya içe aktardığınızda:
  </p>
  <ul>
    <li>Dosyayı hemen <code>ffprobe</code> ile analiz eder, küçük resmini (thumbnail) ve 220 noktalı ses dalga formunu (waveform) çıkarır.</li>
    <li>Medya kartında <code>Proxy %...</code> göstergesiyle arka planda hızlı bir önizleme kopyası hazırlar (bu sırada zaman çizelgesine eklemeye ve kesmeye hemen başlayabilirsiniz).</li>
    <li><strong>Kalite Garantisi:</strong> Proxy yalnızca kurgu sırasında akıcı önizleme içindir. <strong>Dışa Aktar (Export)</strong> başlattığınızda FFmpeg her zaman <strong>orijinal yüksek çözünürlüklü kaynak dosyanızı</strong> işler.</li>
  </ul>

  <h2><span class="num">4</span> Adım Adım Kullanım Örneği (Uçtan Uca Kurgu Senaryosu)</h2>
  <p>
    Bu örnekte, elimizdeki ham bir gezi/ürün videosunu (<code>tatil_4k.mkv</code>), şeffaf bir kanal logosunu (<code>logo.png</code>) ve
    bir arka plan müziğini (<code>fon.mp3</code>) kullanarak başlık, kesim, renk efekti ve geçişlerle yayınlanmaya hazır bir
    <strong>1080p MP4</strong> videosuna dönüştüreceğiz.
  </p>

  <div class="step">
    <div class="step-header">
      <span class="step-badge">Adım 1</span>
      <span class="step-title">Proje Adını ve Tuval Çözünürlüğünü Ayarlama</span>
    </div>
    <p>
      Üst çubuktaki proje adı kutusuna <code>Tatil Özeti 2026</code> yazın. Ortadaki açılır menüden
      YouTube/yatay video için <code>16:9 Full HD (1920×1080)</code> ve <code>30 FPS</code> seçin.
      <em>(Reels/TikTok/Shorts için buradan <code>9:16 Dikey (1080×1920)</code> ve <code>60 FPS</code> seçebilirsiniz.)</em>
    </p>
  </div>

  <div class="step">
    <div class="step-header">
      <span class="step-badge">Adım 2</span>
      <span class="step-title">Dosyaları İçe Aktarma (Import)</span>
    </div>
    <p>
      Sol paneldeki <strong>Medya</strong> sekmesinden <strong>Medya İçe Aktar</strong> butonuna tıklayın (veya Windows Gezgini / Finder üzerinden
      <code>tatil_4k.mkv</code>, <code>logo.png</code> ve <code>fon.mp3</code> dosyalarını doğrudan sol panele sürükleyip bırakın).
      İlk eklenen video otomatik olarak <code>V1 (Ana Video)</code> kanalına yerleşir; diğer dosyaları kart üzerindeki <code>+</code> butonuyla
      veya sürükleyip istediğiniz kanala bırakarak ekleyebilirsiniz.
    </p>
  </div>

  <div class="step">
    <div class="step-header">
      <span class="step-badge">Adım 3</span>
      <span class="step-title">Başlangıç, Bitiş Kesimi ve Orta Kısımları Bölme</span>
    </div>
    <ul>
      <li><strong>Başlangıç ve bitişi kırpma:</strong> Farenizi klibin sol veya sağ kenarına getirin; sarı tutamaç göründüğünde içe doğru sürükleyerek baştaki/sondaki gereksiz saniyeleri kesin.</li>
      <li><strong>Hızlı imleç kesimi:</strong> Zaman cetvelinde playhead'i (kırmızı iğneyi) istemediğiniz giriş kısmının sonuna getirin ve <code>Q</code> tuşuna (veya araç çubuğundaki <code>[← Q</code>) basın — başlangıç tek tuşla kesilir. Bitişi kesmek için <code>W</code> tuşuna basın.</li>
      <li><strong>Ortadan parça çıkarma:</strong> İmleci kesmek istediğiniz ilk noktaya getirip <code>S</code> (veya Jilet aracı <code>C</code>) ile bölün, ikinci noktaya gelip tekrar <code>S</code> ile bölün. Ortada kalan istenmeyen parçayı seçip <code>Shift + Delete</code> (Kaydırarak Sil) tuşlayın; sağdaki klip otomatik olarak sola kayıp boşluğu kapatır.</li>
    </ul>
  </div>

  <div class="step">
    <div class="step-header">
      <span class="step-badge">Adım 4</span>
      <span class="step-title">Sesi Ayırma ve Arka Plan Müziği Miksajı</span>
    </div>
    <p>
      Videonun kendi ortam sesini bağımsız düzenlemek için klibe sağ tıklayıp <strong>Sesi Ayır (Detach Audio)</strong> seçin;
      ses ayrı bir parça olarak <code>A1</code> kanalına taşınır. Ardından Medya kutusundan <code>fon.mp3</code> dosyasını
      <code>A2 (Müzik / Efekt)</code> kanalına sürükleyin.
    </p>
    <ul>
      <li><code>A2</code> üzerindeki müzik klibini seçin ve sağdaki <strong>Denetçi → Ses</strong> sekmesini açın.</li>
      <li>Müziğin konuşmaları bastırmaması için <strong>Ses Seviyesi</strong> sürgüsünü <code>%25</code> yapın.</li>
      <li>Yumuşak giriş ve çıkış için <strong>Ses Açılma (Fade In)</strong> değerini <code>1.0 sn</code>, <strong>Ses Kısılma (Fade Out)</strong> değerini <code>1.5 sn</code> ayarlayın.</li>
    </ul>
  </div>

  <div class="step">
    <div class="step-header">
      <span class="step-badge">Adım 5</span>
      <span class="step-title">Üst Kanala Logo (Resim İçinde Resim / PiP) Ekleme</span>
    </div>
    <p>
      <code>logo.png</code> görselini <code>V2 (Kaplama / Metin)</code> kanalının başına sürükleyin ve sağ kenarından çekerek süresini tüm video boyunca uzatın.
      Klip seçiliyken sağ panelde <strong>Denetçi → Temel → Dönüşüm &amp; Kırpma</strong> bölümüne gidin:
    </p>
    <ul>
      <li><strong>PiP / Konum Şablonu</strong> satırından <code>Sağ Üst</code> butonuna tıklayın (veya Önizleme Monitörü üzerinde logoyu fareyle tutup istediğiniz köşeye sürükleyin).</li>
      <li><strong>Ölçek</strong> değerini <code>%25</code>, <strong>Opaklık</strong> değerini <code>%85</code> olarak ayarlayın.</li>
    </ul>
  </div>

  <div class="step">
    <div class="step-header">
      <span class="step-badge">Adım 6</span>
      <span class="step-title">Başlık ve Türkçe Altyazı Ekleme</span>
    </div>
    <p>
      Playhead'i videonun <code>00:01</code> noktasına getirin. Sol panelden <strong>Metin</strong> sekmesine geçip
      <strong>Alt Bant (İsim / Bilgi)</strong> veya <strong>Büyük Başlık</strong> şablonuna tıklayın.
      <code>V2</code> kanalında oluşan metin klibini seçip sağdaki <strong>Metin Düzenleyici</strong> alanından metni değiştirin
      (ör. <code>Kapadokya Günlükleri • Bölüm 1</code>), yazı tipi, boyut, kenarlık ve arka plan kutusu opaklığını canlı önizlemeden görerek ayarlayın.
    </p>
  </div>

  <div class="step">
    <div class="step-header">
      <span class="step-badge">Adım 7</span>
      <span class="step-title">Renk Efekti, Hızlandırma ve Geçiş Uygulama</span>
    </div>
    <ul>
      <li><strong>Renk &amp; Efekt:</strong> <code>V1</code> kanalındaki video klibini seçin, sol panelde <strong>Efektler</strong> sekmesinden <strong>Sinematik Kontrast</strong> (veya <em>Sıcak Gün Batımı</em>) şablonunu uygulayın. İsterseniz sağ paneldeki <strong>Renk &amp; FX</strong> sekmesinden Parlaklık, Kontrast, Doygunluk, Keskinlik ve Vinyet sürgüleriyle ince ayar yapın.</li>
      <li><strong>Hız:</strong> Hızlandırmak istediğiniz bir kesit için sağ panelden <strong>Oynatma Hızı</strong> değerini <code>1.5x</code> veya <code>2x</code> yapın.</li>
      <li><strong>Geçişler:</strong> Sol panelde <strong>Geçişler</strong> sekmesinden başlangıç klibine <em>Siyahtan Geçiş (Giriş In)</em>, son klibe <em>Yumuşak Geçiş (Çıkış Out)</em> uygulayın.</li>
    </ul>
  </div>

  <div class="step">
    <div class="step-header">
      <span class="step-badge">Adım 8</span>
      <span class="step-title">Videoyu Dışa Aktarma (Export)</span>
    </div>
    <p>
      Sağ üstteki mavi <strong>Dışa Aktar</strong> butonuna tıklayın:
    </p>
    <ol>
      <li>Sol şablon listesinden <strong>YouTube / Genel 1080p</strong> seçin (veya sağdan konteyner olarak <code>MP4</code>, <code>MKV</code>, <code>MOV</code>, <code>WebM</code>, <code>GIF</code> ya da sadece ses için <code>MP3/WAV/FLAC</code> belirleyin).</li>
      <li>Sisteminizde NVIDIA (<code>NVENC</code>), AMD (<code>AMF</code>), Intel (<code>QSV</code>) veya Mac (<code>VideoToolbox</code>) GPU varsa Video Kodeği listesinden donanım hızlandırmalı kodeği seçebilirsiniz.</li>
      <li>İsterseniz <strong>Dışa Aktarım Aralığı</strong> kısmından yalnızca <code>I</code> ve <code>O</code> ile işaretlediğiniz kesiti dışa aktarın.</li>
      <li><strong>Gözat...</strong> ile kayıt yerini seçip <strong>Dışa Aktarmayı Başlat</strong>'a basın. İşlem bitince <strong>Klasörde Göster</strong> veya <strong>Aç</strong> ile çıktıyı hemen izleyebilirsiniz.</li>
    </ol>
  </div>

  <h2><span class="num">5</span> Efektler, Geçişler ve Dışa Aktarım Seçenekleri</h2>

  <h3>Dönüşüm, Renk ve Efekt Parametreleri</h3>
  <table>
    <thead>
      <tr>
        <th style="width:26%;">Kategori</th>
        <th>Kullanılabilen Kontroller ve Özellikler</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Kesim &amp; Hız</strong></td>
        <td>Sayısal Kaynak Başlangıcı (In) / Bitişi (Out), Zaman Çizelgesi Konumu, Süre, Hız (<code>0.25x</code> – <code>4x</code>), Tersten Oynatma (Reverse)</td>
      </tr>
      <tr>
        <td><strong>Dönüşüm &amp; Kırpma</strong></td>
        <td>Sığdır / Doldur / Esnet modları, Ölçek (<code>%10–%300</code>), Konum X/Y (monitörden sürüklenebilir), Döndürme (<code>-180°..+180°</code>), Opaklık, Yatay/Dikey Çevirme, 4 Kenardan Kırpma, PiP Köşe Şablonları</td>
      </tr>
      <tr>
        <td><strong>Renk &amp; Filtreler</strong></td>
        <td>11 hazır renk şablonu + Parlaklık, Kontrast, Doygunluk, Renk Tonu (Hue), Gama, Bulanıklık (Blur), Keskinlik (Sharpen), Vinyet, Sepya, Siyah-Beyaz, Negatif + Efekt Kopyala/Yapıştır</td>
      </tr>
      <tr>
        <td><strong>Geçiş Efektleri</strong></td>
        <td>Yumuşak Geçiş (Fade), Siyahtan Geçiş, Beyazdan Geçiş, Sola/Sağa Silme (Wipe), Kaydırma (Slide), Yakınlaşma (Zoom) — Giriş ve Çıkış için ayrı süre ayarı</td>
      </tr>
      <tr>
        <td><strong>Ses Kontrolleri</strong></td>
        <td><code>%0</code>–<code>%200</code> Ses Kazancı, Sessize Alma (Mute), Fade In / Fade Out, Stereo Pan (<code>L ↔ R</code>), Videodan Sesi Ayırma, Kanal Mute / Solo</td>
      </tr>
    </tbody>
  </table>

  <h3>Dışa Aktarım (Export) Konteynerleri ve Kodekler</h3>
  <table>
    <thead>
      <tr>
        <th style="width:16%;">Format</th>
        <th style="width:36%;">Video Kodekleri</th>
        <th style="width:24%;">Ses Kodekleri</th>
        <th>Önerilen Kullanım</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>MP4</strong></td>
        <td>H.264, H.265/HEVC, AV1 (+ GPU NVENC/AMF/QSV)</td>
        <td>AAC, MP3, Opus</td>
        <td>YouTube, Reels, TikTok, evrensel paylaşım</td>
      </tr>
      <tr>
        <td><strong>MKV</strong></td>
        <td>H.264, H.265, AV1, VP9, FFV1 (Kayıpsız)</td>
        <td>AAC, Opus, FLAC, MP3</td>
        <td>Esnek arşiv ve kayıpsız çoklu akış</td>
      </tr>
      <tr>
        <td><strong>MOV</strong></td>
        <td>H.264, H.265, Apple ProRes 422 HQ</td>
        <td>AAC, PCM 16-bit</td>
        <td>macOS, Final Cut ve stüdyo kurgu akışları</td>
      </tr>
      <tr>
        <td><strong>WebM</strong></td>
        <td>VP9, AV1</td>
        <td>Opus, Vorbis</td>
        <td>Web siteleri, tarayıcı ve düşük boyutlu paylaşım</td>
      </tr>
      <tr>
        <td><strong>AVI / TS</strong></td>
        <td>H.264, Xvid/MPEG-4, MJPEG (AVI) / H.264, HEVC (TS)</td>
        <td>MP3, PCM / AAC</td>
        <td>Klasik Windows oynatıcılar ve yayın akışı</td>
      </tr>
      <tr>
        <td><strong>GIF</strong></td>
        <td>Özel Renk Paletli GIF (5–30 FPS)</td>
        <td>— (Sessiz)</td>
        <td>Kısa döngüler ve tepki animasyonları</td>
      </tr>
      <tr>
        <td><strong>Ses Çıktısı</strong></td>
        <td>— (Yalnızca Ses)</td>
        <td>MP3, WAV (PCM), FLAC, M4A (AAC), OGG</td>
        <td>Podcast, müzik miksajı, ses kaydı çıktısı</td>
      </tr>
    </tbody>
  </table>

  <h2><span class="num">6</span> Klavye Kısayolları ve İpuçları</h2>

  <table>
    <thead>
      <tr>
        <th style="width:24%;">Kısayol</th>
        <th style="width:26%;">İşlev</th>
        <th style="width:24%;">Kısayol</th>
        <th style="width:26%;">İşlev</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><kbd>Space</kbd> / <kbd>K</kbd></td>
        <td>Oynat / Duraklat</td>
        <td><kbd>V</kbd> / <kbd>C</kbd></td>
        <td>Seçim Aracı / Jilet Kesme Aracı</td>
      </tr>
      <tr>
        <td><kbd>J</kbd> / <kbd>L</kbd></td>
        <td>0.5x Yavaşlat / 1x–4x Hızlandır</td>
        <td><kbd>S</kbd> / <kbd>Ctrl+B</kbd></td>
        <td>İmleç Konumundan Böl (Split)</td>
      </tr>
      <tr>
        <td><kbd>←</kbd> / <kbd>→</kbd></td>
        <td>1 Kare Geri / İleri</td>
        <td><kbd>Q</kbd> / <kbd>W</kbd></td>
        <td>Başlangıcı / Bitişi İmlece Kes</td>
      </tr>
      <tr>
        <td><kbd>Home</kbd> / <kbd>End</kbd></td>
        <td>Zaman Çizelgesi Başı / Sonu</td>
        <td><kbd>I</kbd> / <kbd>O</kbd></td>
        <td>Giriş (In) / Çıkış (Out) İşaretle</td>
      </tr>
      <tr>
        <td><kbd>Delete</kbd></td>
        <td>Seçili Klibi Sil</td>
        <td><kbd>Shift + Delete</kbd></td>
        <td>Kaydırarak Sil (Ripple Delete)</td>
      </tr>
      <tr>
        <td><kbd>Ctrl + D</kbd></td>
        <td>Seçili Klibi Çoğalt</td>
        <td><kbd>N</kbd></td>
        <td>Manyetik Hizalamayı Aç / Kapat</td>
      </tr>
      <tr>
        <td><kbd>Ctrl + Z</kbd> / <kbd>Y</kbd></td>
        <td>Geri Al / Yinele</td>
        <td><kbd>Ctrl + Tekerlek</kbd></td>
        <td>Zaman Çizelgesini Yakınlaştır</td>
      </tr>
      <tr>
        <td><kbd>Ctrl + S</kbd></td>
        <td>Projeyi <code>.ncproj</code> Kaydet</td>
        <td><kbd>Ctrl + I</kbd></td>
        <td>Medya İçe Aktar Penceresi</td>
      </tr>
    </tbody>
  </table>

  <div class="callout warn">
    <strong>Sorun Giderme İpucu:</strong> Çok yüksek çözünürlüklü (ör. 4K 10-bit) dosyalar içe aktarıldığında medya kartındaki
    <code>Proxy</code> yüzdesinin tamamlanmasını beklemek önizleme takılmalarını ortadan kaldırır. Dışa aktarım kalitesini artırırken dosya boyutunu dengede tutmak için
    <strong>CRF 18–20</strong> aralığı ve <strong>Dengeli (medium)</strong> hız ön ayarı idealdir.
  </div>

</body>
</html>`;

app.whenReady().then(async () => {
  const outDir = path.resolve('docs');
  fs.mkdirSync(outDir, { recursive: true });
  const pdfPath = path.join(outDir, 'Video-Editor-Kullanim-Kilavuzu.pdf');
  const htmlTemp = path.join(TEST_USER_DATA, 'manual.html');
  fs.writeFileSync(htmlTemp, HTML_CONTENT, 'utf8');

  const win = new BrowserWindow({
    show: false,
    width: 1024,
    height: 1400,
  });

  await win.loadFile(htmlTemp);
  await new Promise((r) => setTimeout(r, 600));

  const pdfBuffer = await win.webContents.printToPDF({
    pageSize: 'A4',
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate: `<div style="font-size:8px; color:#71717a; width:100%; padding:0 15mm; display:flex; justify-content:space-between; font-family:'Segoe UI', sans-serif;"><span>Video Editor v1.0.0 — Kullanım Kılavuzu</span><span>Final Cut Slate Sürümü</span></div>`,
    footerTemplate: `<div style="font-size:8px; color:#71717a; width:100%; padding:0 15mm; display:flex; justify-content:space-between; font-family:'Segoe UI', sans-serif;"><span>https://github.com/tkesici/video-editor</span><span>Sayfa <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
    margins: {
      top: 0.63,
      bottom: 0.7,
      left: 0.59,
      right: 0.59,
    },
  });

  fs.writeFileSync(pdfPath, pdfBuffer);
  console.log('Generated PDF:', pdfPath, pdfBuffer.length, 'bytes');
  win.destroy();
  fs.rmSync(TEST_USER_DATA, { recursive: true, force: true });
  app.exit(0);
});
