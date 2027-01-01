import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Check, Copy, KeyRound, Loader2, Lock, LockOpen, RefreshCw, Shield, ShieldCheck, UserPlus } from 'lucide-react';
import { createAccounts } from '../../engine/accountBatch';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { ApiError } from '../../lib/api';
import {
  ACCOUNT_BATCH_MAX,
  ACCOUNT_NOTE_MAX,
  ACCOUNT_PASSWORD_MIN,
  accountApi,
  type AccountFlags,
  type AccountPassword,
  type AccountRole,
  type UserAccountRecord,
} from '../../lib/userAccounts';
import { useCloudConfigStore } from '../../store/useCloudConfigStore';
import { copyTextToClipboard, formatCloudDateTime } from '../CloudSaveDialogs';

const BTN =
  'min-h-[44px] sm:min-h-[36px] px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-semibold text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer';
const INPUT =
  'w-full min-h-[44px] sm:min-h-[36px] px-2.5 rounded border border-slate-700 bg-slate-950 text-sm text-slate-100 focus:outline-none focus:border-amber-400';

const ERROR_CODES = [
  'invalid_name',
  'weak_password',
  'name_taken',
  'forbidden',
  'network',
  'db_not_bound',
] as const;

function toErrorKey(code: string): TranslationKey {
  const known = ERROR_CODES.find((c) => c === code);
  return `admin.accounts.err.${known ?? 'unknown'}`;
}

/**
 * Admins create accounts and switch the Admin / Mod / Lock flags.
 * With `modView` (moderators) only the list and the lock of ordinary players is offered.
 */
