/**
 * Account session of the public web build.
 *
 * The Dream Ace server decides who is signed in, which flags they have and which save is
 * theirs; this store only mirrors its answers. The save itself goes through the existing
 * cloud save engine (revisions, conflicts) with a Save ID + PIN that the server keeps.
 *
 * Dev and AI Studio builds have no server and no sign-in (`isServerMode()` is false).
 */
import { create } from 'zustand';
import { normalizeSaveId } from '../engine/cloudSave';
import { ApiError, setSessionEndedHandler } from '../lib/api';
import { isServerMode } from '../lib/serverMode';
import { setServerAdmin } from '../lib/firebase';
import {
  accountApi,
  generateAccountSavePin,
  type AccountSaveLink,
  type SessionUser,
} from '../lib/userAccounts';
import { resetCampaignKeepConfig, useCloudConfigStore } from './useCloudConfigStore';
import { getActiveCloudAdapter, useCloudSaveStore } from './useCloudSaveStore';
import { isBattleActive, useGameStore } from './useGameStore';

export const ACCOUNT_LOCAL_SAVE_STORAGE_KEY = 'dreamace_account_local_save_v1';
const ACCESS_RECHECK_MS = 10 * 60 * 1000;

export type AccountPhase = 'loading' | 'signed_out' | 'ready' | 'locked' | 'error';

const SIGN_IN_ERRORS = [
  'wrong_credentials',
  'locked',
  'too_many_requests',
  'network',
  'db_not_bound',
  'server_error',
] as const;
export type SignInError = (typeof SIGN_IN_ERRORS)[number];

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

interface LocalSaveTag {
  uid: string;
  username: string;
  dirty: boolean;
}

export interface AccountState {
  phase: AccountPhase;
  account: SessionUser | null;
  saveStatus: AccountSaveStatus;
  signInBusy: boolean;
  /** Why the sign-in or the start-up check failed. */
  error: SignInError | null;
  signIn: (username: string, password: string) => Promise<boolean>;
  /** Asks the server who is signed in. Does not interrupt an account that is playing. */
  refresh: () => Promise<void>;
  retry: () => Promise<void>;
  linkAccountSave: () => Promise<void>;
  chooseAccountSave: () => Promise<boolean>;
  chooseDeviceSave: () => Promise<boolean>;
  discardForeignSave: () => Promise<void>;
  /**
   * unsaved: the latest progress could not be uploaded; call again with force.
   * offline: only the server can end the session, and it could not be reached.
   */
  /** New game: also deletes the campaign on the server. False when nothing was deleted. */
  resetCampaign: () => Promise<boolean>;
  signOut: (opts?: { force?: boolean }) => Promise<'ok' | 'battle' | 'unsaved' | 'offline'>;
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
  if (cur?.uid === account.id && cur.dirty === dirty) return;
  writeJson(ACCOUNT_LOCAL_SAVE_STORAGE_KEY, {
    uid: account.id,
    username: account.username,
    dirty,
  } satisfies LocalSaveTag);
}

function toSignInError(error: unknown): SignInError {
  const code = error instanceof ApiError ? error.code : '';
  return SIGN_IN_ERRORS.find((known) => known === code) ?? 'server_error';
}

/** Clears the campaign on this device but keeps the config this device is using. */
function clearLocalCampaign(): void {
  resetCampaignKeepConfig();
  writeJson(ACCOUNT_LOCAL_SAVE_STORAGE_KEY, null);
}

/** Importing a save jumps into the hangar; go home so "Continue" runs the world catch-up. */
function afterAccountSaveLoaded(): void {
  useGameStore.setState({ screen: 'TITLE' });
  tagLocalSave(false);
}

