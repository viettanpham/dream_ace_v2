import { BtnIcon } from '../BtnIcon';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Info,
  Maximize,
  Menu,
  Minus,
  Pause,
  Play,
  Plus,
  Shuffle,
  Users,
  X,
} from 'lucide-react';
import type { PilotGalleryImage } from '../../engine/pilotLibrary';
import { useI18n } from '../../i18n';
import { PilotThumbImage } from './PilotThumbImage';

export const MIN_VIEWER_ZOOM_PCT = 100;
export const MAX_VIEWER_ZOOM_PCT = 400;
export const VIEWER_ZOOM_STEP = 25;
export const VIEWER_PREFS_V1_STORAGE_KEY = 'dreamAce.viewerPrefs.v1';
export const VIEWER_PREFS_STORAGE_KEY = 'dreamAce.viewerPrefs.v2';
export const VIEWER_INTERVAL_OPTIONS = [3, 6, 10, 15] as const;

export type ViewerIntervalSec = (typeof VIEWER_INTERVAL_OPTIONS)[number];

export type ViewerCharacterGroup =
  | 'pilot'
  | 'vss_manager'
  | 'enemy_leader'
  | 'enemy_manager'
  | 'admiral';

export const VIEWER_GROUP_ORDER: readonly ViewerCharacterGroup[] = [
  'pilot',
  'vss_manager',
  'enemy_leader',
  'enemy_manager',
  'admiral',
];

export type ViewerSex = 'F' | 'M';

/** Characters inside the chosen folders (none = every folder) and of the chosen sex. */
export function pickViewerCharacters(
  roster: readonly FullscreenPilotInfo[],
  groups: readonly ViewerCharacterGroup[],
  sex: ViewerSex | null,
): FullscreenPilotInfo[] {
  return roster.filter(
    (p) =>
      (groups.length === 0 || groups.includes(p.group ?? 'pilot')) &&
      (sex === null || p.sex === sex),
  );
}

export interface ViewerPrefs {
  intervalSec: ViewerIntervalSec;
  random: boolean;
  selectedPilotIds: string[] | null;
  autoSlide?: boolean;
  menuOpen?: boolean;
}

export function clampViewerZoom(pct: number): number {
  if (!Number.isFinite(pct)) return MIN_VIEWER_ZOOM_PCT;
  return Math.max(
    MIN_VIEWER_ZOOM_PCT,
    Math.min(MAX_VIEWER_ZOOM_PCT, Math.round(pct)),
  );
}

export function stepViewerZoom(currentPct: number, delta: number): number {
  return clampViewerZoom(currentPct + delta);
}

export function computeRealSizeZoomPct(
  naturalWidth: number,
  naturalHeight: number,
  renderedWidth: number,
  renderedHeight: number,
): number {
  if (
    naturalWidth > 0 &&
    naturalHeight > 0 &&
    renderedWidth > 0 &&
    renderedHeight > 0
  ) {
    const ratio = Math.max(
      naturalWidth / renderedWidth,
      naturalHeight / renderedHeight,
    );
    const pct = Math.round(ratio * 100);
    if (pct > 105) {
      return clampViewerZoom(pct);
    }
  }
  return 200;
}

export function computeContainedSize(
  stageW: number,
  stageH: number,
  naturalW: number,
  naturalH: number,
  imgClientW = 0,
  imgClientH = 0,
): { baseW: number; baseH: number } {
  if (stageW > 0 && stageH > 0 && naturalW > 0 && naturalH > 0) {
    const ratio = Math.min(stageW / naturalW, stageH / naturalH);
    return { baseW: naturalW * ratio, baseH: naturalH * ratio };
  }
  if (imgClientW > 0 && imgClientH > 0) {
    return { baseW: imgClientW, baseH: imgClientH };
  }
  const w = stageW > 0 ? stageW : 800;
  const h = stageH > 0 ? stageH : 600;
  return { baseW: w, baseH: h };
}

export function cycleViewerInterval(
  current: ViewerIntervalSec,
): ViewerIntervalSec {
  const idx = VIEWER_INTERVAL_OPTIONS.indexOf(current);
  if (idx < 0) return VIEWER_INTERVAL_OPTIONS[0];
  return VIEWER_INTERVAL_OPTIONS[(idx + 1) % VIEWER_INTERVAL_OPTIONS.length];
}

export function createShuffleBag(
  totalLength: number,
  excludeIndex?: number,
  rng: () => number = Math.random,
): number[] {
  if (totalLength <= 0) return [];
  const bag: number[] = [];
  for (let i = 0; i < totalLength; i++) {
    if (i !== excludeIndex) bag.push(i);
  }
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

export function drawFromShuffleBag(
  bag: readonly number[],
  totalLength: number,
  currentIndex: number,
  rng: () => number = Math.random,
): { nextIndex: number; nextBag: number[] } {
  if (totalLength <= 0) return { nextIndex: -1, nextBag: [] };
  if (totalLength === 1) return { nextIndex: 0, nextBag: [] };

  let working = bag.filter(
    (idx, pos, arr) =>
      Number.isInteger(idx) &&
      idx >= 0 &&
      idx < totalLength &&
      arr.indexOf(idx) === pos,
  );

  if (
    working.length === 0 ||
    (working.length === 1 && working[0] === currentIndex)
  ) {
    working = createShuffleBag(totalLength, undefined, rng);
  }

  let pickPos = working.findIndex((idx) => idx !== currentIndex);
  if (pickPos < 0) {
    working = createShuffleBag(totalLength, currentIndex, rng);
    pickPos = 0;
  }

  const nextIndex = working[pickPos];
  const nextBag = [...working.slice(0, pickPos), ...working.slice(pickPos + 1)];
  return { nextIndex, nextBag };
}

function parseViewerPrefsRaw(raw: string | null): ViewerPrefs | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return null;
    }
    const rec = parsed as Record<string, unknown>;
    const rawInterval = rec.intervalSec;
    const intervalSec: ViewerIntervalSec = VIEWER_INTERVAL_OPTIONS.includes(
      rawInterval as ViewerIntervalSec,
    )
      ? (rawInterval as ViewerIntervalSec)
      : 3;
    const random = typeof rec.random === 'boolean' ? rec.random : false;
    const selectedPilotIds = Array.isArray(rec.selectedPilotIds)
      ? rec.selectedPilotIds.filter((x): x is string => typeof x === 'string')
      : null;
    const autoSlide = typeof rec.autoSlide === 'boolean' ? rec.autoSlide : true;
    const menuOpen = typeof rec.menuOpen === 'boolean' ? rec.menuOpen : false;
    return { intervalSec, random, selectedPilotIds, autoSlide, menuOpen };
  } catch {
    return null;
  }
}

export function writeViewerPrefs(prefs: ViewerPrefs): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(VIEWER_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota / restricted storage errors
  }
}

export function readViewerPrefs(): ViewerPrefs {
  const defaults: ViewerPrefs = {
    intervalSec: 3,
    random: false,
    selectedPilotIds: null,
    autoSlide: true,
    menuOpen: false,
  };
  try {
    if (typeof localStorage === 'undefined') return defaults;
    const v2Parsed = parseViewerPrefsRaw(
      localStorage.getItem(VIEWER_PREFS_STORAGE_KEY),
    );
    if (v2Parsed) return v2Parsed;

    const v1Parsed = parseViewerPrefsRaw(
      localStorage.getItem(VIEWER_PREFS_V1_STORAGE_KEY),
    );
    if (v1Parsed) {
      writeViewerPrefs(v1Parsed);
      return v1Parsed;
    }
    return defaults;
  } catch {
    return defaults;
  }
}

export interface FullscreenImageItem {
  image: PilotGalleryImage;
  fullUrl: string;
  cardUrl: string;
}

