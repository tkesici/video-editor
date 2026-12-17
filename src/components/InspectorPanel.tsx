import React, { useMemo, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Copy,
  FlipHorizontal,
  FlipVertical,
  Italic,
  RotateCcw,
  Scissors,
  Sliders,
  Sparkles,
  Trash2,
  Type,
  Volume2,
} from 'lucide-react';
import { useEditorStore } from '../store/editorStore';
import { TRANSLATIONS } from '../shared/i18n';
import { CANVAS_PRESETS, DEFAULT_EFFECTS, DEFAULT_TRANSFORM, TRANSITION_OPTIONS } from '../shared/presets';
import { TransitionType } from '../shared/types';

const SliderRow: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  displayValue?: string;
  onChange: (val: number) => void;
}> = ({ label, value, min, max, step, unit = '', displayValue, onChange }) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between text-[11px]">
      <span className="text-[#9197a3]">{label}</span>
      <span className="font-mono tabular-nums text-[#f1f3f5]">
        {displayValue ?? `${Number.isInteger(step) ? value : value.toFixed(2)}${unit}`}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full h-1.5 bg-[#2f333c] rounded-lg cursor-pointer"
    />
  </div>
);

export const InspectorPanel: React.FC = () => {
  const {
    language,
    project,
    capabilities,
    clips,
    assets,
    selectedClipId,
    copiedEffects,
    updateProject,
    updateClip,
    updateClipEffects,
    updateClipTransform,
    updateClipTextStyle,
    deleteClip,
    duplicateClip,
    detachAudio,
    splitAtPlayhead,
    copyClipEffects,
    pasteClipEffects,
  } = useEditorStore();

  const t = TRANSLATIONS[language];
  const [sectionTab, setSectionTab] = useState<'basic' | 'color' | 'audio'>('basic');

  const clip = useMemo(
    () => clips.find((c) => c.id === selectedClipId) || null,
    [clips, selectedClipId]
  );

  const asset = useMemo(
    () => (clip?.assetId ? assets.find((a) => a.id === clip.assetId) || null : null),
    [clip, assets]
  );

  if (!clip) {
    return (
      <aside className="w-[300px] bg-[#1b1d22] border-l border-[#2f333c] flex flex-col shrink-0 overflow-hidden">
        <div className="h-9 px-3 border-b border-[#2f333c] bg-[#1f2126] flex items-center gap-2 text-xs font-medium text-[#f1f3f5]">
          <Sliders className="w-3.5 h-3.5 text-[#9197a3]" />
          <span>{t.projectSettings}</span>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 space-y-4 text-xs">
          <p className="text-[11px] text-[#9197a3] bg-[#16171a] border border-[#2f333c] rounded-md p-2.5 leading-relaxed">
            {t.noClipSelected}
          </p>

          <div className="space-y-2.5">
            <label className="block text-[11px] text-[#9197a3]">{t.canvasSize}</label>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <span className="text-[10px] text-[#6b7280]">Genişlik / Width</span>
                <input
                  type="number"
                  min={160}
                  max={7680}
                  step={2}
                  value={project.width}
                  onChange={(e) => updateProject({ width: Math.max(160, Number(e.target.value)) })}
                  className="w-full mt-0.5 bg-[#121316] border border-[#2f333c] focus:border-[#3478f6] rounded px-2 py-1 text-[#f1f3f5] font-mono tabular-nums outline-none"
                />
              </div>
              <div>
                <span className="text-[10px] text-[#6b7280]">Yükseklik / Height</span>
                <input
                  type="number"
                  min={160}
                  max={4320}
                  step={2}
                  value={project.height}
                  onChange={(e) => updateProject({ height: Math.max(160, Number(e.target.value)) })}
                  className="w-full mt-0.5 bg-[#121316] border border-[#2f333c] focus:border-[#3478f6] rounded px-2 py-1 text-[#f1f3f5] font-mono tabular-nums outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1 pt-1">
              {CANVAS_PRESETS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => updateProject({ width: p.width, height: p.height })}
                  className={`px-2 py-1 rounded text-[10px] border transition cursor-pointer ${
                    project.width === p.width && project.height === p.height
                      ? 'bg-[#2b2e36] border-[#3478f6] text-[#f1f3f5]'
                      : 'bg-[#16171a] border-[#2f333c] text-[#9197a3] hover:text-[#f1f3f5]'
                  }`}
                >
                  {p.id}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] text-[#9197a3]">{t.bgColor}</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={project.backgroundColor}
                onChange={(e) => updateProject({ backgroundColor: e.target.value }, false)}
                className="w-7 h-7 rounded bg-transparent border border-[#2f333c] cursor-pointer"
              />
              <span className="font-mono text-[#d1d5db]">{project.backgroundColor}</span>
            </div>
          </div>

          {capabilities && (
            <div className="pt-3 border-t border-[#2f333c] space-y-1.5">
              <div className="text-[11px] font-medium text-[#f1f3f5]">FFmpeg Motoru</div>
              <div className="text-[10px] text-[#9197a3] font-mono break-all">
                {capabilities.ffmpegVersion}
              </div>
              {capabilities.hwEncoders.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-1">
                  {capabilities.hwEncoders.map((enc) => (
                    <span
                      key={enc}
                      className="text-[10px] px-1.5 py-0.5 rounded bg-[#16171a] text-[#4ade80] border border-[#2f333c] font-mono"
                    >
                      GPU: {enc}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </aside>
    );
  }

  const isVisual = clip.kind === 'video' || clip.kind === 'image' || clip.kind === 'text';
  const hasAudioControls = clip.kind === 'audio' || (clip.kind === 'video' && Boolean(asset?.hasAudio));

  const applyPipPreset = (corner: 'full' | 'tl' | 'tr' | 'bl' | 'br') => {
    if (corner === 'full') {
      updateClipTransform(clip.id, { scale: 1, x: 0, y: 0 });
      return;
    }
    const offsetX = Math.round(project.width * 0.28);
    const offsetY = Math.round(project.height * 0.28);
    const map = {
      tl: { scale: 0.35, x: -offsetX, y: -offsetY },
      tr: { scale: 0.35, x: offsetX, y: -offsetY },
      bl: { scale: 0.35, x: -offsetX, y: offsetY },
      br: { scale: 0.35, x: offsetX, y: offsetY },
    };
    updateClipTransform(clip.id, map[corner]);
  };

  return (
    <aside className="w-[300px] bg-[#1b1d22] border-l border-[#2f333c] flex flex-col shrink-0 overflow-hidden">
      {/* Header */}
      <div className="p-2.5 border-b border-[#2f333c] space-y-2 bg-[#1f2126]">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#f1f3f5] truncate" title={clip.name}>
              {clip.name}
            </div>
            <div className="text-[10px] text-[#9197a3] uppercase font-mono tabular-nums">
              {clip.kind} • {clip.duration.toFixed(2)}s
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => splitAtPlayhead()}
              className="p-1.5 rounded bg-[#262930] hover:bg-[#2f333c] text-[#d1d5db] transition cursor-pointer"
              title={t.splitAtPlayhead}
            >
              <Scissors className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => duplicateClip(clip.id)}
              className="p-1.5 rounded bg-[#262930] hover:bg-[#2f333c] text-[#d1d5db] transition cursor-pointer"
              title={t.duplicate}
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => deleteClip(clip.id)}
              className="p-1.5 rounded bg-[#262930] hover:bg-[#ef4444] text-[#d1d5db] hover:text-white transition cursor-pointer"
              title={t.deleteClip}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Apple Pro Segmented Sub-tabs */}
        <div className="flex bg-[#121316] p-0.5 rounded-md border border-[#2f333c] gap-0.5">
          <button
            onClick={() => setSectionTab('basic')}
            className={`flex-1 py-1 rounded text-[11px] font-medium flex items-center justify-center gap-1 transition cursor-pointer ${
              sectionTab === 'basic'
                ? 'bg-[#2b2e36] text-[#f1f3f5]'
                : 'text-[#9197a3] hover:text-[#f1f3f5]'
            }`}
          >
            {clip.kind === 'text' ? <Type className="w-3 h-3" /> : <Sliders className="w-3 h-3" />}
            <span>{clip.kind === 'text' ? t.tabText : language === 'tr' ? 'Temel' : 'Basic'}</span>
          </button>

          {(clip.kind === 'video' || clip.kind === 'image') && (
            <button
              onClick={() => setSectionTab('color')}
              className={`flex-1 py-1 rounded text-[11px] font-medium flex items-center justify-center gap-1 transition cursor-pointer ${
                sectionTab === 'color'
                  ? 'bg-[#2b2e36] text-[#f1f3f5]'
                  : 'text-[#9197a3] hover:text-[#f1f3f5]'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              <span>{language === 'tr' ? 'Renk & FX' : 'Color'}</span>
            </button>
          )}

          {hasAudioControls && (
            <button
              onClick={() => setSectionTab('audio')}
              className={`flex-1 py-1 rounded text-[11px] font-medium flex items-center justify-center gap-1 transition cursor-pointer ${
                sectionTab === 'audio'
                  ? 'bg-[#2b2e36] text-[#f1f3f5]'
                  : 'text-[#9197a3] hover:text-[#f1f3f5]'
              }`}
            >
              <Volume2 className="w-3 h-3" />
              <span>{t.tabAudio}</span>
            </button>
          )}
        </div>
      </div>

      {/* Inspector Body */}
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {sectionTab === 'basic' && (
          <>
            {clip.kind === 'text' && clip.textStyle && (
              <div className="space-y-3 pb-3 border-b border-[#2f333c]">
                <div className="text-[11px] font-semibold text-[#f1f3f5]">{t.textEditor}</div>
                <textarea
                  rows={3}
                  value={clip.textStyle.text}
                  onChange={(e) => updateClipTextStyle(clip.id, { text: e.target.value }, false)}
                  className="w-full bg-[#121316] border border-[#2f333c] focus:border-[#3478f6] rounded-md p-2 text-xs text-[#f1f3f5] outline-none resize-y"
                />

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-[10px] text-[#9197a3]">{t.fontFamily}</span>
                    <select
                      value={clip.textStyle.fontFamily}
                      onChange={(e) => updateClipTextStyle(clip.id, { fontFamily: e.target.value })}
                      className="w-full mt-0.5 bg-[#121316] border border-[#2f333c] rounded px-2 py-1 text-xs text-[#f1f3f5]"
                    >
                      {['Segoe UI', 'Arial', 'Impact', 'Verdana', 'Georgia', 'Consolas', 'Trebuchet MS'].map(
                        (f) => (
                          <option key={f} value={f} className="bg-[#1b1d22]">
                            {f}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#9197a3]">{t.fontSize}</span>
                    <input
                      type="number"
                      min={14}
                      max={260}
                      value={clip.textStyle.fontSize}
                      onChange={(e) =>
                        updateClipTextStyle(clip.id, { fontSize: Math.max(12, Number(e.target.value)) })
                      }
                      className="w-full mt-0.5 bg-[#121316] border border-[#2f333c] rounded px-2 py-1 text-xs text-[#f1f3f5] font-mono tabular-nums"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => updateClipTextStyle(clip.id, { bold: !clip.textStyle!.bold })}
                    className={`p-1.5 rounded border cursor-pointer ${
                      clip.textStyle.bold
                        ? 'bg-[#2b2e36] border-[#3478f6] text-[#f1f3f5]'
                        : 'bg-[#121316] border-[#2f333c] text-[#9197a3]'
                    }`}
                  >
                    <Bold className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => updateClipTextStyle(clip.id, { italic: !clip.textStyle!.italic })}
                    className={`p-1.5 rounded border cursor-pointer ${
                      clip.textStyle.italic
                        ? 'bg-[#2b2e36] border-[#3478f6] text-[#f1f3f5]'
                        : 'bg-[#121316] border-[#2f333c] text-[#9197a3]'
                    }`}
                  >
                    <Italic className="w-3.5 h-3.5" />
                  </button>
                  <div className="w-px h-5 bg-[#2f333c] mx-1" />
                  {(['left', 'center', 'right'] as const).map((al) => (
                    <button
                      key={al}
                      onClick={() => updateClipTextStyle(clip.id, { align: al })}
                      className={`p-1.5 rounded border cursor-pointer ${
                        clip.textStyle?.align === al
                          ? 'bg-[#2b2e36] border-[#3478f6] text-[#f1f3f5]'
                          : 'bg-[#121316] border-[#2f333c] text-[#9197a3]'
                      }`}
                    >
                      {al === 'left' ? (
                        <AlignLeft className="w-3.5 h-3.5" />
                      ) : al === 'center' ? (
                        <AlignCenter className="w-3.5 h-3.5" />
                      ) : (
                        <AlignRight className="w-3.5 h-3.5" />
                      )}
                    </button>
                  ))}
                  <label className="ml-auto flex items-center gap-1 text-[11px] text-[#d1d5db] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={clip.textStyle.shadow}
                      onChange={(e) => updateClipTextStyle(clip.id, { shadow: e.target.checked })}
                    />
                    {t.shadow}
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <span className="text-[10px] text-[#9197a3]">{t.textColor}</span>
                    <input
                      type="color"
                      value={clip.textStyle.color}
                      onChange={(e) => updateClipTextStyle(clip.id, { color: e.target.value }, false)}
                      className="w-full h-7 rounded bg-transparent border border-[#2f333c] cursor-pointer mt-0.5"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-[#9197a3]">{t.textBgColor}</span>
                    <input
                      type="color"
                      value={clip.textStyle.backgroundColor}
                      onChange={(e) =>
                        updateClipTextStyle(clip.id, { backgroundColor: e.target.value }, false)
                      }
                      className="w-full h-7 rounded bg-transparent border border-[#2f333c] cursor-pointer mt-0.5"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-[#9197a3]">{t.strokeColor}</span>
                    <input
                      type="color"
                      value={clip.textStyle.strokeColor}
                      onChange={(e) =>
                        updateClipTextStyle(clip.id, { strokeColor: e.target.value }, false)
                      }
                      className="w-full h-7 rounded bg-transparent border border-[#2f333c] cursor-pointer mt-0.5"
                    />
                  </div>
                </div>

                <SliderRow
                  label={t.textBgOpacity}
                  value={clip.textStyle.backgroundOpacity}
                  min={0}
                  max={1}
                  step={0.05}
                  displayValue={`${Math.round(clip.textStyle.backgroundOpacity * 100)}%`}
                  onChange={(v) => updateClipTextStyle(clip.id, { backgroundOpacity: v }, false)}
                />
                <SliderRow
                  label={t.strokeWidth}
                  value={clip.textStyle.strokeWidth}
                  min={0}
                  max={14}
                  step={1}
                  unit="px"
                  onChange={(v) => updateClipTextStyle(clip.id, { strokeWidth: v }, false)}
                />
              </div>
            )}

            {/* Trim & Timing */}
            <div className="space-y-2.5 pb-3 border-b border-[#2f333c]">
              <div className="text-[11px] font-semibold text-[#f1f3f5]">{t.trimAndSpeed}</div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div>
                  <span className="text-[10px] text-[#9197a3]">{t.timelinePos} (s)</span>
                  <input
                    type="number"
                    min={0}
                    step={0.1}
                    value={Number(clip.startTime.toFixed(2))}
                    onChange={(e) =>
                      updateClip(clip.id, { startTime: Math.max(0, Number(e.target.value)) })
                    }
                    className="w-full mt-0.5 bg-[#121316] border border-[#2f333c] rounded px-2 py-1 text-[#f1f3f5] font-mono tabular-nums"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-[#9197a3]">{t.clipDuration} (s)</span>
                  <input
                    type="number"
                    min={0.1}
                    step={0.1}
                    value={Number(clip.duration.toFixed(2))}
                    onChange={(e) => {
                      const d = Math.max(0.1, Number(e.target.value));
                      if (clip.kind === 'image' || clip.kind === 'text') {
                        updateClip(clip.id, { duration: d, sourceOut: d });
                      } else {
                        const maxD = (clip.maxSourceDuration - clip.sourceIn) / clip.speed;
                        const clamped = Math.min(maxD, d);
                        updateClip(clip.id, {
                          duration: clamped,
                          sourceOut: clip.sourceIn + clamped * clip.speed,
                        });
                      }
                    }}
                    className="w-full mt-0.5 bg-[#121316] border border-[#2f333c] rounded px-2 py-1 text-[#f1f3f5] font-mono tabular-nums"
                  />
                </div>
              </div>

              {(clip.kind === 'video' || clip.kind === 'audio') && (
                <>
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <span className="text-[10px] text-[#9197a3]">{t.startIn} (s)</span>
                      <input
                        type="number"
                        min={0}
                        max={Math.max(0, clip.sourceOut - 0.1)}
                        step={0.1}
                        value={Number(clip.sourceIn.toFixed(2))}
                        onChange={(e) => {
                          const sIn = Math.max(
                            0,
                            Math.min(clip.sourceOut - 0.1, Number(e.target.value))
                          );
                          const dur = (clip.sourceOut - sIn) / clip.speed;
                          updateClip(clip.id, { sourceIn: sIn, duration: dur });
                        }}
                        className="w-full mt-0.5 bg-[#121316] border border-[#2f333c] rounded px-2 py-1 text-[#f1f3f5] font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-[#9197a3]">{t.endOut} (s)</span>
                      <input
                        type="number"
                        min={clip.sourceIn + 0.1}
                        max={clip.maxSourceDuration}
                        step={0.1}
                        value={Number(clip.sourceOut.toFixed(2))}
                        onChange={(e) => {
                          const sOut = Math.min(
                            clip.maxSourceDuration,
                            Math.max(clip.sourceIn + 0.1, Number(e.target.value))
                          );
                          const dur = (sOut - clip.sourceIn) / clip.speed;
                          updateClip(clip.id, { sourceOut: sOut, duration: dur });
                        }}
                        className="w-full mt-0.5 bg-[#121316] border border-[#2f333c] rounded px-2 py-1 text-[#f1f3f5] font-mono tabular-nums"
                      />
                    </div>
                  </div>

                  <SliderRow
                    label={t.speed}
                    value={clip.speed}
                    min={0.25}
                    max={4}
                    step={0.05}
                    unit="x"
                    onChange={(v) => updateClip(clip.id, { speed: v }, false)}
                  />
                  <div className="flex gap-1">
                    {[0.5, 1, 1.5, 2, 3].map((spd) => (
                      <button
                        key={spd}
                        onClick={() => updateClip(clip.id, { speed: spd })}
                        className={`flex-1 py-0.5 rounded text-[10px] font-mono border cursor-pointer ${
                          Math.abs(clip.speed - spd) < 0.02
                            ? 'bg-[#2b2e36] border-[#3478f6] text-[#f1f3f5]'
                            : 'bg-[#16171a] border-[#2f333c] text-[#9197a3] hover:text-white'
                        }`}
                      >
                        {spd}x
                      </button>
                    ))}
                  </div>

                  <label className="flex items-center gap-2 text-[11px] text-[#d1d5db] pt-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={clip.reverse}
                      onChange={(e) => updateClip(clip.id, { reverse: e.target.checked })}
                    />
                    {t.reversePlay}
                  </label>
                </>
              )}
            </div>

            {/* Transform & Crop */}
            {isVisual && (
              <div className="space-y-3 pb-3 border-b border-[#2f333c]">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[#f1f3f5]">{t.transformAndCrop}</span>
                  <button
                    onClick={() => updateClipTransform(clip.id, { ...DEFAULT_TRANSFORM })}
                    className="text-[10px] text-[#9197a3] hover:text-[#f1f3f5] flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    {t.resetAll}
                  </button>
                </div>

                {clip.kind !== 'text' && (
                  <div className="grid grid-cols-3 bg-[#121316] p-0.5 rounded-md border border-[#2f333c] gap-0.5">
                    {(
                      [
                        ['contain', t.fitContain],
                        ['cover', t.fitCover],
                        ['stretch', t.fitStretch],
                      ] as const
                    ).map(([m, label]) => (
                      <button
                        key={m}
                        onClick={() => updateClipTransform(clip.id, { fitMode: m })}
                        className={`py-1 rounded text-[10px] font-medium cursor-pointer ${
                          clip.transform.fitMode === m
                            ? 'bg-[#2b2e36] text-[#f1f3f5]'
                            : 'text-[#9197a3] hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}

                <SliderRow
                  label={t.scale}
                  value={clip.transform.scale}
                  min={0.1}
                  max={3}
                  step={0.02}
                  displayValue={`${Math.round(clip.transform.scale * 100)}%`}
                  onChange={(v) => updateClipTransform(clip.id, { scale: v }, false)}
                />
                <SliderRow
                  label={t.posX}
                  value={clip.transform.x}
                  min={-project.width}
                  max={project.width}
                  step={2}
                  unit="px"
                  onChange={(v) => updateClipTransform(clip.id, { x: v }, false)}
                />
                <SliderRow
                  label={t.posY}
                  value={clip.transform.y}
                  min={-project.height}
                  max={project.height}
                  step={2}
                  unit="px"
                  onChange={(v) => updateClipTransform(clip.id, { y: v }, false)}
                />
                <SliderRow
                  label={t.rotation}
                  value={clip.transform.rotation}
                  min={-180}
                  max={180}
                  step={1}
                  unit="°"
                  onChange={(v) => updateClipTransform(clip.id, { rotation: v }, false)}
                />
                <SliderRow
                  label={t.opacity}
                  value={clip.transform.opacity}
                  min={0}
                  max={1}
                  step={0.02}
                  displayValue={`${Math.round(clip.transform.opacity * 100)}%`}
                  onChange={(v) => updateClipTransform(clip.id, { opacity: v }, false)}
                />

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => updateClipTransform(clip.id, { flipH: !clip.transform.flipH })}
                    className={`flex-1 py-1 rounded text-[10px] border flex items-center justify-center gap-1 cursor-pointer ${
                      clip.transform.flipH
                        ? 'bg-[#2b2e36] border-[#3478f6] text-[#f1f3f5]'
                        : 'bg-[#16171a] border-[#2f333c] text-[#9197a3]'
                    }`}
                  >
                    <FlipHorizontal className="w-3 h-3" /> {t.flipH}
                  </button>
                  <button
                    onClick={() => updateClipTransform(clip.id, { flipV: !clip.transform.flipV })}
                    className={`flex-1 py-1 rounded text-[10px] border flex items-center justify-center gap-1 cursor-pointer ${
                      clip.transform.flipV
                        ? 'bg-[#2b2e36] border-[#3478f6] text-[#f1f3f5]'
                        : 'bg-[#16171a] border-[#2f333c] text-[#9197a3]'
                    }`}
                  >
                    <FlipVertical className="w-3 h-3" /> {t.flipV}
                  </button>
                </div>

                {clip.kind !== 'text' && (
                  <>
                    <div className="space-y-1 pt-1">
                      <span className="text-[10px] text-[#9197a3]">PiP / Konum Şablonu</span>
                      <div className="grid grid-cols-5 gap-1">
                        {(
                          [
                            ['full', 'Tam'],
                            ['tl', 'Sol Üst'],
                            ['tr', 'Sağ Üst'],
                            ['bl', 'Sol Alt'],
                            ['br', 'Sağ Alt'],
                          ] as const
                        ).map(([c, lbl]) => (
                          <button
                            key={c}
                            onClick={() => applyPipPreset(c)}
                            className="py-1 rounded bg-[#16171a] hover:bg-[#262930] border border-[#2f333c] text-[10px] text-[#d1d5db] cursor-pointer"
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <SliderRow
                        label={t.cropLeft}
                        value={clip.transform.cropLeft}
                        min={0}
                        max={0.45}
                        step={0.01}
                        displayValue={`${Math.round(clip.transform.cropLeft * 100)}%`}
                        onChange={(v) => updateClipTransform(clip.id, { cropLeft: v }, false)}
                      />
                      <SliderRow
                        label={t.cropRight}
                        value={clip.transform.cropRight}
                        min={0}
                        max={0.45}
                        step={0.01}
                        displayValue={`${Math.round(clip.transform.cropRight * 100)}%`}
                        onChange={(v) => updateClipTransform(clip.id, { cropRight: v }, false)}
                      />
                      <SliderRow
                        label={t.cropTop}
                        value={clip.transform.cropTop}
                        min={0}
                        max={0.45}
                        step={0.01}
                        displayValue={`${Math.round(clip.transform.cropTop * 100)}%`}
                        onChange={(v) => updateClipTransform(clip.id, { cropTop: v }, false)}
                      />
                      <SliderRow
                        label={t.cropBottom}
                        value={clip.transform.cropBottom}
                        min={0}
                        max={0.45}
                        step={0.01}
                        displayValue={`${Math.round(clip.transform.cropBottom * 100)}%`}
                        onChange={(v) => updateClipTransform(clip.id, { cropBottom: v }, false)}
                      />
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Transitions */}
            {isVisual && (
              <div className="space-y-2.5">
                <div className="text-[11px] font-semibold text-[#f1f3f5]">{t.transitions}</div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-[10px] text-[#9197a3]">{t.transitionIn}</span>
                    <select
                      value={clip.transitionIn}
                      onChange={(e) =>
                        updateClip(clip.id, { transitionIn: e.target.value as TransitionType })
                      }
                      className="w-full mt-0.5 bg-[#121316] border border-[#2f333c] rounded px-1.5 py-1 text-[11px] text-[#f1f3f5]"
                    >
                      {TRANSITION_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id} className="bg-[#1b1d22]">
                          {language === 'tr' ? opt.nameTr : opt.nameEn}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#9197a3]">{t.durationSec}</span>
                    <input
                      type="number"
                      min={0.1}
                      max={5}
                      step={0.1}
                      value={clip.transitionInDuration}
                      onChange={(e) =>
                        updateClip(clip.id, {
                          transitionInDuration: Math.max(0.1, Number(e.target.value)),
                        })
                      }
                      className="w-full mt-0.5 bg-[#121316] border border-[#2f333c] rounded px-2 py-1 text-[11px] font-mono tabular-nums text-[#f1f3f5]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-[10px] text-[#9197a3]">{t.transitionOut}</span>
                    <select
                      value={clip.transitionOut}
                      onChange={(e) =>
                        updateClip(clip.id, { transitionOut: e.target.value as TransitionType })
                      }
                      className="w-full mt-0.5 bg-[#121316] border border-[#2f333c] rounded px-1.5 py-1 text-[11px] text-[#f1f3f5]"
                    >
                      {TRANSITION_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id} className="bg-[#1b1d22]">
                          {language === 'tr' ? opt.nameTr : opt.nameEn}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#9197a3]">{t.durationSec}</span>
                    <input
                      type="number"
                      min={0.1}
                      max={5}
                      step={0.1}
                      value={clip.transitionOutDuration}
                      onChange={(e) =>
                        updateClip(clip.id, {
                          transitionOutDuration: Math.max(0.1, Number(e.target.value)),
                        })
                      }
                      className="w-full mt-0.5 bg-[#121316] border border-[#2f333c] rounded px-2 py-1 text-[11px] font-mono tabular-nums text-[#f1f3f5]"
                    />
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {sectionTab === 'color' && (clip.kind === 'video' || clip.kind === 'image') && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-[#f1f3f5]">{t.colorAndEffects}</span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => copyClipEffects(clip.id)}
                  className="text-[10px] px-1.5 py-0.5 rounded bg-[#262930] hover:bg-[#2f333c] text-[#d1d5db] cursor-pointer"
                >
                  Kopyala
                </button>
                {copiedEffects && (
                  <button
                    onClick={() => pasteClipEffects(clip.id)}
                    className="text-[10px] px-1.5 py-0.5 rounded bg-[#3478f6] text-white cursor-pointer"
                  >
                    Yapıştır
                  </button>
                )}
                <button
                  onClick={() => updateClipEffects(clip.id, { ...DEFAULT_EFFECTS })}
                  className="text-[10px] text-[#9197a3] hover:text-[#f1f3f5] cursor-pointer"
                >
                  {t.resetAll}
                </button>
              </div>
            </div>

            <SliderRow
              label={t.brightness}
              value={clip.effects.brightness}
              min={-0.6}
              max={0.6}
              step={0.02}
              onChange={(v) => updateClipEffects(clip.id, { brightness: v, presetId: 'custom' }, false)}
            />
            <SliderRow
              label={t.contrast}
              value={clip.effects.contrast}
              min={0.2}
              max={2.5}
              step={0.02}
              onChange={(v) => updateClipEffects(clip.id, { contrast: v, presetId: 'custom' }, false)}
            />
            <SliderRow
              label={t.saturation}
              value={clip.effects.saturation}
              min={0}
              max={3}
              step={0.02}
              onChange={(v) => updateClipEffects(clip.id, { saturation: v, presetId: 'custom' }, false)}
            />
            <SliderRow
              label={t.hue}
              value={clip.effects.hue}
              min={-180}
              max={180}
              step={1}
              unit="°"
              onChange={(v) => updateClipEffects(clip.id, { hue: v, presetId: 'custom' }, false)}
            />
            <SliderRow
              label={t.gamma}
              value={clip.effects.gamma}
              min={0.3}
              max={2.5}
              step={0.05}
              onChange={(v) => updateClipEffects(clip.id, { gamma: v, presetId: 'custom' }, false)}
            />
            <SliderRow
              label={t.blur}
              value={clip.effects.blur}
              min={0}
              max={25}
              step={0.5}
              unit="px"
              onChange={(v) => updateClipEffects(clip.id, { blur: v, presetId: 'custom' }, false)}
            />
            <SliderRow
              label={t.sharpen}
              value={clip.effects.sharpen}
              min={0}
              max={3}
              step={0.1}
              onChange={(v) => updateClipEffects(clip.id, { sharpen: v, presetId: 'custom' }, false)}
            />
            <SliderRow
              label={t.vignette}
              value={clip.effects.vignette}
              min={0}
              max={1}
              step={0.02}
              displayValue={`${Math.round(clip.effects.vignette * 100)}%`}
              onChange={(v) => updateClipEffects(clip.id, { vignette: v, presetId: 'custom' }, false)}
            />
            <SliderRow
              label={t.sepia}
              value={clip.effects.sepia}
              min={0}
              max={1}
              step={0.02}
              displayValue={`${Math.round(clip.effects.sepia * 100)}%`}
              onChange={(v) => updateClipEffects(clip.id, { sepia: v, presetId: 'custom' }, false)}
            />

            <div className="flex gap-3 pt-1">
              <label className="flex items-center gap-1.5 text-[11px] text-[#d1d5db] cursor-pointer">
                <input
                  type="checkbox"
                  checked={clip.effects.grayscale}
                  onChange={(e) =>
                    updateClipEffects(clip.id, { grayscale: e.target.checked, presetId: 'custom' })
                  }
                />
                {t.grayscale}
              </label>
              <label className="flex items-center gap-1.5 text-[11px] text-[#d1d5db] cursor-pointer">
                <input
                  type="checkbox"
                  checked={clip.effects.invert}
                  onChange={(e) =>
                    updateClipEffects(clip.id, { invert: e.target.checked, presetId: 'custom' })
                  }
                />
                {t.invert}
              </label>
            </div>
          </div>
        )}

        {sectionTab === 'audio' && hasAudioControls && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-[#f1f3f5]">{t.audioControls}</span>
              {clip.kind === 'video' && (
                <button
                  onClick={() => detachAudio(clip.id)}
                  className="text-[10px] px-2 py-0.5 rounded bg-[#275b53] hover:bg-[#317066] text-white border border-[#3b8c80] cursor-pointer"
                >
                  {t.detachAudio}
                </button>
              )}
            </div>

            <SliderRow
              label={t.volume}
              value={clip.volume}
              min={0}
              max={2}
              step={0.02}
              displayValue={`${Math.round(clip.volume * 100)}%`}
              onChange={(v) => updateClip(clip.id, { volume: v }, false)}
            />

            <label className="flex items-center gap-2 text-[11px] text-[#d1d5db] cursor-pointer">
              <input
                type="checkbox"
                checked={clip.muted}
                onChange={(e) => updateClip(clip.id, { muted: e.target.checked })}
              />
              {t.muteClip}
            </label>

            <SliderRow
              label={t.fadeIn}
              value={clip.audioFadeIn}
              min={0}
              max={Math.min(10, clip.duration / 2)}
              step={0.1}
              unit="s"
              onChange={(v) => updateClip(clip.id, { audioFadeIn: v }, false)}
            />
            <SliderRow
              label={t.fadeOut}
              value={clip.audioFadeOut}
              min={0}
              max={Math.min(10, clip.duration / 2)}
              step={0.1}
              unit="s"
              onChange={(v) => updateClip(clip.id, { audioFadeOut: v }, false)}
            />
            <SliderRow
              label={t.pan}
              value={clip.audioPan}
              min={-1}
              max={1}
              step={0.05}
              displayValue={
                clip.audioPan === 0
                  ? 'C'
                  : clip.audioPan < 0
                    ? `L ${Math.round(Math.abs(clip.audioPan) * 100)}%`
                    : `R ${Math.round(clip.audioPan * 100)}%`
              }
              onChange={(v) => updateClip(clip.id, { audioPan: v }, false)}
            />
          </div>
        )}
      </div>
    </aside>
  );
};
