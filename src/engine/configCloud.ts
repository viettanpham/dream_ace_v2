import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit as firestoreLimit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { getFirebaseServices, isFirebaseConfigured } from '../lib/firebase';
import { isServerMode } from '../lib/serverMode';
import type { AdminConfig } from '../types/game';
import { ServerConfigStore } from './serverStores';
import {
  CONFIG_SECTION_IDS,
  CONFIG_SECTIONS,
  buildConfigFiles,
  createSanitizedDefaultConfig,
  loadAdminConfig,
  type AdminConfigKey,
  type ConfigLoadWarning,
  type ConfigRawFilesInput,
  type ConfigSectionCheckReport,
  type ConfigSectionId,
} from './configLoader';
import { sanitizeAdminConfig } from './migration';

export const CONFIG_CLOUD_FORMAT_VERSION = 1;
export const CONFIG_CLOUD_MAX_BYTES = 900 * 1024;
export const CONFIG_CLOUD_HISTORY_LIMIT = 20;
export const CONFIG_CLOUD_FETCH_TIMEOUT_MS = 4000;
export const CONFIG_CLOUD_MAX_NOTE_LENGTH = 200;

/**
 * Test cheats and per-player / developer debug switches.
 * Never published to Firestore and always stripped/ignored on load.
 */
export const NON_PUBLISHABLE_KEYS = [
  'godMode',
  'oneHitKills',
  'alwaysWin',
  'forceBoss',
  'battleSizeOverride',
  'battleLevelOffsetOverride',
  'ignoreFrontline',
  'showRawI18nKeys',
] as const satisfies readonly AdminConfigKey[];

const NON_PUBLISHABLE_KEY_SET = new Set<string>(NON_PUBLISHABLE_KEYS);

export type OnlineConfigSections = Record<ConfigSectionId, string>;

export interface OnlineConfigDocument {
  formatVersion: number;
  rev: number;
  updatedAt: number;
  note: string;
  sections: OnlineConfigSections;
}

export interface PublishOnlineConfigInput {
  expectedRev: number;
  note: string;
  sections: OnlineConfigSections;
}

export type ConfigCloudErrorCode =
  | 'not_configured'
  | 'offline'
  | 'timeout'
  | 'conflict'
  | 'too_large'
  | 'permission_denied'
  | 'unknown';

export interface FetchLiveConfigResult {
  ok: boolean;
  doc: OnlineConfigDocument | null;
  errorCode?: ConfigCloudErrorCode;
  errorMessage?: string;
}

export interface FetchHistoryResult {
  ok: boolean;
  items: OnlineConfigDocument[];
  errorCode?: ConfigCloudErrorCode;
  errorMessage?: string;
}

export interface PublishOnlineConfigResult {
  ok: boolean;
  doc?: OnlineConfigDocument;
  byteSize?: number;
  maxBytes?: number;
  actualRev?: number;
  errorCode?: ConfigCloudErrorCode;
  errorMessage?: string;
}

export interface ParsedOnlineConfigResult {
  config: AdminConfig;
  report: ConfigSectionCheckReport[];
  warnings: ConfigLoadWarning[];
}

export interface SectionDiffSummary {
  perSection: Record<ConfigSectionId, number>;
  changedSections: ConfigSectionId[];
  totalChanges: number;
}

export interface ConfigCloudAdapter {
  isConfigured(): boolean;
  getLive(): Promise<OnlineConfigDocument | null>;
  listHistory(maxItems?: number): Promise<OnlineConfigDocument[]>;
  publish(input: PublishOnlineConfigInput): Promise<OnlineConfigDocument>;
}

export class ConfigCloudConflictError extends Error {
  readonly code = 'config_conflict';
  readonly actualRev: number;