export interface FullscreenPilotInfo {
  pilotId: string;
  displayName: string;
  callsign: string;
  roleLabel: string;
  roleColor: string;
  thumbUrls: string[];
  images: readonly FullscreenImageItem[];
  group?: ViewerCharacterGroup;
  sex?: ViewerSex;
  code?: string;
  title?: string;
}

interface ViewerPlaylistEntry extends FullscreenImageItem {
  pilotId: string;
  pilotName: string;
  callsign: string;
  roleLabel: string;
  roleColor: string;
  group: ViewerCharacterGroup;
  code?: string;
  title?: string;
}

function quickPickClass(active: boolean): string {
  return `min-h-[40px] md:min-h-[28px] px-2.5 rounded border text-[11px] font-medium whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
    active
      ? 'bg-amber-500/20 text-amber-200 border-amber-400/60'
      : 'bg-slate-900 text-slate-300 border-slate-700/80 hover:bg-slate-800'
  }`;
}

export interface FullscreenViewerProps {
  open: boolean;
  pilotName: string;
  images: readonly FullscreenImageItem[];
  activeIndex: number;
  onSelectIndex: (index: number) => void;
  onClose: () => void;
  activePilotId?: string;
  callsign?: string;
  roleLabel?: string;
  roleColor?: string;
  activeGroup?: ViewerCharacterGroup;
  activeCode?: string;
  activeTitle?: string;
  pilots?: readonly FullscreenPilotInfo[];
}

function padTwo(n: number): string {
  return String(Math.max(0, n)).padStart(2, '0');
}

