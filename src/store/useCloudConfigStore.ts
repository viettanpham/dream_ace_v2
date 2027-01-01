import { create } from 'zustand';
import { isServerMode } from '../lib/serverMode';
import type { SessionUser } from '../lib/userAccounts';
import {
  CONFIG_CLOUD_FETCH_TIMEOUT_MS,
  CONFIG_CLOUD_FORMAT_VERSION,
  CONFIG_CLOUD_HISTORY_LIMIT,
  computeSectionDiffCounts,
  fetchLiveOnlineConfig,
  fetchOnlineConfigHistory,
  getDefaultConfigCloudAdapter,
  parseOnlineConfigSections,
  publishOnlineConfigFromAdmin,
  publishOnlineConfigSections,
  registerEffectiveOnlineConfigResolver,
  type ConfigCloudAdapter,
  type ConfigCloudErrorCode,
  type OnlineConfigDocument,
} from '../engine/configCloud';
import {
  CONFIG_CLOUD_ENABLED,
  CONFIG_SECTION_IDS,
  type ConfigLoadWarning,
  type ConfigSectionCheckReport,
} from '../engine/configLoader';
import { setRuntimeMaxLevel } from '../data/balance';
import { setActiveMapPack } from '../data/maps';
import { createDefaultAdminConfig, sanitizeAdminConfig } from '../engine/migration';
import {
  clearAdminCheckCache,
  getCurrentAuthUser,
  isAdminUser,
  isGoogleSignedInUser,
  isPublicBuild,
  onFirebaseAuthChange,
  signInWithGoogle,
  signOutGoogle,
  type AdminAuthErrorCode,
  type AdminAuthUserSummary,
} from '../lib/firebase';
import type { AdminConfig } from '../types/game';
import {
  isBattleActive,
  isWorldCatchUpRunning,
  useGameStore,
} from './useGameStore';

/** Separate localStorage key for cached online config (independent from player save). */
export const ONLINE_CONFIG_CACHE_STORAGE_KEY = 'dreamAce.onlineConfig.v1';
/** Per-device admin preference: 'draft' (local adminConfig) or 'online'. */
export const ADMIN_CONFIG_MODE_STORAGE_KEY = 'dreamAce.configMode.v1';
/** Local backup of an admin's draft when temporarily viewing 'online' mode on this device. */
export const ADMIN_DRAFT_BACKUP_STORAGE_KEY = 'dreamAce.adminDraft.v1';

export type AdminDeviceConfigMode = 'draft' | 'online';

export interface CloudConfigErrorMeta {
  byteSize?: number;
  maxBytes?: number;
  actualRev?: number;
}

export interface PullOnlineResult {
  ok: boolean;
  reason?: 'confirm_required' | 'no_online_config';
}

export interface CloudConfigStoreState {
  authUser: AdminAuthUserSummary | null;
  isAdmin: boolean;
  authBusy: boolean;
  authErrorCode: AdminAuthErrorCode | null;

  onlineDoc: OnlineConfigDocument | null;
  onlineConfig: AdminConfig | null;
  onlineReport: ConfigSectionCheckReport[];
  onlineWarnings: ConfigLoadWarning[];
  pendingApplyDoc: OnlineConfigDocument | null;
  /** Server mode: unsaved settings here are based on an older server revision. */
  draftBehind: boolean;

  deviceMode: AdminDeviceConfigMode;
  history: OnlineConfigDocument[];
  historyLoading: boolean;
  syncing: boolean;
  publishing: boolean;
  lastErrorCode: ConfigCloudErrorCode | null;
  lastErrorMeta: CloudConfigErrorMeta | null;
  bootstrapped: boolean;

  bootstrapOnlineConfig: (
    adapter?: ConfigCloudAdapter,
    timeoutMs?: number
  ) => Promise<void>;
  refreshOnlineConfig: (
    adapter?: ConfigCloudAdapter,
    timeoutMs?: number
  ) => Promise<OnlineConfigDocument | null>;
  refreshHistory: (
    adapter?: ConfigCloudAdapter
  ) => Promise<OnlineConfigDocument[]>;
  flushPendingOnlineConfigIfSafe: () => boolean;

