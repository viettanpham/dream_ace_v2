import { BtnIcon } from '../BtnIcon';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Play,
  Search,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  DOMAIN_COLOR,
  DOMAIN_LABEL,
  ENEMY_ACCENT,
  ROSTER,
  type RosterCharacter,
  type RosterDomain,
} from '../../data/characterRoster';
import {
  ROLE_CATEGORY_COLOR,
  ROLE_CATEGORY_LABEL,
  type PersonaRoleCategory,
} from '../../data/pilotPersonas';
import {
  imageUrl,
  sortPilotsFemaleFirst,
  usePilotLibrary,
  type ChannelReleaseEntry,
  type PilotGalleryImage,
  type PilotLibraryEntry,
  type RosterLibraryEntry,
} from '../../engine/pilotLibrary';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type { Language } from '../../types/game';
import {
  FullscreenViewer,
  VIEWER_INTERVAL_OPTIONS,
  readViewerPrefs,
  writeViewerPrefs,
  type FullscreenPilotInfo,
  type ViewerCharacterGroup,
  type ViewerIntervalSec,
} from './FullscreenViewer';
import { PilotGalleryTab } from './PilotGalleryTab';
import { PilotOverviewTab } from './PilotOverviewTab';
import { PilotStoryTab, type ChapterStatsMap } from './PilotStoryTab';
import {
  NeutralSilhouetteIcon,
  PilotThumbImage,
  getPilotThumbFallbackUrls,
  getRosterThumbFallbackUrls,
} from './PilotThumbImage';
import { AdmiralGalleryStage } from './AdmiralGalleryStage';
import {
  AdmiralsTab,
  normalizeAdmiralSelectionId,
  type AdmiralGallerySlot,
} from './AdmiralsTab';
import { RosterOverviewTab } from './RosterOverviewTab';
import { StoryReader } from './StoryReader';

type LibrarySectionTab = 'pilots' | 'managers' | 'enemy' | 'admirals';
type RightDetailTab = 'overview' | 'story' | 'gallery';
type RoleFilterKey = 'all_filter' | PersonaRoleCategory;
type DomainFilterKey = 'all' | RosterDomain;
type EnemyGroupFilterKey = 'all' | 'enemy_leader' | 'enemy_manager';

const ROLE_ORDER: PersonaRoleCategory[] = ['attack', 'defense', 'support', 'special', 'all'];
const DOMAIN_ORDER: readonly RosterDomain[] = [
  'military',
  'economy',
  'logistics',
  'civil',
  'intel',
];
const ZOOM_STEPS = [1, 1.25, 1.5, 2] as const;

function getPilotRoleCategory(pilot: PilotLibraryEntry): PersonaRoleCategory | null {
  if (pilot.persona?.role) return pilot.persona.role;
  const raw = pilot.profile.role.trim().toLowerCase();
  if (raw === 'attack' || raw.includes('tấn công')) return 'attack';
  if (raw === 'defense' || raw.includes('phòng thủ')) return 'defense';
  if (raw === 'support' || raw.includes('hỗ trợ')) return 'support';
  if (raw === 'special' || raw.includes('đặc biệt')) return 'special';
  if (raw === 'all' || raw.includes('toàn diện')) return 'all';
  return null;
}

function getRoleMeta(
  roleCategory: PersonaRoleCategory | null,
  lang: Language,
  fallbackRole: string,
): { label: string; color: string } {
  if (!roleCategory) {
    return {
      label: fallbackRole || '—',
      color: '#94A3B8',
    };
  }
  return {
    label: ROLE_CATEGORY_LABEL[roleCategory][lang],
    color: ROLE_CATEGORY_COLOR[roleCategory],
  };
}

function getRosterBadgeMeta(
  character: RosterCharacter,
  lang: Language,
  archonLabel: string,
): { label: string; color: string } {
  if (character.group === 'enemy_leader') {
    return { label: archonLabel, color: ENEMY_ACCENT };
  }
  if (character.group === 'admiral') {
    return { label: character.classNameVi, color: DOMAIN_COLOR.military };
  }
  return {
    label: DOMAIN_LABEL[character.domain][lang],
    color: DOMAIN_COLOR[character.domain],
  };
}

function getVerifiedImagesFromList(
  release: ChannelReleaseEntry | null,
  rawImages: readonly PilotGalleryImage[],
): Array<{ image: PilotGalleryImage; fullUrl: string; cardUrl: string }> {
  if (!release) return [];
  const items: Array<{ image: PilotGalleryImage; fullUrl: string; cardUrl: string }> = [];
  for (const img of rawImages) {
    const fullUrl = imageUrl(release, img, 'full');
    if (!fullUrl) continue;
    const cardUrl = imageUrl(release, img, 'card') ?? fullUrl;
    items.push({ image: img, fullUrl, cardUrl });
  }
  return items;
}

/** An admiral's full title repeats the name, which the viewer already shows. */
function getViewerTitle(
  character: RosterCharacter,
  t: ReturnType<typeof useI18n>['t'],
): string {
  return character.group === 'admiral'
    ? t('library.admiral.specialtyLine', { className: character.classNameVi })
    : character.title;
}

/**
 * Roster galleries (admirals, base managers, enemy) store one category per slot (CORE_FULLBODY, OUTFIT_001...),
 * which would give one filter chip per picture. Fold them into Core / Outfit.
 */
function foldRosterCategory(raw: string): string {
  const match = /^(core|outfit)[_/-]/i.exec(raw.trim());
  if (!match) return raw;
  return match[1].toLowerCase() === 'core' ? 'Core' : 'Outfit';
}

function parseViewerSex(raw: string | null | undefined): 'F' | 'M' | undefined {
  const clean = (raw ?? '').trim().toLowerCase();
  if (['f', 'female', 'nữ', 'nu'].includes(clean)) return 'F';
  if (['m', 'male', 'nam'].includes(clean)) return 'M';
  return undefined;
}

