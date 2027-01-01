import { useEffect, useMemo, useState } from 'react';
import {
  Cloud,
  CloudDownload,
  CloudUpload,
  Copy,
  LogIn,
  LogOut,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import {
  CONFIG_CLOUD_MAX_BYTES,
  CONFIG_CLOUD_MAX_NOTE_LENGTH,
  buildPublishableSections,
  computeSectionDiffCounts,
  getWorldChangeWarnings,
  formatBytesKb,
  measureOnlineConfigPayloadBytes,
  type ConfigCloudErrorCode,
  type OnlineConfigDocument,
} from '../../engine/configCloud';
import { CONFIG_SECTION_IDS } from '../../engine/configLoader';
import { useI18n } from '../../i18n';
import { isServerMode } from '../../lib/serverMode';
import type { TranslationKey } from '../../i18n/en';
import type { AdminAuthErrorCode } from '../../lib/firebase';
import {
  useCloudConfigStore,
  type CloudConfigErrorMeta,
} from '../../store/useCloudConfigStore';
import { useGameStore } from '../../store/useGameStore';

export interface ConfigOnlineAdminBlockProps {
  onFlash?: (msg: string) => void;
}

export function getAuthErrorTranslationKey(
  code: AdminAuthErrorCode
): TranslationKey {
  switch (code) {
    case 'firebase_not_configured':
      return 'admin.configOnline.err.firebase_not_configured';
    case 'popup_blocked':
      return 'admin.configOnline.err.popup_blocked';
    case 'popup_closed':
      return 'admin.configOnline.err.popup_closed';
    case 'provider_not_enabled':
      return 'admin.configOnline.err.provider_not_enabled';
    case 'unauthorized_domain':
      return 'admin.configOnline.err.unauthorized_domain';
    case 'network_error':
      return 'admin.configOnline.err.network_error';
    case 'not_admin':
      return 'admin.configOnline.err.not_admin';
    default:
      return 'admin.configOnline.err.unknown';
  }
}

export function formatCloudError(
  t: (key: TranslationKey, params?: Record<string, string | number>) => string,
  code: ConfigCloudErrorCode,
  meta: CloudConfigErrorMeta | null,
  uid?: string | null
): string {
  switch (code) {
    case 'conflict':
      return t('admin.configOnline.err.conflict', {
        rev: meta?.actualRev ?? '?',
      });
    case 'too_large':
      return t('admin.configOnline.err.too_large', {
        size: formatBytesKb(meta?.byteSize ?? 0),
        max: formatBytesKb(meta?.maxBytes ?? CONFIG_CLOUD_MAX_BYTES),
      });
    case 'permission_denied':
      return t('admin.configOnline.err.permission_denied', {
        uid: uid ?? '<uid>',
      });
    case 'offline':
      return t('admin.configOnline.err.offline');
    case 'timeout':
      return t('admin.configOnline.err.timeout');
    case 'not_configured':
      return t('admin.configOnline.err.firebase_not_configured');
    default:
      return t('admin.configOnline.err.unknown');
  }
}

function formatTimestamp(ms: number, lang: 'vi' | 'en'): string {
  if (!ms || !Number.isFinite(ms)) return '—';
  try {
    return new Date(ms).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return new Date(ms).toISOString();
  }
}

export function ConfigOnlineAdminBlock({
  onFlash,
}: ConfigOnlineAdminBlockProps) {
  const { lang, t } = useI18n();
  const adminConfig = useGameStore((s) => s.adminConfig);

  const authUser = useCloudConfigStore((s) => s.authUser);
  const isAdmin = useCloudConfigStore((s) => s.isAdmin);
  const authBusy = useCloudConfigStore((s) => s.authBusy);
  const authErrorCode = useCloudConfigStore((s) => s.authErrorCode);
  const onlineDoc = useCloudConfigStore((s) => s.onlineDoc);
  const onlineConfig = useCloudConfigStore((s) => s.onlineConfig);
  const deviceMode = useCloudConfigStore((s) => s.deviceMode);
  const history = useCloudConfigStore((s) => s.history);
  const historyLoading = useCloudConfigStore((s) => s.historyLoading);
  const syncing = useCloudConfigStore((s) => s.syncing);
  const publishing = useCloudConfigStore((s) => s.publishing);
  const lastErrorCode = useCloudConfigStore((s) => s.lastErrorCode);
  const lastErrorMeta = useCloudConfigStore((s) => s.lastErrorMeta);

  const signInAdmin = useCloudConfigStore((s) => s.signInAdmin);
  const signOutAdmin = useCloudConfigStore((s) => s.signOutAdmin);
  const refreshOnlineConfig = useCloudConfigStore((s) => s.refreshOnlineConfig);
  const refreshHistory = useCloudConfigStore((s) => s.refreshHistory);
  const setDeviceMode = useCloudConfigStore((s) => s.setDeviceMode);
  const pullOnlineToDraft = useCloudConfigStore((s) => s.pullOnlineToDraft);
  const publishDraft = useCloudConfigStore((s) => s.publishDraft);
  const rollbackToRevision = useCloudConfigStore((s) => s.rollbackToRevision);

  const [noteInput, setNoteInput] = useState('');
  const [copiedUid, setCopiedUid] = useState(false);
  const [confirmAction, setConfirmAction] = useState<
    | null
    | { kind: 'publish' }
    | { kind: 'pull' }
    | { kind: 'rollback'; item: OnlineConfigDocument }
  >(null);

  useEffect(() => {
    // Once per visit. Retrying while the list is empty would ask the server non-stop
    // as long as nothing has been published yet.
    if (isAdmin) void refreshHistory();
  }, [isAdmin, refreshHistory]);

  const diffSummary = useMemo(
    () => computeSectionDiffCounts(adminConfig, onlineConfig),
    [adminConfig, onlineConfig]
  );

  const worldWarnings = useMemo(
    () => getWorldChangeWarnings(adminConfig, onlineConfig),
    [adminConfig, onlineConfig]
  );

  const estimatedBytes = useMemo(() => {
    const sections = buildPublishableSections(adminConfig);
    return measureOnlineConfigPayloadBytes(
      sections,
      noteInput.trim(),
      (onlineDoc?.rev ?? 0) + 1
    );
  }, [adminConfig, noteInput, onlineDoc?.rev]);

  const handleCopyUid = async (uid: string) => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(uid);
      }
      setCopiedUid(true);
      setTimeout(() => setCopiedUid(false), 1800);
    } catch {
      setCopiedUid(false);
    }
  };

  const handleRefreshAll = async () => {
    await refreshOnlineConfig();
    if (isAdmin) {
      await refreshHistory();
    }
  };

  const handleConfirmPublish = async () => {
    const res = await publishDraft(noteInput);
    if (res.ok && res.doc) {
      setNoteInput('');
      setConfirmAction(null);
      onFlash?.(t('admin.configOnline.publishedToast', { rev: res.doc.rev }));
    }
  };

  const handleConfirmPull = () => {
    if (!onlineDoc) return;
    const res = pullOnlineToDraft({ confirmed: true });
    if (res.ok) {
      setConfirmAction(null);
      onFlash?.(t('admin.configOnline.pulledToast', { rev: onlineDoc.rev }));
    }
  };

  const handleConfirmRollback = async (item: OnlineConfigDocument) => {
    const res = await rollbackToRevision(item);
    if (res.ok && res.doc) {
      setConfirmAction(null);
      onFlash?.(
        t('admin.configOnline.rolledBackToast', {
          fromRev: item.rev,
          rev: res.doc.rev,
        })
      );
    }
  };

  // State 1: Not signed in with Google
  if (!authUser) {
    return (
      <div className="space-y-3 min-w-0" data-testid="admin-config-online-block">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={authBusy}
            data-testid="admin-config-online-signin-btn"
            onClick={() => void signInAdmin()}
            className="min-h-[44px] sm:min-h-0 sm:h-9 px-3.5 rounded border border-sky-500/60 bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-50 text-xs font-semibold text-sky-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogIn className="w-3.5 h-3.5 shrink-0" />
            <span>
              {authBusy
                ? t('admin.configOnline.signingIn')
                : t('admin.configOnline.signInBtn')}
            </span>
          </button>
        </div>

        {authErrorCode && (
          <div
            role="alert"
            data-testid="admin-config-online-auth-error"
            className="p-2.5 rounded border border-rose-500/40 bg-rose-500/10 text-xs text-rose-200 break-words"
          >
            {t(getAuthErrorTranslationKey(authErrorCode))}
          </div>
        )}
      </div>
    );
  }

  // State 2: Signed in with Google but NOT admin
  if (!isAdmin) {
    return (
      <div className="space-y-3 min-w-0" data-testid="admin-config-online-block">
        <div
          data-testid="admin-config-online-not-admin"
          className="p-3 rounded border border-amber-500/40 bg-amber-500/10 space-y-2 min-w-0"
        >
          <div className="text-xs font-semibold text-amber-200">
            {t('admin.configOnline.notAdminTitle')}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-slate-400">
              {t('admin.configOnline.uidLabel')}:
            </span>
            <code
              data-testid="admin-config-online-uid"
              className="px-2 py-0.5 rounded bg-slate-950 border border-slate-700 text-[11px] font-mono text-slate-100 break-all"
            >
              {authUser.uid}
            </code>
            <button
              type="button"
              data-testid="admin-config-online-copy-uid-btn"
              onClick={() => void handleCopyUid(authUser.uid)}
              className="h-7 px-2.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[11px] font-semibold text-slate-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <Copy className="w-3 h-3 shrink-0" />
              <span>
                {copiedUid
                  ? t('admin.configOnline.copiedUid')
                  : t('admin.configOnline.copyUidBtn')}
              </span>
            </button>
          </div>
          <p className="text-[11px] text-slate-300 leading-snug break-words">
            {t('admin.configOnline.createAdminHint', { uid: authUser.uid })}
          </p>
        </div>

        <button
          type="button"
          data-testid="admin-config-online-signout-btn"
          onClick={() => void signOutAdmin()}
          className="min-h-[40px] sm:min-h-0 sm:h-8 px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-300 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" />
          <span>{t('admin.configOnline.signOutBtn')}</span>
        </button>
      </div>
    );
  }

  // State 3: Verified Admin
  const overSize = estimatedBytes > CONFIG_CLOUD_MAX_BYTES;

  return (
    <div className="space-y-3 min-w-0" data-testid="admin-config-online-block">
      {/* Status Line */}
      <div
        data-testid="admin-config-online-status"
        className="p-2.5 rounded border border-slate-800 bg-slate-950/70 space-y-2 text-xs min-w-0"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-200">
            <span className="inline-flex items-center gap-1 font-semibold text-sky-300">
              <Cloud className="w-3.5 h-3.5 shrink-0" />
              {onlineDoc
                ? t('admin.configOnline.statusOnlineRev', { rev: onlineDoc.rev })
                : t('admin.configOnline.statusNone')}
            </span>
            {onlineDoc && (
              <span className="text-[11px] text-slate-400">
                {t('admin.configOnline.statusTime', {
                  time: formatTimestamp(onlineDoc.updatedAt, lang),
                })}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={syncing || historyLoading}
              data-testid="admin-config-online-refresh-btn"
              onClick={() => void handleRefreshAll()}
              className="h-7 px-2 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-[11px] text-slate-300 inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw
                className={`w-3 h-3 shrink-0 ${syncing ? 'animate-spin' : ''}`}
              />
              <span>{t('admin.configOnline.refreshBtn')}</span>
            </button>
            {!isServerMode() && (
              <button
                type="button"
                data-testid="admin-config-online-signout-btn"
                onClick={() => void signOutAdmin()}
                className="h-7 px-2 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[11px] text-slate-300 inline-flex items-center gap-1 cursor-pointer"
              >
                <LogOut className="w-3 h-3 shrink-0" />
                <span>{t('admin.configOnline.signOutBtn')}</span>
              </button>
            )}
          </div>
        </div>

        {onlineDoc?.note && (
          <div className="text-[11px] text-slate-300 break-words">
            {t('admin.configOnline.statusNote', { note: onlineDoc.note })}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-800/80">
          <span className="text-[11px] text-slate-400">
            {t('admin.configOnline.deviceUsing')}
          </span>
          <div className="inline-flex rounded border border-slate-700 overflow-hidden">
            <button
              type="button"
              data-testid="admin-config-online-mode-draft"
              onClick={() => setDeviceMode('draft')}
              className={`px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                deviceMode === 'draft'
                  ? 'bg-amber-500/25 text-amber-200'
                  : 'bg-slate-900 text-slate-400 hover:text-slate-200'
              }`}
            >
              {t('admin.configOnline.modeDraft')}
            </button>
            <button
              type="button"
              disabled={!onlineDoc}
              data-testid="admin-config-online-mode-online"
              onClick={() => setDeviceMode('online')}
              className={`px-2.5 py-1 text-[11px] font-semibold border-l border-slate-700 disabled:opacity-40 cursor-pointer ${
                deviceMode === 'online'
                  ? 'bg-sky-500/25 text-sky-200'
                  : 'bg-slate-900 text-slate-400 hover:text-slate-200'
              }`}
            >
              {t('admin.configOnline.modeOnline')}
            </button>
          </div>
        </div>
      </div>

      {/* Changed values per section */}
      <div
        data-testid="admin-config-online-diffs"
        className="p-2.5 rounded border border-slate-800 bg-slate-900/50 space-y-1.5 min-w-0"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="font-semibold text-slate-200">
            {diffSummary.totalChanges > 0
              ? t('admin.configOnline.diffTitle', {
                  total: diffSummary.totalChanges,
                })
              : t('admin.configOnline.diffNone')}
          </span>
          <span
            className={`font-mono-nums ${
              overSize ? 'text-rose-300 font-semibold' : 'text-slate-400'
            }`}
          >
            {formatBytesKb(estimatedBytes)} / {formatBytesKb(CONFIG_CLOUD_MAX_BYTES)}
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CONFIG_SECTION_IDS.map((sec) => {
            const count = diffSummary.perSection[sec];
            return (
              <span
                key={sec}
                data-testid={`admin-config-online-diff-${sec}`}
                className={`px-2 py-0.5 rounded border text-[11px] font-mono-nums ${
                  count > 0
                    ? 'border-amber-500/45 bg-amber-500/15 text-amber-200 font-semibold'
                    : 'border-slate-800 bg-slate-950/60 text-slate-500'
                }`}
              >
                {t('admin.configOnline.diffSectionCount', {
                  section: sec,
                  count,
                })}
              </span>
            );
          })}
        </div>
      </div>

      {/* Note input + Publish / Pull actions */}
      <div className="space-y-2 min-w-0">
        <label className="block space-y-1">
          <span className="text-[11px] text-slate-400">
            {t('admin.configOnline.noteLabel')}
          </span>
          <input
            type="text"
            maxLength={CONFIG_CLOUD_MAX_NOTE_LENGTH}
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            placeholder={t('admin.configOnline.notePlaceholder')}
            data-testid="admin-config-online-note-input"
            className="w-full h-9 px-2.5 rounded border border-slate-700 bg-slate-950 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
          />
        </label>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={publishing}
            data-testid="admin-config-online-publish-btn"
            onClick={() => setConfirmAction({ kind: 'publish' })}
            className="min-h-[44px] sm:min-h-0 sm:h-9 px-3.5 rounded bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <CloudUpload className="w-3.5 h-3.5 shrink-0" />
            <span>{t('admin.configOnline.publishBtn')}</span>
          </button>

          <button
            type="button"
            disabled={!onlineDoc || publishing}
            data-testid="admin-config-online-pull-btn"
            onClick={() => setConfirmAction({ kind: 'pull' })}
            className="min-h-[44px] sm:min-h-0 sm:h-9 px-3.5 rounded border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-40 text-amber-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <CloudDownload className="w-3.5 h-3.5 shrink-0" />
            <span>{t('admin.configOnline.pullBtn')}</span>
          </button>
        </div>
      </div>

      {/* Inline confirmation dialog */}
      {confirmAction && (
        <div
          data-testid="admin-config-online-confirm"
          className="p-3 rounded border border-amber-500/50 bg-slate-950 space-y-2 text-xs"
        >
          {confirmAction.kind === 'publish' && (
            <>
              <div className="font-semibold text-amber-200">
                {t('admin.configOnline.publishConfirmTitle')}
              </div>
              <div className="text-[11px] text-slate-300 break-words">
                {diffSummary.changedSections.length > 0
                  ? t('admin.configOnline.publishConfirmSections', {
                      sections: diffSummary.changedSections.join(', '),
                    })
                  : t('admin.configOnline.publishConfirmNoChanges')}
              </div>
              {worldWarnings.map((w) => (
                <div key={w} role="alert" className="text-[11px] text-rose-200">
                  {t(`admin.serverSave.warn.${w}`)}
                </div>
              ))}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={publishing}
                  data-testid="admin-config-online-confirm-ok"
                  onClick={() => void handleConfirmPublish()}
                  className="h-8 px-3 rounded bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  {t('admin.configOnline.publishConfirmBtn')}
                </button>
                <button
                  type="button"
                  data-testid="admin-config-online-confirm-cancel"
                  onClick={() => setConfirmAction(null)}
                  className="h-8 px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs cursor-pointer"
                >
                  {t('common.cancel')}
                </button>
              </div>
            </>
          )}

          {confirmAction.kind === 'pull' && onlineDoc && (
            <>
              <div className="text-amber-200">
                {t('admin.configOnline.pullConfirmMsg', { rev: onlineDoc.rev })}
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  data-testid="admin-config-online-confirm-ok"
                  onClick={handleConfirmPull}
                  className="h-8 px-3 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  {t('admin.configOnline.pullConfirmBtn')}
                </button>
                <button
                  type="button"
                  data-testid="admin-config-online-confirm-cancel"
                  onClick={() => setConfirmAction(null)}
                  className="h-8 px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs cursor-pointer"
                >
                  {t('common.cancel')}
                </button>
              </div>
            </>
          )}

          {confirmAction.kind === 'rollback' && (
            <>
              <div className="text-amber-200">
                {t('admin.configOnline.rollbackConfirmMsg', {
                  rev: confirmAction.item.rev,
                })}
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={publishing}
                  data-testid="admin-config-online-confirm-ok"
                  onClick={() => void handleConfirmRollback(confirmAction.item)}
                  className="h-8 px-3 rounded bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  {t('admin.configOnline.rollbackConfirmBtn')}
                </button>
                <button
                  type="button"
                  data-testid="admin-config-online-confirm-cancel"
                  onClick={() => setConfirmAction(null)}
                  className="h-8 px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs cursor-pointer"
                >
                  {t('common.cancel')}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Error Banner */}
      {lastErrorCode && (
        <div
          role="alert"
          data-testid="admin-config-online-error"
          className="p-2.5 rounded border border-rose-500/40 bg-rose-500/10 text-xs text-rose-200 break-words"
        >
          {formatCloudError(t, lastErrorCode, lastErrorMeta, authUser.uid)}
        </div>
      )}

      {/* Last 20 versions history */}
      <div
        data-testid="admin-config-online-history"
        className="space-y-1.5 pt-1 min-w-0"
      >
        <div className="text-[11px] font-semibold text-slate-300">
          {t('admin.configOnline.historyTitle')}
        </div>

        {history.length === 0 ? (
          <div className="text-[11px] text-slate-500">
            {t('admin.configOnline.historyEmpty')}
          </div>
        ) : (
          <ul className="space-y-1 max-h-60 overflow-y-auto pr-1">
            {history.map((item) => (
              <li
                key={item.rev}
                data-testid={`admin-config-online-history-row-${item.rev}`}
                className="p-2 rounded border border-slate-800 bg-slate-900/60 flex flex-wrap items-center justify-between gap-2 text-[11px]"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-nums font-bold text-sky-300">
                      rev {item.rev}
                    </span>
                    <span className="text-slate-400">
                      {formatTimestamp(item.updatedAt, lang)}
                    </span>
                  </div>
                  {item.note && (
                    <div className="text-slate-200 break-words">{item.note}</div>
                  )}
                </div>
                <button
                  type="button"
                  disabled={publishing}
                  data-testid={`admin-config-online-rollback-btn-${item.rev}`}
                  onClick={() => setConfirmAction({ kind: 'rollback', item })}
                  className="h-7 px-2.5 rounded border border-slate-700 bg-slate-950 hover:bg-slate-800 disabled:opacity-40 text-[11px] font-semibold text-slate-200 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3 shrink-0" />
                  <span>{t('admin.configOnline.rollbackBtn')}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
