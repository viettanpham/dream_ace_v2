/**
 * CLOUD-2: closed-beta account session for the public web build.
 *
 * - Watches Firebase Auth and decides whether the signed-in account may play.
 * - Ties ONE cloud save to the account and reuses the existing encrypted cloud save
 *   engine: a random Save ID + PIN is generated and kept in users/{uid}/private/save.
 *
 * Dev and AI Studio builds are not gated (`isAccountGateActive()` is false there).
 */
import { create } from 'zustand';
import {
  isFirebaseConfigured,
  isGoogleSignedInUser,
  isPublicBuild,
  onFirebaseAuthChange,
  signInWithPassword,
  type AdminAuthUserSummary,
  type PasswordSignInErrorCode,
} from '../lib/firebase';
import {
  FirestoreUserAccounts,
  generateAccountSavePin,
  normalizeUsername,
  usernameToEmail,
  type AccountSaveLink,
  type UserAccountAdapter,
} from '../lib/userAccounts';
import { useCloudConfigStore } from './useCloudConfigStore';
import { getActiveCloudAdapter, useCloudSaveStore } from './useCloudSaveStore';
import { isBattleActive, useGameStore } from './useGameStore';

export const ACCOUNT_CACHE_STORAGE_KEY = 'dreamace_account_v1';
export const ACCOUNT_LOCAL_SAVE_STORAGE_KEY = 'dreamace_account_local_save_v1';
const ACCESS_RECHECK_MS = 10 * 60 * 1000;

export type AccountPhase =
  | 'loading'
  | 'signed_out'
  | 'ready'
  | 'locked'
  | 'no_access'
  | 'error';

/**
 * waiting: no campaign exists yet, the save is created once the player starts one.
 * choose: the account save and the save on this device differ, the player picks one.
 * foreign: the save on this device belongs to another account.
 */
export type AccountSaveStatus =
  | 'idle'
  | 'linking'
  | 'waiting'
  | 'choose'
  | 'foreign'
  | 'ready'
  | 'error';

export interface AccountInfo {
  uid: string;
  username: string;
  isOwner: boolean;
  isMod: boolean;
}

interface LocalSaveTag {
  uid: string;
  username: string;
  dirty: boolean;
}

export interface AccountState {
  phase: AccountPhase;
  account: AccountInfo | null;
  saveStatus: AccountSaveStatus;
  signInBusy: boolean;
  signInError: PasswordSignInErrorCode | 'invalid_username' | null;
  signIn: (username: string, password: string) => Promise<boolean>;
  handleAuthUser: (user: AdminAuthUserSummary | null) => Promise<void>;
  retry: () => Promise<void>;
  linkAccountSave: () => Promise<void>;
  chooseAccountSave: () => Promise<boolean>;
  chooseDeviceSave: () => Promise<boolean>;
  discardForeignSave: () => Promise<void>;
  /** `unsaved` means the latest progress could not be uploaded; call again with force. */
  signOut: (opts?: { force?: boolean }) => Promise<'ok' | 'battle' | 'unsaved'>;
}

let adapter: UserAccountAdapter = new FirestoreUserAccounts();
let gateOverride: boolean | null = null;

export function getUserAccountAdapter(): UserAccountAdapter {
  return adapter;
}

export function setUserAccountAdapterForTests(next: UserAccountAdapter | null): void {
  adapter = next ?? new FirestoreUserAccounts();
}

export function setAccountGateForTests(value: boolean | null): void {
  gateOverride = value;
}

/** True when a beta account is required to play (public web build only). */
export function isAccountGateActive(): boolean {
  return gateOverride ?? (isPublicBuild() && isFirebaseConfigured());
}

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage is blocked: the session still works, only without the local hints
  }
}

const readLocalTag = () => readJson<LocalSaveTag>(ACCOUNT_LOCAL_SAVE_STORAGE_KEY);

