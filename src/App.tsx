import React, { useCallback, useEffect } from 'react';
import { TopBar } from './components/TopBar';
import { LeftDock } from './components/LeftDock';
import { PreviewMonitor } from './components/PreviewMonitor';
import { InspectorPanel } from './components/InspectorPanel';
import { Timeline } from './components/Timeline';
import { ExportModal } from './components/ExportModal';
import { ShortcutsModal } from './components/ShortcutsModal';
import { useEditorStore } from './store/editorStore';

export const App: React.FC = () => {
  const {
    language,
    setCapabilities,
    addAssets,
    addClipFromAsset,
    updateAssetProxy,
    showToast,
    toast,
  } = useEditorStore();

  useEffect(() => {
    window.novacut?.getCapabilities().then(setCapabilities).catch(() => {});
    const unsubProxy = window.novacut?.onProxyUpdate((payload) => {
      updateAssetProxy(payload);
    });
    return () => unsubProxy?.();
  }, [setCapabilities, updateAssetProxy]);

  const handleImportPaths = useCallback(
    async (paths: string[]) => {
      if (!paths || paths.length === 0) return;
      showToast(
        language === 'tr'
          ? `${paths.length} dosya analiz ediliyor...`
          : `Analyzing ${paths.length} file(s)...`,
        'info'
      );
      const res = await window.novacut.importMediaPaths(paths);
      if (res.imported.length > 0) {
        const hadNoClips = useEditorStore.getState().clips.length === 0;
        addAssets(res.imported);
        // Auto-place first imported clip if timeline is empty for instant frictionless editing
        if (hadNoClips && res.imported.length === 1) {
          addClipFromAsset(res.imported[0], undefined, 0);
        }
        showToast(
          language === 'tr'
            ? `${res.imported.length} medya başarıyla eklendi.`
            : `Imported ${res.imported.length} file(s).`,
          'success'
        );
      }
      if (res.errors.length > 0) {
        showToast(
          `${res.errors[0].path.split(/[\\/]/).pop()}: ${res.errors[0].error}`,
          'error'
        );
      }
    },
    [addAssets, addClipFromAsset, language, showToast]
  );

  const handleOpenImportDialog = useCallback(async () => {
    const paths = await window.novacut.openMediaDialog();
    if (paths.length > 0) {
      await handleImportPaths(paths);
    }
  }, [handleImportPaths]);

  // Global NLE Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (isEditingInput) return;

      const s = useEditorStore.getState();

      if (e.ctrlKey || e.metaKey) {
        const k = e.key.toLowerCase();
        if (k === 'z' && !e.shiftKey) {
          e.preventDefault();
          s.undo();
          return;
        }
        if (k === 'y' || (k === 'z' && e.shiftKey)) {
          e.preventDefault();
          s.redo();
          return;
        }
        if (k === 'b') {
          e.preventDefault();
          s.splitAtPlayhead();
          return;
        }
        if (k === 'c' && s.selectedClipId) {
          e.preventDefault();
          s.copySelectedClip();
          s.showToast(s.language === 'tr' ? 'Klip kopyalandı.' : 'Clip copied.', 'info');
          return;
        }
        if (k === 'v') {
          e.preventDefault();
          if (e.altKey && s.selectedClipId) {
            s.pasteClipEffects(s.selectedClipId);
          } else {
            s.pasteClipAtPlayhead();
          }
          return;
        }
        if (k === 'd' && s.selectedClipId) {
          e.preventDefault();
          s.duplicateClip(s.selectedClipId);
          return;
        }
        if (k === 'm' || k === 'e') {
          e.preventDefault();
          s.setExportModalOpen(true);
          return;
        }
        if (k === '/') {
          e.preventDefault();
          s.setShortcutsModalOpen(!s.shortcutsModalOpen);
          return;
        }
        if (k === 'i') {
          e.preventDefault();
          void handleOpenImportDialog();
          return;
        }
        if (k === 's') {
          e.preventDefault();
          (async () => {
            let targetPath = s.projectFilePath;
            if (!targetPath) {
              targetPath = await window.novacut.chooseSaveProjectPath(s.project.name || 'proje');
              if (!targetPath) return;
              s.setProjectFilePath(targetPath);
            }
            await window.novacut.writeProjectFile(targetPath, {
              version: 1,
              settings: s.project,
              tracks: s.tracks,
              clips: s.clips,
              assets: s.assets,
            });
            s.showToast(
              s.language === 'tr' ? 'Proje kaydedildi.' : 'Project saved.',
              'success'
            );
          })();
          return;
        }
        return;
      }

      if (e.altKey) {
        const ak = e.key.toLowerCase();
        if (ak === 'x') {
          e.preventDefault();
          s.updateProject({ inPoint: null, outPoint: null }, false);
          return;
        }
        if (ak === 'i') {
          e.preventDefault();
          s.updateProject({ inPoint: null }, false);
          return;
        }
        if (ak === 'o') {
          e.preventDefault();
          s.updateProject({ outPoint: null }, false);
          return;
        }
      }

      switch (e.key) {
        case ' ':
        case 'k':
        case 'K': {
          e.preventDefault();
          const endT = s.getTimelineDuration();
          if (!s.isPlaying && endT > 0 && s.playhead >= endT - 0.03) {
            s.setPlayhead(0);
          }
          s.setIsPlaying(!s.isPlaying);
          break;
        }
        case 'j':
        case 'J':
          s.setPlaybackRate(0.5);
          s.setIsPlaying(true);
          break;
        case 'l':
        case 'L':
          s.setPlaybackRate(s.playbackRate === 1 ? 2 : s.playbackRate === 2 ? 4 : 1);
          s.setIsPlaying(true);
          break;
        case 'ArrowLeft':
          e.preventDefault();
          s.setIsPlaying(false);
          s.setPlayhead(Math.max(0, s.playhead - (e.shiftKey ? 5 : 1) / (s.project.fps || 30)));
          break;
        case 'ArrowRight':
          e.preventDefault();
          s.setIsPlaying(false);
          s.setPlayhead(s.playhead + (e.shiftKey ? 5 : 1) / (s.project.fps || 30));
          break;
        case 'ArrowUp':
          e.preventDefault();
          s.stepToEditPoint(-1);
          break;
        case 'ArrowDown':
          e.preventDefault();
          s.stepToEditPoint(1);
          break;
        case 'Home':
          e.preventDefault();
          s.setIsPlaying(false);
          s.setPlayhead(0);
          break;
        case 'End':
          e.preventDefault();
          s.setIsPlaying(false);
          s.setPlayhead(s.getTimelineDuration());
          break;
        case 'v':
        case 'V':
          s.setToolMode('select');
          break;
        case 'c':
        case 'C':
          s.setToolMode('razor');
          break;
        case 's':
        case 'S':
          s.splitAtPlayhead();
          break;
        case 'q':
        case 'Q':
          s.trimStartToPlayhead();
          break;
        case 'w':
        case 'W':
          s.trimEndToPlayhead();
          break;
        case 'i':
        case 'I':
          s.updateProject({ inPoint: s.playhead }, false);
          break;
        case 'o':
        case 'O':
          s.updateProject({ outPoint: s.playhead }, false);
          break;
        case 'n':
        case 'N':
          s.toggleSnap();
          break;
        case 'z':
        case 'Z':
          if (e.shiftKey) {
            e.preventDefault();
            s.triggerFitTimeline();
          }
          break;
        case '=':
        case '+':
          s.setPixelsPerSecond(s.pixelsPerSecond * 1.25);
          break;
        case '-':
          s.setPixelsPerSecond(s.pixelsPerSecond * 0.78);
          break;
        case '?':
          s.setShortcutsModalOpen(true);
          break;
        case 'Escape':
          s.setShortcutsModalOpen(false);
          s.selectClip(null);
          break;
        case 'Delete':
        case 'Backspace':
          if (s.selectedClipId) {
            e.preventDefault();
            s.deleteClip(s.selectedClipId, e.shiftKey);
          }
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleOpenImportDialog]);

  return (
    <div
      className="w-screen h-screen bg-[#15171c] text-[#f1f3f5] flex flex-col overflow-hidden"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) e.preventDefault();
      }}
      onDrop={async (e) => {
        if (e.defaultPrevented) return;
        const files = Array.from(e.dataTransfer.files || []);
        if (files.length > 0) {
          e.preventDefault();
          const paths = files.map((f) => window.novacut.getPathForFile(f)).filter(Boolean);
          await handleImportPaths(paths);
        }
      }}
    >
      <TopBar onImportClick={handleOpenImportDialog} />

      {/* Main 3-Pane Studio Workspace */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        <LeftDock
          onImportPaths={handleImportPaths}
          onOpenImportDialog={handleOpenImportDialog}
        />
        <PreviewMonitor />
        <InspectorPanel />
      </div>

      {/* Bottom Multi-Track Timeline */}
      <Timeline onImportPaths={handleImportPaths} />

      <ExportModal />
      <ShortcutsModal />

      {/* Floating Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-2 rounded-md border shadow-xl text-xs font-medium transition ${
            toast.type === 'error'
              ? 'bg-[#2a1719] border-[#ef4444]/60 text-[#fca5a5]'
              : toast.type === 'success'
                ? 'bg-[#162920] border-[#4ade80]/60 text-[#bbf7d0]'
                : 'bg-[#1f2126] border-[#2f333c] text-[#f1f3f5]'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
};

export default App;