  constructor(actualRev: number) {
    super(`Conflict: online rev is ${actualRev}`);
    this.actualRev = actualRev;
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toEpochMs(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (value instanceof Timestamp) {
    return value.toMillis();
  }
  if (
    isPlainObject(value) &&
    typeof (value as { toMillis?: unknown }).toMillis === 'function'
  ) {
    const ms = (value as { toMillis: () => number }).toMillis();
    return Number.isFinite(ms) ? ms : 0;
  }
  if (
    isPlainObject(value) &&
    typeof value.seconds === 'number' &&
    Number.isFinite(value.seconds)
  ) {
    return Math.round(value.seconds * 1000);
  }
  return 0;
}

function utf8ByteLength(text: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(text).length;
  }
  return unescape(encodeURIComponent(text)).length;
}

export function formatBytesKb(bytes: number): string {
  return `${Math.ceil(Math.max(0, bytes) / 1024)} KB`;
}

export function isNonPublishableKey(key: string): boolean {
  return NON_PUBLISHABLE_KEY_SET.has(key);
}

/**
 * Returns a shallow copy of `cfg` where all `NON_PUBLISHABLE_KEYS` are reset to defaults.
 */
export function stripNonPublishableKeys(
  cfg: Partial<AdminConfig> | null
): AdminConfig {
  const defaults = createSanitizedDefaultConfig();
  const out: AdminConfig = { ...defaults, ...cfg };
  for (const key of NON_PUBLISHABLE_KEYS) {
    (out as unknown as Record<string, unknown>)[key] = defaults[key];
  }
  return out;
}

/**
 * Builds the 7 per-section JSON text payloads containing only publishable diffs from defaults.
 */
export function buildPublishableSections(
  cfg: Partial<AdminConfig>
): OnlineConfigSections {
  const stripped = stripNonPublishableKeys(cfg);
  const files = buildConfigFiles(stripped);
  const sections = {} as OnlineConfigSections;

  for (const section of CONFIG_SECTION_IDS) {
    const cleanValues: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(files[section].values)) {
      if (!NON_PUBLISHABLE_KEY_SET.has(k)) {
        cleanValues[k] = v;
      }
    }
    sections[section] = JSON.stringify({
      version: files[section].version,
      values: cleanValues,
    });
  }

  return sections;
}

export function measureOnlineConfigPayloadBytes(
  sections: OnlineConfigSections,
  note: string,
  rev = 1
): number {
  const envelope = {
    formatVersion: CONFIG_CLOUD_FORMAT_VERSION,
    rev,
    updatedAt: 0,
    note,
    sections,
  };
  return utf8ByteLength(JSON.stringify(envelope));
}

function sanitizeRawSectionForLoad(rawText: string | undefined): string | undefined {
  if (typeof rawText !== 'string') return rawText;
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return rawText;
  }
  if (!isPlainObject(parsed) || !isPlainObject(parsed.values)) {
    return rawText;
  }
  let hadBlocked = false;
  const cleanValues: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(parsed.values)) {
    if (NON_PUBLISHABLE_KEY_SET.has(k)) {
      hadBlocked = true;
      continue;
    }
    cleanValues[k] = v;
  }
  if (!hadBlocked) {
    return rawText;
  }
  return JSON.stringify({
    ...parsed,
    values: cleanValues,
  });
}

/**
 * Validates and merges an online config's 7 JSON section strings onto code defaults.
 * - Any section that fails validation falls back to defaults for that section only.
 * - Any `NON_PUBLISHABLE_KEYS` are stripped/ignored on load.
 */
export function parseOnlineConfigSections(
  sections: Partial<Record<ConfigSectionId, string | null | undefined>>
): ParsedOnlineConfigResult {
  const sanitizedInput: ConfigRawFilesInput = {};
  for (const section of CONFIG_SECTION_IDS) {
    const raw = sections[section];
    sanitizedInput[section] =
      typeof raw === 'string' ? sanitizeRawSectionForLoad(raw) : undefined;
  }
  const result = loadAdminConfig(sanitizedInput);
  return {
    config: stripNonPublishableKeys(result.config),
    report: result.report,
    warnings: result.warnings,
  };
}