function tagLocalSave(dirty: boolean): void {
  const { account } = useAccountStore.getState();
  if (!account) return;
  const cur = readLocalTag();
  if (cur?.uid === account.uid && cur.dirty === dirty) return;
  writeJson(ACCOUNT_LOCAL_SAVE_STORAGE_KEY, {
    uid: account.uid,
    username: account.username,
    dirty,
  } satisfies LocalSaveTag);
}

function isPermissionDenied(error: unknown): boolean {
  return (error as { code?: unknown } | null)?.code === 'permission-denied';
}

/** Clears the campaign on this device but keeps the config this device is using. */
function clearLocalCampaign(): void {
  const { adminConfig } = useGameStore.getState();
  useGameStore.getState().resetCampaign();
  useGameStore.setState({ adminConfig });
  writeJson(ACCOUNT_LOCAL_SAVE_STORAGE_KEY, null);
}

/** Importing a save jumps into the hangar; go home so "Continue" runs the world catch-up. */
function afterAccountSaveLoaded(): void {
  useGameStore.setState({ screen: 'TITLE' });
  tagLocalSave(false);
}

/** Increases on every session change so late async results are ignored. */
let sessionRun = 0;
let lastUser: AdminAuthUserSummary | null = null;
let lastAccessCheckAt = 0;
let linkInFlight: Promise<void> | null = null;

async function runLink(): Promise<void> {
  const run = sessionRun;
  const { account, phase } = useAccountStore.getState();
  if (!account || phase !== 'ready') return;
  const stale = () => run !== sessionRun;
  const done = (saveStatus: AccountSaveStatus) => {
    if (!stale()) useAccountStore.setState({ saveStatus });
  };
  const hasLocal = () => useGameStore.getState().hasSaveData;
  const cloud = () => useCloudSaveStore.getState();

  done('linking');
  try {
    await cloud().hydrateCloudSession();
    if (stale()) return;

    const tag = readLocalTag();
    if (tag && tag.uid !== account.uid) {
      if (hasLocal()) return done('foreign');
      await cloud().disconnectCloud();
      writeJson(ACCOUNT_LOCAL_SAVE_STORAGE_KEY, null);
    }

    let link = await adapter.getSaveLink(account.uid);
    if (stale()) return;
    let deadSaveId: string | undefined;

    for (let attempt = 0; attempt < 2; attempt += 1) {
      if (link) {
        if (cloud().saveId === link.saveId && hasLocal()) {
          const remote = await getActiveCloudAdapter().getSave(link.saveId);
          if (stale()) return;
          if (remote && remote.rev === cloud().lastKnownRev) {
            if (!cloud().credentials) {
              const unlocked = await cloud().unlockWithPin(link.pin, true);
              if (!unlocked.ok) return done('error');
            }
            return done('ready');
          }
        }
        const clean = tag?.uid === account.uid && !tag.dirty;
        const opened = await cloud().openRemoteSave(
          link.saveId,
          link.pin,
          true,
          'account'
        );
        if (stale()) return;
        if (opened.ok) {
          if (opened.needsOverwriteConfirm) {
            if (!clean) return done('choose');
            const applied = await cloud().confirmPendingOverwrite();
            if (!applied.ok) return done('error');
          }
          afterAccountSaveLoaded();
          return done('ready');
        }
        if (opened.errorCode !== 'NOT_FOUND') return done('error');
        deadSaveId = link.saveId;
      }

      if (!hasLocal()) return done('waiting');

      const pin = generateAccountSavePin();
      const pilotAtUpload = useGameStore.getState().pilot;
      const created = await cloud().createCloudSave(pin, true);
      if (stale()) return;
      if (!created.ok || !created.saveId) return done('error');
      const mine: AccountSaveLink = { saveId: created.saveId, pin };
      const inForce = await adapter.claimSaveLink(account.uid, mine, deadSaveId);
      if (stale()) return;
      if (inForce.saveId === mine.saveId) {
        tagLocalSave(useGameStore.getState().pilot !== pilotAtUpload);
        return done('ready');
      }
      // Another device linked a save first: compare with that one instead
      link = inForce;
    }
    done('error');
  } catch (error) {
    console.warn('[Account] Could not link the account save:', error);
    done('error');
  }
}

