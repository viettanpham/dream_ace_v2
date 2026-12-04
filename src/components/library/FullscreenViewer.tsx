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
  EyeOff,
  Info,
  Maximize,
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
export const VIEWER_AUTO_HIDE_MS = 3000;

export type ViewerIntervalSec = (typeof VIEWER_INTERVAL_OPTIONS)[number];

export type ViewerCharacterGroup =
  | 'pilot'
  | 'vss_manager'
  | 'enemy_leader'
  | 'enemy_manager';

export const VIEWER_GROUP_ORDER: readonly ViewerCharacterGroup[] = [
  'pilot',
  'vss_manager',
  'enemy_leader',
  'enemy_manager',
];

export interface ViewerPrefs {
  intervalSec: ViewerIntervalSec;
  random: boolean;
  selectedPilotIds: string[] | null;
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
    return { intervalSec, random, selectedPilotIds };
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
  const [uiHidden, setUiHidden] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progressPct, setProgressPct] = useState(0);

  const [intervalSec, setIntervalSec] = useState<ViewerIntervalSec>(3);
  const [randomMode, setRandomMode] = useState(false);
  const [selectedPilotIds, setSelectedPilotIds] = useState<string[]>([]);
  const [openPanel, setOpenPanel] = useState<'pilots' | 'info' | null>(null);
  const [playlistIdx, setPlaylistIdx] = useState(0);

  const thumbRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const shuffleBagRef = useRef<number[]>([]);
  const pointerOverBarRef = useRef(false);
  const suppressWakeUntilRef = useRef(0);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevOpenRef = useRef(false);

  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
  }>({ active: false, startX: 0, startY: 0, startPanX: 0, startPanY: 0 });

  const pinchRef = useRef<{
    active: boolean;
    startDist: number;
    startZoom: number;
  }>({ active: false, startDist: 0, startZoom: MIN_VIEWER_ZOOM_PCT });

  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);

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
      setUiHidden(false);
      setIsPlaying(false);
      setOpenPanel(null);
      setProgressPct(0);
      shuffleBagRef.current = [];
      if (idleTimerRef.current) {
        clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
      return;
    }

    if (!justOpened) return;

    const prefs = readViewerPrefs();
    setIntervalSec(prefs.intervalSec);
    setRandomMode(prefs.random);
    setOpenPanel(null);
    setUiHidden(false);
    setIsPlaying(false);
    setProgressPct(0);

    const validIds = new Set(rosterWithImages.map((p) => p.pilotId));
    let initialSelected: string[];
    if (prefs.selectedPilotIds !== null) {
      const filtered = prefs.selectedPilotIds.filter((id) => validIds.has(id));
      if (filtered.length > 0 || prefs.selectedPilotIds.length === 0) {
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
      const next: ViewerPrefs = {
        intervalSec: patch.intervalSec ?? intervalSec,
        random: patch.random ?? randomMode,
        selectedPilotIds:
          patch.selectedPilotIds !== undefined
            ? patch.selectedPilotIds
            : selectedPilotIds,
      };
      writeViewerPrefs(next);
    },
    [intervalSec, randomMode, selectedPilotIds],
  );

  const selectPlaylistIndex = useCallback(
    (nextIdx: number) => {
      if (playlist.length === 0) return;
      const wrapped =
        ((nextIdx % playlist.length) + playlist.length) % playlist.length;
      setPlaylistIdx(wrapped);
      setProgressPct(0);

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

  const resetZoom = useCallback(() => {
    setZoomPct(MIN_VIEWER_ZOOM_PCT);
    setPan({ x: 0, y: 0 });
  }, []);

  const applyZoom = useCallback((nextZoom: number) => {
    const clamped = clampViewerZoom(nextZoom);
    setZoomPct(clamped);
    if (clamped <= MIN_VIEWER_ZOOM_PCT) {
      setPan({ x: 0, y: 0 });
    }
  }, []);

  const toggleFitRealSize = useCallback(() => {
    if (zoomPct > MIN_VIEWER_ZOOM_PCT) {
      resetZoom();
      return;
    }
    const imgEl = imgRef.current;
    const nextZoom = imgEl
      ? computeRealSizeZoomPct(
          imgEl.naturalWidth,
          imgEl.naturalHeight,
          imgEl.clientWidth,
          imgEl.clientHeight,
        )
      : 200;
    applyZoom(nextZoom);
  }, [zoomPct, resetZoom, applyZoom]);

  const clampPanToStage = useCallback(
    (x: number, y: number, currentZoomPct: number) => {
      if (currentZoomPct <= MIN_VIEWER_ZOOM_PCT) return { x: 0, y: 0 };
      const factor = (currentZoomPct / 100 - 1) * 0.55;
      const w = stageRef.current?.clientWidth || 800;
      const h = stageRef.current?.clientHeight || 600;
      const maxX = Math.max(120, Math.round(w * factor));
      const maxY = Math.max(120, Math.round(h * factor));
      return {
        x: Math.max(-maxX, Math.min(maxX, x)),
        y: Math.max(-maxY, Math.min(maxY, y)),
      };
    },
    [],
  );

  // Reset broken flag, natural dims & zoom/pan whenever displayed image changes
  useEffect(() => {
    setBrokenUrl(null);
    setNaturalSize(null);
    resetZoom();
  }, [current?.fullUrl, safeIndex, resetZoom]);

  // Keep active thumb visible in strip
  useEffect(() => {
    if (!open || safeIndex < 0) return;
    const btn = thumbRefs.current[safeIndex];
    btn?.scrollIntoView?.({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }, [open, safeIndex]);

  // Idle auto-hide 3s without mouse move / touch / key (never while pointer over player bar)
  const scheduleAutoHide = useCallback(() => {
    if (idleTimerRef.current) {
      clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
    if (!open) return;
    idleTimerRef.current = setTimeout(() => {
      if (!pointerOverBarRef.current) {
        setUiHidden(true);
      }
    }, VIEWER_AUTO_HIDE_MS);
  }, [open]);

  const wakeChrome = useCallback(() => {
    if (Date.now() < suppressWakeUntilRef.current) return;
    setUiHidden(false);
    scheduleAutoHide();
  }, [scheduleAutoHide]);

  useEffect(() => {
    if (!open) return;
    scheduleAutoHide();
    return () => {
      if (idleTimerRef.current) {
        clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
    };
  }, [open, scheduleAutoHide]);

  // Auto-play timer + smooth thin progress line
  useEffect(() => {
    if (!open || !isPlaying || playlist.length <= 1) {
      setProgressPct(0);
      return;
    }
    const durationMs = intervalSec * 1000;
    const startedAt = Date.now();
    setProgressPct(0);

    const tickId = setInterval(() => {
      const elapsed = Date.now() - startedAt;
      const pct = Math.min(100, (elapsed / durationMs) * 100);
      setProgressPct(pct);
      if (elapsed >= durationMs) {
        clearInterval(tickId);
        stepNext();
      }
    }, 80);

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
          wakeChrome();
          return;
        }
        onClose();
        return;
      }

      if (inInput) return;

      if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        e.stopPropagation();
        setUiHidden((prev) => {
          const next = !prev;
          if (!next) {
            scheduleAutoHide();
          } else if (idleTimerRef.current) {
            clearTimeout(idleTimerRef.current);
          }
          return next;
        });
        return;
      }

      wakeChrome();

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
    wakeChrome,
    scheduleAutoHide,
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
      setProgressPct(0);
    },
    [rosterWithImages, current, randomMode, updatePrefs],
  );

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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={activeName}
      data-testid="library-fullscreen-viewer"
      onMouseMove={wakeChrome}
      onTouchStart={wakeChrome}
      className="fixed inset-0 z-50 flex flex-col bg-black text-slate-100 select-none overflow-hidden"
    >
      {/* Top bar (auto-hides) */}
      <div
        data-ui-hidden={uiHidden ? 'true' : 'false'}
        aria-hidden={uiHidden}
        className={`relative z-20 shrink-0 flex items-center justify-between gap-3 px-4 py-3 bg-gradient-to-b from-black/85 via-black/50 to-transparent transition-opacity duration-200 ${
          uiHidden ? 'opacity-0 pointer-events-none' : 'opacity-100'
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
                  className="text-xs font-medium text-amber-200/90 shrink-0"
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

        <button
          type="button"
          data-testid="fullscreen-close-btn"
          onClick={onClose}
          className="min-h-[44px] min-w-[44px] px-3.5 rounded-lg border border-slate-700/85 bg-slate-900/90 hover:bg-slate-800 text-xs font-semibold text-slate-100 inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
        >
          <X className="w-4 h-4" />
          <span>{t('library.close')}</span>
        </button>
      </div>

      {/* Main full-image stage */}
      <div
        ref={stageRef}
        data-testid="fullscreen-stage"
        onWheel={(e) => {
          wakeChrome();
          const delta = e.deltaY < 0 ? VIEWER_ZOOM_STEP : -VIEWER_ZOOM_STEP;
          applyZoom(stepViewerZoom(zoomPct, delta));
        }}
        onDoubleClick={() => toggleFitRealSize()}
        onPointerDown={(e) => {
          if (zoomPct <= MIN_VIEWER_ZOOM_PCT || e.button !== 0) return;
          dragRef.current = {
            active: true,
            startX: e.clientX,
            startY: e.clientY,
            startPanX: pan.x,
            startPanY: pan.y,
          };
        }}
        onPointerMove={(e) => {
          if (!dragRef.current.active) return;
          const dx = e.clientX - dragRef.current.startX;
          const dy = e.clientY - dragRef.current.startY;
          setPan(
            clampPanToStage(
              dragRef.current.startPanX + dx,
              dragRef.current.startPanY + dy,
              zoomPct,
            ),
          );
        }}
        onPointerUp={() => {
          dragRef.current.active = false;
        }}
        onPointerCancel={() => {
          dragRef.current.active = false;
        }}
        onTouchStart={(e) => {
          if (e.touches.length === 2) {
            const [t1, t2] = [e.touches[0], e.touches[1]];
            pinchRef.current = {
              active: true,
              startDist: Math.hypot(
                t1.clientX - t2.clientX,
                t1.clientY - t2.clientY,
              ),
              startZoom: zoomPct,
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
              toggleFitRealSize();
            } else {
              lastTapRef.current = {
                time: now,
                x: touch.clientX,
                y: touch.clientY,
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
            applyZoom(scaled);
          }
        }}
        onTouchEnd={(e) => {
          if (e.touches.length < 2) {
            pinchRef.current.active = false;
          }
        }}
        className={`relative flex-1 min-h-0 flex items-center justify-center overflow-hidden bg-black touch-none ${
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
                  setNaturalSize({ w: el.naturalWidth, h: el.naturalHeight });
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

        {playlist.length > 1 && (
          <>
            <button
              type="button"
              aria-label={t('library.prevImage')}
              data-testid="fullscreen-prev-btn"
              onClick={() => {
                wakeChrome();
                stepPrev();
              }}
              className={`absolute left-3 top-1/2 -translate-y-1/2 z-20 min-h-[44px] min-w-[44px] w-11 h-11 rounded-full border border-slate-700/85 bg-slate-950/85 hover:bg-slate-800 text-slate-100 flex items-center justify-center cursor-pointer transition-opacity duration-200 ${
                uiHidden ? 'opacity-0 pointer-events-none' : 'opacity-100'
              }`}
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              aria-label={t('library.nextImage')}
              data-testid="fullscreen-next-btn"
              onClick={() => {
                wakeChrome();
                stepNext();
              }}
              className={`absolute right-3 top-1/2 -translate-y-1/2 z-20 min-h-[44px] min-w-[44px] w-11 h-11 rounded-full border border-slate-700/85 bg-slate-950/85 hover:bg-slate-800 text-slate-100 flex items-center justify-center cursor-pointer transition-opacity duration-200 ${
                uiHidden ? 'opacity-0 pointer-events-none' : 'opacity-100'
              }`}
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}
      </div>

      {/* Bottom thumbnail strip above player bar (auto-hides) */}
      <div
        data-testid="fullscreen-thumb-strip"
        data-ui-hidden={uiHidden ? 'true' : 'false'}
        aria-hidden={uiHidden}
        className={`relative z-20 shrink-0 bg-gradient-to-t from-black/95 via-black/75 to-transparent px-3 py-2 border-t border-slate-800/70 transition-opacity duration-200 ${
          uiHidden ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      >
        <div className="flex items-center gap-2 overflow-x-auto py-0.5 px-1">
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
                onClick={() => {
                  wakeChrome();
                  selectPlaylistIndex(idx);
                }}
                className={`w-[44px] h-[56px] min-w-[44px] min-h-[44px] shrink-0 rounded overflow-hidden border transition-all cursor-pointer ${
                  active
                    ? 'ring-2 ring-amber-400 border-amber-400'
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

      {/* Player & Zoom bar (auto-hides unless pointer is over it) */}
      <div
        data-testid="fullscreen-player-bar"
        data-ui-hidden={uiHidden ? 'true' : 'false'}
        data-playing={isPlaying ? 'true' : 'false'}
        aria-hidden={uiHidden}
        onMouseEnter={() => {
          pointerOverBarRef.current = true;
          wakeChrome();
        }}
        onMouseLeave={() => {
          pointerOverBarRef.current = false;
          scheduleAutoHide();
        }}
        className={`relative z-20 shrink-0 bg-slate-950/95 border-t border-slate-800/90 transition-opacity duration-200 ${
          uiHidden ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      >
        {/* Thin progress line */}
        <div
          data-testid="fullscreen-progress-bar"
          className="h-[2px] w-full bg-slate-800/90 overflow-hidden"
        >
          <div
            data-testid="fullscreen-progress-fill"
            className="h-full bg-amber-400 transition-[width] duration-75"
            style={{ width: `${isPlaying && playlist.length > 1 ? progressPct : 0}%` }}
          />
        </div>

        <div className="px-2 sm:px-3 py-2 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-1.5 lg:gap-2">
          {/* Row 1 on phone: Slideshow & Pilots controls */}
          <div className="flex items-center justify-between sm:justify-start gap-1 sm:gap-1.5 w-full lg:w-auto">
            <button
              type="button"
              data-testid="fullscreen-autoplay-btn"
              aria-pressed={isPlaying}
              onClick={() => {
                wakeChrome();
                setIsPlaying((p) => !p);
              }}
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
                wakeChrome();
                const next = cycleViewerInterval(intervalSec);
                setIntervalSec(next);
                updatePrefs({ intervalSec: next });
                setProgressPct(0);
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
                wakeChrome();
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
              onClick={() => {
                wakeChrome();
                setOpenPanel((p) => (p === 'pilots' ? null : 'pilots'));
              }}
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

          {/* Row 2 on phone: Zoom, Hide UI & Info controls */}
          <div className="flex items-center justify-between sm:justify-end gap-1 sm:gap-1.5 w-full lg:w-auto">
            <button
              type="button"
              data-testid="fullscreen-zoom-out"
              aria-label={t('library.viewer.zoomOut')}
              onClick={() => {
                wakeChrome();
                applyZoom(stepViewerZoom(zoomPct, -VIEWER_ZOOM_STEP));
              }}
              className="min-h-[44px] min-w-[44px] px-2.5 rounded-lg border border-slate-700/80 bg-slate-900 hover:bg-slate-800 text-slate-200 inline-flex items-center justify-center cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span
              data-testid="fullscreen-zoom-value"
              className="min-w-[44px] sm:min-w-[52px] text-center font-mono-nums text-xs font-semibold text-slate-200"
            >
              {zoomPct}%
            </span>
            <button
              type="button"
              data-testid="fullscreen-zoom-in"
              aria-label={t('library.viewer.zoomIn')}
              onClick={() => {
                wakeChrome();
                applyZoom(stepViewerZoom(zoomPct, VIEWER_ZOOM_STEP));
              }}
              className="min-h-[44px] min-w-[44px] px-2.5 rounded-lg border border-slate-700/80 bg-slate-900 hover:bg-slate-800 text-slate-200 inline-flex items-center justify-center cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              data-testid="fullscreen-zoom-fit"
              aria-label={t('library.viewer.fitFrame')}
              title={t('library.viewer.fitFrame')}
              onClick={() => {
                wakeChrome();
                resetZoom();
              }}
              className="min-h-[44px] min-w-[44px] px-2.5 sm:px-3 rounded-lg border border-slate-700/80 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Maximize className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{t('library.viewer.fitFrame')}</span>
            </button>
            <button
              type="button"
              data-testid="fullscreen-hide-ui-btn"
              aria-label={t('library.viewer.hideUi')}
              title={t('library.viewer.hideUi')}
              onClick={() => {
                suppressWakeUntilRef.current = Date.now() + 200;
                if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
                setUiHidden(true);
              }}
              className="min-h-[44px] min-w-[44px] px-2.5 sm:px-3 rounded-lg border border-slate-700/80 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <EyeOff className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{t('library.viewer.hideUi')}</span>
            </button>
            <button
              type="button"
              data-testid="fullscreen-info-btn"
              aria-label={t('library.viewer.infoBtn')}
              aria-expanded={openPanel === 'info'}
              onClick={() => {
                wakeChrome();
                setOpenPanel((p) => (p === 'info' ? null : 'info'));
              }}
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
          className="fixed inset-x-0 bottom-0 top-auto max-h-[82vh] w-full rounded-t-2xl border-t border-slate-700/90 md:inset-x-auto md:left-3 md:top-16 md:bottom-24 md:max-h-none md:w-[340px] md:rounded-xl md:border z-30 bg-slate-950/95 shadow-2xl flex flex-col overflow-hidden"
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
            <button
              type="button"
              data-testid="fullscreen-pilots-all-btn"
              onClick={() =>
                applyPilotSelection(rosterWithImages.map((p) => p.pilotId))
              }
              className="min-h-[44px] flex-1 px-2.5 rounded-lg border border-slate-700/80 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap"
            >
              {t('library.viewer.selectAllPilots', {
                count: rosterWithImages.length,
              })}
            </button>
            <button
              type="button"
              data-testid="fullscreen-pilots-current-btn"
              onClick={() => {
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
                        onChange={() => toggleGroupChecked(items)}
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
                          onChange={() => togglePilotChecked(p.pilotId)}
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
