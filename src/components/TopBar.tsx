import React, { useEffect, useState } from 'react';
import {
  Download,
  FilePlus,
  FolderOpen,
  Keyboard,
  Languages,
  Maximize2,
  Minimize2,
  Redo2,
  Save,
  Undo2,
  X,
} from 'lucide-react';
import { useEditorStore } from '../store/editorStore';
import { TRANSLATIONS } from '../shared/i18n';
import { CANVAS_PRESETS } from '../shared/presets';
import { formatTimecode } from '../utils/time';
import { AppLogo } from './AppLogo';

interface TopBarProps {
  onImportClick: () => void;
}

export const TopBar: React.FC<TopBarProps> = () => {
  const {
    language,
    setLanguage,
    project,
    playhead,
    isPlaying,
    updateProject,
    projectFilePath,
    setProjectFilePath,
    tracks,
    clips,
    assets,
    past,
    future,
    undo,
    redo,
    newProject,
    loadSavedProject,
    setExportModalOpen,
    setShortcutsModalOpen,
    showToast,
  } = useEditorStore();

  const t = TRANSLATIONS[language];
  const [isMaximized, setIsMaximized] = useState(true);
  const isMac = window.novacut?.platform === 'darwin';

  useEffect(() => {
    window.novacut?.isMaximized().then(setIsMaximized).catch(() => {});
    const unsub = window.novacut?.onMaximizedChanged(setIsMaximized);
    return () => unsub?.();
  }, []);

  const handleSave = async () => {
    let target = projectFilePath;
    if (!target) {
      target = await window.novacut.chooseSaveProjectPath(project.name || 'proje');
      if (!target) return;
      setProjectFilePath(target);
    }
    await window.novacut.writeProjectFile(target, {
      version: 1,
      settings: project,
      tracks,
      clips,
      assets,
    });
    showToast(
      language === 'tr' ? `Proje kaydedildi: ${target.split(/[\\/]/).pop()}` : 'Project saved.',
      'success'
    );
  };

  const handleOpen = async () => {
    const filePath = await window.novacut.chooseOpenProjectPath();
    if (!filePath) return;
    try {
      const saved = await window.novacut.readProjectFile(filePath);
      loadSavedProject(saved, filePath);
      showToast(language === 'tr' ? 'Proje yüklendi.' : 'Project loaded.', 'success');
    } catch (err: any) {
      showToast(err?.message || 'Proje açılamadı', 'error');
    }
  };

  const currentCanvasId =
    CANVAS_PRESETS.find((p) => p.width === project.width && p.height === project.height)?.id ||
    'custom';

  return (
    <header
      className={`h-11 bg-[#1e2128] border-b border-[#2e323d] flex items-center justify-between px-3 select-none shrink-0 ${
        isMac ? 'pl-20' : ''
      }`}
      style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
    >
      {/* Left: Brand, File Controls & History */}
      <div
        className="flex items-center gap-2"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        <div className="flex items-center gap-2 pr-2.5 border-r border-[#2e323d]">
          <AppLogo className="w-6 h-6 shrink-0" />
          <span className="font-semibold text-[13px] tracking-tight text-[#f1f3f5]">
            {t.appTitle}
          </span>
        </div>

        <input
          value={project.name}
          onChange={(e) => updateProject({ name: e.target.value }, false)}
          className="bg-[#111317] hover:bg-[#15171c] focus:bg-[#0b0c0f] text-xs font-medium text-[#f1f3f5] px-2.5 py-1 rounded-md border border-[#2e323d] focus:border-[#2563eb] outline-none w-36 transition"
          title={project.name}
        />

        {/* Segmented File Buttons */}
        <div className="flex items-center bg-[#111317] p-0.5 rounded-md border border-[#2e323d]">
          <button
            onClick={() => newProject()}
            className="p-1.5 rounded hover:bg-[#242833] text-[#9197a3] hover:text-[#f1f3f5] transition cursor-pointer"
            title={t.newProject}
          >
            <FilePlus className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleOpen}
            className="p-1.5 rounded hover:bg-[#242833] text-[#9197a3] hover:text-[#f1f3f5] transition cursor-pointer"
            title={t.openProject}
          >
            <FolderOpen className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleSave}
            className="p-1.5 rounded hover:bg-[#242833] text-[#9197a3] hover:text-[#f1f3f5] transition cursor-pointer"
            title={`${t.saveProject} (Ctrl+S)`}
          >
            <Save className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Segmented Undo / Redo */}
        <div className="flex items-center bg-[#111317] p-0.5 rounded-md border border-[#2e323d]">
          <button
            onClick={undo}
            disabled={past.length === 0}
            className="p-1.5 rounded hover:bg-[#242833] text-[#f1f3f5] disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
            title={`${t.undo} (Ctrl+Z)`}
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={redo}
            disabled={future.length === 0}
            className="p-1.5 rounded hover:bg-[#242833] text-[#f1f3f5] disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
            title={`${t.redo} (Ctrl+Y)`}
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Center: V2 Final Cut LCD Timecode HUD & Sequence Telemetry */}
      <div
        className="fcp-lcd px-3 py-1 rounded-md border border-[#363c4a] flex items-center gap-3"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        <span className="font-mono text-[13px] font-bold tracking-wider text-[#38bdf8] tabular-nums">
          {formatTimecode(playhead, project.fps)}
        </span>

        {/* Live Audio Activity LEDs */}
        <div className="flex items-end gap-0.5 h-3.5 px-1 border-x border-[#2e323d]">
          <span className={`w-1 rounded-xs transition-all ${isPlaying ? 'h-3 bg-emerald-400' : 'h-1.5 bg-emerald-500/40'}`} />
          <span className={`w-1 rounded-xs transition-all ${isPlaying ? 'h-3.5 bg-emerald-400' : 'h-2 bg-emerald-500/40'}`} />
          <span className={`w-1 rounded-xs transition-all ${isPlaying ? 'h-2.5 bg-sky-400' : 'h-1 bg-emerald-500/40'}`} />
        </div>

        <select
          value={currentCanvasId}
          onChange={(e) => {
            const preset = CANVAS_PRESETS.find((p) => p.id === e.target.value);
            if (preset) updateProject({ width: preset.width, height: preset.height });
          }}
          className="bg-transparent text-[11px] text-[#d1d5db] rounded px-1 py-0.5 outline-none hover:bg-[#242833] cursor-pointer"
          title={t.canvasSize}
        >
          {CANVAS_PRESETS.map((p) => (
            <option key={p.id} value={p.id} className="bg-[#1a1c22] text-[#f1f3f5]">
              {language === 'tr' ? p.labelTr : p.labelEn}
            </option>
          ))}
          {currentCanvasId === 'custom' && (
            <option value="custom" className="bg-[#1a1c22] text-[#f1f3f5]">
              {project.width}×{project.height}
            </option>
          )}
        </select>

        <select
          value={project.fps}
          onChange={(e) => updateProject({ fps: Number(e.target.value) })}
          className="bg-transparent text-[11px] text-[#9197a3] font-mono tabular-nums rounded px-1 py-0.5 outline-none hover:bg-[#242833] cursor-pointer"
          title={t.frameRate}
        >
          {[24, 25, 30, 50, 60].map((f) => (
            <option key={f} value={f} className="bg-[#1a1c22] text-[#f1f3f5]">
              {f}P
            </option>
          ))}
        </select>
      </div>

      {/* Right: Shortcuts, Language, Export, Window Controls */}
      <div
        className="flex items-center gap-2"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        <button
          onClick={() => setShortcutsModalOpen(true)}
          className="p-1.5 rounded-md bg-[#111317] hover:bg-[#242833] border border-[#2e323d] text-[#9197a3] hover:text-[#f1f3f5] transition cursor-pointer"
          title={t.shortcutsTitle}
        >
          <Keyboard className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={() => setLanguage(language === 'tr' ? 'en' : 'tr')}
          className="flex items-center gap-1 px-2 py-1 rounded-md bg-[#111317] hover:bg-[#242833] text-xs font-medium text-[#f1f3f5] border border-[#2e323d] transition cursor-pointer"
          title="Dil / Language"
        >
          <Languages className="w-3.5 h-3.5 text-[#9197a3]" />
          <span>{language.toUpperCase()}</span>
        </button>

        <button
          onClick={() => setExportModalOpen(true)}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-[#2563eb] hover:bg-[#3b82f6] text-white text-xs font-semibold shadow-sm transition cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{t.export}</span>
        </button>

        {!isMac && (
          <div className="flex items-center ml-1 border-l border-[#2e323d] pl-1.5 gap-0.5">
            <button
              onClick={() => window.novacut?.minimizeWindow()}
              className="w-7 h-7 flex items-center justify-center rounded hover:bg-[#242833] text-[#9197a3] hover:text-[#f1f3f5] transition cursor-pointer"
            >
              <Minimize2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => window.novacut?.maximizeWindow()}
              className="w-7 h-7 flex items-center justify-center rounded hover:bg-[#242833] text-[#9197a3] hover:text-[#f1f3f5] transition cursor-pointer"
              title={isMaximized ? 'Restore' : 'Maximize'}
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => window.novacut?.closeWindow()}
              className="w-7 h-7 flex items-center justify-center rounded hover:bg-[#ef4444] text-[#9197a3] hover:text-white transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
};
