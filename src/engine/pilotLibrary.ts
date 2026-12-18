import { useCallback, useEffect, useRef, useState } from 'react';
import { PILOT_PERSONAS, type PilotPersona } from '../data/pilotPersonas';
import { ROSTER, type RosterCharacter, type RosterGroup } from '../data/characterRoster';

export type ContentChannelKind = 'stable' | 'preview';

export const CHANNEL_URLS: Record<
  ContentChannelKind,
  { raw: string; jsdelivr: string }
> = {
  stable: {
    raw: 'https://raw.githubusercontent.com/viettanpham/starfront-assets/dream-ace-v2/starfront-world-assets/channels/dream-ace-v2-stable.json',
    jsdelivr:
      'https://cdn.jsdelivr.net/gh/viettanpham/starfront-assets@dream-ace-v2/starfront-world-assets/channels/dream-ace-v2-stable.json',
  },
  preview: {
    raw: 'https://raw.githubusercontent.com/viettanpham/starfront-assets/dream-ace-v2/starfront-world-assets/channels/dream-ace-v2-preview.json',
    jsdelivr:
      'https://cdn.jsdelivr.net/gh/viettanpham/starfront-assets@dream-ace-v2/starfront-world-assets/channels/dream-ace-v2-preview.json',
  },
};

export const PILOT_LIBRARY_SNAPSHOT_KEY = 'dreamAce.pilotLibrary.snapshot.v1';
export const CONTENT_SOURCE_STORAGE_KEY = 'dreamAce.contentSource.v1';

export interface FetchResponseLike {
  ok: boolean;
  status?: number;
  json: () => Promise<unknown>;
}

export type FetchLike = (
  url: string,
  init?: RequestInit,
) => Promise<FetchResponseLike>;

export interface ChannelReleaseEntry {
  releaseTag: string;
  releaseCommitSha: string;
  releaseBaseUrl: string;
  releaseManifestUrl: string;
  rawReleaseBaseUrl: string;
  date?: string;
  note?: string;
  counts?: Record<string, number>;
}

export interface ContentChannelData extends ChannelReleaseEntry {
  schema?: string;
  channel?: ContentChannelKind;
  history: ChannelReleaseEntry[];
}

export type ContentSourceChoice =
  | { mode: 'auto' }
  | { mode: 'preview' }
  | { mode: 'tag'; tag: string }
  | { mode: 'url'; url: string };

export type PilotImageSize = 'square' | 'card' | 'full';

export interface PilotImageThumbnail {
  cdnPath: string;
  width: number;
  height: number;
}

export interface PilotGalleryImage {
  assetId: string;
  order: number;
  category: string;
  width: number;
  height: number;
  cdnStatus: string;
  cdnPath: string;
  thumbnails?: {
    card?: PilotImageThumbnail;
    square?: PilotImageThumbnail;
  };
}

export const STORY_PROGRESS_STORAGE_KEY = 'dreamAce.storyProgress.v1';

export interface PilotStoryChapterRef {
  chapterNumber: number;
  title: string;
  editorialStatus: string;
  path: string;
  wordCount?: number;
  readingTimeMinutes?: number;
}

export interface PilotStoryManifest {
  pilotId: string;
  chapters: PilotStoryChapterRef[];
}

export type StoryBlockType = 'heading' | 'paragraph' | 'scene';

export interface PilotStoryBlock {
  type: StoryBlockType;
  text: string;
  level?: number;
  sceneTitle?: string;
  caption?: string;
}

export interface PilotStoryChapter {
  title: string;
  wordCount: number;
  readingTimeMinutes: number;
  blocks: PilotStoryBlock[];
}

export type StoryEditorialBadgeTone = 'amber' | 'green' | 'blue';

export interface StoryEditorialBadgeInfo {
  tone: StoryEditorialBadgeTone;
  labelKey:
    | 'library.story.statusProvisional'
    | 'library.story.statusApproved'
    | 'library.story.statusInProgress';
}

export interface PilotStoryProgress {
  chapterNumber: number;
  scrollPct: number;
  updatedAt?: number;
}

export interface PilotProfileData {
  displayName: string;
  fullName: string;
  gender: string;
  role: string;
  personality: string;
  shortDescription: string;
  characterQuote: string;
  specialties: string[];
  origin: string;
  biography: { text: string };
  story: { available: boolean };
}

export interface PilotLibraryEntry {
  pilotId: string;
  personaCode: string;
  displayName: string;
  fullName: string;
  profilePath: string;
  storyAvailable: boolean;
  galleryPath: string;
  availableGalleryImageCount: number;
  profile: PilotProfileData;
  images: PilotGalleryImage[];
  story: PilotStoryManifest | null;
  persona: PilotPersona | null;
}

export interface RosterLibraryEntry {
  id: string;
  group: RosterGroup;
  code: string;
  name: string;
  character: RosterCharacter;
  galleryPath: string;
  availableGalleryImageCount: number;
  images: PilotGalleryImage[];
}