  signInAdmin: () => Promise<{
    ok: boolean;
    isAdmin: boolean;
    errorCode?: AdminAuthErrorCode;
  }>;
  signOutAdmin: () => Promise<void>;
  /**
   * Server mode, after sign-in: loads the newest server config. An admin device without
   * unsaved settings takes it over, otherwise an old copy could be saved over it later.
   */
  syncServerConfig: () => Promise<void>;
  /** Server mode: shows the admin tools for the signed-in account, or hides them (null). */
  applyServerUser: (user: SessionUser | null) => void;
  syncAuthState: (forceAdminRefresh?: boolean) => Promise<boolean>;

  setDeviceMode: (mode: AdminDeviceConfigMode) => void;
  pullOnlineToDraft: (options?: { confirmed?: boolean }) => PullOnlineResult;
  publishDraft: (
    note: string,
    adapter?: ConfigCloudAdapter
  ) => Promise<{
    ok: boolean;
    doc?: OnlineConfigDocument;
    errorCode?: ConfigCloudErrorCode;
    meta?: CloudConfigErrorMeta;
  }>;
  rollbackToRevision: (
    targetDoc: OnlineConfigDocument,
    note?: string,
    adapter?: ConfigCloudAdapter
  ) => Promise<{
    ok: boolean;
    doc?: OnlineConfigDocument;
    errorCode?: ConfigCloudErrorCode;
    meta?: CloudConfigErrorMeta;
  }>;
  clearError: () => void;
  resetForTests: () => void;
}

function getSafeStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (
      typeof globalThis !== 'undefined' &&
      'localStorage' in globalThis &&
      globalThis.localStorage
    ) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function readCachedOnlineConfigDoc(): OnlineConfigDocument | null {
  const storage = getSafeStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(ONLINE_CONFIG_CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    const rec = parsed as Record<string, unknown>;
    if (
      Number(rec.formatVersion) !== CONFIG_CLOUD_FORMAT_VERSION ||
      !Number.isInteger(Number(rec.rev)) ||
      Number(rec.rev) < 1 ||
      !rec.sections ||
      typeof rec.sections !== 'object'
    ) {
      return null;
    }
    const rawSec = rec.sections as Record<string, unknown>;
    const sections = {} as OnlineConfigDocument['sections'];
    for (const id of CONFIG_SECTION_IDS) {
      sections[id] = typeof rawSec[id] === 'string' ? rawSec[id] : '';
    }
    return {
      formatVersion: CONFIG_CLOUD_FORMAT_VERSION,
      rev: Number(rec.rev),
      updatedAt:
        typeof rec.updatedAt === 'number' && Number.isFinite(rec.updatedAt)
          ? rec.updatedAt
          : 0,
      note: typeof rec.note === 'string' ? rec.note : '',
      sections,
    };
  } catch {
    return null;
  }
}

export function writeCachedOnlineConfigDoc(
  doc: OnlineConfigDocument | null
): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    if (!doc) {
      storage.removeItem(ONLINE_CONFIG_CACHE_STORAGE_KEY);
      return;
    }
    storage.setItem(ONLINE_CONFIG_CACHE_STORAGE_KEY, JSON.stringify(doc));
  } catch {
    // Ignore quota/storage errors
  }
}

function readStoredDeviceMode(): AdminDeviceConfigMode | null {
  const storage = getSafeStorage();
  if (!storage) return null;
  try {
    const val = storage.getItem(ADMIN_CONFIG_MODE_STORAGE_KEY);
    if (val === 'draft' || val === 'online') return val;
    return null;
  } catch {
    return null;
  }
}