/** Increases on every session change so late async results are ignored. */
let sessionRun = 0;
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
    if (tag && tag.uid !== account.id) {
      if (hasLocal()) return done('foreign');
      await cloud().disconnectCloud();
      writeJson(ACCOUNT_LOCAL_SAVE_STORAGE_KEY, null);
    }

    let link = await accountApi.getSaveLink();
    if (stale()) return;
    let deadSaveId: string | undefined;

    for (let attempt = 0; attempt < 2; attempt += 1) {
      if (link) {
        if (normalizeSaveId(cloud().saveId ?? '') === link.saveId && hasLocal()) {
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
        const clean = tag?.uid === account.id && !tag.dirty;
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
      // The cloud store may report the ID in its display form (XXXXX-XXXXX)
      const saveId = created.ok ? normalizeSaveId(created.saveId ?? '') : null;
      if (!saveId) return done('error');
      const mine: AccountSaveLink = { saveId, pin };
      const inForce = await accountApi.claimSaveLink(mine, deadSaveId);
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

/** Shows or hides everything that depends on who is signed in. */
function applyUser(user: SessionUser | null): void {
  setServerAdmin(user?.isAdmin === true);
  useCloudConfigStore.getState().applyServerUser(user);
}

async function enter(user: SessionUser): Promise<void> {
  const { phase, account } = useAccountStore.getState();
  const wasPlaying = phase === 'ready' && account?.id === user.id;
  if (!wasPlaying) {
    sessionRun += 1;
    useAccountStore.setState({ saveStatus: 'idle' });
  }
  lastAccessCheckAt = Date.now();
  useAccountStore.setState({ phase: 'ready', account: user, error: null });
  if (!wasPlaying || account.isAdmin !== user.isAdmin) applyUser(user);
  const config = useCloudConfigStore.getState();
  void (wasPlaying ? config.refreshOnlineConfig() : config.syncServerConfig());
  if (!wasPlaying) await useAccountStore.getState().linkAccountSave();
}

function leave(phase: 'signed_out' | 'locked', account: SessionUser | null = null): void {
  sessionRun += 1;
  useAccountStore.setState({ phase, account, saveStatus: 'idle', error: null });
  applyUser(null);
}

export const useAccountStore = create<AccountState>((set, get) => ({
  phase: 'loading',
  account: null,
  saveStatus: 'idle',
  signInBusy: false,
  error: null,

  signIn: async (username, password) => {
    set({ signInBusy: true, error: null });
    try {
      const user = await accountApi.login(username, password);
      set({ signInBusy: false });
      await enter(user);
      return true;
    } catch (error) {
      set({ signInBusy: false, error: toSignInError(error) });
      return false;
    }
  },

  refresh: async () => {
    const run = sessionRun;
    try {
      const user = await accountApi.me();
      if (run === sessionRun) await enter(user);
    } catch (error) {
      // Someone signed in or out meanwhile: this answer is about the old session
      if (run !== sessionRun) return;
      const code = error instanceof ApiError ? error.code : '';
      if (code === 'signed_out') {
        leave('signed_out');
      } else if (code === 'locked') {
        const username = String((error as ApiError).data.username ?? '');
        leave('locked', { id: '', username, isAdmin: false, isMod: false });
      } else if (get().phase !== 'ready') {
        // A short connection loss must not stop someone who is already playing
        set({ phase: 'error', error: toSignInError(error) });
      }
    }
  },

  retry: async () => {
    if (get().phase === 'ready') await get().linkAccountSave();
    else {
      set({ phase: 'loading' });
      await get().refresh();
    }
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

  resetCampaign: async () => {
    if (isBattleActive()) return false;
    // Only a save that is open here may be deleted, never one the player has not seen
    if (get().saveStatus === 'ready') {
      try {
        await accountApi.deleteCampaign();
      } catch {
        return false;
      }
      await useCloudSaveStore.getState().disconnectCloud();
    }
    clearLocalCampaign();
    await get().linkAccountSave();
    return true;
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

    try {
      await accountApi.logout();
    } catch {
      return 'offline';
    }
    if (ownsLocal) {
      await cloud.disconnectCloud();
      clearLocalCampaign();
    }
    leave('signed_out');
    return 'ok';
  },
}));

/** Starts the account session. Does nothing when no account is required. */
export function attachAccountListeners(): () => void {
  if (!isServerMode()) return () => undefined;

  sessionRun += 1;
  setServerAdmin(false);
  setSessionEndedHandler(() => {
    const { phase, refresh } = useAccountStore.getState();
    if (phase === 'ready') void refresh();
  });
  void useAccountStore.getState().refresh();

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
    const { phase, saveStatus, refresh } = useAccountStore.getState();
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
      void refresh();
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
    setSessionEndedHandler(null);
    unsubGame();
    unsubCloud();
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('online', onOnline);
  };
}
