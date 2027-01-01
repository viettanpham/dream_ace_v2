import { useMemo, useState } from 'react';
import { CheckCircle2, CloudDownload, CloudUpload, Loader2 } from 'lucide-react';
import { getWorldChangeWarnings } from '../../engine/configCloud';
import { useI18n } from '../../i18n';
import { isServerMode } from '../../lib/serverMode';
import { countUnsavedSettings, useCloudConfigStore } from '../../store/useCloudConfigStore';
import { useGameStore } from '../../store/useGameStore';
import { formatCloudError } from './ConfigOnlineAdminBlock';

const BTN =
  'min-h-[44px] sm:min-h-[36px] px-3 rounded border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

/**
 * Always visible in the Admin CP of the public build: settings only count for the whole
 * game once they are saved on the server.
 */
export function AdminServerSaveBar({ onFlash }: { onFlash: (msg: string) => void }) {
  const isAdmin = useCloudConfigStore((s) => s.isAdmin);
  return isServerMode() && isAdmin ? <SaveBar onFlash={onFlash} /> : null;
}

function SaveBar({ onFlash }: { onFlash: (msg: string) => void }) {
  const { t } = useI18n();
  const adminConfig = useGameStore((s) => s.adminConfig);
  const onlineConfig = useCloudConfigStore((s) => s.onlineConfig);
  const rev = useCloudConfigStore((s) => s.onlineDoc?.rev ?? 0);
  const draftBehind = useCloudConfigStore((s) => s.draftBehind);
  const publishing = useCloudConfigStore((s) => s.publishing);
  const errorCode = useCloudConfigStore((s) => s.lastErrorCode);
  const errorMeta = useCloudConfigStore((s) => s.lastErrorMeta);
  const publishDraft = useCloudConfigStore((s) => s.publishDraft);
  const pullOnlineToDraft = useCloudConfigStore((s) => s.pullOnlineToDraft);
  const [failed, setFailed] = useState(false);
  const changes = useMemo(
    () => countUnsavedSettings(onlineConfig),
    // adminConfig is read from the store inside
    [adminConfig, onlineConfig]
  );

  const worldWarnings = useMemo(
    () => getWorldChangeWarnings(adminConfig, onlineConfig),
    [adminConfig, onlineConfig]
  );
  const [confirming, setConfirming] = useState(false);

  const save = async () => {
    if (worldWarnings.length > 0 && !confirming) {
      setConfirming(true);
      return;
    }
    setConfirming(false);
    const res = await publishDraft('');
    setFailed(!res.ok);
    if (res.ok && res.doc) onFlash(t('admin.serverSave.saved', { rev: res.doc.rev }));
  };

  const revert = () => {
    if (pullOnlineToDraft({ confirmed: true }).ok) {
      setConfirming(false);
      setFailed(false);
      onFlash(t('admin.serverSave.reverted', { rev }));
    }
  };

  return (
    <div
      data-testid="admin-server-save-bar"
      className={`px-4 py-2 border-b shrink-0 flex flex-wrap items-center justify-between gap-2 text-xs ${
        changes > 0
          ? 'border-amber-500/40 bg-amber-950/30 text-amber-100'
          : 'border-slate-800 bg-slate-900/40 text-slate-300'
      }`}
    >
      <div className="min-w-0 space-y-0.5">
        <div className="inline-flex items-center gap-1.5">
          {changes > 0 ? (
            <CloudUpload className="w-4 h-4 text-amber-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>
            {changes > 0
              ? t('admin.serverSave.pending', { count: changes })
              : t(rev > 0 ? 'admin.serverSave.clean' : 'admin.serverSave.defaults')}
          </span>
        </div>
        {changes > 0 && draftBehind && (
          <div className="text-amber-300">{t('admin.serverSave.behind', { rev })}</div>
        )}
        {changes > 0 && confirming && (
          <div role="alert" data-testid="admin-server-save-warning" className="space-y-0.5 text-rose-200">
            {worldWarnings.map((w) => (
              <div key={w}>{t(`admin.serverSave.warn.${w}`)}</div>
            ))}
          </div>
        )}
        {failed && errorCode && (
          <div role="alert" className="text-rose-300">
            {formatCloudError(t, errorCode, errorMeta)}
          </div>
        )}
      </div>
      {changes > 0 && (
        <div className="flex flex-wrap gap-2">
          {rev > 0 && (
            <button
              type="button"
              data-testid="admin-server-revert-btn"
              disabled={publishing}
              onClick={revert}
              className={`${BTN} border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200`}
            >
              <CloudDownload className="w-4 h-4" />
              {t('admin.serverSave.revertBtn')}
            </button>
          )}
          <button
            type="button"
            data-testid="admin-server-save-btn"
            disabled={publishing}
            onClick={() => void save()}
            className={`${BTN} border-amber-400 bg-amber-500 hover:bg-amber-400 text-slate-950`}
          >
            {publishing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CloudUpload className="w-4 h-4" />
            )}
            {t(confirming ? 'admin.serverSave.confirmBtn' : 'admin.serverSave.saveBtn')}
          </button>
        </div>
      )}
    </div>
  );
}