function writeStoredDeviceMode(mode: AdminDeviceConfigMode | null): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    if (!mode) {
      storage.removeItem(ADMIN_CONFIG_MODE_STORAGE_KEY);
      return;
    }
    storage.setItem(ADMIN_CONFIG_MODE_STORAGE_KEY, mode);
  } catch {
    // Ignore storage errors
  }
}

function readStoredDraftBackup(): AdminConfig | null {
  const storage = getSafeStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(ADMIN_DRAFT_BACKUP_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AdminConfig;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeStoredDraftBackup(cfg: AdminConfig | null): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    if (!cfg) {
      storage.removeItem(ADMIN_DRAFT_BACKUP_STORAGE_KEY);
      return;
    }
    storage.setItem(ADMIN_DRAFT_BACKUP_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore storage errors
  }
}

export function canApplyOnlineConfigNow(): boolean {
  const gameState = useGameStore.getState();
  if (isBattleActive(gameState)) return false;
  if (isWorldCatchUpRunning()) return false;
  return true;
}

function isLocalDraftActive(
  state: Pick<CloudConfigStoreState, 'isAdmin' | 'deviceMode'>
): boolean {
  if (state.isAdmin && state.deviceMode === 'draft') {
    return true;
  }
  // Preserve draft before async auth finishes restoring on page reload if this device explicitly stored 'draft'
  if (readStoredDeviceMode() === 'draft') {
    return true;
  }
  return false;
}

let gameDefaults: AdminConfig | null = null;

/** Settings on this device that the server does not have (or, before the first save, the game). */
export function countUnsavedSettings(onlineConfig: AdminConfig | null): number {
  // Loading a game runs the same sanitizer, so values it fills in do not count as changes
  gameDefaults ??= sanitizeAdminConfig(createDefaultAdminConfig());
  return computeSectionDiffCounts(
    useGameStore.getState().adminConfig,
    onlineConfig ?? gameDefaults
  ).totalChanges;
}

function hasExistingLocalDraft(onlineConfig: AdminConfig | null): boolean {
  if (readStoredDeviceMode() === 'draft' || readStoredDraftBackup() !== null) {
    return true;
  }
  const current = useGameStore.getState().adminConfig;
  const baseline = onlineConfig ?? createDefaultAdminConfig();
  const diff = computeSectionDiffCounts(current, baseline);
  return diff.totalChanges > 0;
}

function applyAdminConfigToGameStore(cfg: AdminConfig): void {
  setRuntimeMaxLevel(cfg.maxLevel);
  setActiveMapPack(cfg.mapPack ?? null);
  useGameStore.setState({ adminConfig: cfg });
}

/** Starts over without falling back to the game's built-in settings. */
export function resetCampaignKeepConfig(): void {
  const { adminConfig, resetCampaign } = useGameStore.getState();
  resetCampaign();
  applyAdminConfigToGameStore(adminConfig);
}

let gameStoreUnsub: (() => void) | null = null;
let authUnsub: (() => void) | null = null;

function ensureGameStorePendingWatcher(): void {
  if (gameStoreUnsub) return;
  gameStoreUnsub = useGameStore.subscribe((state, prevState) => {
    const cloudState = useCloudConfigStore.getState();
    if (!cloudState.pendingApplyDoc) return;
    const wasBusy =
      isBattleActive(prevState) || Boolean(prevState.worldCatchUp?.active);
    const nowSafe = canApplyOnlineConfigNow();
    if (nowSafe && (wasBusy || cloudState.pendingApplyDoc !== null)) {
      cloudState.flushPendingOnlineConfigIfSafe();
    }
  });
}

export const useCloudConfigStore = create<CloudConfigStoreState>((set, get) => ({
  authUser: null,
  isAdmin: false,
  authBusy: false,
  authErrorCode: null,

  onlineDoc: null,
  onlineConfig: null,
  onlineReport: [],
  onlineWarnings: [],
  pendingApplyDoc: null,
  draftBehind: false,

  deviceMode: readStoredDeviceMode() ?? 'online',
  history: [],
  historyLoading: false,
  syncing: false,
  publishing: false,
  lastErrorCode: null,
  lastErrorMeta: null,
  bootstrapped: false,

  bootstrapOnlineConfig: async (
    adapter = getDefaultConfigCloudAdapter(),
    timeoutMs = CONFIG_CLOUD_FETCH_TIMEOUT_MS
  ) => {
    if (!CONFIG_CLOUD_ENABLED) return;
    ensureGameStorePendingWatcher();

    // 1) Synchronously apply last cached online config from localStorage (never blocks first render)
    const cachedDoc = readCachedOnlineConfigDoc();
    if (cachedDoc) {
      const parsed = parseOnlineConfigSections(cachedDoc.sections);
      const state = get();
      const draftProtected = isLocalDraftActive(state);
      set({
        onlineDoc: cachedDoc,
        onlineConfig: parsed.config,
        onlineReport: parsed.report,
        onlineWarnings: parsed.warnings,
        bootstrapped: true,
      });
      if (!draftProtected) {
        if (canApplyOnlineConfigNow()) {
          applyAdminConfigToGameStore(parsed.config);
          set({ pendingApplyDoc: null });
        } else {
          set({ pendingApplyDoc: cachedDoc });
        }
      }
    } else {
      set({ bootstrapped: true });
    }

    // 2) Background fetch gameConfig/live (4s timeout).
    // The server only answers signed-in accounts: the account store asks after sign-in.
    if (isServerMode()) return;
    await get().refreshOnlineConfig(adapter, timeoutMs);
  },

  refreshOnlineConfig: async (
    adapter = getDefaultConfigCloudAdapter(),
    timeoutMs = CONFIG_CLOUD_FETCH_TIMEOUT_MS
  ) => {
    if (!CONFIG_CLOUD_ENABLED) return null;
    ensureGameStorePendingWatcher();
    set({ syncing: true });

    const res = await fetchLiveOnlineConfig(adapter, timeoutMs);
    if (!res.ok) {
      set({
        syncing: false,
        lastErrorCode:
          res.errorCode === 'not_configured' ? null : (res.errorCode ?? null),
        lastErrorMeta: null,
      });
      return get().onlineDoc;
    }

    if (!res.doc) {
      set({ syncing: false, lastErrorCode: null, lastErrorMeta: null });
      return get().onlineDoc;
    }

    const prevDoc = get().onlineDoc;
    const isNewer = !prevDoc || res.doc.rev > prevDoc.rev || !get().onlineConfig;
    if (!isNewer) {
      set({ syncing: false, lastErrorCode: null, lastErrorMeta: null });
      return prevDoc;
    }

    const parsed = parseOnlineConfigSections(res.doc.sections);
    writeCachedOnlineConfigDoc(res.doc);

    const draftProtected = isLocalDraftActive(get());
    if (draftProtected) {
      set({
        onlineDoc: res.doc,
        onlineConfig: parsed.config,
        onlineReport: parsed.report,
        onlineWarnings: parsed.warnings,
        pendingApplyDoc: null,
        syncing: false,
        lastErrorCode: null,
        lastErrorMeta: null,
      });
      return res.doc;
    }

    if (canApplyOnlineConfigNow()) {
      applyAdminConfigToGameStore(parsed.config);
      set({
        onlineDoc: res.doc,
        onlineConfig: parsed.config,
        onlineReport: parsed.report,
        onlineWarnings: parsed.warnings,
        pendingApplyDoc: null,
        syncing: false,
        lastErrorCode: null,
        lastErrorMeta: null,
      });
    } else {
      set({
        onlineDoc: res.doc,
        onlineConfig: parsed.config,
        onlineReport: parsed.report,
        onlineWarnings: parsed.warnings,
        pendingApplyDoc: res.doc,
        syncing: false,
        lastErrorCode: null,
        lastErrorMeta: null,
      });
    }

    return res.doc;
  },

  refreshHistory: async (adapter = getDefaultConfigCloudAdapter()) => {
    if (!get().isAdmin) return [];
    set({ historyLoading: true });
    const res = await fetchOnlineConfigHistory(
      adapter,
      CONFIG_CLOUD_HISTORY_LIMIT
    );
    if (!res.ok) {
      set({
        historyLoading: false,
        lastErrorCode: res.errorCode ?? null,
        lastErrorMeta: null,
      });
      return get().history;
    }
    set({
      history: res.items,
      historyLoading: false,
      lastErrorCode: null,
      lastErrorMeta: null,
    });
    return res.items;
  },

  flushPendingOnlineConfigIfSafe: () => {
    const state = get();
    const docToApply = state.pendingApplyDoc;
    if (!docToApply) return false;
    if (isLocalDraftActive(state)) {
      set({ pendingApplyDoc: null });
      return false;
    }
    if (!canApplyOnlineConfigNow()) return false;
    const parsed = parseOnlineConfigSections(docToApply.sections);
    set({
      onlineDoc: docToApply,
      onlineConfig: parsed.config,
      onlineReport: parsed.report,
      onlineWarnings: parsed.warnings,
      pendingApplyDoc: null,
    });
    applyAdminConfigToGameStore(parsed.config);
    return true;
  },

  signInAdmin: async () => {
    set({ authBusy: true, authErrorCode: null });
    const res = await signInWithGoogle();
    if (!res.ok || !res.user) {
      set({
        authBusy: false,
        authErrorCode: res.errorCode ?? 'unknown',
      });
      return {
        ok: false,
        isAdmin: false,
        errorCode: res.errorCode ?? 'unknown',
      };
    }

    const isAdmin = Boolean(res.isAdmin);
    let nextMode = get().deviceMode;
    if (isAdmin) {
      const stored = readStoredDeviceMode();
      if (stored) {
        nextMode = stored;
      } else {
        // Default: keep draft if one exists on this device
        nextMode = hasExistingLocalDraft(get().onlineConfig) ? 'draft' : 'draft';
        writeStoredDeviceMode(nextMode);
      }
    }

    set({
      authUser: res.user,
      isAdmin,
      authBusy: false,
      authErrorCode: isAdmin ? null : 'not_admin',
      deviceMode: nextMode,
    });

    if (isAdmin) {
      void get().refreshHistory();
    }

    return {
      ok: true,
      isAdmin,
      errorCode: isAdmin ? undefined : 'not_admin',
    };
  },

  signOutAdmin: async () => {
    set({ authBusy: true, authErrorCode: null });
    await signOutGoogle();
    get().applyServerUser(null);
  },

  syncServerConfig: async () => {
    const before = get();
    const unsaved = countUnsavedSettings(before.onlineConfig) > 0;
    await get().refreshOnlineConfig();
    const after = get();
    if (!after.isAdmin || after.onlineDoc?.rev === before.onlineDoc?.rev) return;
    if (unsaved) set({ draftBehind: true });
    else if (after.onlineConfig) get().pullOnlineToDraft({ confirmed: true });
  },

  applyServerUser: (user) => {
    if (user?.isAdmin) {
      const deviceMode = readStoredDeviceMode() ?? 'draft';
      writeStoredDeviceMode(deviceMode);
      set({
        authUser: { uid: user.id, isAnonymous: false, displayName: user.username },
        isAdmin: true,
        authErrorCode: null,
        deviceMode,
      });
      void get().refreshHistory();
      return;
    }
    writeStoredDeviceMode(null);
    writeStoredDraftBackup(null);
    set({
      authUser: null,
      isAdmin: false,
      authBusy: false,
      authErrorCode: null,
      history: [],
      deviceMode: 'online',
      lastErrorCode: null,
      lastErrorMeta: null,
    });
    if (isPublicBuild()) {
      useGameStore.getState().setAdminPanelOpen(false);
    }
    // Re-apply online config if present now that user is no longer an admin
    const onlineCfg = get().onlineConfig;
    if (onlineCfg && canApplyOnlineConfigNow()) {
      applyAdminConfigToGameStore(onlineCfg);
    }
  },

  syncAuthState: async (forceAdminRefresh = false) => {
    const user = getCurrentAuthUser();
    if (!isGoogleSignedInUser(user)) {
      set({ authUser: null, isAdmin: false });
      return false;
    }
    const admin = await isAdminUser(forceAdminRefresh);
    let nextMode = get().deviceMode;
    if (admin) {
      const stored = readStoredDeviceMode();
      nextMode = stored ?? (hasExistingLocalDraft(get().onlineConfig) ? 'draft' : 'draft');
      writeStoredDeviceMode(nextMode);
    }
    set({
      authUser: user,
      isAdmin: admin,
      deviceMode: nextMode,
      authErrorCode: admin ? null : get().authErrorCode,
    });
    return admin;
  },

  setDeviceMode: (mode) => {
    if (!get().isAdmin) return;
    const prevMode = get().deviceMode;
    if (prevMode === mode) return;

    if (mode === 'online') {
      // Back up local draft so switching back never loses work
      writeStoredDraftBackup(useGameStore.getState().adminConfig);
      writeStoredDeviceMode('online');
      set({ deviceMode: 'online' });
      const onlineCfg = get().onlineConfig;
      if (onlineCfg && canApplyOnlineConfigNow()) {
        applyAdminConfigToGameStore(onlineCfg);
      }
    } else {
      const backup = readStoredDraftBackup();
      writeStoredDeviceMode('draft');
      set({ deviceMode: 'draft' });
      if (backup) {
        applyAdminConfigToGameStore(backup);
        writeStoredDraftBackup(null);
      }
    }
  },

  pullOnlineToDraft: (options) => {
    if (!options?.confirmed) {
      return { ok: false, reason: 'confirm_required' };
    }
    const onlineCfg = get().onlineConfig;
    if (!onlineCfg) {
      return { ok: false, reason: 'no_online_config' };
    }
    writeStoredDraftBackup(null);
    writeStoredDeviceMode('draft');
    set({ deviceMode: 'draft', pendingApplyDoc: null, draftBehind: false });
    applyAdminConfigToGameStore(onlineCfg);
    return { ok: true };
  },

  publishDraft: async (note, adapter = getDefaultConfigCloudAdapter()) => {
    const state = get();
    set({ publishing: true, lastErrorCode: null, lastErrorMeta: null });

    const expectedRev = state.onlineDoc?.rev ?? 0;
    const localCfg = useGameStore.getState().adminConfig;
    const res = await publishOnlineConfigFromAdmin(
      localCfg,
      expectedRev,
      note,
      adapter
    );

    if (!res.ok || !res.doc) {
      const meta: CloudConfigErrorMeta = {
        byteSize: res.byteSize,
        maxBytes: res.maxBytes,
        actualRev: res.actualRev,
      };
      set({
        publishing: false,
        lastErrorCode: res.errorCode ?? 'unknown',
        lastErrorMeta: meta,
      });
      return {
        ok: false,
        errorCode: res.errorCode ?? 'unknown',
        meta,
      };
    }

    const parsed = parseOnlineConfigSections(res.doc.sections);
    writeCachedOnlineConfigDoc(res.doc);
    const nextHistory = [
      res.doc,
      ...get().history.filter((h) => h.rev !== res.doc!.rev),
    ].slice(0, CONFIG_CLOUD_HISTORY_LIMIT);

    set({
      onlineDoc: res.doc,
      onlineConfig: parsed.config,
      onlineReport: parsed.report,
      onlineWarnings: parsed.warnings,
      history: nextHistory,
      draftBehind: false,
      publishing: false,
      lastErrorCode: null,
      lastErrorMeta: null,
    });

    return { ok: true, doc: res.doc };
  },

  rollbackToRevision: async (
    targetDoc,
    note,
    adapter = getDefaultConfigCloudAdapter()
  ) => {
    const state = get();
    set({ publishing: true, lastErrorCode: null, lastErrorMeta: null });

    const expectedRev = state.onlineDoc?.rev ?? 0;
    const effectiveNote =
      note && note.trim().length > 0
        ? note.trim()
        : `Rollback -> rev ${targetDoc.rev}`;
    const res = await publishOnlineConfigSections(
      targetDoc.sections,
      expectedRev,
      effectiveNote,
      adapter
    );

    if (!res.ok || !res.doc) {
      const meta: CloudConfigErrorMeta = {
        byteSize: res.byteSize,
        maxBytes: res.maxBytes,
        actualRev: res.actualRev,
      };
      set({
        publishing: false,
        lastErrorCode: res.errorCode ?? 'unknown',
        lastErrorMeta: meta,
      });
      return {
        ok: false,
        errorCode: res.errorCode ?? 'unknown',
        meta,
      };
    }

    const parsed = parseOnlineConfigSections(res.doc.sections);
    writeCachedOnlineConfigDoc(res.doc);
    const nextHistory = [
      res.doc,
      ...get().history.filter((h) => h.rev !== res.doc!.rev),
    ].slice(0, CONFIG_CLOUD_HISTORY_LIMIT);

    set({
      onlineDoc: res.doc,
      onlineConfig: parsed.config,
      onlineReport: parsed.report,
      onlineWarnings: parsed.warnings,
      history: nextHistory,
      draftBehind: false,
      publishing: false,
      lastErrorCode: null,
      lastErrorMeta: null,
    });

    return { ok: true, doc: res.doc };
  },

  clearError: () =>
    set({ authErrorCode: null, lastErrorCode: null, lastErrorMeta: null }),

  resetForTests: () => {
    clearAdminCheckCache();
    writeCachedOnlineConfigDoc(null);
    writeStoredDeviceMode(null);
    writeStoredDraftBackup(null);
    if (gameStoreUnsub) {
      gameStoreUnsub();
      gameStoreUnsub = null;
    }
    if (authUnsub) {
      authUnsub();
      authUnsub = null;
    }
    set({
      authUser: null,
      isAdmin: false,
      authBusy: false,
      authErrorCode: null,
      onlineDoc: null,
      onlineConfig: null,
      onlineReport: [],
      onlineWarnings: [],
      pendingApplyDoc: null,
      deviceMode: 'online',
      history: [],
      historyLoading: false,
      syncing: false,
      publishing: false,
      lastErrorCode: null,
      lastErrorMeta: null,
      bootstrapped: false,
    });
  },
}));

// Register the runtime resolver so useGameStore (save load / rehydrate) ignores
// saved adminConfig for normal players whenever an online config is active.
registerEffectiveOnlineConfigResolver(() => {
  if (!CONFIG_CLOUD_ENABLED) return null;
  const state = useCloudConfigStore.getState();
  if (!state.onlineConfig) return null;
  if (isLocalDraftActive(state)) return null;
  return state.onlineConfig;
});

/**
 * Attaches startup listeners for online config loading, battle-end deferred apply,
 * and Firebase Google auth state sync. Non-blocking on first render.
 */
export function attachOnlineConfigListeners(): () => void {
  ensureGameStorePendingWatcher();

  // Start non-blocking cache + background fetch.
  void useCloudConfigStore.getState().bootstrapOnlineConfig();

  // Keep authUser/isAdmin in sync with Firebase Auth session.
  // With a server the account store reports the user instead (applyServerUser).
  if (!isServerMode() && !authUnsub) {
    authUnsub = onFirebaseAuthChange((user) => {
      if (!isGoogleSignedInUser(user)) {
        useCloudConfigStore.setState({ authUser: null, isAdmin: false });
        return;
      }
      useCloudConfigStore.setState({ authUser: user });
      void useCloudConfigStore.getState().syncAuthState(false);
    });
  }

  return () => {
    if (gameStoreUnsub) {
      gameStoreUnsub();
      gameStoreUnsub = null;
    }
    if (authUnsub) {
      authUnsub();
      authUnsub = null;
    }
  };
}