export const useAccountStore = create<AccountState>((set, get) => ({
  phase: 'loading',
  account: null,
  saveStatus: 'idle',
  signInBusy: false,
  signInError: null,

  signIn: async (usernameInput, password) => {
    const username = normalizeUsername(usernameInput);
    if (!username || password.length === 0) {
      set({ signInError: username ? 'wrong_credentials' : 'invalid_username' });
      return false;
    }
    set({ signInBusy: true, signInError: null });
    const res = await signInWithPassword(usernameToEmail(username), password);
    set({ signInBusy: false, signInError: res.ok ? null : res.errorCode });
    return res.ok;
  },

  handleAuthUser: async (user) => {
    const run = ++sessionRun;
    lastUser = user;
    if (!isGoogleSignedInUser(user)) {
      set({ phase: 'signed_out', account: null, saveStatus: 'idle' });
      return;
    }
    const { uid } = user;
    // A repeat check of the account that is already playing must not interrupt it
    const wasReady = get().phase === 'ready' && get().account?.uid === uid;
    if (!wasReady) set({ phase: 'loading', account: null, saveStatus: 'idle' });

    let account: AccountInfo;
    try {
      const [record, isOwner] = await Promise.all([
        adapter.getUser(uid),
        adapter.isOwner(uid),
      ]);
      if (run !== sessionRun) return;
      if (!isOwner && (!record || record.isLocked)) {
        writeJson(ACCOUNT_CACHE_STORAGE_KEY, null);
        set({
          phase: record ? 'locked' : 'no_access',
          account: {
            uid,
            username: record?.username ?? user.displayName ?? uid,
            isOwner: false,
            isMod: false,
          },
          saveStatus: 'idle',
        });
        return;
      }
      account = {
        uid,
        username: record?.username ?? user.displayName ?? 'Admin',
        isOwner,
        isMod: record?.isMod === true,
      };
      lastAccessCheckAt = Date.now();
      writeJson(ACCOUNT_CACHE_STORAGE_KEY, account);
      if (record && !wasReady) {
        void adapter.markLogin(uid).catch(() => undefined);
      }
    } catch (error) {
      if (run !== sessionRun) return;
      // No network: an account that was let in before on this device may keep playing
      const cached = readJson<AccountInfo>(ACCOUNT_CACHE_STORAGE_KEY);
      if (wasReady) return;
      if (isPermissionDenied(error) || cached?.uid !== uid) {
        set({ phase: 'error' });
        return;
      }
      account = cached;
    }

    set({ phase: 'ready', account });
    if (!wasReady) await get().linkAccountSave();
  },

  retry: async () => {
    if (get().phase === 'ready') await get().linkAccountSave();
    else await get().handleAuthUser(lastUser);
  },

  linkAccountSave: () => {
    if (!linkInFlight) {
      const run = sessionRun;
      linkInFlight = runLink().finally(() => {
        linkInFlight = null;
        // The session changed while linking: link the new account now
        if (run !== sessionRun && get().phase === 'ready') {
          void get().linkAccountSave();
        }
      });
    }
    return linkInFlight;
  },

  chooseAccountSave: async () => {
    const res = await useCloudSaveStore.getState().confirmPendingOverwrite();
    if (!res.ok) {
      if (!useCloudSaveStore.getState().pendingOverwrite) set({ saveStatus: 'error' });
      return false;
    }
    afterAccountSaveLoaded();
    set({ saveStatus: 'ready' });
    return true;
  },

  chooseDeviceSave: async () => {
    const res = await useCloudSaveStore.getState().keepLocalOverPending();
    if (!res.ok) {
      // The account save moved on meanwhile: load it again and ask again
      if (res.conflict) await get().linkAccountSave();
      return false;
    }
    tagLocalSave(false);
    set({ saveStatus: 'ready' });
    return true;
  },

  discardForeignSave: async () => {
    await useCloudSaveStore.getState().disconnectCloud();
    clearLocalCampaign();
    await get().linkAccountSave();
  },

  signOut: async (opts) => {
    if (isBattleActive()) return 'battle';
    const { phase, saveStatus } = get();
    const cloud = useCloudSaveStore.getState();
    const hasLocal = useGameStore.getState().hasSaveData;
    // A save that belongs to someone else stays on the device untouched
    const ownsLocal = phase === 'ready' && saveStatus !== 'foreign';

    if (ownsLocal && hasLocal && !opts?.force) {
      if (saveStatus !== 'ready') return 'unsaved';
      if (readLocalTag()?.dirty !== false) {
        const res = await cloud.syncNow();
        if (!res.ok) return 'unsaved';
      }
    }

    sessionRun += 1;
    set({ phase: 'signed_out', account: null, saveStatus: 'idle', signInError: null });
    writeJson(ACCOUNT_CACHE_STORAGE_KEY, null);
    if (ownsLocal) {
      await cloud.disconnectCloud();
      clearLocalCampaign();
    }
    await useCloudConfigStore.getState().signOutAdmin();
    return 'ok';
  },
}));

