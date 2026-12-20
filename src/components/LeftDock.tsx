import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Film,
  FolderUp,
  Image as ImageIcon,
  Music,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Type,
  Volume2,
} from 'lucide-react';
import { LeftTab, useEditorStore } from '../store/editorStore';
import { TRANSLATIONS } from '../shared/i18n';
import { EFFECT_PRESETS, TEXT_PRESETS, TRANSITION_OPTIONS } from '../shared/presets';
import { MediaAsset, MediaType } from '../shared/types';
import { formatBytes, formatDurationShort } from '../utils/time';

interface LeftDockProps {
  onImportPaths: (paths: string[]) => Promise<void>;
  onOpenImportDialog: () => Promise<void>;
}

export const LeftDock: React.FC<LeftDockProps> = ({ onImportPaths, onOpenImportDialog }) => {
  const {
    language,
    leftTab,
    setLeftTab,
    assets,
    removeAsset,
    addClipFromAsset,
    addTextClip,
    selectedClipId,
    clips,
    updateClipEffects,
    updateClip,
    detachAudio,
    playhead,
    showToast,
  } = useEditorStore();

  const t = TRANSLATIONS[language];
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | MediaType>('all');
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [assetMenu, setAssetMenu] = useState<{ x: number; y: number; asset: MediaAsset } | null>(null);

  useEffect(() => {
    const close = () => setAssetMenu(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, []);

  const selectedClip = useMemo(
    () => clips.find((c) => c.id === selectedClipId) || null,
    [clips, selectedClipId]
  );

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((a) => {
      if (typeFilter !== 'all' && a.type !== typeFilter) return false;
      if (q && !a.name.toLowerCase().includes(q) && !a.extension.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [assets, search, typeFilter]);

  const tabs: { id: LeftTab; label: string; icon: React.ReactNode }[] = [
    { id: 'media', label: t.tabMedia, icon: <Film className="w-3.5 h-3.5" /> },
    { id: 'effects', label: t.tabEffects, icon: <Sparkles className="w-3.5 h-3.5" /> },
    { id: 'transitions', label: t.tabTransitions, icon: <ArrowRightLeft className="w-3.5 h-3.5" /> },
    { id: 'text', label: t.tabText, icon: <Type className="w-3.5 h-3.5" /> },
    { id: 'audio', label: t.tabAudio, icon: <Volume2 className="w-3.5 h-3.5" /> },
  ];

  const handleFileDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFiles(false);
    const files = Array.from(e.dataTransfer.files || []);
    if (files.length === 0) return;
    const paths = files.map((f) => window.novacut.getPathForFile(f)).filter(Boolean);
    if (paths.length > 0) {
      await onImportPaths(paths);
    }
  };

  const applyEffectPreset = (presetId: string) => {
    const preset = EFFECT_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    if (!selectedClip || selectedClip.kind === 'audio' || selectedClip.kind === 'text') {
      showToast(
        language === 'tr'
          ? 'Efekt uygulamak için zaman çizelgesinden bir video veya görsel klip seçin.'
          : 'Select a video or image clip on the timeline first.',
        'info'
      );
      return;
    }
    updateClipEffects(selectedClip.id, {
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
      ...preset.effects,
      presetId: preset.id,
    });
  };

  const renderAssetBadge = (asset: MediaAsset) => {
    if (asset.proxyStatus === 'generating') {
      return (
        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#2b2618] text-[#f59e0b] border border-[#4a3e1f] font-mono">
          Proxy {asset.proxyProgress || 0}%
        </span>
      );
    }
    if (asset.proxyStatus === 'pending') {
      return (
        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#2b2618] text-[#f59e0b]">
          {t.proxyGenerating}
        </span>
      );
    }
    return (
      <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#262930] text-[#b4bac4] uppercase font-mono">
        {asset.extension}
      </span>
    );
  };

  return (
    <aside className="w-[300px] bg-[#1a1c22] border-r border-[#2e323d] flex flex-col shrink-0 overflow-hidden">
      {/* V2 Final Cut Event Library Header & Segmented Browser Tabs */}
      <div className="p-2 border-b border-[#2e323d] bg-[#1e2128] space-y-1.5">
        <div className="flex items-center justify-between px-1 text-[10px] font-semibold uppercase tracking-wider text-[#9197a3]">
          <span>{language === 'tr' ? 'Kütüphane • Medya' : 'Libraries • Events'}</span>
          <span className="text-[#38bdf8] font-mono tabular-nums">{assets.length}</span>
        </div>
        <div className="grid grid-cols-5 bg-[#111317] p-0.5 rounded-md border border-[#2e323d] gap-0.5">
          {tabs.map((tab) => {
            const active = leftTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setLeftTab(tab.id)}
                className={`py-1.5 px-1 rounded flex flex-col items-center justify-center gap-0.5 transition cursor-pointer ${
                  active
                    ? 'bg-[#2563eb] text-white font-semibold'
                    : 'text-[#9197a3] hover:text-[#f1f3f5]'
                }`}
              >
                {tab.icon}
                <span className="text-[10px] leading-none">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Browser Content */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
        {leftTab === 'media' && (
          <div
            className="flex-1 flex flex-col min-h-0 p-2.5 gap-2"
            onDragOver={(e) => {
              if (e.dataTransfer.types.includes('Files')) {
                e.preventDefault();
                setIsDraggingFiles(true);
              }
            }}
            onDragLeave={() => setIsDraggingFiles(false)}
            onDrop={handleFileDrop}
          >
            <button
              onClick={onOpenImportDialog}
              className="w-full py-1.5 px-3 rounded-md bg-[#262930] hover:bg-[#2f333c] text-[#f1f3f5] border border-[#3a3f4b] flex items-center justify-center gap-2 text-xs font-medium transition cursor-pointer"
            >
              <FolderUp className="w-3.5 h-3.5 text-[#3478f6]" />
              <span>{t.importMedia}</span>
            </button>

            <div className="flex items-center gap-1.5 bg-[#121316] border border-[#2f333c] focus-within:border-[#3478f6] rounded-md px-2 py-1">
              <Search className="w-3.5 h-3.5 text-[#6b7280] shrink-0" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.searchMedia}
                className="bg-transparent text-xs text-[#f1f3f5] outline-none w-full placeholder:text-[#6b7280]"
              />
            </div>

            <div className="grid grid-cols-4 bg-[#121316] p-0.5 rounded-md border border-[#2f333c] gap-0.5">
              {(
                [
                  ['all', t.filterAll],
                  ['video', t.filterVideo],
                  ['audio', t.filterAudio],
                  ['image', t.filterImage],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setTypeFilter(id)}
                  className={`py-1 rounded text-[11px] font-medium transition cursor-pointer ${
                    typeFilter === id
                      ? 'bg-[#2b2e36] text-[#f1f3f5]'
                      : 'text-[#9197a3] hover:text-[#f1f3f5]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div
              className={`flex-1 overflow-y-auto pr-0.5 space-y-1.5 rounded-md transition ${
                isDraggingFiles ? 'ring-1 ring-[#3478f6] bg-[#3478f6]/10' : ''
              }`}
            >
              {filteredAssets.length === 0 ? (
                <div
                  onClick={onOpenImportDialog}
                  className="h-full min-h-44 border border-dashed border-[#2f333c] hover:border-[#4b5160] bg-[#16171a] rounded-md flex flex-col items-center justify-center text-center p-4 cursor-pointer transition"
                >
                  <FolderUp className="w-7 h-7 text-[#6b7280] mb-2" />
                  <p className="text-xs font-medium text-[#d1d5db]">{t.dropMediaHint}</p>
                  <p className="text-[10px] text-[#7c8390] mt-1.5 leading-relaxed">
                    {t.allFormatsHint}
                  </p>
                </div>
              ) : (
                filteredAssets.map((asset) => (
                  <div
                    key={asset.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/novacut-asset', asset.id);
                      e.dataTransfer.effectAllowed = 'copy';
                    }}
                    onDoubleClick={() => addClipFromAsset(asset)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setAssetMenu({ x: e.clientX, y: e.clientY, asset });
                    }}
                    className="group bg-[#111317] hover:bg-[#181b22] border border-[#2e323d] hover:border-[#2563eb] rounded-md overflow-hidden transition cursor-grab active:cursor-grabbing"
                  >
                    <div className="flex gap-2 p-2 items-center">
                      <div className="w-20 h-11 rounded bg-[#0b0c0f] shrink-0 overflow-hidden relative flex items-center justify-center border border-[#2e323d]">
                        {asset.thumbnailUrl ? (
                          <>
                            <img
                              src={asset.thumbnailUrl}
                              alt={asset.name}
                              className="w-full h-full object-cover"
                              draggable={false}
                            />
                            {/* Skimmer vertical bar indicator on hover */}
                            <div className="absolute inset-y-0 left-1/2 w-0.5 bg-red-500 opacity-0 group-hover:opacity-100 transition pointer-events-none" />
                          </>
                        ) : asset.type === 'audio' ? (
                          <Music className="w-4 h-4 text-[#22c55e]" />
                        ) : (
                          <ImageIcon className="w-4 h-4 text-[#38bdf8]" />
                        )}
                        <span className="absolute bottom-0.5 right-0.5 bg-black/85 text-[9px] font-mono tabular-nums text-[#f1f3f5] px-1 rounded">
                          {formatDurationShort(asset.duration)}
                        </span>
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-[#f1f3f5] truncate" title={asset.name}>
                          {asset.name}
                        </p>
                        <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                          {renderAssetBadge(asset)}
                          {asset.width > 0 && (
                            <span className="text-[10px] text-[#9197a3] font-mono tabular-nums">
                              {asset.width}×{asset.height}
                            </span>
                          )}
                          <span className="text-[10px] text-[#6f7682]">
                            {formatBytes(asset.fileSize)}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-col gap-1 shrink-0">
                        <button
                          onClick={() => addClipFromAsset(asset)}
                          className="p-1 rounded bg-[#262930] hover:bg-[#3478f6] text-[#d1d5db] hover:text-white transition cursor-pointer"
                          title={t.addToTimeline}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => removeAsset(asset.id)}
                          className="p-1 rounded bg-[#262930] hover:bg-[#ef4444] text-[#9197a3] hover:text-white opacity-0 group-hover:opacity-100 transition cursor-pointer"
                          title={t.deleteClip}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    {asset.proxyStatus === 'generating' && (
                      <div className="h-0.5 bg-[#2f333c] w-full">
                        <div
                          className="h-full bg-[#f59e0b] transition-all"
                          style={{ width: `${asset.proxyProgress || 5}%` }}
                        />
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {leftTab === 'effects' && (
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            <p className="text-[11px] text-[#9197a3] mb-2">
              {language === 'tr'
                ? 'Seçili video veya görsel klibe renk/efekt şablonu uygulayın:'
                : 'Click a color/FX preset to apply to the selected clip:'}
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {EFFECT_PRESETS.map((preset) => {
                const isActive = selectedClip?.effects.presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    onClick={() => applyEffectPreset(preset.id)}
                    className={`text-left p-2 rounded-md border transition cursor-pointer ${
                      isActive
                        ? 'bg-[#262930] border-[#3478f6] text-[#f1f3f5]'
                        : 'bg-[#16171a] hover:bg-[#22252c] border-[#2f333c] text-[#d1d5db]'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className="w-3 h-3 rounded-sm shrink-0 border border-white/15"
                        style={{ backgroundColor: preset.badgeColor }}
                      />
                      <span className="text-[11px] font-medium leading-tight truncate">
                        {language === 'tr' ? preset.nameTr : preset.nameEn}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {leftTab === 'transitions' && (
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            <p className="text-[11px] text-[#9197a3] mb-2">
              {language === 'tr'
                ? 'Seçili klibin girişine veya çıkışına geçiş efekti ekleyin:'
                : 'Apply an entrance or exit transition to the selected clip:'}
            </p>
            {TRANSITION_OPTIONS.map((tr) => (
              <div
                key={tr.id}
                className="bg-[#16171a] border border-[#2f333c] rounded-md p-2.5 space-y-2"
              >
                <div>
                  <div className="text-xs font-medium text-[#f1f3f5]">
                    {language === 'tr' ? tr.nameTr : tr.nameEn}
                  </div>
                  <div className="text-[10px] text-[#9197a3]">
                    {language === 'tr' ? tr.descriptionTr : tr.descriptionEn}
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => {
                      if (!selectedClip) return;
                      updateClip(selectedClip.id, { transitionIn: tr.id });
                    }}
                    disabled={!selectedClip}
                    className={`flex-1 py-1 text-[11px] rounded font-medium border transition cursor-pointer disabled:opacity-35 ${
                      selectedClip?.transitionIn === tr.id
                        ? 'bg-[#3478f6] text-white border-[#3478f6]'
                        : 'bg-[#1f2126] hover:bg-[#262930] text-[#d1d5db] border-[#2f333c]'
                    }`}
                  >
                    {language === 'tr' ? 'Giriş (In)' : 'Set In'}
                  </button>
                  <button
                    onClick={() => {
                      if (!selectedClip) return;
                      updateClip(selectedClip.id, { transitionOut: tr.id });
                    }}
                    disabled={!selectedClip}
                    className={`flex-1 py-1 text-[11px] rounded font-medium border transition cursor-pointer disabled:opacity-35 ${
                      selectedClip?.transitionOut === tr.id
                        ? 'bg-[#3478f6] text-white border-[#3478f6]'
                        : 'bg-[#1f2126] hover:bg-[#262930] text-[#d1d5db] border-[#2f333c]'
                    }`}
                  >
                    {language === 'tr' ? 'Çıkış (Out)' : 'Set Out'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {leftTab === 'text' && (
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            <p className="text-[11px] text-[#9197a3]">
              {language === 'tr'
                ? 'İmleç konumuna düzenlenebilir başlık veya altyazı ekleyin:'
                : 'Insert an editable title or subtitle at playhead:'}
            </p>
            {TEXT_PRESETS.map((preset) => (
              <button
                key={preset.id}
                onClick={() => addTextClip(preset)}
                className="w-full text-left bg-[#16171a] hover:bg-[#22252c] border border-[#2f333c] hover:border-[#4b5160] rounded-md p-2.5 transition cursor-pointer group"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-medium text-[#f1f3f5]">
                    {language === 'tr' ? preset.nameTr : preset.nameEn}
                  </span>
                  <span className="p-1 rounded bg-[#262930] text-[#9197a3] group-hover:bg-[#3478f6] group-hover:text-white transition">
                    <Plus className="w-3 h-3" />
                  </span>
                </div>
                <div
                  className="py-1.5 px-2 rounded bg-[#0f1012] border border-[#262930] text-center truncate text-xs"
                  style={{
                    color: preset.style.color,
                    fontWeight: preset.style.bold ? 700 : 400,
                    backgroundColor:
                      preset.style.backgroundOpacity > 0 ? preset.style.backgroundColor : '#0f1012',
                  }}
                >
                  {preset.style.text}
                </div>
              </button>
            ))}
          </div>
        )}

        {leftTab === 'audio' && (
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            <p className="text-[11px] text-[#9197a3]">
              {language === 'tr'
                ? 'Seçili video veya ses klibi için ses araçları:'
                : 'Quick audio tools for selected clip:'}
            </p>

            {!selectedClip || selectedClip.kind === 'image' || selectedClip.kind === 'text' ? (
              <div className="p-4 rounded-md bg-[#16171a] border border-[#2f333c] text-xs text-[#9197a3] text-center">
                {language === 'tr'
                  ? 'Ses ayarları için bir video veya ses klibi seçin.'
                  : 'Select a video or audio clip first.'}
              </div>
            ) : (
              <div className="space-y-1.5">
                {selectedClip.kind === 'video' && (
                  <button
                    onClick={() => detachAudio(selectedClip.id)}
                    className="w-full py-2 px-3 rounded-md bg-[#275b53] hover:bg-[#317066] text-white border border-[#3b8c80] text-xs font-medium transition cursor-pointer"
                  >
                    {t.detachAudio}
                  </button>
                )}

                <button
                  onClick={() =>
                    updateClip(selectedClip.id, {
                      audioFadeIn: 1.0,
                      audioFadeOut: 1.0,
                    })
                  }
                  className="w-full py-2 px-3 rounded-md bg-[#16171a] hover:bg-[#22252c] border border-[#2f333c] text-xs text-[#f1f3f5] text-left transition cursor-pointer"
                >
                  {language === 'tr' ? 'Yumuşak Giriş / Çıkış (1.0 sn)' : 'Smooth Fade In/Out (1.0s)'}
                </button>

                <button
                  onClick={() => updateClip(selectedClip.id, { volume: 0.25, muted: false })}
                  className="w-full py-2 px-3 rounded-md bg-[#16171a] hover:bg-[#22252c] border border-[#2f333c] text-xs text-[#f1f3f5] text-left transition cursor-pointer"
                >
                  {language === 'tr' ? 'Arka Plan Müziği Seviyesi (%25)' : 'Background Music Level (25%)'}
                </button>

                <button
                  onClick={() => updateClip(selectedClip.id, { volume: 1.5, muted: false })}
                  className="w-full py-2 px-3 rounded-md bg-[#16171a] hover:bg-[#22252c] border border-[#2f333c] text-xs text-[#f1f3f5] text-left transition cursor-pointer"
                >
                  {language === 'tr' ? 'Sesi Güçlendir (%150)' : 'Boost Volume (150%)'}
                </button>

                <button
                  onClick={() => updateClip(selectedClip.id, { muted: !selectedClip.muted })}
                  className="w-full py-2 px-3 rounded-md bg-[#16171a] hover:bg-[#22252c] border border-[#2f333c] text-xs text-[#f1f3f5] text-left transition cursor-pointer"
                >
                  {selectedClip.muted
                    ? language === 'tr'
                      ? 'Klip Sesini Aç'
                      : 'Unmute Clip'
                    : language === 'tr'
                      ? 'Klibi Sessize Al'
                      : 'Mute Clip'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right-Click Media Asset Context Menu */}
      {assetMenu && (
        <div
          className="fixed z-50 w-52 bg-[#1e2128] border border-[#383d48] rounded-md shadow-2xl py-1 text-xs text-[#f1f3f5]"
          style={{
            left: Math.min(window.innerWidth - 220, assetMenu.x),
            top: Math.min(window.innerHeight - 160, assetMenu.y),
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => {
              addClipFromAsset(assetMenu.asset);
              setAssetMenu(null);
            }}
            className="w-full px-3 py-1.5 text-left hover:bg-[#2563eb] hover:text-white cursor-pointer"
          >
            {language === 'tr' ? 'Zaman Çizelgesine Ekle' : 'Add to Timeline'}
          </button>
          <button
            onClick={() => {
              addClipFromAsset(assetMenu.asset, undefined, playhead);
              setAssetMenu(null);
            }}
            className="w-full px-3 py-1.5 text-left hover:bg-[#2563eb] hover:text-white cursor-pointer"
          >
            {language === 'tr' ? 'Oynatma İmlecine Ekle' : 'Insert at Playhead'}
          </button>
          <div className="my-1 border-t border-[#2e323d]" />
          <button
            onClick={() => {
              removeAsset(assetMenu.asset.id);
              setAssetMenu(null);
            }}
            className="w-full px-3 py-1.5 text-left hover:bg-[#ef4444] text-[#fca5a5] hover:text-white cursor-pointer"
          >
            {language === 'tr' ? 'Kütüphaneden Kaldır' : 'Remove from Library'}
          </button>
        </div>
      )}
    </aside>
  );
};