export interface PilotLibraryCounts {
  pilots: number;
  images: number;
  stories: number;
  rosterImages: number;
  [key: string]: number;
}

export interface PilotLibraryData {
  pilots: PilotLibraryEntry[];
  roster: RosterLibraryEntry[];
  counts: PilotLibraryCounts;
  storyEmptyState?: string;
  stale?: boolean;
  error?: string;
}

export interface PilotLibrarySnapshot {
  release: ChannelReleaseEntry;
  library: PilotLibraryData;
  savedAt: number;
}

export interface PilotLibraryLoadResult {
  status: 'ready' | 'error';
  library: PilotLibraryData | null;
  release: ChannelReleaseEntry | null;
  stale: boolean;
  error: string | null;
}

export interface UsePilotLibraryState extends Omit<PilotLibraryLoadResult, 'status'> {
  status: 'loading' | 'ready' | 'error';
  reload: (overrideChoice?: ContentSourceChoice) => Promise<void>;
}

const memoryLibraryCache = new Map<string, PilotLibraryData>();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function asBoolean(value: unknown, fallback = false): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

function sanitizeCounts(value: unknown): Record<string, number> | undefined {
  if (!isRecord(value)) return undefined;
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(value)) {
    if (typeof v === 'number' && Number.isFinite(v)) {
      out[k] = v;
    }
  }
  return out;
}

export function isValidHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      Boolean(parsed.hostname)
    );
  } catch {
    return false;
  }
}

