import { useState, type FormEvent, type ReactNode } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CloudDownload,
  HardDrive,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  UserRound,
} from 'lucide-react';
import { formatNumber, getClassName, useI18n } from '../i18n';
import { useAccountStore } from '../store/useAccountStore';
import { useCloudSaveStore } from '../store/useCloudSaveStore';
import { isBattleActive, useGameStore } from '../store/useGameStore';
import {
  formatCloudDateTime,
  formatCloudTimeShort,
  triggerSv1aLocalBackupExport,
} from './CloudSaveDialogs';

const PRIMARY_BTN =
  'min-h-[48px] px-6 rounded-lg bg-amber-500 hover:bg-amber-400 active:bg-amber-600 disabled:opacity-50 disabled:cursor-not-allowed text-slate-950 font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-colors';
const QUIET_BTN =
  'min-h-[44px] px-4 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed text-slate-200 font-semibold text-[13px] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors';

function Card({ testId, children }: { testId: string; children: ReactNode }) {
  return (
    <div
      data-testid={testId}
      className="max-w-md rounded-lg border border-slate-800/90 bg-[#0C121D]/95 p-4 space-y-4"
    >
      {children}
    </div>
  );
}

function Notice({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      className="p-2.5 rounded-lg border border-red-500/50 bg-red-500/15 text-[13px] text-red-200 flex items-start gap-2"
    >
      <ShieldAlert className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
      <span>{children}</span>
    </div>
  );
}

function Busy({ label }: { label: string }) {
  return (
    <div
      role="status"
      data-testid="account-busy"
      className="flex items-center gap-2.5 text-sm text-slate-300 py-3"
    >
      <Loader2 className="w-5 h-5 animate-spin text-sky-400 shrink-0" />
      <span>{label}</span>
    </div>
  );
}

/** Signs out; asks first when the latest progress is not on the account yet. */
export function AccountSignOutButton() {
  const { t } = useI18n();
  const signOut = useAccountStore((s) => s.signOut);
  const battleActive = useGameStore((s) =>
    isBattleActive({ screen: s.screen, battle: s.battle })
  );
  const [busy, setBusy] = useState(false);
  const [askForce, setAskForce] = useState(false);
  const [offline, setOffline] = useState(false);

  const run = async (force: boolean) => {
    setBusy(true);
    try {
      const result = await signOut({ force });
      setAskForce(result === 'unsaved');
      setOffline(result === 'offline');
    } finally {
      setBusy(false);
    }
  };

  if (askForce) {
    return (
      <div
        data-testid="account-signout-unsaved"
        className="p-3 rounded-lg border border-amber-500/45 bg-amber-500/10 space-y-2.5 text-[13px] text-amber-100"
      >
        <p className="flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
          <span>{t('account.signOutUnsaved')}</span>
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => setAskForce(false)}
            className={QUIET_BTN}
          >
            <RotateCcw className="w-4 h-4 shrink-0" />
            {t('account.stayBtn')}
          </button>
          <button
            data-tone="stop"
            type="button"
            data-testid="account-signout-force-btn"
            disabled={busy}
            onClick={() => void run(true)}
            className={QUIET_BTN}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {t('account.signOutAnywayBtn')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      {offline && <Notice>{t('account.signOutOffline')}</Notice>}
      <button
        type="button"
        data-testid="account-signout-btn"
        disabled={busy || battleActive}
        onClick={() => void run(false)}
        className={QUIET_BTN}
      >
        {busy ? (
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
        ) : (
          <LogOut className="w-4 h-4 shrink-0" />
        )}
        {t('account.signOutBtn')}
      </button>
    </>
  );
}

function LoginForm() {
  const { t } = useI18n();
  const signIn = useAccountStore((s) => s.signIn);
  const busy = useAccountStore((s) => s.signInBusy);
  const error = useAccountStore((s) => s.error);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    // Passwords are generated without spaces; a pasted one often carries some
    void signIn(username, password.trim());
  };

  const inputCls =
    'w-full min-h-[48px] px-3 rounded-lg border border-slate-700 bg-[#080C14] text-base text-slate-100 focus:outline-none focus:border-amber-400';

  return (
    <Card testId="account-login">
      <div>
        <h2 className="font-display text-lg font-bold text-slate-100">
          {t('account.loginTitle')}
        </h2>
        <p className="text-[13px] text-slate-400 mt-0.5">{t('account.loginHint')}</p>
      </div>
      <form onSubmit={submit} className="space-y-3">
        <div className="space-y-1.5">
          <label htmlFor="account-username" className="block text-[13px] text-slate-300">
            {t('account.username')}
          </label>
          <input
            id="account-username"
            name="username"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className={inputCls}
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="account-password" className="block text-[13px] text-slate-300">
            {t('account.password')}
          </label>
          <input
            id="account-password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputCls}
          />
        </div>
        {error && <Notice>{t(`account.err.${error}`)}</Notice>}
        <button
          type="submit"
          data-testid="account-login-btn"
          disabled={busy || !username.trim() || !password.trim()}
          className={`${PRIMARY_BTN} w-full`}
        >
          {busy ? (
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          ) : (
            <LogIn className="w-4 h-4 shrink-0" />
          )}
          {t('account.loginBtn')}
        </button>
      </form>
    </Card>
  );
}

