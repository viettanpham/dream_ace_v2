import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Download, Upload } from 'lucide-react';
import {
  FRAME_FX_MODES,
  sanitizeFrameFxConfig,
  sanitizeFrameFxFontScalePct,
  sanitizeFrameFxMaxTotal,
} from '../../engine/migration';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type { FrameFxConfig, FrameFxMode } from '../../types/game';
import {
  buildFrameFxPresetBundle,
  parseFrameFxPresetBundle,
} from '../../utils/frameFx';
import { AdminFieldHint } from './AdminFieldHint';

function readFileTextCompat(file: File): Promise<string> {
  if (typeof file.text === 'function') {
    return file.text();
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error ?? new Error('Read error'));
    reader.readAsText(file);
  });
}

function FrameModeMiniPreview({ mode }: { mode: FrameFxMode }) {
  return (
    <div
      data-testid={`frame-fx-preview-${mode}`}
      className="relative h-14 w-full rounded bg-slate-950/90 border border-slate-800/80 px-2 pt-5 pb-1.5 flex items-end justify-center overflow-hidden min-w-0"
      aria-hidden="true"
    >
      <div className="relative w-full max-w-[140px] rounded border border-slate-700/80 bg-[#0C121D] px-1.5 py-1 flex flex-col gap-0.5">
        {mode !== 'off' && (
          <span
            className="pointer-events-none absolute inset-0 rounded border-2 border-red-400/90 anim-frame-preview-ring"
            style={{
              boxShadow: '0 0 0 1px rgba(248, 113, 113, 0.75)',
            }}
          />
        )}

        {mode === 'float' && (
          <span className="pointer-events-none absolute top-0 left-1/2 z-10 whitespace-nowrap text-[11px] font-display font-bold text-[#ff5733] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] anim-frame-preview-float">
            -120
          </span>
        )}

        {mode === 'nudge' && (
          <span className="pointer-events-none absolute top-0 left-1/2 z-10 whitespace-nowrap text-[10px] font-display font-bold text-[#ff5733] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] anim-frame-preview-nudge">
            -120
          </span>
        )}

        <div className="flex items-center gap-1 min-w-0">
          <span className="w-2.5 h-2.5 rounded-full bg-sky-400/80 shrink-0" />
          <span className="text-[8px] font-mono-nums text-slate-400 shrink-0">
            [12]
          </span>
          {mode === 'badges' && (
            <span className="rounded bg-emerald-950/90 px-0.5 text-[8px] font-bold leading-[11px] text-emerald-300 shrink-0 anim-frame-preview-badge">
              +85
            </span>
          )}
          <span className="min-w-0 flex-1 truncate text-[9px] font-semibold text-slate-200">
            Alpha
          </span>
          {mode === 'badges' && (
            <span className="rounded bg-red-950/90 px-0.5 text-[8px] font-bold leading-[11px] text-[#ff5733] shrink-0 anim-frame-preview-badge">
              -120
            </span>
          )}
        </div>
        <div className="h-1.5 w-full rounded-sm bg-slate-900 overflow-hidden flex">
          <div className="h-full w-3/4 bg-emerald-500" />
          <div className="h-full w-1/5 bg-sky-400" />
        </div>
      </div>
    </div>
  );
}

function getModeLabelKey(mode: FrameFxMode) {
  return `admin.frameFx.mode.${mode}.label` as const;
}

function getModeDescKey(mode: FrameFxMode) {
  return `admin.frameFx.mode.${mode}.desc` as const;
}

