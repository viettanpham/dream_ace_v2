import { useRef, useState, type ChangeEvent } from 'react';
import { Download, Upload } from 'lucide-react';
import {
  CONFIG_SECTIONS,
  CONFIG_SECTION_IDS,
  buildConfigFiles,
  loadAdminConfig,
  type ConfigLoadWarning,
  type ConfigRawFilesInput,
  type ConfigSectionCheckReport,
  type ConfigSectionId,
} from '../../engine/configLoader';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig } from '../../types/game';

export interface ConfigTransferAdminBlockProps {
  onFlash?: (msg: string) => void;
}

interface PendingImportState {
  fileName: string;
  config: AdminConfig;
  report: ConfigSectionCheckReport[];
  warnings: ConfigLoadWarning[];
}

function formatDateYyyymmdd(d: Date): string {
  const y = String(d.getFullYear());
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}${m}${day}`;
}

export function buildConfigTransferPayload(adminConfig: AdminConfig) {
  return {
    app: 'dream-ace' as const,
    type: 'admin-config' as const,
    files: buildConfigFiles(adminConfig),
  };
}

export function parseConfigTransferFile(rawText: string):
  | { ok: true; rawFiles: ConfigRawFilesInput }
  | { ok: false; error: 'invalidJson' | 'wrongType' } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'invalidJson' };
  }
  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    Array.isArray(parsed)
  ) {
    return { ok: false, error: 'wrongType' };
  }
  const rec = parsed as Record<string, unknown>;
  if (
    rec.app !== 'dream-ace' ||
    rec.type !== 'admin-config' ||
    typeof rec.files !== 'object' ||
    rec.files === null ||
    Array.isArray(rec.files)
  ) {
    return { ok: false, error: 'wrongType' };
  }
  const filesRec = rec.files as Record<string, unknown>;
  const rawFiles: ConfigRawFilesInput = {};
  for (const section of CONFIG_SECTION_IDS) {
    const entry = filesRec[section];
    if (entry === undefined || entry === null) {
      rawFiles[section] = undefined;
    } else if (typeof entry === 'string') {
      rawFiles[section] = entry;
    } else {
      rawFiles[section] = JSON.stringify(entry);
    }
  }
  return { ok: true, rawFiles };
}

export function buildPassedSectionsPatch(
  loaded: AdminConfig,
  report: readonly ConfigSectionCheckReport[],
): Partial<AdminConfig> {
  const patch: Partial<AdminConfig> = {};
  for (const row of report) {
    if (!row.ok) continue;
    for (const key of CONFIG_SECTIONS[row.section]) {
      (patch as Record<string, unknown>)[key] = loaded[key];
    }
  }
  return patch;
}

export function ConfigTransferAdminBlock({
  onFlash,
}: ConfigTransferAdminBlockProps) {
  const { t } = useI18n();
  const adminConfig = useGameStore((s) => s.adminConfig);
  const adminUpdateConfig = useGameStore((s) => s.adminUpdateConfig);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingImportState | null>(null);

  const handleExport = () => {
    const fileName = `dreamace-config-${formatDateYyyymmdd(new Date())}.json`;
    const payload = buildConfigTransferPayload(adminConfig);
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setErrorMsg(null);
    onFlash?.(t('admin.configTransfer.exportedToast', { name: fileName }));
  };

  const handleImportText = (fileName: string, rawText: string) => {
    const parsed = parseConfigTransferFile(rawText);
    if (!parsed.ok) {
      setPending(null);
      setErrorMsg(
        parsed.error === 'invalidJson'
          ? t('admin.configTransfer.invalidJson')
          : t('admin.configTransfer.wrongType'),
      );
      return;
    }
    const result = loadAdminConfig(parsed.rawFiles);
    setErrorMsg(null);
    setPending({
      fileName,
      config: result.config,
      report: result.report,
      warnings: result.warnings,
    });
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (typeof file.text === 'function') {
      void file.text().then(
        (txt) => handleImportText(file.name, txt),
        () => {
          setPending(null);
          setErrorMsg(t('admin.configTransfer.invalidJson'));
        },
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      handleImportText(file.name, String(reader.result ?? ''));
    };
    reader.onerror = () => {
      setPending(null);
      setErrorMsg(t('admin.configTransfer.invalidJson'));
    };
    reader.readAsText(file);
  };

  const handleApply = () => {
    if (!pending) return;
    const passedCount = pending.report.filter((r) => r.ok).length;
    const patch = buildPassedSectionsPatch(pending.config, pending.report);
    if (passedCount > 0) {
      adminUpdateConfig(patch);
    }
    setPending(null);
    setErrorMsg(null);
    onFlash?.(t('admin.configTransfer.appliedToast', { count: passedCount }));
  };

  const handleCancel = () => {
    setPending(null);
    setErrorMsg(null);
  };

  const passedCount = pending ? pending.report.filter((r) => r.ok).length : 0;

  return (
    <div className="space-y-3 min-w-0" data-testid="admin-config-transfer-block">
      <p className="text-[11px] text-slate-400 leading-snug break-words">
        {t('admin.configTransfer.keepNote')}
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-testid="admin-config-export-btn"
          onClick={handleExport}
          className="min-h-[44px] sm:min-h-0 sm:h-9 px-3.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span>{t('admin.configTransfer.exportBtn')}</span>
        </button>

        <button
          type="button"
          data-testid="admin-config-import-btn"
          onClick={() => fileInputRef.current?.click()}
          className="min-h-[44px] sm:min-h-0 sm:h-9 px-3.5 rounded border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-xs font-semibold text-amber-200 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5 shrink-0" />
          <span>{t('admin.configTransfer.importBtn')}</span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          data-testid="admin-config-import-input"
          onChange={handleFileChange}
          className="hidden"
        />
      </div>

      {errorMsg && (
        <div
          role="alert"
          data-testid="admin-config-transfer-error"
          className="p-2.5 rounded border border-rose-500/40 bg-rose-500/10 text-xs text-rose-200 break-words"
        >
          {errorMsg}
        </div>
      )}

      {pending && (
        <div
          data-testid="admin-config-import-review"
          className="p-3 rounded border border-slate-700 bg-slate-950/70 space-y-2.5 min-w-0"
        >
          <div className="text-xs font-semibold text-slate-200 break-all">
            {pending.fileName}
          </div>

          <ul className="space-y-1.5 min-w-0">
            {pending.report.map((row: ConfigSectionCheckReport) => {
              const isMissing = !row.ok && row.step === 'found';
              const badgeCls = row.ok
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                : isMissing
                  ? 'border-slate-600 bg-slate-800/70 text-slate-200'
                  : 'border-rose-500/40 bg-rose-500/15 text-rose-200';
              return (
                <li
                  key={row.section}
                  data-testid={`admin-config-section-row-${row.section}`}
                  className="p-2 rounded border border-slate-800 bg-slate-900/60 space-y-1 min-w-0"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                    <span className="text-xs font-mono-nums font-semibold text-slate-100">
                      {row.section as ConfigSectionId}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${badgeCls}`}
                    >
                      {row.ok
                        ? t('admin.configTransfer.statusPass')
                        : isMissing
                          ? t('admin.configTransfer.statusMissing')
                          : t('admin.configTransfer.statusError', {
                              err: t(row.messageKey),
                            })}
                    </span>
                  </div>
                  {!row.ok && !isMissing && (
                    <div className="text-[11px] text-amber-200/90 leading-snug break-words">
                      {t(row.fixKey)}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          {pending.warnings.length > 0 && (
            <div
              data-testid="admin-config-import-warnings"
              className="p-2 rounded border border-amber-500/35 bg-amber-500/10 space-y-1 min-w-0"
            >
              <div className="text-[11px] font-semibold text-amber-200">
                {t('admin.configTransfer.warningsTitle')} ({pending.warnings.length})
              </div>
              <ul className="space-y-0.5 text-[11px] text-amber-100/90">
                {pending.warnings.map((w, idx) => (
                  <li key={`${w.section}-${w.key}-${idx}`} className="break-words">
                    <span className="font-mono-nums font-semibold">{w.section}:</span>{' '}
                    {t(w.messageKey, { key: w.key })} — {t(w.fixKey)}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              data-testid="admin-config-apply-btn"
              disabled={passedCount === 0}
              onClick={handleApply}
              className="min-h-[44px] sm:min-h-0 sm:h-9 px-4 rounded bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 text-xs font-bold cursor-pointer"
            >
              {t('admin.configTransfer.applyBtn')} ({passedCount})
            </button>
            <button
              type="button"
              data-testid="admin-config-cancel-btn"
              onClick={handleCancel}
              className="min-h-[44px] sm:min-h-0 sm:h-9 px-4 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold cursor-pointer"
            >
              {t('admin.configTransfer.cancelBtn')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