function normalizeDocFromRaw(raw: unknown): OnlineConfigDocument | null {
  if (!isPlainObject(raw)) return null;
  const formatVersion = Number(raw.formatVersion);
  const rev = Number(raw.rev);
  if (
    !Number.isInteger(formatVersion) ||
    formatVersion !== CONFIG_CLOUD_FORMAT_VERSION
  ) {
    return null;
  }
  if (!Number.isInteger(rev) || rev < 1) {
    return null;
  }
  if (!isPlainObject(raw.sections)) {
    return null;
  }
  const sections = {} as OnlineConfigSections;
  for (const section of CONFIG_SECTION_IDS) {
    const val = raw.sections[section];
    sections[section] = typeof val === 'string' ? val : '';
  }
  return {
    formatVersion,
    rev,
    updatedAt: toEpochMs(raw.updatedAt),
    note: typeof raw.note === 'string' ? raw.note : '',
    sections,
  };
}

function countLeafDiffs(a: unknown, b: unknown): number {
  if (Object.is(a, b)) return 0;
  if (typeof a !== typeof b || a === null || b === null) return 1;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b)) return 1;
    if (JSON.stringify(a) === JSON.stringify(b)) return 0;
    return 1;
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    let count = 0;
    for (const k of keys) {
      if (a[k] === undefined && b[k] === undefined) continue;
      count += countLeafDiffs(a[k], b[k]);
    }
    return count;
  }
  return 1;
}

/**
 * Computes changed publishable value counts per section comparing `localCfg` against `baselineCfg`
 * (online config, or code defaults when no online config exists yet).
 */
export function computeSectionDiffCounts(
  localCfg: AdminConfig,
  baselineCfg: AdminConfig | null
): SectionDiffSummary {
  const base = stripNonPublishableKeys(
    baselineCfg ? sanitizeAdminConfig(baselineCfg) : null
  );
  const local = stripNonPublishableKeys(sanitizeAdminConfig(localCfg));

  const perSection = {} as Record<ConfigSectionId, number>;
  const changedSections: ConfigSectionId[] = [];
  let totalChanges = 0;

  for (const section of CONFIG_SECTION_IDS) {
    let sectionCount = 0;
    for (const key of CONFIG_SECTIONS[section]) {
      if (NON_PUBLISHABLE_KEY_SET.has(key)) continue;
      sectionCount += countLeafDiffs(local[key], base[key]);
    }
    perSection[section] = sectionCount;
    if (sectionCount > 0) {
      changedSections.push(section);
      totalChanges += sectionCount;
    }
  }

  return {
    perSection,
    changedSections,
    totalChanges,
  };
}

/** Changes that alter a world people already play in once they reach the server. */
export function getWorldChangeWarnings(
  localCfg: AdminConfig,
  onlineCfg: AdminConfig | null
): Array<'map' | 'time'> {
  const base = onlineCfg ? sanitizeAdminConfig(onlineCfg) : createSanitizedDefaultConfig();
  const local = sanitizeAdminConfig(localCfg);
  const warnings: Array<'map' | 'time'> = [];
  if (countLeafDiffs(local.mapPack, base.mapPack) > 0) warnings.push('map');
  if (countLeafDiffs(local.worldTime, base.worldTime) > 0) warnings.push('time');
  return warnings;
}

function classifyConfigCloudError(error: unknown): {
  errorCode: ConfigCloudErrorCode;
  actualRev?: number;
  errorMessage: string;
} {
  if (error instanceof ConfigCloudConflictError) {
    return {
      errorCode: 'conflict',
      actualRev: error.actualRev,
      errorMessage: error.message,
    };
  }
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '').toLowerCase()
      : '';
  const msg = error instanceof Error ? error.message : String(error ?? '');
  const lower = `${code} ${msg}`.toLowerCase();

  if (lower.includes('permission-denied') || lower.includes('permission_denied')) {
    return { errorCode: 'permission_denied', errorMessage: msg };
  }
  if (
    lower.includes('unavailable') ||
    lower.includes('offline') ||
    lower.includes('network') ||
    lower.includes('failed-precondition')
  ) {
    return { errorCode: 'offline', errorMessage: msg };
  }
  return { errorCode: 'unknown', errorMessage: msg };
}