function SaveChoice() {
  const { lang, t } = useI18n();
  const pending = useCloudSaveStore((s) => s.pendingOverwrite);
  const pilot = useGameStore((s) => s.pilot);
  const chooseAccountSave = useAccountStore((s) => s.chooseAccountSave);
  const chooseDeviceSave = useAccountStore((s) => s.chooseDeviceSave);
  const retry = useAccountStore((s) => s.retry);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const run = async (action: () => Promise<boolean>) => {
    setBusy(true);
    setFailed(false);
    try {
      setFailed(!(await action()));
    } finally {
      setBusy(false);
    }
  };

  const gear = pilot.gears[pilot.activeGearId];
  const line = (name: string, classId: typeof pilot.activeGearId, level: number, credits: number) =>
    `${name} · ${getClassName(lang, classId)} ${t('common.levelShort')}${level} · ${formatNumber(lang, credits)} CR`;

  if (!pending) {
    return (
      <Card testId="account-save-choice">
        <button type="button" onClick={() => void retry()} className={PRIMARY_BTN}>
          <RefreshCw className="w-4 h-4 shrink-0" />
          {t('account.retryBtn')}
        </button>
      </Card>
    );
  }

  return (
    <Card testId="account-save-choice">
      <div>
        <h2 className="font-display text-lg font-bold text-slate-100">
          {t('account.chooseTitle')}
        </h2>
        <p className="text-[13px] text-slate-400 mt-0.5">{t('account.chooseDesc')}</p>
      </div>
      <div className="space-y-3">
        <div className="p-3 rounded-lg border border-amber-500/45 bg-[#080C14] space-y-2.5">
          <div className="text-[13px] font-semibold text-amber-200">
            {t('account.saveOnAccount')}
          </div>
          <div className="text-[13px] text-slate-200">
            {line(
              pending.preview.pilotName,
              pending.preview.activeGearId,
              pending.preview.activeGearLevel,
              pending.preview.credits
            )}
          </div>
          <div className="text-xs text-slate-400 font-mono-nums">
            {formatCloudDateTime(pending.updatedAt, lang)}
          </div>
          <button
            type="button"
            data-testid="account-choose-cloud-btn"
            disabled={busy}
            onClick={() => void run(chooseAccountSave)}
            className={`${PRIMARY_BTN} w-full`}
          >
            <CloudDownload className="w-4 h-4 shrink-0" />
            {t('account.useAccountSaveBtn')}
          </button>
        </div>
        <div className="p-3 rounded-lg border border-slate-800 bg-[#080C14] space-y-2.5">
          <div className="text-[13px] font-semibold text-slate-200">
            {t('account.saveOnDevice')}
          </div>
          <div className="text-[13px] text-slate-200">
            {line(pilot.name || 'Vance', pilot.activeGearId, gear.level, pilot.credits)}
          </div>
          <button
            type="button"
            data-testid="account-choose-device-btn"
            disabled={busy}
            onClick={() => void run(chooseDeviceSave)}
            className={`${QUIET_BTN} w-full`}
          >
            <HardDrive className="w-4 h-4 shrink-0" />
            {t('account.useDeviceSaveBtn')}
          </button>
        </div>
      </div>
      {failed && <Notice>{t('account.saveFailed')}</Notice>}
      <AccountSignOutButton />
    </Card>
  );
}

function ForeignSave() {
  const { t } = useI18n();
  const discard = useAccountStore((s) => s.discardForeignSave);
  const [busy, setBusy] = useState(false);
  const [exported, setExported] = useState(false);
  return (
    <Card testId="account-foreign-save">
      <div>
        <h2 className="font-display text-lg font-bold text-slate-100">
          {t('account.foreignTitle')}
        </h2>
        <p className="text-[13px] text-slate-400 mt-0.5">{t('account.foreignDesc')}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            void triggerSv1aLocalBackupExport().then(
              () => setExported(true),
              () => setExported(false)
            )
          }
          className={QUIET_BTN}
        >
          {exported ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <HardDrive className="w-4 h-4 shrink-0" />
          )}
          {t('account.foreignExportBtn')}
        </button>
        <button
          data-tone="stop"
          type="button"
          data-testid="account-foreign-discard-btn"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            void discard().finally(() => setBusy(false));
          }}
          className={QUIET_BTN}
        >
          <RotateCcw className="w-4 h-4 shrink-0" />
          {t('account.foreignDiscardBtn')}
        </button>
      </div>
      <AccountSignOutButton />
    </Card>
  );
}

