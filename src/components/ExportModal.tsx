import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Film,
  FolderOpen,
  Play,
  Sliders,
  X,
  Zap,
} from 'lucide-react';
import { useEditorStore } from '../store/editorStore';
import { TRANSLATIONS } from '../shared/i18n';
import { EXPORT_CONTAINERS } from '../shared/formats';
import { EXPORT_PRESETS } from '../shared/presets';
import { ExportContainer, ExportProgress } from '../shared/types';
import { renderTextOverlayDataUrl } from '../utils/textRender';
import { formatDurationShort } from '../utils/time';

export const ExportModal: React.FC = () => {
  const {
    language,
    project,
    tracks,
    clips,
    assets,
    capabilities,
    exportModalOpen,
    setExportModalOpen,
    showToast,
  } = useEditorStore();

  const t = TRANSLATIONS[language];

  const [selectedPresetId, setSelectedPresetId] = useState('youtube-1080');
  const [container, setContainer] = useState<ExportContainer>('mp4');
  const [videoCodec, setVideoCodec] = useState('libx264');
  const [audioCodec, setAudioCodec] = useState('aac');
  const [width, setWidth] = useState(0); // 0 = follow project
  const [height, setHeight] = useState(0);
  const [fps, setFps] = useState(0); // 0 = follow project
  const [qualityMode, setQualityMode] = useState<'crf' | 'bitrate'>('crf');
  const [crf, setCrf] = useState(18);
  const [videoBitrateKbps, setVideoBitrateKbps] = useState(8000);
  const [preset, setPreset] = useState('medium');
  const [audioBitrateKbps, setAudioBitrateKbps] = useState(256);
  const [sampleRate, setSampleRate] = useState(48000);
  const [rangeMode, setRangeMode] = useState<'all' | 'inout'>('all');
  const [outputPath, setOutputPath] = useState('');
  const [jobId, setJobId] = useState<string | null>(null);
  const [progress, setProgress] = useState<ExportProgress | null>(null);

  const hasValidInOut =
    project.inPoint !== null && project.outPoint !== null && project.outPoint > project.inPoint;

  const totalDuration = useMemo(() => {
    const maxT = clips.reduce((m, c) => Math.max(m, c.startTime + c.duration), 0);
    if (rangeMode === 'inout' && hasValidInOut) {
      return Math.max(0.1, project.outPoint! - project.inPoint!);
    }
    return maxT;
  }, [clips, rangeMode, hasValidInOut, project.inPoint, project.outPoint]);

  const containerMeta = useMemo(
    () => EXPORT_CONTAINERS.find((c) => c.id === container) || EXPORT_CONTAINERS[0],
    [container]
  );

  // Build available video codecs including detected GPU hardware encoders
  const availableVideoCodecs = useMemo(() => {
    const list: { id: string; label: string; isHw?: boolean }[] = [];
    const hw = capabilities?.hwEncoders || [];
    for (const vc of containerMeta.videoCodecs) {
      list.push({ id: vc.id, label: vc.label });
      if (vc.hwGroup) {
        for (const hwId of hw) {
          if (hwId.startsWith(vc.hwGroup)) {
            list.push({
              id: hwId,
              label: `${hwId.toUpperCase()} (GPU Donanım Hızlandırma)`,
              isHw: true,
            });
          }
        }
      }
    }
    return list;
  }, [containerMeta, capabilities]);

  useEffect(() => {
    const unsub = window.novacut?.onExportProgress((p) => {
      setProgress(p);
      if (p.status === 'completed' || p.status === 'error' || p.status === 'cancelled') {
        setJobId(null);
      }
    });
    return () => unsub?.();
  }, []);

  if (!exportModalOpen) return null;

  const applyPreset = (id: string) => {
    const p = EXPORT_PRESETS.find((x) => x.id === id);
    if (!p) return;
    setSelectedPresetId(id);
    setContainer(p.container);
    setVideoCodec(p.videoCodec);
    setAudioCodec(p.audioCodec);
    setWidth(p.width);
    setHeight(p.height);
    setFps(p.fps);
    setCrf(p.crf);
    setPreset(p.preset);
    setAudioBitrateKbps(p.audioBitrateKbps);
    setQualityMode('crf');

    if (outputPath) {
      const meta = EXPORT_CONTAINERS.find((c) => c.id === p.container);
      if (meta) {
        setOutputPath(outputPath.replace(/\.[^.]+$/, `.${meta.ext}`));
      }
    }
  };

  const handleContainerChange = (nextContainer: ExportContainer) => {
    setSelectedPresetId('custom');
    setContainer(nextContainer);
    const meta = EXPORT_CONTAINERS.find((c) => c.id === nextContainer);
    if (!meta) return;
    setVideoCodec(meta.videoCodecs[0]?.id || '');
    setAudioCodec(meta.audioCodecs[0]?.id || '');
    if (outputPath) {
      setOutputPath(outputPath.replace(/\.[^.]+$/, `.${meta.ext}`));
    }
  };

  const handleBrowse = async () => {
    const safeName = (project.name || 'video_export').replace(/[<>:"/\\|?*]+/g, '_');
    const chosen = await window.novacut.chooseExportPath(safeName, containerMeta.ext);
    if (chosen) setOutputPath(chosen);
  };

  const handleStartExport = async () => {
    if (clips.length === 0) {
      showToast(
        language === 'tr'
          ? 'Dışa aktarmak için zaman çizelgesine en az bir klip ekleyin.'
          : 'Add at least one clip to the timeline before exporting.',
        'error'
      );
      return;
    }

    let targetPath = outputPath;
    if (!targetPath) {
      const safeName = (project.name || 'video_export').replace(/[<>:"/\\|?*]+/g, '_');
      const chosen = await window.novacut.chooseExportPath(safeName, containerMeta.ext);
      if (!chosen) return;
      targetPath = chosen;
      setOutputPath(chosen);
    }

    const outW = width > 0 ? width : project.width;
    const outH = height > 0 ? height : project.height;
    const outFps = fps > 0 ? fps : project.fps;

    // Render all text clips to exact full-res transparent PNG overlays
    const textOverlays: Record<string, string> = {};
    const scaleX = outW / (project.width || outW);
    const scaleY = outH / (project.height || outH);
    const textScale = Math.min(scaleX, scaleY);

    for (const clip of clips) {
      if (clip.kind === 'text' && clip.textStyle) {
        const scaledTransform = {
          ...clip.transform,
          x: clip.transform.x * scaleX,
          y: clip.transform.y * scaleY,
        };
        const scaledStyle = {
          ...clip.textStyle,
          fontSize: Math.max(12, Math.round(clip.textStyle.fontSize * textScale)),
          strokeWidth: Math.round(clip.textStyle.strokeWidth * textScale),
          boxPadding: Math.round(clip.textStyle.boxPadding * textScale),
          borderRadius: Math.round(clip.textStyle.borderRadius * textScale),
        };
        textOverlays[clip.id] = renderTextOverlayDataUrl(outW, outH, scaledStyle, scaledTransform);
      }
    }

    const id = `job-${Date.now()}`;
    setJobId(id);
    setProgress({
      jobId: id,
      percent: 0,
      currentTime: 0,
      totalDuration,
      fps: 0,
      speed: '0x',
      etaSeconds: 0,
      status: 'running',
    });

    await window.novacut.startExport({
      jobId: id,
      project,
      tracks,
      clips,
      assets,
      config: {
        outputPath: targetPath,
        container,
        videoCodec,
        audioCodec,
        width: outW,
        height: outH,
        fps: outFps,
        qualityMode,
        crf,
        videoBitrateKbps,
        preset,
        audioBitrateKbps,
        sampleRate,
        rangeMode: rangeMode === 'inout' && hasValidInOut ? 'inout' : 'all',
        inTime: hasValidInOut ? project.inPoint! : undefined,
        outTime: hasValidInOut ? project.outPoint! : undefined,
        gifFps: container === 'gif' ? Math.min(30, outFps || 15) : undefined,
        textOverlays,
      },
    });
  };

  const handleCancelExport = async () => {
    if (jobId) {
      await window.novacut.cancelExport(jobId);
    }
  };

  const isRunning = progress?.status === 'running';
  const isCompleted = progress?.status === 'completed';

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-4xl bg-[#1b1d22] border border-[#2f333c] rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#1f2126] border-b border-[#2f333c] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-[#262930] border border-[#2f333c] text-[#3478f6] flex items-center justify-center">
              <Download className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#f1f3f5]">{t.exportTitle}</h2>
              <p className="text-[11px] text-[#9197a3] font-mono tabular-nums">
                {formatDurationShort(totalDuration)} • {width || project.width}×{height || project.height} •{' '}
                {fps || project.fps} FPS
              </p>
            </div>
          </div>

          <button
            onClick={() => !isRunning && setExportModalOpen(false)}
            disabled={isRunning}
            className="p-1.5 rounded-md hover:bg-[#262930] text-[#9197a3] hover:text-[#f1f3f5] disabled:opacity-30 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {/* Presets Sidebar */}
          <div className="w-64 bg-[#16171a] border-r border-[#2f333c] p-3 overflow-y-auto space-y-1.5 shrink-0">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#9197a3] px-1 mb-2">
              {t.exportPresets}
            </div>
            {EXPORT_PRESETS.map((p) => (
              <button
                key={p.id}
                disabled={isRunning}
                onClick={() => applyPreset(p.id)}
                className={`w-full text-left p-2.5 rounded-md border transition cursor-pointer disabled:opacity-50 ${
                  selectedPresetId === p.id
                    ? 'bg-[#262930] border-[#3478f6] text-[#f1f3f5]'
                    : 'bg-[#1b1d22] hover:bg-[#22252c] border-[#2f333c] text-[#d1d5db]'
                }`}
              >
                <div className="text-xs font-medium">
                  {language === 'tr' ? p.nameTr : p.nameEn}
                </div>
                <div className="text-[10px] text-[#9197a3] mt-0.5">
                  {language === 'tr' ? p.subtitleTr : p.subtitleEn}
                </div>
              </button>
            ))}
          </div>

          {/* Detailed Settings */}
          <div className="flex-1 p-5 overflow-y-auto space-y-4 text-xs">
            {/* Output Path */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-[#d1d5db]">{t.outputLocation}</label>
              <div className="flex gap-2">
                <input
                  value={outputPath}
                  onChange={(e) => setOutputPath(e.target.value)}
                  placeholder={
                    language === 'tr'
                      ? 'Kayıt konumu seçin veya Gözat butonuna basın...'
                      : 'Choose output file path...'
                  }
                  disabled={isRunning}
                  className="flex-1 bg-[#121316] border border-[#2f333c] rounded-md px-3 py-2 text-xs text-[#f1f3f5] font-mono outline-none focus:border-[#3478f6]"
                />
                <button
                  onClick={handleBrowse}
                  disabled={isRunning}
                  className="px-3.5 py-2 rounded-md bg-[#262930] hover:bg-[#2f333c] text-[#f1f3f5] font-medium flex items-center gap-1.5 border border-[#3a3f4b] cursor-pointer disabled:opacity-40"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>{t.browse}</span>
                </button>
              </div>
            </div>

            {/* Format & Codecs */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-[#9197a3] block mb-1">{t.containerFormat}</label>
                <select
                  value={container}
                  disabled={isRunning}
                  onChange={(e) => handleContainerChange(e.target.value as ExportContainer)}
                  className="w-full bg-[#121316] border border-[#2f333c] rounded-md px-2.5 py-2 text-[#f1f3f5] outline-none focus:border-[#3478f6]"
                >
                  {EXPORT_CONTAINERS.map((c) => (
                    <option key={c.id} value={c.id} className="bg-[#1b1d22]">
                      {c.label}
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-[#7c8390] mt-1">
                  {language === 'tr' ? containerMeta.descriptionTr : containerMeta.descriptionEn}
                </p>
              </div>

              {!containerMeta.isAudioOnly && (
                <div>
                  <label className="text-[11px] text-[#9197a3] block mb-1">{t.videoCodec}</label>
                  <select
                    value={videoCodec}
                    disabled={isRunning}
                    onChange={(e) => {
                      setSelectedPresetId('custom');
                      setVideoCodec(e.target.value);
                    }}
                    className="w-full bg-[#121316] border border-[#2f333c] rounded-md px-2.5 py-2 text-[#f1f3f5] outline-none focus:border-[#3478f6]"
                  >
                    {availableVideoCodecs.map((vc) => (
                      <option key={vc.id} value={vc.id} className="bg-[#1b1d22]">
                        {vc.label}
                      </option>
                    ))}
                  </select>
                  {videoCodec.includes('nvenc') || videoCodec.includes('qsv') || videoCodec.includes('amf') || videoCodec.includes('videotoolbox') ? (
                    <p className="text-[10px] text-[#4ade80] mt-1 flex items-center gap-1">
                      <Zap className="w-3 h-3" /> Donanım hızlandırma aktif
                    </p>
                  ) : null}
                </div>
              )}
            </div>

            {/* Video Dimensions & Quality */}
            {!containerMeta.isAudioOnly && (
              <div className="p-3.5 rounded-lg bg-[#16171a] border border-[#2f333c] space-y-3">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#f1f3f5]">
                  <Film className="w-3.5 h-3.5 text-[#4c7cc2]" />
                  <span>Video Ayarları</span>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="text-[10px] text-[#9197a3] block mb-1">{t.resolution}</label>
                    <select
                      disabled={isRunning}
                      value={`${width}x${height}`}
                      onChange={(e) => {
                        setSelectedPresetId('custom');
                        const [w, h] = e.target.value.split('x').map(Number);
                        setWidth(w);
                        setHeight(h);
                      }}
                      className="w-full bg-[#121316] border border-[#2f333c] rounded px-2 py-1.5 text-[#f1f3f5]"
                    >
                      <option value="0x0" className="bg-[#1b1d22]">
                        Proje ({project.width}×{project.height})
                      </option>
                      <option value="3840x2160" className="bg-[#1b1d22]">4K UHD (3840×2160)</option>
                      <option value="2560x1440" className="bg-[#1b1d22]">2K QHD (2560×1440)</option>
                      <option value="1920x1080" className="bg-[#1b1d22]">Full HD (1920×1080)</option>
                      <option value="1280x720" className="bg-[#1b1d22]">HD (1280×720)</option>
                      <option value="854x480" className="bg-[#1b1d22]">SD (854×480)</option>
                      <option value="1080x1920" className="bg-[#1b1d22]">Dikey 9:16 (1080×1920)</option>
                      <option value="1080x1080" className="bg-[#1b1d22]">Kare 1:1 (1080×1080)</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] text-[#9197a3] block mb-1">{t.frameRate}</label>
                    <select
                      disabled={isRunning}
                      value={fps}
                      onChange={(e) => {
                        setSelectedPresetId('custom');
                        setFps(Number(e.target.value));
                      }}
                      className="w-full bg-[#121316] border border-[#2f333c] rounded px-2 py-1.5 text-[#f1f3f5]"
                    >
                      <option value={0} className="bg-[#1b1d22]">Proje ({project.fps} FPS)</option>
                      <option value={24} className="bg-[#1b1d22]">24 FPS (Sinema)</option>
                      <option value={25} className="bg-[#1b1d22]">25 FPS (PAL)</option>
                      <option value={30} className="bg-[#1b1d22]">30 FPS</option>
                      <option value={50} className="bg-[#1b1d22]">50 FPS</option>
                      <option value={60} className="bg-[#1b1d22]">60 FPS (Akıcı)</option>
                    </select>
                  </div>

                  {!containerMeta.isGif && (
                    <div>
                      <label className="text-[10px] text-[#9197a3] block mb-1">
                        {t.encoderSpeed}
                      </label>
                      <select
                        disabled={isRunning}
                        value={preset}
                        onChange={(e) => setPreset(e.target.value)}
                        className="w-full bg-[#121316] border border-[#2f333c] rounded px-2 py-1.5 text-[#f1f3f5]"
                      >
                        <option value="ultrafast" className="bg-[#1b1d22]">Ultra Hızlı</option>
                        <option value="veryfast" className="bg-[#1b1d22]">Çok Hızlı</option>
                        <option value="fast" className="bg-[#1b1d22]">Hızlı</option>
                        <option value="medium" className="bg-[#1b1d22]">Dengeli (Önerilen)</option>
                        <option value="slow" className="bg-[#1b1d22]">Yavaş (En İyi Sıkıştırma)</option>
                      </select>
                    </div>
                  )}
                </div>

                {!containerMeta.isGif && videoCodec !== 'prores_ks' && videoCodec !== 'ffv1' && (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <div className="flex items-center justify-between text-[10px] text-[#9197a3] mb-1">
                        <span>{t.qualityControl}</span>
                        <div className="flex bg-[#121316] p-0.5 rounded border border-[#2f333c] gap-0.5">
                          <button
                            onClick={() => setQualityMode('crf')}
                            className={`px-1.5 py-0.5 rounded cursor-pointer ${
                              qualityMode === 'crf'
                                ? 'bg-[#3478f6] text-white'
                                : 'text-[#9197a3]'
                            }`}
                          >
                            CRF
                          </button>
                          <button
                            onClick={() => setQualityMode('bitrate')}
                            className={`px-1.5 py-0.5 rounded cursor-pointer ${
                              qualityMode === 'bitrate'
                                ? 'bg-[#3478f6] text-white'
                                : 'text-[#9197a3]'
                            }`}
                          >
                            Bitrate
                          </button>
                        </div>
                      </div>

                      {qualityMode === 'crf' ? (
                        <div>
                          <input
                            type="range"
                            min={12}
                            max={34}
                            value={crf}
                            disabled={isRunning}
                            onChange={(e) => setCrf(Number(e.target.value))}
                            className="w-full"
                          />
                          <div className="flex justify-between text-[10px] text-[#9197a3] font-mono tabular-nums">
                            <span>Yüksek (12)</span>
                            <span className="text-[#f1f3f5] font-semibold">CRF {crf}</span>
                            <span>Küçük (34)</span>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={500}
                            max={120000}
                            step={500}
                            value={videoBitrateKbps}
                            disabled={isRunning}
                            onChange={(e) => setVideoBitrateKbps(Number(e.target.value))}
                            className="w-full bg-[#121316] border border-[#2f333c] rounded px-2 py-1 font-mono text-[#f1f3f5]"
                          />
                          <span className="text-[#9197a3]">kbps</span>
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="text-[10px] text-[#9197a3] block mb-1">
                        {t.exportRange}
                      </label>
                      <select
                        disabled={isRunning}
                        value={rangeMode}
                        onChange={(e) => setRangeMode(e.target.value as 'all' | 'inout')}
                        className="w-full bg-[#121316] border border-[#2f333c] rounded px-2 py-1.5 text-[#f1f3f5]"
                      >
                        <option value="all" className="bg-[#1b1d22]">{t.rangeFull}</option>
                        <option value="inout" disabled={!hasValidInOut} className="bg-[#1b1d22]">
                          {t.rangeInOut} {!hasValidInOut ? '(I/O Seçilmedi)' : ''}
                        </option>
                      </select>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Audio Export Options */}
            {!containerMeta.isGif && containerMeta.audioCodecs.length > 0 && (
              <div className="p-3.5 rounded-lg bg-[#16171a] border border-[#2f333c] space-y-2.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#f1f3f5]">
                  <Sliders className="w-3.5 h-3.5 text-[#3b8c80]" />
                  <span>Ses Ayarları</span>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="text-[10px] text-[#9197a3] block mb-1">{t.audioCodec}</label>
                    <select
                      disabled={isRunning}
                      value={audioCodec}
                      onChange={(e) => setAudioCodec(e.target.value)}
                      className="w-full bg-[#121316] border border-[#2f333c] rounded px-2 py-1.5 text-[#f1f3f5]"
                    >
                      {containerMeta.audioCodecs.map((ac) => (
                        <option key={ac.id} value={ac.id} className="bg-[#1b1d22]">
                          {ac.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] text-[#9197a3] block mb-1">{t.audioBitrate}</label>
                    <select
                      disabled={isRunning || audioCodec === 'pcm_s16le' || audioCodec === 'flac'}
                      value={audioBitrateKbps}
                      onChange={(e) => setAudioBitrateKbps(Number(e.target.value))}
                      className="w-full bg-[#121316] border border-[#2f333c] rounded px-2 py-1.5 text-[#f1f3f5]"
                    >
                      <option value={128} className="bg-[#1b1d22]">128 kbps</option>
                      <option value={192} className="bg-[#1b1d22]">192 kbps</option>
                      <option value={256} className="bg-[#1b1d22]">256 kbps</option>
                      <option value={320} className="bg-[#1b1d22]">320 kbps</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] text-[#9197a3] block mb-1">{t.sampleRate}</label>
                    <select
                      disabled={isRunning}
                      value={sampleRate}
                      onChange={(e) => setSampleRate(Number(e.target.value))}
                      className="w-full bg-[#121316] border border-[#2f333c] rounded px-2 py-1.5 text-[#f1f3f5]"
                    >
                      <option value={44100} className="bg-[#1b1d22]">44.1 kHz</option>
                      <option value={48000} className="bg-[#1b1d22]">48.0 kHz</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* Live Progress / Result Box */}
            {progress && (
              <div className="p-4 rounded-lg bg-[#121316] border border-[#2f333c] space-y-2.5">
                {progress.status === 'running' && (
                  <>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#f1f3f5]">
                        {language === 'tr' ? 'Dışa aktarılıyor...' : 'Rendering...'} ({progress.percent}%)
                      </span>
                      <span className="font-mono tabular-nums text-[#9197a3]">
                        {progress.fps > 0 ? `${progress.fps.toFixed(1)} fps • ` : ''}
                        {progress.speed} • ETA {progress.etaSeconds}s
                      </span>
                    </div>
                    <div className="h-2 bg-[#262930] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#3478f6] transition-all duration-200"
                        style={{ width: `${progress.percent}%` }}
                      />
                    </div>
                  </>
                )}

                {isCompleted && (
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-[#4ade80]">
                      <CheckCircle2 className="w-5 h-5 shrink-0" />
                      <div>
                        <div className="font-semibold text-xs">{t.exportCompleted}</div>
                        <div className="text-[10px] text-[#9197a3] font-mono truncate max-w-md">
                          {progress.outputPath}
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button
                        onClick={() => progress.outputPath && window.novacut.showInFolder(progress.outputPath)}
                        className="px-3 py-1.5 rounded-md bg-[#262930] hover:bg-[#2f333c] text-xs text-[#f1f3f5] flex items-center gap-1 cursor-pointer"
                      >
                        <FolderOpen className="w-3.5 h-3.5" /> {t.openFolder}
                      </button>
                      <button
                        onClick={() => progress.outputPath && window.novacut.openOutputPath(progress.outputPath)}
                        className="px-3 py-1.5 rounded-md bg-[#3478f6] hover:bg-[#4686f7] text-xs text-white flex items-center gap-1 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" /> {language === 'tr' ? 'Aç' : 'Open'}
                      </button>
                    </div>
                  </div>
                )}

                {progress.status === 'error' && (
                  <div className="text-xs text-[#ef4444] font-mono whitespace-pre-wrap break-all">
                    {progress.error}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-[#1f2126] border-t border-[#2f333c] flex items-center justify-end gap-2">
          {isRunning ? (
            <button
              onClick={handleCancelExport}
              className="px-4 py-1.5 rounded-md bg-[#ef4444] hover:bg-[#dc2626] text-white text-xs font-semibold cursor-pointer"
            >
              {t.cancelExport}
            </button>
          ) : (
            <>
              <button
                onClick={() => setExportModalOpen(false)}
                className="px-4 py-1.5 rounded-md bg-[#262930] hover:bg-[#2f333c] text-[#f1f3f5] text-xs font-medium cursor-pointer"
              >
                {t.close}
              </button>
              <button
                onClick={handleStartExport}
                className="px-5 py-1.5 rounded-md bg-[#3478f6] hover:bg-[#4686f7] text-white text-xs font-semibold flex items-center gap-2 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t.startExport}</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