export class FirestoreConfigCloudAdapter implements ConfigCloudAdapter {
  isConfigured(): boolean {
    return isFirebaseConfigured();
  }

  async getLive(): Promise<OnlineConfigDocument | null> {
    const services = getFirebaseServices();
    if (!services) return null;
    const snap = await getDoc(doc(services.db, 'gameConfig', 'live'));
    if (!snap.exists()) return null;
    return normalizeDocFromRaw(snap.data());
  }

  async listHistory(
    maxItems = CONFIG_CLOUD_HISTORY_LIMIT
  ): Promise<OnlineConfigDocument[]> {
    const services = getFirebaseServices();
    if (!services) return [];
    const q = query(
      collection(services.db, 'gameConfigHistory'),
      orderBy('rev', 'desc'),
      firestoreLimit(Math.max(1, Math.min(50, maxItems)))
    );
    const snap = await getDocs(q);
    const items: OnlineConfigDocument[] = [];
    for (const docSnap of snap.docs) {
      const normalized = normalizeDocFromRaw(docSnap.data());
      if (normalized) {
        items.push(normalized);
      }
    }
    return items;
  }

  async publish(input: PublishOnlineConfigInput): Promise<OnlineConfigDocument> {
    const services = getFirebaseServices();
    if (!services) {
      throw new Error('Firebase is not configured.');
    }

    const cleanNote = input.note.trim().slice(0, CONFIG_CLOUD_MAX_NOTE_LENGTH);
    const liveRef = doc(services.db, 'gameConfig', 'live');

    const nextRev = await runTransaction(services.db, async (tx) => {
      const liveSnap = await tx.get(liveRef);
      const currentRev = liveSnap.exists()
        ? Number((liveSnap.data() as Record<string, unknown>)?.rev ?? 0)
        : 0;
      if (currentRev !== input.expectedRev) {
        throw new ConfigCloudConflictError(currentRev);
      }
      const targetRev = currentRev + 1;
      const historyRef = doc(
        services.db,
        'gameConfigHistory',
        String(targetRev)
      );
      const firestorePayload = {
        formatVersion: CONFIG_CLOUD_FORMAT_VERSION,
        rev: targetRev,
        updatedAt: serverTimestamp(),
        note: cleanNote,
        sections: input.sections,
      };
      tx.set(liveRef, firestorePayload);
      tx.set(historyRef, firestorePayload);
      return targetRev;
    });

    return {
      formatVersion: CONFIG_CLOUD_FORMAT_VERSION,
      rev: nextRev,
      updatedAt: Date.now(),
      note: cleanNote,
      sections: { ...input.sections },
    };
  }
}

export interface InMemoryConfigCloudOptions {
  configured?: boolean;
  offline?: boolean;
  delayMs?: number;
  initialLive?: OnlineConfigDocument | null;
  initialHistory?: OnlineConfigDocument[];
}

export class InMemoryConfigCloudAdapter implements ConfigCloudAdapter {
  configured: boolean;
  offline: boolean;
  delayMs: number;
  live: OnlineConfigDocument | null;
  history: Map<number, OnlineConfigDocument>;
  clockMs: number;

  constructor(options: InMemoryConfigCloudOptions = {}) {
    this.configured = options.configured ?? true;
    this.offline = options.offline ?? false;
    this.delayMs = options.delayMs ?? 0;
    this.live = options.initialLive ? structuredCloneDoc(options.initialLive) : null;
    this.history = new Map();
    if (options.initialHistory) {
      for (const item of options.initialHistory) {
        this.history.set(item.rev, structuredCloneDoc(item));
      }
    } else if (this.live) {
      this.history.set(this.live.rev, structuredCloneDoc(this.live));
    }
    this.clockMs = 1_750_000_000_000;
  }