/**
 * Replaces the start buttons on the home page until the account may play.
 * Returns null once the campaign buttons can be shown.
 */
export function AccountTitlePanel() {
  const { t } = useI18n();
  const phase = useAccountStore((s) => s.phase);
  const saveStatus = useAccountStore((s) => s.saveStatus);
  const account = useAccountStore((s) => s.account);
  const error = useAccountStore((s) => s.error);
  const retry = useAccountStore((s) => s.retry);

  if (phase === 'loading') return <Busy label={t('account.checking')} />;
  if (phase === 'signed_out') return <LoginForm />;
  if (phase === 'locked') {
    return (
      <Card testId="account-locked">
        <div className="flex items-start gap-2.5">
          <Lock className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div>
            <h2 className="font-display text-lg font-bold text-slate-100">
              {t('account.lockedTitle')}
            </h2>
            <p className="text-[13px] text-slate-400 mt-0.5">
              {t('account.lockedDesc', {
                name: account?.username ?? '',
              })}
            </p>
          </div>
        </div>
        <AccountSignOutButton />
      </Card>
    );
  }
  if (phase === 'ready' && saveStatus === 'choose') return <SaveChoice />;
  if (phase === 'ready' && saveStatus === 'foreign') return <ForeignSave />;
  if (phase === 'error' || saveStatus === 'error') {
    return (
      <Card testId="account-error">
        <Notice>
          {phase === 'error' && error
            ? t(`account.err.${error}`)
            : t('account.saveLoadFailed')}
        </Notice>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void retry()} className={PRIMARY_BTN}>
            <RefreshCw className="w-4 h-4 shrink-0" />
            {t('account.retryBtn')}
          </button>
          <AccountSignOutButton />
        </div>
      </Card>
    );
  }
  if (saveStatus === 'idle' || saveStatus === 'linking') {
    return <Busy label={t('account.loadingSave')} />;
  }
  return null;
}

/** Account block in the save sheet and the settings sheet of the public build. */
export function AccountSaveSection() {
  const { t } = useI18n();
  const account = useAccountStore((s) => s.account);
  const saveStatus = useAccountStore((s) => s.saveStatus);
  const retry = useAccountStore((s) => s.retry);
  const status = useCloudSaveStore((s) => s.status);
  const lastSyncedAt = useCloudSaveStore((s) => s.lastSyncedAt);
  const syncNow = useCloudSaveStore((s) => s.syncNow);
  const openConflictModal = useCloudSaveStore((s) => s.openConflictModal);
  const battleActive = useGameStore((s) =>
    isBattleActive({ screen: s.screen, battle: s.battle })
  );
  if (!account) return null;

  const busy = status === 'saving' || saveStatus === 'linking';
  const statusText = busy
    ? t('cloud.statusSaving')
    : saveStatus === 'waiting'
      ? t('account.saveWaiting')
      : saveStatus !== 'ready'
        ? t('account.saveFailed')
        : status === 'conflict'
          ? t('cloud.statusConflict')
          : status === 'offline'
            ? t('cloud.statusOfflineHint')
            : t('cloud.statusSyncedAt', { time: formatCloudTimeShort(lastSyncedAt) });

  return (
    <section
      data-testid="account-save-section"
      className="p-3.5 rounded-lg border border-slate-800 bg-slate-900/50 space-y-3"
    >
      <div className="flex items-center gap-2 text-[13px] font-semibold text-slate-200">
        <UserRound className="w-4 h-4 text-sky-400 shrink-0" />
        <span className="break-all">
          {t('account.sectionTitle', { name: account.username })}
        </span>
      </div>
      <p className="text-[13px] text-slate-400">{t('account.sectionDesc')}</p>
      <div data-testid="account-save-status" className="text-[13px] text-slate-200">
        {statusText}
      </div>
      <div className="flex flex-wrap gap-2">
        {status === 'conflict' ? (
          <button type="button" onClick={openConflictModal} className={QUIET_BTN}>
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            {t('cloud.resolveConflictBtn')}
          </button>
        ) : (
          <button
            type="button"
            data-testid="account-sync-btn"
            disabled={busy || battleActive || saveStatus === 'waiting'}
            onClick={() => void (saveStatus === 'ready' ? syncNow() : retry())}
            className={QUIET_BTN}
          >
            <RefreshCw className={`w-4 h-4 shrink-0 ${busy ? 'animate-spin' : ''}`} />
            {t('account.saveNowBtn')}
          </button>
        )}
        <AccountSignOutButton />
      </div>
    </section>
  );
}