function buildFallbackRosterEntries(): RosterLibraryEntry[] {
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

/** Same 1024px breakpoint as the `lg:` layout classes in this screen. */
function useIsWideScreen(): boolean {
  const read = () => typeof window !== 'undefined' && window.innerWidth >= 1024;
  const [isWide, setIsWide] = useState<boolean>(read);
  useEffect(() => {
    const sync = () => setIsWide(read());
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, []);
  return isWide;
}

export function LibraryView() {
  const { t, lang } = useI18n();
  const { status, library, release, stale, error, reload } = usePilotLibrary();
  const wideView = useGameStore((s) => s.libraryWideView);
  const setWideView = useGameStore((s) => s.setLibraryWideView);
  const libraryTarget = useGameStore((s) => s.libraryTarget);
  const clearLibraryTarget = useGameStore((s) => s.clearLibraryTarget);
  const isWideScreen = useIsWideScreen();

  const [sectionTab, setSectionTab] = useState<LibrarySectionTab>(() => {
    const tgt = useGameStore.getState().libraryTarget;
    if (!tgt) return 'pilots';
    if (tgt.group === 'admiral') return 'admirals';
    if (tgt.group === 'vss_manager') return 'managers';
    if (tgt.group === 'enemy_leader' || tgt.group === 'enemy_manager') return 'enemy';
    return 'pilots';
  });
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilterKey>('all_filter');
  const [domainFilter, setDomainFilter] = useState<DomainFilterKey>('all');
  const [enemyGroupFilter, setEnemyGroupFilter] = useState<EnemyGroupFilterKey>('all');
  const [selectedPilotId, setSelectedPilotId] = useState<string | null>(() => {
    const tgt = useGameStore.getState().libraryTarget;
    return tgt?.group === 'pilot' ? tgt.id : null;
  });
  const [selectedManagerId, setSelectedManagerId] = useState<string | null>(() => {
    const tgt = useGameStore.getState().libraryTarget;
    return tgt?.group === 'vss_manager' ? tgt.id : null;
  });
  const [selectedEnemyId, setSelectedEnemyId] = useState<string | null>(() => {
    const tgt = useGameStore.getState().libraryTarget;
    return tgt?.group === 'enemy_leader' || tgt?.group === 'enemy_manager'
      ? tgt.id
      : null;
  });
  const [selectedAdmiralId, setSelectedAdmiralId] = useState<string | null>(() => {
    const tgt = useGameStore.getState().libraryTarget;
    return tgt?.group === 'admiral' ? tgt.id : null;
  });
  const [mobileShowDetail, setMobileShowDetail] = useState(() =>
    Boolean(useGameStore.getState().libraryTarget)
  );

  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [activeImageAssetId, setActiveImageAssetId] = useState<string | null>(null);
  const [zoomIdx, setZoomIdx] = useState(0);
  const [stageBrokenUrl, setStageBrokenUrl] = useState<string | null>(null);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [autoSlideEnabled, setAutoSlideEnabled] = useState<boolean>(
    () => readViewerPrefs().autoSlide ?? true,
  );
  const [autoSlideInterval, setAutoSlideInterval] = useState<ViewerIntervalSec>(
    () => readViewerPrefs().intervalSec,
  );
  const [slideResetTick, setSlideResetTick] = useState(0);
  const [rightTab, setRightTab] = useState<RightDetailTab>('overview');
  const [readerChapterNumber, setReaderChapterNumber] = useState<number | null>(null);
  const [chapterStatsByPilot, setChapterStatsByPilot] = useState<
    Record<string, ChapterStatsMap>
  >({});
  const [storyProgressVersion, setStoryProgressVersion] = useState(0);

  const mobileSwipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const mobileLastSwipeAtRef = useRef(0);

  useEffect(() => {
    if (!libraryTarget) return;
    setSearchQuery('');
    setDomainFilter('all');
    setEnemyGroupFilter('all');
    setRightTab('overview');
    if (libraryTarget.group === 'admiral') {
      setSectionTab('admirals');
      setSelectedAdmiralId(libraryTarget.id);
    } else if (libraryTarget.group === 'vss_manager') {
      setSectionTab('managers');
      setSelectedManagerId(libraryTarget.id);
    } else if (
      libraryTarget.group === 'enemy_leader' ||
      libraryTarget.group === 'enemy_manager'
    ) {
      setSectionTab('enemy');
      setSelectedEnemyId(libraryTarget.id);
    } else {
      setSectionTab('pilots');
      setSelectedPilotId(libraryTarget.id);
    }
    setMobileShowDetail(true);
    clearLibraryTarget();
  }, [libraryTarget, clearLibraryTarget]);

  useEffect(() => {
    return () => {
      useGameStore.getState().setLibraryWideView(false);
    };
  }, []);

  const pilots = useMemo(
    () => sortPilotsFemaleFirst(library?.pilots ?? []),
    [library?.pilots],
  );

  const allRosterEntries = useMemo(() => {
    if (library?.roster && library.roster.length > 0) {
      return library.roster;
    }
    return buildFallbackRosterEntries();
  }, [library?.roster]);

  const vssManagers = useMemo(
    () => allRosterEntries.filter((r) => r.group === 'vss_manager'),
    [allRosterEntries],
  );

  const enemyEntries = useMemo(
    () =>
      allRosterEntries.filter(
        (r) => r.group === 'enemy_leader' || r.group === 'enemy_manager',
      ),
    [allRosterEntries],
  );

  const enemyLeaderCount = useMemo(
    () => enemyEntries.filter((r) => r.group === 'enemy_leader').length,
    [enemyEntries],
  );

  const enemyManagers = useMemo(
    () => enemyEntries.filter((r) => r.group === 'enemy_manager'),
    [enemyEntries],
  );

  const admiralEntries = useMemo(
    () => allRosterEntries.filter((r) => r.group === 'admiral'),
    [allRosterEntries],
  );

  const roleCounts = useMemo(() => {
    const counts: Record<RoleFilterKey, number> = {
      all_filter: pilots.length,
      attack: 0,
      defense: 0,
      support: 0,
      special: 0,
      all: 0,
    };
    for (const p of pilots) {
      const cat = getPilotRoleCategory(p);
      if (cat) counts[cat] += 1;
    }
    return counts;
  }, [pilots]);

  const filteredPilots = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return pilots.filter((p) => {
      const cat = getPilotRoleCategory(p);
      if (roleFilter !== 'all_filter' && cat !== roleFilter) {
        return false;
      }
      if (!q) return true;
      const roleText = getRoleMeta(cat, lang, p.profile.role).label.toLowerCase();
      const fields = [
        p.displayName,
        p.fullName,
        p.pilotId,
        p.personaCode,
        p.persona?.code ?? '',
        p.persona?.callsign ?? '',
        p.profile.role,
        roleText,
      ];
      return fields.some((f) => f.toLowerCase().includes(q));
    });
  }, [pilots, roleFilter, searchQuery, lang]);

  const activePilot: PilotLibraryEntry | null = useMemo(() => {
    if (filteredPilots.length === 0) return pilots[0] ?? null;
    if (selectedPilotId) {
      const found = filteredPilots.find((p) => p.pilotId === selectedPilotId);
      if (found) return found;
      const foundInAll = pilots.find((p) => p.pilotId === selectedPilotId);
      if (foundInAll && roleFilter === 'all_filter' && !searchQuery.trim()) {
        return foundInAll;
      }
    }
    return filteredPilots[0] ?? null;
  }, [filteredPilots, pilots, selectedPilotId, roleFilter, searchQuery]);

  const managerDomainPool = sectionTab === 'enemy' ? enemyManagers : vssManagers;

  const domainCounts = useMemo(() => {
    const counts: Record<DomainFilterKey, number> = {
      all: managerDomainPool.length,
      military: 0,
      economy: 0,
      logistics: 0,
      civil: 0,
      intel: 0,
    };
    for (const entry of managerDomainPool) {
      if (entry.character.group === 'enemy_leader' || entry.character.group === 'admiral') continue;
      counts[entry.character.domain] += 1;
    }
    return counts;
  }, [managerDomainPool]);

  const filteredRoster = useMemo(() => {
    const pool = sectionTab === 'enemy' ? enemyEntries : vssManagers;
    const q = searchQuery.trim().toLowerCase();
    return pool.filter((entry) => {
      const c = entry.character;
      if (sectionTab === 'enemy') {
        if (enemyGroupFilter === 'enemy_leader' && c.group !== 'enemy_leader') {
          return false;
        }
        if (enemyGroupFilter === 'enemy_manager') {
          if (c.group !== 'enemy_manager') return false;
          if (domainFilter !== 'all' && c.domain !== domainFilter) return false;
        }
      } else if (sectionTab === 'managers') {
        if (c.group !== 'vss_manager') return false;
        if (domainFilter !== 'all' && c.domain !== domainFilter) return false;
      }

      if (!q) return true;
      const fields = [
        c.name,
        c.code,
        c.title,
        c.id,
        c.group === 'enemy_leader'
          ? c.doctrine
          : c.group === 'admiral'
            ? c.classNameVi
            : DOMAIN_LABEL[c.domain][lang],
      ];
      return fields.some((f) => f.toLowerCase().includes(q));
    });
  }, [
    sectionTab,
    enemyEntries,
    vssManagers,
    enemyGroupFilter,
    domainFilter,
    searchQuery,
    lang,
  ]);

  const activeRosterEntry: RosterLibraryEntry | null = useMemo(() => {
    if (sectionTab === 'pilots') return null;
    if (sectionTab === 'admirals') {
      // Recruited admirals have no roster entry, so they resolve to null here.
      const code = normalizeAdmiralSelectionId(selectedAdmiralId).toUpperCase();
      return admiralEntries.find((r) => r.code.toUpperCase() === code) ?? null;
    }
    const pool = sectionTab === 'enemy' ? enemyEntries : vssManagers;
    const desiredId = sectionTab === 'enemy' ? selectedEnemyId : selectedManagerId;
    if (filteredRoster.length === 0) return pool[0] ?? null;
    if (desiredId) {
      const found = filteredRoster.find((r) => r.id === desiredId);
      if (found) return found;
      const foundInPool = pool.find((r) => r.id === desiredId);
      const noFilter =
        !searchQuery.trim() &&
        domainFilter === 'all' &&
        (sectionTab !== 'enemy' || enemyGroupFilter === 'all');
      if (foundInPool && noFilter) return foundInPool;
    }
    return filteredRoster[0] ?? null;
  }, [
    sectionTab,
    enemyEntries,
    vssManagers,
    admiralEntries,
    selectedAdmiralId,
    selectedEnemyId,
    selectedManagerId,
    filteredRoster,
    searchQuery,
    domainFilter,
    enemyGroupFilter,
  ]);

  const activeEntryKey =
    sectionTab === 'pilots'
      ? `pilot:${activePilot?.pilotId ?? ''}`
      : `roster:${activeRosterEntry?.id ?? ''}`;

  useEffect(() => {
    setCategoryFilter('all');
    setActiveImageAssetId(null);
    setZoomIdx(0);
    setStageBrokenUrl(null);
    setReaderChapterNumber(null);
  }, [activeEntryKey]);

  const verifiedImages = useMemo(() => {
    if (sectionTab === 'pilots') {
      return getVerifiedImagesFromList(release, activePilot?.images ?? []);
    }
    return getVerifiedImagesFromList(release, activeRosterEntry?.images ?? []).map((item) => ({
      ...item,
      image: { ...item.image, category: foldRosterCategory(item.image.category) },
    }));
  }, [sectionTab, release, activePilot?.images, activeRosterEntry?.images]);

  const filteredImages = useMemo(() => {
    if (categoryFilter === 'all') return verifiedImages;
    return verifiedImages.filter(
      (item) => (item.image.category || 'other') === categoryFilter,
    );
  }, [verifiedImages, categoryFilter]);

  const activeImageIndex = useMemo(() => {
    if (filteredImages.length === 0) return -1;
    if (activeImageAssetId) {
      const idx = filteredImages.findIndex(
        (item) => item.image.assetId === activeImageAssetId,
      );
      if (idx >= 0) return idx;
    }
    return 0;
  }, [filteredImages, activeImageAssetId]);

  const activeImageItem =
    activeImageIndex >= 0 ? filteredImages[activeImageIndex] : null;

  const stepImage = useCallback(
    (delta: number, manual = true) => {
      if (filteredImages.length <= 1) return;
      const base = activeImageIndex >= 0 ? activeImageIndex : 0;
      const nextIdx = (base + delta + filteredImages.length) % filteredImages.length;
      setActiveImageAssetId(filteredImages[nextIdx].image.assetId);
      setZoomIdx(0);
      setStageBrokenUrl(null);
      if (manual) {
        setSlideResetTick((n) => n + 1);
      }
    },
    [filteredImages, activeImageIndex],
  );

  useEffect(() => {
    if (
      !autoSlideEnabled ||
      fullscreenOpen ||
      readerChapterNumber !== null ||
      filteredImages.length <= 1
    ) {
      return;
    }
    const timer = setTimeout(() => {
      stepImage(1, false);
    }, autoSlideInterval * 1000);
    return () => clearTimeout(timer);
  }, [
    autoSlideEnabled,
    autoSlideInterval,
    fullscreenOpen,
    readerChapterNumber,
    filteredImages.length,
    activeImageIndex,
    slideResetTick,
    stepImage,
  ]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (fullscreenOpen || readerChapterNumber !== null) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'Escape' && wideView) {
        e.preventDefault();
        setWideView(false);
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepImage(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepImage(1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  const activeRoleCategory = activePilot ? getPilotRoleCategory(activePilot) : null;
  const activeRoleMeta = activePilot
    ? getRoleMeta(activeRoleCategory, lang, activePilot.profile.role)
    : { label: '—', color: '#94A3B8' };

  const activeRosterBadge = activeRosterEntry
    ? getRosterBadgeMeta(
        activeRosterEntry.character,
        lang,
        t('library.enemy.archonChip'),
      )
    : { label: '—', color: '#94A3B8' };

  const isEnemyTab = sectionTab === 'enemy';
  const activeStageAccent =
    sectionTab === 'pilots'
      ? activeRoleMeta.color
      : isEnemyTab
        ? ENEMY_ACCENT
        : activeRosterBadge.color;

  const activeDisplayName =
    sectionTab === 'pilots'
      ? (activePilot?.displayName ?? '')
      : (activeRosterEntry?.name ?? '');

  const viewerCharacters: FullscreenPilotInfo[] = useMemo(() => {
    const pilotInfos: FullscreenPilotInfo[] = pilots.map((p) => {
      const cat = getPilotRoleCategory(p);
      const roleMeta = getRoleMeta(cat, lang, p.profile.role);
      return {
        pilotId: p.pilotId,
        displayName: p.displayName,
        callsign: p.persona?.callsign ?? '',
        roleLabel: roleMeta.label,
        roleColor: roleMeta.color,
        thumbUrls: getPilotThumbFallbackUrls(release, p),
        images: getVerifiedImagesFromList(release, p.images),
        group: 'pilot',
        sex: parseViewerSex(p.profile.gender),
      };
    });

    const rosterInfos: FullscreenPilotInfo[] = allRosterEntries.map((r) => {
      const badge = getRosterBadgeMeta(
        r.character,
        lang,
        t('library.enemy.archonChip'),
      );
      return {
        pilotId: r.id,
        displayName: r.name,
        callsign: '',
        roleLabel: badge.label,
        roleColor: badge.color,
        thumbUrls: getRosterThumbFallbackUrls(release, r),
        images: getVerifiedImagesFromList(release, r.images),
        group: r.group as ViewerCharacterGroup,
        sex: parseViewerSex(r.character.sex),
        code: r.code,
        title: getViewerTitle(r.character, t),
      };
    });

    return [...pilotInfos, ...rosterInfos];
  }, [pilots, allRosterEntries, lang, release, t]);

  const zoomScale = ZOOM_STEPS[zoomIdx] ?? 1;
  const stageImageBroken = Boolean(
    activeImageItem && stageBrokenUrl === activeImageItem.fullUrl,
  );

  const handleSwitchSectionTab = (nextTab: LibrarySectionTab) => {
    if (nextTab === sectionTab) return;
    setSectionTab(nextTab);
    setSearchQuery('');
    setDomainFilter('all');
    setEnemyGroupFilter('all');
    setMobileShowDetail(false);
    if (nextTab !== 'pilots' && rightTab === 'story') {
      setRightTab('overview');
    }
  };

  const handleSelectMirror = (target: RosterCharacter) => {
    setSearchQuery('');
    setDomainFilter('all');
    setEnemyGroupFilter('all');
    setRightTab('overview');
    if (target.group === 'vss_manager') {
      setSectionTab('managers');
      setSelectedManagerId(target.id);
    } else if (target.group === 'enemy_manager') {
      setSectionTab('enemy');
      setSelectedEnemyId(target.id);
    }
  };

  const renderHeader = (hideOnMobileDetail = false) => (
    <header
      className={`shrink-0 border-b border-slate-800/90 bg-[#090D15]/95 pr-3 sm:pr-4 pb-2.5 flex-wrap items-center justify-between gap-2.5 ${
        hideOnMobileDetail ? 'hidden lg:flex' : 'flex'
      } ${
        wideView ? 'pt-14 sm:pt-2.5 pl-4 sm:pl-44' : 'pt-2.5 pl-3 sm:pl-4'
      }`}
    >
      <div className="flex flex-wrap lg:flex-nowrap items-center gap-2 lg:gap-4 min-w-0 max-w-full w-full lg:w-auto">
        <h1 className="font-display text-xl lg:text-2xl font-bold tracking-wide text-slate-50 whitespace-nowrap shrink-0">
          {t('library.title')}
        </h1>

        <nav
          data-testid="library-subtabs"
          className="flex flex-nowrap items-center gap-1.5 min-w-0 max-w-full overflow-x-auto pb-0.5 lg:pb-0"
          aria-label={t('library.title')}
        >
          <button
            type="button"
            data-testid="library-subtab-pilots"
            aria-current={sectionTab === 'pilots' ? 'page' : undefined}
            onClick={() => handleSwitchSectionTab('pilots')}
            className={`min-h-[44px] lg:min-h-0 px-3 py-1.5 rounded-md text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              sectionTab === 'pilots'
                ? 'bg-amber-500/15 text-amber-300 border-amber-400/50'
                : 'bg-slate-900/70 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-slate-100'
            }`}
          >
            {t('library.subtab.pilotsCount', { count: pilots.length })}
          </button>

          <button
            type="button"
            data-testid="library-subtab-managers"
            aria-current={sectionTab === 'managers' ? 'page' : undefined}
            onClick={() => handleSwitchSectionTab('managers')}
            className={`min-h-[44px] lg:min-h-0 px-3 py-1.5 rounded-md text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              sectionTab === 'managers'
                ? 'bg-amber-500/15 text-amber-300 border-amber-400/50'
                : 'bg-slate-900/70 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-slate-100'
            }`}
          >
            {t('library.subtab.managersCount', { count: vssManagers.length })}
          </button>

          <button
            type="button"
            data-testid="library-subtab-enemy"
            aria-current={sectionTab === 'enemy' ? 'page' : undefined}
            onClick={() => handleSwitchSectionTab('enemy')}
            style={
              sectionTab === 'enemy'
                ? {
                    borderColor: ENEMY_ACCENT,
                    backgroundColor: `${ENEMY_ACCENT}24`,
                    color: '#FCA5A5',
                  }
                : undefined
            }
            className={`min-h-[44px] lg:min-h-0 px-3 py-1.5 rounded-md text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              sectionTab === 'enemy'
                ? ''
                : 'bg-slate-900/70 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-slate-100'
            }`}
          >
            {t('library.subtab.enemyCount', { count: enemyEntries.length })}
          </button>

          <button
            type="button"
            data-testid="library-subtab-admirals"
            aria-current={sectionTab === 'admirals' ? 'page' : undefined}
            onClick={() => handleSwitchSectionTab('admirals')}
            className={`min-h-[44px] lg:min-h-0 px-3 py-1.5 rounded-md text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              sectionTab === 'admirals'
                ? 'bg-amber-500/15 text-amber-300 border-amber-400/50'
                : 'bg-slate-900/70 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-slate-100'
            }`}
          >
            {t('library.subtab.admiralsCount', { count: admiralEntries.length })}
          </button>

          <button
            type="button"
            disabled
            data-testid="library-subtab-gear"
            className="min-h-[44px] lg:min-h-0 px-3 py-1.5 rounded-md text-xs font-medium text-slate-500 border border-slate-800 bg-slate-900/50 cursor-not-allowed inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <span>{t('library.subtab.gear')}</span>
            <span className="text-[10px] text-slate-400 font-normal">
              {t('library.comingSoon')}
            </span>
          </button>

          <button
            type="button"
            disabled
            data-testid="library-subtab-map"
            className="min-h-[44px] lg:min-h-0 px-3 py-1.5 rounded-md text-xs font-medium text-slate-500 border border-slate-800 bg-slate-900/50 cursor-not-allowed inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <span>{t('library.subtab.map')}</span>
            <span className="text-[10px] text-slate-400 font-normal">
              {t('library.comingSoon')}
            </span>
          </button>
        </nav>
      </div>

      <div className="hidden lg:flex items-center gap-2 shrink-0">
        <button
          type="button"
          data-testid="library-wide-btn"
          onClick={() => setWideView(!wideView)}
          aria-pressed={wideView}
          className={`hidden lg:inline-flex h-8 px-3 rounded border text-xs font-medium items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
            wideView
              ? 'border-amber-400/60 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
              : 'border-slate-700/80 bg-slate-900/80 hover:bg-slate-800 text-slate-200'
          }`}
        ><BtnIcon n="see" />
          <span className="material-symbols-outlined text-[16px] leading-none" aria-hidden="true">
            {wideView ? 'collapse_content' : 'expand_content'}
          </span>
          <span>{wideView ? t('library.shrinkView') : t('library.wideView')}</span>
        </button>

        <button data-tone="see"
          type="button"
          data-testid="library-toggle-left"
          onClick={() => setLeftCollapsed((v) => !v)}
          className="hidden lg:inline-flex h-8 px-3 rounded border border-slate-700/80 bg-slate-900/80 hover:bg-slate-800 text-xs font-medium text-slate-200 items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          {leftCollapsed ? (
            <PanelLeftOpen className="w-3.5 h-3.5 text-amber-400" />
          ) : (
            <PanelLeftClose className="w-3.5 h-3.5 text-slate-400" />
          )}
          <span>{leftCollapsed ? t('library.expandList') : t('library.collapseList')}</span>
        </button>

        <button data-tone="see"
          type="button"
          data-testid="library-toggle-right"
          onClick={() => setRightCollapsed((v) => !v)}
          className="hidden lg:inline-flex h-8 px-3 rounded border border-slate-700/80 bg-slate-900/80 hover:bg-slate-800 text-xs font-medium text-slate-200 items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          {rightCollapsed ? (
            <PanelRightOpen className="w-3.5 h-3.5 text-amber-400" />
          ) : (
            <PanelRightClose className="w-3.5 h-3.5 text-slate-400" />
          )}
          <span>{rightCollapsed ? t('library.expandDetail') : t('library.collapseDetail')}</span>
        </button>
      </div>
    </header>
  );

  const renderDomainChips = (prefix: string) => (
    <div
      data-testid={`${prefix}-domain-chips`}
      className={
        prefix === 'library-mobile'
          ? 'flex flex-nowrap items-center gap-1.5 overflow-x-auto max-w-full pb-0.5'
          : 'flex flex-wrap gap-1'
      }
    >
      <button data-tone="see"
        type="button"
        data-testid={`${prefix}-domain-chip-all`}
        onClick={() => setDomainFilter('all')}
        style={
          domainFilter === 'all' && isEnemyTab
            ? {
                borderColor: ENEMY_ACCENT,
                backgroundColor: `${ENEMY_ACCENT}1F`,
                color: '#FCA5A5',
              }
            : undefined
        }
        className={`rounded text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1 border ${
          prefix === 'library-mobile' ? 'min-h-[44px] px-3' : 'px-2 py-1'
        } ${
          domainFilter === 'all'
            ? isEnemyTab
              ? ''
              : 'bg-amber-500/20 text-amber-200 border-amber-400/60'
            : 'bg-slate-900/80 text-slate-300 border-slate-800 hover:border-slate-700'
        }`}
      ><BtnIcon n="list" />
        <span>{t('library.filterAll')}</span>
        <span className="font-mono-nums opacity-80">{domainCounts.all}</span>
      </button>

      {DOMAIN_ORDER.map((domainKey) => {
        const active = domainFilter === domainKey;
        const color = DOMAIN_COLOR[domainKey];
        return (
          <button
            key={domainKey}
            type="button"
            data-testid={`${prefix}-domain-chip-${domainKey}`}
            onClick={() => setDomainFilter(domainKey)}
            className={`rounded text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1 border ${
              prefix === 'library-mobile' ? 'min-h-[44px] px-3' : 'px-2 py-1'
            } ${
              active
                ? 'text-slate-100'
                : 'bg-slate-900/80 text-slate-300 border-slate-800 hover:border-slate-700'
            }`}
            style={
              active
                ? { borderColor: color, backgroundColor: `${color}1F`, color }
                : undefined
            }
          >
            <span>{DOMAIN_LABEL[domainKey][lang]}</span>
            <span className="font-mono-nums opacity-80">
              {domainCounts[domainKey]}
            </span>
          </button>
        );
      })}
    </div>
  );

  const renderLeftSearchAndFilters = (isMobile = false) => {
    const prefix = isMobile ? 'library-mobile' : 'library';
    const placeholder =
      sectionTab === 'pilots'
        ? t('library.searchPlaceholder')
        : t('library.searchRosterPlaceholder');

    return (
      <div className="shrink-0 p-3 border-b border-slate-800/80 space-y-2.5">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            data-testid={`${prefix}-search`}
            placeholder={placeholder}
            className={`w-full pl-8 pr-3 rounded border border-slate-700/90 bg-slate-950/90 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none ${
              isEnemyTab ? 'focus:border-red-500/70' : 'focus:border-amber-400/70'
            } ${isMobile ? 'h-11' : 'h-9'}`}
          />
        </div>

        {sectionTab === 'pilots' ? (
          <div
            data-testid={`${prefix}-role-chips`}
            className={
              isMobile
                ? 'flex flex-nowrap items-center gap-1.5 overflow-x-auto max-w-full pb-0.5'
                : 'flex flex-wrap gap-1'
            }
          >
            <button data-tone="see"
              type="button"
              data-testid={`${prefix}-role-chip-all_filter`}
              onClick={() => setRoleFilter('all_filter')}
              className={`rounded text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1 ${
                isMobile ? 'min-h-[44px] px-3' : 'px-2 py-1'
              } ${
                roleFilter === 'all_filter'
                  ? 'bg-amber-500/20 text-amber-200 border border-amber-400/60'
                  : 'bg-slate-900/80 text-slate-300 border border-slate-800 hover:border-slate-700'
              }`}
            ><BtnIcon n="list" />
              <span>{t('library.filterAll')}</span>
              <span className="font-mono-nums opacity-80">{roleCounts.all_filter}</span>
            </button>

            {ROLE_ORDER.map((roleKey) => {
              const active = roleFilter === roleKey;
              const color = ROLE_CATEGORY_COLOR[roleKey];
              return (
                <button
                  key={roleKey}
                  type="button"
                  data-testid={`${prefix}-role-chip-${roleKey}`}
                  onClick={() => setRoleFilter(roleKey)}
                  className={`rounded text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1 border ${
                    isMobile ? 'min-h-[44px] px-3' : 'px-2 py-1'
                  } ${
                    active
                      ? 'text-slate-100'
                      : 'bg-slate-900/80 text-slate-300 border-slate-800 hover:border-slate-700'
                  }`}
                  style={
                    active
                      ? { borderColor: color, backgroundColor: `${color}1F`, color }
                      : undefined
                  }
                >
                  <span>{ROLE_CATEGORY_LABEL[roleKey][lang]}</span>
                  <span className="font-mono-nums opacity-80">{roleCounts[roleKey]}</span>
                </button>
              );
            })}
          </div>
        ) : sectionTab === 'managers' ? (
          renderDomainChips(prefix)
        ) : (
          <div className="space-y-2">
            <div
              data-testid={`${prefix}-enemy-group-chips`}
              className={
                isMobile
                  ? 'flex flex-nowrap items-center gap-1.5 overflow-x-auto max-w-full pb-0.5'
                  : 'flex flex-wrap gap-1'
              }
            >
              {(
                [
                  ['all', t('library.enemy.all'), enemyEntries.length],
                  ['enemy_leader', t('library.enemy.leaders'), enemyLeaderCount],
                  ['enemy_manager', t('library.enemy.managers'), enemyManagers.length],
                ] as const
              ).map(([groupKey, label, count]) => {
                const active = enemyGroupFilter === groupKey;
                return (
                  <button
                    key={groupKey}
                    type="button"
                    data-testid={`${prefix}-enemy-chip-${groupKey}`}
                    onClick={() => {
                      setEnemyGroupFilter(groupKey);
                      if (groupKey !== 'enemy_manager') {
                        setDomainFilter('all');
                      }
                    }}
                    style={
                      active
                        ? {
                            borderColor: ENEMY_ACCENT,
                            backgroundColor: `${ENEMY_ACCENT}1F`,
                            color: '#FCA5A5',
                          }
                        : undefined
                    }
                    className={`rounded text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1 border ${
                      isMobile ? 'min-h-[44px] px-3' : 'px-2 py-1'
                    } ${
                      active
                        ? ''
                        : 'bg-slate-900/80 text-slate-300 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <span>{label}</span>
                    <span className="font-mono-nums opacity-80">{count}</span>
                  </button>
                );
              })}
            </div>

            {enemyGroupFilter === 'enemy_manager' && renderDomainChips(prefix)}
          </div>
        )}
      </div>
    );
  };

  const renderRosterCards = (isMobile = false) => {
    if (filteredRoster.length === 0) {
      return (
        <div className="p-4 text-xs text-slate-400 text-center">
          {t('library.noMatchCharacter')}
        </div>
      );
    }

    const selectEntry = (id: string) => {
      if (sectionTab === 'enemy') {
        setSelectedEnemyId(id);
      } else {
        setSelectedManagerId(id);
      }
      if (isMobile) {
        setMobileShowDetail(true);
      }
    };

    if (isMobile) {
      return (
        <div
          data-testid="library-mobile-grid"
          className="p-2.5 grid grid-cols-2 gap-2.5"
        >
          {filteredRoster.map((entry) => {
            const c = entry.character;
            const badge = getRosterBadgeMeta(c, lang, t('library.enemy.archonChip'));
            const selectedColor = isEnemyTab ? ENEMY_ACCENT : badge.color;
            const isSelected = activeRosterEntry?.id === entry.id;
            const thumbUrls = getRosterThumbFallbackUrls(release, entry);
            const verifiedCount = getVerifiedImagesFromList(release, entry.images).length;
            const subtitle =
              c.group === 'enemy_leader' ? `${c.title} · ${c.doctrine}` : c.title;

            return (
              <button
                key={entry.id}
                type="button"
                data-testid={`library-mobile-roster-card-${entry.id}`}
                onClick={() => selectEntry(entry.id)}
                style={
                  isSelected
                    ? {
                        borderColor: selectedColor,
                        backgroundColor: `${selectedColor}14`,
                      }
                    : undefined
                }
                className={`w-full min-w-0 rounded-lg border overflow-hidden text-left flex flex-col transition-colors cursor-pointer ${
                  isSelected
                    ? 'text-slate-50'
                    : 'border-slate-800/90 bg-slate-900/55 hover:border-slate-700 hover:bg-slate-900/90'
                }`}
              >
                <div className="relative w-full h-[132px] aspect-[3/4] shrink-0 overflow-hidden bg-slate-900">
                  <PilotThumbImage
                    urls={thumbUrls}
                    alt={c.name}
                    code={c.code}
                    accentColor={badge.color}
                    fallbackMode="silhouette"
                    containerClassName="w-full h-full flex items-center justify-center"
                    imgClassName="w-full h-full object-cover object-top"
                  />
                  <span
                    data-testid={`library-mobile-card-count-${entry.id}`}
                    className="absolute top-1.5 right-1.5 z-10 px-1.5 py-0.5 rounded bg-slate-950/85 border border-slate-700/80 font-mono-nums text-[10px] font-medium text-slate-200 pointer-events-none"
                  >
                    {verifiedCount > 0
                      ? t('library.imageCount', { count: verifiedCount })
                      : t('library.noImagesBadge')}
                  </span>
                </div>

                <div className="p-2 space-y-0.5 w-full min-w-0">
                  <div className="flex items-center justify-between gap-1 min-w-0">
                    <span className="font-display text-sm font-bold uppercase tracking-wide text-slate-50 leading-tight truncate min-w-0">
                      {c.name}
                    </span>
                    <span
                      className="px-1.5 py-0.5 rounded border text-[10px] font-semibold whitespace-nowrap shrink-0"
                      style={{
                        color: badge.color,
                        borderColor: `${badge.color}55`,
                        backgroundColor: `${badge.color}14`,
                      }}
                    >
                      {badge.label}
                    </span>
                  </div>

                  <div className="font-mono-nums text-[11px] text-slate-400 truncate">
                    {c.code}
                  </div>

                  <div className="text-[11px] text-slate-300 truncate">
                    {subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      );
    }

    return (
      <div className="p-2.5 space-y-2">
        {filteredRoster.map((entry) => {
          const c = entry.character;
          const badge = getRosterBadgeMeta(c, lang, t('library.enemy.archonChip'));
          const selectedColor = isEnemyTab ? ENEMY_ACCENT : badge.color;
          const isSelected = activeRosterEntry?.id === entry.id;
          const thumbUrls = getRosterThumbFallbackUrls(release, entry);
          const verifiedCount = getVerifiedImagesFromList(release, entry.images).length;
          const subtitle =
            c.group === 'enemy_leader' ? `${c.title} · ${c.doctrine}` : c.title;

          return (
            <button
              key={entry.id}
              type="button"
              data-testid={`library-roster-card-${entry.id}`}
              onClick={() => selectEntry(entry.id)}
              style={
                isSelected
                  ? {
                      borderColor: selectedColor,
                      backgroundColor: `${selectedColor}14`,
                    }
                  : undefined
              }
              className={`w-full p-2.5 rounded-lg border text-left flex items-center gap-3 transition-colors cursor-pointer ${
                isSelected
                  ? 'text-slate-50'
                  : 'border-slate-800/90 bg-slate-900/55 hover:border-slate-700 hover:bg-slate-900/90'
              }`}
            >
              <PilotThumbImage
                urls={thumbUrls}
                alt={c.name}
                code={c.code}
                accentColor={badge.color}
                fallbackMode="silhouette"
                containerClassName="w-14 h-14 shrink-0 rounded-md overflow-hidden border border-slate-700/80 bg-slate-900 flex items-center justify-center"
              />

              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="font-display text-base font-bold uppercase tracking-wide text-slate-50 leading-tight truncate">
                  {c.name}
                </div>
                <div className="text-xs text-slate-300 truncate">{subtitle}</div>
                <div className="font-mono-nums text-[11px] text-slate-400 truncate">
                  {c.code}
                </div>
              </div>

              <div className="shrink-0 flex flex-col items-end justify-between gap-1.5 self-stretch">
                <span
                  className="px-1.5 py-0.5 rounded border text-[11px] font-semibold whitespace-nowrap"
                  style={{
                    color: badge.color,
                    borderColor: `${badge.color}55`,
                    backgroundColor: `${badge.color}14`,
                  }}
                >
                  {badge.label}
                </span>

                <span className="font-mono-nums text-[11px] text-slate-400">
                  {verifiedCount > 0
                    ? t('library.imageCount', { count: verifiedCount })
                    : t('library.noImagesBadge')}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    );
  };

  const renderPilotCards = (isMobile = false) => {
    if (filteredPilots.length === 0) {
      return (
        <div className="p-4 text-xs text-slate-400 text-center">{t('library.noMatch')}</div>
      );
    }

    if (isMobile) {
      return (
        <div
          data-testid="library-mobile-grid"
          className="p-2.5 grid grid-cols-2 gap-2.5"
        >
          {filteredPilots.map((pilot) => {
            const roleCat = getPilotRoleCategory(pilot);
            const roleMeta = getRoleMeta(roleCat, lang, pilot.profile.role);
            const isSelected = activePilot?.pilotId === pilot.pilotId;
            const thumbUrls = getPilotThumbFallbackUrls(release, pilot);
            const verifiedCount = getVerifiedImagesFromList(release, pilot.images).length;
            const code = pilot.persona?.code || pilot.personaCode;

            return (
              <button
                key={pilot.pilotId}
                type="button"
                data-testid={`library-mobile-pilot-card-${pilot.pilotId}`}
                onClick={() => {
                  setSelectedPilotId(pilot.pilotId);
                  setMobileShowDetail(true);
                }}
                style={
                  isSelected
                    ? {
                        borderColor: roleMeta.color,
                        backgroundColor: `${roleMeta.color}14`,
                      }
                    : undefined
                }
                className={`w-full min-w-0 rounded-lg border overflow-hidden text-left flex flex-col transition-colors cursor-pointer ${
                  isSelected
                    ? 'text-slate-50'
                    : 'border-slate-800/90 bg-slate-900/55 hover:border-slate-700 hover:bg-slate-900/90'
                }`}
              >
                <div className="relative w-full h-[132px] aspect-[3/4] shrink-0 overflow-hidden bg-slate-900">
                  <PilotThumbImage
                    urls={thumbUrls}
                    alt={pilot.displayName}
                    code={code}
                    accentColor={roleMeta.color}
                    containerClassName="w-full h-full flex items-center justify-center"
                    imgClassName="w-full h-full object-cover object-top"
                  />
                  <span
                    data-testid={`library-mobile-card-count-${pilot.pilotId}`}
                    className="absolute top-1.5 right-1.5 z-10 px-1.5 py-0.5 rounded bg-slate-950/85 border border-slate-700/80 font-mono-nums text-[10px] font-medium text-slate-200 pointer-events-none"
                  >
                    {t('library.imageCount', { count: verifiedCount })}
                  </span>
                </div>

                <div className="p-2 space-y-0.5 w-full min-w-0">
                  <div
                    data-testid={`library-mobile-card-row1-${pilot.pilotId}`}
                    className="flex items-center justify-between gap-1 min-w-0"
                  >
                    <span
                      data-testid={`library-mobile-card-name-${pilot.pilotId}`}
                      className="font-display text-sm font-bold uppercase tracking-wide text-slate-50 leading-tight truncate min-w-0"
                    >
                      {pilot.displayName}
                    </span>
                    <span
                      data-testid={`library-mobile-card-class-${pilot.pilotId}`}
                      className="px-1.5 py-0.5 rounded border text-[10px] font-semibold whitespace-nowrap shrink-0"
                      style={{
                        color: roleMeta.color,
                        borderColor: `${roleMeta.color}55`,
                        backgroundColor: `${roleMeta.color}14`,
                      }}
                    >
                      {roleMeta.label}
                    </span>
                  </div>

                  <div className="font-mono-nums text-[11px] text-slate-400 truncate">
                    {pilot.fullName || pilot.pilotId}
                  </div>

                  <div className="text-[11px] text-slate-300 truncate">
                    {pilot.profile.role || roleMeta.label}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      );
    }

    return (
      <div className="p-2.5 space-y-2">
        {filteredPilots.map((pilot) => {
          const roleCat = getPilotRoleCategory(pilot);
          const roleMeta = getRoleMeta(roleCat, lang, pilot.profile.role);
          const isSelected = activePilot?.pilotId === pilot.pilotId;
          const thumbUrls = getPilotThumbFallbackUrls(release, pilot);
          const verifiedCount = getVerifiedImagesFromList(release, pilot.images).length;
          const hasStory =
            pilot.storyAvailable || Boolean(pilot.story && pilot.story.chapters.length > 0);
          const code = pilot.persona?.code || pilot.personaCode;

          return (
            <button
              key={pilot.pilotId}
              type="button"
              data-testid={`library-pilot-card-${pilot.pilotId}`}
              onClick={() => {
                setSelectedPilotId(pilot.pilotId);
              }}
              style={
                isSelected
                  ? {
                      borderColor: roleMeta.color,
                      backgroundColor: `${roleMeta.color}14`,
                    }
                  : undefined
              }
              className={`w-full p-2.5 rounded-lg border text-left flex items-center gap-3 transition-colors cursor-pointer ${
                isSelected
                  ? 'text-slate-50'
                  : 'border-slate-800/90 bg-slate-900/55 hover:border-slate-700 hover:bg-slate-900/90'
              }`}
            >
              <PilotThumbImage
                urls={thumbUrls}
                alt={pilot.displayName}
                code={code}
                accentColor={roleMeta.color}
                containerClassName="w-14 h-14 shrink-0 rounded-md overflow-hidden border border-slate-700/80 bg-slate-900 flex items-center justify-center"
              />

              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="font-display text-lg font-bold uppercase tracking-wide text-slate-50 leading-tight truncate">
                  {pilot.displayName}
                </div>
                <div className="text-xs text-slate-300 truncate">
                  {pilot.profile.role || roleMeta.label}
                </div>
                <div className="font-mono-nums text-[11px] text-slate-400 truncate">
                  {pilot.fullName || pilot.pilotId}
                </div>
              </div>

              <div className="shrink-0 flex flex-col items-end justify-between gap-1.5 self-stretch">
                <span
                  className="px-1.5 py-0.5 rounded border text-[11px] font-semibold whitespace-nowrap"
                  style={{
                    color: roleMeta.color,
                    borderColor: `${roleMeta.color}55`,
                    backgroundColor: `${roleMeta.color}14`,
                  }}
                >
                  {roleMeta.label}
                </span>

                <div className="flex items-center gap-1.5 font-mono-nums text-[11px] text-slate-400">
                  <span>{t('library.imageCount', { count: verifiedCount })}</span>
                  {hasStory && (
                    <span className="px-1 py-0.5 rounded border border-amber-400/40 bg-amber-500/15 text-[10px] font-semibold text-amber-300">
                      {t('library.storyBadge')}
                    </span>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    );
  };

  const renderEmptyStage = (compact = false, fallbackName = '') => {
    if (sectionTab !== 'pilots' && (activeRosterEntry || fallbackName)) {
      return (
        <div
          data-testid={compact ? 'library-mobile-no-image' : 'library-no-image'}
          className="w-full h-full flex flex-col items-center justify-center gap-3 text-center p-6 bg-gradient-to-b from-slate-900/75 via-slate-950 to-[#060910]"
        >
          <div className="w-24 h-24 rounded-full border border-slate-800/80 bg-slate-900/80 flex items-center justify-center">
            <NeutralSilhouetteIcon className="w-14 h-14 text-slate-500/80" />
          </div>
          <span
            className={`font-display ${compact ? 'text-2xl' : 'text-3xl'} font-bold tracking-wider uppercase text-slate-200`}
          >
            {activeRosterEntry?.name ?? fallbackName}
          </span>
          <span className="text-xs text-slate-400">
            {t('library.noImagesSoon')}
          </span>
        </div>
      );
    }

    return (
      <div
        data-testid={compact ? 'library-mobile-no-image' : 'library-no-image'}
        className="flex flex-col items-center justify-center gap-2 text-center p-6"
      >
        <span
          className={`font-display ${compact ? 'text-3xl' : 'text-4xl'} font-bold tracking-wider uppercase`}
          style={{ color: activeRoleMeta.color }}
        >
          {activePilot?.displayName ?? '—'}
        </span>
        <span className="text-xs text-slate-400">{t('library.noImages')}</span>
      </div>
    );
  };

  const renderCenterViewer = (fallbackName = '') => {
    const quote =
      sectionTab === 'pilots'
        ? (activePilot?.profile.characterQuote ?? '')
        : (activeRosterEntry?.character.quote ?? '');
    const counterLabel = activeImageItem
      ? `${activeImageItem.image.category || 'image'} · ${activeImageIndex + 1} / ${filteredImages.length}`
      : `0 / 0`;

    return (
      <section className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden bg-[#060910]">
        {/* Stage */}
        <div className="relative flex-1 min-h-[260px] lg:min-h-0 overflow-hidden flex items-center justify-center bg-slate-950">
          {activeImageItem && !stageImageBroken ? (
            <>
              <img
                src={activeImageItem.fullUrl}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-45 pointer-events-none select-none"
              />
              <div className="absolute inset-0 bg-slate-950/35 pointer-events-none" />
              <img
                src={activeImageItem.fullUrl}
                alt={`${activeDisplayName || 'Character'} ${activeImageItem.image.assetId}`}
                referrerPolicy="no-referrer"
                onError={() => setStageBrokenUrl(activeImageItem.fullUrl)}
                onDoubleClick={() => setFullscreenOpen(true)}
                style={{ transform: `scale(${zoomScale})` }}
                className="relative z-10 max-w-full max-h-full object-contain transition-transform duration-150 select-none cursor-zoom-in"
                data-testid="library-stage-image"
              />
            </>
          ) : (
            renderEmptyStage(false, fallbackName)
          )}

          {/* Top-left counter chip + auto-slide controls */}
          <div className="absolute top-3 left-3 z-20 flex items-center gap-1.5 flex-wrap max-w-[calc(100%-160px)]">
            <div
              data-testid="library-image-counter"
              className="px-2.5 py-1 rounded bg-slate-950/80 border border-slate-700/80 font-mono-nums text-xs text-slate-200 whitespace-nowrap"
            >
              {counterLabel}
            </div>
            {filteredImages.length > 0 && (
              <>
                <button
                  type="button"
                  data-testid="library-autoslide-toggle"
                  aria-pressed={autoSlideEnabled}
                  aria-label={
                    autoSlideEnabled
                      ? t('library.autoSlide.pause')
                      : t('library.autoSlide.play')
                  }
                  title={
                    autoSlideEnabled
                      ? t('library.autoSlide.pause')
                      : t('library.autoSlide.play')
                  }
                  onClick={handleToggleAutoSlide}
                  className={`h-7 px-2 rounded border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
                    autoSlideEnabled
                      ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                      : 'border-slate-700/80 bg-slate-950/80 text-slate-300 hover:bg-slate-900'
                  }`}
                >
                  {autoSlideEnabled ? (
                    <Pause className="w-3 h-3 shrink-0" />
                  ) : (
                    <Play className="w-3 h-3 shrink-0" />
                  )}
                  <span>
                    {autoSlideEnabled
                      ? t('library.autoSlide.on')
                      : t('library.autoSlide.off')}
                  </span>
                </button>
                <select
                  data-testid="library-autoslide-interval"
                  aria-label={t('library.viewer.intervalAria')}
                  value={autoSlideInterval}
                  onChange={(e) => {
                    const val = Number(e.target.value) as ViewerIntervalSec;
                    if (!VIEWER_INTERVAL_OPTIONS.includes(val)) return;
                    handleChangeSlideInterval(val);
                  }}
                  className="h-7 px-1.5 rounded border border-slate-700/80 bg-slate-950/85 text-slate-200 font-mono-nums text-[11px] cursor-pointer"
                >
                  {VIEWER_INTERVAL_OPTIONS.map((sec) => (
                    <option key={sec} value={sec}>
                      {t('library.viewer.intervalSec', { sec })}
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>

          {/* Top-right zoom & fullscreen controls */}
          <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
            <button
              type="button"
              aria-label={t('library.zoomOut')}
              title={t('library.zoomOut')}
              disabled={zoomIdx <= 0}
              onClick={() => setZoomIdx((i) => Math.max(0, i - 1))}
              className="h-8 w-8 rounded border border-slate-700/80 bg-slate-950/85 text-slate-200 hover:bg-slate-800 disabled:opacity-40 flex items-center justify-center cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label={t('library.zoomIn')}
              title={t('library.zoomIn')}
              disabled={zoomIdx >= ZOOM_STEPS.length - 1}
              onClick={() => setZoomIdx((i) => Math.min(ZOOM_STEPS.length - 1, i + 1))}
              className="h-8 w-8 rounded border border-slate-700/80 bg-slate-950/85 text-slate-200 hover:bg-slate-800 disabled:opacity-40 flex items-center justify-center cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              data-testid="library-fullscreen-btn"
              disabled={!activeImageItem}
              onClick={() => {
                if (activeImageItem) setFullscreenOpen(true);
              }}
              className="h-8 px-2.5 rounded border border-slate-700/80 bg-slate-950/85 hover:bg-slate-800 disabled:opacity-40 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>{t('library.fullscreen')}</span>
            </button>
          </div>

          {/* Left / Right stage arrows */}
          {filteredImages.length > 1 && (
            <>
              <button
                type="button"
                aria-label={t('library.prevImage')}
                data-testid="library-prev-image"
                onClick={() => stepImage(-1)}
                className="absolute left-3 top-1/2 -translate-y-1/2 z-20 h-9 w-9 rounded-full border border-slate-700/80 bg-slate-950/80 hover:bg-slate-800 text-slate-100 flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                aria-label={t('library.nextImage')}
                data-testid="library-next-image"
                onClick={() => stepImage(1)}
                className="absolute right-3 top-1/2 -translate-y-1/2 z-20 h-9 w-9 rounded-full border border-slate-700/80 bg-slate-950/80 hover:bg-slate-800 text-slate-100 flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}

          {/* Bottom quote overlay */}
          {quote && (
            <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-5 pt-10 pb-3 pointer-events-none">
              <p className="text-sm italic text-slate-100/95 text-center max-w-2xl mx-auto">
                “{quote}”
              </p>
            </div>
          )}
        </div>
      </section>
    );
  };

  const renderMobileDetail = () => {
    if (sectionTab === 'pilots' && !activePilot) return null;
    if (sectionTab !== 'pilots' && !activeRosterEntry) return null;

    const galleryCount = verifiedImages.length;

    if (sectionTab !== 'pilots' && activeRosterEntry) {
      const c = activeRosterEntry.character;
      const badge = getRosterBadgeMeta(c, lang, t('library.enemy.archonChip'));
      const activeDetailTab = rightTab === 'gallery' ? 'gallery' : 'overview';

      return (
        <div data-testid="library-mobile-detail" className="flex flex-col">
          <div className="px-3 py-2 border-b border-slate-800/80 bg-[#090D15] flex items-center justify-between gap-2">
            <button
              type="button"
              data-testid="library-mobile-back"
              onClick={() => setMobileShowDetail(false)}
              className="min-h-[44px] min-w-[44px] px-3 rounded-lg border border-slate-700/80 bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4 shrink-0" />
              <span>{t('library.backToList')}</span>
            </button>

            {filteredImages.length > 0 && (
              <span className="font-mono-nums text-xs text-slate-400">
                {activeImageIndex + 1} / {filteredImages.length}
              </span>
            )}
          </div>

          <div
            data-testid="library-mobile-stage"
            role={activeImageItem ? 'button' : undefined}
            tabIndex={activeImageItem ? 0 : undefined}
            aria-label={activeImageItem ? t('library.fullscreen') : undefined}
            onClick={() => {
              if (!activeImageItem) return;
              if (Date.now() - mobileLastSwipeAtRef.current < 300) return;
              setFullscreenOpen(true);
            }}
            onKeyDown={(e) => {
              if (!activeImageItem) return;
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setFullscreenOpen(true);
              }
            }}
            onTouchStart={(e) => {
              if (e.touches.length === 1) {
                mobileSwipeStartRef.current = {
                  x: e.touches[0].clientX,
                  y: e.touches[0].clientY,
                };
              }
            }}
            onTouchEnd={(e) => {
              const start = mobileSwipeStartRef.current;
              mobileSwipeStartRef.current = null;
              if (!start || e.changedTouches.length === 0) return;
              const dx = e.changedTouches[0].clientX - start.x;
              const dy = e.changedTouches[0].clientY - start.y;
              if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy)) {
                mobileLastSwipeAtRef.current = Date.now();
                stepImage(dx < 0 ? 1 : -1);
              }
            }}
            className={`relative w-full h-[45vh] min-h-[240px] max-h-[420px] overflow-hidden flex items-center justify-center bg-slate-950 select-none ${
              activeImageItem ? 'cursor-pointer' : ''
            }`}
          >
            {activeImageItem && !stageImageBroken ? (
              <>
                <img
                  src={activeImageItem.fullUrl}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-45 pointer-events-none select-none"
                />
                <div className="absolute inset-0 bg-slate-950/35 pointer-events-none" />
                <img
                  src={activeImageItem.fullUrl}
                  alt={`${c.name} ${activeImageItem.image.assetId}`}
                  referrerPolicy="no-referrer"
                  onError={() => setStageBrokenUrl(activeImageItem.fullUrl)}
                  data-testid="library-mobile-stage-image"
                  className="relative z-10 max-w-full max-h-full object-contain select-none"
                />
              </>
            ) : (
              renderEmptyStage(true)
            )}
          </div>

          {filteredImages.length > 1 && (
            <div
              data-testid="library-mobile-dots"
              className="flex items-center justify-center gap-0.5 overflow-x-auto max-w-full px-3 bg-[#060910] border-b border-slate-800/60"
            >
              {filteredImages.map((item, idx) => {
                const isCurrent = idx === activeImageIndex;
                return (
                  <button
                    key={item.image.assetId}
                    type="button"
                    data-testid={`library-mobile-dot-${idx}`}
                    aria-label={`${c.name} ${idx + 1}/${filteredImages.length}`}
                    aria-pressed={isCurrent}
                    onClick={() => {
                      setActiveImageAssetId(item.image.assetId);
                      setZoomIdx(0);
                      setStageBrokenUrl(null);
                      setSlideResetTick((n) => n + 1);
                    }}
                    className="min-h-[44px] min-w-[44px] shrink-0 flex items-center justify-center cursor-pointer"
                  >
                    <span
                      className={`rounded-full transition-all ${
                        isCurrent ? 'w-5 h-2 bg-amber-400' : 'w-2 h-2 bg-slate-600'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          )}

          <div className="px-4 pt-3.5 pb-3 border-b border-slate-800/80 bg-[#090D15]/90 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                className="px-2 py-0.5 rounded border font-semibold"
                style={{
                  color: badge.color,
                  borderColor: `${badge.color}55`,
                  backgroundColor: `${badge.color}14`,
                }}
              >
                {badge.label}
              </span>
              <span className="font-mono-nums text-slate-400">{c.code}</span>
            </div>

            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-50 leading-tight">
              {c.name}
            </h2>

            <div className="text-xs text-slate-300">
              {c.group === 'enemy_leader'
                ? t('library.leader.doctrineLabel', { doctrine: c.doctrine })
                : c.title}
            </div>
          </div>

          <div
            data-testid="library-mobile-sticky-tabs"
            className="sticky top-0 z-20 bg-[#090D15]/95 backdrop-blur-sm border-b border-slate-800/90 px-3 py-1.5 flex items-center gap-1"
          >
            <button data-tone="see"
              type="button"
              data-testid="library-mobile-tab-overview"
              onClick={() => setRightTab('overview')}
              style={
                activeDetailTab === 'overview' && isEnemyTab
                  ? {
                      borderBottom: `2px solid ${ENEMY_ACCENT}`,
                      backgroundColor: `${ENEMY_ACCENT}1A`,
                      color: '#FCA5A5',
                    }
                  : undefined
              }
              className={`flex-1 min-w-0 min-h-[44px] px-2 rounded-md text-xs font-semibold whitespace-nowrap truncate cursor-pointer transition-colors ${
                activeDetailTab === 'overview'
                  ? isEnemyTab
                    ? ''
                    : 'bg-amber-500/20 text-amber-200 border border-amber-400/50'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            ><BtnIcon n="see" />
              {t('library.roster.tabProfile')}
            </button>
            <button data-tone="see"
              type="button"
              data-testid="library-mobile-tab-gallery"
              onClick={() => setRightTab('gallery')}
              style={
                activeDetailTab === 'gallery' && isEnemyTab
                  ? {
                      borderBottom: `2px solid ${ENEMY_ACCENT}`,
                      backgroundColor: `${ENEMY_ACCENT}1A`,
                      color: '#FCA5A5',
                    }
                  : undefined
              }
              className={`flex-1 min-w-0 min-h-[44px] px-2 rounded-md text-xs font-medium whitespace-nowrap truncate cursor-pointer transition-colors ${
                activeDetailTab === 'gallery'
                  ? isEnemyTab
                    ? ''
                    : 'bg-amber-500/20 text-amber-200 border border-amber-400/50'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            ><BtnIcon n="see" />
              {t('library.tab.gallery', { count: galleryCount })}
            </button>
          </div>

          <div className="px-4 py-4 bg-[#090D15]/90">
            {activeDetailTab === 'gallery' ? (
              <PilotGalleryTab
                release={release}
                images={verifiedImages}
                activeAssetId={activeImageItem?.image.assetId ?? null}
                isMobile={true}
                emptyText={t('library.noImagesSoon')}
                accentColor={isEnemyTab ? ENEMY_ACCENT : undefined}
                onSelectImage={(assetId) => {
                  const stillVisible =
                    categoryFilter === 'all' ||
                    verifiedImages.some(
                      (item) =>
                        item.image.assetId === assetId &&
                        (item.image.category || 'other') === categoryFilter,
                    );
                  if (!stillVisible) setCategoryFilter('all');
                  setActiveImageAssetId(assetId);
                  setZoomIdx(0);
                  setStageBrokenUrl(null);
                  setSlideResetTick((n) => n + 1);
                }}
              />
            ) : (
              <RosterOverviewTab
                character={c}
                onSelectMirror={handleSelectMirror}
              />
            )}
          </div>
        </div>
      );
    }

    if (!activePilot) return null;
    const personaCode = activePilot.persona?.code || activePilot.personaCode;
    const callsign = activePilot.persona?.callsign;
    const storyCount = activePilot.story?.chapters.length ?? 0;

    return (
      <div data-testid="library-mobile-detail" className="flex flex-col">
        <div className="px-3 py-2 border-b border-slate-800/80 bg-[#090D15] flex items-center justify-between gap-2">
          <button
            type="button"
            data-testid="library-mobile-back"
            onClick={() => setMobileShowDetail(false)}
            className="min-h-[44px] min-w-[44px] px-3 rounded-lg border border-slate-700/80 bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4 shrink-0" />
            <span>{t('library.backToList')}</span>
          </button>

          {filteredImages.length > 0 && (
            <span className="font-mono-nums text-xs text-slate-400">
              {activeImageIndex + 1} / {filteredImages.length}
            </span>
          )}
        </div>

        <div
          data-testid="library-mobile-stage"
          role={activeImageItem ? 'button' : undefined}
          tabIndex={activeImageItem ? 0 : undefined}
          aria-label={activeImageItem ? t('library.fullscreen') : undefined}
          onClick={() => {
            if (!activeImageItem) return;
            if (Date.now() - mobileLastSwipeAtRef.current < 300) return;
            setFullscreenOpen(true);
          }}
          onKeyDown={(e) => {
            if (!activeImageItem) return;
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setFullscreenOpen(true);
            }
          }}
          onTouchStart={(e) => {
            if (e.touches.length === 1) {
              mobileSwipeStartRef.current = {
                x: e.touches[0].clientX,
                y: e.touches[0].clientY,
              };
            }
          }}
          onTouchEnd={(e) => {
            const start = mobileSwipeStartRef.current;
            mobileSwipeStartRef.current = null;
            if (!start || e.changedTouches.length === 0) return;
            const dx = e.changedTouches[0].clientX - start.x;
            const dy = e.changedTouches[0].clientY - start.y;
            if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy)) {
              mobileLastSwipeAtRef.current = Date.now();
              stepImage(dx < 0 ? 1 : -1);
            }
          }}
          className="relative w-full h-[45vh] min-h-[240px] max-h-[420px] overflow-hidden flex items-center justify-center bg-slate-950 select-none cursor-pointer"
        >
          {activeImageItem && !stageImageBroken ? (
            <>
              <img
                src={activeImageItem.fullUrl}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-45 pointer-events-none select-none"
              />
              <div className="absolute inset-0 bg-slate-950/35 pointer-events-none" />
              <img
                src={activeImageItem.fullUrl}
                alt={`${activePilot.displayName} ${activeImageItem.image.assetId}`}
                referrerPolicy="no-referrer"
                onError={() => setStageBrokenUrl(activeImageItem.fullUrl)}
                data-testid="library-mobile-stage-image"
                className="relative z-10 max-w-full max-h-full object-contain select-none"
              />
            </>
          ) : (
            <div
              data-testid="library-mobile-no-image"
              className="flex flex-col items-center justify-center gap-2 text-center p-6"
            >
              <span
                className="font-display text-3xl font-bold tracking-wider uppercase"
                style={{ color: activeRoleMeta.color }}
              >
                {activePilot.displayName}
              </span>
              <span className="text-xs text-slate-400">{t('library.noImages')}</span>
            </div>
          )}
        </div>

        {filteredImages.length > 1 && (
          <div
            data-testid="library-mobile-dots"
            className="flex items-center justify-center gap-0.5 overflow-x-auto max-w-full px-3 bg-[#060910] border-b border-slate-800/60"
          >
            {filteredImages.map((item, idx) => {
              const isCurrent = idx === activeImageIndex;
              return (
                <button
                  key={item.image.assetId}
                  type="button"
                  data-testid={`library-mobile-dot-${idx}`}
                  aria-label={`${activePilot.displayName} ${idx + 1}/${filteredImages.length}`}
                  aria-pressed={isCurrent}
                  onClick={() => {
                    setActiveImageAssetId(item.image.assetId);
                    setZoomIdx(0);
                    setStageBrokenUrl(null);
                    setSlideResetTick((n) => n + 1);
                  }}
                  className="min-h-[44px] min-w-[44px] shrink-0 flex items-center justify-center cursor-pointer"
                >
                  <span
                    className={`rounded-full transition-all ${
                      isCurrent ? 'w-5 h-2 bg-amber-400' : 'w-2 h-2 bg-slate-600'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        )}

        <div className="px-4 pt-3.5 pb-3 border-b border-slate-800/80 bg-[#090D15]/90 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className="px-2 py-0.5 rounded border font-semibold"
              style={{
                color: activeRoleMeta.color,
                borderColor: `${activeRoleMeta.color}55`,
                backgroundColor: `${activeRoleMeta.color}14`,
              }}
            >
              {activeRoleMeta.label}
            </span>
            {personaCode && (
              <span className="font-mono-nums text-slate-400">
                {t('library.personaCode', { code: personaCode })}
              </span>
            )}
          </div>

          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-50 leading-tight">
              {activePilot.displayName}
            </h2>
            <div className="mt-0.5 font-mono-nums text-xs text-slate-400">
              {activePilot.fullName}
            </div>
          </div>

          <div className="text-xs text-slate-300 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span>{activePilot.profile.role || activeRoleMeta.label}</span>
            {callsign && (
              <>
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
                <span>{t('library.callsignLabel', { callsign })}</span>
              </>
            )}
          </div>
        </div>

        <div
          data-testid="library-mobile-sticky-tabs"
          className="sticky top-0 z-20 bg-[#090D15]/95 backdrop-blur-sm border-b border-slate-800/90 px-3 py-1.5 flex items-center gap-1"
        >
          <button
            type="button"
            data-testid="library-mobile-tab-overview"
            onClick={() => setRightTab('overview')}
            className={`flex-1 min-w-0 min-h-[44px] px-2 rounded-md text-xs font-semibold whitespace-nowrap truncate cursor-pointer transition-colors ${
              rightTab === 'overview'
                ? 'bg-amber-500/20 text-amber-200 border border-amber-400/50'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            {t('library.tab.overview')}
          </button>
          <button data-tone="see"
            type="button"
            data-testid="library-mobile-tab-story"
            onClick={() => setRightTab('story')}
            className={`flex-1 min-w-0 min-h-[44px] px-2 rounded-md text-xs font-medium whitespace-nowrap truncate cursor-pointer transition-colors ${
              rightTab === 'story'
                ? 'bg-amber-500/20 text-amber-200 border border-amber-400/50'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          ><BtnIcon n="see" />
            {t('library.tab.story', { count: storyCount })}
          </button>
          <button data-tone="see"
            type="button"
            data-testid="library-mobile-tab-gallery"
            onClick={() => setRightTab('gallery')}
            className={`flex-1 min-w-0 min-h-[44px] px-2 rounded-md text-xs font-medium whitespace-nowrap truncate cursor-pointer transition-colors ${
              rightTab === 'gallery'
                ? 'bg-amber-500/20 text-amber-200 border border-amber-400/50'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          ><BtnIcon n="see" />
            {t('library.tab.gallery', { count: galleryCount })}
          </button>
        </div>

        <div className="px-4 py-4 bg-[#090D15]/90">
          {rightTab === 'overview' ? (
            <PilotOverviewTab pilot={activePilot} roleLabel={activeRoleMeta.label} />
          ) : rightTab === 'story' ? (
            <PilotStoryTab
              pilot={activePilot}
              emptyStateText={library?.storyEmptyState}
              chapterStats={chapterStatsByPilot[activePilot.pilotId]}
              progressVersion={storyProgressVersion}
              isMobile={true}
              onOpenChapter={(chNum) => setReaderChapterNumber(chNum)}
            />
          ) : (
            <PilotGalleryTab
              release={release}
              images={verifiedImages}
              activeAssetId={activeImageItem?.image.assetId ?? null}
              isMobile={true}
              onSelectImage={(assetId) => {
                const stillVisible =
                  categoryFilter === 'all' ||
                  verifiedImages.some(
                    (item) =>
                      item.image.assetId === assetId &&
                      (item.image.category || 'other') === categoryFilter,
                  );
                if (!stillVisible) setCategoryFilter('all');
                setActiveImageAssetId(assetId);
                setZoomIdx(0);
                setStageBrokenUrl(null);
                setSlideResetTick((n) => n + 1);
              }}
            />
          )}
        </div>
      </div>
    );
  };

  const renderRightDetail = (isMobile = false) => {
    const galleryCount = verifiedImages.length;

    if (sectionTab !== 'pilots') {
      if (!activeRosterEntry) return null;
      const c = activeRosterEntry.character;
      const badge = getRosterBadgeMeta(c, lang, t('library.enemy.archonChip'));
      const activeDetailTab = rightTab === 'gallery' ? 'gallery' : 'overview';

      return (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="shrink-0 px-5 pt-4 pb-3 border-b border-slate-800/80 space-y-2">
            <div className="flex items-center gap-2 text-xs">
              <span
                className="px-2 py-0.5 rounded border font-semibold"
                style={{
                  color: badge.color,
                  borderColor: `${badge.color}55`,
                  backgroundColor: `${badge.color}14`,
                }}
              >
                {badge.label}
              </span>
              <span className="font-mono-nums text-slate-400">{c.code}</span>
            </div>

            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-50 leading-none">
              {c.name}
            </h2>

            <div className="text-xs text-slate-300">
              {c.group === 'enemy_leader'
                ? t('library.leader.doctrineLabel', { doctrine: c.doctrine })
                : c.title}
            </div>

            <div className="flex items-center gap-1 pt-2 border-t border-slate-800/70">
              <button data-tone="see"
                type="button"
                data-testid={isMobile ? 'library-mobile-tab-overview' : 'library-tab-overview'}
                onClick={() => setRightTab('overview')}
                style={
                  activeDetailTab === 'overview' && isEnemyTab
                    ? {
                        borderBottom: `2px solid ${ENEMY_ACCENT}`,
                        backgroundColor: `${ENEMY_ACCENT}1A`,
                        color: '#FCA5A5',
                      }
                    : undefined
                }
                className={`px-3 py-1.5 rounded text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  activeDetailTab === 'overview'
                    ? isEnemyTab
                      ? ''
                      : 'bg-amber-500/20 text-amber-200 border border-amber-400/50'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              ><BtnIcon n="see" gap />
                {t('library.roster.tabProfile')}
              </button>
              <button data-tone="see"
                type="button"
                data-testid={isMobile ? 'library-mobile-tab-gallery' : 'library-tab-gallery'}
                onClick={() => setRightTab('gallery')}
                style={
                  activeDetailTab === 'gallery' && isEnemyTab
                    ? {
                        borderBottom: `2px solid ${ENEMY_ACCENT}`,
                        backgroundColor: `${ENEMY_ACCENT}1A`,
                        color: '#FCA5A5',
                      }
                    : undefined
                }
                className={`px-3 py-1.5 rounded text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  activeDetailTab === 'gallery'
                    ? isEnemyTab
                      ? ''
                      : 'bg-amber-500/20 text-amber-200 border border-amber-400/50'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              ><BtnIcon n="see" gap />
                {t('library.tab.gallery', { count: galleryCount })}
              </button>
            </div>
          </div>

          <div
            className={
              isMobile
                ? 'px-4 py-4'
                : 'flex-1 min-h-0 overflow-y-auto px-5 py-4'
            }
          >
            {activeDetailTab === 'gallery' ? (
              <PilotGalleryTab
                release={release}
                images={verifiedImages}
                activeAssetId={activeImageItem?.image.assetId ?? null}
                isMobile={isMobile}
                emptyText={t('library.noImagesSoon')}
                accentColor={isEnemyTab ? ENEMY_ACCENT : undefined}
                onSelectImage={(assetId) => {
                  const stillVisible =
                    categoryFilter === 'all' ||
                    verifiedImages.some(
                      (item) =>
                        item.image.assetId === assetId &&
                        (item.image.category || 'other') === categoryFilter,
                    );
                  if (!stillVisible) setCategoryFilter('all');
                  setActiveImageAssetId(assetId);
                  setZoomIdx(0);
                  setStageBrokenUrl(null);
                  setSlideResetTick((n) => n + 1);
                }}
              />
            ) : (
              <RosterOverviewTab
                character={c}
                onSelectMirror={handleSelectMirror}
              />
            )}
          </div>
        </div>
      );
    }

    if (!activePilot) return null;
    const personaCode = activePilot.persona?.code || activePilot.personaCode;
    const callsign = activePilot.persona?.callsign;
    const storyCount = activePilot.story?.chapters.length ?? 0;

    return (
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <div className="shrink-0 px-5 pt-4 pb-3 border-b border-slate-800/80 space-y-2">
          <div className="flex items-center gap-2 text-xs">
            <span
              className="px-2 py-0.5 rounded border font-semibold"
              style={{
                color: activeRoleMeta.color,
                borderColor: `${activeRoleMeta.color}55`,
                backgroundColor: `${activeRoleMeta.color}14`,
              }}
            >
              {activeRoleMeta.label}
            </span>
            {personaCode && (
              <span className="font-mono-nums text-slate-400">
                {t('library.personaCode', { code: personaCode })}
              </span>
            )}
          </div>

          <div>
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-50 leading-none">
              {activePilot.displayName}
            </h2>
            <div className="mt-1 font-mono-nums text-xs text-slate-400">
              {activePilot.fullName}
            </div>
          </div>

          <div className="text-xs text-slate-300 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span>{activePilot.profile.role || activeRoleMeta.label}</span>
            {callsign && (
              <>
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
                <span>{t('library.callsignLabel', { callsign })}</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1 pt-2 border-t border-slate-800/70">
            <button
              type="button"
              data-testid={isMobile ? 'library-mobile-tab-overview' : 'library-tab-overview'}
              onClick={() => setRightTab('overview')}
              className={`px-3 py-1.5 rounded text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                rightTab === 'overview'
                  ? 'bg-amber-500/20 text-amber-200 border border-amber-400/50'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              {t('library.tab.overview')}
            </button>
            <button data-tone="see"
              type="button"
              data-testid={isMobile ? 'library-mobile-tab-story' : 'library-tab-story'}
              onClick={() => setRightTab('story')}
              className={`px-3 py-1.5 rounded text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                rightTab === 'story'
                  ? 'bg-amber-500/20 text-amber-200 border border-amber-400/50'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            ><BtnIcon n="see" gap />
              {t('library.tab.story', { count: storyCount })}
            </button>
            <button data-tone="see"
              type="button"
              data-testid={isMobile ? 'library-mobile-tab-gallery' : 'library-tab-gallery'}
              onClick={() => setRightTab('gallery')}
              className={`px-3 py-1.5 rounded text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                rightTab === 'gallery'
                  ? 'bg-amber-500/20 text-amber-200 border border-amber-400/50'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            ><BtnIcon n="see" gap />
              {t('library.tab.gallery', { count: galleryCount })}
            </button>
          </div>
        </div>

        <div
          className={
            isMobile
              ? 'px-4 py-4'
              : 'flex-1 min-h-0 overflow-y-auto px-5 py-4'
          }
        >
          {rightTab === 'overview' ? (
            <PilotOverviewTab pilot={activePilot} roleLabel={activeRoleMeta.label} />
          ) : rightTab === 'story' ? (
            <PilotStoryTab
              pilot={activePilot}
              emptyStateText={library?.storyEmptyState}
              chapterStats={chapterStatsByPilot[activePilot.pilotId]}
              progressVersion={storyProgressVersion}
              isMobile={isMobile}
              onOpenChapter={(chNum) => setReaderChapterNumber(chNum)}
            />
          ) : (
            <PilotGalleryTab
              release={release}
              images={verifiedImages}
              activeAssetId={activeImageItem?.image.assetId ?? null}
              isMobile={isMobile}
              onSelectImage={(assetId) => {
                const stillVisible =
                  categoryFilter === 'all' ||
                  verifiedImages.some(
                    (item) =>
                      item.image.assetId === assetId &&
                      (item.image.category || 'other') === categoryFilter,
                  );
                if (!stillVisible) {
                  setCategoryFilter('all');
                }
                setActiveImageAssetId(assetId);
                setZoomIdx(0);
                setStageBrokenUrl(null);
                setSlideResetTick((n) => n + 1);
              }}
            />
          )}
        </div>
      </div>
    );
  };

  if (status === 'loading' && !library && sectionTab !== 'admirals') {
    return (
      <div
        data-testid="library-loading"
        className="flex-1 min-h-0 flex flex-col overflow-hidden bg-[#060910]"
        aria-label={t('library.loading')}
      >
        {renderHeader()}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[316px_1fr_500px] gap-px bg-slate-800/60">
          <div className="bg-[#090D15] p-3 space-y-2.5">
            <div className="h-9 rounded bg-slate-800/70 animate-pulse" />
            <div className="h-16 rounded bg-slate-800/60 animate-pulse" />
            <div className="h-16 rounded bg-slate-800/60 animate-pulse" />
            <div className="h-16 rounded bg-slate-800/60 animate-pulse" />
          </div>
          <div className="bg-[#060910] p-6 flex items-center justify-center">
            <div className="w-full h-64 lg:h-full rounded-lg bg-slate-900/70 animate-pulse" />
          </div>
          <div className="bg-[#090D15] p-5 space-y-4">
            <div className="h-8 w-44 rounded bg-slate-800/70 animate-pulse" />
            <div className="h-20 rounded bg-slate-800/60 animate-pulse" />
            <div className="h-32 rounded bg-slate-800/60 animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (status === 'error' && !library && sectionTab !== 'admirals') {
    return (
      <div
        data-testid="library-error"
        className="flex-1 min-h-0 flex flex-col overflow-hidden bg-[#060910]"
      >
        {renderHeader()}
        <div className="flex-1 min-h-0 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-xl border border-rose-500/40 bg-slate-900/90 p-5 text-center space-y-3">
            <p className="text-sm font-semibold text-rose-300">
              {t('library.errorTitle')}
            </p>
            {error && (
              <p className="font-mono-nums text-xs text-slate-400 break-words">
                {error}
              </p>
            )}
            <button
              type="button"
              data-testid="library-retry-btn"
              onClick={() => {
                void reload();
              }}
              className="h-9 px-4 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer transition-colors"
            >
              {t('library.retry')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleToggleAutoSlide = () => {
    const next = !autoSlideEnabled;
    setAutoSlideEnabled(next);
    writeViewerPrefs({
      ...readViewerPrefs(),
      autoSlide: next,
      intervalSec: autoSlideInterval,
    });
  };

  const handleChangeSlideInterval = (val: ViewerIntervalSec) => {
    setAutoSlideInterval(val);
    setSlideResetTick((n) => n + 1);
    writeViewerPrefs({
      ...readViewerPrefs(),
      autoSlide: autoSlideEnabled,
      intervalSec: val,
    });
  };

  const admiralGallery: AdmiralGallerySlot | null =
    sectionTab === 'admirals' && activeRosterEntry && activeImageItem
      ? {
          entryId: activeRosterEntry.id,
          imageCount: verifiedImages.length,
          detailTab: rightTab === 'gallery' ? 'gallery' : 'overview',
          onChangeDetailTab: setRightTab,
          stage: (
            <AdmiralGalleryStage
              name={activeRosterEntry.name}
              item={activeImageItem}
              index={activeImageIndex}
              total={filteredImages.length}
              broken={stageImageBroken}
              autoSlide={autoSlideEnabled}
              intervalSec={autoSlideInterval}
              onStep={stepImage}
              onBroken={setStageBrokenUrl}
              onOpenFullscreen={() => setFullscreenOpen(true)}
              onToggleAutoSlide={handleToggleAutoSlide}
              onChangeInterval={handleChangeSlideInterval}
            />
          ),
          grid: (
            <PilotGalleryTab
              release={release}
              images={verifiedImages}
              activeAssetId={activeImageItem.image.assetId}
              isMobile={!isWideScreen}
              onSelectImage={(assetId) => {
                setActiveImageAssetId(assetId);
                setZoomIdx(0);
                setStageBrokenUrl(null);
                setSlideResetTick((n) => n + 1);
              }}
            />
          ),
        }
      : null;

  const hasActiveCharacter =
    sectionTab === 'pilots'
      ? Boolean(activePilot)
      : sectionTab === 'admirals'
        ? true
        : Boolean(activeRosterEntry);

  const activeViewerGroup: ViewerCharacterGroup =
    sectionTab === 'pilots'
      ? 'pilot'
      : ((activeRosterEntry?.group ?? 'vss_manager') as ViewerCharacterGroup);

  return (
    <div
      data-testid="library-view"
      className="flex-1 min-h-0 flex flex-col overflow-y-auto overflow-x-hidden lg:overflow-hidden bg-[#060910] text-slate-100"
    >
      {renderHeader(mobileShowDetail && hasActiveCharacter)}

      {stale && (
        <div
          data-testid="library-stale-notice"
          className="shrink-0 px-4 py-1 border-b border-slate-800/70 bg-slate-900/75 text-[11px] text-slate-400"
        >
          {t('library.staleNotice')}
        </div>
      )}

      {sectionTab === 'admirals' ? (
        <AdmiralsTab
          admiralRosterEntries={admiralEntries}
          release={release}
          selectedAdmiralId={selectedAdmiralId}
          mobileShowDetail={mobileShowDetail}
          onSelectAdmiral={(id, openMobile) => {
            setSelectedAdmiralId(id);
            if (openMobile) setMobileShowDetail(true);
          }}
          onBackToList={() => setMobileShowDetail(false)}
          gallery={admiralGallery}
          desktop={
            isWideScreen
              ? {
                  leftCollapsed,
                  rightCollapsed,
                  searchQuery,
                  onSearch: setSearchQuery,
                  onExpandRight: () => setRightCollapsed(false),
                  renderCenter: renderCenterViewer,
                }
              : null
          }
        />
      ) : (
        <>
          {/* Desktop >= 1024px */}
          <div className="hidden lg:flex flex-1 min-h-0 overflow-hidden">
        {leftCollapsed ? (
          <aside
            data-testid="library-left-rail"
            className="w-[76px] shrink-0 min-h-0 flex flex-col items-center border-r border-slate-800/90 bg-[#090D15]/95 overflow-y-auto py-2.5 gap-2"
          >
            {sectionTab === 'pilots'
              ? filteredPilots.map((pilot) => {
                  const roleCat = getPilotRoleCategory(pilot);
                  const roleMeta = getRoleMeta(roleCat, lang, pilot.profile.role);
                  const isSelected = activePilot?.pilotId === pilot.pilotId;
                  const thumbUrls = getPilotThumbFallbackUrls(release, pilot);
                  const code = pilot.persona?.code || pilot.personaCode;
                  return (
                    <button
                      key={pilot.pilotId}
                      type="button"
                      title={pilot.displayName}
                      data-testid={`library-rail-pilot-${pilot.pilotId}`}
                      onClick={() => setSelectedPilotId(pilot.pilotId)}
                      style={
                        isSelected
                          ? { boxShadow: `0 0 0 2px ${roleMeta.color}` }
                          : undefined
                      }
                      className="rounded-md cursor-pointer transition-transform hover:scale-105"
                    >
                      <PilotThumbImage
                        urls={thumbUrls}
                        alt={pilot.displayName}
                        code={code}
                        accentColor={roleMeta.color}
                        containerClassName="w-12 h-12 shrink-0 rounded-md overflow-hidden border border-slate-700/80 bg-slate-900 flex items-center justify-center"
                      />
                    </button>
                  );
                })
              : filteredRoster.map((entry) => {
                  const c = entry.character;
                  const badge = getRosterBadgeMeta(c, lang, t('library.enemy.archonChip'));
                  const ringColor = isEnemyTab ? ENEMY_ACCENT : badge.color;
                  const isSelected = activeRosterEntry?.id === entry.id;
                  const thumbUrls = getRosterThumbFallbackUrls(release, entry);
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      title={c.name}
                      data-testid={`library-rail-roster-${entry.id}`}
                      onClick={() =>
                        isEnemyTab ? setSelectedEnemyId(entry.id) : setSelectedManagerId(entry.id)
                      }
                      style={
                        isSelected ? { boxShadow: `0 0 0 2px ${ringColor}` } : undefined
                      }
                      className="rounded-md cursor-pointer transition-transform hover:scale-105"
                    >
                      <PilotThumbImage
                        urls={thumbUrls}
                        alt={c.name}
                        code={c.code}
                        accentColor={badge.color}
                        fallbackMode="silhouette"
                        containerClassName="w-12 h-12 shrink-0 rounded-md overflow-hidden border border-slate-700/80 bg-slate-900 flex items-center justify-center"
                      />
                    </button>
                  );
                })}
          </aside>
        ) : (
          <aside
            data-testid="library-left-panel"
            className="w-[316px] shrink-0 min-h-0 flex flex-col border-r border-slate-800/90 bg-[#090D15]/90 overflow-hidden"
          >
            {renderLeftSearchAndFilters(false)}
            <div className="flex-1 min-h-0 overflow-y-auto">
              {sectionTab === 'pilots' ? renderPilotCards(false) : renderRosterCards(false)}
            </div>
          </aside>
        )}

        {renderCenterViewer()}

        {rightCollapsed ? (
          <aside
            data-testid="library-right-rail"
            className="w-[76px] shrink-0 min-h-0 flex flex-col items-center border-l border-slate-800/90 bg-[#090D15]/95 py-3 gap-4 overflow-hidden"
          >
            <button
              type="button"
              title={t('library.expandDetail')}
              aria-label={t('library.expandDetail')}
              data-testid="library-rail-expand-right"
              onClick={() => setRightCollapsed(false)}
              className="h-9 w-9 rounded border border-slate-700/80 bg-slate-900 hover:bg-slate-800 text-amber-400 flex items-center justify-center cursor-pointer shrink-0"
            >
              <PanelRightOpen className="w-4 h-4" />
            </button>
            <span className="[writing-mode:vertical-rl] rotate-180 font-display text-lg font-bold tracking-wider uppercase text-slate-300 truncate">
              {activeDisplayName}
            </span>
          </aside>
        ) : (
          <aside
            data-testid="library-right-panel"
            className="w-[500px] shrink-0 min-h-0 flex flex-col border-l border-slate-800/90 bg-[#090D15]/90 overflow-hidden"
          >
            {renderRightDetail(false)}
          </aside>
        )}
      </div>

      {/* Below 1024px */}
      <div className="lg:hidden flex flex-col">
        {!mobileShowDetail || !hasActiveCharacter ? (
          <div data-testid="library-mobile-list" className="flex flex-col">
            {renderLeftSearchAndFilters(true)}
            {sectionTab === 'pilots' ? renderPilotCards(true) : renderRosterCards(true)}
          </div>
        ) : (
          renderMobileDetail()
        )}
      </div>
        </>
      )}

      {wideView && (
        <button
          type="button"
          data-testid="library-exit-wide-btn"
          onClick={() => setWideView(false)}
          className="hidden lg:inline-flex fixed top-2.5 left-3 z-40 min-h-[44px] min-w-[44px] px-3.5 rounded-lg border border-amber-400/65 bg-slate-950/92 hover:bg-slate-900 text-amber-200 text-xs font-semibold shadow-lg items-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-[16px] leading-none" aria-hidden="true">
            collapse_content
          </span>
          <span>{t('library.exitWideView')}</span>
        </button>
      )}

      <FullscreenViewer
        open={fullscreenOpen}
        pilotName={activeDisplayName}
        activePilotId={
          sectionTab === 'pilots' ? activePilot?.pilotId : activeRosterEntry?.id
        }
        callsign={sectionTab === 'pilots' ? (activePilot?.persona?.callsign ?? '') : ''}
        roleLabel={
          sectionTab === 'pilots' ? activeRoleMeta.label : activeRosterBadge.label
        }
        roleColor={activeStageAccent}
        activeGroup={activeViewerGroup}
        activeCode={
          sectionTab === 'pilots' ? '' : (activeRosterEntry?.code ?? '')
        }
        activeTitle={
          activeRosterEntry ? getViewerTitle(activeRosterEntry.character, t) : ''
        }
        pilots={viewerCharacters}
        images={filteredImages}
        activeIndex={activeImageIndex}
        onSelectIndex={(idx) => {
          const target = filteredImages[idx];
          if (target) {
            setActiveImageAssetId(target.image.assetId);
            setZoomIdx(0);
            setStageBrokenUrl(null);
          }
        }}
        onClose={() => {
          setFullscreenOpen(false);
          setAutoSlideInterval(readViewerPrefs().intervalSec);
        }}
      />

      <StoryReader
        open={readerChapterNumber !== null}
        pilot={activePilot}
        release={release}
        chapterNumber={readerChapterNumber}
        onSelectChapter={(chNum) => setReaderChapterNumber(chNum)}
        onChapterLoaded={(pilotId, chNum, loaded) => {
          setChapterStatsByPilot((prev) => ({
            ...prev,
            [pilotId]: {
              ...(prev[pilotId] ?? {}),
              [chNum]: {
                wordCount: loaded.wordCount,
                readingTimeMinutes: loaded.readingTimeMinutes,
              },
            },
          }));
        }}
        onProgressSaved={() => setStoryProgressVersion((v) => v + 1)}
        onClose={() => setReaderChapterNumber(null)}
      />
    </div>
  );
}