  isConfigured(): boolean {
    return this.configured;
  }

  private async maybeDelay(): Promise<void> {
    if (this.delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.delayMs));
    }
    if (this.offline) {
      const err = new Error('Client is offline');
      (err as { code?: string }).code = 'unavailable';
      throw err;
    }
  }

  async getLive(): Promise<OnlineConfigDocument | null> {
    await this.maybeDelay();
    return this.live ? structuredCloneDoc(this.live) : null;
  }

  async listHistory(
    maxItems = CONFIG_CLOUD_HISTORY_LIMIT
  ): Promise<OnlineConfigDocument[]> {
    await this.maybeDelay();
    return Array.from(this.history.values())
      .sort((a, b) => b.rev - a.rev)
      .slice(0, maxItems)
      .map(structuredCloneDoc);
  }

  async publish(input: PublishOnlineConfigInput): Promise<OnlineConfigDocument> {
    await this.maybeDelay();
    const currentRev = this.live?.rev ?? 0;
    if (currentRev !== input.expectedRev) {
      throw new ConfigCloudConflictError(currentRev);
    }
    const nextRev = currentRev + 1;
    this.clockMs += 1000;
    const cleanNote = input.note.trim().slice(0, CONFIG_CLOUD_MAX_NOTE_LENGTH);
    const created: OnlineConfigDocument = {
      formatVersion: CONFIG_CLOUD_FORMAT_VERSION,
      rev: nextRev,
      updatedAt: this.clockMs,
      note: cleanNote,
      sections: { ...input.sections },
    };
    this.live = structuredCloneDoc(created);
    this.history.set(nextRev, structuredCloneDoc(created));
    return structuredCloneDoc(created);
  }
}

function structuredCloneDoc(docObj: OnlineConfigDocument): OnlineConfigDocument {
  return {
    formatVersion: docObj.formatVersion,
    rev: docObj.rev,
    updatedAt: docObj.updatedAt,
    note: docObj.note,
    sections: { ...docObj.sections },
  };
}

let testAdapter: ConfigCloudAdapter | null = null;
let defaultAdapter: ConfigCloudAdapter | null = null;

export function getDefaultConfigCloudAdapter(): ConfigCloudAdapter {
  if (testAdapter) return testAdapter;
  defaultAdapter ??= isServerMode()
    ? new ServerConfigStore()
    : new FirestoreConfigCloudAdapter();
  return defaultAdapter;
}

export function setDefaultConfigCloudAdapterForTests(
  adapter: ConfigCloudAdapter | null
): void {
  testAdapter = adapter;
  defaultAdapter = null;
}

export async function fetchLiveOnlineConfig(
  adapter: ConfigCloudAdapter = getDefaultConfigCloudAdapter(),
  timeoutMs = CONFIG_CLOUD_FETCH_TIMEOUT_MS
): Promise<FetchLiveConfigResult> {
  if (!adapter.isConfigured()) {
    return { ok: false, doc: null, errorCode: 'not_configured' };
  }

  let timer: ReturnType<typeof setTimeout> | null = null;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error('__CONFIG_CLOUD_TIMEOUT__'));
    }, Math.max(50, timeoutMs));
  });

  try {
    const liveDoc = await Promise.race([adapter.getLive(), timeoutPromise]);
    return { ok: true, doc: liveDoc };
  } catch (error) {
    if (error instanceof Error && error.message === '__CONFIG_CLOUD_TIMEOUT__') {
      return { ok: false, doc: null, errorCode: 'timeout' };
    }
    const classified = classifyConfigCloudError(error);
    return {
      ok: false,
      doc: null,
      errorCode: classified.errorCode,
      errorMessage: classified.errorMessage,
    };
  } finally {
    if (timer !== null) {
      clearTimeout(timer);
    }
  }
}