export function extractUrlFolderBase(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  try {
    const parsed = new URL(trimmed);
    const lastSlash = parsed.pathname.lastIndexOf('/');
    const folderPath = lastSlash >= 0 ? parsed.pathname.slice(0, lastSlash) : '';
    return normalizeBaseUrl(`${parsed.origin}${folderPath}`);
  } catch {
    const clean = trimmed.split(/[?#]/)[0];
    const lastSlash = clean.lastIndexOf('/');
    return lastSlash > 8 ? normalizeBaseUrl(clean.slice(0, lastSlash)) : clean;
  }
}

function withCacheBuster(url: string, timeMs: number = Date.now()): string {
  try {
    const parsed = new URL(url);
    parsed.searchParams.set('t', String(timeMs));
    return parsed.toString();
  } catch {
    const sep = url.includes('?') ? '&' : '?';
    return `${url}${sep}t=${timeMs}`;
  }
}

function normalizeBaseUrl(url: string): string {
  return url.replace(/\/+$/, '');
}

export function joinReleaseUrl(
  baseUrl: string,
  relativeOrAbsolutePath: string,
): string {
  if (/^https?:\/\//i.test(relativeOrAbsolutePath)) {
    return relativeOrAbsolutePath;
  }
  const cleanBase = normalizeBaseUrl(baseUrl);
  const cleanPath = relativeOrAbsolutePath
    .replace(/^(?:\.\/)+/, '')
    .replace(/^\/+/, '');
  return cleanBase ? `${cleanBase}/${cleanPath}` : cleanPath;
}

function getDefaultFetch(): FetchLike {
  if (typeof globalThis.fetch !== 'function') {
    throw new Error('fetch is not available in this environment');
  }
  return (url, init) => globalThis.fetch(url, init);
}

async function fetchJsonStrict(url: string, fetchFn: FetchLike): Promise<unknown> {
  const res = await fetchFn(url);
  if (!res || !res.ok) {
    throw new Error(`HTTP ${res?.status ?? 'error'} for ${url}`);
  }
  return res.json();
}

async function fetchReleaseJson(
  release: ChannelReleaseEntry,
  relativePath: string,
  fetchFn: FetchLike,
): Promise<unknown> {
  const primaryBase = release.releaseBaseUrl || release.rawReleaseBaseUrl;
  if (!primaryBase) {
    throw new Error('Release base URL is missing');
  }
  const primaryUrl = joinReleaseUrl(primaryBase, relativePath);
  try {
    return await fetchJsonStrict(primaryUrl, fetchFn);
  } catch (primaryErr) {
    if (
      release.rawReleaseBaseUrl &&
      normalizeBaseUrl(release.rawReleaseBaseUrl) !== normalizeBaseUrl(primaryBase)
    ) {
      const fallbackUrl = joinReleaseUrl(release.rawReleaseBaseUrl, relativePath);
      return fetchJsonStrict(fallbackUrl, fetchFn);
    }
    throw primaryErr;
  }
}

function sanitizeChannelReleaseEntry(raw: unknown): ChannelReleaseEntry | null {
  if (!isRecord(raw)) return null;
  const releaseTag = asString(raw.releaseTag);
  const releaseBaseUrl = asString(raw.releaseBaseUrl) || asString(raw.rawReleaseBaseUrl);
  if (!releaseTag || !releaseBaseUrl) return null;
  return {
    releaseTag,
    releaseCommitSha: asString(raw.releaseCommitSha),
    releaseBaseUrl,
    releaseManifestUrl: asString(raw.releaseManifestUrl),
    rawReleaseBaseUrl: asString(raw.rawReleaseBaseUrl) || releaseBaseUrl,
    ...(typeof raw.date === 'string' ? { date: raw.date } : {}),
    ...(typeof raw.note === 'string' ? { note: raw.note } : {}),
    ...(sanitizeCounts(raw.counts) ? { counts: sanitizeCounts(raw.counts) } : {}),
  };
}

function sanitizeChannelData(
  raw: unknown,
  kind: ContentChannelKind,
): ContentChannelData {
  const current = sanitizeChannelReleaseEntry(raw);
  if (!current) {
    throw new Error(`Invalid channel payload for ${kind}`);
  }
  const rawRecord = raw as Record<string, unknown>;
  const historyRaw = Array.isArray(rawRecord.history) ? rawRecord.history : [];
  const history: ChannelReleaseEntry[] = [];
  for (const item of historyRaw) {
    const entry = sanitizeChannelReleaseEntry(item);
    if (entry) history.push(entry);
  }
  return {
    ...current,
    schema: asString(rawRecord.schema) || undefined,
    channel: kind,
    history,
  };
}

export async function loadChannel(
  kind: ContentChannelKind,
  fetchFn: FetchLike = getDefaultFetch(),
): Promise<ContentChannelData> {
  const urls = CHANNEL_URLS[kind];
  let rawErr: unknown = null;
  try {
    const rawJson = await fetchJsonStrict(urls.raw, fetchFn);
    return sanitizeChannelData(rawJson, kind);
  } catch (err) {
    rawErr = err;
  }
  try {
    const cdnJson = await fetchJsonStrict(urls.jsdelivr, fetchFn);
    return sanitizeChannelData(cdnJson, kind);
  } catch (cdnErr) {
    const msgA = rawErr instanceof Error ? rawErr.message : String(rawErr);
    const msgB = cdnErr instanceof Error ? cdnErr.message : String(cdnErr);
    throw new Error(`Failed to load ${kind} channel (raw: ${msgA}; jsDelivr: ${msgB})`);
  }
}

export async function resolveRelease(
  choice: ContentSourceChoice = { mode: 'auto' },
  fetchFn: FetchLike = getDefaultFetch(),
): Promise<ChannelReleaseEntry> {
  if (choice.mode === 'auto') {
    const stable = await loadChannel('stable', fetchFn);
    return toReleaseEntry(stable);
  }
  if (choice.mode === 'preview') {
    const preview = await loadChannel('preview', fetchFn);
    return toReleaseEntry(preview);
  }
  if (choice.mode === 'url') {
    const cleanUrl = typeof choice.url === 'string' ? choice.url.trim() : '';
    if (!isValidHttpUrl(cleanUrl)) {
      throw new Error('Manifest URL must be a valid http(s) URL');
    }
    const folderBase = extractUrlFolderBase(cleanUrl);
    return {
      releaseTag: 'url',
      releaseCommitSha: '',
      releaseManifestUrl: cleanUrl,
      releaseBaseUrl: folderBase,
      rawReleaseBaseUrl: folderBase,
    };
  }

  const targetTag = choice.tag.trim();
  if (!targetTag) {
    throw new Error('Release tag must not be empty');
  }

  const errors: string[] = [];
  for (const kind of ['stable', 'preview'] as const) {
    try {
      const channel = await loadChannel(kind, fetchFn);
      if (channel.releaseTag === targetTag) {
        return toReleaseEntry(channel);
      }
      const match = channel.history.find((entry) => entry.releaseTag === targetTag);
      if (match) {
        return match;
      }
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
  }

  const suffix = errors.length > 0 ? ` (${errors.join('; ')})` : '';
  throw new Error(`Release tag "${targetTag}" not found in stable or preview channels${suffix}`);
}

function toReleaseEntry(channel: ContentChannelData): ChannelReleaseEntry {
  return {
    releaseTag: channel.releaseTag,
    releaseCommitSha: channel.releaseCommitSha,
    releaseBaseUrl: channel.releaseBaseUrl,
    releaseManifestUrl: channel.releaseManifestUrl,
    rawReleaseBaseUrl: channel.rawReleaseBaseUrl,
    ...(channel.date !== undefined ? { date: channel.date } : {}),
    ...(channel.note !== undefined ? { note: channel.note } : {}),
    ...(channel.counts !== undefined ? { counts: channel.counts } : {}),
  };
}

function extractManifestPath(entry: unknown, fallback: string): string {
  if (typeof entry === 'string' && entry.trim()) return entry.trim();
  if (isRecord(entry)) {
    const candidate = asString(entry.path) || asString(entry.indexPath);
    if (candidate.trim()) return candidate.trim();
  }
  return fallback;
}

function sanitizeProfileData(raw: unknown, fallbackDisplay = '', fallbackFull = ''): PilotProfileData {
  const r = isRecord(raw) ? raw : {};
  const bio = isRecord(r.biography) ? r.biography : {};
  const story = isRecord(r.story) ? r.story : {};
  return {
    displayName: asString(r.displayName, fallbackDisplay),
    fullName: asString(r.fullName, fallbackFull),
    gender: asString(r.gender),
    role: asString(r.role),
    personality: asString(r.personality),
    shortDescription: asString(r.shortDescription),
    characterQuote: asString(r.characterQuote),
    specialties: asStringArray(r.specialties),
    origin: asString(r.origin),
    biography: {
      text: asString(bio.text),
    },
    story: {
      available: asBoolean(story.available, false),
    },
  };
}

function sanitizeThumbnail(raw: unknown): PilotImageThumbnail | undefined {
  if (!isRecord(raw)) return undefined;
  const cdnPath = asString(raw.cdnPath);
  if (!cdnPath) return undefined;
  return {
    cdnPath,
    width: asNumber(raw.width),
    height: asNumber(raw.height),
  };
}

function sanitizeGalleryImages(raw: unknown): PilotGalleryImage[] {
  const list = isRecord(raw) && Array.isArray(raw.images)
    ? raw.images
    : Array.isArray(raw)
      ? raw
      : [];
  const images: PilotGalleryImage[] = [];
  for (const item of list) {
    if (!isRecord(item)) continue;
    const assetId = asString(item.assetId);
    if (!assetId) continue;
    const thumbsRaw = isRecord(item.thumbnails) ? item.thumbnails : null;
    const cardThumb = thumbsRaw ? sanitizeThumbnail(thumbsRaw.card) : undefined;
    const squareThumb = thumbsRaw ? sanitizeThumbnail(thumbsRaw.square) : undefined;
    const thumbnails =
      cardThumb || squareThumb
        ? {
            ...(cardThumb ? { card: cardThumb } : {}),
            ...(squareThumb ? { square: squareThumb } : {}),
          }
        : undefined;
    images.push({
      assetId,
      order: asNumber(item.order),
      category: asString(item.category),
      width: asNumber(item.width),
      height: asNumber(item.height),
      cdnStatus: asString(item.cdnStatus),
      cdnPath: asString(item.cdnPath),
      ...(thumbnails ? { thumbnails } : {}),
    });
  }
  return images.sort((a, b) => a.order - b.order);
}

function sanitizeStoryManifest(raw: unknown, pilotId: string): PilotStoryManifest | null {
  if (!isRecord(raw)) return null;
  const rawChapters = Array.isArray(raw.chapters) ? raw.chapters : [];
  const chapters: PilotStoryChapterRef[] = [];
  for (const ch of rawChapters) {
    if (!isRecord(ch)) continue;
    const path = asString(ch.path);
    if (!path) continue;
    const wordCount =
      typeof ch.wordCount === 'number' && Number.isFinite(ch.wordCount)
        ? ch.wordCount
        : undefined;
    const readingTimeMinutes =
      typeof ch.readingTimeMinutes === 'number' && Number.isFinite(ch.readingTimeMinutes)
        ? ch.readingTimeMinutes
        : undefined;
    chapters.push({
      chapterNumber: asNumber(ch.chapterNumber),
      title: asString(ch.title),
      editorialStatus: asString(ch.editorialStatus),
      path,
      ...(wordCount !== undefined ? { wordCount } : {}),
      ...(readingTimeMinutes !== undefined ? { readingTimeMinutes } : {}),
    });
  }
  chapters.sort((a, b) => a.chapterNumber - b.chapterNumber);
  return {
    pilotId: asString(raw.pilotId, pilotId),
    chapters,
  };
}

function sanitizeStoryChapter(raw: unknown): PilotStoryChapter {
  if (!isRecord(raw)) {
    throw new Error('Invalid chapter payload');
  }
  const rawBlocks = Array.isArray(raw.blocks) ? raw.blocks : [];
  const blocks: PilotStoryBlock[] = [];
  for (const b of rawBlocks) {
    if (!isRecord(b)) continue;
    const rawType = asString(b.type);
    const type: StoryBlockType =
      rawType === 'heading' || rawType === 'scene' ? rawType : 'paragraph';
    const sceneTitle = asString(b.sceneTitle).trim() || undefined;
    const caption = asString(b.caption).trim() || undefined;
    const text =
      asString(b.text) ||
      asString(b.content) ||
      asString(b.heading) ||
      sceneTitle ||
      caption ||
      '';
    const block: PilotStoryBlock = {
      type,
      text,
      ...(typeof b.level === 'number' && Number.isFinite(b.level) ? { level: b.level } : {}),
      ...(sceneTitle ? { sceneTitle } : {}),
      ...(caption ? { caption } : {}),
    };
    blocks.push(block);
  }
  return {
    title: asString(raw.title),
    wordCount: asNumber(raw.wordCount),
    readingTimeMinutes: asNumber(raw.readingTimeMinutes),
    blocks,
  };
}

function extractIndexPathByPilot(
  indexPayload: unknown,
  pathKeys: string[],
  fallbackPath?: (id: string) => string,
): Map<string, string> {
  const map = new Map<string, string>();
  if (!isRecord(indexPayload)) return map;
  const entries = Array.isArray(indexPayload.entries)
    ? indexPayload.entries
    : Array.isArray(indexPayload.pilots)
      ? indexPayload.pilots
      : Array.isArray(indexPayload.items)
        ? indexPayload.items
        : Array.isArray(indexPayload.galleries)
          ? indexPayload.galleries
          : [];
  for (const entry of entries) {
    if (typeof entry === 'string' && entry.trim() && fallbackPath) {
      const id = entry.trim();
      map.set(id, fallbackPath(id));
      continue;
    }
    if (!isRecord(entry)) continue;
    const pilotId =
      asString(entry.pilotId) ||
      asString(entry.characterId) ||
      asString(entry.id);
    if (!pilotId) continue;
    let found = false;
    for (const key of pathKeys) {
      const path = asString(entry[key]);
      if (path) {
        map.set(pilotId, path);
        found = true;
        break;
      }
    }
    if (!found && fallbackPath) {
      map.set(pilotId, fallbackPath(pilotId));
    }
  }
  return map;
}

export function getStoryEditorialBadge(
  editorialStatus: string | null | undefined,
): StoryEditorialBadgeInfo {
  const normalized = (editorialStatus ?? '').trim().toUpperCase();
  if (normalized === 'PROVISIONAL') {
    return { tone: 'amber', labelKey: 'library.story.statusProvisional' };
  }
  if (normalized === 'APPROVED') {
    return { tone: 'green', labelKey: 'library.story.statusApproved' };
  }
  return { tone: 'blue', labelKey: 'library.story.statusInProgress' };
}

function readAllStoryProgress(): Record<string, PilotStoryProgress> {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(STORY_PROGRESS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!isRecord(parsed)) return {};
    const out: Record<string, PilotStoryProgress> = {};
    for (const [pilotId, entry] of Object.entries(parsed)) {
      if (!isRecord(entry)) continue;
      const chapterNumber = asNumber(entry.chapterNumber);
      const scrollPct = asNumber(entry.scrollPct);
      if (chapterNumber > 0) {
        out[pilotId] = {
          chapterNumber,
          scrollPct: Math.max(0, Math.min(100, scrollPct)),
          ...(typeof entry.updatedAt === 'number' ? { updatedAt: entry.updatedAt } : {}),
        };
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function getPilotStoryProgress(pilotId: string): PilotStoryProgress | null {
  if (!pilotId) return null;
  const all = readAllStoryProgress();
  return all[pilotId] ?? null;
}

export function savePilotStoryProgress(
  pilotId: string,
  chapterNumber: number,
  scrollPct: number,
): void {
  if (!pilotId || !Number.isFinite(chapterNumber) || chapterNumber <= 0) return;
  try {
    if (typeof localStorage === 'undefined') return;
    const all = readAllStoryProgress();
    const clampedPct = Number.isFinite(scrollPct)
      ? Math.max(0, Math.min(100, Math.round(scrollPct)))
      : 0;
    all[pilotId] = {
      chapterNumber,
      scrollPct: clampedPct,
      updatedAt: Date.now(),
    };
    localStorage.setItem(STORY_PROGRESS_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // ignore storage quota / restricted storage errors
  }
}

export function imageUrl(
  release: Pick<ChannelReleaseEntry, 'releaseBaseUrl' | 'rawReleaseBaseUrl'>,
  image: Pick<PilotGalleryImage, 'cdnStatus' | 'cdnPath' | 'thumbnails'> | null | undefined,
  size: PilotImageSize = 'full',
): string | null {
  if (!image || image.cdnStatus !== 'VERIFIED') {
    return null;
  }
  let chosenPath = '';
  if (size === 'square') {
    chosenPath = image.thumbnails?.square?.cdnPath || image.cdnPath;
  } else if (size === 'card') {
    chosenPath = image.thumbnails?.card?.cdnPath || image.cdnPath;
  } else {
    chosenPath = image.cdnPath;
  }
  if (!chosenPath) return null;
  const baseUrl = release.releaseBaseUrl || release.rawReleaseBaseUrl;
  if (!baseUrl && !/^https?:\/\//i.test(chosenPath)) return null;
  return joinReleaseUrl(baseUrl, chosenPath);
}

export type NormalizedPilotGender = 'female' | 'other';

export function normalizePilotGender(
  gender: string | null | undefined,
): NormalizedPilotGender {
  const clean = (gender ?? '').trim().toLowerCase();
  if (clean === 'female' || clean === 'nữ' || clean === 'nu' || clean === 'f') {
    return 'female';
  }
  return 'other';
}

export function sortPilotsFemaleFirst(
  pilots: readonly PilotLibraryEntry[],
): PilotLibraryEntry[] {
  const female: PilotLibraryEntry[] = [];
  const other: PilotLibraryEntry[] = [];
  for (const pilot of pilots) {
    if (normalizePilotGender(pilot.profile.gender) === 'female') {
      female.push(pilot);
    } else {
      other.push(pilot);
    }
  }
  return [...female, ...other];
}

function createEmptyRosterEntries(): RosterLibraryEntry[] {
  return ROSTER.characters.map((character) => ({
    id: character.id,
    group: character.group,
    code: character.code,
    name: character.name,
    character,
    galleryPath: `galleries/${character.id}.json`,
    availableGalleryImageCount: 0,
    images: [],
  }));
}

export function readPilotLibrarySnapshot(): PilotLibrarySnapshot | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(PILOT_LIBRARY_SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!isRecord(parsed)) return null;
    const release = sanitizeChannelReleaseEntry(parsed.release);
    if (!release || !isRecord(parsed.library) || !Array.isArray(parsed.library.pilots)) {
      return null;
    }
    const rawPilots = parsed.library.pilots;
    const rawLib = parsed.library;
    const roster = Array.isArray(rawLib.roster)
      ? (rawLib.roster as unknown as RosterLibraryEntry[])
      : createEmptyRosterEntries();
    const rawCounts = isRecord(rawLib.counts) ? rawLib.counts : {};
    const counts: PilotLibraryCounts = {
      ...(sanitizeCounts(rawCounts) ?? {}),
      pilots: asNumber(rawCounts.pilots, rawPilots.length),
      images: asNumber(rawCounts.images, 0),
      stories: asNumber(rawCounts.stories, 0),
      rosterImages: asNumber(rawCounts.rosterImages, 0),
    };
    return {
      release,
      library: {
        ...(rawLib as unknown as PilotLibraryData),
        roster,
        counts,
      },
      savedAt: asNumber(parsed.savedAt),
    };
  } catch {
    return null;
  }
}

export function writePilotLibrarySnapshot(
  release: ChannelReleaseEntry,
  library: PilotLibraryData,
): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const snapshot: PilotLibrarySnapshot = {
      release,
      library: {
        pilots: library.pilots,
        roster: library.roster,
        counts: library.counts,
      },
      savedAt: Date.now(),
    };
    localStorage.setItem(PILOT_LIBRARY_SNAPSHOT_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore storage quota / restricted storage errors
  }
}

export function clearPilotLibraryMemoryCache(): void {
  memoryLibraryCache.clear();
}

export function getContentSourceChoice(): ContentSourceChoice {
  try {
    if (typeof localStorage === 'undefined') return { mode: 'auto' };
    const raw = localStorage.getItem(CONTENT_SOURCE_STORAGE_KEY);
    if (!raw) return { mode: 'auto' };
    const parsed = JSON.parse(raw) as unknown;
    if (!isRecord(parsed)) return { mode: 'auto' };
    if (parsed.mode === 'preview') return { mode: 'preview' };
    if (parsed.mode === 'tag' && typeof parsed.tag === 'string' && parsed.tag.trim()) {
      return { mode: 'tag', tag: parsed.tag.trim() };
    }
    if (
      parsed.mode === 'url' &&
      typeof parsed.url === 'string' &&
      isValidHttpUrl(parsed.url)
    ) {
      return { mode: 'url', url: parsed.url.trim() };
    }
    return { mode: 'auto' };
  } catch {
    return { mode: 'auto' };
  }
}

export function setContentSourceChoice(choice: ContentSourceChoice): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const normalized: ContentSourceChoice =
      choice.mode === 'url' ? { mode: 'url', url: choice.url.trim() } : choice;
    localStorage.setItem(CONTENT_SOURCE_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // ignore storage errors
  }
}

export interface LoadLibraryOptions {
  fetchFn?: FetchLike;
  bypassMemoryCache?: boolean;
}

export async function loadLibrary(
  release: ChannelReleaseEntry,
  fetchOrOptions: FetchLike | LoadLibraryOptions = getDefaultFetch(),
): Promise<PilotLibraryData> {
  const opts: LoadLibraryOptions =
    typeof fetchOrOptions === 'function'
      ? { fetchFn: fetchOrOptions }
      : fetchOrOptions;
  const fetchFn = opts.fetchFn ?? getDefaultFetch();

  const isUrlMode = release.releaseTag === 'url';

  if (!opts.bypassMemoryCache && release.releaseTag && !isUrlMode) {
    const cached = memoryLibraryCache.get(release.releaseTag);
    if (cached) return cached;
  }

  try {
    const rawManifestPath = release.releaseManifestUrl
      ? release.releaseManifestUrl
      : 'manifest.json';
    const manifestPath =
      isUrlMode && isValidHttpUrl(rawManifestPath)
        ? withCacheBuster(rawManifestPath)
        : rawManifestPath;
    const manifestRaw = await fetchReleaseJson(release, manifestPath, fetchFn);
    if (!isRecord(manifestRaw) || !isRecord(manifestRaw.entries)) {
      throw new Error('Invalid release manifest');
    }

    const profilesIndexPath = extractManifestPath(
      manifestRaw.entries.profiles,
      'profiles/index.json',
    );
    const galleriesIndexPath = extractManifestPath(
      manifestRaw.entries.galleries,
      'galleries/index.json',
    );
    const storiesIndexPath = extractManifestPath(
      manifestRaw.entries.stories,
      'stories/index.json',
    );

    const [profilesIndexRaw, galleriesIndexRaw, storiesIndexRaw] = await Promise.all([
      fetchReleaseJson(release, profilesIndexPath, fetchFn),
      fetchReleaseJson(release, galleriesIndexPath, fetchFn).catch(() => null),
      fetchReleaseJson(release, storiesIndexPath, fetchFn).catch(() => null),
    ]);

    if (!isRecord(profilesIndexRaw) || !Array.isArray(profilesIndexRaw.entries)) {
      throw new Error('Invalid profiles/index.json');
    }

    const galleryPathMap = extractIndexPathByPilot(
      galleriesIndexRaw,
      ['galleryPath', 'path'],
      (id) => `galleries/${id}.json`,
    );
    const storyPathMap = extractIndexPathByPilot(storiesIndexRaw, [
      'manifestPath',
      'storyPath',
      'path',
    ]);

    const pilots: PilotLibraryEntry[] = await Promise.all(
      profilesIndexRaw.entries.map(async (rawEntry) => {
        const entry = isRecord(rawEntry) ? rawEntry : {};
        const pilotId = asString(entry.pilotId);
        const displayName = asString(entry.displayName);
        const fullName = asString(entry.fullName);
        const profilePath = asString(entry.profilePath) || `profiles/${pilotId}.json`;
        const galleryPath =
          asString(entry.galleryPath) ||
          galleryPathMap.get(pilotId) ||
          `galleries/${pilotId}.json`;
        const storyAvailable = asBoolean(entry.storyAvailable, false);
        const storyManifestPath =
          storyPathMap.get(pilotId) ||
          (storyAvailable ? `stories/${pilotId}/manifest.json` : '');

        const [profileRaw, galleryRaw, storyRaw] = await Promise.all([
          fetchReleaseJson(release, profilePath, fetchFn),
          fetchReleaseJson(release, galleryPath, fetchFn).catch(() => null),
          storyManifestPath
            ? fetchReleaseJson(release, storyManifestPath, fetchFn).catch(() => null)
            : Promise.resolve(null),
        ]);

        const profile = sanitizeProfileData(profileRaw, displayName, fullName);
        const images = sanitizeGalleryImages(galleryRaw);
        const story = storyRaw ? sanitizeStoryManifest(storyRaw, pilotId) : null;
        const persona = PILOT_PERSONAS[pilotId] ?? null;

        return {
          pilotId,
          personaCode: asString(entry.personaCode, persona?.code ?? ''),
          displayName: displayName || profile.displayName,
          fullName: fullName || profile.fullName,
          profilePath,
          storyAvailable: storyAvailable || profile.story.available || story !== null,
          galleryPath,
          availableGalleryImageCount: asNumber(
            entry.availableGalleryImageCount,
            images.filter((img) => img.cdnStatus === 'VERIFIED').length,
          ),
          profile,
          images,
          story,
          persona,
        };
      }),
    );

    const roster: RosterLibraryEntry[] = await Promise.all(
      ROSTER.characters.map(async (character) => {
        const indexedGalleryPath = galleryPathMap.get(character.id);
        const galleryPath = indexedGalleryPath || `galleries/${character.id}.json`;
        const galleryRaw = indexedGalleryPath
          ? await fetchReleaseJson(release, indexedGalleryPath, fetchFn).catch(() => null)
          : null;
        const images = sanitizeGalleryImages(galleryRaw);
        return {
          id: character.id,
          group: character.group,
          code: character.code,
          name: character.name,
          character,
          galleryPath,
          availableGalleryImageCount: images.filter((img) => img.cdnStatus === 'VERIFIED').length,
          images,
        };
      }),
    );

    const manifestCounts = sanitizeCounts(manifestRaw.counts) ?? {};
    const releaseCounts = release.counts ?? {};
    const totalImages = pilots.reduce((acc, p) => acc + p.images.length, 0);
    const totalStories = pilots.filter((p) => p.story !== null).length;
    const rosterImages = roster.reduce((acc, r) => acc + r.images.length, 0);

    const counts: PilotLibraryCounts = {
      ...releaseCounts,
      ...manifestCounts,
      pilots: pilots.length,
      images: totalImages,
      stories: totalStories,
      rosterImages,
    };

    const storyEmptyState = isRecord(storiesIndexRaw)
      ? asString(storiesIndexRaw.emptyState).trim()
      : '';
    const result: PilotLibraryData = {
      pilots,
      roster,
      counts,
      ...(storyEmptyState ? { storyEmptyState } : {}),
    };
    if (release.releaseTag && !isUrlMode) {
      memoryLibraryCache.set(release.releaseTag, result);
    }
    writePilotLibrarySnapshot(release, result);
    return result;
  } catch (err) {
    const errMessage = err instanceof Error ? err.message : String(err);
    const snapshot = readPilotLibrarySnapshot();
    if (snapshot) {
      return {
        ...snapshot.library,
        stale: true,
        error: errMessage,
      };
    }
    throw err;
  }
}

export async function loadChapter(
  release: ChannelReleaseEntry,
  pilotId: string,
  path: string,
  fetchFn: FetchLike = getDefaultFetch(),
): Promise<PilotStoryChapter> {
  const cleanPath = path.replace(/^\/+/, '');
  const isFullOrStoriesPath =
    /^https?:\/\//i.test(cleanPath) || cleanPath.startsWith('stories/');

  if (isFullOrStoriesPath || !pilotId) {
    const raw = await fetchReleaseJson(release, cleanPath, fetchFn);
    return sanitizeStoryChapter(raw);
  }

  const nestedPath = `stories/${pilotId}/${cleanPath}`;
  try {
    const raw = await fetchReleaseJson(release, nestedPath, fetchFn);
    return sanitizeStoryChapter(raw);
  } catch {
    const raw = await fetchReleaseJson(release, cleanPath, fetchFn);
    return sanitizeStoryChapter(raw);
  }
}

export async function loadPilotLibrary(
  choice: ContentSourceChoice = getContentSourceChoice(),
  options: LoadLibraryOptions = {},
): Promise<PilotLibraryLoadResult> {
  const fetchFn = options.fetchFn ?? getDefaultFetch();
  try {
    const release = await resolveRelease(choice, fetchFn);
    const loaded = await loadLibrary(release, {
      fetchFn,
      bypassMemoryCache: options.bypassMemoryCache,
    });
    if (loaded.stale) {
      const snapshot = readPilotLibrarySnapshot();
      return {
        status: 'ready',
        library: loaded,
        release: snapshot?.release ?? release,
        stale: true,
        error: loaded.error ?? 'Failed to load release',
      };
    }
    return {
      status: 'ready',
      library: loaded,
      release,
      stale: false,
      error: null,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const snapshot = readPilotLibrarySnapshot();
    if (snapshot) {
      return {
        status: 'ready',
        library: {
          ...snapshot.library,
          stale: true,
          error: message,
        },
        release: snapshot.release,
        stale: true,
        error: message,
      };
    }
    return {
      status: 'error',
      library: null,
      release: null,
      stale: false,
      error: message,
    };
  }
}

const contentSourceReloadListeners = new Set<() => void>();

export function subscribePilotLibraryReload(listener: () => void): () => void {
  contentSourceReloadListeners.add(listener);
  return () => {
    contentSourceReloadListeners.delete(listener);
  };
}

export function triggerPilotLibraryReload(): void {
  clearPilotLibraryMemoryCache();
  for (const listener of Array.from(contentSourceReloadListeners)) {
    listener();
  }
}

export function usePilotLibrary(
  initialChoice?: ContentSourceChoice,
  fetchFn?: FetchLike,
): UsePilotLibraryState {
  const [state, setState] = useState<Omit<UsePilotLibraryState, 'reload'>>({
    status: 'loading',
    library: null,
    release: null,
    stale: false,
    error: null,
  });
  const mountedRef = useRef(true);
  const requestIdRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const runLoad = useCallback(
    async (choiceOverride?: ContentSourceChoice, bypassMemoryCache = false) => {
      const reqId = ++requestIdRef.current;
      if (mountedRef.current) {
        setState((prev) => ({ ...prev, status: 'loading', error: null }));
      }
      const activeChoice = choiceOverride ?? initialChoice ?? getContentSourceChoice();
      const result = await loadPilotLibrary(activeChoice, {
        fetchFn,
        bypassMemoryCache,
      });
      if (!mountedRef.current || reqId !== requestIdRef.current) return;
      setState({
        status: result.status,
        library: result.library,
        release: result.release,
        stale: result.stale,
        error: result.error,
      });
    },
    [initialChoice, fetchFn],
  );

  useEffect(() => {
    void runLoad(undefined, false);
  }, [runLoad]);

  const reload = useCallback(
    async (overrideChoice?: ContentSourceChoice) => {
      if (overrideChoice) {
        setContentSourceChoice(overrideChoice);
      }
      await runLoad(overrideChoice, true);
    },
    [runLoad],
  );

  useEffect(() => {
    return subscribePilotLibraryReload(() => {
      void reload();
    });
  }, [reload]);

  return {
    ...state,
    reload,
  };
}