/** Starts the account session. Does nothing when no account is required. */
export function attachAccountListeners(): () => void {
  if (!isAccountGateActive()) return () => undefined;

  const unsubAuth = onFirebaseAuthChange((user) => {
    void useAccountStore.getState().handleAuthUser(user);
  });

  const unsubGame = useGameStore.subscribe((next, prev) => {
    const { phase, saveStatus, linkAccountSave } = useAccountStore.getState();
    if (phase !== 'ready') return;
    if (saveStatus === 'ready') {
      if (next.pilot !== prev.pilot) tagLocalSave(true);
      return;
    }
    const campaignStarted = next.hasSaveData && !prev.hasSaveData;
    const battleEnded = isBattleActive(prev) && !isBattleActive(next);
    if (
      (saveStatus === 'waiting' && campaignStarted) ||
      (saveStatus === 'error' && battleEnded)
    ) {
      // Let the action that changed the campaign finish its own updates first
      setTimeout(() => void linkAccountSave(), 0);
    }
  });

  // An upload makes the device copy clean, unless the game moved on meanwhile
  let pilotAtUpload: unknown = null;
  const unsubCloud = useCloudSaveStore.subscribe((next, prev) => {
    if (next.status === 'saving' && prev.status !== 'saving') {
      pilotAtUpload = useGameStore.getState().pilot;
    }
    if (next.lastKnownRev !== prev.lastKnownRev && next.saveId === prev.saveId) {
      if (useAccountStore.getState().saveStatus === 'ready') {
        tagLocalSave(useGameStore.getState().pilot !== pilotAtUpload);
      }
      pilotAtUpload = null;
    }
  });

  const onVisibility = () => {
    const { phase, saveStatus, handleAuthUser } = useAccountStore.getState();
    if (phase !== 'ready') return;
    if (document.visibilityState === 'hidden') {
      const cloud = useCloudSaveStore.getState();
      if (
        saveStatus === 'ready' &&
        cloud.status !== 'saving' &&
        cloud.status !== 'conflict' &&
        readLocalTag()?.dirty
      ) {
        void cloud.syncNow({ isAutosave: true });
      }
    } else if (Date.now() - lastAccessCheckAt > ACCESS_RECHECK_MS) {
      void handleAuthUser(lastUser);
    }
  };

  const onOnline = () => {
    const { phase, saveStatus, retry } = useAccountStore.getState();
    if (phase === 'error' || (phase === 'ready' && saveStatus === 'error')) {
      void retry();
    }
  };

  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('online', onOnline);
  return () => {
    unsubAuth();
    unsubGame();
    unsubCloud();
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('online', onOnline);
  };
}