export async function fetchOnlineConfigHistory(
  adapter: ConfigCloudAdapter = getDefaultConfigCloudAdapter(),
  maxItems = CONFIG_CLOUD_HISTORY_LIMIT
): Promise<FetchHistoryResult> {
  if (!adapter.isConfigured()) {
    return { ok: false, items: [], errorCode: 'not_configured' };
  }
  try {
    const items = await adapter.listHistory(maxItems);
    return { ok: true, items };
  } catch (error) {
    const classified = classifyConfigCloudError(error);
    return {
      ok: false,
      items: [],
      errorCode: classified.errorCode,
      errorMessage: classified.errorMessage,
    };
  }
}

export async function publishOnlineConfigFromAdmin(
  cfg: AdminConfig,
  expectedRev: number,
  note: string,
  adapter: ConfigCloudAdapter = getDefaultConfigCloudAdapter()
): Promise<PublishOnlineConfigResult> {
  const sections = buildPublishableSections(cfg);
  return publishOnlineConfigSections(sections, expectedRev, note, adapter);
}

export async function publishOnlineConfigSections(
  rawSections: OnlineConfigSections,
  expectedRev: number,
  note: string,
  adapter: ConfigCloudAdapter = getDefaultConfigCloudAdapter()
): Promise<PublishOnlineConfigResult> {
  if (!adapter.isConfigured()) {
    return { ok: false, errorCode: 'not_configured' };
  }

  // Always strip NON_PUBLISHABLE_KEYS from section JSON before publishing
  const sanitizedSections = {} as OnlineConfigSections;
  for (const section of CONFIG_SECTION_IDS) {
    const cleaned = sanitizeRawSectionForLoad(rawSections[section]);
    sanitizedSections[section] =
      cleaned ?? JSON.stringify({ version: CONFIG_CLOUD_FORMAT_VERSION, values: {} });
  }

  const cleanNote = note.trim().slice(0, CONFIG_CLOUD_MAX_NOTE_LENGTH);
  const byteSize = measureOnlineConfigPayloadBytes(
    sanitizedSections,
    cleanNote,
    expectedRev + 1
  );
  if (byteSize > CONFIG_CLOUD_MAX_BYTES) {
    return {
      ok: false,
      errorCode: 'too_large',
      byteSize,
      maxBytes: CONFIG_CLOUD_MAX_BYTES,
    };
  }

  try {
    const published = await adapter.publish({
      expectedRev,
      note: cleanNote,
      sections: sanitizedSections,
    });
    return {
      ok: true,
      doc: published,
      byteSize,
      maxBytes: CONFIG_CLOUD_MAX_BYTES,
    };
  } catch (error) {
    const classified = classifyConfigCloudError(error);
    return {
      ok: false,
      errorCode: classified.errorCode,
      actualRev: classified.actualRev,
      errorMessage: classified.errorMessage,
      byteSize,
      maxBytes: CONFIG_CLOUD_MAX_BYTES,
    };
  }
}

export type EffectiveOnlineConfigResolver = () => AdminConfig | null;

let effectiveOnlineConfigResolver: EffectiveOnlineConfigResolver | null = null;

export function registerEffectiveOnlineConfigResolver(
  resolver: EffectiveOnlineConfigResolver | null
): void {
  effectiveOnlineConfigResolver = resolver;
}

/**
 * Returns the active online AdminConfig when online config should override
 * saved/local config for this device (e.g. normal players or admin in 'online' mode).
 * Returns null when no online config is loaded or when an admin is actively using local draft.
 */
export function getEffectiveOnlineConfigOverride(): AdminConfig | null {
  return effectiveOnlineConfigResolver ? effectiveOnlineConfigResolver() : null;
}