export function BetaAccountsAdminBlock({
  onFlash,
  modView = false,
}: {
  onFlash?: (msg: string) => void;
  modView?: boolean;
}) {
  const { lang, t } = useI18n();
  const authUser = useCloudConfigStore((s) => s.authUser);
  const isAdmin = useCloudConfigStore((s) => s.isAdmin);

  const [users, setUsers] = useState<UserAccountRecord[]>([]);
  const [role, setRole] = useState<AccountRole>('player');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState('tester');
  const [count, setCount] = useState('10');
  const [note, setNote] = useState('');
  const [progress, setProgress] = useState<string | null>(null);
  const [created, setCreated] = useState<AccountPassword[]>([]);
  const [copied, setCopied] = useState(false);
  const [search, setSearch] = useState('');
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);

  const uid = authUser?.uid;

  const reload = useCallback(async () => {
    if (!uid) return;
    setLoading(true);
    try {
      setUsers(await accountApi.list());
      setErrorKey(null);
    } catch (error) {
      setErrorKey(toErrorKey(error instanceof ApiError ? error.code : ''));
    } finally {
      setLoading(false);
    }
  }, [uid]);

  useEffect(() => {
    if (isAdmin || modView) void reload();
  }, [isAdmin, modView, reload]);

  const createdText = useMemo(
    () =>
      [
        window.location.origin,
        ...created.map((a) =>
          t('admin.accounts.copyLine', { name: a.username, password: a.password })
        ),
      ].join('\n'),
    [created, t]
  );

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q
      ? users.filter((u) => `${u.username} ${u.note}`.toLowerCase().includes(q))
      : users;
  }, [users, search]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setErrorKey(null);
    setCopied(false);
    setProgress('0');
    const res = await createAccounts({
      name,
      count: Number(count),
      role,
      note,
      password,
      onProgress: (done, total) => setProgress(`${done}/${total}`),
    });
    // Keep earlier batches: these passwords cannot be shown again
    setCreated((prev) => [...prev, ...res.created]);
    if (res.created.length > 0) {
      setPassword('');
      onFlash?.(t('admin.accounts.createdFlash', { count: res.created.length }));
    }
    await reload();
    if (res.errorCode) setErrorKey(toErrorKey(res.errorCode));
    setProgress(null);
  };

  const handleReset = async (user: UserAccountRecord) => {
    setBusyUid(user.id);
    setErrorKey(null);
    setCopied(false);
    try {
      const fresh = await accountApi.resetPassword(user.id);
      setCreated((prev) => [...prev.filter((a) => a.username !== fresh.username), fresh]);
    } catch (error) {
      setErrorKey(toErrorKey(error instanceof ApiError ? error.code : ''));
    } finally {
      setBusyUid(null);
    }
  };

  const handlePatch = async (user: UserAccountRecord, patch: AccountFlags) => {
    setBusyUid(user.id);
    setErrorKey(null);
    try {
      await accountApi.setFlags(user.id, patch);
      setUsers((prev) => prev.map((u) => (u.id === user.id ? { ...u, ...patch } : u)));
    } catch (error) {
      setErrorKey(toErrorKey(error instanceof ApiError ? error.code : ''));
    } finally {
      setBusyUid(null);
    }
  };

  if (!isAdmin && !modView) {
    return (
      <div data-testid="admin-accounts-signin" className="space-y-2 text-xs text-slate-300">
        <p>{t('admin.accounts.needAdmin')}</p>
      </div>
    );
  }

  const creating = progress !== null;

  return (
    <div data-testid="admin-accounts-block" className="space-y-4 min-w-0">
      {!modView && (
        <form onSubmit={(e) => void handleCreate(e)} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end">
            <label className="space-y-1 text-xs text-slate-400">
              <span>{t('admin.accounts.nameLabel')}</span>
              <input
                data-testid="admin-accounts-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={20}
                autoCapitalize="none"
                spellCheck={false}
                className={INPUT}
              />
            </label>
            <label className="space-y-1 text-xs text-slate-400">
              <span>{t('admin.accounts.countLabel')}</span>
              <input
                data-testid="admin-accounts-count"
                type="number"
                min={1}
                max={ACCOUNT_BATCH_MAX}
                value={count}
                onChange={(e) => setCount(e.target.value)}
                className={INPUT}
              />
            </label>
            <label className="space-y-1 text-xs text-slate-400">
              <span>{t('admin.accounts.noteLabel')}</span>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={ACCOUNT_NOTE_MAX}
                className={INPUT}
              />
            </label>
            <label className="space-y-1 text-xs text-slate-400">
              <span>{t('admin.accounts.roleLabel')}</span>
              <select
                data-testid="admin-accounts-role"
                value={role}
                onChange={(e) => setRole(e.target.value as AccountRole)}
                className={INPUT}
              >
                <option value="player">{t('admin.accounts.rolePlayer')}</option>
                <option value="mod">{t('admin.accounts.roleMod')}</option>
                <option value="admin">{t('admin.accounts.roleAdmin')}</option>
              </select>
            </label>
            <label className="space-y-1 text-xs text-slate-400">
              <span>{t('admin.accounts.passwordLabel')}</span>
              <input
                data-testid="admin-accounts-password"
                value={Number(count) === 1 ? password : ''}
                onChange={(e) => setPassword(e.target.value)}
                disabled={Number(count) !== 1}
                minLength={ACCOUNT_PASSWORD_MIN}
                placeholder={t('admin.accounts.passwordAuto')}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                className={`${INPUT} disabled:opacity-60`}
              />
            </label>
            <button
              type="submit"
              data-testid="admin-accounts-create-btn"
              disabled={creating || loading}
              className={`${BTN} border-amber-500/60 bg-amber-500/15 text-amber-200`}
            >
              {creating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <UserPlus className="w-4 h-4" />
              )}
              {creating
                ? t('admin.accounts.creating', { progress })
                : t('admin.accounts.createBtn')}
            </button>
          </div>
          <p className="text-xs text-slate-400">
            {t('admin.accounts.createHint', { max: ACCOUNT_BATCH_MAX })}
          </p>
        </form>
      )}

      {errorKey && (
        <div
          role="alert"
          data-testid="admin-accounts-error"
          className="p-2.5 rounded border border-rose-500/50 bg-rose-500/10 text-xs text-rose-200"
        >
          {t(errorKey)}
        </div>
      )}

      {created.length > 0 && (
        <div
          data-testid="admin-accounts-created"
          className="p-3 rounded border border-emerald-500/45 bg-emerald-500/10 space-y-2"
        >
          <div className="text-xs font-semibold text-emerald-200">
            {t('admin.accounts.passwordsTitle', { count: created.length })}
          </div>
          <textarea
            readOnly
            value={createdText}
            rows={Math.min(10, created.length + 1)}
            onFocus={(e) => e.currentTarget.select()}
            className="w-full p-2 rounded border border-slate-700 bg-slate-950 text-[13px] font-mono text-slate-100"
          />
          <button
            type="button"
            data-testid="admin-accounts-copy-btn"
            onClick={() => void copyTextToClipboard(createdText).then(setCopied)}
            className={BTN}
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            {copied ? t('cloud.copiedBtn') : t('admin.accounts.copyAllBtn')}
          </button>
        </div>
      )}

      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="text-xs font-semibold text-slate-200">
            {t('admin.accounts.listTitle', { count: users.length })}
          </div>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('admin.accounts.searchPlaceholder')}
            aria-label={t('admin.accounts.searchPlaceholder')}
            className={`${INPUT} sm:max-w-[14rem]`}
          />
          <button type="button" disabled={loading} onClick={() => void reload()} className={BTN}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            {t('admin.configOnline.refreshBtn')}
          </button>
        </div>
        {shown.length === 0 && !loading && (
          <p className="text-xs text-slate-400">{t('admin.accounts.empty')}</p>
        )}
        <ul className="space-y-1.5">
          {shown.map((u) => {
            const isSelf = u.id === uid;
            const rowBusy = busyUid === u.id;
            return (
              <li
                key={u.id}
                data-testid={`admin-accounts-row-${u.username}`}
                className="p-2.5 rounded border border-slate-800 bg-slate-900/50 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="text-[13px] font-semibold text-slate-100 break-all">
                    {u.username}
                    {u.note && <span className="font-normal text-slate-400"> · {u.note}</span>}
                  </div>
                  <div className="text-xs text-slate-400">
                    {u.lastLoginAt
                      ? t('admin.accounts.lastLogin', {
                          time: formatCloudDateTime(u.lastLoginAt, lang),
                        })
                      : t('admin.accounts.neverLoggedIn')}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {!modView && (
                    <>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={u.isAdmin}
                        data-testid={`admin-accounts-admin-${u.username}`}
                        disabled={rowBusy || isSelf}
                        onClick={() => void handlePatch(u, { isAdmin: !u.isAdmin })}
                        className={`${BTN} ${u.isAdmin ? '!border-amber-400 !bg-amber-500/20 !text-amber-200' : ''}`}
                      >
                        <ShieldCheck className="w-4 h-4" />
                        {t(u.isAdmin ? 'admin.accounts.adminOn' : 'admin.accounts.adminOff')}
                      </button>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={u.isMod}
                        data-testid={`admin-accounts-mod-${u.username}`}
                        disabled={rowBusy || isSelf}
                        onClick={() => void handlePatch(u, { isMod: !u.isMod })}
                        className={`${BTN} ${u.isMod ? '!border-sky-400 !bg-sky-500/20 !text-sky-200' : ''}`}
                      >
                        <Shield className="w-4 h-4" />
                        {t(u.isMod ? 'admin.accounts.modOn' : 'admin.accounts.modOff')}
                      </button>
                      <button
                        type="button"
                        data-testid={`admin-accounts-reset-${u.username}`}
                        disabled={rowBusy || isSelf}
                        onClick={() => void handleReset(u)}
                        className={BTN}
                      >
                        <KeyRound className="w-4 h-4" />
                        {t('admin.accounts.resetBtn')}
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={u.isLocked}
                    data-testid={`admin-accounts-lock-${u.username}`}
                    disabled={rowBusy || isSelf || (modView && (u.isAdmin || u.isMod))}
                    onClick={() => void handlePatch(u, { isLocked: !u.isLocked })}
                    className={`${BTN} ${u.isLocked ? '!border-rose-400 !bg-rose-500/20 !text-rose-200' : ''}`}
                  >
                    {u.isLocked ? <Lock className="w-4 h-4" /> : <LockOpen className="w-4 h-4" />}
                    {t(u.isLocked ? 'admin.accounts.lockOn' : 'admin.accounts.lockOff')}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