export function FrameFxAdminBlock() {
  const { t } = useI18n();
  const adminConfig = useGameStore((s) => s.adminConfig);
  const adminUpdateConfig = useGameStore((s) => s.adminUpdateConfig);

  const saved = sanitizeFrameFxConfig(adminConfig.frameFx);

  const [draft, setDraft] = useState<FrameFxConfig>(saved);
  const [maxTotalInput, setMaxTotalInput] = useState<string>(
    String(saved.maxTotal)
  );
  const [fontScaleInput, setFontScaleInput] = useState<string>(
    String(saved.fontScalePct)
  );
  const [statusKind, setStatusKind] = useState<'current' | 'applied' | 'imported'>(
    'current'
  );
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraft(saved);
    setMaxTotalInput(String(saved.maxTotal));
    setFontScaleInput(String(saved.fontScalePct));
  }, [saved.mediumMode, saved.largeMode, saved.maxTotal, saved.fontScalePct]);

  const effectiveDraftMaxTotal =
    maxTotalInput.trim() === ''
      ? saved.maxTotal
      : sanitizeFrameFxMaxTotal(maxTotalInput);
  const effectiveDraftFontScalePct =
    fontScaleInput.trim() === ''
      ? saved.fontScalePct
      : sanitizeFrameFxFontScalePct(fontScaleInput);

  const isDirty =
    draft.mediumMode !== saved.mediumMode ||
    draft.largeMode !== saved.largeMode ||
    effectiveDraftMaxTotal !== saved.maxTotal ||
    maxTotalInput.trim() !== String(saved.maxTotal) ||
    effectiveDraftFontScalePct !== saved.fontScalePct ||
    fontScaleInput.trim() !== String(saved.fontScalePct);

  const handleApply = () => {
    const nextConfig = sanitizeFrameFxConfig({
      mediumMode: draft.mediumMode,
      largeMode: draft.largeMode,
      maxTotal:
        maxTotalInput.trim() === ''
          ? draft.maxTotal
          : Number(maxTotalInput),
      fontScalePct:
        fontScaleInput.trim() === ''
          ? draft.fontScalePct
          : Number(fontScaleInput),
    });
    adminUpdateConfig({ frameFx: nextConfig });
    setDraft(nextConfig);
    setMaxTotalInput(String(nextConfig.maxTotal));
    setFontScaleInput(String(nextConfig.fontScalePct));
    setStatusKind('applied');
    setImportError(null);
  };

  const handleUndo = () => {
    setDraft(saved);
    setMaxTotalInput(String(saved.maxTotal));
    setFontScaleInput(String(saved.fontScalePct));
    setStatusKind('current');
    setImportError(null);
  };

  const handleExport = () => {
    const bundle = buildFrameFxPresetBundle(adminConfig);
    const json = JSON.stringify(bundle, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'starfront-frame-fx-preset.json';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  const handleImportFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await readFileTextCompat(file);
      const parsedPatch = parseFrameFxPresetBundle(text);
      if (!parsedPatch) {
        setImportError(t('admin.frameFx.importInvalid'));
        return;
      }
      adminUpdateConfig(parsedPatch);
      if (parsedPatch.frameFx) {
        const sanitizedImported = sanitizeFrameFxConfig(parsedPatch.frameFx);
        setDraft(sanitizedImported);
        setMaxTotalInput(String(sanitizedImported.maxTotal));
        setFontScaleInput(String(sanitizedImported.fontScalePct));
      }
      setImportError(null);
      setStatusKind('imported');
    } catch {
      setImportError(t('admin.frameFx.importInvalid'));
    }
  };

  const renderModeGrid = (
    sizeKey: 'medium' | 'large',
    title: string,
    selectedDraftMode: FrameFxMode,
    savedMode: FrameFxMode,
    onSelectDraft: (mode: FrameFxMode) => void
  ) => (
    <div className="space-y-2 min-w-0">
      <div className="text-xs font-semibold text-slate-200">{title}</div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 min-w-0">
        {FRAME_FX_MODES.map((mode) => {
          const isDraftSelected = selectedDraftMode === mode;
          const isInUse = savedMode === mode;
          return (
            <button
              key={`${sizeKey}-${mode}`}
              type="button"
              data-testid={`frame-fx-card-${sizeKey}-${mode}`}
              data-draft-selected={isDraftSelected ? 'true' : 'false'}
              data-in-use={isInUse ? 'true' : 'false'}
              onClick={() => onSelectDraft(mode)}
              className={`text-left rounded-lg border p-2 flex flex-col gap-1.5 min-w-0 cursor-pointer transition-colors ${
                isDraftSelected
                  ? 'border-amber-400 bg-amber-500/10'
                  : 'border-slate-800 bg-slate-950/60 hover:border-slate-700 hover:bg-slate-900/60'
              }`}
            >
              <FrameModeMiniPreview mode={mode} />
              <div className="flex items-center justify-between gap-1.5 min-w-0">
                <span className="text-xs font-semibold text-slate-100 truncate">
                  {t(getModeLabelKey(mode))}
                </span>
                {isInUse && (
                  <span
                    data-testid={`frame-fx-in-use-${sizeKey}-${mode}`}
                    className="shrink-0 rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300"
                  >
                    {t('admin.frameFx.inUseTag')}
                  </span>
                )}
              </div>
              <span className="text-[11px] leading-snug text-slate-400 break-words">
                {t(getModeDescKey(mode))}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );

  const displayedForStatus = isDirty
    ? {
        medium: t(getModeLabelKey(draft.mediumMode)),
        large: t(getModeLabelKey(draft.largeMode)),
        max: effectiveDraftMaxTotal,
      }
    : {
        medium: t(getModeLabelKey(saved.mediumMode)),
        large: t(getModeLabelKey(saved.largeMode)),
        max: saved.maxTotal,
      };

  const statusText = isDirty
    ? t('admin.frameFx.statusDraft', displayedForStatus)
    : statusKind === 'imported'
    ? t('admin.frameFx.statusImported', displayedForStatus)
    : statusKind === 'applied'
    ? t('admin.frameFx.statusApplied', displayedForStatus)
    : t('admin.frameFx.statusCurrent', displayedForStatus);

  return (
    <div className="space-y-4 min-w-0" data-testid="admin-frame-fx-block">
      {renderModeGrid(
        'medium',
        t('admin.frameFx.mediumTitle'),
        draft.mediumMode,
        saved.mediumMode,
        (mode) => setDraft((prev) => ({ ...prev, mediumMode: mode }))
      )}

      {renderModeGrid(
        'large',
        t('admin.frameFx.largeTitle'),
        draft.largeMode,
        saved.largeMode,
        (mode) => setDraft((prev) => ({ ...prev, largeMode: mode }))
      )}

      <div className="rounded border border-slate-800 bg-slate-950/60 p-2.5 space-y-1.5 min-w-0">
        <label className="block space-y-1 min-w-0">
          <span className="block text-xs font-medium text-slate-200">
            {t('admin.frameFx.maxTotalLabel')}
          </span>
          <input
            type="number"
            min={1}
            step={1}
            data-testid="frame-fx-max-total-input"
            value={maxTotalInput}
            onChange={(e) => setMaxTotalInput(e.target.value)}
            onBlur={() => {
              const sanitized =
                maxTotalInput.trim() === ''
                  ? saved.maxTotal
                  : sanitizeFrameFxMaxTotal(maxTotalInput);
              setMaxTotalInput(String(sanitized));
              setDraft((prev) => ({ ...prev, maxTotal: sanitized }));
            }}
            className="w-full max-w-[160px] rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-mono-nums text-slate-100 focus:outline-none focus:border-amber-400"
          />
        </label>
        <AdminFieldHint
          testId="admin-hint-frame-fx-maxTotal"
          text={t('admin.hint.frame-fx.maxTotal')}
        />
        <div
          data-testid="frame-fx-max-total-example"
          className="text-[11px] text-slate-400"
        >
          {t('admin.frameFx.maxTotalExample', {
            count: effectiveDraftMaxTotal,
          })}
        </div>
      </div>

      <div className="rounded border border-slate-800 bg-slate-950/60 p-2.5 space-y-1.5 min-w-0">
        <label className="block space-y-1 min-w-0">
          <span className="block text-xs font-medium text-slate-200">
            {t('admin.frameFx.fontScaleLabel')}
          </span>
          <input
            type="number"
            min={0}
            max={100}
            step={1}
            data-testid="frame-fx-font-scale-input"
            value={fontScaleInput}
            onChange={(e) => setFontScaleInput(e.target.value)}
            onBlur={() => {
              const sanitized =
                fontScaleInput.trim() === ''
                  ? saved.fontScalePct
                  : sanitizeFrameFxFontScalePct(fontScaleInput);
              setFontScaleInput(String(sanitized));
              setDraft((prev) => ({ ...prev, fontScalePct: sanitized }));
            }}
            className="w-full max-w-[160px] rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-mono-nums text-slate-100 focus:outline-none focus:border-amber-400"
          />
        </label>
        <AdminFieldHint
          testId="admin-hint-frame-fx-fontScalePct"
          text={t('admin.hint.frame-fx.fontScalePct')}
        />
        <div
          data-testid="frame-fx-font-scale-example"
          className="text-[11px] text-slate-400"
        >
          {t('admin.frameFx.fontScaleExample', {
            pct: effectiveDraftFontScalePct,
            px: Math.round((18 * effectiveDraftFontScalePct) / 100),
          })}
        </div>
      </div>

      <div className="space-y-2 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="frame-fx-apply-btn"
            onClick={handleApply}
            className="min-h-[36px] px-3 rounded border border-amber-500/60 bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 text-xs font-semibold cursor-pointer"
          >
            {t('admin.frameFx.applyBtn')}
          </button>
          <button
            type="button"
            data-testid="frame-fx-undo-btn"
            onClick={handleUndo}
            className="min-h-[36px] px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold cursor-pointer"
          >
            {t('admin.frameFx.undoBtn')}
          </button>
        </div>
        <div
          data-testid="frame-fx-status"
          role="status"
          className={`text-xs ${
            isDirty ? 'text-amber-300' : 'text-emerald-300'
          } break-words`}
        >
          {statusText}
        </div>
      </div>

      <div className="pt-2 border-t border-slate-800/80 space-y-2 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="frame-fx-export-btn"
            onClick={handleExport}
            className="min-h-[36px] px-3 rounded border border-sky-500/50 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{t('admin.frameFx.exportBtn')}</span>
          </button>
          <button
            type="button"
            data-testid="frame-fx-import-btn"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[36px] px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{t('admin.frameFx.importBtn')}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            data-testid="frame-fx-import-input"
            onChange={handleImportFileChange}
            className="hidden"
          />
        </div>
        {importError && (
          <div
            data-testid="frame-fx-import-error"
            role="alert"
            className="text-xs text-red-400 break-words"
          >
            {importError}
          </div>
        )}
      </div>
    </div>
  );
}