export function FullscreenViewer({
  open,
  pilotName,
  images,
  activeIndex,
  onSelectIndex,
  onClose,
  activePilotId,
  callsign = '',
  roleLabel = '',
  roleColor = '#94A3B8',
  activeGroup = 'pilot',
  activeCode = '',
  activeTitle = '',
  pilots,
}: FullscreenViewerProps) {
  const { t } = useI18n();
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null);
  const [zoomPct, setZoomPct] = useState<number>(MIN_VIEWER_ZOOM_PCT);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(
    null,
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);

  const [intervalSec, setIntervalSec] = useState<ViewerIntervalSec>(3);
  const [randomMode, setRandomMode] = useState(false);
  const [selectedPilotIds, setSelectedPilotIds] = useState<string[]>([]);
  const [openPanel, setOpenPanel] = useState<'pilots' | 'info' | null>(null);
  const [playlistIdx, setPlaylistIdx] = useState(0);

  const thumbRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const shuffleBagRef = useRef<number[]>([]);
  const prevOpenRef = useRef(false);

  const zoomRef = useRef<number>(MIN_VIEWER_ZOOM_PCT);
  const panRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const naturalSizeRef = useRef<{ w: number; h: number } | null>(null);
  const lastDragEndAtRef = useRef(0);

  const dragRef = useRef<{
    active: boolean;
    mode: 'pan' | 'swipe';
    pointerId: number | null;
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
    moved: boolean;
  }>({
    active: false,
    mode: 'swipe',
    pointerId: null,
    startX: 0,
    startY: 0,
    startPanX: 0,
    startPanY: 0,
    moved: false,
  });

  const touchDragRef = useRef<{
    active: boolean;
    mode: 'pan' | 'swipe';
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
    moved: boolean;
  }>({
    active: false,
    mode: 'swipe',
    startX: 0,
    startY: 0,
    startPanX: 0,
    startPanY: 0,
    moved: false,
  });

  const pinchRef = useRef<{
    active: boolean;
    startDist: number;
    startZoom: number;
  }>({ active: false, startDist: 0, startZoom: MIN_VIEWER_ZOOM_PCT });

  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);

  const setZoomSynced = useCallback((next: number) => {
    zoomRef.current = next;
    setZoomPct(next);
  }, []);

  const setPanSynced = useCallback((next: { x: number; y: number }) => {
    panRef.current = next;
    setPan(next);
  }, []);

  const currentPilotKey = activePilotId || pilotName || 'current';

  const roster: FullscreenPilotInfo[] = useMemo(() => {
    if (pilots && pilots.length > 0) {
      return [...pilots];
    }
    return [
      {
        pilotId: currentPilotKey,
        displayName: pilotName,
        callsign,
        roleLabel,
        roleColor,
        thumbUrls: [],
        images,
        group: activeGroup,
        code: activeCode || undefined,
        title: activeTitle || undefined,
      },
    ];
  }, [
    pilots,
    currentPilotKey,
    pilotName,
    callsign,
    roleLabel,
    roleColor,
    images,
    activeGroup,
    activeCode,
    activeTitle,
  ]);

  const rosterWithImages = useMemo(
    () => roster.filter((p) => p.images.length > 0),
    [roster],
  );

  // Initialize prefs & playlist cursor whenever viewer opens
  useEffect(() => {
    const justOpened = open && !prevOpenRef.current;
    prevOpenRef.current = open;

    if (!open) {
      setMenuOpen(false);
      setIsPlaying(false);
      setOpenPanel(null);
      shuffleBagRef.current = [];
      return;
    }

    if (!justOpened) return;

    const prefs = readViewerPrefs();
    setIntervalSec(prefs.intervalSec);
    setRandomMode(prefs.random);
    setOpenPanel(null);
    setMenuOpen(prefs.menuOpen ?? false);
    setIsPlaying(false);

    const validIds = new Set(rosterWithImages.map((p) => p.pilotId));
    let initialSelected: string[];
    if (prefs.selectedPilotIds !== null) {
      const filtered = prefs.selectedPilotIds.filter((id) => validIds.has(id));
      // A saved playlist is only reused when it holds the character being opened;
      // otherwise the viewer would start on somebody else's picture.
      const holdsCurrent =
        !validIds.has(currentPilotKey) || filtered.includes(currentPilotKey);
      if (
        holdsCurrent &&
        (filtered.length > 0 || prefs.selectedPilotIds.length === 0)
      ) {
        initialSelected = filtered;
      } else {
        initialSelected = validIds.has(currentPilotKey)
          ? [currentPilotKey]
          : rosterWithImages.map((p) => p.pilotId);
      }
    } else {
      initialSelected = validIds.has(currentPilotKey)
        ? [currentPilotKey]
        : rosterWithImages.map((p) => p.pilotId);
    }

    setSelectedPilotIds(initialSelected);
    setPickGroups([]);
    setPickSex(null);

    const selectedSet = new Set(initialSelected);
    const nextPlaylist: ViewerPlaylistEntry[] = [];
    for (const p of rosterWithImages) {
      if (!selectedSet.has(p.pilotId)) continue;
      for (const item of p.images) {
        nextPlaylist.push({
          ...item,
          pilotId: p.pilotId,
          pilotName: p.displayName,
          callsign: p.callsign,
          roleLabel: p.roleLabel,
          roleColor: p.roleColor,
          group: p.group ?? 'pilot',
          code: p.code,
          title: p.title,
        });
      }
    }

    const targetAssetId = images[activeIndex]?.image.assetId;
    const matchIdx = targetAssetId
      ? nextPlaylist.findIndex(
          (entry) =>
            entry.pilotId === currentPilotKey &&
            entry.image.assetId === targetAssetId,
        )
      : nextPlaylist.findIndex((entry) => entry.pilotId === currentPilotKey);

    const startIdx = matchIdx >= 0 ? matchIdx : 0;
    setPlaylistIdx(startIdx);
    shuffleBagRef.current = prefs.random
      ? createShuffleBag(nextPlaylist.length, startIdx)
      : [];
  }, [open, rosterWithImages, currentPilotKey, images, activeIndex]);

  const [pickGroups, setPickGroups] = useState<ViewerCharacterGroup[]>([]);
  const [pickSex, setPickSex] = useState<ViewerSex | null>(null);

  const selectedPilotSet = useMemo(
    () => new Set(selectedPilotIds),
    [selectedPilotIds],
  );

  const selectedCharacterCount = useMemo(
    () => rosterWithImages.filter((p) => selectedPilotSet.has(p.pilotId)).length,
    [rosterWithImages, selectedPilotSet],
  );

  const groupedRoster = useMemo(() => {
    const groups: Array<{
      group: ViewerCharacterGroup;
      items: FullscreenPilotInfo[];
    }> = [];
    for (const g of VIEWER_GROUP_ORDER) {
      const items = rosterWithImages.filter((p) => (p.group ?? 'pilot') === g);
      if (items.length > 0) {
        groups.push({ group: g, items });
      }
    }
    return groups;
  }, [rosterWithImages]);

  const playlist: ViewerPlaylistEntry[] = useMemo(() => {
    const out: ViewerPlaylistEntry[] = [];
    for (const p of rosterWithImages) {
      if (!selectedPilotSet.has(p.pilotId)) continue;
      for (const item of p.images) {
        out.push({
          ...item,
          pilotId: p.pilotId,
          pilotName: p.displayName,
          callsign: p.callsign,
          roleLabel: p.roleLabel,
          roleColor: p.roleColor,
          group: p.group ?? 'pilot',
          code: p.code,
          title: p.title,
        });
      }
    }
    return out;
  }, [rosterWithImages, selectedPilotSet]);

  const safeIndex =
    playlist.length > 0
      ? Math.max(0, Math.min(playlist.length - 1, playlistIdx))
      : -1;
  const current = safeIndex >= 0 ? playlist[safeIndex] : null;

  const updatePrefs = useCallback(
    (patch: Partial<ViewerPrefs>) => {
      const existing = readViewerPrefs();
      const next: ViewerPrefs = {
        intervalSec: patch.intervalSec ?? intervalSec,
        random: patch.random ?? randomMode,
        selectedPilotIds:
          patch.selectedPilotIds !== undefined
            ? patch.selectedPilotIds
            : selectedPilotIds,
        autoSlide:
          patch.autoSlide !== undefined ? patch.autoSlide : existing.autoSlide ?? true,
        menuOpen: patch.menuOpen !== undefined ? patch.menuOpen : menuOpen,
      };
      writeViewerPrefs(next);
    },
    [intervalSec, randomMode, selectedPilotIds, menuOpen],
  );

  const selectPlaylistIndex = useCallback(
    (nextIdx: number) => {
      if (playlist.length === 0) return;
      const wrapped =
        ((nextIdx % playlist.length) + playlist.length) % playlist.length;
      setPlaylistIdx(wrapped);

      const item = playlist[wrapped];
      if (item && item.pilotId === currentPilotKey) {
        const externalIdx = images.findIndex(
          (img) => img.image.assetId === item.image.assetId,
        );
        if (externalIdx >= 0) {
          onSelectIndex(externalIdx);
        }
      }
    },
    [playlist, currentPilotKey, images, onSelectIndex],
  );

  const stepNext = useCallback(() => {
    if (playlist.length <= 1) return;
    if (randomMode) {
      const { nextIndex, nextBag } = drawFromShuffleBag(
        shuffleBagRef.current,
        playlist.length,
        safeIndex,
      );
      shuffleBagRef.current = nextBag;
      if (nextIndex >= 0) selectPlaylistIndex(nextIndex);
      return;
    }
    selectPlaylistIndex((safeIndex + 1) % playlist.length);
  }, [playlist.length, randomMode, safeIndex, selectPlaylistIndex]);

  const stepPrev = useCallback(() => {
    if (playlist.length <= 1) return;
    selectPlaylistIndex((safeIndex - 1 + playlist.length) % playlist.length);
  }, [playlist.length, safeIndex, selectPlaylistIndex]);

  const clampPanToStage = useCallback(
    (x: number, y: number, currentZoomPct: number) => {
      if (currentZoomPct <= MIN_VIEWER_ZOOM_PCT) return { x: 0, y: 0 };
      const z = currentZoomPct / 100;
      const rawStageW = stageRef.current?.clientWidth || 0;
      const rawStageH = stageRef.current?.clientHeight || 0;

      if (rawStageW > 0 && rawStageH > 0) {
        const imgEl = imgRef.current;
        const natW = naturalSizeRef.current?.w ?? imgEl?.naturalWidth ?? 0;
        const natH = naturalSizeRef.current?.h ?? imgEl?.naturalHeight ?? 0;
        const imgW = imgEl?.clientWidth ?? 0;
        const imgH = imgEl?.clientHeight ?? 0;
        const { baseW, baseH } = computeContainedSize(
          rawStageW,
          rawStageH,
          natW,
          natH,
          imgW,
          imgH,
        );
        const maxX = Math.max(0, Math.round((baseW * z - rawStageW) / 2));
        const maxY = Math.max(0, Math.round((baseH * z - rawStageH) / 2));
        return {
          x: Math.max(-maxX, Math.min(maxX, Math.round(x))),
          y: Math.max(-maxY, Math.min(maxY, Math.round(y))),
        };
      }

      // Unmeasured jsdom fallback so drag pan tests still move within finite bounds
      const maxX = Math.max(0, Math.round((800 * z - 800) / 2));
      const maxY = Math.max(0, Math.round((600 * z - 600) / 2));
      return {
        x: Math.max(-maxX, Math.min(maxX, Math.round(x))),
        y: Math.max(-maxY, Math.min(maxY, Math.round(y))),
      };
    },
    [],
  );

  const resetZoom = useCallback(() => {
    setZoomSynced(MIN_VIEWER_ZOOM_PCT);
    setPanSynced({ x: 0, y: 0 });
  }, [setZoomSynced, setPanSynced]);

  const applyZoom = useCallback(
    (nextZoom: number, focalClient?: { x: number; y: number }) => {
      const prevZoom = zoomRef.current;
      const prevPan = panRef.current;
      const clamped = clampViewerZoom(nextZoom);
      setZoomSynced(clamped);
      if (clamped <= MIN_VIEWER_ZOOM_PCT) {
        setPanSynced({ x: 0, y: 0 });
        return;
      }

      const ratio = clamped / prevZoom;
      const rect = stageRef.current?.getBoundingClientRect();
      if (focalClient && rect && rect.width > 0 && rect.height > 0) {
        const ox = focalClient.x - (rect.left + rect.width / 2);
        const oy = focalClient.y - (rect.top + rect.height / 2);
        const rawX = ox - ratio * (ox - prevPan.x);
        const rawY = oy - ratio * (oy - prevPan.y);
        setPanSynced(clampPanToStage(rawX, rawY, clamped));
        return;
      }

      setPanSynced(clampPanToStage(prevPan.x * ratio, prevPan.y * ratio, clamped));
    },
    [setZoomSynced, setPanSynced, clampPanToStage],
  );

  const toggleFit200 = useCallback(
    (focalClient?: { x: number; y: number }) => {
      if (zoomRef.current > MIN_VIEWER_ZOOM_PCT) {
        resetZoom();
        return;
      }
      applyZoom(200, focalClient);
    },
    [resetZoom, applyZoom],
  );

  // Reset broken flag, natural dims & zoom/pan whenever displayed image changes
  useEffect(() => {
    setBrokenUrl(null);
    naturalSizeRef.current = null;
    setNaturalSize(null);
    resetZoom();
  }, [current?.fullUrl, safeIndex, resetZoom]);

  // Keep active thumb visible in vertical left rail
  useEffect(() => {
    if (!open || safeIndex < 0) return;
    const btn = thumbRefs.current[safeIndex];
    btn?.scrollIntoView?.({
      behavior: 'smooth',
      block: 'nearest',
    });
  }, [open, safeIndex, menuOpen]);

  // Auto-play timer (no animated progress bar)
  useEffect(() => {
    if (!open || !isPlaying || playlist.length <= 1) {
      return;
    }
    const tickId = setInterval(() => {
      stepNext();
    }, intervalSec * 1000);

    return () => clearInterval(tickId);
  }, [open, isPlaying, intervalSec, playlist.length, safeIndex, stepNext]);

  // Keyboard shortcuts
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (openPanel !== null) {
          setOpenPanel(null);
          return;
        }
        onClose();
        return;
      }

      if (inInput) return;

      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        e.stopPropagation();
        setMenuOpen((prev) => {
          const next = !prev;
          updatePrefs({ menuOpen: next });
          return next;
        });
        return;
      }

      if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        e.stopPropagation();
        applyZoom(stepViewerZoom(zoomRef.current, VIEWER_ZOOM_STEP));
        return;
      }

      if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        e.stopPropagation();
        applyZoom(stepViewerZoom(zoomRef.current, -VIEWER_ZOOM_STEP));
        return;
      }

      if (e.key === '0') {
        e.preventDefault();
        e.stopPropagation();
        resetZoom();
        return;
      }

      if (zoomRef.current > MIN_VIEWER_ZOOM_PCT) {
        const panStep = 60;
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          e.stopPropagation();
          setPanSynced(
            clampPanToStage(
              panRef.current.x + panStep,
              panRef.current.y,
              zoomRef.current,
            ),
          );
          return;
        }
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          e.stopPropagation();
          setPanSynced(
            clampPanToStage(
              panRef.current.x - panStep,
              panRef.current.y,
              zoomRef.current,
            ),
          );
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          e.stopPropagation();
          setPanSynced(
            clampPanToStage(
              panRef.current.x,
              panRef.current.y + panStep,
              zoomRef.current,
            ),
          );
          return;
        }
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          e.stopPropagation();
          setPanSynced(
            clampPanToStage(
              panRef.current.x,
              panRef.current.y - panStep,
              zoomRef.current,
            ),
          );
          return;
        }
      }

      if (e.key === 'ArrowLeft') {
        if (playlist.length <= 1) return;
        e.preventDefault();
        e.stopPropagation();
        stepPrev();
      } else if (e.key === 'ArrowRight') {
        if (playlist.length <= 1) return;
        e.preventDefault();
        e.stopPropagation();
        stepNext();
      } else if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        setIsPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [
    open,
    openPanel,
    playlist.length,
    onClose,
    stepPrev,
    stepNext,
    updatePrefs,
    applyZoom,
    resetZoom,
    clampPanToStage,
    setPanSynced,
  ]);

  const applyPilotSelection = useCallback(
    (nextIds: string[]) => {
      const validIds = new Set(rosterWithImages.map((p) => p.pilotId));
      const cleanIds = nextIds.filter((id) => validIds.has(id));
      setSelectedPilotIds(cleanIds);
      updatePrefs({ selectedPilotIds: cleanIds });

      const nextSet = new Set(cleanIds);
      const nextList: ViewerPlaylistEntry[] = [];
      for (const p of rosterWithImages) {
        if (!nextSet.has(p.pilotId)) continue;
        for (const item of p.images) {
          nextList.push({
            ...item,
            pilotId: p.pilotId,
            pilotName: p.displayName,
            callsign: p.callsign,
            roleLabel: p.roleLabel,
            roleColor: p.roleColor,
            group: p.group ?? 'pilot',
            code: p.code,
            title: p.title,
          });
        }
      }

      if (current) {
        const keepIdx = nextList.findIndex(
          (entry) =>
            entry.pilotId === current.pilotId &&
            entry.image.assetId === current.image.assetId,
        );
        const targetIdx = keepIdx >= 0 ? keepIdx : 0;
        setPlaylistIdx(targetIdx);
        shuffleBagRef.current = randomMode
          ? createShuffleBag(nextList.length, targetIdx)
          : [];
      } else {
        setPlaylistIdx(0);
        shuffleBagRef.current = randomMode
          ? createShuffleBag(nextList.length, 0)
          : [];
      }
    },
    [rosterWithImages, current, randomMode, updatePrefs],
  );

  const applyQuickPick = (
    groups: ViewerCharacterGroup[],
    sex: ViewerSex | null,
  ) => {
    applyPilotSelection(
      pickViewerCharacters(rosterWithImages, groups, sex).map((p) => p.pilotId),
    );
    setPickGroups(groups);
    setPickSex(sex);
  };

  /** Any hand-made selection no longer matches the quick-pick chips. */
  const clearQuickPick = () => {
    setPickGroups([]);
    setPickSex(null);
  };

  const togglePilotChecked = useCallback(
    (pid: string) => {
      const next = selectedPilotSet.has(pid)
        ? selectedPilotIds.filter((id) => id !== pid)
        : [...selectedPilotIds, pid];
      applyPilotSelection(next);
    },
    [selectedPilotSet, selectedPilotIds, applyPilotSelection],
  );

  const toggleGroupChecked = useCallback(
    (groupItems: readonly FullscreenPilotInfo[]) => {
      const groupIds = groupItems.map((p) => p.pilotId);
      const groupIdSet = new Set(groupIds);
      const allChecked = groupIds.every((id) => selectedPilotSet.has(id));
      const next = allChecked
        ? selectedPilotIds.filter((id) => !groupIdSet.has(id))
        : Array.from(new Set([...selectedPilotIds, ...groupIds]));
      applyPilotSelection(next);
    },
    [selectedPilotSet, selectedPilotIds, applyPilotSelection],
  );

  if (!open) return null;
  if (playlist.length === 0 && images.length === 0 && openPanel === null) {
    return null;
  }

  const activeName = current?.pilotName ?? pilotName;
  const activeCallsign = current?.callsign ?? callsign;
  const activeRoleLabel = current?.roleLabel ?? roleLabel;
  const currentGroup = current?.group ?? activeGroup;
  const currentCode = current?.code ?? activeCode;
  const currentTitle = current?.title ?? activeTitle;
  const isNonPilot = currentGroup !== 'pilot';
  const counterText = current
    ? `${padTwo(safeIndex + 1)} / ${padTwo(playlist.length)}`
    : `00 / 00`;
  const isBroken = Boolean(current && brokenUrl === current.fullUrl);
  const pilotMetaParts = isNonPilot
    ? [currentCode.trim(), currentTitle.trim()].filter(Boolean)
    : [activeCallsign.trim(), activeRoleLabel.trim()].filter(Boolean);
  const pilotMetaText = pilotMetaParts.join(' · ');

  const origWidth = current?.image.width || naturalSize?.w || 0;
  const origHeight = current?.image.height || naturalSize?.h || 0;
  const origSizeText =
    origWidth > 0 && origHeight > 0 ? `${origWidth} × ${origHeight} px` : '—';

  const hasZoomOrPan =
    zoomPct !== MIN_VIEWER_ZOOM_PCT || pan.x !== 0 || pan.y !== 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={activeName}
      data-testid="library-fullscreen-viewer"
      className="fixed inset-0 z-50 bg-black text-slate-100 select-none overflow-hidden"
    >
      {/* Main full-image stage (always full screen: inset-0) */}
      <div
        ref={stageRef}
        data-testid="fullscreen-stage"
        onWheel={(e) => {
          const delta = e.deltaY < 0 ? VIEWER_ZOOM_STEP : -VIEWER_ZOOM_STEP;
          applyZoom(stepViewerZoom(zoomRef.current, delta), {
            x: e.clientX,
            y: e.clientY,
          });
        }}
        onDoubleClick={(e) => {
          if (Date.now() - lastDragEndAtRef.current < 250) return;
          toggleFit200({ x: e.clientX, y: e.clientY });
        }}
        onPointerDown={(e) => {
          if (e.button !== 0 && e.pointerType === 'mouse') return;
          if ((e.target as HTMLElement | null)?.closest('button, input, select')) {
            return;
          }
          if (!e.isPrimary) {
            dragRef.current.active = false;
            return;
          }
          touchDragRef.current.active = false;
          try {
            e.currentTarget.setPointerCapture?.(e.pointerId);
          } catch {
            // ignore synthetic pointerIds
          }
          dragRef.current = {
            active: true,
            mode: zoomRef.current > MIN_VIEWER_ZOOM_PCT ? 'pan' : 'swipe',
            pointerId: e.pointerId,
            startX: e.clientX,
            startY: e.clientY,
            startPanX: panRef.current.x,
            startPanY: panRef.current.y,
            moved: false,
          };
        }}
        onPointerMove={(e) => {
          if (pinchRef.current.active) return;
          const d = dragRef.current;
          if (!d.active) return;
          if (d.pointerId !== null && e.pointerId !== d.pointerId) return;
          const dx = e.clientX - d.startX;
          const dy = e.clientY - d.startY;
          if (Math.hypot(dx, dy) >= 6) {
            d.moved = true;
          }
          if (d.mode === 'pan') {
            setPanSynced(
              clampPanToStage(
                d.startPanX + dx,
                d.startPanY + dy,
                zoomRef.current,
              ),
            );
          }
        }}
        onPointerUp={(e) => {
          try {
            if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
              e.currentTarget.releasePointerCapture?.(e.pointerId);
            }
          } catch {
            // ignore
          }
          const d = { ...dragRef.current };
          dragRef.current.active = false;
          if (!d.active) return;
          if (d.moved) {
            lastDragEndAtRef.current = Date.now();
          }
          if (d.mode === 'swipe' && zoomRef.current <= MIN_VIEWER_ZOOM_PCT) {
            const dx = e.clientX - d.startX;
            const dy = e.clientY - d.startY;
            if (Math.abs(dx) >= 60 && Math.abs(dx) > Math.abs(dy)) {
              lastDragEndAtRef.current = Date.now();
              if (dx < 0) {
                stepNext();
              } else {
                stepPrev();
              }
            }
          }
        }}
        onPointerCancel={(e) => {
          try {
            if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
              e.currentTarget.releasePointerCapture?.(e.pointerId);
            }
          } catch {
            // ignore
          }
          if (dragRef.current.moved) {
            lastDragEndAtRef.current = Date.now();
          }
          dragRef.current.active = false;
        }}
        onTouchStart={(e) => {
          if (e.touches.length === 2) {
            const [t1, t2] = [e.touches[0], e.touches[1]];
            dragRef.current.active = false;
            touchDragRef.current.active = false;
            pinchRef.current = {
              active: true,
              startDist: Math.hypot(
                t1.clientX - t2.clientX,
                t1.clientY - t2.clientY,
              ),
              startZoom: zoomRef.current,
            };
            lastTapRef.current = null;
          } else if (e.touches.length === 1) {
            const touch = e.touches[0];
            const now = Date.now();
            const prev = lastTapRef.current;
            if (
              prev &&
              now - prev.time < 300 &&
              Math.hypot(touch.clientX - prev.x, touch.clientY - prev.y) < 32
            ) {
              lastTapRef.current = null;
              toggleFit200({ x: touch.clientX, y: touch.clientY });
              return;
            }
            lastTapRef.current = {
              time: now,
              x: touch.clientX,
              y: touch.clientY,
            };
            if (!dragRef.current.active) {
              touchDragRef.current = {
                active: true,
                mode: zoomRef.current > MIN_VIEWER_ZOOM_PCT ? 'pan' : 'swipe',
                startX: touch.clientX,
                startY: touch.clientY,
                startPanX: panRef.current.x,
                startPanY: panRef.current.y,
                moved: false,
              };
            }
          }
        }}
        onTouchMove={(e) => {
          if (
            pinchRef.current.active &&
            e.touches.length === 2 &&
            pinchRef.current.startDist > 0
          ) {
            const [t1, t2] = [e.touches[0], e.touches[1]];
            const dist = Math.hypot(
              t1.clientX - t2.clientX,
              t1.clientY - t2.clientY,
            );
            const scaled = Math.round(
              pinchRef.current.startZoom * (dist / pinchRef.current.startDist),
            );
            applyZoom(scaled, {
              x: (t1.clientX + t2.clientX) / 2,
              y: (t1.clientY + t2.clientY) / 2,
            });
            return;
          }
          if (
            touchDragRef.current.active &&
            !dragRef.current.active &&
            e.touches.length === 1
          ) {
            const touch = e.touches[0];
            const dx = touch.clientX - touchDragRef.current.startX;
            const dy = touch.clientY - touchDragRef.current.startY;
            if (Math.hypot(dx, dy) >= 6) {
              touchDragRef.current.moved = true;
            }
            if (touchDragRef.current.mode === 'pan') {
              setPanSynced(
                clampPanToStage(
                  touchDragRef.current.startPanX + dx,
                  touchDragRef.current.startPanY + dy,
                  zoomRef.current,
                ),
              );
            }
          }
        }}
        onTouchEnd={(e) => {
          if (e.touches.length < 2) {
            pinchRef.current.active = false;
          }
          if (
            touchDragRef.current.active &&
            !dragRef.current.active &&
            e.changedTouches.length > 0
          ) {
            const td = touchDragRef.current;
            touchDragRef.current.active = false;
            if (td.moved) {
              lastDragEndAtRef.current = Date.now();
            }
            if (td.mode === 'swipe' && zoomRef.current <= MIN_VIEWER_ZOOM_PCT) {
              const touch = e.changedTouches[0];
              const dx = touch.clientX - td.startX;
              const dy = touch.clientY - td.startY;
              if (Math.abs(dx) >= 60 && Math.abs(dx) > Math.abs(dy)) {
                lastDragEndAtRef.current = Date.now();
                if (dx < 0) {
                  stepNext();
                } else {
                  stepPrev();
                }
              }
            }
          } else if (e.touches.length === 0) {
            touchDragRef.current.active = false;
          }
        }}
        className={`absolute inset-0 z-10 flex items-center justify-center overflow-hidden bg-black touch-none ${
          zoomPct > MIN_VIEWER_ZOOM_PCT
            ? 'cursor-grab active:cursor-grabbing'
            : 'cursor-zoom-in'
        }`}
      >
        {!current ? (
          <div className="relative z-10 text-center p-6">
            <p className="text-sm text-slate-300">
              {t('library.viewer.emptyPlaylist')}
            </p>
          </div>
        ) : !isBroken ? (
          <>
            <img
              src={current.fullUrl}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-45 pointer-events-none select-none"
            />
            <div className="absolute inset-0 bg-black/40 pointer-events-none" />
            <img
              ref={imgRef}
              src={current.fullUrl}
              alt={`${current.pilotName} ${current.image.assetId}`}
              referrerPolicy="no-referrer"
              draggable={false}
              onLoad={(e) => {
                const el = e.currentTarget;
                if (el.naturalWidth > 0 && el.naturalHeight > 0) {
                  const dims = { w: el.naturalWidth, h: el.naturalHeight };
                  naturalSizeRef.current = dims;
                  setNaturalSize(dims);
                }
              }}
              onError={() => setBrokenUrl(current.fullUrl)}
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoomPct / 100})`,
              }}
              data-testid="fullscreen-stage-image"
              className="relative z-10 max-w-full max-h-full object-contain transition-transform duration-100 select-none"
            />
          </>
        ) : (
          <div className="relative z-10 text-center p-6">
            <p className="font-display text-3xl font-bold uppercase text-slate-200">
              {current.pilotName}
            </p>
            <p className="text-xs text-slate-400 mt-1">{t('library.noImages')}</p>
          </div>
        )}
      </div>

      {/* Always-visible top-right Close button */}
      <button data-tone="quiet"
        type="button"
        data-testid="fullscreen-close-btn"
        onClick={onClose}
        className="absolute top-3 right-3 z-30 min-h-[44px] min-w-[44px] px-3.5 rounded-lg border border-slate-700/85 bg-slate-900/90 hover:bg-slate-800 text-xs font-semibold text-slate-100 inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
      >
        <X className="w-4 h-4" />
        <span>{t('library.close')}</span>
      </button>

      {/* Always-visible bottom-right Zoom Reset chip + Menu toggle */}
      <div className="fixed bottom-3 right-3 z-30 flex items-center gap-2">
        {hasZoomOrPan && (
          <button
            type="button"
            data-testid="fullscreen-reset-chip"
            onClick={resetZoom}
            className="min-h-[36px] px-3 rounded-full border border-amber-400/70 bg-slate-950/90 hover:bg-slate-900 font-mono-nums text-xs font-semibold text-amber-200 shadow-lg cursor-pointer whitespace-nowrap"
          >
            {t('library.viewer.resetChip', { pct: zoomPct })}
          </button>
        )}
        <button
          type="button"
          data-testid="fullscreen-menu-toggle"
          aria-label={
            menuOpen ? t('library.viewer.menuClose') : t('library.viewer.menuOpen')
          }
          title={
            menuOpen ? t('library.viewer.menuClose') : t('library.viewer.menuOpen')
          }
          aria-expanded={menuOpen}
          onClick={() => {
            setMenuOpen((prev) => {
              const next = !prev;
              updatePrefs({ menuOpen: next });
              return next;
            });
          }}
          className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full border border-slate-700/85 bg-slate-900/90 hover:bg-slate-800 text-slate-100 opacity-70 hover:opacity-100 shadow-lg flex items-center justify-center cursor-pointer transition-opacity"
        >
          {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Menu Part 1: Top info bar (absolute z-20 overlay) */}
      <div
        data-testid="fullscreen-top-bar"
        data-ui-hidden={menuOpen ? 'false' : 'true'}
        aria-hidden={!menuOpen}
        className={`absolute inset-x-0 top-0 z-20 flex items-center gap-3 pl-4 pr-24 py-3 bg-gradient-to-b from-black/85 via-black/50 to-transparent transition-opacity duration-200 ${
          menuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div
          data-testid="fullscreen-counter"
          className="min-w-0 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-slate-100"
        >
          <span className="font-mono-nums font-bold px-2 py-0.5 rounded bg-slate-900/85 border border-slate-700/80 text-xs shrink-0">
            {counterText}
          </span>
          {isNonPilot ? (
            <span
              data-testid="fullscreen-nonpilot-pill"
              className="inline-flex flex-wrap items-center gap-1.5 px-2.5 py-0.5 rounded bg-slate-900/85 border border-slate-700/80 min-w-0"
            >
              {currentCode && (
                <span className="font-mono-nums text-xs font-semibold text-slate-300 shrink-0">
                  {currentCode}
                </span>
              )}
              <span className="font-display text-lg font-bold uppercase tracking-wide text-slate-50 truncate">
                {activeName}
              </span>
              {currentTitle && (
                <span
                  data-testid="fullscreen-pilot-meta"
                  className="text-xs font-medium text-amber-200/90 min-w-0"
                >
                  · {currentTitle}
                </span>
              )}
            </span>
          ) : (
            <>
              <span className="font-display text-xl font-bold uppercase tracking-wide truncate">
                {activeName}
              </span>
              {pilotMetaText && (
                <span
                  data-testid="fullscreen-pilot-meta"
                  className="text-xs font-medium text-amber-200/90 px-2 py-0.5 rounded bg-slate-900/80 border border-slate-700/70 shrink-0"
                >
                  {pilotMetaText}
                </span>
              )}
            </>
          )}
          {current?.image.category && (
            <>
              <span aria-hidden="true" className="text-slate-500">
                ·
              </span>
              <span className="text-xs text-slate-300 shrink-0">
                {current.image.category}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Menu Part 2: Left vertical thumbnail rail (absolute z-20 overlay) */}
      <div
        data-testid="fullscreen-thumb-strip"
        data-ui-hidden={menuOpen ? 'false' : 'true'}
        aria-hidden={!menuOpen}
        className={`absolute left-0 inset-y-0 z-20 w-[44px] sm:w-[64px] pt-16 pb-28 sm:pb-20 px-1 sm:px-2 bg-gradient-to-r from-black/85 via-black/55 to-transparent overflow-y-auto overflow-x-hidden transition-opacity duration-200 ${
          menuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="flex flex-col items-center gap-2">
          {playlist.map((item, idx) => {
            const active = idx === safeIndex;
            return (
              <button
                key={`${item.pilotId}-${item.image.assetId}-${idx}`}
                ref={(el) => {
                  thumbRefs.current[idx] = el;
                }}
                type="button"
                data-testid={`fullscreen-thumb-${idx}`}
                onClick={() => selectPlaylistIndex(idx)}
                className={`w-[36px] h-[45px] sm:w-[48px] sm:h-[60px] aspect-[4/5] shrink-0 rounded overflow-hidden border transition-all cursor-pointer ${
                  active
                    ? 'ring-2 ring-amber-400 border-amber-400 opacity-100'
                    : 'border-slate-800 hover:border-slate-500 opacity-80 hover:opacity-100'
                }`}
              >
                <PilotThumbImage
                  urls={[item.cardUrl, item.fullUrl]}
                  alt={item.image.assetId}
                  code={item.image.assetId}
                  containerClassName="w-full h-full bg-slate-900 flex items-center justify-center"
                  imgClassName="w-full h-full object-cover"
                  showCodeFallback={false}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Menu Part 3: Prev / Next stage arrows (hidden when menu closed) */}
      {playlist.length > 1 && (
        <>
          <button
            type="button"
            aria-label={t('library.prevImage')}
            data-testid="fullscreen-prev-btn"
            data-ui-hidden={menuOpen ? 'false' : 'true'}
            aria-hidden={!menuOpen}
            onClick={stepPrev}
            className={`absolute left-12 sm:left-16 top-1/2 -translate-y-1/2 z-20 min-h-[44px] min-w-[44px] w-11 h-11 rounded-full border border-slate-700/85 bg-slate-950/85 hover:bg-slate-800 text-slate-100 flex items-center justify-center cursor-pointer transition-opacity duration-200 ${
              menuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
            }`}
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            aria-label={t('library.nextImage')}
            data-testid="fullscreen-next-btn"
            data-ui-hidden={menuOpen ? 'false' : 'true'}
            aria-hidden={!menuOpen}
            onClick={stepNext}
            className={`absolute right-3 top-1/2 -translate-y-1/2 z-20 min-h-[44px] min-w-[44px] w-11 h-11 rounded-full border border-slate-700/85 bg-slate-950/85 hover:bg-slate-800 text-slate-100 flex items-center justify-center cursor-pointer transition-opacity duration-200 ${
              menuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
            }`}
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </>
      )}

      {/* Menu Part 4: Bottom Player & Zoom bar (absolute z-20 overlay, no progress bar) */}
      <div
        data-testid="fullscreen-player-bar"
        data-ui-hidden={menuOpen ? 'false' : 'true'}
        data-playing={isPlaying ? 'true' : 'false'}
        aria-hidden={!menuOpen}
        className={`absolute inset-x-0 bottom-0 z-20 bg-slate-950/92 border-t border-slate-800/90 transition-opacity duration-200 ${
          menuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="pl-12 sm:pl-16 pr-3 pb-14 md:pb-2 md:pr-44 pt-2 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-1.5 lg:gap-2">
          {/* Row 1 on phone: Slideshow & Pilots controls */}
          <div className="flex items-center justify-between sm:justify-start gap-1 sm:gap-1.5 w-full lg:w-auto">
            <button
              type="button"
              data-testid="fullscreen-autoplay-btn"
              aria-pressed={isPlaying}
              onClick={() => setIsPlaying((p) => !p)}
              className={`min-h-[44px] min-w-[44px] px-2 sm:px-3 rounded-lg border text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                isPlaying
                  ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                  : 'border-slate-700/80 bg-slate-900 hover:bg-slate-800 text-slate-200'
              }`}
            >
              {isPlaying ? (
                <Pause className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Play className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>
                {isPlaying
                  ? t('library.viewer.pause')
                  : t('library.viewer.autoplay')}
              </span>
            </button>

            <button
              type="button"
              data-testid="fullscreen-interval-btn"
              aria-label={t('library.viewer.intervalAria')}
              onClick={() => {
                const next = cycleViewerInterval(intervalSec);
                setIntervalSec(next);
                updatePrefs({ intervalSec: next });
              }}
              className="min-h-[44px] min-w-[44px] px-2 sm:px-3 rounded-lg border border-slate-700/80 bg-slate-900 hover:bg-slate-800 font-mono-nums text-[11px] sm:text-xs font-semibold text-slate-200 inline-flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>{t('library.viewer.intervalSec', { sec: intervalSec })}</span>
            </button>

            <button
              type="button"
              data-testid="fullscreen-shuffle-btn"
              aria-pressed={randomMode}
              onClick={() => {
                const next = !randomMode;
                setRandomMode(next);
                shuffleBagRef.current = next
                  ? createShuffleBag(playlist.length, safeIndex)
                  : [];
                updatePrefs({ random: next });
              }}
              className={`min-h-[44px] min-w-[44px] px-2 sm:px-3 rounded-lg border text-[11px] sm:text-xs font-medium inline-flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                randomMode
                  ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                  : 'border-slate-700/80 bg-slate-900 hover:bg-slate-800 text-slate-200'
              }`}
            >
              <Shuffle className="w-3.5 h-3.5 shrink-0" />
              <span>{t('library.viewer.shuffle')}</span>
            </button>

            <button
              type="button"
              data-testid="fullscreen-pilots-btn"
              aria-expanded={openPanel === 'pilots'}
              onClick={() => setOpenPanel((p) => (p === 'pilots' ? null : 'pilots'))}
              className={`min-h-[44px] min-w-[44px] px-2 sm:px-3 rounded-lg border text-[11px] sm:text-xs font-medium inline-flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                openPanel === 'pilots'
                  ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                  : 'border-slate-700/80 bg-slate-900 hover:bg-slate-800 text-slate-200'
              }`}
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span>
                {t('library.viewer.pilotsBtn', {
                  count: selectedCharacterCount,
                })}
              </span>
            </button>
          </div>

          {/* Row 2 on phone: Zoom, Fit & Info controls */}
          <div className="flex items-center justify-between sm:justify-end gap-1 sm:gap-1.5 w-full lg:w-auto">
            <button
              type="button"
              data-testid="fullscreen-zoom-out"
              aria-label={t('library.viewer.zoomOut')}
              onClick={() =>
                applyZoom(stepViewerZoom(zoomRef.current, -VIEWER_ZOOM_STEP))
              }
              className="min-h-[44px] min-w-[44px] px-2.5 rounded-lg border border-slate-700/80 bg-slate-900 hover:bg-slate-800 text-slate-200 inline-flex items-center justify-center cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              type="button"
              data-testid="fullscreen-zoom-value"
              aria-label={t('library.viewer.resetZoom')}
              title={t('library.viewer.resetZoom')}
              onClick={resetZoom}
              className="min-h-[44px] min-w-[44px] sm:min-w-[52px] px-1.5 rounded-lg hover:bg-slate-900 text-center font-mono-nums text-xs font-semibold text-slate-200 cursor-pointer"
            >
              {zoomPct}%
            </button>
            <button
              type="button"
              data-testid="fullscreen-zoom-in"
              aria-label={t('library.viewer.zoomIn')}
              onClick={() =>
                applyZoom(stepViewerZoom(zoomRef.current, VIEWER_ZOOM_STEP))
              }
              className="min-h-[44px] min-w-[44px] px-2.5 rounded-lg border border-slate-700/80 bg-slate-900 hover:bg-slate-800 text-slate-200 inline-flex items-center justify-center cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              data-testid="fullscreen-zoom-fit"
              aria-label={t('library.viewer.fitFrame')}
              title={t('library.viewer.fitFrame')}
              onClick={resetZoom}
              className="min-h-[44px] min-w-[44px] px-2.5 sm:px-3 rounded-lg border border-slate-700/80 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Maximize className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{t('library.viewer.fitFrame')}</span>
            </button>
            <button
              type="button"
              data-testid="fullscreen-info-btn"
              aria-label={t('library.viewer.infoBtn')}
              aria-expanded={openPanel === 'info'}
              onClick={() => setOpenPanel((p) => (p === 'info' ? null : 'info'))}
              className={`min-h-[44px] min-w-[44px] w-11 rounded-lg border inline-flex items-center justify-center cursor-pointer transition-colors ${
                openPanel === 'info'
                  ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                  : 'border-slate-700/80 bg-slate-900 hover:bg-slate-800 text-slate-200'
              }`}
            >
              <Info className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Left Pilots Panel (sheet filling screen width on phone; floating card on md+) */}
      {openPanel === 'pilots' && (
        <aside
          data-testid="fullscreen-pilots-panel"
          className="fixed inset-x-0 bottom-0 top-auto max-h-[82vh] w-full rounded-t-2xl border-t border-slate-700/90 md:inset-x-auto md:left-20 md:top-16 md:bottom-24 md:max-h-none md:w-[340px] md:rounded-xl md:border z-30 bg-slate-950/95 shadow-2xl flex flex-col overflow-hidden"
        >
          <div className="shrink-0 px-3.5 py-2.5 border-b border-slate-800 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-100">
              {t('library.viewer.pilotsTitle')}
            </h2>
            <button
              type="button"
              data-testid="fullscreen-pilots-close"
              aria-label={t('library.close')}
              onClick={() => setOpenPanel(null)}
              className="min-h-[44px] min-w-[44px] rounded-lg hover:bg-slate-800 text-slate-300 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="shrink-0 px-3 py-2 border-b border-slate-800/80 flex flex-wrap gap-1.5">
            <button data-tone="see"
              type="button"
              data-testid="fullscreen-pilots-all-btn"
              onClick={() => applyQuickPick([], null)}
              className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 rounded-lg border border-slate-700/80 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap"
            ><BtnIcon n="list" />
              {t('library.viewer.selectAllPilots', {
                count: rosterWithImages.length,
              })}
            </button>
            <button
              type="button"
              data-testid="fullscreen-pilots-current-btn"
              onClick={() => {
                clearQuickPick();
                const canSelectCurrent = rosterWithImages.some(
                  (p) => p.pilotId === currentPilotKey,
                );
                applyPilotSelection(canSelectCurrent ? [currentPilotKey] : []);
              }}
              className="min-h-[44px] flex-1 px-2.5 rounded-lg border border-slate-700/80 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap"
            >
              {t('library.viewer.currentPilotOnly')}
            </button>
          </div>

          <div
            data-testid="fullscreen-quick-pick"
            className="shrink-0 px-3 py-2 border-b border-slate-800/80 space-y-2"
          >
            <div className="space-y-1">
              <div className="text-[11px] text-slate-400">
                {t('library.viewer.pickFolder')}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {groupedRoster.map(({ group }) => {
                  const active = pickGroups.includes(group);
                  const count = pickViewerCharacters(
                    rosterWithImages,
                    [group],
                    pickSex,
                  ).length;
                  return (
                    <button
                      key={group}
                      type="button"
                      data-testid={`fullscreen-pick-group-${group}`}
                      aria-pressed={active}
                      disabled={count === 0 && !active}
                      onClick={() =>
                        applyQuickPick(
                          active
                            ? pickGroups.filter((g) => g !== group)
                            : [...pickGroups, group],
                          pickSex,
                        )
                      }
                      className={quickPickClass(active)}
                    >
                      {t(`library.viewer.pick.${group}`)}{' '}
                      <span className="font-mono-nums opacity-80">{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-400 mr-1">
                {t('library.viewer.pickSex')}
              </span>
              {([null, 'F', 'M'] as const).map((sex) => {
                const active = pickSex === sex;
                const count = pickViewerCharacters(
                  rosterWithImages,
                  pickGroups,
                  sex,
                ).length;
                return (
                  <button
                    key={sex ?? 'all'}
                    type="button"
                    data-testid={`fullscreen-pick-sex-${sex ?? 'all'}`}
                    aria-pressed={active}
                    disabled={count === 0 && !active}
                    onClick={() => applyQuickPick(pickGroups, sex)}
                    className={quickPickClass(active)}
                  >
                    {t(`library.viewer.sex.${sex ?? 'all'}`)}{' '}
                    <span className="font-mono-nums opacity-80">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-2 space-y-3">
            {groupedRoster.map(({ group, items }) => {
              const allChecked = items.every((p) =>
                selectedPilotSet.has(p.pilotId),
              );
              const someChecked = items.some((p) =>
                selectedPilotSet.has(p.pilotId),
              );
              const groupTitleKey =
                group === 'pilot'
                  ? 'library.viewer.group.pilot'
                  : group === 'vss_manager'
                    ? 'library.viewer.group.vss_manager'
                    : group === 'enemy_leader'
                      ? 'library.viewer.group.enemy_leader'
                      : group === 'admiral'
                        ? 'library.viewer.group.admiral'
                        : 'library.viewer.group.enemy_manager';

              return (
                <section
                  key={group}
                  data-testid={`fullscreen-group-section-${group}`}
                  className="space-y-1.5"
                >
                  <div className="px-1.5 py-1 flex items-center justify-between gap-2 border-b border-slate-800/80">
                    <span className="text-[11px] font-semibold text-slate-300 truncate">
                      {t(groupTitleKey)} ({items.length})
                    </span>
                    <label className="min-h-[44px] md:min-h-0 inline-flex items-center gap-1.5 text-[11px] text-amber-200/90 cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        checked={allChecked}
                        ref={(el) => {
                          if (el) el.indeterminate = someChecked && !allChecked;
                        }}
                        data-testid={`fullscreen-group-checkbox-${group}`}
                        onChange={() => {
                          clearQuickPick();
                          toggleGroupChecked(items);
                        }}
                        className="w-4 h-4 accent-amber-400 cursor-pointer"
                      />
                      <span>{t('library.viewer.selectGroup')}</span>
                    </label>
                  </div>

                  {items.map((p) => {
                    const checked = selectedPilotSet.has(p.pilotId);
                    const subtitle = p.code
                      ? [p.code, p.title || p.roleLabel].filter(Boolean).join(' · ')
                      : p.callsign || '—';
                    return (
                      <label
                        key={p.pilotId}
                        data-testid={`fullscreen-pilot-option-${p.pilotId}`}
                        className={`min-h-[44px] p-2 rounded-lg border flex items-center gap-2.5 cursor-pointer transition-colors ${
                          checked
                            ? 'border-amber-400/50 bg-amber-500/10'
                            : 'border-slate-800/80 bg-slate-900/50 hover:bg-slate-900'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          data-testid={`fullscreen-pilot-checkbox-${p.pilotId}`}
                          onChange={() => {
                            clearQuickPick();
                            togglePilotChecked(p.pilotId);
                          }}
                          className="w-4 h-4 accent-amber-400 shrink-0 cursor-pointer"
                        />
                        <PilotThumbImage
                          urls={p.thumbUrls}
                          alt={p.displayName}
                          code={p.code || p.callsign || p.displayName}
                          accentColor={p.roleColor}
                          containerClassName="w-9 h-9 shrink-0 rounded overflow-hidden border border-slate-700/80 bg-slate-900 flex items-center justify-center"
                          showCodeFallback={false}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-xs font-semibold text-slate-100 truncate">
                              {p.displayName}
                            </span>
                            <span
                              className="px-1.5 py-0.5 rounded border text-[10px] font-semibold whitespace-nowrap shrink-0"
                              style={{
                                color: p.roleColor,
                                borderColor: `${p.roleColor}55`,
                                backgroundColor: `${p.roleColor}14`,
                              }}
                            >
                              {p.roleLabel}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-1.5 text-[11px] text-slate-400">
                            <span className="truncate">{subtitle}</span>
                            <span className="font-mono-nums shrink-0">
                              {t('library.imageCount', {
                                count: p.images.length,
                              })}
                            </span>
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </section>
              );
            })}
          </div>

          <div
            data-testid="fullscreen-pilots-footer"
            className="shrink-0 px-3.5 py-2.5 border-t border-slate-800 bg-slate-900/90 text-xs font-mono-nums text-amber-200"
          >
            {t('library.viewer.playingFooter', {
              pilots: selectedCharacterCount,
              images: playlist.length,
            })}
          </div>
        </aside>
      )}

      {/* Right Info Panel (sheet filling screen width on phone; floating card on md+) */}
      {openPanel === 'info' && (
        <aside
          data-testid="fullscreen-info-panel"
          className="fixed inset-x-0 bottom-0 top-auto max-h-[82vh] w-full rounded-t-2xl border-t border-slate-700/90 md:inset-x-auto md:right-3 md:top-16 md:bottom-auto md:max-h-none md:w-[300px] md:rounded-xl md:border z-30 bg-slate-950/95 shadow-2xl overflow-hidden"
        >
          <div className="px-3.5 py-2.5 border-b border-slate-800 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-100">
              {t('library.viewer.infoTitle')}
            </h2>
            <button
              type="button"
              data-testid="fullscreen-info-close"
              aria-label={t('library.close')}
              onClick={() => setOpenPanel(null)}
              className="min-h-[44px] min-w-[44px] rounded-lg hover:bg-slate-800 text-slate-300 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <dl className="p-3.5 space-y-2.5 text-xs">
            <div className="space-y-0.5">
              <dt className="text-slate-400">{t('library.viewer.infoPilot')}</dt>
              <dd
                data-testid="fullscreen-info-pilot"
                className="font-semibold text-slate-100"
              >
                {activeName}
                {pilotMetaText ? ` · ${pilotMetaText}` : ''}
              </dd>
            </div>
            <div className="space-y-0.5">
              <dt className="text-slate-400">{t('library.viewer.infoCategory')}</dt>
              <dd
                data-testid="fullscreen-info-category"
                className="font-medium text-slate-200"
              >
                {current
                  ? `${current.image.category || '—'} · ${current.image.assetId}`
                  : '—'}
              </dd>
            </div>
            <div className="space-y-0.5">
              <dt className="text-slate-400">
                {t('library.viewer.infoOriginalSize')}
              </dt>
              <dd
                data-testid="fullscreen-info-size"
                className="font-mono-nums text-slate-200"
              >
                {origSizeText}
              </dd>
            </div>
            <div className="space-y-0.5">
              <dt className="text-slate-400">
                {t('library.viewer.infoCurrentZoom')}
              </dt>
              <dd
                data-testid="fullscreen-info-zoom"
                className="font-mono-nums text-amber-200 font-semibold"
              >
                {zoomPct === MIN_VIEWER_ZOOM_PCT
                  ? t('library.viewer.zoomFitLabel', { pct: zoomPct })
                  : `${zoomPct}%`}
              </dd>
            </div>
          </dl>
        </aside>
      )}
    </div>
  );
}
